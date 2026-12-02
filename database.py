import os
import sqlite3

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "subscriptions.db")


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS subscriptions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_email TEXT NOT NULL DEFAULT '',
                name TEXT NOT NULL,
                price REAL NOT NULL,
                category TEXT NOT NULL,
                billing_cycle TEXT NOT NULL,
                next_billing_date TEXT NOT NULL,
                gcal_event_id TEXT
            )
            """
        )

        # Migrasi aman jika tabel lama sudah ada sebelumnya
        for alter_sql in (
            "ALTER TABLE subscriptions ADD COLUMN gcal_event_id TEXT",
            "ALTER TABLE subscriptions ADD COLUMN user_email TEXT NOT NULL DEFAULT ''",
        ):
            try:
                conn.execute(alter_sql)
            except sqlite3.OperationalError:
                pass  # Kolom sudah ada

        conn.commit()


def get_all_subscriptions(user_email):
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT * FROM subscriptions
            WHERE user_email = ?
            ORDER BY next_billing_date ASC
            """,
            (user_email,),
        ).fetchall()
    return [dict(row) for row in rows]


def get_subscription_by_id(sub_id, user_email):
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT * FROM subscriptions
            WHERE id = ? AND user_email = ?
            """,
            (sub_id, user_email),
        ).fetchone()
    return dict(row) if row else None


def add_subscription(
    user_email,
    name,
    price,
    category,
    billing_cycle,
    next_billing_date,
    gcal_event_id=None,
):
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO subscriptions (
                user_email, name, price, category, billing_cycle, next_billing_date, gcal_event_id
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_email,
                name,
                price,
                category,
                billing_cycle,
                next_billing_date,
                gcal_event_id,
            ),
        )
        conn.commit()
        return cursor.lastrowid


def update_subscription(
    sub_id,
    user_email,
    name,
    price,
    category,
    billing_cycle,
    next_billing_date,
    gcal_event_id=None,
):
    with get_connection() as conn:
        conn.execute(
            """
            UPDATE subscriptions
            SET name = ?,
                price = ?,
                category = ?,
                billing_cycle = ?,
                next_billing_date = ?,
                gcal_event_id = ?
            WHERE id = ? AND user_email = ?
            """,
            (
                name,
                price,
                category,
                billing_cycle,
                next_billing_date,
                gcal_event_id,
                sub_id,
                user_email,
            ),
        )
        conn.commit()


def delete_subscription(sub_id, user_email):
    with get_connection() as conn:
        conn.execute(
            """
            DELETE FROM subscriptions
            WHERE id = ? AND user_email = ?
            """,
            (sub_id, user_email),
        )
        conn.commit()