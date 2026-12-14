import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, logAudit, type AuthedRequest } from '../middleware/auth.js';
import { assessAdaptiveDistress } from '../services/biometricDistressEngine.js';
import { dispatchNotification } from '../services/notificationService.js';
import { recordUnifiedThreatEvent } from '../services/unifiedTimelineService.js';

const router = Router();

// Emergency Contacts CRUD
router.get('/contacts', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const contacts = db
    .prepare('SELECT * FROM emergency_contacts WHERE user_id = ? ORDER BY is_primary DESC, priority_order ASC')
    .all(req.user!.id);
  res.json({ contacts });
});

const contactSchema = z.object({
  name: z.string().min(2).max(100),
  phone: z.string().min(8).max(20),
  email: z.string().email().optional().or(z.literal('')),
  relationship: z.string().min(2).max(60),
  isPrimary: z.boolean().default(false),
  priorityOrder: z.number().int().min(1).max(10).default(2),
});

router.post('/contacts', authenticate, (req: AuthedRequest, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid emergency contact details' });
    return;
  }
  const d = parsed.data;
  const db = getDb();
  const id = uuidv4();
  if (d.isPrimary) {
    db.prepare('UPDATE emergency_contacts SET is_primary = 0 WHERE user_id = ?').run(req.user!.id);
  }
  db.prepare(`
    INSERT INTO emergency_contacts (id, user_id, name, phone, email, relationship, priority_order, is_primary, verification_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'verified')
  `).run(id, req.user!.id, d.name, d.phone, d.email || null, d.relationship, d.isPrimary ? 1 : d.priorityOrder, d.isPrimary ? 1 : 0);
  res.status(201).json({ id, created: true });
});

router.delete('/contacts/:id', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare('DELETE FROM emergency_contacts WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  res.json({ deleted: true });
});

// Biometric & Adaptive Distress Signal Profile
router.get('/profile', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const profile = db.prepare('SELECT * FROM biometric_signal_profiles WHERE user_id = ?').get(req.user!.id);
  res.json({ profile });
});

const bioProfileSchema = z.object({
  enableMotionShake: z.boolean(),
  enableWebauthnGuard: z.boolean(),
  enableInactivityCheck: z.boolean(),
  enableDemoStressSignal: z.boolean(),
  requiredSignalCount: z.number().int().min(1).max(4),
  confirmationWindowSec: z.number().int().min(3).max(60),
  responseContext: z.enum(['standard', 'silent_discreet', 'high_alert']),
});

router.put('/profile', authenticate, (req: AuthedRequest, res) => {
  const parsed = bioProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid biometric signal profile' });
    return;
  }
  const d = parsed.data;
  const db = getDb();
  db.prepare(`
    INSERT INTO biometric_signal_profiles
      (user_id, enable_motion_shake, enable_webauthn_guard, enable_inactivity_check, enable_demo_stress_signal, required_signal_count, confirmation_window_sec, response_context, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      enable_motion_shake = excluded.enable_motion_shake,
      enable_webauthn_guard = excluded.enable_webauthn_guard,
      enable_inactivity_check = excluded.enable_inactivity_check,
      enable_demo_stress_signal = excluded.enable_demo_stress_signal,
      required_signal_count = excluded.required_signal_count,
      confirmation_window_sec = excluded.confirmation_window_sec,
      response_context = excluded.response_context,
      updated_at = datetime('now')
  `).run(
    req.user!.id,
    d.enableMotionShake ? 1 : 0,
    d.enableWebauthnGuard ? 1 : 0,
    d.enableInactivityCheck ? 1 : 0,
    d.enableDemoStressSignal ? 1 : 0,
    d.requiredSignalCount,
    d.confirmationWindowSec,
    d.responseContext
  );
  res.json({ updated: true, profile: d });
});

