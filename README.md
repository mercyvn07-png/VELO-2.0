# VELO — Women's Safety & Digital Security

**Tagline:** *Beyond Physical Safety. Towards Complete Digital Freedom.*

VELO is a focused physical and digital safety ecosystem built around **four core pillars** and a **cross-module safety intelligence engine**, designed with strict privacy-first controls, English (`en`) and Tamil (`ta`) localization, accessible high-contrast themes, and transparent integration labeling.

> Created in `velo-security/` so you can cross-verify side-by-side against the earlier `velo/` and `velo-2/` workspaces.

---

## Core Pillars & Cross-Module Innovations

1. **Biometric Distress / SOS Signals (`/app/emergency`)**
   - One-tap & discreet SOS activation with last-known coordinate freshness + accuracy tracking.
   - Multi-signal Adaptive Distress Engine (`motion_shake`, wearable stress demo, failed biometric bursts, inactivity, silent duress gesture) that prompts user confirmation instead of making unreliable automated claims.
   - Separate **Real Cancellation PIN (`2580`)** vs **Silent Duress PIN (`9119`)** — entering the Duress PIN shows a safe cancellation UI while escalating severity to `CRITICAL` on the backend.
   - Emergency contact cascade (`Tier 1 -> Tier 2`), WebAuthn Passkey challenge/registration, offline SOS queue + India `112` / `181` / `sms:` fallback, and a private emergency evidence timeline.

2. **Encrypted Emergency Mesh Network (`/app/mesh`)**
   - Browser **Web Crypto API (`AES-GCM` 256-bit)** client-side packet encryption with `SHA-256` digests and pseudonymous device IDs (`VELO-NODE-XXXX`).
   - Live cross-tab `BroadcastChannel` local peer relay + offline store-and-forward queue + backend packet deduplication (`POST /api/v1/mesh/relay` by `packetId`).
   - Honest disclosure distinguishing live browser P2P sessions from simulated multi-hop BLE hardware relaying.

3. **Anti-Doxxing & Digital Identity Shield (`/app/privacy-doxx`)**
   - User-controlled rule toggles (Phone numbers, Emails, Aadhaar/PAN IDs, Residential addresses/PINs, `@handles`/workplace clues).
   - Context-aware Doxxing Risk Score (`0-100`) and Compound Exposure Pattern alerts (flagging multiple harmless-looking fragments that combine into physical doxxing risk).
   - Automatic redacted preview + minimal SHA-256 token storage + optional JPEG/PNG **EXIF/GPS metadata scrubber**.

4. **AI-Driven Harassment Filtering (`/app/ai-filter`)**
   - Bilingual **English + Tamil (`தமிழ்`)** contextual classifier distinguishing friendly jokes/banter/polite disagreements from suspected harassment, intimidation, and threats.
   - Repeated sender pattern detection, Smart Filtering actions (`hide`, `highlight`, `review`), explainable moderation reasons, and one-click **False-Positive Restoration** / appeals.

5. **Cross-Module Intelligence (`/app/home`, `/app/activity`, `/app/profile`)**
   - **Unified Safety Intelligence Dashboard** aggregating status across all 4 modules.
   - **Unified Physical & Digital Threat Timeline** with source-module filters and user-controlled deletion.
   - **Contextual Safety Recommendations** linking events directly to redaction, filtering, peer sync, or SOS controls.

---

## Running Locally (Windows PowerShell)

```powershell
# Add Node to PATH if PowerShell does not recognize node/npm.cmd:
$env:PATH = "$env:LOCALAPPDATA\Programs\nodejs;$env:PATH"

cd C:\Users\DELL7430\.gemini\antigravity\scratch\velo-security

# 1. Seed demo data (if not already seeded)
npm.cmd --prefix backend run seed

# 2. Start Backend (http://localhost:4000)
npm.cmd --prefix backend run dev

# 3. In a second PowerShell window, start Frontend (http://localhost:5173)
npm.cmd --prefix frontend run dev
```

### Demo Credentials
- **Email:** `ananya@velo.demo`
- **Password:** `VeloSafe@2026`
- **Real Cancellation PIN:** `2580`
- **Silent Duress PIN:** `9119`

---

## Database Schema (`backend/src/db/sqliteSchema.ts`)

SQLite (`node:sqlite` with `WAL` journal mode and `busy_timeout = 5000`) tables:
- `users`, `user_profiles`, `user_preferences`, `consent_records`, `audit_logs`, `notifications`
- `emergency_contacts`, `biometric_signal_profiles`, `emergency_events`, `emergency_acknowledgements`, `emergency_timeline_entries`
- `mesh_devices`, `mesh_messages`
- `doxxing_preferences`, `doxxing_scans`
- `harassment_preferences`, `harassment_messages`
- `unified_threat_events`

## API Endpoints (`/api/v1`)
- `GET /health`
- `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PUT /auth/profile`, `PUT /auth/preferences`, `PUT /auth/pins`, `POST /auth/webauthn/challenge`, `POST /auth/webauthn/register`, `POST /auth/onboarding`, `DELETE /auth/account`
- `GET|POST /emergency/contacts`, `DELETE /emergency/contacts/:id`, `GET|PUT /emergency/profile`, `POST /emergency/assess`, `POST /emergency/sos`, `POST /emergency/sos/:id/escalate`, `POST /emergency/sos/:id/acknowledge`, `POST /emergency/sos/:id/cancel-with-pin`, `POST /emergency/sos/:id/resolve`, `GET /emergency/status`
- `GET|POST /mesh/devices`, `GET /mesh/messages`, `POST /mesh/relay`, `POST /mesh/messages/:id/ack`
- `GET|PUT /doxx/preferences`, `POST /doxx/scan`, `GET /doxx/scans`, `POST /doxx/scans/:id/report`, `DELETE /doxx/scans/:id`
- `GET|PUT /harassment/preferences`, `POST /harassment/analyze`, `GET /harassment/messages`, `POST /harassment/messages/:id/feedback`
- `GET /safety/dashboard`, `GET /safety/timeline`, `DELETE /safety/timeline/:id`
- `GET /notifications`, `POST /notifications/read-all`, `GET /notifications/stream`
