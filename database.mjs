import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import initSqlJs from 'sql.js';

const wasm = fileURLToPath(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url));

export async function openDatabase(directory = 'data') {
  fs.mkdirSync(directory, { recursive: true });
  const file = path.join(directory, 'hnstv.db');
  const SQL = await initSqlJs({ locateFile: () => wasm });
  const db = fs.existsSync(file) ? new SQL.Database(fs.readFileSync(file)) : new SQL.Database();
  db.run(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS resets (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL, used INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, start INTEGER NOT NULL, attempts INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS questions (id INTEGER PRIMARY KEY AUTOINCREMENT, video_id TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', question TEXT NOT NULL, answer TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')), answered_at TEXT, ip TEXT DEFAULT '');
    CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, course_slug TEXT NOT NULL, amount INTEGER NOT NULL, transaction_id TEXT NOT NULL UNIQUE COLLATE NOCASE, sender_number TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', note TEXT DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')), reviewed_at TEXT);
    CREATE TABLE IF NOT EXISTS entitlements (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, course_slug TEXT NOT NULL, order_id TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(user_id, course_slug));
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  const save = () => {
    const temp = `${file}.tmp`;
    fs.writeFileSync(temp, Buffer.from(db.export()), { mode: 0o600 });
    fs.renameSync(temp, file);
  };
  const all = (sql, params = []) => {
    const stmt = db.prepare(sql); stmt.bind(params); const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject()); stmt.free(); return rows;
  };
  const get = (sql, params = []) => all(sql, params)[0] || null;
  const run = (sql, params = []) => { db.run(sql, params); save(); };
  save();
  return { db, file, save, all, get, run };
}
