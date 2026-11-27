import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { getDbStats } from './db/database.ts';
import sanitizeRouter from './routes/sanitize.ts';
import rulesRouter from './routes/rules.ts';
import auditRouter from './routes/audit.ts';
import vaultRouter from './routes/vault.ts';

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 5000;

app.use(helmet());
app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json({ limit: '10mb' }));
app.use(
  '/api',
  rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

// Health check
app.get('/api/v1/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'BrowserShield Backend',
    database: 'SQLite (better-sqlite3)',
    encryption: 'AES-256-GCM',
    ...getDbStats(),
  });
});

// REST Routes
app.use('/api/v1/sanitize', sanitizeRouter);
app.use('/api/v1/rules', rulesRouter);
app.use('/api/v1/audit', auditRouter);
app.use('/api/v1/vault', vaultRouter);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`BrowserShield API server listening on http://0.0.0.0:${PORT}`);
});
