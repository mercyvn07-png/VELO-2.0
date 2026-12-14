# VELO — Latest Implementation Report (hackZ'26)

**Audit Target Directory:** `C:\Users\DELL7430\.gemini\antigravity\scratch\velo-security`  
**Audit Date:** 2026-12-15  
**Hackathon:** hackZ'26  
**Theme:** Women's Safety & Digital Security  
**Tagline:** *Beyond Physical Safety. Towards Complete Digital Freedom.*

---

## 1. Project Overview

### Metadata
- **Project Name:** VELO
- **Hackathon & Theme:** hackZ'26 — Women's Safety & Digital Security
- **Tagline:** *Beyond Physical Safety. Towards Complete Digital Freedom.*
- **Current Development Status:** Functional full-stack prototype built around four focused safety/security pillars, SQLite persistence, bilingual (`EN` / `தமிழ்`) localization, and transparent differentiation between live in-app features, local browser prototypes, and simulated hardware/external services.

### Problem Being Addressed
Women's safety tools are commonly fragmented: physical SOS apps focus only on pressing a panic button (which may be impossible under coercion or useless without internet), while online digital safety (preventing doxxing before sharing sensitive personal details, stripping photo EXIF GPS metadata, and filtering online harassment across regional languages such as Tamil) sits outside emergency workflows.

### Target Users
- **Primary users (`role: 'user'`):** Women seeking unified physical emergency response, low/no-internet backup workflows, pre-publish PII/EXIF protection, and contextual harassment filtering in English and Tamil.
- **Secondary operational role (`role: 'admin'`):** Defined in backend authentication/schema (`users.role`, `requireRole` in `backend/src/middleware/auth.ts`), though no admin dashboard UI or admin-only routes are currently wired in this refactored build.

### Simple-Language Summary
VELO brings four protection tools into one private web app available in English and Tamil:
1. **Smart Emergency SOS:** Press one button to alert trusted contacts in sequence, test multi-signal check-in prompts (`DeviceMotion` shake + demo wearable stress), use a **Silent Duress PIN** that fakes cancellation on screen while secretly marking an emergency `CRITICAL` on the server, and access quick India `112`/`181` dialer and SMS deep-links.
2. **Encrypted Emergency Mesh:** Encrypts emergency packets in the browser (`AES-GCM`), sends them live across same-origin browser tabs (`BroadcastChannel`), queues them locally when offline, and deduplicates duplicate relays on the backend using `packetId` (with multi-hop phone BLE hardware clearly labelled as simulated).
3. **Anti-Doxxing Shield:** Scans user-pasted posts/bios for phone numbers, emails, Aadhaar/PAN IDs, street addresses/PINs/coordinates, and `@handles`/workplace clues, flags dangerous combinations, generates a redacted version, and strips JPEG/PNG `EXIF`/text metadata.
4. **AI Harassment Filter:** Evaluates English and Tamil messages using explainable rule-based contextual checks (distinguishing jokes/polite disagreements from threats and repeated harassment) and lets users restore false positives.

### Technical Summary
VELO uses a decoupled two-workspace TypeScript architecture:
- **Frontend (`frontend/`):** React 18 + Vite 6 + Tailwind CSS SPA using Context API (`AppContext`), `react-router-dom` v7 routes across 7 primary navigation sections, native Web APIs (`crypto.subtle` AES-GCM & SHA-256, `BroadcastChannel`, `navigator.geolocation`, `DeviceMotionEvent`, `navigator.getBattery`, `EventSource` SSE, `speechSynthesis`), and a 1:1 key-parity English/Tamil dictionary.
- **Backend (`backend/`):** Node.js v22 + Express 4 REST API (`api/v1`) secured with `helmet`, `cors`, `express-rate-limit`, `jsonwebtoken` (JWT), `bcryptjs`, and `zod` schema validation, backed by Node's built-in `node:sqlite` (`DatabaseSync` in `WAL` mode) initialized cleanly from `backend/src/db/sqliteSchema.ts`.

---

## 2. Technology Stack (Verified Actual Usage)

| Category | Technology | Where Used | Why Used | Dependent VELO Modules |
|---|---|---|---|---|
| **Language** | TypeScript (`^5.7.3`) | `backend/src/**`, `frontend/src/**` | Compile-time type safety across API contracts, database row mappings, and UI state | Entire backend & frontend |
| **Runtime** | Node.js (`v22.23.5`, `node:sqlite`, `node:crypto`, `node:test`) | `backend/src/**`, `backend/tests/**` | Runs Express server, built-in zero-native-compile SQLite, SHA-256 hashing, `node:test` runner | Backend API, Anti-Doxx SHA-256 hashing, Mesh key fingerprint, Automated tests |
| **Frontend Framework** | React (`^18.3.1`), React DOM (`^18.3.1`) | `frontend/src/App.tsx`, `context/`, `pages/`, `components/` | Component architecture and shared stateful security dashboard | All 7 UI sections & public/auth pages |
| **Frontend Build / Dev** | Vite (`^6.1.0`), `@vitejs/plugin-react` (`^4.3.4`) | `frontend/vite.config.ts`, `frontend/package.json` | Fast dev HMR + `/api` proxy to `localhost:4000` + production bundling | Entire frontend |
| **Routing** | `react-router-dom` (`^7.1.5`) | `frontend/src/App.tsx`, `LayoutShell.tsx` | Declarative client-side routing and `<RequireAuth>` route protection | Public auth pages & `/app/*` workspace |
| **Styling & Icons** | Tailwind CSS (`^3.4.17`), PostCSS, Autoprefixer, `lucide-react` (`^0.475.0`), `clsx` (`^2.1.1`) | `frontend/src/index.css`, `tailwind.config.js`, all pages | Dark/light CSS variables, high-contrast/font-scale classes, accessible UI icons | Global design system & all pages |
| **Backend Framework** | Express (`^4.21.2`) | `backend/src/app.ts`, `backend/src/routes/*.ts` | REST endpoints under `/api/v1` and Server-Sent Events (SSE) notifications stream | All backend routes |
| **Database** | `node:sqlite` (`DatabaseSync`, `PRAGMA journal_mode = WAL`) | `backend/src/db/database.ts`, `sqliteSchema.ts`, `seed.ts` | Zero-config relational persistence & foreign-key integrity | All 18 SQLite tables |
| **Optional/Stubbed DB Client** | `@supabase/supabase-js` (`^2.49.1`) | `backend/src/db/database.ts:4,29-36` | Initializes a `SupabaseClient` only if `DB_MODE=supabase` & keys are set; **not queried by any route** | Optional future DB adapter only |
| **Validation & Env** | `zod` (`^3.24.2`), `dotenv` (`^16.4.7`) | `backend/src/routes/*.ts`, `backend/src/config/env.ts` | Request payload validation and `.env` loading | Auth, Emergency, Mesh, Anti-Doxx, Harassment routes |
| **Auth & Password/PIN Hashing** | `jsonwebtoken` (`^9.0.2`), `bcryptjs` (`^2.4.3`), `uuid` (`^11.1.0`) | `backend/src/middleware/auth.ts`, `routes/auth.routes.ts`, `emergency.routes.ts` | Stateless Bearer JWT auth + salted bcrypt hashes for passwords, Real PINs, Duress PINs | Authentication & SOS PIN verification |
| **API Hardening** | `helmet` (`^8.0.0`), `cors` (`^2.8.5`), `express-rate-limit` (`^7.5.0`) | `backend/src/app.ts` | Security headers, origin restriction, 150 req/15 min rate limit on `/auth`, `/emergency`, `/mesh` | HTTP API boundary |
| **Browser Crypto & Networking APIs** | Web Crypto API (`crypto.subtle` AES-GCM 256 & SHA-256), `BroadcastChannel`, `EventSource` (SSE), `localStorage` | `frontend/src/lib/meshCrypto.ts`, `lib/api.ts`, `context/AppContext.tsx` | Client-side mesh encryption, live same-origin tab broadcast, offline queues, real-time notifications | Module 1 (offline SOS), Module 2 (mesh relay), SSE notifications |
| **Device / Sensor Browser APIs** | `navigator.geolocation`, `DeviceMotionEvent`, `navigator.getBattery`, `navigator.connection`, `speechSynthesis`, `window.PublicKeyCredential` (feature check only) | `frontend/src/context/AppContext.tsx`, `pages/EmergencySosPage.tsx`, `SafetyCentreProfilePages.tsx` | Captures GPS/network/battery/motion shake telemetry when permitted; voice guidance TTS | Module 1 telemetry & accessibility |
| **AI / Security Algorithms** | Deterministic rule engines (no external LLM/ML runtime) | `backend/src/services/biometricDistressEngine.ts`, `antiDoxxEngine.ts`, `harassmentFilterEngine.ts` | Explainable threshold scoring, PII regex + compound triangulation rules, JPEG/PNG metadata binary parser, EN/TA contextual text classification | Modules 1, 3, and 4 |
| **Dev & Test Tooling** | `tsx` (`^4.19.3`), `node:test`, `node:assert/strict`, `node:http` | `backend/package.json`, `backend/tests/veloSecurity.test.ts`, `i18nParity.test.ts` | Runs TypeScript backend dev/seed and integration/i18n test suites | Backend verification |

