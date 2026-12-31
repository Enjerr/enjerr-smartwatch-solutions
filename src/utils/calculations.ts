import {
  ActivityMode,
  BiologicalSex,
  GpsPoint,
  UserProfile,
} from '../types';

const EARTH_RADIUS_M = 6371000;
const MAX_GPS_ACCURACY_M = 25;
const MAX_HUMAN_SPEED_MPS = 15; // 54 km/h noise spike threshold

/**
 * Calcula la Frecuencia Cardíaca Máxima estimada mediante la fórmula de Tanaka.
 */
export function calculateTanakaMaxHR(age: number): number {
  return Math.round(208 - 0.7 * Math.max(1, age));
}

/**
 * Calcula la Tasa Metabólica Basal (TMB) diaria en kcal usando Mifflin-St Jeor.
 */
export function calculateTMB(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: BiologicalSex
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(sex === 'female' ? base - 161 : base + 5);
}

/**
 * Calcula el multiplicador de corrección de pasos del reloj Tuyoma
 * comparando una distancia real conocida (ej. 1.00 km) frente a los pasos marcados.
 */
export function calculateStepCalibration(
  knownDistanceKm: number,
  watchSteps: number,
  heightCm: number,
  strideFactor: number
): {
  expectedSteps: number;
  multiplier: number;
  errorPercent: number;
} {
  if (knownDistanceKm <= 0 || watchSteps <= 0 || heightCm <= 0 || strideFactor <= 0) {
    return { expectedSteps: 0, multiplier: 1, errorPercent: 0 };
  }

  const strideMeters = (heightCm / 100) * strideFactor;
  const expectedSteps = Math.round((knownDistanceKm * 1000) / strideMeters);
  const multiplier = Number((expectedSteps / watchSteps).toFixed(4));
  const errorPercent = Number(
    (((watchSteps - expectedSteps) / expectedSteps) * 100).toFixed(1)
  );

  return { expectedSteps, multiplier, errorPercent };
}

/**
 * Aplica el multiplicador de calibración a los pasos brutos del reloj.
 */
export function applyStepCorrection(
  rawWatchSteps: number,
  stepCorrectionMultiplier: number
): number {
  if (rawWatchSteps <= 0) return 0;
  return Math.round(rawWatchSteps * Math.max(0.2, stepCorrectionMultiplier));
}

/**
 * Calcula la longitud de zancada corriendo (en metros).
 * En modo dinámico, ajusta el factor según la velocidad estimada (mayor velocidad = mayor zancada).
 */
export function getRunningStrideLengthM(
  heightCm: number,
  profile: Pick<UserProfile, 'runningStrideMode' | 'runningStrideFactor'>,
  paceMinPerKm?: number
): number {
  const heightM = heightCm / 100;

  if (profile.runningStrideMode === 'manual' || !paceMinPerKm || paceMinPerKm <= 0) {
    return heightM * profile.runningStrideFactor;
  }

  const speedKmh = 60 / paceMinPerKm;
  // Rango biomecánico típico corriendo: ~0.54 (trote suave) hasta ~0.88 (ritmo rápido)
  const dynamicFactor = Math.min(0.88, Math.max(0.54, 0.44 + 0.024 * speedKmh));
  return heightM * dynamicFactor;
}

/**
 * Calcula la distancia real en kilómetros a partir de pasos corregidos y perfil.
 */
export function calculateDistanceFromSteps(
  correctedSteps: number,
  profile: UserProfile,
  mode: ActivityMode,
  durationMin?: number
): number {
  if (correctedSteps <= 0) return 0;
  const heightM = profile.heightCm / 100;

  if (mode === 'work') {
    const strideM = heightM * profile.walkingStrideFactor;
    return Number(((correctedSteps * strideM) / 1000).toFixed(3));
  }

  // En modo running sin GPS, hacemos dos pasadas si hay duración para estimar el ritmo dinámico
  let strideM = getRunningStrideLengthM(profile.heightCm, profile);
  let distanceKm = (correctedSteps * strideM) / 1000;

  if (profile.runningStrideMode === 'dynamic' && durationMin && durationMin > 0 && distanceKm > 0) {
    const estimatedPace = durationMin / distanceKm;
    strideM = getRunningStrideLengthM(profile.heightCm, profile, estimatedPace);
    distanceKm = (correctedSteps * strideM) / 1000;
  }

  return Number(distanceKm.toFixed(3));
}

/**
 * Estima pasos reales a partir de una distancia GPS y la altura/ritmo en running.
 */
export function estimateStepsFromDistance(
  distanceKm: number,
  profile: UserProfile,
  paceMinPerKm?: number
): number {
  if (distanceKm <= 0) return 0;
  const strideM = getRunningStrideLengthM(profile.heightCm, profile, paceMinPerKm);
  return Math.round((distanceKm * 1000) / strideM);
}

/**
 * Fórmula de Haversine entre dos coordenadas geográficas (resultado en metros).
 */
export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

/**
 * Evalúa si un nuevo punto GPS es válido respecto al anterior (filtro de precisión > 25m y saltos > 15 m/s).
 */
