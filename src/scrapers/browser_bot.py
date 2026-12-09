import random
import time
from playwright.sync_api import sync_playwright, Page
from src.config.settings import (
    SESION_NAVEGADOR_DIR,
    RUTAS_CVS,
    DATOS_FIJOS_POSTULACION,
)
from src.services.gemini_service import generar_respuesta_formulario
from src.utils.storage import registrar_postulacion_csv


def _pausa_humana(min_s: float = 0.6, max_s: float = 1.5):
    time.sleep(random.uniform(min_s, max_s))


def _obtener_etiqueta_campo(page: Page, locator, fallback: str) -> str:
    """Busca el texto descriptivo asociado a un campo de formulario."""
    try:
        campo_id = locator.get_attribute("id")
        if campo_id:
            label = page.locator(f"label[for='{campo_id}']")
            if label.count() > 0:
                texto = label.first.inner_text().strip()
                if texto:
                    return texto

        # Buscar contenedor padre cercano con texto de pregunta
        padre = locator.locator("xpath=ancestor::div[1]")
        if padre.count() > 0:
            texto_padre = padre.first.inner_text().strip().split("\n")[0]
            if 3 < len(texto_padre) < 250:
                return texto_padre

        placeholder = locator.get_attribute("placeholder")
        if placeholder:
            return placeholder.strip()
    except Exception:
        pass
    return fallback


def _rellenar_inputs_basicos(page: Page):
    """Completa campos estándar de nombre, correo, teléfono y enlaces."""
    inputs = page.locator(
        "input[type='text']:visible, input[type='email']:visible, input[type='tel']:visible, input[type='url']:visible"
    )
    total = inputs.count()

    for i in range(total):
        campo = inputs.nth(i)
        try:
            # Si ya viene pre-rellenado por la sesión del portal, no lo pisamos
            if campo.input_value().strip():
                continue

            tipo = (campo.get_attribute("type") or "text").lower()
            etiqueta = _obtener_etiqueta_campo(page, campo, "").lower()
            nombre_attr = (campo.get_attribute("name") or "").lower()
            pista = f"{tipo} {etiqueta} {nombre_attr}"

            valor = None
            if tipo == "email" or "correo" in pista or "email" in pista:
                valor = DATOS_FIJOS_POSTULACION["correo"]
            elif tipo == "tel" or any(k in pista for k in ["teléfono", "telefono", "celular", "phone", "móvil"]):
                valor = DATOS_FIJOS_POSTULACION["telefono"]
            elif "github" in pista or "portafolio" in pista or "portfolio" in pista:
                valor = DATOS_FIJOS_POSTULACION["github"]
            elif "linkedin" in pista and DATOS_FIJOS_POSTULACION["linkedin"]:
                valor = DATOS_FIJOS_POSTULACION["linkedin"]
            elif any(k in pista for k in ["nombre", "name"]) and "empresa" not in pista:
                valor = DATOS_FIJOS_POSTULACION["nombre"]
            elif any(k in pista for k in ["ciudad", "city", "ubicación", "location"]):
                valor = DATOS_FIJOS_POSTULACION["ciudad"]
            elif any(k in pista for k in ["renta", "sueldo", "salario", "salary"]):
                valor = DATOS_FIJOS_POSTULACION["renta_liquida_clp"]

            if valor:
                campo.fill(valor)
                _pausa_humana(0.3, 0.7)
        except Exception:
            continue


def abrir_asistente_postulacion(
    url_oferta: str,
    titulo_oferta: str = "Oferta laboral",
    tipo_cv: str = "fullstack",
    score: int = 0,
) -> dict:
    """
    Abre Chromium con sesión persistente en la URL de la oferta,
    rellena los campos detectados con Gemini y espera a que el usuario envíe.
    """
    SESION_NAVEGADOR_DIR.mkdir(parents=True, exist_ok=True)
    ruta_cv = RUTAS_CVS.get(tipo_cv, RUTAS_CVS["fullstack"])
    respuestas_generadas: dict[str, str] = {}

    print(f"\n[Bot Playwright] Abriendo: {titulo_oferta}")
    print(f"[Bot Playwright] CV seleccionado: {ruta_cv.name}")

    with sync_playwright() as p:
        browser = p.chromium.launch_persistent_context(
            user_data_dir=str(SESION_NAVEGADOR_DIR),
            headless=False,
            slow_mo=250,
            viewport={"width": 1280, "height": 850},
        )
        page = browser.pages[0] if browser.pages else browser.new_page()
        page.goto(url_oferta, wait_until="domcontentloaded")
        _pausa_humana(1.5, 2.5)

        # Intentar hacer clic automático en botón de "Postular" / "Apply" si existe en la vista inicial
        for texto_btn in ["Postular", "Postularme", "Apply now", "Apply"]:
            btn = page.get_by_role("button", name=texto_btn)
            link_btn = page.get_by_role("link", name=texto_btn)
            if btn.count() > 0 and btn.first.is_visible():
                btn.first.click()
                _pausa_humana(1.0, 2.0)
                break
            if link_btn.count() > 0 and link_btn.first.is_visible():
                link_btn.first.click()
                _pausa_humana(1.0, 2.0)
                break

        texto_oferta = page.inner_text("body")[:6000]

        # 1. Rellenar inputs básicos (correo, teléfono, GitHub, renta)
        _rellenar_inputs_basicos(page)

        # 2. Rellenar preguntas abiertas (textarea) con Gemini
        textareas = page.locator("textarea:visible")
        total_ta = textareas.count()
        print(f"[Bot Playwright] Preguntas abiertas detectadas: {total_ta}")

        for i in range(total_ta):
            campo = textareas.nth(i)
            pregunta = _obtener_etiqueta_campo(page, campo, f"Pregunta abierta #{i + 1}")
            print(f"  -> Generando respuesta para: {pregunta[:70]}...")
            try:
                respuesta = generar_respuesta_formulario(texto_oferta, pregunta)
                campo.fill(respuesta)
                respuestas_generadas[pregunta] = respuesta
                _pausa_humana(0.8, 1.6)
            except Exception as e:
                print(f"  [Error rellenando campo] {e}")

        # 3. Adjuntar CV en PDF si el archivo existe
        input_file = page.locator("input[type='file']")
        if input_file.count() > 0:
            if ruta_cv.exists():
                input_file.first.set_input_files(str(ruta_cv))
                print(f"[Bot Playwright] PDF adjuntado: {ruta_cv.name}")
            else:
                print(
                    f"[Aviso] No se encontró {ruta_cv}. "
                    "Guarda tus PDFs en data/cvs/ o adjúntalo manualmente en el navegador."
                )

        # Registrar en postulaciones.csv
        registrar_postulacion_csv(
            titulo=titulo_oferta,
            url=url_oferta,
            cv_usado=ruta_cv.name,
            score=score,
            respuestas=respuestas_generadas,
        )

        print(
            "\n[Bot Playwright] Formulario preparado. Revisa los datos en la ventana de Chromium "
            "y haz clic en Enviar. El navegador permanecerá abierto hasta que lo cierres."
        )

        # Esperar a que cierres la ventana del navegador manualmente
        try:
            page.wait_for_event("close", timeout=0)
        except Exception:
            pass
        finally:
            browser.close()

    return {
        "estado": "completado",
        "cv_usado": ruta_cv.name,
        "preguntas_respondidas": len(respuestas_generadas),
    }