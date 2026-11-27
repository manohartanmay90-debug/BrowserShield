import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, Trash2, FileSpreadsheet, FileText, ShieldCheck, Plus, X, Database, Save } from 'lucide-react';
import { detectPII } from '../utils/piiEngine';
import { redactText, buildPseudonymMap } from '../utils/redactor';
import { readFileAsText, downloadBlob, sanitizedFileName } from '../utils/fileHandlers';
import {
  checkHealth,
  fetchJobs,
  saveJob,
  deleteJob,
  fetchRules,
  createRule,
  removeRule,
  postAudit,
  type SavedJob,
} from '../utils/apiClient';
import {
  CATEGORY_CONFIGS,
  COMPLIANCE_PRESETS,
  type PIICategory,
  type RedactionMode,
  type AuditEvent,
  type CompliancePresetKey,
  type CustomRule,
} from '../types/pii';
import { SAMPLE_TEXT, SAMPLE_CSV, SAMPLE_PHI_TICKET } from '../data/sampleData';
import DiffViewer from './DiffViewer';
import PseudonymDrawer from './PseudonymDrawer';
import AuditLogDrawer from './AuditLogDrawer';
import HistoryDrawer from './HistoryDrawer';
import AnimatedNumber from './AnimatedNumber';

const MODES: { key: RedactionMode; label: string }[] = [
  { key: 'full', label: 'Full Mask' },
  { key: 'partial', label: 'Partial Mask' },
  { key: 'pseudonym', label: 'Consistent Pseudonymization' },
];

function makeAudit(message: string, type: AuditEvent['type']): AuditEvent {
  return { id: crypto.randomUUID(), timestamp: new Date(), message, type };
}

interface SanitizerWorkspaceProps {
  initialText?: string;
  drawerRequest?: 'history' | 'audit' | 'rules' | 'settings' | 'docs' | null;
  onDrawerHandled?: () => void;
}

