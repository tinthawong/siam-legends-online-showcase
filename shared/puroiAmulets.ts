// พระเครื่องตำหนักปู่ร้อยพระ (ของประดับ 8 ชนิด × 4 ระดับดัน · แพ็ก dungeon_puroi แบบใหม่ (3) 2026-11-14 + dungeon_ui_v3)
//   ข้อมูล shared/data/puroiAmulets.json (tools/build_puroi_amulets.py จากแพ็ก) · ตัวเลขตามแพ็กตรง ๆ
//   คุณภาพตายตัวตามระดับดัน (ไม่มีสุ่มอัปสี): ง่าย เขียว · ปกติ ฟ้า · ยาก ส้ม · นรก แดง
//   ต่อชิ้น (สุ่มตอนดรอปครั้งเดียว · เก็บใน roll.pa + roll.x ติดชิ้นตลอด):
//     ค่าหลักบวกตรง (สุ่มช่วง) · สเตตัสพื้นฐาน 1 ค่า (สุ่มช่วง) · ออปชั่นประจำพระ 1 แถว (สุ่ม min–max %)
//     ออปชั่นสุ่ม N แถว (เขียว 1 ฟ้า 2 ส้ม 3 แดง 4 · STR..LUK ≤ /stat · ATK/MATK % ≤ /percent · บรรทัดแบบเดียวกับระบบรีออฟเดิม)
//   ความสามารถพระ 2 อย่าง ค่าตายตัวตามระดับ (แบบเอฟเฟกต์การ์ดมอน) · ใส่พระชนิดเดียวกันซ้ำ 2 ช่องไม่ได้ (puroiDupBlocked)
//   ดรอป: ทุกคนในห้องตอนบอสตายสุ่มแยกคน 1 ครั้งต่อรอบ · ได้ = ชนิดสุ่มเท่ากัน · pity: ไม่ได้ครบ pityRuns รอบ (ระดับเดียวกัน ต่อตัวละคร) รอบถัดไปได้แน่
// ไฟล์นี้ไม่ import items/equipment (กัน import วน) · คุณภาพใช้เลขดัชนีเดียวกับ shared/forgeConfig.ts (Q_GREEN 4 · Q_BLUE 1 · Q_ORANGE 3 · Q_RED 5)
import DATA from "./data/puroiAmulets.json";
import type { GearRoll, PuroiRollVals, RollKind, RollLine } from "./gearRoll";

export type PuroiTierKey = "easy" | "normal" | "hard" | "hell";
export const PUROI_TIER_KEYS: readonly PuroiTierKey[] = ["easy", "normal", "hard", "hell"];
type Range = [string, number, number];
interface TierStats { main: Range; base: Range; sig: Range; rows: number; rowMax: [number, number]; abil: [string, number][] }
interface Raw { color: string; name: string; stats: Record<PuroiTierKey, TierStats> }
const AMULETS = (DATA as unknown as { amulets: Raw[] }).amulets;
export const PUROI_RATE = (DATA as unknown as { rate: Record<PuroiTierKey, { total: number; per: number }> }).rate;
export const PUROI_PITY_RUNS = (DATA as unknown as { pityRuns: number }).pityRuns;

/** คุณภาพตามระดับดัน (ดัชนี q ของ GearRoll) · ชื่อสี */
export const PUROI_Q: Readonly<Record<PuroiTierKey, number>> = { easy: 4, normal: 1, hard: 3, hell: 5 };
export const PUROI_Q_NAME: Readonly<Record<PuroiTierKey, string>> = { easy: "เขียว", normal: "ฟ้า", hard: "ส้ม", hell: "แดง" };
/** เลเวลที่ใส่ได้ = Lv ขั้นต่ำของระดับดัน · ป้าย T เทียบเครื่องประดับเลเวลใกล้กัน (rollTier = ขั้นของระบบรีออฟ) */
export const PUROI_LEVEL: Readonly<Record<PuroiTierKey, number>> = { easy: 90, normal: 140, hard: 190, hell: 240 };
const T_LABEL: Readonly<Record<PuroiTierKey, number>> = { easy: 13, normal: 18, hard: 23, hell: 26 };

