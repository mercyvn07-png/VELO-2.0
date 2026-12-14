import { CheckCircle2, Lock, Plus, Radio, RefreshCw, Send, ShieldAlert, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { IntegrationBadge, SeverityBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { apiRequest } from '../lib/api';
import {
  broadcastMeshOverChannel,
  clearOfflineMeshQueue,
  encryptMeshPayload,
  type EncryptedMeshPacket,
  getOfflineMeshQueue,
  queueOfflineMeshPacket,
  subscribeMeshChannel,
} from '../lib/meshCrypto';

export function MeshNetworkPage() {
  const { lang, isOnline } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);

  const [devices, setDevices] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [archNotice, setArchNotice] = useState('');
  const [offlineQueue, setOfflineQueue] = useState<EncryptedMeshPacket[]>(() => getOfflineMeshQueue());
  const [livePeerPackets, setLivePeerPackets] = useState<EncryptedMeshPacket[]>([]);
  const [lastPacket, setLastPacket] = useState<EncryptedMeshPacket | null>(null);

  const [msgText, setMsgText] = useState('SOS: Need nearby safe assistance near Main Gate.');
  const [priority, setPriority] = useState<'emergency' | 'normal'>('emergency');
  const [transportMode, setTransportMode] = useState<'p2p_local_prototype' | 'store_and_forward' | 'simulated_mesh'>('p2p_local_prototype');
  const [newDeviceLabel, setNewDeviceLabel] = useState('');
  const [newCapability, setNewCapability] = useState<'webrtc_broadcast' | 'simulated_ble_peer'>('webrtc_broadcast');
  const [feedback, setFeedback] = useState('');

  const loadMesh = async () => {
    try {
      const [devRes, msgRes] = await Promise.all([
        apiRequest<{ devices: any[]; architectureNotice: string }>('/mesh/devices'),
        apiRequest<{ messages: any[] }>('/mesh/messages'),
      ]);
      setDevices(devRes.devices || []);
      setArchNotice(devRes.architectureNotice || '');
      setMessages(msgRes.messages || []);
    } catch {
      // handled offline
    }
  };

  useEffect(() => {
    loadMesh();
    const unsub = subscribeMeshChannel((packet) => {
      setLivePeerPackets((prev) => [packet, ...prev.filter((p) => p.packetId !== packet.packetId)].slice(0, 10));
      setFeedback(
        tr(
          `Received live encrypted peer packet ${packet.packetId} over BroadcastChannel P2P.`,
          `BroadcastChannel P2P வழியாக மறைகுறியாக்கப்பட்ட ${packet.packetId} பாக்கெட் பெறப்பட்டது.`
        )
      );
    });
    return unsub;
  }, []);

  const primaryPseudoNode = devices[0]?.pseudo_node_id || 'VELO-NODE-LOCAL';

  const handleSendEncryptedMesh = async (forceQueueOffline = false) => {
    const packet = await encryptMeshPayload({
      senderNodeId: primaryPseudoNode,
      message: msgText,
      priority: priority === 'emergency' ? 1 : 2,
      relayMode: transportMode === 'simulated_mesh' ? 'simulated_ble_mesh' : 'p2p_prototype_channel',
    });
    setLastPacket(packet);

    // Broadcast across live local browser tabs via BroadcastChannel
    broadcastMeshOverChannel(packet);

    if (forceQueueOffline || !navigator.onLine) {
      const next = queueOfflineMeshPacket(packet);
      setOfflineQueue(next);
      setFeedback(
        tr(
          `Packet ${packet.packetId} AES-GCM encrypted & stored in offline queue (Store-and-Forward ready).`,
          `பாக்கெட் ${packet.packetId} AES-GCM மறைகுறியாக்கப்பட்டு ஆஃப்லைன் வரிசையில் சேமிக்கப்பட்டது.`
        )
      );
      return;
    }

    const res = await apiRequest<any>('/mesh/relay', {
      method: 'POST',
      body: JSON.stringify({
        packetId: packet.packetId,
        senderPseudoId: packet.senderNodeId,
        recipientPseudoId: 'BROADCAST_RELAY',
        priority,
        transportMode,
        ciphertextB64: packet.ciphertextBase64,
        ivB64: packet.ivBase64,
        hopCount: transportMode === 'simulated_mesh' ? 2 : 1,
      }),
    });
    setFeedback(
      tr(
        `Encrypted packet ${res.packetId} relayed (peers: ${res.relayPeerCount}, deduplicated: ${String(res.deduplicated)}).`,
        `மறைகுறியாக்கப்பட்ட பாக்கெட் ${res.packetId} அனுப்பப்பட்டது.`
      )
    );
    await loadMesh();
  };

  const handleTestDuplicateRelay = async () => {
    if (!lastPacket) return;
    const res = await apiRequest<any>('/mesh/relay', {
      method: 'POST',
      body: JSON.stringify({
        packetId: lastPacket.packetId,
        senderPseudoId: lastPacket.senderNodeId,
        recipientPseudoId: 'BROADCAST_RELAY',
        priority,
        transportMode: 'simulated_mesh',
        ciphertextB64: lastPacket.ciphertextBase64,
        ivB64: lastPacket.ivBase64,
        hopCount: 3,
      }),
    });
    setFeedback(
      tr(
        `Duplicate forward suppressed by packetId deduplication! Unified peer hop count = ${res.relayPeerCount}.`,
        `நகல் பாக்கெட் தடுக்கப்பட்டது! மொத்த relay எண்ணிக்கை = ${res.relayPeerCount}.`
      )
    );
    await loadMesh();
  };

  const handleFlushQueue = async () => {
    for (const pkt of offlineQueue) {
      await apiRequest('/mesh/relay', {
        method: 'POST',
        body: JSON.stringify({
          packetId: pkt.packetId,
          senderPseudoId: pkt.senderNodeId,
          recipientPseudoId: 'BROADCAST_RELAY',
          priority: pkt.priority === 1 ? 'emergency' : 'normal',
          transportMode: 'store_and_forward',
          ciphertextB64: pkt.ciphertextBase64,
          ivB64: pkt.ivBase64,
          hopCount: pkt.hopCount,
        }),
      });
    }
    clearOfflineMeshQueue();
    setOfflineQueue([]);
    setFeedback(tr('All queued store-and-forward packets relayed to server.', 'ஆஃப்லைன் வரிசையில் இருந்த அனைத்து பாக்கெட்டுகளும் அனுப்பப்பட்டன.'));
    await loadMesh();
  };

  const handleAddNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeviceLabel.trim()) return;
    await apiRequest('/mesh/devices', {
      method: 'POST',
      body: JSON.stringify({
        deviceLabel: newDeviceLabel.trim(),
        capabilityMode: newCapability,
      }),
    });
    setNewDeviceLabel('');
    await loadMesh();
  };

  const handleAckMsg = async (id: string) => {
    await apiRequest(`/mesh/messages/${id}/ack`, { method: 'POST', body: '{}' });
    await loadMesh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'mesh_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'mesh_sub')}</p>
        </div>
        <div className="flex items-center gap-2">
          <IntegrationBadge classification="partially_integrated" label="Web Crypto AES-GCM + BroadcastChannel P2P" />
          <IntegrationBadge classification="simulated" label="Multi-Hop BLE Mesh" />
        </div>
      </div>

      <div className="rounded-xl border border-sky-500/35 bg-sky-500/10 p-3.5 text-xs text-sky-200 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
        <div>
          <p>{t(lang, 'mesh_honest_note')}</p>
          {archNotice && <p className="text-[11px] text-[var(--text-muted)] mt-1">{archNotice}</p>}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2.5 text-xs text-violet-200">
          {feedback}
        </div>
      )}

      {/* Network Availability Intelligence */}
      <div className="grid sm:grid-cols-3 gap-4 text-xs">
        <div className="velo-card p-4 flex items-center justify-between">
          <div>
            <span className="text-[var(--text-muted)] block">{tr('Internet Route', 'இணைய வழி')}</span>
            <strong className="text-sm">{isOnline ? tr('Connected', 'இணைப்பில்') : tr('Unavailable', 'இணைப்பில்லை')}</strong>
          </div>
          {isOnline ? <Wifi className="w-5 h-5 text-emerald-400" /> : <WifiOff className="w-5 h-5 text-amber-400" />}
        </div>
        <div className="velo-card p-4 flex items-center justify-between">
          <div>
            <span className="text-[var(--text-muted)] block">{tr('Local Browser P2P Bus', 'உள்ளூர் P2P சேனல்')}</span>
            <strong className="text-sm">{typeof BroadcastChannel !== 'undefined' ? tr('Active (Same-Origin Tabs)', 'செயலில்') : 'Unsupported'}</strong>
          </div>
          <Radio className="w-5 h-5 text-sky-400" />
        </div>
        <div className="velo-card p-4 flex items-center justify-between">
          <div>
            <span className="text-[var(--text-muted)] block">{tr('Offline Store-and-Forward Queue', 'ஆஃப்லைன் வரிசை')}</span>
            <strong className="text-sm">{offlineQueue.length} {tr('packets waiting', 'பாக்கெட்டுகள்')}</strong>
          </div>
          {offlineQueue.length > 0 && isOnline && (
            <button type="button" onClick={handleFlushQueue} className="velo-btn-primary py-1.5 px-3 text-[11px]">
              <RefreshCw className="w-3.5 h-3.5" />
              {tr('Sync Now', 'இப்போதே அனுப்பு')}
            </button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Compose Encrypted Mesh Broadcast */}
        <section className="velo-card p-5 space-y-4">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Lock className="w-4 h-4 text-violet-400" />
            {t(lang, 'mesh_compose_title')}
          </h2>

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span>{tr('Message Priority', 'முன்னுரிமை')}</span>
              <select value={priority} onChange={(e) => setPriority(e.target.value as any)} className="velo-input">
                <option value="emergency">{tr('Emergency Priority 1 (Escalates SOS)', 'அவசர முன்னுரிமை 1')}</option>
                <option value="normal">{tr('Normal Check-in', 'சாதாரண தகவல்')}</option>
              </select>
            </label>
            <label className="space-y-1">
              <span>{tr('Transport Route Mode', 'பரிமாற்ற முறை')}</span>
              <select value={transportMode} onChange={(e) => setTransportMode(e.target.value as any)} className="velo-input">
                <option value="p2p_local_prototype">{tr('BroadcastChannel Local P2P + Server', 'உள்ளூர் P2P + சர்வர்')}</option>
                <option value="store_and_forward">{tr('Store-and-Forward Relay', 'சேமித்து-அனுப்பும் முறை')}</option>
                <option value="simulated_mesh">{tr('Simulated Multi-Hop BLE Relay', 'மாதிரி BLE பல-நிலை Relay')}</option>
              </select>
            </label>
          </div>

          <textarea
            value={msgText}
            onChange={(e) => setMsgText(e.target.value)}
            rows={2}
            className="velo-input text-xs"
          />

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => handleSendEncryptedMesh(false)} className="velo-btn-primary text-xs">
              <Send className="w-4 h-4" />
              {tr('Encrypt (AES-GCM) & Broadcast', 'AES-GCM மறைகுறியாக்கி அனுப்பு')}
            </button>
            <button type="button" onClick={() => handleSendEncryptedMesh(true)} className="velo-btn-secondary text-xs">
              {tr('Queue Offline Demo', 'ஆஃப்லைனில் சேமி')}
            </button>
            {lastPacket && (
              <button type="button" onClick={handleTestDuplicateRelay} className="velo-btn-secondary text-xs">
                {tr('Simulate 2nd Peer Relay (Dedup Test)', 'நகல் Relay சோதனை')}
              </button>
            )}
          </div>

          {livePeerPackets.length > 0 && (
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3 text-xs space-y-1">
              <p className="font-semibold text-sky-300">{tr('Live BroadcastChannel Peer Detections:', 'நேரலை P2P பாக்கெட்டுகள்:')}</p>
              {livePeerPackets.map((p) => (
                <p key={p.packetId} className="text-[11px] font-mono text-[var(--text-muted)]">
                  {p.packetId} • from {p.senderNodeId} • IV={p.ivBase64.slice(0, 10)}...
                </p>
              ))}
            </div>
          )}
        </section>

        {/* Pseudonymous Peer Nodes */}
        <section className="velo-card p-5 space-y-4">
          <h2 className="font-display font-bold text-base">{t(lang, 'mesh_devices_title')}</h2>
          <form onSubmit={handleAddNode} className="flex flex-wrap gap-2 text-xs">
            <input
              value={newDeviceLabel}
              onChange={(e) => setNewDeviceLabel(e.target.value)}
              className="velo-input flex-1 min-w-[160px]"
              placeholder={tr('Device label (e.g. Hostel Lobby Tablet)', 'சாதனப் பெயர்')}
            />
            <select value={newCapability} onChange={(e) => setNewCapability(e.target.value as any)} className="velo-input w-auto">
              <option value="webrtc_broadcast">Local P2P Prototype</option>
              <option value="simulated_ble_peer">Simulated BLE Node</option>
            </select>
            <button type="submit" className="velo-btn-primary px-3 py-2 text-xs">
              <Plus className="w-4 h-4" />
              {tr('Register Node', 'சேர்')}
            </button>
          </form>

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {devices.map((dev) => (
              <div key={dev.id} className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] p-3 text-xs">
                <div>
                  <span className="font-mono font-bold text-violet-300">{dev.pseudo_node_id}</span>
                  <span className="ml-2 font-medium">{dev.device_label}</span>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    Key FP: {dev.public_key_fingerprint} • {dev.capability_mode}
                  </p>
                </div>
                <IntegrationBadge classification={dev.is_simulated ? 'simulated' : 'partially_integrated'} />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Store-and-Forward Relay Log */}
      <section className="velo-card p-5 space-y-3">
        <h2 className="font-display font-bold text-base">{t(lang, 'mesh_feed_title')}</h2>
        <div className="space-y-2">
          {messages.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--bg-elevated)] p-3 text-xs">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold">{m.packet_id}</span>
                  <SeverityBadge level={m.priority === 'emergency' ? 'critical' : 'low'} />
                  <span className="text-[11px] text-sky-300">{m.transport_mode}</span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] font-mono">
                  Sender {m.sender_pseudo_id} • Ciphertext: {String(m.ciphertext_b64).slice(0, 22)}... • Peers deduplicated: {m.relay_peer_count}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-emerald-500/15 text-emerald-300 px-2.5 py-0.5 text-[10px] font-semibold">
                  {m.delivery_state}
                </span>
                {m.delivery_state !== 'acknowledged' && (
                  <button type="button" onClick={() => handleAckMsg(m.id)} className="velo-btn-secondary py-1 px-2.5 text-[11px]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {tr('Acknowledge', 'ஏற்கப்பட்டது')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
