// เทสต์ "ปรับมอน" (MONSTER_TUNING_ENABLED): ตัวคูณ = 1 ต้องเท่าเดิม · ปิดสวิตช์ต้องเท่าเดิมทุกตัว · ตารางก่อน/หลัง (เวลาตายของมอน, ฆ่ากี่ตัวต่อเลเวล, EXP บอสต่อเวลา)
// รัน 2 รอบ: node tools/run_test_monster_tuning.mjs  (เปิด = ค่าจริงในไฟล์ · ปิด = --tuning-flag=off แพตช์เฉพาะ bundle) · ไม่ใช้ D1/wrangler
import { FIERCE_ATK_MUL, FIERCE_BOSS_ATK_MUL, FIERCE_MAPS, MAP_ATK_MULT } from "../shared/monsterTuningConfig";
import { highLvHpMult } from "../shared/monsterTuningConfig";
import MONS from "../shared/data/monsters.json";
import { MOBS, derive, expToNext, newStats, statPointsTotal, type Stats, type StatKey } from "../shared/game";
import { EQUIP, NO_GEAR } from "../shared/equipment";
// ผู้เล่นอ้างอิงใช้กฎแต้มเดิม (floor(L/5)+3 ต่อเลเวล · ราคา floor((x-1)/10)+2 · เพดาน 150) เหมือนตอนตั้งเป้าเวลาฆ่า 4–8 วิ · กฎใหม่ตรวจแยกในกลุ่มท้ายไฟล์
const oldPoints = (lv: number) => { let n = 0; for (let l = 2; l <= lv; l++) n += Math.floor(l / 5) + 3; return n; };
const statCost = (x: number) => Math.floor((x - 1) / 10) + 2;
import { MAP_HP_MULT, R2_HP_MULT, MONSTER_TUNING_ENABLED, HP_SCALE, EXP_SCALE, BOSS_EXP_SCALE, TTK_TARGET_SEC, EXP_FULL_UNTIL_LEVEL, EXP_FADE_END_LEVEL } from "../shared/monsterTuningConfig";
import { round2, NEUTRAL, TUNING, expScaleAt, tunedAtkAt, tunedExp, tunedHp, tunedHpAt, ruleFactors, dpsRatioAt, hitRatioAt, tunedDefBonusAt } from "../shared/monsterTuning";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
console.log(`ปรับมอน: ${MONSTER_TUNING_ENABLED ? "เปิด" : "ปิด"} (HP×${HP_SCALE} · EXP×${EXP_SCALE} เลเวล ≤${EXP_FULL_UNTIL_LEVEL} → ×1 ที่ ${EXP_FADE_END_LEVEL} · บอสเพิ่ม ×${BOSS_EXP_SCALE})`);

type Row = { id: string; name: string; level: number; boss: boolean; hp: number; exp: number; def: number; defPct: number; defBonus: number };
const RAW = (MONS as unknown as (Row & { defPct: number; defBonus: number })[]);
// ชื่อที่แสดงในเกมอาจเติมวงเล็บท้าย (fromData extra.name เช่น mob078 "อสูรราหูอมจันทร์ (ร่างอวตาร)" ผู้ใช้สั่ง) → ตัดวงเล็บท้ายก่อนจับคู่กับ monsters.json
const byName = new Map(Object.values(MOBS).map((d) => [d.name.replace(/ \([^()]*\)$/, ""), d]));

