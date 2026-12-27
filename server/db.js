import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', 'data');
mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = process.env.JOB_TRACKER_DB || join(DATA_DIR, 'job-tracker.db');

// Node's built-in SQLite (Node 22.13+) — no native build step required.
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL'); // safe concurrent reads while dashboard + ingester both write
db.exec('PRAGMA foreign_keys = ON');

// better-sqlite3-style transaction helper: returns a function that runs `fn`
// inside BEGIN/COMMIT, rolling back on error.
db.transaction = (fn) => (...args) => {
  db.exec('BEGIN');
  try {
    const result = fn(...args);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
};

db.exec(`
  CREATE TABLE IF NOT EXISTS leads (
    id               TEXT PRIMARY KEY,
    company          TEXT NOT NULL DEFAULT '',
    role             TEXT NOT NULL DEFAULT '',
    contact          TEXT NOT NULL DEFAULT '',
    stage            TEXT NOT NULL DEFAULT 'New',
    note             TEXT NOT NULL DEFAULT '',
    next_action      TEXT NOT NULL DEFAULT '',
    next_action_date TEXT NOT NULL DEFAULT '',
    salary           TEXT NOT NULL DEFAULT '',
    location         TEXT NOT NULL DEFAULT '',
    remote           TEXT NOT NULL DEFAULT '',
    source           TEXT NOT NULL DEFAULT 'manual',   -- 'manual' | 'gmail'
    reviewed         INTEGER NOT NULL DEFAULT 1,        -- 0 = auto-ingested, awaiting triage
    message_id       TEXT NOT NULL DEFAULT '',          -- Gmail message id (provenance)
    thread_id        TEXT NOT NULL DEFAULT '',          -- Gmail thread id (dedupe key)
    email_link       TEXT NOT NULL DEFAULT '',          -- deep link back to the Gmail thread
    confidence       REAL NOT NULL DEFAULT 1.0,         -- parser confidence 0..1
    last_email_date  TEXT NOT NULL DEFAULT '',
    created_at       TEXT NOT NULL DEFAULT '',
    updated          TEXT NOT NULL DEFAULT ''
  );

  CREATE INDEX IF NOT EXISTS idx_leads_thread  ON leads(thread_id);
  CREATE INDEX IF NOT EXISTS idx_leads_message ON leads(message_id);
  CREATE INDEX IF NOT EXISTS idx_leads_stage   ON leads(stage);

  CREATE TABLE IF NOT EXISTS lead_history (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id   TEXT NOT NULL,
    field     TEXT NOT NULL,
    old_value TEXT,
    new_value TEXT,
    at        TEXT NOT NULL,
    FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
  );
`);

export default db;
export { DB_PATH };
