import csv
import json
from datetime import datetime
from pathlib import Path
from src.config.settings import (
    HISTORIAL_DIR,
    VISTAS_JSON,
    OFERTAS_FILTRADAS_JSON,
    POSTULACIONES_CSV,
)


def _asegurar_directorio():
    HISTORIAL_DIR.mkdir(parents=True, exist_ok=True)


def cargar_urls_vistas() -> set[str]:
    _asegurar_directorio()
    if VISTAS_JSON.exists():
        with open(VISTAS_JSON, "r", encoding="utf-8") as f:
            return set(json.load(f))
    return set()


def guardar_urls_vistas(urls: set[str]):
    _asegurar_directorio()
    with open(VISTAS_JSON, "w", encoding="utf-8") as f:
        json.dump(sorted(list(urls)), f, ensure_ascii=False, indent=2)


def cargar_ofertas_filtradas() -> list[dict]:
    _asegurar_directorio()
    if OFERTAS_FILTRADAS_JSON.exists():
        with open(OFERTAS_FILTRADAS_JSON, "r", encoding="utf-8") as f:
            return json.load(f)
    return []


def guardar_ofertas_filtradas(ofertas: list[dict]):
    _asegurar_directorio()
    with open(OFERTAS_FILTRADAS_JSON, "w", encoding="utf-8") as f:
        json.dump(ofertas, f, ensure_ascii=False, indent=2)


def registrar_postulacion_csv(
    titulo: str,
    url: str,
    cv_usado: str,
    score: int,
    respuestas: dict[str, str],
):
    _asegurar_directorio()
    archivo_nuevo = not POSTULACIONES_CSV.exists()

    with open(POSTULACIONES_CSV, "a", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        if archivo_nuevo:
            writer.writerow(
                ["Fecha", "Cargo", "URL", "Score", "CV Usado", "Respuestas Generadas"]
            )
        writer.writerow(
            [
                datetime.now().strftime("%Y-%m-%d %H:%M"),
                titulo,
                url,
                score,
                cv_usado,
                json.dumps(respuestas, ensure_ascii=False),
            ]
        )