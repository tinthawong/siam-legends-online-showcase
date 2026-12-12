// ชุดเกล็ดเพชรชาละวัน (หมวก/เสื้อ/รองเท้า × เขียว ฟ้า ม่วง ส้ม แดง · แพ็ก dungeon_chalawan + dungeon_ui_v3 (1) · 2026-11-14)
//   ข้อมูล shared/data/chalawanGear.json (tools/build_chalawan_gear.py) · หมวกตามแพ็กตรง ๆ · เสื้อ/รองเท้า = ร่าง (แพ็ก "รอเทียบกับของ T10")
//   สีตามความยาก: ง่าย เขียว · ปกติ ฟ้า (ดวงดี 15% เป็นม่วง) · ยาก ส้ม · นรก แดง
//   ต่อชิ้น (สุ่มตอนดรอปครั้งเดียว · เก็บใน roll.pa.mv + roll.x): DEF สุ่มช่วง · MDEF/FLEE/MAX HP % ตายตัว · ออปชั่นสุ่ม N แถว (เขียว 1 ฟ้า/ม่วง 2 ส้ม 3 แดง 4)
//   ความสามารถค่าตายตัว (แบบพระเครื่อง) · โบนัสเซ็ต 2/3 ชิ้น (ใส่สีผสมได้) · แดงหมวก: HP ต่ำกว่า 30% ลดดาเมจที่ได้รับเพิ่ม 10%
// ไฟล์นี้ไม่ import items/equipment (กัน import วน) · คุณภาพใช้ดัชนีเดียวกับ shared/forgeConfig.ts (Q_GREEN 4 · Q_BLUE 1 · Q_PURPLE 2 · Q_ORANGE 3 · Q_RED 5)
import DATA from "./data/chalawanGear.json";
import type { GearRoll, RollKind, RollLine } from "./gearRoll";
import { emptyPuroiAbil, puroiApplyAbil, type PuroiAbilFx, type PuroiTierKey } from "./puroiAmulets";

export type ChalawanPiece = "helm" | "armor" | "boots";
export type ChalawanColor = "green" | "blue" | "purple" | "orange" | "red";
interface Raw { q: ChalawanColor; lv: number; hpPct: number; rows: number; def: [number, number]; mdef?: number; flee?: number; abil: [string, number][]; lowHp?: number }
const D = DATA as unknown as {
  names: Record<ChalawanPiece, string>; pieces: Record<ChalawanPiece, Raw[]>; tierQ: Record<PuroiTierKey, ChalawanColor>; luckyPurplePct: number;
  rate: Record<PuroiTierKey, number>; scale: Record<PuroiTierKey, [number, number]>; money: Record<PuroiTierKey, number>; exchangeScales: number;
  set: { "2": { hpPct: number; res: number }; "3": { bossReduce: number; vsWater: number; atkPct: number } };
};
export const CHALAWAN_PIECES: readonly ChalawanPiece[] = ["helm", "armor", "boots"];
export const CHALAWAN_SLOT: Readonly<Record<ChalawanPiece, "head_top" | "armor" | "shoes">> = { helm: "head_top", armor: "armor", boots: "shoes" };
export const CHALAWAN_Q: Readonly<Record<ChalawanColor, number>> = { green: 4, blue: 1, purple: 2, orange: 3, red: 5 };
export const CHALAWAN_Q_NAME: Readonly<Record<ChalawanColor, string>> = { green: "เขียว", blue: "ฟ้า", purple: "ม่วง", orange: "ส้ม", red: "แดง" };
export const CHALAWAN_TIER_Q = D.tierQ;
export const CHALAWAN_RATE = D.rate;
export const CHALAWAN_SCALE_RANGE = D.scale;
export const CHALAWAN_MONEY = D.money;
export const CHALAWAN_LUCKY_PURPLE_PCT = D.luckyPurplePct;
export const CHALAWAN_EXCHANGE_SCALES = D.exchangeScales;
export const CHALAWAN_SET = D.set;
export const CHALAWAN_SET_NAME = "ชุดเกล็ดเพชรชาละวัน";
/** เกล็ดเพชรชาละวัน (วัสดุ · ได้ทุกรอบ · สะสมไว้แลกชิ้นชุดแดง ที่ NPC แลกของ เมื่อมีระบบ) */
export const CHALAWAN_SCALE = "chalawan_scale";
/** ป้าย T ของชิ้น (ขั้นออปชั่นสุ่มของระบบเดิม · เลเวลใส่ได้ใกล้กัน) */
const T_OF: Readonly<Record<ChalawanColor, number>> = { green: 11, blue: 16, purple: 16, orange: 21, red: 25 };
/** เพดานออปชั่นสุ่ม: STR..LUK / HIT FLEE / CRIT (แดง = เพดานในแพ็ก 18 / 64) */
const ROW_CAP: Readonly<Record<ChalawanColor, [number, number, number]>> = { green: [8, 24, 3], blue: [12, 36, 5], purple: [14, 44, 6], orange: [15, 52, 7], red: [18, 64, 8] };