export function validateGpsSegment(
  prev: GpsPoint | null,
  next: GpsPoint
): { valid: boolean; deltaMeters: number; reason?: string } {
  if (next.accuracy > MAX_GPS_ACCURACY_M) {
    return {
      valid: false,
      deltaMeters: 0,
      reason: `Precisión GPS baja (${Math.round(next.accuracy)} m > ${MAX_GPS_ACCURACY_M} m)`,
    };
  }

  if (!prev) {
    return { valid: true, deltaMeters: 0 };
  }

  const deltaMeters = haversineDistanceMeters(prev.lat, prev.lon, next.lat, next.lon);
  const deltaSec = Math.max(0.5, (next.timestamp - prev.timestamp) / 1000);
  const speedMps = deltaMeters / deltaSec;

  if (speedMps > MAX_HUMAN_SPEED_MPS) {
    return {
      valid: false,
      deltaMeters: 0,
      reason: `Salto GPS descartado (${speedMps.toFixed(1)} m/s > ${MAX_HUMAN_SPEED_MPS} m/s)`,
    };
  }

  return { valid: true, deltaMeters };
}

/**
 * Gasto energético real con Frecuencia Cardíaca media usando la ecuación científica de Keytel et al.
 */
export function calculateCaloriesWithHR(
  profile: Pick<UserProfile, 'sex' | 'weightKg' | 'age'>,
  avgHR: number,
  durationMin: number
): number {
  if (avgHR <= 0 || durationMin <= 0) return 0;

  const kjPerMin =
    profile.sex === 'female'
      ? -20.4022 + 0.4472 * avgHR - 0.1263 * profile.weightKg + 0.074 * profile.age
      : -55.0969 + 0.6309 * avgHR + 0.1988 * profile.weightKg + 0.2017 * profile.age;

  const kcal = (kjPerMin / 4.184) * durationMin;
  return Math.max(0, Math.round(kcal));
}

/**
 * Obtiene el valor MET estándar del Compendium of Physical Activities según velocidad y modo.
 */
export function getCompendiumMET(speedKmh: number, mode: ActivityMode): number {
  if (mode === 'work') {
    if (speedKmh < 3.2) return 2.3;
    if (speedKmh < 4.0) return 2.8;
    if (speedKmh < 4.8) return 3.3;
    if (speedKmh < 5.6) return 3.8;
    if (speedKmh < 6.4) return 4.3;
    return 5.0;
  }

  // Modo Running
  if (speedKmh < 6.4) return 6.0;
  if (speedKmh < 8.0) return 8.3;
  if (speedKmh < 9.7) return 9.8;
  if (speedKmh < 11.3) return 11.0;
  if (speedKmh < 12.9) return 11.8;
  if (speedKmh < 14.5) return 12.8;
  return 14.5;
}

/**
 * Gasto energético neto sin FC basado en METs estándar * peso * (duración_min / 60).
 * Se resta 1.0 MET basal para obtener las calorías activas netas.
 */
export function calculateCaloriesByMETs(
  weightKg: number,
  distanceKm: number,
  durationMin: number,
  mode: ActivityMode
): number {
  if (weightKg <= 0 || durationMin <= 0) return 0;

  const speedKmh = distanceKm > 0 ? distanceKm / (durationMin / 60) : mode === 'work' ? 3.5 : 8.5;
  const grossMET = getCompendiumMET(speedKmh, mode);
  const netMET = Math.max(1.0, grossMET - 1.0);

  return Math.max(0, Math.round(netMET * weightKg * (durationMin / 60)));
}

/**
 * Calcula las calorías reales eligiendo automáticamente Keytel (si hay FC) o METs (si no hay FC).
 */
export function calculateRealCalories(params: {
  profile: UserProfile;
  durationMin: number;
  distanceKm: number;
  mode: ActivityMode;
  avgHR?: number;
}): { calories: number; method: 'keytel_hr' | 'mets_pace' } {
  const { profile, durationMin, distanceKm, mode, avgHR } = params;

  if (avgHR && avgHR >= 40 && avgHR <= 230) {
    return {
      calories: calculateCaloriesWithHR(profile, avgHR, durationMin),
      method: 'keytel_hr',
    };
  }

  return {
    calories: calculateCaloriesByMETs(profile.weightKg, distanceKm, durationMin, mode),
    method: 'mets_pace',
  };
}

/**
 * Calcula el porcentaje de desviación del reloj frente al valor real:
 * +20% significa que el reloj sobreestimó un 20%; -15% que subestimó un 15%.
 */
export function calculateDeviationPercent(
  watchValue: number | undefined,
  realValue: number
): number | undefined {
  if (watchValue === undefined || watchValue <= 0 || realValue <= 0) return undefined;
  return Number((((watchValue - realValue) / realValue) * 100).toFixed(1));
}

/**
 * Formatea un ritmo decimal (min/km) a "mm:ss /km".
 */
export function formatPace(paceMinPerKm?: number): string {
  if (!paceMinPerKm || !Number.isFinite(paceMinPerKm) || paceMinPerKm <= 0 || paceMinPerKm > 40) {
    return '--:--';
  }
  const mins = Math.floor(paceMinPerKm);
  const secs = Math.round((paceMinPerKm - mins) * 60);
  if (secs === 60) {
    return `${mins + 1}:00`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Formatea segundos totales a "HH:MM:SS" o "MM:SS".
 */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}
