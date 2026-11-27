import Papa from 'papaparse';
import type { PIIEntity, PIICategory, PseudonymMap, RedactionMode, CustomRule } from '../types/index.ts';
import { scanPII } from './piiScanner.ts';

const ALIAS_PREFIX: Record<PIICategory, string> = {
  EMAIL: 'USER',
  IN_PAN: 'PAN',
  IN_AADHAAR: 'AADHAAR',
  CREDIT_CARD: 'CARD',
  PHONE: 'PHONE',
  IP_ADDRESS: 'IP',
  PHI_MRN: 'PHI',
  API_SECRET: 'SECRET',
  CUSTOM_TERM: 'TERM',
};

export function fullMask(entity: PIIEntity, withLabel: boolean): string {
  if (!withLabel) return '[REDACTED]';
  const labels: Record<PIICategory, string> = {
    EMAIL: 'EMAIL_REDACTED',
    IN_PAN: 'PAN_REDACTED',
    IN_AADHAAR: 'AADHAAR_REDACTED',
    CREDIT_CARD: 'CARD_REDACTED',
    PHONE: 'PHONE_REDACTED',
    IP_ADDRESS: 'IP_REDACTED',
    PHI_MRN: 'PHI_REDACTED',
    API_SECRET: 'SECRET_REDACTED',
    CUSTOM_TERM: 'CUSTOM_REDACTED',
  };
  return `[${labels[entity.category]}]`;
}

export function partialMask(entity: PIIEntity): string {
  const val = entity.value;
  switch (entity.category) {
    case 'CREDIT_CARD':
      return `XXXX-XXXX-XXXX-${val.replace(/\D/g, '').slice(-4)}`;
    case 'IN_AADHAAR':
      return `XXXX-XXXX-${val.replace(/\D/g, '').slice(-4)}`;
    case 'IN_PAN':
      return val.length >= 3 ? `${val.slice(0, 2)}${'*'.repeat(val.length - 3)}${val.slice(-1)}` : val;
    case 'EMAIL': {
      const atIdx = val.indexOf('@');
      return atIdx > 0 ? `${val[0]}***${val.slice(atIdx)}` : val;
    }
    case 'PHONE': {
      const last4 = val.replace(/\D/g, '').slice(-4);
      if (val.startsWith('+')) {
        const cc = val.match(/^\+(\d{1,3})/)?.[1] ?? '';
        return `+${cc}-XXXXXX${last4}`;
      }
      return `XXXXXX${last4}`;
    }
    case 'IP_ADDRESS': {
      if (val.includes(':')) {
        return val.replace(/[0-9a-fA-F]+(?=:[0-9a-fA-F]+:[0-9a-fA-F]+$)/, 'XXXX');
      }
      const octets = val.split('.');
      return `${octets[0]}.${octets[1]}.XXX.XXX`;
    }
    case 'PHI_MRN':
      return `XXX-XX-${val.slice(-4)}`;
    case 'API_SECRET':
      return val.length > 10 ? `${val.slice(0, 6)}...${val.slice(-4)}` : '****';
    case 'CUSTOM_TERM':
      return val.length > 2 ? `${val[0]}${'*'.repeat(val.length - 1)}` : '***';
    default:
      return '[REDACTED]';
  }
}

export function buildPseudonymMap(
  entities: PIIEntity[],
  existingMap: PseudonymMap = {}
): PseudonymMap {
  const map: PseudonymMap = { ...existingMap };
  const counters: Partial<Record<PIICategory, number>> = {};

  for (const entry of Object.values(map)) {
    counters[entry.category] = Math.max(counters[entry.category] ?? 0, 1);
  }

  for (const entity of entities) {
    if (map[entity.value]) {
      map[entity.value] = {
        ...map[entity.value],
        occurrences: map[entity.value].occurrences + 1,
      };
    } else {
      const prefix = ALIAS_PREFIX[entity.category];
      counters[entity.category] = (counters[entity.category] ?? 0) + 1;
      const alias = `${prefix}_${String(counters[entity.category]).padStart(2, '0')}`;
      map[entity.value] = { alias, occurrences: 1, category: entity.category };
    }
  }
  return map;
}

export function redactText(
  text: string,
  entities: PIIEntity[],
  options: {
    mode: RedactionMode;
    enabledCategories: Set<PIICategory>;
    withLabel?: boolean;
    pseudonymMap?: PseudonymMap;
  }
): string {
  const { mode, enabledCategories, withLabel = false, pseudonymMap = {} } = options;
  const active = entities.filter((e) => enabledCategories.has(e.category));
  if (active.length === 0) return text;

  const sorted = [...active].sort((a, b) => b.start - a.start);
  let result = text;
  for (const entity of sorted) {
    const replacement =
      mode === 'full'
        ? fullMask(entity, withLabel)
        : mode === 'partial'
          ? partialMask(entity)
          : pseudonymMap[entity.value]?.alias ?? '[PSEUDONYM]';
    result = result.slice(0, entity.start) + replacement + result.slice(entity.end);
  }
  return result;
}

export function sanitizeCsvContent(
  csvText: string,
  options: {
    mode: RedactionMode;
    enabledCategories: Set<PIICategory>;
    withLabel?: boolean;
    aadhaarStrictVerhoeff?: boolean;
    customRules?: CustomRule[];
  }
): {
  sanitizedCsv: string;
  entitiesCount: number;
  rejectedNonLuhn: number;
  categoryCounts: Partial<Record<PIICategory, number>>;
  pseudonymMap: PseudonymMap;
} {
  const parsed = Papa.parse<string[]>(csvText, { skipEmptyLines: false });
  let entitiesCount = 0;
  let rejectedNonLuhn = 0;
  const categoryCounts: Partial<Record<PIICategory, number>> = {};
  let pseudonymMap: PseudonymMap = {};

  const sanitizedRows = parsed.data.map((row) =>
    row.map((cell) => {
      if (!cell || !cell.trim()) return cell;
      const res = scanPII(cell, {
        aadhaarStrictVerhoeff: options.aadhaarStrictVerhoeff,
        customRules: options.customRules,
      });
      rejectedNonLuhn += res.rejectedNonLuhn;
      const active = res.entities.filter((e) => options.enabledCategories.has(e.category));
      if (active.length === 0) return cell;

      entitiesCount += active.length;
      for (const e of active) {
        categoryCounts[e.category] = (categoryCounts[e.category] ?? 0) + 1;
      }
      if (options.mode === 'pseudonym') {
        pseudonymMap = buildPseudonymMap(active, pseudonymMap);
      }
      return redactText(cell, res.entities, {
        mode: options.mode,
        enabledCategories: options.enabledCategories,
        withLabel: options.withLabel,
        pseudonymMap,
      });
    })
  );

  return {
    sanitizedCsv: Papa.unparse(sanitizedRows),
    entitiesCount,
    rejectedNonLuhn,
    categoryCounts,
    pseudonymMap,
  };
}
