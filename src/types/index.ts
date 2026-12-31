export type BiologicalSex = 'female' | 'male';

export type ActivityMode = 'running' | 'work';

export type RunningStrideMode = 'dynamic' | 'manual';

export type AppRoute = '/' | '/running' | '/corrector' | '/perfil';

export type ThemeMode = 'light' | 'dark';

export interface UserProfile {
  name: string;
  age: number;
  weightKg: number;
  heightCm: number;
  sex: BiologicalSex;
  restingHR: number;
  maxHR: number;
  maxHRCauto: boolean;
  walkingStrideFactor: number; // default 0.413
  runningStrideMode: RunningStrideMode;
  runningStrideFactor: number; // default 0.65 when manual
  stepCorrectionMultiplier: number; // default 1.0, calibrated via 1km wizard
  lastCalibration?: {
    knownDistanceKm: number;
    watchSteps: number;
    expectedSteps: number;
    errorPercent: number;
    updatedAt: string;
  };
}

export interface GpsPoint {
  lat: number;
  lon: number;
  accuracy: number;
  timestamp: number;
}

export interface SessionRecord {
  id: string;
  date: string; // ISO string YYYY-MM-DDTHH:mm:ss
  mode: ActivityMode;
  source: 'gps' | 'manual' | 'import';
  durationMin: number;
  // Real recalculated metrics
  realDistanceKm: number;
  realCalories: number;
  correctedSteps: number;
  avgPaceMinPerKm?: number;
  avgHR?: number;
  calorieMethod: 'keytel_hr' | 'mets_pace';
  // Raw Tuyoma / OnWear Pro metrics (for comparison)
  watchSteps?: number;
  watchDistanceKm?: number;
  watchCalories?: number;
  // Deviation percentages (watch vs real)
  distanceDeviationPercent?: number;
  caloriesDeviationPercent?: number;
  notes?: string;
}

export interface AppBackupData {
  version: number;
  exportedAt: string;
  profile: UserProfile;
  sessions: SessionRecord[];
}
