import json
import os
from datetime import datetime, timedelta
from flask import session
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build

# Izinkan HTTP hanya saat tes lokal (di server Render otomatis pakai HTTPS)
if not os.environ.get("RENDER"):
    os.environ["OAUTHLIB_INSECURE_TRANSPORT"] = "1"

SCOPES = ["https://www.googleapis.com/auth/calendar.events"]
CREDENTIALS_FILE = "credentials.json"


def is_configured():
    """Cek apakah konfigurasi Google OAuth tersedia (via env var server atau file lokal)."""
    return bool(os.environ.get("GOOGLE_CREDENTIALS_JSON")) or os.path.exists(
        CREDENTIALS_FILE
    )


def _create_flow(redirect_uri, state=None, code_verifier=None):
    """Membuat objek Flow dari Environment Variable (Render) atau file credentials.json (lokal)."""
    env_creds = os.environ.get("GOOGLE_CREDENTIALS_JSON")
    kwargs = {"scopes": SCOPES, "redirect_uri": redirect_uri}
    if state:
        kwargs["state"] = state
    if code_verifier:
        kwargs["code_verifier"] = code_verifier

    if env_creds:
        client_config = json.loads(env_creds)
        return Flow.from_client_config(client_config, **kwargs)
    return Flow.from_client_secrets_file(CREDENTIALS_FILE, **kwargs)


def get_credentials():
    """Membaca token Google milik user yang sedang membuka browser dari Flask session."""
    token_info = session.get("gcal_token")
    if not token_info:
        return None

    creds = Credentials.from_authorized_user_info(token_info, SCOPES)
    if creds and creds.expired and creds.refresh_token:
        creds.refresh(Request())
        session["gcal_token"] = json.loads(creds.to_json())

    return creds if (creds and creds.valid) else None


def is_connected():
    """Cek apakah user di browser ini sudah menghubungkan Google Calendar."""
    return get_credentials() is not None


def disconnect():
    """Memutuskan koneksi Google Calendar untuk user di browser ini."""
    session.pop("gcal_token", None)


def get_auth_url(redirect_uri):
    """Membuat URL login Google OAuth beserta code_verifier (PKCE)."""
    flow = _create_flow(redirect_uri)
    auth_url, state = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent",
    )
    return auth_url, state, flow.code_verifier


def save_token_from_callback(authorization_response, redirect_uri, state, code_verifier):
    """Menukar kode dari Google menjadi token dan menyimpannya di session browser user."""
    flow = _create_flow(redirect_uri, state=state, code_verifier=code_verifier)
    flow.fetch_token(authorization_response=authorization_response)
    session["gcal_token"] = json.loads(flow.credentials.to_json())


def _build_event_body(name, price, category, billing_cycle, next_billing_date):
    """Helper untuk menyusun struktur data event Google Calendar."""
    start_dt = datetime.strptime(next_billing_date, "%Y-%m-%d").date()
    end_dt = start_dt + timedelta(days=1)
    freq = "YEARLY" if billing_cycle == "Tahunan" else "MONTHLY"

    return {
        "summary": f"Tagihan {name} (Rp {int(price):,})".replace(",", "."),
        "description": (
            f"Pengingat otomatis dari SubTrack.\n"
            f"Kategori: {category}\n"
            f"Siklus: {billing_cycle}\n"
            f"Harga: Rp {int(price):,}".replace(",", ".")
        ),
        "start": {"date": start_dt.isoformat()},
        "end": {"date": end_dt.isoformat()},
        "recurrence": [f"RRULE:FREQ={freq}"],
        "reminders": {
            "useDefault": False,
            "overrides": [
                {"method": "popup", "minutes": 3 * 24 * 60},  # Notif HP H-3
                {"method": "popup", "minutes": 1 * 24 * 60},  # Notif HP H-1
            ],
        },
    }


def create_calendar_event(name, price, category, billing_cycle, next_billing_date):
    creds = get_credentials()
    if not creds:
        return None

    service = build("calendar", "v3", credentials=creds)
    event = _build_event_body(name, price, category, billing_cycle, next_billing_date)
    created = service.events().insert(calendarId="primary", body=event).execute()
    return created.get("id")


def update_calendar_event(
    event_id, name, price, category, billing_cycle, next_billing_date
):
    creds = get_credentials()
    if not creds or not event_id:
        return False

    service = build("calendar", "v3", credentials=creds)
    event = _build_event_body(name, price, category, billing_cycle, next_billing_date)
    service.events().update(
        calendarId="primary", eventId=event_id, body=event
    ).execute()
    return True


def delete_calendar_event(event_id):
    creds = get_credentials()
    if not creds or not event_id:
        return False

    service = build("calendar", "v3", credentials=creds)
    service.events().delete(calendarId="primary", eventId=event_id).execute()
    return True