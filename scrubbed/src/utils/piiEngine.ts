import type { PIICategory, PIIEntity, DetectionResult, CustomRule } from '../types/pii';

let _entityCounter = 0;
function makeId(): string {
  return `entity-${++_entityCounter}-${Math.random().toString(36).slice(2, 7)}`;
}

// ─── Luhn Algorithm ───────────────────────────────────────────────────────────
export function luhnCheck(numStr: string): boolean {
  const digits = numStr.replace(/\D/g, '');
  if (digits.length < 13) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = parseInt(digits[i], 10);
    if (shouldDouble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

// ─── Verhoeff Algorithm ───────────────────────────────────────────────────────
const verhoeffMultTable: number[][] = [
  [0,1,2,3,4,5,6,7,8,9],
  [1,2,3,4,0,6,7,8,9,5],
  [2,3,4,0,1,7,8,9,5,6],
  [3,4,0,1,2,8,9,5,6,7],
  [4,0,1,2,3,9,5,6,7,8],
  [5,9,8,7,6,0,4,3,2,1],
  [6,5,9,8,7,1,0,4,3,2],
  [7,6,5,9,8,2,1,0,4,3],
  [8,7,6,5,9,3,2,1,0,4],
  [9,8,7,6,5,4,3,2,1,0],
];
const verhoeffPermTable: number[][] = [
  [0,1,2,3,4,5,6,7,8,9],
  [1,5,7,6,2,8,3,0,9,4],
  [5,8,0,3,7,9,6,1,4,2],
  [8,9,1,6,0,4,3,5,2,7],
  [9,4,5,3,1,2,6,8,7,0],
  [4,2,8,6,5,7,3,9,0,1],
  [2,7,9,3,8,0,6,4,1,5],
  [7,0,4,6,9,1,3,2,5,8],
];
const verhoeffInvTable: number[] = [0,4,3,2,1,5,6,7,8,9];

export function verhoeffCheck(numStr: string): boolean {
  const digits = numStr.replace(/\D/g, '');
  let c = 0;
  for (let i = 0; i < digits.length; i++) {
    const p = verhoeffPermTable[i % 8][parseInt(digits[digits.length - 1 - i], 10)];
    c = verhoeffMultTable[c][p];
  }
  return verhoeffInvTable[c] === 0;
}

// ─── Regex Factory ─────────────────────────────────────────────────────────────
function regexCC() { return /\b(\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{1,7}|\d{13,19})\b/g; }
function regexPAN() { return /\b([A-Z]{5}[0-9]{4}[A-Z])\b/g; }
function regexAadhaar() {
  return /(?<![\d-])(?<!\d{4}\s)([2-9]\d{3}[\s-]\d{4}[\s-]\d{4}|[2-9]\d{11})(?![\d-])(?!\s\d{4}\b)/g;
}
function regexEmail() { return /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g; }
function regexPhone() {
  return /(?<!\d)(\+\d{1,3}[\s-]?(?:\(?\d{1,5}\)?[\s-]?){1,3}\d{3,5}|[6-9]\d{9})(?!\d)/g;
}
function regexIPv4() {
  return /\b(25[0-5]|2[0-4]\d|1\d{2}|[1-9]\d|\d)\.(25[0-5]|2[0-4]\d|1\d{2}|[1-9]\d|\d)\.(25[0-5]|2[0-4]\d|1\d{2}|[1-9]\d|\d)\.(25[0-5]|2[0-4]\d|1\d{2}|[1-9]\d|\d)\b/g;
}
function regexIPv6() {
  return /\b(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\b|\b(?:[0-9a-fA-F]{1,4}:)*::(?:[0-9a-fA-F]{1,4}:)*[0-9a-fA-F]{1,4}\b/g;
}
function regexPHI() {
  // Matches US SSN (XXX-XX-XXXX) or Medical Record / Patient IDs (MRN-XXXXXX, PAT-XXXXXX)
  return /\b((?!000|666|9\d{2})\d{3}-(?!00)\d{2}-(?!0000)\d{4}|(?:MRN|PAT|MED)-[A-Z0-9]{5,10})\b/g;
}
function regexSecrets() {
  // Matches common API keys & tokens: Stripe, GitHub, AWS Access Key, OpenAI/Anthropic style keys
  return /\b((?:sk|pk)_(?:live|test)_[a-zA-Z0-9]{12,}|gh[pousr]_[a-zA-Z0-9]{16,}|AKIA[0-9A-Z]{16}|Bearer\s+[a-zA-Z0-9._-]{16,})\b/g;
}

const PAN_HOLDER_CODES = new Set(['P','C','H','A','B','G','J','L','F','T']);

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchAll(
  text: string,
  regex: RegExp,
  category: PIICategory,
  validate: (m: RegExpExecArray) => { valid: boolean; note: string }
): PIIEntity[] {
  const results: PIIEntity[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m[0].length === 0) {
      regex.lastIndex++;
      continue;
    }
    const value = m[0];
    const { valid, note } = validate(m);
    if (valid) {
      results.push({
        id: makeId(),
        category,
        value,
        start: m.index,
        end: m.index + value.length,
        validationNote: note,
      });
    }
  }
  return results;
}

function resolveOverlaps(entities: PIIEntity[]): PIIEntity[] {
  const sorted = [...entities].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    return (b.end - b.start) - (a.end - a.start);
  });
  const resolved: PIIEntity[] = [];
  let lastEnd = -1;
  for (const entity of sorted) {
    if (entity.start >= lastEnd) {
      resolved.push(entity);
      lastEnd = entity.end;
    }
  }
  return resolved;
}

