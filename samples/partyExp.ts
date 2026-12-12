export const PARTY_EXP_RANGE = Infinity;
export const PARTY_EXP_LEVEL_GAP = 20;
export const PARTY_EXP_BONUS_PER_MEMBER = 0.1;

const cheb = (ax: number, ay: number, bx: number, by: number): number =>
  Math.max(Math.abs(ax - bx), Math.abs(ay - by));

export const partyExpBonus = (k: number): number => PARTY_EXP_BONUS_PER_MEMBER * Math.max(0, k - 1);

export function partyExpShare(exp: number, k: number): number {
  if (!(k > 1)) return exp;
  const pool = exp * (1 + partyExpBonus(k));
  return Math.floor(Math.round((pool / k) * 1e6) / 1e6);
}

export interface PartyCand {
  userId: string;
  x: number;
  y: number;
  dead: boolean;
  level?: number;
  party: readonly string[] | null;
}

export function partyExpPlan(
  exp: number,
  killer: PartyCand,
  inRoom: Iterable<PartyCand>,
  mob: { x: number; y: number },
): { sharers: string[]; each: number } {
  const members = killer.party;
  const sharers = [killer.userId];
  if (members && members.length > 1) {
    for (const q of inRoom) {
      if (q.userId === killer.userId || !members.includes(q.userId)) continue;
      if (q.dead || cheb(q.x, q.y, mob.x, mob.y) > PARTY_EXP_RANGE) continue;
      if (q.level !== undefined && killer.level !== undefined && Math.abs(q.level - killer.level) > PARTY_EXP_LEVEL_GAP) continue;
      if (!q.party || !q.party.includes(killer.userId)) continue;
      sharers.push(q.userId);
    }
  }
  return { sharers, each: partyExpShare(exp, sharers.length) };
}
