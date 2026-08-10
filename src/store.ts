import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Player = {
  id: string;
  name: string;
  rebuys: number[]; // amounts paid in kr (free amounts)
  eliminated: boolean;
  finishPosition: number | null;
};

export type BlindLevel = {
  smallBlind: number;
  bigBlind: number;
  ante: number;
  durationMin: number;
  isBreak?: boolean;
};

export type ChipDenom = {
  id: string;
  label: string;       // e.g. "Red", "Green"
  hex: string;         // CSS color
  value: number;       // chip value (in chips)
  countAtBuyIn: number;
};

export type TournamentConfig = {
  name: string;
  currency: string;
  buyInKr: number;            // minimum buy-in (the base unit)
  minRebuyKr: number;         // minimum free-rebuy amount
  rebuyCutoffTime: string;    // "HH:MM" Stockholm wall clock
  payoutPercents: number[];
  blindStructure: BlindLevel[];
  totalDurationMin: number;
  minPerLevel: number;
  chipDenoms: ChipDenom[];
};

export type Phase = 'setup' | 'running' | 'finished';

type State = {
  config: TournamentConfig;
  players: Player[];
  phase: Phase;
  currentLevelIndex: number;
  levelEndsAt: number | null;
  levelRemainingMs: number | null;
  isPaused: boolean;
};

type Actions = {
  setConfig: (c: Partial<TournamentConfig>) => void;
  addPlayer: (name: string) => void;
  removePlayer: (id: string) => void;
  renamePlayer: (id: string, name: string) => void;
  startTournament: () => void;
  pause: () => void;
  resume: () => void;
  nextLevel: () => void;
  prevLevel: () => void;
  addMinute: () => void;
  subMinute: () => void;
  rebuy: (id: string, amountKr: number) => void;
  undoLastRebuy: (id: string) => void;
  eliminate: (id: string) => void;
  unEliminate: (id: string) => void;
  resetTournament: () => void;
  fullReset: () => void;
  regenerateBlinds: () => void;
};

const uid = () => Math.random().toString(36).slice(2, 10);

// Slow-climb blind progression. Levels are picked from this in order; if a
// duration needs more levels we just keep doubling the last big blind.
const PROGRESSION: ReadonlyArray<[number, number]> = [
  [25, 50],
  [50, 100],
  [75, 150],
  [100, 200],
  [150, 300],
  [200, 400],
  [300, 600],
  [400, 800],
  [500, 1000],
  [700, 1400],
  [1000, 2000],
  [1500, 3000],
  [2000, 4000],
  [3000, 6000],
  [4000, 8000],
  [5000, 10000],
  [7500, 15000],
  [10000, 20000],
  [15000, 30000],
  [20000, 40000],
];

export function generateBlindStructure(
  totalMin: number,
  minPerLevel: number,
  smallestChip = 25
): BlindLevel[] {
  const totalLevelsTarget = Math.max(4, Math.round(totalMin / minPerLevel));
  // Reserve ~10% of time for breaks
  const breakCount = totalLevelsTarget >= 12 ? 2 : totalLevelsTarget >= 6 ? 1 : 0;
  const playLevels = Math.max(3, totalLevelsTarget - breakCount);
  const factor = Math.max(1, smallestChip / 25);
  const roundTo = (n: number) => Math.round(n / smallestChip) * smallestChip;
  const levels: BlindLevel[] = [];
  for (let i = 0; i < playLevels; i++) {
    const fromTable = PROGRESSION[Math.min(i, PROGRESSION.length - 1)];
    let sb: number, bb: number;
    if (i < PROGRESSION.length) {
      [sb, bb] = fromTable;
    } else {
      // beyond table: keep doubling
      const last = PROGRESSION[PROGRESSION.length - 1];
      const f = 2 ** (i - PROGRESSION.length + 1);
      sb = last[0] * f;
      bb = last[1] * f;
    }
    levels.push({
      smallBlind: roundTo(sb * factor),
      bigBlind: roundTo(bb * factor),
      ante: 0,
      durationMin: minPerLevel,
    });
  }
  // insert breaks roughly evenly
  if (breakCount > 0) {
    const breakDuration = Math.max(8, Math.round(minPerLevel * 0.6));
    const insertPoints: number[] = [];
    for (let b = 1; b <= breakCount; b++) {
      const idx = Math.round((playLevels * b) / (breakCount + 1));
      insertPoints.push(idx);
    }
    let added = 0;
    for (const ip of insertPoints) {
      levels.splice(ip + added, 0, {
        smallBlind: 0, bigBlind: 0, ante: 0, durationMin: breakDuration, isBreak: true,
      });
      added++;
    }
  }
  return levels;
}

