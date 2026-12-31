import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Briefcase,
  Database,
  Flame,
  Footprints,
  Heart,
  MapPin,
  Percent,
  Trash2,
} from 'lucide-react';
import { AppRoute, SessionRecord, UserProfile } from '../types';
import { calculateTMB, formatPace } from '../utils/calculations';

interface DashboardPageProps {
  profile: UserProfile;
  sessions: SessionRecord[];
  onDeleteSession: (id: string) => void;
  onLoadDemo: () => void;
  onNavigate: (route: AppRoute) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  profile,
  sessions,
  onDeleteSession,
  onLoadDemo,
  onNavigate,
}) => {
  const [chartMetric, setChartMetric] = useState<'calories' | 'distance'>('calories');

  const tmb = useMemo(
    () => calculateTMB(profile.weightKg, profile.heightCm, profile.age, profile.sex),
    [profile]
  );

  const stats = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    weekAgo.setHours(0, 0, 0, 0);

    const todaySessions = sessions.filter((s) => s.date.slice(0, 10) === todayStr);
    const weekSessions = sessions.filter((s) => new Date(s.date) >= weekAgo);

    const todayDistance = todaySessions.reduce((acc, s) => acc + s.realDistanceKm, 0);
    const todayActiveCal = todaySessions.reduce((acc, s) => acc + s.realCalories, 0);

    const weekDistance = weekSessions.reduce((acc, s) => acc + s.realDistanceKm, 0);
    const weekActiveCal = weekSessions.reduce((acc, s) => acc + s.realCalories, 0);

    const deviations = sessions
      .map((s) => s.caloriesDeviationPercent ?? s.distanceDeviationPercent)
      .filter((v): v is number => v !== undefined);

    const avgDeviation =
      deviations.length > 0
        ? Number((deviations.reduce((a, b) => a + b, 0) / deviations.length).toFixed(1))
        : null;

    return {
      todayDistance: Number(todayDistance.toFixed(2)),
      todayActiveCal,
      todayTotalCal: todayActiveCal + tmb,
      weekDistance: Number(weekDistance.toFixed(2)),
      weekActiveCal,
      avgDeviation,
    };
  }, [sessions, tmb]);

  const weeklyChartData = useMemo(() => {
    const days: Array<{
      dateKey: string;
      label: string;
      relojCal: number;
      realCal: number;
      relojDist: number;
      realDist: number;
    }> = [];

    const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const now = new Date();

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dateKey = d.toISOString().slice(0, 10);
      const daySessions = sessions.filter((s) => s.date.slice(0, 10) === dateKey);

      const realCal = daySessions.reduce((acc, s) => acc + s.realCalories, 0);
      const relojCal = daySessions.reduce(
        (acc, s) => acc + (s.watchCalories ?? s.realCalories),
        0
      );
      const realDist = Number(
        daySessions.reduce((acc, s) => acc + s.realDistanceKm, 0).toFixed(2)
      );
      const relojDist = Number(
        daySessions
          .reduce((acc, s) => acc + (s.watchDistanceKm ?? s.realDistanceKm), 0)
          .toFixed(2)
      );

      days.push({
        dateKey,
        label: dayNames[d.getDay()],
        relojCal,
        realCal,
        relojDist,
        realDist,
      });
    }

    return days;
  }, [sessions]);

  return (
    <div className="space-y-6">
      {/* Saludo y acción rápida */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Hola, {profile.name}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            TMB estimada: <span className="font-semibold text-slate-700 dark:text-slate-200">{tmb} kcal/día</span> (Mifflin-St Jeor)
          </p>
        </div>

        <button
          type="button"
          onClick={onLoadDemo}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-sm"
        >
          <Database className="w-4 h-4 text-rose-500" />
          Cargar datos demo
        </button>
      </div>

      {/* KPIs Hoy y Semana */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <MapPin className="w-4 h-4 text-emerald-500" />
            <span>Hoy (Real)</span>
          </div>
          <p className="text-2xl font-bold mt-1.5">{stats.todayDistance} km</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Semana: {stats.weekDistance} km
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Flame className="w-4 h-4 text-rose-500" />
            <span>Gasto Hoy</span>
          </div>
          <p className="text-2xl font-bold mt-1.5">{stats.todayTotalCal} kcal</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Activas: {stats.todayActiveCal} kcal
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Activity className="w-4 h-4 text-sky-500" />
            <span>Activas Sem.</span>
          </div>
          <p className="text-2xl font-bold mt-1.5">{stats.weekActiveCal} kcal</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Últimos 7 días
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Percent className="w-4 h-4 text-amber-500" />
            <span>Error Tuyoma</span>
          </div>
          <p className="text-2xl font-bold mt-1.5">
            {stats.avgDeviation !== null
              ? `${stats.avgDeviation > 0 ? '+' : ''}${stats.avgDeviation}%`
              : '--'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Desviación media
          </p>
        </div>
      </div>

      {/* Gráfica Semanal Recharts */}
      <section className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold">OnWear Pro vs. RunSync Real (7 días)</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Comparativa entre lo estimado por el reloj y el cálculo fisiológico real
            </p>
          </div>
          <div className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setChartMetric('calories')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                chartMetric === 'calories'
                  ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Calorías
            </button>
            <button
              type="button"
              onClick={() => setChartMetric('distance')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                chartMetric === 'distance'
                  ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Distancia
            </button>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  border: 'none',
                  boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.2)',
                  backgroundColor: '#0f172a',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {chartMetric === 'calories' ? (
                <>
                  <Bar
                    dataKey="relojCal"
                    name="OnWear Pro (kcal)"
                    fill="#94a3b8"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="realCal"
                    name="Real RunSync (kcal)"
                    fill="#e11d48"
                    radius={[6, 6, 0, 0]}
                  />
                </>
              ) : (
                <>
                  <Bar
                    dataKey="relojDist"
                    name="OnWear Pro (km)"
                    fill="#94a3b8"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="realDist"
                    name="Real RunSync (km)"
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                  />
                </>
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Historial de sesiones */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">Historial de sesiones ({sessions.length})</h3>
          {sessions.length === 0 && (
            <button
              type="button"
              onClick={() => onNavigate('/corrector')}
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
            >
              + Registrar jornada
            </button>
          )}
        </div>

        {sessions.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Aún no hay sesiones registradas. Inicia una carrera con GPS, corrige tus pasos del trabajo o carga los datos demo para explorar las gráficas.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('/running')}
                className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors"
              >
                Ir a Running GPS
              </button>
              <button
                type="button"
                onClick={onLoadDemo}
                className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-sm font-semibold hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
              >
                Cargar datos demo
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {sessions.map((s) => {
              const dateObj = new Date(s.date);
              const dateLabel = dateObj.toLocaleDateString('es-ES', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <article
                  key={s.id}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          s.mode === 'running'
                            ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                            : 'bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
                        }`}
                      >
                        {s.mode === 'running' ? (
                          <Activity className="w-5 h-5" />
                        ) : (
                          <Briefcase className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm">
                            {s.mode === 'running' ? 'Running' : 'Trabajo / Diario'}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                            {s.source === 'gps' ? 'GPS' : s.source === 'import' ? 'Importado' : 'Manual'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{dateLabel}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteSession(s.id)}
                      aria-label="Eliminar sesión"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-1 text-sm">
                    <div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                        Distancia Real
                      </span>
                      <span className="font-bold">{s.realDistanceKm.toFixed(2)} km</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                        Calorías Reales
                      </span>
                      <span className="font-bold text-rose-600 dark:text-rose-400">
                        {s.realCalories} kcal
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                        Duración
                      </span>
                      <span className="font-semibold">{s.durationMin} min</span>
                    </div>
                    <div className="col-span-3 sm:col-span-1 flex sm:flex-col items-center sm:items-start justify-between">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {s.mode === 'running' && s.avgPaceMinPerKm
                          ? `Ritmo: ${formatPace(s.avgPaceMinPerKm)} /km`
                          : 'Pasos corr.'}
                      </span>
                      <span className="font-semibold flex items-center gap-1 text-xs">
                        <Footprints className="w-3.5 h-3.5 text-slate-400" />
                        {s.correctedSteps.toLocaleString('es-ES')}
                      </span>
                    </div>
                  </div>

                  {/* Comparativa con OnWear Pro si existe */}
                  {(s.watchCalories || s.watchDistanceKm || s.avgHR) && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <div className="flex flex-wrap items-center gap-3">
                        <span>
                          Método:{' '}
                          <strong className="text-slate-700 dark:text-slate-200">
                            {s.calorieMethod === 'keytel_hr' ? 'Keytel (FC)' : 'METs (Ritmo)'}
                          </strong>
                        </span>
                        {s.avgHR && (
                          <span className="inline-flex items-center gap-1">
                            <Heart className="w-3.5 h-3.5 text-rose-500" />
                            {s.avgHR} ppm
                          </span>
                        )}
                      </div>

                      {s.caloriesDeviationPercent !== undefined && (
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold ${
                            Math.abs(s.caloriesDeviationPercent) > 15
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          }`}
                        >
                          Reloj: {s.caloriesDeviationPercent > 0 ? '+' : ''}
                          {s.caloriesDeviationPercent}% cal
                        </span>
                      )}
                    </div>
                  )}

                  {s.notes && (
                    <p className="text-xs italic text-slate-500 dark:text-slate-400">{s.notes}</p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
