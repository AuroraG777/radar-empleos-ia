import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { LogOut, Settings } from 'lucide-react';
import { supabase } from './lib/supabase';
import { LoginScreen } from './components/LoginScreen';
import { OnboardingForm, type PerfilUsuario } from './components/OnboardingForm';
import { HeaderStats } from './components/HeaderStats';
import {
  FiltrosBar,
  type FiltroDecision,
  type FiltroEstado,
} from './components/FiltrosBar';
import { OfertaCard } from './components/OfertaCard';
import type { Oferta } from './types/oferta';

const API_URL = ("https://radar-empleos-api.onrender.com/api"?.trim() || "https://radar-empleos-api.onrender.com/api") || 'http://127.0.0.1:8000/api';

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [cargandoAuth, setCargandoAuth] = useState(true);
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const [editandoPerfil, setEditandoPerfil] = useState(false);

  const [ofertas, setOfertas] = useState<Oferta[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [postulandoUrl, setPostulandoUrl] = useState<string | null>(null);
  const [ultimoMensaje, setUltimoMensaje] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('pendientes');
  const [filtroDecision, setFiltroDecision] = useState<FiltroDecision>('TODAS');

  // 1. Escuchar sesión de Google (Supabase Auth)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCargandoAuth(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setCargandoAuth(false);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  // 2. Cargar perfil y ofertas del usuario desde Supabase
  useEffect(() => {
    if (!session?.user) {
      setPerfil(null);
      setOfertas([]);
      return;
    }

    async function cargarDatosUsuario(userId: string) {
      const { data: perfilData } = await supabase
        .from('perfiles_usuario')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      setPerfil(perfilData as PerfilUsuario | null);

      if (perfilData?.onboarding_completado) {
        const { data: ofertasData } = await supabase
          .from('ofertas_usuario')
          .select('*')
          .eq('user_id', userId)
          .order('score', { ascending: false });

        if (ofertasData) {
          setOfertas(
            ofertasData.map((row) => ({
              titulo: row.titulo,
              url: row.url,
              score: row.score,
              decision: row.decision,
              cv: row.cv_recomendado,
              modalidad: row.modalidad,
              pros: row.pros || [],
              alertas: row.alertas || [],
              postulada: row.postulada,
              fecha_deteccion: new Date(row.fecha_deteccion).toLocaleDateString('es-CL'),
            }))
          );
        }
      }
    }

    cargarDatosUsuario(session.user.id);
  }, [session]);

  async function handleGuardarPerfil(datos: {
    nombre_completo: string;
    telefono: string;
    rubro: 'ti' | 'contabilidad' | 'general';
    perfil_texto: string;
    renta_liquida_clp: string;
    gemini_api_key: string;
  }) {
    if (!session?.user) return;

    const payload = {
      user_id: session.user.id,
      email: session.user.email || '',
      'correo electrónico': session.user.email || '',
      ...datos,
      onboarding_completado: true,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('perfiles_usuario')
      .upsert(payload)
      .select()
      .single();

    if (!error && data) {
      setPerfil(data as PerfilUsuario);
      setEditandoPerfil(false);
    }
  }

  const ofertasFiltradas = useMemo(() => {
    return ofertas.filter((o) => {
      if (filtroEstado === 'pendientes' && o.postulada) return false;
      if (filtroEstado === 'postuladas' && !o.postulada) return false;
      if (filtroDecision !== 'TODAS' && o.decision !== filtroDecision) return false;

      if (busqueda.trim()) {
        const q = busqueda.toLowerCase();
        const texto = `${o.titulo} ${o.modalidad} ${o.pros.join(' ')}`.toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  }, [ofertas, filtroEstado, filtroDecision, busqueda]);

  async function handleBuscarAhora() {
    if (!session?.user) return;
    setBuscando(true);
    setUltimoMensaje(null);
    try {
      const res = await fetch(`${API_URL}/buscar-usuario`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: session.user.id }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setUltimoMensaje(
        data.nuevas_encontradas > 0
          ? `+${data.nuevas_encontradas} oferta(s) nueva(s) guardada(s)`
          : 'Sin ofertas nuevas por ahora'
      );
      // Recargar ofertas desde Supabase
      const { data: ofertasData } = await supabase
        .from('ofertas_usuario')
        .select('*')
        .eq('user_id', session.user.id)
        .order('score', { ascending: false });

      if (ofertasData) {
        setOfertas(
          ofertasData.map((row) => ({
            titulo: row.titulo,
            url: row.url,
            score: row.score,
            decision: row.decision,
            cv: row.cv_recomendado,
            modalidad: row.modalidad,
            pros: row.pros || [],
            alertas: row.alertas || [],
            postulada: row.postulada,
            fecha_deteccion: new Date(row.fecha_deteccion).toLocaleDateString('es-CL'),
          }))
        );
      }
    } catch {
      setUltimoMensaje('Error al buscar ofertas. Revisa que FastAPI esté activo.');
    } finally {
      setBuscando(false);
    }
  }

  async function handleTogglePostulada(oferta: Oferta) {
    if (!session?.user) return;
    const nuevoEstado = !oferta.postulada;
    await supabase
      .from('ofertas_usuario')
      .update({ postulada: nuevoEstado })
      .eq('user_id', session.user.id)
      .eq('url', oferta.url);

    setOfertas((prev) =>
      prev.map((o) => (o.url === oferta.url ? { ...o, postulada: nuevoEstado } : o))
    );
  }

  async function handleDescartar(oferta: Oferta) {
    if (!session?.user) return;
    await supabase
      .from('ofertas_usuario')
      .delete()
      .eq('user_id', session.user.id)
      .eq('url', oferta.url);

    setOfertas((prev) => prev.filter((o) => o.url !== oferta.url));
  }

  if (cargandoAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Verificando sesión...
      </div>
    );
  }

  // Vista 1: Sin sesión -> Login con Google
  if (!session) {
    return <LoginScreen />;
  }

  // Vista 2: Usuario nuevo o editando perfil -> Onboarding obligatorio
  if (!perfil?.onboarding_completado || editandoPerfil) {
    return (
      <OnboardingForm
              perfilInicial={perfil}
        email={session.user.email || ''}
        nombreInicial={
          perfil?.nombre_completo ||
          (session.user.user_metadata?.full_name as string) ||
          ''
        }
        onGuardarPerfil={handleGuardarPerfil}
      />
    );
  }

  // Vista 3: Dashboard del usuario
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-center justify-end gap-2">
          <span className="text-xs text-slate-500 mr-2">
            {perfil.nombre_completo} ({perfil.rubro.toUpperCase()})
          </span>
          <button
            onClick={() => setEditandoPerfil(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
            Mi Perfil / API Key
          </button>
          <button
            onClick={() => supabase.auth.signOut()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Salir
          </button>
        </div>

        <HeaderStats
          ofertas={ofertas}
          buscando={buscando}
          ultimoMensaje={ultimoMensaje}
          onBuscarAhora={handleBuscarAhora}
        />

        <FiltrosBar
          busqueda={busqueda}
          onBusquedaChange={setBusqueda}
          filtroEstado={filtroEstado}
          onFiltroEstadoChange={setFiltroEstado}
          filtroDecision={filtroDecision}
          onFiltroDecisionChange={setFiltroDecision}
        />

        {ofertasFiltradas.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              Aún no tienes ofertas guardadas en tu cuenta
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Haz clic en <strong>"Buscar ofertas ahora"</strong> para escanear vacantes con tu clave de Gemini.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {ofertasFiltradas.map((oferta) => (
              <OfertaCard
                key={oferta.url}
                oferta={oferta}
                postulandoUrl={postulandoUrl}
                onPrepararPostulacion={(o) => {
                  setPostulandoUrl(o.url);
                  window.open(o.url, '_blank', 'noopener,noreferrer');
                  setTimeout(() => setPostulandoUrl(null), 800);
                }}
                onTogglePostulada={handleTogglePostulada}
                onDescartar={handleDescartar}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;