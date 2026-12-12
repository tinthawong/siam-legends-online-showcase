// โมเดลล้วนของแถบสกิล (PC) / วงสกิล (มือถือ): ไม่มี DOM ไม่มี network — ตัดสินว่าแต่ละช่องใช้ได้ไหม และกดแล้วควรส่งหรือไม่
// รับ SkillDef[] เป็นพารามิเตอร์ (ไม่อ้าง SKILL_LIST) เพื่อให้กรองตามคลาสได้ภายหลังโดยไม่แตะแถบ
// หลักสำคัญ: server ปฏิเสธสกิลแบบเงียบ (SP ไม่พอ/คูลดาวน์/เป้าไม่มี ไม่ส่งอะไรกลับ) → ตรวจที่ client ก่อนส่ง
//   ถ้าไม่ผ่าน = ไม่ส่ง และไม่เริ่มวงคูลดาวน์ · วงคูลดาวน์เริ่มเมื่อ server ยืนยันว่าใช้แล้วเท่านั้น (onCast ← skill_hit ของเรา)
import type { SkillDef } from "../../../shared/skills";
import { ITEMS } from "../../../shared/items";
import { POTION_COOLDOWN_MS } from "../../../shared/constants";
import { asElement, type Element } from "../../../shared/elementConfig";

// ---------- เลย์เอาต์ / การแบ่งหน้า ----------
export const PC_SLOTS = 9;      // แถบ PC: 9 ช่อง (คีย์ 1–9) หน้าเดียวถ้าสกิล ≤ 9
export const WHEEL_SLOTS = 4;   // วงมือถือ: 4 ปุ่มสกิลต่อวง
export type BarLayout = "pc" | "wheel";
export const slotsPerPage = (l: BarLayout): number => (l === "pc" ? PC_SLOTS : WHEEL_SLOTS);

export const pageCount = (skillCount: number, perPage: number): number => Math.max(1, Math.ceil(Math.max(0, skillCount) / perPage));
/** ปุ่มสลับหน้า (▲▼) แสดงเมื่อสกิลเกินหนึ่งหน้า — ไม่เกิน = ซ่อน */
export const showPager = (skillCount: number, perPage: number): boolean => skillCount > perPage;
export const clampPage = (page: number, pages: number): number => Math.min(Math.max(0, Math.floor(Number.isFinite(page) ? page : 0)), Math.max(1, pages) - 1);
/** เปลี่ยนหน้าแบบวนรอบ: dir = +1 (ถัดไป) / -1 (ก่อนหน้า) · หน้าเดียว = อยู่หน้าเดิม */
export const turnPage = (page: number, pages: number, dir: 1 | -1): number => (pages <= 1 ? 0 : (((clampPage(page, pages) + dir) % pages) + pages) % pages);

// ---------- สถานะช่องสกิล ----------
export type SlotStatus = "ready" | "no_sp" | "cooldown" | "empty";
export interface BarState {
  sp: number;
  now: number;                          // ms (performance.now() ฝั่งเกม)
  readyAt: Readonly<Record<string, number>>;   // สกิล id → เวลาที่ใช้ได้อีกครั้ง (ตั้งโดย onCast เท่านั้น)
}
export interface SkillStatus { status: Exclude<SlotStatus, "empty">; cooldownLeftMs: number; spShort: number }

/** คูลดาวน์มาก่อน SP (ผู้เล่นเห็นเวลานับถอยหลัง) · ทั้งสองไม่ผ่านก็ยังเป็น cooldown แต่รายงาน spShort ไว้ด้วย */
export function skillStatus(sk: SkillDef, st: BarState): SkillStatus {
  const left = Math.max(0, (st.readyAt[sk.id] ?? 0) - st.now);
  const spShort = Math.max(0, sk.sp - st.sp);
  return { status: left > 0 ? "cooldown" : spShort > 0 ? "no_sp" : "ready", cooldownLeftMs: left, spShort };
}

export interface SlotView {
  slot: number;                 // ตำแหน่งในหน้า 0-based
  label: number | null;         // เลขที่แสดง/คีย์ลัด 1–9 (null = ช่องว่างของวง ที่ไม่ใช้เลข)
  skill: SkillDef | null;
  status: SlotStatus;
  cooldownLeftMs: number;
  cooldownFrac: number;         // 0–1 สำหรับวงคูลดาวน์ (เหลือ/ทั้งหมด)
  spShort: number;
  sp: number;                   // ค่า SP ที่ใช้ (ป้ายบนช่อง)
}

