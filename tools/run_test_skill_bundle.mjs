// ตรวจ bundle (ขั้น B1): ข้อมูลสกิลที่ต้องเรียนห้ามอยู่ใน main chunk (มากับข้อความ server) · หน้าต่างสกิลเป็น chunk แยก · สกิลเริ่มต้น (ปุ่ม 1/2) ยังอยู่ใน main
// build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist) — node tools/run_test_skill_bundle.mjs (~20 วิ)
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";

const out = mkdtempSync(join(tmpdir(), "sk-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const mains = files.filter((f) => /^index-.*\.js$/.test(f));
  assert.ok(mains.length >= 1, "ไม่พบ main js");
  const chunk = files.find((f) => /^skillWindow-.*\.js$/.test(f));
  assert.ok(chunk, `ต้องมี chunk แยกของหน้าต่างสกิล แต่พบ: ${files.filter((f) => /skill/i.test(f)).join(",") || "ไม่มี"}`);
  // ข้อความ/ชื่อ field ที่มีเฉพาะในสกิลที่ต้องเรียน (shared/data/skills.json ส่วน learnable) — main ต้องไม่มี
  const LEARNABLE_ONLY = ["เข่ากระแทก", "เตะวงกว้าง", "ร่างกายแกร่ง", "หมัดหนัก", "หลบไว", "ตั้งการ์ด", "กระโดดเข่าใส่เป้าหมาย", "maxHpPct", "damagePct", "costPerLevel"];
  const mainText = mains.map(read).join("\n");
  for (const s of LEARNABLE_ONLY) assert.ok(!mainText.includes(s), `main chunk มี "${s}" ทั้งที่ข้อมูลสกิลที่ต้องเรียนควรมากับข้อความ server เท่านั้น`);
  // ทุก chunk ที่ไม่ใช่ main/skillWindow ก็ไม่ควรมีด้วย (ข้อมูลไม่ถูกบันเดิลฝั่ง client เลย ยกเว้นหน้าพรีวิวที่ไม่ถูก build)
  const leaks = files.filter((f) => f.endsWith(".js")).filter((f) => LEARNABLE_ONLY.slice(0, 6).some((s) => read(f).includes(s)));
  assert.deepEqual(leaks, [], `มีข้อมูลสกิลที่ต้องเรียนรั่วไปใน chunk: ${leaks.join(",")}`);
  // สกิลเริ่มต้นยังอยู่ใน main (ปุ่ม 1/2 อ่านจาก JSON ส่วน starters)
  for (const s of ["หมัดรัว", "หมัดทอง", "golden-fist"]) assert.ok(mainText.includes(s), `main ต้องมีสกิลเริ่มต้น "${s}"`);
  assert.ok(mainText.includes("skill_learn"), "main ต้องมีการส่ง skill_learn");
  assert.ok(mainText.includes("skillWindow-"), "main ต้องอ้าง chunk หน้าต่างสกิลแบบ dynamic import");
  const size = (f) => { const b = readFileSync(join(out, "assets", f)); return `${(b.length / 1024).toFixed(1)} KB (gzip ${(gzipSync(b).length / 1024).toFixed(1)} KB)`; };
  console.log(`PASS main (${mains.join(", ")}) ไม่มีข้อมูลสกิลที่ต้องเรียน · สกิลเริ่มต้นอยู่ใน main · หน้าต่างสกิลแยก chunk ${chunk}`);
  console.log(`ขนาด: main ${mains.map(size).join(" + ")} · ${chunk} ${size(chunk)}`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
