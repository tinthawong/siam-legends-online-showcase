// ตรวจ "ไม่เปิด ?ranged=1 = ไม่โหลดโค้ดกระสุน": build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist) แล้วดูว่าโค้ดกระสุนเป็น chunk แยกที่ main อ้างด้วย dynamic import เท่านั้น
// node tools/run_test_ranged_bundle.mjs (~30 วิ)
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const out = mkdtempSync(join(tmpdir(), "ranged-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const chunk = files.find((f) => /^rangedFx-.*\.js$/.test(f));
  assert.ok(chunk, `ต้องมี chunk แยกของกระสุน (rangedFx-*.js) แต่พบ: ${files.filter((f) => /ranged/i.test(f)).join(",") || "ไม่มี"}`);
  const mains = files.filter((f) => /^index-.*\.js$/.test(f));
  assert.ok(mains.length, "ไม่พบ main js");
  // ข้อความ/ค่าที่มีเฉพาะใน chunk กระสุน: ชื่อวัตถุ, ข้อมูลระยะรายอาชีพ attackRange จาก classes.json, ธง ?ranged ฝั่ง client ต้องมีใน main (ตัวตรวจ)
  const FORBIDDEN = ["rng_projectile_fx"];
  for (const f of mains) { const t = read(f); for (const s of FORBIDDEN) assert.ok(!t.includes(s), `main (${f}) มี "${s}" ทั้งที่ควรอยู่ใน chunk กระสุน`); }
  const t = read(chunk);
  for (const s of FORBIDDEN) assert.ok(t.includes(s), `chunk กระสุนต้องมี "${s}"`);
  const mainJs = mains.map(read).join("\n");
  assert.ok(mainJs.includes("rangedFx-"), "main ต้องอ้าง chunk กระสุนแบบ dynamic import");
  assert.ok(mainJs.includes("ranged"), "main ต้องมีตัวตรวจ flag ?ranged");
  // สวิตช์ฝั่ง server (RANGED_ENABLED) ไม่ถูก build เข้า main: main ไม่ import rangedConfig/ranged.ts
  assert.ok(!/RANGED_ENABLED|RANGED_ACTIVE|hasLineOfSight|pathToShoot/.test(mainJs), "main ต้องไม่มีสวิตช์/ตรรกะเส้นสายตาของ server");
  const kb = (f) => (statSync(join(out, "assets", f)).size / 1024).toFixed(1);
  console.log(`PASS main (${mains.map((f) => `${f} ${kb(f)}KB`).join(", ")}) ไม่มีโค้ดกระสุน · แยก chunk ${chunk} ${kb(chunk)}KB`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
