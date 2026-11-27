import { useRef, useState } from 'react';
import { Copy, Download, CheckCircle2, Eye, Edit3 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { PIIEntity, PIICategory, RedactionMode, PseudonymMap } from '../types/pii';
import { CATEGORY_CONFIGS } from '../types/pii';
import { fullMask, partialMask, pseudonymize } from '../utils/redactor';

interface DiffViewerProps {
  inputText: string;
  sanitizedText: string;
  entities: PIIEntity[];
  enabledCategories: Set<PIICategory>;
  mode: RedactionMode;
  withLabel: boolean;
  pseudonymMap: PseudonymMap;
  onInputChange: (t: string) => void;
  onCopy: () => void;
  onDownload: () => void;
  copied: boolean;
}

function AnnotatedText({
  text,
  entities,
  enabledCategories,
}: {
  text: string;
  entities: PIIEntity[];
  enabledCategories: Set<PIICategory>;
}) {
  const active = entities
    .filter((e) => enabledCategories.has(e.category))
    .sort((a, b) => a.start - b.start);

  const segments: React.ReactNode[] = [];
  let cursor = 0;

  for (const entity of active) {
    if (entity.start > cursor) {
      segments.push(<span key={`plain-${cursor}`}>{text.slice(cursor, entity.start)}</span>);
    }
    const cfg = CATEGORY_CONFIGS[entity.category];
    segments.push(
      <span
        key={entity.id}
        title={`${cfg.label} • ${entity.validationNote}`}
        style={{
          background: cfg.bg,
          color: cfg.text,
          border: `1px solid ${cfg.border}`,
          borderRadius: 2,
          padding: '0 3px',
          cursor: 'help',
          fontFamily: '"JetBrains Mono", monospace',
        }}
      >
        {text.slice(entity.start, entity.end)}
      </span>
    );
    cursor = entity.end;
  }

  if (cursor < text.length) {
    segments.push(<span key="plain-end">{text.slice(cursor)}</span>);
  }

  return <>{segments}</>;
}

function SanitizedTokenizedText({
  text,
  entities,
  enabledCategories,
  mode,
  withLabel,
  pseudonymMap,
}: {
  text: string;
  entities: PIIEntity[];
  enabledCategories: Set<PIICategory>;
  mode: RedactionMode;
  withLabel: boolean;
  pseudonymMap: PseudonymMap;
}) {
  const active = entities
    .filter((e) => enabledCategories.has(e.category))
    .sort((a, b) => a.start - b.start);

  const segments: React.ReactNode[] = [];
  let cursor = 0;

  for (const entity of active) {
    if (entity.start > cursor) {
      segments.push(<span key={`s-plain-${cursor}`}>{text.slice(cursor, entity.start)}</span>);
    }
    const replacement =
      mode === 'full'
        ? fullMask(entity, withLabel)
        : mode === 'partial'
          ? partialMask(entity)
          : pseudonymize(entity, pseudonymMap);

    const cfg = CATEGORY_CONFIGS[entity.category];
    segments.push(
      <motion.span
        key={`chip-${mode}-${entity.id}`}
        initial={{ opacity: 0.4, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
        title={`${cfg.label} (${entity.validationNote})`}
        style={{
          display: 'inline-block',
          background: mode === 'pseudonym' ? '#EFF6FF' : '#F3F2EE',
          color: mode === 'pseudonym' ? '#1D4ED8' : '#141413',
          border: `1px solid ${mode === 'pseudonym' ? '#93C5FD' : cfg.border}`,
          borderRadius: 2,
          padding: '0 4px',
          fontFamily: '"JetBrains Mono", monospace',
          fontWeight: 600,
        }}
      >
        {replacement}
      </motion.span>
    );
    cursor = entity.end;
  }

  if (cursor < text.length) {
    segments.push(<span key="s-plain-end">{text.slice(cursor)}</span>);
  }

  return <>{segments}</>;
}

function LineNumbers({ count }: { count: number }) {
  return (
    <div
      style={{
        fontFamily: '"JetBrains Mono", monospace',
        fontVariantNumeric: 'tabular-nums',
        fontSize: 11,
        color: '#A8A69F',
        lineHeight: '21px',
        textAlign: 'right',
        paddingRight: 12,
        paddingLeft: 10,
        userSelect: 'none',
        minWidth: 44,
        paddingTop: 14,
        paddingBottom: 14,
        borderRight: '1px solid #F3F2EE',
        background: '#FAF9F6',
      }}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>{i + 1}</div>
      ))}
    </div>
  );
}

