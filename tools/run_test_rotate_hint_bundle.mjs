// ตรวจ "popup หมุนจอ/ป้ายเต็มจอ ต้องไม่อยู่ใน main chunk": build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist)
// โค้ด/ข้อความ/CSS อยู่ chunk แยก (rotateHint-*.js / .css) ที่ main อ้างด้วย dynamic import เท่านั้น
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const out = mkdtempSync(join(tmpdir(), "rh-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const js = files.find((f) => /^rotateHint-.*\.js$/.test(f)), css = files.find((f) => /^rotateHint-.*\.css$/.test(f));
  assert.ok(js, `ต้องมี chunk แยก rotateHint-*.js แต่พบ: ${files.join(",")}`);
  assert.ok(css, "ต้องมี CSS แยก rotateHint-*.css");
  const mains = files.filter((f) => /^index-.*\.(js|css)$/.test(f));
  const FORBIDDEN = ["rh-pop", "rh-badge", "rh-turn", "หมุนเครื่องเป็นแนวนอน", "เข้าโหมดเต็มจอ", "แตะเพื่อเต็มจอ", "เล่นแนวตั้งต่อ", "กดแชร์ แล้วเพิ่มที่หน้าจอโฮม", "webkitRequestFullscreen"];
  for (const f of mains) { const t = read(f); for (const s of FORBIDDEN) assert.ok(!t.includes(s), `main (${f}) มี "${s}" ทั้งที่ควรอยู่ใน chunk rotateHint`); }
  const tj = read(js), tc = read(css);
  for (const s of ["rh-pop", "rh-badge", "หมุนเครื่องเป็นแนวนอน", "requestFullscreen", "กดแชร์ แล้วเพิ่มที่หน้าจอโฮม เพื่อเล่นเต็มจอ"]) assert.ok(tj.includes(s), `chunk ต้องมี "${s}"`);
  for (const s of ["#rh-pop", "#rh-badge", "--z-popup"]) assert.ok(tc.includes(s), `CSS chunk ต้องมี "${s}"`);
  const mj = read(mains.find((f) => f.endsWith(".js")));
  assert.ok(/rotateHint-/.test(mj), "main ต้องอ้าง chunk rotateHint แบบ dynamic import");
  assert.ok(mj.includes("rotatehint"), "main ต้องมีตัวตรวจ flag ?rotatehint");
  assert.ok(tj.length < 8000 && tc.length < 4000, `chunk ต้องเบา (js ${tj.length}, css ${tc.length})`);
  console.log(`PASS rotateHint แยก chunk ${js} (${tj.length} ตัวอักษร) + ${css} (${tc.length}) · main (${mains.join(", ")}) ไม่มีโค้ด/ข้อความ/CSS ของฟีเจอร์ (มีแค่ตัวตรวจ flag)`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
