import { useState, useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { AdaptarCVModal } from './AdaptarCVModal';
import {
  Bot,
  CheckCircle2,
  ExternalLink,
  FileText,
  MapPin,
  AlertTriangle,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import type { Oferta } from '../types/oferta';

interface OfertaCardProps {
  oferta: Oferta;
  postulandoUrl: string | null;
  onPrepararPostulacion: (oferta: Oferta) => void;
  onTogglePostulada: (oferta: Oferta) => void;
  onDescartar: (oferta: Oferta) => void;
}

const ETIQUETAS_CV: Record<Oferta['cv'], string> = {
  fullstack: 'fullstack.pdf',
  qa_datos: 'qa_datos.pdf',
  funcional: 'funcional.pdf',
};

export function OfertaCard({
  oferta,
  postulandoUrl,
  onPrepararPostulacion,
  onTogglePostulada,
  onDescartar,
}: OfertaCardProps) {
  const esPrioridad = oferta.decision === 'PRIORIDAD';
  const [mostrarModalCV, setMostrarModalCV] = useState(false);
  const [userId, setUserId] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user?.id) setUserId(data.user.id);
    });
  }, []);
  const abriendoBot = postulandoUrl === oferta.url;

  return (
    <article
      className={`rounded-2xl border bg-white p-5 shadow-xs transition ${
        oferta.postulada
          ? 'border-emerald-200 bg-emerald-50/20 opacity-85'
          : esPrioridad
          ? 'border-slate-200 hover:border-indigo-300'
          : 'border-slate-200/80 hover:border-slate-300'
      }`}
    >
      {/* Cabecera: Score + Título + Badges */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-bold ${
                esPrioridad
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              {oferta.score}/100 · {oferta.decision}
            </span>

            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
              <MapPin className="h-3.5 w-3.5 text-slate-500" />
              {oferta.modalidad}
            </span>

            <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
              <FileText className="h-3.5 w-3.5 text-indigo-500" />
              {ETIQUETAS_CV[oferta.cv] ?? `${oferta.cv}.pdf`}
            </span>

            {oferta.postulada && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Postulada
              </span>
            )}
          </div>

          <h2 className="text-lg font-semibold text-slate-900 leading-snug">
            <a
              href={oferta.url}
              target="_blank"
              rel="noreferrer"
              className="hover:text-indigo-600 inline-flex items-center gap-1.5 transition"
            >
              {oferta.titulo}
              <ExternalLink className="h-4 w-4 text-slate-400 shrink-0" />
            </a>
          </h2>
        </div>

        <span className="text-xs text-slate-400 shrink-0">
          Detectada: {oferta.fecha_deteccion}
        </span>
      </div>

      {/* Puntos a favor y alertas */}
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
          <div className="flex items-center gap-1.5 font-semibold text-slate-700 mb-1.5">
            <ThumbsUp className="h-3.5 w-3.5 text-emerald-600" />
            Puntos a favor
          </div>
          {oferta.pros.length > 0 ? (
            <ul className="list-disc list-inside space-y-1 text-slate-600">
              {oferta.pros.map((pro, idx) => (
                <li key={idx}>{pro}</li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-400">Sin observaciones destacadas.</p>
          )}
        </div>

        <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
          <div className="flex items-center gap-1.5 font-semibold text-slate-700 mb-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
            Alertas a revisar
          </div>
          {oferta.alertas.length > 0 ? (
            <ul className="list-disc list-inside space-y-1 text-slate-600">
              {oferta.alertas.map((alerta, idx) => (
                <li key={idx}>{alerta}</li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-400">Sin alertas detectadas.</p>
          )}
        </div>
      </div>

      {/* Acciones */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => onPrepararPostulacion(oferta)}
          disabled={abriendoBot}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-500 disabled:opacity-60 transition cursor-pointer"
        >
          <Bot className="h-4 w-4" />
          {abriendoBot ? 'Abriendo Chromium...' : 'Abrir oferta y postular'}
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onTogglePostulada(oferta)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              oferta.postulada
                ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {oferta.postulada ? 'Marcar como pendiente' : 'Marcar postulada'}
          </button>

          <button
            onClick={() => onDescartar(oferta)}
            title="Descartar oferta"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={() => setMostrarModalCV(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Adaptar CV y respuestas con IA
        </button>
      </div>

      {mostrarModalCV && userId && (
        <AdaptarCVModal
          oferta={{
            titulo: oferta.titulo,
            empresa: (oferta as any).empresa || '',
            modalidad: oferta.modalidad,
            descripcion: (oferta as any).descripcion || '',
            puntos_favor: (oferta as any).puntos_favor || (oferta as any).pros || [],
            alertas: oferta.alertas,
          }}
          userId={userId}
          onClose={() => setMostrarModalCV(false)}
        />
      )}
    </article>
  );
}