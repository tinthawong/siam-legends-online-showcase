// กติการะบบอาชีพ (ฟังก์ชันล้วน ใช้ร่วม server / หน้าเลือกอาชีพ) ข้อมูลอยู่ shared/data/classes.json
// ไม่ถูก import จาก main chunk (main ใช้แค่ classConfig / classNames / classErrors)
import DATA from "./data/classes.json";
import { CLASS_IDS, CLASS_MIN_LEVEL, isPickableClass, type ClassId } from "./classConfig";
import type { ClassErrorCode, ShopErrorCode } from "./classErrors";

export interface ClassDef { name: string; teacher: string; weapon: string; text: { low: string; offer: string; own: string; other: string } }
export const CLASSES = DATA.classes as Record<ClassId, ClassDef>;
export const CLASS_KIT: readonly string[] = DATA.kit;
export const CLASS_SHOP = DATA.shop as { npc: string; maxLevel: number; text: string; items: { item: string; price: number }[] };

/** ชุดเริ่มต้นเต็มของอาชีพ: อาวุธประจำสาย + เสื้อ ผ้าคลุม รองเท้า T1 (4 ชิ้น · ไม่มีหมวก) */
export const kitOf = (cls: ClassId): string[] => [CLASSES[cls].weapon, ...CLASS_KIT];
/** ครูประจำสาย → อาชีพ (NPC อื่น = null) */
export const classOfTeacher = (npc: string): ClassId | null => CLASS_IDS.find((c) => CLASSES[c].teacher === npc) ?? null;
/** รหัส instance ของชุดเริ่มต้น: กำหนดได้จาก (ผู้เล่น, เวลาสร้างตัวละคร, ชิ้น) → เขียนซ้ำกี่ครั้งก็ไม่เกิดของซ้ำ (INSERT OR IGNORE)
 *  cAt = characters.created_at (ตัวละครหลายตัวในบัญชีเดียวใช้ userId ร่วมกัน · เดิมไม่มี cAt = รหัสชนกันข้ามตัวละคร ตรวจบั๊ก 2026-11-15) · 0/ไม่ส่ง = รหัสแบบเดิม */
export const kitInstanceId = (userId: string, item: string, cAt = 0): string => (cAt > 0 ? `cls:${userId}:${cAt}:${item}` : `cls:${userId}:${item}`);

export type ChoosePlan = { ok: true; cls: ClassId; items: string[] } | { ok: false; code: ClassErrorCode };

/** ตรวจก่อนเลือกอาชีพ (ลำดับ: สายถูก → ยังไม่มีอาชีพ → เลเวล → อยู่ใกล้ครู → กระเป๋า) */
export function planChoose(inp: {
  cls: unknown; have: ClassId | null; level: number; nearNpc: (npc: string) => boolean;
  /** เพดานจำนวนชนิดของในกระเป๋า (null = ไม่จำกัด · ตอนนี้เกมยังไม่มีเพดาน) และชนิดที่มีอยู่แล้ว */
  invLimit: number | null; haveKinds: Iterable<string>;
}): ChoosePlan {
  if (!isPickableClass(inp.cls)) return { ok: false, code: "BAD_CLASS" };
  if (inp.have !== null) return { ok: false, code: "ALREADY_HAS_CLASS" };
  if (!(inp.level >= CLASS_MIN_LEVEL)) return { ok: false, code: "LEVEL_TOO_LOW" };
  if (!inp.nearNpc(CLASSES[inp.cls].teacher)) return { ok: false, code: "TOO_FAR" };
  const items = kitOf(inp.cls);
  if (inp.invLimit !== null && new Set([...inp.haveKinds, ...items]).size > inp.invLimit) return { ok: false, code: "INV_FULL" };
  return { ok: true, cls: inp.cls, items };
}

export type ShopPlan = { ok: true; item: string; count: number; cost: number } | { ok: false; code: ShopErrorCode };

/** ตรวจก่อนซื้อชุด T1 ที่ร้าน: ชิ้นอยู่ในรายการ → ร้านถูกแห่ง/อยู่ใกล้ → เลเวล 1–maxLevel → เบี้ยพอ */
export function planShopBuy(inp: { npc: unknown; item: unknown; count: unknown; level: number; money: number; nearNpc: (npc: string) => boolean; maxCount: number }): ShopPlan {
  const n = typeof inp.count === "number" && Number.isInteger(inp.count) ? inp.count : NaN;
  if (typeof inp.npc !== "string" || typeof inp.item !== "string" || !(n >= 1 && n <= inp.maxCount)) return { ok: false, code: "BAD_REQUEST" };
  if (inp.npc !== CLASS_SHOP.npc) return { ok: false, code: "NOT_FOR_SALE" };
  const row = CLASS_SHOP.items.find((x) => x.item === inp.item);
  if (!row) return { ok: false, code: "NOT_FOR_SALE" };
  if (!inp.nearNpc(CLASS_SHOP.npc)) return { ok: false, code: "TOO_FAR" };
  if (!(inp.level >= 1 && inp.level <= CLASS_SHOP.maxLevel)) return { ok: false, code: "LEVEL_TOO_HIGH" };
  const cost = row.price * n;
  if (inp.money < cost) return { ok: false, code: "NOT_ENOUGH_MONEY" };
  return { ok: true, item: row.item, count: n, cost };
}

/** สถานะหน้าคุยกับครู: ยังไม่ถึงเลเวล / เลือกได้ / อาชีพนี้ตัวเอง / เลือกอาชีพอื่นไปแล้ว */
export type TeacherState = "low" | "offer" | "own" | "other";
export function teacherState(teacherClass: ClassId, have: ClassId | null, level: number): TeacherState {
  if (have === null) return level >= CLASS_MIN_LEVEL ? "offer" : "low";
  return have === teacherClass ? "own" : "other";
}
