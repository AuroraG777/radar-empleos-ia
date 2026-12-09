import os
from pathlib import Path
from dotenv import load_dotenv

# Rutas base del proyecto
BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")

DATA_DIR = BASE_DIR / "data"
CVS_DIR = DATA_DIR / "cvs"
HISTORIAL_DIR = DATA_DIR / "historial"
PERFIL_PATH = Path(__file__).resolve().parent / "perfil.txt"
SESION_NAVEGADOR_DIR = BASE_DIR / "sesion_navegador"

# Archivos de historial
VISTAS_JSON = HISTORIAL_DIR / "vistas.json"
OFERTAS_FILTRADAS_JSON = HISTORIAL_DIR / "ofertas_filtradas.json"
POSTULACIONES_CSV = HISTORIAL_DIR / "postulaciones.csv"

# Configuración de Gemini API
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = "gemini-3.5-flash-lite"

# Configuración de correo
GMAIL_USER = os.getenv("GMAIL_USER", "")
GMAIL_APP_PASSWORD = os.getenv("GMAIL_APP_PASSWORD", "")
GMAIL_DESTINO = os.getenv("GMAIL_DESTINO", GMAIL_USER)

# Mapeo de tus 3 versiones de CV en PDF
RUTAS_CVS = {
    "fullstack": CVS_DIR / "fullstack.pdf",
    "qa_datos": CVS_DIR / "qa_datos.pdf",
    "funcional": CVS_DIR / "funcional.pdf",
}

# Feeds RSS iniciales (Get on Board)
RSS_FEEDS = [
    "https://www.getonbrd.com/jobs/programming.rss",
    "https://www.getonbrd.com/jobs/qa-testing.rss",
    "https://www.getonbrd.com/jobs/data-science-analytics.rss",
]

# Umbrales de evaluación (0 a 100)
SCORE_MINIMO_GUARDAR = 65
SCORE_MINIMO_ALERTA_MAIL = 75

# Datos fijos para formularios
DATOS_FIJOS_POSTULACION = {
    "nombre": "Aurora Alejandra González Canales",
    "correo": "aurora.gc1994@gmail.com",
    "telefono": "+56982571841",
    "ciudad": "Santiago, Chile",
    "github": "https://github.com/AuroraG777",
    "linkedin": "",
    "renta_liquida_clp": "1100000",
    "nivel_ingles": "Avanzado / Fluido",
    "disponibilidad": "Inmediata",
}