// เทสต์โมเดลสถานะ (บัฟ/ดีบัฟ) ล้วน ๆ + จุดเข้าสูตร derive + เรขาคณิตสกิล (ขั้น B2): shared/statusModel.ts, effectConfig.ts, skillEffects.ts, game.ts
// รัน: node tools/run_test_status_model.mjs  (ไม่ต้องเปิดสวิตช์ใด ๆ — เป็นฟังก์ชันล้วน)
import {
  DEBUFF_RULES, MAX_SOURCES_PER_KIND, MAX_STATUS_PER_ENTITY, MOD_CAPS, POISON_TICK_MS, STATUS_EFFECTS_ENABLED, STUN_IMMUNE_OVERRIDE, isStunImmune,
} from "../shared/effectConfig";
import { applyStatus, combineMods, duePoison, hasStatus, isStunned, modsOf, pruneExpired, wireOfStatus, type StatusList } from "../shared/statusModel";
import { derive, foeDefense, magicAttack, newStats, physicalAttack, slowedMs, type StatMods, STAT_KEYS } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { pathNear, type Cell } from "../shared/pathfind";
import { LEARNABLE, LEARNABLE_V1 } from "../shared/skillData";
import { pinSkillTable } from "./pin_skill_table";
pinSkillTable();   // เทสต์กลไกใช้ตัวเลขดาเมจตรึงก่อนปรับสมดุล
import {
  ACTIVE_BEHAVIOR, SUPPORTED_SKILLS, castRangeOf, damagePctAt, effectAt, healAmount, lineCells, modsAt, needsTarget, passiveModsOf, pickAoe, pickLine, pierceFactor, planStab, stunMsAt, supportedSkill,
} from "../shared/skillEffects";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const T0 = 1_000_000;
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

group("สวิตช์เริ่มต้นต้องปิด");
ok(STATUS_EFFECTS_ENABLED === false || process.env.STATUS_SWITCH === "on", "STATUS_EFFECTS_ENABLED = false (บันเดิลนี้ถูก --all-off · ค่าจริงในไฟล์ของ release/round2 = true ล็อกใน test_round2_switches.ts)");

group("ซ้อน: แหล่งเดียวกัน = รีเฟรชเวลา");
{
  const l: StatusList = [];
  ok(applyStatus(l, { kind: "buffA", src: "p1", durationMs: 10_000, mods: { atkPct: 6 } }, T0) === "added", "ครั้งแรก = added");
  ok(applyStatus(l, { kind: "buffA", src: "p1", durationMs: 10_000, mods: { atkPct: 6 } }, T0 + 4000) === "refreshed", "ซ้ำจากแหล่งเดียวกัน = refreshed");
  ok(l.length === 1 && l[0].until === T0 + 14_000 && l[0].stacks === 1, "ยังมี 1 แถว เวลาหมดขยับเป็น 4+10 วิ ชั้นยังเป็น 1 (บัฟไม่ซ้อนชั้น)", l);
  applyStatus(l, { kind: "buffA", src: "p1", durationMs: 1000, mods: { atkPct: 6 } }, T0 + 5000);
  ok(l[0].until === T0 + 14_000, "รีเฟรชด้วยเวลาสั้นกว่า ไม่ย่นเวลาเดิม");
  applyStatus(l, { kind: "buffA", src: "p1", durationMs: 10_000, mods: { atkPct: 3 } }, T0 + 6000);
  ok(l[0].mods?.atkPct === 6, "รีเฟรชด้วยค่าอ่อนกว่า (ระดับต่ำกว่า) ไม่ลดความแรง", l[0]);
  applyStatus(l, { kind: "buffA", src: "p1", durationMs: 10_000, mods: { atkPct: 14 } }, T0 + 6000);
  ok(l[0].mods?.atkPct === 14, "รีเฟรชด้วยค่าแรงกว่า = ใช้ค่าใหม่");
}

