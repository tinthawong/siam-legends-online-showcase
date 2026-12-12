// ทดสอบตำแหน่งแผงติดตามเควส (client/src/ui/questTrackSlot.ts) ด้วยกรอบ HUD ที่วัดจากเกมจริงบน 4 ขนาดจอ — node tools/run_test_quest_track_slot.mjs
import assert from "node:assert/strict";
import { chooseSlot, type Rect, type SlotEnv } from "../client/src/ui/questTrackSlot";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const inter = (a: Rect, b: Rect) => !(a[2] <= b[0] || a[0] >= b[2] || a[3] <= b[1] || a[1] >= b[3]);
// กรอบที่วัดจริง (px): stack = ของที่อยู่ซ้ายบน (การ์ด เมนู มินิแมพ แถบสถานะ) · fixed = แชท จอย AUTO โจมตี EXP ของฝั่งขวา
const LAYOUTS: Record<string, { vw: number; vh: number; stack: Rect[]; fixed: Rect[]; touch: boolean }> = {"1917x910_right_n1": {"vw": 1917, "vh": 910, "stack": [[18, 12, 358, 136], [803, 6, 1114, 32]], "fixed": [[1755, 12, 1905, 162], [1298, 30, 1735, 342], [242, 680, 622, 880], [1841, 636, 1901, 696], [0, 888, 1917, 910]], "touch": false}, "1366x768_right_n1": {"vw": 1366, "vh": 768, "stack": [[18, 12, 358, 136], [528, 6, 838, 32]], "fixed": [[1204, 12, 1354, 162], [790, 30, 1184, 311], [237, 538, 617, 738], [1290, 495, 1350, 555], [0, 746, 1366, 768]], "touch": false}, "844x390_right_n1": {"vw": 844, "vh": 390, "stack": [[18, 12, 238, 115], [10, 128, 258, 248], [267, 6, 577, 32]], "fixed": [[732, 12, 832, 112], [131, 214, 511, 364], [12, 127, 121, 240], [746, 263, 832, 362], [768, 204, 828, 264], [0, 372, 844, 390]], "touch": true}, "390x844_right_n1": {"vw": 390, "vh": 844, "stack": [[18, 12, 258, 115], [10, 128, 268, 253], [61, 6, 329, 30]], "fixed": [[278, 12, 378, 112], [8, 383, 382, 573], [12, 581, 121, 694], [292, 717, 378, 816], [314, 658, 374, 718], [0, 826, 390, 844]], "touch": true}, "1917x910_left_n1": {"vw": 1917, "vh": 910, "stack": [[18, 12, 358, 136], [12, 178, 162, 328], [803, 6, 1114, 32]], "fixed": [[1472, 30, 1909, 342], [242, 680, 622, 880], [1841, 636, 1901, 696], [0, 888, 1917, 910]], "touch": false}, "844x390_left_n1": {"vw": 844, "vh": 390, "stack": [[18, 12, 238, 115], [10, 128, 258, 248], [267, 6, 577, 32]], "fixed": [[732, 12, 832, 112], [131, 214, 511, 364], [12, 127, 121, 240], [746, 263, 832, 362], [768, 204, 828, 264], [0, 372, 844, 390]], "touch": true}};
const envOf = (k: string): SlotEnv => {
  const L = LAYOUTS[k], desktop = !(L.vw <= 560 || L.vh <= 450);
  return { vw: L.vw, vh: L.vh, stack: L.stack, fixed: L.fixed, width: Math.min(L.vw * 0.6, 250), minH: 100, leftEdge: 12, desktopTop: desktop ? Math.round(L.vh * 0.33) : null };
};
const boxOf = (k: string, h: number): Rect => { const s = chooseSlot(envOf(k)); return [s.left, s.top, s.left + s.width, Math.min(s.top + h, s.maxBottom)]; };

