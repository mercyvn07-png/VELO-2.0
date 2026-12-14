import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, logAudit, signToken, type AuthedRequest } from '../middleware/auth.js';

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  phone: z.string().min(8).max(20).optional(),
  password: z.string().min(8),
  fullName: z.string().min(2).max(100),
  preferredLanguage: z.enum(['en', 'ta']).default('en'),
  privacyAccepted: z.literal(true),
});

router.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid registration data', details: parsed.error.flatten() });
    return;
  }

  const { email, phone, password, fullName, preferredLanguage } = parsed.data;
  const db = getDb();
  const normalizedEmail = email.toLowerCase();

  const existing = db
    .prepare('SELECT id FROM users WHERE email = ? OR (phone IS NOT NULL AND phone = ?)')
    .get(normalizedEmail, phone || null);
  if (existing) {
    res.status(409).json({ error: 'An account with this email or phone already exists' });
    return;
  }

  const userId = uuidv4();
  const hash = bcrypt.hashSync(password, 10);

  db.prepare(`
    INSERT INTO users (id, email, phone, password_hash, role, onboarding_completed, privacy_accepted_at)
    VALUES (?, ?, ?, ?, 'user', 0, datetime('now'))
  `).run(userId, normalizedEmail, phone || null, hash);

  db.prepare(`
    INSERT INTO user_profiles (user_id, full_name, display_name, preferred_language)
    VALUES (?, ?, ?, ?)
  `).run(userId, fullName, fullName.split(' ')[0], preferredLanguage);

  db.prepare(`INSERT INTO user_preferences (user_id) VALUES (?)`).run(userId);
  db.prepare(`INSERT INTO biometric_signal_profiles (user_id) VALUES (?)`).run(userId);
  db.prepare(`INSERT INTO doxxing_preferences (user_id) VALUES (?)`).run(userId);
  db.prepare(`INSERT INTO harassment_preferences (user_id) VALUES (?)`).run(userId);

  db.prepare(`
    INSERT INTO consent_records (id, user_id, consent_type, granted, purpose)
    VALUES (?, ?, 'privacy_terms', 1, 'Accepted VELO privacy-first digital security policy')
  `).run(uuidv4(), userId);

  logAudit(userId, 'user', 'USER_REGISTERED', 'user', userId);
  const token = signToken({ id: userId, email: normalizedEmail, role: 'user', fullName });

  res.status(201).json({
    token,
    user: {
      id: userId,
      email: normalizedEmail,
      phone: phone || '',
      role: 'user',
      fullName,
      preferredLanguage,
      onboardingCompleted: false,
      hasPinsConfigured: false,
      hasBiometricPasskey: false,
    },
  });
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and password are required' });
    return;
  }

  const db = getDb();
  const user = db
    .prepare(`
      SELECT u.*, p.full_name, p.display_name, p.city, p.preferred_language, p.real_pin_hash, p.duress_pin_hash, p.webauthn_credential_id
      FROM users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE u.email = ? AND u.account_status = 'active'
    `)
    .get(parsed.data.email.toLowerCase()) as Record<string, unknown> | undefined;

  if (!user || !bcrypt.compareSync(parsed.data.password, String(user.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const role = (user.role === 'admin' ? 'admin' : 'user') as 'user' | 'admin';
  const token = signToken({
    id: String(user.id),
    email: String(user.email),
    role,
    fullName: String(user.full_name || user.email),
  });
  const prefs = db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(String(user.id));

  logAudit(String(user.id), role, 'USER_LOGIN', 'user', String(user.id));
  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      role,
      fullName: user.full_name,
      city: user.city,
      preferredLanguage: user.preferred_language,
      onboardingCompleted: Boolean(user.onboarding_completed),
      hasPinsConfigured: Boolean(user.real_pin_hash && user.duress_pin_hash),
      hasBiometricPasskey: Boolean(user.webauthn_credential_id),
      webauthnCredentialId: user.webauthn_credential_id || null,
    },
    preferences: prefs,
  });
});

router.get('/me', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = db
    .prepare(`
      SELECT u.id, u.email, u.phone, u.role, u.onboarding_completed,
             p.full_name, p.city, p.preferred_language, p.real_pin_hash, p.duress_pin_hash, p.webauthn_credential_id
      FROM users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE u.id = ?
    `)
    .get(req.user!.id) as Record<string, unknown> | undefined;

  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const preferences = db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(req.user!.id);
  const consents = db.prepare('SELECT * FROM consent_records WHERE user_id = ? ORDER BY created_at DESC LIMIT 20').all(req.user!.id);

  res.json({
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
      fullName: user.full_name,
      city: user.city,
      preferredLanguage: user.preferred_language,
      onboardingCompleted: Boolean(user.onboarding_completed),
      hasPinsConfigured: Boolean(user.real_pin_hash && user.duress_pin_hash),
      hasBiometricPasskey: Boolean(user.webauthn_credential_id),
      webauthnCredentialId: user.webauthn_credential_id || null,
    },
    preferences,
    consents,
  });
});

router.put('/profile', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    fullName: z.string().min(2).max(100).optional(),
    phone: z.string().min(8).max(20).optional(),
    city: z.string().max(80).optional(),
    preferredLanguage: z.enum(['en', 'ta']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile update' });
    return;
  }
  const d = parsed.data;
  const db = getDb();
  if (d.phone !== undefined) {
    db.prepare("UPDATE users SET phone = ?, updated_at = datetime('now') WHERE id = ?").run(d.phone, req.user!.id);
  }
  db.prepare(`
    UPDATE user_profiles
    SET full_name = COALESCE(?, full_name),
        city = COALESCE(?, city),
        preferred_language = COALESCE(?, preferred_language),
        updated_at = datetime('now')
    WHERE user_id = ?
  `).run(d.fullName ?? null, d.city ?? null, d.preferredLanguage ?? null, req.user!.id);
  res.json({ updated: true });
});

