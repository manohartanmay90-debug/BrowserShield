import { motion } from 'framer-motion';
import { X, Download } from 'lucide-react';
import type { AuditEvent } from '../types/pii';
import { downloadJSON } from '../utils/fileHandlers';

interface AuditLogDrawerProps {
  events: AuditEvent[];
  onClose: () => void;
  onExportAudit: () => void;
}

const TYPE_BADGE: Record<AuditEvent['type'], { label: string; color: string; bg: string }> = {
  load: { label: 'LOAD', color: '#065F46', bg: '#D1FAE5' },
  detect: { label: 'DETECT', color: '#1E40AF', bg: '#DBEAFE' },
  mode: { label: 'MODE', color: '#6B21A8', bg: '#F3E8FF' },
  export: { label: 'EXPORT', color: '#92400E', bg: '#FEF3C7' },
  clear: { label: 'CLEAR', color: '#575652', bg: '#F3F2EE' },
  copy: { label: 'COPY', color: '#0E7490', bg: '#CFFAFE' },
  filter: { label: 'FILTER', color: '#9F1239', bg: '#FFE4E6' },
  policy: { label: 'POLICY', color: '#1E40AF', bg: '#DBEAFE' },
};

export default function AuditLogDrawer({ events, onClose, onExportAudit }: AuditLogDrawerProps) {
  const handleExport = () => {
    onExportAudit();
    const exportData = events.map((e) => ({
      timestamp: e.timestamp.toISOString(),
      type: e.type,
      message: e.message,
    }));
    downloadJSON(exportData, 'browsershield_audit_log.json');
  };

  return (
    <>
      <motion.div
        key="audit-backdrop"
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
      <motion.div
        key="audit-drawer"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: 520,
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
              Session Audit Log
            </div>
            <div style={{ fontSize: 12, color: '#575652', marginTop: 2 }}>
              {events.length} {events.length === 1 ? 'event' : 'events'} this session
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <motion.button
              whileTap={{ scale: 0.985 }}
              onClick={handleExport}
              style={{
                padding: '6px 12px',
                borderRadius: 6,
                border: '1px solid #E4E2DC',
                background: '#F3F2EE',
                color: '#141413',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Download size={12} />
              Export Audit Log (.json)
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

        {/* Log entries */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
          {events.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', color: '#575652', fontSize: 13 }}>
              No events recorded yet. Start by loading data.
            </div>
          ) : (
            events.map((event, i) => {
              const badge = TYPE_BADGE[event.type];
              return (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.02 }}
                  style={{
                    padding: '10px 20px',
                    borderBottom: '1px solid #F3F2EE',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                  }}
                >
                  <span
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: 10,
                      color: '#C0BFBA',
                      whiteSpace: 'nowrap',
                      paddingTop: 1,
                      minWidth: 56,
                    }}
                  >
                    {event.timestamp.toLocaleTimeString('en-IN', { hour12: false })}
                  </span>
                  <span
                    style={{
                      padding: '1px 7px',
                      borderRadius: 999,
                      background: badge.bg,
                      color: badge.color,
                      fontSize: 9,
                      fontFamily: '"JetBrains Mono", monospace',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      whiteSpace: 'nowrap',
                      paddingTop: 2,
                    }}
                  >
                    {badge.label}
                  </span>
                  <span style={{ fontSize: 12, color: '#141413', lineHeight: 1.5 }}>
                    {event.message}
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
