// คีย์ Space = แดช (ตรรกะล้วน มีเทสต์ tools/test_dash_key.ts)
// ?skillbtn=1 (ปุ่มสกิลชุดใหม่): แดชย้ายไป Shift และ Space เป็นโจมตี (กดค้างได้) — ค่าเริ่มต้นยังเป็นของเดิม
// ไม่ลั่นตอนพิมพ์/IME/กดค้าง/มีคีย์ประกอบ และไม่แย่งคีย์ของตัวควบคุมที่โฟกัสอยู่ (ปุ่ม ลิงก์ ช่องกรอก ฯลฯ ที่ใช้ Space เองอยู่แล้ว เช่นปุ่ม + ในหน้าค่าพลัง)
import { isTyping } from "./escapeKey";

export interface DashKeyEvent {
  code: string;
  repeat: boolean;
  isComposing: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  target: { tagName?: string; isContentEditable?: boolean; getAttribute?: (n: string) => string | null; hasAttribute?: (n: string) => boolean } | null;
}

const CONTROL_TAGS = new Set(["BUTTON", "A", "SUMMARY", "OPTION", "INPUT", "TEXTAREA", "SELECT"]);
const CONTROL_ROLES = new Set(["button", "checkbox", "switch", "tab", "slider", "menuitem", "option", "link", "textbox", "radio"]);

/** องค์ประกอบที่โฟกัสอยู่เป็นตัวควบคุมที่ใช้ Space เอง (หรือโฟกัสคีย์บอร์ดได้ด้วย tabindex) */
export function isFocusedControl(t: DashKeyEvent["target"]): boolean {
  if (!t) return false;
  if (isTyping(t) || CONTROL_TAGS.has(String(t.tagName).toUpperCase())) return true;
  if (CONTROL_ROLES.has(String(t.getAttribute?.("role") ?? ""))) return true;
  const ti = t.getAttribute?.("tabindex");
  return ti != null && ti !== "" && Number(ti) >= 0;
}

export const SHIFT_CODES: readonly string[] = ["ShiftLeft", "ShiftRight"];

/** true = แดช (ผู้เรียก preventDefault ด้วย) · false = ปล่อยคีย์ไปตามปกติ ห้าม preventDefault · codes = คีย์ที่นับว่าแดช (ค่าเริ่มต้น Space) */
export function shouldDash(e: DashKeyEvent, codes: readonly string[] = ["Space"]): boolean {
  if (!codes.includes(e.code) || e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return false;
  return !isFocusedControl(e.target);
}

/** Space = โจมตี (?skillbtn=1): เงื่อนไขเหมือนแดช แต่ "กดค้าง" ผ่าน (repeat) ได้ · ผู้เรียกเริ่ม/หยุดวนตีตาม keydown/keyup เอง */
export function shouldAttackKey(e: DashKeyEvent): boolean {
  if (e.code !== "Space" || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return false;
  return !isFocusedControl(e.target);
}
