// ปรับสมดุลสกิล (ผู้ใช้อนุมัติข้อเสนอ 2026-10-19) — ปรับทับข้อมูลจากไฟล์ skills_*.json ตอนโหลด (shared/skillData.ts) ที่เดียว ทั้ง server และ client
// เกณฑ์เทียบตีปกติ (~117%/วิ ที่ AGI 50):
//   1) สกิลขั้น 2 ชุด V2 (Lv.60) แรงกว่าสกิลสายเลเวลเดียวกัน 2–3 เท่า SP ถูก → ดาเมจ × 0.6 · เป้ารองโดนไม่เกิน 70% (othersMul ใน effectConfig) ·
//      SP ท่า 1 ≥ 55 · ท่า 2 ≥ 70 · ไม้ตาย × 1.6 (ฤๅษี V2 SP สูงอยู่แล้ว ไม่เพิ่ม)
//   (ข้อเสนอเดิม: ลดเป้าไม้ตายสายล้างกลุ่ม 8→6 + สายควบคุมดาเมจ ×1.4 — ไม่ทำ เพราะแบบจำลองสมดุลสาย tools/test_class_paths.ts ที่นับพิษ/ดาเมจต่อเนื่อง/ผลควบคุมด้วย
//    แสดงว่าสายทั้ง 3 ของแต่ละอาชีพต่างกันไม่เกิน ±6% อยู่แล้ว · ปรับแล้วหลุดกรอบ)
//   ปิดสวิตช์ = ค่าตามไฟล์เดิมทุกตัว
import type { LearnableSkill } from "./skillData";

export const SKILL_BALANCE_ENABLED = true;

export const V2_DMG_MUL = 0.6;
export const V2_OTHERS_MUL_MAX = 0.7;
export const V2_SP_MIN: Readonly<Record<string, number>> = { a1: 55, a2: 70 };
export const V2_ULT_SP_MUL = 1.6;
/** ปืน: ดาเมจสกิลทุกท่า × 0.85 (ผู้ใช้สั่ง 2026-10-22 · ยิงไกล 7 ช่องแต่ดาเมจเท่ามวย → คนเลือกปืนเยอะสุด Lv200 เกือบครึ่ง) · คูณซ้อนกับตัวปรับ V2 */
export const GUN_DMG_MUL = 0.85;

interface Tweak { dmg?: number; sp?: number; maxTargets?: number }

/** ตัวปรับของสกิลนี้ (ไม่มี = ไม่ปรับ) */
export function tweakOf(d: Pick<LearnableSkill, "id" | "sp" | "path" | "maxTargets" | "kind" | "effects"> & { class?: string }): Tweak | null {
  if (d.kind !== "active" || !d.effects.some((e) => e.stat === "damagePct")) return null;   // ฮีล/ซัพพอร์ตไม่ปรับ
  const t = tweakBase(d);
  if (d.class !== "gun") return t;
  return { ...(t ?? {}), dmg: (t?.dmg ?? 1) * GUN_DMG_MUL };
}
function tweakBase(d: Pick<LearnableSkill, "id" | "sp">): Tweak | null {
  const v2 = /^(dual|muay|gun|hermit)_v2_(a[123])$/.exec(d.id);
  if (v2) {
    const slot = v2[2], hermit = v2[1] === "hermit", sp = d.sp ?? 0;
    const want = slot === "a3" ? (hermit ? sp : Math.round(sp * V2_ULT_SP_MUL)) : Math.max(sp, V2_SP_MIN[slot] ?? sp);
    return { dmg: V2_DMG_MUL, ...(want !== sp ? { sp: want } : {}) };
  }
  return null;
}

const scaleDmg = (d: LearnableSkill, k: number): LearnableSkill => ({
  ...d,
  effects: d.effects.map((e) => (e.stat !== "damagePct" ? e : { ...e, base: Math.round(e.base * k), perLevel: Math.round(e.perLevel * k * 100) / 100, ...(e.values ? { values: e.values.map((v) => Math.round(v * k)) } : {}) })),
});

/** สกิลหลังปรับสมดุล (ปิดสวิตช์/ไม่อยู่ในรายการ = ตัวเดิม) */
export function balanceSkill(d: LearnableSkill, on: boolean = SKILL_BALANCE_ENABLED): LearnableSkill {
  const t = on ? tweakOf(d) : null;
  if (!t) return d;
  let out = t.dmg ? scaleDmg(d, t.dmg) : d;
  if (t.sp !== undefined) out = { ...out, sp: t.sp };
  if (t.maxTargets !== undefined) out = { ...out, maxTargets: t.maxTargets };
  return out;
}
