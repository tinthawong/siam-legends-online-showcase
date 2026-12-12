// ดรอปอุปกรณ์ "ตามแมพ" + สุ่มคุณภาพ (สเปก docs/gear-sets.md) — ฟังก์ชันล้วน ไม่มี I/O · ใช้ฝั่ง server เท่านั้น (ห้าม import จาก main chunk ของ client)
// แทนกติกาช่วงเลเวลมอน (itemSources.rollGearDrops) เมื่อ GEAR_SET_ENABLED เปิด:
//   แมพ 1 ปากอ่าว T1–T2 · แมพ 2 ทุ่งนา T3–T4 · แมพ 3 ป่าชายเลน T5–T6 · แมพ 4 T7–T8 · แมพ 5 T9–T10 (ตาราง SET_MAPS ใน gear_sets.json)
//   โอกาสต่อขั้น = ฐานของขั้น × (0.4 + 1.2 × f) โดย f = ตำแหน่งเลเวลมอนในแมพ (มอนเลเวลต่ำ = ยาก/คุณภาพต่ำ · เลเวลสูง = ง่าย/คุณภาพดี)
//   บอส = ตารางบอสเดิม × drop.bossScale (ผู้ใช้สั่งปรับ: ใช้ตารางตรง ๆ ไม่ใช้ BOSS_DROP_SCALE 0.01 ของระบบเดิม) และคุณภาพคิดที่ f = 1
//   แยกสุ่มเป็นสองกลุ่มต่อขั้น: "ชุด" (หัวบน/ชุด/ผ้าคลุม/รองเท้า รวมหมวกฟาง/หมวกเหล็กที่เปิดให้ดรอป) กับ "อาวุธ" (ทุกสายอาชีพ · ไม่มีอาชีพก็ได้ · ใส่ไม่ได้ถ้าไม่ใช่สายนั้น)
//   เครื่องประดับ (ธรรมดา/เกรดสูง) ใช้กฎเดิมตามช่วงเลเวลมอน แต่ได้ค่าสุ่มด้วย
import DATA from "./data/gear_sets.json";
import { CATALOG, dropGroups } from "./itemSources";
import { SET_MAPS, tierNumber } from "./gearSets";
import { STAT_ROWS, offKindOf, rollTierOf } from "./equipment";
import { rollGear, type GearRoll } from "./gearRoll";
import { HI_ROWS } from "./gearLevels";
import { WHITE_ONLY_DROPS, rollDropQuality, rollKillQuality } from "./forgeConfig";
import { GEAR_RETIER_ENABLED, mapDropTotal, newTiersOfMap, tierShares } from "./gearTiers";

/** หมวก T1/T2 เดิม (legacy ไม่อยู่ใน CATALOG) — ผู้ใช้สั่งเปิดให้ดรอป เพื่อให้เซ็ต T1/T2 ครบ 4 ชิ้นได้ · ไม่แก้ธง legacy ในตารางไอเท็ม (ร้านค้าไม่ขาย) */
export const DROPPABLE_LEGACY: readonly string[] = ["straw_hat", "iron_helmet"];
export type DropGroupName = "armor" | "weapon" | "acc";
/** acc = ประดับที่มีเทียร์ (เทียร์ใหม่ gearTiers.ts · ดรอปตามแมพเหมือนชุด/อาวุธ) */
const GROUPS = { ...DATA.drop.groups, acc: { slots: ["accessory"], chanceScale: 1 } } as Record<DropGroupName, { slots: string[]; chanceScale: number }>;
/** ขั้นจากชื่อ tier สำหรับดรอป: T1–T22 (tierNumber ของระบบเซ็ตโบนัสรู้แค่ T1–T10 · T11–T20 ยังไม่มีโบนัสเซ็ต จึงไม่แตะฟังก์ชันนั้น) */
const dropTierOf = (tier: string | null | undefined): number | null => { const m = /^T(\d+)$/.exec(tier ?? ""); const n = m ? Number(m[1]) : NaN; return n >= 1 && n <= 26 ? n : null; };
const tierPool = (t: number, g: DropGroupName): string[] => [
  ...CATALOG.filter((e) => !e.excl && dropTierOf(e.tier) === t && GROUPS[g].slots.includes(e.slot)).map((e) => e.id),   // excl = ของดันเจี้ยนเท่านั้น (พระเครื่อง/ชุดเกล็ดเพชร)
  ...(g === "armor" ? DROPPABLE_LEGACY.filter((id) => tierNumber(STAT_ROWS[id]?.tier) === t) : []),
];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * ดรอปอุปกรณ์จากมอนธรรมดา (ไม่ใช่บอส) ต่อกลุ่ม ชุด/อาวุธ/ประดับ ให้อยู่ในช่วง NORMAL_DROP_MIN–MAX %
 * (ผู้ใช้สั่ง 2026-10-18 · เดิม 0.01–9.3%) · คูณ NORMAL_DROP_SCALE แล้วตัดขอบ = ลำดับยากง่ายตามแมพ/เลเวลมอนเหมือนเดิม
 * ค่า SCALE = 1.0 ÷ 9.28 (โอกาสรวมกลุ่มสูงสุดเดิม = ท้ายแมพแรก) → แมพแรกท้ายแมพ 1.0% · แมพสูงตัดที่ 0.1%
 */
