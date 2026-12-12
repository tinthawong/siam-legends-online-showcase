// ผู้ใช้สั่ง 2026-10-30: แต้มค่าพลังได้ตั้งแต่เลเวลอัปครั้งแรก (เดิมเริ่ม Lv.16) · ผู้เล่นเดิมได้แต้มว่างเพิ่มโดยไม่ถูกรีเซ็ต · มอนปากอ่าวพลังโจมตี ×0.5
import { MOBS, STAT_KEYS, newStats, normalizeStatsForRule, statPointsForLevel, statPointsTotal } from "../shared/game";
import MONSTERS from "../shared/data/monsters.json";
let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
ok(statPointsForLevel(2) === 1 && statPointsTotal(1) === 0 && statPointsTotal(5) === 4 && statPointsTotal(250) === 249, "1 แต้มต่อเลเวลตั้งแต่ Lv.2 · Lv.250 = 249");
// ผู้เล่นเดิม Lv.100 กติกาเก่า (85 แต้ม): อัป STR 60 + ว่าง 25 → ได้ว่างเพิ่ม 14 ค่าที่อัปคงเดิม
const st = { ...newStats(), str: 65 }, r = normalizeStatsForRule(100, st, 25);
ok(!r.reset && r.st.str === 65 && r.points === 39, "ข้อมูลกติกาเก่า: เติมแต้มว่าง 14 ไม่รีเซ็ต", r);
ok(normalizeStatsForRule(100, r.st, r.points).points === 39, "ทำซ้ำได้ผลเดิม (ไม่เติมซ้ำ)");
const lo = normalizeStatsForRule(10, newStats(), 0);
ok(!lo.reset && lo.points === 9, "Lv.10 เดิมไม่มีแต้ม → ได้ว่าง 9", lo);
const bad = normalizeStatsForRule(50, { ...newStats(), str: 99 }, 50);
ok(bad.reset && bad.points === 49 && STAT_KEYS.every((k) => bad.st[k] === 5), "ข้อมูลไม่ตรงทั้งสองกติกา = รีเซ็ตเหมือนเดิม", bad);
// พลังโจมตีมอน: ปากอ่าว ×0.5 · แมพอื่นเท่าเดิม
const byId = new Map(Object.values(MOBS).map((d) => [d.name, d]));
import { MAP_ATK_MULT } from "../shared/monsterTuningConfig";
import { tunedAtkAt } from "../shared/monsterTuning";
const frog = MONSTERS.find((m) => m.id === "mob002")!, rat = MONSTERS.find((m) => m.map === "ทุ่งนาริมคลอง" && !m.boss)!, monkey = MONSTERS.find((m) => m.map === "ป่าชายเลน" && !m.boss)!;
ok(MAP_ATK_MULT["ทุ่งนาริมคลอง"] === 0.75 && byId.get(rat.name)!.atk === Math.round(tunedAtkAt(rat.atk, rat.level) * 0.75), "มอนทุ่งนาพลังโจมตี ×0.75", byId.get(rat.name)!.atk);
ok(byId.get(monkey.name)!.atk === tunedAtkAt(monkey.atk, monkey.level), "ป่าชายเลนไม่ถูกลด", byId.get(monkey.name)!.atk);
ok((byId.get(frog.name)!.atk ?? 0) <= Math.ceil(frog.atk * 0.5 + 1), "กบบัวพลังโจมตีลดครึ่ง", byId.get(frog.name)!.atk, frog.atk);
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
