// อุปกรณ์: ช่องใส่ 10 ช่องแบบ Ragnarok ค่าพลังจาก shared/data/equipment.json
// (สร้างจากชีต "อุปกรณ์" ใน balance/siam-legends-balance.xlsx ด้วย python tools/export_balance.py ห้ามแก้ JSON ด้วยมือ)
import DATA from "./data/equipment.json";
import STATS from "./data/equipment_stats.json";
import type { Stats, StatKey } from "./game";
import { enhanceHpPct, enhanceTableOf, enhancedStat } from "./enhanceConfig";
import { DEF_CAP, DEF_K, EQUIP_WEARABLE_ENABLED, MDEF_CAP, OPEN_WEAPON_CLASSES } from "./equipmentConfig";
import { CLASS_ACTIVE, WEAPON_CLASS_OF, type ClassId } from "./classConfig";
import { GEAR_SET_ENABLED } from "./gearSetConfig";
import { activeSets, setBonusTotal, type ActiveSet } from "./gearSets";
import { rollStatMul, scaleStat, type GearRoll, type OffKind } from "./gearRoll";
import { relevelRows } from "./gearLevels";
import { SPK_BASES, spkId } from "./siamPack";
import { GEAR_RETIER_ENABLED, retierRows } from "./gearTiers";
import { WBW_BASE_TIER, WBW_DEFS, WBW_LEVEL, WBW_POWER_MULT } from "./worldBossWeapons";
import { BOSS_DROP_ROWS } from "./bossDropItems";
import { PUROI_AMULET_BY_ITEM, PUROI_AMULET_ROWS, PUROI_BASE_KEY, PUROI_MAIN_FIELD, puroiMainOf } from "./puroiAmulets";
import { CHALAWAN_BY_ITEM, CHALAWAN_ROWS, CHALAWAN_SET, chalawanDefOf, chalawanSetCount } from "./chalawanGear";   // ชุดเกล็ดเพชรชาละวัน (ดันชาละวัน)   // พระเครื่องตำหนักปู่ร้อยพระ (ของประดับ)
import { STARTER_ENABLED, STARTER_ROWS } from "./starterKit";
import { TPLUS_BY_ITEM, TPLUS_ROWS, TPLUS_SET, isTplus, parseTplus, tplusBonusPct, tplusHpPct, tplusSetCount } from "./tplus";   // อุปกรณ์ T1+ ถึง T5+ (แพ็ก 20261117/01_tplus_smith)

export const SLOTS = [
  { key: "head_top", name: "หัวบน" },
  { key: "armor", name: "ชุด" },
  { key: "weapon", name: "อาวุธ" },
  { key: "shield", name: "โล่" },
  { key: "garment", name: "ผ้าคลุม" },
  { key: "shoes", name: "รองเท้า" },
  { key: "acc1", name: "เครื่องประดับ 1" },
  { key: "acc2", name: "เครื่องประดับ 2" },
] as const;
export type SlotKey = (typeof SLOTS)[number]["key"];
/** อาวุธสองมือ (ปืนยาว / ดาบคู่ / กริชคู่ · ผู้ใช้สั่ง 2026-10-19): ช่องโล่แสดงอาวุธชิ้นเดียวกัน — แสดงผลอย่างเดียว (เกมยังไม่มีโล่)
 *  รวมอาวุธบอสดันเจี้ยน (boss_rifle / boss_swords / boss_keris) · เดิมตกกริชคู่ (twindagger / twin-dagger) กับของบอส */
export const isTwoHanded = (item: string | null | undefined): boolean => !!item && /(^|_)(rifle|twinsword|twin-sword|twindagger|twin-dagger|swords|keris|staff)(_|$)/.test(item);   // + คทานักบุญ (wpn_mage_staff_t* / boss_staff · ผู้ใช้สั่ง 2026-10-20)
const SLOT_KEYS = SLOTS.map((s) => s.key) as SlotKey[];