group("ซ้อน: ต่างแหล่ง = ใช้ค่าที่แรงกว่า ไม่บวกกัน");
{
  const l: StatusList = [];
  applyStatus(l, { kind: "bless", src: "h1", durationMs: 20_000, mods: { atkPct: 5, matkPct: 5 } }, T0);
  applyStatus(l, { kind: "bless", src: "h2", durationMs: 20_000, mods: { atkPct: 13, matkPct: 13 } }, T0);
  ok(l.length === 2, "เก็บสองแหล่งแยกกัน");
  ok(modsOf(l, T0).atkPct === 13 && modsOf(l, T0).matkPct === 13, "ผลที่ใช้ = ค่าแรงสุด 13 (ไม่ใช่ 18)", modsOf(l, T0));
  applyStatus(l, { kind: "other", src: "h1", durationMs: 20_000, mods: { atkPct: 6, defPct: 4 } }, T0);
  ok(modsOf(l, T0).atkPct === 19 && modsOf(l, T0).defPct === 4, "บัฟต่างชนิด (สกิลต่างตัว) บวกกันได้: 13 + 6 = 19", modsOf(l, T0));
  // แหล่งที่แรงกว่าหมดก่อน → ค่าที่เหลือ = ตัวอ่อน
  const m: StatusList = [];
  applyStatus(m, { kind: "bless", src: "h1", durationMs: 30_000, mods: { atkPct: 5 } }, T0);
  applyStatus(m, { kind: "bless", src: "h2", durationMs: 10_000, mods: { atkPct: 13 } }, T0);
  ok(modsOf(m, T0 + 9_999).atkPct === 13 && modsOf(m, T0 + 10_000).atkPct === 5, "ตัวแรงหมดอายุ → ใช้ตัวอ่อนที่ยังอยู่ต่อ");
}

group("ซ้อน: เพดานดีบัฟ + ชั้น");
{
  const p: StatusList = [];
  for (let i = 0; i < 5; i++) applyStatus(p, { kind: "poison", src: "a", durationMs: 5000, power: 10 }, T0 + i);
  ok(p.length === 1 && p[0].stacks === DEBUFF_RULES.poison.maxStacks && DEBUFF_RULES.poison.maxStacks === 3, "พิษซ้อนได้สูงสุด 3 ชั้นจากแหล่งเดียวกัน", p);
  const ab: StatusList = [];
  for (let i = 0; i < 3; i++) applyStatus(ab, { kind: "armor_break", src: "a", durationMs: 5000, power: 25 }, T0);
  ok(modsOf(ab, T0).breakPct === DEBUFF_RULES.armor_break.cap, "เกราะแตก 25 × 3 ชั้น = 75 → ถูกบีบที่เพดาน 60", modsOf(ab, T0));
  const sl: StatusList = [];
  applyStatus(sl, { kind: "slow", src: "a", durationMs: 5000, power: 90 }, T0);
  ok(modsOf(sl, T0).slowPct === DEBUFF_RULES.slow.cap, "ช้า 90% ถูกบีบที่เพดาน 70%", modsOf(sl, T0));
  applyStatus(sl, { kind: "slow", src: "b", durationMs: 5000, power: 30 }, T0);
  ok(modsOf(sl, T0).slowPct === 70, "ช้าต่างแหล่ง = ตัวแรงสุด ไม่บวกกัน");
  const lng: StatusList = [];
  applyStatus(lng, { kind: "stun", src: "a", durationMs: 999_999, power: 0 }, T0);
  ok(lng[0].until === T0 + DEBUFF_RULES.stun.maxMs, "ระยะเวลาดีบัฟถูกจำกัดตาม maxMs");
  ok(applyStatus([], { kind: "stun", src: "a", durationMs: 0 }, T0) === "ignored" && applyStatus([], { kind: "stun", src: "a", durationMs: NaN }, T0) === "ignored" && applyStatus([], { kind: "stun", src: "a", durationMs: -5 }, T0) === "ignored", "เวลา 0 / NaN / ลบ = ไม่ติด");
  const many: StatusList = [];
  for (let i = 0; i < MAX_SOURCES_PER_KIND + 3; i++) applyStatus(many, { kind: "slow", src: `s${i}`, durationMs: 5000, power: 10 + i }, T0);
  ok(many.length === MAX_SOURCES_PER_KIND, "แหล่งต่างกันของชนิดเดียวกันเก็บไม่เกิน MAX_SOURCES_PER_KIND", many.length);
  ok(!many.some((s) => s.power === 10) && many.some((s) => s.power === 10 + MAX_SOURCES_PER_KIND + 2), "ตัวที่อ่อนสุดหลุดก่อน ตัวแรงอยู่");
  ok(applyStatus(many, { kind: "slow", src: "weak", durationMs: 5000, power: 1 }, T0) === "ignored", "ตัวใหม่ที่อ่อนกว่าทุกตัวที่เก็บอยู่ = ไม่ติด");
  const all: StatusList = [];
  for (let i = 0; i < MAX_STATUS_PER_ENTITY + 5; i++) applyStatus(all, { kind: `k${i}`, src: "a", durationMs: 5000, mods: { atkPct: 1 } }, T0);
  ok(all.length === MAX_STATUS_PER_ENTITY, "สถานะรวมต่อ entity ไม่เกิน MAX_STATUS_PER_ENTITY");
}

