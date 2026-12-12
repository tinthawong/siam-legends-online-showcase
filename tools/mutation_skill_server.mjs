// mutation proof ของระบบสกิล (ขั้น B1): แก้โค้ดจริงทีละจุดให้ผิด แล้วเทสต์ "ต้องไม่ผ่าน" · คืนไฟล์เดิมทุกครั้ง (แม้พัง)
// node tools/mutation_skill_server.mjs   (ใช้เวลาหลายนาที: รันเทสต์ 2 รอบต่อ 1 จุด)
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const M = [
  // [ชื่อ, ไฟล์, ข้อความเดิม, ข้อความผิด, ตัวรัน]
  ["ลดระดับ/เท่าเดิมผ่านทางเรียนได้", "shared/skillRules.ts", "if (to <= cur)", "if (to < cur)"],
  ["ไม่ตรวจเลเวลขั้นต่ำ", "shared/skillRules.ts", "if (p.level < d.reqLevel)", "if (p.level < d.reqLevel - 99)"],
  ["ระดับสูงสุดเกินได้ 1", "shared/skillRules.ts", "if (to > d.maxLevel)", "if (to > d.maxLevel + 1)"],
  ["ไม่หักแต้มที่ใช้ไปแล้ว", "shared/skillRules.ts", "if (cost > skillPointsTotal(p.level) - p.spent)", "if (cost > skillPointsTotal(p.level))"],
  ["คิดราคาเต็ม to แทนส่วนต่าง", "shared/skillRules.ts", "cost += d.costPerLevel * (to - cur);", "cost += d.costPerLevel * to;"],
  ["ยอมรับสกิลเริ่มต้นเป็นสกิลเรียน/ไม่เช็กสกิลมี", "shared/skillRules.ts", "if (!d) return { ok: false, code: \"UNKNOWN_SKILL\" };", "if (!d) { writes.push({ skill, level: to }); continue; }"],
  ["ไม่ตรวจ implemented", "shared/skillRules.ts", "if (!d.implemented && !allowUn)", "if (false)"],
  ["สูตรแต้มเริ่มผิด (Lv.9 ได้แต้ม)", "shared/skillConfig.ts", "export const SKILL_POINTS_FROM_LEVEL = 10;", "export const SKILL_POINTS_FROM_LEVEL = 9;"],
  ["สวิตช์เริ่มต้นเปิด", "shared/skillConfig.ts", "export const SKILL_LEARN_ENABLED = false;", "export const SKILL_LEARN_ENABLED = true;"],
  ["สวิตช์ปิดแต่ยังโหลด/ส่ง skills", "server/src/MapRoom.ts", "    if (!SKILL_LEARN_ENABLED) return;\n    try {\n      const l = await loadSkills", "    try {\n      const l = await loadSkills"],
  ["สวิตช์ปิดแต่รับเรียน", "server/src/MapRoom.ts", "if (!SKILL_LEARN_ENABLED) { err(\"DISABLED\"); return null; }", "if (false) { err(\"DISABLED\"); return null; }"],
  ["reqId ซ้ำประมวลผลใหม่", "server/src/MapRoom.ts", "    if (prev) {                                                   // คำขอซ้ำ", "    if (false && prev) {                                                   // คำขอซ้ำ"],
  ["ไม่กันคำขอซ้อนระหว่างบันทึก", "server/src/MapRoom.ts", "if (s.busy) { if (s.busy !== raw) err(\"BUSY\"); return null; }", ""],
  ["ไม่จำกัดอัตรา", "server/src/MapRoom.ts", "if (s.times.length >= SKILL_RATE.max)", "if (s.times.length >= 99999)"],
  ["รีเซ็ตได้ทั้งที่มีเป้าหมาย", "server/src/MapRoom.ts", "if (p.dead || p.target || p.auto || p.skill || now < p.dashEndAt) return true;", "if (p.dead || p.auto || p.skill || now < p.dashEndAt) return true;"],
  ["รีเซ็ตได้ทั้งที่ถูกตีเมื่อกี้", "server/src/MapRoom.ts", "if (now - (p.hurtAt ?? -Infinity) < SKILL_RESET_SAFE_MS) return true;", ""],
  ["รีเซ็ตได้ทั้งที่มอนไล่อยู่", "server/src/MapRoom.ts", "for (const m of this.mobs.values()) if (m.aggro === p.id) return true;\n    return false;\n  }\n\n  /** ด่านร่วม", "return false;\n  }\n\n  /** ด่านร่วม"],
  ["รีเซ็ตไม่หักเบี้ย", "server/src/MapRoom.ts", "    p.money -= plan.cost;                                    // หักก่อนบันทึก", "    // (ไม่หัก)                                    // หักก่อนบันทึก"],
  ["บันทึกล้มแล้วไม่คืนเบี้ย", "server/src/MapRoom.ts", "p.money += plan.cost; s.busy = null;", "s.busy = null;"],
  ["รีเซ็ตไม่เคลียร์ skillReady ของสกิลที่เรียน", "server/src/MapRoom.ts", "for (const d of LEARNABLE) delete p.skillReady[d.id];", ""],
  ["รีเซ็ตล้าง skillReady สกิลเริ่มต้นด้วย (ข้ามคูลดาวน์)", "server/src/MapRoom.ts", "for (const d of LEARNABLE) delete p.skillReady[d.id];", "p.skillReady = {};"],
  ["mobAttack ไม่บันทึก hurtAt", "server/src/MapRoom.ts", "    p.hurtAt = now;\n", ""],
  ["รีเซ็ตไม่ลบแถวใน D1", "server/src/skillStore.ts", "\"DELETE FROM character_skills WHERE user_id = ?\"", "\"DELETE FROM character_skills WHERE user_id = ? AND 1 = 0\""],
  ["เรียนไม่อัปเดตแต้มที่ใช้ใน D1", "server/src/skillStore.ts", "UPDATE characters SET skill_points_spent = ? WHERE user_id = ?\").bind(newSpent, userId)", "UPDATE characters SET skill_points_spent = ? WHERE user_id = ?\").bind(0, userId)"],
  ["ราคารีเซ็ตผิด (50,000)", "shared/skillConfig.ts", "export const SKILL_RESET_COST = 100_000;", "export const SKILL_RESET_COST = 50_000;"],
  ["รีเซ็ตโดยไม่ตรวจว่าเบี้ยพอ", "shared/skillRules.ts", "if (p.money < cost) return { ok: false, code: \"NOT_ENOUGH_MONEY\" };", ""],
  ["รีเซ็ตทั้งที่ยังไม่ได้เรียนอะไร", "shared/skillRules.ts", "if (p.spent <= 0) return { ok: false, code: \"NOTHING_TO_RESET\" };", ""],
  ["สกิลเริ่มต้นเปลี่ยนตัวเลข (หมัดรัว power)", "shared/data/skills.json", "\"hits\": 4, \"power\": 0.6", "\"hits\": 4, \"power\": 0.7"],
  ["สกิลเริ่มต้นเปลี่ยนคูลดาวน์ (หมัดทอง)", "shared/data/skills.json", "\"cooldownMs\": 6000", "\"cooldownMs\": 5000"],
  ["ข้อมูลตารางไม่ตรง (muay_v1_a1 ดาเมจระดับ 3)", "shared/data/skills.json", "\"values\": [280, 300, 320, 340, 360]", "\"values\": [280, 300, 321, 340, 360]"],
  ["สกิลที่ต้องเรียนหลุดเข้า SKILLS (ใช้ผ่านข้อความ skill ได้)", "shared/skills.ts", "starters.map(", "[...starters, { id: \"a1\", name: \"x\", key: \"3\", sp: 0, cooldownMs: 0, hits: 1, power: 1, fx: \"flurry\" }].map("],
  ["bundle: main ลากข้อมูลสกิลที่ต้องเรียน (default import)", "shared/skills.ts", "import { starters } from \"./data/skills.json\";", "import ALL from \"./data/skills.json\";\nconst starters = ALL.starters;\nconsole.log(ALL);", "tools/run_test_skill_bundle.mjs"],
];

let survived = 0;
for (const [name, file, from0, to0, runner] of M) {
  const orig = readFileSync(file, "utf8");
  const crlf = orig.includes("\r\n"), eol = (t) => (crlf ? t.replace(/\n/g, "\r\n") : t);   // ไฟล์ CRLF: ข้อความหลายบรรทัดต้องแป
  const from = eol(from0), to = eol(to0);
  if (!orig.includes(from)) { console.log(`✗ ${name}: ไม่พบข้อความเดิมใน ${file} (สคริปต์ mutation ล้าสมัย)`); survived++; continue; }
  try {
    writeFileSync(file, orig.replace(from, to));
    const r = spawnSync(process.execPath, [runner ?? "tools/run_test_skill_server.mjs"], { encoding: "utf8" });
    const killed = r.status !== 0;
    if (!killed) survived++;
    console.log(`${killed ? "KILLED  " : "SURVIVED"} ${name}  [${file}]`);
  } finally { writeFileSync(file, orig); }
}
console.log(survived ? `\nมี ${survived} จุดที่เทสต์ไม่จับ` : `\nเทสต์จับได้ครบทั้ง ${M.length} จุด`);
process.exit(survived ? 1 : 0);
