// server/engine/piiScanner.ts
import { Request } from 'express';

// Simple regex-based scanner for common PII types
export const regexes = {
  email: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
  phone: /\b\+?\d{1,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}\b/g,
  ip: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
  // Simple credit card (Luhn) placeholder – real implementation can be added later
  creditCard: /\b(?:\d[ -]*?){13,16}\b/g,
  // Add other patterns as needed (PAN, SSN, etc.)
};

export type DetectedPII = {
  type: keyof typeof regexes;
  value: string;
  start: number;
  end: number;
};

export function scanText(text: string): DetectedPII[] {
  const findings: DetectedPII[] = [];
  for (const [type, rgx] of Object.entries(regexes) as [keyof typeof regexes, RegExp][]) {
    let match: RegExpExecArray | null;
    const re = new RegExp(rgx, 'g');
    while ((match = re.exec(text)) !== null) {
      findings.push({
        type,
        value: match[0],
        start: match.index,
        end: match.index + match[0].length,
      });
    }
  }
  return findings;
}

// Helper to be used by routes – returns mask/replacement based on mode
export function redactFindings(text: string, findings: DetectedPII[], mode: 'full' | 'partial' = 'full'): string {
  let result = text;
  // Process in reverse order to keep indexes stable
  const sorted = [...findings].sort((a, b) => b.start - a.start);
  for (const f of sorted) {
    const replacement = mode === 'full' ? '[REDACTED]' : f.value[0] + '*'.repeat(f.value.length - 2) + f.value[f.value.length - 1];
    result = result.slice(0, f.start) + replacement + result.slice(f.end);
  }
  return result;
}