/** ช่องของหน้า page (ครบ perPage ช่องเสมอ ช่องที่ไม่มีสกิล = empty) */
export function pageSlots(skills: readonly SkillDef[], page: number, perPage: number, st: BarState): SlotView[] {
  const p = clampPage(page, pageCount(skills.length, perPage));
  return Array.from({ length: perPage }, (_, i) => {
    const sk = skills[p * perPage + i] ?? null;
    if (!sk) return { slot: i, label: i + 1, skill: null, status: "empty" as const, cooldownLeftMs: 0, cooldownFrac: 0, spShort: 0, sp: 0 };
    const s = skillStatus(sk, st);
    return { slot: i, label: i + 1, skill: sk, status: s.status, cooldownLeftMs: s.cooldownLeftMs, cooldownFrac: sk.cooldownMs > 0 ? Math.min(1, s.cooldownLeftMs / sk.cooldownMs) : 0, spShort: s.spShort, sp: sk.sp };
  });
}

// ---------- ลำดับสกิลที่ผู้เล่นจัดเอง (hotkey สกิล) ----------
/** เรียงตามลำดับที่ผู้เล่นบันทึกไว้: id ที่ยังมีอยู่ตามลำดับที่บันทึก มาก่อน · สกิลใหม่/ที่ไม่เคยจัดต่อท้ายตามลำดับเดิม */
export function applyOrder<T>(base: readonly T[], saved: readonly string[], idOf: (t: T) => string): T[] {
  const by = new Map(base.map((b) => [idOf(b), b] as const));
  const out: T[] = [];
  for (const id of saved) { const b = by.get(id); if (b) { out.push(b); by.delete(id); } }
  for (const b of base) if (by.has(idOf(b))) out.push(b);
  return out;
}
/** ย้ายสกิล id ไปตำแหน่ง to (0-based ทุกหน้า) โดยสลับกับสกิลที่อยู่ตรงนั้น · ไม่มี id/ตำแหน่งเดิม = ไม่เปลี่ยน */
export function swapTo(ids: readonly string[], id: string, to: number): string[] {
  const out = [...ids], from = out.indexOf(id);
  if (from < 0 || out.length === 0) return out;
  const t = Math.max(0, Math.min(out.length - 1, Math.floor(Number.isFinite(to) ? to : from)));
  [out[from], out[t]] = [out[t], out[from]];
  return out;
}

// ---------- กดใช้ ----------
export type UseResult = { send: true; id: string } | { send: false; reason: "empty" | "cooldown" | "no_sp" };
/** ตัดสินก่อนส่ง `{t:"skill"}`: ผ่าน = ส่ง · ไม่ผ่าน = ไม่ส่งและไม่เปลี่ยนสถานะใดเลย (ไม่เริ่มวงคูลดาวน์) */
export function tryUse(sk: SkillDef | null | undefined, st: BarState): UseResult {
  if (!sk) return { send: false, reason: "empty" };
  const s = skillStatus(sk, st);
  return s.status === "ready" ? { send: true, id: sk.id } : { send: false, reason: s.status };
}
/** server ยืนยันว่าเราใช้สกิลแล้ว (skill_hit ของเรา) → เริ่มคูลดาวน์ · คืนตารางใหม่ (ไม่แก้ของเดิม) */
export function onCast(readyAt: Readonly<Record<string, number>>, sk: SkillDef, now: number): Record<string, number> {
  return { ...readyAt, [sk.id]: now + sk.cooldownMs };
}

// ---------- คีย์ลัด ----------
/** คีย์ตัวเลข 1–9 → ช่อง 0-based · ใช้ e.code (Digit1/Numpad1) ก่อน เพราะแป้นไทยตัวเลขแถวบนให้ e.key เป็นอักษรไทย · ไม่ใช่เลข = null */
export function keySlot(code: string | undefined, key: string | undefined): number | null {
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(code ?? "");
  if (m) return Number(m[1]) - 1;
  return key && /^[1-9]$/.test(key) ? Number(key) - 1 : null;
}
/** สกิลที่คีย์นั้นชี้ในหน้าปัจจุบัน (ไม่มี = null) */
export function skillAtKey(skills: readonly SkillDef[], page: number, perPage: number, code: string | undefined, key: string | undefined): SkillDef | null {
  const slot = keySlot(code, key);
  if (slot === null || slot >= perPage) return null;
  return skills[clampPage(page, pageCount(skills.length, perPage)) * perPage + slot] ?? null;
}

