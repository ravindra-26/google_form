import logging
import smtplib
from email.message import EmailMessage
from typing import Tuple

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def send_password_reset_email(to_email: str, username: str, reset_url: str) -> Tuple[bool, str]:
    """Send a password reset email via SMTP, or log in development when SMTP is disabled."""
    settings = get_settings()

    subject = f"{settings.CONSULTANCY_NAME} — Password Reset Request"
    text_body = (
        f"Hello {username},\n\n"
        f"We received a request to reset your admin password for {settings.CONSULTANCY_NAME}.\n"
        f"Use the single-use link below within {settings.PASSWORD_RESET_EXPIRE_MINUTES} minutes:\n\n"
        f"{reset_url}\n\n"
        f"If you did not request this password reset, you can safely ignore this email.\n"
    )
    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h2 style="color: #1e3a8a; margin-top: 0;">Password Reset Request</h2>
      <p>Hello <strong>{username}</strong>,</p>
      <p>We received a request to reset your administrator password for <strong>{settings.CONSULTANCY_NAME}</strong>.</p>
      <p style="margin: 24px 0;">
        <a href="{reset_url}" style="background: #1d4ed8; color: #ffffff; padding: 12px 22px; text-decoration: none; border-radius: 8px; font-weight: bold;">
          Reset Your Password
        </a>
      </p>
      <p style="color: #475569; font-size: 13px;">
        This link expires in {settings.PASSWORD_RESET_EXPIRE_MINUTES} minutes and can only be used once.
      </p>
      <p style="color: #64748b; font-size: 12px;">
        If you did not request this reset, you can safely ignore this email.
      </p>
    </div>
    """

    if not settings.SMTP_ENABLED or not settings.SMTP_HOST.strip():
        logger.info(
            "SMTP is disabled; password reset link for %s (%s): %s",
            username,
            to_email,
            reset_url,
        )
        return False, "SMTP is disabled; reset link logged on server."

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = to_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USERNAME and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True, "Password reset email sent."
    except Exception as exc:
        logger.exception("Failed to send password reset email to %s", to_email)
        return False, f"Failed to send email: {str(exc)}"
