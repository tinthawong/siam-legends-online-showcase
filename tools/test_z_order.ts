// ทดสอบลำดับ z-index ของชั้นหน้าจอ (อ่านจากซอร์ส CSS จริง) — node tools/run_test_z_order.mjs [โฟลเดอร์รากของซอร์ส]
// ลำดับที่กำหนด: แชท < หน้าต่างหลัก (ตั้งค่า ตีบวก สเตตัส อุปกรณ์ กระเป๋า ร้านเบี้ย โทนสี) ≤ ฉากมืดของแผนที่โลก < แผนที่โลก < รางวัลเควส < ป๊อปอัพ/โทสต์/การ์ดเควส < ขาดการเชื่อมต่อ
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const ROOT = process.argv[2] ?? ".";
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const HTML = read("client/index.html");

// ตัวแปรชั้นใน :root ของ index.html
const vars: Record<string, number> = {};
for (const m of HTML.matchAll(/--z-([\w-]+):\s*(-?\d+)\s*;/g)) vars[m[1]] = Number(m[2]);

/** แปลงค่า z-index ("6", "var(--z-win, 6)") เป็นตัวเลข */
function num(v: string): number {
  const t = v.trim(), m = t.match(/^var\(--z-([\w-]+)\s*,\s*(-?\d+)\)$/);
  if (m) return m[1] in vars ? vars[m[1]] : Number(m[2]);
  assert.match(t, /^-?\d+$/, `ค่า z-index แปลกไป: ${v}`);
  return Number(t);
}
/** z-index ของกฎที่ขึ้นต้นด้วย selector (ตัวอักษรตรง ๆ) ในไฟล์ */
function z(file: string, selector: string): number {
  const esc = selector.replace(/[.*+?^${}()|[\]\\#]/g, "\\$&");
  const m = read(file).match(new RegExp(`(?:^|[\\s,}])${esc}\\s*\\{[^}]*?z-index:\\s*([^;}]+)`, "m"));
  assert.ok(m, `ไม่พบกฎ ${selector} ที่มี z-index ใน ${file}`);
  return num(m[1]);
}

const IDX = "client/index.html", CHAT = "client/src/ui/chatStyles.ts";
const chat = [z(CHAT, "#chat"), z(CHAT, "#chat-coin")];
const wins: Record<string, number> = {
  "ตั้งค่า/ตีบวก/ร้านเบี้ย (.panel-pop)": z(IDX, ".panel-pop"),
  "สเตตัส": z(IDX, "#stat-panel"),
  "กระเป๋า": z(IDX, "#bag.inv"),
  "อุปกรณ์": z("client/src/ui/equipTheme.ts", "#equip-panel.ew-on"),
  "โทนสี": z("client/src/ui/toneWindow.ts", "#${TONE_PANEL_ID}.tw-on"),
  "ตัวห่อเลื่อนสเตตัส (มือถือ)": z(IDX, "#stat-scroll"),
  "ตัวห่อเลื่อนกระเป๋า (มือถือ)": z(IDX, "#bag-scroll"),
};
// หน้าต่างสกิล (#skill-panel, ?skillui=2): ใช้ชั้นของ .panel-pop (--z-win) — ต้องไม่ตั้ง z-index เอง และเปลือกต้องมีคลาส panel-pop
assert.doesNotMatch(read("client/src/ui/skillWindow.css"), /(?:#skill-panel[^{}]*|\.sk2)\s*\{[^}]*z-index\s*:/, "skillWindow.css ห้ามตั้ง z-index เองที่ตัวหน้าต่าง (z-index ย่อยภายในได้ เพราะอยู่ใน stacking context ของหน้าต่าง) (ใช้ชั้นของ .panel-pop)");
assert.match(read("client/src/ui/skillWindowFlag.ts"), /className = "window panel-pop frame-lacquer"/, "เปลือก #skill-panel ต้องมี panel-pop");
wins["สกิล (#skill-panel = .panel-pop)"] = wins["ตั้งค่า/ตีบวก/ร้านเบี้ย (.panel-pop)"];
const wmCss = read("client/src/ui/worldMap.css");
const wm = num(wmCss.match(/--wm-z:\s*([^;]+);/)![1]);
const wmOld = z(IDX, "#map-panel");
const dim = z("client/src/ui/worldMap.css", ".wm-backdrop");
const popups: Record<string, number> = {
  "โทสต์": z(IDX, "#toast"),
  "การ์ดเควสเด้ง": z("client/src/ui/questAuto.ts", "#qa-card"),
  "หน้าต่างสลบ (#ko)": z(IDX, "#ko"),
  "กล่องขาดการเชื่อมต่อ (#dc)": z(IDX, "#dc"),
};
const reward = z(IDX, "#qreward");
const chatFull = z(CHAT, "#chat.mf");

for (const [k, v] of Object.entries(wins)) for (const c of chat) assert.ok(v > c, `${k} (${v}) ต้องอยู่เหนือแชท (${c})`);
pass(`หน้าต่างหลักทุกบาน (${Object.keys(wins).length} ชั้น) อยู่เหนือแชท #chat/#chat-coin (${chat.join("/")}) · หน้าต่าง ${[...new Set(Object.values(wins))].join("/")}`);
assert.equal(wm, wmOld, "แผนที่โลกใหม่/เดิมต้องชั้นเดียวกัน");
for (const [k, v] of Object.entries(wins)) assert.ok(wm > v, `แผนที่โลก (${wm}) ต้องอยู่เหนือ ${k} (${v})`);
assert.ok(dim >= Math.max(...Object.values(wins)) && dim < wm, `ฉากมืดแผนที่ (${dim}) ต้องอยู่ ≥ หน้าต่างอื่น และ < แผนที่ (${wm})`);
pass(`แผนที่โลก (${wm}) อยู่เหนือหน้าต่างหลักทุกบาน · ฉากมืด (${dim}) อยู่ระหว่างหน้าต่างหลักกับแผนที่ (ทำให้หน้าต่างอื่นมืดลงเหมือนเดิม)`);
assert.ok(reward > wm, `ป๊อปอัพรางวัล (${reward}) ต้องอยู่เหนือแผนที่ (${wm})`);
for (const [k, v] of Object.entries(popups)) assert.ok(v > wm && v >= reward, `${k} (${v}) ต้องอยู่เหนือแผนที่ (${wm}) และรางวัล (${reward})`);
pass(`รางวัลเควส (${reward}) และ ${Object.entries(popups).map(([k, v]) => `${k} ${v}`).join(", ")} อยู่เหนือหน้าต่างหลักและแผนที่โลก`);
assert.ok(chatFull >= wm - 0 && chatFull > Math.max(...Object.values(wins)), `แชทโหมดเต็ม (${chatFull}) ต้องอยู่เหนือหน้าต่างหลัก`);
// โทสต์ยกเป็น 60 ให้อยู่เหนือหน้าเลือกตัวละคร (#charselect 50) ตั้งใจ (commit 32575a69 2026-10-17) → เมนู/โมดอลแชทต้องเหนือป๊อปอัพอื่นทั้งหมด ยกเว้นโทสต์
const popupsNoToast = Object.entries(popups).filter(([k]) => k !== "โทสต์").map(([, v]) => v);
assert.ok(z(CHAT, ".chat-pop") > Math.max(...popupsNoToast) && z(CHAT, ".chat-modal") > z(CHAT, ".chat-pop"), "เมนู/โมดอลของแชทต้องอยู่เหนือป๊อปอัพ (ยกเว้นโทสต์)");
assert.ok(popups["โทสต์"] > z(CHAT, ".chat-modal"), "โทสต์อยู่เหนือทุกชั้น (รวมโมดอลแชท) เพื่อให้ข้อความแจ้งเตือนไม่ถูกบัง");
pass(`แชทโหมดเต็ม (${chatFull}) เหนือหน้าต่างหลัก · เมนู/โมดอลแชท (${z(CHAT, ".chat-pop")}/${z(CHAT, ".chat-modal")}) เหนือป๊อปอัพอื่น · โทสต์ (${popups["โทสต์"]}) บนสุด`);
console.log(`ผ่านทั้งหมด ${n} กลุ่ม`);
