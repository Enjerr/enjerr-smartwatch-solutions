import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bluetooth,
  BluetoothConnected,
  CheckCircle2,
  Flame,
  Footprints,
  Gauge,
  Heart,
  MapPin,
  Pause,
  Play,
  Square,
  Timer,
} from 'lucide-react';
import { GpsPoint, SessionRecord, UserProfile } from '../types';
import {
  calculateDeviationPercent,
  calculateRealCalories,
  estimateStepsFromDistance,
  formatDuration,
  formatPace,
  validateGpsSegment,
} from '../utils/calculations';
import { useBleHeartRate } from '../hooks/useBleHeartRate';

interface RunningGpsPageProps {
  profile: UserProfile;
  onSaveSession: (session: SessionRecord) => void;
  onGoToDashboard: () => void;
}

type RunState = 'idle' | 'running' | 'paused' | 'summary';

export const RunningGpsPage: React.FC<RunningGpsPageProps> = ({
  profile,
  onSaveSession,
  onGoToDashboard,
}) => {
  const [runState, setRunState] = useState<RunState>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [currentPace, setCurrentPace] = useState<number | undefined>(undefined);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [pointCount, setPointCount] = useState(0);

  // Post-run OnWear Pro comparison inputs
  const [manualHR, setManualHR] = useState('');
  const [watchSteps, setWatchSteps] = useState('');
  const [watchCalories, setWatchCalories] = useState('');
  const [watchDistance, setWatchDistance] = useState('');
  const [notes, setNotes] = useState('');

  const watchIdRef = useRef<number | null>(null);
  const lastValidPointRef = useRef<GpsPoint | null>(null);
  const timerRef = useRef<number | null>(null);

  const ble = useBleHeartRate();

  const clearGpsWatch = () => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  };

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearGpsWatch();
      clearTimer();
    };
  }, []);

  const startGpsTracking = () => {
    if (!('geolocation' in navigator)) {
      setGpsError(
        'Tu navegador no soporta geolocalización GPS. Puedes usar el Corrector Diario en modo Running sin GPS.'
      );
      return;
    }

    setGpsError(null);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const nextPoint: GpsPoint = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp || Date.now(),
        };
        setGpsAccuracy(Math.round(nextPoint.accuracy));

        const check = validateGpsSegment(lastValidPointRef.current, nextPoint);
        if (!check.valid) {
          setGpsNotice(check.reason || 'Señal GPS filtrada por ruido');
          return;
        }

        setGpsNotice(null);

        if (lastValidPointRef.current && check.deltaMeters > 0) {
          const dtSec = Math.max(
            0.5,
            (nextPoint.timestamp - lastValidPointRef.current.timestamp) / 1000
          );
          const instantSpeedMps = check.deltaMeters / dtSec;
          if (instantSpeedMps > 0.6) {
            const pace = 1000 / instantSpeedMps / 60;
            setCurrentPace(pace);
          }
          setDistanceMeters((prev) => prev + check.deltaMeters);
        }

        lastValidPointRef.current = nextPoint;
        setPointCount((c) => c + 1);
      },
      (err) => {
        switch (err.code) {
          case err.PERMISSION_DENIED:
            setGpsError(
              'Permiso de ubicación denegado. Activa el GPS para esta app en los ajustes de tu navegador.'
            );
            break;
          case err.POSITION_UNAVAILABLE:
            setGpsError(
              'No se puede obtener la señal GPS (prueba en exterior con cielo despejado).'
            );
            break;
          case err.TIMEOUT:
            setGpsError('Tiempo de espera agotado buscando señal GPS. Reintentando...');
            break;
          default:
            setGpsError(`Error de GPS: ${err.message}`);
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 15000,
      }
    );
  };

  const handleStart = () => {
    setDistanceMeters(0);
    setElapsedSec(0);
    setCurrentPace(undefined);
    setPointCount(0);
    lastValidPointRef.current = null;
    ble.resetSamples();
    setRunState('running');
    startGpsTracking();

    clearTimer();
    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
  };

  const handlePause = () => {
    clearGpsWatch();
    clearTimer();
    setRunState('paused');
  };

  const handleResume = () => {
    lastValidPointRef.current = null; // evitar salto tras pausa
    setRunState('running');
    startGpsTracking();
    clearTimer();
    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
  };

  const handleFinish = () => {
    clearGpsWatch();
    clearTimer();
    if (ble.avgBleHR) {
      setManualHR(String(ble.avgBleHR));
    }
    setRunState('summary');
  };

  const distanceKm = distanceMeters / 1000;
  const durationMin = Math.max(0.1, elapsedSec / 60);
  const avgPace = distanceKm > 0.02 ? durationMin / distanceKm : undefined;

  const liveHR = ble.currentHR ?? ble.avgBleHR;
  const { calories: liveCalories } = useMemo(
    () =>
      calculateRealCalories({
        profile,
        durationMin,
        distanceKm,
        mode: 'running',
        avgHR: liveHR,
      }),
    [profile, durationMin, distanceKm, liveHR]
  );

  const estimatedSteps = useMemo(
    () => estimateStepsFromDistance(distanceKm, profile, avgPace),
    [distanceKm, profile, avgPace]
  );

  // Summary calculations
  const parsedHR = manualHR ? Number(manualHR) : ble.avgBleHR;
  const summaryCalResult = useMemo(
    () =>
      calculateRealCalories({
        profile,
        durationMin: Math.max(1, Math.round(elapsedSec / 60)),
        distanceKm,
        mode: 'running',
        avgHR: parsedHR && parsedHR > 0 ? parsedHR : undefined,
      }),
    [profile, elapsedSec, distanceKm, parsedHR]
  );

  const parsedWatchSteps = watchSteps ? Number(watchSteps) : undefined;
  const parsedWatchCal = watchCalories ? Number(watchCalories) : undefined;
  const parsedWatchDist = watchDistance ? Number(watchDistance) : undefined;

  const handleSaveRun = () => {
    const roundedDist = Number(distanceKm.toFixed(2));
    const finalDurMin = Math.max(1, Math.round(elapsedSec / 60));

    const record: SessionRecord = {
      id: `run-${Date.now()}`,
      date: new Date().toISOString(),
      mode: 'running',
      source: 'gps',
      durationMin: finalDurMin,
      realDistanceKm: roundedDist,
      realCalories: summaryCalResult.calories,
      correctedSteps: estimatedSteps,
      avgPaceMinPerKm: avgPace ? Number(avgPace.toFixed(2)) : undefined,
      avgHR: parsedHR && parsedHR > 0 ? parsedHR : undefined,
      calorieMethod: summaryCalResult.method,
      watchSteps: parsedWatchSteps,
      watchDistanceKm: parsedWatchDist,
      watchCalories: parsedWatchCal,
      distanceDeviationPercent: calculateDeviationPercent(parsedWatchDist, roundedDist),
      caloriesDeviationPercent: calculateDeviationPercent(
        parsedWatchCal,
        summaryCalResult.calories
      ),
      notes: notes.trim() || undefined,
    };

    onSaveSession(record);
    setRunState('idle');
    setManualHR('');
    setWatchSteps('');
    setWatchCalories('');
    setWatchDistance('');
    setNotes('');
    onGoToDashboard();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Running GPS en Vivo</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Tracking Haversine con filtro anti-ruido (&le; 25 m precisión, &le; 15 m/s).
        </p>
      </div>

      {/* Bluetooth Experimental */}
      <section className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                ble.status === 'connected'
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                  : 'bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
              }`}
            >
              {ble.status === 'connected' ? (
                <BluetoothConnected className="w-5 h-5" />
              ) : (
                <Bluetooth className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold">Monitor Cardíaco BLE (Experimental)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {ble.status === 'connected'
                  ? `${ble.deviceName} · Pulso actual: ${ble.currentHR ?? '--'} ppm`
                  : 'Servicio estándar 0x180D / 0x2A37'}
              </p>
            </div>
          </div>

          {ble.status === 'connected' ? (
            <button
              type="button"
              onClick={ble.disconnect}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
            >
              Desconectar
            </button>
          ) : (
            <button
              type="button"
              onClick={ble.connect}
              disabled={ble.status === 'connecting'}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-60 transition-colors"
            >
              {ble.status === 'connecting'
                ? 'Buscando...'
                : 'Conectar reloj (BLE Heart Rate)'}
            </button>
          )}
        </div>

        {ble.message && (
          <div
            className={`p-3 rounded-xl text-xs ${
              ble.status === 'error'
                ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 border border-amber-200 dark:border-amber-800'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {ble.message}
          </div>
        )}
      </section>

      {/* Alertas GPS */}
      {gpsError && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-start gap-3 text-sm text-rose-800 dark:text-rose-200">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{gpsError}</span>
        </div>
      )}

      {gpsNotice && !gpsError && (
        <div className="px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
          Filtro GPS: {gpsNotice}
        </div>
      )}

      {/* Panel de Métricas en Vivo */}
      {runState !== 'summary' && (
        <>
          <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800 dark:from-slate-900 dark:to-slate-950 text-white shadow-lg border border-slate-800 space-y-6">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-emerald-400" />
                {gpsAccuracy !== null
                  ? `Precisión GPS: ±${gpsAccuracy} m (${pointCount} pts)`
                  : 'Esperando señal GPS'}
              </span>
              {liveHR && (
                <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                  <Heart className="w-4 h-4" /> {liveHR} ppm
                </span>
              )}
            </div>

            <div className="text-center py-2">
              <span className="text-xs uppercase tracking-widest text-slate-400">
                Distancia Real
              </span>
              <div className="text-6xl font-black tracking-tight mt-1">
                {distanceKm.toFixed(2)}
                <span className="text-2xl font-semibold text-slate-400 ml-1.5">km</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-700/70">
              <div className="p-3 rounded-2xl bg-white/5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Timer className="w-3.5 h-3.5 text-sky-400" /> Tiempo
                </div>
                <p className="text-xl font-bold mt-1 font-mono">{formatDuration(elapsedSec)}</p>
              </div>

              <div className="p-3 rounded-2xl bg-white/5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Gauge className="w-3.5 h-3.5 text-emerald-400" /> Ritmo Medio / Act.
                </div>
                <p className="text-lg font-bold mt-1 font-mono">
                  {formatPace(avgPace)}{' '}
                  <span className="text-xs text-slate-400 font-normal">
                    / {formatPace(currentPace)}
                  </span>
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-white/5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Flame className="w-3.5 h-3.5 text-rose-400" /> Calorías Reales
                </div>
                <p className="text-xl font-bold mt-1">{liveCalories} kcal</p>
              </div>

              <div className="p-3 rounded-2xl bg-white/5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Footprints className="w-3.5 h-3.5 text-amber-400" /> Pasos Est.
                </div>
                <p className="text-xl font-bold mt-1">
                  {estimatedSteps.toLocaleString('es-ES')}
                </p>
              </div>
            </div>
          </div>

          {/* Botones Grandes de Control */}
          <div className="flex flex-col sm:flex-row gap-3">
            {runState === 'idle' && (
              <button
                type="button"
                onClick={handleStart}
                className="w-full py-5 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white font-bold text-lg shadow-lg shadow-rose-600/25 flex items-center justify-center gap-3 transition-all"
              >
                <Play className="w-6 h-6 fill-current" />
                Iniciar Carrera GPS
              </button>
            )}

            {runState === 'running' && (
              <>
                <button
                  type="button"
                  onClick={handlePause}
                  className="flex-1 py-5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-lg flex items-center justify-center gap-3 transition-colors"
                >
                  <Pause className="w-6 h-6 fill-current" />
                  Pausar
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="flex-1 py-5 rounded-2xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-bold text-lg flex items-center justify-center gap-3 transition-colors"
                >
                  <Square className="w-5 h-5 fill-current" />
                  Finalizar
                </button>
              </>
            )}

            {runState === 'paused' && (
              <>
                <button
                  type="button"
                  onClick={handleResume}
                  className="flex-1 py-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-lg flex items-center justify-center gap-3 transition-colors"
                >
                  <Play className="w-6 h-6 fill-current" />
                  Reanudar
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="flex-1 py-5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-lg flex items-center justify-center gap-3 transition-colors"
                >
                  <Square className="w-5 h-5 fill-current" />
                  Finalizar Sesión
                </button>
              </>
            )}
          </div>
        </>
      )}

      {/* Resumen Post-Carrera y Comparativa OnWear Pro */}
      {runState === 'summary' && (
        <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
            <h3 className="text-lg font-bold">Carrera finalizada — Comparar con OnWear Pro</h3>
          </div>

          <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-center">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Distancia GPS</span>
              <span className="text-lg font-bold">{distanceKm.toFixed(2)} km</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Tiempo</span>
              <span className="text-lg font-bold">{formatDuration(elapsedSec)}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Calorías Reales</span>
              <span className="text-lg font-bold text-rose-600 dark:text-rose-400">
                {summaryCalResult.calories} kcal
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                FC media OnWear Pro (ppm) — opcional
              </span>
              <input
                type="number"
                inputMode="numeric"
                placeholder="Ej. 158 (activa Keytel)"
                value={manualHR}
                onChange={(e) => setManualHR(e.target.value)}
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Pasos marcados por Tuyoma — opcional
              </span>
              <input
                type="number"
                inputMode="numeric"
                placeholder="Ej. 6200"
                value={watchSteps}
                onChange={(e) => setWatchSteps(e.target.value)}
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Calorías OnWear Pro (kcal) — opcional
              </span>
              <input
                type="number"
                inputMode="numeric"
                placeholder="Ej. 480"
                value={watchCalories}
                onChange={(e) => setWatchCalories(e.target.value)}
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Distancia OnWear Pro (km) — opcional
              </span>
              <input
                type="number"
                step="0.01"
                inputMode="decimal"
                placeholder="Ej. 5.90"
                value={watchDistance}
                onChange={(e) => setWatchDistance(e.target.value)}
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Notas de la sesión
            </span>
            <input
              type="text"
              placeholder="Sensaciones, terreno, etc."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={handleSaveRun}
              className="flex-1 py-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-base transition-colors"
            >
              Guardar en historial
            </button>
            <button
              type="button"
              onClick={() => setRunState('idle')}
              className="px-5 py-4 rounded-2xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 font-semibold text-sm transition-colors"
            >
              Descartar
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
