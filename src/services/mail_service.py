import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from src.config.settings import GMAIL_USER, GMAIL_APP_PASSWORD, GMAIL_DESTINO


def enviar_alerta_ofertas(ofertas_destacadas: list[dict]) -> bool:
    """Envía un correo HTML con las ofertas que superaron el umbral de alerta."""
    if not ofertas_destacadas:
        return False

    if not GMAIL_USER or not GMAIL_APP_PASSWORD:
        print("Aviso: Credenciales de Gmail no configuradas. Se omite el envío de correo.")
        return False

    items_html = []
    for op in ofertas_destacadas:
        pros = "".join(f"<li>{p}</li>" for p in op.get("pros", []))
        alertas_lista = op.get("alertas", [])
        alertas = (
            ", ".join(alertas_lista)
            if alertas_lista
            else "Sin alertas relevantes"
        )

        items_html.append(
            f"""
            <div style="border: 1px solid #e0e0e0; border-radius: 8px; padding: 14px; margin-bottom: 14px; font-family: Arial, sans-serif;">
                <div style="font-size: 16px; font-weight: bold; margin-bottom: 6px;">
                    <span style="background: #1a73e8; color: white; padding: 2px 8px; border-radius: 4px; font-size: 13px;">
                        {op['score']}/100
                    </span>
                    &nbsp;<a href="{op['url']}" style="color: #1a73e8; text-decoration: none;">{op['titulo']}</a>
                </div>
                <div style="font-size: 13px; color: #444; margin-bottom: 8px;">
                    <strong>Modalidad:</strong> {op['modalidad']} &nbsp;|&nbsp;
                    <strong>CV sugerido:</strong> <code>{op['cv']}.pdf</code>
                </div>
                <div style="font-size: 13px; color: #222;">
                    <strong>Puntos a favor:</strong>
                    <ul style="margin: 4px 0 8px 18px; padding: 0;">{pros}</ul>
                </div>
                <div style="font-size: 12px; color: #b00020;">
                    <strong>Alertas:</strong> {alertas}
                </div>
            </div>
            """
        )

    cuerpo_html = f"""
    <html>
      <body style="font-family: Arial, sans-serif; color: #202124; max-width: 640px;">
        <h2 style="margin-bottom: 4px;">Nuevas ofertas compatibles detectadas</h2>
        <p style="color: #5f6368; font-size: 13px; margin-top: 0;">
            Se encontraron {len(ofertas_destacadas)} vacante(s) con compatibilidad alta para tu perfil.
        </p>
        {''.join(items_html)}
      </body>
    </html>
    """

    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"Radar Empleos: {len(ofertas_destacadas)} oferta(s) nueva(s) compatible(s)"
    msg["From"] = GMAIL_USER
    msg["To"] = GMAIL_DESTINO
    msg.attach(MIMEText(cuerpo_html, "html"))

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
            server.login(GMAIL_USER, GMAIL_APP_PASSWORD)
            server.sendmail(GMAIL_USER, GMAIL_DESTINO, msg.as_string())
        print(f"Correo enviado correctamente a {GMAIL_DESTINO}.")
        return True
    except Exception as e:
        print(f"Error al enviar correo: {e}")
        return False