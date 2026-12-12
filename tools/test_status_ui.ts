// เทสต์ฝั่ง client ของระบบสถานะ (ขั้น B2) ส่วนที่ไม่ต้องใช้เบราว์เซอร์: โมเดลแสดงผล (StatusBook) · ตัววางกล่องบัฟไม่ทับ HUD (placeStatusBox) · flag ?status=1
// รัน: node tools/run_test_status_ui.mjs  (ส่วน DOM/Phaser จริงอยู่ tools/browser_test_status.mjs)
import { StatusBook, chipText, labelOf, isDebuff, DEBUFF_NAME } from "../client/src/ui/statusUiModel";
import { placeStatusBox, type Rect } from "../client/src/ui/statusSlot";
import { statusEnabled } from "../client/src/ui/statusFlag";
import { LEARNABLE } from "../shared/skillData";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const T = 10_000;

group("flag ?status=1");
ok(statusEnabled("?status=1") && statusEnabled("?a=1&status=1"), "?status=1 เปิด");
ok(statusEnabled("") && statusEnabled("?status=true") && statusEnabled("?status") && statusEnabled("?class=1"), "รอบ 2: ไม่ใส่/ค่าอื่น = เปิด");
ok(!statusEnabled("?status=0") && !statusEnabled("?a=1&status=0"), "?status=0 = ปิด (กู้เร็ว)");
ok(typeof statusEnabled(undefined as unknown as string) === "boolean", "ค่าแปลกไม่ throw");

group("ชื่อ/ชนิด");
ok(labelOf("stun") === "มึน" && labelOf("slow") === "ช้า" && labelOf("poison") === "พิษ" && labelOf("armor_break") === "เกราะแตก", "ชื่อดีบัฟ");
ok(LEARNABLE.filter((d) => d.kind === "buff").every((d) => labelOf(d.id, d.name) === d.name), "ชื่อบัฟมากับข้อความ server (nm) ใช้ได้ครบทั้ง 4");
ok(labelOf("unknown") === "บัฟ" && labelOf("unknown", "") === "บัฟ" && labelOf("stun", "ชื่ออื่น") === "มึน", "ไม่รู้จัก/ไม่มีชื่อ = \"บัฟ\" · ดีบัฟพื้นฐานใช้ชื่อของ client เอง ไม่เชื่อ nm");
ok(isDebuff("stun") && isDebuff("armor_break") && !isDebuff("muay_v1_b1") && Object.keys(DEBUFF_NAME).every(isDebuff), "แยกดีบัฟ/บัฟ");

