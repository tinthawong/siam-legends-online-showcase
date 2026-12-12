// ตรวจ "ไม่เปิด ?party=1 = ไม่โหลดโค้ด UI ปาตี้": build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist) แล้วดูว่า UI ปาตี้เป็น chunk แยก (js+css) ที่ main อ้างด้วย dynamic import เท่านั้น
// node tools/run_test_party_bundle.mjs (~30 วิ)
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const out = mkdtempSync(join(tmpdir(), "party-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const chunk = files.find((f) => /^partyUi-.*\.js$/.test(f)), css = files.find((f) => /^partyUi-.*\.css$/.test(f));
  assert.ok(chunk && css, `ต้องมี chunk แยกของ UI ปาตี้ (js+css) แต่พบ: ${files.filter((f) => /party/i.test(f)).join(",") || "ไม่มี"}`);
  const mains = files.filter((f) => /^index-.*\.(js|css)$/.test(f));
  const mainJs = mains.find((f) => f.endsWith(".js")); assert.ok(mainJs, "ไม่พบ main js");
  // ข้อความ/คลาส/ไอดีที่มีเฉพาะใน UI ปาตี้ (โมดูล + โมเดล + CSS) ต้องไม่อยู่ใน main
  const FORBIDDEN = ["คำเชิญปาตี้", "ออกจากปาตี้", "ไม่ได้รับ EXP", "โบนัสปาตี้", "ปาตี้เต็มแล้ว", "เฉพาะหัวหน้า", "party-inv", "party-menu", "pt-sock", "pi-card", "pm-head", "pt-exp-rise", "โอนหัวหน้า", "memberRows", "party-panel", "ผู้เล่นในแมพนี้", "พิมพ์ชื่อผู้เล่นที่จะชวน", "ไม่มีผู้เล่นอื่นในแมพนี้ตอนนี้", "ออกจากปาตี้", "pp-sw"];
  for (const f of mains) { const t = read(f); for (const s of FORBIDDEN) assert.ok(!t.includes(s), `main (${f}) มี "${s}" ทั้งที่ควรอยู่ใน chunk ของปาตี้`); }
  const t = read(chunk), c = read(css);
  assert.ok(t.includes("คำเชิญปาตี้") && t.includes("party-inv") && t.includes("โบนัสปาตี้") && t.includes("party-panel") && t.includes("ผู้เล่นในแมพนี้") && c.includes(".pp-body") && c.includes(".pt-sock") && c.includes("--z-popup"), "chunk ของปาตี้ต้องมีโค้ด/ข้อความ/CSS ครบ");
  assert.ok(!/z-index:\s*\d/.test(c), "CSS ปาตี้ต้องใช้ตัวแปร --z-* ห้ามใส่เลข z-index เอง");
  assert.ok(read(mainJs).includes("partyUi-"), "main ต้องอ้าง chunk ของปาตี้แบบ dynamic import");
  assert.ok(read(mainJs).includes("party"), "main ต้องมีตัวตรวจ flag ?party");
  const kb = (f) => (statSync(join(out, "assets", f)).size / 1024).toFixed(1);
  console.log(`PASS main (${mains.map((f) => `${f} ${kb(f)}KB`).join(", ")}) ไม่มีโค้ด/ข้อความ/CSS ของ UI ปาตี้ · แยก chunk ${chunk} ${kb(chunk)}KB + ${css} ${kb(css)}KB`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