export default function SanitizerWorkspace({ initialText, drawerRequest, onDrawerHandled }: SanitizerWorkspaceProps) {
  const [inputText, setInputText] = useState(initialText ?? '');
  const [mode, setMode] = useState<RedactionMode>('full');
  const [withLabel, setWithLabel] = useState(false);
  const [aadhaarStrict, setAadhaarStrict] = useState(false);
  const [enabledCategories, setEnabledCategories] = useState<Set<PIICategory>>(
    new Set(Object.keys(CATEGORY_CONFIGS) as PIICategory[])
  );
  const [fileName, setFileName] = useState<string | null>(initialText ? 'sample_support_log.txt' : null);
  const [audit, setAudit] = useState<AuditEvent[]>(() => {
    if (!initialText) return [];
    const initialDetect = detectPII(initialText);
    const events: AuditEvent[] = [
      makeAudit(
        `Loaded sample dataset (${initialText.length.toLocaleString()} chars) from landing page`,
        'load'
      ),
    ];
    if (initialDetect.entities.length > 0) {
      const rejected = initialDetect.rejectedNonLuhn;
      events.unshift(
        makeAudit(
          `Detected ${initialDetect.entities.length} PII ${
            initialDetect.entities.length === 1 ? 'entity' : 'entities'
          }${
            rejected > 0
              ? `; rejected ${rejected} non-Luhn 16-digit string${rejected > 1 ? 's' : ''}`
              : ''
          }`,
          'detect'
        )
      );
    }
    return events;
  });
  const [showAudit, setShowAudit] = useState(false);
  const [showPseudo, setShowPseudo] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [dbConnected, setDbConnected] = useState(false);
  const [dbLabel, setDbLabel] = useState('Local DB');
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [savingJob, setSavingJob] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activePreset, setActivePreset] = useState<CompliancePresetKey | 'custom'>('all');
  const [customRules, setCustomRules] = useState<CustomRule[]>([]);
  const [showRuleInput, setShowRuleInput] = useState(false);
  const [ruleTerm, setRuleTerm] = useState('');
  const [ruleIsRegex, setRuleIsRegex] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const health = await checkHealth();
      if (!active || !health?.ok) return;
      setDbConnected(true);
      setDbLabel(health.database);
      const [jobs, rules] = await Promise.all([fetchJobs(), fetchRules()]);
      if (!active) return;
      setSavedJobs(jobs);
      if (rules.length > 0) setCustomRules(rules);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Open the right drawer when App.tsx sends a request via props
  useEffect(() => {
    if (!drawerRequest) return;
    if (drawerRequest === 'history') setShowHistory(true);
    if (drawerRequest === 'audit') setShowAudit(true);
    if (drawerRequest === 'rules') setShowRuleInput(true);
    // 'settings' and 'docs' can be expanded to their own drawers later
    onDrawerHandled?.();
  }, [drawerRequest]);

  const addAudit = useCallback((msg: string, type: AuditEvent['type']) => {
    const ev = makeAudit(msg, type);
    setAudit((prev) => [ev, ...prev]);
    void postAudit(ev.id, type, msg);
  }, []);

  const recordDetectionAudit = useCallback(
    (text: string, strict: boolean, rules: CustomRule[]) => {
      if (!text.trim()) return;
      const res = detectPII(text, { aadhaarStrictVerhoeff: strict, customRules: rules });
      if (res.entities.length > 0) {
        const rejected = res.rejectedNonLuhn;
        const msg = `Detected ${res.entities.length} PII ${
          res.entities.length === 1 ? 'entity' : 'entities'
        }${
          rejected > 0
            ? `; rejected ${rejected} non-Luhn 16-digit string${rejected > 1 ? 's' : ''}`
            : ''
        }`;
        addAudit(msg, 'detect');
      }
    },
    [addAudit]
  );

  const detection = useMemo(
    () => detectPII(inputText, { aadhaarStrictVerhoeff: aadhaarStrict, customRules }),
    [inputText, aadhaarStrict, customRules]
  );

  const pseudonymMap = useMemo(() => buildPseudonymMap(detection.entities), [detection.entities]);

  const sanitized = useMemo(
    () =>
      redactText(inputText, detection.entities, {
        mode,
        enabledCategories,
        withLabel,
        pseudonymMap,
      }),
    [inputText, detection.entities, mode, enabledCategories, withLabel, pseudonymMap]
  );

  const counts = useMemo(
    () =>
      detection.entities.reduce<Partial<Record<PIICategory, number>>>((acc, e) => {
        acc[e.category] = (acc[e.category] ?? 0) + 1;
        return acc;
      }, {}),
    [detection.entities]
  );

  const unmaskedCount = useMemo(
    () => detection.entities.filter((e) => !enabledCategories.has(e.category)).length,
    [detection.entities, enabledCategories]
  );

  const handleApplyPreset = (presetKey: CompliancePresetKey) => {
    setActivePreset(presetKey);
    const preset = COMPLIANCE_PRESETS[presetKey];
    setEnabledCategories(new Set(preset.categories));
    addAudit(`Applied compliance policy: ${preset.label} (${preset.description})`, 'policy');
  };

  const handleAddCustomRule = async () => {
    const trimmed = ruleTerm.trim();
    if (!trimmed) return;
    const newRule: CustomRule = { id: crypto.randomUUID(), term: trimmed, isRegex: ruleIsRegex };
    setCustomRules((prev) => [...prev, newRule]);
    setRuleTerm('');
    setShowRuleInput(false);
    addAudit(`Added custom redaction rule: "${trimmed}"${ruleIsRegex ? ' (regex)' : ''}`, 'policy');
    if (dbConnected) {
      try {
        await createRule(newRule);
      } catch {
        // Keep local state if DB call fails
      }
    }
  };

  const handleRemoveCustomRule = async (id: string) => {
    const target = customRules.find((r) => r.id === id);
    setCustomRules((prev) => prev.filter((r) => r.id !== id));
    if (target) {
      addAudit(`Removed custom redaction rule: "${target.term}"`, 'policy');
    }
    if (dbConnected) {
      try {
        await removeRule(id);
      } catch {
        // Keep local state
      }
    }
  };

  const handleSaveToDB = async () => {
    if (!sanitized.trim() || !dbConnected) return;
    setSavingJob(true);
    try {
      const saved = await saveJob({
        filename: fileName,
        mode,
        policy: activePreset,
        entitiesCount: detection.entities.length,
        rejectedNonLuhn: detection.rejectedNonLuhn,
        inputChars: inputText.length,
        sanitizedOutput: sanitized,
      });
      setSavedJobs((prev) => [saved, ...prev]);
      addAudit(`Saved sanitized output to SQLite DB (${detection.entities.length} redacted)`, 'export');
    } finally {
      setSavingJob(false);
    }
  };

  const handleDeleteJob = async (id: string) => {
    setSavedJobs((prev) => prev.filter((j) => j.id !== id));
    if (dbConnected) {
      await deleteJob(id);
    }
  };

  const handleLoadSample = () => {
    setInputText(SAMPLE_TEXT);
    setFileName('sample_support_log.txt');
    addAudit(`Loaded sample dataset (${SAMPLE_TEXT.length.toLocaleString()} chars)`, 'load');
    recordDetectionAudit(SAMPLE_TEXT, aadhaarStrict, customRules);
  };

  const handleLoadSampleCSV = () => {
    setInputText(SAMPLE_CSV);
    setFileName('sample_customers.csv');
    addAudit(`Loaded CSV sample (${SAMPLE_CSV.length.toLocaleString()} chars)`, 'load');
    recordDetectionAudit(SAMPLE_CSV, aadhaarStrict, customRules);
  };

  const handleLoadSamplePHI = () => {
    setInputText(SAMPLE_PHI_TICKET);
    setFileName('sample_phi_ticket.txt');
    addAudit(`Loaded HIPAA/PHI ticket sample (${SAMPLE_PHI_TICKET.length.toLocaleString()} chars)`, 'load');
    recordDetectionAudit(SAMPLE_PHI_TICKET, aadhaarStrict, customRules);
  };

  const handleFile = async (file: File) => {
    const text = await readFileAsText(file);
    setInputText(text);
    setFileName(file.name);
    addAudit(`Uploaded file "${file.name}" (${text.length.toLocaleString()} chars)`, 'load');
    recordDetectionAudit(text, aadhaarStrict, customRules);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleModeChange = (newMode: RedactionMode) => {
    setMode(newMode);
    addAudit(`Switched mode to ${MODES.find((m) => m.key === newMode)?.label}`, 'mode');
  };

  const handleInputChange = (t: string) => {
    setInputText(t);
    if (inputTimerRef.current) clearTimeout(inputTimerRef.current);
    inputTimerRef.current = setTimeout(() => {
      recordDetectionAudit(t, aadhaarStrict, customRules);
    }, 600);
  };

  const handleDownload = () => {
    const name = sanitizedFileName(fileName);
    downloadBlob(sanitized, name);
    addAudit(`Downloaded ${name}`, 'export');
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(sanitized).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = sanitized;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    });
    setCopied(true);
    addAudit('Copied sanitized output to clipboard', 'copy');
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleCategory = (cat: PIICategory) => {
    setActivePreset('custom');
    setEnabledCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
    addAudit(`Toggled category filter: ${cat}`, 'filter');
  };

  return (
    <div
      style={{
        background: '#FAF9F6',
        minHeight: 'calc(100vh - 53px)',
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={onDrop}
    >
      <div
        style={{
          maxWidth: 1360,
          margin: '0 auto',
          borderLeft: '1px solid #E4E2DC',
          borderRight: '1px solid #E4E2DC',
          background: '#FFFFFF',
        }}
      >
        {/* ─── Top Control Bar ─────────────────────────────────────────── */}
        <div
          style={{
            borderBottom: '1px solid #E4E2DC',
            background: '#FFFFFF',
            padding: '12px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <motion.button
            whileTap={{ scale: 0.985 }}
            onClick={handleLoadSample}
            style={{
              padding: '6px 12px',
              borderRadius: 3,
              border: '1px solid #E4E2DC',
              background: '#F3F2EE',
              color: '#141413',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'Inter, sans-serif',
            }}
          >
            <FileText size={13} />
            Load Sample Noisy Data
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.985 }}
            onClick={handleLoadSampleCSV}
            style={{
              padding: '6px 12px',
              borderRadius: 3,
              border: '1px solid #E4E2DC',
              background: '#FFFFFF',
              color: '#575652',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'Inter, sans-serif',
            }}
          >
            <FileSpreadsheet size={13} />
            Sample CSV
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.985 }}
            onClick={handleLoadSamplePHI}
            style={{
              padding: '6px 12px',
              borderRadius: 3,
              border: '1px solid #E4E2DC',
              background: '#FFFFFF',
              color: '#575652',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'Inter, sans-serif',
            }}
          >
            <ShieldCheck size={13} />
            Sample PHI Ticket
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.985 }}
            onClick={() => fileRef.current?.click()}
            style={{
              padding: '6px 12px',
              borderRadius: 3,
              border: '1px solid #E4E2DC',
              background: '#FFFFFF',
              color: '#141413',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'Inter, sans-serif',
            }}
          >
            <Upload size={13} />
            Upload .txt / .csv
          </motion.button>
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.csv"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files?.[0]) handleFile(e.target.files[0]);
              e.target.value = '';
            }}
          />

          {fileName && (
            <span
              style={{
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: 11,
                color: '#575652',
                paddingLeft: 4,
              }}
            >
              {fileName}
            </span>
          )}

          <div style={{ flex: 1 }} />

          {/* Segmented Mode Control */}
          <div
            style={{
              display: 'flex',
              gap: 2,
              position: 'relative',
              background: '#F3F2EE',
              borderRadius: 3,
              padding: 2,
              border: '1px solid #E4E2DC',
            }}
          >
            {MODES.map((m) => (
              <button
                key={m.key}
                onClick={() => handleModeChange(m.key)}
                style={{
                  position: 'relative',
                  padding: '5px 12px',
                  borderRadius: 2,
                  border: 'none',
                  background: 'transparent',
                  color: mode === m.key ? '#141413' : '#575652',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  zIndex: 1,
                  whiteSpace: 'nowrap',
                  fontFamily: 'Inter, sans-serif',
                }}
              >
                {mode === m.key && (
                  <motion.div
                    layoutId="mode-pill"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: '#FFFFFF',
                      border: '1px solid #E4E2DC',
                      borderRadius: 2,
                      zIndex: -1,
                    }}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                {m.label}
              </button>
            ))}
          </div>

          {mode === 'full' && (
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                color: '#575652',
                cursor: 'pointer',
                fontFamily: 'Inter, sans-serif',
              }}
            >
              <input
                type="checkbox"
                checked={withLabel}
                onChange={(e) => setWithLabel(e.target.checked)}
              />
              Category labels
            </label>
          )}

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              color: '#575652',
              cursor: 'pointer',
              fontFamily: 'Inter, sans-serif',
            }}
          >
            <input
              type="checkbox"
              checked={aadhaarStrict}
              onChange={(e) => setAadhaarStrict(e.target.checked)}
            />
            Aadhaar Verhoeff
          </label>

          <motion.button
            whileTap={{ scale: 0.985 }}
            onClick={() => {
              setInputText('');
              setFileName(null);
              addAudit('Cleared input', 'clear');
            }}
            title="Clear Input"
            style={{
              padding: '6px 10px',
              borderRadius: 3,
              border: '1px solid #E4E2DC',
              background: '#FFFFFF',
              color: '#575652',
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              fontFamily: 'Inter, sans-serif',
            }}
          >
            <Trash2 size={13} />
            Clear
          </motion.button>
        </div>

        {/* ─── Compliance Policy & Custom Rules Bar ────────────────────── */}
        <div
          style={{
            borderBottom: '1px solid #E4E2DC',
            background: '#FFFFFF',
            padding: '8px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: '#575652',
              fontFamily: '"JetBrains Mono", monospace',
              letterSpacing: '0.08em',
              marginRight: 4,
            }}
          >
            POLICY
          </span>
          {(Object.keys(COMPLIANCE_PRESETS) as CompliancePresetKey[]).map((key) => {
            const p = COMPLIANCE_PRESETS[key];
            const isSelected = activePreset === key;
            return (
              <motion.button
                key={key}
                whileTap={{ scale: 0.985 }}
                onClick={() => handleApplyPreset(key)}
                title={p.description}
                style={{
                  padding: '4px 10px',
                  borderRadius: 2,
                  border: `1px solid ${isSelected ? '#141413' : '#E4E2DC'}`,
                  background: isSelected ? '#141413' : '#FAF9F6',
                  color: isSelected ? '#FAF9F6' : '#575652',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: '"JetBrains Mono", monospace',
                }}
              >
                {p.label}
              </motion.button>
            );
          })}

          <div style={{ width: 1, height: 18, background: '#E4E2DC', margin: '0 4px' }} />

          <motion.button
            whileTap={{ scale: 0.985 }}
            onClick={() => setShowRuleInput((v) => !v)}
            style={{
              padding: '4px 10px',
              borderRadius: 2,
              border: '1px solid #E4E2DC',
              background: showRuleInput ? '#F3F2EE' : '#FFFFFF',
              color: '#141413',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              fontFamily: 'Inter, sans-serif',
            }}
          >
            <Plus size={12} />
            Custom Rule
          </motion.button>

          {customRules.map((rule) => (
            <span
              key={rule.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '3px 8px',
                borderRadius: 2,
                border: '1px solid #575652',
                background: '#F3F2EE',
                fontSize: 11,
                fontFamily: '"JetBrains Mono", monospace',
                color: '#141413',
              }}
            >
              {rule.isRegex ? `/${rule.term}/` : rule.term}
              <button
                onClick={() => handleRemoveCustomRule(rule.id)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 0,
                  display: 'flex',
                  color: '#575652',
                }}
              >
                <X size={11} />
              </button>
            </span>
          ))}

          <div style={{ flex: 1 }} />

          {inputText.trim().length > 0 && (
            <span
              style={{
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: 11,
                fontWeight: 600,
                padding: '3px 9px',
                borderRadius: 2,
                border: `1px solid ${unmaskedCount === 0 ? '#10B981' : '#F59E0B'}`,
                background: unmaskedCount === 0 ? '#D1FAE5' : '#FEF3C7',
                color: unmaskedCount === 0 ? '#065F46' : '#92400E',
              }}
            >
              {unmaskedCount === 0
                ? 'PRE-LLM READY · 100% DETECTED MASKED'
                : `${unmaskedCount} DETECTED ENTITY UNMASKED`}
            </span>
          )}
        </div>

        <AnimatePresence>
          {showRuleInput && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              style={{ overflow: 'hidden', borderBottom: '1px solid #E4E2DC', background: '#F3F2EE' }}
            >
              <div style={{ padding: '10px 20px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={ruleTerm}
                  onChange={(e) => setRuleTerm(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddCustomRule()}
                  placeholder="Enter proprietary keyword, project codename, or regex..."
                  style={{
                    flex: '1 1 260px',
                    padding: '6px 10px',
                    borderRadius: 3,
                    border: '1px solid #E4E2DC',
                    background: '#FFFFFF',
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: 12,
                    color: '#141413',
                    outline: 'none',
                  }}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#575652', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={ruleIsRegex}
                    onChange={(e) => setRuleIsRegex(e.target.checked)}
                  />
                  Regex
                </label>
                <motion.button
                  whileTap={{ scale: 0.985 }}
                  onClick={handleAddCustomRule}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 3,
                    border: '1px solid #1D4ED8',
                    background: '#1D4ED8',
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Add Rule
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ─── Category Filter & Telemetry Strip ───────────────────────── */}
        <div
          style={{
            borderBottom: '1px solid #E4E2DC',
            background: '#FAF9F6',
            padding: '8px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: '#575652',
              fontFamily: '"JetBrains Mono", monospace',
              letterSpacing: '0.08em',
              marginRight: 4,
            }}
          >
            ENTITIES
          </span>
          {(Object.keys(CATEGORY_CONFIGS) as PIICategory[]).map((cat) => {
            const cfg = CATEGORY_CONFIGS[cat];
            const count = counts[cat] ?? 0;
            const active = enabledCategories.has(cat);
            return (
              <motion.button
                key={cat}
                whileTap={{ scale: 0.985 }}
                onClick={() => toggleCategory(cat)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '3px 9px',
                  borderRadius: 2,
                  border: `1px solid ${active ? cfg.border : '#E4E2DC'}`,
                  background: active ? cfg.bg : '#F3F2EE',
                  color: active ? cfg.text : '#575652',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: '"JetBrains Mono", monospace',
                  fontVariantNumeric: 'tabular-nums',
                  opacity: count === 0 && active ? 0.65 : 1,
                }}
              >
                <span>{cfg.shortLabel}</span>
                <span
                  style={{
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  <AnimatedNumber value={count} />
                </span>
              </motion.button>
            );
          })}

          <AnimatePresence>
            {detection.rejectedNonLuhn > 0 && (
              <motion.span
                key="non-luhn-badge"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                style={{
                  padding: '3px 9px',
                  borderRadius: 2,
                  border: '1px solid #F59E0B',
                  background: '#FEF3C7',
                  color: '#92400E',
                  fontSize: 11,
                  fontWeight: 600,
                  fontFamily: '"JetBrains Mono", monospace',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <AnimatedNumber value={detection.rejectedNonLuhn} /> non-Luhn 16-digit ID
                {detection.rejectedNonLuhn > 1 ? 's' : ''} ignored
              </motion.span>
            )}
          </AnimatePresence>

          <div style={{ flex: 1 }} />

          <AnimatePresence>
            {mode === 'pseudonym' && (
              <motion.button
                key="mapping-btn"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                whileTap={{ scale: 0.985 }}
                onClick={() => setShowPseudo(true)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 3,
                  border: '1px solid #1D4ED8',
                  background: '#DBEAFE',
                  color: '#1E40AF',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'Inter, sans-serif',
                }}
              >
                View Mapping Table
              </motion.button>
            )}
          </AnimatePresence>

          {dbConnected && inputText.trim().length > 0 && (
            <motion.button
              whileTap={{ scale: 0.985 }}
              onClick={handleSaveToDB}
              disabled={savingJob}
              style={{
                padding: '5px 12px',
                borderRadius: 3,
                border: '1px solid #10B981',
                background: '#D1FAE5',
                color: '#065F46',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontFamily: 'Inter, sans-serif',
              }}
            >
              <Save size={12} />
              {savingJob ? 'Saving...' : 'Save to DB'}
            </motion.button>
          )}

          <motion.button
            whileTap={{ scale: 0.985 }}
            onClick={() => setShowHistory(true)}
            style={{
              padding: '5px 12px',
              borderRadius: 3,
              border: '1px solid #E4E2DC',
              background: '#FFFFFF',
              color: '#141413',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontFamily: 'Inter, sans-serif',
            }}
          >
            <Database size={12} color={dbConnected ? '#10B981' : '#575652'} />
            DB History (<AnimatedNumber value={savedJobs.length} />)
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.985 }}
            onClick={() => setShowAudit(true)}
            style={{
              padding: '5px 12px',
              borderRadius: 3,
              border: '1px solid #E4E2DC',
              background: '#FFFFFF',
              color: '#141413',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: 'Inter, sans-serif',
            }}
          >
            Audit Log (<AnimatedNumber value={audit.length} />)
          </motion.button>
        </div>

        {/* ─── Drag Overlay ─────────────────────────────────────────────── */}
        {isDragging && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(250,249,246,0.92)',
              border: '2px dashed #1D4ED8',
              zIndex: 100,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 16,
              fontFamily: '"JetBrains Mono", monospace',
              fontWeight: 700,
              color: '#1D4ED8',
              pointerEvents: 'none',
            }}
          >
            DROP .TXT OR .CSV FILE TO PARSE IN MEMORY
          </div>
        )}

        {/* ─── Synchronized Side-by-Side Diff ──────────────────────────── */}
        <DiffViewer
          inputText={inputText}
          sanitizedText={sanitized}
          entities={detection.entities}
          enabledCategories={enabledCategories}
          mode={mode}
          withLabel={withLabel}
          pseudonymMap={pseudonymMap}
          onInputChange={handleInputChange}
          onCopy={handleCopy}
          onDownload={handleDownload}
          copied={copied}
        />
      </div>

      {/* ─── Drawers ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showPseudo && (
          <PseudonymDrawer
            pseudonymMap={pseudonymMap}
            onClose={() => setShowPseudo(false)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showAudit && (
          <AuditLogDrawer
            events={audit}
            onClose={() => setShowAudit(false)}
            onExportAudit={() => addAudit('Exported audit log (.json)', 'export')}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showHistory && (
          <HistoryDrawer
            jobs={savedJobs}
            dbConnected={dbConnected}
            dbLabel={dbLabel}
            onClose={() => setShowHistory(false)}
            onDelete={handleDeleteJob}
            onCopyOutput={(text) => {
              navigator.clipboard.writeText(text);
              addAudit('Copied saved sanitized output from DB history', 'copy');
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
