// เทสต์กันพัง (บั๊ก 2026-10-19): สกิลตีหมู่ทุกท่าร่ายตอนไม่มีเป้า (m = null) ต้องไม่โยน error · เดิมโหมด wave/sweep/gatling ฯลฯ อ่าน target.x ของ null
// รัน: node tools/run_ts.mjs tools/test_cast_no_target.ts
import { addMob, addPlayer, makeRoom, openSpot } from "./status_harness";
import { LEARNABLE, PATH_SKILLS } from "../shared/skillData";
import { MOBS } from "../shared/game";

let pass = 0, fail = 0;
const normal = Object.keys(MOBS).find((k) => !MOBS[k].boss && !MOBS[k].dummy && !MOBS[k].bossFight)!;
const all = [...LEARNABLE, ...PATH_SKILLS.filter((p) => !LEARNABLE.some((l) => l.id === p.id))].filter((d) => d.kind === "active" && d.target === "area");
for (const d of all) {
  const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: d.class });
  addMob(room, O.x + 1, O.y, { type: normal }); addMob(room, O.x - 1, O.y, { type: normal });
  try { room.castLearned(me.p, null, d, d.maxLevel, Date.now()); pass++; }
  catch (e) { fail++; console.log("  ✗", d.id, String(e).slice(0, 120)); }
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
