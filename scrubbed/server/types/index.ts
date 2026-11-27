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

export interface CustomRule {
  id: string;
  term: string;
  isRegex: boolean;
  createdAt?: string;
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

export interface PseudonymMap {
  [originalValue: string]: {
    alias: string;
    occurrences: number;
    category: PIICategory;
  };
}

export interface SanitizeRequest {
  text: string;
  mode?: RedactionMode;
  enabledCategories?: PIICategory[];
  withLabel?: boolean;
  aadhaarStrictVerhoeff?: boolean;
  customRules?: CustomRule[];
}

export interface SanitizeResponse {
  sanitizedText: string;
  entitiesCount: number;
  rejectedNonLuhn: number;
  categoryCounts: Partial<Record<PIICategory, number>>;
  pseudonymMap?: PseudonymMap;
}