export const NORMAL_DROP_MIN = 0.1, NORMAL_DROP_MAX = 1.0, NORMAL_DROP_SCALE = 1.0 / 9.28;
export const normalDropPct = (total: number): number => (total > 0 ? Math.min(NORMAL_DROP_MAX, Math.max(NORMAL_DROP_MIN, total * NORMAL_DROP_SCALE)) : 0);

/** ตำแหน่งเลเวลมอนในแมพ 0..1 (นอกช่วง = ตัดที่ขอบ) · แมพไม่อยู่ในตาราง = null */
export function mapF(mapId: string, mobLevel: number): number | null {
  const m = SET_MAPS.find((x) => x.id === mapId);
  if (!m) return null;
  return m.maxLv > m.minLv ? clamp01((mobLevel - m.minLv) / (m.maxLv - m.minLv)) : 1;
}

/** เพดานเลเวลอุปกรณ์ที่ดรอปในแต่ละแมพ = เลเวลมอนปกติสูงสุดในแมพ + 5 (ผู้ใช้สั่ง 2026-10-21: ฟาร์ม Lv30 แต่ได้ของ Lv75 กระโดดเกินไป)
 *  เลเวลมอนสูงสุดเก็บเป็นตาราง (ไม่ import map.ts กันวงวน) · tools/test_drop_level_cap.ts ตรวจว่าตรงกับมอนที่เกิดจริงใน MAPS
 *  ใช้กับมอนปกติ บอสในแมพ และบอทออฟไลน์ · เทียร์ที่เกินเพดานถูกตัด โอกาสดรอปรวมของกลุ่มเท่าเดิม (แบ่งให้เทียร์ที่เหลือ) */
export const DROP_LEVEL_MARGIN = 5;
export const MAP_MOB_MAX_LEVEL: Readonly<Record<string, number>> = {
  "ban-pak-ao": 10, "thung-na": 18, "pa-chai-len": 28, peat: 42, "emerald-cave": 57, "rainforest-waterfall": 76, "red-field": 96,
  "lost-jungle-city": 116, "mist-mountain": 136, "naga-river": 156, "himmapan-forest": 176, "phu-pha-yak": 196, "khao-rahu": 220, "sakura-garden": 242, "bamboo-lion": 262, "golden-lotus-marsh": 281, "golden-tree": 301, "flame-barge": 321, "asura-crystal": 341, "violet-storm": 361, "wind-gate": 381, "frost-isle": 401, "golden-falls": 421,   // เกาะสวรรค์ 2–5 (2026-11-08 · บึงบัวมังกรทอง 2026-11-23 · ต้นไม้ทองคำ 2026-11-24)
};
/** พื้นเลเวลของที่ดรอป (ผู้ใช้สั่ง 2026-10-21 "ตีมอนเวลเยอะ ยังดรอปของเวล 10 15"): ของที่เลเวลต่ำกว่ามอนเกิน 20 ไม่ดรอป (ช่วงเดียวกับกฎ EXP)
 *  เทียร์ที่ถูกตัด: โอกาสรวมของกลุ่มเท่าเดิม แบ่งให้เทียร์ที่เหลือ · ไม่เหลือเลย = ใช้เทียร์สูงสุดที่มี */