export interface ChalawanGearDef extends Raw { item: string; piece: ChalawanPiece; color: ChalawanColor; name: string; slot: "head_top" | "armor" | "shoes"; qi: number; tLabel: string }
export const chalawanItemId = (piece: ChalawanPiece, color: ChalawanColor): string => `chalawan_${piece}_${color}`;
export const CHALAWAN_GEAR: readonly ChalawanGearDef[] = CHALAWAN_PIECES.flatMap((pc) => D.pieces[pc].map((r): ChalawanGearDef => ({
  ...r, item: chalawanItemId(pc, r.q), piece: pc, color: r.q, name: D.names[pc], slot: CHALAWAN_SLOT[pc], qi: CHALAWAN_Q[r.q], tLabel: `T${T_OF[r.q]}`,
})));
export const CHALAWAN_BY_ITEM: ReadonlyMap<string, ChalawanGearDef> = new Map(CHALAWAN_GEAR.map((d) => [d.item, d]));
export const isChalawanGear = (item: string | null | undefined): boolean => !!item && CHALAWAN_BY_ITEM.has(item);

/** แถวตารางอุปกรณ์ (รูปแบบ equipment_stats.json) · DEF = ค่าสูงสุดของช่วง (ชิ้นจริงใช้ roll.pa.mv ใน gearOf) */
export const CHALAWAN_ROWS = Object.fromEntries(CHALAWAN_GEAR.map((d) => [d.item, {
  slot: d.slot, level: d.lv, cls: "all", rollTier: T_OF[d.color],   // ไม่ใส่ tier: ป้าย T ทำให้ถูกนับเป็นเซ็ต T21/T25 ปกติซ้อนกับเซ็ตเกล็ดเพชร (ATK +43% · พบ 2026-11-15) · ขั้นออปใช้ rollTier def: d.def[1], ...(d.mdef ? { mdef: d.mdef } : {}), ...(d.flee ? { flee: d.flee } : {}),
}]));
/** DEF ของชิ้น (จาก roll · ไม่มี = ค่าสูงสุด) */
export const chalawanDefOf = (d: ChalawanGearDef, roll: GearRoll | null | undefined): number => (roll?.pa ? Math.max(d.def[0], Math.min(d.def[1], roll.pa.mv)) : d.def[1]);

const rint = (a: number, b: number, rng: () => number) => a + Math.min(b - a, Math.floor(rng() * (b - a + 1)));
const ROW_KINDS: readonly RollKind[] = ["str", "agi", "vit", "int", "dex", "luk", "hit", "flee", "crit"];
/** ชนิดออปสุ่มของชุดเกล็ดเพชร (รีออฟที่ช่างใช้ชุดเดียวกัน) */
export const CHALAWAN_ROW_KINDS = ROW_KINDS;
/** เพดานออปชั่นสุ่มของชนิดนี้ (สี) · ทูลทิป/หน้าต่างแลกแสดง "/ เพดาน" */
export const chalawanRowCap = (color: ChalawanColor, k: RollKind): number => { const c = ROW_CAP[color]; return k === "hit" || k === "flee" ? c[1] : k === "crit" ? c[2] : c[0]; };
/** ค่าแถวอยู่ช่วงบน (1/3 บนของเพดาน) ไหม · หน้าต่างแลกเรืองทอง */
export const chalawanRowTop = (color: ChalawanColor, l: RollLine): boolean => l.v > (chalawanRowCap(color, l.k) * 2) / 3;
/** NPC แลกเกล็ดเพชร (ล็อบบี้ดันเจี้ยน · แพ็ก dungeon_chalawan (1)) · แลกได้เฉพาะระดับแดง */
export const CHALAWAN_EXCHANGE_NPC = "npc_scale_hunter";
export const CHALAWAN_EXCHANGE_COLOR: ChalawanColor = "red";
/** สุ่มค่าในช่วง 1..cap แบบแบ่ง 3 ช่วง: 60% ช่วงล่าง · 30% กลาง · 10% บน (ของที่แลกจาก NPC) */
function banded(cap: number, rng: () => number): number {
  const a = Math.max(1, Math.floor(cap / 3)), b = Math.max(a + 1, Math.floor((cap * 2) / 3)), r = rng();
  return r < 0.6 ? rint(1, a, rng) : r < 0.9 ? rint(Math.min(cap, a + 1), Math.min(cap, b), rng) : rint(Math.min(cap, b + 1), cap, rng);
}
/** roll ของชิ้นที่ดรอป: คุณภาพตามสี · m 1 · pa.mv = DEF สุ่มช่วง · x = ออปชั่นสุ่ม N แถว ชนิดไม่ซ้ำ · exchange = แลกจาก NPC (ออปสุ่มแบบ 60/30/10) */
export function chalawanRoll(item: string, rng: () => number = Math.random, exchange = false): GearRoll {
  const d = CHALAWAN_BY_ITEM.get(item);
  if (!d) return { q: 0, m: 1, x: [] };
  const cap = ROW_CAP[d.color], pool = [...ROW_KINDS], x: RollLine[] = [];
  for (let i = 0; i < d.rows && pool.length; i++) {
    const k = pool.splice(Math.min(pool.length - 1, Math.floor(rng() * pool.length)), 1)[0];
    const mx = k === "hit" || k === "flee" ? cap[1] : k === "crit" ? cap[2] : cap[0];
    x.push({ k, v: exchange ? banded(mx, rng) : rint(1, mx, rng) });
  }
  return { q: d.qi, m: 1, x, pa: { mv: rint(d.def[0], d.def[1], rng), b: 0, s: 0 } };
}

