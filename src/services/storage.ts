import {
  AppBackupData,
  SessionRecord,
  ThemeMode,
  UserProfile,
} from '../types';
import { calculateTanakaMaxHR } from '../utils/calculations';

const STORAGE_KEYS = {
  PROFILE: 'runsync_profile_v1',
  SESSIONS: 'runsync_sessions_v1',
  THEME: 'runsync_theme_v1',
} as const;

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Mari',
  age: 32,
  weightKg: 58,
  heightCm: 164,
  sex: 'female',
  restingHR: 65,
  maxHR: calculateTanakaMaxHR(32),
  maxHRCauto: true,
  walkingStrideFactor: 0.413,
  runningStrideMode: 'dynamic',
  runningStrideFactor: 0.65,
  stepCorrectionMultiplier: 0.92,
};

export interface StorageAdapter {
  getProfile(): UserProfile;
  saveProfile(profile: UserProfile): void;
  getSessions(): SessionRecord[];
  saveSessions(sessions: SessionRecord[]): void;
  getTheme(): ThemeMode;
  saveTheme(theme: ThemeMode): void;
  exportBackup(): AppBackupData;
  importBackup(data: AppBackupData): { profile: UserProfile; sessions: SessionRecord[] };
}

export const localStorageAdapter: StorageAdapter = {
  getProfile(): UserProfile {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.PROFILE);
      if (!raw) return DEFAULT_PROFILE;
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      return { ...DEFAULT_PROFILE, ...parsed };
    } catch {
      return DEFAULT_PROFILE;
    }
  },

  saveProfile(profile: UserProfile): void {
    localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
  },

  getSessions(): SessionRecord[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SESSIONS);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as SessionRecord[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveSessions(sessions: SessionRecord[]): void {
    localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
  },

  getTheme(): ThemeMode {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME);
      if (saved === 'dark' || saved === 'light') return saved;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
      return 'light';
    } catch {
      return 'light';
    }
  },

  saveTheme(theme: ThemeMode): void {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  },

  exportBackup(): AppBackupData {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: this.getProfile(),
      sessions: this.getSessions(),
    };
  },

  importBackup(data: AppBackupData): { profile: UserProfile; sessions: SessionRecord[] } {
    const profile = { ...DEFAULT_PROFILE, ...(data.profile || {}) };
    const sessions = Array.isArray(data.sessions) ? data.sessions : [];
    this.saveProfile(profile);
    this.saveSessions(sessions);
    return { profile, sessions };
  },
};
