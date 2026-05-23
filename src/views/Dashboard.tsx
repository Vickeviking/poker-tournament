import { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  useStore,
  computePrizePool,
  computePayouts,
  playerContribution,
  formatTime,
  formatChips,
} from '../store';

const PLACE_LABEL = (n: number) =>
  n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;

export default function Dashboard() {
  const config = useStore((s) => s.config);
  const players = useStore((s) => s.players);
  const phase = useStore((s) => s.phase);
  const currentLevelIndex = useStore((s) => s.currentLevelIndex);
  const levelEndsAt = useStore((s) => s.levelEndsAt);
  const levelRemainingMs = useStore((s) => s.levelRemainingMs);
  const isPaused = useStore((s) => s.isPaused);
  const checkpointShown = useStore((s) => s.checkpointShown);

  const pause = useStore((s) => s.pause);
  const resume = useStore((s) => s.resume);
  const nextLevel = useStore((s) => s.nextLevel);
  const prevLevel = useStore((s) => s.prevLevel);
  const addMinute = useStore((s) => s.addMinute);
  const subMinute = useStore((s) => s.subMinute);
  const rebuy = useStore((s) => s.rebuy);
  const undoRebuy = useStore((s) => s.undoRebuy);
  const eliminate = useStore((s) => s.eliminate);
  const unEliminate = useStore((s) => s.unEliminate);
  const setAddOnDecision = useStore((s) => s.setAddOnDecision);
  const resetTournament = useStore((s) => s.resetTournament);
  const reopenCheckpoint = useStore((s) => s.reopenCheckpoint);

  const [now, setNow] = useState(Date.now());
  const [showControls, setShowControls] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const remainingMs = isPaused
    ? levelRemainingMs ?? 0
    : levelEndsAt != null
    ? Math.max(0, levelEndsAt - now)
    : 0;

  const currentLevel = config.blindStructure[currentLevelIndex] ?? null;
  const nextBlind = config.blindStructure[currentLevelIndex + 1] ?? null;

  const pool = computePrizePool(config, players);
  const payouts = computePayouts(pool, config.payoutPercents);

  const totalRebuys = players.reduce((acc, p) => acc + p.rebuys, 0);
  const totalAddons = players.filter((p) => p.addOnUsed).length;
  const alive = players.filter((p) => !p.eliminated).length;

  // checkpoint trigger
  useEffect(() => {
    if (!config.addOnEnabled) return;
    if (checkpointShown) return;
    if (phase !== 'running') return;
    // level index is 0-based; rebuyEndLevel is 1-based
    if (currentLevelIndex + 1 >= config.rebuyEndLevel) {
      // pause and open checkpoint
      if (!isPaused) pause();
      useStore.setState({ phase: 'addon-checkpoint' });
    }
  }, [currentLevelIndex, phase, checkpointShown, config.addOnEnabled, config.rebuyEndLevel, isPaused, pause]);

  // level-end transition
  const [levelFlash, setLevelFlash] = useState(false);
  useEffect(() => {
    if (!isPaused && levelEndsAt != null && remainingMs <= 0 && phase === 'running') {
      setLevelFlash(true);
      nextLevel();
      const t = setTimeout(() => setLevelFlash(false), 1600);
      return () => clearTimeout(t);
    }
  }, [remainingMs, isPaused, levelEndsAt, phase, nextLevel]);

  const urgent = !isPaused && remainingMs > 0 && remainingMs < 60_000;
  const isBreak = currentLevel?.isBreak;

  const tournamentOver = alive <= 1 && players.length > 1;
  useMemo(() => {
    if (tournamentOver && phase !== 'finished') {
      useStore.setState({ phase: 'finished' });
    }
  }, [tournamentOver, phase]);

  return (
    <div className="h-full w-full flex flex-col">
      {/* TOP BAR */}
      <header className="px-8 py-4 flex items-center justify-between border-b border-ink-700/30">
        <div className="flex items-center gap-4">
          <div className="h-2 w-2 rounded-full bg-emerald-glow anim-pulse-slow shadow-[0_0_12px_rgba(52,211,153,0.8)]" />
          <div>
            <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400">
              {phase === 'finished' ? 'Tournament concluded' : isPaused ? 'Paused' : 'Live'}
            </div>
            <div className="font-display text-lg text-white">{config.name}</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowControls((v) => !v)}
            className="px-4 py-2 rounded-lg border border-ink-700/60 text-ink-400 hover:text-white hover:border-glow-400/60 transition text-xs uppercase tracking-widest"
          >
            {showControls ? 'Hide' : 'Show'} controls
          </button>
          {config.addOnEnabled && (
            <button
              onClick={reopenCheckpoint}
              className="px-4 py-2 rounded-lg border border-gold-500/40 text-gold-400 hover:bg-gold-500/10 transition text-xs uppercase tracking-widest"
            >
              Add-on checkpoint
            </button>
          )}
          <button
            onClick={() => {
              if (confirm('Reset tournament back to setup? Players are kept.')) resetTournament();
            }}
            className="px-4 py-2 rounded-lg border border-rose-glow/40 text-rose-glow hover:bg-rose-glow/10 transition text-xs uppercase tracking-widest"
          >
            Reset
          </button>
        </div>
      </header>

      {/* MAIN GRID */}
      <main className="flex-1 grid grid-cols-12 gap-6 p-6 overflow-hidden">
        {/* LEFT: BLINDS + TIMER */}
        <section className="col-span-12 lg:col-span-8 flex flex-col gap-6 min-h-0">
          {/* TIMER */}
          <div className={`glass rounded-3xl px-10 py-8 flex flex-col items-center justify-center relative overflow-hidden ${isBreak ? 'ring-gold' : 'ring-glow'}`}>
            <AnimatePresence>
              {levelFlash && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5 }}
                  className="absolute inset-0 bg-gradient-to-r from-glow-500/40 to-cyan-glow/30 pointer-events-none"
                />
              )}
            </AnimatePresence>
            <div className="text-xs uppercase tracking-[0.5em] text-ink-400 mb-2">
              {isBreak ? 'Break' : `Level ${currentLevelIndex + 1} of ${config.blindStructure.length}`}
            </div>
            <motion.div
              key={currentLevelIndex + '-' + (isPaused ? 'p' : 'r')}
              initial={{ scale: 0.95, opacity: 0.6 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.4 }}
              className={`font-display font-bold tabular-nums text-[clamp(6rem,15vw,12rem)] leading-none ${
                urgent ? 'anim-blink-urgent' : isBreak ? 'text-gold-glow text-gold-300' : 'text-glow text-white'
              }`}
            >
              {formatTime(remainingMs)}
            </motion.div>
            <div className="mt-4 flex items-center gap-3">
              <button
                onClick={isPaused ? resume : pause}
                className={`px-6 py-3 rounded-xl font-display text-sm uppercase tracking-widest transition ${
                  isPaused
                    ? 'bg-emerald-glow/20 border border-emerald-glow/60 text-emerald-glow hover:bg-emerald-glow/30'
                    : 'bg-rose-glow/20 border border-rose-glow/60 text-rose-glow hover:bg-rose-glow/30'
                }`}
              >
                {isPaused ? '▶ Resume' : '❚❚ Pause'}
              </button>
              {showControls && (
                <>
                  <button onClick={subMinute} className="px-3 py-3 rounded-lg border border-ink-700/60 text-ink-400 hover:text-white">−1m</button>
                  <button onClick={addMinute} className="px-3 py-3 rounded-lg border border-ink-700/60 text-ink-400 hover:text-white">+1m</button>
                  <button onClick={prevLevel} className="px-3 py-3 rounded-lg border border-ink-700/60 text-ink-400 hover:text-white">◂ Level</button>
                  <button onClick={nextLevel} className="px-3 py-3 rounded-lg border border-ink-700/60 text-ink-400 hover:text-white">Level ▸</button>
                </>
              )}
            </div>
          </div>

          {/* BLINDS */}
          <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
            <div className="glass-soft rounded-2xl p-6 flex flex-col justify-between">
              <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400">Small blind</div>
              <div className={`font-display font-bold tabular-nums text-[clamp(2.5rem,5vw,5rem)] leading-none ${isBreak ? 'text-ink-500' : 'text-white text-glow'}`}>
                {isBreak ? '—' : formatChips(currentLevel?.smallBlind ?? 0)}
              </div>
              <div className="text-xs text-ink-400 mt-2">chips</div>
            </div>
            <div className="glass rounded-2xl p-6 flex flex-col justify-between ring-glow">
              <div className="text-[10px] uppercase tracking-[0.4em] text-glow-400">Big blind</div>
              <div className={`font-display font-bold tabular-nums text-[clamp(3rem,6vw,6rem)] leading-none ${isBreak ? 'text-ink-500' : 'text-white text-glow'}`}>
                {isBreak ? '—' : formatChips(currentLevel?.bigBlind ?? 0)}
              </div>
              <div className="text-xs text-ink-400 mt-2">chips</div>
            </div>
            <div className="glass-soft rounded-2xl p-6 flex flex-col justify-between">
              <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400">Ante</div>
              <div className={`font-display font-bold tabular-nums text-[clamp(2.5rem,5vw,5rem)] leading-none ${isBreak || !currentLevel?.ante ? 'text-ink-500' : 'text-white'}`}>
                {isBreak || !currentLevel?.ante ? '—' : formatChips(currentLevel.ante)}
              </div>
              <div className="text-xs text-ink-400 mt-2">chips</div>
            </div>
          </div>

          {/* NEXT LEVEL */}
          {nextBlind && (
            <div className="glass-soft rounded-2xl px-6 py-4 flex items-center justify-between">
              <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400">Next up</div>
              <div className="font-display tabular-nums text-white text-lg">
                {nextBlind.isBreak ? (
                  <span className="text-gold-400">▸ Break · {nextBlind.durationMin}m</span>
                ) : (
                  <>
                    <span className="text-ink-400">SB</span> {formatChips(nextBlind.smallBlind)}
                    <span className="text-ink-400 mx-2">/</span>
                    <span className="text-ink-400">BB</span> {formatChips(nextBlind.bigBlind)}
                    {nextBlind.ante > 0 && (
                      <>
                        <span className="text-ink-400 mx-2">·</span>
                        <span className="text-ink-400">A</span> {formatChips(nextBlind.ante)}
                      </>
                    )}
                    <span className="text-ink-400 mx-2">·</span>
                    {nextBlind.durationMin}m
                  </>
                )}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT: PRIZE POOL + PLAYERS */}
        <section className="col-span-12 lg:col-span-4 flex flex-col gap-6 min-h-0">
          {/* PRIZE POOL */}
          <div className="glass rounded-3xl p-6 ring-gold">
            <div className="text-[10px] uppercase tracking-[0.4em] text-gold-400 mb-1">Prize pool</div>
            <div className="font-display font-bold tabular-nums text-[clamp(2.5rem,5vw,4.5rem)] leading-none text-gold-300 text-gold-glow">
              {pool.toLocaleString()} <span className="text-2xl text-gold-400">{config.currency}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-5 text-center">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-ink-400">Alive</div>
                <div className="font-display tabular-nums text-white text-2xl">{alive}<span className="text-ink-400 text-sm">/{players.length}</span></div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-ink-400">Rebuys</div>
                <div className="font-display tabular-nums text-white text-2xl">{totalRebuys}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-ink-400">Add-ons</div>
                <div className="font-display tabular-nums text-white text-2xl">{totalAddons}</div>
              </div>
            </div>
          </div>

          {/* PAYOUTS */}
          <div className="glass-soft rounded-2xl p-5">
            <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400 mb-3">Payouts</div>
            <ul className="space-y-2">
              {payouts.map((amt, idx) => (
                <li key={idx} className="flex items-center justify-between">
                  <span className="font-display text-lg text-gold-400">{PLACE_LABEL(idx + 1)}</span>
                  <span className="font-display tabular-nums text-white text-xl">
                    {amt.toLocaleString()} <span className="text-ink-400 text-sm">{config.currency}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* PLAYERS */}
          <div className="glass-soft rounded-2xl p-5 flex-1 min-h-0 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400">Players & contributions</div>
            </div>
            <ul className="space-y-1.5 overflow-y-auto pr-1 flex-1">
              {players.map((p) => {
                const contrib = playerContribution(config, p);
                const rebuysExhausted = config.rebuyLimit > 0 && p.rebuys >= config.rebuyLimit;
                const rebuysClosed = currentLevelIndex + 1 > config.rebuyEndLevel;
                const canRebuy = !rebuysExhausted && !rebuysClosed;
                return (
                  <li
                    key={p.id}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2 border transition ${
                      p.eliminated
                        ? 'bg-ink-900/40 border-ink-700/30 opacity-50'
                        : 'bg-ink-900/60 border-ink-700/50 hover:border-glow-500/40'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className={`font-display text-base truncate ${p.eliminated ? 'line-through text-ink-400' : 'text-white'}`}>
                        {p.name}
                        {p.finishPosition && (
                          <span className="ml-2 text-xs text-gold-400">#{p.finishPosition}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[10px] uppercase tracking-widest text-ink-400">
                        <span className="tabular-nums">{contrib} {config.currency}</span>
                        {p.rebuys > 0 && <span className="text-glow-400">{p.rebuys}× rebuy</span>}
                        {p.addOnUsed && <span className="text-gold-400">+ add-on</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {p.eliminated ? (
                        <button
                          onClick={() => unEliminate(p.id)}
                          className="px-2 py-1 rounded text-xs text-ink-400 hover:text-emerald-glow"
                          title="Bring back"
                        >↺</button>
                      ) : (
                        <>
                          <button
                            onClick={() => rebuy(p.id)}
                            disabled={!canRebuy}
                            className="px-2 py-1 rounded text-xs border border-glow-500/40 text-glow-400 hover:bg-glow-500/10 disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Rebuy"
                          >
                            +rebuy
                          </button>
                          {p.rebuys > 0 && (
                            <button
                              onClick={() => undoRebuy(p.id)}
                              className="px-1 py-1 text-xs text-ink-400 hover:text-rose-glow"
                              title="Undo last rebuy"
                            >−</button>
                          )}
                          {config.addOnEnabled && p.addOnDecision === 'pending' && (
                            <button
                              onClick={() => setAddOnDecision(p.id, 'accepted')}
                              className="px-2 py-1 rounded text-xs border border-gold-500/40 text-gold-400 hover:bg-gold-500/10"
                              title="Add-on"
                            >
                              +addon
                            </button>
                          )}
                          <button
                            onClick={() => eliminate(p.id)}
                            className="px-2 py-1 rounded text-xs text-ink-400 hover:text-rose-glow"
                            title="Eliminate"
                          >✕</button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}