*Note on installed vs used packages:* No unused transport libraries (`leaflet`, `react-leaflet`, `tesseract.js`, `recharts`) remain in `backend/package.json` or `frontend/package.json`. `@supabase/supabase-js` is imported in `backend/src/db/database.ts` (`getSupabaseClient`), though no route currently executes Supabase queries.

---

## 3. Detailed Implementation of the Four Modules

### Module 1: Biometric Distress / SOS Signals

- **Distress Detection & Sensor Inputs:**
  - Explicit **manual/discreet SOS trigger** via `triggerOneTapSos` (`frontend/src/context/AppContext.tsx:266-346`) and UI controls on the Dashboard, Sidebar/Mobile Header SOS buttons, and `EmergencySosPage.tsx`.
  - **Real device sensors (browser-dependent):** Optional `DeviceMotionEvent` listener (`EmergencySosPage.tsx:76-90`, acceleration magnitude `> 28 m/s²` sets `motion_shake_burst: true` and shows confirmation feedback), `navigator.geolocation` (1.8s bounded timeout), `navigator.getBattery()`, and `navigator.connection.effectiveType`.
  - **Interactive simulated/demo inputs:** Checkboxes in `EmergencySosPage.tsx:469-475` let users combine `motion_shake_burst`, `demo_stress_variance` (simulated heart-rate spike), `webauthn_verified_panic`, `sustained_inactivity`, and `manual_sos`.
  - **WebAuthn status:** Backend generates cryptographic challenges (`crypto.randomBytes(32).toString('base64url')`, `auth.routes.ts:289-303`) and stores credential records (`auth.routes.ts:305-324`). However, frontend `EmergencySosPage.tsx:161-177` and `SafetyCentreProfilePages.tsx:89-105` do **not** call `navigator.credentials.create()` or `navigator.credentials.get()`—only feature detection (`window.PublicKeyCredential`) plus pseudo-credential registration exist. Moreover, `SafetyCentreProfilePages.tsx:97` sends `publicKeySummary` instead of `publicKey`, causing HTTP 400 validation failure on `/webauthn/register` (documented in Section 9).
- **Algorithms (`backend/src/services/biometricDistressEngine.ts:33-62`):**
  - `assessAdaptiveDistress` deduplicates signals, checks `isManual || signalCount >= clamp(requiredSignalCount, 1..4)`, requires confirmation (`requiresConfirmation = !isManual && thresholdMet`), elevates to `CRITICAL` if `responseContext === 'high_alert'` or `signalCount >= 3` (otherwise `HIGH`), and always attaches a `scientificLimitationNotice`.
- **Emergency Activation, Contacts & Escalation (`backend/src/routes/emergency.routes.ts:13-54, 151-292`):**
  - Triggering `POST /api/v1/emergency/sos` writes `emergency_events`, inserts `SOS_INITIATED` into `emergency_timeline_entries`, reads `emergency_contacts` ordered by `is_primary DESC, priority_order ASC`, seeds tier 1 (`notification_attempted`, `in_app_or_simulated_sms`) and lower tiers (`alert_initiated`, `queued_next_tier`) into `emergency_acknowledgements`, dispatches an in-app SSE notification, and logs to `unified_threat_events`.
  - `POST /sos/:id/escalate` increments `escalation_stage`, sets status `escalating`, and updates pending contacts with `cascade_tier <= nextStage`.
  - `POST /sos/:id/acknowledge` allows explicit demo acknowledgement (`acknowledged` / `delivery_failed`). Real SMS/carrier dispatch is **not integrated**; `EmergencySosPage.tsx` exposes `tel:112`, `tel:181`, and `sms:?body=...` device deep-links instead.
- **Location Handling & Freshness:**
  - Coordinates (`last_lat`, `last_lng`, `last_accuracy_m`), `location_is_live`, `location_freshness` (`current` | `delayed` | `unavailable`), and `last_location_at` are stored on `emergency_events` (`sqliteSchema.ts:90-95`) and rendered with freshness labels (`EmergencySosPage.tsx:328-334`).
  - When offline (`!navigator.onLine`), `triggerOneTapSos` stores drafts in `localStorage` (`velo_offline_sos_queue`, `api.ts:51-70`) and replays them to `POST /emergency/sos` with `location_freshness: 'delayed'` / `'unavailable'` once `online` fires (`AppContext.tsx:128-158`).
- **Accidental Activation & Silent Duress PIN (`emergency.routes.ts:295-339`):**
  - `POST /sos/:id/cancel-with-pin` compares submitted 4–6 digit PIN against `duress_pin_hash` and `real_pin_hash` via `bcrypt.compareSync`:
    - **Duress PIN match (`9119` in seed):** Updates `emergency_events` to `severity = 'CRITICAL', silent_duress = 1, trigger_mode = 'duress_pin', status = 'ui_cancelled_duress'`, logs `SILENT_DURESS_ESCALATED` in `audit_logs`, and returns `{ cancelled: true, uiStatus: 'cancelled' }` so UI renders a safe green `"Alert Cancelled — Returning to Normal Mode"` banner (`EmergencySosPage.tsx:271-280`).
    - **Real PIN match (`2580` in seed):** Sets `status = 'cancelled_false_alarm'` and `resolved_at`.
- **Evidence & Code Map:** `EmergencySosPage.tsx`, `AppContext.tsx`, `emergency.routes.ts`, `biometricDistressEngine.ts`, tables `biometric_signal_profiles`, `emergency_contacts`, `emergency_events`, `emergency_acknowledgements`, `emergency_timeline_entries`.
- **Current Limitations:** No real wearable heart-rate BLE ingestion; no server-side timer auto-triggering contact cascade on missed check-in; no live Twilio/SMS provider call; WebAuthn cryptographic verification incomplete + frontend payload bug (`publicKeySummary`).
- **Actual Innovations:** Silent Duress PIN dual-outcome flow + Multi-signal adaptive confirmation engine with explicit scientific-limitation safeguards.

---

### Module 2: Encrypted Emergency Mesh Networks

- **Communication Architecture & P2P Reality (`frontend/src/lib/meshCrypto.ts`, `pages/MeshNetworkPage.tsx`, `backend/src/routes/mesh.routes.ts`):**
  - **What is real:**
    1. **Client-side encryption (`meshCrypto.ts:21-59`):** Uses native browser `crypto.subtle` to compute a `SHA-256` digest and encrypt a JSON payload using **`AES-GCM`** with a random 12-byte IV (`crypto.getRandomValues`).
    2. **Local browser P2P (`meshCrypto.ts:61-75`):** Broadcasts encrypted packets across **open browser tabs on the same origin** via the Web `BroadcastChannel('velo_mesh_v1')` API (`subscribeMeshChannel` updates live UI detections in `MeshNetworkPage.tsx:46-57`).
    3. **Offline store-and-forward queue (`meshCrypto.ts:77-94`):** Saves encrypted `EncryptedMeshPacket` objects in `localStorage` (`velo_mesh_offline_queue_v1`) when offline or when "Queue Offline Demo" is clicked, syncing via `POST /api/v1/mesh/relay` when back online.
    4. **Relay deduplication (`mesh.routes.ts:77-91`):** Queries `mesh_messages` by `packet_id`; if multiple peers relay the same `packetId`, increments `relay_peer_count` and returns `{ deduplicated: true }` without creating duplicate SOS escalations.
  - **What is simulated / NOT implemented:**
    1. **No WebRTC `RTCPeerConnection`:** Despite `mesh_devices.capability_mode` naming `'webrtc_broadcast'`, `meshCrypto.ts` does **not** use `RTCPeerConnection` or DataChannels—local P2P runs purely on same-origin `BroadcastChannel`.
    2. **No BLE / Wi-Fi Direct / radio-off hardware mesh:** Browsers cannot broadcast raw BLE advertisement mesh frames when cellular/Wi-Fi are disabled. Multi-hop BLE relaying (`simulated_mesh`, `simulated_ble_peer` node `VELO-NODE-9B2C`) is an interactive simulation and explicitly disclosed in `MeshNetworkPage.tsx:169-174` and `mesh.routes.ts:18-19`.
    3. **Fixed prototype AES key:** `getDemoMeshKey()` (`meshCrypto.ts:21-26`) imports a hardcoded 32-byte ASCII seed (`'VELO_LOCAL_MESH_AES_GCM_KEY_V1_32B'`) rather than per-circle ECDH key exchange.
