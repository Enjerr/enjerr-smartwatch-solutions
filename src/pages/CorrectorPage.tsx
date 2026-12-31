import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Save,
  Upload,
} from 'lucide-react';
import { ActivityMode, SessionRecord, UserProfile } from '../types';
import {
  applyStepCorrection,
  calculateDeviationPercent,
  calculateDistanceFromSteps,
  calculateRealCalories,
  formatPace,
} from '../utils/calculations';
import { parseImportedFile } from '../utils/importers';

interface CorrectorPageProps {
  profile: UserProfile;
  onSaveSession: (session: SessionRecord) => void;
  onImportSessions: (sessions: SessionRecord[], restoredProfile?: UserProfile) => void;
  onGoToDashboard: () => void;
}

export const CorrectorPage: React.FC<CorrectorPageProps> = ({
  profile,
  onSaveSession,
  onImportSessions,
  onGoToDashboard,
}) => {
  const [mode, setMode] = useState<ActivityMode>('work');
  const [watchSteps, setWatchSteps] = useState('8500');
  const [durationMin, setDurationMin] = useState('420');
  const [avgHR, setAvgHR] = useState('');
  const [watchCalories, setWatchCalories] = useState('380');
  const [watchDistance, setWatchDistance] = useState('6.2');
  const [notes, setNotes] = useState('');
  const [savedFeedback, setSavedFeedback] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const rawStepsNum = Math.max(0, Number(watchSteps) || 0);
  const durationNum = Math.max(1, Number(durationMin) || 0);
  const hrNum = avgHR ? Number(avgHR) : undefined;
  const watchCalNum = watchCalories ? Number(watchCalories) : undefined;
  const watchDistNum = watchDistance ? Number(watchDistance) : undefined;

  const calculation = useMemo(() => {
    const correctedSteps = applyStepCorrection(
      rawStepsNum,
      profile.stepCorrectionMultiplier
    );
    const realDistanceKm = calculateDistanceFromSteps(
      correctedSteps,
      profile,
      mode,
      durationNum
    );
    const { calories: realCalories, method } = calculateRealCalories({
      profile,
      durationMin: durationNum,
      distanceKm: realDistanceKm,
      mode,
      avgHR: hrNum && hrNum > 0 ? hrNum : undefined,
    });

    const avgPace =
      mode === 'running' && realDistanceKm > 0
        ? Number((durationNum / realDistanceKm).toFixed(2))
        : undefined;

    const distDeviation = calculateDeviationPercent(watchDistNum, realDistanceKm);
    const calDeviation = calculateDeviationPercent(watchCalNum, realCalories);

    return {
      correctedSteps,
      realDistanceKm,
      realCalories,
      method,
      avgPace,
      distDeviation,
      calDeviation,
    };
  }, [rawStepsNum, durationNum, hrNum, watchCalNum, watchDistNum, mode, profile]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (rawStepsNum <= 0) return;

    const session: SessionRecord = {
      id: `manual-${Date.now()}`,
      date: new Date().toISOString(),
      mode,
      source: 'manual',
      durationMin: durationNum,
      realDistanceKm: Number(calculation.realDistanceKm.toFixed(2)),
      realCalories: calculation.realCalories,
      correctedSteps: calculation.correctedSteps,
      avgPaceMinPerKm: calculation.avgPace,
      avgHR: hrNum && hrNum > 0 ? hrNum : undefined,
      calorieMethod: calculation.method,
      watchSteps: rawStepsNum,
      watchDistanceKm: watchDistNum,
      watchCalories: watchCalNum,
      distanceDeviationPercent: calculation.distDeviation,
      caloriesDeviationPercent: calculation.calDeviation,
      notes: notes.trim() || undefined,
    };

    onSaveSession(session);
    setSavedFeedback(true);
    setTimeout(() => {
      setSavedFeedback(false);
      onGoToDashboard();
    }, 700);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseImportedFile(text, file.name, profile);
      onImportSessions(result.sessions, result.restoredProfile);
      setImportStatus({ type: 'success', text: result.summary });
    } catch (err) {
      setImportStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo leer el archivo.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Corrector Diario / Trabajo</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Introduce los datos de OnWear Pro para recalcular tu gasto y distancia real.
        </p>
      </div>

      {/* Selector de modo */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setMode('work')}
          className={`p-4 rounded-2xl border-2 flex items-center justify-center gap-2.5 font-bold text-sm transition-all ${
            mode === 'work'
              ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
          }`}
        >
          <Briefcase className="w-5 h-5" />
          Trabajo / Diario
        </button>

        <button
          type="button"
          onClick={() => setMode('running')}
          className={`p-4 rounded-2xl border-2 flex items-center justify-center gap-2.5 font-bold text-sm transition-all ${
            mode === 'running'
              ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
          }`}
        >
          <Activity className="w-5 h-5" />
          Running (sin GPS)
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Pasos marcados por OnWear Pro *
            </span>
            <input
              type="number"
              required
              min={1}
              inputMode="numeric"
              value={watchSteps}
              onChange={(e) => setWatchSteps(e.target.value)}
              className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base font-semibold"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Duración activa / jornada (min) *
            </span>
            <input
              type="number"
              required
              min={1}
              inputMode="numeric"
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
              className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base font-semibold"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              FC media (ppm) — opcional (usa Keytel)
            </span>
            <input
              type="number"
              inputMode="numeric"
              placeholder="Ej. 92 (trabajo) o 155 (run)"
              value={avgHR}
              onChange={(e) => setAvgHR(e.target.value)}
              className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Calorías del reloj (kcal) — opcional
            </span>
            <input
              type="number"
              inputMode="numeric"
              placeholder="Para calcular % error"
              value={watchCalories}
              onChange={(e) => setWatchCalories(e.target.value)}
              className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Distancia del reloj (km) — opcional
            </span>
            <input
              type="number"
              step="0.01"
              inputMode="decimal"
              placeholder="Para calcular % error"
              value={watchDistance}
              onChange={(e) => setWatchDistance(e.target.value)}
              className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Notas — opcional
            </span>
            <input
              type="text"
              placeholder="Ej. Turno de tarde"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>
        </div>

        {/* Tarjeta Comparativa Inmediata */}
        <section className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-md space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              OnWear Pro vs. Real Recalculado
            </h3>
            <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/10 text-slate-200">
              {calculation.method === 'keytel_hr' ? 'Ecuación Keytel (FC)' : 'METs Compendium'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-white/5">
              <span className="text-[11px] text-slate-400 block">Pasos Corr.</span>
              <span className="text-xl font-bold">
                {calculation.correctedSteps.toLocaleString('es-ES')}
              </span>
              <span className="text-[11px] text-slate-400 block mt-0.5">
                Reloj: {rawStepsNum.toLocaleString('es-ES')}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-white/5">
              <span className="text-[11px] text-slate-400 block">Distancia Real</span>
              <span className="text-xl font-bold text-emerald-400">
                {calculation.realDistanceKm.toFixed(2)} km
              </span>
              <span className="text-[11px] text-slate-400 block mt-0.5">
                {calculation.distDeviation !== undefined
                  ? `Reloj: ${calculation.distDeviation > 0 ? '+' : ''}${calculation.distDeviation}%`
                  : calculation.avgPace
                  ? `${formatPace(calculation.avgPace)} /km`
                  : 'Sin dato reloj'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-white/5">
              <span className="text-[11px] text-slate-400 block">Calorías Reales</span>
              <span className="text-xl font-bold text-rose-400">
                {calculation.realCalories} kcal
              </span>
              <span className="text-[11px] text-slate-400 block mt-0.5">
                {calculation.calDeviation !== undefined
                  ? `Reloj: ${calculation.calDeviation > 0 ? '+' : ''}${calculation.calDeviation}%`
                  : 'Sin dato reloj'}
              </span>
            </div>
          </div>
        </section>

        <button
          type="submit"
          className="w-full py-4 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white font-bold text-base shadow-lg shadow-rose-600/20 flex items-center justify-center gap-2.5 transition-all"
        >
          {savedFeedback ? (
            <>
              <Check className="w-5 h-5" />
              ¡Guardado en el historial!
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              Guardar en historial
            </>
          )}
        </button>
      </form>

      {/* Sección plegable de Importación CSV / JSON */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <button
          type="button"
          onClick={() => setImportOpen((o) => !o)}
          className="w-full px-5 py-4 flex items-center justify-between text-left font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
        >
          <span className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
            Importar archivos CSV / JSON (Health Connect / Google Fit)
          </span>
          {importOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {importOpen && (
          <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sube un archivo <code>.csv</code> con columnas como{' '}
              <code>fecha, modo, pasos, duracion, fc, calorias</code> o un backup{' '}
              <code>.json</code> de RunSync Precision. Las filas CSV se recalcularán con tu perfil actual.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3.5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-rose-400 dark:hover:border-rose-500 flex items-center justify-center gap-2 text-sm font-semibold transition-colors"
            >
              <Upload className="w-4 h-4" />
              Seleccionar archivo CSV o JSON
            </button>

            {importStatus && (
              <div
                className={`p-3 rounded-xl text-xs font-medium ${
                  importStatus.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                }`}
              >
                {importStatus.text}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
