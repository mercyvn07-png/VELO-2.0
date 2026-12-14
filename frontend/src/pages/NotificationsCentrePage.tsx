import { Bell, CheckCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { apiRequest } from '../lib/api';

export function NotificationsCentrePage() {
  const { lang, refreshNotifications } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    try {
      const res = await apiRequest<{ notifications: any[] }>('/notifications');
      setItems(res.notifications || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST', body: '{}' });
    await refreshNotifications();
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display font-bold text-2xl flex items-center gap-2">
          <Bell className="w-6 h-6 text-violet-400" />
          {t(lang, 'nav_notifications')}
        </h1>
        {items.length > 0 && (
          <button type="button" onClick={markAllRead} className="velo-btn-secondary text-xs">
            <CheckCheck className="w-4 h-4" />
            {tr('Mark all read', 'அனைத்தையும் படித்ததாகக் குறி')}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title={tr('No notifications yet', 'அறிவிப்புகள் இல்லை')}
          description={tr('SOS alerts, mesh relays, and system updates will appear here.', 'SOS, மெஷ் மற்றும் கணினி அறிவிப்புகள் இங்கே காட்டப்படும்.')}
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <div
              key={n.id}
              className={`velo-card p-4 text-xs space-y-1 ${!n.is_read ? 'border-violet-500/40' : 'opacity-80'}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold">{n.title}</span>
                <span className="text-[10px] text-[var(--text-muted)]">{new Date(n.created_at).toLocaleString()}</span>
              </div>
              <p className="text-[var(--text-muted)]">{n.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