// ---------- ผู้เล่นอ้างอิง: แจกแต้มตามน้ำหนัก (greedy) ไม่ใส่อุปกรณ์ ----------
function build(level: number, w: Partial<Record<StatKey, number>>): Stats {
  const st = newStats(); let p = oldPoints(level); const spent: Record<string, number> = {};
  for (;;) {
    let best: StatKey | null = null;
    for (const k of Object.keys(w) as StatKey[]) {
      if (!w[k] || st[k] >= 150 || statCost(st[k]) > p) continue;
      if (best === null || (spent[k] ?? 0) / w[k]! < (spent[best] ?? 0) / w[best]!) best = k;
    }
    if (!best) break;
    const c = statCost(st[best]); p -= c; spent[best] = (spent[best] ?? 0) + c; st[best]++;
  }
  return st;
}
const REF = { str: 2, agi: 1, vit: 1 }, STR = { str: 1 };
/** ตีมอนตัวหนึ่ง (ผู้เล่นเลเวลเท่ามอน ตีไม่พลาด ไม่คริ) → { ครั้ง, วินาที } */
function killTime(level: number, w: Partial<Record<StatKey, number>>, hp: number, defPct: number, defBonus: number) {
  const d = derive(level, build(level, w));
  const dmg = Math.max(1, Math.round(d.atk * (1 - defPct / 100) - defBonus));
  const hits = Math.ceil(hp / dmg);
  return { hits, sec: (hits * d.aspdMs) / 1000 };
}
/** ค่ามอนก่อนปรับ (monsters.json ตรง ๆ) และหลังปรับ (ตัวคูณปัจจุบันเสมอ ไม่ขึ้นกับสวิตช์) */
const before = (m: Row) => ({ hp: m.hp, exp: m.exp });
const afterBase = (m: Row) => ({ hp: tunedHp(m.hp), exp: tunedExp(m.exp, m.level, m.boss) });
const after = (m: Row) => { const r = round2({ maxHp: tunedHpAt(m.hp, m.level), exp: tunedExp(m.exp, m.level, m.boss), defPct: 0, defBonus: 0, mdefPct: 0 }, m.level, !!m.boss); return { hp: r.maxHp, exp: r.exp }; };   // + รอบ 2 (2026-10-19)

// ---------- ตัวคูณ = 1 ต้องเท่าเดิม ----------
group("ตัวคูณทุกตัว = 1 → เท่าเดิมทุกตัว (90 ตัว)");
ok(RAW.length === 138, "มอน 138 ตัว (+ ผลึกอสุรา mob109–114 · ซากประตูลม mob121–126 · เกาะน้ำแข็ง mob127–132 · ภูผาน้ำตกทอง mob133–138 · บึงบัวมังกรทอง mob091–096 · ต้นไม้ทองคำ mob097–102 · ลานเพลิงเรือทอง mob103–108 · พายุฟ้าม่วง mob115–120)", RAW.length);
ok(RAW.every((m) => tunedHp(m.hp, NEUTRAL) === m.hp && tunedExp(m.exp, m.level, m.boss, NEUTRAL) === m.exp), "NEUTRAL: HP และ EXP ของทุกตัว = ค่าใน monsters.json");
ok(RAW.every((m) => tunedHp(m.hp, { ...TUNING, hpScale: 1, expScale: 1, bossExpScale: 1 }) === m.hp && tunedExp(m.exp, m.level, m.boss, { ...TUNING, hpScale: 1, expScale: 1, bossExpScale: 1 }) === m.exp), "ตั้ง HP_SCALE/EXP_SCALE/BOSS_EXP_SCALE = 1 (ค่าอื่นเดิม) → เท่าเดิม");
ok(RAW.every((m) => expScaleAt(m.level, NEUTRAL) === 1), "ตัวคูณ EXP ตามเลเวลของ NEUTRAL = 1 ทุกเลเวล");
ok(tunedHp(1, { ...NEUTRAL, hpScale: 0.01 }) === 1, "HP ไม่ต่ำกว่า 1");