group("หมดอายุ");
{
  const l: StatusList = [];
  applyStatus(l, { kind: "buffA", src: "p", durationMs: 1000, mods: { atkPct: 10 } }, T0);
  applyStatus(l, { kind: "stun", src: "p", durationMs: 2000 }, T0);
  ok(modsOf(l, T0 + 999).atkPct === 10 && modsOf(l, T0 + 1000).atkPct === undefined, "บัฟหมดตรงเวลา (until) ไม่ใช่ก่อน/หลัง 1 ms");
  ok(isStunned(l, T0 + 1999) && !isStunned(l, T0 + 2000), "มึนหมดตรงเวลา");
  ok(hasStatus(l, "stun", T0 + 1500) && !hasStatus(l, "stun", T0 + 2500), "hasStatus");
  ok(pruneExpired(l, T0 + 1500).length === 1 && l.length === 1 && l[0].kind === "stun", "pruneExpired เอาเฉพาะที่หมดออก");
  ok(pruneExpired(l, T0 + 5000).length === 1 && l.length === 0, "หมดทั้งหมด → ลิสต์ว่าง");
  ok(applyStatus(l, { kind: "x", src: "p", durationMs: 1000, mods: { atkPct: 1 } }, T0 + 9000) === "added" && l.length === 1, "ใส่ใหม่หลังหมดอายุ = added");
  const stale: StatusList = [{ kind: "buffA", src: "p", until: T0, power: 0, stacks: 1, maxStacks: 1, mods: { atkPct: 5 } }];
  ok(applyStatus(stale, { kind: "buffA", src: "p", durationMs: 1000, mods: { atkPct: 5 } }, T0 + 5000) === "added", "ตัวเก่าที่หมดอายุแล้ว ไม่ถูกนับเป็นแหล่งเดียวกัน");
  ok(isStunned(undefined, T0) === false && eq(modsOf(undefined, T0), {}), "ไม่มีลิสต์ = ไม่มึน ไม่มีตัวปรับ");
}

group("ต้านมึน (บอส/ตั้งค่า)");
{
  ok(isStunImmune({ boss: true }, "x") === true, "บอสต้านมึนโดยค่าเริ่มต้น");
  ok(isStunImmune({ boss: false }, "x") === false && isStunImmune({}, "x") === false, "มอนธรรมดาโดนมึน");
  ok(isStunImmune({ boss: true, stunImmune: false }, "x") === false && isStunImmune({ boss: false, stunImmune: true }, "x") === true, "field stunImmune ของมอนมาก่อนค่าเริ่มต้น");
  ok(isStunImmune(undefined) === true, "ไม่รู้จักมอน = ต้าน (ปลอดภัย)");
  STUN_IMMUNE_OVERRIDE["__t1"] = true; STUN_IMMUNE_OVERRIDE["__t2"] = false;
  ok(isStunImmune({ boss: false }, "__t1") === true && isStunImmune({ boss: true }, "__t2") === false, "ตารางแก้เฉพาะชนิดมอน");
  delete STUN_IMMUNE_OVERRIDE["__t1"]; delete STUN_IMMUNE_OVERRIDE["__t2"];
}

