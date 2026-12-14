import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from './database.js';
import { recordUnifiedThreatEvent } from '../services/unifiedTimelineService.js';

export const DEMO_USER_ID = '11111111-1111-4111-8111-111111111101';
export const DEMO_ADMIN_ID = '11111111-1111-4111-8111-111111111199';

export function seedDatabase(customDb = getDb()): void {
  const existing = customDb.prepare('SELECT id FROM users WHERE id = ?').get(DEMO_USER_ID);
  if (existing) return;

  const passwordHash = bcrypt.hashSync('VeloSafe@2026', 10);
  const realPinHash = bcrypt.hashSync('2580', 10);
  const duressPinHash = bcrypt.hashSync('9119', 10);

  customDb
    .prepare(
      `INSERT INTO users (id, email, phone, password_hash, role, account_status, onboarding_completed, privacy_accepted_at)
       VALUES (?, ?, ?, ?, 'user', 'active', 1, datetime('now'))`
    )
    .run(DEMO_USER_ID, 'ananya@velo.demo', '+919840011223', passwordHash);

  customDb
    .prepare(
      `INSERT INTO user_profiles (user_id, full_name, display_name, city, real_pin_hash, duress_pin_hash, preferred_language)
       VALUES (?, ?, ?, ?, ?, ?, 'en')`
    )
    .run(DEMO_USER_ID, 'Ananya Sundaram', 'Ananya', 'Chennai', realPinHash, duressPinHash);

  customDb
    .prepare(
      `INSERT INTO user_preferences (user_id, theme, biometric_consent_granted, sensor_consent_granted, location_consent_granted, location_consent_at)
       VALUES (?, 'dark', 1, 1, 1, datetime('now'))`
    )
    .run(DEMO_USER_ID);

  customDb
    .prepare(`INSERT INTO biometric_signal_profiles (user_id, required_signal_count, response_context) VALUES (?, 2, 'standard')`)
    .run(DEMO_USER_ID);
  customDb.prepare(`INSERT INTO doxxing_preferences (user_id) VALUES (?)`).run(DEMO_USER_ID);
  customDb.prepare(`INSERT INTO harassment_preferences (user_id) VALUES (?)`).run(DEMO_USER_ID);

  // Admin account
  customDb
    .prepare(
      `INSERT INTO users (id, email, phone, password_hash, role, account_status, onboarding_completed, privacy_accepted_at)
       VALUES (?, ?, ?, ?, 'admin', 'active', 1, datetime('now'))`
    )
    .run(DEMO_ADMIN_ID, 'admin@velo.demo', '+919840099900', passwordHash);
  customDb
    .prepare(`INSERT INTO user_profiles (user_id, full_name, display_name, city, preferred_language) VALUES (?, 'VELO Security Lead', 'Security Lead', 'Chennai', 'en')`)
    .run(DEMO_ADMIN_ID);

  // Emergency contacts
  customDb
    .prepare(`INSERT INTO emergency_contacts (id, user_id, name, phone, email, relationship, priority_order, is_primary) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(uuidv4(), DEMO_USER_ID, 'Meera Sundaram', '+919840044556', 'meera@velo.demo', 'Mother', 1, 1);
  customDb
    .prepare(`INSERT INTO emergency_contacts (id, user_id, name, phone, email, relationship, priority_order, is_primary) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(uuidv4(), DEMO_USER_ID, 'Kavya Nair', '+919840077889', 'kavya@velo.demo', 'Sister', 2, 0);

  // Mesh pseudonymous devices
  customDb
    .prepare(
      `INSERT INTO mesh_devices (id, user_id, pseudo_node_id, device_label, public_key_fingerprint, capability_mode, trust_level, is_simulated)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      uuidv4(),
      DEMO_USER_ID,
      'VELO-NODE-A4F1',
      'This Browser Session',
      crypto.createHash('sha256').update('self-node-key').digest('hex').slice(0, 16),
      'webrtc_broadcast',
      'self',
      0
    );

  customDb
    .prepare(
      `INSERT INTO mesh_devices (id, user_id, pseudo_node_id, device_label, public_key_fingerprint, capability_mode, trust_level, is_simulated)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      uuidv4(),
      DEMO_USER_ID,
      'VELO-NODE-9B2C',
      'Trusted Relay Node (Demo)',
      crypto.createHash('sha256').update('trusted-peer-9b2c').digest('hex').slice(0, 16),
      'simulated_ble_peer',
      'trusted_peer',
      1
    );

  // Sample Anti-Doxx Scan
  customDb
    .prepare(
      `INSERT INTO doxxing_scans (id, user_id, source_label, risk_score, risk_level, detected_categories_json, pattern_flags_json, findings_explanation_json, redacted_preview, hashed_tokens_json, recommended_actions_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      uuidv4(),
      DEMO_USER_ID,
      'Demo Social Bio Audit',
      66,
      'high',
      JSON.stringify(['phone', 'handle_workplace']),
      JSON.stringify(['Compound Physical-Digital Link: Location details paired with contact/@handle create stalker triangulation risk.']),
      JSON.stringify([{ category: 'phone', reason: 'Phone number enables caller lookup.', count: 1 }]),
      'Reach me at [REDACTED_PHONE] or DM [REDACTED_IDENTIFIER]',
      JSON.stringify([{ category: 'phone', sha256: 'demo_hash_only' }]),
      JSON.stringify(['Copy and share the Redacted Preview instead of raw text.'])
    );

  // Sample Harassment Messages (EN + TA + Joke context + Repeat pattern)
  customDb
    .prepare(
      `INSERT INTO harassment_messages (id, user_id, sender_alias, channel_label, language_detected, message_text, classification, confidence_score, risk_level, repeat_pattern_count, explanation_reasons_json, filter_action_applied)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      uuidv4(),
      DEMO_USER_ID,
      '@anon_rider99',
      'Social DM',
      'en',
      'I know where you live, reply to me right now or I will leak your photos.',
      'threat',
      0.91,
      'critical',
      1,
      JSON.stringify(['Matched explicit stalking/blackmail threat phrasing.']),
      'highlight'
    );

  customDb
    .prepare(
      `INSERT INTO harassment_messages (id, user_id, sender_alias, channel_label, language_detected, message_text, classification, confidence_score, risk_level, repeat_pattern_count, explanation_reasons_json, filter_action_applied)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      uuidv4(),
      DEMO_USER_ID,
      'Priya K',
      'Team Chat',
      'ta',
      'சும்மா நகைச்சுவையாகச் சொன்னேன் — நீ அருமையாகப் பேசினாய்!',
      'joke_banter',
      0.8,
      'low',
      1,
      JSON.stringify(['Informal banter detected in Tamil; kept visible to avoid false positive.']),
      'none'
    );

  // Unified Threat Timeline initial items
  recordUnifiedThreatEvent(DEMO_USER_ID, {
    sourceModule: 'ai_harassment',
    severity: 'critical',
    title: 'Targeted Threat Flagged (@anon_rider99)',
    summary: 'Multilingual contextual filter flagged stalking/blackmail wording in a DM.',
    recommendedAction: 'Hide/Filter sender or archive incident evidence.',
    targetRoute: '/app/ai-filter',
  });
  recordUnifiedThreatEvent(DEMO_USER_ID, {
    sourceModule: 'anti_doxx',
    severity: 'high',
    title: 'Personal Phone & @Handle Exposure Detected',
    summary: 'Demo Bio Audit scored 66/100 due to compound handle + phone exposure.',
    recommendedAction: 'Use Redacted Preview before sharing bio publicly.',
    targetRoute: '/app/privacy-doxx',
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedDatabase();
  console.log('VELO Women Safety & Digital Security DB seeded cleanly.');
}
