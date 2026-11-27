import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Lock,
  Cpu,
  KeyRound,
  ChevronDown,
  ArrowRight,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import { detectPII } from '../utils/piiEngine';
import { buildPseudonymMap, fullMask, partialMask, pseudonymize } from '../utils/redactor';
import { CATEGORY_CONFIGS, type PIIEntity, type RedactionMode } from '../types/pii';
import { useScrollReveal } from '../hooks/useScrollReveal';

const MODES: { key: RedactionMode; label: string; desc: string }[] = [
  { key: 'full', label: 'Full Mask', desc: 'Replace with [CATEGORY_REDACTED]' },
  { key: 'partial', label: 'Partial Mask', desc: 'Retain last 4 or domain context' },
  { key: 'pseudonym', label: 'Pseudonymize', desc: 'Deterministic USER_01 / PAN_01' },
];

const DEMO_TEXT = `Ticket #4821 — vikram.mehta@finserve.in
PAN: ABCPE1234F | Phone: +91 98765 43210
Card: 4532-0151-1283-0366 | MRN: MRN-849201
Order Ref: 9912-4401-8823-1104 (tracking)`;

const FAQS = [
  {
    q: 'Does any text or uploaded file leave my browser?',
    a: 'No. File parsing uses the browser FileReader API, detection runs in pure TypeScript, and downloads are generated via in-memory Blobs. Zero network requests are made.',
  },
  {
    q: 'How does Scrubbed avoid false positives on 16-digit order IDs?',
    a: 'Every 13-to-19 digit sequence is checked with the Luhn mod-10 checksum. Non-Luhn numbers like tracking IDs (9912-4401-8823-1104) are ignored and reported separately.',
  },
  {
    q: 'Why use Consistent Pseudonymization instead of Full Mask?',
    a: 'When debugging support tickets or feeding logs to an LLM, replacing repeated emails with USER_01 preserves relational context across lines without exposing real identities.',
  },
  {
    q: 'Which compliance frameworks and custom rules are supported?',
    a: 'Built-in policy presets cover India DPDP, PCI-DSS, GDPR, and HIPAA/PHI, plus an inline custom keyword/regex rule builder for proprietary internal terms.',
  },
];

function renderTokenizedOutput(
  text: string,
  entities: PIIEntity[],
  mode: RedactionMode,
  pseudonymMap: ReturnType<typeof buildPseudonymMap>
) {
  const sorted = [...entities].sort((a, b) => a.start - b.start);
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let idx = 0;

  for (const entity of sorted) {
    if (entity.start > cursor) {
      parts.push(<span key={`out-${cursor}`}>{text.slice(cursor, entity.start)}</span>);
    }
    const token =
      mode === 'full'
        ? fullMask(entity, true)
        : mode === 'partial'
          ? partialMask(entity)
          : pseudonymize(entity, pseudonymMap);

    const cfg = CATEGORY_CONFIGS[entity.category];
    const delay = idx * 0.03;
    idx++;
    parts.push(
      <motion.span
        key={`tok-${mode}-${entity.id}`}
        initial={{ opacity: 0, y: 2, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 440, damping: 32, delay }}
        style={{
          display: 'inline-block',
          background: mode === 'pseudonym' ? '#EFF6FF' : '#F3F2EE',
          color: mode === 'pseudonym' ? '#1D4ED8' : '#141413',
          border: `1px solid ${mode === 'pseudonym' ? '#93C5FD' : cfg.border}`,
          borderRadius: 3,
          padding: '0 5px',
          fontSize: '0.94em',
          fontWeight: 600,
        }}
      >
        {token}
      </motion.span>
    );
    cursor = entity.end;
  }
  if (cursor < text.length) {
    parts.push(<span key="out-end">{text.slice(cursor)}</span>);
  }
  return parts;
}

