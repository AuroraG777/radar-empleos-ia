import { supabase } from '../lib/supabase';
import { useState } from 'react';
import { KeyRound, ExternalLink, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';

export interface PerfilUsuario {
  user_id: string;
  email: string;
  nombre_completo: string;
  telefono: string;
  rubro: 'ti' | 'contabilidad' | 'general';
  perfil_texto: string;
  cvs_disponibles?: string;
  renta_liquida_clp: string;
  gemini_api_key: string;
  onboarding_completado: boolean;
}

interface OnboardingProps {
  email: string;
  nombreInicial: string;
  perfilInicial?: PerfilUsuario | null;
  onGuardarPerfil: (datos: {
    nombre_completo: string;
    telefono: string;
    rubro: 'ti' | 'contabilidad' | 'general';
    perfil_texto: string;
  cvs_disponibles?: string;
    renta_liquida_clp: string;
    gemini_api_key: string;
  }) => Promise<void>;
}

const API_URL = ("https://radar-empleos-api.onrender.com/api"?.trim() || "https://radar-empleos-api.onrender.com/api") || 'http://127.0.0.1:8000/api';

export function OnboardingForm({ email, nombreInicial, perfilInicial, onGuardarPerfil }: OnboardingProps) {
  const [nombre, setNombre] = useState(perfilInicial?.nombre_completo || nombreInicial);
  const [telefono, setTelefono] = useState(perfilInicial?.telefono || '');
  const [rubro, setRubro] = useState<'ti' | 'contabilidad' | 'general'>(perfilInicial?.rubro || 'ti');
  const [renta, setRenta] = useState(perfilInicial?.renta_liquida_clp || '');
  const [perfilTexto, setPerfilTexto] = useState(perfilInicial?.perfil_texto || '');
  const [cvsDisponibles, setCvsDisponibles] = useState(perfilInicial?.cvs_disponibles || '');
  const [subiendoPdf, setSubiendoPdf] = useState(false);
  const [mensajePdf, setMensajePdf] = useState<string | null>(null);

  async function subirPDFs(files: FileList | null) {
    if (!files || files.length === 0) return;
    setSubiendoPdf(true);
    setMensajePdf(null);
    try {
      const { data: authData } = await supabase.auth.getUser();
      const uid = authData?.user?.id;
      if (!uid) throw new Error('Inicia sesión nuevamente para subir PDFs.');

      const formData = new FormData();
      formData.append('user_id', uid);
      if (email) formData.append('email', email);
      Array.from(files).forEach((file) => formData.append('archivos', file));

      const res = await fetch(`${API_URL}/subir-cvs`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Error al subir los PDFs');

      setCvsDisponibles((data.archivos || []).join(', '));
      if (!perfilTexto.trim()) {
        setPerfilTexto(`CVs cargados en PDF: ${(data.archivos || []).join(', ')}`);
      }
      setMensajePdf(`✓ Cargados: ${(data.archivos || []).join(', ')}`);
    } catch (err: any) {
      setMensajePdf(`Error: ${err.message}`);
    } finally {
      setSubiendoPdf(false);
    }
  }
  const [apiKey, setApiKey] = useState(perfilInicial?.gemini_api_key || '');

  const [probandoKey, setProbandoKey] = useState(false);
  const [keyValida, setKeyValida] = useState<boolean | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function validarApiKey() {
    if (!apiKey.trim()) {
      setErrorKey('Pega primero tu API Key de Google AI Studio.');
      return;
    }
    setProbandoKey(true);
    setErrorKey(null);
    setKeyValida(null);

    try {
      const res = await fetch(`${API_URL}/validar-key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gemini_api_key: apiKey.trim() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'API Key inválida o sin cuota.');
      }
      setKeyValida(true);
    } catch (err) {
      setKeyValida(false);
      setErrorKey(err instanceof Error ? err.message : 'No se pudo validar la clave.');
    } finally {
      setProbandoKey(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!apiKey.trim() || !perfilTexto.trim()) return;
    setGuardando(true);
    try {
      await onGuardarPerfil({
        nombre_completo: nombre.trim(),
        telefono: telefono.trim(),
        rubro,
        perfil_texto: perfilTexto.trim(),
        cvs_disponibles: cvsDisponibles.trim(),
        renta_liquida_clp: renta.trim(),
        gemini_api_key: apiKey.trim(),
      });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="mb-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            Configuración inicial · {email}
          </span>
          <h2 className="mt-3 text-xl font-bold text-slate-900">
            Prepara tu Radar de Postulaciones
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Conecta tu clave gratuita de Gemini y cuéntanos qué roles buscas para filtrar ofertas a tu medida.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <KeyRound className="h-4 w-4 text-indigo-600" />
                1. Tu API Key de Google Gemini (Gratuita) *
              </label>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Obtener clave gratis aquí
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <ol className="list-decimal list-inside text-xs text-slate-600 space-y-1 bg-white/80 rounded-lg p-3 border border-indigo-100">
              <li>Abre <strong>Google AI Studio</strong> en el enlace de arriba con tu cuenta de Google.</li>
              <li>Haz clic en el botón azul <strong>"Create API key"</strong> (no requiere tarjeta de crédito).</li>
              <li>Copia el código que empieza con <code className="font-mono bg-slate-100 px-1 rounded">AIza... o AQ....</code> y pégalo abajo.</li>
            </ol>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                required
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  setKeyValida(null);
                }}
                placeholder="AQ.Ab8... o AIzaSy..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={validarApiKey}
                disabled={probandoKey || !apiKey.trim()}
                className="rounded-lg border border-indigo-200 bg-white px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 cursor-pointer"
              >
                {probandoKey ? 'Verificando...' : 'Probar clave'}
              </button>
            </div>

            {keyValida && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Conexión exitosa con Gemini. Tu clave está lista.
              </p>
            )}
            {errorKey && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
                <AlertCircle className="h-4 w-4" />
                {errorKey}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre completo *
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Área / Rubro principal *
              </label>
              <select
                value={rubro}
                onChange={(e) => setRubro(e.target.value as 'ti' | 'contabilidad' | 'general')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="ti">Tecnología / Desarrollo / QA / Datos</option>
                <option value="contabilidad">Contabilidad / Auditoría / Finanzas</option>
                <option value="general">Administración / Operaciones / Otro</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Teléfono de contacto
              </label>
              <input
                type="tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="+56 9 1234 5678"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pretensión de renta líquida (CLP)
              </label>
              <input
                type="text"
                value={renta}
                onChange={(e) => setRenta(e.target.value)}
                placeholder="Ej: 900000"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tu experiencia, herramientas y lo que buscas (o excluyes) *
            </label>
            <div className="space-y-2 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 p-4">
            <label className="block text-sm font-semibold text-slate-800">
              Sube tus CVs en PDF (puedes seleccionar uno o varios)
            </label>
            <input
              type="file"
              accept=".pdf,application/pdf"
              multiple
              disabled={subiendoPdf}
              onChange={(e) => subirPDFs(e.target.files)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-700"
            />
            <p className="text-xs text-slate-500">
              {subiendoPdf
                ? 'Extrayendo texto de tus PDFs...'
                : 'La IA leerá el contenido completo de cada PDF para elegir el mejor y adaptarlo a cada oferta.'}
            </p>
            {mensajePdf && (
              <p className={`text-xs font-medium ${mensajePdf.startsWith('Error') ? 'text-red-600' : 'text-emerald-700'}`}>
                {mensajePdf}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">
              Nombres de tus archivos CV (separados por coma)
            </label>
            <input
              type="text"
              value={cvsDisponibles}
              onChange={(e) => setCvsDisponibles(e.target.value)}
              placeholder="Ej: fullstack.pdf, qa_datos.pdf, funcional.pdf (o cv-contabilidad.pdf)"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <p className="text-xs text-slate-500">
              La IA te sugerirá cuál de estos archivos adjuntar en cada oferta.
            </p>
          </div>

          <textarea
              required
              rows={5}
              value={perfilTexto}
              onChange={(e) => setPerfilTexto(e.target.value)}
              placeholder={
                rubro === 'contabilidad'
                  ? 'Ej: Contador Auditor recién titulado, manejo de Softland, SAP, Excel avanzado, conciliaciones bancarias e impuestos mensuales (F29). Busco roles junior o analista contable en Santiago o remoto.'
                  : 'Ej: Analista Programador Junior, manejo de React, TypeScript, Python y SQL. Busco roles remotos o híbridos en Santiago, sin turnos rotativos.'
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={guardando || !apiKey.trim() || !perfilTexto.trim()}
            className="w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white shadow-xs hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            {guardando ? 'Guardando configuración...' : 'Guardar y entrar a mi Radar'}
          </button>
        </form>
      </div>
    </div>
  );
}