export interface EquipDef {
  item: string;
  slot: string; // ช่องในชีต (accessory = ใส่ได้ทั้ง acc1 / acc2)
  level: number;
  atk: number;
  defPct: number;
  mdefPct: number;
  bonus: Stats;
  /** ชุดอุปกรณ์ฐาน (equipment_stats.json · มีเมื่อสวิตช์ EQUIP_WEARABLE_ENABLED เปิด): ค่าดิบ — DEF/MDEF รวมทุกชิ้นแล้วแปลงเป็น % ที่ gearOf */
  def?: number;
  mdef?: number;
  matk?: number;
  maxHp?: number;
  maxSp?: number;
  flee?: number;
  /** ตระกูลอาวุธ/สายอาชีพที่ใช้ได้ (all / muay / gun / twinblade / mage) */
  cls?: string;
  /** ขั้น "T1".."T10" (ชุดอุปกรณ์ฐาน) — ไม่มีในชิ้นเดิม 4 ชิ้น · เทียร์ใหม่ (shared/gearTiers.ts) = เทียร์ที่แสดง/ตีบวก/หลอม/ดรอป */
  tier?: string;
  /** เซ็ตของชิ้น = เลขเทียร์เดิม 1–26 (เทียร์ใหม่ 1 เทียร์มีหลายเซ็ต) · ไม่มี = ใช้เลขจาก tier (ระบบเดิม) */
  set?: number;
  /** เทียร์ที่ใช้สเกลบรรทัดออฟ (gearRoll) · ไม่มี = เลขจาก tier */
  rollTier?: number;
}

/** แถวใน shared/data/equipment_stats.json (สร้างด้วย tools/gen_equipment_stats.py) */
export interface StatRow {
  slot: string; level: number; cls: string; tier?: string; set?: number; rollTier?: number;
  atk?: number; def?: number; mdef?: number; matk?: number; maxHp?: number; maxSp?: number; flee?: number; csvAtk?: number;
  /** โบนัสค่าพลังหลัก (INT / DEX / LUK …) — เครื่องประดับเกรดสูง (HIT มาจาก DEX · คริมาจาก LUK) */
  bonus?: Partial<Stats>;
}
/** ตารางเดิมตามชีต/CSV (เลเวลที่ใส่ได้ 1,10,20,…,90) */
export const RAW_STAT_ROWS = (STATS as { items: Record<string, StatRow> }).items;
/** ตารางที่เกมใช้จริง: เปิดเซ็ตอุปกรณ์ = เลเวลที่ใส่ได้ใหม่ของ T1–T10 (5,10,15,…,60) + ATK/MATK อาวุธตามสูตรที่เลเวลใหม่ · ปิด = ตารางเดิมเป๊ะ */
const LIVE_ROWS = GEAR_SET_ENABLED ? relevelRows(RAW_STAT_ROWS) : RAW_STAT_ROWS;
/**
 * แหวนทุกวงทุก T = MATK ฐาน (ผู้ใช้สั่ง 2026-10-19 · เกมขาดเครื่องประดับที่ฐานเป็นพลังโจมตีเวท)
 * คู่กับกำไล (ATK ฐาน + DEX): แหวน = MATK เท่า ATK ของกำไล T เดียวกัน (MATK อาวุธเวทสเกลเดียวกับ ATK) + LUK เท่า DEX ของกำไล (งบเท่ากำไล)
 * แหวนนาค (ไม่มี T) เดิม ATK +2 → MATK +2
 */
