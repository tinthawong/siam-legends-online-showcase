// ตรวจ "ทูลทิปไอเทมต้องไม่อยู่ใน main chunk": build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist)
// โค้ด/ข้อความ/CSS ของทูลทิปต้องอยู่ใน chunk แยก (itemTooltip-*.js) ที่ main อ้างด้วย dynamic import เท่านั้น — node tools/run_test_tooltip_bundle.mjs (~20 วิ)
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const out = mkdtempSync(join(tmpdir(), "tt-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const chunk = files.find((f) => /^itemTooltip-.*\.js$/.test(f));
  assert.ok(chunk, `ต้องมี chunk แยกของทูลทิป แต่พบ: ${files.filter((f) => /tooltip/i.test(f)).join(",") || "ไม่มี"}`);
  const mains = files.filter((f) => /^index-.*\.(js|css)$/.test(f));
  const mainJs = mains.find((f) => f.endsWith(".js")); assert.ok(mainJs, "ไม่พบ main js");
  // ข้อความ/คลาส/CSS เฉพาะของทูลทิป (ข้อความที่หน้าต่างอื่นของเกมไม่ใช้)
  const FORBIDDEN = ["เทียบกับที่สวมอยู่", "ออฟชั่นพิเศษ", "itp-head", "itp-sheet", "itp-back", "itp-btn", "itp-cmp", "itp-pip", "เลเวลไม่ถึง ต้องการเลเวล", "role\",\"tooltip", "itp-css"];
  for (const f of mains) { const t = read(f); for (const s of FORBIDDEN) assert.ok(!t.includes(s), `main (${f}) มี "${s}" ทั้งที่ควรอยู่ใน chunk ของทูลทิปเท่านั้น`); }
  const t = read(chunk);
  for (const s of ["เทียบกับที่สวมอยู่", "ออฟชั่นพิเศษ", "itp-head", "itp-sheet", "itp-btn", "เลเวลไม่ถึง ต้องการเลเวล", "ตีบวกไม่ได้"]) assert.ok(t.includes(s), `chunk ของทูลทิปต้องมี "${s}"`);
  assert.ok(read(mainJs).includes("itemTooltip-"), "main ต้องอ้าง chunk ของทูลทิปแบบ dynamic import");
  assert.ok(!files.some((f) => /^tooltipPreview/.test(f)), "หน้า preview (dev เท่านั้น) ต้องไม่ถูก build");
  // main ยังมีตัวตรวจ flag (เล็ก) เพื่อตัดสินใจว่าจะโหลดหรือไม่ · ค่าเริ่มต้นปิด
  assert.ok(read(mainJs).includes("tooltip"), "main ต้องมีตัวตรวจ flag ?tooltip");
  console.log(`PASS ทูลทิปแยก chunk ${chunk} (${t.length} ตัวอักษร) · main (${mains.join(", ")}) ไม่มีโค้ด/ข้อความ/CSS ของทูลทิป`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
