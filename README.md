# SubTrack — Subscription Reminder App

> Langganan rapi, dompet terkendali.

**Tugas Kelompok DDP1** — aplikasi web untuk mencatat langganan bulanan/tahunan
(Netflix, Spotify, Canva, dll.), mengingatkan tagihan yang akan jatuh tempo, dan
menghitung total pengeluaran langganan setiap bulan dan tahun.

---

## Daftar Isi

- [Fitur](#fitur)
- [Teknologi](#teknologi)
- [Struktur Folder](#struktur-folder)
- [Cara Menjalankan](#cara-menjalankan)
- [Cara Kerja Logika Pengingat](#cara-kerja-logika-pengingat)
- [Pengujian](#pengujian)
- [Pembagian Tugas Tim](#pembagian-tugas-tim)
- [Alur Kolaborasi Git](#alur-kolaborasi-git)

---

## Fitur

| Fitur | Keterangan |
|---|---|
| **CRUD langganan** | Tambah, lihat, edit, dan hapus data langganan (nama, harga, kategori, siklus, tanggal tagihan). |
| **Pengingat H-3** | Langganan yang jatuh tempo dalam ≤ 3 hari diberi badge otomatis: **kuning** untuk H-3/H-2, **merah** untuk H-1, hari ini, atau yang sudah terlewat. |
| **Ringkasan biaya** | Total pengeluaran per bulan dan estimasi per tahun. Langganan tahunan otomatis dihitung rata-rata bulanannya (harga ÷ 12). |
| **Pencarian real-time** | Cari langganan berdasarkan nama atau kategori langsung saat mengetik. |
| **Filter** | Filter berdasarkan siklus (Semua / Bulanan / Tahunan), kategori, dan tombol "Jatuh Tempo ≤ 3 Hari". |
| **Urutkan** | Jatuh tempo terdekat (default), biaya termahal, biaya termurah, atau nama A–Z. |
| **API JSON** | `GET /api/subscriptions` mengembalikan data langganan beserta status pengingatnya. |

## Teknologi

- **Python 3** + **Flask**: server web dan routing
- **SQLite**: database lokal (file `subscriptions.db`, dibuat otomatis)
- **HTML (Jinja2), CSS, JavaScript**: tampilan dan interaksi di browser
- **Git & GitHub**: kolaborasi dengan *feature branch* dan *pull request*

## Struktur Folder

```
tugas-kelompok-ddp1/
├── app.py              # Routing Flask (halaman utama, tambah, edit, hapus, API)
├── database.py         # Koneksi SQLite & fungsi CRUD
├── reminder.py         # Logika sisa hari, status H-3, total biaya bulanan/tahunan
├── test_reminder.py    # Unit test untuk reminder.py
├── requirements.txt    # Daftar library Python (Flask)
├── templates/
│   ├── base.html       # Kerangka HTML utama
│   ├── index.html      # Dashboard: ringkasan + daftar langganan
│   ├── form.html       # Form tambah / edit langganan
│   └── _icons.html     # Kumpulan ikon SVG
└── static/
    ├── style.css       # Tampilan
    ├── app.js          # Konfirmasi hapus, tanggal default form, label periode
    └── script.js       # Search, filter & sort kartu langganan
```

## Cara Menjalankan

1. **Clone repositori**
   ```bash
   git clone https://github.com/TRIPLEIO/tugas-kelompok-ddp1.git
   cd tugas-kelompok-ddp1
   ```

2. **(Opsional) Buat virtual environment**
   ```bash
   python -m venv venv
   # Windows
   venv\Scripts\activate
   # macOS / Linux
   source venv/bin/activate
   ```

3. **Install dependensi**
   ```bash
   pip install -r requirements.txt
   ```

4. **Jalankan aplikasi**
   ```bash
   python app.py
   ```

5. Buka **http://127.0.0.1:5000** di browser.
   Database `subscriptions.db` otomatis dibuat saat aplikasi pertama kali dijalankan.

## Cara Kerja Logika Pengingat

Semua perhitungan dilakukan di Python (`reminder.py`) dengan modul bawaan `datetime`,
lalu hasilnya dikirim ke HTML oleh `app.py`.

```
database.py ──► app.py ──► reminder.process_subscriptions() ──► index.html ──► script.js
 (data mentah)              (tambah sisa hari, status, badge)    (tampilkan)    (search/filter/sort)
```

**1. Sisa hari**: `hitung_sisa_hari()`

```python
sisa_hari = (tanggal_tagihan - date.today()).days
```

**2. Status & badge**: `tentukan_status()`

| Sisa hari | Status | Badge |
|---|---|---|
| < 0 | `terlewat` | 🔴 Terlewat |
| 0 – 1 | `bahaya` | 🔴 Hari ini / H-1 |
| 2 – 3 | `peringatan` | 🟡 H-2 / H-3 |
| > 3 | `aman` | (tanpa badge) |
| tanggal tidak valid | `invalid` | (ditaruh paling bawah) |

**3. Total biaya**: `calculate_monthly_total()` & `calculate_yearly_total()`

- Langganan bulanan: biaya per bulan = harga
- Langganan tahunan: biaya per bulan = harga ÷ 12
- Total tahunan = total biaya per bulan × 12

Contoh: Netflix Rp54.000/bulan + Canva Rp1.200.000/tahun
→ per bulan = 54.000 + 100.000 = **Rp154.000**, per tahun = **Rp1.848.000**.

## Pengujian

```bash
# Unit test logika reminder (13 test: sisa hari, status H-3, total biaya, edge case)
python -m unittest test_reminder.py -v

# Simulasi dengan data dummy di terminal
python reminder.py
```

Edge case yang diuji: tagihan jatuh tempo hari ini (H-0), tagihan yang sudah lewat,
pergantian tahun, daftar langganan kosong, tanggal tidak valid, dan pencarian yang
tidak menemukan hasil (muncul pesan "Tidak ada langganan yang cocok").

## Pembagian Tugas Tim

| Anggota | Peran | Branch | File Utama |
|---|---|---|---|
| **P** | Backend & Database | `feat/backend-db` | `app.py`, `database.py`, `requirements.txt`, `.gitignore` |
| **A** | Frontend UI (HTML/CSS) | `feat/frontend-ui` | `templates/*.html`, `static/style.css`, `static/app.js` |
| **M** | Logic Reminder, JavaScript & Dokumentasi | `feat/reminder-logic` | `reminder.py`, `static/script.js`, `README.md` |

## Alur Kolaborasi Git

1. Setiap anggota bekerja di *feature branch* masing-masing, tidak langsung di `main`.
2. Commit kecil dan rutin dengan pesan deskriptif (`feat: ...`, `fix: ...`, `docs: ...`).
3. Setelah fitur jalan di lokal, buka **Pull Request** ke `main`.
4. Anggota lain melakukan **code review** dan **approve** sebelum di-merge.
5. Perbaikan setelah merge dilakukan lewat branch kecil `fix/...` atau `docs/...`.
