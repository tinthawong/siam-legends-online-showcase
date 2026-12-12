// ตรวจ "ไม่เปิด ?class=1 = ไม่โหลดโค้ดหน้าเลือกอาชีพ/ร้านชุดมือใหม่": build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist)
// ข้อมูลครู/คำพูด/ข้อความกล่องยืนยัน/CSS ต้องอยู่ใน chunk classUi-*.js ที่ main อ้างด้วย dynamic import เท่านั้น
// node tools/run_test_class_bundle.mjs (~30 วิ)
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const out = mkdtempSync(join(tmpdir(), "class-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const chunk = files.find((f) => /^classUi-.*\.js$/.test(f));
  assert.ok(chunk, `ต้องมี chunk แยกของหน้าเลือกอาชีพ แต่พบ: ${files.filter((f) => /class/i.test(f)).join(",") || "ไม่มี"}`);
  const mains = files.filter((f) => /^index-.*\.(js|css)$/.test(f));
  const mainJs = mains.find((f) => f.endsWith(".js")); assert.ok(mainJs, "ไม่พบ main js");
  // ข้อความ/คลาสที่มีเฉพาะในหน้าเลือกอาชีพ/ร้าน/ข้อมูลครู ต้องไม่อยู่ใน main
  const FORBIDDEN = ["เปลี่ยนไม่ได้ตลอดไป", "ชุดเริ่มต้นที่จะได้รับ", "หมัดเข่าศอกไม่ได้ฝึกกันวันเดียว", "ปืนคาบศิลาไม่ใช่ของเล่นเด็ก", "ไม้เท้าฤๅษีต้องถือด้วยใจที่สงบ", "ดาบสองเล่มต้องใช้ทั้งสองมือ", "ของมือใหม่ราคาย่อมเยา", "cls-card", "cls-ov", "ท่านเลือกอาชีพไปแล้ว", "ชุดมือใหม่ขายให้เลเวล", "secPerKill", "ร้านพ่อค้าอาวุธ", "กฎดรอปอุปกรณ์จากมอน", "ITEM_SOURCES", "accHigh"];
  for (const f of mains) { const t = read(f); for (const s of FORBIDDEN) assert.ok(!t.includes(s), `main (${f}) มี "${s}" ทั้งที่ควรอยู่ใน chunk ของระบบอาชีพ`); }
  const t = read(chunk);
  for (const s of ["เปลี่ยนไม่ได้ตลอดไป", "cls-card", "choose_class", "shop_buy"]) assert.ok(t.includes(s), `chunk classUi ต้องมี "${s}"`);
  // ข้อมูลครู (classes.json) ใช้ร่วมกับหน้าเลือกสายอาชีพใหม่ (classPick) → rollup แยกเป็น chunk ร่วมของตัวเอง: ต้องอยู่ใน chunk ที่ไม่ใช่ main อย่างน้อยหนึ่งอัน
  const nonMain = files.filter((f) => f.endsWith(".js") && !mains.includes(f));
  for (const s of ["หมัดเข่าศอกไม่ได้ฝึกกันวันเดียว", "ของมือใหม่ราคาย่อมเยา"]) assert.ok(nonMain.some((f) => read(f).includes(s)), `ข้อมูลครู/ร้าน "${s}" ต้องอยู่ใน chunk ที่ไม่ใช่ main`);
  // หน้าเลือกสายอาชีพที่เด้งเอง (?classpick=0 ปิด) แยก chunk ของตัวเอง ไม่อยู่ใน main
  const pickChunk = files.find((f) => /^classPick-.*\.js$/.test(f));
  assert.ok(pickChunk, "ต้องมี chunk แยกของหน้าเลือกสายอาชีพ (classPick)");
  for (const f of mains) for (const s of ["เลือกสายอาชีพของคุณ", "cpk-stage", "บอทกำลังพาคุณไปหา"]) assert.ok(!read(f).includes(s), `main (${f}) มี "${s}" ทั้งที่ควรอยู่ใน chunk classPick`);
  for (const s of ["เลือกสายอาชีพของคุณ", "choose_class"]) assert.ok(read(pickChunk).includes(s), `chunk classPick ต้องมี "${s}"`);
  for (const bad of ["secPerKill", "กฎดรอปอุปกรณ์จากมอน", "accHigh", "minBossLevel"]) assert.ok(!t.includes(bad), `chunk classUi ต้องไม่มีข้อมูลร้าน/ดรอปฝั่ง server ("${bad}")`);
  for (const f of files.filter((x) => x.endsWith(".js"))) for (const bad of ["secPerKill", "กฎดรอปอุปกรณ์จากมอน", "minBossLevel"]) assert.ok(!read(f).includes(bad), `${f} มีข้อมูลร้าน/ดรอปที่ควรอยู่ฝั่ง server เท่านั้น ("${bad}")`);
  const mj = read(mainJs);
  assert.ok(mj.includes("classUi-"), "main ต้องอ้าง chunk ของระบบอาชีพแบบ dynamic import");
  assert.ok(!mj.includes("choose_class") && !mj.includes("shop_buy"), "main ไม่ส่งคำสั่งอาชีพเอง (อยู่ใน chunk)");
  assert.ok(mj.includes("classPick-"), "main ต้องอ้าง chunk หน้าเลือกสายอาชีพแบบ dynamic import");
  // ซอร์ส main.ts: โหลดโมดูลอาชีพแบบ dynamic หลังตรวจ ?class=1 เท่านั้น · ไม่ฮาร์ดโค้ดชื่ออาชีพแล้ว
  const src = readFileSync("client/src/main.ts", "utf8");
  assert.ok(/import\("\.\/ui\/classUi"\)/.test(src) && !/from "\.\/ui\/classUi"/.test(src), "main.ts ต้อง import classUi แบบ dynamic เท่านั้น");
  assert.ok(src.indexOf("classEnabled(location.search)") > 0 && src.indexOf("classEnabled(location.search)") < src.indexOf('import("./ui/classUi").then'), "main.ts ต้องตรวจ ?class=1 ก่อนโหลดโมดูลอาชีพ");
  assert.ok(src.includes("classNameOf(lastStats?.cls)") && !src.includes('className: "นักมวยไทย"'), "หน้าต่างสกิลใช้ชื่ออาชีพจาก stats (ไม่ฮาร์ดโค้ดนักมวยไทย)");
  assert.ok(/m\.t === "class_dialog" \|\| m\.t === "shop_open"\) quests\.dialog/.test(src), "ไม่เปิด ?class=1 → ครู/ร้านกลับเป็นบทสนทนาเดิม");
  const kb = (f) => (statSync(join(out, "assets", f)).size / 1024).toFixed(1);
  console.log(`PASS main (${mains.map((f) => `${f} ${kb(f)}KB`).join(", ")}) ไม่มีโค้ด/ข้อความ/CSS/ข้อมูลครูของระบบอาชีพ · แยก chunk ${chunk} ${kb(chunk)}KB`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
