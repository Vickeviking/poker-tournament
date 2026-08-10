import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  useStore,
  type BlindLevel,
  type ChipDenom,
  formatChips,
  generateBlindStructure,
  startingStackChips,
  smallestChipValue,
} from '../store';
import ChipDisc from '../components/ChipDisc';

const NumberField = ({
  label,
  value,
  onChange,
  suffix,
  step = 1,
  min = 0,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  suffix?: string;
  step?: number;
  min?: number;
}) => (
  <label className="flex flex-col gap-1.5 text-xs uppercase tracking-[0.2em] text-ink-400">
    <span>{label}</span>
    <div className="relative">
      <input
        type="number"
        value={value}
        min={min}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-xl bg-ink-900/80 border border-ink-700/60 px-4 py-3 text-2xl font-display tabular-nums text-white focus:outline-none focus:border-glow-400/70 focus:ring-2 focus:ring-glow-500/30 transition"
      />
      {suffix && (
        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-ink-400 font-mono">{suffix}</span>
      )}
    </div>
  </label>
);

const TextField = ({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
}) => (
  <label className="flex flex-col gap-1.5 text-xs uppercase tracking-[0.2em] text-ink-400">
    <span>{label}</span>
    <input
      type="text"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-xl bg-ink-900/80 border border-ink-700/60 px-4 py-3 text-xl font-display text-white focus:outline-none focus:border-glow-400/70 focus:ring-2 focus:ring-glow-500/30 transition"
    />
  </label>
);

const Section = ({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) => (
  <section className="glass rounded-2xl p-6">
    <header className="mb-5">
      <h2 className="text-lg font-display font-semibold tracking-wide text-white">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-ink-400">{subtitle}</p>}
    </header>
    {children}
  </section>
);

const formatHours = (min: number): string => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
};

