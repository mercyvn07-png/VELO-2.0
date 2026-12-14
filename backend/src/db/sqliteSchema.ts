import { DatabaseSync } from 'node:sqlite';

export function initSqliteSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      phone TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('user', 'admin')) DEFAULT 'user',
      account_status TEXT NOT NULL CHECK (account_status IN ('active', 'suspended', 'deleted')) DEFAULT 'active',
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      privacy_accepted_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      display_name TEXT,
      city TEXT DEFAULT 'Chennai',
      real_pin_hash TEXT,
      duress_pin_hash TEXT,
      webauthn_credential_id TEXT,
      webauthn_public_key TEXT,
      webauthn_counter INTEGER NOT NULL DEFAULT 0,
      webauthn_challenge TEXT,
      preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ta')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('light', 'dark')),
      high_contrast INTEGER NOT NULL DEFAULT 0,
      font_scale TEXT NOT NULL DEFAULT 'normal' CHECK (font_scale IN ('normal', 'large', 'xl')),
      voice_assisted INTEGER NOT NULL DEFAULT 0,
      biometric_consent_granted INTEGER NOT NULL DEFAULT 0,
      sensor_consent_granted INTEGER NOT NULL DEFAULT 0,
      location_consent_granted INTEGER NOT NULL DEFAULT 0,
      location_consent_at TEXT,
      escalation_wait_seconds INTEGER NOT NULL DEFAULT 60,
      data_retention_days INTEGER NOT NULL DEFAULT 90,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS emergency_contacts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      relationship TEXT NOT NULL,
      priority_order INTEGER NOT NULL DEFAULT 1,
      is_primary INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'verified' CHECK (verification_status IN ('pending', 'verified')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_emergency_contacts_user ON emergency_contacts(user_id, priority_order);

    -- MODULE 1: Biometric Distress / SOS Signals
    CREATE TABLE IF NOT EXISTS biometric_signal_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      enable_motion_shake INTEGER NOT NULL DEFAULT 1,
      enable_webauthn_guard INTEGER NOT NULL DEFAULT 1,
      enable_inactivity_check INTEGER NOT NULL DEFAULT 0,
      enable_demo_stress_signal INTEGER NOT NULL DEFAULT 0,
      required_signal_count INTEGER NOT NULL DEFAULT 2,
      confirmation_window_sec INTEGER NOT NULL DEFAULT 10,
      response_context TEXT NOT NULL DEFAULT 'standard' CHECK (response_context IN ('standard', 'silent_discreet', 'high_alert')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS emergency_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      trigger_mode TEXT NOT NULL DEFAULT 'manual_sos' CHECK (trigger_mode IN ('manual_sos', 'adaptive_multi_signal', 'duress_pin', 'mesh_relay', 'demo_simulation')),
      severity TEXT NOT NULL DEFAULT 'HIGH' CHECK (severity IN ('HIGH', 'CRITICAL')),
      silent_mode INTEGER NOT NULL DEFAULT 0,
      silent_duress INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'escalating', 'ui_cancelled_duress', 'cancelled_false_alarm', 'resolved')),
      corroborating_signals_json TEXT NOT NULL DEFAULT '[]',
      confidence_note TEXT,
      last_lat REAL,
      last_lng REAL,
      last_accuracy_m REAL,
      location_is_live INTEGER NOT NULL DEFAULT 0,
      location_freshness TEXT NOT NULL DEFAULT 'current' CHECK (location_freshness IN ('current', 'delayed', 'unavailable')),
      last_location_at TEXT,
      network_status TEXT NOT NULL DEFAULT 'online',
      battery_percent INTEGER,
      escalation_stage INTEGER NOT NULL DEFAULT 1,
      escalation_interval_sec INTEGER NOT NULL DEFAULT 60,
      notes TEXT,
      triggered_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_emergency_user ON emergency_events(user_id, status);

    CREATE TABLE IF NOT EXISTS emergency_acknowledgements (
      id TEXT PRIMARY KEY,
      emergency_event_id TEXT NOT NULL REFERENCES emergency_events(id) ON DELETE CASCADE,
      recipient_name TEXT NOT NULL,
      recipient_contact TEXT NOT NULL,
      cascade_tier INTEGER NOT NULL DEFAULT 1,
      delivery_status TEXT NOT NULL DEFAULT 'in_app_sent',
      attempt_status TEXT NOT NULL DEFAULT 'notification_attempted' CHECK (attempt_status IN ('alert_initiated', 'notification_attempted', 'delivered_confirmed', 'acknowledged', 'escalation_in_progress', 'delivery_failed')),
      acknowledged INTEGER NOT NULL DEFAULT 0,
      acknowledged_at TEXT,
      notified_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS emergency_timeline_entries (
      id TEXT PRIMARY KEY,
      emergency_event_id TEXT NOT NULL REFERENCES emergency_events(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- MODULE 2: Encrypted Emergency Mesh Networks
    CREATE TABLE IF NOT EXISTS mesh_devices (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      pseudo_node_id TEXT NOT NULL UNIQUE,
      device_label TEXT NOT NULL,
      public_key_fingerprint TEXT NOT NULL,
      capability_mode TEXT NOT NULL DEFAULT 'webrtc_broadcast' CHECK (capability_mode IN ('webrtc_broadcast', 'offline_queue', 'simulated_ble_peer')),
      trust_level TEXT NOT NULL DEFAULT 'trusted_peer' CHECK (trust_level IN ('self', 'trusted_peer', 'community_relay_demo')),
      is_simulated INTEGER NOT NULL DEFAULT 0,
      last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mesh_messages (
      id TEXT PRIMARY KEY,
      packet_id TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sender_pseudo_id TEXT NOT NULL,
      recipient_pseudo_id TEXT NOT NULL DEFAULT 'BROADCAST_RELAY',
      priority TEXT NOT NULL DEFAULT 'emergency' CHECK (priority IN ('emergency', 'normal')),
      transport_mode TEXT NOT NULL DEFAULT 'p2p_local_prototype' CHECK (transport_mode IN ('p2p_local_prototype', 'store_and_forward', 'simulated_mesh')),
      ciphertext_b64 TEXT NOT NULL,
      iv_b64 TEXT NOT NULL,
      algo TEXT NOT NULL DEFAULT 'AES-GCM-256',
      hop_count INTEGER NOT NULL DEFAULT 1,
      relay_peer_count INTEGER NOT NULL DEFAULT 1,
      delivery_state TEXT NOT NULL DEFAULT 'relayed_verified' CHECK (delivery_state IN ('queued_offline', 'stored_for_forward', 'relayed_verified', 'acknowledged')),
      emergency_event_id TEXT REFERENCES emergency_events(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_mesh_msg_user ON mesh_messages(user_id, created_at DESC);

    -- MODULE 3: Anti-Doxxing Algorithms
    CREATE TABLE IF NOT EXISTS doxxing_preferences (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      detect_phones INTEGER NOT NULL DEFAULT 1,
      detect_emails INTEGER NOT NULL DEFAULT 1,
      detect_ids INTEGER NOT NULL DEFAULT 1,
      detect_addresses INTEGER NOT NULL DEFAULT 1,
      detect_handles_workplace INTEGER NOT NULL DEFAULT 1,
      auto_mask_before_share INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS doxxing_scans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      source_label TEXT NOT NULL DEFAULT 'Manual Content Scan',
      risk_score INTEGER NOT NULL DEFAULT 0,
      risk_level TEXT NOT NULL CHECK (risk_level IN ('low', 'moderate', 'high', 'critical')),
      detected_categories_json TEXT NOT NULL DEFAULT '[]',
      pattern_flags_json TEXT NOT NULL DEFAULT '[]',
      findings_explanation_json TEXT NOT NULL DEFAULT '[]',
      redacted_preview TEXT NOT NULL,
      hashed_tokens_json TEXT NOT NULL DEFAULT '[]',
      exif_stripped INTEGER NOT NULL DEFAULT 0,
      recommended_actions_json TEXT NOT NULL DEFAULT '[]',
      review_status TEXT NOT NULL DEFAULT 'reviewed' CHECK (review_status IN ('reviewed', 'redacted_saved', 'reported')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- MODULE 4: AI-Driven Harassment Filtering
    CREATE TABLE IF NOT EXISTS harassment_preferences (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      filter_mode TEXT NOT NULL DEFAULT 'highlight' CHECK (filter_mode IN ('hide', 'highlight', 'review')),
      sensitivity TEXT NOT NULL DEFAULT 'balanced' CHECK (sensitivity IN ('relaxed', 'balanced', 'strict')),
      enable_tamil INTEGER NOT NULL DEFAULT 1,
      enable_english INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS harassment_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sender_alias TEXT NOT NULL DEFAULT 'Unknown Account',
      channel_label TEXT NOT NULL DEFAULT 'Direct Message',
      language_detected TEXT NOT NULL DEFAULT 'en',
      message_text TEXT NOT NULL,
      classification TEXT NOT NULL CHECK (classification IN ('safe', 'joke_banter', 'disagreement', 'suspected_harassment', 'targeted_harassment', 'threat')),
      confidence_score REAL NOT NULL DEFAULT 0.5,
      risk_level TEXT NOT NULL CHECK (risk_level IN ('none', 'low', 'moderate', 'high', 'critical')),
      repeat_pattern_count INTEGER NOT NULL DEFAULT 1,
      explanation_reasons_json TEXT NOT NULL DEFAULT '[]',
      filter_action_applied TEXT NOT NULL DEFAULT 'none' CHECK (filter_action_applied IN ('none', 'hide', 'highlight', 'review')),
      user_feedback TEXT NOT NULL DEFAULT 'none' CHECK (user_feedback IN ('none', 'confirmed_abuse', 'false_positive_restored', 'appealed')),
      appeal_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_harassment_user ON harassment_messages(user_id, created_at DESC);

    -- CROSS-MODULE INNOVATION: Unified Threat Timeline
    CREATE TABLE IF NOT EXISTS unified_threat_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      source_module TEXT NOT NULL CHECK (source_module IN ('biometric_sos', 'mesh_network', 'anti_doxx', 'ai_harassment')),
      severity TEXT NOT NULL CHECK (severity IN ('info', 'low', 'moderate', 'high', 'critical')),
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      recommended_action TEXT NOT NULL,
      target_route TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_unified_timeline_user ON unified_threat_events(user_id, created_at DESC);

    -- Notifications, Consents & Audit Trails
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'in_app',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS consent_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      consent_type TEXT NOT NULL,
      granted INTEGER NOT NULL,
      purpose TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT,
      actor_role TEXT,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      details TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