group("พิษ: รอบเวลา");
{
  const l: StatusList = [];
  applyStatus(l, { kind: "poison", src: "a", durationMs: 3500, power: 7, by: "p1" }, T0);
  ok(duePoison(l, T0 + POISON_TICK_MS - 1).length === 0, "ยังไม่ถึงรอบแรก");
  ok(eq(duePoison(l, T0 + POISON_TICK_MS), [{ dmg: 7, by: "p1", kind: "poison" }]), "ถึงรอบแรก = 7 พร้อมผู้ก่อ (+ ชนิด ให้ client ใช้สีตัวเลข)");
  ok(duePoison(l, T0 + POISON_TICK_MS).length === 0, "รอบเดิมไม่ซ้ำ");
  ok(duePoison(l, T0 + 10_000).length === 2, "ค้างหลายรอบ = จ่ายครบแต่ไม่เกินเวลา until (3 รอบในช่วง 3.5 วิ)", duePoison(l, T0 + 10_000).length);
  const s: StatusList = [];
  applyStatus(s, { kind: "poison", src: "a", durationMs: 10_000, power: 4 }, T0); applyStatus(s, { kind: "poison", src: "a", durationMs: 10_000, power: 4 }, T0 + 10);
  ok(duePoison(s, T0 + POISON_TICK_MS)[0].dmg === 8, "2 ชั้น = ดาเมจ 4 × 2");
  ok(modsOf(s, T0).atkPct === undefined && eq(modsOf(s, T0), {}), "พิษไม่ปรับค่าพลัง");
}

group("รวมตัวปรับ / เพดาน");
{
  const caps = Object.entries(MOD_CAPS);
  const l: StatusList = [];
  caps.forEach(([k, cap], i) => applyStatus(l, { kind: `k${i}`, src: "a", durationMs: 5000, mods: { [k]: cap * 3 } as StatMods }, T0));
  const m = modsOf(l, T0) as Record<string, number>;
  ok(caps.every(([k, cap]) => m[k] === cap), "ทุกค่าถูกบีบที่ MOD_CAPS", m);
  const c = combineMods({ atkPct: 90, flee: 4 }, { atkPct: 50, hit: 3 }) as Record<string, number>;
  ok(c.atkPct === MOD_CAPS.atkPct && c.flee === 4 && c.hit === 3, "combineMods บวกแล้วบีบเพดาน", c);
  ok(eq(combineMods({}, {}), {}), "ว่าง + ว่าง = ว่าง");
}

group("รูปส่งให้ client");
{
  const l: StatusList = [];
  applyStatus(l, { kind: "poison", src: "a", durationMs: 5000, power: 3 }, T0); applyStatus(l, { kind: "poison", src: "a", durationMs: 5000, power: 3 }, T0);
  applyStatus(l, { kind: "poison", src: "b", durationMs: 9000, power: 3 }, T0);
  applyStatus(l, { kind: "stun", src: "a", durationMs: 1000 }, T0);
  const w = wireOfStatus(l, T0 + 500);
  ok(w.length === 2, "ชนิดเดียวกันหลายแหล่งรวมแถวเดียว", w);
  const po = w.find((x) => x.k === "poison")!;
  ok(po.ms === 8500, "เหลือกี่ ms = ตัวที่นานสุด", po);
  ok(w.find((x) => x.k === "stun")!.ms === 500 && w.find((x) => x.k === "stun")!.n === undefined, "ชั้นเดียวไม่ส่ง n");
  ok(wireOfStatus(undefined, T0).length === 0 && wireOfStatus(l, T0 + 99_999).length === 0, "ไม่มี/หมดอายุ = ว่าง");
  const named: StatusList = [];
  applyStatus(named, { kind: "skillBuff", src: "a", durationMs: 5000, mods: { atkPct: 1 } }, T0); applyStatus(named, { kind: "stun", src: "a", durationMs: 5000 }, T0);
  const nw = wireOfStatus(named, T0, (k) => (k === "skillBuff" ? "ชื่อบัฟ" : "ไม่ควรถูกใช้"));
  ok(nw.find((x) => x.k === "skillBuff")!.nm === "ชื่อบัฟ" && nw.find((x) => x.k === "stun")!.nm === undefined, "บัฟสกิลแนบชื่อจาก server (nm) · ดีบัฟพื้นฐานไม่แนบ", nw);
  ok(wireOfStatus(named, T0)[0].nm === undefined, "ไม่ส่ง nameOf = ไม่มี nm");
}

group("derive: ไม่มี mods = เท่าเดิมทุกตัวเลข");
{
  let bad = 0, n = 0;
  for (const level of [1, 10, 37, 100, 250]) for (const v of [5, 20, 80, 150]) {
    const st = { ...newStats(), str: v, agi: v, vit: v, int: v, dex: v, luk: v };
    const a = derive(level, st, NO_GEAR), b = derive(level, st, NO_GEAR, undefined), c = derive(level, st, NO_GEAR, {});
    n++; if (JSON.stringify(a) !== JSON.stringify(b) || JSON.stringify(a) !== JSON.stringify(c)) bad++;
  }
  ok(bad === 0, `mods ไม่ใส่ / ว่าง ให้ผลเท่ากันทุกชุด (${n})`);
  ok(STAT_KEYS.length === 6, "sanity");
}

