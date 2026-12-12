// ทดสอบตรรกะปุ่ม Esc (client/src/ui/escapeKey.ts) — node tools/run_test_escape_key.mjs
import assert from "node:assert/strict";
import { escapeAction, isTyping } from "../client/src/ui/escapeKey";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const body = { tagName: "BODY" };
const E = (o: Partial<Parameters<typeof escapeAction>[0]> = {}) => escapeAction({ target: body, openIds: [], uiKitOpen: false, ...o });

assert.deepEqual(E(), { kind: "settings" });
pass("ไม่มีหน้าต่างเปิด → Esc เปิดตั้งค่า (เหมือนเดิม)");
assert.deepEqual(E({ openIds: ["bag"] }), { kind: "close", id: "bag" });
assert.deepEqual(E({ openIds: ["equip-panel", "stat-panel"] }), { kind: "close", id: "equip-panel" });
assert.deepEqual(E({ openIds: ["settings-panel"] }), { kind: "close", id: "settings-panel" });
pass("มีหน้าต่างเปิด → Esc ปิดหน้าต่างนั้น (ไม่เปิดตั้งค่าซ้อน) · ตั้งค่าที่เปิดอยู่ก็ปิดด้วย Esc");
for (const tagName of ["INPUT", "TEXTAREA", "SELECT", "input"]) {
  assert.deepEqual(E({ target: { tagName }, openIds: ["bag"] }), { kind: "none" });
  assert.deepEqual(E({ target: { tagName } }), { kind: "none" });
}
assert.deepEqual(E({ target: { tagName: "DIV", isContentEditable: true }, openIds: ["bag"] }), { kind: "none" });
assert.equal(isTyping(null), false); assert.equal(isTyping(body), false); assert.equal(isTyping({ tagName: "BUTTON" }), false);
pass("กำลังพิมพ์ (ช่องแชท/ข้อความ/เลือก/contenteditable) → Esc ไม่ทำอะไร ไม่ปิดหน้าต่าง ไม่เปิดตั้งค่า");
assert.deepEqual(E({ uiKitOpen: true, openIds: ["bag"] }), { kind: "none" }); assert.deepEqual(E({ uiKitOpen: true }), { kind: "none" });
pass("หน้าต่างแบบ uiKit (เช่น ตีบวก) เปิดอยู่ → ปล่อยให้มันปิดตัวเอง ไม่ซ้อน");
assert.deepEqual(E({ overlayOpen: true }), { kind: "none" }); assert.deepEqual(E({ overlayOpen: true, openIds: ["bag"] }), { kind: "none" });
pass("มี overlay ใหญ่ (ตลาด/ร้านทอง/จดหมาย/หอคอย) เปิดอยู่ → มันปิดตัวเอง ไม่เปิดตั้งค่าซ้อนข้างหลัง (ตรวจบั๊ก 2026-11-15)");
assert.deepEqual(E({ target: null }), { kind: "settings" });
pass("ไม่มี target (เหตุการณ์จากหน้าต่าง) ทำงานปกติ");
console.log(`\nผ่านทั้งหมด ${n} กลุ่ม`);