// Multi-Signal Adaptive Distress Assessment
const assessSchema = z.object({
  signals: z.array(
    z.enum(['manual_sos', 'motion_shake_burst', 'webauthn_verified_panic', 'sustained_inactivity', 'demo_stress_variance'])
  ).min(1),
  manualOverride: z.boolean().optional(),
});

router.post('/assess', authenticate, (req: AuthedRequest, res) => {
  const parsed = assessSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide at least one signal for assessment' });
    return;
  }
  const db = getDb();
  const prof = db.prepare('SELECT * FROM biometric_signal_profiles WHERE user_id = ?').get(req.user!.id) as
    | { required_signal_count: number; response_context: 'standard' | 'silent_discreet' | 'high_alert' }
    | undefined;

  const result = assessAdaptiveDistress({
    signals: parsed.data.signals,
    requiredSignalCount: prof?.required_signal_count || 2,
    responseContext: prof?.response_context || 'standard',
    manualOverride: parsed.data.manualOverride,
  });
  res.json(result);
});

// Trigger SOS Emergency with Contact Cascade & Timeline
const sosSchema = z.object({
  triggerMode: z.enum(['manual_sos', 'adaptive_multi_signal', 'demo_simulation']).default('manual_sos'),
  corroboratingSignals: z.array(z.string()).default(['manual_sos']),
  silentMode: z.boolean().default(false),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  accuracyM: z.number().nonnegative().nullable().optional(),
  locationIsLive: z.boolean().default(true),
  locationFreshness: z.enum(['current', 'delayed', 'unavailable']).default('current'),
  lastLocationAt: z.string().optional(),
  networkStatus: z.string().default('online'),
  batteryPercent: z.number().int().min(0).max(100).nullable().optional(),
  notes: z.string().max(400).optional(),
});

router.post('/sos', authenticate, (req: AuthedRequest, res) => {
  const parsed = sosSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid SOS trigger payload' });
    return;
  }
  const d = parsed.data;
  const db = getDb();
  const eventId = uuidv4();
  const prefs = db.prepare('SELECT escalation_wait_seconds FROM user_preferences WHERE user_id = ?').get(req.user!.id) as
    | { escalation_wait_seconds: number }
    | undefined;
  const intervalSec = prefs?.escalation_wait_seconds || 60;
  const severity = d.corroboratingSignals.length >= 3 ? 'CRITICAL' : 'HIGH';

  db.prepare(`
    INSERT INTO emergency_events
      (id, user_id, trigger_mode, severity, silent_mode, status, corroborating_signals_json, confidence_note, last_lat, last_lng, last_accuracy_m, location_is_live, location_freshness, last_location_at, network_status, battery_percent, escalation_stage, escalation_interval_sec, notes)
    VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(
    eventId,
    req.user!.id,
    d.triggerMode,
    severity,
    d.silentMode ? 1 : 0,
    JSON.stringify(d.corroboratingSignals),
    `Signals: ${d.corroboratingSignals.join(', ')}`,
    d.lat ?? null,
    d.lng ?? null,
    d.accuracyM ?? null,
    d.locationIsLive ? 1 : 0,
    d.lat ? d.locationFreshness : 'unavailable',
    d.lastLocationAt || new Date().toISOString(),
    d.networkStatus,
    d.batteryPercent ?? null,
    intervalSec,
    d.notes || null
  );

  db.prepare(`INSERT INTO emergency_timeline_entries (id, emergency_event_id, user_id, event_type, summary) VALUES (?, ?, ?, 'SOS_INITIATED', ?)`).run(
    uuidv4(),
    eventId,
    req.user!.id,
    `Triggered via ${d.triggerMode} (${d.corroboratingSignals.join(' + ')})`
  );

  const contacts = db
    .prepare('SELECT * FROM emergency_contacts WHERE user_id = ? ORDER BY is_primary DESC, priority_order ASC')
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const acks = contacts.map((c, idx) => {
    const tier = idx + 1;
    const isFirst = tier === 1;
    const ackId = uuidv4();
    db.prepare(`
      INSERT INTO emergency_acknowledgements
        (id, emergency_event_id, recipient_name, recipient_contact, cascade_tier, delivery_status, attempt_status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      ackId,
      eventId,
      String(c.name),
      String(c.phone),
      tier,
      isFirst ? 'in_app_or_simulated_sms' : 'queued_next_tier',
      isFirst ? 'notification_attempted' : 'alert_initiated'
    );
    return { id: ackId, recipientName: c.name, tier, attemptStatus: isFirst ? 'notification_attempted' : 'alert_initiated' };
  });

  dispatchNotification({
    userId: req.user!.id,
    type: 'emergency_sos',
    title: 'SOS Emergency Cascade Initiated',
    message: contacts.length > 0 ? `Tier 1 contact ${contacts[0].name} notified; escalation queued.` : 'SOS active — add emergency contacts or dial 112.',
    channel: 'in_app',
  });

  recordUnifiedThreatEvent(req.user!.id, {
    sourceModule: 'biometric_sos',
    severity: severity === 'CRITICAL' ? 'critical' : 'high',
    title: `SOS Triggered (${d.triggerMode.replace(/_/g, ' ')})`,
    summary: `Signals: ${d.corroboratingSignals.join(', ')}. Network: ${d.networkStatus}.`,
    recommendedAction: 'Monitor contact acknowledgement or dial 112 directly.',
    targetRoute: '/app/emergency',
    metadata: { eventId, triggerMode: d.triggerMode },
  });

  const event = db.prepare('SELECT * FROM emergency_events WHERE id = ?').get(eventId);
  res.status(201).json({ event, cascade: acks });
});