export function ringMatkRows(rows: Record<string, StatRow>): Record<string, StatRow> {
  const out = { ...rows };
  for (const [id, r] of Object.entries(rows)) {
    if (r.slot !== "accessory") continue;
    const pair = id === "naga_ring_hi" ? "bracelet_hi" : /^ring_t\d+$/.test(id) ? id.replace(/^ring_/, "bracelet_") : id === "naga_ring" ? null : undefined;
    if (pair === undefined) continue;
    const b = pair ? rows[pair] : null;
    const matk = b ? (b.atk ?? 0) : (r.atk ?? 0) + (r.matk ?? 0);
    const { atk: _a, ...rest } = r;
    out[id] = { ...rest, matk, ...(b ? { bonus: { ...(r.bonus ?? {}), luk: b.bonus?.dex ?? 0 } } : {}) };
  }
  return out;
}
/** อาวุธบอสโลก (shared/worldBossWeapons.ts): ATK/MATK = อาวุธตระกูลเดียวกันเทียร์ WBW_BASE_TIER × WBW_POWER_MULT · rollTier ตามชิ้นนั้น · ใส่ได้ Lv WBW_LEVEL */
export function wbwRows(rows: Record<string, StatRow>): Record<string, StatRow> {
  const out: Record<string, StatRow> = {};
  for (const d of WBW_DEFS) {
    const base = Object.entries(rows).find(([id, r]) => id.startsWith(`${d.fam}_t`) && /^\d+$/.test(id.slice(d.fam.length + 2)) && r.tier === WBW_BASE_TIER)?.[1];
    if (!base) continue;
    const atk = Math.round((base.atk ?? 0) * WBW_POWER_MULT), matk = Math.round((base.matk ?? 0) * WBW_POWER_MULT);
    out[d.item] = { slot: "weapon", level: WBW_LEVEL, cls: d.cls, ...(atk ? { atk } : {}), ...(matk ? { matk } : {}), ...(base.rollTier ? { rollTier: base.rollTier } : {}) };
  }
  return out;
}
const TIERED_ROWS = ringMatkRows(GEAR_RETIER_ENABLED ? retierRows(LIVE_ROWS) : LIVE_ROWS);
const spkRows = (rows: Record<string, StatRow>): Record<string, StatRow> => Object.fromEntries(SPK_BASES.filter((b) => rows[b]).map((b) => [spkId(b), rows[b]]));   // Siam Pack: ค่าเดียวกับชิ้นจริง
export const STAT_ROWS: Record<string, StatRow> = { ...TIERED_ROWS, ...wbwRows(TIERED_ROWS), ...spkRows(TIERED_ROWS), ...(BOSS_DROP_ROWS as Record<string, StatRow>), ...(CHALAWAN_ROWS as Record<string, StatRow>), ...(PUROI_AMULET_ROWS as Record<string, StatRow>), ...(TPLUS_ROWS as Record<string, StatRow>), ...(STARTER_ENABLED ? (STARTER_ROWS as Record<string, StatRow>) : {}) };   // + เทียร์ใหม่ T1–T10 (gearTiers.ts) + ชุดมือใหม่ T0 (starterKit.ts)   // + ดรอปบอส Special (เลเวลคงที่ ไม่ผ่าน relevel)

/**
 * ตาราง EQUIP · enabled = false → มีแค่ 4 ชิ้นเดิมจาก equipment.json (เท่าเดิมทุกอย่าง) · true → รวมชุดอุปกรณ์ฐานจาก stats
 * (ชิ้นเดิมที่ id ซ้ำ เช่น หมวกฟาง/หมวกเหล็ก ถูกแทนด้วยค่าใหม่: เลเวลตาม CSV, DEF ดิบ, ไม่ใช้ defPct เดิม)
 */
export function buildEquip(enabled: boolean, rows: Record<string, StatRow>): Record<string, EquipDef> {
  const out: Record<string, EquipDef> = Object.fromEntries(DATA.map((d) => [d.item, d as EquipDef]));
  if (!enabled) return out;
  for (const [id, r] of Object.entries(rows)) {
    const { slot, level, cls, atk, def, mdef, matk, maxHp, maxSp, flee } = r;
    out[id] = { item: id, slot, level, atk: atk ?? 0, defPct: 0, mdefPct: 0, bonus: { ...(out[id]?.bonus ?? NO_BONUS), ...(r.bonus ?? {}) }, cls, ...(r.tier ? { tier: r.tier } : {}), ...(r.set ? { set: r.set } : {}), ...(r.rollTier ? { rollTier: r.rollTier } : {}), ...(def ? { def } : {}), ...(mdef ? { mdef } : {}), ...(matk ? { matk } : {}), ...(maxHp ? { maxHp } : {}), ...(maxSp ? { maxSp } : {}), ...(flee ? { flee } : {}) };
  }
  return out;
}
const NO_BONUS: Stats = { str: 0, agi: 0, vit: 0, int: 0, dex: 0, luk: 0 };
// เงื่อนไขสวิตช์อยู่ตรงนี้ตรง ๆ เพื่อให้ตอนปิด bundler ตัด equipment_stats.json ออกจาก main chunk ได้ (ไม่เพิ่มขนาด)
export const EQUIP: Record<string, EquipDef> = buildEquip(EQUIP_WEARABLE_ENABLED, EQUIP_WEARABLE_ENABLED ? STAT_ROWS : {});

/** ช่องที่ของชิ้นนี้ใส่ได้ */
export const slotsFor = (item: string, table: Record<string, EquipDef> = EQUIP): SlotKey[] => {
  const s = table[item]?.slot;
  if (!s) return [];
  return s === "accessory" ? ["acc1", "acc2"] : SLOT_KEYS.includes(s as SlotKey) ? [s as SlotKey] : [];
};