export const DROP_LEVEL_FLOOR_GAP = 20;
export const dropLevelFloor = (mobLevel: number): number => mobLevel - DROP_LEVEL_FLOOR_GAP;
export const mapDropLevelCap = (mapId: string): number => (MAP_MOB_MAX_LEVEL[mapId] ?? Infinity) + DROP_LEVEL_MARGIN;
/** บอส (ผู้ใช้สั่ง 2026-10-21 "บอสเวล 20 ดรอปของเวล 25 · บอสเวล 30 ดรอปของ 45"): ดรอปได้ถึงขั้นแรกที่ชุดเลเวล ≥ เลเวลบอส (ขั้นถัดไปที่ใกล้ที่สุด) ไม่ใช้เพดานแมพ */
const tierArmorLevel = (t: number): number => { const ls = tierPool(t, "armor").map((id) => itemLevel(id)).filter((l) => l > 0); return ls.length ? Math.min(...ls) : 0; };
export function bossDropTierCap(bossLevel: number): number {
  for (let t = 1; t <= 26; t++) { const l = tierArmorLevel(t); if (l && l >= bossLevel) return t; }
  return 26;
}
const itemLevel = (id: string): number => CATALOG.find((e) => e.id === id)?.level ?? STAT_ROWS[id]?.level ?? 0;

export interface TierDropPlan { tier: number; group: DropGroupName; chance: number; f: number; items: string[] }
/** แผนดรอปของแมพนี้: ต่อขั้นแยกสองกลุ่ม (ชุด/อาวุธ) · โอกาส (เป็น %) + รายการชิ้นที่เข้าข่าย · แมพไม่รู้จัก = [] */
export function tierDropPlan(mapId: string, mobLevel: number, boss: boolean): TierDropPlan[] {
  if (GEAR_RETIER_ENABLED) return newTierDropPlan(mapId, mobLevel, boss);
  const m = SET_MAPS.find((x) => x.id === mapId);
  const f0 = mapF(mapId, mobLevel);
  if (!m || f0 === null) return [];
  const f = boss ? 1 : f0;
  const out: TierDropPlan[] = [];
  for (const t of m.tiers) {
    const tierChance = boss ? DATA.drop.boss[t - 1] * DATA.drop.bossScale : DATA.drop.base[t - 1] * (DATA.drop.fMin + DATA.drop.fSpan * f0);
    for (const group of ["armor", "weapon"] as const) {
      const chance = tierChance * GROUPS[group].chanceScale, items = tierPool(t, group);
      if (chance > 0 && items.length) out.push({ tier: t, group, chance, f, items });
    }
  }
  return out;
}

/**
 * เทียร์ใหม่ (gear_tiers.json): แมพดรอปหลายเทียร์ · โอกาสรวมต่อกลุ่มของแมพ (เท่าปริมาณเดิม) แบ่งให้แต่ละเทียร์ เทียร์สูงได้น้อยลง (stepRatio)
 * มอนปกติคูณ (fMin + fSpan × f) ตามเลเวลมอนในแมพ · บอสใช้ตารางบอส × bossScale · ประดับแบ่งเฉพาะเทียร์ที่มีประดับ
 */
function newTierDropPlan(mapId: string, mobLevel: number, boss: boolean): TierDropPlan[] {
  const tiers = newTiersOfMap(mapId), f0 = mapF(mapId, mobLevel);
  if (!tiers.length || f0 === null) return [];
  const f = boss ? 1 : f0, k = boss ? DATA.drop.bossScale : DATA.drop.fMin + DATA.drop.fSpan * f0;
  const out: TierDropPlan[] = [];
  for (const group of ["armor", "weapon", "acc"] as const) {
    const cap = mapDropLevelCap(mapId), bossCap = boss ? bossDropTierCap(mobLevel) : 0;
    let all = tiers.filter((t) => !boss || t <= bossCap).map((t) => [t, tierPool(t, group).filter((id) => boss || itemLevel(id) <= cap)] as [number, string[]]).filter(([, items]) => items.length);
    if (!boss && !all.length) for (let t = 26; t >= 1 && !all.length; t--) { const items = tierPool(t, group).filter((id) => itemLevel(id) <= cap); if (items.length) all = [[t, items]]; }   // เทียร์ของแมพเกินเพดานหมด (ดอยหมอก T7+ แต่มอน Lv120–140): ใช้เทียร์สูงสุดที่ไม่เกินเพดาน (ผู้ใช้แจ้ง 2026-10-22 ดอยหมอกไม่ดรอป)
    const floor = dropLevelFloor(mobLevel), kept = all.map(([t, items]) => [t, items.filter((id) => itemLevel(id) >= floor)] as [number, string[]]).filter(([, items]) => items.length);
    const pools = new Map(kept.length ? kept : all.slice(-1));   // ของต่ำกว่ามอนเกิน 20 เลเวลไม่ดรอป · ไม่เหลือ = เทียร์สูงสุด   // มอนปกติ: ตัดของเกินเพดานแมพ · บอส: ถึงขั้นถัดไปของเลเวลบอส
    const shares = tierShares([...pools.keys()]), raw = mapDropTotal(mapId, group === "acc", boss) * k * GROUPS[group].chanceScale, total = boss ? raw : normalDropPct(raw);
    for (const [t, items] of pools) { const chance = total * (shares.get(t) ?? 0); if (chance > 0) out.push({ tier: t, group, chance, f, items }); }
  }
  return out.sort((a, b) => a.tier - b.tier);
}

