// จำลองสมดุลอาชีพ: 4 สายสู้บอสตัวเดียวกัน ค่าพลังแต้มเท่ากัน อาวุธเลเวลเท่ากัน (ใช้สูตรจริงของเกม: derive / physicalAttack / magicAttack / ข้อมูลสกิล skills.json)
//   รัน: node tools/run_sim_balance.mjs [เลเวล=60]   · ไม่ได้ใส่: เกราะ/ชุดเซ็ต/บัฟ/พาสซีฟ/ยา/ธาตุ/ตีบวก · SP ฟื้นตามยืนนิ่ง/ต่อสู้จริง (REGEN)
import { readFileSync } from "node:fs";
import { derive, physicalAttack, magicAttack, statCost, statPointsTotal, newStats, type Stats, type StatKey } from "../shared/game";
import { NO_GEAR, type Gear } from "../shared/equipment";
import { REGEN_MS, REGEN_PCT, REGEN_MOVING } from "../shared/constants";
import { STAT_GUIDE } from "../shared/statGuide";

const LV = Number(process.argv[2] ?? 60);
const GUARD = process.argv.includes("--check");   // --check: ตรวจว่าเวลาฆ่าบอสของทุกสายอยู่ในช่วง 0.6–1.35 เท่าของค่าเฉลี่ย (เลเวล 30/60) ไม่งั้นจบด้วยรหัส 1
const J = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const skills = J("shared/data/skills.json"), mobs = J("shared/data/monsters.json"), eq = J("shared/data/equipment_stats.json");
const items: Record<string, { slot: string; level: number; cls: string; atk?: number; matk?: number }> = eq.items ?? eq;
const acts: any[] = []; (function w(o: any) { if (Array.isArray(o)) o.forEach(w); else if (o && typeof o === "object") { if (o.id && o.kind === "active" && o.effects && o.class) acts.push(o); Object.values(o).forEach(w); } })(skills);
const dmgAt = (d: any, lv: number) => d.effects.find((e: any) => e.stat === "damagePct").values[lv - 1];

const CLS = { muay: "muay", gun: "gun", twinblade: "twinblade", mage: "mage" } as const;
const SKILL_LV = 3;   // ทุกสายเรียนสกิลเลเวล 3 เท่ากัน
function build(cls: keyof typeof CLS): Stats {
  const g = STAT_GUIDE[cls].order, s = newStats(); let pts = statPointsTotal(LV);
  const share = [0.6, 0.25, 0.15];   // แต้มอัปตามลำดับที่เกมแนะนำ: ตัวหลัก 60% รอง 25% สาม 15% (ใช้ราคาแต้มจริง)
  g.forEach((k: StatKey, i: number) => { let budget = Math.floor(statPointsTotal(LV) * share[i]); while (budget >= statCost(s[k]) && s[k] < 150) { budget -= statCost(s[k]); pts -= statCost(s[k]); s[k]++; } });
  return s;
}
function weaponOf(cls: string): { atk: number; matk: number } {
  let best = { level: 0, atk: 0, matk: 0 };
  for (const [id, it] of Object.entries(items)) if (it.slot === "weapon" && it.cls === cls && it.level <= LV && it.level > best.level) best = { level: it.level, atk: it.atk ?? 0, matk: it.matk ?? 0 };
  return best;
}
const boss = mobs.filter((m: any) => m.boss).sort((a: any, b: any) => Math.abs(a.level - LV) - Math.abs(b.level - LV))[0];
const normal = mobs.filter((m: any) => !m.boss).sort((a: any, b: any) => Math.abs(a.level - LV) - Math.abs(b.level - LV))[0];

