import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from '../db/database.ts';

const router = Router();

// Derive deterministic 256-bit key from VAULT_SECRET or local machine fallback
const RAW_SECRET = process.env.VAULT_SECRET ?? 'browsershield-local-vault-key-v1';
const VAULT_KEY = crypto.createHash('sha256').update(RAW_SECRET).digest();

function encryptPayload(plaintext: string): { iv: string; authTag: string; ciphertext: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', VAULT_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertext: encrypted.toString('hex'),
  };
}

function decryptPayload(ivHex: string, authTagHex: string, ciphertextHex: string): string {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    VAULT_KEY,
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ciphertextHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

// GET /api/v1/vault — List encrypted vault metadata (never returns plaintext keys in list)
router.get('/', (_req, res) => {
  const rows = db
    .prepare('SELECT id, label, entries_count, created_at FROM encrypted_vault ORDER BY created_at DESC LIMIT 30')
    .all();
  res.json(rows);
});

// POST /api/v1/vault — Encrypt and store a session pseudonym mapping table
router.post('/', (req, res) => {
  const { label = 'Session Mapping', mapping } = req.body ?? {};
  if (!mapping || typeof mapping !== 'object') {
    res.status(400).json({ error: 'mapping object is required' });
    return;
  }

  const entriesCount = Object.keys(mapping).length;
  const { iv, authTag, ciphertext } = encryptPayload(JSON.stringify(mapping));
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db.prepare(
    'INSERT INTO encrypted_vault (id, label, iv, auth_tag, ciphertext, entries_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, String(label), iv, authTag, ciphertext, entriesCount, createdAt);

  res.status(201).json({
    id,
    label: String(label),
    entries_count: entriesCount,
    algorithm: 'AES-256-GCM',
    created_at: createdAt,
  });
});

// GET /api/v1/vault/:id — Decrypt and return a stored pseudonym mapping
router.get('/:id', (req, res) => {
  const row = db
    .prepare('SELECT * FROM encrypted_vault WHERE id = ?')
    .get(req.params.id) as
    | { id: string; label: string; iv: string; auth_tag: string; ciphertext: string; entries_count: number; created_at: string }
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'Vault entry not found' });
    return;
  }

  try {
    const plaintext = decryptPayload(row.iv, row.auth_tag, row.ciphertext);
    res.json({
      id: row.id,
      label: row.label,
      entries_count: row.entries_count,
      created_at: row.created_at,
      mapping: JSON.parse(plaintext),
    });
  } catch {
    res.status(500).json({ error: 'Failed to decrypt vault payload' });
  }
});

// DELETE /api/v1/vault/:id
router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM encrypted_vault WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

export default router;
