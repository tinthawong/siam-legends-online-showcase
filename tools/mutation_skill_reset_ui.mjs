// พิสูจน์ว่าเทสต์ UI "รีเซ็ตสกิลทั้งหมด" จับโค้ดที่ถูกแก้ผิดได้: แก้ไฟล์จริงทีละจุดชั่วคราว → รันเทสต์เบราว์เซอร์ (หน้าพรีวิว ?test=1) → ต้องไม่ผ่าน → คืนไฟล์เดิมทุกครั้ง (finally)
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5195 --strictPort · node tools/mutation_skill_reset_ui.mjs [พอร์ต]
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const port = process.argv[2] ?? "5195";
const W = "client/src/ui/skillWindow.ts", M = "client/src/ui/skillWindowModel.ts";
const MUT = [
  ["ส่ง skill_reset ทันทีที่กดปุ่ม โดยไม่รอยืนยัน", W, 'resetAllBtn.addEventListener("click", () => {', 'resetAllBtn.addEventListener("click", () => { void deps.reset?.();'],
  ["ปุ่ม ยกเลิก ในกล่องยืนยันยังส่ง skill_reset", W, 'no.addEventListener("click", closeDlg);', 'no.addEventListener("click", () => { void deps.reset?.(); closeDlg(); });'],
  ["ปุ่มเก่า (ยกเลิกการเลือก) ยังส่ง skill_reset", W, 'resetBtn.addEventListener("click", () => { st = M.reset(st); paint(); });', 'resetBtn.addEventListener("click", () => { void deps.reset?.(); st = M.reset(st); paint(); });'],
  ["ราคาที่แสดงผิด (x2)", M, "`รีเซ็ตสกิล (${fmtN(cost)} เบี้ย)`", "`รีเซ็ตสกิล (${fmtN(cost * 2)} เบี้ย)`"],
  ["เปิดปุ่มทั้งที่เบี้ยไม่พอ", M, "  if (money < cost) return { ok: false, reason: `เบี้ยไม่พอ (ต้องมี ${fmtN(cost)} เบี้ย)` };\n", ""],
  ["เปิดปุ่มทั้งที่ไม่มีสกิลที่บันทึก", M, '  if (spentSaved(defs, st) <= 0) return { ok: false, reason: "ยังไม่ได้เรียนสกิลใด" };\n', ""],
  ["แสดงปุ่มทั้งที่ server ไม่ส่งราคา (สวิตช์ปิด)", W, "|| !(rc > 0);", "|| false;"],
  ["กล่องยืนยันไม่บอกราคา", M, "`จ่าย ${fmtN(cost)} เบี้ย`", '"จ่ายเบี้ย"'],
  ["สำเร็จแล้วไม่ล้างสกิลที่บันทึก", W, "st = M.afterReset(st);", "/* ไม่ล้าง */"],
];
const read = (p) => readFileSync(p, "utf8");
let caught = 0;
for (const [name, file, from, to] of MUT) {
  const orig = read(file), nl = orig.includes("\r\n") ? "\r\n" : "\n";
  const f = from.replace(/\n/g, nl), t = to.replace(/\n/g, nl);
  if (!orig.includes(f)) { console.log(`✗ ข้าม (ไม่พบข้อความที่จะแก้ — ต้องปรับรายการ): ${name}`); continue; }
  try {
    writeFileSync(file, orig.replace(f, t));
    const r = spawnSync(process.execPath, ["tools/browser_test_skill_window.mjs", port, "1366x768"], { encoding: "utf8" });
    const failed = r.status !== 0;
    if (failed) caught++;
    console.log(`${failed ? "✓ จับได้" : "✗ หลุดรอด"}  ${name}`);
  } finally { writeFileSync(file, orig); }
  if (read(file) !== orig) throw new Error(`คืนไฟล์ ${file} ไม่สำเร็จ`);
}
console.log(`\nจับได้ ${caught}/${MUT.length}`);
process.exit(caught === MUT.length ? 0 : 1);
