import { SessionRecord, UserProfile } from '../types';
import {
  applyStepCorrection,
  calculateDeviationPercent,
  calculateDistanceFromSteps,
  calculateRealCalories,
} from './calculations';

/**
 * Genera sesiones realistas de ejemplo de los últimos 7 días
 * para probar el Dashboard y las gráficas al instante.
 */
export function generateDemoSessions(profile: UserProfile): SessionRecord[] {
  const now = new Date();
  const daysAgo = (d: number, hour: number) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    dt.setHours(hour, 15, 0, 0);
    return dt.toISOString();
  };

  const rawEntries: Array<{
    days: number;
    hour: number;
    mode: 'running' | 'work';
    source: 'gps' | 'manual';
    durationMin: number;
    watchSteps: number;
    watchDistanceKm: number;
    watchCalories: number;
    avgHR?: number;
    gpsDistanceKm?: number;
    notes: string;
  }> = [
    {
      days: 6,
      hour: 18,
      mode: 'work',
      source: 'manual',
      durationMin: 420,
      watchSteps: 8940,
      watchDistanceKm: 6.4,
      watchCalories: 390,
      avgHR: 88,
      notes: 'Jornada laboral + recados',
    },
    {
      days: 5,
      hour: 7,
      mode: 'running',
      source: 'gps',
      durationMin: 34,
      watchSteps: 5620,
      watchDistanceKm: 5.8,
      watchCalories: 410,
      avgHR: 156,
      gpsDistanceKm: 5.15,
      notes: 'Rodaje suave matutino',
    },
    {
      days: 4,
      hour: 19,
      mode: 'work',
      source: 'manual',
      durationMin: 480,
      watchSteps: 10200,
      watchDistanceKm: 7.5,
      watchCalories: 460,
      notes: 'Día intenso de trabajo',
    },
    {
      days: 3,
      hour: 8,
      mode: 'running',
      source: 'gps',
      durationMin: 45,
      watchSteps: 7450,
      watchDistanceKm: 7.9,
      watchCalories: 540,
      avgHR: 162,
      gpsDistanceKm: 7.05,
      notes: 'Series progresivas 7 km',
    },
    {
      days: 2,
      hour: 17,
      mode: 'work',
      source: 'manual',
      durationMin: 390,
      watchSteps: 7850,
      watchDistanceKm: 5.7,
      watchCalories: 345,
      avgHR: 84,
      notes: 'Turno de mañana y paseo',
    },
    {
      days: 1,
      hour: 19,
      mode: 'running',
      source: 'manual',
      durationMin: 28,
      watchSteps: 4800,
      watchDistanceKm: 4.9,
      watchCalories: 330,
      avgHR: 151,
      notes: 'Trote regenerativo en cinta',
    },
    {
      days: 0,
      hour: 14,
      mode: 'work',
      source: 'manual',
      durationMin: 300,
      watchSteps: 6420,
      watchDistanceKm: 4.7,
      watchCalories: 295,
      avgHR: 86,
      notes: 'Actividad laboral de hoy',
    },
  ];

  return rawEntries.map((item, idx) => {
    const correctedSteps = applyStepCorrection(
      item.watchSteps,
      profile.stepCorrectionMultiplier
    );
    const realDistanceKm =
      item.gpsDistanceKm ??
      calculateDistanceFromSteps(correctedSteps, profile, item.mode, item.durationMin);

    const { calories, method } = calculateRealCalories({
      profile,
      durationMin: item.durationMin,
      distanceKm: realDistanceKm,
      mode: item.mode,
      avgHR: item.avgHR,
    });

    const avgPaceMinPerKm =
      item.mode === 'running' && realDistanceKm > 0
        ? Number((item.durationMin / realDistanceKm).toFixed(2))
        : undefined;

    return {
      id: `demo-${Date.now()}-${idx}`,
      date: daysAgo(item.days, item.hour),
      mode: item.mode,
      source: item.source,
      durationMin: item.durationMin,
      realDistanceKm: Number(realDistanceKm.toFixed(2)),
      realCalories: calories,
      correctedSteps,
      avgPaceMinPerKm,
      avgHR: item.avgHR,
      calorieMethod: method,
      watchSteps: item.watchSteps,
      watchDistanceKm: item.watchDistanceKm,
      watchCalories: item.watchCalories,
      distanceDeviationPercent: calculateDeviationPercent(item.watchDistanceKm, realDistanceKm),
      caloriesDeviationPercent: calculateDeviationPercent(item.watchCalories, calories),
      notes: item.notes,
    };
  });
}