/** เหตุผลที่สวมไม่ได้ตอนสวมใหม่ (ฝั่ง server ตัดสิน): LEVEL = เลเวลไม่ถึง · CLASS = ตระกูลอาวุธ/สายนี้ใช้ไม่ได้ · NO_CLASS = ยังไม่มีอาชีพ (ระบบอาชีพเปิด) */
export type EquipDenied = "LEVEL" | "CLASS" | "NO_CLASS" | "REBIRTH";
/** กติกาสายตามอาชีพของผู้เล่น (ใช้เมื่อระบบอาชีพเปิดเท่านั้น): cls = อาชีพของผู้เล่น (null = ยังไม่มี) */
export interface ClassRule { cls: string | null }
/**
 * ตรวจก่อนสวมของใหม่ (เฉพาะตอนสวมใหม่ — ของที่สวมอยู่เดิมไม่ถูกบังคับถอด) · สวิตช์ปิด = ไม่ตรวจอะไร (เท่าเดิม)
 * ไอเทมที่ไม่อยู่ในตาราง = ไม่ตัดสิน (ปล่อยให้ slotsFor/equipInst ปฏิเสธเอง) · ตรวจเลเวลก่อน แล้วตรวจสาย
 * สาย: ไม่ส่ง rule = ตามรายการที่เปิดตายตัว (OPEN_WEAPON_CLASSES · พฤติกรรมเดิม) · ส่ง rule = ต้องตรงอาชีพของผู้เล่น (ชิ้นสาย all ใช้ได้ทุกคน · ยังไม่มีอาชีพ = ใช้ชิ้นที่มีสายไม่ได้)
 */
export function equipDenied(item: string, level: number, enabled: boolean = EQUIP_WEARABLE_ENABLED, table: Record<string, EquipDef> = EQUIP, rule?: ClassRule): EquipDenied | null {
  if (!enabled) return null;
  const d = table[item];
  if (!d) return null;
  if (d.level > level) return "LEVEL";
  if (rule) {
    if (d.cls && d.cls !== "all") {
      if (rule.cls === null) return "NO_CLASS";
      if (d.cls !== rule.cls && d.cls !== WEAPON_CLASS_OF[rule.cls as ClassId]) return "CLASS";   // หมอผีสวมของฤๅษีได้
    }
    return null;
  }
  if (d.cls && !OPEN_WEAPON_CLASSES.includes(d.cls)) return "CLASS";
  return null;
}
/** กติกาสายของผู้เล่นคนนี้: ระบบอาชีพเปิด → ตามอาชีพ · ปิด → undefined (ใช้ตามรายการตายตัวแบบเดิม) */
export const classRuleOf = (cls: string | null | undefined): ClassRule | undefined => (CLASS_ACTIVE ? { cls: cls ?? null } : undefined);
/** ตรวจด้วยค่าสวิตช์จริงของเกม (ที่เดียวที่ server และ client เรียก) */
/** rb = จุติแล้วกี่ครั้ง (อุปกรณ์ T+ ต้องจุติถึงเทียร์ · ตรวจหลังเลเวล/สาย) */
export const equipDeniedFor = (item: string, level: number, cls: string | null | undefined, rb = 0): EquipDenied | null => {
  const w = equipDenied(item, level, EQUIP_WEARABLE_ENABLED, EQUIP, classRuleOf(cls));
  if (w) return w;
  const tp = TPLUS_BY_ITEM.get(item);
  return tp && rb < tp.requireRb ? "REBIRTH" : null;
};
/** ข้อความแจ้งผู้เล่นเมื่อสวมไม่ได้ (ปิดระบบอาชีพ = ข้อความเดิม) */
export const equipDeniedText = (why: EquipDenied, item: string): string =>
  why === "LEVEL" ? `เลเวลไม่ถึง (สวมได้ที่ Lv.${EQUIP[item]?.level ?? "?"})`
    : why === "REBIRTH" ? `ต้องจุติครั้งที่ ${TPLUS_BY_ITEM.get(item)?.requireRb ?? "?"} ก่อนจึงจะสวมได้`
    : why === "NO_CLASS" ? "ต้องเลือกอาชีพก่อนจึงจะใช้อาวุธสายนี้ได้"
      : CLASS_ACTIVE ? "อาวุธสายนี้ใช้กับอาชีพของท่านไม่ได้" : "อาวุธสายนี้ยังไม่เปิดให้ใช้";