export interface PuroiAmuletDef extends TierStats { item: string; color: string; name: string; tier: PuroiTierKey; level: number; q: number; tLabel: string }
export const puroiItemId = (color: string, tier: PuroiTierKey): string => `amulet_pr_${color}_${tier}`;
export const PUROI_AMULETS: readonly PuroiAmuletDef[] = AMULETS.flatMap((a) => PUROI_TIER_KEYS.map((t) => ({
  item: puroiItemId(a.color, t), color: a.color, name: a.name, tier: t, level: PUROI_LEVEL[t], q: PUROI_Q[t], tLabel: `T${T_LABEL[t]}`, ...a.stats[t],
})));
export const PUROI_AMULET_BY_ITEM: ReadonlyMap<string, PuroiAmuletDef> = new Map(PUROI_AMULETS.map((d) => [d.item, d]));
export const isPuroiAmulet = (item: string | null | undefined): boolean => !!item && PUROI_AMULET_BY_ITEM.has(item);
/** ชนิดพระ (สี) ของไอเทม · ไม่ใช่พระ = null */
export const puroiKindOf = (item: string | null | undefined): string | null => (item ? PUROI_AMULET_BY_ITEM.get(item)?.color ?? null : null);

/** ค่าหลัก → ช่องของตารางอุปกรณ์ (ใส่ค่าสูงสุดในตาราง · ค่าจริงของชิ้นมาจาก roll.pa.mv ใน gearOf) */
export const PUROI_MAIN_FIELD: Readonly<Record<string, "atk" | "matk" | "def" | "maxHp" | "maxSp">> = { ATK: "atk", MATK: "matk", DEF: "def", "HP สูงสุด": "maxHp", "MP สูงสุด": "maxSp" };
/** สเตตัสพื้นฐาน → คีย์ค่าพลัง */
export const PUROI_BASE_KEY: Readonly<Record<string, "str" | "agi" | "vit" | "int" | "dex" | "luk">> = { STR: "str", AGI: "agi", VIT: "vit", INT: "int", DEX: "dex", LUK: "luk" };
/** ออปชั่นประจำพระ → ข้อความที่ gcApplyFx (shared/cardGachaConfig.ts) อ่านได้ */
const SIG_TEXT: Readonly<Record<string, string>> = {
  "ดาเมจกับบอส": "ดาเมจกับบอส", "คริติคอล": "คริ", "ดรอป": "ดรอป", "HP สูงสุด": "HP สูงสุด", "ลดคูลดาวน์": "ลดคูลดาวน์", "ลดดาเมจที่ได้รับ": "ลดดาเมจ", "ดาเมจสกิล": "ดาเมจสกิล", "ฮีลที่ให้": "ฮีล",
};
const EL: Readonly<Record<string, "fire" | "water" | "wind" | "earth" | "light" | "dark">> = { ไฟ: "fire", น้ำ: "water", ลม: "wind", ดิน: "earth", แสง: "light", มืด: "dark" };
export type PuroiEl = "fire" | "water" | "wind" | "earth" | "light" | "dark";
/** ผลความสามารถพระที่สวมรวมกัน (server ใช้ในจุดที่เกี่ยวข้อง) · % ทั้งหมด */
export interface PuroiAbilFx {
  elemDmg: Partial<Record<PuroiEl, number>>;   // ดาเมจธาตุ X (ธาตุที่เราตี · ช่องเดียวกับการ์ด)
  vsEl: Partial<Record<PuroiEl, number>>;      // ตีมอนธาตุ X (ดาเมจใส่มอนที่มีธาตุนั้น)
  res: Partial<Record<PuroiEl, number>>;       // ต้านธาตุ X
  bossCrit: number; bossMoney: number; cardDrop: number; killHeal: number; bossReduce: number; partyHeal: number;
  /** ชุดเกล็ดเพชรชาละวัน (หมวกแดง): HP ต่ำกว่า 30% ลดดาเมจที่ได้รับเพิ่ม % */
  lowHp?: number;
}
export const emptyPuroiAbil = (): PuroiAbilFx => ({ elemDmg: {}, vsEl: {}, res: {}, bossCrit: 0, bossMoney: 0, cardDrop: 0, killHeal: 0, bossReduce: 0, partyHeal: 0 });
/** ใส่ผลความสามารถ 1 อย่างลง fx · คืน false = ไม่รู้จัก (tools/test_puroi_dungeon.ts ตรวจว่าทุกอย่างรู้จัก) */
export function puroiApplyAbil(fx: PuroiAbilFx, effect: string, v: number): boolean {
  let m: RegExpExecArray | null;
  if ((m = /^ดาเมจธาตุ(\S+)$/.exec(effect)) && EL[m[1]]) { fx.elemDmg[EL[m[1]]] = (fx.elemDmg[EL[m[1]]] ?? 0) + v; return true; }
  if ((m = /^ตีมอนธาตุ(\S+)$/.exec(effect)) && EL[m[1]]) { fx.vsEl[EL[m[1]]] = (fx.vsEl[EL[m[1]]] ?? 0) + v; return true; }
  if ((m = /^ต้านธาตุ(\S+)$/.exec(effect)) && EL[m[1]]) { fx.res[EL[m[1]]] = (fx.res[EL[m[1]]] ?? 0) + v; return true; }
  const k = ({ "คริติคอลใส่บอส": "bossCrit", "เบี้ยที่ได้จากบอส": "bossMoney", "โอกาสดรอปการ์ด": "cardDrop", "ฆ่ามอนฟื้น HP": "killHeal", "ลดดาเมจจากบอส": "bossReduce", "ฮีลเพื่อนในปาร์ตี้": "partyHeal" } as const)[effect];
  if (!k) return false;
  fx[k] += v; return true;
}

