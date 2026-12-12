// แหล่งได้ยันต์รีออฟในเกม (ผู้ใช้สั่ง 2026-11-01 "ของพวกนี้หาได้จากในเกม · บอสโลกง่าย · หอคอยกลาง-ยาก · บอสแมพ Lv150+ ยากหน่อย" · ร่างเรท "เอาตามนี้")
// ยันต์ 3 ชนิด: รีแถว (ร้านทอง 30) · รีออฟ (50) · ล็อครีออฟ (150) · ระบบคราฟยันต์ "ค่อยก่อน" (ยังไม่ทำ)
// ของที่ได้จากในเกมผูกตัวละคร (YS_ITEM) · ฟังก์ชันสุ่มรับตัวสุ่ม (rng 0..1) จากผู้เรียกเพื่อเทสต์ได้ · server เป็นคนเรียกและแจกของ
export const YS_ENABLED = true;
export type YsKind = "line" | "reroll" | "lock";
/** ไอเทมที่แจก (ผูกตัวละคร) */
export const YS_ITEM: Readonly<Record<YsKind, string>> = { line: "reroll_line_cb", reroll: "reroll_scroll_cb", lock: "reroll_lock_cb" };   // แบบผูกตัวละคร (ช่างตีบวกใช้แบบผูกก่อน)
export interface YsDrop { item: string; count: number }

// ---------- บอสโลก: ผู้ได้รางวัลร่วมรบ (ปราบสำเร็จ + ดาเมจถึง WB_JOIN_MIN_DMG) ----------
export const YS_WB = { line: { pct: 100, min: 1, max: 2 }, reroll: { pct: 50 }, lock: { pct: 5 }, top10Reroll: 1, top1Lock: 1 } as const;
export function wbYantraRoll(rank: number, rng: () => number): YsDrop[] {
  const out = new Map<string, number>();
  const add = (k: YsKind, n: number) => { if (n > 0) out.set(YS_ITEM[k], (out.get(YS_ITEM[k]) ?? 0) + n); };
  if (rng() * 100 < YS_WB.line.pct) add("line", YS_WB.line.min + Math.floor(rng() * (YS_WB.line.max - YS_WB.line.min + 1)));
  if (rng() * 100 < YS_WB.reroll.pct) add("reroll", 1);
  if (rng() * 100 < YS_WB.lock.pct) add("lock", 1);
  if (rank >= 1 && rank <= 10) add("reroll", YS_WB.top10Reroll);   // ดาเมจ 10 อันดับแรก: รีออฟ +1 แน่นอน
  if (rank === 1) add("lock", YS_WB.top1Lock);                      // อันดับ 1: ล็อค 1 แน่นอน
  return [...out].map(([item, count]) => ({ item, count }));
}

// ---------- หอคอย: ผ่านชั้นบอส (10, 20, … 100) · ทุกคนที่อยู่ในห้องและไม่สลบ ----------
/** [ชั้นถึง, รีแถว %, รีออฟ %, ล็อค %] · ชั้น 100 = รีออฟ ×2 แน่นอน + ล็อค 15% */
const YS_TOWER: readonly [number, number, number, number][] = [[30, 15, 0, 0], [60, 25, 10, 0], [90, 0, 20, 3]];
export const YS_TOWER_TOP = { reroll: 2, lockPct: 15 } as const;
export function towerYantraRoll(floor: number, rng: () => number): YsDrop[] {
  if (floor % 10 !== 0 || floor < 10) return [];
  if (floor >= 100) {
    const out: YsDrop[] = [{ item: YS_ITEM.reroll, count: YS_TOWER_TOP.reroll }];
    if (rng() * 100 < YS_TOWER_TOP.lockPct) out.push({ item: YS_ITEM.lock, count: 1 });
    return out;
  }
  const row = YS_TOWER.find((r) => floor <= r[0]) ?? YS_TOWER[YS_TOWER.length - 1];
  const out: YsDrop[] = [];
  if (row[1] && rng() * 100 < row[1]) out.push({ item: YS_ITEM.line, count: 1 });
  if (row[2] && rng() * 100 < row[2]) out.push({ item: YS_ITEM.reroll, count: 1 });
  if (row[3] && rng() * 100 < row[3]) out.push({ item: YS_ITEM.lock, count: 1 });
  return out;
}

// ---------- บอสแมพ Lv.150 ขึ้นไป: ทุกคนที่ได้แบ่ง EXP ตอนบอสตาย ----------
export const YS_MAP_BOSS_MIN_LEVEL = 150;
/** [เลเวลบอสตั้งแต่, รีแถว %, รีออฟ %, ล็อค %] (เลือกแถวสูงสุดที่ถึง) */
const YS_MAP_BOSS: readonly [number, number, number, number][] = [[150, 8, 4, 0.5], [200, 12, 6, 1]];
export function mapBossYantraRoll(level: number, rng: () => number): YsDrop[] {
  if (level < YS_MAP_BOSS_MIN_LEVEL) return [];
  const row = [...YS_MAP_BOSS].reverse().find((r) => level >= r[0])!;
  const out: YsDrop[] = [];
  if (rng() * 100 < row[1]) out.push({ item: YS_ITEM.line, count: 1 });
  if (rng() * 100 < row[2]) out.push({ item: YS_ITEM.reroll, count: 1 });
  if (rng() * 100 < row[3]) out.push({ item: YS_ITEM.lock, count: 1 });
  return out;
}
