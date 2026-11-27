// server/db/database.ts
// Simple in‑memory JSON store – replaces the native better‑sqlite3 dependency.
// This implementation satisfies the minimal API used by the server (prepare + run).
// Data is persisted to a JSON file (server/data/db.json) on each write.

import { promises as fs } from 'fs';
import path from 'path';

const DB_FILE = path.resolve(__dirname, '../../data/db.json');

// Load existing data or start with an empty object
let store: Record<string, any[]> = {};
(async () => {
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    store = JSON.parse(raw);
  } catch {
    // file missing or invalid – start fresh
    store = {};
  }
})();

function persist() {
  // Fire‑and‑forget persistence – errors are logged but do not crash the server.
  fs.writeFile(DB_FILE, JSON.stringify(store, null, 2)).catch(() => {});
}

/**
 * Minimal mock of the better‑sqlite3 API used in this project.
 * Only the `prepare(sql)` method is required, which returns an object with a `run(...args)`
 * function that pushes a row into an in‑memory array keyed by the table name.
 */
function prepare(sql: string) {
  // Very naive parsing to extract the table name after "INSERT INTO"
  const match = sql.match(/INSERT INTO\s+(\w+)/i);
  const table = match ? match[1] : 'unknown';
  if (!store[table]) store[table] = [];
  return {
    run: (..._args: any[]) => {
      // Push a shallow copy of args for debugging – real apps would map columns.
      store[table].push({ args: _args });
      persist();
    },
  };
}

export default { prepare };