/** แถวตารางอุปกรณ์ (รูปแบบเดียวกับ equipment_stats.json) · ค่าหลัก = ค่าสูงสุดของช่วง (ชิ้นจริงใช้ roll.pa.mv) */
export const PUROI_AMULET_ROWS = Object.fromEntries(PUROI_AMULETS.map((d) => {
  const k = PUROI_MAIN_FIELD[d.main[0]];
  return [d.item, { slot: "accessory", level: d.level, cls: "all", tier: d.tLabel, rollTier: T_LABEL[d.tier], ...(k ? { [k]: d.main[2] } : {}) }];
}));
/** ค่าหลักของชิ้น (จาก roll · ไม่มี = ค่าสูงสุดของตาราง) */
export const puroiMainOf = (d: PuroiAmuletDef, roll: GearRoll | null | undefined): number => roll?.pa ? Math.max(0, Math.min(d.main[2], roll.pa.mv)) : d.main[2];

/** บรรทัด % ที่ gcApplyFx อ่านได้: ออปชั่นประจำพระ (ค่าของชิ้น) + ต้านธาตุจากความสามารถ */
export function puroiGcLines(item: string, roll: GearRoll | null | undefined): string[] {
  const d = PUROI_AMULET_BY_ITEM.get(item);
  if (!d) return [];
  const out: string[] = [];
  const s = roll?.pa ? Math.max(0, Math.min(d.sig[2], roll.pa.s)) : 0, t = SIG_TEXT[d.sig[0]];
  if (t && s > 0) out.push(`${t} ${s}%`);
  return out;
}
/** ความสามารถพระชิ้นนี้ลง fx */
export function puroiAbilOf(item: string, fx: PuroiAbilFx = emptyPuroiAbil()): PuroiAbilFx {
  const d = PUROI_AMULET_BY_ITEM.get(item);
  if (d) for (const [e, v] of d.abil) puroiApplyAbil(fx, e, v);
  return fx;
}
/** ข้อความแสดงค่า (ทูลทิป/หน้าต่างดันเจี้ยน) */
export const puroiStatText = (name: string, v: number | string, pct = false): string => `${name.replace(/%$/, "")} +${v}${pct ? "%" : ""}`;
export const puroiAbilText = (effect: string, v: number): string => `${effect} +${v}%`;