for (const k of Object.keys(LAYOUTS)) {
  const L = LAYOUTS[k], s = chooseSlot(envOf(k));
  for (const h of [60, 158, 366, 1000]) {     // เควสน้อย/ปานกลาง/มาก/ล้นจอ (ส่วนเกินเลื่อนในแผง)
    const b = boxOf(k, h);
    for (const o of [...L.stack, ...L.fixed]) assert.ok(!inter(b, o), `${k} h=${h} ทับ ${JSON.stringify(o)} กล่อง ${JSON.stringify(b)}`);
    assert.ok(b[0] >= 0 && b[2] <= L.vw && b[3] <= L.vh && b[1] >= 0, `${k} นอกจอ ${JSON.stringify(b)}`);
  }
  assert.ok(s.fits, `${k} ไม่มีที่พอ`);
}
pass("ทุกจอ (1917×910, 1366×768, 844×390, 390×844; มินิแมพซ้าย/ขวา): กล่องทุกความสูงไม่ทับการ์ด เมนู มินิแมพ แชท จอย AUTO โจมตี EXP ไม่ล้นจอ");
assert.equal(chooseSlot(envOf("1917x910_right_n1")).mode, "column"); assert.equal(chooseSlot(envOf("390x844_right_n1")).mode, "column");
assert.equal(chooseSlot(envOf("844x390_right_n1")).mode, "band");
pass("จอเตี้ย 844×390: ซ้ายไม่เหลือที่ → ย้ายไปแถบบนขวาของการ์ด · จอคอม/มือถือแนวตั้ง: คอลัมน์ซ้าย");
{
  const s = chooseSlot(envOf("390x844_right_n1")), card = LAYOUTS["390x844_right_n1"].stack[0];
  assert.ok(s.top >= card[3], "มือถือแนวตั้ง: ต้องอยู่ใต้การ์ดตัวละคร (บั๊กเดิม: y=8 ทับการ์ด)");
  const menu = LAYOUTS["390x844_right_n1"].stack.find((r) => r[0] < 20 && r[1] > 100)!;
  assert.ok(s.top >= menu[3], "มือถือแนวตั้ง: ต้องอยู่ใต้เมนูเหรียญ");
}
pass("มือถือแนวตั้ง: ใต้การ์ดและเมนูเหรียญ (ไม่ทับเหมือนบั๊กเดิมที่ y=8)");
{
  const e = envOf("1917x910_right_n1"); const s = chooseSlot(e);
  assert.equal(s.top, e.desktopTop, "จอคอม: เริ่มที่ราว 1/3 ของจอตามเดิม");
  const c = LAYOUTS["1366x768_right_n1"]; const s2 = chooseSlot(envOf("1366x768_right_n1"));
  assert.ok(s2.maxBottom <= c.fixed.filter((r) => r[0] < 262 && r[2] > 12).reduce((m, r) => Math.min(m, r[1]), 9999) - 8 + 0.01, "หยุดเหนือแชท");
}
pass("จอคอม: เริ่มราว 1/3 ของจอเหมือนเดิม และหยุดเหนือแชท");
{
  // ไม่มีที่ว่างเลย (จอจิ๋ว + ของเต็ม): ต้องคืนค่าที่ใช้ได้ ไม่ throw และไม่ NaN
  const e: SlotEnv = { vw: 300, vh: 200, stack: [[0, 0, 300, 120]], fixed: [[0, 130, 300, 200]], width: 180, minH: 100, leftEdge: 12, desktopTop: null };
  const s = chooseSlot(e);
  assert.ok(Number.isFinite(s.left) && Number.isFinite(s.top) && Number.isFinite(s.maxBottom) && s.width > 0);
  assert.equal(s.fits, false);
}
pass("ไม่มีที่ว่างพอ: คืนค่าที่คำนวณได้ (fits=false) ไม่ล้ม");
console.log(`
ผ่านทั้งหมด ${n} กลุ่ม`);
