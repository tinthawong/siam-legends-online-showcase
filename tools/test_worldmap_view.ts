// เทสต์คณิตศาสตร์ซูม/เลื่อนของแผนที่โลก (client/src/ui/worldMapView.ts) — ฟังก์ชันล้วน · รัน: node tools/run_test_worldmap_view.mjs
import { FOCUS_K_CAP, MAX_ZOOM_FACTOR, clampView, fitScale, focusView, labelsHidden, pinchFactor, zoomAt, type Box } from "../client/src/ui/worldMapView";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) <= e;

const SIZES: [string, number, number][] = [["1917x910", 1917, 910 - 60], ["1366x768", 1366, 768 - 60], ["844x390", 844, 390 - 44], ["390x844", 390, 844 - 120]];   // พื้นที่แสดง = จอ − แถบหัว
const IMG = { w: 1387, h: 1134 };
const box = (vw: number, vh: number): Box => ({ vw, vh, ...IMG });

group("สเกลพอดีจอ");
{
  for (const [n, vw, vh] of SIZES) { const f = fitScale(box(vw, vh)); ok(near(f, Math.min(vw / IMG.w, vh / IMG.h)) && f > 0, `fit ${n}`, f); }
  ok(fitScale({ vw: 100, vh: 100, w: 0, h: 0 }) === 1, "ภาพขนาด 0 ไม่หารศูนย์");
}
group("clampView: ภาพเล็กกว่าอยู่กลาง · ใหญ่กว่าห้ามเลื่อนเกินขอบ");
{
  const b = box(1917, 850), f = fitScale(b);
  const c = clampView({ k: f, x: 999, y: 999 }, b);
  ok(near(c.x, (b.vw - IMG.w * f) / 2) && near(c.y, (b.vh - IMG.h * f) / 2), "ภาพพอดีจอ: จัดกลาง ไม่ว่าส่งตำแหน่งมาเท่าไร", c);
  const big = clampView({ k: f * 3, x: 5000, y: 5000 }, b);
  ok(big.x === 0 && big.y === 0, "ซูมเข้า เลื่อนเกินซ้าย/บน → ชิดขอบ 0", big);
  const far = clampView({ k: f * 3, x: -99999, y: -99999 }, b);
  ok(near(far.x, b.vw - IMG.w * f * 3) && near(far.y, b.vh - IMG.h * f * 3), "เลื่อนเกินขวา/ล่าง → ชิดขอบสุด", far);
}
group("zoomAt: ช่วง [พอดีจอ, 4 เท่า] · จุดที่ซูมไม่ขยับ");
{
  for (const [n, vw, vh] of SIZES) {
    const b = box(vw, vh), f = fitScale(b);
    let v = focusView(b, 700, 900, true);
    for (let i = 0; i < 40; i++) v = zoomAt(v, b, 1.4, vw / 2, vh / 2);
    ok(near(v.k, f * MAX_ZOOM_FACTOR), `${n}: ซูมเข้าไม่เกิน 4 เท่า`, v.k);
    for (let i = 0; i < 40; i++) v = zoomAt(v, b, 1 / 1.4, vw / 2, vh / 2);
    ok(near(v.k, f), `${n}: ย่อไม่ต่ำกว่าพอดีจอ`, v.k);
  }
  const b = box(1917, 850), f = fitScale(b);
  const v0 = clampView({ k: f * 2, x: -300, y: -200 }, b), cx = 600, cy = 400;
  const imgPt = { x: (cx - v0.x) / v0.k, y: (cy - v0.y) / v0.k };
  const v1 = zoomAt(v0, b, 1.5, cx, cy);
  ok(near((cx - v1.x) / v1.k, imgPt.x, 1e-6) && near((cy - v1.y) / v1.k, imgPt.y, 1e-6) && v1.k > v0.k, "ซูมรอบนิ้ว/เคอร์เซอร์: จุดภาพใต้นิ้วคงที่");
}
group("focusView: เล็งจุดปัจจุบัน");
{
  for (const [n, vw, vh] of SIZES) {
    const b = box(vw, vh), f = fitScale(b), v = focusView(b, 950, 815), full = focusView(b, 950, 815, true);
    ok(near(full.k, f), `${n}: ดูทั้งภาพ = พอดีจอ`);
    ok(v.k >= f - 1e-9 && v.k <= Math.max(f, FOCUS_K_CAP) + 1e-9, `${n}: เล็งจุด สเกลอยู่ในช่วง`, v.k);
    // จุดที่เล็งต้องอยู่ในพื้นที่แสดง (จอเล็กด้วย)
    const sx = 950 * v.k + v.x, sy = 815 * v.k + v.y;
    ok(sx >= 0 && sx <= vw && sy >= 0 && sy <= vh, `${n}: จุดที่นี่อยู่ในจอ`, [sx, sy]);
  }
  const small = focusView(box(390, 724), 730, 905), p = [730 * small.k + small.x, 905 * small.k + small.y];
  ok(p[0] > 20 && p[0] < 370, "จอแนวตั้งแคบ: ปากอ่าวไม่ติดขอบ", p);
}
group("ป้ายชื่อ และสองนิ้ว");
{
  ok(labelsHidden(0.3) && !labelsHidden(0.5) && !labelsHidden(0.8), "ซ่อนป้ายเมื่อ k < 0.5");
  ok(pinchFactor(100, 150) === 1.5 && pinchFactor(150, 100) === 100 / 150 && pinchFactor(0, 100) === 1 && pinchFactor(100, 0) === 1, "ตัวคูณถ่างนิ้ว: ถ่าง > 1 หุบ < 1 ระยะ 0 = ไม่ซูม");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
