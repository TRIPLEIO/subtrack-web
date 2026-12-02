"""
reminder.py — Logika pengingat langganan (Anggota 3 / Inisial M).

Modul ini berisi seluruh logika Python untuk:
1. Menghitung sisa hari menuju tanggal tagihan berikutnya (pakai modul datetime).
2. Menentukan status peringatan H-3 (badge merah / kuning).
3. Menghitung total pengeluaran per bulan & per tahun
   (langganan tahunan otomatis dikonversi ke rata-rata bulanan).

Dipakai oleh app.py:
    subscriptions = reminder.process_subscriptions(subscriptions)
    total_monthly = reminder.calculate_monthly_total(subscriptions)
    total_yearly  = reminder.calculate_yearly_total(subscriptions)

Format data yang dibaca (sesuai database.py milik P), contoh 1 langganan:
    {
        "id": 1,
        "name": "Netflix",
        "price": 54000.0,
        "category": "Hiburan",
        "billing_cycle": "Bulanan",        # atau "Tahunan"
        "next_billing_date": "2026-12-05", # format YYYY-MM-DD
    }
"""

from datetime import date, datetime

# Batas pengingat: tagihan yang jatuh tempo dalam <= 3 hari diberi badge (H-3)
BATAS_PENGINGAT = 3

# Batas badge merah: H-1, H-0 (hari ini), atau sudah terlewat
BATAS_BAHAYA = 1

# Kata kunci untuk mengenali siklus tahunan
KATA_TAHUNAN = ("tahun", "year", "annual")

NAMA_BULAN = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
]


# ---------------------------------------------------------------------------
# 1. Hitung sisa hari
# ---------------------------------------------------------------------------

def parse_tanggal(teks):
    """Mengubah teks 'YYYY-MM-DD' menjadi objek date. Return None jika tidak valid."""
    if not teks:
        return None
    try:
        return datetime.strptime(str(teks)[:10], "%Y-%m-%d").date()
    except ValueError:
        return None


def hitung_sisa_hari(next_billing_date, today=None):
    """
    Menghitung selisih hari antara hari ini dan tanggal tagihan berikutnya.

    - Positif  -> tagihan masih akan datang (misal 5 = lima hari lagi)
    - 0        -> jatuh tempo hari ini (H-0)
    - Negatif  -> tanggal tagihan sudah terlewat
    - None     -> tanggal tidak valid
    """
    tanggal = parse_tanggal(next_billing_date)
    if tanggal is None:
        return None
    if today is None:
        today = date.today()
    return (tanggal - today).days


# ---------------------------------------------------------------------------
# 2. Status peringatan H-3
# ---------------------------------------------------------------------------

def tentukan_status(sisa_hari):
    """
    Menentukan status peringatan berdasarkan sisa hari.

    Return salah satu dari:
    - "invalid"    : tanggal tidak valid
    - "terlewat"   : tanggal tagihan sudah lewat       -> badge merah
    - "bahaya"     : H-1 atau H-0 (hari ini)           -> badge merah
    - "peringatan" : H-3 atau H-2                      -> badge kuning
    - "aman"       : masih lebih dari 3 hari lagi      -> tanpa badge
    """
    if sisa_hari is None:
        return "invalid"
    if sisa_hari < 0:
        return "terlewat"
    if sisa_hari <= BATAS_BAHAYA:
        return "bahaya"
    if sisa_hari <= BATAS_PENGINGAT:
        return "peringatan"
    return "aman"


def teks_badge(sisa_hari, status):
    """Teks yang ditampilkan di badge, misal 'H-3', 'Hari ini', 'Terlewat'."""
    if status == "terlewat":
        return "Terlewat"
    if status in ("bahaya", "peringatan"):
        return "Hari ini" if sisa_hari == 0 else "H-" + str(sisa_hari)
    return ""


def teks_jatuh_tempo(next_billing_date, sisa_hari, today=None):
    """Keterangan tanggal untuk kartu, misal '5 Des • 3 hari lagi'."""
    tanggal = parse_tanggal(next_billing_date)
    if tanggal is None or sisa_hari is None:
        return "Tanggal tidak valid"
    if today is None:
        today = date.today()

    label = str(tanggal.day) + " " + NAMA_BULAN[tanggal.month - 1]
    if tanggal.year != today.year:
        label += " " + str(tanggal.year)

    if sisa_hari < 0:
        keterangan = "terlewat " + str(-sisa_hari) + " hari"
    elif sisa_hari == 0:
        keterangan = "hari ini"
    elif sisa_hari == 1:
        keterangan = "besok"
    else:
        keterangan = str(sisa_hari) + " hari lagi"
    return label + " • " + keterangan


# ---------------------------------------------------------------------------
# 3. Kalkulasi pengeluaran
# ---------------------------------------------------------------------------

