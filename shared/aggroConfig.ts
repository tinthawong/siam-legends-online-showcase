// มอนโจมตีผู้เล่นเอง (ไม่ต้องโดนตีก่อน) ตามเลขแมพ (ผู้ใช้สั่ง 2026-10-19)
//  · บอส (มอนตัวที่ 6 ของแมพ · boss ใน monsters.json) แมพ 6 ขึ้นไป: เห็นผู้เล่นในระยะ 5 ช่อง = เข้าตี
//  · มอนทุกตัวในแมพ 6–10: เห็นผู้เล่นในระยะ 3 ช่อง = เข้าตี (ผู้ใช้สั่ง 2026-10-19 · เดิม 10)
// ระยะไล่ (เลิกไล่เมื่อห่างจากจุดเริ่มไล่เกิน): มอนทุกตัวในแมพ 6–10 = 6 ช่อง (ผู้ใช้สั่ง 2026-10-19) · แมพอื่น = ระยะมองเห็น แต่ไม่ต่ำกว่า MOB_CHASE_RANGE เดิม · บอสดันเจี้ยน/หุ่นซ้อมไม่เกี่ยว
// มอนโหด (def.fierce · แมพสวรรค์ตั้งแต่ป่าไผ่สิงห์หิน · ผู้ใช้สั่ง 2026-11-17): ตีก่อนในระยะ 3 ช่อง (บอส 5) ไล่ 6 ช่อง (บอส 5→6) ดู FIERCE_* ใน monsterTuningConfig.ts
import type { MobDef } from "./game";
import { FIERCE_AGGRO_RANGE, FIERCE_BOSS_AGGRO_RANGE, FIERCE_CHASE_RANGE } from "./monsterTuningConfig";

export const MAP_NO: Readonly<Record<string, number>> = {
  "ban-pak-ao": 1, "thung-na": 2, "pa-chai-len": 3, "peat": 4, "emerald-cave": 5, "rainforest-waterfall": 6, "red-field": 7,
  "lost-jungle-city": 8, "mist-mountain": 9, "naga-river": 10, "himmapan-forest": 11, "phu-pha-yak": 12, "khao-rahu": 13,
};
export const AGGRO_BOSS_FROM_MAP = 6, AGGRO_BOSS_RANGE = 5;
export const AGGRO_MOB_MAPS: readonly [number, number] = [6, 10], AGGRO_MOB_RANGE = 3;
export const CHASE_RANGE_MAPS_6_10 = 6;

/** ระยะที่มอนชนิดนี้เห็นผู้เล่นแล้วเข้าตีเองในแมพนี้ (ช่อง) · 0 = ไม่ตีก่อน */
export function aggroRangeOf(mapId: string, def: Pick<MobDef, "boss" | "bossFight" | "dummy" | "fierce"> | undefined): number {
  if (def?.fierce && !def.bossFight && !def.dummy) return def.boss ? FIERCE_BOSS_AGGRO_RANGE : FIERCE_AGGRO_RANGE;
  const n = MAP_NO[mapId];
  if (!n || !def || def.bossFight || def.dummy) return 0;
  if (def.boss) return n >= AGGRO_BOSS_FROM_MAP ? AGGRO_BOSS_RANGE : 0;
  return n >= AGGRO_MOB_MAPS[0] && n <= AGGRO_MOB_MAPS[1] ? AGGRO_MOB_RANGE : 0;
}

/** ระยะไล่ตาม (ช่อง จากจุดเริ่มไล่) · แมพ 6–10 = 6 ช่องทุกตัว · แมพอื่น = ระยะมองเห็น แต่ไม่ต่ำกว่า base (MOB_CHASE_RANGE) */
export function chaseRangeOf(mapId: string, def: Pick<MobDef, "boss" | "bossFight" | "dummy" | "fierce"> | undefined, base: number): number {
  if (def?.fierce && !def.bossFight && !def.dummy) return Math.max(FIERCE_CHASE_RANGE, aggroRangeOf(mapId, def));
  const n = MAP_NO[mapId];
  if (n && def && !def.bossFight && !def.dummy && n >= AGGRO_MOB_MAPS[0] && n <= AGGRO_MOB_MAPS[1]) return CHASE_RANGE_MAPS_6_10;
  return Math.max(base, aggroRangeOf(mapId, def));
}
