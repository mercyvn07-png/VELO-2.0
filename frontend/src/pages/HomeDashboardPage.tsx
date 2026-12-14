import {
  Activity,
  AlertOctagon,
  ArrowRight,
  EyeOff,
  MessageSquareWarning,
  Radio,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DemoDisclaimerBanner, IntegrationBadge, SeverityBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';
import { apiRequest } from '../lib/api';

export function HomeDashboardPage() {
  const { user, lang, isOnline, activeEmergency, triggerOneTapSos } = useApp();
  const navigate = useNavigate();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);

  const [dashboard, setDashboard] = useState<any>(null);
  const [sosBusy, setSosBusy] = useState(false);

  const loadDashboard = async () => {
    try {
      const data = await apiRequest('/safety/dashboard');
      setDashboard(data);
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [activeEmergency]);

  const handleQuickSos = async () => {
    setSosBusy(true);
    try {
      await triggerOneTapSos({ triggerSource: 'manual_sos' });
      navigate('/app/emergency');
    } finally {
      setSosBusy(false);
    }
  };

  const modules = dashboard?.modules;
  const latestScan = modules?.antiDoxx?.latestScan;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl">
            {t(lang, 'home_greeting')} — {user?.fullName?.split(' ')[0]}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">{t(lang, 'home_sub')}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 border border-violet-500/30 px-3 py-1 text-xs font-semibold text-violet-300">
          <ShieldCheck className="w-4 h-4" />
          {tr('4 Security Pillars Active', '4 பாதுகாப்பு தூண்கள் செயலில்')}
        </span>
      </div>

      {/* Prominent SOS Hero Card */}
      <section
        className={`velo-card p-5 sm:p-6 border ${
          activeEmergency ? 'border-crimson-500 bg-crimson-600/10' : 'border-crimson-500/35 bg-gradient-to-br from-crimson-600/15 to-violet-600/10'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <AlertOctagon className="w-5 h-5 text-crimson-400" />
              <h2 className="font-display font-bold text-lg">
                {activeEmergency ? t(lang, 'home_active_sos_banner') : t(lang, 'home_sos_cta')}
              </h2>
            </div>
            <p className="text-xs text-[var(--text-muted)]">{t(lang, 'home_sos_sub')}</p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            {activeEmergency ? (
              <Link to="/app/emergency" className="velo-btn-sos px-5 py-3 animate-pulse">
                {t(lang, 'sos_active_status')}
              </Link>
            ) : (
              <button type="button" disabled={sosBusy} onClick={handleQuickSos} className="velo-btn-sos px-6 py-3">
                <AlertOctagon className="w-4 h-4" />
                {sosBusy ? '...' : t(lang, 'em_trigger_sos')}
              </button>
            )}
            <Link to="/app/emergency" className="velo-btn-secondary px-4 py-3 text-xs">
              {tr('Open SOS Controls', 'SOS கட்டுப்பாடுகள்')}
            </Link>
          </div>
        </div>
      </section>

      {/* 4 Core Pillar Status Cards */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Pillar 1: Biometric Distress & SOS */}
        <Link to="/app/emergency" className="velo-card p-4 space-y-2.5 hover:border-crimson-500/40 transition">
          <div className="flex items-center justify-between">
            <AlertOctagon className="w-5 h-5 text-crimson-400" />
            <IntegrationBadge classification="fully_integrated" />
          </div>
          <h3 className="font-display font-bold text-sm">{tEnum(lang, 'biometric_sos')}</h3>
          <p className="text-xs text-[var(--text-muted)]">
            {modules?.biometricSos?.activeEmergency
              ? tr('Active SOS — cascade running', 'SOS செயலில் உள்ளது')
              : tr(
                  `Standby • ${modules?.biometricSos?.contactsCount ?? 0} emergency contacts`,
                  `தயார் நிலை • ${modules?.biometricSos?.contactsCount ?? 0} அவசரத் தொடர்புகள்`
                )}
          </p>
        </Link>

        {/* Pillar 2: Encrypted Emergency Mesh */}
        <Link to="/app/mesh" className="velo-card p-4 space-y-2.5 hover:border-sky-500/40 transition">
          <div className="flex items-center justify-between">
            <Radio className="w-5 h-5 text-sky-400" />
            <IntegrationBadge classification="partially_integrated" />
          </div>
          <h3 className="font-display font-bold text-sm">{tEnum(lang, 'mesh_network')}</h3>
          <p className="text-xs text-[var(--text-muted)]">
            {tr(
              `${modules?.meshNetwork?.peersCount ?? 0} nodes (${modules?.meshNetwork?.livePeersCount ?? 0} P2P) • ${modules?.meshNetwork?.messagesCount ?? 0} messages`,
              `${modules?.meshNetwork?.peersCount ?? 0} சாதனங்கள் • ${modules?.meshNetwork?.messagesCount ?? 0} செய்திகள்`
            )}
          </p>
        </Link>

        {/* Pillar 3: Anti-Doxxing Shield */}
        <Link to="/app/privacy-doxx" className="velo-card p-4 space-y-2.5 hover:border-violet-500/40 transition">
          <div className="flex items-center justify-between">
            <EyeOff className="w-5 h-5 text-violet-400" />
            <IntegrationBadge classification="fully_integrated" />
          </div>
          <h3 className="font-display font-bold text-sm">{tEnum(lang, 'anti_doxx')}</h3>
          <p className="text-xs text-[var(--text-muted)]">
            {latestScan
              ? tr(
                  `Latest: ${latestScan.risk_score}/100 (${latestScan.risk_level})`,
                  `கடைசி சோதனை: ${latestScan.risk_score}/100`
                )
              : tr('No exposure scans recorded yet', 'இதுவரை சோதனைகள் இல்லை')}
          </p>
        </Link>

        {/* Pillar 4: AI Harassment Filter */}
        <Link to="/app/ai-filter" className="velo-card p-4 space-y-2.5 hover:border-emerald-500/40 transition">
          <div className="flex items-center justify-between">
            <MessageSquareWarning className="w-5 h-5 text-emerald-400" />
            <IntegrationBadge classification="fully_integrated" />
          </div>
          <h3 className="font-display font-bold text-sm">{tEnum(lang, 'harassment_filter')}</h3>
          <p className="text-xs text-[var(--text-muted)]">
            {tr(
              `${modules?.aiHarassment?.flaggedCount ?? 0} flagged message(s) awaiting review`,
              `${modules?.aiHarassment?.flaggedCount ?? 0} கொடியிடப்பட்ட செய்திகள்`
            )}
          </p>
        </Link>
      </section>

      {/* Contextual Cross-Module Recommendations + Recent Timeline */}
      <div className="grid lg:grid-cols-2 gap-5">
        <section className="velo-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-400" />
            <h2 className="font-display font-bold text-base">{t(lang, 'home_recs_title')}</h2>
          </div>
          <div className="space-y-2.5">
            {(dashboard?.recommendations || []).map((rec: any, idx: number) => (
              <Link
                key={`${rec.module}-${idx}`}
                to={rec.route || '/app/home'}
                className="flex items-start justify-between gap-3 rounded-xl bg-[var(--bg-elevated)] p-3 hover:border-violet-500/40 border border-transparent transition"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <SeverityBadge level={rec.priority} />
                    <span className="text-xs font-semibold">{tEnum(lang, rec.module)}</span>
                  </div>
                  <p className="text-xs text-[var(--text-primary)]">{rec.message}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-1" />
              </Link>
            ))}
          </div>
          {!isOnline && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">
              {tr(
                'Internet offline: Mesh local BroadcastChannel P2P and SMS fallback remain available.',
                'இணையம் இல்லை: உள்ளூர் மெஷ் BroadcastChannel P2P மற்றும் SMS மாற்று முறை தயாராக உள்ளன.'
              )}
            </div>
          )}
        </section>

        <section className="velo-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-violet-400" />
              <h2 className="font-display font-bold text-base">{t(lang, 'home_timeline_title')}</h2>
            </div>
            <Link to="/app/activity" className="text-xs text-violet-400 font-semibold hover:underline">
              {t(lang, 'home_open_timeline')}
            </Link>
          </div>
          <div className="space-y-2.5">
            {(dashboard?.recentTimeline || []).map((ev: any) => (
              <div key={ev.id} className="rounded-xl bg-[var(--bg-elevated)] p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{ev.title}</span>
                  <SeverityBadge level={ev.severity} />
                </div>
                <p className="text-xs text-[var(--text-muted)]">{ev.summary}</p>
                <p className="text-[10px] text-[var(--text-muted)]">
                  {tEnum(lang, ev.source_module)} • {new Date(ev.created_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <DemoDisclaimerBanner />
    </div>
  );
}
