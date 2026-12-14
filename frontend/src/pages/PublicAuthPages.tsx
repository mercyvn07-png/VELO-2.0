import {
  Activity,
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  EyeOff,
  Globe,
  Lock,
  MessageSquareWarning,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DemoDisclaimerBanner } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { apiRequest } from '../lib/api';

function PublicLangButton() {
  const { lang, setLang } = useApp();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
      className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
    >
      <Globe className="w-3.5 h-3.5 text-violet-400" />
      {lang === 'en' ? 'EN / தமிழ்' : 'தமிழ் / EN'}
    </button>
  );
}

export function LandingPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);

  const pillars = [
    { icon: AlertOctagon, title: t(lang, 'landing_p1_t'), desc: t(lang, 'landing_p1_d'), cls: 'text-crimson-400' },
    { icon: Radio, title: t(lang, 'landing_p2_t'), desc: t(lang, 'landing_p2_d'), cls: 'text-sky-400' },
    { icon: EyeOff, title: t(lang, 'landing_p3_t'), desc: t(lang, 'landing_p3_d'), cls: 'text-violet-400' },
    { icon: MessageSquareWarning, title: t(lang, 'landing_p4_t'), desc: t(lang, 'landing_p4_d'), cls: 'text-emerald-400' },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      <nav className="max-w-7xl mx-auto px-5 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center text-white font-display font-extrabold text-lg shadow-lg shadow-violet-600/30">
            V
          </div>
          <div>
            <span className="font-display font-extrabold text-xl tracking-tight">{t(lang, 'app_name')}</span>
            <span className="block text-[11px] text-[var(--text-muted)]">{t(lang, 'tagline')}</span>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <PublicLangButton />
          <Link to="/login" className="velo-btn-secondary">
            {t(lang, 'sign_in')}
          </Link>
          <Link to="/signup" className="velo-btn-primary">
            {t(lang, 'get_started')}
          </Link>
        </div>
      </nav>

      <header className="max-w-7xl mx-auto px-5 pt-10 pb-14 grid lg:grid-cols-2 gap-10 items-center">
        <div className="space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3.5 py-1.5 text-xs font-semibold text-violet-300">
            <ShieldCheck className="w-4 h-4 text-violet-400" />
            {t(lang, 'landing_pill')}
          </span>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl leading-tight tracking-tight">
            {t(lang, 'landing_h1_pre')}{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-lavender-200">
              {t(lang, 'landing_h1_accent')}
            </span>{' '}
            {t(lang, 'landing_h1_post')}
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-muted)] max-w-xl">{t(lang, 'landing_desc')}</p>
          <div className="flex flex-wrap gap-3">
            <Link to="/login" className="velo-btn-primary px-6 py-3 text-base">
              {t(lang, 'landing_launch_demo')}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/signup" className="velo-btn-secondary px-6 py-3 text-base">
              {t(lang, 'landing_create_account')}
            </Link>
          </div>
          <DemoDisclaimerBanner />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {pillars.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="velo-card p-5 space-y-2.5 hover:border-violet-500/40 transition">
                <Icon className={`w-6 h-6 ${card.cls}`} />
                <h2 className="font-display font-bold text-base">{card.title}</h2>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
          <div className="sm:col-span-2 velo-card p-5 flex items-start gap-3 border-violet-500/30">
            <Activity className="w-6 h-6 text-violet-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display font-bold text-sm">
                {tr('Cross-Module Unified Threat Timeline & Safety Recommendations', 'ஒருங்கிணைந்த அச்சுறுத்தல் நேரக்கோடு & பாதுகாப்பு பரிந்துரைகள்')}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {tr(
                  'Physical SOS activations, offline mesh relays, doxxing scans, and AI harassment alerts correlate in one private timeline with privacy-first controls.',
                  'SOS செயல்பாடுகள், மெஷ் பரிமாற்றங்கள், Anti-Doxxing சோதனைகள் மற்றும் AI தொல்லை எச்சரிக்கைகள் ஒரே தனியுரிமைப் பதிவில் இணையும்.'
                )}
              </p>
            </div>
          </div>
        </div>
      </header>
    </div>
  );
}