group("derive: ตัวปรับเข้าสูตรที่จุดเดียว");
{
  const st = { ...newStats(), str: 40, agi: 30, vit: 20, int: 25, dex: 30, luk: 10 };
  const b = derive(50, st, NO_GEAR);
  const d = (m: StatMods) => derive(50, st, NO_GEAR, m);
  ok(d({ atkPct: 10 }).atk === Math.round(b.atk * 1.1) && d({ atkPct: 10 }).ratk === Math.round(b.ratk * 1.1), "ATK +10%");
  ok(d({ matkPct: 20 }).matkMin === Math.round(b.matkMin * 1.2) && d({ matkPct: 20 }).matkMax === Math.round(b.matkMax * 1.2), "MATK +20%");
  ok(d({ flee: 12 }).flee === b.flee + 12 && d({ hit: 9 }).hit === b.hit + 9, "FLEE/HIT บวกตรง ๆ");
  ok(d({ critPct: 6 }).crit === b.crit + 6, "คริ +6");
  ok(d({ maxHpPct: 20 }).maxHp === Math.floor(b.maxHp * 1.2) && d({ maxSpPct: 8 }).maxSp === Math.floor(b.maxSp * 1.08), "HP/SP สูงสุด %");
  ok(d({ maxHpPct: 20 }).hpRegen >= b.hpRegen, "ฟื้น HP ตามเลือดสูงสุดที่เพิ่ม");
  ok(d({ defPct: 8 }).defPct === b.defPct + 8, "DEF +8 จุด %");
  ok(d({ defPct: 500 }).defPct === 90, "DEF % รวมไม่เกิน 90");
  ok(d({ breakPct: 20 }).defPct === 0 && d({ breakPct: 20 }).defBonus === Math.floor(b.defBonus * 0.8), "เกราะแตกลด defPct (ไม่ต่ำกว่า 0) และ DEF เสริม 20%");
  ok(d({ aspdPct: 15 }).aspdMs === Math.max(300, Math.round(b.aspdMs / 1.15)), "ความเร็วตี +15%");
  ok(d({ slowPct: 50 }).aspdMs === Math.round(b.aspdMs / 0.5), "ช้า 50% = ตีห่างเป็น 2 เท่า");
  ok(slowedMs(150, 50) === 300 && slowedMs(150, 0) === 150 && slowedMs(150, undefined) === 150, "slowedMs");
  const g = derive(50, st, NO_GEAR, { atkPct: 10 });
  ok(g.maxHp === b.maxHp && g.flee === b.flee && g.matkMax === b.matkMax, "ปรับ ATK อย่างเดียว ค่าอื่นไม่ขยับ");
}

group("เกราะแตก/ดาเมจเข้าสูตรเดียวกัน (foeDefense + physicalAttack + magicAttack)");
{
  const def = { flee: 10, defPct: 30, defBonus: 8, mdefPct: 12 };
  ok(eq(foeDefense(def), { flee: 10, defPct: 30, defBonus: 8, mdefPct: 12 }) && eq(foeDefense(def, {}), foeDefense(def)), "ไม่มี mods = ค่าเดิม");
  const f = foeDefense(def, { breakPct: 20 });
  ok(f.defPct === 10 && f.defBonus === 6 && f.mdefPct === 12 && f.flee === 10, "เกราะแตก 20: defPct −20 จุด, DEF เสริม ×0.8, MDEF ไม่แตะ", f);
  ok(foeDefense({}, { breakPct: 50 }).defPct === 0, "มอนไม่มี DEF = 0 ไม่ติดลบ");
  const rng = () => 0.5;   // ไม่คริ (50 ≥ crit) ตีโดน
  const hit = (d: ReturnType<typeof foeDefense>) => physicalAttack({ atk: 1000, hit: 100, crit: 0, noMiss: true }, d, rng).dmg;
  ok(hit(foeDefense(def, { breakPct: 20 })) > hit(foeDefense(def)), "เกราะแตก → ดาเมจกายภาพเพิ่มจริงผ่าน physicalAttack");
  const mg = (mdef: number) => magicAttack({ matkMin: 100, matkMax: 100, pct: 250 }, { mdefPct: mdef }, rng).dmg;
  ok(mg(0) === 250 && mg(20) === 200, "เวท: MATK × % หัก MDEF %");
  ok(magicAttack({ matkMin: 100, matkMax: 200, pct: 100 }, {}, () => 0).dmg === 100 && magicAttack({ matkMin: 100, matkMax: 200, pct: 100 }, {}, () => 0.9999).dmg === 200, "MATK สุ่มระหว่าง min–max");
  ok(magicAttack({ matkMin: 100, matkMax: 100, pct: 100, elemMul: 1.25 }, {}, rng).dmg === 125 && magicAttack({ matkMin: 1, matkMax: 1, pct: 1 }, { mdefPct: 99 }, rng).dmg === 1, "ตัวคูณธาตุ + ขั้นต่ำ 1");
}