export default function LandingPage({
  onLaunch,
  onLoadSample,
}: {
  onLaunch: () => void;
  onLoadSample: () => void;
}) {
  const [mode, setMode] = useState<RedactionMode>('full');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const detection = useMemo(() => detectPII(DEMO_TEXT), []);
  const pseudonymMap = useMemo(() => buildPseudonymMap(detection.entities), [detection.entities]);

  // Scroll-triggered animations for all sections
  useScrollReveal('.anim-section');

  return (
    <div style={{ background: '#FAF9F6', color: '#141413' }}>
      {/* ─── Centered Editorial Hero ──────────────────────────────────── */}
      <section
        style={{
          maxWidth: 1120,
          margin: '0 auto',
          padding: '72px 24px 40px',
          textAlign: 'center',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '4px 12px',
            borderRadius: 999,
            border: '1px solid #E4E2DC',
            background: '#FFFFFF',
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: 11,
            color: '#575652',
            marginBottom: 24,
          }}
        >
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10B981' }} />
          CLIENT-SIDE PII & PHI SANITIZER v1.0
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 34, delay: 0.04 }}
          style={{
            fontSize: 'clamp(38px, 5vw, 60px)',
            fontWeight: 800,
            lineHeight: 1.06,
            letterSpacing: '-0.035em',
            color: '#0F172A',
            maxWidth: 760,
            margin: '0 auto 20px',
          }}
        >
          Scrub sensitive data{' '}
          <span style={{ color: '#0284C7' }}>before it leaves.</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 34, delay: 0.08 }}
          style={{
            fontSize: 16,
            lineHeight: 1.65,
            color: '#575652',
            maxWidth: 620,
            margin: '0 auto 32px',
          }}
        >
          Paste support tickets, CSV exports, or server logs to detect and redact emails, phones, IPs,
          Indian PAN/Aadhaar IDs, PHI medical records, API secrets, and Luhn-verified cards—strictly
          in browser memory.
        </motion.p>

        {/* Centered CTA buttons */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 34, delay: 0.12 }}
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 14,
            flexWrap: 'wrap',
            marginBottom: 56,
          }}
        >
          <motion.button
            whileTap={{ scale: 0.985 }}
            onClick={onLaunch}
            style={{
              padding: '12px 24px',
              borderRadius: 999,
              border: 'none',
              background: '#0284C7',
              color: '#FFFFFF',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontFamily: 'Inter, sans-serif',
            }}
          >
            Launch Workspace
            <ArrowRight size={15} />
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.985 }}
            onClick={onLoadSample}
            style={{
              padding: '12px 22px',
              borderRadius: 999,
              border: '1px solid #E4E2DC',
              background: '#FFFFFF',
              color: '#141413',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: 'Inter, sans-serif',
            }}
          >
            Load Sample Data
          </motion.button>
        </motion.div>

        {/* 4-Column Metric Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: 24,
            maxWidth: 820,
            margin: '0 auto 56px',
            padding: '24px 0',
            borderTop: '1px solid #E4E2DC',
            borderBottom: '1px solid #E4E2DC',
          }}
        >
          {[
            { big: '0 KB', sub: 'Sent over network' },
            { big: '9 Types', sub: 'PII, PHI & secrets' },
            { big: 'Luhn', sub: 'Mod-10 card check' },
            { big: '3 Modes', sub: 'Mask & pseudonymize' },
          ].map((stat) => (
            <div key={stat.big}>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  color: '#0F172A',
                }}
              >
                {stat.big}
              </div>
              <div style={{ fontSize: 12, color: '#575652', marginTop: 4 }}>{stat.sub}</div>
            </div>
          ))}
        </div>

        {/* ─── Product Mockup Showcase (with Floating Status Callouts) ─── */}
        <div id="preview" style={{ position: 'relative', maxWidth: 960, margin: '0 auto' }}>
          {/* Floating callout pills */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: 12,
              padding: '0 12px',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 12px',
                borderRadius: 8,
                border: '1px solid #E4E2DC',
                background: '#FFFFFF',
                fontSize: 12,
                fontWeight: 600,
                color: '#141413',
              }}
            >
              <span
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 4,
                  background: '#FEF3C7',
                  color: '#92400E',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: 10,
                }}
              >
                0
              </span>
              {detection.rejectedNonLuhn} non-Luhn 16-digit ID ignored
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 12px',
                borderRadius: 8,
                border: '1px solid #E4E2DC',
                background: '#FFFFFF',
                fontSize: 12,
                fontWeight: 600,
                color: '#141413',
              }}
            >
              <span
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 4,
                  background: '#DBEAFE',
                  color: '#1E40AF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CheckCircle2 size={12} />
              </span>
              Pre-LLM Intake Screening Active
            </div>
          </div>

          {/* App Window Mockup */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 34, delay: 0.14 }}
            style={{
              background: '#FFFFFF',
              border: '1px solid #E4E2DC',
              borderRadius: 12,
              overflow: 'hidden',
              textAlign: 'left',
            }}
          >
            {/* Window Top Bar */}
            <div
              style={{
                padding: '10px 16px',
                borderBottom: '1px solid #E4E2DC',
                background: '#F3F2EE',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#E4E2DC' }} />
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#E4E2DC' }} />
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#E4E2DC' }} />
                <span
                  style={{
                    marginLeft: 8,
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: 11,
                    color: '#575652',
                  }}
                >
                  BrowserShield / intake-sandbox
                </span>
              </div>

              <span
                style={{
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: 10,
                  fontWeight: 600,
                  color: '#065F46',
                  background: '#D1FAE5',
                  border: '1px solid #10B981',
                  padding: '2px 8px',
                  borderRadius: 4,
                }}
              >
                {detection.entities.length} ENTITIES REDACTED
              </span>
            </div>

            {/* Split Sidebar + Live Diff Content */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '220px 1fr',
              }}
              className="swiss-diff-grid"
            >
              {/* Left Sidebar Mode Selector */}
              <div
                style={{
                  borderRight: '1px solid #E4E2DC',
                  padding: 16,
                  background: '#FAF9F6',
                }}
              >
                <div
                  style={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: 10,
                    fontWeight: 700,
                    color: '#575652',
                    letterSpacing: '0.06em',
                    marginBottom: 10,
                  }}
                >
                  REDACTION MODE
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {MODES.map((m) => {
                    const active = mode === m.key;
                    return (
                      <button
                        key={m.key}
                        onClick={() => setMode(m.key)}
                        style={{
                          position: 'relative',
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 6,
                          border: `1px solid ${active ? '#0284C7' : '#E4E2DC'}`,
                          background: active ? '#EFF6FF' : '#FFFFFF',
                          cursor: 'pointer',
                        }}
                      >
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: active ? '#1D4ED8' : '#141413',
                          }}
                        >
                          {m.label}
                        </div>
                        <div style={{ fontSize: 11, color: '#575652', marginTop: 2 }}>{m.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Live Output Pane */}
              <div style={{ padding: 20 }}>
                <div style={{ marginBottom: 16 }}>
                  <div
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: 10,
                      color: '#575652',
                      marginBottom: 6,
                      letterSpacing: '0.06em',
                    }}
                  >
                    RAW INTAKE SNIPPET
                  </div>
                  <pre
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: 12,
                      lineHeight: 1.7,
                      color: '#575652',
                      background: '#FAF9F6',
                      border: '1px solid #E4E2DC',
                      borderRadius: 6,
                      padding: 12,
                      whiteSpace: 'pre-wrap',
                      margin: 0,
                    }}
                  >
                    {DEMO_TEXT}
                  </pre>
                </div>

                <div>
                  <div
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: 10,
                      color: '#1D4ED8',
                      fontWeight: 700,
                      marginBottom: 6,
                      letterSpacing: '0.06em',
                    }}
                  >
                    SANITIZED OUTPUT ({mode.toUpperCase()})
                  </div>
                  <AnimatePresence mode="wait">
                    <motion.pre
                      key={mode}
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -3 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      style={{
                        fontFamily: '"JetBrains Mono", monospace',
                        fontSize: 12,
                        lineHeight: 1.75,
                        color: '#141413',
                        background: '#FFFFFF',
                        border: '1px solid #E4E2DC',
                        borderRadius: 6,
                        padding: 12,
                        whiteSpace: 'pre-wrap',
                        margin: 0,
                      }}
                    >
                      {renderTokenizedOutput(DEMO_TEXT, detection.entities, mode, pseudonymMap)}
                    </motion.pre>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── Section 2: Proof Architecture (3-Column Clean Blocks) ──────── */}
      <section
        id="architecture"
        className="anim-section"
        style={{
          maxWidth: 1120,
          margin: '0 auto',
          padding: '72px 24px',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <div
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: 11,
              color: '#0284C7',
              fontWeight: 700,
              letterSpacing: '0.08em',
              marginBottom: 10,
            }}
          >
            PROOF ARCHITECTURE
          </div>
          <h2
            style={{
              fontSize: 32,
              fontWeight: 800,
              letterSpacing: '-0.025em',
              color: '#0F172A',
              margin: '0 0 10px',
            }}
          >
            Deterministic client-side sanitization
          </h2>
          <p style={{ fontSize: 15, color: '#575652', maxWidth: 520, margin: '0 auto' }}>
            Every regex matcher, checksum validator, and overlap resolver executes synchronously in your
            local JavaScript runtime.
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 24,
          }}
        >
          {[
            {
              icon: <Lock size={16} />,
              bg: '#DBEAFE',
              color: '#1D4ED8',
              title: 'Zero-Egress Runtime',
              points: [
                'In-memory FileReader & Blob APIs',
                'No analytics, cookies, or API calls',
                'Works offline once loaded',
              ],
            },
            {
              icon: <Cpu size={16} />,
              bg: '#FCE7F3',
              color: '#9D174D',
              title: 'Checksum Verification',
              points: [
                'Luhn mod-10 filters out 16-digit order IDs',
                'Optional Verhoeff validation for Aadhaar',
                'Deterministic span overlap resolver',
              ],
            },
            {
              icon: <KeyRound size={16} />,
              bg: '#FEF3C7',
              color: '#92400E',
              title: 'Consistent Aliasing',
              points: [
                'Maps recurring entities to USER_01, PAN_01',
                'Preserves relational context for debugging',
                'Exportable JSON mapping key & audit log',
              ],
            },
          ].map((block) => (
            <div
              key={block.title}
              style={{
                background: '#FFFFFF',
                border: '1px solid #E4E2DC',
                borderRadius: 8,
                padding: 28,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 6,
                  background: block.bg,
                  color: block.color,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 16,
                }}
              >
                {block.icon}
              </div>
              <h3
                style={{
                  fontSize: 16,
                  fontWeight: 700,
                  color: '#0F172A',
                  marginBottom: 12,
                  letterSpacing: '-0.015em',
                }}
              >
                {block.title}
              </h3>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {block.points.map((pt) => (
                  <li
                    key={pt}
                    style={{
                      fontSize: 13,
                      color: '#575652',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span style={{ color: '#0284C7', fontWeight: 700 }}>—</span>
                    {pt}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Section 3: High-Contrast Dark Navy Intake Pipeline ─────────── */}
      <section
        id="pipeline"
        className="anim-section"
        style={{
          background: '#0B193C',
          color: '#FFFFFF',
          padding: '72px 24px',
        }}
      >
        <div style={{ maxWidth: 860, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <div
              style={{
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: 11,
                color: '#7DD3FC',
                letterSpacing: '0.08em',
                marginBottom: 10,
              }}
            >
              HOW YOUR DATA STAYS LOCAL
            </div>
            <h2
              style={{
                fontSize: 30,
                fontWeight: 800,
                letterSpacing: '-0.025em',
                margin: 0,
              }}
            >
              Intake-layer screening before any downstream handoff
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 36 }}>
            {[
              {
                num: '01',
                title: 'Ingest Raw Support Tickets, CSVs, or Logs',
                desc: 'Drop .txt or .csv files or paste directly—parsed strictly in browser memory.',
              },
              {
                num: '02',
                title: 'Screen PII, PHI, Secrets & Custom Rules',
                desc: 'Apply GDPR, HIPAA, PCI-DSS, or India DPDP policy presets with mathematical checksums.',
              },
              {
                num: '03',
                title: 'Inspect Diff & Export Sanitized Output',
                desc: 'Verify every token chip side-by-side, then copy or download with an audit log.',
              },
            ].map((step) => (
              <div
                key={step.num}
                style={{
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  borderRadius: 8,
                  padding: '18px 22px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                }}
              >
                <span
                  style={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#0B193C',
                    background: '#7DD3FC',
                    padding: '6px 10px',
                    borderRadius: 6,
                  }}
                >
                  {step.num}
                </span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 3 }}>{step.title}</div>
                  <div style={{ fontSize: 13, color: '#CBD5E1' }}>{step.desc}</div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ textAlign: 'center' }}>
            <motion.button
              whileTap={{ scale: 0.985 }}
              onClick={onLaunch}
              style={{
                padding: '11px 24px',
                borderRadius: 999,
                border: 'none',
                background: '#FFFFFF',
                color: '#0B193C',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
                fontFamily: 'Inter, sans-serif',
              }}
            >
              Open Sanitizer Workspace →
            </motion.button>
          </div>
        </div>
      </section>

      {/* ─── Section 4: 6-Item Compliance & Capability Grid (3×2) ──────── */}
      <section
        id="compliance"
        className="anim-section"
        style={{
          maxWidth: 1120,
          margin: '0 auto',
          padding: '72px 24px',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <h2
            style={{
              fontSize: 28,
              fontWeight: 800,
              letterSpacing: '-0.025em',
              color: '#0F172A',
              margin: '0 0 8px',
            }}
          >
            Built-in compliance & entity coverage
          </h2>
          <p style={{ fontSize: 14, color: '#575652' }}>
            Switch policies in one click or combine custom keyword and regex rules.
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '32px 40px',
          }}
        >
          {[
            {
              title: 'India DPDP & UIDAI',
              desc: 'Strict 10-character PAN holder code validation and 12-digit Aadhaar format + Verhoeff checksums.',
            },
            {
              title: 'PCI-DSS Card Screening',
              desc: 'Luhn mod-10 verification catches real 13–19 digit cards while ignoring non-Luhn order IDs.',
            },
            {
              title: 'HIPAA / PHI Protection',
              desc: 'Detects medical record IDs (MRN/PAT/MED) and SSN patterns before logs reach external tools.',
            },
            {
              title: 'GDPR Personal Data',
              desc: 'Strips RFC-5322 emails, international phone numbers, and strict IPv4/IPv6 network addresses.',
            },
            {
              title: 'API Keys & Secrets',
              desc: 'Identifies Stripe keys, GitHub tokens, AWS access keys, and Bearer headers in pasted logs.',
            },
            {
              title: 'Custom Pattern Rules',
              desc: 'Add proprietary project codenames, client names, or custom regexes on the fly.',
            },
          ].map((item) => (
            <div
              key={item.title}
              style={{
                borderTop: '1px solid #E4E2DC',
                paddingTop: 18,
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', marginBottom: 6 }}>
                {item.title}
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.6, color: '#575652' }}>{item.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Section 5: 2×2 Workflow Use Cases ─────────────────────────── */}
      <section
        style={{
          background: '#FFFFFF',
          borderTop: '1px solid #E4E2DC',
          borderBottom: '1px solid #E4E2DC',
          padding: '64px 24px',
        }}
      >
        <div style={{ maxWidth: 1000, margin: '0 auto' }}>
          <h2
            style={{
              fontSize: 26,
              fontWeight: 800,
              letterSpacing: '-0.025em',
              color: '#0F172A',
              textAlign: 'center',
              marginBottom: 36,
            }}
          >
            From raw tickets to safe downstream analysis
          </h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 16,
            }}
          >
            {[
              {
                tag: 'SUPPORT OPS',
                title: 'Sanitize ServiceNow & Zendesk exports before sharing',
                btn: 'Load Support Sample',
                action: onLoadSample,
              },
              {
                tag: 'PRE-LLM PROMPTS',
                title: 'Strip customer PII & API secrets before pasting into AI chats',
                btn: 'Open Workspace',
                action: onLaunch,
              },
              {
                tag: 'DATA & QA',
                title: 'Preserve relational debugging context with USER_01 aliases',
                btn: 'Try Pseudonymization',
                action: onLoadSample,
              },
              {
                tag: 'COMPLIANCE AUDIT',
                title: 'Export timestamped session logs and JSON mapping keys locally',
                btn: 'Launch Tool',
                action: onLaunch,
              },
            ].map((card) => (
              <div
                key={card.title}
                style={{
                  background: '#FAF9F6',
                  border: '1px solid #E4E2DC',
                  borderRadius: 8,
                  padding: 22,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 14,
                }}
              >
                <div>
                  <span
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: 10,
                      fontWeight: 700,
                      color: '#0284C7',
                      letterSpacing: '0.06em',
                    }}
                  >
                    {card.tag}
                  </span>
                  <div
                    style={{
                      fontSize: 15,
                      fontWeight: 700,
                      color: '#0F172A',
                      marginTop: 6,
                      lineHeight: 1.4,
                    }}
                  >
                    {card.title}
                  </div>
                </div>
                <button
                  onClick={card.action}
                  style={{
                    alignSelf: 'flex-start',
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: '#1D4ED8',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontFamily: 'Inter, sans-serif',
                  }}
                >
                  <FileText size={12} />
                  {card.btn} →
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Section 6: FAQ Accordion ──────────────────────────────────── */}
      <section
        id="faq"
        className="anim-section"
        style={{
          maxWidth: 760,
          margin: '0 auto',
          padding: '64px 24px 80px',
        }}
      >
        <h2
          style={{
            fontSize: 26,
            fontWeight: 800,
            letterSpacing: '-0.025em',
            color: '#0F172A',
            textAlign: 'center',
            marginBottom: 32,
          }}
        >
          Have questions?
        </h2>

        <div style={{ borderTop: '1px solid #E4E2DC' }}>
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} style={{ borderBottom: '1px solid #E4E2DC' }}>
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  style={{
                    width: '100%',
                    background: 'none',
                    border: 'none',
                    padding: '18px 0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 16,
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontSize: 14,
                    fontWeight: 600,
                    color: '#0F172A',
                    fontFamily: 'Inter, sans-serif',
                  }}
                >
                  <span>{item.q}</span>
                  <motion.span
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    style={{ display: 'inline-flex', color: '#575652' }}
                  >
                    <ChevronDown size={16} />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      style={{ overflow: 'hidden' }}
                    >
                      <p
                        style={{
                          fontSize: 13,
                          lineHeight: 1.65,
                          color: '#575652',
                          paddingBottom: 18,
                        }}
                      >
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        <div
          style={{
            marginTop: 40,
            textAlign: 'center',
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: 11,
            color: '#575652',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <ShieldCheck size={13} color="#10B981" />
          BrowserShield · 100% Client-Side PII &amp; PHI Sanitization
        </div>
      </section>
    </div>
  );
}
