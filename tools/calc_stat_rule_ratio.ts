// คำนวณตาราง PLAYER_RULE_TABLE ใน shared/monsterTuningConfig.ts: ผู้เล่นสูตรแต้มใหม่ (1 แต้ม/เลเวล ราคาขั้นละ 1 เพดาน 100) เทียบสูตรเดิม (floor(L/5)+3 ราคา 2–11 เพดาน 150)
// ต่อเลเวล: ดาเมจตีปกติต่อครั้ง (ค่าพลังแจกตามคำแนะนำ 60/25/15 + อาวุธแรงสุดที่สวมได้ เฉลี่ย 4 สาย) เดิม/ใหม่ · อัตราความเร็วตี · HP · DEF เสริม
import { derive, newStats, statPointsTotal, STAT_MAX, type StatKey, type Stats } from "../shared/game";
import { EQUIP, NO_GEAR } from "../shared/equipment";
import { STAT_GUIDE } from "../shared/statGuide";
const oldPts = (lv: number) => { let n = 0; for (let l = 2; l <= lv; l++) n += Math.floor(l / 5) + 3; return n; };
const oldCost = (x: number) => Math.floor((x - 1) / 10) + 2;
const newCost = (_x: number) => 1;
type Cls = "muay" | "gun" | "mage" | "twinblade";
function build(cls: Cls, pts: number, cost: (x: number) => number, cap: number): Stats {
  const st = newStats(); const order = STAT_GUIDE[cls].order as StatKey[]; const w = [0.6, 0.25, 0.15];
  order.slice(0, 3).forEach((k, i) => { let b = Math.floor(pts * w[i]); while (st[k] < cap && b >= cost(st[k])) { b -= cost(st[k]); st[k]++; } });
  return st;
}
const weapons = Object.entries(EQUIP).filter(([, d]) => d.slot === "weapon");
function weaponFor(cls: Cls, lv: number) {
  let best = { atk: 0, matk: 0 };
  for (const [, d] of weapons) { if (d.level > lv || (d.cls !== "all" && d.cls !== cls)) continue; if ((d.atk ?? 0) + (d.matk ?? 0) > best.atk + best.matk) best = { atk: d.atk ?? 0, matk: d.matk ?? 0 }; }
  return best;
}
function power(cls: Cls, lv: number, st: Stats) {
  const w = weaponFor(cls, lv), d = derive(lv, st, { ...NO_GEAR, atk: w.atk, matk: w.matk });
  const hit = cls === "mage" ? Math.max(d.atk, (d.matkMin + d.matkMax) / 2) : cls === "gun" ? Math.max(d.ratk, d.atk) : d.atk;
  return { dps: hit / d.aspdMs, hit, asp: d.aspdMs, hp: d.maxHp, vit: st.vit, db: d.defBonus };
}
const rows: string[] = [];
for (const lv of [1, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90, 100, 125, 150, 175, 200, 225, 250]) {
  let hO = 0, hN = 0, sp = 0, h = 0, dbO = 0, dbN = 0;
  for (const cls of ["muay", "gun", "mage", "twinblade"] as Cls[]) {
    const o = power(cls, lv, build(cls, oldPts(lv), oldCost, 150)), n = power(cls, lv, build(cls, statPointsTotal(lv), newCost, STAT_MAX));
    const oldHp = Math.floor((40 + lv * 12) * (1 + o.vit / 100));   // สูตร HP เดิมก่อน 2026-10-16 (derive ปัจจุบันใช้สูตรใหม่แล้ว)
    hO += o.hit; hN += n.hit; sp += o.asp / n.asp; h += n.hp / oldHp; dbO += Math.floor(o.vit / 2); dbN += n.db;
  }
  rows.push(`  [${lv}, ${Math.round(hO / 4)}, ${Math.round(hN / 4)}, ${(sp / 4).toFixed(2)}, ${(h / 4).toFixed(2)}, ${Math.round(dbO / 4)}, ${Math.round(dbN / 4)}],`);
}
console.log(rows.join("\n"));