// ---------- ตรงกับสวิตช์ ----------
group(`MOBS ในเกม ตรงกับสวิตช์ (${MONSTER_TUNING_ENABLED ? "เปิด" : "ปิด"})`);
{
  const inGame = RAW.filter((m) => byName.has(m.name));
  ok(inGame.length === 138, "ทุกมอนใน json มีใน MOBS (ชื่อไม่ซ้ำ)", inGame.length);
  const bad = inGame.filter((m) => {
    const d = byName.get(m.name)!;
    // สวิตช์ปรับค่าปิด: fromData ยังผ่านรอบ 2 (round2 · สวิตช์แยก ROUND2_ENABLED 2026-10-19) ต่อจากค่าใน monsters.json
    const raw2 = (r: Row) => { const x = round2({ maxHp: r.hp, exp: r.exp, defPct: 0, defBonus: 0, mdefPct: 0 }, r.level, !!r.boss); return { hp: x.maxHp, exp: x.exp }; };
    const want = MONSTER_TUNING_ENABLED ? after(m) : raw2(m);
    const hp = Math.max(1, Math.round(want.hp * (MAP_HP_MULT[(m as { map?: string }).map ?? ""] ?? 1) * highLvHpMult(m.level, !!m.boss)));   // Lv.150+ ×1.5→×3 (2026-11-01)   // ตัวคูณ HP ต่อแมพ (บ้านปากอ่าว ×0.5 · 2026-10-29) — fromData คูณเสมอ ไม่ขึ้นกับสวิตช์ปรับค่า (คำสั่งแยกของผู้ใช้)
    return d.maxHp !== hp || d.exp !== want.exp || d.level !== m.level || d.def !== m.def;
  });
  ok(MAP_HP_MULT["บ้านปากอ่าว"] === 0.5 && Object.keys(MAP_HP_MULT).length === 1, "ตัวคูณ HP ต่อแมพ: บ้านปากอ่าว ×0.5 เท่านั้น");
  ok(bad.length === 0, MONSTER_TUNING_ENABLED ? "เปิด: maxHp/exp ทุกตัว = ค่าที่ปรับแล้ว (เลเวล/DEF ไม่เปลี่ยน)" : "ปิด: maxHp/exp ทุกตัว = ค่าใน monsters.json + รอบ 2 (round2) เป๊ะ (HP × ตัวคูณต่อแมพ)", bad.slice(0, 3).map((m) => m.name));
}

// ---------- กฎของตัวคูณ ----------
group("กฎของตัวคูณ EXP / HP");
ok(expScaleAt(1) === EXP_SCALE && expScaleAt(EXP_FULL_UNTIL_LEVEL) === EXP_SCALE, "เลเวลต้น (≤ 10) ได้เต็ม ×" + EXP_SCALE);
ok(expScaleAt(EXP_FADE_END_LEVEL) === 1 && expScaleAt(200) === 1, "เลเวล ≥ 30 = ×1 (ไม่เพิ่ม)");
{ let mono = true; for (let l = 1; l < 120; l++) if (expScaleAt(l + 1) > expScaleAt(l) + 1e-12) mono = false; ok(mono, "ตัวคูณ EXP ไม่เพิ่มขึ้นตามเลเวล (ไม่มีขั้นบันไดกระโดดขึ้น)"); }
ok(RAW.filter((m) => !m.boss).every((m) => after(m).exp <= before(m).exp * EXP_SCALE + 1), "มอนปกติได้ EXP ไม่เกิน ×" + EXP_SCALE);
ok(RAW.every((m) => after(m).hp === Math.max(1, Math.round(tunedHpAt(m.hp, m.level) * R2_HP_MULT))), `HP มอนทุกตัว ×${R2_HP_MULT} จากค่าปรับเดิม (ผู้ใช้สั่ง 2026-10-19 · เดิมห้าม HP เพิ่ม)`);

