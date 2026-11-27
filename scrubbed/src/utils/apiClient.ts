import type { CustomRule, PseudonymMap } from '../types/pii';

const API_BASE = '/api/v1';

export interface SavedJob {
  id: string;
  filename: string | null;
  mode: string;
  policy: string;
  entities_count: number;
  rejected_non_luhn: number;
  input_chars: number;
  sanitized_output: string;
  created_at: string;
}

export interface HealthStatus {
  ok: boolean;
  service: string;
  database: string;
  encryption?: string;
  jobs?: number;
  rules?: number;
  audits?: number;
  vault?: number;
}

export async function checkHealth(): Promise<HealthStatus | null> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) return null;
    return (await res.json()) as HealthStatus;
  } catch {
    return null;
  }
}

export async function fetchJobs(): Promise<SavedJob[]> {
  const res = await fetch(`${API_BASE}/audit/jobs`);
  if (!res.ok) throw new Error('Failed to fetch jobs');
  return (await res.json()) as SavedJob[];
}

export async function saveJob(payload: {
  filename: string | null;
  mode: string;
  policy: string;
  entitiesCount: number;
  rejectedNonLuhn: number;
  inputChars: number;
  sanitizedOutput: string;
}): Promise<SavedJob> {
  const res = await fetch(`${API_BASE}/audit/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to save job');
  return (await res.json()) as SavedJob;
}

export async function deleteJob(id: string): Promise<void> {
  await fetch(`${API_BASE}/audit/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchRules(): Promise<CustomRule[]> {
  const res = await fetch(`${API_BASE}/rules`);
  if (!res.ok) throw new Error('Failed to fetch rules');
  return (await res.json()) as CustomRule[];
}

export async function createRule(rule: CustomRule): Promise<CustomRule> {
  const res = await fetch(`${API_BASE}/rules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rule),
  });
  if (!res.ok) throw new Error('Failed to save rule');
  return (await res.json()) as CustomRule;
}

export async function removeRule(id: string): Promise<void> {
  await fetch(`${API_BASE}/rules/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function postAudit(id: string, type: string, message: string): Promise<void> {
  try {
    await fetch(`${API_BASE}/audit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, type, message }),
    });
  } catch {
    // Ignore when backend is offline
  }
}

export async function saveEncryptedVault(label: string, mapping: PseudonymMap) {
  const res = await fetch(`${API_BASE}/vault`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ label, mapping }),
  });
  if (!res.ok) throw new Error('Failed to store encrypted mapping');
  return (await res.json()) as { id: string; algorithm: string; entries_count: number };
}

export async function sanitizeFileOnServer(
  file: File,
  options: { mode: string; policy: string; enabledCategories: string[]; withLabel: boolean; aadhaarStrictVerhoeff: boolean }
) {
  const form = new FormData();
  form.append('file', file);
  form.append('mode', options.mode);
  form.append('policy', options.policy);
  form.append('enabledCategories', JSON.stringify(options.enabledCategories));
  form.append('withLabel', String(options.withLabel));
  form.append('aadhaarStrictVerhoeff', String(options.aadhaarStrictVerhoeff));

  const res = await fetch(`${API_BASE}/sanitize/file`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error('Server file sanitization failed');
  return (await res.json()) as {
    jobId: string;
    filename: string;
    sanitizedText: string;
    entitiesCount: number;
    rejectedNonLuhn: number;
  };
}
