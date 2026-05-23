import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from './store';
import Setup from './views/Setup';
import Dashboard from './views/Dashboard';
import AddonCheckpoint from './views/AddonCheckpoint';

export default function App() {
  const phase = useStore((s) => s.phase);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div className="absolute inset-0 grid-bg opacity-40 pointer-events-none" />
      <AnimatePresence mode="wait">
        {phase === 'setup' && (
          <motion.div
            key="setup"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="h-full w-full"
          >
            <Setup />
          </motion.div>
        )}
        {(phase === 'running' || phase === 'addon-checkpoint' || phase === 'finished') && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="h-full w-full"
          >
            <Dashboard />
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {phase === 'addon-checkpoint' && <AddonCheckpoint key="checkpoint" />}
      </AnimatePresence>
    </div>
  );
}
