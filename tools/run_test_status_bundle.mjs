// ตรวจ "ไม่เปิด ?status=1 = ไม่โหลดโค้ดแสดงสถานะ": build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist)
// โค้ดแสดงผล (กล่องบัฟ ชิปเหนือหัว ตารางชื่อสกิล) ต้องอยู่ใน chunk statusFx-*.js ที่ main อ้างด้วย dynamic import เท่านั้น
// node tools/run_test_status_bundle.mjs (~30 วิ)
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const out = mkdtempSync(join(tmpdir(), "status-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const chunk = files.find((f) => /^statusFx-.*\.js$/.test(f));
  assert.ok(chunk, `ต้องมี chunk แยกของการแสดงสถานะ แต่พบ: ${files.filter((f) => /status/i.test(f)).join(",") || "ไม่มี"}`);
  const mains = files.filter((f) => /^index-.*\.(js|css)$/.test(f));
  const mainJs = mains.find((f) => f.endsWith(".js")); assert.ok(mainJs, "ไม่พบ main js");
  // ข้อความ/คลาส/ชื่อสกิลที่มีเฉพาะฝั่งแสดงสถานะ ต้องไม่อยู่ใน main
  const FORBIDDEN = ["sh-chip", "status-hud", "สถานะบัฟและดีบัฟของคุณ", "ปลุกลมปราณ", "เกราะแตก", "muay_v1_b1", "hermit_v1_a3", "มณฑลแสง"];
  for (const f of mains) { const t = read(f); for (const s of FORBIDDEN) assert.ok(!t.includes(s), `main (${f}) มี "${s}" ทั้งที่ควรอยู่ใน chunk การแสดงสถานะ`); }
  const t = read(chunk);
  for (const s of ["sh-chip", "status-hud", "เกราะแตก"]) assert.ok(t.includes(s), `chunk statusFx ต้องมี "${s}"`);
  // ชื่อสกิลมากับข้อความ server (nm/name) — chunk แสดงสถานะก็ต้องไม่ลากข้อมูล/ชื่อสกิลที่ต้องเรียนเข้ามาเช่นกัน (กฎเดียวกับ run_test_skill_bundle)
  for (const s of ["ปลุกลมปราณ", "มณฑลแสง", "muay_v1_b1", "หมัดหนัก", "กายเหล็ก"]) assert.ok(!t.includes(s), `chunk statusFx มีข้อมูล/ชื่อสกิล "${s}" (ต้องรับจาก server เท่านั้น)`);
  const mj = read(mainJs);
  assert.ok(mj.includes("statusFx-"), "main ต้องอ้าง chunk การแสดงสถานะแบบ dynamic import");
  // ซอร์ส main.ts: โหลดแบบ dynamic หลังตรวจ ?status=1 เท่านั้น
  const src = readFileSync("client/src/main.ts", "utf8");
  assert.ok(/import\("\.\/ui\/statusFx"\)/.test(src) && !/from "\.\/ui\/statusFx"/.test(src) && !/from "\.\/ui\/statusHud"/.test(src) && !/from "\.\/ui\/statusUiModel"/.test(src), "main.ts ต้อง import statusFx แบบ dynamic เท่านั้น");
  assert.ok(src.indexOf("statusEnabled(location.search)") > 0 && src.indexOf("statusEnabled(location.search)") < src.indexOf('import("./ui/statusFx")'), "main.ts ต้องตรวจ ?status=1 ก่อนโหลดโมดูล");
  const gs = readFileSync("client/src/GameScene.ts", "utf8");
  assert.ok(!/from "\.\/ui\/status(Fx|Hud|UiModel|Slot)"/.test(gs) && !/import\("\.\/ui\/status/.test(gs), "GameScene ไม่ import โมดูลแสดงสถานะ (รับผ่าน statusHook เท่านั้น)");
  const kb = (f) => (statSync(join(out, "assets", f)).size / 1024).toFixed(1);
  console.log(`PASS main (${mains.map((f) => `${f} ${kb(f)}KB`).join(", ")}) ไม่มีโค้ด/ข้อความ/CSS/ชื่อสกิลของการแสดงสถานะ · แยก chunk ${chunk} ${kb(chunk)}KB`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
