const MESH_CHANNEL_NAME = 'velo_mesh_v1';
const MESH_QUEUE_KEY = 'velo_mesh_offline_queue_v1';

export interface EncryptedMeshPacket {
  packetId: string;
  senderNodeId: string;
  priority: number;
  ivBase64: string;
  ciphertextBase64: string;
  payloadDigest: string;
  hopCount: number;
  relayMode: 'p2p_prototype_channel' | 'simulated_ble_mesh';
  createdAt: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function getDemoMeshKey(): Promise<CryptoKey> {
  // Deterministic session/demo shared key for browser Web Crypto AES-GCM envelope prototype.
  // In real multi-device BLE/E2EE deployment, each user exchanges asymmetric ECDH keys per trusted circle.
  const rawSeed = new TextEncoder().encode('VELO_LOCAL_MESH_AES_GCM_KEY_V1_32B');
  return crypto.subtle.importKey('raw', rawSeed, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptMeshPayload(params: {
  senderNodeId: string;
  message: string;
  priority: number;
  relayMode: 'p2p_prototype_channel' | 'simulated_ble_mesh';
}): Promise<EncryptedMeshPacket> {
  const packetId = `pkt-${crypto.randomUUID().slice(0, 12)}`;
  const createdAt = new Date().toISOString();
  const bodyString = JSON.stringify({
    packetId,
    senderNodeId: params.senderNodeId,
    message: params.message,
    priority: params.priority,
    createdAt,
  });
  const encoded = new TextEncoder().encode(bodyString);

  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  const payloadDigest = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 24);

  const key = await getDemoMeshKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encryptedBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  return {
    packetId,
    senderNodeId: params.senderNodeId,
    priority: params.priority,
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(new Uint8Array(encryptedBuffer)),
    payloadDigest,
    hopCount: 1,
    relayMode: params.relayMode,
    createdAt,
  };
}

export function broadcastMeshOverChannel(packet: EncryptedMeshPacket): boolean {
  if (typeof BroadcastChannel === 'undefined') return false;
  const ch = new BroadcastChannel(MESH_CHANNEL_NAME);
  ch.postMessage(packet);
  ch.close();
  return true;
}

export function subscribeMeshChannel(onPacket: (packet: EncryptedMeshPacket) => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const ch = new BroadcastChannel(MESH_CHANNEL_NAME);
  const handler = (ev: MessageEvent<EncryptedMeshPacket>) => {
    if (ev.data?.packetId) onPacket(ev.data);
  };
  ch.addEventListener('message', handler);
  return () => {
    ch.removeEventListener('message', handler);
    ch.close();
  };
}

export function getOfflineMeshQueue(): EncryptedMeshPacket[] {
  try {
    return JSON.parse(localStorage.getItem(MESH_QUEUE_KEY) || '[]');
  } catch {
    return [];
  }
}

export function queueOfflineMeshPacket(packet: EncryptedMeshPacket): EncryptedMeshPacket[] {
  const current = getOfflineMeshQueue().filter((p) => p.packetId !== packet.packetId);
  const next = [packet, ...current].slice(0, 25);
  localStorage.setItem(MESH_QUEUE_KEY, JSON.stringify(next));
  return next;
}

export function clearOfflineMeshQueue(): void {
  localStorage.removeItem(MESH_QUEUE_KEY);
}
