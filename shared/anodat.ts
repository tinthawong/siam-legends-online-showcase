// สระอโนดาตต้องสาป (แพ็ก pack-20261117/02_dungeon_anodat + 03_dungeon_select · ผู้ใช้อนุมัติ 2026-11-17) — ลอจิกล้วนใช้ร่วม client/server
//   ไม่ต้องจุติ (เลเวลตามระดับ) · วันละ 3 รอบต่อตัวละคร รีเซ็ต 05:00 (เวลาเดียวกับเควสประจำวัน) · นับรอบเมื่อชนะเท่านั้น (แพ้/ออกก่อน = ไม่เสียรอบ)
//   รางวัลเฉพาะรอบที่ชนะ: เบี้ยแน่นอน (shared/dungeonRewards.ts DG_REWARDS.anodat) + โอกาสต่อคนต่อรอบ: กลีบบัวทิพย์ · แร่รุ้ง · ของ T1+ ถึง T5+ สุ่ม 1 ชิ้นตามอาชีพ (shared/tplus.ts tplusPick)
//   ตายในดันฟื้นที่เดิมไม่ได้ (server ปิดคืนชีพจ่ายเบี้ย) · บอส server/src/makaraFight.ts
import { DUNGEON_DEFS, dungeonDay, type DungeonState } from "./dungeon";
import { LOTUS_PETAL, PETAL_SHARD } from "./rebirthConfig";
import { RAINBOW_ORE, tplusPick } from "./tplus";

export const ANODAT_KEY = "anodat";
export const ANODAT_DAILY_RUNS = 3;
/** false = ไม่จำกัดรอบ (ผู้ใช้สั่ง 2026-11-18 "ปรับให้ไม่จำกัดรอบ") · ตัวนับรอบยังอยู่ เปิดกลับได้ด้วยค่านี้ */
export const ANODAT_RUNS_LIMITED = false;
export const ANODAT_MIN_REBIRTH = 0;   // ผู้ใช้สั่ง 2026-11-18 "ไม่ต้องจุติก็เข้าได้" (เดิม 1 = วนไม่จบ: จุติต้องใช้ดอกบัว ดอกบัวได้จากดันนี้เท่านั้น)
/** เลขรุ่นรีเซ็ตรอบทั้งเซิร์ฟ (เพิ่มเลข = ทุกคนได้รอบคืนโดยไม่แก้ฐานข้อมูล) */
export const ANODAT_EPOCH = 1;
export type AnodatTierKey = "easy" | "normal" | "hard" | "hell";
export const ANODAT_TIER_KEYS: readonly AnodatTierKey[] = ["easy", "normal", "hard", "hell"];

/** รอบที่เหลือวันนี้ (ข้ามวัน 05:00 / เลขรุ่นเปลี่ยน = เต็ม 3) */
export const anodatRunsLeft = (d: DungeonState | undefined, now: number): number =>
  Math.max(0, ANODAT_DAILY_RUNS - (d && d.day === dungeonDay(now) && (d.ep ?? 0) === ANODAT_EPOCH ? d.runs : 0));
/** สถานะรอบของวันนี้ (สร้าง/รีเซ็ตเมื่อข้ามวัน) · แก้ในที่ (server บันทึกพร้อม quests) */
export function anodatState(q: { adg?: DungeonState }, now: number): DungeonState {
  const day = dungeonDay(now), d = q.adg;
  if (!d || d.day !== day || (d.ep ?? 0) !== ANODAT_EPOCH) q.adg = { day, runs: 0, ep: ANODAT_EPOCH };
  return q.adg!;
}
/** ชนะ 1 รอบ: หักรอบ (เรียกเฉพาะตอนบอสตาย) */
export function anodatUseRun(q: { adg?: DungeonState }, now: number): number { const d = anodatState(q, now); d.runs = Math.min(ANODAT_DAILY_RUNS, d.runs + 1); return anodatRunsLeft(d, now); }
/** เหตุผลที่เข้าไม่ได้ (null = เข้าได้) · เลเวลตรวจแยกตามระดับ */
export function anodatWhy(rb: number, d: DungeonState | undefined, now: number): string | null {
  if (ANODAT_MIN_REBIRTH > 0 && rb < ANODAT_MIN_REBIRTH) return `ต้องจุติครั้งที่ ${ANODAT_MIN_REBIRTH}`;
  if (ANODAT_RUNS_LIMITED && anodatRunsLeft(d, now) <= 0) return "รอบสระอโนดาตวันนี้หมดแล้ว";
  return null;
}

/** โอกาสต่อคนต่อรอบที่ชนะ (%) ตามแพ็ก anodat_data.json > difficulties · tp<n> = ของ T<n>+ สุ่ม 1 ชิ้นตามอาชีพ */
export const ANODAT_CHANCE: Readonly<Record<AnodatTierKey, Readonly<Record<string, number>>>> = {
  // แร่รุ้ง ×4 (2026-11-22 ชุด D · เดิม 0.3/0.5/0.8/1.2) · ทบทวนจากราคาตลาดหลัง 1-2 สัปดาห์
  // กลีบบัวทิพย์ 10% ทุกระดับ (ผู้ใช้สั่ง 2026-11-23 "ปรับเรทกลีบในดันเป็น 10%" · เดิม 0.5/1/2/3)
  easy: { petal: 10, rore: 1.2, tp1: 0.1, tp2: 0.02 },
  normal: { petal: 10, rore: 2, tp1: 0.2, tp2: 0.05, tp3: 0.01 },
  hard: { petal: 10, rore: 3.2, tp1: 0.3, tp2: 0.08, tp3: 0.02, tp4: 0.003 },
  hell: { petal: 10, rore: 4.8, tp1: 0.5, tp2: 0.1, tp3: 0.03, tp4: 0.005, tp5: 0.0005 },
};
/** เบี้ยต่อรอบที่ชนะ (ตรงกับ DG_REWARDS.anodat) */
export const ANODAT_BIA: Readonly<Record<AnodatTierKey, number>> = { easy: 120_000, normal: 180_000, hard: 260_000, hell: 400_000 };
export const isAnodatTier = (k: string): k is AnodatTierKey => (ANODAT_TIER_KEYS as readonly string[]).includes(k);
/** สุ่มของโอกาส 1 คน 1 รอบ (ไม่รวมเบี้ย): สุ่มแยกทีละรายการตามลำดับตาราง · คืนรหัสไอเทม (T+ เลือกชิ้นตามอาชีพ) */
export function rollAnodatReward(tier: string, cls: string | null | undefined, rng: () => number = Math.random): string[] {
  if (!isAnodatTier(tier)) return [];
  const out: string[] = [];
  for (const [k, pct] of Object.entries(ANODAT_CHANCE[tier])) {
    if (!(rng() * 100 < pct)) continue;
    if (k === "petal") out.push(LOTUS_PETAL);
    else if (k === "rore") out.push(RAINBOW_ORE);
    else if (k.startsWith("tp")) out.push(tplusPick(cls, Number(k.slice(2)), rng));
  }
  return out;
}
export const ANODAT_DEF = DUNGEON_DEFS.anodat;
/** เศษกลีบบัวทิพย์ต่อคนต่อรอบที่ชนะ (ทุกระดับเท่ากัน · แน่นอน ไม่สุ่ม · ครบ 100 แลกกลีบ 1 ที่ยายทิพย์ · shared/rebirthConfig.ts PETAL_SHARD) */
export const ANODAT_SHARD_PER_WIN = 1;
export { PETAL_SHARD };
