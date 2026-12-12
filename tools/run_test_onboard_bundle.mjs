// ตรวจ "ปิด/ไม่เข้าเงื่อนไข = ไม่โหลดชิ้นใหม่": build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist) แล้วดูว่า main chunk/CSS หลักไม่มีหน้าเลือกเส้นทาง
// ตัวหน้า (โค้ด+CSS) ต้องแยกเป็น chunk ต่างหากที่โหลดด้วย dynamic import เท่านั้น — node tools/run_test_onboard_bundle.mjs (ใช้เวลา ~20 วิ)
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const out = mkdtempSync(join(tmpdir(), "ob-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const chunk = files.find((f) => /^onboardChoice-.*\.js$/.test(f)), css = files.find((f) => /^onboardChoice-.*\.css$/.test(f));
  assert.ok(chunk && css, `ต้องมี chunk แยกของหน้าเลือก (js+css) แต่พบ: ${files.filter((f) => /onboard/i.test(f)).join(",") || "ไม่มี"}`);
  const mains = files.filter((f) => /^index-.*\.(js|css)$/.test(f));
  assert.ok(mains.some((f) => f.endsWith(".js")), "ไม่พบ main js");
  const FORBIDDEN = ["เลือกเส้นทางของคุณ", "ผู้ชำนาญ MMORPG", "ui/onboard/", "ob-card", "ob-go", "ob-chibi", "เริ่มต้นการผจญภัย", "ui/skill/window/detail_panel"];
  for (const f of mains) { const t = read(f); for (const s of FORBIDDEN) assert.ok(!t.includes(s), `main (${f}) มี "${s}" ทั้งที่ควรอยู่ใน chunk ของหน้าเลือกเท่านั้น`); }
  const t = read(chunk), c = read(css);
  assert.ok(t.includes("เลือกเส้นทางของคุณ") && t.includes("ui/onboard/") && c.includes(".ob-card"), "chunk ของหน้าเลือกต้องมีตัวหน้า/ภาพ/CSS ครบ");
  const mainJs = mains.find((f) => f.endsWith(".js"));
  assert.ok(read(mainJs).includes("onboardChoice-"), "main ต้องอ้าง chunk ของหน้าเลือกแบบ dynamic import");
  console.log(`PASS ปิด/ไม่เข้าเงื่อนไข: main (${mains.join(", ")}) ไม่มีหน้าเลือก · แยก chunk ${chunk} (${t.length} ตัวอักษร) + ${css} (${c.length}) โหลดเมื่อจำเป็นเท่านั้น`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
