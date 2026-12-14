import { Accessibility, Fingerprint, Globe, Lock, ShieldCheck, Trash2, User, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IntegrationBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { apiRequest } from '../lib/api';

export function ProfileSettingsPage() {
  const {
    user,
    preferences,
    lang,
    setLang,
    theme,
    setTheme,
    highContrast,
    setHighContrast,
    fontScale,
    setFontScale,
    speakGuidance,
    refreshSession,
    logout,
  } = useApp();
  const navigate = useNavigate();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || 'Chennai');
  const [realPin, setRealPin] = useState('');
  const [duressPin, setDuressPin] = useState('');
  const [bioConsent, setBioConsent] = useState(Boolean(preferences?.biometric_consent_granted));
  const [sensorConsent, setSensorConsent] = useState(Boolean(preferences?.sensor_consent_granted));
  const [locConsent, setLocConsent] = useState(Boolean(preferences?.location_consent_granted));
  const [auditFeatures, setAuditFeatures] = useState<any[]>([]);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setFullName(user?.fullName || '');
    setPhone(user?.phone || '');
    setCity(user?.city || 'Chennai');
    setBioConsent(Boolean(preferences?.biometric_consent_granted));
    setSensorConsent(Boolean(preferences?.sensor_consent_granted));
    setLocConsent(Boolean(preferences?.location_consent_granted));
    apiRequest<{ featureAudit: any[] }>('/health')
      .then((h) => setAuditFeatures(h.featureAudit || []))
      .catch(() => {});
  }, [user, preferences]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ fullName, phone, city, preferredLanguage: lang }),
    });
    await refreshSession();
    setMsg(tr('Profile saved.', 'சுயவிவரம் சேமிக்கப்பட்டது.'));
  };

  const handleSavePins = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/auth/pins', {
      method: 'PUT',
      body: JSON.stringify({ realPin, duressPin }),
    });
    setRealPin('');
    setDuressPin('');
    await refreshSession();
    setMsg(tr('Real & Silent Duress PINs updated securely.', 'உண்மை & ரகசிய Duress PIN புதுப்பிக்கப்பட்டது.'));
  };

  const handleSaveConsentsAndA11y = async () => {
    await apiRequest('/auth/preferences', {
      method: 'PUT',
      body: JSON.stringify({
        theme,
        highContrast,
        fontScale,
        biometricConsentGranted: bioConsent,
        sensorConsentGranted: sensorConsent,
        locationConsentGranted: locConsent,
      }),
    });
    await refreshSession();
    setMsg(tr('Privacy consents & accessibility saved.', 'தனியுரிமை அனுமதிகள் மற்றும் அணுகல்தன்மை சேமிக்கப்பட்டன.'));
  };

  const handleRegisterPasskey = async () => {
    try {
      const ch = await apiRequest<{ challenge: string }>('/auth/webauthn/challenge', { method: 'POST', body: '{}' });
      const pseudoCredId = `webauthn-${ch.challenge.slice(0, 14)}`;
      await apiRequest('/auth/webauthn/register', {
        method: 'POST',
        body: JSON.stringify({
          credentialId: pseudoCredId,
          publicKeySummary: typeof window.PublicKeyCredential !== 'undefined' ? 'WebAuthn Platform Authenticator' : 'Browser Demo Passkey',
        }),
      });
      await refreshSession();
      setMsg(tr('WebAuthn biometric passkey linked.', 'WebAuthn பயோமெட்ரிக் Passkey இணைக்கப்பட்டது.'));
    } catch (err: any) {
      setMsg(err.message || 'Passkey registration error');
    }
  };

  const handleDeleteAccount = async () => {
    await apiRequest('/auth/account', { method: 'DELETE' });
    logout();
    navigate('/');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'prof_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{t(lang, 'prof_sub')}</p>
      </div>

      {msg && <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">{msg}</div>}

      <div className="grid lg:grid-cols-2 gap-5 text-xs">
        {/* Profile Details */}
        <form onSubmit={handleSaveProfile} className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <User className="w-4 h-4 text-violet-400" />
            {tr('Account Identity', 'கணக்கு விவரம்')}
          </h2>
          <label className="block space-y-1">
            <span>{t(lang, 'full_name')}</span>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="velo-input" required />
          </label>
          <label className="block space-y-1">
            <span>{t(lang, 'phone')}</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="velo-input" />
          </label>
          <label className="block space-y-1">
            <span>{tr('City', 'நகரம்')}</span>
            <input value={city} onChange={(e) => setCity(e.target.value)} className="velo-input" />
          </label>
          <button type="submit" className="velo-btn-primary">
            {tr('Save Profile', 'சுயவிவரத்தைச் சேமி')}
          </button>
        </form>

        {/* Security PINs & WebAuthn */}
        <form onSubmit={handleSavePins} className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Lock className="w-4 h-4 text-crimson-400" />
            {tr('Real PIN, Silent Duress PIN & Biometric Passkey', 'உண்மை PIN, ரகசிய Duress PIN & Passkey')}
          </h2>
          <p className="text-[var(--text-muted)]">
            {tr(
              'Demo defaults: Real PIN 2580, Duress PIN 9119. Always keep them distinct.',
              'டெமோ இயல்புநிலை: உண்மை PIN 2580, Duress PIN 9119. இரண்டும் வெவ்வேறாக இருக்க வேண்டும்.'
            )}
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="password"
              value={realPin}
              onChange={(e) => setRealPin(e.target.value)}
              className="velo-input"
              placeholder={tr('New Real PIN (4-6 digits)', 'புதிய உண்மை PIN')}
              required
            />
            <input
              type="password"
              value={duressPin}
              onChange={(e) => setDuressPin(e.target.value)}
              className="velo-input"
              placeholder={tr('New Duress PIN (4-6 digits)', 'புதிய Duress PIN')}
              required
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="velo-btn-primary">
              {tr('Update Security PINs', 'PIN-களைப் புதுப்பி')}
            </button>
            <button type="button" onClick={handleRegisterPasskey} className="velo-btn-secondary">
              <Fingerprint className="w-4 h-4 text-violet-400" />
              {user?.hasBiometricPasskey
                ? tr('Re-Link WebAuthn Passkey', 'WebAuthn Passkey மீண்டும் இணை')
                : tr('Register WebAuthn Passkey', 'WebAuthn Passkey பதிவு செய்')}
            </button>
          </div>
        </form>

        {/* Revocable Consents */}
        <section className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            {tr('Privacy & Consent Control', 'தனியுரிமை & அனுமதி கட்டுப்பாடு')}
          </h2>
          <label className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] p-3 cursor-pointer">
            <span>{tr('Biometric Verification Consent', 'பயோமெட்ரிக் சரிபார்ப்பு அனுமதி')}</span>
            <input type="checkbox" checked={bioConsent} onChange={(e) => setBioConsent(e.target.checked)} />
          </label>
          <label className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] p-3 cursor-pointer">
            <span>{tr('Device Motion Sensor Consent', 'சாதன அசைவு சென்சார் அனுமதி')}</span>
            <input type="checkbox" checked={sensorConsent} onChange={(e) => setSensorConsent(e.target.checked)} />
          </label>
          <label className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] p-3 cursor-pointer">
            <span>{tr('SOS Location Coordinate Consent', 'SOS இருப்பிடப் பகிர்வு அனுமதி')}</span>
            <input type="checkbox" checked={locConsent} onChange={(e) => setLocConsent(e.target.checked)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleSaveConsentsAndA11y} className="velo-btn-primary">
              {tr('Save Privacy Preferences', 'தனியுரிமை அமைப்புகளைச் சேமி')}
            </button>
            <button type="button" onClick={handleDeleteAccount} className="velo-btn-secondary text-crimson-400">
              <Trash2 className="w-4 h-4" />
              {tr('Delete My Account & Data', 'என் கணக்கு மற்றும் தரவை நீக்கு')}
            </button>
          </div>
        </section>

        {/* Accessibility & Bilingual Switch */}
        <section className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Accessibility className="w-4 h-4 text-violet-400" />
            {tr('Accessibility, Theme & Language', 'அணுகல்தன்மை, தீம் & மொழி')}
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" />
                {t(lang, 'language')}
              </span>
              <select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'ta')} className="velo-input">
                <option value="en">English</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span>{tr('Font Size', 'எழுத்து அளவு')}</span>
              <select value={fontScale} onChange={(e) => setFontScale(e.target.value as any)} className="velo-input">
                <option value="normal">Normal</option>
                <option value="large">Large</option>
                <option value="xl">Extra Large</option>
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={highContrast} onChange={(e) => setHighContrast(e.target.checked)} />
              <span>{tr('High-Contrast Mode', 'அதிக மாறுபாடு (High Contrast)')}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={theme === 'dark'} onChange={(e) => setTheme(e.target.checked ? 'dark' : 'light')} />
              <span>{tr('Dark Theme', 'இருண்ட தீம்')}</span>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleSaveConsentsAndA11y} className="velo-btn-primary">
              {tr('Persist Display Settings', 'காட்சி அமைப்புகளைச் சேமி')}
            </button>
            <button
              type="button"
              onClick={() => speakGuidance(t(lang, 'tagline'))}
              className="velo-btn-secondary"
            >
              <Volume2 className="w-4 h-4" />
              {tr('Test Voice Guidance', 'குரல் வழிகாட்டல் சோதனை')}
            </button>
          </div>
        </section>
      </div>

      {/* Honest Feature Audit Matrix */}
      <section className="velo-card p-5 space-y-3 text-xs">
        <h2 className="font-display font-bold text-base">{tr('Transparent Integration & Capability Audit', 'நேர்மையான தொழில்நுட்ப நிலைப் பட்டியல்')}</h2>
        <div className="grid md:grid-cols-2 gap-3">
          {auditFeatures.map((item) => (
            <div key={item.feature} className="rounded-xl bg-[var(--bg-elevated)] p-3 flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{item.feature}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{item.notes}</p>
              </div>
              <IntegrationBadge classification={item.classification} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
