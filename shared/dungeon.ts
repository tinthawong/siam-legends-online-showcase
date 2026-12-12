// ดันเจี้ยนถ้ำกระจกมายา (บอสปาร์ตี้): ลอจิกล้วนใช้ร่วม client/server
//   ปาร์ตี้เข้า (คนเดียวก็ได้) · เลเวล 200+ · วันละ 3 รอบต่อคน (รีเซ็ตเวลาเดียวกับเควสประจำวัน) · 1 ปาร์ตี้ = 1 ห้อง
//   บอสตาย = ชนะ แจกดรอป แล้วส่งกลับเมืองหลังหน่วง · ตายหมดทั้งห้อง = แพ้ ส่งกลับเมือง
import { DAILY_RESET_HOUR } from "./dailyQuest";
import { BOSS_DROP_DEFS } from "./bossDropItems";
import BOSS_DROPS from "./data/bossDrops.json";

export const DUNGEON_ID = "mirror-dungeon";      // id แมพห้องดันเจี้ยน (ไม่อยู่ใน MAPS · ดู getMap)
export const DUNGEON_KEY = "mirror";             // id ในหน้าต่างดันเจี้ยน
export const DUNGEON_MIN_LEVEL = BOSS_DROPS.reqLevel;
/** เข้าดันเจี้ยนคนเดียว (โซโล่ / ปาร์ตี้มีคนเดียว): เลือดบอสเท่านี้ของปกติ ทุกดันทุกระดับ รวมร่างถัดไป (ผู้ใช้สั่ง 2026-10-23 "50% ของปาร์ตี้") */
export const DUNGEON_SOLO_HP_MUL = 0.5;
export const DUNGEON_DAILY_RUNS = 3;
/** ถ้ำกระจกมายา: ยันต์รีออฟ % ต่อคนต่อรอบ (เดิมได้ทุกรอบ) · เบี้ยทุกรอบที่เคลียร์ · ผู้ใช้สั่ง 2026-10-24 */
export const DUNGEON_REROLL_PCT = 30;   // เลิกใช้ 2026-11-03 (ตารางรางวัลใหม่ shared/dungeonRewards.ts) · คงค่าไว้ให้เทสต์/บันทึกเดิม
export const DUNGEON_MIRROR_MONEY = 15_000;
/** ดันหินสี (พยัคฆ์): หินแดงไม่อยู่ในหิน 5 เม็ดแล้ว (เดิมเม็ดละ 20%) · แยกเป็นโอกาส % ต่อคนต่อรอบ (ผู้ใช้สั่ง 2026-10-24 กันหินแดงเฟ้อ) */
export const DUNGEON_STONE_RED_PCT = 10;
/** true = จำกัดรวมทุกดันวันละ DUNGEON_DAILY_RUNS (นับเมื่อเคลียร์บอสเท่านั้น) */
export const DUNGEON_RUNS_LIMITED = false;   // ไม่จำกัดครั้ง (ผู้ใช้สั่ง 2026-11-03 หลังรุ่น 165)
// เดิม: true   // เปิดอีกครั้ง 2026-11-03 (แพ็กหน้าต่างดันเจี้ยน: "สิทธิ์วันนี้ x / 3" · หมด = "สิทธิ์วันนี้หมดแล้ว") · ยังนับเมื่อเคลียร์บอสเหมือนเดิม
export const DUNGEON_WIN_CLOSE_MS = 10_000;      // บอสตายแล้วให้เก็บของ/คุยกันก่อนส่งกลับ (ผู้ใช้สั่ง 2026-11-10: 30 → 10 วิ ผู้เล่นขอ)
export const DUNGEON_WIPE_MS = 12_000;           // ตายหมดทั้งห้องแล้วรอเท่านี้ก่อนส่งกลับ
export const DUNGEON_PASS_MS = 30 * 60_000;
/** ห้องบอส: ทุกคนกด "พร้อม" (หรือหัวหน้ากด "เริ่มเลย") → นับถอยหลังเท่านี้ → บอสเริ่มตี · ก่อนเริ่มบอสยืนนิ่งและตีบอสไม่ได้ (ผู้ใช้สั่ง 2026-10-21) */
export const DUNGEON_COUNTDOWN_MS = 3000;      // สิทธิ์เข้าห้องหมดอายุ

