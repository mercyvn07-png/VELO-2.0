import { Activity, ArrowRight, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, SeverityBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';
import { apiRequest } from '../lib/api';

export function ActivityTimelinePage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);

  const [moduleFilter, setModuleFilter] = useState<'all' | 'biometric_sos' | 'mesh_network' | 'anti_doxx' | 'ai_harassment'>('all');
  const [events, setEvents] = useState<any[]>([]);

  const loadTimeline = async (mod = moduleFilter) => {
    try {
      const data = await apiRequest<{ events: any[] }>(`/safety/timeline?module=${encodeURIComponent(mod)}`);
      setEvents(data.events || []);
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    loadTimeline(moduleFilter);
  }, [moduleFilter]);

  const handleDelete = async (id: string) => {
    await apiRequest(`/safety/timeline/${id}`, { method: 'DELETE' });
    await loadTimeline(moduleFilter);
  };

  const filters = [
    { key: 'all', en: 'All Modules', ta: 'அனைத்தும்' },
    { key: 'biometric_sos', en: 'Biometric SOS', ta: 'பயோமெட்ரிக் SOS' },
    { key: 'mesh_network', en: 'Mesh Network', ta: 'மெஷ் வலையமைப்பு' },
    { key: 'anti_doxx', en: 'Anti-Doxxing', ta: 'Anti-Doxxing' },
    { key: 'ai_harassment', en: 'AI Protection', ta: 'AI பாதுகாப்பு' },
  ] as const;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl flex items-center gap-2">
          <Activity className="w-6 h-6 text-violet-400" />
          {t(lang, 'act_title')}
        </h1>
        <p className="text-xs text-[var(--text-muted)]">{t(lang, 'act_sub')}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setModuleFilter(f.key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              moduleFilter === f.key
                ? 'bg-violet-600 text-white'
                : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tr(f.en, f.ta)}
          </button>
        ))}
      </div>

      {events.length === 0 ? (
        <EmptyState
          title={tr('No threat events in this filter', 'இந்த வடிகட்டியில் நிகழ்வுகள் இல்லை')}
          description={tr(
            'Events from SOS activations, encrypted mesh relays, anti-doxxing scans, and AI filtering appear here.',
            'SOS, மெஷ், Anti-Doxxing மற்றும் AI வடிகட்டி நிகழ்வுகள் இங்கே தோன்றும்.'
          )}
        />
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <div key={ev.id} className="velo-card p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SeverityBadge level={ev.severity} />
                  <span className="rounded-full bg-violet-500/15 text-violet-300 px-2.5 py-0.5 text-[10px] font-semibold">
                    {tEnum(lang, ev.source_module)}
                  </span>
                  <span className="font-bold text-sm">{ev.title}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-[var(--text-muted)]">{new Date(ev.created_at).toLocaleString()}</span>
                  <button
                    type="button"
                    onClick={() => handleDelete(ev.id)}
                    className="p-1 text-crimson-400 hover:bg-crimson-500/10 rounded"
                    aria-label="Delete timeline event"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-[var(--text-muted)]">{ev.summary}</p>
              {ev.recommended_action && (
                <div className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] px-3 py-2">
                  <span>
                    <strong>{tr('Recommended:', 'பரிந்துரை:')}</strong> {ev.recommended_action}
                  </span>
                  {ev.target_route && (
                    <Link to={ev.target_route} className="inline-flex items-center gap-1 text-violet-400 font-semibold hover:underline">
                      {tr('Open', 'திற')}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
