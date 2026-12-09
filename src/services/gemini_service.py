from typing import Literal
from pydantic import BaseModel, Field
from google import genai
from google.genai import types
from src.config.settings import (
    GEMINI_API_KEY,
    GEMINI_MODEL,
    PERFIL_PATH,
    DATOS_FIJOS_POSTULACION,
)

if not GEMINI_API_KEY:
    raise ValueError("Falta GEMINI_API_KEY en el archivo .env")

client = genai.Client(api_key=GEMINI_API_KEY)


def _cargar_perfil() -> str:
    with open(PERFIL_PATH, "r", encoding="utf-8") as f:
        return f.read()


class EvaluacionOferta(BaseModel):
    score: int = Field(
        ge=0,
        le=100,
        description="Compatibilidad de 0 a 100 con el perfil y reglas de Aurora",
    )
    decision: Literal["PRIORIDAD", "SECUNDARIO", "DESCARTAR"] = Field(
        description="PRIORIDAD (>=75), SECUNDARIO (65-74), DESCARTAR (<65 o incumple reglas)"
    )
    cv_recomendado: Literal["fullstack", "qa_datos", "funcional"] = Field(
        description="Versión de CV más adecuada según el foco del cargo"
    )
    modalidad_detectada: str = Field(
        description="Ej: Remoto, Híbrido Santiago, Presencial, No especificada"
    )
    puntos_a_favor: list[str] = Field(
        description="Máximo 3 razones concretas por las que encaja con Aurora"
    )
    alertas_rojas: list[str] = Field(
        description="Aspectos a vigilar (ej: pide Vue en vez de React, renta no indicada)"
    )


def evaluar_vacante(titulo: str, descripcion_html: str) -> EvaluacionOferta:
    perfil = _cargar_perfil()
    prompt = f"""
    Evalúa la compatibilidad de esta oferta laboral para Aurora González.

    PERFIL Y REGLAS ESTRICTAS DE AURORA:
    {perfil}

    OFERTA A EVALUAR:
    Título: {titulo}
    Descripción:
    {descripcion_html[:6000]}
    """

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=EvaluacionOferta,
            temperature=0.1,
        ),
    )
    return EvaluacionOferta.model_validate_json(response.text)


def _buscar_dato_fijo(pregunta: str) -> str | None:
    """Responde al instante si la pregunta pide un dato estándar configurado en settings."""
    q = pregunta.lower()
    if any(k in q for k in ["renta", "sueldo", "salario", "expectativa"]):
        return f"${DATOS_FIJOS_POSTULACION['renta_liquida_clp']} CLP líquidos"
    if "github" in q or "portafolio" in q or "repositorio" in q:
        return DATOS_FIJOS_POSTULACION["github"]
    if "inglés" in q or "ingles" in q or "english" in q:
        return DATOS_FIJOS_POSTULACION["nivel_ingles"]
    if "disponibilidad" in q or "incorporación" in q:
        return DATOS_FIJOS_POSTULACION["disponibilidad"]
    return None


def generar_respuesta_formulario(descripcion_oferta: str, pregunta: str) -> str:
    respuesta_fija = _buscar_dato_fijo(pregunta)
    if respuesta_fija:
        return respuesta_fija

    perfil = _cargar_perfil()
    prompt = f"""
    Redacta una respuesta de postulación laboral en primera persona para Aurora González.

    PERFIL REAL DE AURORA:
    {perfil}

    CONTEXTO DE LA OFERTA:
    {descripcion_oferta[:5000]}

    PREGUNTA DEL FORMULARIO:
    {pregunta}

    Reglas de redacción:
    - Responde en primera persona, de forma directa, profesional y honesta.
    - Conecta su experiencia real (proyectos como Ley Data, soymujersalvaje.com, apps en React/Supabase o automatización en Python) con lo que busca la empresa.
    - No inventes experiencia laboral que no esté en su perfil.
    - Extensión: 3 a 4 líneas máximo, salvo que la pregunta pida explícitamente una explicación técnica detallada.
    - Usa el mismo idioma en el que está escrita la pregunta.
    - Devuelve únicamente el texto de la respuesta, sin saludos ni encabezados.
    """

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(temperature=0.3),
    )
    return response.text.strip()