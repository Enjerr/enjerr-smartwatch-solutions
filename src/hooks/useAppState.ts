import { useCallback, useEffect, useState } from 'react';
import { AppRoute, SessionRecord, ThemeMode, UserProfile } from '../types';
import { localStorageAdapter } from '../services/storage';
import { generateDemoSessions } from '../utils/demoData';

const VALID_ROUTES: AppRoute[] = ['/', '/running', '/corrector', '/perfil'];
const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '');

function getRouteFromPath(): AppRoute {
  let path = window.location.pathname;
  if (BASE_PATH && path.startsWith(BASE_PATH)) {
    path = path.slice(BASE_PATH.length) || '/';
  }
  return VALID_ROUTES.includes(path as AppRoute) ? (path as AppRoute) : '/';
}

export function useAppState() {
  const [profile, setProfile] = useState<UserProfile>(() => localStorageAdapter.getProfile());
  const [sessions, setSessions] = useState<SessionRecord[]>(() =>
    localStorageAdapter.getSessions()
  );
  const [theme, setTheme] = useState<ThemeMode>(() => localStorageAdapter.getTheme());
  const [route, setRoute] = useState<AppRoute>(() => getRouteFromPath());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorageAdapter.saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(getRouteFromPath());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    const targetPath = `${BASE_PATH}${nextRoute === '/' ? '/' : nextRoute}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const updateProfile = useCallback((nextProfile: UserProfile) => {
    setProfile(nextProfile);
    localStorageAdapter.saveProfile(nextProfile);
  }, []);

  const addSession = useCallback((session: SessionRecord) => {
    setSessions((prev) => {
      const updated = [session, ...prev].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      localStorageAdapter.saveSessions(updated);
      return updated;
    });
  }, []);

  const addMultipleSessions = useCallback((incoming: SessionRecord[]) => {
    setSessions((prev) => {
      const existingIds = new Set(prev.map((s) => s.id));
      const merged = [
        ...incoming.filter((s) => !existingIds.has(s.id)),
        ...prev,
      ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      localStorageAdapter.saveSessions(merged);
      return merged;
    });
  }, []);

  const deleteSession = useCallback((id: string) => {
    setSessions((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      localStorageAdapter.saveSessions(updated);
      return updated;
    });
  }, []);

  const loadDemoData = useCallback(() => {
    const demo = generateDemoSessions(profile);
    setSessions((prev) => {
      const nonDemo = prev.filter((s) => !s.id.startsWith('demo-'));
      const updated = [...demo, ...nonDemo].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      localStorageAdapter.saveSessions(updated);
      return updated;
    });
  }, [profile]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return {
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
  };
}
