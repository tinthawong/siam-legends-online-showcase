// ตรวจ "เมนูเหรียญแถวเดียว (?hudbar=1) ต้องไม่อยู่ใน main chunk": build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist ของ vite --watch)
// โค้ด/ข้อความ/CSS ของโหมดใหม่ต้องอยู่ใน chunk แยก (coinBar-*.js / coinBar-*.css) ที่ main อ้างด้วย dynamic import เท่านั้น
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const out = mkdtempSync(join(tmpdir(), "hb-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const js = files.find((f) => /^coinBar-.*\.js$/.test(f)), css = files.find((f) => /^coinBar-.*\.css$/.test(f));
  assert.ok(js, `ต้องมี chunk แยกของเมนูแถวเดียว (coinBar-*.js) แต่พบ: ${files.filter((f) => /coinbar/i.test(f)).join(",") || "ไม่มี"}`);
  assert.ok(css, "ต้องมี CSS แยก (coinBar-*.css) โหลดพร้อม chunk");
  const mains = files.filter((f) => /^index-.*\.(js|css)$/.test(f));
  const mainJs = mains.find((f) => f.endsWith(".js")); assert.ok(mainJs, "ไม่พบ main js");
  // ข้อความ/คลาส/CSS เฉพาะของโหมดใหม่ (main มีได้แค่ตัวตรวจ flag + ชื่อ chunk)
  const FORBIDDEN = ["cm-more", "cm-panel", "cm-open", "cm-dots", "hudbar-bottom", "data-hud-avoid", "__hudbar", "เมนูเพิ่มเติม", "aria-controls", "body.hudbar", "cm-panel"];
  for (const f of mains) { const t = read(f); for (const s of FORBIDDEN) assert.ok(!t.includes(s), `main (${f}) มี "${s}" ทั้งที่ควรอยู่ใน chunk ของเมนูแถวเดียว`); }
  const tj = read(js), tc = read(css);
  for (const s of ["data-hud-avoid", "__hudbar", "เมนูเพิ่มเติม", "cm-panel"]) assert.ok(tj.includes(s), `chunk ของเมนูแถวเดียวต้องมี "${s}"`);
  for (const s of ["cm-more", "cm-panel", "hudbar-bottom", "cm-open"]) assert.ok(tc.includes(s), `CSS ของเมนูแถวเดียวต้องมี "${s}"`);
  const mj = read(mainJs);
  assert.ok(/coinBar-/.test(mj), "main ต้องอ้าง chunk ของเมนูแถวเดียวแบบ dynamic import");
  assert.ok(mj.includes("hudbar"), "main ต้องมีตัวตรวจ flag ?hudbar");
  assert.ok(!files.some((f) => /^hudBarBrowserTests|^questTrackerHudPreview/.test(f)), "หน้า preview/เทสต์เบราว์เซอร์ (dev เท่านั้น) ต้องไม่ถูก build");
  console.log(`PASS เมนูแถวเดียวแยก chunk ${js} (${tj.length} ตัวอักษร) + ${css} (${tc.length}) · main (${mains.join(", ")}) ไม่มีโค้ด/ข้อความ/CSS ของโหมดใหม่ (มีแค่ตัวตรวจ flag)`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
