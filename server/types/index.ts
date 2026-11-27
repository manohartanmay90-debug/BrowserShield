// server/types/index.ts
export interface SanitizationJob {
  id?: number;
  filename: string | null;
  mode: 'full' | 'partial';
  policy: string; // could be JSON string of rules
  entityCount: number;
  created_at?: string;
}

export interface CustomRule {
  id?: number;
  name: string;
  pattern: string; // regex string
  replacement: string;
  description?: string;
  created_at?: string;
}

export interface AuditLog {
  id?: number;
  job_id: number;
  event: string;
  details?: string;
  timestamp?: string;
}

export interface PseudonymVaultEntry {
  id?: number;
  key_hash: string; // SHA-256 of key identifier
  encrypted_blob: Buffer;
  iv: Buffer;
  auth_tag: Buffer;
  created_at?: string;
}