const defaultChipDenoms: ChipDenom[] = [
  { id: 'white', label: 'White', hex: '#f5f7ff', value: 25,   countAtBuyIn: 8 },
  { id: 'red',   label: 'Red',   hex: '#ef4444', value: 100,  countAtBuyIn: 8 },
  { id: 'blue',  label: 'Blue',  hex: '#3b82f6', value: 500,  countAtBuyIn: 4 },
  { id: 'green', label: 'Green', hex: '#10b981', value: 1000, countAtBuyIn: 2 },
];
// Default: 8*25 + 8*100 + 4*500 + 2*1000 = 5000 chips per player

const defaultConfig: TournamentConfig = {
  name: 'Friday Night Tournament',
  currency: 'kr',
  buyInKr: 100,
  minRebuyKr: 50,
  rebuyCutoffTime: '22:00',
  payoutPercents: [60, 30, 10],
  totalDurationMin: 330, // 5.5 hours
  minPerLevel: 20,
  blindStructure: generateBlindStructure(330, 20, 25),
  chipDenoms: defaultChipDenoms,
};

const defaultPlayers: Player[] = [
  'Viktor', 'Li', 'Simon', 'Anders', 'Maja', 'Erik',
].map((name) => ({
  id: uid(),
  name,
  rebuys: [],
  eliminated: false,
  finishPosition: null,
}));

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      config: defaultConfig,
      players: defaultPlayers,
      phase: 'setup',
      currentLevelIndex: 0,
      levelEndsAt: null,
      levelRemainingMs: null,
      isPaused: false,

      setConfig: (c) => set((s) => ({ config: { ...s.config, ...c } })),
      addPlayer: (name) =>
        set((s) => ({
          players: [
            ...s.players,
            {
              id: uid(),
              name: name.trim() || `Player ${s.players.length + 1}`,
              rebuys: [],
              eliminated: false,
              finishPosition: null,
            },
          ],
        })),
      removePlayer: (id) => set((s) => ({ players: s.players.filter((p) => p.id !== id) })),
      renamePlayer: (id, name) =>
        set((s) => ({ players: s.players.map((p) => (p.id === id ? { ...p, name } : p)) })),

      regenerateBlinds: () => {
        const { config } = get();
        const smallest = smallestChipValue(config.chipDenoms);
        set({
          config: {
            ...config,
            blindStructure: generateBlindStructure(
              config.totalDurationMin,
              config.minPerLevel,
              smallest
            ),
          },
        });
      },

      startTournament: () => {
        const { config } = get();
        const first = config.blindStructure[0];
        set({
          phase: 'running',
          currentLevelIndex: 0,
          levelEndsAt: Date.now() + first.durationMin * 60_000,
          levelRemainingMs: null,
          isPaused: false,
        });
      },

      pause: () => {
        const { levelEndsAt, isPaused } = get();
        if (isPaused || levelEndsAt == null) return;
        set({ isPaused: true, levelRemainingMs: Math.max(0, levelEndsAt - Date.now()), levelEndsAt: null });
      },
      resume: () => {
        const { levelRemainingMs, isPaused } = get();
        if (!isPaused || levelRemainingMs == null) return;
        set({ isPaused: false, levelEndsAt: Date.now() + levelRemainingMs, levelRemainingMs: null });
      },

      nextLevel: () => {
        const { currentLevelIndex, config, isPaused } = get();
        const next = Math.min(currentLevelIndex + 1, config.blindStructure.length - 1);
        const dur = config.blindStructure[next].durationMin * 60_000;
        if (isPaused) set({ currentLevelIndex: next, levelRemainingMs: dur, levelEndsAt: null });
        else set({ currentLevelIndex: next, levelEndsAt: Date.now() + dur, levelRemainingMs: null });
      },
      prevLevel: () => {
        const { currentLevelIndex, config, isPaused } = get();
        const prev = Math.max(currentLevelIndex - 1, 0);
        const dur = config.blindStructure[prev].durationMin * 60_000;
        if (isPaused) set({ currentLevelIndex: prev, levelRemainingMs: dur, levelEndsAt: null });
        else set({ currentLevelIndex: prev, levelEndsAt: Date.now() + dur, levelRemainingMs: null });
      },

      addMinute: () => {
        const { levelEndsAt, levelRemainingMs, isPaused } = get();
        if (isPaused && levelRemainingMs != null) set({ levelRemainingMs: levelRemainingMs + 60_000 });
        else if (levelEndsAt != null) set({ levelEndsAt: levelEndsAt + 60_000 });
      },
      subMinute: () => {
        const { levelEndsAt, levelRemainingMs, isPaused } = get();
        if (isPaused && levelRemainingMs != null) set({ levelRemainingMs: Math.max(1000, levelRemainingMs - 60_000) });
        else if (levelEndsAt != null) set({ levelEndsAt: Math.max(Date.now() + 1000, levelEndsAt - 60_000) });
      },

      rebuy: (id, amountKr) =>
        set((s) => ({
          players: s.players.map((p) =>
            p.id === id ? { ...p, rebuys: [...p.rebuys, amountKr], eliminated: false } : p
          ),
        })),
      undoLastRebuy: (id) =>
        set((s) => ({
          players: s.players.map((p) =>
            p.id === id ? { ...p, rebuys: p.rebuys.slice(0, -1) } : p
          ),
        })),

      eliminate: (id) =>
        set((s) => {
          const remaining = s.players.filter((p) => !p.eliminated && p.id !== id).length;
          const position = remaining + 1;
          return {
            players: s.players.map((p) =>
              p.id === id ? { ...p, eliminated: true, finishPosition: position } : p
            ),
          };
        }),
      unEliminate: (id) =>
        set((s) => ({
          players: s.players.map((p) =>
            p.id === id ? { ...p, eliminated: false, finishPosition: null } : p
          ),
        })),

      resetTournament: () =>
        set((s) => ({
          phase: 'setup',
          currentLevelIndex: 0,
          levelEndsAt: null,
          levelRemainingMs: null,
          isPaused: false,
          players: s.players.map((p) => ({
            ...p,
            rebuys: [],
            eliminated: false,
            finishPosition: null,
          })),
        })),

      fullReset: () =>
        set({
          config: defaultConfig,
          players: defaultPlayers.map((p) => ({ ...p, id: uid() })),
          phase: 'setup',
          currentLevelIndex: 0,
          levelEndsAt: null,
          levelRemainingMs: null,
          isPaused: false,
        }),
    }),
    {
      name: 'poker-tournament-v4',
      version: 4,
    }
  )
);

