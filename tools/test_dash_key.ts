// ทดสอบคีย์ Space = แดช (ค่าเริ่มต้น) และ ?skillbtn=1: Shift = แดช · Space = โจมตี (client/src/ui/dashKey.ts) — node tools/run_test_dash_key.mjs
import assert from "node:assert/strict";
import { SHIFT_CODES, shouldAttackKey, shouldDash, type DashKeyEvent } from "../client/src/ui/dashKey";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const el = (tagName: string, attrs: Record<string, string> = {}, isContentEditable = false) => ({ tagName, isContentEditable, getAttribute: (k: string) => attrs[k] ?? null, hasAttribute: (k: string) => k in attrs });
const E = (o: Partial<DashKeyEvent> = {}): DashKeyEvent => ({ code: "Space", repeat: false, isComposing: false, altKey: false, ctrlKey: false, metaKey: false, target: el("BODY"), ...o });

assert.equal(shouldDash(E()), true); assert.equal(shouldDash(E({ target: el("CANVAS") })), true); assert.equal(shouldDash(E({ target: null })), true);
pass("โฟกัสอยู่ที่ฉากเกม/body → Space แดช");
for (const t of ["INPUT", "TEXTAREA", "SELECT"]) assert.equal(shouldDash(E({ target: el(t) })), false, t);
assert.equal(shouldDash(E({ target: el("DIV", {}, true) })), false);
pass("พิมพ์อยู่ (INPUT/TEXTAREA/SELECT/contenteditable เช่นช่องแชท) → ไม่แดช");
for (const t of ["BUTTON", "A", "SUMMARY"]) assert.equal(shouldDash(E({ target: el(t) })), false, t);
pass("โฟกัสอยู่ที่ปุ่ม/ลิงก์ → ไม่แดช (ให้ Space ทำงานของปุ่มนั้นอย่างเดียว)");
// ปุ่ม + ในหน้าค่าพลัง: องค์ประกอบที่ฟัง Space เองแต่ไม่ใช่ <button> (role/tabindex)
assert.equal(shouldDash(E({ target: el("DIV", { role: "button", tabindex: "0" }) })), false);
assert.equal(shouldDash(E({ target: el("SPAN", { tabindex: "0" }) })), false);
assert.equal(shouldDash(E({ target: el("DIV", { role: "slider" }) })), false);
assert.equal(shouldDash(E({ target: el("DIV", { tabindex: "-1" }) })), true);
pass("ปุ่มเพิ่มแต้มค่าพลัง (role=button / tabindex≥0) → ไม่แดช · tabindex=-1 (โฟกัสด้วยโค้ดเท่านั้น) ยังแดช");
for (const o of [{ code: "Enter" }, { code: "KeyA" }, { repeat: true }, { isComposing: true }, { altKey: true }, { ctrlKey: true }, { metaKey: true }] as Partial<DashKeyEvent>[]) assert.equal(shouldDash(E(o)), false, JSON.stringify(o));
pass("คีย์อื่น / กดค้าง / IME / Alt / Ctrl / Meta → ไม่แดช");

// ---- ?skillbtn=1: แดชย้ายไป Shift, Space เป็นโจมตี (ค่าเริ่มต้นกลุ่ม 1–5 ด้านบนไม่เปลี่ยน เพราะแฟล็กปิดต้องทำงานเหมือนเดิม) ----
const S = (o: Partial<DashKeyEvent> = {}) => E({ code: "ShiftLeft", ...o });
assert.equal(shouldDash(S(), SHIFT_CODES), true); assert.equal(shouldDash(S({ code: "ShiftRight" }), SHIFT_CODES), true);
pass("แฟล็กเปิด: Shift ซ้าย/ขวา → แดช");
assert.equal(shouldDash(E(), SHIFT_CODES), false);
assert.equal(shouldDash(S(), undefined), false);
pass("แฟล็กเปิด: Space ไม่แดชแล้ว · แฟล็กปิด: Shift ไม่แดช (เหตุผล: Space ย้ายไปโจมตี ไม่ให้ทำสองอย่างพร้อมกัน)");
for (const o of [{ repeat: true }, { isComposing: true }, { altKey: true }, { ctrlKey: true }, { metaKey: true }, { target: el("INPUT") }, { target: el("BUTTON") }, { target: el("DIV", { tabindex: "0" }) }] as Partial<DashKeyEvent>[]) assert.equal(shouldDash(S(o), SHIFT_CODES), false, JSON.stringify(o));
pass("แฟล็กเปิด: Shift ถูกกรองเหมือน Space เดิม (กดค้าง/IME/Alt/Ctrl/Meta/พิมพ์/โฟกัสปุ่มหรือ tabindex≥0 → ไม่แดช)");
assert.equal(shouldAttackKey(E()), true); assert.equal(shouldAttackKey(E({ target: el("CANVAS") })), true); assert.equal(shouldAttackKey(E({ target: null })), true);
assert.equal(shouldAttackKey(E({ repeat: true })), true);
pass("Space → โจมตี (โฟกัสที่ฉาก/body) และ repeat ผ่าน (กดค้างได้ — ตัวเรียกเริ่มวนตีเองครั้งเดียวต่อการกด)");
for (const o of [{ code: "Enter" }, { code: "ShiftLeft" }, { code: "KeyA" }, { isComposing: true }, { altKey: true }, { ctrlKey: true }, { metaKey: true }, { target: el("INPUT") }, { target: el("TEXTAREA") }, { target: el("DIV", {}, true) }, { target: el("BUTTON") }, { target: el("DIV", { role: "button" }) }] as Partial<DashKeyEvent>[]) assert.equal(shouldAttackKey(E(o)), false, JSON.stringify(o));
pass("Space โจมตีไม่ลั่นเมื่อ: คีย์อื่น/IME/Alt/Ctrl/Meta/พิมพ์ในช่อง/โฟกัสอยู่ที่ปุ่ม");
console.log(`ผ่านทั้งหมด ${n} กลุ่ม`);
