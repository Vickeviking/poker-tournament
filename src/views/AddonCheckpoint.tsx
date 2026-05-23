import { motion } from 'framer-motion';
import { useStore, formatChips } from '../store';

export default function AddonCheckpoint() {
  const config = useStore((s) => s.config);
  const players = useStore((s) => s.players);
  const setAddOnDecision = useStore((s) => s.setAddOnDecision);
  const closeCheckpoint = useStore((s) => s.closeCheckpoint);
  const resume = useStore((s) => s.resume);

  const pending = players.filter((p) => p.addOnDecision === 'pending' && !p.eliminated);
  const accepted = players.filter((p) => p.addOnDecision === 'accepted').length;
  const allDecided = pending.length === 0;

  const close = () => {
    closeCheckpoint();
    resume();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="absolute inset-0 z-50 bg-ink-950/85 backdrop-blur-xl flex items-center justify-center p-8"
    >
      <motion.div
        initial={{ scale: 0.92, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.92, y: 20, opacity: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="glass rounded-3xl ring-gold max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col"
      >
        <div className="p-8 border-b border-gold-500/20">
          <div className="text-[10px] uppercase tracking-[0.5em] text-gold-400 mb-3 anim-pulse-slow">
            ▸ Tournament Checkpoint
          </div>
          <h2 className="font-display font-bold text-4xl md:text-5xl text-gold-300 text-gold-glow">
            Add-on Time
          </h2>
          <p className="text-ink-400 mt-3 text-base">
            Rebuys are closing. Each player gets one chance to add{' '}
            <span className="font-display tabular-nums text-white">
              {formatChips(config.addOnChips)} chips
            </span>{' '}
            for{' '}
            <span className="font-display tabular-nums text-gold-300">
              {config.addOnKr} {config.currency}
            </span>
            . Tap their choice.
          </p>
        </div>

        <div className="p-8 overflow-y-auto flex-1">
          {players.length === 0 ? (
            <div className="text-ink-400">No players.</div>
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {players.map((p) => {
                const decided = p.addOnDecision !== 'pending';
                return (
                  <li
                    key={p.id}
                    className={`flex items-center gap-3 rounded-xl px-4 py-3 border transition ${
                      p.addOnDecision === 'accepted'
                        ? 'bg-gold-500/10 border-gold-500/50'
                        : p.addOnDecision === 'skipped'
                        ? 'bg-ink-900/40 border-ink-700/40 opacity-60'
                        : 'bg-ink-900/60 border-ink-700/60'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-display text-lg text-white truncate">
                        {p.name}
                        {p.eliminated && <span className="ml-2 text-xs text-rose-glow uppercase tracking-widest">out</span>}
                      </div>
                      <div className="text-xs uppercase tracking-widest text-ink-400">
                        {decided
                          ? p.addOnDecision === 'accepted'
                            ? '✓ Took add-on'
                            : '○ Skipped'
                          : 'awaiting'}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setAddOnDecision(p.id, 'accepted')}
                        className={`px-4 py-2 rounded-lg font-display text-sm uppercase tracking-widest border transition ${
                          p.addOnDecision === 'accepted'
                            ? 'bg-gold-500/30 border-gold-500/70 text-gold-300'
                            : 'border-gold-500/40 text-gold-400 hover:bg-gold-500/10'
                        }`}
                      >
                        Add-on
                      </button>
                      <button
                        onClick={() => setAddOnDecision(p.id, 'skipped')}
                        className={`px-4 py-2 rounded-lg font-display text-sm uppercase tracking-widest border transition ${
                          p.addOnDecision === 'skipped'
                            ? 'bg-ink-700/50 border-ink-600/60 text-ink-400'
                            : 'border-ink-700/60 text-ink-400 hover:text-white'
                        }`}
                      >
                        Skip
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="p-6 border-t border-ink-700/40 flex items-center justify-between gap-4">
          <div className="text-sm text-ink-400">
            <span className="font-display text-white text-lg tabular-nums">{accepted}</span>{' '}
            of <span className="text-white">{players.length}</span> took the add-on
            {pending.length > 0 && (
              <> · <span className="text-gold-400">{pending.length} pending</span></>
            )}
          </div>
          <button
            onClick={close}
            disabled={!allDecided && pending.length === players.length}
            className="px-8 py-3 rounded-xl font-display font-bold text-base tracking-wider uppercase text-white bg-gradient-to-r from-gold-500 to-gold-400 ring-gold hover:scale-[1.02] transition transform disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {allDecided ? 'Resume tournament →' : pending.length > 0 ? 'Finish (skip rest) →' : 'Resume →'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
