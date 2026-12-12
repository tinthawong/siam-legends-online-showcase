// ตรวจสมดุลภาพรวมหลังเปลี่ยนสูตรแต้ม (เริ่มเลเวล 16 · 1 แต้ม/เลเวล · ราคาขั้นละ 1 · เพดาน 100) — ต่อเลเวล ต่อสาย: เวลาฆ่ามอน · โดนตีกี่ทีตาย · เวลาต่อเลเวล (EXP) · SP หมุนสกิล
// ผู้เล่น: ค่าพลังแจกตามคำแนะนำ 60/25/15 + อาวุธแรงสุดที่สวมได้ (ไม่รวมเกราะ/เซ็ต/พาสซีฟ/ตีบวก) · มอน: ค่าจริงในเกม (MOBS หลังชดเชย) · เปรียบเทียบกับสูตรเดิม (ก่อน 2026-10-16)
// รัน: node tools/run_ts.mjs tools/audit_balance.ts
import MONS from "../shared/data/monsters.json";
import { MOBS, derive, expToNext, newStats, statPointsTotal, STAT_MAX, type StatKey, type Stats } from "../shared/game";
import { EQUIP, NO_GEAR } from "../shared/equipment";
import { STAT_GUIDE } from "../shared/statGuide";
import { tunedHp, tunedAtkAt, tunedDefBonusAt, tunedExp } from "../shared/monsterTuning";
type Cls = "muay" | "gun" | "mage" | "twinblade";
const CLS: Cls[] = ["muay", "gun", "twinblade", "mage"];
const oldPts = (lv: number) => { let n = 0; for (let l = 2; l <= lv; l++) n += Math.floor(l / 5) + 3; return n; };
const build = (c: Cls, pts: number, cost: (x: number) => number, cap: number): Stats => { const st = newStats(); (STAT_GUIDE[c].order as StatKey[]).slice(0, 3).forEach((k, i) => { let b = Math.floor(pts * [0.6, 0.25, 0.15][i]); while (st[k] < cap && b >= cost(st[k])) { b -= cost(st[k]); st[k]++; } }); return st; };
const weapons = Object.values(EQUIP).filter((d) => d.slot === "weapon");
const wf = (c: Cls, lv: number) => { let b = { atk: 0, matk: 0 }; for (const d of weapons) { if (d.level > lv || (d.cls !== "all" && d.cls !== c)) continue; if ((d.atk ?? 0) + (d.matk ?? 0) > b.atk + b.matk) b = { atk: d.atk ?? 0, matk: d.matk ?? 0 }; } return b; };
function pl(c: Cls, lv: number, isNew: boolean) {
  const st = isNew ? build(c, statPointsTotal(lv), () => 1, STAT_MAX) : build(c, oldPts(lv), (x) => Math.floor((x - 1) / 10) + 2, 150);
  const w = wf(c, lv), d = derive(lv, st, { ...NO_GEAR, atk: w.atk, matk: w.matk });
  const hp = isNew ? d.maxHp : Math.floor((40 + lv * 12) * (1 + st.vit / 100));
  const hit = c === "mage" ? Math.max(d.atk, (d.matkMin + d.matkMax) / 2) : c === "gun" ? Math.max(d.ratk, d.atk) : d.atk;
  return { hit, asp: d.aspdMs, hp, db: isNew ? d.defBonus : Math.floor(st.vit / 2), crit: d.crit, sp: d.maxSp };
}
type Row = { name: string; level: number; boss?: boolean; hp: number; atk: number; defPct: number; defBonus: number; exp: number };
const rows = MONS as unknown as Row[];
const normals = rows.filter((m) => !m.boss), bosses = rows.filter((m) => m.boss);
const near = (list: Row[], lv: number) => list.reduce((a, b) => (Math.abs(b.level - lv) < Math.abs(a.level - lv) ? b : a));
const ttk = (p: ReturnType<typeof pl>, hp: number, defPct: number, flat: number) => (hp / Math.max(1, p.hit * (1 - defPct / 100) - flat)) * (p.asp / 1000);
const hitsToDie = (p: ReturnType<typeof pl>, atk: number) => p.hp / Math.max(1, atk - p.db);
const f = (x: number, d = 1) => x.toFixed(d);
console.log("เลเวล | มอนปกติเลเวลใกล้เคียง · เวลาฆ่า(วิ) เดิม→ใหม่ ต่อสาย [นักมวย/มือปืน/ดาบคู่/ฤๅษี] · โดนตีกี่ทีตาย เดิม→ใหม่ [4 สาย]");
let worst = { r: 0, what: "" };
for (const lv of [1, 5, 10, 15, 16, 20, 30, 45, 60, 80, 100, 125, 150, 175, 200, 225, 250]) {
  const m = near(normals, lv), hpO = tunedHp(m.hp), hpN = Math.round(tunedHp(m.hp) * 1);   // เดิม = ตัวคูณปกติ
  const g = MOBS && Object.values(MOBS).find((x) => x.name === m.name);
  const inGameHp = g ? g.maxHp : hpO, inGameDef = g ? (g.defBonus ?? m.defBonus) : m.defBonus, inGameAtk = g ? g.atk : m.atk;
  const t = CLS.map((c) => `${f(ttk(pl(c, lv, false), hpO, m.defPct, m.defBonus))}→${f(ttk(pl(c, lv, true), inGameHp, m.defPct, inGameDef))}`);
  const h = CLS.map((c) => `${f(hitsToDie(pl(c, lv, false), m.atk), 0)}→${f(hitsToDie(pl(c, lv, true), inGameAtk), 0)}`);
  for (const c of CLS) { const r = ttk(pl(c, lv, true), inGameHp, m.defPct, inGameDef) / ttk(pl(c, lv, false), hpO, m.defPct, m.defBonus); if (r > worst.r) worst = { r, what: `${c} Lv${lv} ${m.name}` }; }
  const b = near(bosses, lv), gb = Object.values(MOBS).find((x) => x.name === b.name);
  const bt = CLS.map((c) => `${f(ttk(pl(c, lv, false), tunedHp(b.hp), b.defPct, b.defBonus) / 60, 1)}→${f(ttk(pl(c, lv, true), gb ? gb.maxHp : tunedHp(b.hp), b.defPct, gb?.defBonus ?? b.defBonus) / 60, 1)}`);
  console.log(`Lv${String(lv).padStart(3)} ${m.name}(Lv${m.level}) ฆ่า ${t.join(" ")} | ตาย ${h.join(" ")} | บอส ${b.name}(Lv${b.level}) นาที ${bt.join(" ")}`);
}
console.log(`\nเวลาฆ่ามอนปกติที่แย่ลงมากสุด (ใหม่/เดิม) ในเลเวลที่สุ่มตรวจ: ×${f(worst.r, 2)} · ${worst.what}`);
// เวลารวมต่อช่วงเลเวล (นาที) ฆ่ามอนเลเวลเดียวกัน + 3 วินาที/ตัว เดิน/รอเกิด — นักมวย
console.log("\nเวลาเก็บเลเวลต่อช่วง (นาที · นักมวย ฆ่ามอนปกติเลเวลใกล้เคียง + 3 วิ/ตัว) เดิม→ใหม่");
for (const [lo, hi] of [[1, 15], [16, 30], [31, 60], [61, 100], [101, 150], [151, 200], [201, 249]] as const) {
  let o = 0, n = 0;
  for (let L = lo; L <= hi; L++) {
    const m = near(normals, L), g = Object.values(MOBS).find((x) => x.name === m.name), exp = tunedExp(m.exp, m.level, false), k = expToNext(L) / exp;
    o += k * (ttk(pl("muay", L, false), tunedHp(m.hp), m.defPct, m.defBonus) + 3);
    n += k * (ttk(pl("muay", L, true), g ? g.maxHp : tunedHp(m.hp), m.defPct, g?.defBonus ?? m.defBonus) + 3);
  }
  console.log(`  Lv ${lo}–${hi + 1}: ${f(o / 60, 0)} → ${f(n / 60, 0)} นาที`);
}
// SP: หมุนสกิลต่อเนื่องหมด SP ไหม (v2 สกิลเลเวล 60+: ใช้ SP กลาง 38/14วิ ... ) — ประมาณจาก SP สูงสุด + ฟื้นเมื่อสู้ (REGEN 5%/3วิ × เดินครึ่ง)
console.log("\nSP ของแต่ละสาย (ไม่รวมอุปกรณ์): สูงสุด · ฟื้น/วิ ตอนยืน · ใช้หมุนสกิล 3 ปุ่ม/วิ (ประมาณ 38+34+75 SP ต่อรอบคูลดาวน์ 10/14/60 วิ)");
for (const lv of [60, 100, 150, 250]) console.log(`  Lv${lv}: ` + CLS.map((c) => { const d = derive(lv, build(c, statPointsTotal(lv), () => 1, STAT_MAX), NO_GEAR); return `${c} ${d.maxSp} · ${f((d.maxSp * 0.05 + d.spRegen) / 3, 1)}/วิ`; }).join(" | ") + "  ใช้ ~7/วิ");
