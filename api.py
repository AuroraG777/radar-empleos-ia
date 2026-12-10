import re
from fastapi import UploadFile, File, Form
from pypdf import PdfReader
import io
import os
import json
import httpx
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from google import genai
from google.genai import types
from supabase import create_client, Client

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_SECRET_KEY = os.getenv("SUPABASE_SECRET_KEY", "").strip()

supabase_admin: Client | None = (
    create_client(SUPABASE_URL, SUPABASE_SECRET_KEY)
    if SUPABASE_URL and SUPABASE_SECRET_KEY
    else None
)


import os as _os
_sb_url = _os.getenv("SUPABASE_URL") or _os.getenv("VITE_SUPABASE_URL")
_sb_key = _os.getenv("SUPABASE_SERVICE_ROLE_KEY") or _os.getenv("SUPABASE_KEY") or _os.getenv("VITE_SUPABASE_ANON_KEY")
supabase = create_client(_sb_url, _sb_key) if (_sb_url and _sb_key) else None

app = FastAPI(title="Radar Empleos Multiusuario API", version="3.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ValidarKeyRequest(BaseModel):
    gemini_api_key: str


class BuscarUsuarioRequest(BaseModel):
    user_id: str


@app.get("/api/estado")
def obtener_estado():
    return {"ok": True, "supabase_conectado": supabase_admin is not None}


@app.post("/api/validar-key")
def validar_gemini_key(req: ValidarKeyRequest):
    clave = req.gemini_api_key.strip()
    if len(clave) < 20:
        raise HTTPException(status_code=400, detail="La clave parece demasiado corta.")
    try:
        cliente = genai.Client(api_key=clave)
        cliente.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents="Responde solo OK.",
        )
        return {"valida": True}
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Clave inválida o sin cuota: {str(e)[:120]}",
        )


def buscar_en_getonbrd(limite_por_feed: int, headers: dict) -> list[dict]:
    resultados: list[dict] = []
    feeds = [
        "https://www.getonbrd.com/jobs/programming.rss",
        "https://www.getonbrd.com/jobs/sysadmin-devops-qa.rss",
        "https://www.getonbrd.com/jobs/data-science-analytics.rss",
        "https://www.getonbrd.com/jobs/innovation-agile.rss",
    ]
    for url_feed in feeds:
        try:
            resp = httpx.get(url_feed, headers=headers, timeout=12, follow_redirects=True)
            soup = BeautifulSoup(resp.text, "xml")
            for item in soup.find_all("item")[:limite_por_feed]:
                resultados.append(
                    {
                        "titulo": f"[Get on Board] {item.title.text.strip()}" if item.title else "Sin título",
                        "url": item.link.text.strip() if item.link else "",
                        "descripcion": BeautifulSoup(
                            item.description.text if item.description else "",
                            "html.parser",
                        ).get_text(" ", strip=True)[:3500],
                    }
                )
        except Exception:
            continue
    return resultados


def buscar_en_chiletrabajos(termino: str, limite: int, headers: dict) -> list[dict]:
    resultados: list[dict] = []
    url_busqueda = f"https://www.chiletrabajos.cl/encuentra-un-empleo?2={termino}"
    try:
        resp = httpx.get(url_busqueda, headers=headers, timeout=12, follow_redirects=True)
        soup = BeautifulSoup(resp.text, "html.parser")
        for link in soup.select("h2.title a")[:limite]:
            href = link.get("href", "")
            if not href.startswith("http"):
                href = f"https://www.chiletrabajos.cl{href}"
            titulo = link.get_text(strip=True)
            try:
                detalle = httpx.get(href, headers=headers, timeout=10, follow_redirects=True)
                s_det = BeautifulSoup(detalle.text, "html.parser")
                desc = s_det.get_text(" ", strip=True)[:3500]
            except Exception:
                desc = titulo
            resultados.append(
                {
                    "titulo": f"[Chiletrabajos] {titulo}",
                    "url": href,
                    "descripcion": desc,
                }
            )
    except Exception:
        pass
    return resultados


def buscar_en_trabajando(termino: str, limite: int, headers: dict) -> list[dict]:
    resultados: list[dict] = []
    url = f"https://www.trabajando.cl/trabajo-empleo/{termino}"
    try:
        resp = httpx.get(url, headers=headers, timeout=12, follow_redirects=True)
        soup = BeautifulSoup(resp.text, "html.parser")
        for a in soup.select("a[href*='/empleo/']")[:limite]:
            href = a.get("href", "")
            if not href.startswith("http"):
                href = f"https://www.trabajando.cl{href}"
            titulo = a.get_text(" ", strip=True)
            if len(titulo) < 6:
                continue
            resultados.append(
                {
                    "titulo": f"[Trabajando.cl] {titulo[:110]}",
                    "url": href,
                    "descripcion": titulo,
                }
            )
    except Exception:
        pass
    return resultados


