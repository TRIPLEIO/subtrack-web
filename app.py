import os
from functools import wraps
from flask import Flask, render_template, request, redirect, url_for, jsonify, session
from werkzeug.middleware.proxy_fix import ProxyFix
import database as db
import gcal_service as gcal

try:
    import reminder
except ImportError:
    reminder = None

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "subtrack-dev-secret-key")
# Agar Flask membaca HTTPS dengan benar saat di-deploy di server online
app.wsgi_app = ProxyFix(app.wsgi_app, x_proto=1, x_host=1)

db.init_db()


def login_required(f):
    """Melindungi halaman agar hanya bisa diakses oleh user yang sudah login."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not gcal.get_current_user():
            return redirect(url_for("login"))
        return f(*args, **kwargs)
    return decorated_function


@app.route("/login")
def login():
    """Halaman depan untuk login dengan akun Google."""
    if gcal.get_current_user():
        return redirect(url_for("index"))
    return render_template("login.html")


@app.route("/logout")
def logout():
    """Keluar dari akun dan menghapus sesi login user saat ini."""
    gcal.logout()
    return redirect(url_for("login"))


@app.route("/")
@login_required
def index():
    """Halaman utama: menampilkan daftar langganan milik user yang sedang login."""
    current_user = gcal.get_current_user()
    subscriptions = db.get_all_subscriptions(current_user["email"])

    if reminder:
        subscriptions = reminder.process_subscriptions(subscriptions)
        total_monthly = reminder.calculate_monthly_total(subscriptions)
        total_yearly = reminder.calculate_yearly_total(subscriptions)
        due_count = reminder.count_due(subscriptions)
    else:
        total_monthly = sum(sub["price"] for sub in subscriptions)
        total_yearly = total_monthly * 12
        due_count = 0

    categories = sorted({sub["category"] for sub in subscriptions})

    return render_template(
        "index.html",
        subscriptions=subscriptions,
        total_monthly=total_monthly,
        total_yearly=total_yearly,
        due_count=due_count,
        categories=categories,
        current_user=current_user,
    )


@app.route("/connect-calendar")
def connect_calendar():
    """Mengarahkan user ke halaman login Google untuk autentikasi & izin Calendar."""
    if not gcal.is_configured():
        return redirect(url_for("login"))
    redirect_uri = url_for("oauth2callback", _external=True)
    auth_url, state, code_verifier = gcal.get_auth_url(redirect_uri)
    session["oauth_state"] = state
    session["code_verifier"] = code_verifier
    return redirect(auth_url)


@app.route("/oauth2callback")
def oauth2callback():
    """Menerima balikan dari Google setelah user klik Allow."""
    redirect_uri = url_for("oauth2callback", _external=True)
    gcal.save_token_from_callback(
        request.url,
        redirect_uri,
        session.get("oauth_state"),
        session.get("code_verifier"),
    )
    return redirect(url_for("index"))


@app.route("/add", methods=["GET", "POST"])
@login_required
def add():
    """Halaman & proses tambah langganan baru milik user yang sedang login."""
    user_email = gcal.get_current_user()["email"]

    if request.method == "POST":
        name = request.form["name"]
        price = float(request.form["price"])
        category = request.form["category"]
        billing_cycle = request.form["billing_cycle"]
        next_billing_date = request.form["next_billing_date"]

        gcal_event_id = None
        if gcal.is_connected():
            try:
                gcal_event_id = gcal.create_calendar_event(
                    name, price, category, billing_cycle, next_billing_date
                )
            except Exception as e:
                print("Gagal sync tambah ke Google Calendar:", e)

        db.add_subscription(
            user_email,
            name,
            price,
            category,
            billing_cycle,
            next_billing_date,
            gcal_event_id,
        )
        return redirect(url_for("index"))

    return render_template("form.html", subscription=None)


@app.route("/edit/<int:sub_id>", methods=["GET", "POST"])
@login_required
def edit(sub_id):
    """Halaman & proses edit langganan milik user yang sedang login."""
    user_email = gcal.get_current_user()["email"]
    subscription = db.get_subscription_by_id(sub_id, user_email)
    if not subscription:
        return "Langganan tidak ditemukan", 404

    if request.method == "POST":
        name = request.form["name"]
        price = float(request.form["price"])
        category = request.form["category"]
        billing_cycle = request.form["billing_cycle"]
        next_billing_date = request.form["next_billing_date"]

        db.update_subscription(
            sub_id,
            user_email,
            name,
            price,
            category,
            billing_cycle,
            next_billing_date,
            subscription.get("gcal_event_id"),
        )

        # Jika punya gcal_event_id, otomatis update jadwal di Google Calendar
        if gcal.is_connected() and subscription.get("gcal_event_id"):
            try:
                gcal.update_calendar_event(
                    subscription["gcal_event_id"],
                    name,
                    price,
                    category,
                    billing_cycle,
                    next_billing_date,
                )
            except Exception as e:
                print("Gagal sync edit ke Google Calendar:", e)

        return redirect(url_for("index"))

    return render_template("form.html", subscription=subscription)


@app.route("/delete/<int:sub_id>", methods=["POST"])
@login_required
def delete(sub_id):
    """Proses hapus langganan milik user yang sedang login."""
    user_email = gcal.get_current_user()["email"]
    subscription = db.get_subscription_by_id(sub_id, user_email)

    # Hapus juga jadwalnya di Google Calendar jika ada
    if subscription and gcal.is_connected() and subscription.get("gcal_event_id"):
        try:
            gcal.delete_calendar_event(subscription["gcal_event_id"])
        except Exception as e:
            print("Gagal sync hapus ke Google Calendar:", e)

    db.delete_subscription(sub_id, user_email)
    return redirect(url_for("index"))


@app.route("/api/subscriptions", methods=["GET"])
@login_required
def api_get_subscriptions():
    """Endpoint JSON untuk tes mandiri backend & kebutuhan JavaScript."""
    user_email = gcal.get_current_user()["email"]
    subscriptions = db.get_all_subscriptions(user_email)
    if reminder:
        subscriptions = reminder.process_subscriptions(subscriptions)
    return jsonify(subscriptions)


if __name__ == "__main__":
    app.run(debug=True)