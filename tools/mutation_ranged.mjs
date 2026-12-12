// mutation proof ของระบบยิงไกล: แก้ของจริงทีละจุดให้ผิด เทสต์ "ต้องไม่ผ่าน" · จบแล้วคืนไฟล์เดิมเสมอ (แม้ error)
// node tools/mutation_ranged.mjs   (ทุกจุดรัน node tools/run_test_ranged.mjs ~ครั้งละ 20 วินาที)
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const RUN = "tools/run_test_ranged.mjs";
// [ชื่อ, [[ไฟล์, ข้อความเดิม, ข้อความใหม่], ...]]  — หนึ่งจุดแก้ได้หลายไฟล์ (เช่น "server เชื่อ client" ต้องแก้ทั้งตอนรับข้อความและตอนใช้)
const M = [
  // ---- 6 จุดตามสเปก ----
  ["1 ระยะผิด (ปืนระยะ 7 แทน 5)", [["shared/data/classes.json", '"attackRange": 5,\n      "name": "พลแม่นปืน"', '"attackRange": 7,\n      "name": "พลแม่นปืน"']]],
  ["2 ไม่ตรวจกำแพง (เส้นสายตาผ่านเสมอ)", [["shared/ranged.ts", "return hasLineOfSight(walkable, ax, ay, bx, by);", "return true;"]]],
  ["3 server เชื่อ client เรื่องระยะ", [
    ["server/src/MapRoom.ts", '      case "attack": {\n', '      case "attack": {\n        (p as any).claim = Number((msg as any).range) || 0;\n'],
    ["server/src/MapRoom.ts", "    if (!RANGED_ACTIVE) return PLAYER_RANGE;\n", "    if (!RANGED_ACTIVE) return PLAYER_RANGE;\n    if ((p as any).claim) return (p as any).claim;\n"],
  ]],
  ["4 ใช้ระยะไกลกับ muay (นักมวยระยะ 5)", [["shared/data/classes.json", '"attackRange": 1,\n      "name": "นักมวยไทย"', '"attackRange": 5,\n      "name": "นักมวยไทย"']]],
  ["5 ไม่หยุดตามระยะ (เดินชิดเสมอ)", [["server/src/MapRoom.ts", "if (this.inReach(p, m, range)) {", "if (cheb(p.x, p.y, m.x, m.y) <= PLAYER_RANGE) {"]]],
  ["6 สวิตช์ปิดแล้วยังทำงาน (RANGED_ACTIVE ไม่สนสวิตช์)", [["shared/rangedConfig.ts", "RANGED_ENABLED && CLASS_ACTIVE;", "CLASS_ACTIVE;"]]],
  // ---- จุดเสริม ----
  ["7 ไม่ตรวจเกินระยะใน canShoot", [["shared/ranged.ts", "if (d > range) return false;\n", ""]]],
  ["8 ถอดด่านตรวจชั้นสองใน attack()", [["server/src/MapRoom.ts", "if (RANGED_ACTIVE && !this.inReach(p, m, this.engageRange(p))) return;", ""]]],
  ["9 ถอดด่านตรวจชั้นสองใน castSkill()", [["server/src/MapRoom.ts", "if (RANGED_ACTIVE && sk && !this.inReach(p, m, this.engageRange(p))) { p.skill = null; return; }", ""]]],
  ["10 สกิลไม่อ่านระยะจากตาราง", [["shared/rangedSkill.ts", "LEARNABLE.find((s) => s.id === skillId)?.range", "undefined"]]],
  ["11 ลอดช่องแคบเฉียงได้", [["shared/ranged.ts", "if (stepX && stepY && !walkable(x + sx, y) && !walkable(x, y + sy)) return false;", ""]]],
  ["12 เดินเข้าหาด้วยกฎประชิด (ไม่ใช้ pathToShoot)", [["server/src/MapRoom.ts", "range > PLAYER_RANGE ? pathToShoot(this.map, s.x, s.y, m.x, m.y, range) : pathNear(", "pathNear("]]],
  ["13 ความเร็วกระสุนผิด (300 px/วินาที)", [["shared/rangedConfig.ts", "PROJECTILE_PX_PER_SEC = 600;", "PROJECTILE_PX_PER_SEC = 300;"]]],
  ["14 ฤๅษีไม่มีสีกระสุน", [["client/src/ranged/rangedModel.ts", "  mage: { core: 0xffffff, glow: 0x7fd0ff, tail: 0xbfe8ff, radius: 4 },\n", ""]]],
];
let survived = 0;
for (const [name, edits] of M) {
  const origs = new Map();
  try {
    let missing = false;
    for (const [file, from0, to0] of edits) {
      const orig = origs.get(file) ?? readFileSync(file, "utf8");
      origs.set(file, orig);
      const crlf = orig.includes("\r\n"), eol = (t) => (crlf ? t.replace(/\n/g, "\r\n") : t);
      const cur = readFileSync(file, "utf8");
      const from = eol(from0), to = eol(to0);
      if (cur.split(from).length !== 2) { console.log(`✗ ${name}: ข้อความเดิมต้องมีหนึ่งที่ใน ${file}`); missing = true; break; }
      writeFileSync(file, cur.replace(from, () => to));
    }
    if (missing) { survived++; continue; }
    const r = spawnSync(process.execPath, ["--no-warnings", RUN], { encoding: "utf8" });
    const killed = r.status !== 0;
    if (!killed) survived++;
    console.log(`${killed ? "KILLED  " : "SURVIVED"} ${name}`);
  } finally { for (const [file, orig] of origs) writeFileSync(file, orig); }
}
console.log(survived ? `\nมี ${survived} จุดที่เทสต์ไม่จับ` : `\nเทสต์จับได้ครบทั้ง ${M.length} จุด`);
process.exit(survived ? 1 : 0);
