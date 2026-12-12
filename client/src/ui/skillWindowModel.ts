// โมเดลล้วนของหน้าต่างสกิล (ไม่มี DOM ไม่มี network) — ร่างการเพิ่มระดับ (draft) → ยืนยัน/รีเซ็ต, ปุ่ม ±, ป้าย/สถานะ/จุดระดับ
// มีเทสต์ tools/test_skill_window.ts · ขั้น A: ข้อมูลสกิลมาจากผู้เรียก (หน้าพรีวิวใส่ข้อมูลจำลอง) · server ยังไม่มีระบบเรียนสกิล (งานขั้น B แยก)
// หลักการ: ฟังก์ชันทุกตัวไม่แก้ state เดิม คืนค่าใหม่ · ปุ่มที่ทำไม่ได้ = คืนสถานะเดิม (ไม่ throw)

import { ACTIVE_BEHAVIOR } from "../../../shared/skillEffects";

export type SkillKind = "active" | "passive" | "buff";

/** ผลของสกิลต่อระดับ: ค่าที่ระดับ L (L≥1) = base + perLevel × (L−1) · ระดับ 0 = ยังไม่มีผล */
export interface SkillEffect { label: string; base: number; perLevel: number; unit: string; prefix?: string; values?: number[] /* ค่าจริงต่อระดับ (มี = ใช้แทนสูตรเส้นตรง) */ }

export interface SkillView {
  id: string;
  slot: string;               // a1–a3 (ท่าต่อสู้) · p1–p3 (ติดตัว) · b1 (บัฟ)
  tier: number;               // ขั้น 1–3
  kind: SkillKind;
  name: string;
  short: string;              // คำอธิบายสั้น (ใต้การ์ด)
  desc: string;               // คำอธิบายเต็ม (แผงรายละเอียด)
  iconId: string;             // → skillIcons.ts (แมปเป็นภาพภายหลังได้โดยไม่แก้ตรรกะ)
  maxLevel: number;
  reqLevel: number;           // เลเวลตัวละครที่ต้องถึงจึงเรียนได้
  costPerLevel: number;       // แต้มต่อ 1 ระดับ
  sp?: number;
  cooldownSec?: number;
  durationSec?: number;
  effects: SkillEffect[];
  notes?: string[];           // เช่น "มึน 1 วินาที" "โจมตีรอบตัว"
  cls?: string;               // สายอาชีพ (muay / gun / mage / twinblade / all) — ไม่มี = ไม่กรอง
  range?: number;             // ระยะ (ช่อง)
  hits?: number;              // จำนวนครั้งต่อการใช้
  path?: string;              // ระบบสาย: สายของสกิล (แสดงเมื่อเลือกสายนี้เท่านั้น)
  requires?: { skill: string; level: number }[];   // ต้องมีท่าก่อนหน้าถึงระดับนี้ก่อนเรียน
  keystone?: boolean;         // พาสซีฟประจำสาย
}

export interface TierInfo { tier: number; reqLevel: number; label?: string /* ชื่อแท็บ (ไม่ใส่ = "ขั้น n") */ }

/** สถานะที่ "บันทึกแล้ว" (ของ server ภายหลัง) */
export interface SkillSnapshot { className: string; level: number; totalPoints: number; saved: Readonly<Record<string, number>> }

export interface SkillState { snap: SkillSnapshot; draft: Readonly<Record<string, number>> }

export const newState = (snap: SkillSnapshot): SkillState => ({ snap, draft: { ...snap.saved } });

export const savedLevel = (st: SkillState, id: string): number => st.snap.saved[id] ?? 0;
export const draftLevel = (st: SkillState, id: string): number => st.draft[id] ?? 0;
/** ระดับที่เพิ่มในร่าง (ยังไม่ยืนยัน) ≥ 0 */
export const addedLevels = (st: SkillState, id: string): number => Math.max(0, draftLevel(st, id) - savedLevel(st, id));

// ---------- แต้ม ----------
const costOf = (defs: readonly SkillView[], levels: Readonly<Record<string, number>>): number =>
  defs.reduce((s, d) => s + d.costPerLevel * Math.max(0, levels[d.id] ?? 0), 0);
/** แต้มที่ใช้แล้วตามที่บันทึก */
export const spentSaved = (defs: readonly SkillView[], st: SkillState): number => costOf(defs, st.snap.saved);
/** แต้มที่เหลือตามร่าง (ไม่ต่ำกว่า 0) */
export const pointsLeft = (defs: readonly SkillView[], st: SkillState): number => Math.max(0, st.snap.totalPoints - costOf(defs, st.draft));
/** แต้มที่ร่างใช้เพิ่มจากที่บันทึก */
export const pendingPoints = (defs: readonly SkillView[], st: SkillState): number =>
  defs.reduce((s, d) => s + d.costPerLevel * addedLevels(st, d.id), 0);