router.post('/sos/:id/escalate', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const ev = db.prepare('SELECT * FROM emergency_events WHERE id = ? AND user_id = ?').get(req.params.id, req.user!.id) as
    | { id: string; escalation_stage: number }
    | undefined;
  if (!ev) {
    res.status(404).json({ error: 'Emergency event not found' });
    return;
  }
  const nextStage = ev.escalation_stage + 1;
  db.prepare("UPDATE emergency_events SET escalation_stage = ?, status = 'escalating' WHERE id = ?").run(nextStage, ev.id);
  db.prepare("UPDATE emergency_acknowledgements SET attempt_status = 'notification_attempted', delivery_status = 'escalated_tier_notified' WHERE emergency_event_id = ? AND cascade_tier <= ? AND acknowledged = 0").run(
    ev.id,
    nextStage
  );
  db.prepare(`INSERT INTO emergency_timeline_entries (id, emergency_event_id, user_id, event_type, summary) VALUES (?, ?, ?, 'CASCADE_ESCALATED', ?)`).run(
    uuidv4(),
    ev.id,
    req.user!.id,
    `Escalated notification cascade to Tier ${nextStage}`
  );
  res.json({ escalated: true, escalationStage: nextStage });
});

router.post('/sos/:id/acknowledge', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    acknowledgementId: z.string(),
    attemptStatus: z.enum(['acknowledged', 'delivery_failed']).default('acknowledged'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid acknowledgement payload' });
    return;
  }
  const db = getDb();
  const ackVal = parsed.data.attemptStatus === 'acknowledged' ? 1 : 0;
  db.prepare(`
    UPDATE emergency_acknowledgements
    SET acknowledged = ?, attempt_status = ?, acknowledged_at = CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END
    WHERE id = ? AND emergency_event_id = ?
  `).run(ackVal, parsed.data.attemptStatus, ackVal, parsed.data.acknowledgementId, req.params.id);

  db.prepare(`INSERT INTO emergency_timeline_entries (id, emergency_event_id, user_id, event_type, summary) VALUES (?, ?, ?, 'CONTACT_STATUS', ?)`).run(
    uuidv4(),
    String(req.params.id),
    req.user!.id,
    `Contact acknowledgement status updated to ${parsed.data.attemptStatus}`
  );
  res.json({ updated: true });
});

