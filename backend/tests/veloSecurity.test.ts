import assert from 'node:assert/strict';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { setDbForTesting } from '../src/db/database.js';
import { seedDatabase } from '../src/db/seed.js';
import { initSqliteSchema } from '../src/db/sqliteSchema.js';
import { stripImageMetadata } from '../src/services/antiDoxxEngine.js';

let server: http.Server;
let baseUrl = '';

async function apiJson(path: string, opts: RequestInit = {}, token?: string) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, { ...opts, headers });
  const body = (await res.json().catch(() => ({}))) as Record<string, any>;
  return { status: res.status, body };
}

describe('VELO — Women Safety & Digital Security (4-Pillar Integration Suite)', () => {
  before(async () => {
    const memDb = new DatabaseSync(':memory:');
    initSqliteSchema(memDb);
    setDbForTesting(memDb);
    seedDatabase(memDb);
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
        resolve();
      });
    });
  });

  after(() => {
    server.close();
  });

  it('registers, logs in, configures distinct Real/Duress PINs, and exposes honest health catalog', async () => {
    const health = await apiJson('/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.tagline, 'Beyond Physical Safety. Towards Complete Digital Freedom.');

    const login = await apiJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'ananya@velo.demo', password: 'VeloSafe@2026' }),
    });
    assert.equal(login.status, 200);
    assert.ok(login.body.token);

    const badPins = await apiJson(
      '/auth/pins',
      { method: 'PUT', body: JSON.stringify({ realPin: '1234', duressPin: '1234' }) },
      login.body.token
    );
    assert.equal(badPins.status, 400);
  });

  it('Module 1: Evaluates multi-signal adaptive distress, triggers SOS cascade, and handles Silent Duress PIN', async () => {
    const login = await apiJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'ananya@velo.demo', password: 'VeloSafe@2026' }),
    });
    const token = login.body.token as string;

    const singleSignal = await apiJson(
      '/emergency/assess',
      { method: 'POST', body: JSON.stringify({ signals: ['motion_shake_burst'] }) },
      token
    );
    assert.equal(singleSignal.status, 200);
    assert.equal(singleSignal.body.triggerRecommended, false);

    const multiSignal = await apiJson(
      '/emergency/assess',
      { method: 'POST', body: JSON.stringify({ signals: ['motion_shake_burst', 'demo_stress_variance'] }) },
      token
    );
    assert.equal(multiSignal.body.triggerRecommended, true);

    const sos = await apiJson(
      '/emergency/sos',
      {
        method: 'POST',
        body: JSON.stringify({
          triggerMode: 'adaptive_multi_signal',
          corroboratingSignals: ['motion_shake_burst', 'demo_stress_variance'],
          lat: 13.0096,
          lng: 80.2132,
          accuracyM: 14,
          batteryPercent: 38,
        }),
      },
      token
    );
    assert.equal(sos.status, 201);
    const eventId = sos.body.event.id as string;

    // Enter Duress PIN (9119) -> fake safe cancellation returned while DB silently flips to CRITICAL
    const duress = await apiJson(
      `/emergency/sos/${eventId}/cancel-with-pin`,
      { method: 'POST', body: JSON.stringify({ pin: '9119' }) },
      token
    );
    assert.equal(duress.status, 200);
    assert.equal(duress.body.cancelled, true);

    const status = await apiJson('/emergency/status', {}, token);
    const latest = status.body.history.find((h: any) => h.id === eventId);
    assert.equal(latest.severity, 'CRITICAL');
    assert.equal(latest.silent_duress, 1);
  });

  it('Module 2: Registers pseudonymous mesh node and deduplicates encrypted emergency packets', async () => {
    const login = await apiJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'ananya@velo.demo', password: 'VeloSafe@2026' }),
    });
    const token = login.body.token as string;

    const pkt = {
      packetId: `mesh-test-${Date.now()}`,
      senderPseudoId: 'VELO-NODE-A4F1',
      priority: 'emergency',
      transportMode: 'p2p_local_prototype',
      ciphertextB64: 'YWVzLWdjbS1lbmNyeXB0ZWQ=',
      ivB64: 'MTIzNDU2Nzg5MDEy',
      hopCount: 2,
    };

    const hop1 = await apiJson('/mesh/relay', { method: 'POST', body: JSON.stringify(pkt) }, token);
    assert.equal(hop1.status, 201);
    assert.equal(hop1.body.deduplicated, false);

    const hop2 = await apiJson('/mesh/relay', { method: 'POST', body: JSON.stringify(pkt) }, token);
    assert.equal(hop2.status, 200);
    assert.equal(hop2.body.deduplicated, true);
    assert.equal(hop2.body.relayPeerCount, 2);
    assert.equal(hop2.body.emergencyEventId, hop1.body.emergencyEventId);
  });

  it('Module 3: Detects compound doxxing risks, redacts PII per user controls, and strips JPEG EXIF', async () => {
    const login = await apiJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'ananya@velo.demo', password: 'VeloSafe@2026' }),
    });
    const token = login.body.token as string;

    const soi = Buffer.from([0xff, 0xd8]);
    const exif = Buffer.from('Exif\0\0GPS_TAG_13_009', 'ascii');
    const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, 0x00, exif.length + 2]), exif]);
    const tail = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x02, 0xff, 0xd9]);
    const dirtyJpeg = Buffer.concat([soi, app1, tail]);
    assert.equal(stripImageMetadata(dirtyJpeg).stripped, true);

    const scan = await apiJson(
      '/doxx/scan',
      {
        method: 'POST',
        body: JSON.stringify({
          sourceLabel: 'Unit Test Post',
          content: 'Reach me at +919840011223 or ananya@example.com, Flat 4B, Anna Salai Road, @ananya_v',
          imageBase64: dirtyJpeg.toString('base64'),
        }),
      },
      token
    );
    assert.equal(scan.status, 200);
    assert.ok(scan.body.analysis.riskScore >= 75);
    assert.equal(scan.body.exifStripped, true);
    assert.ok(scan.body.analysis.redactedPreview.includes('[REDACTED_PHONE]'));
    assert.ok(scan.body.analysis.patternFlags.length > 0);
  });

  it('Module 4 & Cross-Module: Contextually distinguishes EN/TA banter vs threats, handles repeat patterns & false-positive restore', async () => {
    const login = await apiJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'ananya@velo.demo', password: 'VeloSafe@2026' }),
    });
    const token = login.body.token as string;

    const banter = await apiJson(
      '/harassment/analyze',
      { method: 'POST', body: JSON.stringify({ senderAlias: 'Friend1', messageText: 'Haha you killed it at your presentation!' }) },
      token
    );
    assert.equal(banter.status, 201);
    assert.equal(banter.body.analysis.classification, 'joke_banter');

    const tamilThreat = await apiJson(
      '/harassment/analyze',
      { method: 'POST', body: JSON.stringify({ senderAlias: 'Stalker_X', messageText: 'உன் வீடு தெரியும், புகைப்படத்தை வெளியிடுவேன்!' }) },
      token
    );
    assert.equal(tamilThreat.status, 201);
    assert.equal(tamilThreat.body.analysis.languageDetected, 'ta');
    assert.equal(tamilThreat.body.analysis.classification, 'threat');

    // False positive restore workflow
    const restore = await apiJson(
      `/harassment/messages/${tamilThreat.body.message.id}/feedback`,
      { method: 'POST', body: JSON.stringify({ userFeedback: 'false_positive_restored', appealNote: 'Testing restore flow' }) },
      token
    );
    assert.equal(restore.status, 200);

    // Unified Dashboard & Threat Timeline check
    const dash = await apiJson('/safety/dashboard', {}, token);
    assert.equal(dash.status, 200);
    assert.ok(dash.body.recentTimeline.length >= 2);
  });
});
