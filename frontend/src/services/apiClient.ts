import type { EstadoBackend, Oferta, TipoCV } from '../types/oferta';

const API_BASE = 'http://127.0.0.1:8000/api';

export async function obtenerEstadoBackend(): Promise<EstadoBackend> {
  const res = await fetch(`${API_BASE}/estado`);
  if (!res.ok) throw new Error('No se pudo conectar con el backend FastAPI');
  return res.json();
}

export async function obtenerOfertas(): Promise<Oferta[]> {
  const res = await fetch(`${API_BASE}/ofertas`);
  if (!res.ok) throw new Error('Error al cargar ofertas');
  const data = await res.json();
  return data.ofertas ?? [];
}

export async function buscarNuevasOfertas(limitePorFeed = 12): Promise<{
  nuevas_encontradas: number;
  ofertas: Oferta[];
}> {
  const res = await fetch(`${API_BASE}/buscar?limite_por_feed=${limitePorFeed}`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error('Error ejecutando búsqueda en Get on Board');
  return res.json();
}

export async function prepararPostulacion(payload: {
  url: string;
  titulo: string;
  cv: TipoCV;
  score: number;
}): Promise<{ mensaje: string }> {
  const res = await fetch(`${API_BASE}/postular`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Error al abrir el asistente de Playwright');
  return res.json();
}

export async function actualizarEstadoOferta(payload: {
  url: string;
  postulada?: boolean;
  descartar?: boolean;
}): Promise<Oferta[]> {
  const res = await fetch(`${API_BASE}/ofertas/estado`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Error al actualizar estado de la oferta');
  const data = await res.json();
  return data.ofertas ?? [];
}