export const hasPending = (defs: readonly SkillView[], st: SkillState): boolean => defs.some((d) => draftLevel(st, d.id) !== savedLevel(st, d.id));

// ---------- ล็อก/ปุ่ม ± ----------
export const isLocked = (def: SkillView, charLevel: number): boolean => charLevel < def.reqLevel;
export type AddBlock = "ok" | "locked" | "max" | "no_points" | "prereq";
/** เงื่อนไขท่าก่อนหน้าครบไหม (ตามร่าง) */
export const prereqMet = (st: SkillState, def: SkillView): boolean => (def.requires ?? []).every((r) => draftLevel(st, r.skill) >= r.level);
/** ปุ่ม + กดได้ไหม: ล็อกเลเวลก่อน แล้วระดับสูงสุด แล้วแต้มไม่พอ */
export function addStatus(defs: readonly SkillView[], st: SkillState, def: SkillView): AddBlock {
  if (isLocked(def, st.snap.level)) return "locked";
  if (draftLevel(st, def.id) >= def.maxLevel) return "max";
  if (!prereqMet(st, def)) return "prereq";
  if (pointsLeft(defs, st) < def.costPerLevel) return "no_points";
  return "ok";
}
export const canAdd = (defs: readonly SkillView[], st: SkillState, def: SkillView): boolean => addStatus(defs, st, def) === "ok";
/** ปุ่ม − ลดได้เฉพาะที่เพิ่มในร่าง (ไม่ต่ำกว่าระดับที่บันทึก) */
export const canRemove = (st: SkillState, def: SkillView, defs: readonly SkillView[] = []): boolean =>
  addedLevels(st, def.id) > 0 && !defs.some((o) => draftLevel(st, o.id) > 0 && (o.requires ?? []).some((r) => r.skill === def.id && draftLevel(st, def.id) - 1 < r.level));   // ลดแล้วท่าที่พึ่งอยู่หลุดเงื่อนไข = ห้าม

export function add(defs: readonly SkillView[], st: SkillState, id: string): SkillState {
  const def = defs.find((d) => d.id === id);
  if (!def || !canAdd(defs, st, def)) return st;
  return { snap: st.snap, draft: { ...st.draft, [id]: draftLevel(st, id) + 1 } };
}
export function remove(defs: readonly SkillView[], st: SkillState, id: string): SkillState {
  const def = defs.find((d) => d.id === id);
  if (!def || !canRemove(st, def, defs)) return st;
  return { snap: st.snap, draft: { ...st.draft, [id]: draftLevel(st, id) - 1 } };
}
/** รีเซ็ต = กลับไปค่าที่บันทึกล่าสุด (ไม่ใช่ศูนย์) */
export const reset = (st: SkillState): SkillState => ({ snap: st.snap, draft: { ...st.snap.saved } });

export interface SkillChange { id: string; from: number; to: number }
/** รายการที่ร่างต่างจากที่บันทึก (ส่งให้ server ภายหลัง) */
export const changesOf = (defs: readonly SkillView[], st: SkillState): SkillChange[] =>
  defs.filter((d) => draftLevel(st, d.id) !== savedLevel(st, d.id)).map((d) => ({ id: d.id, from: savedLevel(st, d.id), to: draftLevel(st, d.id) }));
/** ยืนยันสำเร็จ: ที่บันทึก = ร่าง (เรียกหลังจุดต่อ server ตอบ ok เท่านั้น) */
export function applyConfirmed(st: SkillState): SkillState {
  const saved = { ...st.draft };
  return { snap: { ...st.snap, saved }, draft: { ...saved } };
}
/** ข้อมูลจริงเปลี่ยน (เลเวล/แต้ม/ที่บันทึก): ร่างที่ยังทำได้อยู่คงไว้ ที่เกินแต้ม/เลเวลที่ลดลงตัดทิ้ง ไม่ต่ำกว่าที่บันทึก */
export function rebase(defs: readonly SkillView[], st: SkillState, snap: SkillSnapshot): SkillState {
  const draft: Record<string, number> = { ...snap.saved };
  let left = snap.totalPoints - costOf(defs, snap.saved);
  for (const d of defs) {
    const want = Math.min(d.maxLevel, st.draft[d.id] ?? 0), have = snap.saved[d.id] ?? 0;
    for (let l = have; l < want && !isLocked(d, snap.level) && left >= d.costPerLevel; l++) { draft[d.id] = (draft[d.id] ?? 0) + 1; left -= d.costPerLevel; }
  }
  return { snap, draft };
}

