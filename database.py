"""SQLite local y PostgreSQL en la nube, con consultas parametrizadas."""
import os
import sqlite3
import psycopg
from psycopg.rows import dict_row

IntegrityError = (sqlite3.IntegrityError, psycopg.IntegrityError)

class Database:
    def __init__(self, path):
        url = os.getenv('DATABASE_URL')
        self.cloud = bool(url)
        if os.getenv('RENDER') and not url:
            raise RuntimeError('Configura DATABASE_URL para conservar los datos.')
        if self.cloud:
            self.conn = psycopg.connect(url, row_factory=dict_row)
        else:
            self.conn = sqlite3.connect(path, timeout=10)
            self.conn.row_factory = sqlite3.Row
            self.conn.execute('PRAGMA foreign_keys=ON')

    def execute(self, sql, params=()):
        return self.conn.execute(sql.replace('?', '%s') if self.cloud else sql, params)

    def commit(self):
        self.conn.commit()

    def close(self):
        self.conn.close()


def connect(path):
    return Database(path)


def initialize(db):
    identity = 'BIGSERIAL PRIMARY KEY' if db.cloud else 'INTEGER PRIMARY KEY'
    db.execute(f'CREATE TABLE IF NOT EXISTS users(id {identity}, name TEXT UNIQUE NOT NULL, password TEXT NOT NULL)')
    db.execute(f'CREATE TABLE IF NOT EXISTS routes(id {identity}, user_id BIGINT REFERENCES users(id), title TEXT, payload TEXT)')
    db.execute('CREATE TABLE IF NOT EXISTS recent(token TEXT PRIMARY KEY, payload TEXT NOT NULL)')
    db.commit()