def buscar_en_firstjob(termino: str, limite: int, headers: dict) -> list[dict]:
    resultados: list[dict] = []
    url = f"https://firstjob.me/ofertas?q={termino}"
    try:
        resp = httpx.get(url, headers=headers, timeout=12, follow_redirects=True)
        soup = BeautifulSoup(resp.text, "html.parser")
        for a in soup.select("a[href*='/oferta/']")[:limite]:
            href = a.get("href", "")
            if not href.startswith("http"):
                href = f"https://firstjob.me{href}"
            titulo = a.get_text(" ", strip=True)
            if len(titulo) < 6:
                continue
            resultados.append(
                {
                    "titulo": f"[FirstJob] {titulo[:110]}",
                    "url": href,
                    "descripcion": titulo,
                }
            )
    except Exception:
        pass
    return resultados


def buscar_en_remotive(limite: int) -> list[dict]:
    resultados: list[dict] = []
    try:
        resp = httpx.get(
            "https://remotive.com/api/remote-jobs?category=software-dev&limit=10",
            timeout=12,
        )
        data = resp.json()
        for job in data.get("jobs", [])[:limite]:
            desc = BeautifulSoup(job.get("description", ""), "html.parser").get_text(" ", strip=True)[:3500]
            resultados.append(
                {
                    "titulo": f"[Remotive] {job.get('title')} - {job.get('company_name')}",
                    "url": job.get("url", ""),
                    "descripcion": f"Ubicación: {job.get('candidate_required_location')}. {desc}",
                }
            )
    except Exception:
        pass
    return resultados


def obtener_vacantes_por_rubro(rubro: str, limite: int = 25) -> list[dict]:
    vacantes: list[dict] = []
    headers = {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"
    }

    if rubro == "ti":
        vacantes.extend(buscar_en_getonbrd(limite_por_feed=4, headers=headers))
        vacantes.extend(buscar_en_remotive(limite=5))
        vacantes.extend(buscar_en_firstjob("desarrollador", limite=5, headers=headers))
        for kw in ["desarrollador+junior", "qa", "analista+programador"]:
            vacantes.extend(buscar_en_chiletrabajos(kw, limite=4, headers=headers))
        vacantes.extend(buscar_en_trabajando("desarrollador", limite=5, headers=headers))
    elif rubro == "contabilidad":
        for kw in ["contabilidad", "contador+auditor", "analista+contable"]:
            vacantes.extend(buscar_en_chiletrabajos(kw, limite=6, headers=headers))
        vacantes.extend(buscar_en_trabajando("contabilidad", limite=6, headers=headers))
        vacantes.extend(buscar_en_firstjob("contabilidad", limite=5, headers=headers))
    else:
        vacantes.extend(buscar_en_chiletrabajos("administrativo", limite=8, headers=headers))
        vacantes.extend(buscar_en_trabajando("administracion", limite=6, headers=headers))
        vacantes.extend(buscar_en_firstjob("administracion", limite=5, headers=headers))

    unicas: dict[str, dict] = {}
    for v in vacantes:
        if v.get("url") and v["url"] not in unicas:
            unicas[v["url"]] = v
    return list(unicas.values())[:limite]


def evaluar_con_gemini_usuario(api_key: str, perfil: dict, vacante: dict) -> dict | None:
    cliente = genai.Client(api_key=api_key)
    prompt = f"""
Evalúa si esta oferta laboral encaja con el perfil del candidato.
Responde ÚNICAMENTE con un JSON válido con estas claves exactas:
- "score": entero de 0 a 100
- "decision": "PRIORIDAD" (si score >= 75), "SECUNDARIO" (si score 50-74) o "DESCARTAR" (si < 50)
- "cv_recomendado": "fullstack" | "qa_datos" | "funcional" | "principal"
- "modalidad": string corto (ej. "Remoto", "Híbrido Santiago", "Presencial")
- "pros": lista de máximo 3 strings cortos con puntos a favor
- "alertas": lista de máximo 2 strings cortos con riesgos o requisitos faltantes

PERFIL DEL CANDIDATO (Rubro: {perfil.get('rubro')}):
{perfil.get('perfil_texto')}
Renta líquida esperada: {perfil.get('renta_liquida_clp') or 'No especificada'}

OFERTA:
Título: {vacante['titulo']}
Descripción: {vacante['descripcion']}
"""
    try:
        resp = cliente.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.2,
            ),
        )
        return json.loads(resp.text)
    except Exception as e:
        print(f"Error Gemini evaluando {vacante['titulo']}: {e}")
        return None


