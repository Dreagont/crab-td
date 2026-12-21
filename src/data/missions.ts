import type { Difficulty, FoeId, Mode, UnitId } from './types';
import { UNITS } from './units';

/** What a finished battle says about how it was played. Missions read this and nothing else. */
export interface Report {
  mode: Mode; difficulty: Difficulty; ref: number; win: boolean; clearedWaves: number;
  units: UnitId[]; placed: number; hornUses: number; leaks: number; kills: number; earlyBonus: number; branches: number; bosses: FoeId[];
}
/** The slice of a save that decides whether a mission can be done at all. */
export interface MissionGate { cleared: number; hard: number; owned: readonly UnitId[] }

export interface MissionDef {
  id: string; text: string; goal: number;
  /** Progress this battle adds. */
  gain: (r: Report) => number;
  open?: (g: MissionGate) => boolean;
}
export const MISSION_SLOTS = 3;
export const MISSION_REWARD = { tickets: 1, pearls: 30 } as const;

const won = (f: (r: Report) => boolean) => (r: Report): number => (r.win && r.mode !== 'sandbox' && f(r) ? 1 : 0);
const has = (role: 'control' | 'support', n: number) => (r: Report): boolean => r.units.filter((u) => UNITS[u].roles.includes(role)).length >= n;
const owns = (role: 'control' | 'support', n: number) => (g: MissionGate): boolean => g.owned.filter((u) => UNITS[u].roles.includes(role)).length >= n;

/** They rotate in this order. A finished one makes room for the next; nothing here ever expires. */
export const MISSIONS: readonly MissionDef[] = [
  { id: 'win3', text: 'Thắng 3 trận bất kỳ', goal: 3, gain: won(() => true) },
  { id: 'kills', text: 'Hạ 400 địch', goal: 400, gain: (r) => r.kills },
  { id: 'eight', text: 'Thắng khi đặt không quá 8 cua', goal: 1, gain: won((r) => r.placed <= 8) },
  { id: 'four', text: 'Thắng khi dùng đủ 4 loại cua', goal: 1, gain: won((r) => r.units.length >= 4), open: (g) => g.cleared >= 2 && g.owned.length >= 4 },
  { id: 'clean', text: 'Thắng mà không lọt con nào', goal: 1, gain: won((r) => r.leaks === 0) },
  { id: 'hard2', text: 'Thắng 2 màn ở Khó', goal: 2, gain: won((r) => r.difficulty === 'hard'), open: (g) => g.cleared >= 3 },
  { id: 'commons', text: 'Thắng màn 5 trở lên chỉ với cua Thường', goal: 1, gain: won((r) => r.mode === 'campaign' && r.ref >= 5 && r.units.every((u) => UNITS[u].rarity === 'common')), open: (g) => g.cleared >= 4 },
  { id: 'early', text: 'Nhận 80 xu thưởng gọi sớm', goal: 80, gain: (r) => r.earlyBonus },
  { id: 'control', text: 'Thắng với 2 loại cua khống chế', goal: 1, gain: won(has('control', 2)), open: owns('control', 2) },
  { id: 'boss2', text: 'Hạ 2 trùm', goal: 2, gain: (r) => (r.win ? r.bosses.length : 0), open: (g) => g.cleared >= 5 },
  { id: 'quiet', text: 'Thắng màn 5 trở lên không thổi còi', goal: 1, gain: won((r) => r.mode === 'campaign' && r.ref >= 5 && r.hornUses === 0), open: (g) => g.cleared >= 4 },
  { id: 'molt', text: 'Lột xác 4 con trong một trận thắng', goal: 1, gain: won((r) => r.branches >= 4), open: (g) => g.cleared >= 5 },
  { id: 'support', text: 'Thắng với 2 loại cua hỗ trợ', goal: 1, gain: won(has('support', 2)), open: owns('support', 2) },
  { id: 'nightmare', text: 'Thắng 1 màn ở Ác Mộng', goal: 1, gain: won((r) => r.difficulty === 'nightmare'), open: (g) => g.hard >= 1 },
  { id: 'trial', text: 'Thắng một bài thử thách', goal: 1, gain: won((r) => r.mode === 'challenge'), open: (g) => g.cleared >= 4 },
  { id: 'march', text: 'Qua 25 đợt Viễn Chinh, cộng dồn', goal: 25, gain: (r) => (r.mode === 'endless' ? r.clearedWaves : 0), open: (g) => g.cleared >= 10 },
];
export const missionById = (id: string): MissionDef | undefined => MISSIONS.find((m) => m.id === id);
