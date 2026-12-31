import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Footprints,
  HeartPulse,
  Ruler,
  Save,
  Sparkles,
  User,
} from 'lucide-react';
import { BiologicalSex, RunningStrideMode, UserProfile } from '../types';
import {
  calculateStepCalibration,
  calculateTanakaMaxHR,
  calculateTMB,
} from '../utils/calculations';
import { localStorageAdapter } from '../services/storage';

interface ProfilePageProps {
  profile: UserProfile;
  onSaveProfile: (profile: UserProfile) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ profile, onSaveProfile }) => {
  const [form, setForm] = useState<UserProfile>(profile);
  const [saved, setSaved] = useState(false);

  // Asistente de calibración de 1 km
  const [knownDistKm, setKnownDistKm] = useState('1.00');
  const [calibWatchSteps, setCalibWatchSteps] = useState('1600');
  const [calibMode, setCalibMode] = useState<'walk' | 'run'>('walk');

  const tmb = useMemo(
    () => calculateTMB(form.weightKg, form.heightCm, form.age, form.sex),
    [form.weightKg, form.heightCm, form.age, form.sex]
  );

  const tanakaMax = useMemo(() => calculateTanakaMaxHR(form.age), [form.age]);

  const handleAgeChange = (newAge: number) => {
    setForm((prev) => ({
      ...prev,
      age: newAge,
      maxHR: prev.maxHRCauto ? calculateTanakaMaxHR(newAge) : prev.maxHR,
    }));
  };

  const calibPreview = useMemo(() => {
    const dist = Number(knownDistKm) || 0;
    const steps = Number(calibWatchSteps) || 0;
    const factor =
      calibMode === 'walk' ? form.walkingStrideFactor : form.runningStrideFactor;
    return calculateStepCalibration(dist, steps, form.heightCm, factor);
  }, [
    knownDistKm,
    calibWatchSteps,
    calibMode,
    form.heightCm,
    form.walkingStrideFactor,
    form.runningStrideFactor,
  ]);

  const handleApplyCalibration = () => {
    if (calibPreview.multiplier <= 0 || calibPreview.expectedSteps <= 0) return;

    const updated: UserProfile = {
      ...form,
      stepCorrectionMultiplier: calibPreview.multiplier,
      lastCalibration: {
        knownDistanceKm: Number(knownDistKm),
        watchSteps: Number(calibWatchSteps),
        expectedSteps: calibPreview.expectedSteps,
        errorPercent: calibPreview.errorPercent,
        updatedAt: new Date().toISOString(),
      },
    };
    setForm(updated);
    onSaveProfile(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const handleExportJson = () => {
    const backup = localStorageAdapter.exportBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `runsync-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Perfil y Calibración</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Ajusta tus parámetros biométricos y corrige el sesgo de pasos del Tuyoma.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportJson}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <Download className="w-4 h-4 text-sky-500" />
          Exportar JSON
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Datos Biométricos */}
        <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-bold text-base">
            <User className="w-5 h-5 text-rose-500" />
            <h3>Datos Biométricos</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Nombre
              </span>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Sexo biológico
              </span>
              <select
                value={form.sex}
                onChange={(e) =>
                  setForm({ ...form, sex: e.target.value as BiologicalSex })
                }
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                <option value="female">Mujer (Mifflin-St Jeor / Keytel)</option>
                <option value="male">Hombre (Mifflin-St Jeor / Keytel)</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Edad (años)
              </span>
              <input
                type="number"
                min={12}
                max={100}
                value={form.age}
                onChange={(e) => handleAgeChange(Number(e.target.value) || 18)}
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Peso (kg)
              </span>
              <input
                type="number"
                step="0.1"
                min={30}
                max={250}
                value={form.weightKg}
                onChange={(e) =>
                  setForm({ ...form, weightKg: Number(e.target.value) || 50 })
                }
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Altura (cm)
              </span>
              <input
                type="number"
                min={120}
                max={230}
                value={form.heightCm}
                onChange={(e) =>
                  setForm({ ...form, heightCm: Number(e.target.value) || 160 })
                }
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>

            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900 flex flex-col justify-center">
              <span className="text-xs text-rose-700 dark:text-rose-300 font-medium">
                TMB Calculada (Mifflin-St Jeor)
              </span>
              <span className="text-xl font-bold text-rose-600 dark:text-rose-400">
                {tmb} kcal / día
              </span>
            </div>
          </div>
        </section>

        {/* Frecuencia Cardíaca */}
        <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-bold text-base">
            <HeartPulse className="w-5 h-5 text-rose-500" />
            <h3>Frecuencia Cardíaca</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                FC en Reposo (ppm)
              </span>
              <input
                type="number"
                min={35}
                max={120}
                value={form.restingHR}
                onChange={(e) =>
                  setForm({ ...form, restingHR: Number(e.target.value) || 65 })
                }
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  FC Máxima (ppm)
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.maxHRCauto}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        maxHRCauto: e.target.checked,
                        maxHR: e.target.checked ? tanakaMax : form.maxHR,
                      })
                    }
                    className="rounded accent-rose-600"
                  />
                  Tanaka ({tanakaMax})
                </label>
              </div>
              <input
                type="number"
                min={120}
                max={230}
                disabled={form.maxHRCauto}
                value={form.maxHRCauto ? tanakaMax : form.maxHR}
                onChange={(e) =>
                  setForm({ ...form, maxHR: Number(e.target.value) || tanakaMax })
                }
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm disabled:opacity-60"
              />
            </div>
          </div>
        </section>

        {/* Zancada y Multiplicador */}
        <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-bold text-base">
            <Ruler className="w-5 h-5 text-emerald-500" />
            <h3>Factores de Zancada y Reloj</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Factor zancada caminando (× altura_m)
              </span>
              <input
                type="number"
                step="0.001"
                min={0.3}
                max={0.6}
                value={form.walkingStrideFactor}
                onChange={(e) =>
                  setForm({
                    ...form,
                    walkingStrideFactor: Number(e.target.value) || 0.413,
                  })
                }
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Zancada actual:{' '}
                {((form.heightCm / 100) * form.walkingStrideFactor * 100).toFixed(1)} cm
                (estándar mujer: 0.413)
              </span>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Modo zancada corriendo
              </span>
              <select
                value={form.runningStrideMode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    runningStrideMode: e.target.value as RunningStrideMode,
                  })
                }
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                <option value="dynamic">Dinámico según ritmo (Recomendado)</option>
                <option value="manual">Factor manual fijo</option>
              </select>
            </label>

            {form.runningStrideMode === 'manual' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Factor zancada corriendo (× altura_m)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min={0.45}
                  max={1.1}
                  value={form.runningStrideFactor}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      runningStrideFactor: Number(e.target.value) || 0.65,
                    })
                  }
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Multiplicador de corrección de pasos Tuyoma
              </span>
              <input
                type="number"
                step="0.001"
                min={0.4}
                max={1.6}
                value={form.stepCorrectionMultiplier}
                onChange={(e) =>
                  setForm({
                    ...form,
                    stepCorrectionMultiplier: Number(e.target.value) || 1.0,
                  })
                }
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold"
              />
            </label>
          </div>
        </section>

        <button
          type="submit"
          className="w-full py-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-base shadow-lg shadow-rose-600/20 flex items-center justify-center gap-2 transition-colors"
        >
          {saved ? (
            <>
              <Check className="w-5 h-5" />
              Perfil Guardado
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              Guardar Cambios de Perfil
            </>
          )}
        </button>
      </form>

      {/* Asistente de Calibración de 1 km */}
      <section className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-md space-y-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <div>
            <h3 className="font-bold text-base">Asistente de Calibración de 1 km</h3>
            <p className="text-xs text-slate-300">
              Recorre una distancia real conocida (ej. pista o tramo GPS de 1.00 km) y compárala con los pasos que marcó tu Tuyoma.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setCalibMode('walk')}
            className={`py-2 px-3 rounded-xl text-xs font-semibold transition-colors ${
              calibMode === 'walk'
                ? 'bg-sky-500 text-white'
                : 'bg-white/10 text-slate-300 hover:bg-white/20'
            }`}
          >
            Caminando
          </button>
          <button
            type="button"
            onClick={() => setCalibMode('run')}
            className={`py-2 px-3 rounded-xl text-xs font-semibold transition-colors ${
              calibMode === 'run'
                ? 'bg-rose-500 text-white'
                : 'bg-white/10 text-slate-300 hover:bg-white/20'
            }`}
          >
            Corriendo
          </button>
          <div className="flex items-center justify-center text-xs text-slate-400">
            <Footprints className="w-4 h-4 mr-1" />
            ±{calibPreview.errorPercent > 0 ? '+' : ''}
            {calibPreview.errorPercent}%
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Distancia real conocida (km)</span>
            <input
              type="number"
              step="0.01"
              min={0.1}
              value={knownDistKm}
              onChange={(e) => setKnownDistKm(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white text-sm"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-slate-300">Pasos que marcó el Tuyoma</span>
            <input
              type="number"
              min={50}
              value={calibWatchSteps}
              onChange={(e) => setCalibWatchSteps(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white text-sm"
            />
          </label>
        </div>

        <div className="p-3.5 rounded-xl bg-white/5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="text-slate-400 block">Pasos reales esperados:</span>
            <span className="text-base font-bold">
              {calibPreview.expectedSteps.toLocaleString('es-ES')} pasos
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Nuevo multiplicador:</span>
            <span className="text-base font-bold text-emerald-400">
              ×{calibPreview.multiplier.toFixed(4)}
            </span>
          </div>
          <button
            type="button"
            onClick={handleApplyCalibration}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs transition-colors"
          >
            Aplicar Calibración
          </button>
        </div>
      </section>
    </div>
  );
};
