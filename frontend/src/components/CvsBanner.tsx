import { FileCheck2, FileWarning } from 'lucide-react';
import type { TipoCV } from '../types/oferta';

interface CvsBannerProps {
  cvsDisponibles: Record<TipoCV, boolean> | null;
}

const NOMBRES_CV: Record<TipoCV, string> = {
  fullstack: 'fullstack.pdf',
  qa_datos: 'qa_datos.pdf',
  funcional: 'funcional.pdf',
};

export function CvsBanner({ cvsDisponibles }: CvsBannerProps) {
  if (!cvsDisponibles) return null;

  const entradas = Object.entries(cvsDisponibles) as [TipoCV, boolean][];
  const faltantes = entradas.filter(([, existe]) => !existe);

  if (faltantes.length === 0) {
    return (
      <div className="mb-6 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-800">
        <div className="flex items-center gap-2.5">
          <FileCheck2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <span>
            Tus 3 versiones de CV en PDF están listas en <code className="font-mono text-xs bg-emerald-100 px-1.5 py-0.5 rounded">data/cvs/</code>.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900">
      <div className="flex items-start sm:items-center gap-2.5">
        <FileWarning className="h-5 w-5 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
        <div>
          <span className="font-medium">Faltan PDFs en </span>
          <code className="font-mono text-xs bg-amber-100 px-1.5 py-0.5 rounded">data/cvs/</code>
          <span className="text-amber-800">
            {' '}— El bot igual rellenará los formularios, pero tendrás que adjuntar el archivo manualmente si falta:
          </span>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 shrink-0">
        {entradas.map(([clave, existe]) => (
          <span
            key={clave}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
              existe
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-200/80 text-amber-900'
            }`}
          >
            {existe ? '✓' : '!'} {NOMBRES_CV[clave]}
          </span>
        ))}
      </div>
    </div>
  );
}