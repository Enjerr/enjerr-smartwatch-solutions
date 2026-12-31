import { ActivityMode, AppBackupData, SessionRecord, UserProfile } from '../types';
import {
  applyStepCorrection,
  calculateDeviationPercent,
  calculateDistanceFromSteps,
  calculateRealCalories,
} from './calculations';

/**
 * Parsea un archivo JSON (backup completo de RunSync o array de sesiones)
 * o un CSV exportado (Health Connect / Google Fit / tabla simple).
 */
export function parseImportedFile(
  content: string,
  fileName: string,
  profile: UserProfile
): {
  sessions: SessionRecord[];
  restoredProfile?: UserProfile;
  summary: string;
} {
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.json')) {
    const parsed = JSON.parse(content) as AppBackupData | SessionRecord[];
    if (Array.isArray(parsed)) {
      return {
        sessions: parsed,
        summary: `${parsed.length} sesiones importadas desde JSON.`,
      };
    }
    if (parsed && Array.isArray(parsed.sessions)) {
      return {
        sessions: parsed.sessions,
        restoredProfile: parsed.profile,
        summary: `Backup completo restaurado (${parsed.sessions.length} sesiones).`,
      };
    }
    throw new Error('Formato JSON no reconocido. Debe contener un array de sesiones o un backup de RunSync.');
  }

  // CSV parser flexible (acepta comas o punto y coma)
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('El archivo CSV está vacío o no contiene filas de datos.');
  }

  const sep = lines[0].includes(';') ? ';' : ',';
  const headers = lines[0]
    .split(sep)
    .map((h) => h.trim().toLowerCase().replace(/["']/g, ''));

  const findCol = (candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const dateIdx = findCol(['date', 'fecha', 'time']);
  const modeIdx = findCol(['mode', 'modo', 'tipo', 'activity']);
  const stepsIdx = findCol(['step', 'pasos']);
  const durIdx = findCol(['dur', 'min', 'tiempo']);
  const hrIdx = findCol(['hr', 'fc', 'heart', 'pulso']);
  const calIdx = findCol(['cal', 'kcal']);
  const distIdx = findCol(['dist', 'km']);

  const imported: SessionRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(sep).map((c) => c.trim().replace(/["']/g, ''));
    const rawSteps = stepsIdx >= 0 ? Number(cols[stepsIdx]) || 0 : 0;
    const durationMin = durIdx >= 0 ? Number(cols[durIdx]) || 30 : 30;
    const avgHR = hrIdx >= 0 ? Number(cols[hrIdx]) || undefined : undefined;
    const watchCal = calIdx >= 0 ? Number(cols[calIdx]) || undefined : undefined;
    const watchDist = distIdx >= 0 ? Number(cols[distIdx]) || undefined : undefined;
    const rawMode = modeIdx >= 0 ? cols[modeIdx].toLowerCase() : '';
    const mode: ActivityMode =
      rawMode.includes('run') || rawMode.includes('correr') ? 'running' : 'work';

    if (rawSteps <= 0 && (!watchDist || watchDist <= 0)) continue;

    const correctedSteps = applyStepCorrection(rawSteps, profile.stepCorrectionMultiplier);
    const realDistanceKm =
      correctedSteps > 0
        ? calculateDistanceFromSteps(correctedSteps, profile, mode, durationMin)
        : watchDist || 0;

    const { calories, method } = calculateRealCalories({
      profile,
      durationMin,
      distanceKm: realDistanceKm,
      mode,
      avgHR,
    });

    const parsedDate =
      dateIdx >= 0 && cols[dateIdx] && !Number.isNaN(Date.parse(cols[dateIdx]))
        ? new Date(cols[dateIdx]).toISOString()
        : new Date().toISOString();

    imported.push({
      id: `csv-${Date.now()}-${i}`,
      date: parsedDate,
      mode,
      source: 'import',
      durationMin,
      realDistanceKm: Number(realDistanceKm.toFixed(2)),
      realCalories: calories,
      correctedSteps,
      avgPaceMinPerKm:
        mode === 'running' && realDistanceKm > 0
          ? Number((durationMin / realDistanceKm).toFixed(2))
          : undefined,
      avgHR,
      calorieMethod: method,
      watchSteps: rawSteps || undefined,
      watchDistanceKm: watchDist,
      watchCalories: watchCal,
      distanceDeviationPercent: calculateDeviationPercent(watchDist, realDistanceKm),
      caloriesDeviationPercent: calculateDeviationPercent(watchCal, calories),
      notes: `Importado desde ${fileName}`,
    });
  }

  if (imported.length === 0) {
    throw new Error(
      'No se encontraron filas válidas en el CSV. Asegúrate de incluir columnas como pasos/steps, duracion/minutes, etc.'
    );
  }

  return {
    sessions: imported,
    summary: `${imported.length} sesiones recalculadas e importadas desde CSV.`,
  };
}
