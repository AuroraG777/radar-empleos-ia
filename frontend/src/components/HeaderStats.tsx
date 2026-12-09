import { RefreshCw, Sparkles, CheckCircle2, Briefcase } from 'lucide-react';
import type { Oferta } from '../types/oferta';

interface HeaderStatsProps {
  ofertas: Oferta[];
  buscando: boolean;
  ultimoMensaje: string | null;
  onBuscarAhora: () => void;
}

export function HeaderStats({
  ofertas,
  buscando,
  ultimoMensaje,
  onBuscarAhora,
}: HeaderStatsProps) {
  const pendientes = ofertas.filter((o) => !o.postulada);
  const prioridad = pendientes.filter((o) => o.decision === 'PRIORIDAD');
  const postuladas = ofertas.filter((o) => o.postulada);

  return (
    <header className="mb-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Radar de Postulaciones TI
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Filtrado inteligente con Gemini y postulación asistida para Aurora González
          </p>
        </div>

        <div className="flex items-center gap-3">
          {ultimoMensaje && (
            <span className="text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-lg">
              {ultimoMensaje}
            </span>
          )}
          <button
            onClick={onBuscarAhora}
            disabled={buscando}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${buscando ? 'animate-spin' : ''}`} />
            {buscando ? 'Evaluando con Gemini...' : 'Buscar ofertas ahora'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
            <span>Prioridad Alta (≥75)</span>
            <Sparkles className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{prioridad.length}</p>
          <p className="text-xs text-slate-400 mt-0.5">Listas para postular hoy</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
            <span>Pendientes Totales</span>
            <Briefcase className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{pendientes.length}</p>
          <p className="text-xs text-slate-400 mt-0.5">Prioridad + Secundarias</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
            <span>Postuladas</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{postuladas.length}</p>
          <p className="text-xs text-slate-400 mt-0.5">Registradas en historial</p>
        </div>
      </div>
    </header>
  );
}