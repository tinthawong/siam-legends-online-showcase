// กติกาสกิลที่ต้องเรียน (ขั้น B1) — ฟังก์ชันล้วน ไม่มี I/O · server ตัดสินจริง ไม่เชื่อ client แม้แต่ "from"
// ข้อมูลจาก shared/data/skills.json ส่วน learnable (ผ่าน shared/skillData.ts) · ค่าคงที่จาก shared/skillConfig.ts
import { LEARNABLE, type LearnableSkill } from "./skillData";
import { SKILL_ERROR_TH, type SkillErrorCode } from "./skillErrors";
import { SKILL_LEARN_UNIMPLEMENTED, skillPointsTotal, skillResetCost } from "./skillConfig";
import { CLASS_ACTIVE } from "./classConfig";
export { skillPointsTotal, skillResetCost };

export { SKILL_ERROR_TH, type SkillErrorCode };
// ---------- แต้ม ----------
// ราคารีเซ็ต: skillResetCost อยู่ใน skillConfig.ts (ที่เดียว) re-export ข้างบน
/** แต้มที่ใช้ไปตามระดับที่เรียน (ใช้ตรวจความสอดคล้องกับ characters.skill_points_spent) */
export const spentOf = (levels: Readonly<Record<string, number>>): number => {
  let n = 0;
  for (const d of LEARNABLE) n += d.costPerLevel * Math.max(0, levels[d.id] ?? 0);
  return n;
};

// ---------- สายอาชีพ ----------
/**
 * อาชีพที่ใช้ตัดสินสกิลของผู้เล่น: ระบบอาชีพเปิด → ตามอาชีพจริง (null = ยังไม่มี) · ปิด → "muay" เสมอ
 * (ก่อนมีระบบอาชีพ ทุกคนเป็นนักมวยไทย — สกิลที่ต้องเรียนชุดเดิมเป็นของสายมวย)
 */
export const skillClassOf = (cls: string | null | undefined, classActive: boolean = CLASS_ACTIVE): string | null => (classActive ? (cls ?? null) : "muay");
/** สกิลนี้ใช้ได้กับอาชีพ effClass ไหม: class = all ทุกคน · ไม่ใช่ all ต้องตรงอาชีพ (ไม่มีอาชีพ = ไม่ได้) */
export const skillAllowed = (d: { class: string }, effClass: string | null): boolean => d.class === "all" || (effClass !== null && d.class === effClass);

// ---------- เรียน ----------
export interface LearnWrite { skill: string; level: number }
export type LearnPlan =
  | { ok: true; cost: number; writes: LearnWrite[]; levels: Record<string, number> }
  | { ok: false; code: SkillErrorCode };

const byId = new Map<string, LearnableSkill>(LEARNABLE.map((d) => [d.id, d]));
export const learnableById = (id: string): LearnableSkill | undefined => byId.get(id);

/**
 * ตรวจคำขอเรียนทั้งชุด "ทำทั้งหมดหรือไม่ทำเลย" · levels = ระดับปัจจุบัน (จาก server เท่านั้น) · spent = แต้มที่ใช้ไปแล้ว
 * changes = สิ่งที่ client ขอ (ไม่เชื่อรูปแบบใด ๆ ไม่มี "from") · cost = ราคาเพิ่มจริงที่คิดเองจากระดับเดิม → to
 */
export function planLearn(
  p: { level: number; levels: Readonly<Record<string, number>>; spent: number; cls?: string | null; path?: string | null; bonus?: number },   // bonus = แต้มสกิลถาวรนอกสูตรเลเวล (จุติ 4)   // path = สายที่เลือกแล้ว (null/ไม่ส่ง = ยังไม่เลือก · สกิลสายเรียนไม่ได้)
  changes: unknown,
  opts: { allowUnimplemented?: boolean } = {},
): LearnPlan {
  const allowUn = opts.allowUnimplemented ?? SKILL_LEARN_UNIMPLEMENTED;
  if (!Array.isArray(changes) || changes.length < 1 || changes.length > LEARNABLE.length) return { ok: false, code: "BAD_REQUEST" };
  const seen = new Set<string>();
  const writes: LearnWrite[] = [];
  let cost = 0;
  for (const c of changes) {
    if (!c || typeof c !== "object") return { ok: false, code: "BAD_REQUEST" };
    const { skill, to } = c as { skill?: unknown; to?: unknown };
    if (typeof skill !== "string" || typeof to !== "number" || !Number.isInteger(to) || seen.has(skill)) return { ok: false, code: "BAD_REQUEST" };
    seen.add(skill);
    const d = byId.get(skill);
    if (!d) return { ok: false, code: "UNKNOWN_SKILL" };
    // สายอาชีพ: cls ไม่ส่ง (undefined) = ไม่กรอง (ผู้เรียกเดิม/เทสต์ฟังก์ชันล้วน) · server ส่ง skillClassOf(อาชีพ) เสมอ
    if (p.cls !== undefined && !skillAllowed(d, p.cls)) return { ok: false, code: p.cls === null ? "NO_CLASS" : "WRONG_CLASS" };
    if (d.path) { if (!p.path) return { ok: false, code: "NO_PATH" }; if (d.path !== p.path) return { ok: false, code: "WRONG_PATH" }; }   // สกิลสาย: ต้องเลือกสายนั้นก่อน
    if (!d.implemented && !allowUn) return { ok: false, code: "NOT_IMPLEMENTED" };
    if (p.level < d.reqLevel) return { ok: false, code: "LEVEL_TOO_LOW" };
    if (to > d.maxLevel) return { ok: false, code: "MAX_LEVEL" };
    const cur = Math.max(0, p.levels[skill] ?? 0);
    if (to <= cur) return { ok: false, code: "NOT_INCREASING" };
    cost += d.costPerLevel * (to - cur);
    writes.push({ skill, level: to });
  }
  if (cost > skillPointsTotal(p.level, p.bonus ?? 0) - p.spent) return { ok: false, code: "NOT_ENOUGH_POINTS" };
  const levels = { ...p.levels };
  for (const w of writes) levels[w.skill] = w.level;
  // เงื่อนไขต่อกัน (ต้นไม้สกิลสาย): ท่าที่ลงต้องมีท่าก่อนหน้าถึงระดับที่กำหนด (นับรวมที่ลงพร้อมกันในคำขอเดียว)
  for (const w of writes) for (const r of byId.get(w.skill)?.requires ?? []) if ((levels[r.skill] ?? 0) < r.level) return { ok: false, code: "PREREQ" };
  return { ok: true, cost, writes, levels };
}

