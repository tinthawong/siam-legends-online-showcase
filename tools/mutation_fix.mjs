// mutation proof ของชุดแก้บั๊กสนาม (ซูม/วาป/สไลม์ชมพู/ความสมูท): แก้โค้ดจริงทีละจุดให้ผิด แล้วเทสต์ "ต้องไม่ผ่าน" · คืนไฟล์เดิมทุกครั้ง (แม้พัง)
// node tools/mutation_fix.mjs [คำค้นชื่อ|node|browser] · ตัวรันเบราว์เซอร์ต้องเปิด vite ที่พอร์ต 5300 ก่อน (npx vite --config client/vite.config.ts --port 5300)
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const ZOOM = ["tools/run_test_zoom_limit.mjs"], FLOW = ["tools/run_test_warp_flow.mjs"], GUARD = ["tools/run_test_warp_guard.mjs"], ENTR = ["tools/run_test_map_entries.mjs"];
const MOBS = ["tools/browser_test_fix_mobs.mjs", "5300"], LOOK = ["tools/browser_test_fix_lookcost.mjs", "5300"], WARPB = ["tools/browser_test_fix_warp.mjs", "5300"], ZOOMB = ["tools/browser_test_fix_zoom.mjs", "5300"];
const M = [
  // ---- 1 ซูมออกเห็นนอกแมพ ----
  ["ซูม1: ใช้ min แทน max (ไม่ครอบทั้งสองแกน)", "client/src/zoomLimit.ts", "Math.max(viewW / mapW, viewH / mapH)", "Math.min(viewW / mapW, viewH / mapH)", ZOOM],
  ["ซูม2: clampZoom ไม่บังคับค่าต่ำสุด", "client/src/zoomLimit.ts", "return Math.max(lo, Math.min(max, z));", "return Math.min(max, z);", ZOOM],
  ["ซูม3: GameScene ไม่บีบซูมตอน fitZoom (ใช้ค่าบันทึกตรง ๆ)", "client/src/GameScene.ts", "cam.setZoom(clampZoom(this.userZoom ?? (s < 520 ? 1.25 : 2), this.minZoom(), ZOOM_MAX) * DPR_K);", "cam.setZoom((this.userZoom ?? (s < 520 ? 1.25 : 2)) * DPR_K);", ZOOMB],
  // ---- 2 เข้าประตูแมพปน/ค้าง ----
  ["วาป1: net ของรุ่นเก่าที่สร้างเสร็จทีหลังไม่ถูกทิ้ง", "client/src/warpFlow.ts", "if (gen !== this.gen) { net.onClose = null;", "if (false) { net.onClose = null;", FLOW],
  ["วาป2: การปิดของ net เก่ายังถูกนับ", "client/src/warpFlow.ts", "if (net !== this.net) { this.log.push", "if (false) { this.log.push", FLOW],
  ["วาป3: หมดเวลาแล้วลองใหม่ไม่รู้จบ (ไม่ขึ้นหน้าต่างบอกผู้เล่น)", "client/src/warpFlow.ts", "if (attempt + 1 < MAX_JOIN_ATTEMPTS) {", "if (true) {", FLOW],
  ["วาป4: server ไม่ล็อกวาปซ้ำหลังเพิ่งเข้าแมพ", "server/src/MapRoom.ts", "if (e.warping || now < (e.warpLockUntil ?? 0)) return;", "if (false) return;", GUARD],
  ["วาป5: server ปิด socket ของคนที่วาปไปแล้ว (4000) แทนการทิ้งเงียบ ๆ", "server/src/MapRoom.ts", "if (this.leftWs.has(ws)) return; ws.close(4000", "ws.close(4000", GUARD],
  ["วาป6: client รับข้อความจาก net ที่ถูกแทนที่แล้ว", "client/src/GameScene.ts", "mine.listen((m) => { if (this.net === mine) this.onMsg(m); });", "mine.listen((m) => { this.onMsg(m); });", WARPB],
  ["วาป7: ข้อมูลจุดเข้าชิดทางออก (thung-na.north กลับไป y=80)", "shared/data/maps/thung-na.json", "\"x\": 1008,\n   \"y\": 112", "\"x\": 1008,\n   \"y\": 80", ENTR],
  // ---- 3 สไลม์ชมพู ----
  ["มอน1: ไม่โหลด sheet ตามต้องการ (รอเฉย ๆ)", "client/src/GameScene.ts", "waitSheet = def.sheet; this.ensureSheet(def.sheet); }", "waitSheet = def.sheet; }", MOBS],
  ["มอน2: โหลดล้มแล้วไม่ลองใหม่", "client/src/GameScene.ts", "if (attempt < 2) { this.time.delayedCall(", "if (false) { this.time.delayedCall(", MOBS],
  ["มอน3: ไม่รายงานรหัสมอนที่หาภาพไม่เจอ", "client/src/GameScene.ts", "this.missingMobs.set(type, why);", "", MOBS],
  // ---- 4 ความสมูท (ตัวละครหน้าใหม่ค้างเธรดหลัก) ----
  ["สมูท1: walkShift ไม่แคช", "client/src/walkgen.ts", "  if (hit) return { ...hit };\n", "", LOOK],
  ["สมูท2: มาสก์ตา/ผมไม่แคช", "client/src/recolor.ts", "let m = maskCache.get(src);", "let m: Masks | undefined;", LOOK],
  ["สมูท3: ทาสีช่วงความสว่างเพี้ยน (แคชแล้วผลไม่ตรงเดิม)", "client/src/recolor.ts", "t = (m.l[k] - m.lo) / span;", "t = (m.l[k] - m.lo) / (span + 1);", LOOK],
];
const only = process.argv[2];
let survived = 0, ran = 0;
for (const [name, file, from0, to0, runner] of M) {
  const isBrowser = runner[0].includes("browser_test");
  if (only === "node" && isBrowser) continue;
  if (only === "browser" && !isBrowser) continue;
  if (only && !["node", "browser"].includes(only) && !name.includes(only)) continue;
  ran++;
  const raw = readFileSync(file, "utf8");
  const crlf = raw.includes("\r\n"), eol = (t) => (crlf ? t.replace(/\n/g, "\r\n") : t);
  const from = eol(from0), to = eol(to0);
  if (!raw.includes(from)) { console.log(`✗ ${name}: ไม่พบข้อความเดิมใน ${file} (สคริปต์ mutation ล้าสมัย)`); survived++; continue; }
  try {
    writeFileSync(file, raw.replace(from, to));
    const r = spawnSync(process.execPath, ["--no-warnings", ...runner], { encoding: "utf8", timeout: 600000 });
    const killed = r.status !== 0;
    if (!killed) survived++;
    console.log(`${killed ? "KILLED  " : "SURVIVED"} ${name}  [${file}] ← ${runner[0].replace("tools/", "")}`);
  } finally { writeFileSync(file, raw); }
}
console.log(survived ? `\nมี ${survived} จุดที่เทสต์ไม่จับ (จาก ${ran})` : `\nเทสต์จับได้ครบทั้ง ${ran} จุด`);
process.exit(survived ? 1 : 0);