@app.post("/api/buscar-usuario")
def buscar_para_usuario(req: BuscarUsuarioRequest):
    if not supabase_admin:
        raise HTTPException(status_code=500, detail="Falta configurar SUPABASE_SECRET_KEY en .env")

    perfil_res = (
        supabase_admin.table("perfiles_usuario")
        .select("*")
        .eq("user_id", req.user_id)
        .maybe_single()
        .execute()
    )
    perfil = perfil_res.data
    if not perfil or not perfil.get("gemini_api_key"):
        raise HTTPException(status_code=400, detail="Perfil incompleto o sin API key de Gemini")

    existentes_res = (
        supabase_admin.table("ofertas_usuario")
        .select("url")
        .eq("user_id", req.user_id)
        .execute()
    )
    urls_vistas = {row["url"] for row in (existentes_res.data or [])}

    vacantes = obtener_vacantes_por_rubro(perfil.get("rubro", "ti"), limite=25)
    nuevas_guardadas = 0
    analizadas = 0

    for vac in vacantes:
        if vac["url"] in urls_vistas:
            continue
        analizadas += 1
        evaluacion = evaluar_con_gemini_usuario(perfil["gemini_api_key"], perfil, vac)
        if not evaluacion or evaluacion.get("score", 0) < 50:
            continue

        fila = {
            "user_id": req.user_id,
            "titulo": vac["titulo"],
            "url": vac["url"],
            "score": int(evaluacion.get("score", 55)),
            "decision": evaluacion.get("decision", "SECUNDARIO"),
            "cv_recomendado": evaluacion.get("cv_recomendado", "principal"),
            "modalidad": evaluacion.get("modalidad", "No especificada"),
            "pros": evaluacion.get("pros", []),
            "alertas": evaluacion.get("alertas", []),
            "postulada": False,
        }
        supabase_admin.table("ofertas_usuario").upsert(
            fila, on_conflict="user_id,url"
        ).execute()
        nuevas_guardadas += 1

    print(f"Búsqueda multi-portal: {analizadas} analizadas, {nuevas_guardadas} guardadas.")
    return {
        "ok": True,
        "analizadas": analizadas,
        "nuevas_encontradas": nuevas_guardadas,
    }


class AdaptarCVRequest(BaseModel):
    user_id: str
    oferta_titulo: str
    oferta_empresa: str = ""
    oferta_descripcion: str = ""
    oferta_modalidad: str = ""
    puntos_favor: list[str] = []
    alertas: list[str] = []

