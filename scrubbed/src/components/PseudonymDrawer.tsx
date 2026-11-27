import { motion } from 'framer-motion';
import { X, Download } from 'lucide-react';
import type { PseudonymMap } from '../types/pii';
import { CATEGORY_CONFIGS } from '../types/pii';
import { downloadJSON } from '../utils/fileHandlers';

interface PseudonymDrawerProps {
  pseudonymMap: PseudonymMap;
  onClose: () => void;
}

export default function PseudonymDrawer({ pseudonymMap, onClose }: PseudonymDrawerProps) {
  const entries = Object.entries(pseudonymMap);

  const handleExport = () => {
    const exportData = entries.map(([original, { alias, occurrences, category }]) => ({
      alias,
      original,
      occurrences,
      category,
    }));
    downloadJSON(exportData, 'pseudonym_mapping.json');
  };

  return (
    <>
      {/* Backdrop */}
      <motion.div
        key="pseudo-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(20,20,19,0.3)',
          zIndex: 200,
        }}
      />
      {/* Drawer */}
      <motion.div
        key="pseudo-drawer"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: 480,
          background: '#FFFFFF',
          borderLeft: '1px solid #E4E2DC',
          zIndex: 201,
          display: 'flex',
          flexDirection: 'column',
          fontFamily: 'Inter, "Plus Jakarta Sans", sans-serif',
        }}
      >
        {/* Header */}
        <div
          style={{
            borderBottom: '1px solid #E4E2DC',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#141413', letterSpacing: '-0.015em' }}>
              Pseudonym Mapping
            </div>
            <div style={{ fontSize: 12, color: '#575652', marginTop: 2 }}>
              {entries.length} unique {entries.length === 1 ? 'entity' : 'entities'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <motion.button
              whileTap={{ scale: 0.985 }}
              onClick={handleExport}
              style={{
                padding: '6px 12px',
                borderRadius: 6,
                border: '1px solid #1D4ED8',
                background: '#EFF6FF',
                color: '#1D4ED8',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Download size={12} />
              Export JSON
            </motion.button>
            <button
              onClick={onClose}
              style={{
                padding: 6,
                borderRadius: 6,
                border: '1px solid #E4E2DC',
                background: '#F3F2EE',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Table Header */}
        <div
          style={{
            borderBottom: '1px solid #E4E2DC',
            padding: '8px 20px',
            display: 'grid',
            gridTemplateColumns: '100px 1fr 60px',
            gap: 12,
            background: '#F3F2EE',
          }}
        >
          {['Alias', 'Original Value', 'Count'].map((h) => (
            <span
              key={h}
              style={{
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: 10,
                color: '#575652',
                letterSpacing: '0.06em',
              }}
            >
              {h.toUpperCase()}
            </span>
          ))}
        </div>

        {/* Rows */}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {entries.length === 0 ? (
            <div
              style={{
                padding: 32,
                textAlign: 'center',
                color: '#575652',
                fontSize: 13,
              }}
            >
              No PII detected yet. Load data in the workspace.
            </div>
          ) : (
            entries.map(([original, { alias, occurrences, category }], i) => {
              const cfg = CATEGORY_CONFIGS[category];
              return (
                <motion.div
                  key={original}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.03 }}
                  style={{
                    borderBottom: '1px solid #F3F2EE',
                    padding: '10px 20px',
                    display: 'grid',
                    gridTemplateColumns: '100px 1fr 60px',
                    gap: 12,
                    alignItems: 'center',
                  }}
                >
                  <span
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: 12,
                      fontWeight: 700,
                      color: '#1D4ED8',
                    }}
                  >
                    {alias}
                  </span>
                  <div>
                    <div
                      style={{
                        fontFamily: '"JetBrains Mono", monospace',
                        fontSize: 11,
                        color: '#141413',
                        wordBreak: 'break-all',
                      }}
                    >
                      {original}
                    </div>
                    <span
                      style={{
                        display: 'inline-block',
                        marginTop: 3,
                        padding: '1px 7px',
                        borderRadius: 999,
                        background: cfg.bg,
                        color: cfg.text,
                        border: `1px solid ${cfg.border}`,
                        fontSize: 10,
                        fontFamily: '"JetBrains Mono", monospace',
                      }}
                    >
                      {cfg.label}
                    </span>
                  </div>
                  <span
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: 12,
                      fontVariantNumeric: 'tabular-nums',
                      color: '#575652',
                    }}
                  >
                    ×{occurrences}
                  </span>
                </motion.div>
              );
            })
          )}
        </div>
      </motion.div>
    </>
  );
}