// Real PIN vs Silent Duress PIN cancellation
router.post('/sos/:id/cancel-with-pin', authenticate, (req: AuthedRequest, res) => {
  const parsed = z.object({ pin: z.string().regex(/^\d{4,6}$/) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'PIN must be 4-6 digits' });
    return;
  }
  const db = getDb();
  const prof = db
    .prepare('SELECT real_pin_hash, duress_pin_hash FROM user_profiles WHERE user_id = ?')
    .get(req.user!.id) as { real_pin_hash: string | null; duress_pin_hash: string | null } | undefined;

  if (!prof?.real_pin_hash && !prof?.duress_pin_hash) {
    res.status(400).json({ error: 'Configure Real and Duress PINs in Profile first' });
    return;
  }

  if (prof?.duress_pin_hash && bcrypt.compareSync(parsed.data.pin, prof.duress_pin_hash)) {
    db.prepare(`
      UPDATE emergency_events
      SET severity = 'CRITICAL', silent_duress = 1, trigger_mode = 'duress_pin', status = 'ui_cancelled_duress'
      WHERE id = ? AND user_id = ?
    `).run(req.params.id, req.user!.id);

    db.prepare(`INSERT INTO emergency_timeline_entries (id, emergency_event_id, user_id, event_type, summary) VALUES (?, ?, ?, 'SILENT_DURESS_ESCALATION', 'Silent Duress PIN entered — UI displays cancelled while alert escalated to CRITICAL')`).run(
      uuidv4(),
      String(req.params.id),
      req.user!.id
    );
    logAudit(req.user!.id, req.user!.role, 'SILENT_DURESS_ESCALATED', 'emergency_event', String(req.params.id));

    res.json({ cancelled: true, uiStatus: 'cancelled', message: 'Alert safely cancelled.' });
    return;
  }

  if (prof?.real_pin_hash && bcrypt.compareSync(parsed.data.pin, prof.real_pin_hash)) {
    db.prepare("UPDATE emergency_events SET status = 'cancelled_false_alarm', resolved_at = datetime('now') WHERE id = ? AND user_id = ?").run(
      req.params.id,
      req.user!.id
    );
    res.json({ cancelled: true, uiStatus: 'resolved', message: 'Alert cancelled safely.' });
    return;
  }

  res.status(403).json({ error: 'PIN does not match configured safety PINs' });
});

router.post('/sos/:id/resolve', authenticate, (req: AuthedRequest, res) => {
  const falseAlarm = Boolean(req.body?.falseAlarm);
  const db = getDb();
  const nextStatus = falseAlarm ? 'cancelled_false_alarm' : 'resolved';
  db.prepare("UPDATE emergency_events SET status = ?, resolved_at = datetime('now') WHERE id = ? AND user_id = ?").run(
    nextStatus,
    req.params.id,
    req.user!.id
  );
  res.json({ resolved: true, status: nextStatus });
});

router.get('/status', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const active = db
    .prepare("SELECT * FROM emergency_events WHERE user_id = ? AND status IN ('active', 'escalating') ORDER BY triggered_at DESC LIMIT 1")
    .get(req.user!.id) as Record<string, unknown> | undefined;

  let activeEvent: Record<string, unknown> | null = null;
  if (active) {
    const acknowledgements = db
      .prepare('SELECT * FROM emergency_acknowledgements WHERE emergency_event_id = ? ORDER BY cascade_tier ASC')
      .all(String(active.id));
    const timeline = db
      .prepare('SELECT * FROM emergency_timeline_entries WHERE emergency_event_id = ? ORDER BY created_at DESC')
      .all(String(active.id));
    activeEvent = { ...active, acknowledgements, timeline };
  }

  const history = db
    .prepare('SELECT * FROM emergency_events WHERE user_id = ? ORDER BY triggered_at DESC LIMIT 15')
    .all(req.user!.id);

  res.json({ activeEvent, history });
});

export default router;
