// เทียร์อุปกรณ์ใหม่ T1–T10 (สเปกผู้ใช้ 2026-10-18 · ข้อมูล shared/data/gear_tiers.json) — ฟังก์ชันล้วน ไม่มี I/O
//   รวมเทียร์เดิม 3 เทียร์เป็นเทียร์ใหม่ 1 เทียร์ (T1–T3 → T1 … T22–T24 → T8 · T25 → T9 · T26 → T10) · รหัสไอเท็มคงเดิม
//   · tier (ที่เกมแสดง/ใช้ตีบวก/หลอม/ดรอป) = เทียร์ใหม่ · set = เทียร์เดิม (ชุดเดิมแต่ละชุดยังเป็นเซ็ตของตัวเอง)
//   · เลเวลที่ใส่ได้: อุปกรณ์/ประดับตามตาราง wearLevel ของเทียร์ใหม่
//   · ค่าพลัง "ตามสมดุลเดิม": ค่าที่เกมใช้อยู่ของชิ้นตระกูลเดียวกัน (เลเวล → ค่า) แทรกเส้นตรงที่เลเวลใหม่ → ทุกชุดในเทียร์ใหม่เดียวกันได้ค่าเท่ากัน
//     เทียร์ใหม่ที่มาจากเทียร์เดิมเทียร์เดียว (T9/T10) คงค่าเดิม เปลี่ยนแค่เลเวล
//   · rollTier = เทียร์เดิมที่เลเวลใกล้เลเวลใหม่ที่สุด (ใช้สเกลบรรทัดออฟ gearRoll ให้แรงตามเลเวลเหมือนเดิม)
import DATA from "./data/gear_tiers.json";
import { HI_ROWS } from "./gearLevels";

/** สวิตช์: false = เทียร์เดิม T1–T26 ทุกอย่างเหมือนเดิม */
export const GEAR_RETIER_ENABLED = true;
export const NEW_TIER_MAX = 10;
/** เทียร์บนสุดใส่ได้ Lv200 (ผู้ใช้สั่ง 2026-10-23): เดิม T9/T10 คงพลังของเลเวลเดิม 215/225 → ถึง Lv200 แรงกระโดด (อาวุธ +72%) EXP ไหลเร็ว
 *  ตอนนี้ = ค่าของ T8 ตระกูลเดียวกัน (ที่เลเวลใส่ได้ของ T8) × ตัวคูณนี้ ทุกค่า (ATK/MATK/DEF/MDEF/HP/SP/FLEE/โบนัสค่าพลัง) · ไม่มีในตาราง = คงค่าเดิม */
export const TOP_TIER_MULT: Readonly<Record<number, number>> = { 9: 1.2, 10: 1.25 };

const GROUPS = DATA.groups as Record<string, number[]>;
const NEW_OF = new Map<number, number>(Object.entries(GROUPS).flatMap(([n, olds]) => olds.map((o) => [o, Number(n)] as [number, number])));
const tierNum = (name: string | undefined): number | null => { const m = /^T(\d+)$/.exec(name ?? ""); return m ? Number(m[1]) : null; };

/** เทียร์ใหม่จากเลขเทียร์เดิม (1–26) · ไม่รู้จัก = null */
export const newTierOf = (oldTier: number): number | null => NEW_OF.get(oldTier) ?? null;
/** ชื่อเทียร์ใหม่จากชื่อเทียร์เดิม ("T5" → "T2") · ไม่ใช่เทียร์เดิม = undefined */
export const retierName = (oldName: string | undefined): string | undefined => {
  const o = tierNum(oldName), n = o === null ? null : newTierOf(o);
  return n === null ? undefined : `T${n}`;
};
/** เลเวลที่ใส่ได้ของเทียร์ใหม่ (acc = ประดับ) */
export const wearLevelNew = (tier: number, acc: boolean): number | null => ((acc ? DATA.wearLevel.acc : DATA.wearLevel.gear) as Record<string, number>)[String(tier)] ?? null;
/** เทียร์ใหม่ที่แมพนี้ดรอป (เรียงน้อย → มาก) · แมพไม่อยู่ในตาราง = [] */
export const newTiersOfMap = (mapId: string): number[] => [...((DATA.maps as Record<string, number[]>)[mapId] ?? [])].sort((a, b) => a - b);

/** สัดส่วนโอกาสของแต่ละเทียร์ในแมพ (รวม = 1): เทียร์สูงขึ้น 1 ขั้น น้ำหนัก × stepRatio */
export function tierShares(tiers: readonly number[]): Map<number, number> {
  const sorted = [...tiers].sort((a, b) => a - b), w = sorted.map((_, i) => Math.pow(DATA.drop.stepRatio, i)), sum = w.reduce((s, v) => s + v, 0);
  return new Map(sorted.map((t, i) => [t, sum > 0 ? w[i] / sum : 0]));
}
/** โอกาสรวมต่อกลุ่มของแมพ (%) · acc = ประดับ · boss = ตารางบอส */
export const mapDropTotal = (mapId: string, acc: boolean, boss: boolean): number =>
  ((((boss ? DATA.drop.bossTotal : DATA.drop.total) as Record<string, number>)[mapId] ?? 0) * (acc ? DATA.drop.acc.ratio : 1));   // ประดับ = สัดส่วนของโอกาสรวมแมพ

export interface TierRow { slot: string; level: number; cls: string; tier?: string; set?: number; rollTier?: number; bonus?: Partial<Record<string, number>> }
const num = (r: object, k: string): number | undefined => { const v = (r as Record<string, unknown>)[k]; return typeof v === "number" ? v : undefined; };