function seeded(seed: number) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** ตีมอน mob จนตาย คืนวินาทีที่ใช้ · mode: "skills" = ใช้สกิลเต็มที่ SP ให้ · "basic" = ตีปกติอย่างเดียว */
function fight(cls: keyof typeof CLS, mob: any, mode: "skills" | "basic", seed: number, spInfinite = false) {
  const rng = seeded(seed), st = build(cls), w = weaponOf(cls);
  const gear: Gear = { ...NO_GEAR, atk: w.atk, matk: w.matk };
  const d = derive(LV, st, gear);
  const atkOf = cls === "gun" ? Math.max(d.ratk, d.atk) : cls === "mage" ? Math.max(d.atk, Math.round((d.matkMin + d.matkMax) / 2)) : d.atk;   // ตรงกับ MapRoom.atkOf
  const foe = { flee: mob.flee ?? 0, defPct: mob.defPct ?? 0, defBonus: mob.defBonus ?? 0, mdefPct: mob.mdefPct ?? 0 };
  const noMiss = (mob.level ?? 0) - LV < 3;   // MISS_LEVEL_GAP โดยประมาณ (มอนเลเวลสูงกว่าเรามากกว่านี้จึงพลาดได้)
  const myActs = acts.filter((a) => a.class === CLS[cls] && !a.effects.every((e: any) => e.stat !== "damagePct"));
  let hp = mob.hp, t = 0, sp = d.maxSp, nextBasic = 0, nextRegen = REGEN_MS, dealtSkill = 0, dealtBasic = 0;
  const cd: Record<string, number> = {}, DT = 0.05;
  const strikePct = (pct: number, magic: boolean, hitsN: number, share = 1) => {
    // ดาเมจหนึ่งนัดของสกิล (pct ต่อนัด · แบ่งนัดตามสัดส่วน share)
    let tot = 0;
    for (let i = 0; i < hitsN; i++) {
      if (magic) tot += magicAttack({ matkMin: d.matkMin, matkMax: d.matkMax, pct, elemMul: 1 }, foe, rng).dmg;
      else tot += physicalAttack({ atk: Math.max(1, Math.round(atkOf * (pct / 100))), hit: d.hit, crit: d.crit, noMiss, elemMul: 1 }, { ...foe, defBonus: foe.defBonus * share }, rng).dmg;
    }
    return tot;
  };
  while (hp > 0 && t < 600) {
    if (mode === "skills") {
      // เลือกสกิลที่พร้อม: ดาเมจรวมต่อครั้งสูงสุดก่อน (ตัวเลือกเดียวกับ auto จริงที่เลือกสกิลใช้ SP มากสุดที่พร้อม)
      const ready = myActs.filter((a) => (cd[a.id] ?? 0) <= t && (spInfinite || sp >= a.sp)).sort((a, b) => b.sp - a.sp)[0];
      if (ready) {
        const hitsN = ready.hits ?? 1, pct = dmgAt(ready, SKILL_LV), magic = ready.basis === "matk";
        hp -= strikePct(pct, magic, hitsN, 1 / hitsN); dealtSkill += 1;
        if (!spInfinite) sp -= ready.sp; cd[ready.id] = t + ready.cooldownSec;
      }
    }
    if (t >= nextBasic / 1000) {   // ตีปกติ (ใช้ ATK ตามสาย: ปืนใช้ max(พลังยิง, ATK) · ฤๅษีตีปกติด้วย ATK STR)
      const r = physicalAttack({ atk: atkOf, hit: d.hit, crit: d.crit, noMiss, elemMul: 1 }, foe, rng);
      hp -= r.dmg; nextBasic += d.aspdMs; dealtBasic++;
    }
    if (t * 1000 >= nextRegen) { sp = Math.min(d.maxSp, sp + d.maxSp * REGEN_PCT * REGEN_MOVING + d.spRegen); nextRegen += REGEN_MS; }
    t += DT;
  }
  return { t, d, atkOf, w };
}
const avg = (cls: keyof typeof CLS, mob: any, mode: "skills" | "basic", inf = false) => { let s = 0; const N = 40; for (let i = 0; i < N; i++) s += fight(cls, mob, mode, 1000 + i, inf).t; return s / N; };

console.log(`เลเวลผู้เล่น ${LV} · บอส ${boss.name} Lv.${boss.level} HP ${boss.hp} DEF ${boss.defPct}%+${boss.defBonus} FLEE ${boss.flee} · มอนปกติ ${normal.name} Lv.${normal.level} HP ${normal.hp}`);
console.log("อาวุธ: ระดับเลเวลที่ใส่ได้สูงสุดไม่เกินเลเวลผู้เล่น · ค่าพลังแจกตามที่เกมแนะนำ (หลัก 60% รอง 25% สาม 15%) · สกิลเลเวล 3 ทุกสาย\n");
console.log("สาย        ATK(ตีปกติ) HIT  ASPD(ms) SP  | ตีปกติอย่างเดียว | เต็มสกิล(SP จริง) | เต็มสกิล(SP ไม่จำกัด) | มอนปกติ(เต็มสกิล)");
const base: Record<string, number> = {};
for (const c of ["muay", "gun", "twinblade", "mage"] as const) {
  const f = fight(c, boss, "basic", 1), tb = avg(c, boss, "basic"), ts = avg(c, boss, "skills"), ti = avg(c, boss, "skills", true), tn = avg(c, normal, "skills");
  base[c] = ts;
  console.log(`${c.padEnd(10)} ${String(f.atkOf).padStart(8)} ${String(f.d.hit).padStart(5)} ${String(f.d.aspdMs).padStart(7)} ${String(f.d.maxSp).padStart(4)} | ${tb.toFixed(1).padStart(10)} วิ | ${ts.toFixed(1).padStart(12)} วิ | ${ti.toFixed(1).padStart(14)} วิ | ${tn.toFixed(1).padStart(9)} วิ`);
}
const mean = Object.values(base).reduce((a, b) => a + b, 0) / 4;
console.log("\nเทียบกับค่าเฉลี่ย 4 สาย (เต็มสกิล SP จริง · <100% = ฆ่าบอสเร็วกว่าเฉลี่ย = แรงกว่า):");
for (const [c, v] of Object.entries(base)) console.log(`  ${c.padEnd(10)} ${((v / mean) * 100).toFixed(0)}%`);

if (GUARD) {
  const bad = Object.entries(base).filter(([, v]) => v / mean < 0.6 || v / mean > 1.35);
  if (bad.length) { console.log("✗ สมดุลหลุดช่วง:", bad.map(([c, v]) => `${c} ${(v / mean * 100).toFixed(0)}%`).join(", ")); process.exit(1); }
  console.log("✓ สมดุลอยู่ในช่วง 60–135% ของค่าเฉลี่ย");
}
