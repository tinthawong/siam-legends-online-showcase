// พิสูจน์ว่าเทสต์แผง "ปาร์ตี้" (ปุ่มเมนู → แผง) จับโค้ดที่ถูกแก้ผิดได้: แก้ไฟล์จริงทีละจุดชั่วคราว → รันเทสต์เบราว์เซอร์ → ต้องไม่ผ่าน → คืนไฟล์เดิมทุกครั้ง (finally)
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5195 --strictPort · node tools/mutation_party_panel_ui.mjs [พอร์ต] [กว้างxสูง]
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const port = process.argv[2] ?? "5195", size = process.argv[3] ?? "1366x768";
const K = "client/src/ui/coinMenu.ts", P = "client/src/ui/partyPanel.ts", U = "client/src/ui/partyUi.ts", L = "client/src/ui/partyLayout.ts";
// [ชื่อ, ไฟล์, ข้อความเดิม, ข้อความผิด, ตัวรัน: "t" = browser_test_party · "s" = shot_party (เช็กเลย์เอาต์)]
const MUT = [
  ["ปุ่มปาร์ตี้ไม่ต่อกับแผง (ยังเป็น 'เร็ว ๆ นี้')", K, 'it.id === "party" && party ? (party.open() || onSoon()) :', "", "t"],
  ["แผงยังไม่พร้อมแล้วไม่ขึ้น 'เร็ว ๆ นี้'", K, "(party.open() || onSoon())", "(party.open() ? undefined : undefined)", "t"],
  ["ปิดแฟล็ก (ไม่มี hook) แล้วปุ่มพัง/ไม่ขึ้น 'เร็ว ๆ นี้'", K, 'it.id === "party" && party ?', 'it.id === "party" ?', "t"],
  ["ปุ่มปาร์ตี้ไม่ toggle (เปิดอย่างเดียว)", P, "toggle(): boolean { if (root.hidden) open(); else close(); return !root.hidden; },", "toggle(): boolean { open(); return !root.hidden; },", "t"],
  ["ปุ่ม ✕ ไม่ปิดแผง", P, 'x.addEventListener("click", close);', "", "t"],
  ["Esc ไม่ปิดแผง", P, 'document.addEventListener("keydown", onKey, true);\n    timer', "timer", "t"],
  ["ส่งชื่อผิด (เติมตัวอักษร)", P, 'd.send({ t: "party_invite", name })', 'd.send({ t: "party_invite", name: name + "x" })', "t"],
  ["ปุ่ม ชวน ไม่ถูกปิดหลังชวน (กดรัวได้)", P, "b.disabled = cooling.includes(n);", "b.disabled = false;", "t"],
  ["ปาตี้ปฏิเสธแล้วปุ่มไม่คืน", P, "onError() { const now = Date.now(); for (const k of Object.keys(sent)) if (now - sent[k] < 2000) delete sent[k]; if (!root.hidden) render(true); },", "onError() {},", "t"],
  ["ช่องพิมพ์ชื่อไม่ตรวจก่อนส่ง", P, "if (!c.ok) { err.textContent = c.reason; return; }", "if (!c.ok) { err.textContent = c.reason; }", "t"],
  ["ปุ่มออกจากปาตี้ส่งข้อความผิด", P, 'd.send({ t: "party_leave" })', 'd.send({ t: "party_leave_x" } as never)', "t"],
  ["แผงไม่รีเฟรชรายชื่อผู้เล่นเอง", P, "timer = window.setInterval(() => render(), 1000);", "timer = 0;", "t"],
  ["แผงไม่สลับโหมดเมื่อเข้าปาตี้", P, "solo.hidden = !!party; inParty.hidden = !party;", "solo.hidden = false; inParty.hidden = true;", "t"],
  ["แผงเปิดแล้วไม่ซ่อนกรอบสมาชิก", U, 'onOpenChange: (open) => { frame.classList.toggle("pp-under", open); pokeLayout(); if (!open) place(); },', "onOpenChange: () => {},", "t"],
  ["สวิตช์ในแผงไม่ใช่ตัวเดียวกับตั้งค่า (ไม่ซิงก์)", U, "appendSwitch: appendSettings,", "appendSwitch: (into) => { const c = document.createElement('input'); c.type = 'checkbox'; into.appendChild(c); },", "t"],
  ["แผงวางทับของอื่น (ไม่หาช่องว่างเมื่อ chooseSlot ไม่พอ)", L, "if (alt && (alt.fits || alt.maxBottom - alt.top > slot.maxBottom - slot.top)) return alt;", "", "s"],
];
const read = (p) => readFileSync(p, "utf8");
let caught = 0, skipped = 0;
for (const [name, file, from, to, runner] of MUT) {
  const orig = read(file), nl = orig.includes("\r\n") ? "\r\n" : "\n";
  const f = from.replace(/\n/g, nl), t = to.replace(/\n/g, nl);
  if (!orig.includes(f)) { console.log(`✗ ข้าม (ไม่พบข้อความที่จะแก้ — ต้องปรับรายการ): ${name}`); skipped++; continue; }
  try {
    writeFileSync(file, orig.replace(f, t));
    const args = runner === "t" ? ["tools/browser_test_party.mjs", port, size] : ["tools/shot_party.mjs", port, process.env.TEMP ?? ".", "panel,panelParty", "932x320,852x300"];
    const r = spawnSync(process.execPath, args, { encoding: "utf8" });
    const failed = r.status !== 0;
    if (failed) caught++;
    console.log(`${failed ? "✓ จับได้" : "✗ หลุดรอด"}  ${name}`);
  } finally { writeFileSync(file, orig); }
  if (read(file) !== orig) throw new Error(`คืนไฟล์ ${file} ไม่สำเร็จ`);
}
console.log(`\nจับได้ ${caught}/${MUT.length}${skipped ? ` (ข้าม ${skipped})` : ""}`);
process.exit(caught === MUT.length ? 0 : 1);
