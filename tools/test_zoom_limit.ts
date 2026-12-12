// เทสต์ตัวจำกัดซูม (อาการ 1: เห็นสีเขียวนอกขอบแมพ) — ฟังก์ชันล้วน · ของจริงในเบราว์เซอร์อยู่ tools/browser_test_fix_zoom.mjs
import { clampZoom, minZoomFor } from "../client/src/zoomLimit";
import { MAPS } from "../shared/map";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
ok(minZoomFor(1920, 1080, 1920, 1280, 3) === 1 && minZoomFor(2560, 1440, 1920, 1280, 3) === 2560 / 1920, "ban-pak-ao: 1920×1080 ต่ำสุด 1.0 · 2560×1440 ต่ำสุด 1.333 (เดิมล็อก 1.0 จึงเห็นนอกแมพ)");
ok(minZoomFor(1366, 768, 2560, 1792, 3) < 0.6 && minZoomFor(1366, 768, 2560, 1792, 3) === Math.max(1366 / 2560, 768 / 1792), "แมพใหญ่: ซูมออกได้ต่ำกว่า 1 จนเต็มจอพอดี");
ok(minZoomFor(9999, 9999, 100, 100, 3) === 3, "จอใหญ่กว่าแมพมาก: ไม่เกินซูมสูงสุด");
ok(minZoomFor(0, 0, 100, 100, 3) === 0 && minZoomFor(100, 100, 0, 0, 3) === 0, "ขนาดเสีย = 0 (ไม่ล้ม)");
ok(clampZoom(0.2, 1.3333, 3) >= 1.3333 && clampZoom(5, 1, 3) === 3 && clampZoom(2, 1, 3) === 2, "clamp");
for (const [id, m] of Object.entries(MAPS)) for (const [w, h] of [[1366, 768], [1920, 1080], [2560, 1440], [3440, 1440], [390, 844], [844, 390]]) {
  const min = minZoomFor(w, h, m.W * 32, m.H * 32, 3), z = clampZoom(0.1, min, 3);
  ok(z === 3 || (w / z <= m.W * 32 + 1e-6 && h / z <= m.H * 32 + 1e-6), `${id} ${w}×${h}: ซูมต่ำสุดแล้วมุมมองไม่เกินแมพ`);
}
console.log(`ผ่าน ${pass} ข้อ ไม่ผ่าน ${fail} ข้อ`); process.exit(fail ? 1 : 0);