// ---------- ป้าย/สถานะ/จุดระดับ ----------
export type CardState = "normal" | "selected" | "locked";
/** การ์ด/แผ่น: ล็อกชนะปกติ · เลือกอยู่ (ล็อกที่ถูกเลือกยังเป็น locked + selected = ดูรายละเอียดได้) */
export const cardState = (def: SkillView, st: SkillState, selectedId: string | null): { look: "normal" | "locked"; selected: boolean; state: CardState } => {
  const locked = isLocked(def, st.snap.level), selected = def.id === selectedId;
  return { look: locked ? "locked" : "normal", selected, state: locked ? "locked" : selected ? "selected" : "normal" };
};

export type TagKind = "learned" | "added" | "unlearned" | "locked";
export interface Tag { kind: TagKind; text: string }
/** ป้าย: ล็อก "ต้อง Lv.n" · มีเพิ่มในร่าง "เพิ่ม +n" · เรียนแล้ว · ยังไม่เรียน */
export function tagOf(def: SkillView, st: SkillState): Tag {
  if (isLocked(def, st.snap.level)) return { kind: "locked", text: `ต้อง Lv.${def.reqLevel}` };
  const added = addedLevels(st, def.id);
  if (added > 0) return { kind: "added", text: `เพิ่ม +${added}` };
  if (draftLevel(st, def.id) > 0) return { kind: "learned", text: "เรียนแล้ว" };
  return { kind: "unlearned", text: "ยังไม่เรียน" };
}

export type PipKind = "gold" | "green" | "empty";
/** จุดระดับ: ทอง=บันทึกแล้ว เขียว=รอยืนยัน ว่าง=ยังไม่ได้ */
export function pipsOf(def: SkillView, st: SkillState): PipKind[] {
  const saved = savedLevel(st, def.id), draft = draftLevel(st, def.id);
  return Array.from({ length: def.maxLevel }, (_, i) => (i < saved ? "gold" : i < draft ? "green" : "empty"));
}

// ---------- ขั้น (แท็บ) ----------
export type TabState = "active" | "inactive" | "locked";
export const tabState = (t: TierInfo, selectedTier: number, charLevel: number): TabState =>
  charLevel < t.reqLevel ? "locked" : t.tier === selectedTier ? "active" : "inactive";
export const tabLockText = (t: TierInfo): string => `Lv.${t.reqLevel}`;

// ---------- ค่าของสกิล ----------
export const valueAt = (e: SkillEffect, level: number): number => (level <= 0 ? 0 : e.values && e.values[level - 1] !== undefined ? e.values[level - 1] : e.base + e.perLevel * (level - 1));

// ---------- สายอาชีพ ----------
/** สกิลที่แสดงให้อาชีพ cls: undefined = ไม่กรอง (ระบบอาชีพปิด) · null = ยังไม่มีอาชีพ (แสดงเฉพาะสาย all) · มีค่า = สาย all + สายนั้น */
export const visibleDefs = (defs: readonly SkillView[], cls: string | null | undefined, path?: string | null): SkillView[] =>
  (cls === undefined ? [...defs] : defs.filter((d) => d.cls === undefined || d.cls === "all" || (cls !== null && d.cls === cls))).filter((d) => !d.path || d.path === path);   // สกิลสาย: เห็นเฉพาะสายที่เลือก
export const NO_CLASS_TEXT = "เลือกอาชีพที่เลเวล 10 เพื่อเรียนสกิล";
/** ข้อความหน้าต่างเมื่อไม่มีการ์ดให้แสดง: ยังไม่มีอาชีพ → ให้เลือกอาชีพ · ไม่มีสกิลเลย → ระบบยังไม่เปิด · มีสกิลแต่ขั้นนี้ว่าง */
export const emptyText = (defCount: number, cls: string | null | undefined): string =>
  cls === null ? NO_CLASS_TEXT : defCount === 0 ? "ระบบสกิลกำลังจะเปิดเร็ว ๆ นี้" : "ยังไม่มีสกิลในขั้นนี้";
