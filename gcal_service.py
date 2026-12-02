import json
import os
from datetime import datetime, timedelta
from flask import session
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build

# Izinkan HTTP hanya saat tes lokal (di server online otomatis pakai HTTPS)
if not os.environ.get("RENDER") and not os.environ.get("PYTHONANYWHERE_DOMAIN"):
    os.environ["OAUTHLIB_INSECURE_TRANSPORT"] = "1"

# Mencegah error jika Google mengembalikan urutan scope yang sedikit berbeda
os.environ["OAUTHLIB_RELAX_TOKEN_SCOPE"] = "1"

SCOPES = [
    "openid",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
    "https://www.googleapis.com/auth/calendar.events",
]
CREDENTIALS_FILE = "credentials.json"


def is_configured():
    """Cek apakah konfigurasi Google OAuth tersedia."""
    return bool(os.environ.get("GOOGLE_CREDENTIALS_JSON")) or os.path.exists(
        CREDENTIALS_FILE
    )


def _create_flow(redirect_uri, state=None, code_verifier=None):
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
    """Membaca token Google milik user dari Flask session."""
    token_info = session.get("gcal_token")
    if not token_info:
        return None

    creds = Credentials.from_authorized_user_info(token_info, SCOPES)
    if creds and creds.expired and creds.refresh_token:
        creds.refresh(Request())
        session["gcal_token"] = json.loads(creds.to_json())

    return creds if (creds and creds.valid) else None


def get_current_user():
    """Mengembalikan info user yang sedang login {'email': ..., 'name': ...} atau None."""
    if not get_credentials():
        return None
    return session.get("user")


def is_connected():
    return get_credentials() is not None


def logout():
    """Menghapus sesi login dan token Google user saat ini."""
    session.clear()


def get_auth_url(redirect_uri):
    flow = _create_flow(redirect_uri)
    auth_url, state = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent",
    )
    return auth_url, state, flow.code_verifier


def save_token_from_callback(authorization_response, redirect_uri, state, code_verifier):
    """Menyimpan token dan mengambil email + nama user dari Google."""
    flow = _create_flow(redirect_uri, state=state, code_verifier=code_verifier)
    flow.fetch_token(authorization_response=authorization_response)
    creds = flow.credentials
    session["gcal_token"] = json.loads(creds.to_json())

    # Ambil info profil (email & nama) untuk memisahkan data per user
    oauth2_service = build("oauth2", "v2", credentials=creds)
    user_info = oauth2_service.userinfo().get().execute()
    session["user"] = {
        "email": user_info.get("email"),
        "name": user_info.get("name") or user_info.get("email"),
    }


def _build_event_body(name, price, category, billing_cycle, next_billing_date):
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
                {"method": "popup", "minutes": 3 * 24 * 60},
                {"method": "popup", "minutes": 1 * 24 * 60},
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