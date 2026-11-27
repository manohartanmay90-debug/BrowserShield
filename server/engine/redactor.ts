// server/engine/redactor.ts
import { scanText, DetectedPII } from './piiScanner';
import crypto from 'crypto';
import { PseudonymVaultEntry } from '../types';

/**
 * Full mask replacement for any detected PII value.
 */
export function maskFull(value: string): string {
  return '[REDACTED]';
}

/**
 * Partial mask – keep first and last characters, replace middle with '*'.
 */
export function maskPartial(value: string): string {
  if (value.length <= 2) return '*'.repeat(value.length);
  return value[0] + '*'.repeat(value.length - 2) + value[value.length - 1];
}

/**
 * Deterministic pseudonym generation using HMAC with a server‑side secret.
 * The secret should be supplied via `VAULT_KEY` env var; for now we fallback
 * to a hard‑coded key (not for production).
 */
export function generatePseudonym(value: string): string {
  const secret = process.env.VAULT_KEY || 'hardcoded-development-secret';
  // Use SHA‑256 HMAC – result is hex string, truncate for readability.
  const hmac = crypto.createHmac('sha256', secret).update(value).digest('hex');
  // Return first 12 characters as pseudonym.
  return `pseudo_${hmac.slice(0, 12)}`;
}

/**
 * Redact text according to the selected mode.
 *   - "full": replace with `[REDACTED]`
 *   - "partial": keep first/last chars
 *   - "pseudonym": replace with deterministic pseudonym
 */
export function redactText(text: string, mode: 'full' | 'partial' | 'pseudonym'): string {
  const findings = scanText(text);
  // Sort descending to keep indices stable when replacing.
  const sorted = [...findings].sort((a, b) => b.start - a.start);
  let result = text;
  for (const f of sorted) {
    let replacement: string;
    if (mode === 'full') replacement = maskFull(f.value);
    else if (mode === 'partial') replacement = maskPartial(f.value);
    else replacement = generatePseudonym(f.value);
    result = result.slice(0, f.start) + replacement + result.slice(f.end);
  }
  return result;
}

/**
 * Process CSV content (string) – apply redaction to each cell according to mode.
 * Returns the transformed CSV string.
 */
export function redactCsv(csvContent: string, mode: 'full' | 'partial' | 'pseudonym'): string {
  // Simple split‑by‑commas approach – for production use papaparse.
  const rows = csvContent.split(/\r?\n/).filter(r => r.trim() !== '');
  const processed = rows.map(row => {
    const cells = row.split(',');
    const newCells = cells.map(cell => redactText(cell, mode));
    return newCells.join(',');
  });
  return processed.join('\n');
}

/**
 * Helper to store a pseudonym mapping in the vault table.
 * The key is a SHA‑256 hash of the original value.
 */
export function storePseudonym(value: string, pseudonym: string, db: any): void {
  const keyHash = crypto.createHash('sha256').update(value).digest('hex');
  const secret = process.env.VAULT_KEY || 'hardcoded-development-secret';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(secret, 'utf8'), iv);
  const encrypted = Buffer.concat([cipher.update(pseudonym, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  db.prepare(`INSERT INTO pseudonym_vault (key_hash, encrypted_blob, iv, auth_tag) VALUES (?, ?, ?, ?)`)
    .run(keyHash, encrypted, iv, authTag);
}

/**
 * Retrieve a pseudonym from the vault (if present) and decrypt it.
 */
export function retrievePseudonym(value: string, db: any): string | null {
  const keyHash = crypto.createHash('sha256').update(value).digest('hex');
  const row = db.prepare(`SELECT encrypted_blob, iv, auth_tag FROM pseudonym_vault WHERE key_hash = ?`).get(keyHash);
  if (!row) return null;
  const secret = process.env.VAULT_KEY || 'hardcoded-development-secret';
  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(secret, 'utf8'), row.iv);
  decipher.setAuthTag(row.auth_tag);
  const decrypted = Buffer.concat([decipher.update(row.encrypted_blob), decipher.final()]).toString('utf8');
  return decrypted;
}
