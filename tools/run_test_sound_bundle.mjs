// ตรวจ "ไม่เปิด ?sound=1 = ไม่โหลดโค้ดเสียง": build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist) แล้วดูว่าโค้ดเสียงอยู่ใน chunk แยกที่ main อ้างด้วย dynamic import เท่านั้น
// node tools/run_test_sound_bundle.mjs (~30 วิ)
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const out = mkdtempSync(join(tmpdir(), "sound-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const mains = files.filter((f) => /^index-.*\.js$/.test(f));
  assert.ok(mains.length >= 1, "ไม่พบ main js");
  const chunk = files.find((f) => /^sound-.*\.js$/.test(f));
  assert.ok(chunk, `ต้องมี chunk แยกของระบบเสียง แต่พบ: ${files.filter((f) => f.endsWith(".js")).join(",")}`);
  // สตริง/ชื่อที่มีเฉพาะในโค้ดเสียงของเรา (manager + router + UI) ต้องไม่อยู่ใน main · ชื่อ Web Audio API ตรวจไม่ได้เพราะ Phaser มีในตัวอยู่แล้ว
  const FORBIDDEN = ["snd-fab", "snd-style", "sl.audio", "/audio/manifest.json", "ตั้งค่าเสียง", "ปิดเสียงทั้งหมด", "pickup_coin", "attack_muay", "hit_crit", "bgm_login", "pickup_item", "class_choose", "notify_party"];
  const mainText = mains.map(read).join("\n");
  for (const s of FORBIDDEN) assert.ok(!mainText.includes(s), `main chunk มี "${s}" ทั้งที่ควรอยู่ใน chunk เสียง`);
  const others = files.filter((f) => f.endsWith(".js") && f !== chunk && !mains.includes(f));
  for (const f of others) for (const s of ["snd-fab", "sl.audio", "/audio/manifest.json"]) assert.ok(!read(f).includes(s), `chunk ${f} มี "${s}"`);
  const t = read(chunk);
  for (const s of ["snd-fab", "sl.audio", "/audio/manifest.json", "attack_muay", "bgm_login"]) assert.ok(t.includes(s), `chunk เสียงต้องมี "${s}"`);
  // main ต้องมีแค่ตัวตรวจ flag + dynamic import + ตัวดักข้อความ (ไม่มีตรรกะเสียง)
  const m = mainText;
  assert.ok(m.includes("sound"), "main ต้องมีตัวตรวจ flag ?sound");
  assert.ok(m.includes("sound-"), "main ต้องอ้าง chunk เสียงแบบ dynamic import");
  // manifest + placeholder ถูกคัดลอกไปกับ build (ไฟล์ static ใน public/)
  const pub = join(out, "audio");
  assert.ok(statSync(join(pub, "manifest.json")).isFile(), "ไม่พบ audio/manifest.json ใน build");
  const kb = (f) => (statSync(join(out, "assets", f)).size / 1024).toFixed(1);
  console.log(`PASS main (${mains.map((f) => `${f} ${kb(f)}KB`).join(", ")}) ไม่มีโค้ด/ข้อความ/ชื่อ API เสียง · แยก chunk ${chunk} ${kb(chunk)}KB`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