router.put('/preferences', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    theme: z.enum(['light', 'dark']).optional(),
    highContrast: z.boolean().optional(),
    fontScale: z.enum(['normal', 'large', 'xl']).optional(),
    voiceAssisted: z.boolean().optional(),
    biometricConsentGranted: z.boolean().optional(),
    sensorConsentGranted: z.boolean().optional(),
    locationConsentGranted: z.boolean().optional(),
    escalationWaitSeconds: z.number().int().min(15).max(300).optional(),
    dataRetentionDays: z.number().int().min(7).max(365).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid preferences update' });
    return;
  }
  const d = parsed.data;
  const db = getDb();

  db.prepare(`
    UPDATE user_preferences
    SET theme = COALESCE(?, theme),
        high_contrast = COALESCE(?, high_contrast),
        font_scale = COALESCE(?, font_scale),
        voice_assisted = COALESCE(?, voice_assisted),
        biometric_consent_granted = COALESCE(?, biometric_consent_granted),
        sensor_consent_granted = COALESCE(?, sensor_consent_granted),
        location_consent_granted = COALESCE(?, location_consent_granted),
        location_consent_at = CASE WHEN ? = 1 THEN datetime('now') ELSE location_consent_at END,
        escalation_wait_seconds = COALESCE(?, escalation_wait_seconds),
        data_retention_days = COALESCE(?, data_retention_days),
        updated_at = datetime('now')
    WHERE user_id = ?
  `).run(
    d.theme ?? null,
    d.highContrast !== undefined ? (d.highContrast ? 1 : 0) : null,
    d.fontScale ?? null,
    d.voiceAssisted !== undefined ? (d.voiceAssisted ? 1 : 0) : null,
    d.biometricConsentGranted !== undefined ? (d.biometricConsentGranted ? 1 : 0) : null,
    d.sensorConsentGranted !== undefined ? (d.sensorConsentGranted ? 1 : 0) : null,
    d.locationConsentGranted !== undefined ? (d.locationConsentGranted ? 1 : 0) : null,
    d.locationConsentGranted ? 1 : 0,
    d.escalationWaitSeconds ?? null,
    d.dataRetentionDays ?? null,
    req.user!.id
  );

  if (d.biometricConsentGranted !== undefined) {
    db.prepare(`INSERT INTO consent_records (id, user_id, consent_type, granted, purpose) VALUES (?, ?, 'biometric_sos', ?, 'User biometric/sensor distress recognition permission')`).run(
      uuidv4(),
      req.user!.id,
      d.biometricConsentGranted ? 1 : 0
    );
  }

  res.json({ updated: true });
});

router.put('/pins', authenticate, (req: AuthedRequest, res) => {
  const schema = z
    .object({
      realPin: z.string().regex(/^\d{4,6}$/),
      duressPin: z.string().regex(/^\d{4,6}$/),
    })
    .refine((v) => v.realPin !== v.duressPin, {
      message: 'Duress PIN must differ from Real cancellation PIN',
    });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid PIN configuration' });
    return;
  }

  const db = getDb();
  db.prepare(`UPDATE user_profiles SET real_pin_hash = ?, duress_pin_hash = ?, updated_at = datetime('now') WHERE user_id = ?`).run(
    bcrypt.hashSync(parsed.data.realPin, 10),
    bcrypt.hashSync(parsed.data.duressPin, 10),
    req.user!.id
  );
  logAudit(req.user!.id, req.user!.role, 'SECURITY_PINS_UPDATED', 'user', req.user!.id);
  res.json({ updated: true });
});

router.post('/webauthn/challenge', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const challenge = crypto.randomBytes(32).toString('base64url');
  db.prepare('UPDATE user_profiles SET webauthn_challenge = ? WHERE user_id = ?').run(challenge, req.user!.id);
  const prof = db
    .prepare('SELECT full_name, webauthn_credential_id FROM user_profiles WHERE user_id = ?')
    .get(req.user!.id) as { full_name: string; webauthn_credential_id: string | null } | undefined;

  res.json({
    challenge,
    rp: { name: 'VELO Digital Security' },
    user: { id: req.user!.id, email: req.user!.email, fullName: prof?.full_name || req.user!.fullName },
    credentialId: prof?.webauthn_credential_id || null,
  });
});

router.post('/webauthn/register', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    credentialId: z.string().min(6).max(512),
    publicKey: z.string().min(6).max(2048),
    counter: z.number().int().min(0).default(0),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid WebAuthn credential payload' });
    return;
  }
  const db = getDb();
  db.prepare(`
    UPDATE user_profiles
    SET webauthn_credential_id = ?, webauthn_public_key = ?, webauthn_counter = ?, webauthn_challenge = NULL, updated_at = datetime('now')
    WHERE user_id = ?
  `).run(parsed.data.credentialId, parsed.data.publicKey, parsed.data.counter, req.user!.id);
  logAudit(req.user!.id, req.user!.role, 'WEBAUTHN_ENROLLED', 'user', req.user!.id);
  res.status(201).json({ registered: true, credentialId: parsed.data.credentialId });
});

router.post('/onboarding', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare("UPDATE users SET onboarding_completed = 1, updated_at = datetime('now') WHERE id = ?").run(req.user!.id);
  res.json({ onboardingCompleted: true });
});

router.delete('/account', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user!.id);
  res.json({ deleted: true });
});

export default router;
