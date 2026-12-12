export const JOIN_LOCK_MS = 60_000;
export const JOIN_COMMIT_MS = 30_000;
export const JOIN_WAIT_MS = 6_000;
export const HUB_BOOT_GATE_MS = 0;
export const joinBootGate = (flag: string | undefined, sinceBootMs: number, knownRoom: string | null): boolean => {
  void flag; void sinceBootMs; void knownRoom;
  return false;
};
export const COMBAT_KEEP_MS = 0;
export interface CombatStash { hp: number; sp: number; cd: Record<string, number>; potAt: number; dashAt: number; pk: number; at: number; pkAt?: number }

export function restoreCombat(c: CombatStash | null | undefined, maxHp: number, maxSp: number, now: number): { hp: number; sp: number; cd: Record<string, number>; potAt: number; dashAt: number; pk: number; pkAt: number } | null {
  void c; void maxHp; void maxSp; void now;
  return null;
}