@app.post("/api/adaptar-cv")
async def adaptar_cv(req: AdaptarCVRequest):
    if not supabase_admin:
        raise HTTPException(status_code=500, detail="Supabase no configurado")

    perfil_res = supabase_admin.table("perfiles_usuario").select("*").eq("user_id", req.user_id).single().execute()
    perfil = perfil_res.data
    if not perfil:
        raise HTTPException(status_code=404, detail="Perfil de usuario no encontrado")

    api_key = (perfil.get("gemini_api_key") or "").strip()
    if not api_key:
        raise HTTPException(status_code=400, detail="Falta configurar tu API Key de Gemini en Mi Perfil")

    cv_base = (perfil.get("perfil_texto") or "").strip()
    resumen_perfil = (perfil.get("perfil_texto") or "").strip()
    cvs_disp = (perfil.get("cvs_disponibles") or "").strip()
    rubro = (perfil.get("rubro") or "General").strip()

    if not cv_base and not resumen_perfil:
        raise HTTPException(status_code=400, detail="Pega primero el texto de tu CV base en Mi Perfil / API Key")

    client = genai.Client(api_key=api_key)
    prompt = f"""Eres un especialista senior en reclutamiento y redacción de CVs ATS para Chile y Latinoamérica (rubro: {rubro}).
Adapta el CV base del candidato específicamente para esta oferta laboral, usando EXCLUSIVAMENTE hechos reales presentes en su CV base o perfil (nunca inventes experiencia ni certificaciones).

DATOS DEL CANDIDATO:
- Nombre: {perfil.get("nombre_completo", "")}
- CVs registrados: {cvs_disp or "No especificados"}
- Resumen de perfil: {resumen_perfil}
- Texto completo del CV base:
{cv_base}

OFERTA OBJETIVO:
- Cargo: {req.oferta_titulo}
- Empresa: {req.oferta_empresa}
- Modalidad: {req.oferta_modalidad}
- Descripción / Contexto: {req.oferta_descripcion}
- Puntos a favor detectados: {", ".join(req.puntos_favor)}
- Alertas a mitigar: {", ".join(req.alertas)}

INSTRUCCIONES DE FORMATO:
Responde en JSON estricto con esta estructura exacta (en el idioma de la oferta, español por defecto):
{{
  "cv_archivo_sugerido": "nombre del archivo de la lista del candidato más adecuado",
  "resumen_profesional": "Párrafo de 3-4 líneas adaptado al cargo, integrando comunicación, autonomía y foco en detalle dentro de los logros técnicos/funcionales (sin listas separadas de habilidades blandas)",
  "bullets_experiencia": [
    "Bullet 1 cuantificado y alineado a las palabras clave de la oferta",
    "Bullet 2",
    "Bullet 3",
    "Bullet 4"
  ],
  "habilidades_clave": ["Skill 1", "Skill 2", "Skill 3", "Skill 4", "Skill 5", "Skill 6"],
  "respuestas_postulacion": [
    {{
      "pregunta": "¿Por qué te interesa este cargo y qué valor aportas?",
      "respuesta": "Respuesta directa, profesional y concisa de 3-4 líneas lista para copiar y pegar"
    }},
    {{
      "pregunta": "Cuéntanos sobre tu experiencia relevante para este rol",
      "respuesta": "Respuesta concreta conectando los proyectos o experiencia real del candidato con lo que pide la oferta"
    }}
  ]
}}"""

    try:
        resp = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt,
            config={"response_mime_type": "application/json"}
        )
        import json
        return json.loads(resp.text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generando adaptación con Gemini: {str(e)}")

@app.post("/api/subir-cvs")
async def subir_cvs(
    user_id: str = Form(...),
    email: str = Form(""),
    archivos: list[UploadFile] = File(...)
):
    try:
        if not supabase_admin:
            raise HTTPException(status_code=500, detail="Supabase no configurado en Render")

        perfil_res = supabase_admin.table("perfiles_usuario").select("*").eq("user_id", user_id).limit(1).execute()
        filas = getattr(perfil_res, "data", None) or []
        perfil_actual = filas[0] if filas else {}
        cvs_contenido = dict(perfil_actual.get("cvs_contenido") or {})

        subidos = []
        for archivo in archivos:
            if not archivo.filename or not archivo.filename.lower().endswith(".pdf"):
                continue
            contenido_bytes = await archivo.read()
            reader = PdfReader(io.BytesIO(contenido_bytes))
            texto_paginas = [page.extract_text() or "" for page in reader.pages]
            texto_limpio = "\n".join(texto_paginas).strip()

            nombre_archivo = archivo.filename.strip()
            cvs_contenido[nombre_archivo] = texto_limpio
            subidos.append(nombre_archivo)

            # Normalizar nombre solo para la ruta de Storage (sin tildes, em-dash ni &)
            nombre_seguro = re.sub(r'[^a-zA-Z0-9._-]', '_', nombre_archivo)
            try:
                supabase_admin.storage.from_("cvs").upload(
                    path=f"{user_id}/{nombre_seguro}",
                    file=contenido_bytes,
                    file_options={"content-type": "application/pdf", "upsert": "true"}
                )
            except Exception:
                pass

        if not subidos:
            raise HTTPException(status_code=400, detail="Selecciona al menos un archivo .pdf válido")

        lista_nombres = ", ".join(cvs_contenido.keys())
        texto_combinado = "\n\n---\n\n".join(
            [f"=== CV: {nombre} ===\n{txt}" for nombre, txt in cvs_contenido.items()]
        )

        datos_cv = {
            "cvs_disponibles": lista_nombres,
            "cvs_contenido": cvs_contenido,
            "perfil_texto": texto_combinado[:18000]
        }
        if perfil_actual:
            supabase_admin.table("perfiles_usuario").update(datos_cv).eq("user_id", user_id).execute()
        else:
            correo_usuario = email.strip()
            if not correo_usuario:
                try:
                    u_info = supabase_admin.auth.admin.get_user_by_id(user_id)
                    correo_usuario = getattr(getattr(u_info, "user", None), "email", "") or f"{user_id}@usuario.local"
                except Exception:
                    correo_usuario = f"{user_id}@usuario.local"
            datos_cv["user_id"] = user_id
            datos_cv["correo electrónico"] = correo_usuario
            supabase_admin.table("perfiles_usuario").insert(datos_cv).execute()

        return {
            "ok": True,
            "archivos": list(cvs_contenido.keys()),
            "mensaje": f"Se procesaron {len(subidos)} PDF(s) correctamente"
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Detalle backend: {type(e).__name__}: {str(e)}")

