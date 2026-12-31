import React from 'react';
import { Layout } from './components/Layout';
import { useAppState } from './hooks/useAppState';
import { DashboardPage } from './pages/DashboardPage';
import { RunningGpsPage } from './pages/RunningGpsPage';
import { CorrectorPage } from './pages/CorrectorPage';
import { ProfilePage } from './pages/ProfilePage';

export const App: React.FC = () => {
  const {
    profile,
    updateProfile,
    sessions,
    addSession,
    addMultipleSessions,
    deleteSession,
    loadDemoData,
    theme,
    toggleTheme,
    route,
    navigate,
  } = useAppState();

  return (
    <Layout
      route={route}
      onNavigate={navigate}
      theme={theme}
      onToggleTheme={toggleTheme}
      multiplier={profile.stepCorrectionMultiplier}
    >
      {route === '/' && (
        <DashboardPage
          profile={profile}
          sessions={sessions}
          onDeleteSession={deleteSession}
          onLoadDemo={loadDemoData}
          onNavigate={navigate}
        />
      )}

      {route === '/running' && (
        <RunningGpsPage
          profile={profile}
          onSaveSession={addSession}
          onGoToDashboard={() => navigate('/')}
        />
      )}

      {route === '/corrector' && (
        <CorrectorPage
          profile={profile}
          onSaveSession={addSession}
          onImportSessions={(imported, restoredProfile) => {
            if (restoredProfile) {
              updateProfile(restoredProfile);
            }
            addMultipleSessions(imported);
          }}
          onGoToDashboard={() => navigate('/')}
        />
      )}

      {route === '/perfil' && (
        <ProfilePage profile={profile} onSaveProfile={updateProfile} />
      )}
    </Layout>
  );
};

export default App;