/** ตระกูลของชิ้น (ชิ้นตระกูลเดียวกันข้ามเทียร์ใช้เส้นค่าพลังเดียวกัน): อาวุธ = สาย + ชนิด · ประดับ = ชนิด · ชุด = ช่อง */
function familyOf(id: string, r: TierRow): string {
  const base = id.replace(/_t\d+$/, "").replace(/-/g, "");
  return r.slot === "weapon" ? `weapon|${r.cls}|${base}` : r.slot === "accessory" ? `acc|${base}` : r.slot;
}
const NO_SCALE = new Set(["slot", "level", "cls", "tier", "set", "rollTier", "bonus", "csvAtk"]);
function lerpAt(pts: [number, number][], x: number): number {
  if (!pts.length) return 0;
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (x - pts[i - 1][0])) / (pts[i][0] - pts[i - 1][0] || 1);
  return pts[pts.length - 1][1];
}

/**
 * ตารางค่าอุปกรณ์ตามเทียร์ใหม่ · rows = ตารางที่เกมใช้อยู่ (หลัง relevelRows) · ชิ้นไม่มีเทียร์ = เหมือนเดิม
 * เครื่องประดับเกรดสูง (accessories.hi ใน gear_sets.json) ได้เทียร์ใหม่จากเทียร์เดิมในตารางนั้น · คงค่าพลังเดิม เปลี่ยนแค่เลเวล
 */
export function retierRows<T extends TierRow>(rows: Record<string, T>): Record<string, T> {
  const hiTier = new Map(HI_ROWS.map((h) => [h.id, h.tier]));
  const oldOf = (id: string, r: T): number | null => tierNum(r.tier) ?? hiTier.get(id) ?? null;
  // เส้นค่าพลังต่อตระกูล: (เลเวลที่เกมใช้อยู่, ค่า) ของทุกเทียร์เดิม · ค่าที่ชิ้นนั้นไม่มี = 0
  const fam = new Map<string, { level: number; r: T }[]>();
  for (const [id, r] of Object.entries(rows)) {
    if (tierNum(r.tier) === null) continue;
    const k = familyOf(id, r);
    (fam.get(k) ?? fam.set(k, []).get(k)!).push({ level: r.level, r });
  }
  for (const list of fam.values()) list.sort((a, b) => a.level - b.level);
  // เทียร์เดิมที่เลเวลใกล้ที่สุด (สเกลบรรทัดออฟ): จากเลเวลของชุดเกราะ
  const armorPts = Object.values(rows).filter((r) => r.slot === "armor" && tierNum(r.tier) !== null).map((r) => [tierNum(r.tier)!, r.level] as [number, number]);
  const rollTierAt = (lv: number): number => armorPts.reduce((best, p) => (Math.abs(p[1] - lv) < Math.abs(best[1] - lv) ? p : best), armorPts[0] ?? [1, lv])[0];

  const out: Record<string, T> = {};
  for (const [id, r] of Object.entries(rows)) {
    const o = oldOf(id, r), n = o === null ? null : newTierOf(o);
    const acc = r.slot === "accessory", lv = n === null ? null : wearLevelNew(n, acc);
    if (o === null || n === null || lv === null) { out[id] = r; continue; }
    const row = { ...r, level: lv, tier: `T${n}`, rollTier: rollTierAt(lv) } as T;
    if (tierNum(r.tier) !== null) row.set = o;   // เกรดสูงไม่มีเซ็ต
    const list = fam.get(familyOf(id, r));
    if (list && tierNum(r.tier) !== null && (GROUPS[String(n)]?.length ?? 1) > 1) {
      const keys = new Set<string>(), bkeys = new Set<string>();
      for (const e of list) { for (const k of Object.keys(e.r)) if (!NO_SCALE.has(k) && num(e.r, k) !== undefined) keys.add(k); for (const k of Object.keys(e.r.bonus ?? {})) bkeys.add(k); }
      for (const k of keys) { const v = Math.round(lerpAt(list.map((e) => [e.level, num(e.r, k) ?? 0]), lv)); if (v > 0) (row as Record<string, unknown>)[k] = v; else delete (row as Record<string, unknown>)[k]; }
      if (bkeys.size) {
        const b: Record<string, number> = {};
        for (const k of bkeys) { const v = Math.round(lerpAt(list.map((e) => [e.level, e.r.bonus?.[k] ?? 0]), lv)); if (v > 0) b[k] = v; }
        row.bonus = b;
      }
    } else if (list && tierNum(r.tier) !== null && TOP_TIER_MULT[n]) {   // T9/T10: ฐาน T8 ตระกูลเดียวกัน × ตัวคูณ
      const baseLv = wearLevelNew(8, acc) ?? lv, k0 = TOP_TIER_MULT[n];
      const keys = new Set<string>(), bkeys = new Set<string>();
      for (const e of list) { for (const k of Object.keys(e.r)) if (!NO_SCALE.has(k) && num(e.r, k) !== undefined) keys.add(k); for (const k of Object.keys(e.r.bonus ?? {})) bkeys.add(k); }
      for (const k of keys) { const v = Math.round(lerpAt(list.map((e) => [e.level, num(e.r, k) ?? 0]), baseLv) * k0); if (v > 0) (row as Record<string, unknown>)[k] = v; else delete (row as Record<string, unknown>)[k]; }
      if (bkeys.size) {
        const b: Record<string, number> = {};
        for (const k of bkeys) { const v = Math.round(lerpAt(list.map((e) => [e.level, e.r.bonus?.[k] ?? 0]), baseLv) * k0); if (v > 0) b[k] = v; }
        row.bonus = b;
      }
    }
    out[id] = row;
  }
  return out;
}
