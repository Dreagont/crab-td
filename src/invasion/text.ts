import type { Cue } from '../audio/audio';
import { CRABS, type CrabId } from './data';
import type { Match, Reason, WeatherId } from './sim';

export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const num = (n: number): string => Math.round(n).toLocaleString('vi-VN');
export const dec = (n: number): string => (Math.round(n * 100) / 100).toLocaleString('vi-VN');

/** Why a card cannot be played, in full. */
export function whyLong(r: Reason, m: Match, i: number): string {
  const id = m.deck[i]!, n = m.config.crabs[id];
  switch (r) {
    case 'gold': return `Thiếu ${num(n.cost - m.gold)} vàng`;
    case 'wallet': { const need = m.config.economy.cap.findIndex((c) => c >= n.cost) + 1; return `Ví chỉ chứa ${num(m.wallet)}. Nâng Kinh tế lên cấp ${need} mới đủ mua`; }
    case 'cd': return `Hồi ${Math.ceil((m.readyAt[i]! - m.tick) / 20)} giây nữa`;
    case 'species': return `Đủ ${n.max} con loài này rồi`;
    case 'pop': return `Cần ${n.pop} điểm quân, còn ${m.config.pop - m.popUsed}`;
    case 'count': return `Sân đã đủ ${m.config.count} cua`;
    case 'mythic': return 'Chỉ một Thần thoại sống cùng lúc';
    case 'over': return 'Trận đã xong';
    case 'idle': return 'Gọi con cua đầu tiên đã';
    case 'max': return 'Kinh tế đã cao nhất';
    case 'wait': return 'Kỹ năng đang hồi';
    default: return 'Không dùng được';
  }
}
/** The one reason that matters most, short enough for the card itself. */
export function whyShort(reasons: readonly Reason[], m: Match, i: number): string {
  const n = m.config.crabs[m.deck[i]!], has = (r: Reason) => reasons.includes(r);
  if (has('mythic')) return 'Đã có Thần thoại';
  if (has('species')) return `Đủ ${n.max} con`;
  if (has('count')) return 'Sân đầy';
  if (has('pop')) return 'Hết điểm';
  if (has('wallet')) return 'Ví còn nhỏ';
  if (has('cd')) return `${Math.ceil((m.readyAt[i]! - m.tick) / 20)}s`;
  if (has('gold')) return `Thiếu ${num(n.cost - m.gold)}`;
  return '';
}

export const SKY: Record<WeatherId, { wait: string; on: string; good: boolean }> = {
  tide: { wait: 'Nước rút sau', on: 'Nước rút, giáp còn nửa', good: true }, wind: { wait: 'Gió đẩy sau', on: 'Gió sắp đẩy', good: false }, current: { wait: 'Nước xiết sau', on: 'Nước xiết, chạy chậm', good: false },
  fog: { wait: 'Sương sau', on: 'Sương, tầm ngắn đi', good: false }, overload: { wait: 'Tháp quá tải sau', on: 'Tháp bắn nhanh', good: false }, stall: { wait: 'Tháp nghỉ sau', on: 'Tháp đang nghỉ', good: true }, carts: { wait: 'Xe tiếp viện sau', on: '', good: false },
};
export const STAR_NAME = ['', 'Thường', 'Khá', 'Hiếm', 'Sử thi', 'Huyền thoại', 'Thần thoại'];
/** The shared look has four frame colours; the six ranks fold onto them. */
export const RANK = ['', 'common', 'common', 'rare', 'epic', 'legend', 'mythic'];

const VOICE: Partial<Record<CrabId, Cue>> = { Mud: 'atk_netter', Bucket: 'atk_bubble', Runner: 'atk_boomer', Rock: 'land_rock', Tiny: 'atk_sand', Coconut: 'atk_brood', Mecha: 'atk_artillery', Dragon: 'atk_lava', Phoenix: 'atk_lava', Kraken: 'atk_prism', Galaxy: 'atk_abyss', WorldCrusher: 'land_rock', Bomb: 'hit_mine' };
export const voiceOf = (c: CrabId): Cue => VOICE[c] ?? (`atk_${CRABS[c].art.split('_')[1]!}` as Cue);

/** Saves text as a file through a throwaway link. */
export function download(name: string, text: string, type = 'application/json'): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function readFile(done: (text: string) => void, accept = 'application/json,.json'): void {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = accept;
  i.onchange = () => { const f = i.files?.[0]; if (f) void f.text().then(done); };
  i.click();
}
