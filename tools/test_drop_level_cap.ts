// เทสต์เพดานเลเวลของดรอป (ผู้ใช้สั่ง 2026-10-21: ฟาร์ม Lv30 ได้ของ Lv75 กระโดดเกินไป → ไม่เกินเลเวลมอนสูงสุดของแมพ +5)
// รัน: node <runt.mjs> tools/test_drop_level_cap.ts
import { MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { CATALOG } from "../shared/itemSources";
import { STAT_ROWS } from "../shared/equipment";
import { MAP_MOB_MAX_LEVEL, bossDropTierCap, mapDropLevelCap, rollMapGearDrops, tierDropPlan } from "../shared/gearDrops";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const lvOf = (id: string) => CATALOG.find((e) => e.id === id)?.level ?? STAT_ROWS[id]?.level ?? 0;
for (const [id, m] of Object.entries(MAPS)) {
  const lvs = Object.keys((m as { zones?: Record<string, unknown> }).zones ?? {}).map((k) => MOBS[k]).filter((d) => d && !d.boss).map((d) => d.level ?? 1);
  if (!(id in MAP_MOB_MAX_LEVEL)) continue;
  ok(Math.max(...lvs) === MAP_MOB_MAX_LEVEL[id], `${id}: ตารางเลเวลมอนสูงสุดตรงกับมอนที่เกิดจริง`, [Math.max(...lvs), MAP_MOB_MAX_LEVEL[id]]);
  const items = tierDropPlan(id, Math.min(...lvs), false).flatMap((p) => p.items);
  ok(items.every((i) => lvOf(i) <= mapDropLevelCap(id)), `${id}: มอนปกติไม่ดรอปของเกิน Lv${mapDropLevelCap(id)}`, items.filter((i) => lvOf(i) > mapDropLevelCap(id)).map((i) => `${i}:${lvOf(i)}`).slice(0, 5));
  for (const b of Object.keys((m as { zones?: Record<string, unknown> }).zones ?? {}).map((k) => MOBS[k]).filter((d) => d?.boss)) {
    const bl = b.level ?? 1, bi = tierDropPlan(id, bl, true).flatMap((p) => p.items), mx = Math.max(0, ...bi.map(lvOf));
    console.log(`  บอส ${id} ${b.name} Lv${bl} → ของสูงสุด Lv${mx} (ขั้น ${bossDropTierCap(bl)})`);
    ok(mx >= Math.min(bl, 200) || bi.length === 0, `${id} บอส ${b.name}: ดรอปถึงขั้นถัดไปของเลเวลบอส`, { bl, mx });
  }
}
// สุ่มจริงจำนวนมากในป่าพรุ (มอน Lv30–42 → เพดาน 47)
let max = 0, n = 0; const rng = Math.random;
for (let k = 0; k < 200_000; k++) for (const d of rollMapGearDrops("peat", 30, false, rng, 50)) { n++; max = Math.max(max, lvOf(d.item)); }
ok(n > 0 && max <= 47, "ป่าพรุ: สุ่ม 200,000 ครั้ง ของสูงสุดไม่เกิน Lv47", { n, max });
ok(bossDropTierCap(20) === 2 && bossDropTierCap(30) === 3, "บอส Lv20 → ขั้น 2 (Lv25) · บอส Lv30 → ขั้น 3 (Lv45) ตามที่ผู้ใช้สั่ง", [bossDropTierCap(20), bossDropTierCap(30)]);
const peatTotal = tierDropPlan("peat", 36, false).reduce((a, p) => a + p.chance, 0);
ok(peatTotal > 0, "ป่าพรุยังดรอปอุปกรณ์อยู่ (โอกาสรวมไม่หาย)", peatTotal);
{   // ทุกแมพที่มีมอนต้องดรอปอุปกรณ์ได้ (ผู้ใช้แจ้ง 2026-10-22 ดอยหมอกไม่ดรอป: เทียร์ของแมพเกินเพดานหมด)
  const zero: string[] = [];
  const NO_GEAR_MAPS = new Set(["sakura-garden", "bamboo-lion"]);   // ผู้ใช้สั่ง 2026-10-30 "ยังไม่ต้องดรอปอะไร" (อุปกรณ์สวนซากุระทิพย์ยังไม่กำหนด) · ป่าไผ่สิงห์หิน (2026-11-04) ยังไม่มีเทียร์อุปกรณ์เหมือนกัน ดรอปแค่วัตถุดิบ
  for (const id of Object.keys(MAPS)) if (!NO_GEAR_MAPS.has(id)) for (const t of Object.keys(MAPS[id].zones ?? {})) {
    const d = MOBS[t]; if (!d || d.boss || !d.level) continue;
    if (!tierDropPlan(id, d.level, false).length) zero.push(`${id} ${t} Lv${d.level}`);
  }
  ok(!zero.length, "มอนธรรมดาทุกตัวในทุกแมพมีของให้ดรอป", zero.slice(0, 8));
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
