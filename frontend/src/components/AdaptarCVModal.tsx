import { useState } from 'react';
import { X, Sparkles, Copy, Check, FileText, Loader2 } from 'lucide-react';

interface OfertaItem {
  id?: string;
  titulo: string;
  empresa?: string;
  modalidad?: string;
  descripcion?: string;
  puntos_favor?: string[];
  alertas?: string[];
}

interface AdaptacionResult {
  cv_archivo_sugerido: string;
  resumen_profesional: string;
  bullets_experiencia: string[];
  habilidades_clave: string[];
  respuestas_postulacion: { pregunta: string; respuesta: string }[];
}

interface Props {
  oferta: OfertaItem;
  userId: string;
  onClose: () => void;
}

const API_URL = 'https://radar-empleos-api.onrender.com/api';

export function AdaptarCVModal({ oferta, userId, onClose }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState<AdaptacionResult | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);

  const generarAdaptacion = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/adaptar-cv`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          oferta_titulo: oferta.titulo,
          oferta_empresa: oferta.empresa || '',
          oferta_descripcion: oferta.descripcion || '',
          oferta_modalidad: oferta.modalidad || '',
          puntos_favor: oferta.puntos_favor || [],
          alertas: oferta.alertas || [],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'No se pudo generar la adaptación');
      setResultado(data);
    } catch (err: any) {
      setError(err.message || 'Error conectando con el servidor');
    } finally {
      setLoading(false);
    }
  };

  const copiarTexto = (clave: string, texto: string) => {
    navigator.clipboard.writeText(texto);
    setCopiado(clave);
    setTimeout(() => setCopiado(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">Adaptar CV y Respuestas con IA</h3>
            <p className="text-sm text-slate-500 line-clamp-1">{oferta.titulo}</p>
          </div>
        </div>

        {!resultado && !loading && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
            <FileText className="mx-auto mb-2 h-8 w-8 text-indigo-500" />
            <p className="mb-4 text-sm text-slate-600">
              Gemini analizará los requisitos de esta oferta y reordenará tu resumen, logros y respuestas de postulación usando únicamente tu CV base guardado en <strong>Mi Perfil</strong>.
            </p>
            {error && (
              <div className="mb-4 rounded-lg bg-red-50 p-3 text-xs text-red-600">{error}</div>
            )}
            <button
              onClick={generarAdaptacion}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Sparkles className="h-4 w-4" />
              Generar versión adaptada ahora
            </button>
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Loader2 className="mb-3 h-8 w-8 animate-spin text-indigo-600" />
            <p className="text-sm font-medium text-slate-700">Adaptando tu CV a la oferta...</p>
            <p className="text-xs text-slate-400">Esto toma unos segundos</p>
          </div>
        )}

        {resultado && (
          <div className="space-y-5 text-sm">
            <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3 text-indigo-900">
              <span>
                <strong>Archivo recomendado:</strong> {resultado.cv_archivo_sugerido}
              </span>
              <button
                onClick={generarAdaptacion}
                className="text-xs font-semibold text-indigo-700 underline hover:text-indigo-900"
              >
                Regenerar
              </button>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <h4 className="font-semibold text-slate-800">Resumen Profesional Adaptado</h4>
                <button
                  onClick={() => copiarTexto('resumen', resultado.resumen_profesional)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                >
                  {copiado === 'resumen' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiado === 'resumen' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <p className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 leading-relaxed text-slate-700">
                {resultado.resumen_profesional}
              </p>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <h4 className="font-semibold text-slate-800">Logros y Experiencia Priorizados</h4>
                <button
                  onClick={() =>
                    copiarTexto('bullets', resultado.bullets_experiencia.map((b) => `• ${b}`).join('\n'))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                >
                  {copiado === 'bullets' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiado === 'bullets' ? 'Copiado' : 'Copiar bullets'}
                </button>
              </div>
              <ul className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-slate-700">
                {resultado.bullets_experiencia.map((b, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-bold text-indigo-500">•</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="mb-1.5 font-semibold text-slate-800">Palabras Clave ATS</h4>
              <div className="flex flex-wrap gap-1.5">
                {resultado.habilidades_clave.map((skill, i) => (
                  <span
                    key={i}
                    className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="font-semibold text-slate-800">Respuestas Listas para Postular</h4>
              {resultado.respuestas_postulacion.map((item, i) => (
                <div key={i} className="rounded-xl border border-slate-200 p-3.5">
                  <div className="mb-1 flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-600">{item.pregunta}</p>
                    <button
                      onClick={() => copiarTexto(`resp-${i}`, item.respuesta)}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      {copiado === `resp-${i}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiado === `resp-${i}` ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                  <p className="text-slate-700">{item.respuesta}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