def is_tahunan(billing_cycle):
    """True jika siklus tagihan tahunan (Tahunan / Yearly / Annual)."""
    teks = (billing_cycle or "").lower()
    return any(kata in teks for kata in KATA_TAHUNAN)


def biaya_bulanan(sub):
    """Biaya rata-rata per bulan dari 1 langganan (tahunan dibagi 12)."""
    harga = float(sub.get("price") or 0)
    if is_tahunan(sub.get("billing_cycle")):
        return harga / 12
    return harga


def calculate_monthly_total(subscriptions):
    """Total pengeluaran per bulan dari semua langganan."""
    return round(sum(biaya_bulanan(sub) for sub in subscriptions), 2)


def calculate_yearly_total(subscriptions):
    """Total pengeluaran per tahun (bulanan x 12, tahunan dihitung 1x)."""
    return round(sum(biaya_bulanan(sub) * 12 for sub in subscriptions), 2)


def count_due(subscriptions):
    """Jumlah langganan yang butuh perhatian (badge merah/kuning)."""
    return sum(1 for sub in subscriptions if sub.get("is_due"))


# ---------------------------------------------------------------------------
# 4. Fungsi utama yang dipanggil app.py
# ---------------------------------------------------------------------------

def process_subscriptions(subscriptions, today=None):
    """
    Menambahkan informasi pengingat ke setiap langganan, lalu mengurutkan
    dari yang paling dekat jatuh temponya.

    Field baru yang ditambahkan ke setiap dictionary:
    - days_left    : sisa hari (int / None)
    - status       : "aman" | "peringatan" | "bahaya" | "terlewat" | "invalid"
    - is_due       : True jika perlu badge (<= H-3 atau terlewat)
    - badge_text   : teks badge, misal "H-2"
    - badge_color  : "red" | "yellow" | ""
    - due_text     : keterangan tanggal, misal "5 Des • 3 hari lagi"
    - is_yearly    : True jika siklus tahunan
    - monthly_cost : biaya rata-rata per bulan
    """
    if today is None:
        today = date.today()

    hasil = []
    for sub in subscriptions:
        data = dict(sub)  # salin agar data asli tidak berubah
        sisa = hitung_sisa_hari(data.get("next_billing_date"), today)
        status = tentukan_status(sisa)

        data["days_left"] = sisa
        data["status"] = status
        data["is_due"] = status in ("peringatan", "bahaya", "terlewat")
        data["badge_text"] = teks_badge(sisa, status)
        if status in ("bahaya", "terlewat"):
            data["badge_color"] = "red"
        elif status == "peringatan":
            data["badge_color"] = "yellow"
        else:
            data["badge_color"] = ""
        data["due_text"] = teks_jatuh_tempo(data.get("next_billing_date"), sisa, today)
        data["is_yearly"] = is_tahunan(data.get("billing_cycle"))
        data["monthly_cost"] = round(biaya_bulanan(data), 2)
        hasil.append(data)

    # Urutkan: paling dekat jatuh tempo di atas, tanggal tidak valid di bawah
    hasil.sort(key=lambda s: (s["days_left"] is None, s["days_left"] or 0))
    return hasil


# ---------------------------------------------------------------------------
# Uji mandiri dengan data dummy: jalankan `python reminder.py`
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    from datetime import timedelta

    hari_ini = date.today()

    def tgl(selisih):
        return (hari_ini + timedelta(days=selisih)).isoformat()

    dummy = [
        {"id": 1, "name": "Netflix", "price": 54000, "category": "Hiburan",
         "billing_cycle": "Bulanan", "next_billing_date": tgl(3)},
        {"id": 2, "name": "Spotify", "price": 54990, "category": "Musik",
         "billing_cycle": "Bulanan", "next_billing_date": tgl(0)},
        {"id": 3, "name": "Canva Pro", "price": 1200000, "category": "Produktivitas",
         "billing_cycle": "Tahunan", "next_billing_date": tgl(40)},
        {"id": 4, "name": "iCloud", "price": 15000, "category": "Cloud",
         "billing_cycle": "Bulanan", "next_billing_date": tgl(-2)},
        {"id": 5, "name": "YouTube Premium", "price": 59000, "category": "Hiburan",
         "billing_cycle": "Bulanan", "next_billing_date": tgl(2)},
    ]

    print("Hari ini:", hari_ini.isoformat())
    print("-" * 72)
    for s in process_subscriptions(dummy):
        print("{:<16} {:>9} {:<11} badge={:<9} {}".format(
            s["name"], s["days_left"], s["status"], s["badge_text"] or "-", s["due_text"]))
    print("-" * 72)
    print("Total bulanan : Rp {:,.0f}".format(calculate_monthly_total(dummy)).replace(",", "."))
    print("Total tahunan : Rp {:,.0f}".format(calculate_yearly_total(dummy)).replace(",", "."))
    print("Perlu perhatian:", count_due(process_subscriptions(dummy)), "langganan")
