import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { type Lang } from '../i18n/translations';
import {
  API_BASE,
  apiRequest,
  clearOfflineSosQueue,
  getOfflineSosQueue,
  getStoredToken,
  queueOfflineSos,
  setStoredToken,
} from '../lib/api';

export interface VeloUser {
  id: string;
  email: string;
  phone?: string;
  role: 'user' | 'admin';
  fullName: string;
  city?: string;
  preferredLanguage?: Lang;
  onboardingCompleted?: boolean;
  hasPinsConfigured?: boolean;
  hasBiometricPasskey?: boolean;
  webauthnCredentialId?: string | null;
}

export interface UserPreferences {
  theme: 'light' | 'dark';
  high_contrast: number;
  font_scale: 'normal' | 'large' | 'xl';
  voice_assisted: number;
  biometric_consent_granted: number;
  sensor_consent_granted: number;
  location_consent_granted: number;
  escalation_wait_seconds: number;
  data_retention_days: number;
}

interface AppContextValue {
  user: VeloUser | null;
  preferences: UserPreferences | null;
  loading: boolean;
  lang: Lang;
  theme: 'light' | 'dark';
  highContrast: boolean;
  fontScale: 'normal' | 'large' | 'xl';
  isOnline: boolean;
  networkType: string | null;
  batteryLevel: number | null;
  batteryCharging: boolean | null;
  unreadNotifications: number;
  activeEmergency: any | null;
  setLang: (lang: Lang) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setHighContrast: (v: boolean) => void;
  setFontScale: (s: 'normal' | 'large' | 'xl') => void;
  loginWithCredentials: (email: string, password: string) => Promise<VeloUser>;
  setSessionFromAuth: (token: string, user: VeloUser) => void;
  logout: () => void;
  refreshSession: () => Promise<void>;
  refreshEmergency: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  speakGuidance: (text: string) => void;
  triggerOneTapSos: (opts?: {
    silentMode?: boolean;
    triggerSource?: 'manual_sos' | 'adaptive_multi_signal' | 'demo_simulation';
    corroboratingSignals?: string[];
    notes?: string;
  }) => Promise<{ offlineQueued: boolean; event?: any }>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<VeloUser | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('velo_lang') as Lang) || 'en');
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => (localStorage.getItem('velo_theme') as 'light' | 'dark') || 'dark');
  const [highContrast, setHighContrastState] = useState<boolean>(() => localStorage.getItem('velo_hc') === 'true');
  const [fontScale, setFontScaleState] = useState<'normal' | 'large' | 'xl'>(
    () => (localStorage.getItem('velo_fs') as 'normal' | 'large' | 'xl') || 'normal'
  );
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [networkType, setNetworkType] = useState<string | null>(() => {
    const conn = (navigator as any).connection;
    return conn?.effectiveType || null;
  });
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [batteryCharging, setBatteryCharging] = useState<boolean | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [activeEmergency, setActiveEmergency] = useState<any | null>(null);

  // Sync HTML accessibility, language & theme classes
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.classList.toggle('dark', theme === 'dark');
    root.classList.toggle('high-contrast', highContrast);
    root.classList.remove('font-scale-normal', 'font-scale-large', 'font-scale-xl');
    root.classList.add(`font-scale-${fontScale}`);
    localStorage.setItem('velo_theme', theme);
    localStorage.setItem('velo_hc', String(highContrast));
    localStorage.setItem('velo_fs', fontScale);
    localStorage.setItem('velo_lang', lang);
  }, [theme, highContrast, fontScale, lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    localStorage.setItem('velo_lang', next);
    if (getStoredToken()) {
      apiRequest('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ preferredLanguage: next }),
      }).catch(() => {});
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!getStoredToken()) return;
    try {
      const data = await apiRequest<{ unreadCount: number }>('/notifications');
      setUnreadNotifications(data.unreadCount || 0);
    } catch {
      // ignore transient
    }
  }, []);

  const refreshEmergency = useCallback(async () => {
    if (!getStoredToken()) return;
    try {
      const eRes = await apiRequest<{ activeEvent: any }>('/emergency/status');
      setActiveEmergency(eRes.activeEvent || null);
    } catch {
      // ignore transient
    }
  }, []);

  // Monitor online/offline + flush offline queued SOS payloads when connectivity returns
  useEffect(() => {
    const onOnline = async () => {
      setIsOnline(true);
      const queued = getOfflineSosQueue();
      if (queued.length > 0 && getStoredToken()) {
        try {
          for (const draft of queued) {
            await apiRequest('/emergency/sos', {
              method: 'POST',
              body: JSON.stringify({
                triggerMode: 'manual_sos',
                corroboratingSignals: ['manual_sos'],
                silentMode: Boolean(draft.silentMode),
                lat: draft.lat ?? undefined,
                lng: draft.lng ?? undefined,
                locationIsLive: false,
                locationFreshness: draft.lat != null ? 'delayed' : 'unavailable',
                lastLocationAt: draft.triggeredAt,
                networkStatus: 'restored_offline_sync',
                notes: draft.notes ? `[Synced from Offline Queue] ${draft.notes}` : '[Synced from Offline Queue]',
              }),
            });
          }
          clearOfflineSosQueue();
          await refreshEmergency();
        } catch {
          // retain queue until next reconnect
        }
      }
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshEmergency]);

  // Battery & Network monitoring where supported
  useEffect(() => {
    const nav = navigator as any;
    if (typeof nav.getBattery === 'function') {
      nav.getBattery().then((bat: any) => {
        setBatteryLevel(Math.round(bat.level * 100));
        setBatteryCharging(Boolean(bat.charging));
        bat.addEventListener('levelchange', () => setBatteryLevel(Math.round(bat.level * 100)));
        bat.addEventListener('chargingchange', () => setBatteryCharging(Boolean(bat.charging)));
      }).catch(() => {});
    }
    const conn = nav.connection;
    if (conn) {
      const onConn = () => setNetworkType(conn.effectiveType || null);
      conn.addEventListener?.('change', onConn);
      return () => conn.removeEventListener?.('change', onConn);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{ user: VeloUser; preferences: UserPreferences }>('/auth/me');
      if (data.user) {
        setUser({
          ...data.user,
          preferredLanguage: (data.user.preferredLanguage as Lang) || 'en',
        });
        if (data.preferences) {
          setPreferences(data.preferences);
        }
        await Promise.all([refreshEmergency(), refreshNotifications()]);
      }
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshEmergency, refreshNotifications]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  // Realtime SSE subscription
  useEffect(() => {
    const token = getStoredToken();
    if (!user || !token) return;
    const es = new EventSource(`${API_BASE}/notifications/stream?token=${encodeURIComponent(token)}`);
    es.addEventListener('notification', () => {
      refreshNotifications();
    });
    es.addEventListener('sos_activated', () => {
      refreshEmergency();
      refreshNotifications();
    });
    return () => es.close();
  }, [user, refreshNotifications, refreshEmergency]);

  const loginWithCredentials = async (email: string, password: string): Promise<VeloUser> => {
    const data = await apiRequest<{ token: string; user: VeloUser; preferences?: UserPreferences }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    if (data.preferences) setPreferences(data.preferences);
    if (data.user.preferredLanguage) setLangState(data.user.preferredLanguage);
    await Promise.all([refreshEmergency(), refreshNotifications()]);
    return data.user;
  };

  const setSessionFromAuth = (token: string, newUser: VeloUser) => {
    setStoredToken(token);
    setUser(newUser);
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setActiveEmergency(null);
  };

  const speakGuidance = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
      window.speechSynthesis.speak(utter);
    }
  };

  const triggerOneTapSos = async (opts?: {
    silentMode?: boolean;
    triggerSource?: 'manual_sos' | 'adaptive_multi_signal' | 'demo_simulation';
    corroboratingSignals?: string[];
    notes?: string;
  }) => {
    let lat: number | null = null;
    let lng: number | null = null;
    let accuracyM: number | null = null;
    let locationIsLive = false;
    let locationFreshness: 'current' | 'delayed' | 'unavailable' = 'unavailable';

    if (navigator.geolocation && navigator.onLine && preferences?.location_consent_granted !== 0) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => resolve(), 1800);
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            clearTimeout(timer);
            lat = Number(pos.coords.latitude.toFixed(5));
            lng = Number(pos.coords.longitude.toFixed(5));
            accuracyM = Math.round(pos.coords.accuracy);
            locationIsLive = true;
            locationFreshness = 'current';
            resolve();
          },
          () => {
            clearTimeout(timer);
            resolve();
          },
          { enableHighAccuracy: true, timeout: 1700, maximumAge: 15000 }
        );
      });
    }

    const locationLabel = lat !== null ? 'Device GPS Coordinates' : 'Location unavailable';

    if (!navigator.onLine) {
      queueOfflineSos({
        id: `offline-${Date.now()}`,
        triggeredAt: new Date().toISOString(),
        lat,
        lng,
        locationLabel,
        silentMode: Boolean(opts?.silentMode),
        notes: opts?.notes || '',
      });
      return { offlineQueued: true };
    }

    const event = await apiRequest('/emergency/sos', {
      method: 'POST',
      body: JSON.stringify({
        triggerMode: opts?.triggerSource || 'manual_sos',
        corroboratingSignals: opts?.corroboratingSignals || ['manual_sos'],
        silentMode: Boolean(opts?.silentMode),
        lat,
        lng,
        accuracyM,
        locationIsLive,
        locationFreshness,
        lastLocationAt: lat !== null ? new Date().toISOString() : undefined,
        networkStatus: isOnline ? networkType || 'online' : 'offline',
        batteryPercent: batteryLevel,
        notes: opts?.notes || undefined,
      }),
    });
    await refreshEmergency();
    return { offlineQueued: false, event };
  };

  return (
    <AppContext.Provider
      value={{
        user,
        preferences,
        loading,
        lang,
        theme,
        highContrast,
        fontScale,
        isOnline,
        networkType,
        batteryLevel,
        batteryCharging,
        unreadNotifications,
        activeEmergency,
        setLang,
        setTheme: setThemeState,
        setHighContrast: setHighContrastState,
        setFontScale: setFontScaleState,
        loginWithCredentials,
        setSessionFromAuth,
        logout,
        refreshSession,
        refreshEmergency,
        refreshNotifications,
        speakGuidance,
        triggerOneTapSos,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