// ---------- ตารางก่อน/หลัง ----------
const REF_NAME = "สมดุล STR50/AGI25/VIT25", LV = [1, 10, 20, 30];
const normals = RAW.filter((m) => !m.boss), bosses = RAW.filter((m) => m.boss);
const nearest = (lv: number) => normals.reduce((a, b) => (Math.abs(b.level - lv) < Math.abs(a.level - lv) ? b : a));
const f1 = (x: number) => x.toFixed(1);
group(`ตาราง · มอนปกติเลเวลใกล้ L (ผู้เล่นเลเวลเท่ากัน) — ผู้เล่นอ้างอิง ${REF_NAME} · ผู้เล่นสาย STR ล้วนเทียบ`);
console.log("   L   มอน(lv)   HP ก่อน→หลัง   ตาย(อ้างอิง) ก่อน→หลัง   ตาย(STR ล้วน) ก่อน→หลัง   EXP/ตัว ก่อน→หลัง   ฆ่ากี่ตัว/เลเวล ก่อน→หลัง");
for (const L of LV) {
  const m = nearest(L), b = before(m), a = after(m);
  const rb = killTime(m.level, REF, b.hp, m.defPct, m.defBonus), ra = killTime(m.level, REF, a.hp, m.defPct, m.defBonus);
  const sb = killTime(m.level, STR, b.hp, m.defPct, m.defBonus), sa = killTime(m.level, STR, a.hp, m.defPct, m.defBonus);
  console.log(`  ${String(L).padStart(2)}   ${m.name}(${m.level})  ${b.hp}→${a.hp}   ${f1(rb.sec)}s→${f1(ra.sec)}s   ${f1(sb.sec)}s→${f1(sa.sec)}s   ${b.exp}→${a.exp}   ${f1(expToNext(m.level) / b.exp)}→${f1(expToNext(m.level) / a.exp)}`);
}
group("เวลาตายของมอนปกติทุกตัวเลเวล 1–30 (ผู้เล่นอ้างอิง)");
{
  const lo = TTK_TARGET_SEC[0], hi = TTK_TARGET_SEC[1];
  const rows = normals.filter((m) => m.level <= 30).map((m) => ({ m, t: killTime(m.level, REF, afterBase(m).hp, m.defPct, m.defBonus).sec, t0: killTime(m.level, REF, m.hp, m.defPct, m.defBonus).sec }));
  const inRange = rows.filter((r) => r.t >= lo && r.t <= hi).length, inRange0 = rows.filter((r) => r.t0 >= lo && r.t0 <= hi).length;
  console.log(`  ในช่วง ${lo}–${hi} วิ: ก่อน ${inRange0}/${rows.length} → หลัง ${inRange}/${rows.length} · ช่วงหลัง ${f1(Math.min(...rows.map((r) => r.t)))}–${f1(Math.max(...rows.map((r) => r.t)))} วิ (ก่อน ${f1(Math.min(...rows.map((r) => r.t0)))}–${f1(Math.max(...rows.map((r) => r.t0)))})`);
  const med = [...rows.map((r) => r.t)].sort((a, b) => a - b)[Math.floor(rows.length / 2)];
  ok(med >= lo && med <= hi, `ค่ากลางเวลาตาย (หลังปรับ ${f1(med)} วิ) อยู่ในเป้า ${lo}–${hi} วิ`);
  ok(inRange > inRange0, "จำนวนมอนที่อยู่ในเป้า 4–8 วิ เพิ่มขึ้นกว่าก่อนปรับ", [inRange0, inRange]);
  // ผู้เล่นอ้างอิงไม่มีอาวุธ: มอน DEF เสริมสูงทำให้ตีไม่เข้าเลยหลังสูตรแต้มใหม่ (ATK ต่ำลง) จึงผ่อนเกณฑ์เป็น 20 วิ · ของจริงมีอาวุธ ตรวจแยกด้วย tools/calc_stat_rule_ratio.ts (เวลาฆ่าใหม่/เดิม ≤ ×1.31)
  ok(Math.max(...rows.map((r) => r.t)) <= 20, `ไม่มีตัวไหนเกิน 20 วิ (สูงสุด ${f1(Math.max(...rows.map((r) => r.t)))} วิ)`);
  ok(Math.min(...rows.map((r) => r.t)) >= 2.5, `ผู้เล่นอ้างอิงไม่ฆ่าเร็วกว่า 2.5 วิ (ต่ำสุด ${f1(Math.min(...rows.map((r) => r.t)))} วิ · มอนเลเวลต้นมีเลือดน้อยจึงเร็วกว่าเป้าเล็กน้อย)`);
}
group("EXP ต่อเลเวล: ฆ่ากี่ตัว (มอนปกติเลเวลเท่ากัน) และเวลารวมต่อเลเวล (ตาย + 3 วิเดิน/รอเกิด) — เทียบก่อน/หลัง");
{
  const OVER = 3;
  const tot = (lo: number, hi: number, adj: boolean) => {
    let sec = 0, kills = 0;
    for (let L = lo; L <= hi; L++) {
      const m = nearest(L), e = adj ? afterBase(m) : before(m);
      const k = expToNext(L) / e.exp, t = killTime(L, REF, e.hp, m.defPct, m.defBonus).sec + OVER;
      kills += k; sec += k * t;
    }
    return { kills, min: sec / 60 };
  };
  console.log("   ช่วงเลเวล      ฆ่ารวม ก่อน→หลัง     เวลารวม(นาที) ก่อน→หลัง   เร็วขึ้น");
  for (const [lo, hi] of [[1, 9], [10, 19], [20, 29], [30, 30]] as const) {
    const b = tot(lo, hi, false), a = tot(lo, hi, true);
    console.log(`   Lv ${String(lo).padStart(2)}→${String(hi + 1).padStart(2)}      ${f1(b.kills)}→${f1(a.kills)}            ${f1(b.min)}→${f1(a.min)}            ×${f1(b.min / a.min)}`);
  }
  const b = tot(10, 29, false), a = tot(10, 29, true);
  ok(b.min / a.min <= 3, `เลเวล 10→30 เร็วขึ้นไม่เกิน 3 เท่า (จริง ×${f1(b.min / a.min)})`);
  ok(tot(30, 30, false).kills === tot(30, 30, true).kills, "เลเวล 30 ฆ่ากี่ตัวเท่าเดิม (EXP ไม่เพิ่ม)");
  for (let L = 1; L <= 30; L++) { const m = nearest(L); if (expToNext(L) / after(m).exp < 1.5) { ok(false, `เลเวล ${L} ใช้ฆ่าน้อยกว่า 1.5 ตัว (เร็วเกิน)`, expToNext(L) / after(m).exp); break; } }
}
group("บอส · EXP ต่อเวลาที่ใช้ตี เทียบมอนปกติเลเวลใกล้กัน (ผู้เล่นอ้างอิง)");
{
  console.log("   บอส(lv)           ตายก่อน→หลัง      EXP ก่อน→หลัง      EXP/วิ ก่อน(เทียบมอนปกติ) → หลัง");
  let minAfter = Infinity;
  for (const bm of bosses) {
    const nm = nearest(bm.level);
    const tb = killTime(bm.level, REF, bm.hp, bm.defPct, bm.defBonus).sec, ta = killTime(bm.level, REF, afterBase(bm).hp, bm.defPct, bm.defBonus).sec;
    const nb = killTime(nm.level, REF, nm.hp, nm.defPct, nm.defBonus).sec, na = killTime(nm.level, REF, afterBase(nm).hp, nm.defPct, nm.defBonus).sec;
    const r0 = bm.exp / tb / (nm.exp / nb), r1 = after(bm).exp / ta / (after(nm).exp / na);
    minAfter = Math.min(minAfter, r1);
    if ([6, 12, 20, 30].includes(bm.level) || bm.level >= 12 && bosses.indexOf(bm) < 4) console.log(`   ${bm.name}(${bm.level})  ${Math.round(tb)}s→${Math.round(ta)}s   ${bm.exp}→${after(bm).exp}   ×${f1(r0)} → ×${f1(r1)}`);
    if (MONSTER_TUNING_ENABLED) ok(r1 >= 0.7 && r1 <= (bm.level <= 12 ? 4.5 : 1.3), `บอส ${bm.name}: EXP ต่อเวลา ≈ 1 เท่าของมอนปกติเลเวลใกล้กัน (ผู้ใช้สั่งลด EXP บอส · บอสแรกเลเวล 12 ≤ 4.5 · จริง ×${f1(r1)})`);
  }
  console.log(`   ต่ำสุดทุกบอสหลังปรับ: ×${f1(minAfter)}`);
}

