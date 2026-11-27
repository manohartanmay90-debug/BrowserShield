import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from '../db/database.ts';

const router = Router();

// GET /api/v1/rules
router.get('/', (_req, res) => {
  const rows = db
    .prepare('SELECT id, term, is_regex, created_at FROM custom_rules ORDER BY created_at ASC')
    .all() as Array<{ id: string; term: string; is_regex: number; created_at: string }>;

  res.json(
    rows.map((r) => ({
      id: r.id,
      term: r.term,
      isRegex: Boolean(r.is_regex),
      createdAt: r.created_at,
    }))
  );
});

// GET /api/v1/rules/policies
router.get('/policies', (_req, res) => {
  const rows = db
    .prepare('SELECT key, label, description, categories_json, updated_at FROM policy_presets')
    .all() as Array<{
    key: string;
    label: string;
    description: string;
    categories_json: string;
    updated_at: string;
  }>;

  res.json(
    rows.map((r) => ({
      key: r.key,
      label: r.label,
      description: r.description,
      categories: JSON.parse(r.categories_json) as string[],
      updatedAt: r.updated_at,
    }))
  );
});

// POST /api/v1/rules
router.post('/', (req, res) => {
  const { id, term, isRegex = false } = req.body ?? {};
  if (typeof term !== 'string' || !term.trim()) {
    res.status(400).json({ error: 'term is required' });
    return;
  }

  const ruleId = typeof id === 'string' && id ? id : crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db.prepare(
    'INSERT OR REPLACE INTO custom_rules (id, term, is_regex, created_at) VALUES (?, ?, ?, ?)'
  ).run(ruleId, term.trim(), isRegex ? 1 : 0, createdAt);

  res.status(201).json({
    id: ruleId,
    term: term.trim(),
    isRegex: Boolean(isRegex),
    createdAt,
  });
});

// DELETE /api/v1/rules/:id
router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM custom_rules WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

export default router;
