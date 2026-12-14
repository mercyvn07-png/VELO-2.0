import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LayoutShell } from './components/LayoutShell';
import { AppProvider, useApp } from './context/AppContext';
import { t } from './i18n/translations';
import { ActivityTimelinePage } from './pages/ActivityTimelinePage';
import { AiHarassmentPage } from './pages/AiHarassmentPage';
import { AntiDoxxPage } from './pages/AntiDoxxPage';
import { EmergencySosPage } from './pages/EmergencySosPage';
import { HomeDashboardPage } from './pages/HomeDashboardPage';
import { MeshNetworkPage } from './pages/MeshNetworkPage';
import { NotificationsCentrePage } from './pages/NotificationsCentrePage';
import { LandingPage, LoginPage, OnboardingPage, SignupPage } from './pages/PublicAuthPages';
import { ProfileSettingsPage } from './pages/SafetyCentreProfilePages';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading, lang } = useApp();
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">{t(lang, 'loading_velo')}</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <AppProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route
            path="/onboarding"
            element={
              <RequireAuth>
                <OnboardingPage />
              </RequireAuth>
            }
          />

          <Route
            path="/app"
            element={
              <RequireAuth>
                <LayoutShell />
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="/app/home" replace />} />
            <Route path="home" element={<HomeDashboardPage />} />
            <Route path="emergency" element={<EmergencySosPage />} />
            <Route path="mesh" element={<MeshNetworkPage />} />
            <Route path="privacy-doxx" element={<AntiDoxxPage />} />
            <Route path="ai-filter" element={<AiHarassmentPage />} />
            <Route path="activity" element={<ActivityTimelinePage />} />
            <Route path="profile" element={<ProfileSettingsPage />} />
            <Route path="notifications" element={<NotificationsCentrePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
