// ล็อกแถวเมนูขวาบนบน PC (?pcbtn) ฝั่งโมเดล — ปุ่มไม่เล็กกว่าก่อน skill-menu (6 ช่อง ต่ำสุด 0.75) · มือถือ/สวิตช์ปิดไม่เปลี่ยน · node tools/run_ts.mjs tools/test_pc_btn.ts
import { readFileSync } from "node:fs";
import { barLayout, barOpts, planRow } from "../client/src/ui/coinBarModel";
import { pcBtnEnabled } from "../client/src/ui/pcBtnFlag";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const N = barLayout(true), OLD = barLayout(false);
const present = [...N.order];
for (const avail of [340, 345, 440, 520, 760, 2000]) {
  const pc = planRow(avail, present, barOpts(N, true)), cur = planRow(avail, present, barOpts(N, false));
  const old = planRow(avail, OLD.order, barOpts(OLD, false));   // ก่อน skill-menu
  ok(pc.s === old.s, `avail ${avail}: PC เปิด pcbtn = ขนาดปุ่มเท่าก่อน skill-menu`, [pc.s, old.s]);
  ok(pc.s >= cur.s, `avail ${avail}: ไม่เล็กกว่าปัจจุบัน`, [pc.s, cur.s]);
  // แถวแสดงตลอดเหลือ 5 ปุ่ม (หมวก/อุปกรณ์ → คลัง แล้วคลังย้ายไปบนสุดของ "เพิ่มเติม" · ผู้ใช้สั่ง 2026-10-17) และ S_MAX ลด 1.25→1.0 (commit 43f41666)
  // → PC: สกิลซ้ายสุด · ปุ่มแสดงตลอดทั้ง 5 อยู่ในแถว · ที่ไม่พอวางล้นลง "เพิ่มเติม" ตามลำดับ (จอกว้างจึงโชว์เกิน 5 ได้)
  if (pc.more) ok(pc.shown[0] === "spellbook" && pc.shown.length >= 5 && pc.shown.length === pc.slots - 1 && JSON.stringify(pc.shown.slice(0, 5)) === JSON.stringify(N.always) && pc.hidden[0] === N.order[pc.shown.length] && pc.s >= 0.75, `avail ${avail}: สกิลซ้ายสุด · ปุ่มแสดงตลอด 5 ปุ่มครบ + เพิ่มเติม (ที่เหลือลงแผงตามลำดับ) · ไม่เล็กกว่า 0.75`, pc);
  if (pc.more && pc.slots === 6) ok(pc.hidden[0] === N.more[0], `avail ${avail}: 6 ช่อง = โชว์ 5 + เพิ่มเติม (${N.more[0]} ลงแผงตัวแรก)`, pc.hidden);
}
// layout ปัจจุบัน 5 ปุ่ม + "เพิ่มเติม" = 6 ช่อง (คอมเมนต์ใน barLayout · เดิม 6+1 = 7)
ok(JSON.stringify(barOpts(N, false)) === JSON.stringify(N.opts) && N.opts.minSlots === 6 && N.opts.sMin === 0.65, "pcRestore=false (มือถือ/?pcbtn=0) = ตัวเลือกปัจจุบัน 6 ช่อง/0.65");
ok(!pcBtnEnabled("?pcbtn=0") && pcBtnEnabled("") && pcBtnEnabled("?pcbtn=1") && pcBtnEnabled("?x=1"), "pcBtnEnabled: ปิดด้วย ?pcbtn=0 เท่านั้น");
const src = readFileSync("client/src/ui/coinBar.ts", "utf8");
ok(src.includes('matchMedia("(pointer: coarse)")') && src.includes("barOpts(LAYOUT, pcRestore())"), "coinBar ใช้ตัวตรวจ pointer: coarse (ไม่ดูความกว้างจอ)");
ok(!/pcRestore[^\n]*(innerWidth|vw)/.test(src), "ตัวตรวจ PC ไม่อ้างความกว้างจอ");
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
