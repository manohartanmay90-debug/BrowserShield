import { useState, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from './components/Navbar';
import LandingPage from './components/LandingPage';
import SanitizerWorkspace from './components/SanitizerWorkspace';
import { SAMPLE_TEXT } from './data/sampleData';

type View = 'landing' | 'workspace';

export type DrawerRequest = 'history' | 'audit' | 'rules' | 'settings' | 'docs' | null;

export default function App() {
  const [view, setView] = useState<View>('landing');
  const [initialText, setInitialText] = useState<string | undefined>(undefined);
  // Signal which drawer the workspace should open
  const [drawerRequest, setDrawerRequest] = useState<DrawerRequest>(null);

  const handleLaunch = () => {
    setInitialText(undefined);
    setView('workspace');
  };

  const handleLoadSample = () => {
    setInitialText(SAMPLE_TEXT);
    setView('workspace');
  };

  const openDrawer = (d: DrawerRequest) => {
    if (view !== 'workspace') {
      setView('workspace');
    }
    // small tick so workspace is mounted before we set the request
    setTimeout(() => setDrawerRequest(d), 50);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#FAF9F6' }}>
      <Navbar
        onOpenWorkspace={handleLaunch}
        onGoHome={() => setView('landing')}
        showWorkspaceBtn={view === 'landing'}
        onOpenHistory={() => openDrawer('history')}
        onOpenAudit={() => openDrawer('audit')}
        onOpenRules={() => openDrawer('rules')}
        onOpenSettings={() => openDrawer('settings')}
        onOpenDocs={() => openDrawer('docs')}
      />
      <AnimatePresence mode="wait">
        {view === 'landing' ? (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            <LandingPage onLaunch={handleLaunch} onLoadSample={handleLoadSample} />
          </motion.div>
        ) : (
          <motion.div
            key="workspace"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          >
            <SanitizerWorkspace
              initialText={initialText}
              drawerRequest={drawerRequest}
              onDrawerHandled={() => setDrawerRequest(null)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