/** ของที่ใส่อยู่: ช่อง → id ไอเท็ม */
export type Equipped = Partial<Record<SlotKey, string>>;

export function parseEquip(raw: unknown): Equipped {
  try {
    const v = typeof raw === "string" ? JSON.parse(raw) : raw;
    const out: Equipped = {};
    for (const k of SLOT_KEYS) {
      const item = v?.[k];
      if (typeof item === "string" && slotsFor(item).includes(k)) out[k] = item;
    }
    return out;
  } catch {
    return {};
  }
}

/** ค่ารวมจากของที่ใส่อยู่ */
export interface Gear {
  atk: number;
  defPct: number;
  mdefPct: number;
  bonus: Stats;
  /** ค่าเพิ่มจากอุปกรณ์ฐาน (0 เมื่อสวิตช์ปิด / ไม่มีชิ้นที่ให้ค่านี้) · บวกเข้า derive() ต่อท้ายสูตรเดิม */
  matk: number;
  maxHp: number;
  maxSp: number;
  flee: number;
  /** DEF / MDEF ดิบรวมของที่สวม (ก่อนแปลงเป็น %) · ใช้แสดงในหน้าค่าพลัง · ไม่มีฟิลด์ = 0 · ไม่มีผลกับสูตรคำนวณ */
  rawDef?: number; rawMdef?: number;
  /** DEF % ส่วนที่ไม่ได้มาจาก DEF ดิบ (ชิ้นที่เก็บเป็น % + ออฟ DEF%) · derive คิด % จาก DEF ดิบตามเลเวลแล้วบวกส่วนนี้ (defPctAtLevel) */
  defFlat?: number;
  /** โบนัสเซ็ต (มีเฉพาะเมื่อ GEAR_SET_ENABLED และมีเซ็ตเปิด · ไม่มีฟิลด์ = 0): % บวกเข้า derive() · hit/crit บวกตรง ๆ · def/mdef/flee รวมเข้าค่าดิบ */
  atkPct?: number;
  matkPct?: number;
  hpPct?: number;
  spPct?: number;
  hit?: number;
  crit?: number;
  /** ดาเมจใส่บอส % (เซ็ต T+ 4 ชิ้น) · server บวกเข้า bossDmgPct */
  bossPct?: number;
}
/** ชนิดชิ้นสำหรับกองออฟสุ่ม (gearRoll OffKind · ผู้ใช้สั่ง 2026-10-26): อาวุธ / แหวน / เครื่องประดับอื่น / ชุด */
export const offKindOf = (item: string): OffKind => { const sl = EQUIP[item]?.slot; return sl === "weapon" ? "weapon" : /^ring_/.test(item) ? "ring" : sl === "accessory" ? "acc" : "armor"; };
export const NO_GEAR: Gear = { atk: 0, defPct: 0, mdefPct: 0, bonus: { str: 0, agi: 0, vit: 0, int: 0, dex: 0, luk: 0 }, matk: 0, maxHp: 0, maxSp: 0, flee: 0 };

/** DEF/MDEF ดิบรวม S → % ลดดาเมจ = cap × S / (S + K) ปัด 1 ตำแหน่ง (S ≤ 0 = 0) */
export const pctOfRaw = (raw: number, cap: number, k: number = DEF_K): number => (raw > 0 ? Math.round(((cap * raw) / (raw + k)) * 10) / 10 : 0);
/** DEF ดิบ → % ลดดาเมจ (ผู้ใช้เลือก 2026-10-26 "อิ่มตัวช้าลง เพดาน 60%"): 60 × DEF ÷ (DEF + 20 × เลเวล) · Lv250: DEF 1,000 = 10% · 4,846 ≈ 29.5% · 10,000 = 40%
 *  ตัวหารโตตามเลเวล ให้เลเวลต่ำได้สัดส่วนเท่ากันเมื่อเทียบกับของช่วงเลเวลนั้น · รวม DEF% อื่น (ออฟ/ชิ้น %) แล้วไม่เกิน DEF_RAW_CAP */
export const DEF_RAW_CAP = 60;
export const defKOf = (level: number): number => Math.max(100, 20 * Math.max(1, Math.floor(level)));
export const defPctAtLevel = (raw: number, flat: number, level: number): number => Math.min(DEF_RAW_CAP, Math.round((flat + pctOfRaw(raw, DEF_RAW_CAP, defKOf(level))) * 10) / 10);