/** ใส่พระชนิดเดียวกันซ้ำ 2 ช่องไม่ได้ (แพ็ก): item = ชิ้นที่จะใส่ลงช่อง slot · equip = ช่อง → ไอเทมที่สวมอยู่ · คืน true = ห้าม */
export function puroiDupBlocked(item: string, slot: string, equip: Partial<Record<string, string>>): boolean {
  const k = puroiKindOf(item);
  if (!k) return false;
  return Object.entries(equip).some(([s, it]) => s !== slot && (s === "acc1" || s === "acc2") && puroiKindOf(it) === k);
}

const ROW_KINDS: readonly RollKind[] = ["str", "agi", "vit", "int", "dex", "luk", "atkPct"];
/** ชนิดแถวออปของพระ (รีออฟที่ช่างใช้ชุดเดียวกับตอนดรอป) */
export const PUROI_ROW_KINDS = ROW_KINDS;
/** เพดานค่าแถวออปของพระชิ้นนี้ (ชนิดที่พระไม่มี = 0) */
export const puroiRowCap = (d: PuroiAmuletDef, k: RollKind): number => (!ROW_KINDS.includes(k) ? 0 : k === "atkPct" ? d.rowMax[1] : d.rowMax[0]);
const rint = (a: number, b: number, rng: () => number) => a + Math.min(b - a, Math.floor(rng() * (b - a + 1)));
/** roll ของพระที่ดรอป: คุณภาพตามระดับ · m 1 (ค่าหลักอยู่ใน pa) · pa = ค่าหลัก/สเตตัสพื้นฐาน/ออปชั่นประจำพระ · x = ออปชั่นสุ่ม N แถว ชนิดไม่ซ้ำ */
export function puroiRoll(item: string, rng: () => number = Math.random): GearRoll {
  const d = PUROI_AMULET_BY_ITEM.get(item);
  if (!d) return { q: 0, m: 1, x: [] };
  const pa: PuroiRollVals = { mv: rint(d.main[1], d.main[2], rng), b: rint(d.base[1], d.base[2], rng), s: rint(d.sig[1], d.sig[2], rng) };
  const pool = [...ROW_KINDS], x: RollLine[] = [];
  for (let i = 0; i < d.rows && pool.length; i++) {
    const k = pool.splice(Math.min(pool.length - 1, Math.floor(rng() * pool.length)), 1)[0];
    x.push({ k, v: rint(1, k === "atkPct" ? d.rowMax[1] : d.rowMax[0], rng) });
  }
  return { q: d.q, m: 1, x, pa };
}
/** สุ่มพระ 1 คน 1 รอบ: pity = จำนวนรอบที่ยังไม่ได้ (ระดับนี้) · คืน id ไอเทม หรือ null + pity ใหม่ */
export function rollPuroiAmulet(tier: PuroiTierKey, pity: number, rng: () => number = Math.random): { item: string | null; pity: number } {
  const rate = PUROI_RATE[tier];
  if (!rate) return { item: null, pity };
  const sure = pity >= PUROI_PITY_RUNS;
  const hit = sure || rng() * 100 < rate.total;
  if (!hit) return { item: null, pity: pity + 1 };
  const kinds = AMULETS.map((a) => a.color), col = kinds[Math.min(kinds.length - 1, Math.floor(rng() * kinds.length))];
  return { item: puroiItemId(col, tier), pity: 0 };
}
