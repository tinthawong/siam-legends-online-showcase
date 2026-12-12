// จัดเลเวลที่ใส่ได้ของอุปกรณ์ T1–T10 ใหม่ให้แมตช์เลเวลมอนของแมพที่ดรอป (สเปก docs/gear-sets.md · ข้อมูล gear_sets.json wearLevel)
// ฟังก์ชันล้วน: รับตารางค่าอุปกรณ์เดิม → คืนตารางใหม่ (ไม่แก้ของเดิม) · ใช้เมื่อ GEAR_SET_ENABLED เปิดเท่านั้น (equipment.ts เลือกเอง)
//   · เลเวลที่ใส่ได้ของชิ้นที่มีขั้น T1–T10 (ชุด 4 ช่อง + อาวุธ + หมวกฟาง/หมวกเหล็กเดิม) = wearLevel ของขั้น
//   · ATK/MATK อาวุธ = สูตรชีตสมดุลเดิม ณ เลเวลใหม่ (ATK สายตี ที่เลเวลของ × 0.02 × เลเวลของ — เหมือน tools/gen_equipment_stats.py)
//     สายเวทเดิมเก็บ MATK ตามตาราง CSV (ค่า "ATK" ร่าง) → ที่นี่ให้ MATK ตามสูตรเดียวกับ ATK ของสายอื่น เพื่อให้ทุกสายแรงเท่ากันที่เลเวลเดียวกัน
//   · DEF/MDEF ดิบของชุด: ปรับสเกลต่อขั้นให้ "DEF% ที่เลเวลหนึ่ง" เท่าเดิมตามเส้นโค้งที่ชีตออกแบบไว้ (DEF% ∝ เลเวลของ — ตัดสินให้สมดุลตามคำสั่งผู้ใช้):
//     เส้นโค้งเดิม = DEF% ของชุดครบแต่ละขั้นที่เลเวลที่ใส่ได้เดิม · เป้าใหม่ของขั้น = ค่าบนเส้นโค้งเดิมที่เลเวลที่ใส่ได้ใหม่ (แทรกเส้นตรง) → แปลงกลับเป็นค่าดิบ raw = K·p/(cap−p) → คูณทุกชิ้นของขั้นด้วยสัดส่วนเดียวกัน
//     FLEE/HP/SP ของชุดคงเดิม · เครื่องประดับธรรมดาไม่แตะ
//   · เครื่องประดับเกรดสูง 4 ชิ้น (เซ็ตแรก) ปรับลงมาอยู่ระดับ T2 (Lv.10) / T4 (Lv.20): เลเวลและค่าตามตาราง gear_sets.json accessories.hi (ผู้ใช้สั่ง)
import LEVELS from "./data/levels.json";
import GS from "./data/gear_sets.json";
import { tierNumber, wearLevelOf } from "./gearSets";
import { DEF_CAP, DEF_K, MDEF_CAP } from "./equipmentConfig";

const WEAPON_PER_LEVEL = 0.02;   // ชีต ตั้งค่า!C14 "อุปกรณ์เพิ่มพลังโจมตีต่อเลเวล" (ตรงกับ levels.json playerAtk)
/** ATK อาวุธตามสูตรชีตที่เลเวลของอาวุธ (เลเวล 1..250) */
export function sheetWeaponAtk(level: number): number {
  const ply = (LEVELS.playerAtk as number[])[Math.max(1, Math.min(LEVELS.maxLevel, level)) - 1];
  return Math.floor((ply / (1 + WEAPON_PER_LEVEL * level)) * WEAPON_PER_LEVEL * level + 0.5);
}

