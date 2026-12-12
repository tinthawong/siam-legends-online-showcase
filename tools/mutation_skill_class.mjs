// mutation proof ของ "สกิลแยกสายอาชีพ" (ระบบอาชีพ ขั้น 5): แก้โค้ดจริงทีละจุดให้ผิด แล้วเทสต์ "ต้องไม่ผ่าน" · จบแล้วคืนไฟล์เดิมเสมอ
// node tools/mutation_skill_class.mjs   (รันเทสต์ class 3 รอบ / skill_window / skill_server ต่อ 1 จุด ใช้เวลาหลายนาที)
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const CLASS = "tools/run_test_class.mjs", WINDOW = "tools/run_test_skill_window.mjs", SERVER = "tools/run_test_skill_server.mjs";
const M = [
  // [ชื่อ, ไฟล์, ข้อความเดิม, ข้อความผิด, ตัวรัน]
  ["ไม่กรองสายตอนเรียน (ใครก็เรียนสกิลสายอื่นได้)", "shared/skillRules.ts", "if (p.cls !== undefined && !skillAllowed(d, p.cls))", "if (false)", CLASS],
  ["ไม่มีอาชีพแต่ได้รหัส WRONG_CLASS แทน NO_CLASS", "shared/skillRules.ts", 'code: p.cls === null ? "NO_CLASS" : "WRONG_CLASS"', 'code: "WRONG_CLASS"', CLASS],
  ["สายอื่นได้รหัส NO_CLASS แทน WRONG_CLASS", "shared/skillRules.ts", 'code: p.cls === null ? "NO_CLASS" : "WRONG_CLASS"', 'code: "NO_CLASS"', CLASS],
  ["สกิลสาย all ถูกกรองทิ้ง", "shared/skillRules.ts", 'd.class === "all" || (effClass !== null && d.class === effClass)', "(effClass !== null && d.class === effClass)", CLASS],
  ["ไม่มีอาชีพเรียนสายได้ (null ถูกมองเป็นผ่าน)", "shared/skillRules.ts", 'd.class === "all" || (effClass !== null && d.class === effClass)', 'd.class === "all" || effClass === null || d.class === effClass', CLASS],
  ["server ไม่ส่งอาชีพของผู้เล่นเข้าด่านเรียน", "server/src/MapRoom.ts", "spent: s.spent, cls: skillClassOf(p.cls) }, msg.changes)", "spent: s.spent }, msg.changes)", CLASS],
  ["server ส่งสกิลทุกสายให้ผู้เล่น", "server/src/MapRoom.ts", "defs: wireFor(skillClassOf(p.cls)),", 'defs: wireFor("muay"),', CLASS],
  ["เลือกอาชีพแล้วไม่ส่งสกิลสายใหม่", "server/src/MapRoom.ts", "    this.skillSync(p);                                                         // สกิลของสายใหม่ (สวิตช์สกิลปิด = ไม่ทำอะไร)\n", "", CLASS],
  ["ระบบอาชีพปิดแล้วผู้เล่นไม่ใช่สายมวย (สกิลเดิมหาย)", "shared/skillRules.ts", '(classActive ? (cls ?? null) : "muay")', "(cls ?? null)", SERVER],
  ["หน้าต่างสกิลไม่กรองสายตามอาชีพ", "client/src/ui/skillWindowModel.ts", 'd.cls === undefined || d.cls === "all" || (cls !== null && d.cls === cls)', "true", WINDOW],
  ["หน้าต่างสกิลไม่มีอาชีพแต่เห็นสกิลสาย", "client/src/ui/skillWindowModel.ts", "(cls !== null && d.cls === cls)", "(d.cls === cls || cls === null)", WINDOW],
  ["ข้อความหน้าต่างไม่มีอาชีพผิด", "client/src/ui/skillWindowModel.ts", "cls === null ? NO_CLASS_TEXT :", "cls === undefined ? NO_CLASS_TEXT :", WINDOW],
  ["ค่าต่อระดับไม่อ่านจาก values (กลับเป็นเส้นตรง)", "client/src/ui/skillWindowModel.ts", "e.values && e.values[level - 1] !== undefined ? e.values[level - 1] : ", "", WINDOW],
  ["ไอคอนสกิล: โฟลเดอร์ผิด (ภาพไม่ถูกเสิร์ฟ)", "client/src/ui/skillIcons.ts", 'export const SKILL_ICON_DIR = "/ui/skill/icons/";', 'export const SKILL_ICON_DIR = "/ui/skill/icon/";', WINDOW],
  ["ไอคอนสกิล: ต่อเข้า URLS ไม่ครบ (ตกตัวสุดท้าย)", "client/src/ui/skillIcons.ts", "for (const id of SKILL_ICON_IDS_V1) SKILL_ICON_URLS", "for (const id of SKILL_ICON_IDS_V1.slice(0, -1)) SKILL_ICON_URLS", WINDOW],
  ["ไอคอนสกิล: การ์ดเล็กใช้ภาพ 96 แทน 48", "client/src/ui/skillIcons.ts", "if (size === \"sm\")", "if (false)", WINDOW],
  ["ไอคอนสกิล: รายการไอคอนไม่ตรงข้อมูล (ชื่อสายผิด)", "client/src/ui/skillIcons.ts", '["muay", "gunner", "hermit", "dual"]', '["muay", "gun", "hermit", "dual"]', WINDOW],
  ["ข้อมูลตาราง: ดาเมจพายุกระสุนผิด", "shared/data/skills.json", '"values": [36, 39, 43, 47, 50]', '"values": [36, 39, 43, 47, 51]', SERVER],
];

let survived = 0;
for (const [name, file, from0, to0, runner] of M) {
  const orig = readFileSync(file, "utf8");
  const crlf = orig.includes("\r\n"), eol = (t) => (crlf ? t.replace(/\n/g, "\r\n") : t);
  const from = eol(from0), to = eol(to0);
  if (!orig.includes(from)) { console.log(`✗ ${name}: ไม่พบข้อความเดิมใน ${file} (สคริปต์ mutation ล้าสมัย)`); survived++; continue; }
  try {
    writeFileSync(file, orig.replace(from, to));
    const r = spawnSync(process.execPath, [runner], { encoding: "utf8" });
    const killed = r.status !== 0;
    if (!killed) survived++;
    console.log(`${killed ? "KILLED  " : "SURVIVED"} ${name}  [${file}]`);
  } finally { writeFileSync(file, orig); }
}
console.log(survived ? `\nมี ${survived} จุดที่เทสต์ไม่จับ` : `\nเทสต์จับได้ครบทั้ง ${M.length} จุด`);
process.exit(survived ? 1 : 0);
