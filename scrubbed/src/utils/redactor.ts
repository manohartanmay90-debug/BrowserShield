import type { PIIEntity, PIICategory, PseudonymMap, RedactionMode } from '../types/pii';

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
  if (withLabel) {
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
  return '[REDACTED]';
}

export function partialMask(entity: PIIEntity): string {
  const val = entity.value;
  switch (entity.category) {
    case 'CREDIT_CARD': {
      const digits = val.replace(/\D/g, '');
      const last4 = digits.slice(-4);
      return `XXXX-XXXX-XXXX-${last4}`;
    }
    case 'IN_AADHAAR': {
      const digits = val.replace(/\D/g, '');
      const last4 = digits.slice(-4);
      return `XXXX-XXXX-${last4}`;
    }
    case 'IN_PAN': {
      if (val.length >= 3) {
        const first2 = val.slice(0, 2);
        const last1 = val.slice(-1);
        const stars = '*'.repeat(val.length - 3);
        return `${first2}${stars}${last1}`;
      }
      return val;
    }
    case 'EMAIL': {
      const atIdx = val.indexOf('@');
      if (atIdx > 0) {
        const first = val[0];
        const domain = val.slice(atIdx);
        return `${first}***${domain}`;
      }
      return val;
    }
    case 'PHONE': {
      const digits = val.replace(/\D/g, '');
      const last4 = digits.slice(-4);
      if (val.startsWith('+')) {
        const ccMatch = val.match(/^\+(\d{1,3})/);
        const cc = ccMatch ? `+${ccMatch[1]}` : '+';
        return `${cc}-XXXXXX${last4}`;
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
    case 'PHI_MRN': {
      const last4 = val.slice(-4);
      return `XXX-XX-${last4}`;
    }
    case 'API_SECRET': {
      if (val.length > 10) {
        return `${val.slice(0, 6)}...${val.slice(-4)}`;
      }
      return '****';
    }
    case 'CUSTOM_TERM': {
      return val.length > 2 ? `${val[0]}${'*'.repeat(val.length - 1)}` : '***';
    }
    default:
      return '[REDACTED]';
  }
}

export function buildPseudonymMap(entities: PIIEntity[]): PseudonymMap {
  const map: PseudonymMap = {};
  const counters: Partial<Record<PIICategory, number>> = {};

  for (const entity of entities) {
    if (map[entity.value]) {
      map[entity.value].occurrences++;
    } else {
      const prefix = ALIAS_PREFIX[entity.category];
      counters[entity.category] = (counters[entity.category] ?? 0) + 1;
      const count = counters[entity.category]!;
      const alias = `${prefix}_${String(count).padStart(2, '0')}`;
      map[entity.value] = {
        alias,
        occurrences: 1,
        category: entity.category,
      };
    }
  }
  return map;
}

export function pseudonymize(entity: PIIEntity, map: PseudonymMap): string {
  return map[entity.value]?.alias ?? '[PSEUDONYM]';
}

export interface RedactionOptions {
  mode: RedactionMode;
  enabledCategories: Set<PIICategory>;
  withLabel?: boolean;
  pseudonymMap?: PseudonymMap;
}

export function redactText(
  text: string,
  entities: PIIEntity[],
  options: RedactionOptions
): string {
  const { mode, enabledCategories, withLabel = false, pseudonymMap = {} } = options;

  const active = entities.filter((e) => enabledCategories.has(e.category));
  if (active.length === 0) return text;

  const sorted = [...active].sort((a, b) => b.start - a.start);

  let result = text;
  for (const entity of sorted) {
    let replacement: string;
    if (mode === 'full') {
      replacement = fullMask(entity, withLabel);
    } else if (mode === 'partial') {
      replacement = partialMask(entity);
    } else {
      replacement = pseudonymize(entity, pseudonymMap);
    }
    result = result.slice(0, entity.start) + replacement + result.slice(entity.end);
  }
  return result;
}