- **Discovery, Identity, Priority & Acknowledgements:**
  - `POST /api/v1/mesh/devices` issues pseudonymous node IDs (`VELO-NODE-XXXX`) and truncated SHA-256 key fingerprints instead of exposing phone numbers/names (`mesh.routes.ts:29-47`).
  - `GET /mesh/messages` sorts `'emergency'` priority packets ahead of `'normal'` packets (`mesh.routes.ts:52`).
  - Priority `'emergency'` packets reaching `/mesh/relay` automatically insert an `active` `CRITICAL` row (`trigger_mode = 'mesh_relay'`) in `emergency_events` and log to `unified_threat_events` (`mesh.routes.ts:94-116`).
  - `POST /mesh/messages/:id/ack` updates `delivery_state = 'acknowledged'`.
- **Evidence & Code Map:** `MeshNetworkPage.tsx`, `meshCrypto.ts`, `mesh.routes.ts`, tables `mesh_devices`, `mesh_messages`.

---

### Module 3: Anti-Doxxing Algorithms

- **Detectable Personal Identifiers (`backend/src/services/antiDoxxEngine.ts:62-100`):**
  - Strictly deterministic **RegExp** rule engine controlled per-user via `doxxing_preferences` (`detectPhones`, `detectEmails`, `detectIds`, `detectAddresses`, `detectHandlesWorkplace`):
    1. `phone`: Indian mobile & international formats (`+91...`, `[6-9]\d{9}`).
    2. `email`: RFC-like email patterns.
    3. `id_number`: 12-digit Aadhaar (`\d{4}[\s-]?\d{4}[\s-]?\d{4}`) & 10-char PAN (`[A-Z]{5}\d{4}[A-Z]`).
    4. `address_location`: `No./Flat/Door/House/Plot/Apt ... Street/St/Road/.../Nagar/Colony`, 6-digit Indian PIN codes starting with `6` (`\b6\d{5}\b`), and decimal lat/lng coordinates.
    5. `handle_workplace`: `@username` social handles and `"works at / studying at / hostel at / office at ..."` phrases.
- **Algorithms: Compound Pattern Detection, Risk Scoring, Redaction & EXIF Scrubbing:**
  - **Not NLP/ML:** Uses regex matching + rule-based combination multipliers (`antiDoxxEngine.ts:105-120`).
  - **Compound Exposure Patterns (`patternFlags`):**
    - `address_location` + (`phone` or `handle_workplace`) -> *"Compound Physical-Digital Link: Location details paired with contact/@handle create stalker triangulation risk."*
    - `id_number` + (`phone` or `email`) -> *"Identity Takeover Pattern"*
    - 3+ distinct categories -> *"Multi-Attribute Exposure"*
  - **Risk Score (`0–100`):** `min(100, categories.length * 22 + patternFlags.length * 16 + (has id_number or address_location ? 14 : 0))`, classified into `low` (<20), `moderate` (20–44), `high` (45–74), `critical` (≥75).
  - **Privacy-Preserving Storage (`antidoxx.routes.ts:96-114`):** **Raw PII text is NOT stored in `doxxing_scans`**—only `redacted_preview`, `hashed_tokens_json` (SHA-256 of each matched token via `node:crypto`), `findings_explanation_json` (category + reason + count; **note:** `AntiDoxxPage.tsx:197` renders `ex.maskedSample`, which is omitted in the backend `DoxxFinding` interface), `pattern_flags_json`, and `recommended_actions_json`.
  - **Image Metadata Scrubber (`stripImageMetadata`, `antiDoxxEngine.ts:148-199`):** Parses raw **JPEG** headers stripping `APP1–APP15` (`0xE1–0xEF`, which carry EXIF/GPS/XMP) and `COM` (`0xFE`) segments, and parses **PNG** chunks stripping `eXIf`, `tEXt`, `zTXt`, and `iTXt` chunks.
- **Review & Reporting:** Users can toggle categories (`PUT /doxx/preferences`), copy `redactedPreview`, report an exposure (`POST /doxx/scans/:id/report`), or delete a scan (`DELETE /doxx/scans/:id`). Scans scoring `>= 20` create an entry in `unified_threat_events` (`antidoxx.routes.ts:116-126`).
- **Current Limitations:** Purely regex-based (non-`6xxxxx` postal codes like Delhi `110001` or Mumbai `400001` are missed by `\b6\d{5}\b`; Tamil script addresses are not matched); `cleanedImageBase64` returned by `POST /doxx/scan` is confirmed via a badge (`result.exifStripped`) in `AntiDoxxPage.tsx:184-187`, but no "Download Scrubbed Image" button is rendered in the UI.

---

### Module 4: AI-Driven Harassment Filtering

- **Detection Mechanism (`backend/src/services/harassmentFilterEngine.ts:19-120`):**
  - **Rule-based / Heuristic Engine (No ML/LLM library or neural model is used):** Explainable keyword/phrase regex scoring + contextual dampeners + database sender history query.
- **Supported Classifications & Severity Levels (`sqliteSchema.ts:207-209`):**
  - Classes: `safe`, `joke_banter`, `disagreement`, `suspected_harassment`, `targeted_harassment`, `threat`.
  - Risk Levels: `none`, `low`, `moderate`, `high`, `critical`.
- **Contextual Analysis & Multilingual (English + Tamil) Support:**
  - Script detector detects `'ta'` (`[\u0B80-\u0BFF]`), `'en'` (`[A-Za-z]`), or `'mixed'`.
  - **Dampeners:** Friendly banter/idioms (`haha`, `lol`, `killed it at`, `crush it`, `சும்மா`, `நகைச்சுவை`, `விளையாட்டாக`) and polite disagreement (`i disagree`, `respectfully`, `கருத்து வேறுபாடு`) suppress false positives unless explicit harm/blackmail phrasing co-occurs.
  - **Threat & Harassment Rules (EN + தமிழ்):** Matches stalking/blackmail (`know where you live`, `you will regret it`, `leak your photo`, `வீட்டுக்கு வரவா`, `வீடு தெரியும்`, `புகைப்படத்தை வெளியிடுவேன்`, `அசிங்கமா போயிடும்`) and abusive intimidation phrases (`send nudes`, `watch your back`, `தேவடியாள்`, `மூடு வாயை`, `அமைதியா இரு இல்லனா`).
  - **Repeat Sender Pattern:** `harassment.routes.ts:73-75` counts prior rows from `sender_alias` for that user; `>= 2` flagged messages append repeat-pattern explanation, and `>= 3` intrusive prompts elevate to `suspected_harassment`.
  - **Important Minor Code Note:** `harassment_preferences` stores `enable_tamil` and `enable_english` booleans (`sqliteSchema.ts:195-196`), and `GET/PUT /harassment/preferences` reads/saves them, but `classifyHarassmentText` does not filter by those booleans during classification.
- **Smart Filtering Actions, Review & False-Positive Handling (`AiHarassmentPage.tsx`, `harassment.routes.ts:134-163`):**
  - User-selectable filter modes (`hide`, `highlight`, `review`) and sensitivity (`relaxed`, `balanced`, `strict`).
  - In `AiHarassmentPage.tsx:266-277`, messages with `filter_action_applied === 'hide'` are collapsed behind a `"Reveal"` toggle.
  - Users can click **Restore False Positive** (`userFeedback: 'false_positive_restored'` -> sets `filter_action_applied = 'none'`), **Confirm Abuse / Report** (`confirmed_abuse`), or **Send to Review** (`appealed`).

---

## 4. Cross-Module Integration

All four modules are genuinely connected in code (not merely UI links):

1. **Unified Safety Intelligence Dashboard (`/app/home` -> `GET /api/v1/safety/dashboard`):** Queries `emergency_events`, `emergency_contacts`, `biometric_signal_profiles`, `mesh_devices`, `mesh_messages`, `doxxing_scans`, `harassment_messages`, and `unified_threat_events` to render live cross-module cards (`HomeDashboardPage.tsx`) and dynamically compute prioritized recommendations (`timeline.routes.ts:35-75`).
2. **Unified Threat Timeline (`/app/activity` -> `GET /api/v1/safety/timeline`):** Shared service `recordUnifiedThreatEvent` (`unifiedTimelineService.ts`) is invoked directly by:
   - Module 1: `POST /emergency/sos` (`emergency.routes.ts:229-237`)
   - Module 2: `POST /mesh/relay` when `priority === 'emergency'` (`mesh.routes.ts:107-115`)
   - Module 3: `POST /doxx/scan` when `riskScore >= 20` (`antidoxx.routes.ts:117-125`)
   - Module 4: `POST /harassment/analyze` when `riskLevel` is `moderate`/`high`/`critical` (`harassment.routes.ts:106-114`)
3. **Mesh-to-SOS Automatic Escalation:** A `priority: 'emergency'` encrypted packet arriving at `POST /api/v1/mesh/relay` creates a real `CRITICAL` `emergency_events` row (`trigger_mode = 'mesh_relay'`, `mesh.routes.ts:94-105`), which surfaces in Module 1's active emergency view.
4. **Centralised Notifications & SSE Stream:** `dispatchNotification` (`notificationService.ts`) persists notifications and pushes SSE events (`emitToUser` in `realtime.ts`), consumed in `AppContext.tsx:203-216` via `EventSource('/api/v1/notifications/stream?token=...')`.
5. **Shared Auth, Preferences, Language & Privacy Controls:** Single JWT token (`velo_token`), global `AppContext` (`lang`, `theme`, `highContrast`, `fontScale`), unified consent table (`consent_records`), and cascade account deletion (`ON DELETE CASCADE`).

