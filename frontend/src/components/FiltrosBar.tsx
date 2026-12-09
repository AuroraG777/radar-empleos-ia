import { Search } from 'lucide-react';

export type FiltroEstado = 'pendientes' | 'postuladas' | 'todas';
export type FiltroDecision = 'TODAS' | 'PRIORIDAD' | 'SECUNDARIO';

interface FiltrosBarProps {
  busqueda: string;
  onBusquedaChange: (valor: string) => void;
  filtroEstado: FiltroEstado;
  onFiltroEstadoChange: (estado: FiltroEstado) => void;
  filtroDecision: FiltroDecision;
  onFiltroDecisionChange: (decision: FiltroDecision) => void;
}

export function FiltrosBar({
  busqueda,
  onBusquedaChange,
  filtroEstado,
  onFiltroEstadoChange,
  filtroDecision,
  onFiltroDecisionChange,
}: FiltrosBarProps) {
  return (
    <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
      {/* Tabs de estado */}
      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg self-start">
        {(
          [
            { id: 'pendientes', label: 'Pendientes' },
            { id: 'postuladas', label: 'Postuladas' },
            { id: 'todas', label: 'Todas' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => onFiltroEstadoChange(tab.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
              filtroEstado === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filtro de prioridad + buscador */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <select
          value={filtroDecision}
          onChange={(e) => onFiltroDecisionChange(e.target.value as FiltroDecision)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          <option value="TODAS">Todas las prioridades</option>
          <option value="PRIORIDAD">Solo Prioridad (≥75)</option>
          <option value="SECUNDARIO">Solo Secundarias (65–74)</option>
        </select>

        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => onBusquedaChange(e.target.value)}
            placeholder="Filtrar por cargo, stack o modalidad..."
            className="w-full sm:w-64 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}