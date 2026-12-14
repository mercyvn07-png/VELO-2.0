import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';

export function IntegrationBadge({
  classification,
  label,
}: {
  classification: 'fully_integrated' | 'partially_integrated' | 'simulated' | 'unavailable';
  label?: string;
}) {
  const { lang } = useApp();
  const map: Record<string, { key: string; cls: string }> = {
    fully_integrated: {
      key: 'badge_fully_integrated',
      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    },
    partially_integrated: {
      key: 'badge_partially_integrated',
      cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    },
    simulated: {
      key: 'badge_simulated',
      cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    },
    unavailable: {
      key: 'badge_unavailable',
      cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    },
  };
  const item = map[classification] || map.simulated;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${item.cls}`}>
      {label && lang === 'en' ? label : t(lang, item.key)}
    </span>
  );
}

export function SeverityBadge({ level }: { level?: string | null }) {
  const { lang } = useApp();
  const normalized = (level || 'low').toLowerCase();
  const clsMap: Record<string, string> = {
    low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    safe: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    joke_banter: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    disagreement: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    info: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    restored_false_positive: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    moderate: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    mild_offensive: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    elevated: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    high: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    suspected_harassment: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    targeted_harassment: 'bg-crimson-600/20 text-crimson-300 border-crimson-500/40',
    threat: 'bg-crimson-600/20 text-crimson-300 border-crimson-500/40',
    critical: 'bg-crimson-600/20 text-crimson-300 border-crimson-500/40',
    high_risk_threat: 'bg-crimson-600/20 text-crimson-300 border-crimson-500/40',
    active: 'bg-crimson-600/20 text-crimson-300 border-crimson-500/40 animate-pulse',
    escalated_silent_duress: 'bg-crimson-600/20 text-crimson-300 border-crimson-500/40',
  };
  const icon =
    normalized === 'critical' || normalized === 'high_risk_threat' || normalized === 'active' || normalized === 'threat' || normalized === 'targeted_harassment' ? (
      <ShieldAlert className="w-3.5 h-3.5" />
    ) : normalized === 'elevated' || normalized === 'suspected_harassment' || normalized === 'moderate' ? (
      <AlertTriangle className="w-3.5 h-3.5" />
    ) : (
      <CheckCircle2 className="w-3.5 h-3.5" />
    );

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        clsMap[normalized] || 'bg-violet-500/15 text-violet-300 border-violet-500/30'
      }`}
    >
      {icon}
      {tEnum(lang, normalized)}
    </span>
  );
}

export function DemoDisclaimerBanner({ text }: { text?: string }) {
  const { lang } = useApp();
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3.5 py-2.5 text-xs text-[var(--text-primary)]">
      <Info className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
      <div>
        <span className="font-bold text-violet-400 mr-1.5">{t(lang, 'demo_badge')}:</span>
        {text || t(lang, 'demo_notice_default')}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: JSX.Element;
}) {
  return (
    <div className="velo-card p-8 text-center flex flex-col items-center gap-3">
      <div className="w-11 h-11 rounded-full bg-violet-500/15 text-violet-400 flex items-center justify-center">
        <Info className="w-5 h-5" />
      </div>
      <h3 className="font-display font-semibold text-base">{title}</h3>
      <p className="text-xs text-[var(--text-muted)] max-w-md">{description}</p>
      {action}
    </div>
  );
}
