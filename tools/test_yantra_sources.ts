// เทสต์แหล่งได้ยันต์รีออฟในเกม (shared/yantraSources.ts · ผู้ใช้สั่ง 2026-11-01): บอสโลก / หอคอย / บอสแมพ Lv150+
// รัน: node tools/run_ts.mjs tools/test_yantra_sources.ts
import { YS_ITEM, mapBossYantraRoll, towerYantraRoll, wbYantraRoll, type YsDrop } from "../shared/yantraSources";
import { ITEMS } from "../shared/items";
import { MOBS } from "../shared/game";
import { MAPS } from "../shared/map";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const N = 200_000;
/** อัตรา (%) ที่ได้ของแต่ละชนิด + จำนวนเฉลี่ยต่อครั้ง */
function rate(roll: (rng: () => number) => YsDrop[]) {
  const hit: Record<string, number> = {}, sum: Record<string, number> = {};
  for (let i = 0; i < N; i++) for (const d of roll(Math.random)) { hit[d.item] = (hit[d.item] ?? 0) + 1; sum[d.item] = (sum[d.item] ?? 0) + d.count; }
  const pct = (k: keyof typeof YS_ITEM) => ((hit[YS_ITEM[k]] ?? 0) * 100) / N;
  const avg = (k: keyof typeof YS_ITEM) => (sum[YS_ITEM[k]] ?? 0) / N;
  return { pct, avg };
}
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

console.log("• ไอเทม");
ok(Object.values(YS_ITEM).every((id) => ITEMS[id]), "ไอเทมยันต์ทั้ง 3 มีในเกม", YS_ITEM);

console.log("• บอสโลก");
{
  const r = rate((g) => wbYantraRoll(50, g));
  ok(r.pct("line") === 100 && near(r.avg("line"), 1.5, 0.02), "รีแถว 100% ×1–2", [r.pct("line"), r.avg("line")]);
  ok(near(r.pct("reroll"), 50, 0.6), "รีออฟ 50%", r.pct("reroll"));
  ok(near(r.pct("lock"), 5, 0.2), "ล็อค 5%", r.pct("lock"));
  const t10 = rate((g) => wbYantraRoll(10, g)), t1 = rate((g) => wbYantraRoll(1, g));
  ok(t10.pct("reroll") === 100 && near(t10.avg("reroll"), 1.5, 0.02), "10 อันดับแรก: รีออฟ +1 แน่นอน", t10.avg("reroll"));
  ok(t1.pct("lock") === 100 && near(t1.avg("lock"), 1.05, 0.01), "อันดับ 1: ล็อค 1 แน่นอน", t1.avg("lock"));
  ok(rate((g) => wbYantraRoll(11, g)).pct("reroll") < 51, "อันดับ 11: ไม่มีโบนัส");
}

console.log("• หอคอย");
{
  ok(towerYantraRoll(15, () => 0).length === 0 && towerYantraRoll(0, () => 0).length === 0, "ชั้นไม่ใช่บอส = ไม่ได้");
  const a = rate((g) => towerYantraRoll(20, g)), b = rate((g) => towerYantraRoll(50, g)), c = rate((g) => towerYantraRoll(80, g)), d = rate((g) => towerYantraRoll(100, g));
  ok(near(a.pct("line"), 15, 0.4) && a.pct("reroll") === 0 && a.pct("lock") === 0, "ชั้น 10–30: รีแถว 15%", [a.pct("line")]);
  ok(near(b.pct("line"), 25, 0.5) && near(b.pct("reroll"), 10, 0.4) && b.pct("lock") === 0, "ชั้น 40–60: รีแถว 25% · รีออฟ 10%", [b.pct("line"), b.pct("reroll")]);
  ok(c.pct("line") === 0 && near(c.pct("reroll"), 20, 0.5) && near(c.pct("lock"), 3, 0.2), "ชั้น 70–90: รีออฟ 20% · ล็อค 3%", [c.pct("reroll"), c.pct("lock")]);
  ok(d.pct("reroll") === 100 && d.avg("reroll") === 2 && near(d.pct("lock"), 15, 0.4), "ชั้น 100: รีออฟ ×2 แน่นอน · ล็อค 15%", [d.avg("reroll"), d.pct("lock")]);
}

console.log("• บอสแมพ Lv150+");
{
  ok(mapBossYantraRoll(149, () => 0).length === 0, "ต่ำกว่า Lv150 = ไม่ได้");
  const a = rate((g) => mapBossYantraRoll(160, g)), b = rate((g) => mapBossYantraRoll(225, g));
  ok(near(a.pct("line"), 8, 0.3) && near(a.pct("reroll"), 4, 0.2) && near(a.pct("lock"), 0.5, 0.06), "Lv160–180: 8% / 4% / 0.5%", [a.pct("line"), a.pct("reroll"), a.pct("lock")]);
  ok(near(b.pct("line"), 12, 0.3) && near(b.pct("reroll"), 6, 0.25) && near(b.pct("lock"), 1, 0.1), "Lv200+: 12% / 6% / 1%", [b.pct("line"), b.pct("reroll"), b.pct("lock")]);
  const bosses = Object.entries(MOBS).filter(([id, m]) => (m as { boss?: boolean }).boss && (m.level ?? 0) >= 150 && Object.values(MAPS).some((g) => g.zones[id])).map(([, m]) => m.name);
  ok(bosses.length === 6, "บอสแมพที่เข้าเกณฑ์ 6 ตัว (รวมสิงห์หินจักรพรรดิ ป่าไผ่ 2026-11-04)", bosses);
}

console.log(`\nyantra_sources: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
