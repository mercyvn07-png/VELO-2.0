import {
  Activity,
  AlertOctagon,
  BatteryCharging,
  CheckCircle2,
  Fingerprint,
  Lock,
  MapPin,
  PhoneCall,
  Plus,
  Radio,
  ShieldAlert,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { IntegrationBadge, SeverityBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';
import { apiRequest } from '../lib/api';

export function EmergencySosPage() {
  const { user, lang, isOnline, networkType, batteryLevel, activeEmergency, refreshEmergency, triggerOneTapSos } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);

  const [contacts, setContacts] = useState<any[]>([]);
  const [cascade, setCascade] = useState<any[]>([]);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [silentMode, setSilentMode] = useState(false);
  const [notes, setNotes] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [uiFakeCancelled, setUiFakeCancelled] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Adaptive Biometric & Sensor signal controls
  const [bioProfile, setBioProfile] = useState({
    enableMotionShake: true,
    enableWebauthnGuard: true,
    enableInactivityCheck: false,
    enableDemoStressSignal: true,
    requiredSignalCount: 2,
    confirmationWindowSec: 12,
    responseContext: 'standard' as 'standard' | 'silent_discreet' | 'high_alert',
  });
  const [selectedSignals, setSelectedSignals] = useState<Record<string, boolean>>({
    motion_shake_burst: true,
    demo_stress_variance: true,
    webauthn_verified_panic: false,
    sustained_inactivity: false,
    manual_sos: false,
  });
  const [assessment, setAssessment] = useState<any>(null);
  const [shakeListening, setShakeListening] = useState(false);

  // Add contact form
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cRelation, setCRelation] = useState('Sister');
  const [cPrimary, setCPrimary] = useState(false);

  const loadEmergencyData = async () => {
    try {
      const [statusRes, cRes, profRes] = await Promise.all([
        apiRequest<any>('/emergency/status'),
        apiRequest<{ contacts: any[] }>('/emergency/contacts'),
        apiRequest<{ profile: any }>('/emergency/profile'),
      ]);
      setCascade(statusRes.activeEvent?.acknowledgements || []);
      setTimeline(statusRes.activeEvent?.timeline || []);
      setHistory(statusRes.history || []);
      setContacts(cRes.contacts || []);
      if (profRes.profile) {
        setBioProfile({
          enableMotionShake: Boolean(profRes.profile.enable_motion_shake),
          enableWebauthnGuard: Boolean(profRes.profile.enable_webauthn_guard),
          enableInactivityCheck: Boolean(profRes.profile.enable_inactivity_check),
          enableDemoStressSignal: Boolean(profRes.profile.enable_demo_stress_signal),
          requiredSignalCount: profRes.profile.required_signal_count || 2,
          confirmationWindowSec: profRes.profile.confirmation_window_sec || 12,
          responseContext: profRes.profile.response_context || 'standard',
        });
      }
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    loadEmergencyData();
  }, [activeEmergency?.id]);

  // Optional DeviceMotion Shake Listener (when explicitly toggled on by user)
  useEffect(() => {
    if (!shakeListening || typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return;
    const handler = (ev: DeviceMotionEvent) => {
      const acc = ev.accelerationIncludingGravity;
      if (!acc) return;
      const magnitude = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
      if (magnitude > 28) {
        setSelectedSignals((prev) => ({ ...prev, motion_shake_burst: true }));
        setFeedback(tr('Device motion spike detected (>28 m/s²). Please confirm if you need SOS.', 'சாதன அசைவு தீவிரமாக உள்ளது. SOS தேவையா என உறுதிப்படுத்தவும்.'));
      }
    };
    window.addEventListener('devicemotion', handler);
    return () => window.removeEventListener('devicemotion', handler);
  }, [shakeListening]);

  const handleSaveBioProfile = async () => {
    await apiRequest('/emergency/profile', {
      method: 'PUT',
      body: JSON.stringify(bioProfile),
    });
    setFeedback(tr('Adaptive signal preferences updated.', 'தழுவிய சிக்னல் அமைப்புகள் சேமிக்கப்பட்டன.'));
  };

  const handleRunAssessment = async () => {
    const signals = Object.entries(selectedSignals)
      .filter(([, active]) => active)
      .map(([type]) => type);
    if (signals.length === 0) {
      setFeedback(tr('Select at least one signal to evaluate.', 'குறைந்தது ஒரு சிக்னலைத் தேர்ந்தெடுக்கவும்.'));
      return;
    }
    const res = await apiRequest<any>('/emergency/assess', {
      method: 'POST',
      body: JSON.stringify({ signals }),
    });
    setAssessment(res);
  };

  const handleTriggerSos = async (source: 'manual_sos' | 'adaptive_multi_signal' = 'manual_sos') => {
    setUiFakeCancelled(false);
    const activeSignals = Object.entries(selectedSignals)
      .filter(([, active]) => active)
      .map(([type]) => type);
    await triggerOneTapSos({
      silentMode,
      triggerSource: source,
      corroboratingSignals: source === 'adaptive_multi_signal' && activeSignals.length > 0 ? activeSignals : ['manual_sos'],
      notes,
    });
    await loadEmergencyData();
    setFeedback(tr('SOS activated & emergency contact cascade initiated.', 'SOS இயக்கப்பட்டது; அவசரத் தொடர்புகளுக்கு எச்சரிக்கை தொடங்கப்பட்டது.'));
  };

  const handleCancelWithPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmergency) return;
    try {
      const res = await apiRequest<{ cancelled: boolean; uiStatus: string; message: string }>(
        `/emergency/sos/${activeEmergency.id}/cancel-with-pin`,
        {
          method: 'POST',
          body: JSON.stringify({ pin: pinInput.trim() }),
        }
      );
      setPinInput('');
      if (res.uiStatus === 'cancelled') {
        // Duress PIN behavior: show clean "cancelled" reassurance screen while backend escalated CRITICAL
        setUiFakeCancelled(true);
        setFeedback(tr('Alert safely cancelled (UI View).', 'எச்சரிக்கை பாதுகாப்பாக ரத்து செய்யப்பட்டது.'));
      } else {
        setFeedback(res.message);
      }
      await refreshEmergency();
      await loadEmergencyData();
    } catch (err: any) {
      setFeedback(err.message || 'PIN verification failed');
    }
  };

  const handleWebAuthnVerify = async () => {
    if (!window.PublicKeyCredential) {
      setFeedback(tr('WebAuthn hardware passkeys unavailable in this browser — use PIN instead.', 'இந்த உலாவியில் WebAuthn இல்லை — PIN பயன்படுத்தவும்.'));
      return;
    }
    try {
      const chRes = await apiRequest<{ challenge: string }>('/auth/webauthn/challenge', { method: 'POST', body: '{}' });
      setFeedback(
        tr(
          `WebAuthn challenge generated (${chRes.challenge.slice(0, 10)}...). Configure biometric passkey in Profile to bind device credentials.`,
          `WebAuthn சவால் உருவாக்கப்பட்டது (${chRes.challenge.slice(0, 10)}...).`
        )
      );
    } catch (err: any) {
      setFeedback(err.message || 'WebAuthn check failed');
    }
  };

  const handleEscalate = async () => {
    if (!activeEmergency) return;
    await apiRequest(`/emergency/sos/${activeEmergency.id}/escalate`, { method: 'POST', body: '{}' });
    await refreshEmergency();
    await loadEmergencyData();
  };

  const handleAcknowledge = async (ackId: string) => {
    if (!activeEmergency) return;
    await apiRequest(`/emergency/sos/${activeEmergency.id}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify({ acknowledgementId: ackId, attemptStatus: 'acknowledged' }),
    });
    await loadEmergencyData();
  };

  const handleResolve = async () => {
    if (!activeEmergency) return;
    await apiRequest(`/emergency/sos/${activeEmergency.id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolutionNote: 'Confirmed safe by user' }),
    });
    setUiFakeCancelled(false);
    await refreshEmergency();
    await loadEmergencyData();
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/emergency/contacts', {
      method: 'POST',
      body: JSON.stringify({
        name: cName,
        phone: cPhone,
        relationship: cRelation,
        isPrimary: cPrimary,
        priorityOrder: cPrimary ? 1 : 2,
      }),
    });
    setCName('');
    setCPhone('');
    setCPrimary(false);
    await loadEmergencyData();
  };

  const handleDeleteContact = async (id: string) => {
    await apiRequest(`/emergency/contacts/${id}`, { method: 'DELETE' });
    await loadEmergencyData();
  };

  const smsFallbackBody = encodeURIComponent(
    `VELO SOS ALERT from ${user?.fullName || 'User'}. Status: ${activeEmergency ? activeEmergency.status : 'Standby'}. Last Known Coords: ${
      activeEmergency?.last_lat != null ? `${activeEmergency.last_lat}, ${activeEmergency.last_lng}` : 'Check VELO app'
    }`
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'em_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'em_sub')}</p>
        </div>
        <div className="flex items-center gap-2">
          <IntegrationBadge classification="fully_integrated" />
          <IntegrationBadge classification="simulated" label="112 / SMS Demo" />
        </div>
      </div>

      <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <span>{t(lang, 'em_honest_note')}</span>
      </div>

      {feedback && (
        <div className="rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2.5 text-xs text-violet-200">
          {feedback}
        </div>
      )}

      {/* Discreet UI Fake Cancel confirmation (when Duress PIN entered) */}
      {uiFakeCancelled && (
        <div className="velo-card p-5 border-emerald-500/40 bg-emerald-500/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-emerald-300">
            <CheckCircle2 className="w-5 h-5" />
            {tr('Alert Cancelled — Returning to Normal Mode', 'எச்சரிக்கை ரத்து செய்யப்பட்டது — இயல்பு நிலை')}
          </div>
          <button type="button" onClick={() => setUiFakeCancelled(false)} className="velo-btn-secondary text-xs">
            {tr('Dismiss', 'மறை')}
          </button>
        </div>
      )}

      {/* Primary One-Tap SOS Trigger & Active Status */}
      <div className="grid lg:grid-cols-3 gap-5">
        <section className="lg:col-span-2 velo-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <AlertOctagon className="w-5 h-5 text-crimson-400" />
              {activeEmergency && !uiFakeCancelled
                ? tr('Active Emergency Status & Contact Cascade', 'செயலில் உள்ள அவசர நிலை & தொடர்பு வரிசை')
                : tr('Immediate SOS Control', 'உடனடி SOS கட்டுப்பாடு')}
            </h2>
            {activeEmergency && !uiFakeCancelled && <SeverityBadge level={activeEmergency.status} />}
          </div>

          {!activeEmergency || uiFakeCancelled ? (
            <div className="space-y-3">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="velo-input text-xs"
                placeholder={tr('Optional context (e.g., landmark or floor)...', 'விருப்பக் குறிப்பு (எ.கா. அருகிலுள்ள இடம்)...')}
              />
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={silentMode} onChange={(e) => setSilentMode(e.target.checked)} />
                <span>{t(lang, 'em_silent_mode')}</span>
              </label>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={() => handleTriggerSos('manual_sos')} className="velo-btn-sos px-6 py-3">
                  <AlertOctagon className="w-5 h-5" />
                  {t(lang, 'em_trigger_sos')}
                </button>
                <button type="button" onClick={handleWebAuthnVerify} className="velo-btn-secondary text-xs">
                  <Fingerprint className="w-4 h-4 text-violet-400" />
                  {tr('Check WebAuthn Biometric', 'WebAuthn கைரேகை சோதனை')}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                  <span className="text-[var(--text-muted)] block">{tr('Last Known Location', 'கடைசி இருப்பிடம்')}</span>
                  <span className="font-semibold flex items-center gap-1 mt-1">
                    <MapPin className="w-3.5 h-3.5 text-crimson-400" />
                    {activeEmergency.last_lat != null
                      ? `${activeEmergency.last_lat}, ${activeEmergency.last_lng} (±${activeEmergency.last_accuracy_m || '—'}m)`
                      : tr('Location unavailable', 'இருப்பிடம் இல்லை')}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {tEnum(lang, activeEmergency.location_freshness)} • {new Date(activeEmergency.triggered_at).toLocaleTimeString()}
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                  <span className="text-[var(--text-muted)] block">{tr('Severity & Mode', 'தீவிரம் & முறை')}</span>
                  <span className="font-bold text-crimson-300 mt-1 block">{activeEmergency.severity}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    Tier {activeEmergency.escalation_stage} • {activeEmergency.trigger_mode}
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                  <span className="text-[var(--text-muted)] block">{tr('Device Telemetry', 'சாதன நிலை')}</span>
                  <span className="font-semibold flex items-center gap-1.5 mt-1">
                    {isOnline ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-amber-400" />}
                    {isOnline ? networkType || 'Online' : 'Offline'}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
                    <BatteryCharging className="w-3 h-3" />
                    {batteryLevel !== null ? `${batteryLevel}%` : tr('Browser battery API N/A', 'பேட்டரி API இல்லை')}
                  </span>
                </div>
              </div>

              {/* Cascade Contacts */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    {t(lang, 'em_contacts_title')}
                  </h3>
                  <button type="button" onClick={handleEscalate} className="velo-btn-secondary py-1 px-3 text-xs">
                    {tr('Escalate Next Tier', 'அடுத்த கட்டத்திற்கு உயர்த்து')}
                  </button>
                </div>
                {cascade.map((ack) => (
                  <div key={ack.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-elevated)] p-3 text-xs">
                    <div>
                      <span className="font-semibold">
                        Tier {ack.cascade_tier}: {ack.contact_name}
                      </span>{' '}
                      <span className="text-[var(--text-muted)]">({ack.contact_phone})</span>
                      <p className="text-[10px] text-amber-300">{ack.delivery_status}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <SeverityBadge level={ack.attempt_status} />
                      {!ack.acknowledged && (
                        <button type="button" onClick={() => handleAcknowledge(ack.id)} className="velo-btn-primary py-1 px-2.5 text-[11px]">
                          {tr('Confirm Ack (Demo)', 'ஏற்பு உறுதி (டெமோ)')}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Real PIN vs Silent Duress PIN Cancellation */}
              <form onSubmit={handleCancelWithPin} className="rounded-xl border border-violet-500/30 bg-[var(--bg-elevated)] p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Lock className="w-4 h-4 text-violet-400" />
                  {tr('PIN Cancellation (Real PIN vs Silent Duress PIN)', 'PIN ரத்து (உண்மை PIN vs ரகசிய Duress PIN)')}
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">{t(lang, 'em_duress_hint')}</p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="password"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    className="velo-input max-w-[200px] text-xs"
                    placeholder={tr('2580 Real / 9119 Duress', '2580 உண்மை / 9119 Duress')}
                    required
                  />
                  <button type="submit" className="velo-btn-secondary text-xs">
                    {tr('Verify & Cancel', 'சரிபார்த்து ரத்து செய்')}
                  </button>
                  <button type="button" onClick={handleResolve} className="velo-btn-primary text-xs">
                    {tr('I Am Safe (Resolve)', 'நான் பாதுகாப்பாக உள்ளேன்')}
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>

        {/* India 112 & Offline SMS Fallback */}
        <section className="velo-card p-5 space-y-4">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <PhoneCall className="w-4 h-4 text-crimson-400" />
            {t(lang, 'em_india_title')}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {tr(
              'VELO is NOT directly integrated with police dispatch. Use direct device call or SMS deep-link when needed.',
              'VELO நேரடியாக காவல்துறையுடன் இணைக்கப்படவில்லை; நேரடி அழைப்பு அல்லது SMS இணைப்பைப் பயன்படுத்தவும்.'
            )}
          </p>
          <div className="space-y-2">
            <a href="tel:112" className="w-full velo-btn-sos py-2.5 text-xs justify-between px-4">
              <span>112 — {tr('National Emergency (India)', 'தேசிய அவசர எண்')}</span>
              <PhoneCall className="w-4 h-4" />
            </a>
            <a href="tel:181" className="w-full velo-btn-secondary py-2 text-xs justify-between px-4">
              <span>181 — {tr('Women Helpline', 'மகளிர் உதவி எண்')}</span>
              <PhoneCall className="w-4 h-4" />
            </a>
            <a href={`sms:?body=${smsFallbackBody}`} className="w-full velo-btn-secondary py-2 text-xs justify-between px-4">
              <span>{tr('Open Pre-Filled Carrier SMS Fallback', 'ஆஃப்லைன் SMS செய்தியைத் திற')}</span>
              <Radio className="w-4 h-4 text-sky-400" />
            </a>
          </div>
        </section>
      </div>

      {/* Adaptive Multi-Signal Distress Recognition */}
      <section className="velo-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <Activity className="w-4 h-4 text-violet-400" />
              {t(lang, 'em_adaptive_title')}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {tr(
                'Configure sensor/confirmation thresholds and test multi-signal distress evaluation before auto-prompting SOS.',
                'பல-சிக்னல் அவசர மதிப்பீட்டை அமைத்து உறுதிப்படுத்தல் சோதனையை இயக்கவும்.'
              )}
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer bg-[var(--bg-elevated)] px-3 py-1.5 rounded-xl">
            <input type="checkbox" checked={shakeListening} onChange={(e) => setShakeListening(e.target.checked)} />
            {tr('Listen to DeviceMotion Shake', 'சாதன அசைவு சென்சார் இயக்கு')}
          </label>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <div className="space-y-3 text-xs">
            <p className="font-semibold text-[var(--text-muted)]">{tr('Select Active Signals to Test', 'சோதிக்க சிக்னல்களைத் தேர்ந்தெடுக்கவும்')}</p>
            {[
              { id: 'motion_shake_burst', en: 'Motion / Sudden Impact Shake (DeviceMotion / Demo)', ta: 'திடீர் சாதன அசைவு / குலுக்கல்' },
              { id: 'demo_stress_variance', en: 'Wearable Heart-Rate Spike (Simulated Input)', ta: 'இதயத் துடிப்பு உயர்வு (மாதிரி)' },
              { id: 'webauthn_verified_panic', en: 'WebAuthn Explicit Biometric Gesture', ta: 'WebAuthn பயோமெட்ரிக் சைகை' },
              { id: 'sustained_inactivity', en: 'Scheduled Check-In Missed', ta: 'திட்டமிட்ட சரிபார்ப்பு தவறியது' },
              { id: 'manual_sos', en: 'Manual SOS Hold Override', ta: 'நேரடி SOS உறுதிப்படுத்தல்' },
            ].map((sig) => (
              <label key={sig.id} className="flex items-center gap-2.5 rounded-xl bg-[var(--bg-elevated)] p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedSignals[sig.id])}
                  onChange={(e) => setSelectedSignals((prev) => ({ ...prev, [sig.id]: e.target.checked }))}
                />
                <span>{tr(sig.en, sig.ta)}</span>
              </label>
            ))}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="flex items-center gap-2">
                {tr('Min Signals:', 'குறைந்தபட்ச சிக்னல்:')}
                <select
                  value={bioProfile.requiredSignalCount}
                  onChange={(e) => setBioProfile((p) => ({ ...p, requiredSignalCount: Number(e.target.value) }))}
                  className="velo-input py-1 px-2 w-16"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={handleSaveBioProfile} className="velo-btn-secondary py-1.5 px-3">
                {tr('Save Thresholds', 'அளவைச் சேமி')}
              </button>
              <button type="button" onClick={handleRunAssessment} className="velo-btn-primary py-1.5 px-3">
                {t(lang, 'em_run_assess')}
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[var(--bg-elevated)] p-4 space-y-3 text-xs">
            <h3 className="font-bold text-sm">{tr('Multi-Signal Assessment Result', 'பல-சிக்னல் மதிப்பீட்டு முடிவு')}</h3>
            {assessment ? (
              <>
                <div className="flex items-center justify-between">
                  <span>
                    {tr('Signals:', 'சிக்னல்கள்:')} <strong>{assessment.signalCount}</strong> / {assessment.requiredSignalCount}
                  </span>
                  <SeverityBadge level={assessment.assessedSeverity === 'CRITICAL' ? 'critical' : 'elevated'} />
                </div>
                <div className="space-y-1">
                  {(assessment.explanation || []).map((line: string, idx: number) => (
                    <p key={idx} className="text-[var(--text-primary)]">
                      • {line}
                    </p>
                  ))}
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">{assessment.scientificLimitationNotice}</p>
                {assessment.triggerRecommended && !activeEmergency && (
                  <button type="button" onClick={() => handleTriggerSos('adaptive_multi_signal')} className="velo-btn-sos py-2 text-xs">
                    {tr('Confirm Assistance Needed -> Trigger SOS', 'உதவி தேவை — SOS இயக்கு')}
                  </button>
                )}
              </>
            ) : (
              <p className="text-[var(--text-muted)]">
                {tr('Click "Evaluate Signal Combination" to inspect explainable threshold scoring.', 'சிக்னல்களைத் தேர்ந்தெடுத்து மதிப்பீட்டை இயக்கவும்.')}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Emergency Contacts + Private Timeline */}
      <div className="grid lg:grid-cols-2 gap-5">
        <section className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-base">{t(lang, 'em_contacts_title')}</h2>
          <form onSubmit={handleAddContact} className="grid sm:grid-cols-2 gap-2.5 text-xs">
            <input required value={cName} onChange={(e) => setCName(e.target.value)} className="velo-input" placeholder={tr('Contact Name', 'பெயர்')} />
            <input required value={cPhone} onChange={(e) => setCPhone(e.target.value)} className="velo-input" placeholder="+91 98401 00000" />
            <input value={cRelation} onChange={(e) => setCRelation(e.target.value)} className="velo-input" placeholder={tr('Relationship', 'உறவு')} />
            <label className="flex items-center gap-2 px-2">
              <input type="checkbox" checked={cPrimary} onChange={(e) => setCPrimary(e.target.checked)} />
              {tr('Primary Contact (Tier 1)', 'முதன்மை தொடர்பு')}
            </label>
            <button type="submit" className="sm:col-span-2 velo-btn-primary py-2 text-xs">
              <Plus className="w-4 h-4" />
              {tr('Add Emergency Contact', 'அவசரத் தொடர்பைச் சேர்')}
            </button>
          </form>

          <div className="space-y-2 pt-2">
            {contacts.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] p-3 text-xs">
                <div>
                  <span className="font-semibold">{c.name}</span> ({c.relationship})
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {c.phone} • {c.is_primary ? tr('Primary Tier 1', 'முதன்மை நிலை 1') : `Tier ${c.priority_order}`}
                  </p>
                </div>
                <button type="button" onClick={() => handleDeleteContact(c.id)} className="p-1.5 text-crimson-400 hover:bg-crimson-500/10 rounded-lg" aria-label="Remove contact">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-base">{t(lang, 'em_timeline_title')}</h2>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {timeline.length === 0 && history.length === 0 && (
              <p className="text-xs text-[var(--text-muted)]">{tr('No emergency events recorded yet.', 'இதுவரை அவசர நிகழ்வுகள் இல்லை.')}</p>
            )}
            {timeline.map((entry) => (
              <div key={entry.id} className="rounded-xl bg-[var(--bg-elevated)] p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-violet-300">{entry.event_type}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">{new Date(entry.created_at).toLocaleString()}</span>
                </div>
                <p>{entry.summary}</p>
              </div>
            ))}
            {history.slice(0, 5).map((h) => (
              <div key={h.id} className="rounded-xl border border-[var(--border-subtle)] p-2.5 text-xs flex items-center justify-between">
                <span>
                  {h.trigger_mode} • {new Date(h.triggered_at).toLocaleString()}
                </span>
                <SeverityBadge level={h.status} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
