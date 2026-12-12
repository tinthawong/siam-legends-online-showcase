// ข้อมูลเซ็ตอุปกรณ์ T1–T10 (shared/data/gear_sets.json สร้างด้วย tools/gen_gear_sets.py) · ฟังก์ชันล้วน ไม่แตะ DOM/DB
// ขั้นที่ 1: ข้อมูล + ตัวอ่านเท่านั้น · ตัวนับเซ็ต/สุ่มคุณภาพ/ดรอป อยู่ขั้นถัดไป · ยังไม่มีโค้ดเกมเรียกไฟล์นี้
import DATA from "./data/gear_sets.json";
import HI from "./data/gear_sets_t11_20.json";
import HI2 from "./data/gear_sets_t21_26.json";   // เซ็ต T21–T26 (balance/gear-sets-t21-26.json → copy ไป shared/data)   // เซ็ต T11–T20 (ชื่อ + โบนัส 2/4 ชิ้น · tools/gen_gear_sets_t11_20.py) — ใช้กับตัวนับเซ็ตและการ์ดเซ็ตเท่านั้น (เลเวลที่ใส่ได้ของชิ้นอยู่ใน equipment_base)

export const TIERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export type Tier = (typeof TIERS)[number];
export type BonusStat = (typeof DATA.stats)[number];
export type Bonus = Partial<Record<BonusStat, number>>;
export interface TierSet { name: string; b2: Bonus; b4: Bonus; score: number }
export interface SetMap { id: string | null; name: string; minLv: number; maxLv: number; tiers: [number, number]; planned?: boolean }

export const GEAR_SET_DATA = DATA;
export const SET_OF = (t: number): TierSet | null =>
  ((DATA.tiers as unknown as Record<string, TierSet>)[String(t)] ?? (HI.tiers as unknown as Record<string, TierSet>)[String(t)] ?? (HI2.tiers as unknown as Record<string, TierSet>)[String(t)] ?? null);
/** เลเวลที่ใส่ได้ของขั้น (แมตช์เลเวลมอนของแมพที่ดรอปขั้นนั้น) */
export const wearLevelOf = (t: number): number | null => ((DATA.wearLevel as Record<string, number>)[String(t)] ?? null);
export const SET_MAPS = DATA.maps as unknown as SetMap[];
/** ขั้นที่ดรอปในแมพนี้ (id แมพในเกม) · ไม่มีในตาราง = [] */
export const tiersOfMap = (mapId: string): number[] => SET_MAPS.find((m) => m.id === mapId)?.tiers ?? [];
/** ขั้นจากชื่อ tier ในตารางสเตตัส ("T3" → 3) · ไม่ใช่รูปแบบ T1–T10 = null */
export const tierNumber = (tier: string | undefined): number | null => {
  const m = /^T(\d+)$/.exec(tier ?? "");
  const n = m ? Number(m[1]) : NaN;
  return n >= 1 && n <= 10 ? n : null;
};
/** ขั้นสำหรับระบบเซ็ตโบนัส: T1–T20 (tierNumber ด้านบนยังจำกัด T1–T10 เพราะใช้กับการปรับเลเวล/DEF ของ T1–T10) */
export const setTierNumber = (tier: string | undefined): number | null => {
  const m = /^T(\d+)$/.exec(tier ?? "");
  const n = m ? Number(m[1]) : NaN;
  return n >= 1 && n <= 26 ? n : null;
};

// ---------- ขั้น 2: ตัวนับเซ็ตและโบนัส (ฟังก์ชันล้วน · server ตัดสินผ่าน gearOf ใน equipment.ts) ----------
/** ช่องที่นับเข้าเซ็ต (ชุด 4 ช่อง · อาวุธ/โล่/เครื่องประดับไม่เข้าเซ็ต · หัวกลาง/หัวล่างยังไม่มีไอเทมในเกม) */
export const SET_SLOTS: readonly string[] = ["head_top", "armor", "garment", "shoes"];
/** ขั้นต่ำของแต่ละชั้นโบนัส: 2 ชิ้น = ชั้นที่ 1 · 4 ชิ้น = ชั้นที่ 2 (ได้ชั้นที่ 1 ด้วย) */
export const SET_PIECES_B2 = 2, SET_PIECES_B4 = 4;

export interface ActiveSet { tier: number; name: string; count: number; two: boolean; four: boolean }

/**
 * เซ็ตที่เปิดอยู่จากของที่สวม — นับ "ต่อขั้น" แยกกัน (ซ้อนข้ามขั้นได้: เช่น หมวก+ชุด T3 กับ ผ้าคลุม+รองเท้า T4 → เปิดชั้น 2 ชิ้นของทั้ง T3 และ T4)
 * pieces = ของที่สวมอยู่ (ช่อง + ชื่อขั้น "T3") · ช่องเดียวมีชิ้นเดียวอยู่แล้ว · ชิ้นที่ไม่มีขั้น/ช่องนอกเซ็ต ไม่นับ · คุณภาพไม่มีผล
 * เรียงตามขั้นน้อย → มาก
 */
export function activeSets(pieces: readonly { slot: string; tier?: string }[]): ActiveSet[] {
  const count = new Map<number, Set<string>>();
  for (const p of pieces) {
    const t = setTierNumber(p.tier);
    if (t === null || !SET_SLOTS.includes(p.slot)) continue;
    if (!count.has(t)) count.set(t, new Set());
    count.get(t)!.add(p.slot);
  }
  const out: ActiveSet[] = [];
  for (const [tier, slots] of [...count.entries()].sort((a, b) => a[0] - b[0])) {
    const n = slots.size;
    if (n < SET_PIECES_B2) continue;
    out.push({ tier, name: SET_OF(tier)?.name ?? `T${tier}`, count: n, two: true, four: n >= SET_PIECES_B4 });
  }
  return out;
}

/** รวมโบนัสของทุกเซ็ตที่เปิด (ชั้น 4 ชิ้นรวมชั้น 2 ชิ้นเสมอ) */
export function setBonusTotal(sets: readonly ActiveSet[]): Bonus {
  const out: Bonus = {};
  const add = (b: Bonus) => { for (const [k, v] of Object.entries(b) as [BonusStat, number][]) out[k] = (out[k] ?? 0) + v; };
  for (const s of sets) { const d = SET_OF(s.tier); if (!d) continue; if (s.two) add(d.b2); if (s.four) add(d.b4); }
  return out;
}