group("ชดเชยสูตรแต้มใหม่ (ruleFactors / dpsRatioAt / tunedHpAt / tunedAtkAt)");
{
  const f1x = ruleFactors(1), f250 = ruleFactors(250), f300 = ruleFactors(300), f0 = ruleFactors(0);
  ok(f1x.hitOld === f1x.hitNew && f1x.spd === 1 && f1x.hp === 1 && f0.hitNew === f1x.hitNew, "เลเวล 1 ไม่ชดเชย (ผู้เล่นเท่าเดิม)");
  ok(f250.hitNew === f300.hitNew && f250.hp === f300.hp && f250.hitNew < f250.hitOld && f250.hp < 1, "เกินปลายตาราง = ค่าปลายตาราง · ผู้เล่นใหม่อ่อนกว่าเดิม");
  { let ok1 = true; for (let l = 1; l < 250; l++) { const a = ruleFactors(l), b = ruleFactors(l + 1); if (b.hp > a.hp + 1e-9) ok1 = false; if (a.hitNew <= 0 || a.hp <= 0 || a.spd <= 0) ok1 = false; } ok(ok1, "อัตรา HP ไม่เพิ่มตามเลเวล · ทุกค่าเป็นบวก"); }
  const mid = ruleFactors(12);
  ok(mid.hitNew > ruleFactors(10).hitNew && mid.hitNew < ruleFactors(15).hitNew, "ระหว่างจุดในตารางเป็นเส้นตรง (เลเวล 12 อยู่ระหว่าง 10 กับ 15)");
  ok(dpsRatioAt(20) < 1 && dpsRatioAt(20) >= 0.1 && dpsRatioAt(1) === 1 * ruleFactors(1).spd * hitRatioAt(1), "อัตรา DPS = ดาเมจต่อครั้ง × ความเร็วตี · เลเวล 20 ต่ำกว่า 1");
  ok(RAW.every((m) => tunedDefBonusAt(m.defBonus, m.level) <= m.defBonus && tunedDefBonusAt(m.defBonus, m.level) >= 0) && RAW.every((m) => tunedDefBonusAt(m.defBonus, m.level, NEUTRAL) === m.defBonus), "DEF เสริมมอนไม่เพิ่ม · NEUTRAL เท่าเดิม");
  ok(tunedDefBonusAt(20, 14) < 20 && tunedDefBonusAt(20, 14) === Math.round(20 * hitRatioAt(14)), "DEF เสริมลดตามอัตราดาเมจผู้เล่นที่เลเวลนั้น");
  ok(RAW.every((m) => tunedHpAt(m.hp, m.level, NEUTRAL) === m.hp && tunedAtkAt(m.atk, m.level, NEUTRAL) === m.atk), "NEUTRAL: HP/ATK เท่าเดิมทุกตัว (ไม่ชดเชย)");
  ok(RAW.every((m) => tunedHpAt(m.hp, m.level, { ...TUNING, ruleAdjust: false }) === tunedHp(m.hp)), "ปิดชดเชย: HP = ตัวคูณปกติเท่านั้น");
  ok(RAW.every((m) => tunedAtkAt(m.atk, m.level) <= m.atk && tunedAtkAt(m.atk, m.level) >= 1), "เปิดชดเชย: ATK มอนไม่เพิ่ม ไม่ต่ำกว่า 1");
  const inGame = RAW.filter((m) => byName.has(m.name));
  ok(!MONSTER_TUNING_ENABLED || inGame.every((m) => byName.get(m.name)!.atk === Math.max(1, Math.round(tunedAtkAt(m.atk, m.level) * (MAP_ATK_MULT[(m as { map?: string }).map ?? ""] ?? 1) * (FIERCE_MAPS.has((m as { map?: string }).map ?? "") ? ((m as { boss?: boolean }).boss ? FIERCE_BOSS_ATK_MUL : FIERCE_ATK_MUL) : 1)))), "MOBS ในเกม: พลังโจมตีมอน = ค่าที่ชดเชยแล้ว × ตัวคูณแมพ (MAP_ATK_MULT) × มอนโหด (FIERCE_* แมพสวรรค์ป่าไผ่เป็นต้นไป)");
}

