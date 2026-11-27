import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { History, Settings, BookOpen, ListFilter, ClipboardList, Menu, X } from 'lucide-react';
import Logo from './Logo';

interface NavbarProps {
  onOpenWorkspace?: () => void;
  onGoHome?: () => void;
  showWorkspaceBtn?: boolean;
  // workspace‑mode callbacks for the new menu items
  onOpenHistory?: () => void;
  onOpenAudit?: () => void;
  onOpenRules?: () => void;
  onOpenSettings?: () => void;
  onOpenDocs?: () => void;
}

const NAV_LANDING = [
  { href: '#preview',      label: 'Overview'      },
  { href: '#architecture', label: 'Architecture'   },
  { href: '#pipeline',     label: 'Pipeline'       },
  { href: '#compliance',   label: 'Compliance'     },
  { href: '#faq',          label: 'FAQ'            },
];

export default function Navbar({
  onOpenWorkspace,
  onGoHome,
  showWorkspaceBtn,
  onOpenHistory,
  onOpenAudit,
  onOpenRules,
  onOpenSettings,
  onOpenDocs,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const workspaceMenuItems = [
    { icon: History,       label: 'History',   onClick: onOpenHistory  },
    { icon: ClipboardList, label: 'Audit Log', onClick: onOpenAudit    },
    { icon: ListFilter,    label: 'Rules',     onClick: onOpenRules    },
    { icon: BookOpen,      label: 'Docs / API',onClick: onOpenDocs     },
    { icon: Settings,      label: 'Settings',  onClick: onOpenSettings  },
  ];

  return (
    <header
      style={{
        borderBottom: '1px solid #E4E2DC',
        background: '#FFFFFF',
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}
    >
      <div
        style={{
          maxWidth: showWorkspaceBtn ? 1120 : 1360,
          margin: '0 auto',
          padding: '0 24px',
          height: 60,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 20,
        }}
      >
        {/* Brand */}
        <button
          onClick={onGoHome}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: onGoHome ? 'pointer' : 'default',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Logo size={28} />
          <span
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: '-0.03em',
              color: '#141413',
            }}
          >
            BrowserShield
          </span>
        </button>

        {/* Center: Landing nav links OR workspace quick‑links */}
        {showWorkspaceBtn ? (
          /* ── Workspace nav (desktop) ──────────────────────────── */
          <nav
            className="nav-links-desktop"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            {workspaceMenuItems.map(({ icon: Icon, label, onClick }) => (
              <button
                key={label}
                onClick={onClick}
                title={label}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '5px 12px',
                  borderRadius: 8,
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 500,
                  color: '#575652',
                  fontFamily: 'Inter, sans-serif',
                  transition: 'background 0.15s, color 0.15s',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLButtonElement).style.background = '#F3F2EE';
                  (e.currentTarget as HTMLButtonElement).style.color = '#141413';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLButtonElement).style.background = 'none';
                  (e.currentTarget as HTMLButtonElement).style.color = '#575652';
                }}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </nav>
        ) : (
          /* ── Landing nav links ───────────────────────────────── */
          <nav
            className="nav-links-desktop"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 32,
              fontSize: 13,
              fontWeight: 500,
              color: '#575652',
            }}
          >
            {NAV_LANDING.map(({ href, label }) => (
              <a key={href} href={href} style={{ color: 'inherit', textDecoration: 'none' }}>
                {label}
              </a>
            ))}
          </nav>
        )}

        {/* Right: CTA + privacy pill + mobile hamburger */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {showWorkspaceBtn && onOpenWorkspace ? (
            <>
              {/* Privacy pill */}
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="nav-links-desktop"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: 11,
                  color: '#575652',
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: '#FAF9F6',
                  border: '1px solid #E4E2DC',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10B981', flexShrink: 0 }} />
                0 KB Sent
              </motion.div>

              {/* Open Workspace */}
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.985 }}
                onClick={onOpenWorkspace}
                className="btn-primary-glow"
                style={{
                  padding: '8px 18px',
                  borderRadius: 999,
                  border: 'none',
                  background: '#0F172A',
                  color: '#FFFFFF',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'Inter, sans-serif',
                  whiteSpace: 'nowrap',
                }}
              >
                Open Workspace
              </motion.button>
            </>
          ) : (
            <>
              {/* Workspace status pill */}
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '4px 12px',
                  borderRadius: 999,
                  border: '1px solid #E4E2DC',
                  background: '#F3F2EE',
                  fontSize: 11,
                  fontFamily: '"JetBrains Mono", monospace',
                  fontVariantNumeric: 'tabular-nums',
                  color: '#575652',
                }}
              >
                <motion.span
                  animate={{ opacity: [1, 0.35, 1] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: '#10B981',
                    display: 'inline-block',
                  }}
                />
                <span>0 KB Sent • Local Memory Only</span>
              </motion.div>

              {/* Back to overview */}
              <button
                onClick={onGoHome}
                style={{
                  padding: '6px 14px',
                  borderRadius: 999,
                  border: '1px solid #E4E2DC',
                  background: '#FAF9F6',
                  color: '#141413',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'Inter, sans-serif',
                }}
              >
                ← Overview
              </button>
            </>
          )}

          {/* Mobile hamburger (workspace mode) */}
          {showWorkspaceBtn && (
            <button
              className="nav-hamburger"
              onClick={() => setMobileOpen(v => !v)}
              style={{
                display: 'none', // shown via CSS media query in LandingPage.tsx global styles
                background: 'none',
                border: '1px solid #E4E2DC',
                borderRadius: 8,
                padding: '5px 8px',
                cursor: 'pointer',
                color: '#575652',
              }}
            >
              {mobileOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          )}
        </div>
      </div>

      {/* ── Mobile dropdown (workspace mode) ─────────────────────── */}
      <AnimatePresence>
        {showWorkspaceBtn && mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            style={{
              position: 'absolute',
              top: 60,
              left: 0,
              right: 0,
              background: '#FFFFFF',
              borderBottom: '1px solid #E4E2DC',
              zIndex: 49,
              padding: '8px 0',
            }}
          >
            {workspaceMenuItems.map(({ icon: Icon, label, onClick }) => (
              <button
                key={label}
                onClick={() => { onClick?.(); setMobileOpen(false); }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 24px',
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 500,
                  color: '#141413',
                  fontFamily: 'Inter, sans-serif',
                  textAlign: 'left',
                }}
              >
                <Icon size={15} />
                {label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