/** เลขรุ่นการรีเซ็ตรอบทั้งเซิร์ฟเวอร์: เพิ่มเลขนี้ = ทุกคนที่เก็บเลขรุ่นเก่า (หรือไม่มี) ถือว่ายังไม่ใช้รอบเลย โดยไม่ต้องแก้ฐานข้อมูล */
export const DUNGEON_RESET_EPOCH = 1;
export interface DungeonState { day: number; runs: number; ep?: number }
const dayKey = (ms: number): number => Math.floor((ms + (7 - DAILY_RESET_HOUR) * 3600_000) / 86_400_000);
export const dungeonDay = dayKey;
export function parseDungeon(raw: unknown): DungeonState | undefined {
  const v = raw as Partial<DungeonState> | null | undefined;
  if (!v || typeof v !== "object") return undefined;
  const n = (x: unknown) => (Number.isFinite(x) && (x as number) >= 0 ? Math.floor(x as number) : 0);
  return { day: n(v.day), runs: n(v.runs), ep: n(v.ep) };
}
export const dungeonRunsLeft = (d: DungeonState | undefined, now: number): number =>
  !DUNGEON_RUNS_LIMITED ? DUNGEON_DAILY_RUNS : Math.max(0, DUNGEON_DAILY_RUNS - (d && d.day === dayKey(now) && (d.ep ?? 0) === DUNGEON_RESET_EPOCH ? d.runs : 0));

/** สุ่มดรอปบอส: แต่ละชิ้นสุ่มแยก (อัตรา dropRate ต่อชิ้น) · คืน id ไอเทมที่ได้ */
/** ดรอปเดิมของถ้ำกระจกระดับนรก (ยันต์รีออฟ 30% + อาวุธบอสแดง 0.5%/1%) · false = ไม่ดรอป (ผู้ใช้สั่ง 2026-11-03) */
export const DUNGEON_LEGACY_DROPS = false;
export const DUNGEON_TOP_DROP_RATE: number = BOSS_DROPS.topDropRate;   // คนทำดาเมจบอสสูงสุดในห้อง
export function rollDungeonDrops(rnd: () => number = Math.random, boost = 1, rate: number = BOSS_DROPS.dropRate): string[] {
  const out: string[] = [];
  for (const d of BOSS_DROP_DEFS) if (rnd() < rate * boost) out.push(d.item);
  return out;
}