group("ข้อมูลสกิล ↔ ตัวรองรับ (supportedSkill)");
{
  // หมอผี (skills_shaman.json ขั้น 1 v1 7 + ขั้น 3 v3 8) เพิ่มภายหลังและไม่มี _v2_ จึงเข้า LEARNABLE_V1 ด้วย → ตาราง V1 เดิม 4 อาชีพยัง 29
  ok(LEARNABLE_V1.filter((d) => d.class !== "shaman").length === 29 && LEARNABLE_V1.filter((d) => d.class === "shaman").length === 15, "29 สกิล (+พรปราบมาร) · หมอผี 15", LEARNABLE_V1.length);
  const flagged = LEARNABLE.filter((d) => d.implemented).map((d) => d.id).sort();
  const sup = [...SUPPORTED_SKILLS].sort();
  ok(eq(flagged, sup), "implemented:true ใน skills.json ตรงกับชุดที่ engine รองรับพอดี (ไม่มีมั่ว)", { flagged: flagged.length, sup: sup.length });
  ok(Object.keys(ACTIVE_BEHAVIOR).every((id) => id.startsWith("muay_v2_") || id.startsWith("gun_v2_") || id.startsWith("hermit_v2_") || LEARNABLE.some((d) => d.id === id && d.kind === "active")), "ทุก behavior ผูกกับสกิลแอ็กทีฟที่มีจริง");
  // สกิลเรียกผีของหมอผี (d.summon) ใช้ระบบ SUMMONS ใน MapRoom (castSummon) ไม่ผ่าน ACTIVE_BEHAVIOR
  ok(LEARNABLE.filter((d) => d.kind === "active" && !d.summon).every((d) => !!ACTIVE_BEHAVIOR[d.id]), "ทุกสกิลแอ็กทีฟมี behavior (ยกเว้นสกิลเรียกผี)", LEARNABLE.filter((d) => d.kind === "active" && !d.summon && !ACTIVE_BEHAVIOR[d.id]).map((d) => d.id));
  ok(LEARNABLE.filter((d) => d.summon).every((d) => d.kind === "active" && d.class === "shaman"), "สกิลเรียกผีเป็นแอ็กทีฟของหมอผี");
  for (const d of LEARNABLE) ok(supportedSkill(d), `${d.id} ออกฤทธิ์ได้`);
  ok(castRangeOf(LEARNABLE.find((d) => d.id === "dual_v1_a3")!) === 3, "พุ่งแทงใช้ระยะ 3 ตามตาราง");
  ok(["gunner_v1_a1", "gunner_v1_a2", "gunner_v1_a3", "hermit_v1_a2", "hermit_v1_a3", "hermit_v1_a1"].every((id) => castRangeOf(LEARNABLE.find((d) => d.id === id)!) === 1), "สกิลระยะไกล (ยังไม่มีระบบยิง) ใช้ระยะตีเดิม 1 ช่อง");
  ok(needsTarget(LEARNABLE.find((d) => d.id === "muay_v1_a3")!) === false && needsTarget(LEARNABLE.find((d) => d.id === "hermit_v1_a1")!) === false && needsTarget(LEARNABLE.find((d) => d.id === "muay_v1_a1")!) === true, "สกิลวงรอบตัว/ฟื้น HP ไม่ต้องมีเป้า");
}

