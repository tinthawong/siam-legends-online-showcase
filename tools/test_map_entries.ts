// ตรวจข้อมูลจุดเข้า/ทางออกของทุกแมพ (อาการ 2: เข้าประตูแล้วเด้งกลับ/เด้งต่อทันที): ตารางทุกคู่ + เงื่อนไข
//  1) ช่องที่ผู้เล่นโผล่จริง (entryCell = ช่องเดินได้ใกล้จุดเข้าที่สุด) ต้องอยู่นอกกรอบทางออกทุกกรอบของแมพนั้นอย่างน้อย MIN_GAP ช่อง (ระยะแบบ Chebyshev จากขอบกรอบ)
//  2) ทางออกที่ชี้ไปแมพที่มีอยู่ ต้องมีจุดเข้า (entry) ชื่อนั้นในแมพปลายทางจริง (ไม่มี = ตกไปจุดเกิดปกติ)
//  3) จุดเกิด/จุดเข้าเดินถึงได้จริงและไม่อยู่ในกรอบทางออก · node tools/run_test_map_entries.mjs [--table]
import { MAPS } from "../shared/map";
import { pathTo } from "../shared/pathfind";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const MIN_GAP = 2;
const gapToRect = (x: number, y: number, e: { x0: number; y0: number; x1: number; y1: number }) => Math.max(e.x0 - x, x - e.x1, e.y0 - y, y - e.y1, 0) === 0 ? 0 : Math.max(Math.max(e.x0 - x, x - e.x1, 0), Math.max(e.y0 - y, y - e.y1, 0));
const rows: string[] = [];
for (const [id, m] of Object.entries(MAPS)) {
  // จุดเข้าทุกจุดของแมพนี้ × ทางออกทุกกรอบของแมพนี้
  for (const name of Object.keys(m.entries)) {
    const c = m.entryCell(name);
    for (const e of m.exits) {
      const g = gapToRect(c.x, c.y, e);
      rows.push(`${id}.entry[${name}] โผล่ (${c.x},${c.y}) ห่างทางออก→${e.to} ${g} ช่อง`);
      ok(g >= MIN_GAP, `${id}: จุดเข้า "${name}" โผล่ที่ (${c.x},${c.y}) ต้องห่างกรอบทางออก→${e.to} อย่างน้อย ${MIN_GAP} ช่อง (จริง ${g})`);
    }
    ok(!m.exitAt(c.x, c.y), `${id}: จุดเข้า "${name}" ไม่ตกในกรอบทางออก`);
    ok(m.isWalkable(c.x, c.y), `${id}: จุดเข้า "${name}" เดินได้`);
  }
  const s = m.spawn; ok(!m.exitAt(s.x, s.y) && m.isWalkable(s.x, s.y), `${id}: จุดเกิด (${s.x},${s.y}) เดินได้และไม่ใช่ทางออก`);
  for (const e of m.exits) {
    const dest = MAPS[e.to];
    if (!dest) { rows.push(`${id} → ${e.to} (ยังไม่มีแมพ — เส้นทางนี้ยังไม่เปิด)`); continue; }
    ok(!!e.entry && !!dest.entries[e.entry], `${id}→${e.to}: ทางออกระบุจุดเข้า "${e.entry}" ที่มีอยู่จริงในแมพปลายทาง`);
    const c = dest.entryCell(e.entry), g = dest.exits.map((x) => gapToRect(c.x, c.y, x));
    rows.push(`${id} → ${e.to}[${e.entry}] โผล่ (${c.x},${c.y}) ห่างทางออกใกล้สุดของ ${e.to} ${Math.min(...g, 99)} ช่อง`);
    // เดินจากจุดโผล่ไปยังช่องของทางออกกลับได้ (ไม่ถูกขังเมื่อเข้ามาแล้ว)
    const back = dest.exits.find((x) => x.to === id);
    if (back) { const bc = { x: back.x0, y: back.y0 }; ok(!!pathTo(dest, c.x, c.y, bc.x, bc.y) || !dest.isWalkable(bc.x, bc.y), `${e.to}: จากจุดโผล่เดินไปทางออกกลับ ${id} ได้`); }
  }
}
if (process.env.TABLE === "1") console.log(rows.join("\n"));
console.log(`ผ่าน ${pass} ข้อ ไม่ผ่าน ${fail} ข้อ`); process.exit(fail ? 1 : 0);