---

## 5. System Architecture

### Text-Based Architecture Diagram

```text
+-----------------------------------------------------------------------------+
|                    CLIENT (React 18 + Vite 6 + Tailwind)                    |
|                                                                             |
|  +-----------------------+    +------------------------------------------+  |
|  | AppContext (Global)   |    | Browser Native Security & Sensor APIs    |  |
|  | - Auth/JWT Session    |    | - Web Crypto AES-GCM & SHA-256 (Mesh)    |  |
|  | - EN / TA Dictionary  |    | - BroadcastChannel 'velo_mesh_v1' (P2P)  |  |
|  | - Theme/HC/FontScale  |    | - Geolocation / DeviceMotion / Battery   |  |
|  | - Offline SOS Queue   |    | - localStorage Offline Queues            |  |
|  | - SSE EventSource     |    | - tel:112 & sms: Carrier Fallback Links  |  |
|  +-----------+-----------+    +--------------------+---------------------+  |
|              |                                     |                        |
|              +------------------+------------------+                        |
|                                 | HTTPS/HTTP JSON (Bearer JWT)              |
+---------------------------------|-------------------------------------------+
                                  v
+-----------------------------------------------------------------------------+
|                BACKEND API SERVER (Node.js v22 + Express 4)                 |
|                                                                             |
|  [Helmet Security Headers] -> [CORS] -> [Rate Limiter: auth/emergency/mesh] |
|  -> [Zod Validation] -> [JWT authenticate() + active account check]         |
|                                                                             |
|  +-----------------+ +----------------+ +---------------+ +--------------+  |
|  | /emergency      | | /mesh          | | /doxx         | | /harassment  |  |
|  | DistressEngine  | | Dedup PacketId | | AntiDoxxEng.  | | FilterEngine |  |
|  | Duress/Real PIN | | ->Auto SOS     | | EXIF Scrubber | | EN/TA Context|  |
|  +--------+--------+ +-------+--------+ +-------+-------+ +------+-------+  |
|           |                  |                  |                |          |
|           +------------------+--------+---------+----------------+          |
|                                       v                                     |
|  +-------------------------+   +-----------------------+                    |
|  | UnifiedTimelineService  |   | Notification + SSE    |                    |
|  | & /safety/dashboard     |   | (realtime.ts)         |                    |
|  +------------+------------+   +-----------+-----------+                    |
|               |                            |                                |
|               +-------------+--------------+                                |
|                             v                                               |
|  +-----------------------------------------------------------------------+  |
|  | SQLite DatabaseSync (WAL mode, busy_timeout=5000, FK=ON)              |  |
|  | 18 Tables in backend/data/velo_security.db (or :memory: in node:test) |  |
|  +-----------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------+
```

### Module Data Flows

1. **Module 1 (Biometric SOS):** Browser `DeviceMotionEvent` / UI signals -> `POST /emergency/assess` -> `assessAdaptiveDistress` -> confirmation UI -> `POST /emergency/sos` (or `localStorage` queue if offline) -> `emergency_events` + `emergency_acknowledgements` + `unified_threat_events` + SSE `notification`. Cancellation submits PIN -> `POST /sos/:id/cancel-with-pin` -> `bcrypt` check against `duress_pin_hash` (silent `CRITICAL`) or `real_pin_hash` (safe resolve).
2. **Module 2 (Mesh Network):** Plaintext alert -> `encryptMeshPayload` (`AES-GCM` + `SHA-256`) -> `BroadcastChannel('velo_mesh_v1')` (cross-tab P2P) + `localStorage` queue (if offline) OR `POST /mesh/relay` -> duplicate check on `mesh_messages.packet_id` -> if new & emergency, creates `emergency_events` + `unified_threat_events`.
3. **Module 3 (Anti-Doxxing):** Draft text + optional image -> `FileReader` Base64 -> `POST /doxx/scan` -> `analyzeContentExposure` (regex + compound flags + SHA-256 token hashes) + `stripImageMetadata` (JPEG `APPx`/`COM` & PNG text/EXIF chunk removal) -> saves redacted preview & hashes to `doxxing_scans` + logs `unified_threat_events` if `riskScore >= 20`.
4. **Module 4 (AI Harassment):** Message text + `senderAlias` -> `POST /harassment/analyze` -> counts prior rows for sender in `harassment_messages` -> `classifyHarassmentText` (EN/TA script detect + banter/disagreement dampeners + threat/harassment regex + repeat escalation) -> inserts `harassment_messages` + `unified_threat_events` -> UI applies `hide`/`highlight`/`review`; user feedback triggers `POST /harassment/messages/:id/feedback`.

---

## 6. Database and API Analysis

### Database Tables (`backend/src/db/sqliteSchema.ts`) — 18 Tables
1. `users`: Credentials (`password_hash`), role (`user`|`admin`), account status, onboarding & privacy timestamp.
2. `user_profiles`: Full/display name, city, `real_pin_hash`, `duress_pin_hash`, `webauthn_credential_id`/`public_key`/`counter`/`challenge`, `preferred_language` (`en`|`ta`).
3. `user_preferences`: `theme`, `high_contrast`, `font_scale`, `voice_assisted`, explicit consent flags (`biometric_consent_granted`, `sensor_consent_granted`, `location_consent_granted`), escalation wait, data retention days.
4. `emergency_contacts`: Trusted contacts (`priority_order`, `is_primary`).
5. `biometric_signal_profiles`: Signal toggles, `required_signal_count`, `confirmation_window_sec`, `response_context`.
6. `emergency_events`: Trigger mode, `severity` (`HIGH`|`CRITICAL`), `silent_mode`, `silent_duress`, status, signal JSON, last coords/accuracy/freshness, network, battery, escalation stage.
7. `emergency_acknowledgements`: Contact cascade tier status (`alert_initiated`, `notification_attempted`, `acknowledged`, etc.).
8. `emergency_timeline_entries`: Per-SOS chronological log (`SOS_INITIATED`, `CASCADE_ESCALATED`, `CONTACT_STATUS`, `SILENT_DURESS_ESCALATION`).
9. `mesh_devices`: Pseudonymous node IDs, key fingerprints, `capability_mode`, `is_simulated`.
10. `mesh_messages`: Unique `packet_id`, sender/recipient pseudo IDs, priority, transport mode, `ciphertext_b64`, `iv_b64`, `hop_count`, `relay_peer_count`, `delivery_state`, optional `emergency_event_id`.
11. `doxxing_preferences`: 5 boolean sensitivity category flags + `auto_mask_before_share`.
12. `doxxing_scans`: `risk_score`, `risk_level`, category/pattern/findings JSON, `redacted_preview`, `hashed_tokens_json` (no raw PII), `exif_stripped`, `review_status`.
13. `harassment_preferences`: `filter_mode` (`hide`|`highlight`|`review`), `sensitivity` (`relaxed`|`balanced`|`strict`), language toggles.
14. `harassment_messages`: Sender alias, detected language, `message_text`, `classification`, `confidence_score`, `risk_level`, `repeat_pattern_count`, explanations, filter action, `user_feedback`, `appeal_note`.
15. `unified_threat_events`: Cross-module events (`biometric_sos`|`mesh_network`|`anti_doxx`|`ai_harassment`), severity, title, summary, recommended action, target route.
16. `notifications`: User alerts with read state & channel label.
17. `consent_records`: Timestamped consent grant/revoke log (`privacy_terms`, `biometric_sos`).
18. `audit_logs`: Security audit trail (`USER_REGISTERED`, `USER_LOGIN`, `SECURITY_PINS_UPDATED`, `SILENT_DURESS_ESCALATED`, `MESH_PACKET_RELAYED`, `ANTIDOXX_SCAN_SAVED`, `HARASSMENT_MESSAGE_ANALYZED`, `HARASSMENT_FEEDBACK_RECORDED`).

### API Endpoints (`/api/v1`)

