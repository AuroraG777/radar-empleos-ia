import time
import re
from datetime import datetime
import requests
from bs4 import BeautifulSoup
from src.config.settings import (
    SCORE_MINIMO_GUARDAR,
    SCORE_MINIMO_ALERTA_MAIL,
)
from src.services.gemini_service import evaluar_vacante
from src.services.mail_service import enviar_alerta_ofertas
from src.utils.storage import (
    cargar_urls_vistas,
    guardar_urls_vistas,
    cargar_ofertas_filtradas,
    guardar_ofertas_filtradas,
)



CATEGORIAS_GETONBRD = [
    "programming",
    "sysadmin-devops-qa",
    "data-science-analytics",
    "innovation-agile",
]

PATRON_DESCARTE_TITULO = re.compile(
    r"\b(senior|sr|semi\s*senior|ssr|tech\s*lead|lead|staff|principal|architect|arquitecto|gerente|manager|director|head\s*of)\b",
    re.IGNORECASE,
)


def _es_descartable_por_titulo(titulo: str) -> bool:
    return bool(PATRON_DESCARTE_TITULO.search(titulo))

def _limpiar_html(html_crudo: str) -> str:
    if not html_crudo:
        return ""
    soup = BeautifulSoup(html_crudo, "html.parser")
    return soup.get_text(separator="\n", strip=True)


def _obtener_ofertas_categoria(categoria: str, limite: int = 15) -> list[dict]:
    """Consulta la API pública JSON de Get on Board para una categoría."""
    url_api = f"https://www.getonbrd.com/api/v0/categories/{categoria}/jobs?per_page={limite}&page=1"
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
        ),
        "Accept": "application/json",
    }
    resp = requests.get(url_api, headers=headers, timeout=15)
    resp.raise_for_status()
    data = resp.json().get("data", [])

    ofertas = []
    for item in data:
        attrs = item.get("attributes", {})
        links = item.get("links", {})
        titulo = attrs.get("title", "Sin título")
        url_publica = links.get("public_url") or f"https://www.getonbrd.com/jobs/{item.get('id')}"

        # Construir descripción completa combinando funciones, requisitos y modalidad
        partes_desc = [
            f"Cargo: {titulo}",
            f"Modalidad remota: {'Sí' if attrs.get('remote') else 'No / Híbrido / Presencial'}",
            f"País/Ubicación: {', '.join(attrs.get('countries', []))}",
            f"Seniority: {attrs.get('seniority', {}).get('data', {}).get('attributes', {}).get('name', 'No especificado')}",
            "Descripción:",
            _limpiar_html(attrs.get("description", "")),
            "Funciones:",
            _limpiar_html(attrs.get("functions", "")),
            "Requisitos:",
            _limpiar_html(attrs.get("requirements", "")),
        ]
        ofertas.append(
            {
                "titulo": titulo,
                "url": url_publica,
                "descripcion": "\n".join(partes_desc),
            }
        )
    return ofertas


def ejecutar_busqueda_rss(limite_por_feed: int = 15) -> list[dict]:
    """Recorre las categorías de Get on Board, evalúa ofertas no vistas y envía alertas."""
    urls_vistas = cargar_urls_vistas()
    ofertas_existentes = cargar_ofertas_filtradas()
    urls_existentes = {o["url"] for o in ofertas_existentes}

    nuevas_compatibles = []
    evaluadas_en_sesion = 0

    for categoria in CATEGORIAS_GETONBRD:
        print(f"\nConsultando categoría Get on Board: {categoria}")
        try:
            ofertas = _obtener_ofertas_categoria(categoria, limite=limite_por_feed)
        except Exception as e:
            print(f"  [Error consultando {categoria}] {e}")
            continue

        print(f"  Ofertas obtenidas: {len(ofertas)}")

        for oferta in ofertas:
            url = oferta["url"]
            titulo = oferta["titulo"]

            if url in urls_vistas:
                continue

            urls_vistas.add(url)

            if _es_descartable_por_titulo(titulo):
                print(f"  [Omitida por título Senior/Lead] {titulo}")
                continue

            print(f"  [Evaluando con Gemini] {titulo}...")
            try:
                evaluacion = evaluar_vacante(titulo, oferta["descripcion"])
                evaluadas_en_sesion += 1
            except Exception as e:
                print(f"  [Error evaluando oferta] {titulo}: {e}")
                continue

            print(
                f"    -> Score: {evaluacion.score}/100 | "
                f"Decisión: {evaluacion.decision} | CV: {evaluacion.cv_recomendado}"
            )

            if evaluacion.decision != "DESCARTAR" and evaluacion.score >= SCORE_MINIMO_GUARDAR:
                registro = {
                    "fecha_deteccion": datetime.now().strftime("%Y-%m-%d %H:%M"),
                    "titulo": titulo,
                    "url": url,
                    "score": evaluacion.score,
                    "decision": evaluacion.decision,
                    "cv": evaluacion.cv_recomendado,
                    "modalidad": evaluacion.modalidad_detectada,
                    "pros": evaluacion.puntos_a_favor,
                    "alertas": evaluacion.alertas_rojas,
                    "postulada": False,
                }
                nuevas_compatibles.append(registro)

                if url not in urls_existentes:
                    ofertas_existentes.append(registro)
                    urls_existentes.add(url)

            time.sleep(1.5)

    guardar_urls_vistas(urls_vistas)

    ofertas_existentes.sort(key=lambda x: x["score"], reverse=True)
    guardar_ofertas_filtradas(ofertas_existentes)

    destacadas_nuevas = [
        o for o in nuevas_compatibles if o["score"] >= SCORE_MINIMO_ALERTA_MAIL
    ]
    if destacadas_nuevas:
        enviar_alerta_ofertas(destacadas_nuevas)

    print(
        f"\nResumen: {evaluadas_en_sesion} ofertas evaluadas | "
        f"{len(nuevas_compatibles)} compatibles nuevas | "
        f"{len(destacadas_nuevas)} enviadas por correo."
    )
    return nuevas_compatibles