// ---------- รีเซ็ต ----------
export type ResetPlan = { ok: true; cost: number } | { ok: false; code: SkillErrorCode };
/** busy = กำลังต่อสู้ (มีเป้าหมาย/auto/ถูกมอนไล่/ถูกตีหรือตีไม่นานนี้/ตาย/แดช) — ผู้เรียกคำนวณจากสถานะจริงใน server */
export function planReset(p: { level: number; money: number; spent: number; busy: boolean; hasPath?: boolean; used?: number }): ResetPlan {
  if (p.busy) return { ok: false, code: "IN_COMBAT" };
  if (p.spent <= 0) return p.hasPath ? { ok: true, cost: 0 } : { ok: false, code: "NOTHING_TO_RESET" };   // เลือกสายแล้วแต่ยังไม่ลงแต้มเลย = เปลี่ยนสายฟรี (ไม่มีอะไรให้คืน)
  const cost = skillResetCost(p.level, p.used ?? 0);   // ครั้งแรกฟรี
  if (p.money < cost) return { ok: false, code: "NOT_ENOUGH_MONEY" };
  return { ok: true, cost };
}

// ---------- ข้อมูลส่งให้ client (หน้าต่างสกิลอ่านรูปนี้ · ตรงกับ SkillView ใน client/src/ui/skillWindowModel.ts) ----------
export interface SkillWireEffect { label: string; base: number; perLevel: number; unit: string; prefix?: string; values?: number[] }
export interface SkillWire {
  id: string; slot: string; tier: number; kind: "active" | "passive" | "buff"; name: string; short: string; desc: string; iconId: string;
  maxLevel: number; reqLevel: number; costPerLevel: number; sp?: number; cooldownSec?: number; durationSec?: number;
  effects: SkillWireEffect[]; notes?: string[];
  /** สายอาชีพ (muay / gun / mage / twinblade / all) · ระยะ (ช่อง) · จำนวนครั้งต่อการใช้ */
  cls: string; range?: number; hits?: number;
  /** ระบบสาย: สายของสกิล · เงื่อนไขท่าก่อนหน้า · พาสซีฟประจำสาย · ธาตุของท่า */
  path?: string; requires?: { skill: string; level: number }[]; keystone?: boolean; element?: string;
}
export const wireOf = (d: LearnableSkill): SkillWire => ({
  id: d.id, slot: d.slot, tier: d.tier, kind: d.kind, name: d.name, short: d.short, desc: d.desc, iconId: d.iconId,
  maxLevel: d.maxLevel, reqLevel: d.reqLevel, costPerLevel: d.costPerLevel,
  ...(d.sp !== undefined ? { sp: d.sp } : {}), ...(d.cooldownSec !== undefined ? { cooldownSec: d.cooldownSec } : {}), ...(d.durationSec !== undefined ? { durationSec: d.durationSec } : {}),
  effects: d.effects.map((e) => ({ label: e.label, base: e.base, perLevel: e.perLevel, unit: e.unit, ...(e.prefix ? { prefix: e.prefix } : {}), ...(e.values ? { values: [...e.values] } : {}) })),
  ...(d.notes ? { notes: d.notes.filter((n) => !/^DRAFT/.test(n)) } : {}),   // ซ่อนหมายเหตุงานร่าง "DRAFT รอผู้ใช้รีวิว" ไม่ให้ผู้เล่นเห็น (ผู้ใช้สั่ง 2026-11-15) · ข้อมูลในไฟล์คงไว้
  cls: d.class, ...(d.range !== undefined ? { range: d.range } : {}), ...(d.hits !== undefined ? { hits: d.hits } : {}),
  ...(d.path ? { path: d.path } : {}), ...(d.requires ? { requires: d.requires.map((r) => ({ ...r })) } : {}), ...(d.keystone ? { keystone: true } : {}), ...(d.element ? { element: d.element } : {}),
});
export const wireAll = (): SkillWire[] => LEARNABLE.map(wireOf);
/** สกิลที่ส่งให้ผู้เล่นคนนี้เห็น: เฉพาะสาย all และสายของอาชีพ effClass (ไม่มีอาชีพ = ไม่ส่งสกิลสายเลย) */
export const wireFor = (effClass: string | null): SkillWire[] => LEARNABLE.filter((d) => skillAllowed(d, effClass)).map(wireOf);

/** สรุปแต้มส่งให้ client */
export interface SkillPoints { total: number; spent: number; left: number }
export const pointsOf = (level: number, spent: number, bonus = 0): SkillPoints => {
  const total = skillPointsTotal(level, bonus);
  return { total, spent, left: Math.max(0, total - spent) };
};
