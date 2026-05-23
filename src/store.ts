import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Player = {
  id: string;
  name: string;
  rebuys: number;
  addOnUsed: boolean;
  addOnDecision: 'pending' | 'accepted' | 'skipped';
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

export type TournamentConfig = {
  name: string;
  currency: string;
  buyInKr: number;
  startingStackChips: number;
  rebuyKr: number;
  rebuyChips: number;
  rebuyLimit: number;
  rebuyEndLevel: number;
  addOnEnabled: boolean;
  addOnKr: number;
  addOnChips: number;
  payoutPercents: number[];
  blindStructure: BlindLevel[];
};

export type Phase = 'setup' | 'running' | 'addon-checkpoint' | 'finished';

type State = {
  config: TournamentConfig;
  players: Player[];
  phase: Phase;
  currentLevelIndex: number;
  levelEndsAt: number | null;
  levelRemainingMs: number | null;
  isPaused: boolean;
  checkpointShown: boolean;
};

type Actions = {
  setConfig: (c: Partial<TournamentConfig>) => void;
  setPlayers: (p: Player[]) => void;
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
  rebuy: (id: string) => void;
  undoRebuy: (id: string) => void;
  setAddOnDecision: (id: string, d: 'accepted' | 'skipped') => void;
  eliminate: (id: string) => void;
  unEliminate: (id: string) => void;
  closeCheckpoint: () => void;
  reopenCheckpoint: () => void;
  resetTournament: () => void;
  fullReset: () => void;
};

const uid = () => Math.random().toString(36).slice(2, 10);

const defaultBlinds: BlindLevel[] = [
  { smallBlind: 25,   bigBlind: 50,   ante: 0,   durationMin: 15 },
  { smallBlind: 50,   bigBlind: 100,  ante: 0,   durationMin: 15 },
  { smallBlind: 75,   bigBlind: 150,  ante: 0,   durationMin: 15 },
  { smallBlind: 100,  bigBlind: 200,  ante: 25,  durationMin: 15 },
  { smallBlind: 0,    bigBlind: 0,    ante: 0,   durationMin: 10, isBreak: true },
  { smallBlind: 150,  bigBlind: 300,  ante: 25,  durationMin: 15 },
  { smallBlind: 200,  bigBlind: 400,  ante: 50,  durationMin: 15 },
  { smallBlind: 300,  bigBlind: 600,  ante: 75,  durationMin: 15 },
  { smallBlind: 400,  bigBlind: 800,  ante: 100, durationMin: 15 },
  { smallBlind: 500,  bigBlind: 1000, ante: 100, durationMin: 15 },
  { smallBlind: 0,    bigBlind: 0,    ante: 0,   durationMin: 10, isBreak: true },
  { smallBlind: 700,  bigBlind: 1400, ante: 200, durationMin: 12 },
  { smallBlind: 1000, bigBlind: 2000, ante: 200, durationMin: 12 },
  { smallBlind: 1500, bigBlind: 3000, ante: 300, durationMin: 12 },
  { smallBlind: 2000, bigBlind: 4000, ante: 500, durationMin: 12 },
  { smallBlind: 3000, bigBlind: 6000, ante: 500, durationMin: 10 },
  { smallBlind: 5000, bigBlind: 10000, ante: 1000, durationMin: 10 },
];

const defaultConfig: TournamentConfig = {
  name: 'Friday Night Tournament',
  currency: 'kr',
  buyInKr: 100,
  startingStackChips: 5000,
  rebuyKr: 100,
  rebuyChips: 5000,
  rebuyLimit: 2,
  rebuyEndLevel: 5,
  addOnEnabled: true,
  addOnKr: 100,
  addOnChips: 7500,
  payoutPercents: [60, 30, 10],
  blindStructure: defaultBlinds,
};

const defaultPlayers: Player[] = [
  'Viktor', 'Li', 'Simon', 'Anders', 'Maja', 'Erik',
].map((name) => ({
  id: uid(),
  name,
  rebuys: 0,
  addOnUsed: false,
  addOnDecision: 'pending' as const,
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
      checkpointShown: false,

      setConfig: (c) => set((s) => ({ config: { ...s.config, ...c } })),
      setPlayers: (p) => set({ players: p }),
      addPlayer: (name) =>
        set((s) => ({
          players: [
            ...s.players,
            {
              id: uid(),
              name: name.trim() || `Player ${s.players.length + 1}`,
              rebuys: 0,
              addOnUsed: false,
              addOnDecision: 'pending',
              eliminated: false,
              finishPosition: null,
            },
          ],
        })),
      removePlayer: (id) => set((s) => ({ players: s.players.filter((p) => p.id !== id) })),
      renamePlayer: (id, name) =>
        set((s) => ({
          players: s.players.map((p) => (p.id === id ? { ...p, name } : p)),
        })),

      startTournament: () => {
        const { config } = get();
        const first = config.blindStructure[0];
        set({
          phase: 'running',
          currentLevelIndex: 0,
          levelEndsAt: Date.now() + first.durationMin * 60_000,
          levelRemainingMs: null,
          isPaused: false,
          checkpointShown: false,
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
        if (isPaused) {
          set({ currentLevelIndex: next, levelRemainingMs: dur, levelEndsAt: null });
        } else {
          set({ currentLevelIndex: next, levelEndsAt: Date.now() + dur, levelRemainingMs: null });
        }
      },
      prevLevel: () => {
        const { currentLevelIndex, config, isPaused } = get();
        const prev = Math.max(currentLevelIndex - 1, 0);
        const dur = config.blindStructure[prev].durationMin * 60_000;
        if (isPaused) {
          set({ currentLevelIndex: prev, levelRemainingMs: dur, levelEndsAt: null });
        } else {
          set({ currentLevelIndex: prev, levelEndsAt: Date.now() + dur, levelRemainingMs: null });
        }
      },

      addMinute: () => {
        const { levelEndsAt, levelRemainingMs, isPaused } = get();
        if (isPaused && levelRemainingMs != null) {
          set({ levelRemainingMs: levelRemainingMs + 60_000 });
        } else if (levelEndsAt != null) {
          set({ levelEndsAt: levelEndsAt + 60_000 });
        }
      },
      subMinute: () => {
        const { levelEndsAt, levelRemainingMs, isPaused } = get();
        if (isPaused && levelRemainingMs != null) {
          set({ levelRemainingMs: Math.max(1000, levelRemainingMs - 60_000) });
        } else if (levelEndsAt != null) {
          set({ levelEndsAt: Math.max(Date.now() + 1000, levelEndsAt - 60_000) });
        }
      },

      rebuy: (id) =>
        set((s) => ({
          players: s.players.map((p) =>
            p.id === id ? { ...p, rebuys: p.rebuys + 1, eliminated: false } : p
          ),
        })),
      undoRebuy: (id) =>
        set((s) => ({
          players: s.players.map((p) =>
            p.id === id ? { ...p, rebuys: Math.max(0, p.rebuys - 1) } : p
          ),
        })),

      setAddOnDecision: (id, d) =>
        set((s) => ({
          players: s.players.map((p) =>
            p.id === id ? { ...p, addOnDecision: d, addOnUsed: d === 'accepted' } : p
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

      closeCheckpoint: () => set({ phase: 'running', checkpointShown: true }),
      reopenCheckpoint: () => set({ phase: 'addon-checkpoint' }),

      resetTournament: () =>
        set((s) => ({
          phase: 'setup',
          currentLevelIndex: 0,
          levelEndsAt: null,
          levelRemainingMs: null,
          isPaused: false,
          checkpointShown: false,
          players: s.players.map((p) => ({
            ...p,
            rebuys: 0,
            addOnUsed: false,
            addOnDecision: 'pending',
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
          checkpointShown: false,
        }),
    }),
    {
      name: 'poker-tournament-v1',
      version: 1,
    }
  )
);

export const computePrizePool = (
  config: TournamentConfig,
  players: Player[]
): number => {
  let pool = 0;
  for (const p of players) {
    pool += config.buyInKr;
    pool += p.rebuys * config.rebuyKr;
    if (p.addOnUsed) pool += config.addOnKr;
  }
  return pool;
};

export const playerContribution = (
  config: TournamentConfig,
  p: Player
): number => {
  return config.buyInKr + p.rebuys * config.rebuyKr + (p.addOnUsed ? config.addOnKr : 0);
};

export const computePayouts = (pool: number, percents: number[]): number[] => {
  return percents.map((pct) => Math.round((pool * pct) / 100));
};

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
