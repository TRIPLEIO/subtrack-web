import sqlite3

DB_NAME = "subscriptions.db"


def get_connection():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS subscriptions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            price REAL NOT NULL,
            category TEXT NOT NULL,
            billing_cycle TEXT NOT NULL,
            next_billing_date TEXT NOT NULL,
            gcal_event_id TEXT
        )
    """)
    # Migrasi aman: tambahkan kolom gcal_event_id jika tabel lama belum punya
    cursor.execute("PRAGMA table_info(subscriptions)")
    columns = [col["name"] for col in cursor.fetchall()]
    if "gcal_event_id" not in columns:
        cursor.execute("ALTER TABLE subscriptions ADD COLUMN gcal_event_id TEXT")

    conn.commit()
    conn.close()


def add_subscription(
    name, price, category, billing_cycle, next_billing_date, gcal_event_id=None
):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        """
        INSERT INTO subscriptions
        (name, price, category, billing_cycle, next_billing_date, gcal_event_id)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (name, price, category, billing_cycle, next_billing_date, gcal_event_id),
    )
    conn.commit()
    conn.close()


def get_all_subscriptions():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM subscriptions ORDER BY next_billing_date ASC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]


def get_subscription_by_id(sub_id):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM subscriptions WHERE id = ?", (sub_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None


def update_subscription(
    sub_id, name, price, category, billing_cycle, next_billing_date
):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        """
        UPDATE subscriptions
        SET name = ?, price = ?, category = ?, billing_cycle = ?, next_billing_date = ?
        WHERE id = ?
        """,
        (name, price, category, billing_cycle, next_billing_date, sub_id),
    )
    conn.commit()
    conn.close()


def delete_subscription(sub_id):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM subscriptions WHERE id = ?", (sub_id,))
    conn.commit()
    conn.close()