group("StatusBook: รับ/นับถอยหลัง/หมดอายุ");
{
  const b = new StatusBook();
  b.set("m1", [{ k: "stun", ms: 2000 }, { k: "muay_v1_b1", ms: 15000, nm: "ปลุกลมปราณ" }, { k: "poison", ms: 4000, n: 3 }], T);
  let c = b.chips("m1", T);
  ok(c.map((x) => x.k).join() === "stun,poison,muay_v1_b1", "ดีบัฟก่อนบัฟ · ในกลุ่มเวลาเหลือน้อย→มาก", c.map((x) => x.k));
  ok(c[0].sec === 2 && c[1].sec === 4 && c[2].sec === 15 && c[1].n === 3, "วินาทีปัดขึ้น · จำนวนชั้น");
  ok(c[2].label === "ปลุกลมปราณ" && c[0].label === "มึน", "ชื่อบัฟจาก nm ที่ server ส่ง", c.map((x) => x.label));
  const o = new StatusBook(); o.set("x", [{ k: "muay_v1_b1", ms: 3000 }, { k: "slow", ms: 10_000 }], T);
  ok(o.chips("x", T).map((x) => x.k).join() === "slow,muay_v1_b1", "ดีบัฟมาก่อนบัฟเสมอ แม้บัฟเหลือเวลาน้อยกว่า", o.chips("x", T).map((x) => x.k));
  c = b.chips("m1", T + 1500);
  ok(c.find((x) => x.k === "stun")!.sec === 1 && c.find((x) => x.k === "muay_v1_b1")!.sec === 14, "ผ่านไป 1.5 วิ: 2→1, 15→14 (ปัดขึ้น)");
  c = b.chips("m1", T + 2000);
  ok(!c.some((x) => x.k === "stun") && c.length === 2, "มึนหมดตรงเวลา → ถูกตัด");
  ok(b.chips("m1", T + 99_999).length === 0 && !b.has("m1"), "ทุกอย่างหมด → entity ถูกลบ");
  ok(b.chips("zzz", T).length === 0, "ไม่มี = ว่าง");
}
group("StatusBook: เปลี่ยนรายการ/แถบ/ข้อมูลเสีย");
{
  const b = new StatusBook();
  b.set("p", [{ k: "muay_v1_b1", ms: 10_000 }], T);
  ok(Math.abs(b.chips("p", T + 5000)[0].frac - 0.5) < 1e-9, "แถบ = เวลาเหลือ ÷ เวลาเต็ม (ครึ่ง)");
  b.set("p", [{ k: "muay_v1_b1", ms: 10_000 }], T + 5000);   // ต่อเวลา: server ส่ง 10 วินาทีอีกครั้ง
  const f = b.chips("p", T + 5000)[0];
  ok(f.frac === 1 && f.sec === 10, "ต่อเวลาแล้วแถบเต็มอีกรอบ");
  b.set("p", [{ k: "muay_v1_b1", ms: 20_000 }], T + 6000);
  ok(b.chips("p", T + 6000)[0].frac === 1, "ระยะเวลาเต็มใหม่ยาวกว่า → ใช้ค่าใหม่เป็นฐาน (ไม่เกิน 100%)");
  b.set("p", [], T); ok(!b.has("p"), "รายการว่าง = ล้าง");
  b.set("q", undefined, T); ok(!b.has("q"), "undefined = ล้าง");
  const junk = [{ k: 5 }, { k: "stun", ms: -1 }, { k: "stun", ms: 0 }, { k: "stun", ms: "x" }, null, undefined, { ms: 5 }, "str", 7, { k: "ok", ms: 1000 }] as never;
  b.set("j", junk, T);
  ok(b.chips("j", T).length === 1 && b.chips("j", T)[0].k === "ok", "ข้อมูลเสียถูกเมิน เหลือที่ถูกต้อง", b.chips("j", T));
  b.set("a", [{ k: "stun", ms: 1000 }], T); b.set("b", [{ k: "slow", ms: 1000 }], T);
  ok(b.ids().sort().join() === "a,b,j", "ids");
  b.drop("a"); ok(!b.has("a") && b.has("b"), "drop");
  b.clear(); ok(b.ids().length === 0, "clear");
  ok(chipText({ k: "poison", label: "พิษ", debuff: true, sec: 5, frac: 1, n: 3 }) === "พิษ ×3 5" && chipText({ k: "stun", label: "มึน", debuff: true, sec: 2, frac: 1, n: 1 }) === "มึน 2" && chipText({ k: "stun", label: "มึน", debuff: true, sec: 2, frac: 1, n: 1 }, true) === "มึน", "ข้อความชิป");
}

