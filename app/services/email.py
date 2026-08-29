import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

from app.config.config import settings
import logging

logger = logging.getLogger(__name__)

def send_invitation_email(to_email: str, org_name: str, token: str) -> None:
    """
    Sends an onboarding invitation email containing a secure link.
    If SMTP credentials are not configured, it logs and prints details for local development.
    """
    invite_link = f"{settings.FRONTEND_URL}/setup?token={token}"
    subject = f"Invitation to join {org_name} on FocusGuard AI"
    
    html_content = f"""
    <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
            <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 5px;">
                <h2 style="color: #2F4F4F;">Welcome to FocusGuard AI!</h2>
                <p>Hello,</p>
                <p>You have been invited to join <strong>{org_name}</strong> as an employee on the FocusGuard AI platform.</p>
                <p>Please click the button below to complete your account setup and join your organization:</p>
                <div style="margin: 30px 0; text-align: center;">
                    <a href="{invite_link}" style="background-color: #20B2AA; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold; display: inline-block;">Set Up Account</a>
                </div>
                <p>If the button above does not work, please copy and paste the following URL into your web browser:</p>
                <p style="word-break: break-all; color: #008B8B;">{invite_link}</p>
                <hr style="border: 0; border-top: 1px solid #eee; margin: 30px 0;" />
                <p style="font-size: 0.8em; color: #777;">This invitation is time-sensitive and secure. If you were not expecting this invite, you can safely ignore this email.</p>
            </div>
        </body>
    </html>
    """

    # Local development mode fallback:
    if not settings.SMTP_HOST or not settings.SMTP_USER:
        logger.warning("SMTP configuration is incomplete. Falling back to local console email output.")
        print("\n" + "="*80)
        print("DEVELOPMENT MOCK EMAIL INVITATION SENT")
        print(f"Recipient: {to_email}")
        print(f"Subject:   {subject}")
        print(f"Link:      {invite_link}")
        print("="*80 + "\n")
        return

    # Standard SMTP sending
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>"
    msg["To"] = to_email
    msg.attach(MIMEText(html_content, "html"))

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            if settings.SMTP_PORT == 587:
                server.starttls()
            if settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM_EMAIL, to_email, msg.as_string())
        logger.info(f"Successfully sent invitation email to {to_email}")
    except Exception as e:
        # Log full SMTP error details internally.
        # Do NOT raise HTTPException here — this function is called from a
        # FastAPI BackgroundTask, which runs outside the HTTP request/response
        # cycle. Raising HTTPException in a background task crashes the worker
        # silently with no effect on the client.
        logger.error(
            "Failed to send invitation email via SMTP to %s: %s",
            to_email,
            e,
            exc_info=True,
        )


def send_organization_request_rejection_email(to_email: str, requester_name: str, organization_name: str, rejection_reason: str) -> None:
    """
    Sends a rejection email for organization requests.
    If SMTP credentials are not configured, it logs and prints details for local development.
    """
    logger.info("[ORG REJECTION EMAIL] Starting email send to %s", to_email)
    logger.info(
        "[ORG REJECTION EMAIL] Email details | to=%s | requester=%s | org=%s | reason=%s",
        to_email,
        requester_name,
        organization_name,
        rejection_reason
    )
    
    subject = "Your FocusGuard AI Organization Request"
    
    html_content = f"""
    <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
            <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 5px;">
                <h2 style="color: #2F4F4F;">FocusGuard AI Organization Request</h2>
                <p>Hello {requester_name},</p>
                <p>Thank you for your interest in FocusGuard AI.</p>
                <p>Unfortunately, your organization request for <strong>"{organization_name}"</strong> was not approved at this time.</p>
                <div style="background-color: #f9f9f9; padding: 15px; border-left: 4px solid #dc3545; margin: 20px 0;">
                    <p style="margin: 0; font-weight: bold;">Reason:</p>
                    <p style="margin: 5px 0 0 0;">{rejection_reason}</p>
                </div>
                <p>If you believe this was a mistake or require further information, please contact support.</p>
                <hr style="border: 0; border-top: 1px solid #eee; margin: 30px 0;" />
                <p style="font-size: 0.8em; color: #777;">Regards,<br>FocusGuard AI Team</p>
            </div>
        </body>
    </html>
    """

    # Local development mode fallback:
    if not settings.SMTP_HOST or not settings.SMTP_USER:
        logger.warning("[ORG REJECTION EMAIL] SMTP configuration is incomplete. Falling back to local console email output.")
        print("\n" + "="*80)
        print("DEVELOPMENT MOCK EMAIL REJECTION SENT")
        print(f"Recipient: {to_email}")
        print(f"Subject:   {subject}")
        print(f"Requester: {requester_name}")
        print(f"Organization: {organization_name}")
        print(f"Reason:    {rejection_reason}")
        print("="*80 + "\n")
        logger.info("[ORG REJECTION EMAIL] Development fallback completed for %s", to_email)
        return

    # Standard SMTP sending
    logger.info("[ORG REJECTION EMAIL] SMTP configuration found | host=%s | port=%s", settings.SMTP_HOST, settings.SMTP_PORT)
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>"
    msg["To"] = to_email
    msg.attach(MIMEText(html_content, "html"))

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            if settings.SMTP_PORT == 587:
                server.starttls()
            if settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM_EMAIL, to_email, msg.as_string())
        logger.info("[ORG REJECTION EMAIL] Successfully sent rejection email to %s", to_email)
    except Exception as e:
        # Log full SMTP error details internally.
        # Do NOT raise HTTPException here — this function is called from a
        # FastAPI BackgroundTask, which runs outside the HTTP request/response
        # cycle. Raising HTTPException in a background task crashes the worker
        # silently with no effect on the client.
        logger.exception(
            "[ORG REJECTION EMAIL] Failed to send rejection email to %s",
            to_email
        )
