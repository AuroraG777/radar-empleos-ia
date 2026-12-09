export type TipoCV = 'fullstack' | 'qa_datos' | 'funcional';
export type DecisionOferta = 'PRIORIDAD' | 'SECUNDARIO' | 'DESCARTAR';

export interface Oferta {
  fecha_deteccion: string;
  titulo: string;
  url: string;
  score: number;
  decision: DecisionOferta;
  cv: TipoCV;
  modalidad: string;
  pros: string[];
  alertas: string[];
  postulada: boolean;
}

export interface EstadoBackend {
  ok: boolean;
  cvs_disponibles: Record<TipoCV, boolean>;
  datos_fijos: {
    nombre: string;
    correo: string;
    telefono: string;
    ciudad: string;
    github: string;
    linkedin: string;
    renta_liquida_clp: string;
    nivel_ingles: string;
    disponibilidad: string;
  };
}