// ทดสอบว่าปุ่มสกิล+แดชบนมือถือไม่ทับ HUD อื่น — node tools/run_test_dash_layout.mjs
// กรอบ (px) วัดจากหน้า client/index.html จริงด้วย Edge headless (มือถือ pointer: coarse) · แชท/กรอบซ้ายบนใช้ค่าที่วัดในเกมจริงจาก test_quest_track_slot.ts
import assert from "node:assert/strict";
import { chooseSlot, type Rect, type SlotEnv } from "../client/src/ui/questTrackSlot";
import { placeAll, wheelPlan, wheelWants, type Obstacle } from "../client/src/ui/skillLayout";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const inter = (a: Rect, b: Rect) => !(a[2] <= b[0] || a[0] >= b[2] || a[3] <= b[1] || a[1] >= b[3]);
const area = (a: Rect, b: Rect) => (Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * (Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

interface L { vw: number; vh: number; hud: Record<string, Rect>; joy: Rect[]; chat: Rect; stack: Rect[]; bar: { before: Rect; after: Rect; btns: Rect[] } }
const LAY: Record<string, L> = {
  "844x390": {
    vw: 844, vh: 390,
    hud: { minimap: [732, 12, 832, 112], exp: [0, 372, 844, 390], auto: [768, 204, 828, 264], attack: [746, 263, 832, 362] },
    joy: [[12, 251, 121, 364], [12, 127, 121, 240]],   // ตำแหน่งตาม CSS หน้า | ตำแหน่งที่วัดในเกมจริง
    chat: [131, 214, 511, 364],
    stack: [[18, 12, 238, 115], [10, 128, 258, 248], [267, 6, 577, 32]],
    bar: { before: [552, 304, 736, 360], after: [616, 240, 736, 360], btns: [[616, 240, 672, 296], [680, 240, 736, 296], [680, 304, 736, 360]] },
  },
  "390x844": {
    vw: 390, vh: 844,
    hud: { minimap: [278, 12, 378, 112], exp: [0, 826, 390, 844], auto: [314, 658, 374, 718], attack: [292, 717, 378, 816] },
    joy: [[12, 699, 121, 812], [12, 581, 121, 694]],
    chat: [8, 383, 382, 573],
    stack: [[18, 12, 258, 115], [10, 128, 268, 253], [61, 6, 329, 30]],
    bar: { before: [98, 758, 282, 814], after: [162, 694, 282, 814], btns: [[162, 694, 218, 750], [226, 694, 282, 750], [226, 758, 282, 814]] },
  },
};

for (const [k, l] of Object.entries(LAY)) {
  const others: [string, Rect][] = [...Object.entries(l.hud), ["chat", l.chat], ...l.joy.map((j, i): [string, Rect] => [`joy${i}`, j]), ...l.stack.map((s, i): [string, Rect] => [`stack${i}`, s])];
  for (const b of l.bar.btns) for (const [name, r] of others) assert.ok(!inter(b, r), `${k} ปุ่มสกิล/แดช ${JSON.stringify(b)} ทับ ${name} ${JSON.stringify(r)}`);
  for (const b of l.bar.btns) assert.ok(b[0] >= 0 && b[2] <= l.vw && b[1] >= 0 && b[3] <= l.vh);
  // ช่องว่างจากจอยถึงแถบ (ทั้งสองตำแหน่งจอย) ต้องเหลือ ≥ 8px
  for (const j of l.joy) assert.ok(l.bar.after[0] - j[2] >= 8 || l.bar.after[3] <= j[1] || l.bar.after[1] >= j[3], `${k} แถบชิดจอย`);
  assert.ok(l.bar.after[2] - l.bar.after[0] <= 120, `${k} แถบกว้างเกิน 2 ปุ่ม`);
}
pass("844×390 และ 390×844: ปุ่มสกิล 2 ปุ่ม + แดชไม่ทับมินิแมพ แถบ EXP AUTO ปุ่มโจมตี จอย (ทั้งสองตำแหน่ง) แชท กรอบซ้ายบน และอยู่ในจอ");
// ก่อนแก้: แถวเดียว 184px ซ้อนจอยตำแหน่งตามหน้า CSS ที่ 390×844
{ const l = LAY["390x844"], ov = area(l.bar.before, l.joy[0]); assert.ok(ov > 0, "ก่อนแก้ต้องทับ"); console.log(`   (ก่อนแก้: ทับจอย ${l.bar.before[2] - l.bar.before[0]}px กว้าง ซ้อน ${Math.min(l.bar.before[2], l.joy[0][2]) - l.bar.before[0]}×${Math.min(l.bar.before[3], l.joy[0][3]) - l.bar.before[1]} px)`); }
pass("แถวเดียวแบบเดิมที่ 390×844 ทับจอยจริง (ยืนยันว่าเทสต์จับปัญหาได้)");

// กล่องเควส: เลือกช่องด้วย chooseSlot จริง โดยรวมแถบสกิลเป็นสิ่งกีดขวาง (questAuto.ts เก็บ #skill-bar เป็น fixed)
const QUEST_FIXED: Record<string, Rect[]> = {
  "844x390": [[732, 12, 832, 112], [131, 214, 511, 364], [12, 127, 121, 240], [746, 263, 832, 362], [768, 204, 828, 264], [0, 372, 844, 390]],
  "390x844": [[278, 12, 378, 112], [8, 383, 382, 573], [12, 581, 121, 694], [292, 717, 378, 816], [314, 658, 374, 718], [0, 826, 390, 844]],
};
for (const k of Object.keys(LAY)) {
  const l = LAY[k];
  const env = (bar: Rect): SlotEnv => ({ vw: l.vw, vh: l.vh, stack: l.stack, fixed: [...QUEST_FIXED[k], bar], width: Math.min(l.vw * 0.6, 250), minH: 100, leftEdge: 12, desktopTop: null });
  for (const h of [60, 158, 366, 1000]) {
    const s = chooseSlot(env(l.bar.after)), box: Rect = [s.left, s.top, s.left + s.width, Math.min(s.top + h, s.maxBottom)];
    for (const o of [...l.stack, ...QUEST_FIXED[k], l.bar.after, ...l.bar.btns]) assert.ok(!inter(box, o), `${k} h=${h} กล่องเควส ${JSON.stringify(box)} ทับ ${JSON.stringify(o)}`);
    assert.ok(s.fits, `${k} กล่องเควสไม่มีที่พอ`);
    if (h === 158) console.log(`   ${k} กล่องเควส (สูง 158) = ${JSON.stringify(box)} โหมด ${s.mode}`);
  }
}
pass("กล่องเควสทุกความสูง: ไม่ทับแถบสกิล+แดชและ HUD อื่น มีที่พอ ทั้ง 2 ขนาด");
// ---- ?skillbtn=1: วงสกิลมือถือ (ฟังก์ชันล้วนเดียวกับที่เกมใช้) บนกรอบ HUD ชุดเดียวกับด้านบน ----
// กลุ่มด้านบนตรวจเลย์เอาต์แฟล็กปิดซึ่งไม่เปลี่ยน (ตั้งใจคงไว้) · กลุ่มนี้ตรวจแฟล็กเปิด: ทุกปุ่ม ≥ 44px ในจอ ไม่ทับ HUD/จอย/แชท/ปุ่มโจมตี และไม่ทับกันเอง
for (const [k, l] of Object.entries(LAY)) {
  const atk = l.hud.attack, D = atk[2] - atk[0], c = { cx: (atk[0] + atk[2]) / 2, cy: (atk[1] + atk[3]) / 2 };
  const rects: Rect[] = [...Object.values(l.hud).filter((r) => r !== atk), l.chat, ...l.joy, ...l.stack];
  const obs: Obstacle[] = [...rects.map((r): Obstacle => ({ kind: "rect", r })), { kind: "circle", cx: c.cx, cy: c.cy, r: D / 2 }];
  for (const pager of [false, true]) {
    const plan = wheelPlan({ ...c, D }, pager, false, obs, l.vw, l.vh);
    assert.ok(plan.every((p) => !p.failed), `${k} หาที่ว่างไม่ได้: ${JSON.stringify(plan.filter((p) => p.failed))}`);
    for (const p of plan) {
      assert.ok(p.size >= 44, `${k} ${p.id} เล็กกว่า 44`); assert.ok(p.cx - p.size / 2 >= 0 && p.cx + p.size / 2 <= l.vw && p.cy - p.size / 2 >= 0 && p.cy + p.size / 2 <= l.vh, `${k} ${p.id} ล้นจอ`);
      assert.ok(Math.hypot(p.cx - c.cx, p.cy - c.cy) >= p.size / 2 + D / 2, `${k} ${p.id} ทับปุ่มโจมตี`);
    }
    for (let i = 0; i < plan.length; i++) for (let j = i + 1; j < plan.length; j++) assert.ok(Math.hypot(plan[i].cx - plan[j].cx, plan[i].cy - plan[j].cy) >= (plan[i].size + plan[j].size) / 2, `${k} ${plan[i].id} ทับ ${plan[j].id}`);
  }
}
pass("แฟล็ก ?skillbtn=1: วงสกิลมือถือ (มี/ไม่มีปุ่มสลับหน้า) ที่ 844×390 และ 390×844 ไม่ชนและขนาด ≥ 44px");
// สูตรตามสเปก (D ใหญ่พอที่วงโค้งไม่ต้องขยายเพื่อกันปุ่มชนกัน: ที่ D เล็ก R ถูกขยายให้ปุ่มห่าง ≥ 3px — ดู wheelRadius)
{ const D = 200, w = wheelWants({ cx: 600, cy: 700, D }, false), R = 0.98 * D, s0 = w[0], s3 = w[3];
  assert.ok(Math.abs(s0.cx - (600 - R)) < 1e-6 && Math.abs(s0.cy - 700) < 1e-6, "0°");
  assert.ok(Math.abs(s3.cx - (600 + R * 0.30901699)) < 1e-3 && Math.abs(s3.cy - (700 - R * 0.95105652)) < 1e-3, "108°");
  assert.ok(Math.abs(w[0].size - 88) < 1e-9, "สกิล 0.44D");
  assert.ok(Math.abs(w[4].size - 82) < 1e-9 && Math.abs(w[4].cx - (600 - 310)) < 1e-9 && Math.abs(w[4].cy - (700 + 104)) < 1e-9, "dash 0.41D ที่ (−1.55D,+0.52D)");
  assert.ok(Math.abs(w[6].cx - (600 - 48)) < 1e-9 && Math.abs(w[6].cy - (700 - 304)) < 1e-9 && Math.abs(w[6].size - 82) < 1e-9, "potion 0.41D ที่ (−0.24D,−1.52D)"); }
pass("สูตรวงสกิล: R=0.98D มุม 0/36/72/108° ขนาด 0.44D · แดช 0.41D (−1.55D,+0.52D · AUTO เหนือแดช) · ยา 0.41D (−0.24D,−1.52D)");

console.log(`ผ่านทั้งหมด ${n} กลุ่ม`);