const fmt = (n: number): string => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));
/** "ดาเมจ 170%" · ระดับ 0 = "—" */
export const effectText = (e: SkillEffect, level: number): string => (level <= 0 ? "—" : `${e.prefix ?? ""}${fmt(valueAt(e, level))}${e.unit}`);
export interface DetailRow { label: string; now: string; next: string | null }
/** แถวในแผงรายละเอียด: ค่าตอนนี้ (ตามร่าง) / ระดับถัดไป (เต็มแล้ว = null) */
export const detailRows = (def: SkillView, st: SkillState): DetailRow[] => {
  const lv = draftLevel(st, def.id);
  const bh = ACTIVE_BEHAVIOR[def.id];   // บอกว่าเปอร์เซ็นต์ดาเมจคิดจากค่าไหน: สกิลเวท = MATK (พลังเวท จาก INT) · สกิลกาย = ATK (STR; นักปืน/ฤๅษีใช้ค่าที่สูงกว่าของสายตัวเอง)
  const basis = !bh ? "" : bh.magic ? " (คิดจาก MATK)" : " (คิดจาก ATK)";
  return def.effects.map((e) => ({ label: basis && /^ดาเมจ/.test(e.label) ? e.label + basis : e.label, now: effectText(e, lv), next: lv >= def.maxLevel ? null : effectText(e, lv + 1) }));
};

// ---------- ข้อความสถานะ (แถบล่าง) ----------
export function statusText(defs: readonly SkillView[], st: SkillState): string {
  const n = pendingPoints(defs, st);
  if (n > 0) return `รอยืนยัน: ใช้แต้ม ${n}`;
  if (defs.length === 0) return "ระบบสกิลกำลังจะเปิดเร็ว ๆ นี้";
  if (pointsLeft(defs, st) <= 0) return "แต้มสกิลหมดแล้ว";
  return "เลือกสกิล แล้วกด + เพื่อเพิ่มระดับ";
}

/** เหตุผลที่ปุ่ม + ปิด (ไว้ขึ้น title/aria) */
export const addBlockText = (b: AddBlock, def: SkillView): string =>
  b === "locked" ? `ต้องถึง Lv.${def.reqLevel}` : b === "max" ? "ถึงระดับสูงสุดแล้ว" : b === "no_points" ? "แต้มสกิลหมดแล้ว" : b === "prereq" ? "ต้องเรียนท่าก่อนหน้าก่อน" : "เพิ่มระดับ";

// ---------- รีเซ็ตสกิลทั้งหมด (จ่ายเบี้ย · ตัดสินที่ server — ที่นี่แค่ตัดสินว่าปุ่มกดได้ไหมและข้อความ) ----------
const fmtN = (n: number) => Math.max(0, Math.floor(n)).toLocaleString("en-US");
export type ResetCheck = { ok: true } | { ok: false; reason: string };
/** ปุ่ม "รีเซ็ตสกิล" กดได้เมื่อ: มีสกิลที่บันทึกไว้ + เบี้ยพอ + ไม่ได้รอ server อยู่ · (ถ้ากำลังต่อสู้ server ปฏิเสธเอง IN_COMBAT) */
export function canReset(defs: readonly SkillView[], st: SkillState, money: number, cost: number, busy: boolean): ResetCheck {
  if (busy) return { ok: false, reason: "กำลังบันทึก รอสักครู่" };
  if (spentSaved(defs, st) <= 0) return { ok: false, reason: "ยังไม่ได้เรียนสกิลใด" };
  if (!(cost >= 0)) return { ok: false, reason: "ยังไม่ทราบราคา" };   // 0 = ครั้งแรกฟรี
  if (money < cost) return { ok: false, reason: `เบี้ยไม่พอ (ต้องมี ${fmtN(cost)} เบี้ย)` };
  return { ok: true };
}
export const resetLabel = (cost: number): string => (cost > 0 ? `รีเซ็ตสกิล (${fmtN(cost)} เบี้ย)` : "รีเซ็ตสกิล (ฟรีครั้งแรก)");
/** ข้อความในกล่องยืนยัน */
export function resetConfirmText(cost: number, spent: number): { title: string; lines: string[] } {
  return { title: "รีเซ็ตสกิลทั้งหมด?", lines: [cost > 0 ? `จ่าย ${fmtN(cost)} เบี้ย` : "ครั้งแรกฟรี (ครั้งต่อไปเสียเบี้ย)", `แต้มสกิลที่ใช้ไปทั้งหมด (${fmtN(spent)} แต้ม) จะคืนให้ และต้องเรียนใหม่`] };
}
/** server ตอบ ok: ไม่มีสกิลที่บันทึกแล้ว ร่างว่าง (ร่างเดิมไม่ถูกเรียนกลับเอง) */
export const afterReset = (st: SkillState): SkillState => ({ snap: { ...st.snap, saved: {} }, draft: {} });
