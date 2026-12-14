import {
  Activity,
  AlertOctagon,
  BatteryWarning,
  Bell,
  EyeOff,
  Globe,
  Home,
  LogOut,
  Menu,
  MessageSquareWarning,
  Moon,
  Radio,
  Sun,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';

export function LayoutShell() {
  const {
    user,
    lang,
    setLang,
    theme,
    setTheme,
    isOnline,
    networkType,
    batteryLevel,
    unreadNotifications,
    activeEmergency,
    logout,
  } = useApp();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // 7 Focused Navigation Sections
  const mainLinks = [
    { to: '/app/home', label: t(lang, 'nav_home'), icon: Home },
    {
      to: '/app/emergency',
      label: t(lang, 'nav_emergency'),
      icon: AlertOctagon,
      badge: activeEmergency ? 'SOS' : undefined,
    },
    { to: '/app/mesh', label: t(lang, 'nav_mesh'), icon: Radio },
    { to: '/app/privacy-doxx', label: t(lang, 'nav_privacy'), icon: EyeOff },
    { to: '/app/ai-filter', label: t(lang, 'nav_ai_filter'), icon: MessageSquareWarning },
    { to: '/app/activity', label: t(lang, 'nav_activity'), icon: Activity },
    { to: '/app/profile', label: t(lang, 'nav_profile'), icon: User },
  ];

  // Primary 5 links shown in compact mobile bottom bar (Activity & Profile remain in header & mobile drawer)
  const mobileBottomLinks = mainLinks.slice(0, 5);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 border-r border-[var(--border-subtle)] bg-[var(--bg-card)] z-30">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <Link to="/app/home" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center text-white font-display font-extrabold">
              V
            </div>
            <div>
              <span className="font-display font-bold text-lg tracking-tight block leading-none">{t(lang, 'app_name')}</span>
              <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">{t(lang, 'sub_brand')}</span>
            </div>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {mainLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-violet-600 text-white'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge && (
                  <span className="rounded-full bg-crimson-600 text-white px-2 py-0.5 text-[10px] font-bold animate-pulse">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* Persistent Sidebar SOS & Sign Out */}
        <div className="p-4 border-t border-[var(--border-subtle)] space-y-2.5">
          <button
            onClick={() => navigate('/app/emergency')}
            className={`w-full velo-btn-sos py-3 ${activeEmergency ? 'animate-pulse ring-2 ring-crimson-400' : ''}`}
          >
            <AlertOctagon className="w-5 h-5" />
            {activeEmergency ? t(lang, 'sos_active_status') : t(lang, 'sos_emergency')}
          </button>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="w-full velo-btn-secondary py-2 text-xs"
          >
            <LogOut className="w-4 h-4" />
            {t(lang, 'sign_out')} ({user?.fullName})
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 lg:pl-72 flex flex-col min-h-screen pb-20 md:pb-6">
        <header className="sticky top-0 z-20 backdrop-blur-md bg-[var(--bg-card)]/90 border-b border-[var(--border-subtle)] px-4 md:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-xl bg-[var(--bg-elevated)]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <span className="md:hidden font-display font-bold text-base">VELO</span>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium bg-[var(--bg-elevated)]">
              {isOnline ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  {t(lang, 'online')}
                  {networkType ? ` (${networkType.toUpperCase()})` : ''}
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                  {t(lang, 'offline_fallback')}
                </>
              )}
            </span>
            {batteryLevel !== null && batteryLevel <= 25 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-400 px-2.5 py-1 text-xs font-semibold">
                <BatteryWarning className="w-3.5 h-3.5" />
                {t(lang, 'low_battery', { level: batteryLevel })}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              title="Switch English / Tamil"
            >
              <Globe className="w-3.5 h-3.5 text-violet-400" />
              {lang === 'en' ? 'EN / தமிழ்' : 'தமிழ் / EN'}
            </button>
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              className="p-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-violet-600" />}
            </button>
            <Link
              to="/app/notifications"
              className="relative p-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              aria-label={t(lang, 'nav_notifications')}
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-crimson-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </Link>
            <button onClick={() => navigate('/app/emergency')} className="md:hidden velo-btn-sos px-3 py-1.5 text-xs">
              <AlertOctagon className="w-4 h-4" />
              {t(lang, 'sos_button')}
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="md:hidden fixed inset-0 top-14 z-30 bg-[var(--bg-card)] p-4 overflow-y-auto space-y-1">
            {mainLinks.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium hover:bg-[var(--bg-elevated)]"
                >
                  <Icon className="w-4 h-4 text-violet-400" />
                  {item.label}
                </NavLink>
              );
            })}
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                logout();
                navigate('/login');
              }}
              className="w-full mt-4 velo-btn-secondary"
            >
              <LogOut className="w-4 h-4" />
              {t(lang, 'sign_out')}
            </button>
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-[var(--bg-card)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] grid grid-cols-5 px-1 py-1.5">
        {mobileBottomLinks.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-medium ${
                  isActive ? 'text-violet-400 font-semibold' : 'text-[var(--text-muted)]'
                }`
              }
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-[64px]">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
