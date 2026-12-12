// ตรวจ "ไม่เปิด ?class=1 = ไม่มีโค้ดสไปรต์รายอาชีพใน main chunk": build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist)
// ตัวจัดท่า/คอมโบ/ตัวโหลดแผ่นภาพทั้งหมดอยู่ใน chunk ของ classSprites/host ที่ main อ้างด้วย dynamic import เท่านั้น
// node tools/run_test_class_sprites_bundle.mjs (~30 วิ)
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));

// ---- ซอร์ส: ไฟล์นอก classSprites/ ต้อง import classSprites แบบ type เท่านั้น (หรือ dynamic import ใน main.ts)
const bad = [];
for (const f of walk("client/src").filter((f) => /\.ts$/.test(f) && !/[\\/]classSprites[\\/]/.test(f))) {
  const t = readFileSync(f, "utf8");
  for (const m of t.matchAll(/^\s*import\s+(?!type\b)[^;]*from\s+["'][^"']*classSprites\/[^"']*["']/gm)) bad.push(`${f}: ${m[0].trim()}`);
}
assert.deepEqual(bad.filter((b) => !/preview/.test(b)), [], `import ตรงจาก classSprites (ต้องเป็น import type หรือ dynamic):\n${bad.join("\n")}`);
const main = readFileSync("client/src/main.ts", "utf8");
assert.ok(/import\("\.\/classSprites\/host"\)/.test(main), "main.ts ต้องโหลด classSprites/host ด้วย dynamic import");
assert.ok(main.indexOf("classEnabled(location.search)") > 0 && main.indexOf("classEnabled(location.search)") < main.indexOf('import("./classSprites/host")'), "main.ts ต้องตรวจ ?class=1 ก่อนโหลดโมดูลสไปรต์อาชีพ");

// ---- build จริง
const out = mkdtempSync(join(tmpdir(), "class-sprites-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const mains = files.filter((f) => /^index-.*\.js$/.test(f));
  assert.ok(mains.length, "ไม่พบ main js");
  // ข้อความ/ชื่อที่มีเฉพาะในโมดูลสไปรต์อาชีพ (actor/combo/poses/host) ต้องไม่อยู่ใน main
  const MARK = ["clssheet_", "cls_${", "comboWindowMs", "farRepeat", "meleeOnly", "skillFallback", "class_anims.json", "cls_"];
  const chunk = files.find((f) => /\.js$/.test(f) && read(f).includes("clssheet_") && read(f).includes("class_anims.json"));
  assert.ok(chunk, `ต้องมี chunk แยกของสไปรต์อาชีพ แต่พบ: ${files.filter((f) => /host|class/i.test(f)).join(",") || "ไม่มี"}`);
  assert.ok(!mains.includes(chunk), "โค้ดสไปรต์อาชีพอยู่ใน main chunk");
  for (const f of mains) {
    const t = read(f);
    for (const s of MARK.filter((s) => s !== "cls_")) assert.ok(!t.includes(s), `main (${f}) มี "${s}" ทั้งที่ควรอยู่ใน chunk ของสไปรต์อาชีพ`);
  }
  const c = read(chunk);
  for (const s of ["clssheet_", "comboWindowMs", "farRepeat", "meleeOnly", "skillFallback", "class_anims.json"]) assert.ok(c.includes(s), `chunk สไปรต์อาชีพต้องมี "${s}"`);
  const mj = read(mains.find((f) => read(f).includes(chunk.replace(/\.js$/, ""))) ?? mains[0]);
  assert.ok(mj.includes(chunk.replace(/\.js$/, "")), "main ต้องอ้าง chunk สไปรต์อาชีพแบบ dynamic import");
  // ข้อมูล/แผ่นภาพเป็นไฟล์ใน public (โหลดตอนใช้) ไม่ฝังใน chunk ใด
  for (const f of files.filter((f) => /\.js$/.test(f))) assert.ok(!read(f).includes('"muay":{"art"') && !read(f).includes('"foot":53'), `${f}: ห้ามฝังข้อมูลท่า (class_anims.json) ในโค้ด`);
  const kb = (f) => (statSync(join(out, "assets", f)).size / 1024).toFixed(1);
  console.log(`PASS main (${mains.map((f) => `${f} ${kb(f)}KB`).join(", ")}) ไม่มีโค้ดสไปรต์รายอาชีพ · แยก chunk ${chunk} ${kb(chunk)}KB`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
