import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'browsershield.db');
export const db = new DatabaseSync(DB_PATH);

// Enable WAL mode for concurrent reads/writes
db.exec('PRAGMA journal_mode = WAL;');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS sanitization_jobs (
    id TEXT PRIMARY KEY,
    filename TEXT,
    mode TEXT NOT NULL,
    policy TEXT NOT NULL,
    entities_count INTEGER NOT NULL DEFAULT 0,
    rejected_non_luhn INTEGER NOT NULL DEFAULT 0,
    input_chars INTEGER NOT NULL DEFAULT 0,
    sanitized_output TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS custom_rules (
    id TEXT PRIMARY KEY,
    term TEXT NOT NULL,
    is_regex INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

export interface JobRow {
  id: string;
  filename: string | null;
  mode: string;
  policy: string;
  entities_count: number;
  rejected_non_luhn: number;
  input_chars: number;
  sanitized_output: string;
  created_at: string;
}

export interface RuleRow {
  id: string;
  term: string;
  is_regex: number;
  created_at: string;
}

export interface AuditRow {
  id: string;
  event_type: string;
  message: string;
  created_at: string;
}

export function getStats() {
  const jobs = db.prepare('SELECT COUNT(*) as count FROM sanitization_jobs').get() as { count: number };
  const rules = db.prepare('SELECT COUNT(*) as count FROM custom_rules').get() as { count: number };
  const audits = db.prepare('SELECT COUNT(*) as count FROM audit_logs').get() as { count: number };
  return {
    dbPath: DB_PATH,
    jobsCount: jobs.count,
    rulesCount: rules.count,
    auditsCount: audits.count,
  };
}