group("ค่าต่อระดับ อ่านจาก skills.json");
{
  const a2 = LEARNABLE.find((d) => d.id === "muay_v1_a2")!;
  ok(damagePctAt(a2, 1) === 320 && damagePctAt(a2, 5) === 440, "หมัดยักษ์ Lv1=320 Lv5=440");
  ok(stunMsAt(a2, 1) === 1000 && stunMsAt(a2, 5) === 2000 && stunMsAt(a2, 3) === 1500, "มึน 1.0–2.0 วินาที");
  ok(damagePctAt(a2, 0) === 320 && damagePctAt(a2, 99) === 440, "ระดับนอกช่วงถูกบีบ 1..5");
  ok(effectAt(a2, "nope", 1) === undefined, "ไม่มี effect = undefined");
  const b1 = LEARNABLE.find((d) => d.id === "muay_v1_b1")!;
  ok(eq(modsAt(b1, 1), { atkPct: 6, defPct: 4 }) && eq(modsAt(b1, 5), { atkPct: 14, defPct: 8 }), "ปลุกลมปราณ Lv1/Lv5 ตัวปรับ", modsAt(b1, 5));
  const gp2 = LEARNABLE.find((d) => d.id === "gunner_v1_p2")!;
  ok(eq(modsAt(gp2, 3), { hit: 12, critPct: 3 }), "มือนิ่ง Lv3 = HIT+12 คริ+3");
  ok(healAmount(100, 200, 120, 0) === 180 && healAmount(100, 200, 120, 20) === 216 && healAmount(0, 0, 100) === 1, "ฟื้น HP = MATK กลาง × % × (1+เมตตา) ขั้นต่ำ 1");
}

group("พาสซีฟ: เฉพาะที่เรียนแล้ว + สายอาชีพที่ใช้ได้");
{
  const lv = { muay_v1_p1: 5, muay_v1_p2: 2, muay_v1_p3: 0, gunner_v1_p1: 5, dual_v1_p3: 3 };
  const m = passiveModsOf(lv, "muay") as Record<string, number>;
  ok(m.maxHpPct === 20 && m.atkPct === 6 && m.flee === undefined, "นักมวย: HP+20% ATK+6% (P3 ระดับ 0 ไม่ติด, ของสายอื่นไม่ติด)", m);
  ok(eq(passiveModsOf(lv, null), {}), "ยังไม่มีอาชีพ = ไม่มีพาสซีฟสาย");
  ok(eq(passiveModsOf(undefined, "muay"), {}) && eq(passiveModsOf({ muay_v1_b1: 5 }, "muay"), {}), "ไม่มีข้อมูล / บัฟไม่ใช่พาสซีฟ = ว่าง");
  ok((passiveModsOf({ muay_v1_p2: 99 }, "muay") as Record<string, number>).atkPct === 15, "ระดับเกินกำหนดถูกบีบที่ระดับสูงสุด (ATK +15%)");
  const all = passiveModsOf({ dual_v1_p1: 5, dual_v1_p2: 5, dual_v1_p3: 5 }, "twinblade") as Record<string, number>;
  ok(all.aspdPct === 15 && all.flee === 20 && all.critPct === 10, "ดาบคู่ P1–P3 Lv5", all);
}

