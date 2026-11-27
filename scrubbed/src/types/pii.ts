export type PIICategory =
  | 'CREDIT_CARD'
  | 'IN_PAN'
  | 'IN_AADHAAR'
  | 'EMAIL'
  | 'PHONE'
  | 'IP_ADDRESS'
  | 'PHI_MRN'
  | 'API_SECRET'
  | 'CUSTOM_TERM';

export type RedactionMode = 'full' | 'partial' | 'pseudonym';

export type CompliancePresetKey = 'all' | 'dpdp' | 'pci' | 'gdpr' | 'hipaa';

export interface CustomRule {
  id: string;
  term: string;
  isRegex: boolean;
}

export interface PIIEntity {
  id: string;
  category: PIICategory;
  value: string;
  start: number;
  end: number;
  validationNote: string;
}

export interface DetectionResult {
  entities: PIIEntity[];
  rejectedNonLuhn: number;
  text: string;
}

export interface AuditEvent {
  id: string;
  timestamp: Date;
  message: string;
  type: 'load' | 'detect' | 'mode' | 'export' | 'clear' | 'copy' | 'filter' | 'policy';
}

export interface CategoryConfig {
  label: string;
  shortLabel: string;
  bg: string;
  text: string;
  border: string;
  enabled: boolean;
}

export interface PseudonymMap {
  [originalValue: string]: {
    alias: string;
    occurrences: number;
    category: PIICategory;
  };
}

export const COMPLIANCE_PRESETS: Record<
  CompliancePresetKey,
  { label: string; description: string; categories: PIICategory[] }
> = {
  all: {
    label: 'All Rules',
    description: 'Full PII, PHI, and secret sweep',
    categories: [
      'CREDIT_CARD',
      'IN_PAN',
      'IN_AADHAAR',
      'EMAIL',
      'PHONE',
      'IP_ADDRESS',
      'PHI_MRN',
      'API_SECRET',
      'CUSTOM_TERM',
    ],
  },
  dpdp: {
    label: 'India DPDP',
    description: 'PAN, Aadhaar, Phone, Email',
    categories: ['IN_PAN', 'IN_AADHAAR', 'PHONE', 'EMAIL', 'CUSTOM_TERM'],
  },
  pci: {
    label: 'PCI-DSS',
    description: 'Luhn cards & cardholder contact',
    categories: ['CREDIT_CARD', 'EMAIL', 'PHONE', 'CUSTOM_TERM'],
  },
  gdpr: {
    label: 'GDPR',
    description: 'EU personal & network identifiers',
    categories: ['EMAIL', 'PHONE', 'IP_ADDRESS', 'CREDIT_CARD', 'CUSTOM_TERM'],
  },
  hipaa: {
    label: 'HIPAA / PHI',
    description: 'Medical IDs, SSN & patient contact',
    categories: ['PHI_MRN', 'EMAIL', 'PHONE', 'IP_ADDRESS', 'CUSTOM_TERM'],
  },
};

export const CATEGORY_CONFIGS: Record<PIICategory, CategoryConfig> = {
  CREDIT_CARD: {
    label: 'Credit Card',
    shortLabel: 'Card',
    bg: '#FEF3C7',
    text: '#92400E',
    border: '#F59E0B',
    enabled: true,
  },
  IN_PAN: {
    label: 'Indian PAN',
    shortLabel: 'PAN',
    bg: '#FFE4E6',
    text: '#9F1239',
    border: '#F43F5E',
    enabled: true,
  },
  IN_AADHAAR: {
    label: 'Aadhaar',
    shortLabel: 'Aadhaar',
    bg: '#FFE4E6',
    text: '#9F1239',
    border: '#F43F5E',
    enabled: true,
  },
  EMAIL: {
    label: 'Email',
    shortLabel: 'Email',
    bg: '#DBEAFE',
    text: '#1E40AF',
    border: '#3B82F6',
    enabled: true,
  },
  PHONE: {
    label: 'Phone',
    shortLabel: 'Phone',
    bg: '#DBEAFE',
    text: '#1E40AF',
    border: '#3B82F6',
    enabled: true,
  },
  IP_ADDRESS: {
    label: 'IP Address',
    shortLabel: 'IP',
    bg: '#D1FAE5',
    text: '#065F46',
    border: '#10B981',
    enabled: true,
  },
  PHI_MRN: {
    label: 'PHI / MRN / SSN',
    shortLabel: 'PHI',
    bg: '#FCE7F3',
    text: '#9D174D',
    border: '#EC4899',
    enabled: true,
  },
  API_SECRET: {
    label: 'API Key / Secret',
    shortLabel: 'Secret',
    bg: '#FEF3C7',
    text: '#78350F',
    border: '#D97706',
    enabled: true,
  },
  CUSTOM_TERM: {
    label: 'Custom Rule',
    shortLabel: 'Custom',
    bg: '#F3F2EE',
    text: '#141413',
    border: '#575652',
    enabled: true,
  },
};