/** ระดับตีบวกของของที่สวมอยู่ ช่อง → +N (ไม่ส่ง = +0 ทุกชิ้น) */
export type EnhanceLevels = Partial<Record<SlotKey, number>>;

/** ค่าสุ่มต่อช่องจาก stats.equipInst (ใช้ส่งให้ gearOf ฝั่ง client ให้ตรงกับที่ server คิด) */
export function rollsOfInst(equipInst?: Partial<Record<SlotKey, { roll?: GearRoll }>> | null): EquipRolls {
  const out: EquipRolls = {};
  if (equipInst) for (const [k, v] of Object.entries(equipInst) as [SlotKey, { roll?: GearRoll } | undefined][]) if (v?.roll) out[k] = v.roll;
  return out;
}

/** แปลง stats.equipInst (ช่อง → {id, enhance}) เป็นระดับต่อช่องสำหรับ gearOf — ใช้ทุกจุดฝั่ง client ที่คิดค่าจากอุปกรณ์ */
export function levelsOfInst(equipInst?: Partial<Record<SlotKey, { enhance: number }>> | null): EnhanceLevels {
  const out: EnhanceLevels = {};
  if (equipInst) for (const [k, v] of Object.entries(equipInst) as [SlotKey, { enhance: number } | undefined][]) if (v && v.enhance > 0) out[k] = v.enhance;
  return out;
}

/**
 * ค่ารวมจากของที่ใส่อยู่ · ตีบวกมีผลที่นี่: ตารางอาวุธเพิ่ม ATK ของอาวุธ, ตารางเกราะเพิ่ม DEF%/MDEF% ของเกราะ (enhancedValue)
 * ค่าฐานเป็น 0 ไม่ถูกบวก (ไม่เกิดค่าจากความว่าง) · โบนัสค่าพลัง (STR ฯลฯ) ไม่ขึ้นกับระดับ
 */
/** ค่าสุ่มต่อช่องที่สวมอยู่ (คุณภาพ/ตัวคูณ/โบนัสพิเศษ) — ไม่ส่ง/ไม่มีช่อง = ชิ้นธรรมดา ×1.0 */
export type EquipRolls = Partial<Record<SlotKey, GearRoll | null>>;