/** เครื่องประดับเกรดสูงของแมพ (เซ็ตแรก · 2 ชิ้นต่อแมพ): โอกาสต่อการสุ่ม 1 ครั้ง เลือก 1 ใน 2 ชิ้น · แมพไม่อยู่ในตาราง = null */
export function accDropPlan(mapId: string, mobLevel: number, boss: boolean): { tier: number; chance: number; f: number; items: string[] } | null {
  if (GEAR_RETIER_ENABLED) return null;   // เทียร์ใหม่: เกรดสูงอยู่ในกลุ่มประดับของ tierDropPlan แล้ว
  const hs = HI_ROWS.filter((h) => h.map === mapId), f0 = mapF(mapId, mobLevel);
  if (!hs.length || f0 === null) return null;
  const chance = boss ? DATA.drop.accHi.boss * DATA.drop.bossScale : DATA.drop.accHi.base * (DATA.drop.fMin + DATA.drop.fSpan * f0);
  return chance > 0 ? { tier: hs[0].tier, chance, f: boss ? 1 : f0, items: hs.map((h) => h.id) } : null;
}

export interface GearDrop { item: string; roll: GearRoll }
/** ระบบหลอม: มอนทุกตัว (รวมบอส) ดรอปสีขาวเท่านั้น (shared/forgeConfig.ts WHITE_ONLY_DROPS) · ขาวยังมีโอกาสได้บรรทัดพิเศษ 1 บรรทัดตามเดิม */
const DROP_Q = (rng: () => number): number => (WHITE_ONLY_DROPS ? 0 : rollDropQuality(rng));   // สีของที่ดรอป (forgeConfig DROP_QUALITY_PCT)

/** ขั้นสำหรับสเกลบรรทัดพิเศษของเครื่องประดับ (ไม่มีขั้น): เลเวลที่ใส่ได้ ÷ 10 ปัดเป็น 1–10 */
const accTier = (level: number) => Math.min(10, Math.max(1, Math.round(level / 10)));

/**
 * สุ่มดรอปอุปกรณ์เมื่อมอนตาย: ขั้นของแมพ (1 ครั้งต่อกลุ่ม ชุด/อาวุธ เลือก 1 ชิ้นเท่า ๆ กันในกลุ่ม) + เครื่องประดับตามกฎเดิม · ทุกชิ้นได้ค่าสุ่ม
 * cls ไม่ถูกใช้กรองอาวุธอีกต่อไป (ส่งไปเฉพาะเพื่อกรองเครื่องประดับตามกฎเดิม)
 */
