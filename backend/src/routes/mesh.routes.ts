import crypto from 'node:crypto';
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, logAudit, type AuthedRequest } from '../middleware/auth.js';
import { recordUnifiedThreatEvent } from '../services/unifiedTimelineService.js';

const router = Router();

router.get('/devices', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const devices = db
    .prepare('SELECT * FROM mesh_devices WHERE user_id = ? ORDER BY is_simulated ASC, created_at DESC')
    .all(req.user!.id);
  res.json({
    devices,
    architectureNotice:
      'Local P2P BroadcastChannel/WebRTC works between open browser sessions on the same host/LAN. Radio-off multi-hop Bluetooth/Wi-Fi Direct phone relaying is simulated because browser/OS sandboxes block raw low-level mesh broadcast without native carrier/OS support.',
  });
});

const registerDeviceSchema = z.object({
  deviceLabel: z.string().min(2).max(80),
  capabilityMode: z.enum(['webrtc_broadcast', 'offline_queue', 'simulated_ble_peer']).default('webrtc_broadcast'),
  trustLevel: z.enum(['trusted_peer', 'community_relay_demo']).default('trusted_peer'),
});

router.post('/devices', authenticate, (req: AuthedRequest, res) => {
  const parsed = registerDeviceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid mesh device payload' });
    return;
  }
  const db = getDb();
  const id = uuidv4();
  const pseudoNodeId = `VELO-NODE-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const fingerprint = crypto.createHash('sha256').update(`${id}|${Date.now()}`).digest('hex').slice(0, 16);
  const isSimulated = parsed.data.capabilityMode === 'simulated_ble_peer' ? 1 : 0;

  db.prepare(`
    INSERT INTO mesh_devices (id, user_id, pseudo_node_id, device_label, public_key_fingerprint, capability_mode, trust_level, is_simulated)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.user!.id, pseudoNodeId, parsed.data.deviceLabel, fingerprint, parsed.data.capabilityMode, parsed.data.trustLevel, isSimulated);

  res.status(201).json({ id, pseudoNodeId, publicKeyFingerprint: fingerprint, isSimulated: Boolean(isSimulated) });
});

router.get('/messages', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const messages = db
    .prepare("SELECT * FROM mesh_messages WHERE user_id = ? ORDER BY CASE WHEN priority = 'emergency' THEN 0 ELSE 1 END, created_at DESC LIMIT 40")
    .all(req.user!.id);
  res.json({ messages });
});

const relaySchema = z.object({
  packetId: z.string().min(6).max(120),
  senderPseudoId: z.string().min(4).max(40).default('VELO-NODE-LOCAL'),
  recipientPseudoId: z.string().max(40).default('BROADCAST_RELAY'),
  priority: z.enum(['emergency', 'normal']).default('emergency'),
  transportMode: z.enum(['p2p_local_prototype', 'store_and_forward', 'simulated_mesh']).default('p2p_local_prototype'),
  ciphertextB64: z.string().min(8).max(8192),
  ivB64: z.string().min(8).max(256),
  hopCount: z.number().int().min(1).max(10).default(1),
});

router.post('/relay', authenticate, (req: AuthedRequest, res) => {
  const parsed = relaySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid encrypted mesh packet', details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  const db = getDb();
  const existing = db.prepare('SELECT * FROM mesh_messages WHERE packet_id = ?').get(d.packetId) as
    | { id: string; relay_peer_count: number; emergency_event_id: string | null }
    | undefined;

  if (existing) {
    const nextPeers = existing.relay_peer_count + 1;
    db.prepare('UPDATE mesh_messages SET relay_peer_count = ? WHERE id = ?').run(nextPeers, existing.id);
    res.json({
      deduplicated: true,
      packetId: d.packetId,
      relayPeerCount: nextPeers,
      emergencyEventId: existing.emergency_event_id,
    });
    return;
  }

  let emergencyEventId: string | null = null;
  if (d.priority === 'emergency') {
    emergencyEventId = uuidv4();
    db.prepare(`
      INSERT INTO emergency_events (id, user_id, trigger_mode, severity, status, confidence_note, network_status, notes)
      VALUES (?, ?, 'mesh_relay', 'CRITICAL', 'active', ?, ?, ?)
    `).run(
      emergencyEventId,
      req.user!.id,
      `Priority emergency packet relayed via ${d.transportMode} (${d.hopCount} hop(s))`,
      d.transportMode,
      `Encrypted AES-GCM packet ${d.packetId}`
    );

    recordUnifiedThreatEvent(req.user!.id, {
      sourceModule: 'mesh_network',
      severity: 'critical',
      title: `Encrypted Mesh Emergency Relayed (${d.senderPseudoId})`,
      summary: `Priority AES-GCM emergency packet (${d.packetId}) reached server via ${d.transportMode}.`,
      recommendedAction: 'Monitor Emergency SOS cascade status and confirm device connectivity.',
      targetRoute: '/app/emergency',
      metadata: { packetId: d.packetId, emergencyEventId },
    });
  }

  const msgId = uuidv4();
  db.prepare(`
    INSERT INTO mesh_messages
      (id, packet_id, user_id, sender_pseudo_id, recipient_pseudo_id, priority, transport_mode, ciphertext_b64, iv_b64, hop_count, relay_peer_count, delivery_state, emergency_event_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'relayed_verified', ?)
  `).run(msgId, d.packetId, req.user!.id, d.senderPseudoId, d.recipientPseudoId, d.priority, d.transportMode, d.ciphertextB64, d.ivB64, d.hopCount, emergencyEventId);

  logAudit(req.user!.id, req.user!.role, 'MESH_PACKET_RELAYED', 'mesh_message', msgId, {
    packetId: d.packetId,
    priority: d.priority,
    transportMode: d.transportMode,
  });

  res.status(201).json({
    deduplicated: false,
    id: msgId,
    packetId: d.packetId,
    relayPeerCount: 1,
    emergencyEventId,
  });
});

router.post('/messages/:id/ack', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare("UPDATE mesh_messages SET delivery_state = 'acknowledged' WHERE id = ? AND user_id = ?").run(
    req.params.id,
    req.user!.id
  );
  res.json({ acknowledged: true });
});

export default router;