export interface DetectionOptions {
  aadhaarStrictVerhoeff?: boolean;
  customRules?: CustomRule[];
}

export function detectPII(text: string, options: DetectionOptions = {}): DetectionResult {
  const { aadhaarStrictVerhoeff = false, customRules = [] } = options;
  let rejectedNonLuhn = 0;
  const allEntities: PIIEntity[] = [];

  if (!text.trim()) return { entities: [], rejectedNonLuhn: 0, text };

  // 1. Credit Cards
  allEntities.push(...matchAll(text, regexCC(), 'CREDIT_CARD', (m) => {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) return { valid: false, note: 'Length out of range' };
    if (luhnCheck(digits)) {
      return { valid: true, note: `Luhn ✓ (${digits.length} digits)` };
    } else {
      if (digits.length >= 15) rejectedNonLuhn++;
      return { valid: false, note: 'Failed Luhn check' };
    }
  }));

  // 2. Indian PAN
  allEntities.push(...matchAll(text, regexPAN(), 'IN_PAN', (m) => {
    const val = m[0];
    const holderChar = val[3];
    if (PAN_HOLDER_CODES.has(holderChar)) {
      return { valid: true, note: `Holder code: ${holderChar}` };
    }
    return { valid: false, note: `Invalid holder code: ${holderChar}` };
  }));

  // 3. Aadhaar
  allEntities.push(...matchAll(text, regexAadhaar(), 'IN_AADHAAR', (m) => {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length !== 12) return { valid: false, note: 'Not 12 digits' };
    if (digits[0] === '0' || digits[0] === '1') return { valid: false, note: 'Starts with 0 or 1' };
    if (aadhaarStrictVerhoeff) {
      const ok = verhoeffCheck(digits);
      return { valid: ok, note: ok ? 'Verhoeff ✓' : 'Verhoeff ✗' };
    }
    return { valid: true, note: 'Format + word boundary ✓' };
  }));

  // 4. Emails
  allEntities.push(...matchAll(text, regexEmail(), 'EMAIL', () => ({
    valid: true,
    note: 'RFC-5322 pattern ✓',
  })));

  // 5. Phones
  allEntities.push(...matchAll(text, regexPhone(), 'PHONE', (m) => {
    const val = m[0].replace(/\D/g, '');
    if (val.length < 7 || val.length > 15) return { valid: false, note: 'Length invalid' };
    return { valid: true, note: 'Phone pattern ✓' };
  }));

  // 6. IP Addresses
  allEntities.push(...matchAll(text, regexIPv4(), 'IP_ADDRESS', () => ({
    valid: true,
    note: 'IPv4 strict ✓',
  })));
  allEntities.push(...matchAll(text, regexIPv6(), 'IP_ADDRESS', () => ({
    valid: true,
    note: 'IPv6 ✓',
  })));

  // 7. PHI / MRN / SSN
  allEntities.push(...matchAll(text, regexPHI(), 'PHI_MRN', (m) => ({
    valid: true,
    note: m[0].includes('MRN') || m[0].includes('PAT') || m[0].includes('MED')
      ? 'Medical record ID ✓'
      : 'SSN pattern ✓',
  })));

  // 8. API Keys & Secrets
  allEntities.push(...matchAll(text, regexSecrets(), 'API_SECRET', () => ({
    valid: true,
    note: 'Credential / secret token ✓',
  })));

  // 9. Custom Rules
  for (const rule of customRules) {
    if (!rule.term.trim()) continue;
    try {
      const rx = rule.isRegex
        ? new RegExp(rule.term, 'g')
        : new RegExp(`\\b${escapeRegExp(rule.term)}\\b`, 'gi');
      allEntities.push(...matchAll(text, rx, 'CUSTOM_TERM', () => ({
        valid: true,
        note: `Custom rule: ${rule.term}`,
      })));
    } catch {
      // Ignore invalid user regex without crashing
    }
  }

  return { entities: resolveOverlaps(allEntities), rejectedNonLuhn, text };
}
