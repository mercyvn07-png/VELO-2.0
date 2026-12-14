import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'velo-security-dev-secret-2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  demoMode: process.env.VELO_DEMO_MODE !== 'false',
  dbMode: (process.env.DB_MODE || 'sqlite') as 'sqlite' | 'supabase',
  sqliteDbPath: process.env.SQLITE_DB_PATH
    ? path.resolve(process.cwd(), process.env.SQLITE_DB_PATH)
    : path.resolve(__dirname, '../../data/velo_security.db'),
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  smtpHost: process.env.SMTP_HOST || '',
  smsApiKey: process.env.SMS_API_KEY || '',
};

export type IntegrationClassification =
  | 'fully_integrated'
  | 'partially_integrated'
  | 'simulated'
  | 'unavailable';

export const integrationStatus = {
  database:
    env.dbMode === 'supabase' && env.supabaseUrl && env.supabaseServiceRoleKey
      ? { status: 'connected', classification: 'fully_integrated' as IntegrationClassification, label: 'Supabase PostgreSQL' }
      : { status: 'local_relational', classification: 'fully_integrated' as IntegrationClassification, label: 'Local SQLite Relational Engine (WAL Mode)' },
  authenticationRbac: {
    status: 'connected',
    classification: 'fully_integrated' as IntegrationClassification,
    label: 'JWT Auth, Separate PIN/Duress Hashes, RBAC & Consent Audit Logs',
  },
  biometricDistressSos: {
    status: 'connected',
    classification: 'partially_integrated' as IntegrationClassification,
    label: 'WebAuthn Passkey + DeviceMotion Sensor + Interactive Hardware Demo + Contact Cascade',
  },
  encryptedMeshRelay: {
    status: 'connected',
    classification: 'partially_integrated' as IntegrationClassification,
    label: 'Web Crypto AES-GCM + BroadcastChannel/WebRTC Local Peer Prototype + Store-and-Forward Relay (Hardware BLE/Wi-Fi Direct Simulated)',
  },
  antiDoxxingEngine: {
    status: 'connected',
    classification: 'fully_integrated' as IntegrationClassification,
    label: 'Deterministic PII Scanner, Pattern Multiplier, Redaction Suggester & EXIF/GPS Photo Scrubber',
  },
  aiHarassmentFilter: {
    status: 'connected',
    classification: 'fully_integrated' as IntegrationClassification,
    label: 'Explainable EN/தமிழ் Contextual Harassment Classifier & False-Positive Appeal Workflow',
  },
  smsGateway: env.smsApiKey
    ? { status: 'connected', classification: 'fully_integrated' as IntegrationClassification, label: 'Configured SMS Provider' }
    : { status: 'demo_only', classification: 'simulated' as IntegrationClassification, label: 'In-App Alerts Live; External Carrier SMS Triggered via Device Link (No SMS API Key)' },
  emergencyServices112: {
    status: 'manual_dial_only',
    classification: 'unavailable' as IntegrationClassification,
    label: 'Direct Police Dispatch Unavailable — Opens Device 112/181 Dialer Honestly',
  },
};

export const featureAuditCatalog = [
  {
    feature: 'Pillar 1: Adaptive Biometric Distress & SOS Cascade',
    classification: 'partially_integrated' as IntegrationClassification,
    notes: 'Multi-signal confirmation, WebAuthn user verification, DeviceMotion support, Silent Duress PIN & sequential contact cascade; hardware HR/wearable triggers clearly labelled as interactive demo',
  },
  {
    feature: 'Pillar 2: Encrypted Emergency Mesh Networks',
    classification: 'partially_integrated' as IntegrationClassification,
    notes: 'Web Crypto AES-GCM encryption, pseudonymous node IDs, BroadcastChannel/WebRTC P2P relay & offline store-and-forward queue; hardware radio-off multi-hop BLE mesh simulated with clear OS/hardware disclaimers',
  },
  {
    feature: 'Pillar 3: Context-Aware Anti-Doxxing Algorithms',
    classification: 'fully_integrated' as IntegrationClassification,
    notes: 'User-controlled PII category scanning, compound exposure pattern detection, automatic redaction preview, EXIF/GPS image metadata scrubber, hashed audit tokens',
  },
  {
    feature: 'Pillar 4: Multilingual (EN/தமிழ்) Contextual AI Harassment Filtering',
    classification: 'fully_integrated' as IntegrationClassification,
    notes: 'Distinguishes jokes/disagreements from targeted harassment/threats, detects repeated sender patterns, hide/highlight/review actions, false-positive restoration & appeals',
  },
  {
    feature: 'Unified Safety Dashboard & Cross-Module Threat Timeline',
    classification: 'fully_integrated' as IntegrationClassification,
    notes: 'Combines events and contextual safety recommendations across all four security pillars',
  },
];
