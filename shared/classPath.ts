// ระบบแยกสายอาชีพ: คำนวณโบนัสรวมของสายที่เลือก (ฟังก์ชันล้วน · server ใช้จริง · client ใช้แสดงผล) · ค่าคงที่/นิยามสายอยู่ shared/classPathConfig.ts · สเปก docs/class-paths.md
import type { Stats } from "./game";
import { LEARNABLE } from "./skillData";
import { PATH_STATS, effectAt } from "./skillEffects";
import { CDR_CAP, addPathBonus, canChoosePath, chosenPathOf, keystoneBonus, masteryBonus, masteryTier, masteryTierRb, pathById, type PathBonus, type PathDef, type StatName } from "./classPathConfig";
import type { SkillErrorCode } from "./skillErrors";

/** แต้มที่ลงในสกิลของสายนี้ (ไม่นับขั้น 1–2 ไม่นับแถวพิเศษ path:) */
export function pathSpent(levels: Readonly<Record<string, number>> | undefined, pathId: string): number {
  if (!levels) return 0;
  let n = 0;
  for (const d of LEARNABLE) if (d.path === pathId) n += d.costPerLevel * Math.max(0, Math.min(d.maxLevel, Math.floor(levels[d.id] ?? 0)));
  return n;
}

export interface PathState { path: PathDef; spent: number; tier: number; bonus: PathBonus }

/**
 * โบนัสรวมของสายที่เลือก = Mastery (ตามแต้มที่ลงในสาย) + พาสซีฟสายที่เรียน (dotPct / lifestealPct / elemPct / cdrPct) + พาสซีฟประจำสายแปลงสเตตัสรอง
 * ไม่มีสาย = null · ลดคูลดาวน์รวมไม่เกิน CDR_CAP
 */
export function pathStateOf(levels: Readonly<Record<string, number>> | undefined, stats: Readonly<Record<StatName, number>> | Stats, rb = 0): PathState | null {   // rb = จุติแล้วกี่ครั้ง (Keystone ×1.25 ตั้งแต่ครั้งที่ 2 · M4 ตั้งแต่ครั้งที่ 3)
  const path = chosenPathOf(levels);
  if (!path || !levels) return null;
  const spent = pathSpent(levels, path.id);
  let bonus: PathBonus = masteryBonus(path, spent, rb);
  for (const d of LEARNABLE) {
    if (d.path !== path.id || d.kind !== "passive") continue;
    const lv = Math.min(d.maxLevel, Math.floor(levels[d.id] ?? 0));
    if (lv < 1) continue;
    const extra: Record<string, number> = {};
    for (const k of PATH_STATS) { const v = effectAt(d, k, lv); if (v) extra[k] = v; }
    bonus = addPathBonus(bonus, extra as PathBonus);
    if (d.keystone) bonus = addPathBonus(bonus, keystoneBonus(path, lv, (stats as Record<string, number>)[path.keystone.stat] ?? 0, rb));
  }
  if (bonus.cdrPct && bonus.cdrPct > CDR_CAP) bonus = { ...bonus, cdrPct: CDR_CAP };
  return { path, spent, tier: masteryTierRb(spent, rb), bonus };
}

/** Mastery ขั้น 3: สเตตัสแนะนำของสายได้เพิ่มตรง ๆ (บวกเข้าค่าหลักตอนคำนวณ) */
export function pathStatAdds(state: PathState | null): Partial<Record<StatName, number>> {
  if (!state || !state.bonus.stat) return {};
  const out: Partial<Record<StatName, number>> = {};
  for (const s of state.path.stats) out[s] = state.bonus.stat;
  return out;
}

export type PathChoosePlan = { ok: true; path: PathDef } | { ok: false; code: SkillErrorCode };
/** เลือกสาย: สวิตช์เปิด · อาชีพมีสาย · เลเวลถึง · ยังไม่ได้เลือก · สายนี้เป็นของอาชีพนี้ (server ตัดสินเอง ไม่เชื่อ client) */
export function planPathChoose(p: { cls: string | null; level: number; levels: Readonly<Record<string, number>>; path: unknown }): PathChoosePlan {
  if (!canChoosePath(p.cls, p.level)) return { ok: false, code: "PATH_LOCKED" };
  if (chosenPathOf(p.levels)) return { ok: false, code: "PATH_CHOSEN" };
  const d = pathById(p.path);
  if (!d || d.cls !== p.cls) return { ok: false, code: "UNKNOWN_PATH" };
  return { ok: true, path: d };
}