group("placeStatusBox: ไม่ทับสิ่งกีดขวาง");
{
  const ov = (a: Rect, b: Rect) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const boxOf = (p: { left: number; top: number }, w: number, h: number): Rect => [p.left, p.top, p.left + w, p.top + h];
  const none = placeStatusBox({ vw: 1000, vh: 700, w: 300, h: 26, obstacles: [] });
  ok(none.spot === "bottom" && none.overlap === 0 && none.left === 350 && none.top === 700 - 12 - 26, "ไม่มีสิ่งกีดขวาง = กลางล่าง ชิดขอบ 12px", none);
  const blockedBottom: Rect[] = [[0, 640, 1000, 700]];   // แถบล่างเต็มความกว้าง
  const up = placeStatusBox({ vw: 1000, vh: 700, w: 300, h: 26, obstacles: blockedBottom });
  ok(up.overlap === 0 && up.spot === "bottom" && up.top + 26 + 4 <= 640, "ล่างถูกกิน → ขยับขึ้นเหนือสิ่งกีดขวาง", up);
  const wall: Rect[] = [[0, 400, 1000, 700], [0, 0, 1000, 60]];   // ล่างและบนถูกกินกว้างสุด
  const mid = placeStatusBox({ vw: 1000, vh: 700, w: 300, h: 26, obstacles: wall });
  ok(mid.overlap === 0 && boxOf(mid, 300, 26)[1] >= 60 && boxOf(mid, 300, 26)[3] <= 400, "ล่าง/บนปิด → หาช่องว่างตรงกลาง", mid);
  // สี่จุดยึด (ล่าง/บน/ซ้าย/ขวา) ถูกกินหมด แต่มีช่องว่างลับที่มุมล่างซ้าย → ต้องหาเจอ (pocket)
  const ringed: Rect[] = [[0, 0, 1000, 60], [0, 640, 1000, 700], [300, 60, 700, 640]];   // ซ้าย/ขวามีที่ว่างแต่กลางจอถูกบล็อก
  const hole = placeStatusBox({ vw: 1000, vh: 700, w: 200, h: 100, obstacles: ringed });
  ok(hole.overlap === 0 && hole.spot !== "none", "จุดยึดกลางถูกบล็อก แต่มีช่องว่างข้างจอ → หาเจอโดยไม่ทับ", hole);
  const only: Rect[] = [[0, 0, 1000, 330], [0, 420, 1000, 700], [0, 330, 380, 420]];   // เหลือช่องแคบฝั่งขวาแถวกลางพอดี
  const tight = placeStatusBox({ vw: 1000, vh: 700, w: 300, h: 60, obstacles: only });
  ok(tight.overlap === 0 && tight.left >= 380 && tight.top >= 330 && tight.top + 60 <= 420, "ช่องว่างเหลือที่เดียว (ขวากลาง) → ไปวางตรงนั้น", tight);
  const all: Rect[] = [[0, 0, 1000, 700]];
  const stuck = placeStatusBox({ vw: 1000, vh: 700, w: 300, h: 26, obstacles: all });
  ok(stuck.overlap > 0 && stuck.left >= 0 && stuck.top >= 0, "ไม่มีที่ว่างเลย = เลือกที่ทับน้อยสุด (ยังอยู่ในจอ)", stuck);
  const wide = placeStatusBox({ vw: 390, vh: 844, w: 900, h: 60, obstacles: [] });
  ok(wide.left >= 0 && wide.left + Math.min(900, 390 - 24) <= 390, "กล่องกว้างเกินจอ ถูกบีบให้อยู่ในจอ", wide);
  // สุ่มเลย์เอาต์: ผลต้องอยู่ในจอ · overlap ที่รายงานต้องตรงกับที่คำนวณจริง · ถ้ารายงาน 0 ต้องไม่ทับจริง
  let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let bad = 0, free = 0, N = 400;
  for (let i = 0; i < N; i++) {
    const vw = 320 + Math.floor(rnd() * 1600), vh = 300 + Math.floor(rnd() * 700), w = 80 + Math.floor(rnd() * 300), h = 24 + Math.floor(rnd() * 60);
    const obs: Rect[] = Array.from({ length: Math.floor(rnd() * 8) }, () => { const x = rnd() * vw, y = rnd() * vh; return [x, y, x + 30 + rnd() * 250, y + 20 + rnd() * 200] as Rect; });
    const p = placeStatusBox({ vw, vh, w, h, obstacles: obs });
    const ww = Math.min(w, vw - 24), b = boxOf(p, ww, h), real = obs.reduce((a, r) => a + ov([b[0] - 4, b[1] - 4, b[2] + 4, b[3] + 4], r), 0);
    const inside = b[0] >= 0 && b[1] >= 0 && b[2] <= vw && b[3] <= vh;
    if (!inside && p.spot !== "none") bad++;
    if (Math.abs(real - p.overlap) > 1e-6) bad++;
    if (p.overlap === 0) { free++; if (obs.some((r) => ov(b, r) > 0)) bad++; }
  }
  ok(bad === 0 && free > N * 0.5, `สุ่ม ${N} เลย์เอาต์: อยู่ในจอเสมอ รายงานทับตรงจริง ที่ว่างจริงไม่ทับ (หาที่ว่างเจอ ${free})`, { bad, free });
}

console.log(`\nผ่าน ${pass} ข้อ ไม่ผ่าน ${fail} ข้อ`);
process.exit(fail ? 1 : 0);
