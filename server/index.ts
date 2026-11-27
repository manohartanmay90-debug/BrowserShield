// server/index.ts
import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import path from 'path';
import db from './db/database';
import { SanitizationJob } from './types';
import { redactText, redactCsv } from './engine/redactor';

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(cors());
app.use(helmet());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(
  rateLimit({
    windowMs: 60_000, // 1 minute
    max: 120, // limit each IP to 120 requests per window
    standardHeaders: true,
    legacyHeaders: false,
  })
);

// Health check
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', port: PORT, db: 'sqlite', now: new Date().toISOString() });
});

// Multer for file uploads (memory storage)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }); // 10 MB limit

// POST /api/v1/sanitize – raw text
app.post('/api/v1/sanitize', (req: Request, res: Response) => {
  const { text, mode = 'full' } = req.body as { text: string; mode?: 'full' | 'partial' | 'pseudonym' };
  if (typeof text !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid \"text\" field' });
  }
  const sanitized = redactText(text, mode);
  // Record job
  const stmt = db.prepare(`INSERT INTO sanitization_jobs (filename, mode, policy, entity_count) VALUES (?, ?, ?, ?)`);
  const entityCount = (text.match(/\[REDACTED\]/g) || []).length;
  stmt.run(null, mode, JSON.stringify({}), entityCount);
  res.json({ sanitized, mode });
});

// POST /api/v1/sanitize/file – CSV or TXT file upload
app.post('/api/v1/sanitize/file', upload.single('file'), (req: Request, res: Response) => {
  if (!req.file) return res.status(400).json({ error: 'File not provided' });
  const mode = (req.body.mode as string) || 'full';
  const originalName = req.file.originalname;
  const ext = path.extname(originalName).toLowerCase();
  let processed: string;
  if (ext === '.csv') {
    const csv = req.file.buffer.toString('utf8');
    processed = redactCsv(csv, mode as any);
  } else {
    const txt = req.file.buffer.toString('utf8');
    processed = redactText(txt, mode as any);
  }
  // Store job record
  const stmt = db.prepare(`INSERT INTO sanitization_jobs (filename, mode, policy, entity_count) VALUES (?, ?, ?, ?)`);
  const entityCount = (processed.match(/\[REDACTED\]/g) || []).length;
  stmt.run(originalName, mode, JSON.stringify({}), entityCount);
  // Return processed content as plain text (or CSV)
  res.setHeader('Content-Type', ext === '.csv' ? 'text/csv' : 'text/plain');
  res.send(processed);
});

// Placeholder routes for future extensions (rules, audit, vault)
app.use('/api/v1', (req, _res, next) => {
  // future route modules can be mounted here
  next();
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`BrowserShield backend listening on http://0.0.0.0:${PORT}`);
});