// ---------- ธาตุบนช่อง ----------
/** ลูกแก้วธาตุ: ธาตุของสกิล > ธาตุอาวุธ > ไม่มี (ตรงกับ attackElement ฝั่ง server ยกเว้นยันต์เคลือบ ที่ผู้เล่นเห็นที่อื่น) */
export const slotElement = (sk: SkillDef | null, weaponElement: unknown): Element | null => (sk ? asElement(sk.element) ?? asElement(weaponElement) : null);

// ---------- ช่องยา (2 ช่อง ตายตัว) ----------
export const POTION_SOCKETS = [
  { item: "potion_red", gauge: "hp" },
  { item: "potion_sky", gauge: "sp" },
] as const;
export type PotionStatus = "ready" | "empty" | "full" | "cooldown";
export interface PotionState { count(item: string): number; hp: number; maxHp: number; sp: number; maxSp: number; now: number; readyAt: number; /** คูลดาวน์ยา SP แยกจากยาเลือด (ไม่ใส่ = ใช้ readyAt) */ readyAtSp?: number; dead?: boolean }
export interface PotionView { slot: number; item: string; name: string; count: number; status: PotionStatus; cooldownLeftMs: number; cooldownFrac: number }

function potionStatus(item: string, gauge: "hp" | "sp", st: PotionState): { status: PotionStatus; left: number } {
  const left = Math.max(0, (gauge === "sp" && st.readyAtSp !== undefined ? st.readyAtSp : st.readyAt) - st.now);
  if (st.count(item) < 1) return { status: "empty", left: 0 };
  if (left > 0) return { status: "cooldown", left };
  // server ไม่ให้กินตอนเต็ม (ปฏิเสธเงียบ) → ไม่ส่ง · ตายแล้วกินไม่ได้เช่นกัน
  const full = gauge === "hp" ? st.hp >= st.maxHp : st.sp >= st.maxSp;
  return { status: full || st.dead ? "full" : "ready", left: 0 };
}
export type PotionSockets = readonly { item: string; gauge: "hp" | "sp" }[];
/** socks = ยาที่ผู้เล่นตั้งเป็นปุ่มลัด (quickSlots) · ไม่ส่ง = ยาแดง/ยาฟ้าเดิม */
export function potionSlots(st: PotionState, socks: PotionSockets = POTION_SOCKETS): PotionView[] {
  return socks.map((s, i) => {
    const p = potionStatus(s.item, s.gauge, st);
    return { slot: i, item: s.item, name: ITEMS[s.item]?.name ?? s.item, count: st.count(s.item), status: p.status, cooldownLeftMs: p.left, cooldownFrac: Math.min(1, p.left / POTION_COOLDOWN_MS) };
  });
}
export type PotionUse = { send: true; item: string } | { send: false; reason: Exclude<PotionStatus, "ready"> };
export function tryUsePotion(slot: number, st: PotionState, socks: PotionSockets = POTION_SOCKETS): PotionUse {
  const s = socks[slot];
  if (!s) return { send: false, reason: "empty" };
  const p = potionStatus(s.item, s.gauge, st);
  return p.status === "ready" ? { send: true, item: s.item } : { send: false, reason: p.status };
}
/** ส่ง `{t:"use"}` แล้ว → กันกดซ้ำในหน้าต่างคูลดาวน์ของยา (เวลาเดียวกับ server) · คืนเวลาที่ใช้ได้อีกครั้ง */
export const potionSent = (now: number): number => now + POTION_COOLDOWN_MS;

// ---------- เป้าหมายของสกิล (ล็อกเป้าอัตโนมัติ) ----------
export interface TargetCand { id: string; dist: number; alive: boolean }
/** เป้าที่เลือกอยู่ (ยังอยู่และยังไม่ตาย) > มอนใกล้สุดภายในรัศมี · ไม่มี = null (ไม่ส่งสกิล) · ระยะเท่ากัน = ตัวแรกในรายการ */
export function pickSkillTarget(selectedId: string | null, cands: readonly TargetCand[], radius: number): string | null {
  if (selectedId && cands.some((c) => c.id === selectedId && c.alive)) return selectedId;
  let best: TargetCand | null = null;
  for (const c of cands) if (c.alive && c.dist <= radius && (!best || c.dist < best.dist)) best = c;
  return best?.id ?? null;
}