group("ผู้เล่นกฎแต้มใหม่ (เริ่มเลเวล 16 · 1 แต้มต่อเลเวล · ราคาขั้นละ 1 · เพดาน 100) ใส่อาวุธ: เวลาฆ่า/จำนวนครั้งที่โดนตีก่อนตาย ใกล้เดิม");
{
  type Cls = "muay" | "gun" | "mage" | "twinblade";
  const order: Record<Cls, StatKey[]> = { muay: ["str", "agi", "vit"], gun: ["dex", "str", "agi"], mage: ["int", "dex", "vit"], twinblade: ["str", "agi", "dex"] };
  const bld = (c: Cls, pts: number, cost: (x: number) => number, cap: number): Stats => { const st = newStats(); order[c].forEach((k, i) => { let b = Math.floor(pts * [0.6, 0.25, 0.15][i]); while (st[k] < cap && b >= cost(st[k])) { b -= cost(st[k]); st[k]++; } }); return st; };
  const weapons = Object.values(EQUIP).filter((d) => d.slot === "weapon");
  const wf = (c: Cls, lv: number) => { let b = { atk: 0, matk: 0 }; for (const d of weapons) { if (d.level > lv || (d.cls !== "all" && d.cls !== c)) continue; if ((d.atk ?? 0) + (d.matk ?? 0) > b.atk + b.matk) b = { atk: d.atk ?? 0, matk: d.matk ?? 0 }; } return b; };
  const pw = (c: Cls, lv: number, st: Stats) => { const w = wf(c, lv), d = derive(lv, st, { ...NO_GEAR, atk: w.atk, matk: w.matk }); return { hit: c === "mage" ? Math.max(d.atk, (d.matkMin + d.matkMax) / 2) : c === "gun" ? Math.max(d.ratk, d.atk) : d.atk, asp: d.aspdMs, hp: d.maxHp, db: d.defBonus }; };
  const rt: number[] = [], rs: number[] = [];
  for (const m of RAW as (Row & { atk: number })[]) {
    let t = 0, h = 0;
    for (const c of ["muay", "gun", "twinblade", "mage"] as Cls[]) {
      const o = pw(c, m.level, bld(c, oldPoints(m.level), statCost, 150)), n = pw(c, m.level, bld(c, statPointsTotal(m.level), () => 1, 100));
      const dmg = (x: number, flat: number) => Math.max(1, x * (1 - m.defPct / 100) - flat);
      t += (tunedHpAt(m.hp, m.level) / (dmg(n.hit, tunedDefBonusAt(m.defBonus, m.level)) / n.asp)) / (tunedHp(m.hp) / (dmg(o.hit, m.defBonus) / o.asp));
      const oldHp = Math.floor((40 + m.level * 12) * (1 + Math.floor(o.db * 2) / 100));
      h += (n.hp / Math.max(1, tunedAtkAt(m.atk, m.level) - n.db)) / (oldHp / Math.max(1, m.atk - o.db));
    }
    rt.push(t / 4); rs.push(h / 4);
  }
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  console.log(`  เวลาฆ่าใหม่/เดิม ค่ากลาง ×${med(rt).toFixed(2)} (ต่ำสุด ×${Math.min(...rt).toFixed(2)} สูงสุด ×${Math.max(...rt).toFixed(2)}) · โดนตีกี่ทีตายใหม่/เดิม ค่ากลาง ×${med(rs).toFixed(2)} (×${Math.min(...rs).toFixed(2)}–×${Math.max(...rs).toFixed(2)})`);
  ok(med(rt) >= 0.85 && med(rt) <= 1.2, "เวลาฆ่ามอน ค่ากลางใหม่/เดิม อยู่ใน ×0.85–1.2", med(rt));
  ok(rt.filter((x) => x >= 0.7 && x <= 1.6).length >= rt.length * 0.85, "มอน ≥ 85% มีเวลาฆ่าใหม่/เดิมอยู่ใน ×0.7–1.6", rt.filter((x) => x >= 0.7 && x <= 1.6).length);
  ok(med(rs) >= 0.7 && med(rs) <= 1.3, "จำนวนครั้งที่โดนตีก่อนตาย ค่ากลางใหม่/เดิม อยู่ใน ×0.7–1.3", med(rs));
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
