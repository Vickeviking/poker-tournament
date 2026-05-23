import { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  useStore,
  computePrizePool,
  computePayouts,
  playerContribution,
  playerContributionMultiples,
  playerRebuyTotal,
  formatTime,
  formatChips,
  formatMultiples,
  stockholmHHMM,
  minutesUntilCutoff,
} from '../store';

const PLACE_LABEL = (n: number) =>
  n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;

const useFullscreen = () => {
  const [isFs, setIsFs] = useState(false);
  useEffect(() => {
    const h = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, []);
  const toggle = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.();
  };
  return { isFs, toggle };
};

export default function Dashboard() {
  const config = useStore((s) => s.config);
  const players = useStore((s) => s.players);
  const phase = useStore((s) => s.phase);
  const currentLevelIndex = useStore((s) => s.currentLevelIndex);
  const levelEndsAt = useStore((s) => s.levelEndsAt);
  const levelRemainingMs = useStore((s) => s.levelRemainingMs);
  const isPaused = useStore((s) => s.isPaused);

  const pause = useStore((s) => s.pause);
  const resume = useStore((s) => s.resume);
  const nextLevel = useStore((s) => s.nextLevel);
  const prevLevel = useStore((s) => s.prevLevel);
  const addMinute = useStore((s) => s.addMinute);
  const subMinute = useStore((s) => s.subMinute);
  const rebuy = useStore((s) => s.rebuy);
  const undoLastRebuy = useStore((s) => s.undoLastRebuy);
  const eliminate = useStore((s) => s.eliminate);
  const unEliminate = useStore((s) => s.unEliminate);
  const resetTournament = useStore((s) => s.resetTournament);

  const [now, setNow] = useState(Date.now());
  const [showControls, setShowControls] = useState(false);
  const { isFs, toggle: toggleFs } = useFullscreen();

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

  const totalRebuys = players.reduce((acc, p) => acc + p.rebuys.length, 0);
  const totalRebuyKr = players.reduce((acc, p) => acc + playerRebuyTotal(p), 0);
  const alive = players.filter((p) => !p.eliminated).length;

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

  const tournamentOver = alive <= 1 && players.length > 1;
  useMemo(() => {
    if (tournamentOver && phase !== 'finished') {
      useStore.setState({ phase: 'finished' });
    }
  }, [tournamentOver, phase]);

  const urgent = !isPaused && remainingMs > 0 && remainingMs < 60_000;
  const isBreak = currentLevel?.isBreak;

  // Stockholm clock + cutoff
  const sthlmNow = stockholmHHMM(new Date(now));
  const minsToCutoff = minutesUntilCutoff(config.rebuyCutoffTime, new Date(now));
  const rebuyOpen = minsToCutoff != null && minsToCutoff > 0;
  const cutoffSoon = rebuyOpen && minsToCutoff! <= 10;
  const cutoffLabel = !rebuyOpen
    ? 'Rebuys closed'
    : minsToCutoff! >= 60
    ? `Rebuys close ${config.rebuyCutoffTime} · ${Math.floor(minsToCutoff! / 60)}h ${minsToCutoff! % 60}m left`
    : `Rebuys close ${config.rebuyCutoffTime} · ${minsToCutoff}m left`;

  const handleRebuy = (id: string, name: string) => {
    const def = String(config.minRebuyKr);
    const raw = window.prompt(`Rebuy amount for ${name} (min ${config.minRebuyKr} ${config.currency}):`, def);
    if (raw == null) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < config.minRebuyKr) {
      window.alert(`Min rebuy is ${config.minRebuyKr} ${config.currency}`);
      return;
    }
    rebuy(id, n);
  };

  return (
    <div className="h-full w-full flex flex-col">
      {/* TOP BAR */}
      <header className="px-8 py-4 flex items-center justify-between border-b border-ink-700/30 flex-wrap gap-3">
        <div className="flex items-center gap-4">
          <div className="h-2 w-2 rounded-full bg-emerald-glow anim-pulse-slow shadow-[0_0_12px_rgba(110,231,183,0.9)]" />
          <div>
            <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400">
              {phase === 'finished' ? 'Tournament concluded' : isPaused ? 'Paused' : 'Live'}
            </div>
            <div className="font-display text-lg text-white">{config.name}</div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400">Stockholm</div>
            <div className="font-display tabular-nums text-2xl text-white">{sthlmNow}</div>
          </div>
          <div className={`text-right border-l border-ink-700/40 pl-4 ${cutoffSoon ? 'text-rose-glow' : rebuyOpen ? 'text-glow-400' : 'text-ink-400'}`}>
            <div className="text-[10px] uppercase tracking-[0.4em] opacity-80">Rebuy window</div>
            <div className="font-display text-sm">{cutoffLabel}</div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleFs}
              className="px-4 py-2 rounded-lg border border-ink-700/60 text-ink-400 hover:text-white hover:border-glow-400/60 transition text-xs uppercase tracking-widest"
              title="Toggle fullscreen"
            >
              {isFs ? '⤢ Exit FS' : '⤡ Fullscreen'}
            </button>
            <button
              onClick={() => setShowControls((v) => !v)}
              className="px-4 py-2 rounded-lg border border-ink-700/60 text-ink-400 hover:text-white hover:border-glow-400/60 transition text-xs uppercase tracking-widest"
            >
              {showControls ? 'Hide' : 'Show'} controls
            </button>
            <button
              onClick={() => {
                if (confirm('Reset tournament back to setup? Players are kept.')) resetTournament();
              }}
              className="px-4 py-2 rounded-lg border border-rose-glow/40 text-rose-glow hover:bg-rose-glow/10 transition text-xs uppercase tracking-widest"
            >
              Reset
            </button>
          </div>
        </div>
      </header>

      {/* MAIN GRID */}
      <main className="flex-1 grid grid-cols-12 gap-6 p-6 overflow-hidden">
        {/* LEFT: BLINDS + TIMER + CONTRIBUTIONS */}
        <section className="col-span-12 lg:col-span-8 flex flex-col gap-6 min-h-0">
          {/* TIMER */}
          <div className={`glass rounded-3xl px-10 py-6 flex flex-col items-center justify-center relative overflow-hidden ${isBreak ? 'ring-gold' : 'ring-glow'}`}>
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
              className={`font-display font-bold tabular-nums text-[clamp(5rem,13vw,11rem)] leading-none ${
                urgent ? 'anim-blink-urgent' : isBreak ? 'text-gold-glow text-gold-300' : 'text-glow text-white'
              }`}
            >
              {formatTime(remainingMs)}
            </motion.div>
            <div className="mt-4 flex items-center gap-3 flex-wrap justify-center">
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
          <div className="grid grid-cols-3 gap-4">
            <div className="glass-soft rounded-2xl p-5 flex flex-col justify-between">
              <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400">Small blind</div>
              <div className={`font-display font-bold tabular-nums text-[clamp(2.5rem,5vw,5rem)] leading-none ${isBreak ? 'text-ink-500' : 'text-white text-glow'}`}>
                {isBreak ? '—' : formatChips(currentLevel?.smallBlind ?? 0)}
              </div>
              <div className="text-xs text-ink-400 mt-1">chips</div>
            </div>
            <div className="glass rounded-2xl p-5 flex flex-col justify-between ring-glow">
              <div className="text-[10px] uppercase tracking-[0.4em] text-glow-400">Big blind</div>
              <div className={`font-display font-bold tabular-nums text-[clamp(3rem,6vw,6rem)] leading-none ${isBreak ? 'text-ink-500' : 'text-white text-glow'}`}>
                {isBreak ? '—' : formatChips(currentLevel?.bigBlind ?? 0)}
              </div>
              <div className="text-xs text-ink-400 mt-1">chips</div>
            </div>
            <div className="glass-soft rounded-2xl p-5 flex flex-col justify-between">
              <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400">Ante</div>
              <div className={`font-display font-bold tabular-nums text-[clamp(2.5rem,5vw,5rem)] leading-none ${isBreak || !currentLevel?.ante ? 'text-ink-500' : 'text-white'}`}>
                {isBreak || !currentLevel?.ante ? '—' : formatChips(currentLevel.ante)}
              </div>
              <div className="text-xs text-ink-400 mt-1">chips</div>
            </div>
          </div>

          {/* NEXT LEVEL */}
          {nextBlind && (
            <div className="glass-soft rounded-xl px-5 py-3 flex items-center justify-between">
              <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400">Next up</div>
              <div className="font-display tabular-nums text-white text-base">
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

          {/* CONTRIBUTIONS — BIG */}
          <div className="glass rounded-2xl p-5 flex-1 min-h-0 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400">Contributions</div>
                <div className="text-xs text-ink-400">
                  Shown as multiples of min buy-in ({config.buyInKr} {config.currency})
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400">Total in</div>
                <div className="font-display tabular-nums text-2xl text-white">
                  {pool.toLocaleString()} <span className="text-base text-ink-400">{config.currency}</span>
                </div>
              </div>
            </div>
            <ul className="space-y-2 overflow-y-auto pr-1 flex-1">
              {players.map((p) => {
                const contrib = playerContribution(config, p);
                const mult = playerContributionMultiples(config, p);
                return (
                  <li
                    key={p.id}
                    className={`flex items-center gap-4 rounded-xl px-4 py-3 border transition ${
                      p.eliminated
                        ? 'bg-ink-900/30 border-ink-700/30 opacity-60'
                        : 'bg-ink-900/60 border-ink-700/50'
                    }`}
                  >
                    <div className="flex-1 min-w-0 flex items-center gap-3">
                      <div className={`font-display text-2xl truncate ${p.eliminated ? 'line-through text-ink-400' : 'text-white'}`}>
                        {p.name}
                      </div>
                      {p.finishPosition && (
                        <span className="text-sm text-gold-400 font-display">#{p.finishPosition}</span>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="font-display tabular-nums text-3xl text-white leading-none">
                        {formatMultiples(mult)}
                        <span className="text-ink-400 text-xl ml-3 tabular-nums">
                          {contrib.toLocaleString()} {config.currency}
                        </span>
                      </div>
                      {p.rebuys.length > 0 && (
                        <div className="text-[10px] uppercase tracking-widest text-glow-400 mt-1">
                          {p.rebuys.length}× rebuy · +{playerRebuyTotal(p).toLocaleString()} {config.currency}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {p.eliminated ? (
                        <button
                          onClick={() => unEliminate(p.id)}
                          className="px-3 py-2 rounded text-sm text-ink-400 hover:text-emerald-glow"
                          title="Bring back"
                        >↺</button>
                      ) : (
                        <>
                          <button
                            onClick={() => handleRebuy(p.id, p.name)}
                            disabled={!rebuyOpen}
                            className="px-3 py-2 rounded-lg text-xs uppercase tracking-widest font-semibold border border-glow-500/40 text-glow-400 hover:bg-glow-500/10 disabled:opacity-30 disabled:cursor-not-allowed"
                            title={rebuyOpen ? 'Rebuy' : 'Rebuys are closed'}
                          >
                            + Rebuy
                          </button>
                          {p.rebuys.length > 0 && (
                            <button
                              onClick={() => undoLastRebuy(p.id)}
                              className="px-2 py-2 text-xs text-ink-400 hover:text-rose-glow"
                              title="Undo last rebuy"
                            >−</button>
                          )}
                          <button
                            onClick={() => eliminate(p.id)}
                            className="px-3 py-2 rounded text-sm text-ink-400 hover:text-rose-glow"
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

        {/* RIGHT: PRIZE POOL + PAYOUTS + STATS */}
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
                <div className="text-[10px] uppercase tracking-widest text-ink-400">Rebuy $</div>
                <div className="font-display tabular-nums text-white text-2xl">{totalRebuyKr}</div>
              </div>
            </div>
          </div>

          {/* PAYOUTS */}
          <div className="glass-soft rounded-2xl p-5">
            <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400 mb-3">Payouts</div>
            <ul className="space-y-3">
              {payouts.map((amt, idx) => (
                <li key={idx} className="flex items-center justify-between">
                  <span className="font-display text-2xl text-gold-400">{PLACE_LABEL(idx + 1)}</span>
                  <span className="font-display tabular-nums text-white text-3xl">
                    {amt.toLocaleString()} <span className="text-ink-400 text-base">{config.currency}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* TOURNAMENT BOARD */}
          <div className="glass-soft rounded-2xl p-5 flex-1 min-h-0 flex flex-col">
            <div className="text-[10px] uppercase tracking-[0.4em] text-ink-400 mb-3">Leaderboard</div>
            <ol className="space-y-1 text-base">
              {[...players]
                .sort((a, b) => {
                  if (a.eliminated && !b.eliminated) return 1;
                  if (!a.eliminated && b.eliminated) return -1;
                  if (a.eliminated && b.eliminated) {
                    return (a.finishPosition ?? 0) - (b.finishPosition ?? 0);
                  }
                  return 0;
                })
                .map((p, i) => (
                  <li
                    key={p.id}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg ${
                      p.eliminated ? 'text-ink-400' : 'text-white bg-ink-900/40'
                    }`}
                  >
                    <span className="font-display">
                      <span className="text-ink-400 font-mono text-xs mr-2">
                        {p.eliminated ? `#${p.finishPosition}` : `${i + 1}.`}
                      </span>
                      {p.name}
                    </span>
                    <span className="font-display tabular-nums text-sm">
                      {p.eliminated ? 'out' : 'in'}
                    </span>
                  </li>
                ))}
            </ol>
          </div>
        </section>
      </main>
    </div>
  );
}
