import { Router } from 'express';
import { getDb } from '../db/database.js';
import { authenticate, type AuthedRequest } from '../middleware/auth.js';

const router = Router();

router.get('/dashboard', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const userId = req.user!.id;

  const activeEmergency = db
    .prepare("SELECT * FROM emergency_events WHERE user_id = ? AND status IN ('active', 'escalating') ORDER BY triggered_at DESC LIMIT 1")
    .get(userId) as Record<string, unknown> | undefined;

  const contactsCount = (db
    .prepare('SELECT COUNT(*) as cnt FROM emergency_contacts WHERE user_id = ?')
    .get(userId) as { cnt: number }).cnt;

  const bioProfile = db.prepare('SELECT * FROM biometric_signal_profiles WHERE user_id = ?').get(userId);
  const meshDevices = db.prepare('SELECT * FROM mesh_devices WHERE user_id = ?').all(userId) as Array<Record<string, unknown>>;
  const meshMessagesCount = (db.prepare('SELECT COUNT(*) as cnt FROM mesh_messages WHERE user_id = ?').get(userId) as { cnt: number }).cnt;

  const latestScan = db
    .prepare('SELECT id, source_label, risk_score, risk_level, detected_categories_json, recommended_actions_json, created_at FROM doxxing_scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(userId) as Record<string, unknown> | undefined;

  const flaggedMessages = db
    .prepare("SELECT COUNT(*) as cnt FROM harassment_messages WHERE user_id = ? AND filter_action_applied != 'none' AND user_feedback != 'false_positive_restored'")
    .get(userId) as { cnt: number };

  const timeline = db
    .prepare('SELECT * FROM unified_threat_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 8')
    .all(userId);

  const recommendations: Array<{ module: string; message: string; route: string; priority: string }> = [];
  if (activeEmergency) {
    recommendations.push({
      module: 'biometric_sos',
      priority: 'critical',
      message: 'Active SOS escalation in progress — confirm safety or escalate contacts immediately.',
      route: '/app/emergency',
    });
  }
  if (contactsCount === 0) {
    recommendations.push({
      module: 'biometric_sos',
      priority: 'high',
      message: 'Add at least one trusted emergency contact to activate SOS cascade notifications.',
      route: '/app/profile',
    });
  }
  if (latestScan && Number(latestScan.risk_score) >= 40) {
    recommendations.push({
      module: 'anti_doxx',
      priority: 'high',
      message: `Latest content scan flagged ${latestScan.risk_score}/100 exposure risk — use Redacted Preview before sharing.`,
      route: '/app/privacy-doxx',
    });
  }
  if (flaggedMessages.cnt > 0) {
    recommendations.push({
      module: 'ai_harassment',
      priority: 'moderate',
      message: `${flaggedMessages.cnt} message(s) flagged by contextual harassment intelligence await your review.`,
      route: '/app/ai-filter',
    });
  }
  if (meshDevices.filter((d) => !d.is_simulated).length <= 1) {
    recommendations.push({
      module: 'mesh_network',
      priority: 'info',
      message: 'Only local browser peer discovery active; connect a trusted peer or review offline fallback limits.',
      route: '/app/mesh',
    });
  }

  res.json({
    modules: {
      biometricSos: {
        activeEmergency: activeEmergency || null,
        contactsCount,
        profile: bioProfile || null,
      },
      meshNetwork: {
        peersCount: meshDevices.length,
        livePeersCount: meshDevices.filter((d) => !d.is_simulated).length,
        messagesCount: meshMessagesCount,
      },
      antiDoxx: {
        latestScan: latestScan || null,
      },
      aiHarassment: {
        flaggedCount: flaggedMessages.cnt,
      },
    },
    recentTimeline: timeline,
    recommendations,
  });
});

router.get('/timeline', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const mod = typeof req.query.module === 'string' ? req.query.module : '';
  const events = mod && mod !== 'all'
    ? db
        .prepare('SELECT * FROM unified_threat_events WHERE user_id = ? AND source_module = ? ORDER BY created_at DESC LIMIT 60')
        .all(req.user!.id, mod)
    : db
        .prepare('SELECT * FROM unified_threat_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 60')
        .all(req.user!.id);
  res.json({ events });
});

router.delete('/timeline/:id', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare('DELETE FROM unified_threat_events WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  res.json({ deleted: true });
});

export default router;