// ---------- หลายดันเจี้ยน (ทะเบียน · ผู้ใช้สั่งเพิ่มเจ้าพยัคฆ์ยันต์ทอง 2026-10-21) ----------
// ถ้ำกระจกมายา = DUNGEON_ID เดิม (ระดับ "ปกติ/ยาก" แสดงในห้องเท่านั้น ไม่เปลี่ยนการต่อสู้)
// เจ้าพยัคฆ์ยันต์ทอง = ดันเจี้ยนหินสี 4 ระดับ: ผ่านดัน = ทุกคนในห้องได้หินสีคละ 5 เม็ด + เบี้ย · ไม่ให้ EXP
export const TIGER_DUNGEON_ID = "tiger-dungeon";
export const PUROI_DUNGEON_ID = "puroi-boss";
export const CHALAWAN_DUNGEON_ID = "chalawan-boss";
export const ANODAT_DUNGEON_ID = "anodat-boss";
export interface DungeonReward { tMin: number; tMax: number; count: number; money: number }
export interface DungeonTier { key: string; label: string; minLevel: number; mob: string; open: boolean; reward?: DungeonReward }
export interface DungeonDef { key: string; mapId: string; name: string; tiers: DungeonTier[] }
export const DUNGEON_DEFS: Record<string, DungeonDef> = {
  // 4 ระดับตามแพ็กดีไซน์หน้าต่างดันเจี้ยน (ผู้ใช้สั่ง 2026-11-03 · เดิม ปกติ/ยาก Lv.200 บอสเดียวกัน): ง่าย/ปกติ/ยาก = บอสย่อส่วน (shared/bossSkills.ts MIRROR_TIERS) · นรก = บอสเดิม
  mirror: { key: "mirror", mapId: DUNGEON_ID, name: "ถ้ำกระจกมายา", tiers: [
    { key: "easy", label: "ง่าย", minLevel: 30, mob: "mirror_boss_easy", open: true },
    { key: "normal", label: "ปกติ", minLevel: 80, mob: "mirror_boss_normal", open: true },
    { key: "hard", label: "ยาก", minLevel: 130, mob: "mirror_boss_hard", open: true },
    { key: "hell", label: "นรก", minLevel: 180, mob: "mirror_boss", open: true },
  ] },
  tiger: { key: "tiger", mapId: TIGER_DUNGEON_ID, name: "เจ้าพยัคฆ์ยันต์ทอง", tiers: [
    { key: "easy", label: "ง่าย", minLevel: 50, mob: "tiger_boss_easy", open: true, reward: { tMin: 1, tMax: 3, count: 5, money: 5_000 } },
    { key: "normal", label: "ปกติ", minLevel: 100, mob: "tiger_boss_normal", open: true, reward: { tMin: 4, tMax: 6, count: 5, money: 10_000 } },
    { key: "hard", label: "ยาก", minLevel: 150, mob: "tiger_boss_hard", open: true, reward: { tMin: 7, tMax: 9, count: 5, money: 20_000 } },
    { key: "hell", label: "นรก", minLevel: 200, mob: "tiger_boss_hell", open: true, reward: { tMin: 9, tMax: 10, count: 5, money: 35_000 } },
  ] },
  // ตำหนักปู่ร้อยพระ (แพ็ก dungeon_ui_v3 + dungeon_puroi · ผู้ใช้สั่ง 2026-11-13): ดรอปพระเครื่องอย่างเดียว (shared/puroiAmulets.ts) · บอส shared/data/bossSkills_puroi.json
  puroi: { key: "puroi", mapId: PUROI_DUNGEON_ID, name: "ตำหนักปู่ร้อยพระ", tiers: [
    { key: "easy", label: "ง่าย", minLevel: 90, mob: "puroi_boss_easy", open: true },
    { key: "normal", label: "ปกติ", minLevel: 140, mob: "puroi_boss_normal", open: true },
    { key: "hard", label: "ยาก", minLevel: 190, mob: "puroi_boss_hard", open: true },
    { key: "hell", label: "นรก", minLevel: 240, mob: "puroi_boss_hell", open: true },
  ] },
  // ชาละวันเกล็ดเพชร (แพ็ก dungeon_chalawan + dungeon_ui_v3 (1) · ผู้ใช้สั่ง 2026-11-14): รางวัล = ชุดเกล็ดเพชรชาละวัน 3 ชิ้น + เกล็ดเพชร + เบี้ย (shared/chalawanGear.ts) · บอส shared/data/bossSkills_chalawan.json
  chalawan: { key: "chalawan", mapId: CHALAWAN_DUNGEON_ID, name: "ชาละวันเกล็ดเพชร", tiers: [
    { key: "easy", label: "ง่าย", minLevel: 70, mob: "chalawan_boss_easy", open: true },
    { key: "normal", label: "ปกติ", minLevel: 120, mob: "chalawan_boss_normal", open: true },
    { key: "hard", label: "ยาก", minLevel: 170, mob: "chalawan_boss_hard", open: true },
    { key: "hell", label: "นรก", minLevel: 220, mob: "chalawan_boss_hell", open: true },
  ] },
  // สระอโนดาตต้องสาป (แพ็ก pack-20261117/02_dungeon_anodat · ผู้ใช้อนุมัติ 2026-11-17): บอสพญามกรบัว 2 ร่าง · ไม่ต้องจุติ (ผู้ใช้สั่ง 2026-11-18) · วันละ 3 รอบ (นับเมื่อชนะ) · รางวัล shared/anodat.ts
  anodat: { key: "anodat", mapId: ANODAT_DUNGEON_ID, name: "สระอโนดาตต้องสาป", tiers: [
    { key: "easy", label: "ง่าย", minLevel: 250, mob: "makara_boss_easy", open: true },
    { key: "normal", label: "ปกติ", minLevel: 265, mob: "makara_boss_normal", open: true },
    { key: "hard", label: "ยาก", minLevel: 280, mob: "makara_boss_hard", open: true },
    { key: "hell", label: "นรก", minLevel: 310, mob: "makara_boss_hell", open: true },
  ] },
};
export const DUNGEON_MAP_IDS: readonly string[] = Object.values(DUNGEON_DEFS).map((d) => d.mapId);
export const isDungeonMap = (mapId: string | null | undefined): boolean => !!mapId && DUNGEON_MAP_IDS.includes(mapId);
export const dungeonByMap = (mapId: string | null | undefined): DungeonDef | undefined => Object.values(DUNGEON_DEFS).find((d) => d.mapId === mapId);
/** ระดับของดันเจี้ยน (ไม่รู้จัก/ปิด = ระดับแรกที่เปิด) */
export function dungeonTier(def: DungeonDef, tierKey: unknown): DungeonTier {
  const open = def.tiers.filter((t) => t.open);
  return open.find((t) => t.key === tierKey) ?? open[0] ?? def.tiers[0];
}
/** สีหินรางวัล: เขียว/ฟ้า/ม่วง/ส้ม/แดง สุ่มเท่ากัน (ผู้ใช้เลือก สีละ 20%) · หินแดงไม่มี T */
/** หินสี T เอาออกจากเกม (ผู้ใช้สั่ง 2026-10-30 "ให้เหลือแค่หินแดง") · ดันเจี้ยนหินสีแจกเบี้ย + โอกาสหินแดงเดิม · false = แจกหินสี T count เม็ดแบบเดิม */
export const TIER_STONES_REMOVED = true;
export const REWARD_STONE_COLORS = ["green", "blue", "purple", "orange"] as const;   // หินแดงแยกเป็นโอกาส DUNGEON_STONE_RED_PCT (2026-10-24)
/** สุ่มหินรางวัล count เม็ด: สีสุ่มเท่ากัน · T สุ่มเท่ากันใน tMin–tMax · คืน id ไอเทม (stone_<สี>_t<n> / stone_red) */
export function rollStoneReward(r: DungeonReward, rnd: () => number = Math.random): string[] {
  const out: string[] = [];
  if (TIER_STONES_REMOVED) { if (rnd() * 100 < DUNGEON_STONE_RED_PCT) out.push("stone_red"); return out; }   // หินสี T เอาออกจากเกม: เหลือแค่โอกาสหินแดงเดิม (+ เบี้ย)
  for (let i = 0; i < r.count; i++) {
    const c = REWARD_STONE_COLORS[Math.min(REWARD_STONE_COLORS.length - 1, Math.floor(rnd() * REWARD_STONE_COLORS.length))];
    const t = r.tMin + Math.min(r.tMax - r.tMin, Math.floor(rnd() * (r.tMax - r.tMin + 1)));
    out.push(`stone_${c}_t${t}`);
  }
  if (rnd() * 100 < DUNGEON_STONE_RED_PCT) out.push("stone_red");
  return out;
}