export function LoginPage() {
  const { lang, loginWithCredentials } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await loginWithCredentials(email, password);
      if (!user.onboardingCompleted) {
        navigate('/onboarding');
      } else {
        navigate('/app/home');
      }
    } catch (err: any) {
      setError(err.message || 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-app)] p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link to="/" className="font-display font-extrabold text-xl">
            {t(lang, 'app_name')}
          </Link>
          <PublicLangButton />
        </div>

        <div className="velo-card p-6 space-y-5">
          <div>
            <h1 className="font-display font-bold text-2xl">{t(lang, 'login_title')}</h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">{t(lang, 'login_sub')}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEmail('ananya@velo.demo');
              setPassword('VeloSafe@2026');
            }}
            className="w-full velo-btn-secondary py-2 text-xs"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            {t(lang, 'demo_fill_user')}
          </button>

          {error && <div className="rounded-xl bg-crimson-600/15 border border-crimson-500/40 px-3.5 py-2.5 text-xs text-crimson-300">{error}</div>}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1">{t(lang, 'email')}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="velo-input"
                placeholder="ananya@velo.demo"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t(lang, 'password')}</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="velo-input"
                placeholder="••••••••"
              />
            </div>
            <button type="submit" disabled={busy} className="w-full velo-btn-primary py-3">
              <Lock className="w-4 h-4" />
              {busy ? '...' : t(lang, 'sign_in')}
            </button>
          </form>

          <p className="text-xs text-center text-[var(--text-muted)]">
            {t(lang, 'no_account')}{' '}
            <Link to="/signup" className="text-violet-400 font-semibold hover:underline">
              {t(lang, 'get_started')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function SignupPage() {
  const { lang, setSessionFromAuth, refreshSession } = useApp();
  const navigate = useNavigate();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'ta'>(lang);
  const [privacyAccepted, setPrivacyAccepted] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!privacyAccepted) {
      setError(tr('Please accept privacy terms to continue.', 'தொடர தனியுரிமை விதிமுறைகளை ஏற்கவும்.'));
      return;
    }
    setBusy(true);
    try {
      const data = await apiRequest<{ token: string; user: any }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          email,
          phone,
          password,
          preferredLanguage,
          privacyAccepted: true,
        }),
      });
      setSessionFromAuth(data.token, data.user);
      await refreshSession();
      navigate('/onboarding');
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-app)] p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link to="/" className="font-display font-extrabold text-xl">
            {t(lang, 'app_name')}
          </Link>
          <PublicLangButton />
        </div>

        <div className="velo-card p-6 space-y-5">
          <div>
            <h1 className="font-display font-bold text-2xl">{t(lang, 'signup_title')}</h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">{t(lang, 'signup_sub')}</p>
          </div>

          {error && <div className="rounded-xl bg-crimson-600/15 border border-crimson-500/40 px-3.5 py-2.5 text-xs text-crimson-300">{error}</div>}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium mb-1">{t(lang, 'full_name')}</label>
              <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="velo-input" placeholder="Ananya Sundaram" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t(lang, 'email')}</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="velo-input" placeholder="you@example.com" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t(lang, 'phone')}</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="velo-input" placeholder="+91 98401 00000" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t(lang, 'password')}</label>
              <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="velo-input" placeholder="Min 8 characters" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t(lang, 'language')}</label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as 'en' | 'ta')}
                className="velo-input"
              >
                <option value="en">English</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </div>
            <label className="flex items-start gap-2 text-xs text-[var(--text-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={privacyAccepted}
                onChange={(e) => setPrivacyAccepted(e.target.checked)}
                className="mt-0.5 rounded"
              />
              <span>
                {tr(
                  'I accept VELO privacy-first data rules (minimal storage, revocable biometric/location consent).',
                  'VELO தனியுரிமை விதிகளை ஏற்கிறேன் (குறைந்தபட்ச தரவு சேமிப்பு, ரத்து செய்யக்கூடிய சென்சார்/இருப்பிட அனுமதி).'
                )}
              </span>
            </label>
            <button type="submit" disabled={busy} className="w-full velo-btn-primary py-3">
              {busy ? '...' : t(lang, 'get_started')}
            </button>
          </form>

          <p className="text-xs text-center text-[var(--text-muted)]">
            {t(lang, 'have_account')}{' '}
            <Link to="/login" className="text-violet-400 font-semibold hover:underline">
              {t(lang, 'sign_in')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function OnboardingPage() {
  const { lang, refreshSession } = useApp();
  const navigate = useNavigate();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [relationship, setRelationship] = useState('Sister');
  const [realPin, setRealPin] = useState('2580');
  const [duressPin, setDuressPin] = useState('9119');
  const [biometricConsent, setBiometricConsent] = useState(true);
  const [sensorConsent, setSensorConsent] = useState(true);
  const [locationConsent, setLocationConsent] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleComplete = async (skipContact = false) => {
    setError('');
    setBusy(true);
    try {
      if (!skipContact && contactName.trim() && contactPhone.trim()) {
        await apiRequest('/emergency/contacts', {
          method: 'POST',
          body: JSON.stringify({
            name: contactName.trim(),
            phone: contactPhone.trim(),
            relationship,
            isPrimary: true,
            priorityOrder: 1,
          }),
        });
      }
      if (realPin.trim() && duressPin.trim() && realPin !== duressPin) {
        await apiRequest('/auth/pins', {
          method: 'PUT',
          body: JSON.stringify({ realPin: realPin.trim(), duressPin: duressPin.trim() }),
        });
      }
      await apiRequest('/auth/preferences', {
        method: 'PUT',
        body: JSON.stringify({
          biometricConsentGranted: biometricConsent,
          sensorConsentGranted: sensorConsent,
          locationConsentGranted: locationConsent,
        }),
      });
      await apiRequest('/auth/onboarding', { method: 'POST', body: '{}' });
      await refreshSession();
      navigate('/app/home');
    } catch (err: any) {
      setError(err.message || 'Could not save setup');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-app)] p-4">
      <div className="w-full max-w-xl velo-card p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display font-bold text-2xl">{t(lang, 'onboarding_title')}</h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">{t(lang, 'onboarding_sub')}</p>
          </div>
          <PublicLangButton />
        </div>

        {error && <div className="rounded-xl bg-crimson-600/15 border border-crimson-500/40 px-3.5 py-2.5 text-xs text-crimson-300">{error}</div>}

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">{tr('Primary Emergency Contact Name', 'முதன்மை அவசரத் தொடர்பு பெயர்')}</label>
            <input value={contactName} onChange={(e) => setContactName(e.target.value)} className="velo-input" placeholder="Kavitha Sundaram" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{tr('Contact Phone', 'தொலைபேசி எண்')}</label>
            <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="velo-input" placeholder="+91 98401 11223" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{tr('Real Cancellation PIN (4-6 digits)', 'உண்மையான ரத்து PIN (4-6 இலக்கம்)')}</label>
            <input value={realPin} onChange={(e) => setRealPin(e.target.value)} className="velo-input" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{tr('Silent Duress PIN (triggers CRITICAL)', 'ரகசிய Duress PIN (CRITICAL உயர்வு)')}</label>
            <input value={duressPin} onChange={(e) => setDuressPin(e.target.value)} className="velo-input" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{tr('Relationship', 'உறவு')}</label>
            <input value={relationship} onChange={(e) => setRelationship(e.target.value)} className="velo-input" />
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl bg-[var(--bg-elevated)] p-4 text-xs">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input type="checkbox" checked={biometricConsent} onChange={(e) => setBiometricConsent(e.target.checked)} />
            <span>{tr('Allow explicit WebAuthn biometric passkey & distress preferences (revocable anytime)', 'WebAuthn பயோமெட்ரிக் Passkey மற்றும் அவசர அமைப்புகளை அனுமதி')}</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input type="checkbox" checked={sensorConsent} onChange={(e) => setSensorConsent(e.target.checked)} />
            <span>{tr('Allow device motion/shake check-in prompts', 'சாதன அசைவு/குலுக்கல் சோதனை அறிவிப்புகளை அனுமதி')}</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input type="checkbox" checked={locationConsent} onChange={(e) => setLocationConsent(e.target.checked)} />
            <span>{tr('Share last-known coordinates during active SOS only', 'SOS செயலில் இருக்கும்போது மட்டும் கடைசி இருப்பிடத்தைச் சேமி')}</span>
          </label>
        </div>

        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={busy} onClick={() => handleComplete(false)} className="velo-btn-primary">
            {tr('Save & Enter Security Dashboard', 'சேமித்து பாதுகாப்பு பலகையைத் திற')}
          </button>
          <button type="button" disabled={busy} onClick={() => handleComplete(true)} className="velo-btn-secondary">
            {tr('Skip Contact Setup for Later', 'தொடர்பை பிறகு அமைக்கவும்')}
          </button>
        </div>
      </div>
    </div>
  );
}
