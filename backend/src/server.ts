import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { db, getStats, type JobRow, type RuleRow, type AuditRow } from './db.ts';

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

const SUPABASE_URL = process.env.SUPABASE_URL?.trim();
const SUPABASE_KEY = process.env.SUPABASE_KEY?.trim();
const supabase =
  SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;

app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json({ limit: '5mb' }));

// ─── Health & DB Status ──────────────────────────────────────────────────────
app.get('/api/health', async (_req, res) => {
  if (supabase) {
    const [{ count: jobsCount, error: jobsErr }, { count: rulesCount }, { count: auditsCount }] =
      await Promise.all([
        supabase.from('sanitization_jobs').select('*', { count: 'exact', head: true }),
        supabase.from('custom_rules').select('*', { count: 'exact', head: true }),
        supabase.from('audit_logs').select('*', { count: 'exact', head: true }),
      ]);

    if (jobsErr) {
      res.status(500).json({ ok: false, database: 'Supabase PostgreSQL', error: jobsErr.message });
      return;
    }

    res.json({
      ok: true,
      service: 'BrowserShield Backend',
      database: 'Supabase PostgreSQL',
      jobsCount: jobsCount ?? 0,
      rulesCount: rulesCount ?? 0,
      auditsCount: auditsCount ?? 0,
    });
    return;
  }

  res.json({
    ok: true,
    service: 'BrowserShield Backend',
    database: 'SQLite (node:sqlite)',
    ...getStats(),
  });
});

// ─── Sanitization Jobs ───────────────────────────────────────────────────────
app.get('/api/jobs', async (_req, res) => {
  if (supabase) {
    const { data, error } = await supabase
      .from('sanitization_jobs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json(data ?? []);
    return;
  }

  const rows = db
    .prepare('SELECT * FROM sanitization_jobs ORDER BY created_at DESC LIMIT 50')
    .all() as unknown as JobRow[];
  res.json(rows);
});

app.post('/api/jobs', async (req, res) => {
  const {
    filename = null,
    mode,
    policy = 'all',
    entitiesCount = 0,
    rejectedNonLuhn = 0,
    inputChars = 0,
    sanitizedOutput,
  } = req.body ?? {};

  if (!mode || typeof sanitizedOutput !== 'string') {
    res.status(400).json({ error: 'mode and sanitizedOutput are required' });
    return;
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  if (supabase) {
    const { data, error } = await supabase
      .from('sanitization_jobs')
      .insert({
        id,
        filename,
        mode: String(mode),
        policy: String(policy),
        entities_count: Number(entitiesCount),
        rejected_non_luhn: Number(rejectedNonLuhn),
        input_chars: Number(inputChars),
        sanitized_output: sanitizedOutput,
        created_at: createdAt,
      })
      .select()
      .single();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.status(201).json(data);
    return;
  }

  db.prepare(
    `INSERT INTO sanitization_jobs
      (id, filename, mode, policy, entities_count, rejected_non_luhn, input_chars, sanitized_output, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    filename,
    String(mode),
    String(policy),
    Number(entitiesCount),
    Number(rejectedNonLuhn),
    Number(inputChars),
    sanitizedOutput,
    createdAt
  );

  res.status(201).json({
    id,
    filename,
    mode,
    policy,
    entities_count: Number(entitiesCount),
    rejected_non_luhn: Number(rejectedNonLuhn),
    input_chars: Number(inputChars),
    sanitized_output: sanitizedOutput,
    created_at: createdAt,
  });
});

app.delete('/api/jobs/:id', async (req, res) => {
  if (supabase) {
    const { error } = await supabase.from('sanitization_jobs').delete().eq('id', req.params.id);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ deleted: true });
    return;
  }

  db.prepare('DELETE FROM sanitization_jobs WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

// ─── Custom Redaction Rules ──────────────────────────────────────────────────
app.get('/api/rules', async (_req, res) => {
  if (supabase) {
    const { data, error } = await supabase
      .from('custom_rules')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json(
      (data ?? []).map((r) => ({
        id: r.id,
        term: r.term,
        isRegex: Boolean(r.is_regex),
        createdAt: r.created_at,
      }))
    );
    return;
  }

  const rows = db
    .prepare('SELECT * FROM custom_rules ORDER BY created_at ASC')
    .all() as unknown as RuleRow[];
  res.json(
    rows.map((r) => ({
      id: r.id,
      term: r.term,
      isRegex: Boolean(r.is_regex),
      createdAt: r.created_at,
    }))
  );
});

app.post('/api/rules', async (req, res) => {
  const { id, term, isRegex = false } = req.body ?? {};
  if (!term || typeof term !== 'string' || !term.trim()) {
    res.status(400).json({ error: 'term is required' });
    return;
  }
  const ruleId = typeof id === 'string' && id ? id : crypto.randomUUID();
  const createdAt = new Date().toISOString();

  if (supabase) {
    const { error } = await supabase.from('custom_rules').upsert({
      id: ruleId,
      term: term.trim(),
      is_regex: Boolean(isRegex),
      created_at: createdAt,
    });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.status(201).json({ id: ruleId, term: term.trim(), isRegex: Boolean(isRegex), createdAt });
    return;
  }

  db.prepare(
    'INSERT OR REPLACE INTO custom_rules (id, term, is_regex, created_at) VALUES (?, ?, ?, ?)'
  ).run(ruleId, term.trim(), isRegex ? 1 : 0, createdAt);

  res.status(201).json({ id: ruleId, term: term.trim(), isRegex: Boolean(isRegex), createdAt });
});

app.delete('/api/rules/:id', async (req, res) => {
  if (supabase) {
    const { error } = await supabase.from('custom_rules').delete().eq('id', req.params.id);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ deleted: true });
    return;
  }

  db.prepare('DELETE FROM custom_rules WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

// ─── Audit Logs ──────────────────────────────────────────────────────────────
app.get('/api/audit', async (_req, res) => {
  if (supabase) {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json(data ?? []);
    return;
  }

  const rows = db
    .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100')
    .all() as unknown as AuditRow[];
  res.json(rows);
});

app.post('/api/audit', async (req, res) => {
  const { id, type = 'detect', message } = req.body ?? {};
  if (!message || typeof message !== 'string') {
    res.status(400).json({ error: 'message is required' });
    return;
  }
  const logId = typeof id === 'string' && id ? id : crypto.randomUUID();
  const createdAt = new Date().toISOString();

  if (supabase) {
    const { error } = await supabase.from('audit_logs').insert({
      id: logId,
      event_type: String(type),
      message,
      created_at: createdAt,
    });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.status(201).json({ id: logId, event_type: type, message, created_at: createdAt });
    return;
  }

  db.prepare(
    'INSERT OR IGNORE INTO audit_logs (id, event_type, message, created_at) VALUES (?, ?, ?, ?)'
  ).run(logId, String(type), message, createdAt);
  res.status(201).json({ id: logId, event_type: type, message, created_at: createdAt });
});

app.listen(PORT, () => {
  console.log(
    `BrowserShield Backend running on http://localhost:${PORT} [DB: ${
      supabase ? 'Supabase PostgreSQL' : 'SQLite fallback'
    }]`
  );
});
