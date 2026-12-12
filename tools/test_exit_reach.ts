// เทสต์พื้นที่วาปของทางออก (GameMap.reach): ขยายเข้าด้านในแมพ/ด้านข้างจากกรอบทางออกที่ชิดขอบ เพื่อกดเข้าง่ายบนมือถือ
// รัน: node tools/run_test_exit_reach.mjs
import { EXIT_REACH_IN, EXIT_REACH_SIDE, MAPS, getMap } from "../shared/map";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

group("ทุกแมพ: พื้นที่วาปครอบกรอบเดิม ไม่ครอบจุดเกิด/จุดเข้า และอยู่ในแมพ");
const report: string[] = [];
for (const id of Object.keys(MAPS)) {
  const M = getMap(id);
  M.exits.forEach((e, i) => {
    const r = M.exitReach(i);
    ok(r.x0 <= e.x0 && r.y0 <= e.y0 && r.x1 >= e.x1 && r.y1 >= e.y1, `${id} → ${e.to}: ครอบกรอบเดิม`, { e, r });
    ok(r.x0 >= 0 && r.y0 >= 0 && r.x1 < M.W && r.y1 < M.H, `${id} → ${e.to}: อยู่ในแมพ`, r);
    const guard = [M.spawn, ...Object.values(M.entries)];
    ok(!guard.some((g) => g.x >= r.x0 && g.x <= r.x1 && g.y >= r.y0 && g.y <= r.y1), `${id} → ${e.to}: ไม่ครอบจุดเกิด/จุดเข้า (ไม่วาปกลับทันที)`, r);
    ok(r.x1 - r.x0 <= (e.x1 - e.x0) + 2 * EXIT_REACH_SIDE + EXIT_REACH_IN && r.y1 - r.y0 <= (e.y1 - e.y0) + 2 * EXIT_REACH_SIDE + EXIT_REACH_IN, `${id} → ${e.to}: ไม่ขยายเกินกำหนด`, r);
    // exitAt ตรงกับพื้นที่ขยาย
    ok(M.exitAt(r.x0, r.y0)?.to === e.to && M.exitAt(r.x1, r.y1)?.to === e.to, `${id} → ${e.to}: exitAt ใช้พื้นที่ขยาย`);
    report.push(`${id} → ${e.to}: ${e.x1 - e.x0 + 1}×${e.y1 - e.y0 + 1} → ${r.x1 - r.x0 + 1}×${r.y1 - r.y0 + 1} ช่อง`);
  });
}
console.log(report.map((l) => "  " + l).join("\n"));

group("ผู้เล่นเดินเข้าช่องที่ขยายแล้วถูกนับเป็นทางออก (ตัวอย่างแมพนครสุวรรณ ทางออกใต้)");
{
  const M = getMap("nakhon-suwan"), e = M.exits[0], r = M.exitReach(0);
  ok(r.y0 < e.y0 && r.y1 === e.y1, "ทางออกชิดขอบล่าง: ขยายขึ้นด้านบน (เข้าในแมพ)", { e, r });
  ok(!!M.exitAt(e.x0, e.y0 - 1) || r.y0 === e.y0, "ช่องเหนือกรอบเดิม 1 ช่องถูกนับเป็นทางออก");
  ok(!M.exitAt(r.x0 - 1, e.y0) && !M.exitAt(e.x0, r.y0 - 1), "นอกพื้นที่ขยายไม่ใช่ทางออก");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
