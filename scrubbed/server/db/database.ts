// scrubbed/server/db/database.ts
// Pure-JS JSON store – replaces better-sqlite3 so no native compile step is needed.
// Exposes an identical synchronous API: db.prepare(sql).run(...args)
//                                        db.prepare(sql).get(args)
//                                        db.prepare(sql).all()
//                                        db.exec(sql)
// Data is persisted to scrubbed/server/data/nulltrace.json.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'nulltrace.json');
export const DB_FILE = DB_PATH;

// ── Types ───────────────────────────────────────────────────────────────────
type Row = Record<string, unknown>;

interface Store {
  policy_presets: Row[];
  custom_rules: Row[];
  audit_logs: Row[];
  sanitization_jobs: Row[];
  encrypted_vault: Row[];
}

// ── Load / save ─────────────────────────────────────────────────────────────
let store: Store = {
  policy_presets: [],
  custom_rules: [],
  audit_logs: [],
  sanitization_jobs: [],
  encrypted_vault: [],
};

try {
  const raw = fs.readFileSync(DB_PATH, 'utf8');
  store = { ...store, ...JSON.parse(raw) };
} catch {
  // fresh start – file doesn't exist yet
}

function save() {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(store, null, 2));
  } catch (e) {
    console.error('[db] save error:', e);
  }
}

// ── Seed default policy presets ──────────────────────────────────────────────
if (store.policy_presets.length === 0) {
  const seeds = [
    {
      key: 'all',
      label: 'All Rules',
      description: 'Full PII, PHI, and secret sweep',
      categories_json: JSON.stringify(['CREDIT_CARD','IN_PAN','IN_AADHAAR','EMAIL','PHONE','IP_ADDRESS','PHI_MRN','API_SECRET','CUSTOM_TERM']),
      updated_at: new Date().toISOString(),
    },
    {
      key: 'dpdp',
      label: 'India DPDP',
      description: 'PAN, Aadhaar, Phone, Email',
      categories_json: JSON.stringify(['IN_PAN','IN_AADHAAR','PHONE','EMAIL','CUSTOM_TERM']),
      updated_at: new Date().toISOString(),
    },
    {
      key: 'pci',
      label: 'PCI-DSS',
      description: 'Luhn cards & cardholder contact',
      categories_json: JSON.stringify(['CREDIT_CARD','EMAIL','PHONE','CUSTOM_TERM']),
      updated_at: new Date().toISOString(),
    },
    {
      key: 'gdpr',
      label: 'GDPR',
      description: 'EU personal & network identifiers',
      categories_json: JSON.stringify(['EMAIL','PHONE','IP_ADDRESS','CREDIT_CARD','CUSTOM_TERM']),
      updated_at: new Date().toISOString(),
    },
    {
      key: 'hipaa',
      label: 'HIPAA / PHI',
      description: 'Medical IDs, SSN & patient contact',
      categories_json: JSON.stringify(['PHI_MRN','EMAIL','PHONE','IP_ADDRESS','CUSTOM_TERM']),
      updated_at: new Date().toISOString(),
    },
  ];
  store.policy_presets = seeds;
  save();
}

// ── SQL-like query parser (minimal, only what the app needs) ─────────────────
function tableName(sql: string): keyof Store {
  const m = sql.match(/(?:FROM|INTO|UPDATE|TABLE)\s+(\w+)/i);
  return (m?.[1] ?? 'unknown') as keyof Store;
}

function ensureTable(name: keyof Store) {
  if (!store[name]) (store as any)[name] = [];
}

// Very small expression evaluator for WHERE id = ?
function matchesWhere(row: Row, sql: string, params: unknown[]): boolean {
  const whereMatch = sql.match(/WHERE\s+(.+?)(?:\s+ORDER|\s+LIMIT|$)/is);
  if (!whereMatch) return true; // no WHERE → match all
  const condition = whereMatch[1].trim();
  // Handle "field = ?" conditions (single or chained with AND)
  const parts = condition.split(/\s+AND\s+/i);
  let pIdx = 0;
  for (const part of parts) {
    const eqMatch = part.match(/(\w+)\s*=\s*\?/i);
    if (eqMatch) {
      const field = eqMatch[1];
      if (String(row[field]) !== String(params[pIdx++])) return false;
    }
  }
  return true;
}

// Column-value extractor from an INSERT statement like:
// INSERT INTO table (col1, col2) VALUES (?, ?)
function parseInsert(sql: string, params: unknown[]): Row {
  const colMatch = sql.match(/\(([^)]+)\)\s*VALUES/i);
  if (!colMatch) return { args: params };
  const cols = colMatch[1].split(',').map((c) => c.trim());
  const row: Row = {};
  cols.forEach((col, i) => {
    row[col] = params[i] ?? null;
  });
  return row;
}

// ── The db proxy object ──────────────────────────────────────────────────────
export const db = {
  pragma(_sql: string) {
    // no-op for compat; WAL/foreign keys not needed with JSON store
  },

  exec(_sql: string) {
    // Schema creation is handled by the initial seed above – no-op here
  },

  prepare(sql: string) {
    const table = tableName(sql);
    const isInsert = /^\s*INSERT/i.test(sql);
    const isSelect = /^\s*SELECT/i.test(sql);
    const isDelete = /^\s*DELETE/i.test(sql);
    const isInsertOrReplace = /INSERT OR REPLACE/i.test(sql);
    const isSelectCount = /SELECT\s+COUNT\s*\(\*\)/i.test(sql);

    return {
      run(...params: unknown[]) {
        ensureTable(table);
        if (isInsert) {
          const row = parseInsert(sql, params);
          if (isInsertOrReplace) {
            // Replace existing row with same 'id' or 'key' if present
            const idKey = row['id'] !== undefined ? 'id' : row['key'] !== undefined ? 'key' : null;
            if (idKey && row[idKey] !== undefined) {
              const idx = (store[table] as Row[]).findIndex((r) => r[idKey] === row[idKey]);
              if (idx >= 0) {
                (store[table] as Row[])[idx] = row;
              } else {
                (store[table] as Row[]).push(row);
              }
            } else {
              (store[table] as Row[]).push(row);
            }
          } else {
            (store[table] as Row[]).push(row);
          }
          save();
        }
        if (isDelete) {
          (store as any)[table] = (store[table] as Row[]).filter(
            (row) => !matchesWhere(row, sql, params)
          );
          save();
        }
        return { changes: 1, lastInsertRowid: 0 };
      },

      get(...params: unknown[]) {
        ensureTable(table);
        if (isSelectCount) {
          return { count: (store[table] as Row[]).length };
        }
        return (store[table] as Row[]).find((row) => matchesWhere(row, sql, params)) ?? null;
      },

      all(...params: unknown[]) {
        ensureTable(table);
        return (store[table] as Row[]).filter((row) => matchesWhere(row, sql, params));
      },
    };
  },

  transaction(fn: () => void) {
    return () => fn(); // synchronous – no real transactions needed
  },
};

export function getDbStats() {
  return {
    dbPath: DB_FILE,
    jobs: store.sanitization_jobs.length,
    rules: store.custom_rules.length,
    audits: store.audit_logs.length,
    vault: store.encrypted_vault.length,
  };
}

export default db;