group("เรขาคณิต: วง / เส้นตรง / พุ่งแทง");
{
  const mobs = [{ id: "a", x: 5, y: 5 }, { id: "b", x: 6, y: 5 }, { id: "c", x: 7, y: 7 }, { id: "d", x: 9, y: 9 }, { id: "e", x: 4, y: 4 }, { id: "f", x: 5, y: 6 }, { id: "g", x: 6, y: 6 }];
  const near = pickAoe({ x: 5, y: 5 }, mobs, 2, 5);
  ok(near.length === 5 && !near.includes("d"), "วงรัศมี 2 ไม่เกิน 5 ตัว ไม่เอาตัวนอกวง", near);
  ok(near[0] === "a", "เรียงใกล้ศูนย์กลางก่อน");
  ok(pickAoe({ x: 5, y: 5 }, mobs, 2, 5, "c")[0] === "c", "เป้าหมายหลักมาก่อนเสมอ (ถ้าอยู่ในวง)");
  ok(pickAoe({ x: 5, y: 5 }, mobs, 2, 5, "d").every((id) => id !== "d"), "เป้าหมายหลักนอกวง ไม่ถูกดึงเข้ามา");
  ok(pickAoe({ x: 5, y: 5 }, mobs, 2, 0).length === 0 && pickAoe({ x: 99, y: 99 }, mobs, 2, 5).length === 0, "max 0 / วงว่าง = ว่าง");
  ok(eq(lineCells({ x: 0, y: 0 }, { x: 2, y: 0 }, 5), [1, 2, 3, 4, 5].map((x) => ({ x, y: 0 }))), "เส้นตรงแนวนอนยาว 5 ช่องเลยเป้าหมาย");
  ok(eq(lineCells({ x: 0, y: 0 }, { x: 1, y: 1 }, 3), [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }]), "เส้นตรงแนวทแยง");
  ok(lineCells({ x: 0, y: 0 }, { x: 0, y: 0 }, 5).length === 0, "ยิงใส่ตัวเอง = ไม่มีเส้น");
  ok(lineCells({ x: 0, y: 0 }, { x: 5, y: 0 }, 5, (x) => x < 3).length === 2, "เส้นหยุดที่ช่องเดินไม่ได้");
  const row = [{ id: "n1", x: 1, y: 0 }, { id: "n2", x: 2, y: 0 }, { id: "n3", x: 3, y: 0 }, { id: "n4", x: 4, y: 0 }, { id: "off", x: 2, y: 1 }];
  ok(eq(pickLine({ x: 0, y: 0 }, { x: 1, y: 0 }, row, 3), ["n1", "n2", "n3"]), "ทะลุไม่เกิน 3 ตัว เรียงจากใกล้ ไม่เอาตัวนอกเส้น");
  ok(pickLine({ x: 0, y: 0 }, { x: 1, y: 0 }, row, 5).length === 4, "เส้นยาว 5 มีมอน 4 ตัวบนเส้น");
  ok(pierceFactor(0) === 1 && pierceFactor(1) === 0.7 && pierceFactor(2) === 0.7, "ตัวที่ 2–3 ได้ 70%");
  // พุ่งแทง: ใช้ A* จริงของเกม (pathNear) บนกริดจำลอง
  const grid = (blocked: (x: number, y: number) => boolean) => ({ W: 20, H: 20, isWalkable: (x: number, y: number) => x >= 0 && y >= 0 && x < 20 && y < 20 && !blocked(x, y) }) as unknown as Parameters<typeof pathNear>[0];
  const stab = (from: Cell, tg: Cell, blocked: (x: number, y: number) => boolean = () => false, max = 4) => planStab(from, tg, () => pathNear(grid(blocked), from.x, from.y, tg.x, tg.y, 1), max);
  ok(eq(stab({ x: 5, y: 5 }, { x: 5, y: 6 }), { cell: { x: 5, y: 5 }, moved: false, path: [] }), "ติดเป้าอยู่แล้ว = ไม่ขยับ");
  const s3 = stab({ x: 5, y: 5 }, { x: 8, y: 5 })!;
  ok(s3.moved && s3.cell.x === 7 && s3.cell.y === 5 && s3.path.length === 2, "ห่าง 3 ช่อง → ไปยืนติดเป้าด้านที่ใกล้ตัว (หน้าเป้า) เดิน 2 ก้าว", s3);
  ok(stab({ x: 5, y: 5 }, { x: 8, y: 5 }, (x) => x === 6) === null, "กำแพงปิดทั้งแถวกลางทาง = พุ่งไม่ได้ (null)");
  const detour = stab({ x: 5, y: 5 }, { x: 8, y: 5 }, (x, y) => x === 6 && y === 5);
  ok(detour !== null && detour.moved && detour.path.length <= 4 && detour.path.every((c) => !(c.x === 6 && c.y === 5)), "กำแพงช่องเดียวขวางตรงหน้า → อ้อมผ่านช่องเดินได้ ไม่ทะลุกำแพง", detour);
  ok(stab({ x: 5, y: 5 }, { x: 12, y: 5 }) === null, "ไกลเกินระยะพุ่ง (เส้นทางยาวเกิน maxSteps) = null");
  ok(stab({ x: 5, y: 5 }, { x: 8, y: 5 }, (x, y) => Math.abs(x - 8) <= 1 && Math.abs(y - 5) <= 1 && !(x === 8 && y === 5)) === null, "ช่องรอบเป้าเดินไม่ได้หมด = null");
  ok(planStab({ x: 0, y: 0 }, { x: 3, y: 0 }, () => [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }], 4) === null, "เส้นทางที่ไปจบบนตัวเป้า = ไม่ยืนทับ (null)");
}

console.log(`\nผ่าน ${pass} ข้อ ไม่ผ่าน ${fail} ข้อ`);
process.exit(fail ? 1 : 0);