export default function Setup() {
  const config = useStore((s) => s.config);
  const players = useStore((s) => s.players);
  const setConfig = useStore((s) => s.setConfig);
  const addPlayer = useStore((s) => s.addPlayer);
  const removePlayer = useStore((s) => s.removePlayer);
  const renamePlayer = useStore((s) => s.renamePlayer);
  const startTournament = useStore((s) => s.startTournament);
  const fullReset = useStore((s) => s.fullReset);
  const regenerateBlinds = useStore((s) => s.regenerateBlinds);

  const [newName, setNewName] = useState('');

  const startingStack = startingStackChips(config.chipDenoms);
  const chipsPerKr = config.buyInKr > 0 ? startingStack / config.buyInKr : 0;
  const smallestChip = smallestChipValue(config.chipDenoms);

  const setDuration = (totalMin: number, perLevel: number) => {
    setConfig({
      totalDurationMin: totalMin,
      minPerLevel: perLevel,
      blindStructure: generateBlindStructure(totalMin, perLevel, smallestChip),
    });
  };

  const updateChip = (id: string, patch: Partial<ChipDenom>) => {
    setConfig({
      chipDenoms: config.chipDenoms.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const updateBlind = (idx: number, patch: Partial<BlindLevel>) => {
    const next = config.blindStructure.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    setConfig({ blindStructure: next });
  };
  const removeLevel = (idx: number) => {
    setConfig({ blindStructure: config.blindStructure.filter((_, i) => i !== idx) });
  };

  const updatePayout = (idx: number, pct: number) => {
    const next = [...config.payoutPercents];
    next[idx] = pct;
    setConfig({ payoutPercents: next });
  };
  const addPayout = () => setConfig({ payoutPercents: [...config.payoutPercents, 0] });
  const removePayout = (idx: number) =>
    setConfig({ payoutPercents: config.payoutPercents.filter((_, i) => i !== idx) });
  const payoutSum = config.payoutPercents.reduce((a, b) => a + b, 0);

  const canStart = players.length >= 2 && payoutSum === 100;
  const generatedLength = config.blindStructure.reduce((a, b) => a + b.durationMin, 0);

  return (
    <div className="h-full w-full overflow-y-auto">
      <div className="mx-auto max-w-7xl px-8 py-10">
        <motion.header
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-10 flex items-end justify-between flex-wrap gap-6"
        >
          <div>
            <div className="text-xs uppercase tracking-[0.4em] text-glow-400 mb-2 anim-pulse-slow">
              ▸ Tournament Control
            </div>
            <h1 className="text-5xl md:text-6xl font-display font-bold text-white tracking-tight">
              Setup the night
            </h1>
            <p className="text-ink-400 mt-2 text-lg">Configure your tournament. Hit start when the table is ready.</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={fullReset}
              className="px-5 py-3 rounded-xl border border-ink-700/60 text-ink-400 hover:text-white hover:border-rose-glow/60 transition text-sm uppercase tracking-widest"
            >
              Reset defaults
            </button>
            <button
              onClick={startTournament}
              disabled={!canStart}
              className="relative px-8 py-3 rounded-xl font-display font-bold text-lg tracking-wider uppercase text-white disabled:opacity-40 disabled:cursor-not-allowed enabled:ring-glow enabled:bg-gradient-to-r enabled:from-glow-600 enabled:to-glow-400 enabled:hover:scale-[1.02] transition transform"
            >
              Start tournament →
            </button>
          </div>
        </motion.header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Section title="Basics" subtitle="Money in, chips out.">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <TextField
                  label="Tournament name"
                  value={config.name}
                  onChange={(v) => setConfig({ name: v })}
                />
                <TextField
                  label="Currency"
                  value={config.currency}
                  onChange={(v) => setConfig({ currency: v })}
                  placeholder="kr"
                />
                <NumberField
                  label="Buy-in (the unit)"
                  value={config.buyInKr}
                  suffix={config.currency}
                  onChange={(v) => setConfig({ buyInKr: v })}
                />
                <NumberField
                  label="Min rebuy"
                  value={config.minRebuyKr}
                  suffix={config.currency}
                  onChange={(v) => setConfig({ minRebuyKr: v })}
                />
                <label className="flex flex-col gap-1.5 text-xs uppercase tracking-[0.2em] text-ink-400">
                  <span>Rebuys close at (Stockholm)</span>
                  <input
                    type="time"
                    value={config.rebuyCutoffTime}
                    onChange={(e) => setConfig({ rebuyCutoffTime: e.target.value })}
                    className="w-full rounded-xl bg-ink-900/80 border border-ink-700/60 px-4 py-3 text-2xl font-display tabular-nums text-white focus:outline-none focus:border-glow-400/70 focus:ring-2 focus:ring-glow-500/30 transition"
                  />
                </label>
              </div>
              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl bg-ink-900/40 border border-glow-500/20 px-5 py-3 flex items-center justify-between">
                  <span className="text-xs uppercase tracking-widest text-ink-400">Starting stack</span>
                  <span className="font-display text-xl text-white tabular-nums">
                    {formatChips(startingStack)} <span className="text-ink-400 text-sm">chips</span>
                  </span>
                </div>
                <div className="rounded-xl bg-ink-900/40 border border-glow-500/20 px-5 py-3 flex items-center justify-between">
                  <span className="text-xs uppercase tracking-widest text-ink-400">1 {config.currency} =</span>
                  <span className="font-display text-xl text-glow-400 tabular-nums">
                    {chipsPerKr.toLocaleString('en-US', { maximumFractionDigits: 1 })}{' '}
                    <span className="text-ink-400 text-sm">chips</span>
                  </span>
                </div>
              </div>
            </Section>

            <Section title="Chip set" subtitle="Each player gets this stack on every buy-in / proportionally on rebuys.">
              <div className="space-y-2">
                <div className="grid grid-cols-[44px_1fr_1fr_1fr_1fr] gap-3 text-[10px] uppercase tracking-widest text-ink-400 px-2">
                  <span></span>
                  <span>Color name</span>
                  <span>Hex</span>
                  <span>Value</span>
                  <span>× per buy-in</span>
                </div>
                {config.chipDenoms.map((c) => (
                  <div
                    key={c.id}
                    className="grid grid-cols-[44px_1fr_1fr_1fr_1fr] gap-3 items-center rounded-xl px-2 py-2 bg-ink-900/60 border border-ink-700/40"
                  >
                    <div className="flex items-center justify-center">
                      <ChipDisc hex={c.hex} size={40} label={c.value} />
                    </div>
                    <input
                      value={c.label}
                      onChange={(e) => updateChip(c.id, { label: e.target.value })}
                      className="bg-transparent text-white font-display focus:outline-none"
                    />
                    <input
                      value={c.hex}
                      onChange={(e) => updateChip(c.id, { hex: e.target.value })}
                      className="bg-transparent text-ink-400 font-mono text-sm focus:outline-none"
                    />
                    <input
                      type="number"
                      value={c.value}
                      onChange={(e) => updateChip(c.id, { value: Number(e.target.value) })}
                      className="bg-transparent text-white font-display tabular-nums focus:outline-none"
                    />
                    <input
                      type="number"
                      value={c.countAtBuyIn}
                      onChange={(e) => updateChip(c.id, { countAtBuyIn: Number(e.target.value) })}
                      className="bg-transparent text-white font-display tabular-nums focus:outline-none"
                    />
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-xl bg-ink-900/40 border border-ink-700/30 px-4 py-3">
                <div className="text-[10px] uppercase tracking-widest text-ink-400 mb-2">Hand each player at buy-in</div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  {config.chipDenoms.map((c) => (
                    <div key={c.id} className="flex items-center gap-2">
                      <ChipDisc hex={c.hex} size={28} />
                      <span className="font-display text-white text-lg tabular-nums">{c.countAtBuyIn}×</span>
                      <span className="text-ink-400 text-sm">{c.label} ({c.value})</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 text-xs text-ink-400">
                  Smallest chip <span className="font-display text-white">{smallestChip}</span> — blinds round to multiples of this.
                </div>
              </div>
            </Section>

            <Section
              title="Length & blinds"
              subtitle="Pick how long you want to play — the blind structure regenerates to fit."
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
                <div>
                  <label className="text-xs uppercase tracking-[0.2em] text-ink-400">Tournament length</label>
                  <div className="flex items-center gap-3 mt-2">
                    <input
                      type="range"
                      min={60}
                      max={720}
                      step={15}
                      value={config.totalDurationMin}
                      onChange={(e) => setDuration(Number(e.target.value), config.minPerLevel)}
                      className="flex-1 accent-glow-500"
                    />
                    <span className="font-display tabular-nums text-2xl text-white w-24 text-right">
                      {formatHours(config.totalDurationMin)}
                    </span>
                  </div>
                </div>
                <NumberField
                  label="Minutes per level"
                  value={config.minPerLevel}
                  suffix="min"
                  onChange={(v) => setDuration(config.totalDurationMin, Math.max(5, v))}
                />
                <div className="flex items-end">
                  <button
                    onClick={regenerateBlinds}
                    className="w-full px-4 py-3 rounded-xl border border-glow-500/40 text-glow-400 hover:bg-glow-500/10 transition text-sm uppercase tracking-widest font-semibold"
                  >
                    ↻ Regenerate blinds
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-ink-900/30 border border-ink-700/30 px-4 py-2 mb-4 flex justify-between text-sm">
                <span className="text-ink-400 uppercase tracking-widest text-xs">Generated</span>
                <span className="font-display tabular-nums text-white">
                  {config.blindStructure.length} levels · {formatHours(generatedLength)}
                </span>
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                <div className="grid grid-cols-[40px_1fr_1fr_1fr_40px] gap-3 text-[10px] uppercase tracking-widest text-ink-400 px-3 sticky top-0 bg-ink-900/80 backdrop-blur py-2 z-10">
                  <span>#</span>
                  <span>Small blind</span>
                  <span>Big blind</span>
                  <span>Duration (min)</span>
                  <span></span>
                </div>
                {config.blindStructure.map((b, idx) => (
                  <div
                    key={idx}
                    className={`grid grid-cols-[40px_1fr_1fr_1fr_40px] gap-3 items-center rounded-xl px-3 py-2 ${
                      b.isBreak
                        ? 'bg-gold-500/10 border border-gold-500/30'
                        : 'bg-ink-900/60 border border-ink-700/40'
                    }`}
                  >
                    <span className="font-mono text-ink-400 text-sm">{idx + 1}</span>
                    {b.isBreak ? (
                      <div className="col-span-2 font-display tracking-widest uppercase text-gold-300 text-sm">
                        ▸ Break
                      </div>
                    ) : (
                      <>
                        <input
                          type="number"
                          value={b.smallBlind}
                          onChange={(e) => updateBlind(idx, { smallBlind: Number(e.target.value) })}
                          className="w-full bg-transparent text-white font-display tabular-nums focus:outline-none"
                        />
                        <input
                          type="number"
                          value={b.bigBlind}
                          onChange={(e) => updateBlind(idx, { bigBlind: Number(e.target.value) })}
                          className="w-full bg-transparent text-white font-display tabular-nums focus:outline-none"
                        />
                      </>
                    )}
                    <input
                      type="number"
                      value={b.durationMin}
                      onChange={(e) => updateBlind(idx, { durationMin: Number(e.target.value) })}
                      className="w-full bg-transparent text-white font-display tabular-nums focus:outline-none"
                    />
                    <button
                      onClick={() => removeLevel(idx)}
                      className="text-ink-400 hover:text-rose-glow transition text-lg"
                      title="Remove"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </Section>
          </div>

          <div className="space-y-6">
            <Section title={`Players (${players.length})`} subtitle="Minimum 2.">
              <ul className="space-y-2 mb-4">
                {players.map((p, idx) => (
                  <li
                    key={p.id}
                    className="flex items-center gap-3 rounded-xl bg-ink-900/60 border border-ink-700/40 px-3 py-2"
                  >
                    <span className="font-mono text-xs text-ink-400 w-5">{idx + 1}</span>
                    <input
                      value={p.name}
                      onChange={(e) => renamePlayer(p.id, e.target.value)}
                      className="flex-1 bg-transparent text-white focus:outline-none text-base"
                    />
                    <button
                      onClick={() => removePlayer(p.id)}
                      className="text-ink-400 hover:text-rose-glow transition"
                      title="Remove"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newName.trim()) {
                    addPlayer(newName);
                    setNewName('');
                  }
                }}
                className="flex gap-2"
              >
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Add player…"
                  className="flex-1 rounded-xl bg-ink-900/80 border border-ink-700/60 px-4 py-3 text-white focus:outline-none focus:border-glow-400/70 transition"
                />
                <button
                  type="submit"
                  className="px-5 py-3 rounded-xl bg-glow-500/20 border border-glow-500/40 text-glow-400 font-semibold hover:bg-glow-500/30 transition"
                >
                  Add
                </button>
              </form>
              <div className="mt-5 rounded-xl bg-ink-900/40 border border-ink-700/30 p-4 space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="text-ink-400">Base pot if all play:</span>
                  <span className="font-display tabular-nums text-white">
                    {(players.length * config.buyInKr).toLocaleString()} {config.currency}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-ink-400">Starting chips in play:</span>
                  <span className="font-display tabular-nums text-white">
                    {formatChips(players.length * startingStack)}
                  </span>
                </div>
              </div>
            </Section>

            <Section title="Payouts" subtitle={`Total must equal 100%. Currently ${payoutSum}%.`}>
              <div className="space-y-2">
                {config.payoutPercents.map((pct, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 rounded-xl bg-ink-900/60 border border-ink-700/40 px-3 py-2"
                  >
                    <span className="font-display text-gold-400 text-lg w-10">
                      {idx + 1 === 1 ? '1st' : idx + 1 === 2 ? '2nd' : idx + 1 === 3 ? '3rd' : `${idx + 1}th`}
                    </span>
                    <input
                      type="number"
                      value={pct}
                      onChange={(e) => updatePayout(idx, Number(e.target.value))}
                      className="flex-1 bg-transparent text-white font-display text-xl tabular-nums focus:outline-none"
                    />
                    <span className="text-ink-400">%</span>
                    <button
                      onClick={() => removePayout(idx)}
                      className="text-ink-400 hover:text-rose-glow"
                    >×</button>
                  </div>
                ))}
                <button
                  onClick={addPayout}
                  className="w-full px-4 py-2 rounded-lg border border-gold-500/40 text-gold-400 text-xs uppercase tracking-widest hover:bg-gold-500/10 transition"
                >
                  + Add place
                </button>
                {payoutSum !== 100 && (
                  <div className="mt-2 text-xs text-rose-glow">
                    Adjust to 100% (currently {payoutSum}%).
                  </div>
                )}
              </div>
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
}