export function gearOf(eq: Equipped, enh: EnhanceLevels = {}, table: Record<string, EquipDef> = EQUIP, setsEnabled: boolean = GEAR_SET_ENABLED, rolls: EquipRolls = {}): Gear {
  const g: Gear = { atk: 0, defPct: 0, mdefPct: 0, bonus: { ...NO_GEAR.bonus }, matk: 0, maxHp: 0, maxSp: 0, flee: 0 };
  let rawDef = 0, rawMdef = 0;
  const ex = { hit: 0, crit: 0, hpPct: 0, spPct: 0, atkPct: 0, defPct: 0 };   // บรรทัดพิเศษจากค่าสุ่ม + โบนัสเซ็ต (รวมแล้วค่อยใส่ Gear)
  for (const [slot, item] of Object.entries(eq) as [SlotKey, string | undefined][]) {
    const base = item ? table[item] : undefined;
    if (!base) continue;
    const roll = rolls[slot] ?? null;
    // ค่าสุ่ม: คูณค่าหลักของชิ้น (ก่อนตีบวก) + เพิ่มบรรทัดพิเศษ · ไม่มีค่าสุ่ม = ใช้ชิ้นเดิมตรง ๆ (ผลเท่าเดิมเป๊ะ)
    const d: EquipDef = roll ? { ...base, atk: scaleStat(base.atk, rollStatMul(roll)), def: base.def && scaleStat(base.def, rollStatMul(roll)), mdef: base.mdef && scaleStat(base.mdef, rollStatMul(roll)), matk: base.matk && scaleStat(base.matk, rollStatMul(roll)), maxHp: base.maxHp && scaleStat(base.maxHp, rollStatMul(roll)), maxSp: base.maxSp && scaleStat(base.maxSp, rollStatMul(roll)), flee: base.flee && scaleStat(base.flee, rollStatMul(roll)), bonus: { ...base.bonus } } : base;
    if (roll) for (const l of roll.x) { if (l.k in g.bonus) g.bonus[l.k as StatKey] += l.v; else if (l.k === "flee") g.flee += l.v; else ex[l.k as "hit" | "crit" | "hpPct" | "spPct" | "atkPct" | "defPct"] += l.v; }
    const pa = PUROI_AMULET_BY_ITEM.get(item!);   // พระเครื่องปู่ร้อยพระ: ค่าหลักของชิ้น (สุ่มช่วง) แทนค่าสูงสุดในตาราง + สเตตัสพื้นฐาน 1 ค่า (shared/puroiAmulets.ts)
    if (pa) {
      const f = PUROI_MAIN_FIELD[pa.main[0]];
      if (f && roll) (d as unknown as Record<string, number>)[f] = puroiMainOf(pa, roll);   // มี roll = d เป็นสำเนา (ไม่แตะตาราง EQUIP)
      const bk = PUROI_BASE_KEY[pa.base[0]];
      if (bk && roll?.pa) g.bonus[bk] += Math.max(0, Math.min(pa.base[2], roll.pa.b));
    }
    const cg = CHALAWAN_BY_ITEM.get(item!);   // ชุดเกล็ดเพชรชาละวัน: DEF ของชิ้น (สุ่มช่วง) + MAX HP % ตายตัว
    if (cg) { if (roll) d.def = chalawanDefOf(cg, roll); ex.hpPct += cg.hpPct; }
    if (isTplus(item)) {   // T+: ตีบวกคูณค่าทั้งชิ้น (1 + โบนัสสะสม% ตารางอาวุธเดิม) · ชิ้นที่ไม่ใช่อาวุธได้ MAX HP % แบบเกราะ
      const k = 1 + tplusBonusPct(enh[slot] ?? 0) / 100, sc = (v?: number) => (v ? Math.round(v * k) : 0);
      g.atk += sc(d.atk); g.matk += sc(d.matk); rawDef += sc(d.def); rawMdef += sc(d.mdef); g.flee += sc(d.flee);
      g.maxHp += d.maxHp ?? 0; g.maxSp += d.maxSp ?? 0;
      ex.hpPct += tplusHpPct(parseTplus(item)!.slot, enh[slot] ?? 0);   // ชิ้นที่ไม่ใช่อาวุธ: MAX HP % ตามระดับ
      for (const kk of Object.keys(g.bonus) as StatKey[]) g.bonus[kk] += d.bonus[kk] ?? 0;
      continue;
    }
    const lv = enh[slot] ?? 0, tbl = enhanceTableOf(d.slot);
    ex.hpPct += enhanceHpPct(tbl, lv);   // เกราะตีบวก: MAX HP % เพิ่มตามระดับ (รวมกับโบนัสเซ็ต/ค่าสุ่ม)
    const acc = tbl === "accessory" && lv > 0 ? (v: number) => enhancedStat(v, tbl, lv) : null;   // เครื่องประดับตีบวก: ทุกค่าของชิ้น +5% ต่อระดับ (ผู้ใช้สั่ง 2026-10-18)
    g.atk += tbl === "weapon" ? enhancedStat(d.atk, tbl, lv) : acc ? acc(d.atk) : d.atk;
    g.defPct += tbl === "armor" ? enhancedStat(d.defPct, tbl, lv) : acc ? acc(d.defPct) : d.defPct;
    g.mdefPct += tbl === "armor" ? enhancedStat(d.mdefPct, tbl, lv) : acc ? acc(d.mdefPct) : d.mdefPct;
    for (const k of Object.keys(g.bonus) as StatKey[]) g.bonus[k] += acc ? acc(d.bonus[k] ?? 0) : d.bonus[k] ?? 0;
    // ค่าดิบของชุดอุปกรณ์ฐาน (ไม่มีเมื่อสวิตช์ปิด): DEF/MDEF รวมก่อนแปลงเป็น % · ที่เหลือบวกตรง
    if (d.def) rawDef += tbl === "armor" ? enhancedStat(d.def, tbl, lv) : acc ? acc(d.def) : d.def;
    if (d.mdef) rawMdef += tbl === "armor" ? enhancedStat(d.mdef, tbl, lv) : acc ? acc(d.mdef) : d.mdef;
    if (d.matk) g.matk += tbl === "weapon" ? enhancedStat(d.matk, tbl, lv) : acc ? acc(d.matk) : d.matk;
    if (d.maxHp) g.maxHp += acc ? acc(d.maxHp) : d.maxHp;
    if (d.maxSp) g.maxSp += acc ? acc(d.maxSp) : d.maxSp;
    if (d.flee) g.flee += acc ? acc(d.flee) : d.flee;
  }
  // โบนัสเซ็ตอุปกรณ์ T1–T10 (สวิตช์ปิด/ไม่มีเซ็ต = ไม่ทำอะไร ผลเท่าเดิมทุกอย่าง)
  if (setsEnabled) {
    const sb = setBonusTotal(setsOf(eq, table));
    rawDef += sb.def ?? 0; rawMdef += sb.mdef ?? 0; g.flee += sb.flee ?? 0;
    if (sb.atkPct) g.atkPct = sb.atkPct;
    if (sb.matkPct) g.matkPct = sb.matkPct;
    ex.hpPct += sb.hpPct ?? 0; ex.spPct += sb.spPct ?? 0; ex.hit += sb.hit ?? 0; ex.crit += sb.crit ?? 0;
  }
  { const n = chalawanSetCount(Object.values(eq)); if (n >= 2) ex.hpPct += CHALAWAN_SET["2"].hpPct; if (n >= 3) g.atkPct = (g.atkPct ?? 0) + CHALAWAN_SET["3"].atkPct; }   // เซ็ตเกล็ดเพชร 2 ชิ้น MAX HP +8% · 3 ชิ้น ATK +15%
  { const ts = tplusSetCount(Object.values(eq)); if (ts.n >= 2) ex.hpPct += TPLUS_SET[2].hpPct; if (ts.n >= 4) { if (ts.cls === "mage" || ts.cls === "shaman") g.matkPct = (g.matkPct ?? 0) + TPLUS_SET[4].atkPct; else g.atkPct = (g.atkPct ?? 0) + TPLUS_SET[4].atkPct; g.bossPct = (g.bossPct ?? 0) + TPLUS_SET[4].bossPct; } }   // เซ็ต T+ สายเดียวกัน: 2 ชิ้น MAX HP +15% · 4 ชิ้น ATK +36% (สายเวท = MATK) ดาเมจบอส +10% · ช่อง PK server หักกลับเป็น 8%/30% (MapRoom.recalc)
  if (ex.atkPct) { g.atkPct = (g.atkPct ?? 0) + ex.atkPct; g.matkPct = (g.matkPct ?? 0) + ex.atkPct; }   // ออฟ ATK % (อาวุธ) เพิ่มทั้ง ATK และ MATK
  if (ex.hpPct) g.hpPct = ex.hpPct;
  if (ex.spPct) g.spPct = ex.spPct;
  if (ex.hit) g.hit = ex.hit;
  if (ex.crit) g.crit = ex.crit;
  // % จากชิ้นเดิมที่เก็บเป็น % + % จากค่าดิบ แล้วจำกัดรวมที่เพดาน (ไม่มีค่าดิบ = ค่าเดิมเป๊ะ)
  if (rawDef > 0) g.rawDef = Math.round(rawDef);
  if (rawMdef > 0) g.rawMdef = Math.round(rawMdef);
  g.defPct += ex.defPct;   // ออฟ DEF % (ชุด · 2026-10-26)
  g.defFlat = g.defPct;
  if (rawDef > 0) g.defPct = Math.min(DEF_CAP, Math.round((g.defPct + pctOfRaw(rawDef, DEF_CAP)) * 10) / 10);   // ค่าแสดงผลสูตรเดิม (หน้าจอพรีวิว) · ค่าจริงใน derive ใช้ defPctAtLevel
  if (rawMdef > 0) g.mdefPct = Math.min(MDEF_CAP, Math.round((g.mdefPct + pctOfRaw(rawMdef, MDEF_CAP)) * 10) / 10);
  return g;
}

/** เทียร์ที่ใช้สเกลบรรทัดออฟของชิ้นนี้ (gearRoll) · ไม่มีเทียร์ = fallback */
export const rollTierOf = (item: string, fallback = 10): number => EQUIP[item]?.rollTier ?? (Number(/^T(\d+)$/.exec(EQUIP[item]?.tier ?? "")?.[1]) || fallback);

/** เซ็ตที่เปิดอยู่จากของที่สวม (ใช้โชว์ในหน้าอุปกรณ์/ทูลทิป · ไม่ดูสวิตช์: ผู้เรียกตัดสินเอง) */
export const setsOf = (eq: Equipped, table: Record<string, EquipDef> = EQUIP): ActiveSet[] =>
  activeSets((Object.entries(eq) as [SlotKey, string | undefined][]).flatMap(([slot, item]) => (item && table[item] ? [{ slot, tier: table[item].set ? `T${table[item].set}` : table[item].tier }] : [])));