| Method & Path | Purpose | Auth | Request Body / Query | Response Structure | Connected Frontend | Status |
|---|---|---|---|---|---|---|
| `GET /health` | Health, 4-pillar catalog & integration audit | Public | — | `{ status, app, tagline, pillars, integrations, featureAudit }` | `SafetyCentreProfilePages.tsx` | **Fully Functional** |
| `POST /auth/register` | User signup + initial prefs/consent | Public | `{ email, phone?, password, fullName, preferredLanguage, privacyAccepted: true }` | `{ token, user }` | `PublicAuthPages.tsx` (`SignupPage`) | **Fully Functional** |
| `POST /auth/login` | Email/password sign-in | Public | `{ email, password }` | `{ token, user, preferences }` | `AppContext.tsx`, `LoginPage` | **Fully Functional** |
| `GET /auth/me` | Fetch user, prefs & consent records | JWT | — | `{ user, preferences, consents }` | `AppContext.tsx` | **Fully Functional** |
| `PUT /auth/profile` | Update name, phone, city, language | JWT | `{ fullName?, phone?, city?, preferredLanguage? }` | `{ updated: true }` | `AppContext.tsx`, `ProfileSettingsPage` | **Fully Functional** |
| `PUT /auth/preferences` | Update theme/a11y/consents + log consent | JWT | `{ theme?, highContrast?, fontScale?, biometricConsentGranted?, ... }` | `{ updated: true }` | `ProfileSettingsPage`, `OnboardingPage` | **Fully Functional** |
| `PUT /auth/pins` | Set distinct bcrypt Real & Duress PINs | JWT | `{ realPin, duressPin }` | `{ updated: true }` | `OnboardingPage`, `ProfileSettingsPage` | **Fully Functional** |
| `POST /auth/webauthn/challenge` | Generate & store WebAuthn challenge | JWT | `{}` | `{ challenge, rp, user, credentialId }` | `EmergencySosPage`, `ProfileSettingsPage` | **Partially Functional** (no navigator attestation) |
| `POST /auth/webauthn/register` | Store WebAuthn credential info | JWT | `{ credentialId, publicKey, counter? }` | `{ registered: true, credentialId }` | `ProfileSettingsPage` (**broken call**: sends `publicKeySummary`) | **Partially Functional / Buggy Caller** |
| `POST /auth/onboarding` | Mark onboarding completed | JWT | `{}` | `{ onboardingCompleted: true }` | `OnboardingPage` | **Fully Functional** |
| `DELETE /auth/account` | Cascade delete user & all records | JWT | — | `{ deleted: true }` | `ProfileSettingsPage` | **Fully Functional** |
| `GET /emergency/contacts` | List trusted contacts | JWT | — | `{ contacts }` | `EmergencySosPage` | **Fully Functional** |
| `POST /emergency/contacts` | Add trusted contact | JWT | `{ name, phone, email?, relationship, isPrimary?, priorityOrder? }` | `{ id, created: true }` | `EmergencySosPage`, `OnboardingPage` | **Fully Functional** |
| `DELETE /emergency/contacts/:id` | Delete contact | JWT | — | `{ deleted: true }` | `EmergencySosPage` | **Fully Functional** |
| `GET /emergency/profile` | Get adaptive distress thresholds | JWT | — | `{ profile }` | `EmergencySosPage` | **Fully Functional** |
| `PUT /emergency/profile` | Update adaptive thresholds & context | JWT | `{ enableMotionShake, ..., requiredSignalCount, responseContext }` | `{ updated: true, profile }` | `EmergencySosPage` | **Fully Functional** |
| `POST /emergency/assess` | Evaluate multi-signal distress logic | JWT | `{ signals: DistressSignalType[], manualOverride? }` | `AdaptiveAssessmentResult` | `EmergencySosPage` | **Fully Functional** |
| `POST /emergency/sos` | Trigger SOS, cascade, notification & timeline | JWT | `{ triggerMode, corroboratingSignals, silentMode, lat?, lng?, ... }` | `{ event, cascade }` | `AppContext.tsx`, `EmergencySosPage` | **Fully Functional** (external SMS mocked) |
| `POST /emergency/sos/:id/escalate` | Escalate contact cascade stage | JWT | `{}` | `{ escalated: true, escalationStage }` | `EmergencySosPage` | **Fully Functional** |
| `POST /emergency/sos/:id/acknowledge` | Mark contact acknowledgement/failure | JWT | `{ acknowledgementId, attemptStatus }` | `{ updated: true }` | `EmergencySosPage` | **Fully Functional** (demo control) |
| `POST /emergency/sos/:id/cancel-with-pin` | Verify Real vs Silent Duress PIN | JWT | `{ pin }` | `{ cancelled, uiStatus, message }` | `EmergencySosPage` | **Fully Functional** |
| `POST /emergency/sos/:id/resolve` | Resolve active emergency | JWT | `{ falseAlarm? }` | `{ resolved: true, status }` | `EmergencySosPage` | **Fully Functional** |
| `GET /emergency/status` | Get active SOS (cascade/timeline) & history | JWT | — | `{ activeEvent, history }` | `AppContext.tsx`, `EmergencySosPage` | **Fully Functional** |
| `GET /mesh/devices` | List user's pseudonymous mesh nodes | JWT | — | `{ devices, architectureNotice }` | `MeshNetworkPage` | **Fully Functional** |
| `POST /mesh/devices` | Register pseudonymous mesh device | JWT | `{ deviceLabel, capabilityMode, trustLevel? }` | `{ id, pseudoNodeId, publicKeyFingerprint, isSimulated }` | `MeshNetworkPage` | **Fully Functional** |
| `GET /mesh/messages` | List priority-sorted mesh relay messages | JWT | — | `{ messages }` | `MeshNetworkPage` | **Fully Functional** |
| `POST /mesh/relay` | Deduplicate packet, relay & escalate SOS | JWT | `{ packetId, senderPseudoId, priority, transportMode, ciphertextB64, ivB64, hopCount }` | `{ deduplicated, packetId, relayPeerCount, emergencyEventId }` | `MeshNetworkPage` | **Fully Functional** |
| `POST /mesh/messages/:id/ack` | Mark mesh packet acknowledged | JWT | `{}` | `{ acknowledged: true }` | `MeshNetworkPage` | **Fully Functional** |
| `GET/PUT /doxx/preferences` | Read/save PII detection toggles | JWT | `{ detectPhones, detectEmails, detectIds, detectAddresses, detectHandlesWorkplace }` | `{ preferences }` | `AntiDoxxPage` | **Fully Functional** |
| `POST /doxx/scan` | Scan text + strip JPEG/PNG EXIF | JWT | `{ content, sourceLabel, imageBase64?, saveToHistory? }` | `{ scanId, analysis, exifStripped, cleanedImageBase64 }` | `AntiDoxxPage` | **Fully Functional** |
| `GET /doxx/scans` | List private masked scan history | JWT | — | `{ scans }` | `AntiDoxxPage` | **Fully Functional** |
| `POST /doxx/scans/:id/report` | Mark scan as `reported` | JWT | `{}` | `{ updated: true, reviewStatus }` | `AntiDoxxPage` | **Fully Functional** |
| `DELETE /doxx/scans/:id` | Delete scan record | JWT | — | `{ deleted: true }` | `AntiDoxxPage` | **Fully Functional** |
| `GET/PUT /harassment/preferences` | Read/save filter mode & sensitivity | JWT | `{ filterMode, sensitivity, enableTamil, enableEnglish }` | `{ preferences }` | `AiHarassmentPage` | **Fully Functional** |
| `POST /harassment/analyze` | Classify EN/TA text + repeat pattern count | JWT | `{ messageText, senderAlias, channelLabel }` | `{ message, analysis }` | `AiHarassmentPage` | **Fully Functional** |
| `GET /harassment/messages` | List analyzed/flagged messages | JWT | — | `{ messages }` | `AiHarassmentPage` | **Fully Functional** |
| `POST /harassment/messages/:id/feedback` | Record false-positive restore / confirm / appeal | JWT | `{ userFeedback, appealNote? }` | `{ updated: true, userFeedback }` | `AiHarassmentPage` | **Fully Functional** |
| `GET /safety/dashboard` | Unified 4-module summary & recommendations | JWT | — | `{ modules, recentTimeline, recommendations }` | `HomeDashboardPage` | **Fully Functional** |
| `GET /safety/timeline` | Unified threat timeline (`?module=...`) | JWT | Query: `module` | `{ events }` | `ActivityTimelinePage` | **Fully Functional** |
| `DELETE /safety/timeline/:id` | Delete timeline event | JWT | — | `{ deleted: true }` | `ActivityTimelinePage` | **Fully Functional** |
| `GET /notifications` | Fetch notifications & unread count | JWT | — | `{ notifications, unreadCount }` | `AppContext`, `NotificationsCentrePage` | **Fully Functional** |
| `POST /notifications/read-all` | Mark all notifications read | JWT | `{}` | `{ success: true }` | `NotificationsCentrePage` | **Fully Functional** |
| `GET /notifications/stream` | SSE real-time notification stream | JWT (`?token=` or header) | Query: `token` | `text/event-stream` events | `AppContext.tsx` | **Fully Functional** |

*Note on `POST /notifications/:id/read`: Exists in `backend/src/routes/notifications.routes.ts:27-33`, currently unused by `NotificationsCentrePage.tsx` (which uses `POST /notifications/read-all`).*

---

## 7. Innovation and Technical USP (Top 5 Ranked by Actual Code)