/** จำนวนช่องชุดเกล็ดเพชรที่สวม (สีผสมได้) */
export const chalawanSetCount = (items: readonly (string | null | undefined)[]): number => new Set(items.map((i) => CHALAWAN_BY_ITEM.get(i ?? "")?.piece).filter(Boolean)).size;
/** ความสามารถของชิ้นที่สวม + โบนัสเซ็ต (ต้านธาตุน้ำ/ตีธาตุน้ำ/ลดดาเมจบอส) ลง fx · คืน HP ต่ำลดดาเมจ % (หมวกแดง) */
export function chalawanAbilOf(items: readonly string[], fx: PuroiAbilFx = emptyPuroiAbil()): { fx: PuroiAbilFx; lowHp: number; n: number } {
  let lowHp = 0;
  for (const i of items) { const d = CHALAWAN_BY_ITEM.get(i); if (!d) continue; for (const [e, v] of d.abil) puroiApplyAbil(fx, e, v); lowHp = Math.max(lowHp, d.lowHp ?? 0); }
  const n = chalawanSetCount(items);
  if (n >= 2) puroiApplyAbil(fx, "ต้านธาตุน้ำ", D.set["2"].res);
  if (n >= 3) { puroiApplyAbil(fx, "ลดดาเมจจากบอส", D.set["3"].bossReduce); puroiApplyAbil(fx, "ตีมอนธาตุน้ำ", D.set["3"].vsWater); }
  return { fx, lowHp, n };
}
/** ข้อความโบนัสเซ็ต (ทูลทิป/หน้าต่างดันเจี้ยน) */
export const CHALAWAN_SET_LINES: readonly { need: number; text: string }[] = [
  { need: 2, text: `MAX HP +${D.set["2"].hpPct}% · ต้านน้ำ +${D.set["2"].res}%` },   // ข้อความสั้น: บรรทัดเดียวในทูลทิป (ไม่สูงเกินจอ)
  { need: 3, text: `ลดดาเมจบอส +${D.set["3"].bossReduce}% · ตีน้ำ +${D.set["3"].vsWater}% · ATK +${D.set["3"].atkPct}%` },
];

/** รางวัลชาละวัน 1 คน 1 รอบ: แต่ละชิ้นสุ่มแยก rate% (สีตามระดับ · ปกติดวงดี 15% เป็นม่วง) · เกล็ดเพชรสุ่มในช่วง · เบี้ยแน่นอน */
export function rollChalawanReward(tier: PuroiTierKey, rng: () => number = Math.random): { items: string[]; scales: number; money: number } {
  const col = D.tierQ[tier], rate = D.rate[tier], [a, b] = D.scale[tier] ?? [0, 0];
  const items: string[] = [];
  if (!col) return { items, scales: 0, money: 0 };
  for (const pc of CHALAWAN_PIECES) if (rng() * 100 < rate) items.push(chalawanItemId(pc, tier === "normal" && rng() * 100 < D.luckyPurplePct ? "purple" : col));
  return { items, scales: rint(a, b, rng), money: D.money[tier] ?? 0 };
}
