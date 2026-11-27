import { motion } from 'framer-motion';
import { X, Trash2, Copy, Database } from 'lucide-react';
import type { SavedJob } from '../utils/apiClient';

interface HistoryDrawerProps {
  jobs: SavedJob[];
  dbConnected: boolean;
  dbLabel: string;
  onClose: () => void;
  onDelete: (id: string) => void;
  onCopyOutput: (text: string) => void;
}

export default function HistoryDrawer({
  jobs,
  dbConnected,
  dbLabel,
  onClose,
  onDelete,
  onCopyOutput,
}: HistoryDrawerProps) {
  return (
    <>
      <motion.div
        key="history-backdrop"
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
        key="history-drawer"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: 540,
          maxWidth: '100vw',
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Database size={16} color={dbConnected ? '#10B981' : '#575652'} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#141413' }}>
                Saved Sanitization History
              </div>
              <div style={{ fontSize: 12, color: '#575652', marginTop: 2 }}>
                {dbConnected
                  ? `${dbLabel} • ${jobs.length} saved ${jobs.length === 1 ? 'record' : 'records'} (sanitized output only)`
                  : 'Backend offline — start backend on port 4000 to persist'}
              </div>
            </div>
          </div>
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

        {/* List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 20px' }}>
          {jobs.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', color: '#575652', fontSize: 13 }}>
              {dbConnected
                ? 'No saved runs yet. Click "Save to DB" in the workspace to store sanitized output.'
                : 'Backend server is not connected.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {jobs.map((job) => (
                <div
                  key={job.id}
                  style={{
                    border: '1px solid #E4E2DC',
                    borderRadius: 4,
                    background: '#FAF9F6',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      padding: '8px 12px',
                      borderBottom: '1px solid #E4E2DC',
                      background: '#F3F2EE',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontFamily: '"JetBrains Mono", monospace',
                          fontSize: 11,
                          fontWeight: 700,
                          color: '#141413',
                        }}
                      >
                        {job.filename || 'pasted_text.txt'}
                      </span>
                      <span
                        style={{
                          fontFamily: '"JetBrains Mono", monospace',
                          fontSize: 10,
                          padding: '1px 6px',
                          borderRadius: 2,
                          background: '#DBEAFE',
                          color: '#1E40AF',
                          fontWeight: 600,
                        }}
                      >
                        {job.mode.toUpperCase()}
                      </span>
                      <span
                        style={{
                          fontFamily: '"JetBrains Mono", monospace',
                          fontSize: 10,
                          color: '#575652',
                        }}
                      >
                        {job.entities_count} redacted
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        onClick={() => onCopyOutput(job.sanitized_output)}
                        title="Copy sanitized output"
                        style={{
                          padding: '3px 7px',
                          borderRadius: 2,
                          border: '1px solid #E4E2DC',
                          background: '#FFFFFF',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 11,
                          color: '#141413',
                        }}
                      >
                        <Copy size={11} />
                        Copy
                      </button>
                      <button
                        onClick={() => onDelete(job.id)}
                        title="Delete record"
                        style={{
                          padding: '3px 6px',
                          borderRadius: 2,
                          border: '1px solid #E4E2DC',
                          background: '#FFFFFF',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          color: '#9F1239',
                        }}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                  <pre
                    style={{
                      padding: '10px 12px',
                      margin: 0,
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: 11,
                      lineHeight: 1.5,
                      color: '#575652',
                      maxHeight: 110,
                      overflow: 'hidden',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {job.sanitized_output.slice(0, 320)}
                    {job.sanitized_output.length > 320 ? '…' : ''}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </>
  );
}