1. **Dual-PIN Silent Duress Escalation (`emergency.routes.ts:295-339`) [Implemented]:** Solves the coerced-cancellation threat where an attacker forces the victim to cancel an SOS alert. Distinct bcrypt hashes (`real_pin_hash` vs `duress_pin_hash`) allow the Duress PIN to display a safe green cancellation UI (`uiStatus: 'cancelled'`) while mutating the DB row to `CRITICAL`, `silent_duress = 1`, and recording `SILENT_DURESS_ESCALATED` in `audit_logs`.
2. **Compound Physical-Digital Triangulation & Zero-Raw-PII Anti-Doxxing + Binary EXIF Scrubber (`antiDoxxEngine.ts`) [Implemented]:** Instead of simplistic single-keyword redaction or naive image re-encoding, it detects cross-attribute triangulation (e.g., street address + `@handle` or phone), stores only SHA-256 hashes + redacted previews in SQLite, and strips raw binary JPEG (`0xE1–0xEF`/`0xFE`) and PNG (`eXIf`/`tEXt`/`zTXt`/`iTXt`) metadata chunks server-side.
3. **Deduplicated Store-and-Forward AES-GCM Emergency Relay (`meshCrypto.ts` + `mesh.routes.ts`) [Partially Implemented Prototype]:** Solves gateway flooding when multiple relay peers forward the same emergency beacon. Client-side Web Crypto `AES-GCM` envelopes carry unique `packetId`s across `BroadcastChannel` / offline queues; `POST /mesh/relay` deduplicates on `mesh_messages.packet_id`, increments `relay_peer_count`, and triggers a single unified `CRITICAL` emergency event.
4. **Contextual Bilingual (English + தமிழ்) Harassment Filter with Banter Dampeners & False-Positive Restoration (`harassmentFilterEngine.ts`) [Implemented]:** Avoids false alerts on casual idioms (e.g., *"killed it"*, *"சும்மா நகைச்சுவை"*) or polite disagreements while catching Tamil/English threats, counting repeat sender patterns across stored messages, and allowing instant user false-positive restoration (`POST /harassment/messages/:id/feedback`).
5. **Cross-Module Unified Threat Timeline & Contextual Safety Engine (`timeline.routes.ts` + `unifiedTimelineService.ts`) [Implemented]:** Connects physical emergency escalations, mesh packets, doxxing warnings, and AI harassment events in `unified_threat_events` and synthesizes prioritized actionable recommendations on the home dashboard.

---

## 8. Removed Features and Scope Changes

**Removed features (verified absent from `frontend/src/App.tsx`, `LayoutShell.tsx`, `backend/src/app.ts`, `sqliteSchema.ts`, and `package.json` files):**
- Smart Travel Planner, route comparisons, safe pickup suggestions, travel risk briefing
- Fare estimator & fare fairness checker
- Vehicle plate OCR scanner (`tesseract.js`), driver details & reputation/appeals
- JourneyGuard GPS monitoring, safe stops, anomaly engine, & travel history
- SafeCircle guardian dashboard & invitations, LegalAid FIR preparation, EmpowerHer, Community incident map & Admin moderation UI
- Map packages (`leaflet`, `react-leaflet`, `@types/leaflet`) and charting (`recharts`)

**Verified obsolete grep scan:** Searching `backend/src` and `frontend/src` for `(leaflet|tesseract|legalaid|empowerher|safecircle|journeyguard|fare_checker|plate_scanner|driver_records|vehicle_records)` returned **0 matches**.

**Remaining obsolete/legacy artifacts on disk (honest audit findings):**
1. `database/migrations/001_initial_schema.sql` and `002_enhancements.sql`: Leftover PostgreSQL/Supabase migration files referencing old transport/journey tables (`passenger`, `guardian`, driver/vehicle tables); unused by the SQLite runtime.
2. `.env.example`: Still references old transport comments/keys (`VELO — All-in-One Women's Travel Safety Platform`, `OPENROUTE_SERVICE_API_KEY`, `VAHAN_AUTHORISED_*`, `SQLITE_DB_PATH=./backend/data/velo.db`).
3. `frontend/src/lib/api.ts:52, 72-88`: Unused helper functions (`OFFLINE_REPORT_KEY`, `saveOfflineReportDraft`, `getOfflineReportDrafts`, `clearOfflineReportDrafts`) from VELO 1.0.
4. Legacy copied `frontend/node_modules/velo-platform` directory/symlink artifact left in `node_modules` from the initial template copy (not listed in `package.json`).

---

## 9. Testing and Validation

All checks below were executed cleanly and **non-destructively** during this audit without modifying any application files:

| Check / Test Name | What It Checks | Result | Evidence / Output Observed |
|---|---|---|---|
| **Backend TypeScript Check** (`npm.cmd --prefix backend run typecheck`) | Static typecheck (`tsc --noEmit`) across all backend routes, engines, DB & tests | **PASS** | Exited `0` with zero errors (`task-978`) |
| **i18n Parity Test** (`backend/tests/i18nParity.test.ts`) | Asserts 1:1 key parity and non-empty strings between `frontend/src/i18n/en.ts` and `ta.ts` | **PASS** | `ok 1 - Frontend EN and Tamil (ta) translation dictionaries have 1:1 key parity` (`2.3ms`) |
| **Auth, PINs & Health Integration Test** (`veloSecurity.test.ts` #1) | `/health` tagline, demo login, rejects identical `realPin === duressPin` (HTTP 400) | **PASS** | `ok 1` (`173.1ms`) |
| **Module 1 Duress & SOS Test** (`veloSecurity.test.ts` #2) | Single vs multi-signal `/assess`, `/sos`, Silent Duress PIN `9119` -> DB `CRITICAL` + `silent_duress=1` | **PASS** | `ok 2` (`195.4ms`) |
| **Module 2 Mesh Deduplication Test** (`veloSecurity.test.ts` #3) | Same `packetId` sent twice to `/mesh/relay` increments `relayPeerCount: 2` without duplicate SOS | **PASS** | `ok 3` (`94.7ms`) |
| **Module 3 Anti-Doxx & EXIF Test** (`veloSecurity.test.ts` #4) | Compound risk scoring `>= 75`, `[REDACTED_PHONE]`, `stripImageMetadata` on JPEG EXIF | **PASS** | `ok 4` (`87.8ms`) |
| **Module 4 & Cross-Module Test** (`veloSecurity.test.ts` #5) | EN banter (`joke_banter`), Tamil threat (`ta`, `threat`), false-positive restore, `/safety/dashboard` timeline | **PASS** | `ok 5` (`100.2ms`); Total suite: `tests 6, pass 6, fail 0` (`2170ms`) |
| **Frontend TypeScript Check** (`npm.cmd --prefix frontend run typecheck`) | Static typecheck (`tsc --noEmit`) across all React pages, context & crypto helpers | **PASS** | Exited `0` with zero errors (`task-978`) |
| **Frontend Production Build** (`npm.cmd --prefix frontend run build`) | `tsc -b && vite build` full client bundle compilation | **PASS** | Built in `5.18s`; `1617` modules transformed; `dist/assets/index-DKRfRd6Z.js 338.68 kB` (`gzip: 97.13 kB`) |
| **Backend Transpilation (`npm.cmd --prefix backend run build`)** | Emit compiled `backend/dist` JS | **NOT RUN** | Checked safely via `tsc --noEmit` instead to keep directory unaltered |

### Identified Known Bugs & Incomplete Functionality
1. **WebAuthn Registration Schema Mismatch (`SafetyCentreProfilePages.tsx:97` vs `auth.routes.ts:308`):** Clicking `"Register WebAuthn Passkey"` in Profile sends `{ credentialId, publicKeySummary }`, while `POST /api/v1/auth/webauthn/register` requires `{ credentialId, publicKey, counter }` -> fails with HTTP `400 Invalid WebAuthn credential payload`. Also, frontend does not invoke `navigator.credentials.create()`/`get()`.
2. **Doxx Finding Missing Field (`AntiDoxxPage.tsx:197`):** UI renders `({ex.maskedSample})`, whereas `DoxxFinding` (`antiDoxxEngine.ts:11-15`) returns `{ category, reason, count }` without `maskedSample`, displaying blank parentheses `()`.
3. **Scrubbed Image Download Missing (`AntiDoxxPage.tsx`):** Backend returns `cleanedImageBase64`, but the UI only displays confirmation text without a download link.
4. **Unused Harassment Language Toggles (`harassment.routes.ts:77-83`):** `enableTamil` / `enableEnglish` preferences are stored in DB and API but ignored by `classifyHarassmentText`.
5. **Admin Role Without Admin UI:** `users.role` supports `'admin'` and `seed.ts` creates `admin@velo.demo`, yet no admin moderation route or dashboard exists in `App.tsx`.

---

## 10. Security and Privacy Analysis

- **Implemented Controls:**
  - `bcrypt` (cost factor `10`) salted hashing for user passwords, Real PINs, and Duress PINs (`auth.routes.ts:40, 281-282`).
  - Stateless JWT verification (`jsonwebtoken`) re-checking `users.account_status = 'active'` in DB on every authenticated request (`middleware/auth.ts:46-53`).
  - Security headers (`helmet`), CORS restriction (`env.corsOrigin`), and `express-rate-limit` (150 req / 15 min) on `/api/v1/auth`, `/api/v1/emergency`, and `/api/v1/mesh` (`app.ts:17-52`).
  - Parameterized SQLite queries (`?` bindings) + strict `zod` validation on request payloads.
  - Data minimization in Anti-Doxxing: stores masked preview + SHA-256 token hashes instead of raw PII strings (`antidoxx.routes.ts:98-114`).
  - Consent logging (`consent_records`), security audit trails (`audit_logs`), and cascade account deletion (`DELETE /api/v1/auth/account`).
- **Identified Security Risks & Gaps:**
  - **Hardcoded AES Mesh Seed (`meshCrypto.ts:23`):** Client mesh encryption uses a static string (`'VELO_LOCAL_MESH_AES_GCM_KEY_V1_32B'`) in frontend JS; anyone inspecting client code can derive the prototype key.
  - **JWT Stored in `localStorage` (`frontend/src/lib/api.ts:4-8`) & Passed in SSE Query String (`AppContext.tsx:206`):** Vulnerable to XSS extraction and token logging in HTTP access logs on `/notifications/stream?token=...`.
  - **Fallback Dev JWT Secret (`env.ts:13`):** Falls back to `'velo-security-dev-secret-2026'` if `JWT_SECRET` env var is unset.
  - **No Rate Limit on `/doxx`, `/harassment`, `/safety`, or Strict Per-IP Brute-Force Limit on `/cancel-with-pin`:** A 4-digit PIN can be brute-forced within the global 150-request window unless a tighter per-endpoint limiter is added.
  - **Raw Harassment Message Persistence:** Unlike `doxxing_scans`, `harassment_messages.message_text` is persisted in plaintext in SQLite for user review.

---

## 11. Business Model and Application Potential

- **Already Supported Technically Today:** Core passenger web workflow (SOS + Duress PIN, local P2P/offline queues, PII/EXIF scanner, EN/TA harassment analyzer, privacy/consent controls).
- **Proposed B2C Model:** Free individual protection suite with optional paid add-ons for real SMS gateway relays, cloud encrypted vault backup, and wearable SDK alerts once integrated.
- **Proposed B2B Model (Future Opportunity — Not Built):** White-label Anti-Doxx + Multilingual Harassment Filtering APIs (`analyzeContentExposure`, `stripImageMetadata`, `classifyHarassmentText`) and Campus/Corporate Emergency Escalation portals for social platforms, colleges, and HR/workplace safety teams.
- **Proposed B2G Model (Future Opportunity — Not Built):** State women's helpline (`181`/`112`) CAD bridge and municipal digital-literacy / anti-doxxing deployments once official government API accreditation is obtained. *(Zero existing customers, partnerships, or revenue exist today.)*

---

## 12. Limitations and Future Scope

| Area | Current Limitation | Technically Feasible Future Improvement |
|---|---|---|
| **Hardware & OS Mesh** | Web browsers cannot broadcast raw BLE/Wi-Fi Direct packets when internet/Wi-Fi are disabled (`BroadcastChannel` works only on same-origin tabs) | Wrap mesh transport in a Capacitor/React Native or native Android/iOS module using BLE GATT/Advertising & Wi-Fi Aware |
| **Mesh Key Exchange** | Static prototype `AES-GCM` seed in `meshCrypto.ts` | Per-contact ECDH (`P-256`) public-key pairing & ephemeral session keys via QR/WebCrypto |
| **Biometric Verification** | WebAuthn attestation not invoked client-side; HR stress input is manual/demo; sensors cannot prove danger alone | Wire `navigator.credentials.create/get` + server CBOR/COSE signature verification + Health Connect / Wear OS bridge |
| **AI & Language Coverage** | Regex/heuristic rules can miss novel slang, sarcasm, or non-`6xxxxx` Indian PIN codes; Tamil lexicon is curated starter set | Fine-tune compact multilingual transformer (e.g., MuRIL / XLM-R quantized ONNX) supporting Tamil, Hindi, Telugu, Malayalam + Tanglish |
| **External Emergency Comms** | No live SMS API or police CAD integration (opens `tel:112`/`sms:` links only) | Integrate Twilio/MSG91 provider adapter (`env.smsApiKey`) with delivery webhooks and official PSAP/112 partnerships |
| **Database & Scale** | Single-node SQLite (`WAL` mode); `@supabase/supabase-js` client wired but unused | Complete PostgreSQL/Supabase repository implementation with RLS migrations matching `sqliteSchema.ts` |

---

## 13. Final Feature Verification Table

| Module | Feature | Implementation Status | Technology Used | Frontend Evidence | Backend Evidence | Limitations |
|---|---|---|---|---|---|---|
| **Module 1** | One-tap / Discreet SOS & Contact Cascade | **Fully Implemented** (in-app) | React, Express, SQLite, Geolocation | `EmergencySosPage.tsx`, `AppContext.tsx:266` | `emergency.routes.ts:151-265` | Carrier SMS simulated unless gateway added |
| **Module 1** | Silent Duress PIN vs Real Cancel PIN | **Fully Implemented** | `bcryptjs`, Express, SQLite | `EmergencySosPage.tsx:136-159` | `emergency.routes.ts:295-339` | Needs stricter brute-force rate limit on 4-digit PIN |
| **Module 1** | Adaptive Multi-Signal Distress Check | **Partially Implemented** | `DeviceMotionEvent`, rule engine | `EmergencySosPage.tsx:76-119, 469` | `biometricDistressEngine.ts` | Heart-rate input is interactive demo; prompts manual confirmation |
| **Module 1** | WebAuthn Biometric Passkey | **Prototype** (Buggy UI call) | `crypto.randomBytes`, `user_profiles` | `SafetyCentreProfilePages.tsx:89-105` | `auth.routes.ts:289-324` | Sends `publicKeySummary` vs expected `publicKey`; no `navigator.credentials` call |
| **Module 1** | India `112`/`181` & Offline `sms:` Backup | **Partially Implemented** | `tel:` / `sms:` URI, `localStorage` | `EmergencySosPage.tsx:242, 434-445`, `api.ts:54` | `emergency.routes.ts:136` | No live police CAD dispatch |
| **Module 2** | Client `AES-GCM` Packet Encryption & SHA-256 | **Prototype** | Browser Web Crypto API (`crypto.subtle`) | `meshCrypto.ts:28-59` | Stored in `mesh_messages` | Uses fixed demo seed (`meshCrypto.ts:23`) |
| **Module 2** | Local P2P & Offline Store-and-Forward | **Partially Implemented** | `BroadcastChannel`, `localStorage` | `meshCrypto.ts:61-94`, `MeshNetworkPage.tsx:46` | `mesh.routes.ts:49-148` | Same-origin browser tabs only (no `RTCPeerConnection` yet) |
| **Module 2** | Hardware BLE Multi-Hop Mesh Relay | **Simulated** | Database mock flags + honest disclosure | `MeshNetworkPage.tsx:169-174` | `seed.ts:82-96`, `mesh.routes.ts:18-19` | Browsers cannot run radio-off BLE mesh |
| **Module 2** | Relay Packet Deduplication & Auto SOS | **Fully Implemented** | SQLite `UNIQUE(packet_id)` | `MeshNetworkPage.tsx:114-136` | `mesh.routes.ts:77-116` | Ties emergency escalation to authenticated sender JWT |
| **Module 3** | PII & Compound Doxxing Exposure Scanner | **Fully Implemented** | Deterministic RegExp + risk scoring | `AntiDoxxPage.tsx` | `antiDoxxEngine.ts:32-146`, `antidoxx.routes.ts` | Regex-only (`6xxxxx` PIN bias; `ex.maskedSample` blank in UI) |
| **Module 3** | JPEG & PNG EXIF/Metadata Scrubber | **Fully Implemented** | Node binary `Buffer` chunk parser | `AntiDoxxPage.tsx:59-85` | `antiDoxxEngine.ts:148-199` | Backend returns `cleanedImageBase64`; UI has no download button yet |
| **Module 4** | Contextual EN & தமிழ் Harassment Filter | **Fully Implemented** (Rule-based) | Bilingual RegExp + banter dampeners | `AiHarassmentPage.tsx` | `harassmentFilterEngine.ts` | Heuristic rules (no ML transformer); ignores `enableTamil`/`enableEnglish` flags |
| **Module 4** | Repeat-Pattern Detection & False-Positive Restore | **Fully Implemented** | SQLite sender count + feedback state | `AiHarassmentPage.tsx:74-92, 283-315` | `harassment.routes.ts:73-75, 134-163` | Pattern count scoped to exact `sender_alias` string |
| **Cross-Mod** | Unified Dashboard, Timeline & SSE Notifications | **Fully Implemented** | Express SSE (`realtime.ts`), SQLite | `HomeDashboardPage.tsx`, `ActivityTimelinePage.tsx`, `AppContext.tsx` | `timeline.routes.ts`, `notifications.routes.ts` | Single-process in-memory SSE client map |
| **Platform** | EN / தமிழ் UI, Dark/Light, High Contrast, Font Scale | **Fully Implemented** | CSS custom properties, i18n parity test | `en.ts`, `ta.ts`, `translations.ts`, `index.css` | `auth.routes.ts:176-261` | Automated parity test covers `en.ts`/`ta.ts` (`6/6` passed) |

---

## 14. hackZ'26 Presentation Summary

1. **Project Abstract:** VELO is a unified physical-and-digital women's safety platform combining consent-driven SOS escalation with a Silent Duress PIN, AES-GCM encrypted emergency relay deduplication, zero-raw-PII anti-doxxing + binary EXIF scrubbing, and explainable bilingual (English + தமிழ்) harassment filtering in one integrated threat timeline.
2. **Problem Statement:** Current women's safety solutions treat physical emergencies and online digital harassment/doxxing separately, fail silently under coercion or poor connectivity, and overwhelm users in panic or regional-language contexts.
3. **Proposed Solution:** A four-pillar security web ecosystem sharing one privacy-first backend, unified threat timeline, and contextual safety engine.
4. **Four Core Modules:** (1) Biometric Distress & SOS, (2) Encrypted Emergency Mesh, (3) Anti-Doxxing Algorithms, (4) AI-Driven Contextual Harassment Filtering.
5. **Technology Stack:** React 18, TypeScript, Vite 6, Tailwind CSS, Node.js 22, Express 4, SQLite (`WAL`), Web Crypto (`AES-GCM`/`SHA-256`), `BroadcastChannel`, SSE, JWT + `bcryptjs` + `zod`.
6. **Architecture Summary:** Modular SPA -> rate-limited & Zod-validated Express REST API + SSE -> SQLite (`18` tables) + cross-module `UnifiedTimelineService`.
7. **Five Strongest Genuine Innovations:** Silent Duress PIN escalation; Compound Physical-Digital anti-doxxing + binary EXIF scrubber; Deduplicated AES-GCM emergency relay; Contextual EN/Tamil banter-aware harassment filter with false-positive restore; Unified Physical-Digital Threat Timeline.
8. **USP:** End-to-end physical-to-digital threat correlation with zero exaggerated claims—strictly distinguishing real browser crypto/sensors/rules from simulated hardware layers.
9. **Technical Feasibility:** Built and running zero-dependency on local SQLite + standard Web APIs without requiring paid keys to demonstrate end-to-end flows; native mobile BLE/ML upgrades follow clean service boundaries.
10. **Implementation Achievements:** 18 relational tables, 45 REST/SSE endpoints (`44` app-connected + `POST /notifications/:id/read`), 7 streamlined navigation views, 100% EN/Tamil key parity, and complete removal of prior transport clutter (`leaflet`/`tesseract.js`).
11. **Testing Results:** Backend `tsc --noEmit` (pass), `6/6` automated integration & i18n parity tests (`node:test` pass), Frontend `tsc --noEmit` (pass), Vite production build (`5.18s`, `338.68 kB` JS bundle, pass).
12. **Business Model:** Free B2C core; proposed B2B moderation/anti-doxxing APIs and campus portals; proposed B2G helpline/safety deployments.
13. **Social Impact:** Bridges street safety, coercion protection, online privacy literacy, and non-English harassment filtering in one accessible bilingual interface.
14. **Current Limitations:** Hardcoded prototype mesh key, same-origin tab-only P2P (`BroadcastChannel`), rule-based AI, simulated carrier SMS/BLE, incomplete WebAuthn attestation + UI field bug (`publicKeySummary`).
15. **Future Roadmap:** Fix WebAuthn payload + native `navigator.credentials`, per-contact ECDH keys, Capacitor/native BLE mesh bridge, quantized multilingual Tamil/English/Tanglish NLP classifier, and Twilio/112 integrations.

### 30-Second Pitch
> *"Women's safety isn't only about pressing an SOS button on the street—online harassment, photo GPS leaks, and doxxing often happen before or alongside physical danger. **VELO** unites four protection engines in one English-and-Tamil platform: a coerced-safe Silent Duress SOS cascade, AES-GCM encrypted offline/peer alert deduplication, a compound anti-doxxing scanner with binary photo EXIF scrubbing, and a context-aware English-and-Tamil harassment filter—all feeding one private threat timeline."*

### 2-Minute Technical Explanation
> *"VELO is built with a strict separation between real in-app engineering and simulated hardware layers. The React + TypeScript frontend pairs with an Express + Node 22 SQLite (WAL) backend across 18 tables. In Module 1, multi-signal distress assessment prompts human confirmation rather than claiming sensors reliably infer danger; passwords and both Real and Silent Duress PINs are separately bcrypt-hashed so entering the Duress PIN visually shows 'Alert Cancelled' while silently flipping the backend event to `CRITICAL`. In Module 2, emergency packets are encrypted client-side with Web Crypto AES-GCM, dispatched over BroadcastChannel across local sessions or queued in localStorage offline, and deduplicated on `/api/v1/mesh/relay` by unique `packetId`. In Module 3, `antiDoxxEngine.ts` detects compound PII triangulation, hashes sensitive tokens with SHA-256 so raw PII is never stored, and strips binary JPEG `APP` and PNG `eXIf`/`tEXt` chunks. In Module 4, `harassmentFilterEngine.ts` parses English and Tamil Unicode with banter dampeners, repeat-sender tracking, and user false-positive restoration, feeding one correlated `unified_threat_events` timeline."*

### 10 Likely Judge Questions & Accurate Answers
1. **Q: Are you using a neural network or LLM for Module 4 harassment detection?**  
   *A: No. To guarantee deterministic, zero-credential execution and explainability for hackZ'26, Module 4 currently uses a rule-based bilingual (`EN`/`TA`) heuristic engine with contextual banter/disagreement dampeners and DB-backed repeat-sender counting. Replacing `classifyHarassmentText()` with a quantized ONNX/transformer model requires zero API contract changes.*
2. **Q: Does your mesh network work if Wi-Fi and mobile data are both turned off on a phone?**  
   *A: No—standard web browsers cannot transmit raw BLE or Wi-Fi Direct frames when device radios are off. Currently, browser-to-browser P2P works live across same-origin tabs via `BroadcastChannel` plus `localStorage` store-and-forward queuing, while multi-hop BLE relaying is explicitly labelled as a simulated mode until wrapped in native mobile BLE APIs.*
3. **Q: How does the Silent Duress PIN prevent an attacker from seeing the escalation?**  
   *A: `POST /emergency/sos/:id/cancel-with-pin` compares the PIN against separate `real_pin_hash` and `duress_pin_hash` columns. On a Duress match, it returns `{ cancelled: true, uiStatus: 'cancelled' }` to render a green calm cancellation screen while updating the server row to `severity = 'CRITICAL', silent_duress = 1` and writing an audit record.*
4. **Q: Do you store raw phone numbers or Aadhaar IDs found by the Anti-Doxxing scanner?**  
   *A: No. `doxxing_scans` stores only `redacted_preview` (e.g., `[REDACTED_PHONE]`), `hashed_tokens_json` (SHA-256 hashes), risk score, and explanations.*
5. **Q: How do you strip EXIF GPS data without corrupting images?**  
   *A: `stripImageMetadata()` in `antiDoxxEngine.ts` walks binary JPEG segments (discarding `0xE1–0xEF` APP markers and `0xFE` comments) and PNG chunks (discarding `eXIf`, `tEXt`, `zTXt`, `iTXt`), which is verified in our automated backend test suite.*
6. **Q: What happens if 5 mesh peers forward the same emergency beacon?**  
   *A: Each packet carries a client-generated `packetId`. `POST /mesh/relay` queries `mesh_messages` for `packet_id`; duplicates increment `relay_peer_count` and return `{ deduplicated: true }` without spawning duplicate SOS emergencies.*
7. **Q: Is WebAuthn biometric cancellation fully live?**  
   *A: Partially. Backend challenge generation (`/auth/webauthn/challenge`) and credential storage (`/auth/webauthn/register`) exist, but the frontend does not yet invoke `navigator.credentials.create()/get()` and currently has a field-name mismatch (`publicKeySummary` vs `publicKey`) on the profile registration button.*
8. **Q: How do you ensure Tamil translations never break or fall out of sync?**  
   *A: We enforce a TypeScript `Record<TranslationKey, string>` contract between `en.ts` and `ta.ts` plus an automated test (`i18nParity.test.ts`) checking 1:1 key equality and non-empty strings.*
9. **Q: Can Module 1 heart-rate triggers fire SOS silently without user confirmation?**  
   *A: No—by design, consumer sensors cannot reliably infer danger. `assessAdaptiveDistress` sets `requiresConfirmation = true` unless `manual_sos` override is used, prompting the user first.*
10. **Q: What security hardening is still needed before public deployment?**  
    *A: Replace the hardcoded prototype AES mesh key (`meshCrypto.ts:23`) with per-circle ECDH key exchange, move JWT from `localStorage`/query strings to `HttpOnly` cookies, enforce a strict rate limiter on PIN attempts, and finish native WebAuthn assertion verification.*