export const startingStackChips = (denoms: ChipDenom[]): number =>
  denoms.reduce((a, d) => a + d.value * d.countAtBuyIn, 0);

export const smallestChipValue = (denoms: ChipDenom[]): number =>
  denoms.length === 0 ? 25 : Math.min(...denoms.map((d) => d.value));

export type ChipBreakdown = { denom: ChipDenom; count: number }[];

// Distribute a target chip amount proportionally to the buy-in distribution
// (preserves the "feel" of the starting stack — same color mix, just scaled).
export function distributeChipsScaled(amountChips: number, denoms: ChipDenom[]): ChipBreakdown {
  const base = startingStackChips(denoms);
  if (base === 0) return denoms.map((d) => ({ denom: d, count: 0 }));
  const ratio = amountChips / base;
  // First pass: round counts to nearest. Then fix the residual by
  // adjusting using the smallest denom so the total matches as closely
  // as possible.
  const counts = denoms.map((d) => ({
    denom: d,
    count: Math.max(0, Math.round(d.countAtBuyIn * ratio)),
  }));
  const total = counts.reduce((a, b) => a + b.count * b.denom.value, 0);
  const diff = amountChips - total;
  if (diff !== 0) {
    const sorted = [...denoms].sort((a, b) => a.value - b.value);
    const smallest = sorted[0];
    const target = counts.find((c) => c.denom.id === smallest.id);
    if (target) {
      const adj = Math.round(diff / smallest.value);
      target.count = Math.max(0, target.count + adj);
    }
  }
  return counts;
}

// Convert kr to chips using the per-buy-in chip total as the base.
export const chipsForKr = (kr: number, buyInKr: number, denoms: ChipDenom[]): number => {
  if (buyInKr === 0) return 0;
  return Math.round((kr / buyInKr) * startingStackChips(denoms));
};

export const playerRebuyTotal = (p: Player): number =>
  p.rebuys.reduce((a, b) => a + b, 0);

export const playerContribution = (config: TournamentConfig, p: Player): number =>
  config.buyInKr + playerRebuyTotal(p);

export const playerContributionMultiples = (config: TournamentConfig, p: Player): number =>
  config.buyInKr > 0 ? playerContribution(config, p) / config.buyInKr : 0;

export const computePrizePool = (config: TournamentConfig, players: Player[]): number =>
  players.reduce((acc, p) => acc + playerContribution(config, p), 0);

export const computePayouts = (pool: number, percents: number[]): number[] =>
  percents.map((pct) => Math.round((pool * pct) / 100));

export const formatTime = (ms: number): string => {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const formatChips = (n: number): string => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return n.toLocaleString('en-US');
};

export const formatMultiples = (x: number): string =>
  `${(Math.round(x * 10) / 10).toFixed(1)}×`;

export const stockholmHHMM = (d: Date = new Date()): string => {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Stockholm',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(d);
  const h = parts.find((p) => p.type === 'hour')!.value;
  const m = parts.find((p) => p.type === 'minute')!.value;
  return `${h}:${m}`;
};

export const stockholmMinutes = (d: Date = new Date()): number => {
  const [h, m] = stockholmHHMM(d).split(':').map(Number);
  return h * 60 + m;
};

export const parseHHMM = (s: string): number | null => {
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h > 23 || mm > 59) return null;
  return h * 60 + mm;
};

export const minutesUntilCutoff = (cutoff: string, now: Date = new Date()): number | null => {
  const c = parseHHMM(cutoff);
  if (c == null) return null;
  const n = stockholmMinutes(now);
  return c - n;
};