export function rollMapGearDrops(mapId: string, mobLevel: number, boss: boolean, rng: () => number = Math.random, chanceMult = 1): GearDrop[] {   // chanceMult = กิจกรรมดรอป x (คูณโอกาสทุกกลุ่ม)
  if (!boss) return rollKillGear(mapId, mobLevel, rng, chanceMult);
  const got: GearDrop[] = [];
  for (const p of tierDropPlan(mapId, mobLevel, boss)) {
    if (rng() * 100 >= p.chance * chanceMult) continue;
    const item = p.items[Math.min(p.items.length - 1, Math.floor(rng() * p.items.length))];
    got.push({ item, roll: rollGear(GEAR_RETIER_ENABLED ? rollTierOf(item, p.tier) : p.tier, p.f, rng, DROP_Q(rng), offKindOf(item)) });
  }
  const ap = accDropPlan(mapId, mobLevel, boss);
  if (ap && rng() * 100 < ap.chance * chanceMult) { const it = ap.items[Math.min(ap.items.length - 1, Math.floor(rng() * ap.items.length))]; got.push({ item: it, roll: rollGear(ap.tier, ap.f, rng, DROP_Q(rng), offKindOf(it)) }); }
  const f = mapF(mapId, mobLevel) ?? 0.5;
  for (const g of dropGroups(mobLevel, boss, null)) {
    if (g.group !== "acc") continue;   // เกรดสูงมาจากตารางแมพด้านบน (accDropPlan) แทนกฎช่วงเลเวลเดิม
    const lvCap = boss ? tierArmorLevel(bossDropTierCap(mobLevel)) + DROP_LEVEL_MARGIN : mapDropLevelCap(mapId);
    const items = (GEAR_RETIER_ENABLED ? g.items.filter((id) => !STAT_ROWS[id]?.tier) : g.items).filter((id) => itemLevel(id) <= lvCap && itemLevel(id) >= dropLevelFloor(mobLevel));   // ประดับไม่มีเทียร์ก็ไม่เกินเพดาน   // เทียร์ใหม่: ประดับมีเทียร์ดรอปตามแมพแล้ว เหลือประดับธรรมดาไม่มีเทียร์
    if (!items.length || rng() * 100 >= (boss ? g.chance : normalDropPct(g.chance)) * chanceMult) continue;
    const item = items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
    const lv = CATALOG.find((e) => e.id === item)?.level ?? 10;
    got.push({ item, roll: rollGear(accTier(lv), boss ? 1 : f, rng, DROP_Q(rng), offKindOf(item)) });
  }
  return got;
}

/** มอนธรรมดา: สุ่มสีต่อการฆ่า (forgeConfig KILL_DROP_PCT) แล้วเลือก 1 ชิ้นจากของที่แมพนี้ดรอปได้ — ถ่วงน้ำหนักตามโอกาสเดิมของแต่ละเทียร์/กลุ่ม
 *  (เพดาน/พื้นเลเวลเดิมยังใช้: ไม่เกินเลเวลมอนสูงสุดในแมพ + 5 · ไม่ต่ำกว่ามอนเกิน 20) · ได้ไม่เกิน 1 ชิ้นต่อตัว */
function rollKillGear(mapId: string, mobLevel: number, rng: () => number, chanceMult: number): GearDrop[] {
  const q = rollKillQuality(rng, chanceMult);
  if (q === null) return [];
  const quality = WHITE_ONLY_DROPS ? 0 : q;
  const f = mapF(mapId, mobLevel) ?? 0.5, lvCap = mapDropLevelCap(mapId), floor = dropLevelFloor(mobLevel);
  const cands: { w: number; items: string[]; tier: number | null }[] = tierDropPlan(mapId, mobLevel, false).map((p) => ({ w: p.chance, items: p.items, tier: p.tier }));
  const ap = accDropPlan(mapId, mobLevel, false);
  if (ap) cands.push({ w: ap.chance, items: ap.items, tier: ap.tier });
  for (const g of dropGroups(mobLevel, false, null)) {
    if (g.group !== "acc") continue;
    const items = (GEAR_RETIER_ENABLED ? g.items.filter((id) => !STAT_ROWS[id]?.tier) : g.items).filter((id) => itemLevel(id) <= lvCap && itemLevel(id) >= floor);
    if (items.length) cands.push({ w: normalDropPct(g.chance), items, tier: null });
  }
  const tot = cands.reduce((a, c) => a + c.w, 0);
  if (!(tot > 0)) return [];
  let r = rng() * tot;
  const c = cands.find((x) => (r -= x.w) < 0) ?? cands[cands.length - 1];
  const item = c.items[Math.min(c.items.length - 1, Math.floor(rng() * c.items.length))];
  const tier = c.tier === null ? accTier(CATALOG.find((e) => e.id === item)?.level ?? 10) : GEAR_RETIER_ENABLED ? rollTierOf(item, c.tier) : c.tier;
  return [{ item, roll: rollGear(tier, f, rng, quality, offKindOf(item)) }];
}