type HiRow = { id: string; map: string; tier: number; level: number; atk?: number; def?: number; mdef?: number; maxHp?: number; bonus?: Record<string, number> };
export const HI_ROWS = GS.accessories.hi as unknown as HiRow[];
export const TIERED_SLOTS: readonly string[] = ["armor", "head_top", "garment", "shoes", "weapon"];
export interface LevelRow { slot: string; level: number; tier?: string; atk?: number; matk?: number; def?: number; mdef?: number }
/** ช่องชุด 4 ช่องที่นับค่า DEF/MDEF รวมของขั้น */
const DEF_SLOTS: readonly string[] = ["armor", "head_top", "garment", "shoes"];
const pctOf = (raw: number, cap: number): number => (raw > 0 ? (cap * raw) / (raw + DEF_K) : 0);
const rawOf = (p: number, cap: number): number => (p > 0 ? (DEF_K * p) / (cap - p) : 0);
/** แทรกเส้นตรงบนจุด (เลเวล → ค่า) เรียงตามเลเวล · ต่ำกว่าจุดแรก = ย่อสัดส่วนจาก 0 · เกินจุดสุดท้าย = ค่าสุดท้าย */
function lerpAt(pts: [number, number][], x: number): number {
  if (x <= pts[0][0]) return pts[0][1] * (x / pts[0][0]);
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (x - pts[i - 1][0])) / (pts[i][0] - pts[i - 1][0]);
  return pts[pts.length - 1][1];
}
/** สัดส่วนปรับค่าดิบ DEF/MDEF ต่อขั้น (1–10) ให้ DEF%/MDEF% ที่เลเวลที่ใส่ได้ใหม่ ตรงเส้นโค้งเดิม · คืน {def, mdef} ต่อขั้น */
export function defScaleByTier(rows: Record<string, LevelRow>): Record<number, { def: number; mdef: number }> {
  const sums = new Map<number, { level: number; def: number; mdef: number }>();
  for (const r of Object.values(rows)) {
    const t = tierNumber(r.tier);
    if (t === null || !DEF_SLOTS.includes(r.slot)) continue;
    const s = sums.get(t) ?? { level: r.level, def: 0, mdef: 0 };
    s.def += r.def ?? 0; s.mdef += r.mdef ?? 0;
    if (r.slot === "armor") s.level = r.level;   // เลเวลเดิมของขั้น = เลเวลของเกราะ (หมวกฟาง/เหล็กเดิมใช้เลเวล 1/10 ตรงกันอยู่แล้ว)
    sums.set(t, s);
  }
  const entries = [...sums.entries()].sort((a, b) => a[1].level - b[1].level);
  const curveDef = entries.map(([, s]) => [s.level, pctOf(s.def, DEF_CAP)] as [number, number]);
  const curveMdef = entries.map(([, s]) => [s.level, pctOf(s.mdef, MDEF_CAP)] as [number, number]);
  const out: Record<number, { def: number; mdef: number }> = {};
  for (const [t, s] of entries) {
    const lv = wearLevelOf(t);
    if (lv === null) continue;
    out[t] = { def: s.def > 0 ? rawOf(lerpAt(curveDef, lv), DEF_CAP) / s.def : 1, mdef: s.mdef > 0 ? rawOf(lerpAt(curveMdef, lv), MDEF_CAP) / s.mdef : 1 };
  }
  return out;
}

/** ตารางค่าอุปกรณ์ที่ใช้เลเวลใหม่ (ชิ้นที่ไม่มีขั้น/ช่องนอกกลุ่ม = เหมือนเดิม) */
export function relevelRows<T extends LevelRow>(rows: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = {};
  const scale = defScaleByTier(rows);
  for (const [id, r] of Object.entries(rows)) {
    const t = tierNumber(r.tier), lv = t === null ? null : wearLevelOf(t);
    if (t === null || lv === null || !TIERED_SLOTS.includes(r.slot)) { out[id] = r; continue; }
    const n: T = { ...r, level: lv };
    if (DEF_SLOTS.includes(r.slot) && scale[t]) {   // ปรับค่าดิบ DEF/MDEF ตามสัดส่วนของขั้น (ค่า > 0 ไม่ต่ำกว่า 1)
      if (r.def) n.def = Math.max(1, Math.round(r.def * scale[t].def));
      if (r.mdef) n.mdef = Math.max(1, Math.round(r.mdef * scale[t].mdef));
    }
    if (r.slot === "weapon") {
      if (r.atk !== undefined) n.atk = sheetWeaponAtk(lv);
      if (r.matk !== undefined) n.matk = sheetWeaponAtk(lv);
    }
    out[id] = n;
  }
  for (const h of HI_ROWS) {
    const r = out[h.id];
    if (!r) continue;
    const { id: _id, map: _map, tier: _tier, level, ...stats } = h;
    const n = { ...r } as Record<string, unknown>;
    for (const k of ["atk", "def", "mdef", "matk", "maxHp", "maxSp", "flee", "bonus"]) delete n[k];
    out[h.id] = Object.assign(n, stats, { level }) as unknown as T;
  }
  return out;
}
