// ตรวจ "flag ปิด/ไม่ใช่ผู้ชำนาญ = ไม่โหลดโค้ดบอท": build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist) — main chunk/CSS หลักต้องไม่มีโค้ด/ข้อความ/CSS ของบอท
// ตัวบอทต้องเป็น chunk แยก (js+css) ที่ main อ้างด้วย dynamic import เท่านั้น — node tools/run_test_veteran_bot_bundle.mjs (~20 วิ)
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const out = mkdtempSync(join(tmpdir(), "vb-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const chunk = files.find((f) => /^veteranBot-.*\.js$/.test(f)), css = files.find((f) => /^veteranBot-.*\.css$/.test(f));
  assert.ok(chunk && css, `ต้องมี chunk แยกของบอท (js+css) แต่พบ: ${files.filter((f) => /veteran/i.test(f)).join(",") || "ไม่มี"}`);
  const mains = files.filter((f) => /^index-.*\.(js|css)$/.test(f));
  const mainJs = mains.find((f) => f.endsWith(".js")); assert.ok(mainJs, "ไม่พบ main js");
  const FORBIDDEN = ["อย่าล็อกจอ/สลับแท็บ", "กำลังพาไปฟาร์ม", "กำลังฟาร์ม", "บอทหยุด:", "vbot-bar", "แตะเพื่อหยุด", "wakeLock", ".vb-x", "บอทฟาร์มเริ่มทำงาน"];
  for (const f of mains) { const t = read(f); for (const s of FORBIDDEN) assert.ok(!t.includes(s), `main (${f}) มี "${s}" ทั้งที่ควรอยู่ใน chunk ของบอทเท่านั้น`); }
  const t = read(chunk), c = read(css);
  assert.ok(t.includes("อย่าล็อกจอ/สลับแท็บ") && t.includes("vbot-bar") && t.includes("wakeLock") && c.includes(".vb-x"), "chunk ของบอทต้องมีตัวหน้า/ตรรกะ/CSS ครบ");
  assert.ok(read(mainJs).includes("veteranBot-"), "main ต้องอ้าง chunk ของบอทแบบ dynamic import");
  // main ยังมีตัวตรวจ flag/เส้นทาง (เล็ก) เพื่อตัดสินใจว่าจะโหลดหรือไม่
  assert.ok(read(mainJs).includes("veteranbot"), "main ต้องมีตัวตรวจ flag ?veteranbot");
  console.log(`PASS ปิด/ไม่ใช่ผู้ชำนาญ: main (${mains.join(", ")}) ไม่มีโค้ด/ข้อความ/CSS ของบอท · แยก chunk ${chunk} (${t.length} ตัวอักษร) + ${css} (${c.length}) โหลดเมื่อจำเป็นเท่านั้น`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
