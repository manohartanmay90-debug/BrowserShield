import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from '../db/database.ts';

const router = Router();

// GET /api/v1/audit
router.get('/', (_req, res) => {
  const rows = db
    .prepare('SELECT id, event_type, message, metadata_json, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 200')
    .all();
  res.json(rows);
});

// POST /api/v1/audit
router.post('/', (req, res) => {
  const { id, type = 'detect', message, metadata = null } = req.body ?? {};
  if (typeof message !== 'string' || !message.trim()) {
    res.status(400).json({ error: 'message is required' });
    return;
  }
  const logId = typeof id === 'string' && id ? id : crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db.prepare(
    'INSERT OR IGNORE INTO audit_logs (id, event_type, message, metadata_json, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(logId, String(type), message.trim(), metadata ? JSON.stringify(metadata) : null, createdAt);

  res.status(201).json({ id: logId, event_type: type, message: message.trim(), created_at: createdAt });
});

// GET /api/v1/audit/export — Compliance report export
router.get('/export', (_req, res) => {
  const logs = db
    .prepare('SELECT id, event_type, message, created_at FROM audit_logs ORDER BY created_at DESC')
    .all();
  const jobsCount = (db.prepare('SELECT COUNT(*) as count FROM sanitization_jobs').get() as { count: number }).count;

  const report = {
    service: 'BrowserShield Compliance Report',
    exportedAt: new Date().toISOString(),
    totalSanitizedJobs: jobsCount,
    totalAuditEvents: logs.length,
    events: logs,
  };

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="browsershield_compliance_report.json"');
  res.send(JSON.stringify(report, null, 2));
});

// GET /api/v1/audit/jobs — Saved sanitization job history (sanitized outputs only)
router.get('/jobs', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM sanitization_jobs ORDER BY created_at DESC LIMIT 50')
    .all();
  res.json(rows);
});

// POST /api/v1/audit/jobs
router.post('/jobs', (req, res) => {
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

// DELETE /api/v1/audit/jobs/:id
router.delete('/jobs/:id', (req, res) => {
  db.prepare('DELETE FROM sanitization_jobs WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

export default router;
