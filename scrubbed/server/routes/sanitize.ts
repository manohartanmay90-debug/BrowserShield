import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import { db } from '../db/database.ts';
import { scanPII } from '../engine/piiScanner.ts';
import { buildPseudonymMap, redactText, sanitizeCsvContent } from '../engine/redactor.ts';
import type { CustomRule, PIICategory, RedactionMode } from '../types/index.ts';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
});

const DEFAULT_CATEGORIES: PIICategory[] = [
  'CREDIT_CARD',
  'IN_PAN',
  'IN_AADHAAR',
  'EMAIL',
  'PHONE',
  'IP_ADDRESS',
  'PHI_MRN',
  'API_SECRET',
  'CUSTOM_TERM',
];

function loadDbRules(): CustomRule[] {
  const rows = db.prepare('SELECT id, term, is_regex FROM custom_rules').all() as Array<{
    id: string;
    term: string;
    is_regex: number;
  }>;
  return rows.map((r) => ({ id: r.id, term: r.term, isRegex: Boolean(r.is_regex) }));
}

// POST /api/v1/sanitize
router.post('/', (req, res) => {
  const {
    text,
    mode = 'full',
    enabledCategories = DEFAULT_CATEGORIES,
    withLabel = false,
    aadhaarStrictVerhoeff = false,
    customRules,
    saveJob = false,
    filename = null,
    policy = 'all',
  } = req.body ?? {};

  if (typeof text !== 'string') {
    res.status(400).json({ error: 'text (string) is required' });
    return;
  }

  const rules = Array.isArray(customRules) ? (customRules as CustomRule[]) : loadDbRules();
  const enabledSet = new Set<PIICategory>(enabledCategories);
  const detection = scanPII(text, { aadhaarStrictVerhoeff, customRules: rules });
  const active = detection.entities.filter((e) => enabledSet.has(e.category));
  const pseudonymMap = mode === 'pseudonym' ? buildPseudonymMap(active) : undefined;

  const sanitizedText = redactText(text, detection.entities, {
    mode: mode as RedactionMode,
    enabledCategories: enabledSet,
    withLabel: Boolean(withLabel),
    pseudonymMap,
  });

  const categoryCounts: Partial<Record<PIICategory, number>> = {};
  for (const e of active) {
    categoryCounts[e.category] = (categoryCounts[e.category] ?? 0) + 1;
  }

  if (saveJob) {
    db.prepare(
      `INSERT INTO sanitization_jobs
        (id, filename, mode, policy, entities_count, rejected_non_luhn, input_chars, sanitized_output)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      filename,
      String(mode),
      String(policy),
      active.length,
      detection.rejectedNonLuhn,
      text.length,
      sanitizedText
    );
  }

  res.json({
    sanitizedText,
    entitiesCount: active.length,
    rejectedNonLuhn: detection.rejectedNonLuhn,
    categoryCounts,
    pseudonymMap,
  });
});

// POST /api/v1/sanitize/file
router.post('/file', upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded (field name: file)' });
    return;
  }

  const mode = (req.body?.mode ?? 'full') as RedactionMode;
  const withLabel = req.body?.withLabel === 'true' || req.body?.withLabel === true;
  const aadhaarStrictVerhoeff =
    req.body?.aadhaarStrictVerhoeff === 'true' || req.body?.aadhaarStrictVerhoeff === true;
  const policy = String(req.body?.policy ?? 'all');

  let enabledCategories = DEFAULT_CATEGORIES;
  if (typeof req.body?.enabledCategories === 'string') {
    try {
      enabledCategories = JSON.parse(req.body.enabledCategories) as PIICategory[];
    } catch {
      // fallback to default
    }
  }

  const rawText = req.file.buffer.toString('utf-8');
  const rules = loadDbRules();
  const enabledSet = new Set<PIICategory>(enabledCategories);
  const isCsv = req.file.originalname.toLowerCase().endsWith('.csv');

  let sanitizedText = '';
  let entitiesCount = 0;
  let rejectedNonLuhn = 0;
  let categoryCounts: Partial<Record<PIICategory, number>> = {};
  let pseudonymMap = undefined;

  if (isCsv) {
    const csvResult = sanitizeCsvContent(rawText, {
      mode,
      enabledCategories: enabledSet,
      withLabel,
      aadhaarStrictVerhoeff,
      customRules: rules,
    });
    sanitizedText = csvResult.sanitizedCsv;
    entitiesCount = csvResult.entitiesCount;
    rejectedNonLuhn = csvResult.rejectedNonLuhn;
    categoryCounts = csvResult.categoryCounts;
    pseudonymMap = mode === 'pseudonym' ? csvResult.pseudonymMap : undefined;
  } else {
    const detection = scanPII(rawText, { aadhaarStrictVerhoeff, customRules: rules });
    const active = detection.entities.filter((e) => enabledSet.has(e.category));
    pseudonymMap = mode === 'pseudonym' ? buildPseudonymMap(active) : undefined;
    sanitizedText = redactText(rawText, detection.entities, {
      mode,
      enabledCategories: enabledSet,
      withLabel,
      pseudonymMap,
    });
    entitiesCount = active.length;
    rejectedNonLuhn = detection.rejectedNonLuhn;
    for (const e of active) {
      categoryCounts[e.category] = (categoryCounts[e.category] ?? 0) + 1;
    }
  }

  const jobId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO sanitization_jobs
      (id, filename, mode, policy, entities_count, rejected_non_luhn, input_chars, sanitized_output)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    jobId,
    req.file.originalname,
    mode,
    policy,
    entitiesCount,
    rejectedNonLuhn,
    rawText.length,
    sanitizedText
  );

  db.prepare(
    'INSERT INTO audit_logs (id, event_type, message) VALUES (?, ?, ?)'
  ).run(
    crypto.randomUUID(),
    'detect',
    `Server sanitized "${req.file.originalname}" (${entitiesCount} entities, ${rejectedNonLuhn} non-Luhn ignored)`
  );

  res.json({
    jobId,
    filename: req.file.originalname,
    sanitizedText,
    entitiesCount,
    rejectedNonLuhn,
    categoryCounts,
    pseudonymMap,
  });
});

export default router;