export default function DiffViewer({
  inputText,
  sanitizedText,
  entities,
  enabledCategories,
  mode,
  withLabel,
  pseudonymMap,
  onInputChange,
  onCopy,
  onDownload,
  copied,
}: DiffViewerProps) {
  const [leftView, setLeftView] = useState<'edit' | 'inspect'>('edit');
  const leftScrollRef = useRef<HTMLDivElement>(null);
  const rightScrollRef = useRef<HTMLDivElement>(null);

  const syncScroll = (src: 'left' | 'right') => {
    if (src === 'left' && leftScrollRef.current && rightScrollRef.current) {
      rightScrollRef.current.scrollTop = leftScrollRef.current.scrollTop;
    }
    if (src === 'right' && leftScrollRef.current && rightScrollRef.current) {
      leftScrollRef.current.scrollTop = rightScrollRef.current.scrollTop;
    }
  };

  const inputLines = Math.max(20, inputText ? inputText.split('\n').length : 1);
  const outputLines = Math.max(20, sanitizedText ? sanitizedText.split('\n').length : 1);

  return (
    <div
      className="swiss-diff-grid"
      style={{
        borderBottom: '1px solid #E4E2DC',
        background: '#FFFFFF',
      }}
    >
      {/* ── Left Pane: RAW INPUT ── */}
      <div
        className="swiss-diff-left"
        style={{
          borderRight: '1px solid #E4E2DC',
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
        }}
      >
        <div
          style={{
            borderBottom: '1px solid #E4E2DC',
            padding: '8px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#F3F2EE',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: '#141413',
              }}
            >
              RAW INPUT
            </span>
            <span
              style={{
                fontFamily: '"JetBrains Mono", monospace',
                fontVariantNumeric: 'tabular-nums',
                fontSize: 10,
                color: '#575652',
              }}
            >
              {inputText.length.toLocaleString()} chars
            </span>
          </div>

          {/* Edit / Annotated Inspector Toggle */}
          <div
            style={{
              display: 'flex',
              background: '#E4E2DC',
              padding: 2,
              borderRadius: 3,
              gap: 2,
              position: 'relative',
            }}
          >
            {([
              { key: 'edit', label: 'Edit', icon: <Edit3 size={11} /> },
              { key: 'inspect', label: 'Annotated Inspector', icon: <Eye size={11} /> },
            ] as const).map((tab) => (
              <button
                key={tab.key}
                onClick={() => setLeftView(tab.key)}
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '3px 8px',
                  borderRadius: 2,
                  border: 'none',
                  background: 'transparent',
                  color: leftView === tab.key ? '#141413' : '#575652',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                  zIndex: 1,
                  fontFamily: 'Inter, sans-serif',
                }}
              >
                {leftView === tab.key && (
                  <motion.div
                    layoutId="raw-view-pill"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: '#FFFFFF',
                      borderRadius: 2,
                      zIndex: -1,
                    }}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div
          ref={leftScrollRef}
          onScroll={() => syncScroll('left')}
          style={{ display: 'flex', flex: 1, overflowY: 'auto', height: 540 }}
        >
          <LineNumbers count={inputLines} />
          <AnimatePresence mode="wait">
            {leftView === 'edit' ? (
              <motion.textarea
                key="raw-edit"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.12 }}
                value={inputText}
                onChange={(e) => onInputChange(e.target.value)}
                placeholder="Paste support tickets, CSV exports, or server logs here — or drop a .txt / .csv file..."
                spellCheck={false}
                rows={inputLines}
                style={{
                  flex: 1,
                  border: 'none',
                  outline: 'none',
                  resize: 'none',
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: 12,
                  lineHeight: '21px',
                  color: '#141413',
                  padding: '14px 16px',
                  background: 'transparent',
                  minHeight: '100%',
                  overflow: 'hidden',
                }}
              />
            ) : (
              <motion.div
                key="raw-inspect"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.12 }}
                style={{
                  flex: 1,
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: 12,
                  lineHeight: '21px',
                  color: '#141413',
                  padding: '14px 16px',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {inputText ? (
                  <AnnotatedText
                    text={inputText}
                    entities={entities}
                    enabledCategories={enabledCategories}
                  />
                ) : (
                  <span style={{ color: '#A8A69F' }}>
                    No input to inspect. Switch to Edit or load sample data.
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ── Right Pane: SANITIZED OUTPUT ── */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
        }}
      >
        <div
          style={{
            borderBottom: '1px solid #E4E2DC',
            padding: '8px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#F3F2EE',
            gap: 8,
          }}
        >
          <span
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: '#141413',
            }}
          >
            SANITIZED OUTPUT
          </span>

          <div style={{ display: 'flex', gap: 6 }}>
            <motion.button
              whileTap={{ scale: 0.985 }}
              onClick={onCopy}
              disabled={!sanitizedText}
              style={{
                padding: '4px 10px',
                borderRadius: 3,
                border: '1px solid #E4E2DC',
                background: '#FFFFFF',
                color: copied ? '#065F46' : '#141413',
                fontSize: 11,
                fontWeight: 600,
                cursor: sanitizedText ? 'pointer' : 'not-allowed',
                opacity: sanitizedText ? 1 : 0.5,
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                fontFamily: 'Inter, sans-serif',
              }}
            >
              {copied ? <CheckCircle2 size={12} /> : <Copy size={12} />}
              {copied ? 'Copied' : 'Copy Output'}
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.985 }}
              onClick={onDownload}
              disabled={!sanitizedText}
              style={{
                padding: '4px 12px',
                borderRadius: 3,
                border: '1px solid #1D4ED8',
                background: '#1D4ED8',
                color: '#FFFFFF',
                fontSize: 11,
                fontWeight: 600,
                cursor: sanitizedText ? 'pointer' : 'not-allowed',
                opacity: sanitizedText ? 1 : 0.5,
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                fontFamily: 'Inter, sans-serif',
              }}
            >
              <Download size={12} />
              Download Sanitized File
            </motion.button>
          </div>
        </div>

        <div
          ref={rightScrollRef}
          onScroll={() => syncScroll('right')}
          style={{ display: 'flex', flex: 1, overflowY: 'auto', height: 540 }}
        >
          <LineNumbers count={outputLines} />
          <div
            style={{
              flex: 1,
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: 12,
              lineHeight: '21px',
              color: '#141413',
              padding: '14px 16px',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {inputText ? (
              <SanitizedTokenizedText
                text={inputText}
                entities={entities}
                enabledCategories={enabledCategories}
                mode={mode}
                withLabel={withLabel}
                pseudonymMap={pseudonymMap}
              />
            ) : (
              <span style={{ color: '#A8A69F' }}>Sanitized output will appear here…</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
