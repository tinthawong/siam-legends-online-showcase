// เทสต์ระบบสถานะ (บัฟ/ดีบัฟ) + สกิลที่ออกฤทธิ์จริง ฝั่ง server (ขั้น B2) ผ่าน MapRoom จริง + SQLite จริง (ไม่ใช้ wrangler/D1 ของเกม)
// รัน: node tools/run_test_skill_effects.mjs  (2 รอบ: สวิตช์ปิดตามไฟล์จริง · สวิตช์เปิดแพตช์เฉพาะใน bundle ทดสอบ: --status-flag=on --skill-flag=on --class-flag=on)
import { damagePctAt, healPctAt } from "../shared/skillEffects";
import { MUAY_V2_ENABLED } from "../shared/muayV2Config";
import { GUN_V2_ENABLED } from "../shared/gunV2Config";
import { HERMIT_V2_ENABLED } from "../shared/hermitV2Config";
import { readFileSync } from "node:fs";
import { MOBS, derive, physicalAttack } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { J, sleep, addMob, addPlayer, dmgTo, fixed, makeRoom, openSpot, withRandom, type R } from "./status_harness";
import { LEARNABLE, LEARNABLE_V1, type LearnableSkill } from "../shared/skillData";
import { GUN_DMG_MUL } from "../shared/skillBalance";
import dualV2Raw from "../shared/data/skills_dual_v2.json";
import muayV2Raw from "../shared/data/skills_muay_v2.json";
import gunV2Raw from "../shared/data/skills_gun_v2.json";
import hermitV2Raw from "../shared/data/skills_hermit_v2.json";
import { SKILLS } from "../shared/skills";
import { STATUS_EFFECTS_ENABLED, STAB_STEP_MS, ZONE_TICK_MS, SKILL_HIT_GAP_MS, SKILL_WINDUP_MS, SKILL_CHAIN, SKILL_SPRAY, SKILL_LUNGE, SKILL_LINE_FULL, SKILL_RAIN, SKILL_DASH_LINE, SKILL_STAB_PASS, SKILL_HEAL_DELAY_MS, SKILL_ORB, SKILL_BURST, SKILL_LINE_DELAY_MS, SKILL_RANGE_OVERRIDE, SKILL_KICK3 } from "../shared/effectConfig";
import { SKILL_LEARN_ENABLED } from "../shared/skillConfig";
import { CLASS_ACTIVE } from "../shared/classConfig";
import { RANGED_ACTIVE } from "../shared/rangedConfig";
import { pinSkillTable, PIN } from "./pin_skill_table";
import { CLASS_TRAITS } from "../shared/game";
// ชุดนี้ทดสอบผลสกิล/บัฟเทียบกับ derive() ตรง ๆ → ปิดค่าติดตัวอาชีพ (CLASS_TRAITS 2026-10-26 · มีเทสต์ของตัวเองใน test_pk_channel)
for (const k of Object.keys(CLASS_TRAITS)) delete (CLASS_TRAITS as Record<string, unknown>)[k];
pinSkillTable();   // เทสต์กลไกใช้ตัวเลขดาเมจตรึงก่อนปรับสมดุล

const ON = STATUS_EFFECTS_ENABLED;
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const NOW = Date.now();   // เวลาเริ่มทดสอบ (สถานะที่ติดอยู่ต้องยังไม่หมดตามนาฬิกาจริงด้วย เพราะ recalc ใช้นาฬิกาเดียวกัน)
const origErr = console.error; console.error = (...a: unknown[]) => { if (String(a[0]).includes("failed")) return; origErr(...a); };

// ---------- ตารางสกิล (อ่าน CSV จริง คนละแหล่งกับ skills.json) ----------
function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n") { row.push(cur.replace(/\r$/, "")); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
const csv = parseCsv(readFileSync("docs/skills_table_v1.csv", "utf8").replace(/^﻿/, "")).slice(1).filter((r) => r.length > 20 && r[3]);
interface Row { id: string; kind: string; sp: number; cd: number; rng: string; tgt: string; hits: number; per: number[]; special: string; perLv: string; dur: string }
const rows: Row[] = csv.map((r) => ({ id: r[3], kind: r[5], sp: Number(r[8]) || 0, cd: Number(r[9]) || 0, rng: r[10], tgt: r[11], hits: Number(r[12]) || 1, per: r.slice(13, 18).map(Number), special: r[23], perLv: r[24], dur: r[25] }));
for (const r of rows) if (PIN[r.id]) r.per = [...PIN[r.id]];   // ตารางที่เทสต์ใช้เทียบ = ตัวเลขตรึงเดียวกับที่ตรึงใน LEARNABLE (เทสต์กลไก ไม่เกี่ยวกับสมดุล)
// ปืนดาเมจ × GUN_DMG_MUL (skillBalance · 2026-10-22): ตารางเทียบปรับตามแบบเดียวกับ scaleDmg (ปัดต่อระดับ) เฉพาะท่าที่มีดาเมจ
for (const r of rows) if (r.id.startsWith("gunner_") && !PIN[r.id] && LEARNABLE.find((d) => d.id === r.id)?.effects.some((e) => e.stat === "damagePct") && LEARNABLE.find((d) => d.id === r.id)?.kind === "active") r.per = r.per.map((v) => Math.round(v * GUN_DMG_MUL));
const csvNums = (s: string): number[] => (s.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);

const L = (id: string) => LEARNABLE.find((d) => d.id === id)!;
// กลไก V2 (จังหวะ/สัดส่วนดาเมจ) ทดสอบกับค่าดิบในไฟล์ · ค่าหลังปรับสมดุล (shared/skillBalance.ts) ตรวจที่ตาราง SP/ดาเมจด้วย L()
const RAW_V2 = new Map(([...dualV2Raw, ...muayV2Raw, ...gunV2Raw, ...hermitV2Raw] as unknown as LearnableSkill[]).map((d) => [d.id, d]));
const D = (id: string) => (RAW_V2.has(id) && LEARNABLE.some((d) => d.id === id) ? RAW_V2.get(id)! : L(id));
const casts0 = (log: R[], from: number) => log.slice(from).filter((x) => x.t === "cast");
const isSelf = (t: string) => /^area/.test(t) && !/รอบเป้า|ที่พื้น/.test(t);   // วงรอบตัวผู้ใช้
const ACTIVES = rows.filter((r) => r.kind === "active");

// ======================================================================================================
group(`โหมดทดสอบ: STATUS_EFFECTS_ENABLED = ${ON} · SKILL_LEARN_ENABLED = ${SKILL_LEARN_ENABLED} · CLASS_ACTIVE = ${CLASS_ACTIVE}`);
ok(LEARNABLE_V1.filter((d) => d.class !== "shaman").length === 29 && rows.length === 29,   // หมอผีอยู่ skills_shaman.json (ไม่อยู่ใน CSV)
 "ตารางสกิล CSV 29 แถว = skills.json 29 สกิล (+พรปราบมาร)");
ok(LEARNABLE.every((d) => d.implemented), "ทุกสกิลใน skills.json ตั้ง implemented:true แล้ว (B2)");
ok(SKILLS && Object.keys(SKILLS).length === 2, "สกิลเริ่มต้นยังมี 2 ตัว");

// ======================================================================================================
// สวิตช์ปิด = เหมือนเดิม 100%
// ======================================================================================================
if (!ON) {
  group("สวิตช์ปิด: ข้อความ skill ของสกิลที่เรียนไม่ทำอะไร · ไม่มี fx/cast · ไม่มีสถานะ · derive เท่าเดิม");
  const room = makeRoom(), O = openSpot(room);
  const me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { muay_v1_a1: 5, muay_v1_b1: 5, muay_v1_p1: 5, muay_v1_p2: 5 } });
  const m = addMob(room, O.x + 1, O.y);
  const sp0 = me.p.sp;
  for (const id of ["muay_v1_a1", "muay_v1_a3", "muay_v1_b1", "hermit_v1_a1"]) await me.send({ t: "skill", id, target: m.id });
  ok(me.p.sp === sp0 && me.p.skill === null && me.p.target === null, "ไม่หัก SP ไม่เข้าคิวสกิล ไม่ตั้งเป้า", { sp: me.p.sp, skill: me.p.skill });
  ok(!me.log.some((x) => x.t === "cast" || x.t === "fx"), "ไม่มีข้อความ cast/fx เลย");
  ok(room.applyFx(m, { kind: "stun", src: "p1", durationMs: 1000 }, NOW) === "ignored" && !(m.fx && m.fx.length), "applyFx ถูกปฏิเสธ ไม่มีสถานะ");
  ok(room.applyFx(me.p, { kind: "x", src: "p1", durationMs: 1000, mods: { atkPct: 50 } }, NOW) === "ignored" && me.p.fx.length === 0, "ผู้เล่นก็ไม่ติดสถานะ");
  const base = derive(me.p.level, me.p.st, me.p.gear);
  room.recalc(me.p);
  ok(J(me.p.der) === J(base), "มีพาสซีฟที่เรียนไว้ แต่ derive เท่าเดิมทุกตัวเลข (ไม่เข้าสูตร)");
  me.p.fx.push({ kind: "x", src: "s", until: Date.now() + 9000, power: 0, stacks: 1, maxStacks: 1, mods: { atkPct: 5 } });   // ยัดสถานะเข้าไปตรง ๆ: สวิตช์ปิดต้องไม่เผยใน view
  ok(!("fx" in room.view(me.p)) && !("fx" in room.view(m)), "view() ไม่มี field fx แม้มีข้อมูลสถานะค้าง");
  me.p.fx.length = 0;
  ok(me.p.moveMs === 150, "ความเร็วเดินเท่าเดิม");
  // สกิลเริ่มต้นและตีธรรมดายังทำงานตามเดิม
  fixed(me.p); me.p.sp = 100; me.p.skill = "golden_fist";
  const from = me.log.length;
  await withRandom(() => room.castSkill(me.p, m, NOW));
  const sh = me.log.slice(from).find((x) => x.t === "skill_hit");
  ok(!!sh && sh.hits.length === 1 && sh.hits[0].dmg === Math.round(1000 * 2.5), "หมัดทอง (สกิลเริ่มต้น) ยังออกดาเมจ ATK × 2.5 เท่าเดิม", J(sh));
  ok(!me.log.some((x) => x.t === "cast" || x.t === "fx"), "หลังใช้สกิลเริ่มต้น ก็ยังไม่มี cast/fx");
  room.tick();
  ok(room.fxActive.size === 0 && room.zones.length === 0, "tick ไม่สร้างงานสถานะ/วง");
  for (const id of ["constructor", "__proto__", "toString", "hasOwnProperty", 5, null, undefined]) await me.send({ t: "skill", id, target: m.id });
  ok(me.p.skill === null && me.p.target === null, "id ชื่อคุณสมบัติของ Object / ค่าแปลก: ไม่ตั้งสกิลรอ ไม่ตั้งเป้า ไม่ล้ม", { skill: me.p.skill, target: me.p.target });
}

if (ON) {
  // ====================================================================================================
  // ตารางสกิล: ทุกสกิลแอ็กทีฟ ระดับ 1 และ 5
  // ====================================================================================================
  group("สกิลแอ็กทีฟทุกตัว Lv1–Lv5: ดาเมจต่อครั้ง/จำนวนครั้ง/จำนวนเป้า/SP/คูลดาวน์ ตรงตาราง CSV (ฐาน ATK/MATK แยกกัน)");
  for (const row of ACTIVES) {
    const d = D(row.id), shape = row.tgt;
    for (const L of [1, 2, 3, 4, 5]) {
      const room = makeRoom(), O = openSpot(room);
      const me = addPlayer(room, "p1", { ...O, cls: d.class, levels: { [d.id]: L } });
      fixed(me.p);
      if (d.basis === "matk") me.p.der.atk = 333; else { me.p.der.matkMin = 777; me.p.der.matkMax = 777; }   // แยกฐาน ATK/MATK ให้ใช้ผิดตัวแล้วเลขเพี้ยน
      const pct = row.per[L - 1], isHeal = /ฟื้น HP/.test(row.special);
      const label = `${row.id} Lv${L}`;
      if (isHeal) continue;   // ฮีลทดสอบแยกด้านล่าง
      const mobs: R[] = [];
      let primary: R | null = null;
      const magic = d.basis === "matk";
      if (shape === "single") {
        primary = addMob(room, O.x + 1, O.y); mobs.push(primary);
      } else if (isSelf(shape)) {   // รอบตัว
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [2, 0], [0, 2], [-2, 0]]) mobs.push(addMob(room, O.x + dx, O.y + dy));
        mobs.push(addMob(room, O.x + 3, O.y + 3));
      } else if (/รอบเป้า/.test(shape)) {
        primary = addMob(room, O.x + 1, O.y); mobs.push(primary);
        for (const [dx, dy] of [[2, 0], [3, 0], [1, 1], [1, -1], [2, 1], [3, 1]]) mobs.push(addMob(room, O.x + dx, O.y + dy));
        mobs.push(addMob(room, O.x + 5, O.y + 4));
      } else if (/^line/.test(shape)) {
        for (let i = 1; i <= 4; i++) mobs.push(addMob(room, O.x + i, O.y));
        primary = mobs[0];
      } else if (/ที่พื้น/.test(shape)) {
        primary = addMob(room, O.x + 1, O.y); mobs.push(primary);
        for (const [dx, dy] of [[2, 0], [1, 1], [1, -1], [2, 1], [2, -1], [3, 0]]) mobs.push(addMob(room, O.x + dx, O.y + dy));
        mobs.push(addMob(room, O.x + 6, O.y));
      } else throw new Error("ไม่รู้จักรูปแบบเป้าหมาย " + shape);
      if (/^เข้าถึง/.test(row.rng)) { mobs[0].x = O.x + 3; }   // พุ่งแทง: เป้าห่าง 3 ช่อง
      const from = me.log.length;
      const sp0 = me.p.sp;
      const cast = await withRandom(() => room.castLearned(me.p, primary, d, L, NOW));
      ok(cast === true, `${label}: ใช้สำเร็จ`);
      ok(sp0 - me.p.sp === row.sp, `${label}: หัก SP ${row.sp}`, sp0 - me.p.sp);
      const cdr = 0;   // DEX ไม่ลดคูลดาวน์แล้ว (ผู้ใช้สั่ง 2026-10-20)
      ok(me.p.skillReady[d.id] === NOW + Math.round(row.cd * 1000 * (1 - cdr / 100)), `${label}: คูลดาวน์ ${row.cd} วิ${cdr ? ` (ลด ${cdr}% จาก DEX)` : ""}`, me.p.skillReady[d.id] - NOW);
      const casts = me.log.slice(from).filter((x) => x.t === "cast");
      ok(casts.length === 1 && casts[0].skill === d.id && casts[0].lv === L && casts[0].src === "p1", `${label}: ส่งข้อความ cast 1 ครั้ง`, J(casts));
      const per = Math.round(1000 * (pct / 100));
      const mx = Number((shape.match(/≤(\d+)/) ?? [])[1] ?? 1);
      if (SKILL_BURST[d.id]) {   // มณฑลแสง: ละเอียดในกลุ่มของมันเอง
        await withRandom(() => room.tickWindups(NOW + SKILL_BURST[d.id].landMs));
        ok(mobs.some((m) => dmgTo(me.log, from, m.id).length > 0) && room.zones.length === 0 && room.windups.length === 0, `${label}: แสงลงแล้วมีดาเมจ ไม่มีวงค้าง คิวว่าง`);
        continue;
      }
      if (/ที่พื้น/.test(shape)) {
        ok(mobs.every((m) => m.hp === m.maxHp) && me.log.slice(from).filter((x) => x.t === "hit").length === 0, `${label}: วางวงที่พื้นยังไม่มีดาเมจทันที`);
        ok(me.log.slice(from).find((x) => x.t === "cast")?.zone?.ms === row.hits * ZONE_TICK_MS && me.log.slice(from).find((x) => x.t === "cast")?.zone?.r === 2, `${label}: cast บอกวง รัศมี 2 นาน ${row.hits} วิ`);
        let t = NOW;
        for (let i = 1; i <= row.hits + 3; i++) { t = NOW + i * ZONE_TICK_MS; await withRandom(() => room.tickZones(t)); }
        const per2 = mobs.map((m) => dmgTo(me.log, from, m.id));
        const hitMobs = per2.filter((a) => a.length > 0);
        ok(hitMobs.length === mx, `${label}: โดนไม่เกิน ${mx} ตัว (รัศมี 2 รอบเป้า) จริง ${hitMobs.length}`, per2.map((a) => a.length));
        ok(hitMobs.every((a) => a.length === row.hits && a.every((v) => v === per)), `${label}: ตัวละ ${row.hits} ครั้ง ครั้งละ ${per} (MATK 1000 × ${pct}%)`, J(hitMobs));
        ok(per2[per2.length - 1].length === 0, `${label}: มอนนอกวงไม่โดน`);
        ok(room.zones.length === 0, `${label}: วงหมดอายุแล้วหายไป`);
        continue;
      }
      const WIN = SKILL_WINDUP_MS[d.id] ?? 0;   // ท่าง้าง: ดาเมจลงตอนหมัดกระแทก
      if (WIN) { ok(mobs.every((m) => m.hp === m.maxHp), `${label}: ท่าง้าง ${WIN} ms ยังไม่มีดาเมจตอนกด`); await withRandom(() => room.tickWindups(NOW + WIN)); }
      if (SKILL_LUNGE[d.id]) {   // พุ่งแล้วระเบิด: ตรวจละเอียดในกลุ่มของมันเอง · ตรงนี้ตรวจแค่ว่าครบคิวแล้วมีดาเมจ
        await withRandom(() => room.tickWindups(NOW + SKILL_LUNGE[d.id].blastMs));
        ok(mobs.some((m) => dmgTo(me.log, from, m.id).length > 0) && room.windups.length === 0, `${label}: พุ่ง+ระเบิดครบแล้วมีดาเมจ คิวว่าง`);
        continue;
      }
      if (SKILL_DASH_LINE[d.id]) {   // พุ่งผ่านเส้นตรง/คลื่นฟัน: ละเอียดในกลุ่มของมันเอง
        await withRandom(() => room.tickWindups(NOW + 5000));
        ok(mobs.some((m) => dmgTo(me.log, from, m.id).length > 0) && room.windups.length === 0, `${label}: พุ่งผ่านแล้วมีดาเมจ คิวว่าง`);
        continue;
      }
      if (SKILL_CHAIN[d.id]) {   // หมัดรัว/ฟันพายุ: ละเอียดในกลุ่มของมันเอง · ตรงนี้ตรวจรวมดาเมจ = hits × damagePct
        const C2 = SKILL_CHAIN[d.id];
        await withRandom(() => room.tickWindups(NOW + Math.max(C2.bigAtMs ?? 0, C2.startMs + C2.jabs * C2.gapMs)));
        const tg = mobs.filter((m) => dmgTo(me.log, from, m.id).length > 0);
        ok(tg.length >= 1 && room.windups.length === 0, `${label}: ฟันครบตามคิว คิวว่าง`);
        const sum = tg.reduce((n, m) => n + dmgTo(me.log, from, m.id).reduce((a, b) => a + b, 0), 0);
        const want = Math.round(1000 * (pct * (row.hits || 1) / 100));
        ok(Math.abs(sum - want) <= C2.jabs, `${label}: ดาเมจรวมทั้งท่า = ${row.hits || 1} × ${pct}% = ${want}`, sum);
        continue;
      }
      if (SKILL_SPRAY[d.id]) {   // ยิงรัวสุ่มเป้า: นัดเล็ก shots นัด + นัดใหญ่ปิดท้าย · รวมเท่า hits × damagePct
        const SPc = SKILL_SPRAY[d.id], totalPct = pct * row.hits;
        await withRandom(() => room.tickWindups(NOW + SPc.bigMs + 100));
        const all = mobs.map((m) => dmgTo(me.log, from, m.id));
        const flat = all.flat();
        const small = Math.round(1000 * totalPct * (1 - SPc.bigShare) / SPc.shots / 100), bigD = Math.round(1000 * totalPct * SPc.bigShare / 100);
        ok(flat.length === SPc.shots + 1 && flat.filter((v) => v === small).length === SPc.shots && flat.filter((v) => v === bigD).length === 1, `${label}: ยิงนัดเล็ก ${SPc.shots} นัด นัดละ ${small} + นัดใหญ่ ${bigD}`, J(all));
        ok(primary ? dmgTo(me.log, from, primary.id).length >= 1 : true, `${label}: นัดแรกลงเป้าที่กด`);
        continue;
      }
      if (SKILL_RAIN[d.id]) {   // ฝนกระสุน: กดแล้วยังไม่มีดาเมจ · นัดแรกถึงพื้นที่ flightMs · ไล่ทีละนัดจนครบ
        const R2 = SKILL_RAIN[d.id], tot = () => mobs.reduce((n, m) => n + dmgTo(me.log, from, m.id).length, 0);
        ok(tot() === 0, `${label}: กดแล้วยังไม่มีดาเมจ (กระสุนยังไม่ถึงพื้น)`);
        await withRandom(() => room.tickWindups(NOW + R2.flightMs - 1)); ok(tot() === 0, `${label}: ก่อนนัดแรกถึงพื้นยังไม่มีดาเมจ`);
        await withRandom(() => room.tickWindups(NOW + R2.flightMs)); const t1 = tot(); ok(t1 > 0 && t1 <= mx, `${label}: นัดแรกถึงพื้น ตีไม่เกิน ${mx} ตัว (${t1})`);
        await withRandom(() => room.tickWindups(NOW + R2.flightMs + (row.hits + 1) * R2.gapMs));
        ok(room.windups.length === 0, `${label}: ไล่ครบ ${row.hits} นัด คิวว่าง`);
      }
      if (row.hits > 1 && !SKILL_RAIN[d.id]) {   // ตีหลายฮิต: ทันทีหลังกดออกฮิตเดียวต่อเป้า · ที่เหลือทยอยตามจังหวะ SKILL_HIT_GAP_MS (tickHitSeries)
        const first = mobs.map((m) => dmgTo(me.log, from, m.id).length);
        ok(first.every((c) => c <= 1) && first.some((c) => c === 1), `${label}: กดแล้วออกฮิตแรกทันที (ยังไม่ครบ ${row.hits} ฮิต)`, J(first));
        for (let i = 1; i <= row.hits + 1; i++) await withRandom(() => room.tickHitSeries(NOW + WIN + i * SKILL_HIT_GAP_MS));
        ok(room.hitSeries.length === 0, `${label}: ฮิตที่เหลือยิงครบแล้วคิวว่าง`);
      }
      let targets = mobs.filter((m) => dmgTo(me.log, from, m.id).length > 0);
      if (isSelf(shape) || /รอบเป้า/.test(shape)) ok(targets.length === mx, `${label}: โดนสูงสุด ${mx} ตัว (จริง ${targets.length})`, mobs.map((m) => dmgTo(me.log, from, m.id).length));
      if (isSelf(shape)) ok(dmgTo(me.log, from, mobs[7].id).length === 0, `${label}: มอนนอกรัศมีไม่โดน`);
      if (/รอบเป้า/.test(shape)) ok(dmgTo(me.log, from, primary!.id).length === row.hits, `${label}: เป้าหมายหลักโดนครบ ${row.hits} ครั้ง`);
      if (/^line/.test(shape)) {
        if (SKILL_LINE_DELAY_MS[d.id]) await withRandom(() => room.tickWindups(NOW + SKILL_LINE_DELAY_MS[d.id]));
        const got = mobs.map((m) => dmgTo(me.log, from, m.id));
        if (SKILL_LINE_FULL[d.id]) {   // ทุกตัวบนเส้นได้เต็มเท่ากัน ไม่จำกัดจำนวน
          ok(got.slice(0, 4).every((a) => a.length === 1 && a[0] === per), `${label}: ทุกตัวบนเส้น (4 ตัว) ได้เต็ม ${per}`, J(got));
          ok(me.p.x === O.x && me.p.y === O.y, `${label}: ผู้ยิงไม่ขยับ`);
          continue;
        }
        ok(got[0].length === 1 && got[0][0] === per, `${label}: ตัวที่ 1 ได้ 100% = ${per}`, J(got));
        const p70 = Math.round(1000 * (pct / 100) * 0.7);
        ok(got[1].length === 1 && got[1][0] === p70 && got[2].length === 1 && got[2][0] === p70, `${label}: ตัวที่ 2–3 ได้ 70% = ${p70}`, J(got));
        ok(got[3].length === 0, `${label}: ตัวที่ 4 ไม่โดน (ทะลุ ≤3 ตัว)`);
        ok(me.p.x === O.x && me.p.y === O.y, `${label}: ผู้ยิงไม่ขยับ`);
        continue;
      }
      for (const m of targets) {
        const a = dmgTo(me.log, from, m.id);
        ok(a.length === row.hits && a.every((v) => v === per), `${label}: ${m.id} ได้ ${row.hits} ครั้ง ครั้งละ ${per} ${magic ? "(MATK)" : "(ATK)"} × ${pct}%`, J(a));
        ok(m.maxHp - m.hp === per * row.hits, `${label}: HP มอนลดตรงผลรวม`, m.maxHp - m.hp);
      }
      if (/^เข้าถึง/.test(row.rng) && SKILL_STAB_PASS[d.id]?.noMove) {
        ok(!me.log.slice(from).some((x: R) => x.t === "move") && (me.p.x !== O.x || me.p.y !== O.y || Math.max(Math.abs(targets[0].x - O.x), Math.abs(targets[0].y - O.y)) <= 1), `${label}: แทงเงา — ไปอยู่ติดเป้าจริง (SKILL_BLINK) ไม่ส่ง move`);
      } else if (/^เข้าถึง/.test(row.rng)) {
        ok(me.p.x === O.x + 2 && me.p.y === O.y, `${label}: พุ่งไปยืนติดเป้า (หน้าเป้า) ที่ x+2`, { x: me.p.x - O.x, y: me.p.y - O.y });
        const mv = me.log.slice(from).find((x) => x.t === "move" && x.id === "p1");
        ok(!!mv && mv.moveMs === STAB_STEP_MS && mv.path.length === 2 && mv.from.x === O.x, `${label}: ส่ง move ให้ client เล่นภาพพุ่ง`, J(mv));
      }
    }
  }

  // ====================================================================================================
  group("หมัดรัวชิ่ง (หมัดตรง muay_v1_a1): 12 หมัด ดาเมจรวม = 280% · ตัวเดิมตายแล้วชิ่งไปตัวใกล้สุด · ไม่เกิน 5 ตัว · ไม่มีตัวให้ชิ่ง = หมัดที่เหลือไม่ลง");
  {
    const C = SKILL_CHAIN.muay_v1_a1, END = NOW + Math.max(C.bigAtMs ?? 0, C.startMs + C.jabs * C.gapMs);
    const NJ = C.jabs + 1;   // 12 หมัดรัว + หมัดไฟลูกใหญ่ปิดท้าย
    const setup = () => { const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { muay_v1_a1: 1 } }); fixed(me.p); return { room, O, me }; };
    const hitsOf = (me: R, id: string) => me.log.filter((x: R) => x.t === "hit" && x.dst === id);
    { // ตัวเดียว: ยังไม่มีหมัดตอนกด · หมัดมาตามคิว · รวม 12 หมัด
      const { room, O, me } = setup(); const m = addMob(room, O.x + 1, O.y, { hp: 99999, maxHp: 99999 });
      await withRandom(() => room.castLearned(me.p, m, D("muay_v1_a1"), 1, NOW));
      ok(hitsOf(me, m.id).length === 0, "กดแล้วยังไม่มีหมัดทันที");
      await withRandom(() => room.tickWindups(NOW + C.startMs));
      ok(hitsOf(me, m.id).length === 1, "หมัดแรกลงที่ startMs", hitsOf(me, m.id).length);
      await withRandom(() => room.tickWindups(END));
      const hs = hitsOf(me, m.id);
      ok(hs.length === NJ, `ครบ ${C.jabs} หมัด + หมัดไฟปิดท้าย = ${NJ}`, hs.length);
      const per = Math.round(1000 * (280 * (1 - C.bigShare!) / C.jabs / 100)), bigD = Math.round(1000 * 280 * C.bigShare! / 100);
      ok(hs.slice(0, C.jabs).every((h: R) => h.dmg === per) && hs.at(-1).dmg === bigD, `หมัดรัวละ ${per} · หมัดสุดท้ายมีดาเมจ ${bigD} (30% ของ 280%)`, J(hs.map((h: R) => h.dmg)));
      ok(Math.abs(hs.reduce((q: number, h: R) => q + h.dmg, 0) - 2800) <= NJ, "ดาเมจรวมทั้งท่า = 280% เท่าเดิม");
      const lastAt = hs.length; await withRandom(() => room.tickWindups(NOW + C.bigAtMs! - 1)); ok(lastAt === NJ, "(ตรวจรอบแรกครบแล้ว)");
      ok(room.windups.length === 0, "คิวหมัดว่างหลังจบ");
    }
    { // ตัวเดิมตายกลางทาง → ชิ่งไปตัวใกล้สุด (ไม่ใช่ตัวไกล)
      const { room, O, me } = setup(); const a = addMob(room, O.x + 1, O.y, { hp: 1, maxHp: 1 }), near = addMob(room, O.x + 2, O.y, { hp: 99999, maxHp: 99999 }), far = addMob(room, O.x + 3, O.y + 1, { hp: 99999, maxHp: 99999 });
      await withRandom(() => room.castLearned(me.p, a, D("muay_v1_a1"), 1, NOW));
      await withRandom(() => room.tickWindups(END));
      ok(a.hp === 0 && hitsOf(me, a.id).length >= 1, "ตัวแรกตายจากหมัดแรก ๆ", a.hp);
      const n = hitsOf(me, near.id).length;
      ok(hitsOf(me, a.id).length + n + hitsOf(me, far.id).length === NJ || hitsOf(me, a.id).length + n === NJ, `หมัดที่เหลือ (รวมหมัดปิดท้าย) ไปตัวใกล้สุด (รวม ${NJ})`, [hitsOf(me, a.id).length, n, hitsOf(me, far.id).length]);
      ok(n === NJ - hitsOf(me, a.id).length, "ตัวใกล้ได้ทุกหมัดที่เหลือ ตัวไกลไม่ถูกแตะตราบที่ตัวใกล้ยังอยู่", n);
    }
    { // ไม่มีตัวให้ชิ่ง = หมัดที่เหลือไม่ลง · ตัวนอกรัศมีไม่โดน
      const { room, O, me } = setup(); const a = addMob(room, O.x + 1, O.y, { hp: 1, maxHp: 1 }), out = addMob(room, O.x + 1, O.y + 6, { hp: 99999, maxHp: 99999 });
      await withRandom(() => room.castLearned(me.p, a, D("muay_v1_a1"), 1, NOW));
      await withRandom(() => room.tickWindups(END));
      ok(hitsOf(me, a.id).length < NJ && hitsOf(me, out.id).length === 0 && room.windups.length === 0, "ไม่มีตัวในรัศมี → หมัดที่เหลือไม่ลง ไม่ไปตัวไกล", [hitsOf(me, a.id).length, hitsOf(me, out.id).length]);
    }
    { // ไม่เกิน 5 ตัวต่อท่า
      const { room, O, me } = setup(); const ms = [1, 2, 3, 4, 5, 6, 7].map((i) => addMob(room, O.x + 1, O.y + i - 4, { hp: 1, maxHp: 1 }));
      await withRandom(() => room.castLearned(me.p, ms[0], D("muay_v1_a1"), 1, NOW));
      await withRandom(() => room.tickWindups(END));
      ok(ms.filter((m) => hitsOf(me, m.id).length > 0).length <= C.maxTargets, `ชิ่งไม่เกิน ${C.maxTargets} ตัว`, ms.map((m) => hitsOf(me, m.id).length));
    }
    { // ผู้เล่นตายก่อนหมัดถัดไป = หยุด
      const { room, O, me } = setup(); const m = addMob(room, O.x + 1, O.y, { hp: 99999, maxHp: 99999 });
      await withRandom(() => room.castLearned(me.p, m, D("muay_v1_a1"), 1, NOW));
      await withRandom(() => room.tickWindups(NOW + C.startMs));
      me.p.dead = true;
      await withRandom(() => room.tickWindups(END));
      ok(hitsOf(me, m.id).length === 1, "ผู้เล่นตายกลางท่า → หมัดที่เหลือไม่ลง", hitsOf(me, m.id).length);
    }
  }

  // ====================================================================================================
  group("ยิงสามนัด (gunner_v1_a1) ตามเอฟเฟกต์ห่ากระสุน: 14 นัดเล็ก + นัดใหญ่ท้าย · ไม่สุ่ม ยิงเป้าที่กด · ตายแล้วเล็งตัวใกล้ผู้ยิงที่สุด");
  {
    const SPc = SKILL_SPRAY.gunner_v1_a1, SH = SPc.shots + 1;
    const mk = () => { const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "gun", levels: { gunner_v1_a1: 1 } }); fixed(me.p); return { room, O, me }; };
    const cnt = (me: R, id: string) => me.log.filter((x: R) => x.t === "hit" && x.dst === id).length;
    const END = NOW + SPc.bigMs + 100;
    { const { room, O, me } = mk(); const a = addMob(room, O.x + 1, O.y, { hp: 99999, maxHp: 99999 });
      await withRandom(() => room.castLearned(me.p, a, D("gunner_v1_a1"), 1, NOW));
      ok(cnt(me, a.id) === 0, "กดแล้วยังไม่มีนัดไหน (นัดแรกที่ " + SPc.startMs + " ms)");
      await withRandom(() => room.tickWindups(NOW + SPc.startMs - 1)); ok(cnt(me, a.id) === 0, "ก่อนนัดแรก 1 ms ยังไม่ยิง");
      await withRandom(() => room.tickWindups(NOW + SPc.startMs)); ok(cnt(me, a.id) === 1, "นัดแรกยิง");
      await withRandom(() => room.tickWindups(NOW + SPc.startMs + SPc.gapMs)); ok(cnt(me, a.id) === 2, "นัดที่ 2 ตามจังหวะ " + SPc.gapMs + " ms");
      await withRandom(() => room.tickWindups(END));
      const hs = me.log.filter((x: R) => x.t === "hit" && x.dst === a.id).map((x: R) => x.dmg);
      ok(hs.length === SH, `มอนตัวเดียว: ครบ ${SH} นัด (14 เล็ก + 1 ใหญ่)`, hs.length);
      const total = hs.reduce((q: number, v: number) => q + v, 0);
      ok(Math.abs(total - 22500) <= SH, "ดาเมจรวมทั้งท่า = 3 × 750% = 22500", total);
      ok(hs.at(-1) === Math.round(22500 * SPc.bigShare), "นัดสุดท้ายคือนัดใหญ่", J(hs.slice(-2))); }
    { // DEF คงที่ของมอน (defBonus) ต้องไม่หักเต็มทุกนัด: ซอย 15 นัดแล้วเหลือนัดละ 1 ("ยิงขึ้น 1111") · หักรวมเท่าตีนัดเดียว
      const { room, O, me } = mk(); const old = MOBS.mud_crab.defBonus; MOBS.mud_crab.defBonus = 300;
      const a = addMob(room, O.x + 1, O.y, { hp: 99999, maxHp: 99999 });
      await withRandom(() => room.castLearned(me.p, a, D("gunner_v1_a1"), 1, NOW)); await withRandom(() => room.tickWindups(END));
      const hs = me.log.filter((x: R) => x.t === "hit" && x.dst === a.id).map((x: R) => x.dmg), total = hs.reduce((q: number, v: number) => q + v, 0);
      MOBS.mud_crab.defBonus = old;
      ok(hs.every((v: number) => v > 1) && Math.abs(total - (22500 - 300)) <= SH, "มอน DEF เสริม 300: ไม่มีนัดไหนเหลือ 1 · ดาเมจรวม ≈ 22500 − 300", [total, hs.slice(0, 3)]);
    }
    { // สายปืนใช้ "พลังยิง" (ratk จาก DEX) ไม่ใช่ ATK (STR): ลงแต้ม DEX อย่างเดียว (ATK ต่ำ) ต้องไม่เหลือนัดละ 1
      const { room, O, me } = mk(); me.p.der.atk = 5; me.p.der.ratk = 1000;
      const a = addMob(room, O.x + 1, O.y, { hp: 99999, maxHp: 99999 });
      await withRandom(() => room.castLearned(me.p, a, D("gunner_v1_a1"), 1, NOW)); await withRandom(() => room.tickWindups(END));
      const hs = me.log.filter((x: R) => x.t === "hit" && x.dst === a.id).map((x: R) => x.dmg), total = hs.reduce((q: number, v: number) => q + v, 0);
      ok(Math.abs(total - 22500) <= SH && hs.every((v: number) => v > 1), "ATK 5 / พลังยิง 1000: ดาเมจรวมตาม พลังยิง ≈ 22500", [total, hs.slice(0, 3)]);
    }
    { // สายปืนสาย STR (ATK สูง พลังยิงต่ำ) ต้องไม่เบากว่าเดิม: ใช้ค่าที่สูงกว่า
      const { room, O, me } = mk(); me.p.der.atk = 1000; me.p.der.ratk = 5;
      const a = addMob(room, O.x + 1, O.y, { hp: 99999, maxHp: 99999 });
      await withRandom(() => room.castLearned(me.p, a, D("gunner_v1_a1"), 1, NOW)); await withRandom(() => room.tickWindups(END));
      const total = me.log.filter((x: R) => x.t === "hit" && x.dst === a.id).reduce((q: number, x: R) => q + x.dmg, 0);
      ok(Math.abs(total - 22500) <= SH, "ATK 1000 / พลังยิง 5: ใช้ ATK (ค่าสูงกว่า) ดาเมจรวม ≈ 22500", total);
    }
    { // ไม่สุ่ม: ยิงเป้าที่กดทั้งหมดตราบที่ยังไม่ตาย · ตัวข้าง ๆ ไม่โดน
      const { room, O, me } = mk(); const a = addMob(room, O.x + 1, O.y, { hp: 99999, maxHp: 99999 }), b = addMob(room, O.x + 2, O.y + 1, { hp: 99999, maxHp: 99999 });
      room.castLearned(me.p, a, D("gunner_v1_a1"), 1, NOW); room.tickWindups(END);
      ok(cnt(me, a.id) === SH && cnt(me, b.id) === 0, `ไม่สุ่ม: ทุก ${SH} นัดลงเป้าที่กด ตัวข้าง ๆ ไม่โดน`, [cnt(me, a.id), cnt(me, b.id)]);
    }
    if (RANGED_ACTIVE) { // (เฉพาะรอบเปิดยิงไกล — เป้าอยู่ห่างเกิน 1 ช่อง) เป้าตายกลางทาง → เล็งตัวที่ใกล้ผู้ยิงที่สุด (ไม่ใช่ตัวที่ใกล้เป้าเดิม) แล้วยิงต่อจนตาย
      const { room, O, me } = mk(); const a = addMob(room, O.x + 3, O.y, { hp: 1, maxHp: 1 }), nearMe = addMob(room, O.x + 1, O.y + 1, { hp: 99999, maxHp: 99999 }), nearA = addMob(room, O.x + 4, O.y, { hp: 99999, maxHp: 99999 }), far = addMob(room, O.x + 20, O.y, { hp: 99999, maxHp: 99999 });
      await withRandom(() => room.castLearned(me.p, a, D("gunner_v1_a1"), 1, NOW)); await withRandom(() => room.tickWindups(END));
      ok(cnt(me, a.id) === 1 && cnt(me, nearMe.id) === SH - 1 && cnt(me, nearA.id) === 0 && cnt(me, far.id) === 0, "ตัวแรกตายนัดแรก → เล็งตัวที่ใกล้ผู้ยิงที่สุด ยิงต่อจนครบ (นอกระยะ 9 ช่องไม่เล็ง)", [cnt(me, a.id), cnt(me, nearMe.id), cnt(me, nearA.id), cnt(me, far.id)]);
      const { room: r2, O: O2, me: m2 } = mk(); const x = addMob(r2, O2.x + 3, O2.y, { hp: 1, maxHp: 1 }), y1 = addMob(r2, O2.x + 1, O2.y + 1, { hp: 1, maxHp: 1 }), y2 = addMob(r2, O2.x + 2, O2.y + 2, { hp: 99999, maxHp: 99999 });
      await withRandom(() => r2.castLearned(m2.p, x, D("gunner_v1_a1"), 1, NOW)); await withRandom(() => r2.tickWindups(END));
      ok(cnt(m2, x.id) === 1 && cnt(m2, y1.id) === 1 && cnt(m2, y2.id) === SH - 2, "ตัวที่เล็งต่อตายอีก → เล็งตัวใกล้สุดถัดไป", [cnt(m2, x.id), cnt(m2, y1.id), cnt(m2, y2.id)]);
    }
    { const { room, O, me } = mk(); const a = addMob(room, O.x + 1, O.y, { hp: 1, maxHp: 1 }), b = addMob(room, O.x + 2, O.y, { hp: 99999, maxHp: 99999 }); await withRandom(() => room.castLearned(me.p, a, D("gunner_v1_a1"), 1, NOW)); await withRandom(() => room.tickWindups(END)); ok(cnt(me, a.id) === 1 && cnt(me, b.id) === SH - 1, `ตัวแรกตายนัดแรก → อีก ${SH - 1} นัด (รวมนัดใหญ่) ไปตัวที่ยังอยู่ (ไม่ยิงซาก)`, [cnt(me, a.id), cnt(me, b.id)]); }
  }

  // ====================================================================================================
  group("เข่าลอยทะลวง (muay_v1_a3): ตีมอนที่พุ่งผ่าน (ครึ่งดาเมจ) + ระเบิดวงปลายทาง (เต็ม) · ตัวนอกทางไม่โดน");
  {
    const L = SKILL_LUNGE.muay_v1_a3, room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { muay_v1_a3: 1 } });
    fixed(me.p);
    const big = { hp: 99999, maxHp: 99999 };
    const m1 = addMob(room, O.x + 1, O.y, big), m2 = addMob(room, O.x + 3, O.y, big), m3 = addMob(room, O.x + 4, O.y + 2, big), m4 = addMob(room, O.x, O.y - 5, big);
    await withRandom(() => room.castLearned(me.p, m1, D("muay_v1_a3"), 1, NOW));
    const h = (m: R) => me.log.filter((x: R) => x.t === "hit" && x.dst === m.id).map((x: R) => x.dmg);
    ok([m1, m2, m3, m4].every((m) => h(m).length === 0), "กดแล้วยังไม่มีดาเมจทันที");
    await withRandom(() => room.tickWindups(NOW + L.dashStartMs - 1));
    ok([m1, m2, m3, m4].every((m) => h(m).length === 0), "ก่อนเริ่มพุ่ง ยังไม่มีดาเมจ");
    await withRandom(() => room.tickWindups(NOW + L.blastMs - 1));
    ok(h(m1).length >= 1 && h(m3).length === 0, "ระหว่างพุ่ง: ตัวที่ผ่านโดนแล้ว ตัวที่อยู่นอกทางยังไม่โดน", [h(m1), h(m3)]);
    await withRandom(() => room.tickWindups(NOW + L.blastMs));
    const dash = Math.round(1000 * 2 * L.dashShare), blast = 2000;
    ok(J(h(m1).sort()) === J([dash, blast]), `ตัวที่ผ่านกลางทางโดน 2 ครั้ง (พุ่ง ${dash} + ระเบิด ${blast})`, J(h(m1)));
    ok(J(h(m2).sort()) === J([dash, blast]), "ตัวที่ปลายทางโดนทั้งพุ่งและระเบิด", J(h(m2)));
    ok(J(h(m3)) === J([blast]), "ตัวที่อยู่ในวงระเบิดแต่ไม่ได้อยู่ในทางพุ่ง โดนระเบิดครั้งเดียว", J(h(m3)));
    ok(h(m4).length === 0, "ตัวนอกวงและนอกทางไม่โดน");
    ok(room.windups.length === 0 && me.p.x === O.x && me.p.y === O.y, "คิวว่าง · ผู้เล่นไม่ขยับจริง");
  }

  // ====================================================================================================
  group("กระสุนทะลวง (gunner_v1_a2) ตามเอฟเฟกต์เจาะเกราะ: ลำแสงโดนที่ 1.22 วิ ทุกตัวบนเส้นได้เต็ม · นอกระยะ/นอกเส้นไม่โดน");
  {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "gun", levels: { gunner_v1_a2: 1 } });
    fixed(me.p);
    const big = { hp: 99999, maxHp: 99999 }, LD = SKILL_LINE_DELAY_MS.gunner_v1_a2;
    const on = [1, 2, 3, 4, 5].map((i) => addMob(room, O.x + i, O.y, big)), past = addMob(room, O.x + 6, O.y, big), off = addMob(room, O.x + 2, O.y + 2, big);
    await withRandom(() => room.castLearned(me.p, on[0], D("gunner_v1_a2"), 1, NOW));
    const h = (m: R) => me.log.filter((x: R) => x.t === "hit" && x.dst === m.id).map((x: R) => x.dmg);
    ok(on.every((m) => h(m).length === 0), "กดแล้วยังไม่โดน (กำลังชาร์จเล็ง)");
    await withRandom(() => room.tickWindups(NOW + LD - 1)); ok(on.every((m) => h(m).length === 0), "ก่อนลำแสงถึง 1 ms ยังไม่โดน");
    await withRandom(() => room.tickWindups(NOW + LD));
    ok(on.every((m) => J(h(m)) === J([2170])), "ทั้ง 5 ตัวบนเส้น (ยาว 5 ช่อง) ได้เต็ม 217% = 2170 (255% × ปืน 0.85 · 2026-10-22) ไม่ลดลง ไม่จำกัด 3 ตัว", J(on.map(h)));
    ok(h(past).length === 0 && h(off).length === 0, "ตัวเลยระยะ (ช่องที่ 6) และตัวนอกเส้นไม่โดน");
  }

  // ====================================================================================================
  group("ฟันพายุ (dual_v1_a1) ตามเอฟเฟกต์หมุน: ฟันทุก 0.32 วิ 4 ครั้ง (0.3–1.26 วิ) + ระเบิดปิดท้าย 1.7 วิ · ตัวตายหมุนไปตัวถัดไป");
  {
    const C = SKILL_CHAIN.dual_v1_a1;
    const mk = () => { const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "twinblade", levels: { dual_v1_a1: 1 } }); fixed(me.p); return { room, O, me }; };
    const hs = (me: R, id: string) => me.log.filter((x: R) => x.t === "hit" && x.dst === id).map((x: R) => x.dmg);
    const per = Math.round(1000 * (270 * (1 - C.bigShare!) / C.jabs) / 100), bigD = Math.round(1000 * 270 * C.bigShare! / 100);
    { const { room, O, me } = mk(); const a = addMob(room, O.x + 1, O.y, { hp: 99999, maxHp: 99999 });
      await withRandom(() => room.castLearned(me.p, a, D("dual_v1_a1"), 1, NOW));
      await withRandom(() => room.tickWindups(NOW + C.startMs - 1)); ok(hs(me, a.id).length === 0, "ก่อนเริ่มหมุน (0.3 วิ) ยังไม่ฟัน");
      await withRandom(() => room.tickWindups(NOW + C.startMs)); ok(hs(me, a.id).length === 1, "ฟันครั้งแรกตอนเริ่มหมุน");
      await withRandom(() => room.tickWindups(NOW + C.startMs + C.gapMs - 1)); ok(hs(me, a.id).length === 1, "ก่อนครบ 0.32 วิ ยังไม่ฟันครั้งที่ 2");
      await withRandom(() => room.tickWindups(NOW + C.startMs + C.gapMs)); ok(hs(me, a.id).length === 2, "ครบ 0.32 วิ ฟันครั้งที่ 2");
      await withRandom(() => room.tickWindups(NOW + C.startMs + (C.jabs - 1) * C.gapMs)); ok(J(hs(me, a.id)) === J(Array(C.jabs).fill(per)), `ฟันหมุน ${C.jabs} ครั้ง ครั้งละ ${per}`, J(hs(me, a.id)));
      await withRandom(() => room.tickWindups(NOW + C.bigAtMs! - 1)); ok(hs(me, a.id).length === C.jabs, "ก่อนระเบิดปิดท้ายยังไม่โดนเพิ่ม");
      await withRandom(() => room.tickWindups(NOW + C.bigAtMs!)); ok(hs(me, a.id).at(-1) === bigD && hs(me, a.id).length === C.jabs + 1, `ระเบิดปิดท้าย ${bigD}`, J(hs(me, a.id)));
      ok(Math.abs(hs(me, a.id).reduce((q: number, v: number) => q + v, 0) - 2700) <= 5, "ดาเมจรวมทั้งท่า = 2 × 135% = 2700"); }
    { const { room, O, me } = mk(); const a = addMob(room, O.x + 1, O.y, { hp: 1, maxHp: 1 }), b2 = addMob(room, O.x + 2, O.y + 1, { hp: 99999, maxHp: 99999 });
      await withRandom(() => room.castLearned(me.p, a, D("dual_v1_a1"), 1, NOW));
      await withRandom(() => room.tickWindups(NOW + C.bigAtMs!));
      ok(a.hp === 0 && hs(me, a.id).length === 1 && hs(me, b2.id).length === C.jabs, `ตัวแรกตายครั้งแรก → อีก ${C.jabs} ครั้ง (รวมระเบิดปิดท้าย) หมุนไปฟันตัวถัดไป`, [hs(me, a.id).length, hs(me, b2.id).length]); }
  }

  // ====================================================================================================
  group("ฟันรัวพันดาบ (dual_v1_a2 แทนจักรผันดาบ) ตามเอฟเฟกต์ flurry: 14 ฮิตรัว (0.14 วิ ทุก 0.06 วิ) + ฟินิชเชอร์ 1.0 วิ · ตัวตายหมุนไปตัวถัดไป · ดาเมจรวม 240%");
  {
    const C = SKILL_CHAIN.dual_v1_a2, big = { hp: 99999, maxHp: 99999 };
    const mk = () => { const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "twinblade", levels: { dual_v1_a2: 1 } }); fixed(me.p); return { room, O, me }; };
    const hs = (me: R, id: string) => me.log.filter((x: R) => x.t === "hit" && x.dst === id).map((x: R) => x.dmg);
    const per = Math.round(1000 * (240 * (1 - C.bigShare!) / C.jabs) / 100), bigD = Math.round(1000 * 240 * C.bigShare! / 100);
    { const { room, O, me } = mk(); const a = addMob(room, O.x + 1, O.y, big);
      await withRandom(() => room.castLearned(me.p, a, D("dual_v1_a2"), 1, NOW));
      ok(hs(me, a.id).length === 0, "กดแล้วยังไม่โดน (เริ่มฟันที่ 0.14 วิ)");
      await withRandom(() => room.tickWindups(NOW + C.startMs - 1)); ok(hs(me, a.id).length === 0, "ก่อนฟันแรก 1 ms ยังไม่โดน");
      await withRandom(() => room.tickWindups(NOW + C.startMs)); ok(hs(me, a.id).length === 1, "ฟันแรกที่ 0.14 วิ");
      await withRandom(() => room.tickWindups(NOW + C.startMs + C.gapMs)); ok(hs(me, a.id).length === 2, "ฟันที่ 2 หลัง 0.06 วิ");
      await withRandom(() => room.tickWindups(NOW + C.startMs + (C.jabs - 1) * C.gapMs)); ok(J(hs(me, a.id)) === J(Array(C.jabs).fill(per)), `ฟันรัว ${C.jabs} ครั้ง ครั้งละ ${per}`, J(hs(me, a.id)));
      await withRandom(() => room.tickWindups(NOW + C.bigAtMs! - 1)); ok(hs(me, a.id).length === C.jabs, "ก่อนฟินิชเชอร์ยังไม่โดนเพิ่ม");
      await withRandom(() => room.tickWindups(NOW + C.bigAtMs!)); ok(hs(me, a.id).at(-1) === bigD && hs(me, a.id).length === C.jabs + 1, `ฟินิชเชอร์ ${bigD}`, J(hs(me, a.id).slice(-2)));
      ok(Math.abs(hs(me, a.id).reduce((q: number, v: number) => q + v, 0) - 2400) <= C.jabs + 1, "ดาเมจรวมทั้งท่า = 3 × 80% = 2400"); }
    { const { room, O, me } = mk(); const a = addMob(room, O.x + 1, O.y, { hp: 1, maxHp: 1 }), b2 = addMob(room, O.x + 2, O.y + 1, big);
      await withRandom(() => room.castLearned(me.p, a, D("dual_v1_a2"), 1, NOW));
      await withRandom(() => room.tickWindups(NOW + C.bigAtMs!));
      ok(a.hp === 0 && hs(me, a.id).length === 1 && hs(me, b2.id).length === C.jabs, "ตัวแรกตายครั้งแรก → ที่เหลือ (รวมฟินิชเชอร์) หมุนไปฟันตัวถัดไป", [hs(me, a.id).length, hs(me, b2.id).length]); }
  }

  // ====================================================================================================
  group("นักดาบคู่ V2 (dual_v2_*) ดาเมจลงตรงเฟรมเอฟเฟกต์ (SKILL_SEQ) · ดาเมจรวม/SP/คูลดาวน์ · ติดไฟ+ช้า · หยุดเวลา · ดาบวิญญาณ");
  {
    const mk = (id: string) => { const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "twinblade", levels: { [id]: 1 } }); fixed(me.p); me.p.sp = me.p.maxSp = 500; return { room, O, me }; };
    const hs = (me: R, id: string) => me.log.filter((x: R) => x.t === "hit" && x.dst === id).map((x: R) => x.dmg);
    const big = { hp: 9999999, maxHp: 9999999 };
    const sum = (a: number[]) => a.reduce((q, v) => q + v, 0);
    for (const [id, sp, cd, pct1] of [["dual_v2_a1", 55, 10, 600], ["dual_v2_a2", 70, 14, 840], ["dual_v2_a3", 112, 60, 2160]] as const) {
      const d = L(id);
      ok(d.sp === sp && d.cooldownSec === cd && d.reqLevel === 60 && d.maxLevel === 5 && d.class === "twinblade", `${id}: SP ${sp} · คูลดาวน์ ${cd} · เลเวล 60 · 5 ระดับ`);
      ok(damagePctAt(d, 1) === pct1 && damagePctAt(d, 5) > damagePctAt(d, 1), `${id}: ดาเมจรวม Lv1 = ${pct1}% และเพิ่มตามระดับ`);
      ok(damagePctAt(d, 1) >= 300 * 2, `${id}: แรงกว่า V1 ต่อครั้ง (≥ 600% · หลังปรับสมดุล 2026-10-19)`);
    }
    // ฟันฟ้าแยกเมฆ: 0.50 (15%) · 0.57 (15%) · ลำแสง 0.86 (70%) ตัวอื่น 0.90 + 0.05 ต่อตัว
    { const { room, O, me } = mk("dual_v2_a1"); const a = addMob(room, O.x + 1, O.y, big), b = addMob(room, O.x + 2, O.y, big), c = addMob(room, O.x + 3, O.y, big);
      await withRandom(() => room.castLearned(me.p, a, D("dual_v2_a1"), 1, NOW));
      const cast = me.log.find((x: R) => x.t === "cast"); ok(cast?.tg?.[0] === a.id && cast.tg.length === 3, "ข้อความ cast ส่งลำดับเป้า (ตัวที่กดก่อน)", cast?.tg);
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(499); ok(hs(me, a.id).length === 0, "ก่อน 0.50 วิ ยังไม่ฟัน");
      await at(500); ok(J(hs(me, a.id)) === J([1500]), "0.50 วิ ฟันแรก 15% = 1500", J(hs(me, a.id)));
      await at(570); ok(J(hs(me, a.id)) === J([1500, 1500]), "0.57 วิ ฟันที่สอง 15%", J(hs(me, a.id)));
      await at(859); ok(hs(me, a.id).length === 2 && hs(me, b.id).length === 0, "ก่อนลำแสง 0.86 วิ ยังไม่โดน");
      await at(860); ok(hs(me, a.id).at(-1) === 7000 && hs(me, b.id).length === 0, "ลำแสง 0.86 วิ ลงเป้าหลัก 70% = 7000", J(hs(me, a.id)));
      await at(899); ok(hs(me, b.id).length === 0, "ตัวที่ 2 ยังไม่โดนก่อน 0.90 วิ");
      await at(900); ok(J(hs(me, b.id)) === J([4900]) && hs(me, c.id).length === 0, "ตัวที่ 2 โดน 0.90 วิ (เป้ารอง 70% · ปรับสมดุล 2026-10-19)", J(hs(me, b.id)));
      await at(950); ok(J(hs(me, c.id)) === J([4900]), "ตัวที่ 3 โดน 0.95 วิ");
      ok(sum(hs(me, a.id)) === 10000, "ดาเมจรวมเป้าหลัก = 1000%"); }
    // พายุเพลิงน้ำแข็ง: ฟัน 8 ครั้ง 0.34 + 0.12n (7% ต่อครั้ง) + ฟันไขว้ 1.32 (44%) · ติดไฟ+ช้าตั้งแต่ฟันแรก · ตัวอื่น 60%
    { const { room, O, me } = mk("dual_v2_a2"); const a = addMob(room, O.x + 1, O.y, big), b = addMob(room, O.x + 2, O.y, big);
      await withRandom(() => room.castLearned(me.p, a, D("dual_v2_a2"), 1, NOW));
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(339); ok(hs(me, a.id).length === 0 && !a.fx?.length, "ก่อน 0.34 วิ ยังไม่โดน ไม่ติดสถานะ");
      await at(340); ok(J(hs(me, a.id)) === J([980]) && J(hs(me, b.id)) === J([588]), "ฟันแรก 0.34 วิ เป้าหลัก 98 · ตัวอื่น 60% = 59", J([hs(me, a.id), hs(me, b.id)]));
      ok(a.fx.some((x: R) => x.kind === "poison") && a.fx.some((x: R) => x.kind === "slow" && x.power === 30) && b.fx.some((x: R) => x.kind === "slow"), "ติดไฟ (พิษต่อเนื่อง) + ช้า 30% ทั้งสองตัว");
      await at(340 + 120 * 7 - 1); ok(hs(me, a.id).length === 7, "ก่อนฟันที่ 8 (1.18 วิ) = 7 ครั้ง");
      await at(340 + 120 * 7); ok(hs(me, a.id).length === 8, "ฟันที่ 8 ที่ 1.18 วิ");
      await at(1319); ok(hs(me, a.id).length === 8, "ก่อนฟันไขว้ 1.32 วิ ยังไม่โดน");
      await at(1320); ok(hs(me, a.id).at(-1) === 6160, "ฟันไขว้ 1.32 วิ = 44% = 6160", J(hs(me, a.id)));
      ok(sum(hs(me, a.id)) === 14000, "ดาเมจรวมเป้าหลัก = 1400%", sum(hs(me, a.id))); }
    // อสุรานฤมิต: หยุดเวลา 0.28 · ร่างอสุรา 8 ร่าง 0.39 + 0.045n (4%) · ระเบิด 0.76 (28%) · ฟันไขว้ 1.10 (40%)
    { const { room, O, me } = mk("dual_v2_a3"); const a = addMob(room, O.x + 1, O.y, big), b = addMob(room, O.x + 2, O.y, big);
      await withRandom(() => room.castLearned(me.p, a, D("dual_v2_a3"), 1, NOW));
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(279); ok(!a.fx?.some((x: R) => x.kind === "stun"), "ก่อน 0.28 วิ ยังไม่หยุดเวลา");
      await at(280); ok(a.fx.some((x: R) => x.kind === "stun") && b.fx.some((x: R) => x.kind === "stun") && hs(me, a.id).length === 0, "0.28 วิ หยุดเวลา (มึน) ทุกตัว ยังไม่มีดาเมจ");
      await at(389); ok(hs(me, a.id).length === 0, "ก่อนร่างแรกฟัน (0.39 วิ)");
      await at(390 + 45 * 7); ok(J(hs(me, a.id)) === J(Array(8).fill(1440)) && hs(me, b.id).length === 0, "ร่างอสุรา 8 ร่างฟันเป้าหลัก ร่างละ 4% = 1440", J(hs(me, a.id)));
      await at(759); ok(hs(me, a.id).length === 8, "ก่อนระเบิด 0.76 วิ");
      await at(760); ok(hs(me, a.id).at(-1) === 10080 && J(hs(me, b.id)) === J([6048]), "ระเบิด 0.76 วิ เป้าหลัก 28% = 10080 · ตัวอื่น 60%", J([hs(me, a.id).at(-1), hs(me, b.id)]));
      await at(1100); ok(hs(me, a.id).at(-1) === 14400 && hs(me, b.id).length === 2, "ฟันไขว้ 1.10 วิ 40% = 14400", J(hs(me, a.id)));
      ok(sum(hs(me, a.id)) === 36000, "ดาเมจรวมเป้าหลัก = 3600%", sum(hs(me, a.id))); }
    // ตัวตายกลางท่า: ไม่ตีซ้ำ ไม่พัง
    { const { room, O, me } = mk("dual_v2_a1"); const a = addMob(room, O.x + 1, O.y, { hp: 100, maxHp: 100 });
      await withRandom(() => room.castLearned(me.p, a, D("dual_v2_a1"), 1, NOW)); await withRandom(() => room.tickWindups(NOW + 3000));
      ok(a.hp === 0 && hs(me, a.id).length === 1, "เป้าตายที่ฟันแรก → ฟันต่อไปข้าม", J(hs(me, a.id))); }
    // ดาบวิญญาณคู่: ฟันซ้ำที่ 0.8 วิ แล้วทุก 1.1 วิ ตลอดบัฟ
    { const { room, O, me } = mk("dual_v2_b1"); const a = addMob(room, O.x + 1, O.y, big);
      await withRandom(() => room.castLearned(me.p, null, D("dual_v2_b1"), 1, NOW));
      ok(me.p.fx.some((x: R) => x.kind === "dual_v2_b1"), "ได้สถานะบัฟดาบวิญญาณ");
      fixed(me.p);   // ติดบัฟแล้ว recalc ทับค่าตรึง — ตรึงใหม่
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(799); ok(hs(me, a.id).length === 0, "ก่อน 0.8 วิ ยังไม่ฟันซ้ำ");
      await at(800); ok(J(hs(me, a.id)) === J([700]), "0.8 วิ ดาบวิญญาณฟันซ้ำ 70% = 700", J(hs(me, a.id)));
      await at(1900); ok(hs(me, a.id).length === 2, "ทุก 1.1 วิ (1.9 วิ ครั้งที่ 2)");
      const want = Math.ceil((30_000 - 800) / 1100);
      await at(31_000); ok(hs(me, a.id).length === want, "ตลอด 30 วิ ฟันซ้ำครบตามจังหวะ", hs(me, a.id).length);
      await at(60_000); ok(hs(me, a.id).length === want, "หมดบัฟแล้วไม่ฟันอีก"); }
  }

  // ====================================================================================================
  group("นักมวย V2 (muay_v2_*, DRAFT) ดาเมจลงตรงเฟรมเอฟเฟกต์ · สวิตช์ MUAY_V2_ENABLED");
  if (!MUAY_V2_ENABLED) {
    ok(!LEARNABLE.some((d) => d.id.startsWith("muay_v2_")), "สวิตช์ปิด: สกิลมวย V2 ไม่อยู่ในตารางสกิล (เรียน/ใช้ไม่ได้)");
  } else {
    const mk = (id: string) => { const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { [id]: 1 } }); fixed(me.p); me.p.sp = me.p.maxSp = 500; return { room, O, me }; };
    const hs = (me: R, id: string) => me.log.filter((x: R) => x.t === "hit" && x.dst === id).map((x: R) => x.dmg);
    const big = { hp: 9999999, maxHp: 9999999 };
    const sum = (a: number[]) => a.reduce((q, v) => q + v, 0);
    for (const [id, sp, cd, pct1] of [["muay_v2_a1", 55, 10, 660], ["muay_v2_a2", 70, 14, 960], ["muay_v2_a3", 120, 60, 2280]] as const) {
      const d = L(id);
      ok(d.sp === sp && d.cooldownSec === cd && d.reqLevel === 60 && d.maxLevel === 5 && d.class === "muay" && damagePctAt(d, 1) === pct1 && damagePctAt(d, 5) > pct1, `${id}: SP ${sp} · คูลดาวน์ ${cd} · เลเวล 60 · ดาเมจรวม Lv1 ${pct1}%`);
      ok(d.id.includes("_v2_") && !LEARNABLE_V1.some((x) => x.id === id), `${id}: แยกจากชุด V1`);
    }
    { const { room, O, me } = mk("muay_v2_a1"); const a = addMob(room, O.x + 1, O.y, big), b = addMob(room, O.x + 2, O.y, big), c = addMob(room, O.x + 3, O.y, big);
      await withRandom(() => room.castLearned(me.p, a, D("muay_v2_a1"), 1, NOW));
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(339); ok(hs(me, a.id).length === 0, "ก่อน 0.34 วิ ยังไม่โดน");
      await at(340); ok(J(hs(me, a.id)) === J([11000]) && hs(me, b.id).length === 0, "เข่ากระแทก 0.34 วิ เป้าหลัก 1100% = 11000", J(hs(me, a.id)));
      await at(419); ok(hs(me, b.id).length === 0, "ตัวที่ 2 ยังไม่โดนก่อน 0.42 วิ");
      await at(420); ok(J(hs(me, b.id)) === J([7700]), "ตัวที่ 2 โดน 0.42 วิ 70%", J(hs(me, b.id)));
      await at(470); ok(J(hs(me, c.id)) === J([7700]), "ตัวที่ 3 โดน 0.47 วิ"); }
    // ศอกคู่ผ่าภูผา: เสาหินใต้ศัตรูลงช้าตามระยะ = 0.38 + (ระยะ − 34px) / 420
    { const { room, O, me } = mk("muay_v2_a2"); const a = addMob(room, O.x + 2, O.y, big), b = addMob(room, O.x + 5, O.y, big);
      await withRandom(() => room.castLearned(me.p, a, D("muay_v2_a2"), 1, NOW));
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      const ta = 380 + Math.round((64 - 34) / 420 * 1000), tb = 380 + Math.round((160 - 34) / 420 * 1000);
      await at(ta - 1); ok(hs(me, a.id).length === 0, `ก่อนเสาหินถึงตัวใกล้ (${ta} ms)`);
      await at(ta); ok(J(hs(me, a.id)) === J([16000]) && hs(me, b.id).length === 0, `เสาหินถึงตัวใกล้ ${ta} ms เต็ม 1600% = 16000`, J(hs(me, a.id)));
      await at(tb - 1); ok(hs(me, b.id).length === 0, `ตัวไกลยังไม่โดนก่อน ${tb} ms`);
      await at(tb); ok(J(hs(me, b.id)) === J([11200]), `ตัวไกลโดน ${tb} ms 70% = 11200`, J(hs(me, b.id))); }
    // หมัดสุริยัน: ทุบ 0.50 (70%) · คลื่น 0.58 / 0.66 / 0.74 (10% ต่อชั้น)
    { const { room, O, me } = mk("muay_v2_a3"); const a = addMob(room, O.x + 1, O.y, big), b = addMob(room, O.x + 2, O.y, big);
      await withRandom(() => room.castLearned(me.p, a, D("muay_v2_a3"), 1, NOW));
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(499); ok(hs(me, a.id).length === 0, "ก่อนหมัดทุบ 0.50 วิ");
      await at(500); ok(J(hs(me, a.id)) === J([26600]) && J(hs(me, b.id)) === J([18620]), "หมัดทุบ 0.50 วิ 70% = 26600 · ตัวอื่น 70%", J([hs(me, a.id), hs(me, b.id)]));
      await at(580); ok(hs(me, a.id).length === 2 && hs(me, a.id)[1] === 3800, "คลื่นชั้น 1 ที่ 0.58 วิ 10% = 3800");
      await at(660); await at(740); ok(hs(me, a.id).length === 4, "คลื่นครบ 3 ชั้น");
      ok(sum(hs(me, a.id)) === 38000, "ดาเมจรวมเป้าหลัก = 3800%", sum(hs(me, a.id))); }
    // ร่างอสุราแดง: ต่อยซ้ำที่ 0.8 วิ แล้วทุก 1.0 วิ ในระยะ 2 ช่อง
    { const { room, O, me } = mk("muay_v2_b1"); const a = addMob(room, O.x + 1, O.y, big), far = addMob(room, O.x + 5, O.y, big);
      await withRandom(() => room.castLearned(me.p, null, D("muay_v2_b1"), 1, NOW));
      ok(me.p.fx.some((x: R) => x.kind === "muay_v2_b1"), "ได้สถานะบัฟร่างอสุราแดง"); fixed(me.p);
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(799); ok(hs(me, a.id).length === 0, "ก่อน 0.8 วิ ยังไม่ต่อยซ้ำ");
      await at(800); ok(hs(me, a.id).length === 1, "0.8 วิ กำปั้นลูกแรก", J(hs(me, a.id)));
      await at(1100); { const h = hs(me, a.id); ok(h.length === 6 && Math.abs(h.reduce((x: number, y: number) => x + y, 0) - 800) <= 6, "กำปั้น 6 ลูกห่าง 0.06 วิ · รวม 80% = 800 (ผู้ใช้สั่ง 2026-10-20)", J(h)); }
      await at(1800); ok(hs(me, a.id).length === 7, "ทุก 1.0 วิ");
      await at(31_000); ok(hs(me, a.id).length === 6 * Math.ceil((30_000 - 800) / 1000) && hs(me, far.id).length === 0, "ครบ 30 วิ ตามจังหวะ · ตัวไกลเกิน 2 ช่องไม่โดน", hs(me, a.id).length); }
  }

  // ====================================================================================================
  group("นักปืน V2 (gun_v2_*, DRAFT) ดาเมจลงตรงเฟรมเอฟเฟกต์ · สวิตช์ GUN_V2_ENABLED");
  if (!GUN_V2_ENABLED) {
    ok(!LEARNABLE.some((d) => d.id.startsWith("gun_v2_")), "สวิตช์ปิด: สกิลปืน V2 ไม่อยู่ในตารางสกิล (เรียน/ใช้ไม่ได้)");
  } else {
    const mk = (id: string) => { const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "gun", levels: { [id]: 1 } }); fixed(me.p); me.p.sp = me.p.maxSp = 500; return { room, O, me }; };
    const hs = (me: R, id: string) => me.log.filter((x: R) => x.t === "hit" && x.dst === id).map((x: R) => x.dmg);
    const big = { hp: 9999999, maxHp: 9999999 };
    const sum = (a: number[]) => a.reduce((q, v) => q + v, 0);
    for (const [id, sp, cd, pct1] of [["gun_v2_a1", 55, 11, 612], ["gun_v2_a2", 70, 14, 765], ["gun_v2_a3", 115, 60, 1836]]   /* × ปืน 0.85 (2026-10-22) */ as const) {
      const d = L(id);
      ok(d.sp === sp && d.cooldownSec === cd && d.reqLevel === 60 && d.maxLevel === 5 && d.class === "gun" && damagePctAt(d, 1) === pct1 && damagePctAt(d, 5) > pct1, `${id}: SP ${sp} · คูลดาวน์ ${cd} · เลเวล 60 · ดาเมจรวม Lv1 ${pct1}%`);
      ok(!LEARNABLE_V1.some((x) => x.id === id), `${id}: แยกจากชุด V1`);
    }
    // ห่ากระสุนฟ้าถล่ม: ห่าฝน 6 ชุด (0.43 + 0.15n วิ, 5%) + กระสุนยักษ์ 1.26 วิ (70%, ตัวอื่น 1.31 วิ)
    { const { room, O, me } = mk("gun_v2_a1"); const a = addMob(room, O.x + 2, O.y, big), b = addMob(room, O.x + 3, O.y, big);
      await withRandom(() => room.castLearned(me.p, a, D("gun_v2_a1"), 1, NOW));
      const cast = me.log.find((x: R) => x.t === "cast"); ok(cast?.tg?.[0] === a.id && cast.tg.length === 2, "ข้อความ cast ส่งลำดับเป้า", cast?.tg);
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(429); ok(hs(me, a.id).length === 0, "ก่อน 0.43 วิ ยังไม่โดน");
      await at(430); ok(J(hs(me, a.id)) === J([600]), "ห่าฝนชุดแรก 0.43 วิ 5% = 600", J(hs(me, a.id)));
      await at(1030); ok(hs(me, a.id).length === 5 && hs(me, a.id).every((v: number) => v === 600), "0.43–1.03 วิ ห่าฝนครบ 5 ชุด");
      await at(1180); ok(hs(me, a.id).length === 6, "ชุดที่ 6 ที่ 1.18 วิ");
      await at(1259); ok(hs(me, a.id).length === 6, "ก่อนกระสุนยักษ์ 1.26 วิ");
      await at(1260); ok(hs(me, a.id).at(-1) === 8400, "กระสุนยักษ์ 1.26 วิ 70% = 8400", J(hs(me, a.id)));
      await at(1309); const nb = hs(me, b.id).length; await at(1310); ok(hs(me, b.id).length === nb + 1 && hs(me, b.id).at(-1) === 5880, "ตัวที่ 2 โดนกระสุนยักษ์ 1.31 วิ 70%", J(hs(me, b.id)));
      ok(sum(hs(me, a.id)) === 12000, "ดาเมจรวมเป้าหลัก = 1200%", sum(hs(me, a.id))); }
    // กระสุนทะลวงพสุธา: ระเบิดตามระยะ 0.14 + (ระยะ − 27px) / 900
    { const { room, O, me } = mk("gun_v2_a2"); const a = addMob(room, O.x + 3, O.y, big), b = addMob(room, O.x + 6, O.y, big);
      await withRandom(() => room.castLearned(me.p, a, D("gun_v2_a2"), 1, NOW));
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      const ta = 140 + Math.round((96 - 27) / 900 * 1000), tb = 140 + Math.round((192 - 27) / 900 * 1000);
      await at(ta - 1); ok(hs(me, a.id).length === 0, `ก่อนกระสุนถึงตัวใกล้ (${ta} ms)`);
      await at(ta); ok(J(hs(me, a.id)) === J([15000]) && hs(me, b.id).length === 0, `กระสุนถึงตัวใกล้ ${ta} ms เต็ม 1500%`, J(hs(me, a.id)));
      await at(tb - 1); ok(hs(me, b.id).length === 0, `ตัวไกลยังไม่โดนก่อน ${tb} ms`);
      await at(tb); ok(J(hs(me, b.id)) === J([10500]), `ตัวไกลโดน ${tb} ms 70%`, J(hs(me, b.id))); }
    // ล็อกเป้าสังหาร: ลำแสงตกที่ 0.44 + 0.07 ต่อจำนวนเป้า + 0.05 ต่อลำดับ
    { const { room, O, me } = mk("gun_v2_a3"); const a = addMob(room, O.x + 2, O.y, big), b = addMob(room, O.x + 3, O.y, big);
      await withRandom(() => room.castLearned(me.p, a, D("gun_v2_a3"), 1, NOW));
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      const t0 = 440 + 70 * 2;
      await at(t0 - 1); ok(hs(me, a.id).length === 0, `ก่อนลำแสงแรก (${t0} ms ล็อก 2 เป้า)`);
      await at(t0); ok(J(hs(me, a.id)) === J([36000]) && hs(me, b.id).length === 0, `ลำแสงเป้าหลัก ${t0} ms 3600%`, J(hs(me, a.id)));
      await at(t0 + 49); ok(hs(me, b.id).length === 0, "เป้าที่ 2 ยังไม่โดนก่อน +0.05 วิ");
      await at(t0 + 50); ok(J(hs(me, b.id)) === J([25200]), "เป้าที่ 2 โดน +0.05 วิ 70%", J(hs(me, b.id))); }
    // เพลิงพิโรธ: ยิงที่ 0.8 วิ แล้วทุก 1.0 วิ ในระยะ 7 ช่อง
    { const { room, O, me } = mk("gun_v2_b1"); const a = addMob(room, O.x + 5, O.y, big);
      await withRandom(() => room.castLearned(me.p, null, D("gun_v2_b1"), 1, NOW));
      ok(me.p.fx.some((x: R) => x.kind === "gun_v2_b1"), "ได้สถานะบัฟเพลิงพิโรธ"); fixed(me.p);
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(799); ok(hs(me, a.id).length === 0, "ก่อน 0.8 วิ ยังไม่ยิง");
      await at(800); ok(J(hs(me, a.id)) === J([800]), "0.8 วิ กระสุนทองยิงซ้ำ 80% = 800", J(hs(me, a.id)));
      await at(1800); ok(hs(me, a.id).length === 2, "ทุก 1.0 วิ");
      await at(31_000); ok(hs(me, a.id).length === Math.ceil((30_000 - 800) / 1000), "ครบ 30 วิ ตามจังหวะ", hs(me, a.id).length);
      const n = hs(me, a.id).length; await at(60_000); ok(hs(me, a.id).length === n, "หมดบัฟแล้วไม่ยิงอีก"); }
  }

  // ====================================================================================================
  group("ฤๅษี V2 (hermit_v2_*, DRAFT) ดาเมจเวท/คลื่นฮีลลงตรงเฟรมเอฟเฟกต์ · สวิตช์ HERMIT_V2_ENABLED");
  if (!HERMIT_V2_ENABLED) {
    ok(!LEARNABLE.some((d) => d.id.startsWith("hermit_v2_")), "สวิตช์ปิด: สกิลฤๅษี V2 ไม่อยู่ในตารางสกิล (เรียน/ใช้ไม่ได้)");
  } else {
    const mk = (id: string) => { const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "mage", levels: { [id]: 1 } }); fixed(me.p); me.p.sp = me.p.maxSp = 500; return { room, O, me }; };
    const hs = (me: R, id: string) => me.log.filter((x: R) => x.t === "hit" && x.dst === id).map((x: R) => x.dmg);
    const big = { hp: 9999999, maxHp: 9999999 };
    const sum = (a: number[]) => a.reduce((q, v) => q + v, 0);
    for (const [id, sp, cd, pct1] of [["hermit_v2_a1", 128, 11, 360], ["hermit_v2_a3", 216, 60, 2160]] as const) {
      const d = L(id);
      ok(d.sp === sp && d.cooldownSec === cd && d.reqLevel === 60 && d.maxLevel === 5 && d.class === "mage" && d.basis === "matk" && damagePctAt(d, 1) === pct1 && damagePctAt(d, 5) > pct1, `${id}: SP ${sp} · คูลดาวน์ ${cd} · เลเวล 60 · MATK · ดาเมจรวม Lv1 ${pct1}%`);
      ok(!LEARNABLE_V1.some((x) => x.id === id), `${id}: แยกจากชุด V1`);
    }
    // วิญญาณพงไพรพุ่งล่า: ดวงเล็ก 0.47 + 0.035n วิ (3%) · ดวงใหญ่ 1.10 วิ (70%) · ตัวอื่นดวงเล็ก 5 ดวง + ดวงใหญ่ 1.15 วิ (80%)
    { const { room, O, me } = mk("hermit_v2_a1"); const a = addMob(room, O.x + 2, O.y, big), b = addMob(room, O.x + 3, O.y, big);
      await withRandom(() => room.castLearned(me.p, a, D("hermit_v2_a1"), 1, NOW));
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(469); ok(hs(me, a.id).length === 0, "ก่อน 0.47 วิ ยังไม่โดน");
      await at(470); const first = hs(me, a.id); ok(first.length === 1 && first[0] > 0, "ดวงเล็กแรก 0.47 วิ", J(first));
      await at(470 + 35 * 9); ok(hs(me, a.id).length === 10, "ดวงเล็กครบ 10 ดวงของตัวหลัก", hs(me, a.id).length);
      await at(1099); ok(hs(me, a.id).length === 10, "ก่อนดวงใหญ่ 1.10 วิ");
      await at(1100); const A = hs(me, a.id); ok(A.length === 11 && A[10] > A[0] * 10, "ดวงใหญ่ 1.10 วิ แรงกว่าดวงเล็ก ~23 เท่า (70% ÷ 3%)", J(A));
      await at(1149); const nb = hs(me, b.id).length; await at(1150); ok(hs(me, b.id).length === nb + 1, "ดวงใหญ่ของตัวที่ 2 โดน 1.15 วิ");
      ok(hs(me, b.id).length === 6, "ตัวอื่น: ดวงเล็ก 5 + ดวงใหญ่ 1", hs(me, b.id).length); }
    // รากพงไพรกลืนพสุธา = สกิลฮีล: ฟื้นตัวเอง + เพื่อนปาร์ตี้ในวง (MATK × 360%) · ไม่ตีศัตรู
    { const { room, O, me } = mk("hermit_v2_a2"); const a = addMob(room, O.x + 2, O.y, big);
      const d = D("hermit_v2_a2");
      ok(d.sp === 38 && d.cooldownSec === 12 && d.reqLevel === 60 && d.maxLevel === 5 && d.class === "mage" && healPctAt(d, 1) === 360 && healPctAt(d, 5) === 520 && !d.effects.some((e) => e.stat === "damagePct"), "hermit_v2_a2: ฮีล SP 38 · คูลดาวน์ 12 · เลเวล 60 · 360 → 520% MATK · ไม่มีดาเมจ");
      me.p.maxHp = 100000; me.p.hp = 1000;
      await withRandom(() => room.castLearned(me.p, null, d, 1, NOW));
      fixed(me.p); me.p.maxHp = 100000; me.p.hp = 1000;
      const heals = () => me.log.filter((x: R) => x.t === "heal" && x.id === me.p.id).length;
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(799); ok(heals() === 0, "ก่อน 0.8 วิ ยังไม่ฮีล");
      await at(800); ok(heals() === 1 && me.p.hp === 1000 + 1200, "คลื่นที่ 1 ที่ 0.8 วิ ฮีลตัวเอง MATK 1000 × 360% ÷ 3 = 1200", me.p.hp);
      await at(1800); ok(heals() === 2 && me.p.hp === 1000 + 2400, "คลื่นที่ 2 ที่ 1.8 วิ", me.p.hp);
      await at(2800); ok(heals() === 3 && me.p.hp === 1000 + 3600, "คลื่นที่ 3 ที่ 2.8 วิ รวม 3600 = 360%", me.p.hp);
      await at(9000); ok(heals() === 3, "ครบ 3 คลื่นแล้วไม่ฮีลเพิ่ม");
      ok(hs(me, a.id).length === 0 && a.hp === a.maxHp, "ไม่ตีศัตรู"); }
    // พายุป่าหมื่นใบ: ตัดซ้ำ 8 ครั้ง (0.41 + 0.111n) + ระเบิด 1.20 วิ
    { const { room, O, me } = mk("hermit_v2_a3"); const a = addMob(room, O.x + 2, O.y, big);
      await withRandom(() => room.castLearned(me.p, a, D("hermit_v2_a3"), 1, NOW));
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(410); ok(hs(me, a.id).length === 0, "ก่อนตัดครั้งแรก 0.41 วิ");
      await at(411); ok(hs(me, a.id).length === 1, "ตัดครั้งแรก 0.41 วิ");
      await at(1188); ok(hs(me, a.id).length === 8, "ตัดครบ 8 ครั้ง ที่ 1.19 วิ");
      await at(1199); ok(hs(me, a.id).length === 8, "ก่อนระเบิด 1.20 วิ");
      await at(1200); const A = hs(me, a.id); ok(A.length === 9 && A[8] > A[0] * 10, "ระเบิด 1.20 วิ 60% (ตัด 5%)", J(A)); }
    // ลมปราณพงไพร: คลื่นฮีลทุก 1.0 วิ (เริ่ม 0.8 วิ) ฟื้นตัวเอง · ไม่ตีศัตรู
    { const { room, O, me } = mk("hermit_v2_b1"); const a = addMob(room, O.x + 1, O.y, big);
      await withRandom(() => room.castLearned(me.p, null, D("hermit_v2_b1"), 1, NOW));
      ok(me.p.fx.some((x: R) => x.kind === "hermit_v2_b1"), "ได้สถานะบัฟลมปราณพงไพร"); fixed(me.p); me.p.maxHp = 100000; me.p.hp = 1000;   // ติดบัฟแล้ว recalc ทับค่า — ตรึงใหม่
      const heals = () => me.log.filter((x: R) => x.t === "heal" && x.id === me.p.id).length;
      const at = async (ms: number) => { await withRandom(() => room.tickWindups(NOW + ms)); };
      await at(799); ok(heals() === 0, "ก่อน 0.8 วิ ยังไม่ฮีล");
      await at(800); ok(heals() === 1 && me.p.hp > 1000, "0.8 วิ คลื่นฮีลแรก", me.p.hp);
      await at(1800); ok(heals() === 2, "ทุก 1.0 วิ");
      await at(31_000); ok(heals() === Math.ceil((30_000 - 800) / 1000), "ครบ 30 วิ ตามจังหวะ", heals());
      const n = heals(); await at(60_000); ok(heals() === n && hs(me, a.id).length === 0, "หมดบัฟแล้วไม่ฮีลอีก · บัฟไม่ตีศัตรู"); }
  }

  // ====================================================================================================
  group("แทงเงา (dual_v1_a3) ตามเอฟเฟกต์เงา: หายตัววาบไปหาเป้า (ผู้ใช้ไม่ขยับจริง) · มอนข้างทางโดนตอนผ่าน · เป้าโดนฟัน 5 ครั้ง + ระเบิด 1.0 วิ");
  {
    const SP = SKILL_STAB_PASS.dual_v1_a3, big = { hp: 99999, maxHp: 99999 };
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "twinblade", levels: { dual_v1_a3: 1 } });
    fixed(me.p);
    const tg = addMob(room, O.x + 3, O.y, big), mid = addMob(room, O.x + 2, O.y + 1, big), far = addMob(room, O.x + 1, O.y + 5, big);
    await withRandom(() => room.castLearned(me.p, tg, D("dual_v1_a3"), 1, NOW));
    const h = (m: R) => me.log.filter((x: R) => x.t === "hit" && x.dst === m.id).map((x: R) => x.dmg);
    ok(!me.log.some((x: R) => x.t === "move" && x.id === "p1") && me.p.x === O.x + 2 && me.p.y === O.y, "ผู้ใช้ไปอยู่ช่องติดเป้าจริง ไม่ส่ง move (ไม่วาบกลับ · SKILL_BLINK 2026-10-19)", { x: me.p.x, y: me.p.y });
    ok(me.log.find((x: R) => x.t === "cast")?.to?.x === O.x + 2, "cast บอกจุดลง (to)");
    ok([tg, mid, far].every((m) => h(m).length === 0), "กดแล้วยังไม่มีดาเมจ");
    await withRandom(() => room.tickWindups(NOW + SP.passEndMs! - 1));
    ok(J(h(mid)) === J([3300]), "มอนข้างทางที่ผ่านโดนเต็ม 3300 ครั้งเดียว ระหว่างพุ่ง", J(h(mid)));
    ok(h(tg).length === 0, "เป้ายังไม่โดนก่อนฟันชุดแรก (0.5 วิ)", h(tg).length);
    await withRandom(() => room.tickWindups(NOW + SP.slashStartMs! - 1)); ok(h(tg).length === 0, "ก่อน 0.5 วิ 1 ms ยังไม่โดน");
    await withRandom(() => room.tickWindups(NOW + SP.slashStartMs!)); ok(h(tg).length === 1, "ฟันครั้งแรกที่ 0.5 วิ");
    const sl = Math.round(1000 * (330 * SP.slashShare! / SP.slashes!) / 100), det = Math.round(1000 * 330 * (1 - SP.slashShare!) / 100);
    await withRandom(() => room.tickWindups(NOW + SP.slashStartMs! + (SP.slashes! - 1) * SP.slashGapMs!));
    ok(J(h(tg)) === J(Array(SP.slashes!).fill(sl)), `ฟัน ${SP.slashes} ครั้ง ครั้งละ ${sl}`, J(h(tg)));
    await withRandom(() => room.tickWindups(NOW + SP.detMs! - 1)); ok(h(tg).length === SP.slashes, "ก่อนระเบิด (1.0 วิ) ยังไม่โดนเพิ่ม");
    await withRandom(() => room.tickWindups(NOW + SP.detMs!)); ok(h(tg).at(-1) === det && h(tg).length === SP.slashes! + 1, `ระเบิด ${det} · รวมเป้า = 330%`, J(h(tg)));
    ok(Math.abs(h(tg).reduce((q: number, v: number) => q + v, 0) - 3300) <= 6, "ดาเมจรวมที่เป้า = 3300");
    ok(h(far).length === 0 && room.windups.length === 0, "มอนไกลเส้นทางไม่โดน · คิวว่าง");
  }

  // ====================================================================================================
  group("ลำแสงธรรม (hermit_v1_a2): ลูกเล็ก 5 ลูกดาเมจกระจาย + ลูกใหญ่ท้ายระเบิดเล็กรอบเป้า · รวมเป้า = 280% (MATK 1000 → 2800)");
  {
    const C = SKILL_ORB.hermit_v1_a2, big = { hp: 99999, maxHp: 99999 };
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "mage", levels: { hermit_v1_a2: 1 } });
    fixed(me.p);
    const tg = addMob(room, O.x + 1, O.y, big), nb = addMob(room, O.x + 2, O.y, big), nb2 = addMob(room, O.x + 1, O.y + 1, big), far = addMob(room, O.x + 1, O.y + 4, big);
    const castOk = await withRandom(() => room.castLearned(me.p, tg, D("hermit_v1_a2"), 1, NOW));
    ok(castOk === true, "ใช้ลำแสงธรรมสำเร็จ", { castOk, sp: me.p.sp, d: me.p.dead });
    const h = (m: R) => me.log.filter((x: R) => x.t === "hit" && x.dst === m.id).map((x: R) => x.dmg);
    ok([tg, nb, nb2, far].every((m) => h(m).length === 0), "กดแล้วยังไม่มีดาเมจ (ลูกแก้วยังไม่ถึง)");
    await withRandom(() => room.tickWindups(NOW + C.firstMs - 1)); ok(h(tg).length === 0, "ก่อนลูกแรกถึง ยังไม่โดน");
    await withRandom(() => room.tickWindups(NOW + C.firstMs)); ok(h(tg).length === 1, "ลูกแรกถึง → โดน 1 ครั้ง");
    await withRandom(() => room.tickWindups(NOW + C.firstMs + (C.orbs - 1) * C.gapMs));
    const per = Math.round(2800 * C.orbShare / C.orbs);
    ok(J(h(tg)) === J(Array(C.orbs).fill(per)), `ลูกเล็ก ${C.orbs} ลูก ลูกละ ${per} (กระจาย)`, J(h(tg)));
    ok(h(nb).length === 0, "ก่อนลูกใหญ่ ตัวข้างเคียงยังไม่โดน");
    await withRandom(() => room.tickWindups(NOW + C.bigMs));
    const bigD = Math.round(2800 * (1 - C.orbShare));
    ok(h(tg).length === C.orbs + 1 && h(tg).at(-1) === bigD, `ลูกใหญ่ท้าย ${bigD}`, J(h(tg)));
    const sp = Math.round(bigD * C.splashPct);
    ok(J(h(nb)) === J([sp]) && J(h(nb2)) === J([sp]), `ตัวข้างเคียง (รัศมี ${C.splashRadius}) โดนระเบิดเล็ก ${sp} ครั้งเดียว`, [h(nb), h(nb2)]);
    ok(h(far).length === 0 && room.windups.length === 0, "ตัวนอกรัศมีไม่โดน · คิวว่าง");
    ok(h(tg).reduce((a: number, b: number) => a + b, 0) === 2800, "ดาเมจรวมที่เป้า = 280%", h(tg).reduce((a: number, b: number) => a + b, 0));
  }
  // ====================================================================================================
  group("มณฑลแสง (hermit_v1_a3): แสงลงถึงพื้นแล้วตีทุกตัวในวงพร้อมกัน ดาเมจเท่ากัน · ก่อนแสงลงไม่โดน · ไม่มีวงค้าง");
  {
    const B = SKILL_BURST.hermit_v1_a3, big = { hp: 99999, maxHp: 99999 };
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "mage", levels: { hermit_v1_a3: 1 } });
    fixed(me.p);
    const mobs2 = [0, 1, 2, 3, 4, 5, 6].map((i) => addMob(room, O.x + 1 + (i % 3), O.y + Math.floor(i / 3) - 1, big)), out = addMob(room, O.x + 1, O.y + 6, big);
    await withRandom(() => room.castLearned(me.p, mobs2[0], D("hermit_v1_a3"), 1, NOW));
    const h = (m: R) => me.log.filter((x: R) => x.t === "hit" && x.dst === m.id).map((x: R) => x.dmg);
    const cast = me.log.find((x: R) => x.t === "cast");
    ok(!!cast && !cast.zone && room.zones.length === 0, "ไม่มีวงค้างที่พื้น (cast ไม่บอก zone)", J(cast));
    await withRandom(() => room.tickWindups(NOW + B.landMs - 1)); ok(mobs2.every((m) => h(m).length === 0), "แสงยังไม่ลงถึงพื้น ยังไม่มีใครโดน");
    await withRandom(() => room.tickWindups(NOW + B.landMs));
    ok(mobs2.every((m) => J(h(m)) === J([2700])), "ทุกตัวในวง (7 ตัว ไม่จำกัด 5) ได้เท่ากัน 6 × 45% = 2700 ครั้งเดียว", J(mobs2.map(h)));
    ok(h(out).length === 0 && room.windups.length === 0, "ตัวนอกวงไม่โดน · คิวว่าง");
  }

  // ====================================================================================================
  group("มณฑลแสง เลือกจุดลงเอง (at): ลงที่ช่องที่เลือก ตีทุกตัวในวงรอบจุดนั้น · เกินระยะ/ค่าแปลก = ไม่ใช้ ไม่เสีย SP · ไม่ส่ง at = ลงที่มอนเป้าหมายเหมือนเดิม");
  {
    const B = SKILL_BURST.hermit_v1_a3, d3 = D("hermit_v1_a3"), big = { hp: 99999, maxHp: 99999 };
    ok(B.range === d3.range && B.radius === d3.radius, "range/radius ใน SKILL_BURST ตรงข้อมูลสกิล (skills.json)", [B.range, d3.range, B.radius, d3.radius]);
    const mk = () => { const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "mage", levels: { hermit_v1_a3: 1 } }); fixed(me.p); return { room, O, me }; };
    const hs = (me: R, id: string) => me.log.filter((x: R) => x.t === "hit" && x.dst === id).map((x: R) => x.dmg);
    { const { room, O, me } = mk(); const near = addMob(room, O.x + 1, O.y, big), at1 = addMob(room, O.x + 4, O.y, big), at2 = addMob(room, O.x + 5, O.y + 1, big), far = addMob(room, O.x, O.y + 4, big);
      const sp0 = me.p.sp;
      await withRandom(() => me.send({ t: "skill", id: "hermit_v1_a3", target: "", at: { x: O.x + 4, y: O.y } }));
      ok(me.p.sp === sp0 - d3.sp!, "ใช้ได้โดยไม่ต้องมีมอนเป้าหมาย หัก SP", sp0 - me.p.sp);
      const cast = me.log.find((x: R) => x.t === "cast");
      ok(!!cast && cast.at?.x === O.x + 4 && cast.at?.y === O.y && !cast.dst, "cast บอกจุดลง (at)", J(cast));
      await withRandom(() => room.tickWindups(NOW + 5000 + Date.now()));
      ok(hs(me, at1.id).length === 1 && hs(me, at2.id).length === 1, "มอนในวงรอบจุดที่เลือกโดนทุกตัว", [hs(me, at1.id), hs(me, at2.id)]);
      ok(hs(me, near.id).length === 0 && hs(me, far.id).length === 0, "มอนใกล้ตัวแต่อยู่นอกวงรอบจุดที่เลือกไม่โดน", [hs(me, near.id), hs(me, far.id)]); }
    for (const bad of [{ x: 999, y: 0 }, { x: -1, y: 2 }, { x: 1.5, y: 2 }, { x: "a", y: 2 }, null, 7, { x: NaN, y: 1 }]) {
      const { room, O, me } = mk(); const sp0 = me.p.sp;
      await me.send({ t: "skill", id: "hermit_v1_a3", target: "", at: bad as never });
      ok(me.p.sp === sp0 && !me.log.some((x: R) => x.t === "cast") && room.windups.length === 0, "ค่า at ผิด/แปลกไม่ใช้สกิล " + J(bad));
    }
    { const { room, O, me } = mk(); const sp0 = me.p.sp;
      await me.send({ t: "skill", id: "hermit_v1_a3", target: "", at: { x: O.x + B.range + 1, y: O.y } });
      ok(me.p.sp === sp0 && !me.log.some((x: R) => x.t === "cast") && me.log.some((x: R) => x.t === "notice"), "เกินระยะ (" + (B.range + 1) + " ช่อง) → ไม่ใช้ ไม่เสีย SP แจ้งเตือน"); }
  }

  // ====================================================================================================
  group("ระยะสกิลปืนไกล 9 ช่อง (เฉพาะรอบเปิดยิงไกล) · สกิลไม่ออกเพราะ SP/คูลดาวน์ → แจ้งเตือน (ไม่เงียบ)");
  {
    const R9 = SKILL_RANGE_OVERRIDE.gunner_v1_a1;
    ok(R9 === 9 && SKILL_RANGE_OVERRIDE.gunner_v1_a2 === 9 && SKILL_RANGE_OVERRIDE.gunner_v1_a3 === 9, "สกิลปืนทั้ง 3 ตัวตั้งระยะ 9 ช่อง");
    const big = { hp: 99999, maxHp: 99999 };
    const clearRow = (room: R) => { for (let y = 2; y < room.map.H - 2; y++) for (let x = 2; x < room.map.W - 14; x++) { let ok2 = true; for (let i = 0; i <= 11 && ok2; i++) for (const dy of [0, 1]) if (!room.map.isWalkable(x + i, y + dy)) ok2 = false; if (ok2) return { x, y }; } throw new Error("ไม่เจอแถวโล่ง 12 ช่อง"); };
    if (RANGED_ACTIVE) { const room = makeRoom(), O = clearRow(room), me = addPlayer(room, "p1", { ...O, cls: "gun", levels: { gunner_v1_a2: 1 } }); fixed(me.p);
      const far = [6, 7, 8, 9].map((i) => addMob(room, O.x + i, O.y, big)), past = addMob(room, O.x + 10, O.y, big);
      const castR = await withRandom(() => room.castLearned(me.p, far[0], D("gunner_v1_a2"), 1, NOW));
      ok(castR === true, "ยิงเป้าที่ไกล 6 ช่องได้ (ระยะ 9)", { castR, row: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => room.map.isWalkable(O.x + i, O.y)) });
      await withRandom(() => room.tickWindups(NOW + 2000));
      const h = (m: R) => me.log.filter((x: R) => x.t === "hit" && x.dst === m.id).length;
      ok(far.every((m) => h(m) === 1) && h(past) === 0, "กระสุนทะลวง: เส้นยาว 9 ช่อง โดนมอนที่ไกล 6–9 ช่อง ช่อง 10 ไม่โดน", far.map(h).concat(h(past))); }
    if (RANGED_ACTIVE) { const room = makeRoom(), O = clearRow(room), me = addPlayer(room, "p1", { ...O, cls: "gun", levels: { gunner_v1_a1: 1 } }); fixed(me.p);
      const a = addMob(room, O.x + 8, O.y, big), b = addMob(room, O.x + 9, O.y + 1, big);
      await withRandom(() => room.castLearned(me.p, a, D("gunner_v1_a1"), 1, NOW));
      await withRandom(() => room.tickWindups(NOW + 3000));
      const h = (m: R) => me.log.filter((x: R) => x.t === "hit" && x.dst === m.id).length;
      ok(h(a) === 3 && h(b) === 0, "ยิงสามนัด: ยิงเป้าที่ไกล 8 ช่องได้ครบ 3 นัด", [h(a), h(b)]); }
    { const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "gun", levels: { gunner_v1_a1: 1 } }); fixed(me.p);
      const m = addMob(room, O.x + 1, O.y, big);
      me.p.sp = 0; await me.send({ t: "skill", id: "gunner_v1_a1", target: m.id });
      ok(me.log.some((x: R) => x.t === "notice" && /SP/.test(x.text)), "SP ไม่พอ → แจ้งเตือน");
      me.p.sp = me.p.maxSp; me.p.skillReady.gunner_v1_a1 = Date.now() + 99999; const n0 = me.log.length; await me.send({ t: "skill", id: "gunner_v1_a1", target: m.id });
      ok(me.log.slice(n0).some((x: R) => x.t === "notice" && /คูลดาวน์/.test(x.text)), "ติดคูลดาวน์ → แจ้งเตือน"); }
  }

  // ====================================================================================================
  group("กดสกิลแล้วไม่มีเป้าใกล้ → ไม่เสียฟรี: สกิลรอบตัวไม่ใช้ถ้าไม่มีมอนในวง เดินหามอนก่อน · ไม่เลือกเป้า = เล็งมอนที่ใกล้สุด · ไม่มีมอนเลย = แจ้งเตือน");
  {
    const mk = (id: string, cls: string) => { const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls, levels: { [id]: 1 } }); fixed(me.p); return { room, O, me }; };
    const big = { hp: 99999, maxHp: 99999 };
    { const { room, O, me } = mk("muay_v1_a3", "muay"); const far = addMob(room, O.x + 6, O.y, big), sp0 = me.p.sp;
      await me.send({ t: "skill", id: "muay_v1_a3", target: far.id });
      ok(me.p.sp === sp0 && !me.log.some((x: R) => x.t === "cast") && me.p.skillReady.muay_v1_a3 === undefined, "เข่าลอย: มอนอยู่ไกลเกินวง → ไม่ใช้ ไม่หัก SP ไม่ติดคูลดาวน์");
      ok(me.p.skill === "muay_v1_a3" && me.p.target === far.id, "ตั้งเป้า + สกิลค้างไว้ให้เดินเข้าระยะแล้วใช้", [me.p.skill, me.p.target]); }
    { const { room, O, me } = mk("muay_v1_a3", "muay"); const far = addMob(room, O.x + 6, O.y, big), sp0 = me.p.sp;
      await me.send({ t: "skill", id: "muay_v1_a3", target: "" });
      ok(me.p.sp === sp0 && me.p.skill === "muay_v1_a3" && me.p.target === far.id, "ไม่ได้เลือกเป้า → เล็งมอนที่ใกล้สุดแล้วเดินไปหา", [me.p.skill, me.p.target]); }
    { const { room, O, me } = mk("muay_v1_a3", "muay"); addMob(room, O.x + 1, O.y, big); const sp0 = me.p.sp;
      await me.send({ t: "skill", id: "muay_v1_a3", target: "" });
      ok(me.p.sp === sp0 - D("muay_v1_a3").sp! && me.log.some((x: R) => x.t === "cast"), "มีมอนอยู่ในวง → ใช้ทันที"); }
    { const { me } = mk("muay_v1_a3", "muay"); const sp0 = me.p.sp;
      await me.send({ t: "skill", id: "muay_v1_a3", target: "" });
      ok(me.p.sp === sp0 && me.p.skill === null && me.log.some((x: R) => x.t === "notice" && /เป้าหมาย/.test(x.text)), "ไม่มีมอนเลย → แจ้งเตือน ไม่ใช้ ไม่เสีย SP"); }
    { const { room, O, me } = mk("muay_v1_a1", "muay"); const m1 = addMob(room, O.x + 5, O.y, big);
      await me.send({ t: "skill", id: "muay_v1_a1", target: "" });
      ok(me.p.skill === "muay_v1_a1" && me.p.target === m1.id, "สกิลที่ต้องมีเป้า + ไม่เลือกเป้า → เล็งมอนที่ใกล้สุด", [me.p.skill, me.p.target]); }
  }

  // ====================================================================================================
  group("จันทร์เสี้ยวเพลิง (muay_v1_a2 แทนหมัดยักษ์): เตะ 3 ฮิต คลื่นถึงเป้าตามระยะ · แบ่งดาเมจ 25/25/50% · เป้าไกลโดนช้ากว่า");
  {
    const K = SKILL_KICK3.muay_v1_a2, big = { hp: 99999, maxHp: 99999 };
    const at = (px: number) => K.launchMs.map((l, i) => Math.round(l + 1000 * (px + 32 - K.kt[i]) / K.speed[i]));
    for (const dist of [1, 4]) {   // ระยะ 4 ช่อง: เรียก startKick3 ตรง ๆ (ท่าจริงใช้ได้เมื่อประชิด · ตรวจสูตรเวลาตามระยะ)
      const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { muay_v1_a2: 1 } }); fixed(me.p);
      const m = addMob(room, O.x + dist, O.y, big);
      if (dist === 1) await withRandom(() => room.castLearned(me.p, m, D("muay_v1_a2"), 1, NOW)); else (room as R).startKick3(me.p, m, 320, false, K, 1000, NOW);
      const hs = () => me.log.filter((x: R) => x.t === "hit" && x.dst === m.id).map((x: R) => x.dmg);
      const T = at(dist * 32);
      await withRandom(() => room.tickWindups(NOW + T[0] - 1)); ok(hs().length === 0, `ระยะ ${dist} ช่อง: ก่อนคลื่นแรกถึง (${T[0]} ms) ยังไม่โดน`);
      await withRandom(() => room.tickWindups(NOW + T[0])); ok(hs().length === 1, `ระยะ ${dist} ช่อง: คลื่นที่ 1 ถึง → ฮิต 1`);
      await withRandom(() => room.tickWindups(NOW + T[1])); ok(hs().length === 2, `ระยะ ${dist} ช่อง: คลื่นที่ 2 ถึง → ฮิต 2`);
      await withRandom(() => room.tickWindups(NOW + T[2] - 1)); ok(hs().length === 2, `ระยะ ${dist} ช่อง: ก่อนคลื่นที่ 3 ยังไม่โดน`);
      await withRandom(() => room.tickWindups(NOW + T[2])); ok(hs().length === 3, `ระยะ ${dist} ช่อง: คลื่นที่ 3 ถึง → ฮิต 3 (รวม 3 ฮิต)`);
      ok(J(hs()) === J([Math.round(3200 * 0.25), Math.round(3200 * 0.25), Math.round(3200 * 0.5)]), "แบ่งดาเมจ 320% → 800 / 800 / 1600", J(hs()));
      ok(room.windups.length === 0 && (m.fx ?? []).some((s: R) => s.kind === "stun"), "คิวว่าง · ฮิตสุดท้ายติดมึน");
    }
    ok(at(4 * 32)[0] > at(32)[0], "เป้าไกลกว่า คลื่นถึงช้ากว่า");
  }

  // ====================================================================================================
  group("สัตว์เลี้ยง (เก็บของอัตโนมัติ): เก็บของของเจ้าของ (ไม่จำกัดระยะ) ทีละชิ้นทุก 1 วิ · ของคนอื่น/ไม่มีสัตว์/ตาย = ไม่เก็บ");
  {
    const mk = (pet: string | null) => { const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay" }); fixed(me.p); me.p.pet = pet; return { room, O, me }; };
    const drop = (room: R, id: string, x: number, y: number, owner: string, item = "potion_red") => (room as R).ground.set(id, { id, item, x, y, owner, qty: 1 });
    const T = (room: R, p: R, ms: number) => room.updatePet(p, NOW + ms);
    { const { room, O, me } = mk("pet_01");
      drop(room, "g1", O.x + 3, O.y, "p1"); drop(room, "g2", O.x, O.y + 8, "p1"); drop(room, "g3", O.x + 9, O.y, "p1"); drop(room, "g4", O.x + 1, O.y, "other");
      const inv0 = me.p.inv.get("potion_red") ?? 0;
      T(room, me.p, 0);
      ok(!room.ground.has("g1") && (me.p.inv.get("potion_red") ?? 0) === inv0 + 1, "เก็บชิ้นที่อยู่ในรัศมีเข้ากระเป๋า", me.p.inv.get("potion_red"));
      ok(me.log.some((x: R) => x.t === "picked" && x.id === "g1" && x.by === "p1") && me.log.some((x: R) => x.t === "inv"), "ส่ง picked + inv");
      T(room, me.p, 500); ok(room.ground.has("g2"), "ภายใน 1 วิ ยังไม่เก็บชิ้นถัดไป (ทีละชิ้นตามจังหวะ)");
      T(room, me.p, 1000); ok(!room.ground.has("g2") && (me.p.inv.get("potion_red") ?? 0) === inv0 + 2, "ครบ 1 วิ เก็บชิ้นที่สอง (ไกล 8 ช่อง = ยังอยู่ในรัศมี)");
      // ไม่จำกัดระยะแล้ว (ผู้ใช้สั่ง 2026-10-18 เอาระบบใกล้/ไกลออก · MapRoom.updatePet) → ชิ้นไกล 9 ช่องถูกเก็บ · ของคนอื่นยังไม่เก็บ
      T(room, me.p, 2000);
      ok(!room.ground.has("g3") && (me.p.inv.get("potion_red") ?? 0) === inv0 + 3, "ชิ้นไกล 9 ช่อง ถูกเก็บ (ไม่จำกัดระยะ)");
      T(room, me.p, 3000); T(room, me.p, 4000);
      ok(room.ground.has("g4") && (me.p.inv.get("potion_red") ?? 0) === inv0 + 3, "ของคนอื่น ไม่ถูกเก็บ"); }
    { const { room, O, me } = mk(null); drop(room, "g1", O.x + 1, O.y, "p1"); T(room, me.p, 0); ok(room.ground.has("g1"), "ไม่มีสัตว์เลี้ยง = ไม่เก็บ"); }
    { const { room, O, me } = mk("pet_01"); drop(room, "g1", O.x + 1, O.y, "p1"); me.p.dead = true; T(room, me.p, 0); ok(room.ground.has("g1"), "เจ้าของสลบ = ไม่เก็บ"); }
    { const { room, O, me } = mk("pet_01"); drop(room, "g1", O.x + 1, O.y, "p1"); me.p.pickup = "g1"; T(room, me.p, 0); ok(!room.ground.has("g1") && me.p.pickup === null, "เจ้าของกำลังเดินไปเก็บชิ้นเดียวกัน → สัตว์เก็บให้ ล้างสถานะเดิน"); }
  }

  // ====================================================================================================
  group("มึน (หมัดยักษ์ muay_v1_a2): ระยะเวลาตามระดับ · บอสต้าน · พลาดไม่มึน · ติดแล้วมอนขยับ/ตีไม่ได้");
  const K3 = SKILL_KICK3.muay_v1_a2, hitAt = (px: number) => K3.launchMs.map((l, i) => Math.round(l + 1000 * (px + 32 - K3.kt[i]) / K3.speed[i]));   // เวลาที่คลื่นถึงเป้า (จันทร์เสี้ยวเพลิง 3 ฮิต)
  const WU = hitAt(32)[2], FIRST = hitAt(32)[0];   // เป้าห่าง 1 ช่อง (32 px): ฮิตสุดท้าย / ฮิตแรก
  for (const [L, ms] of [[1, 1000], [3, 1500], [5, 2000]] as const) {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { muay_v1_a2: L } });
    fixed(me.p);
    const m = addMob(room, O.x + 1, O.y);
    await withRandom(() => room.castLearned(me.p, m, D("muay_v1_a2"), L, NOW));
    ok(m.hp === m.maxHp && !(m.fx ?? []).length, `Lv${L}: กดแล้วยังไม่มีดาเมจ/มึน (คลื่นแรกถึงเป้าที่ ${FIRST} ms)`);
    await withRandom(() => room.tickWindups(NOW + FIRST - 1));
    ok(m.hp === m.maxHp, `Lv${L}: ก่อนคลื่นแรกถึง 1 ms ยังไม่โดน`);
    await withRandom(() => room.tickWindups(NOW + WU - 1));
    ok(m.hp < m.maxHp && !(m.fx ?? []).some((s: R) => s.kind === "stun"), `Lv${L}: ก่อนฮิตสุดท้าย โดนแล้ว 2 ฮิตแต่ยังไม่มึน`);
    await withRandom(() => room.tickWindups(NOW + WU));
    const st = (m.fx ?? []).find((s: R) => s.kind === "stun");
    ok(!!st && st.until === NOW + WU + ms, `Lv${L}: มึน ${ms} ms`, J(m.fx));
    ok(me.log.some((x) => x.t === "fx" && x.id === m.id && x.list.some((e: R) => e.k === "stun" && e.ms === ms)), `Lv${L}: ส่ง fx บอกมึน ${ms} ms`);
  }
  {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { muay_v1_a2: 5 } });
    fixed(me.p);
    const boss = addMob(room, O.x + 1, O.y, { type: "monitor_lizard" });
    ok(MOBS.monitor_lizard.boss === true, "monitor_lizard เป็นบอสในข้อมูล");
    await withRandom(() => room.castLearned(me.p, boss, D("muay_v1_a2"), 5, NOW));
    await withRandom(() => room.tickWindups(NOW + WU));
    const bd = MOBS.monitor_lizard, want = K3.shares.reduce((q: number, sh: number) => q + Math.round(Math.round(4400 * sh) * (1 - (bd.defPct ?? 0) / 100) - (bd.defBonus ?? 0)), 0);
    ok(!(boss.fx ?? []).some((s: R) => s.kind === "stun") && Math.abs(boss.maxHp - boss.hp - want) <= 3, `บอสไม่โดนมึน แต่ยังโดนดาเมจเต็ม (440% ของ 1000 หัก DEF ของบอส = ${want})`, { fx: boss.fx, dmg: boss.maxHp - boss.hp });
    const noStun = addMob(room, O.x, O.y + 1);
    MOBS.mud_crab.stunImmune = true;
    me.p.skillReady = {}; me.p.sp = me.p.maxSp;
    await withRandom(() => room.castLearned(me.p, noStun, D("muay_v1_a2"), 5, NOW));
    await withRandom(() => room.tickWindups(NOW + WU));
    ok(!(noStun.fx ?? []).some((s: R) => s.kind === "stun"), "มอนที่ตั้ง stunImmune:true ไม่โดนมึน");
    delete MOBS.mud_crab.stunImmune;
    // ตีพลาด = ไม่มึน
    const sh = addMob(room, O.x - 1, O.y);
    me.p.der.hit = -9999; me.p.skillReady = {}; me.p.sp = me.p.maxSp;
    MOBS.mud_crab.level = 99;   // เลเวลสูงกว่าเรา ≥30 → ตีพลาดได้ (noMiss=false)
    await withRandom(() => room.castLearned(me.p, sh, D("muay_v1_a2"), 5, NOW));
    await withRandom(() => room.tickWindups(NOW + WU));
    MOBS.mud_crab.level = 1;
    ok(sh.hp === sh.maxHp && !(sh.fx ?? []).length, "ตีพลาดทุกครั้ง → ไม่มึน ไม่เสียเลือด");
  }
  {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay" });
    me.p.hp = me.p.maxHp;
    const m = addMob(room, O.x + 1, O.y); m.aggro = "p1"; m.aggroFrom = { x: m.x, y: m.y }; m.nextAttackAt = 0;
    room.applyFx(m, { kind: "stun", src: "p1", durationMs: 250, by: "p1" });
    m.nextAttackAt = 0;   // บังคับให้ "ถึงเวลาตี" ระหว่างมึน → ต้องไม่ตีเพราะด่านมึนใน tick ล้วน ๆ (ไม่พึ่งการเลื่อนเวลาตอนเริ่มมึน)
    const hp0 = me.p.hp;
    room.tick();
    ok(me.p.hp === hp0 && !me.log.some((x) => x.t === "hit" && x.src === m.id), "มึน: มอนที่ไล่อยู่ตีไม่ได้", me.p.hp);
    const wander = addMob(room, O.x - 3, O.y); wander.nextWanderAt = 0;
    let wanders = 0; const realWander = room.wander.bind(room); room.wander = (...a: unknown[]) => { wanders++; return realWander(...a); };
    room.applyFx(wander, { kind: "stun", src: "p1", durationMs: 250 });
    wander.nextWanderAt = 0;
    room.tick();
    ok(wanders === 0 && wander.path.length === 0, "มึน: มอนไม่เดินเล่น (ไม่เรียก wander)", wanders);
    await sleep(300);
    room.tick();
    ok(wanders >= 1, "พ้นมึนแล้วมอนกลับมาเดินเล่นได้ (เรียก wander)", wanders);
    ok(me.log.some((x) => x.t === "hit" && x.src === m.id), "พ้นมึนแล้วมอนกลับมาตีได้");
    ok(me.log.some((x) => x.t === "fx" && x.id === m.id && x.list.length === 0), "หมดมึน → ส่ง fx ว่าง");
  }

  // ====================================================================================================
  group("ฮีล (รัศมีรักษา hermit_v1_a1): MATK × % · ตัวเอง + ปาตี้ในรัศมี 3 · ไม่ใช่ปาตี้/นอกรัศมี/สลบ ไม่ได้");
  for (const L of [1, 5]) {
    const row = rows.find((r) => r.id === "hermit_v1_a1")!, pct = row.per[L - 1];
    const room = makeRoom(), O = openSpot(room);
    const a = addPlayer(room, "p1", { ...O, cls: "mage", levels: { hermit_v1_a1: L }, party: ["u-p1", "u-p2", "u-p3", "u-p4"] });
    const b = addPlayer(room, "p2", { x: O.x + 3, y: O.y, party: ["u-p1", "u-p2", "u-p3", "u-p4"] });
    const c = addPlayer(room, "p3", { x: O.x + 4, y: O.y, party: ["u-p1", "u-p2", "u-p3", "u-p4"] });   // นอกรัศมี 3
    const e = addPlayer(room, "p5", { x: O.x + 1, y: O.y });                                            // ไม่ใช่ปาตี้
    const f = addPlayer(room, "p4", { x: O.x + 2, y: O.y, party: ["u-p1", "u-p2", "u-p3", "u-p4"] }); f.p.dead = true;   // สลบ
    fixed(a.p);
    for (const q of [a, b, c, e, f]) { q.p.maxHp = 100_000; q.p.hp = 1; }
    const from = a.log.length;
    const ok1 = room.castLearned(a.p, null, D("hermit_v1_a1"), L, NOW);
    const want = Math.round(1000 * (pct / 100));
    const HD = SKILL_HEAL_DELAY_MS.hermit_v1_a1;
    ok(a.p.hp === 1 && b.p.hp === 1, `Lv${L}: กดแล้วยังไม่ฟื้น (วงน้ำทิพย์ยังไม่บาน)`);
    room.tickWindups(NOW + HD - 1); ok(a.p.hp === 1, `Lv${L}: ก่อนวงบาน 1 ms ยังไม่ฟื้น`);
    room.tickWindups(NOW + HD);
    ok(ok1 === true && a.p.hp === 1 + want && b.p.hp === 1 + want, `Lv${L}: ฟื้น ${want} ให้ตัวเองและเพื่อนในรัศมี (MATK 1000 × ${pct}%)`, { a: a.p.hp, b: b.p.hp });
    ok(c.p.hp === 1 && e.p.hp === 1 && f.p.hp === 1, `Lv${L}: นอกรัศมี / ไม่ใช่ปาตี้ / สลบ ไม่ได้รับ`);
    ok(a.log.slice(from).filter((x) => x.t === "heal").length === 2 && a.log.slice(from).filter((x) => x.t === "heal").every((x) => x.amount === want), `Lv${L}: ส่ง heal 2 ครั้ง`);
    ok(a.p.sp === a.p.maxSp - row.sp, `Lv${L}: หัก SP ${row.sp}`);
  }
  {
    const room = makeRoom(), O = openSpot(room);
    const a = addPlayer(room, "p1", { ...O, cls: "mage", levels: { hermit_v1_a1: 1, hermit_v1_p3: 5 }, hp: 5 });
    a.p.maxHp = 100_000; room.recalc(a.p); a.p.hp = 5; a.p.maxHp = 100_000;
    fixed(a.p);
    room.castLearned(a.p, null, D("hermit_v1_a1"), 1, NOW); room.tickWindups(NOW + 5000);
    ok(a.p.hp === 5 + Math.round(1000 * 1.2 * 1.2), "เมตตา Lv5 (+20% ปริมาณฟื้น) ฟื้น 1200 × 1.2 = 1440", a.p.hp);
    const full = addPlayer(room, "p9", { ...O, cls: "mage", levels: { hermit_v1_a1: 1 } });
    full.p.hp = full.p.maxHp; fixed(full.p);
    const from = full.log.length;
    room.castLearned(full.p, null, D("hermit_v1_a1"), 1, NOW); room.tickWindups(NOW + 5000);
    ok(full.p.hp === full.p.maxHp && !full.log.slice(from).some((x) => x.t === "heal"), "เลือดเต็ม = ไม่ฟื้นเกิน ไม่ส่ง heal");
    const alone = addPlayer(room, "p8", { x: O.x + 5, y: O.y + 5, cls: "mage", levels: { hermit_v1_a1: 5 }, hp: 1 });
    alone.p.maxHp = 100_000; fixed(alone.p);
    room.castLearned(alone.p, null, D("hermit_v1_a1"), 5, NOW); room.tickWindups(NOW + 5000);
    ok(alone.p.hp > 1, "ไม่มีปาตี้ = ฟื้นตัวเองได้");
  }

  // ====================================================================================================
  group("บัฟของผู้เล่น: ค่า Lv1/Lv5 ตามตาราง เข้า derive · หมดอายุคืนค่า · ซ้ำจากแหล่งเดียว = ต่อเวลา");
  const BUFFS: { id: string; cls: string; mods: (L: number) => Record<string, number>; check: (base: R, now: R, L: number) => boolean; dur: number[] }[] = [
    { id: "muay_v1_b1", cls: "muay", mods: (L) => ({ atkPct: [6, 8, 10, 12, 14][L - 1], defPct: [4, 5, 6, 7, 8][L - 1] }), check: (b, n, L) => n.atk === Math.round(b.atk * (1 + [6, 8, 10, 12, 14][L - 1] / 100)) && n.defPct === b.defPct + [4, 5, 6, 7, 8][L - 1], dur: [15, 18, 21, 24, 27] },
    { id: "gunner_v1_b1", cls: "gun", mods: (L) => ({ critPct: [6, 9, 12, 15, 18][L - 1], hit: [5, 10, 15, 20, 25][L - 1] }), check: (b, n, L) => n.crit === b.crit + [6, 9, 12, 15, 18][L - 1] && n.hit === b.hit + [5, 10, 15, 20, 25][L - 1], dur: [15, 18, 21, 24, 27] },
    { id: "dual_v1_b1", cls: "twinblade", mods: (L) => ({ flee: [12, 18, 24, 30, 36][L - 1], critPct: [6, 8, 10, 12, 14][L - 1] }), check: (b, n, L) => n.flee === b.flee + [12, 18, 24, 30, 36][L - 1] && n.crit === b.crit + [6, 8, 10, 12, 14][L - 1], dur: [12, 15, 18, 21, 24] },
    { id: "hermit_v1_b1", cls: "mage", mods: (L) => ({ atkPct: [5, 7, 9, 11, 13][L - 1], matkPct: [5, 7, 9, 11, 13][L - 1] }), check: (b, n, L) => n.atk === Math.round(b.atk * (1 + [5, 7, 9, 11, 13][L - 1] / 100)) && n.matkMax === Math.round(b.matkMax * (1 + [5, 7, 9, 11, 13][L - 1] / 100)) && n.matkMin === Math.round(b.matkMin * (1 + [5, 7, 9, 11, 13][L - 1] / 100)), dur: [20, 24, 28, 32, 36] },
  ];
  for (const B of BUFFS) for (const L of [1, 5]) {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: B.cls, levels: { [B.id]: L } });
    const base = { ...me.p.der }, row = rows.find((r) => r.id === B.id)!;
    const from = me.log.length;
    const okc = room.castLearned(me.p, null, D(B.id), L, NOW);
    const st = me.p.fx.find((s: R) => s.kind === B.id);
    ok(okc === true && !!st && st.until === NOW + B.dur[L - 1] * 1000, `${B.id} Lv${L}: ติดบัฟนาน ${B.dur[L - 1]} วิ`, J(me.p.fx));
    ok(J(st?.mods) === J(B.mods(L)), `${B.id} Lv${L}: ตัวปรับตรงตาราง ${J(B.mods(L))}`, J(st?.mods));
    ok(B.check(base, me.p.der, L), `${B.id} Lv${L}: เข้า derive ถูกต้อง`, { base: { atk: base.atk, crit: base.crit, hit: base.hit, flee: base.flee, defPct: base.defPct }, now: { atk: me.p.der.atk, crit: me.p.der.crit, hit: me.p.der.hit, flee: me.p.der.flee, defPct: me.p.der.defPct } });
    const bcdr = 0;   // DEX ไม่ลดคูลดาวน์แล้ว (ผู้ใช้สั่ง 2026-10-20)
    ok(me.p.sp === me.p.maxSp - row.sp && me.p.skillReady[B.id] === NOW + Math.round(row.cd * 1000 * (1 - bcdr / 100)), `${B.id} Lv${L}: SP ${row.sp} · คูลดาวน์ ${row.cd} วิ${bcdr ? ` (ลด ${bcdr}% จาก DEX)` : ""}`);
    ok(me.log.slice(from).some((x) => x.t === "fx" && x.id === "p1" && x.list.some((e: R) => e.k === B.id && e.ms === B.dur[L - 1] * 1000 && e.nm === D(B.id).name)), `${B.id} Lv${L}: ส่ง fx (ms ตามตาราง + ชื่อสกิลไทย nm จาก server)`);
    ok(casts0(me.log, from).every((x) => x.name === D(B.id).name), `${B.id} Lv${L}: ข้อความ cast แนบชื่อสกิล`);
    ok(me.log.slice(from).some((x) => x.t === "stats" && x.self.derived.atk === me.p.der.atk), `${B.id} Lv${L}: ส่ง stats ค่าใหม่ให้เจ้าตัว`);
    room.tickStatuses(NOW + B.dur[L - 1] * 1000 - 1);
    ok(me.p.fx.length === 1, `${B.id}: ก่อนหมดเวลา 1 ms ยังอยู่`);
    room.tickStatuses(NOW + B.dur[L - 1] * 1000);
    ok(me.p.fx.length === 0 && J(me.p.der) === J(base) && !room.fxActive.has(me.p), `${B.id} Lv${L}: หมดเวลา → ค่ากลับเท่าเดิมทุกตัวเลข`);
    ok(me.log.at(-2)?.t === "fx" || me.log.some((x) => x.t === "fx" && x.list.length === 0), `${B.id}: ส่ง fx ว่างตอนหมด`);
  }
  {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { muay_v1_b1: 5 } });
    room.castLearned(me.p, null, D("muay_v1_b1"), 5, NOW);
    me.p.skillReady = {}; me.p.sp = me.p.maxSp;
    room.castLearned(me.p, null, D("muay_v1_b1"), 5, NOW + 10_000);
    ok(me.p.fx.length === 1 && me.p.fx[0].until === NOW + 10_000 + 27_000, "ร่ายซ้ำจากแหล่งเดิม = ต่อเวลา ไม่ซ้อนแถว/ไม่บวกค่า");
    ok(me.p.der.atk === Math.round(derive(me.p.level, me.p.st, NO_GEAR).atk * 1.14), "ค่า ATK ไม่บวกซ้อน (ยัง +14%)");
  }
  {   // บัฟทั้งปาตี้ (ให้พร)
    const room = makeRoom(), O = openSpot(room), party = ["u-p1", "u-p2", "u-p3"];
    const h = addPlayer(room, "p1", { ...O, cls: "mage", levels: { hermit_v1_b1: 5 }, party });
    const near = addPlayer(room, "p2", { x: O.x + 6, y: O.y, party });          // ห่าง 6 = ในรัศมี
    const far = addPlayer(room, "p3", { x: O.x + 7, y: O.y, party });           // ห่าง 7 = นอก
    const out = addPlayer(room, "p4", { x: O.x + 1, y: O.y });                  // ใกล้แต่ไม่ใช่ปาตี้
    const dead = addPlayer(room, "p5", { x: O.x + 1, y: O.y + 1, party: [...party, "u-p5"] }); dead.p.dead = true;
    h.p.party.members.push("u-p5");
    const baseNear = { ...near.p.der };
    room.castLearned(h.p, null, D("hermit_v1_b1"), 5, NOW);
    ok(h.p.fx.length === 1 && near.p.fx.length === 1 && far.p.fx.length === 0 && out.p.fx.length === 0 && dead.p.fx.length === 0, "ให้พรติดตัวเอง + เพื่อนปาตี้ในรัศมี 6 เท่านั้น", [h, near, far, out, dead].map((q) => q.p.fx.length));
    ok(near.p.fx[0].until === NOW + 36_000 && near.p.fx[0].src === "p1" && near.p.der.atk === Math.round(baseNear.atk * 1.13), "เพื่อนได้ค่า Lv5 ของผู้ร่าย (+13% นาน 36 วิ)", near.p.der.atk);
    ok(near.log.some((x) => x.t === "fx" && x.id === "p2") && out.log.some((x) => x.t === "fx" && x.id === "p2"), "ทุกคนในแมพเห็นสถานะ (fx ถูก broadcast)");
    // สองแหล่ง ชนิดเดียวกัน → ค่าที่แรงกว่า
    const h2 = addPlayer(room, "p6", { x: O.x + 5, y: O.y + 2, cls: "mage", levels: { hermit_v1_b1: 1 }, party });
    room.castLearned(h2.p, null, D("hermit_v1_b1"), 1, NOW + 1000);
    ok(near.p.fx.length === 2 && near.p.der.atk === Math.round(baseNear.atk * 1.13), "ต่างแหล่ง (ผู้ร่ายคนละคน) เก็บแยก แต่ใช้ค่าแรงสุด +13% ไม่บวกเป็น +18%", near.p.der.atk);
  }

  // ====================================================================================================
  group("พาสซีฟ: เข้า derive จุดเดียว ตามระดับที่เรียน · สายอื่นไม่ติด · รีเซ็ตแล้วหาย");
  const PASS = [
    { id: "muay_v1_p1", cls: "muay", f: (b: R, n: R, v: number) => n.maxHp === Math.floor(b.maxHp * (1 + v / 100)), v: [4, 8, 12, 16, 20] },
    { id: "muay_v1_p2", cls: "muay", f: (b: R, n: R, v: number) => n.atk === Math.round(b.atk * (1 + v / 100)), v: [3, 6, 9, 12, 15] },
    { id: "muay_v1_p3", cls: "muay", f: (b: R, n: R, v: number) => n.flee === b.flee + v, v: [4, 8, 12, 16, 20] },
    { id: "gunner_v1_p1", cls: "gun", f: (b: R, n: R, v: number) => n.atk === Math.round(b.atk * (1 + v / 100)), v: [3, 6, 9, 12, 15] },
    { id: "gunner_v1_p3", cls: "gun", f: (b: R, n: R, v: number) => n.flee === b.flee + v, v: [3, 6, 9, 12, 15] },
    { id: "hermit_v1_p1", cls: "mage", f: (b: R, n: R, v: number) => n.maxSp === Math.floor(b.maxSp * (1 + v / 100)), v: [4, 8, 12, 16, 20] },
    { id: "hermit_v1_p2", cls: "mage", f: (b: R, n: R, v: number) => n.matkMax === Math.round(b.matkMax * (1 + v / 100)), v: [3, 6, 9, 12, 15] },
    { id: "dual_v1_p2", cls: "twinblade", f: (b: R, n: R, v: number) => n.flee === b.flee + v, v: [4, 8, 12, 16, 20] },
    { id: "dual_v1_p3", cls: "twinblade", f: (b: R, n: R, v: number) => n.crit === b.crit + v, v: [2, 4, 6, 8, 10] },
  ];
  for (const P of PASS) for (const L of [1, 5]) {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: P.cls, levels: { [P.id]: L } });
    const base = derive(me.p.level, me.p.st, NO_GEAR);
    room.recalc(me.p);
    ok(P.f(base, me.p.der, P.v[L - 1]), `${P.id} Lv${L}: ค่าพลังเข้าสูตรถูก (+${P.v[L - 1]})`, { base, now: me.p.der });
  }
  {
    const room = makeRoom(), O = openSpot(room);
    const g = addPlayer(room, "p2", { ...O, cls: "gun", levels: { gunner_v1_p2: 4 } });
    const b = derive(g.p.level, g.p.st, NO_GEAR); room.recalc(g.p);
    ok(g.p.der.hit === b.hit + 16 && g.p.der.crit === b.crit + 4, "มือนิ่ง Lv4: HIT +16 · คริ +4");
    const d = addPlayer(room, "p3", { ...O, cls: "twinblade", levels: { dual_v1_p1: 5 } });
    const bd = derive(d.p.level, d.p.st, NO_GEAR); room.recalc(d.p);
    ok(d.p.der.aspdMs === Math.max(300, Math.round(bd.aspdMs / 1.15)), "สองมือ Lv5: ความเร็วตี +15%", { was: bd.aspdMs, now: d.p.der.aspdMs });
    const wrong = addPlayer(room, "p4", { ...O, cls: "gun", levels: { muay_v1_p1: 5, muay_v1_p2: 5 } });
    const bw = derive(wrong.p.level, wrong.p.st, NO_GEAR); room.recalc(wrong.p);
    ok(J(wrong.p.der) === J(bw), "พาสซีฟของสายอื่น (ข้อมูลไม่ตรงสาย) ไม่ติด");
    const none = addPlayer(room, "p5", { ...O, cls: null, levels: { muay_v1_p1: 5 } });
    const bn = derive(none.p.level, none.p.st, NO_GEAR); room.recalc(none.p);
    ok(J(none.p.der) === J(bn), "ยังไม่มีอาชีพ → พาสซีฟสายไม่ติด");
    const hpMe = addPlayer(room, "p6", { ...O, cls: "muay", levels: { muay_v1_p1: 5 } });
    hpMe.p.hp = hpMe.p.maxHp;
    const m0 = hpMe.p.maxHp; room.recalc(hpMe.p);
    ok(hpMe.p.maxHp > m0 && hpMe.p.hp === hpMe.p.maxHp, "HP สูงสุดเพิ่ม → เลือดปัจจุบันเพิ่มตามส่วนต่าง");
    hpMe.p.skl.levels = {}; room.recalc(hpMe.p);
    ok(hpMe.p.maxHp === m0 && hpMe.p.hp === m0, "เอาพาสซีฟออก (รีเซ็ต) → กลับเท่าเดิม");
    // ผ่านเส้นทางจริง skillReset / skillLearn
    const lr = addPlayer(room, "p7", { ...O, cls: "muay", level: 20, levels: {} });
    const bl = derive(20, lr.p.st, NO_GEAR);
    await lr.send({ t: "skill_learn", reqId: "r1", changes: [{ skill: "muay_v1_p2", to: 3 }] });
    ok(lr.log.some((x) => x.t === "skill_ok" || x.t === "skill_error"), "เรียนสกิลผ่านเส้นทางจริงได้คำตอบ (ok/error)");
    if (lr.p.skl.levels.muay_v1_p2 === 3) ok(lr.p.der.atk === Math.round(bl.atk * 1.09), "เรียนพาสซีฟสำเร็จ → ค่าพลังเปลี่ยนทันที (+9%)", lr.p.der.atk);
  }

  // ====================================================================================================
  group("ดีบัฟ: ช้า / เกราะแตก / พิษ (ต่อยอดโมเดล · ตารางสกิล v1 ยังไม่มีสกิลที่ใส่ — ทดสอบผ่าน applyFx)");
  {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay" });
    fixed(me.p);
    // เกราะแตก
    MOBS.mud_crab.defPct = 30; MOBS.mud_crab.defBonus = 10;
    const m = addMob(room, O.x + 1, O.y);
    const plain = await withRandom(() => room.strike(me.p, m, 100, false, 1, NOW)).then((r: R) => r.dmg);
    ok(plain === Math.round(1000 * 0.7) - 10, "ก่อนเกราะแตก: ดาเมจ 1000 หัก DEF 30% และ DEF เสริม 10 = 690", plain);
    room.applyFx(m, { kind: "armor_break", src: "p1", durationMs: 5000, power: 20 }, NOW);
    const broken = await withRandom(() => room.strike(me.p, m, 100, false, 1, NOW)).then((r: R) => r.dmg);
    ok(broken === Math.round(1000 * 0.9) - 8, "เกราะแตก 20: DEF % เหลือ 10 · DEF เสริม ×0.8 → 892", broken);
    room.applyFx(m, { kind: "armor_break", src: "p1", durationMs: 5000, power: 20 }, NOW);
    room.applyFx(m, { kind: "armor_break", src: "p1", durationMs: 5000, power: 20 }, NOW);
    const stacked = await withRandom(() => room.strike(me.p, m, 100, false, 1, NOW)).then((r: R) => r.dmg);
    ok(stacked === Math.round(1000 * 1.0) - 4, "ซ้อน 3 ชั้น (60 = เพดาน) → DEF % หมด · DEF เสริม ×0.4 → 996", stacked);
    room.tickStatuses(NOW + 5000);
    const after = await withRandom(() => room.strike(me.p, m, 100, false, 1, NOW)).then((r: R) => r.dmg);
    ok(after === plain, "หมดอายุ → ดาเมจกลับเท่าเดิม", after);
    MOBS.mud_crab.defPct = 0; MOBS.mud_crab.defBonus = 0;
    // ช้า
    const s = addMob(room, O.x - 2, O.y), base = MOBS.mud_crab.moveMs;
    s.path = [{ x: O.x - 3, y: O.y }];
    const from = me.log.length;
    room.applyFx(s, { kind: "slow", src: "p1", durationMs: 4000, power: 50 }, NOW);
    ok(s.moveMs === base * 2, "ช้า 50% → มอนเดินใช้เวลาเป็น 2 เท่า", s.moveMs);
    ok(me.log.slice(from).some((x) => x.t === "move" && x.id === s.id && x.moveMs === base * 2), "ส่ง move ใหม่ให้ client เดินช้าลงตามเส้นทางเดิม");
    s.aggro = "p1"; s.aggroFrom = { x: s.x, y: s.y }; s.x = O.x + 1; s.y = O.y + 1; s.path = [];
    room.mobAttack(s, me.p, NOW);
    ok(s.nextAttackAt === NOW + 3000, "ช้า 50% → ตีห่างเป็น 3000 ms (จาก 1500)", s.nextAttackAt - NOW);
    room.tickStatuses(NOW + 4000);
    ok(s.moveMs === base, "หมดช้า → ความเร็วกลับ");
    // ช้าบนผู้เล่น
    room.applyFx(me.p, { kind: "slow", src: "x", durationMs: 4000, power: 40 }, NOW);
    ok(me.p.moveMs === Math.round(150 / 0.6) && me.p.der.aspdMs > derive(30, me.p.st, NO_GEAR).aspdMs, "ช้าบนผู้เล่น: เดินและตีช้าลงผ่าน derive/slowedMs", { mv: me.p.moveMs, aspd: me.p.der.aspdMs });
    room.tickStatuses(NOW + 4000);
    ok(me.p.moveMs === 150 && me.p.der.aspdMs === derive(30, me.p.st, NO_GEAR).aspdMs, "หมดช้า → กลับเท่าเดิม");
  }
  {
    // พิษ
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay" });
    const m = addMob(room, O.x + 2, O.y, { hp: 100 });
    room.applyFx(m, { kind: "poison", src: "p1", durationMs: 3000, power: 30, by: "p1" }, NOW);
    const from = me.log.length;
    room.tickStatuses(NOW + 999); ok(m.hp === 100, "ยังไม่ถึงรอบแรก");
    room.tickStatuses(NOW + 1000); ok(m.hp === 70, "รอบแรก −30");
    const h = me.log.slice(from).filter((x) => x.t === "hit" && x.dst === m.id);
    ok(h.length === 1 && h[0].tick === true && h[0].dmg === 30 && h[0].crit === false && h[0].src === "p1", "ส่ง hit ชนิด tick (ไม่คริ) ระบุผู้ก่อ", J(h));
    room.tickStatuses(NOW + 2000); room.tickStatuses(NOW + 3000);
    ok(m.hp === 10 && m.fx.length === 0, "ครบ 3 รอบ −90 แล้วหมดอายุพอดี");
    room.tickStatuses(NOW + 3001);
    ok(m.fx.length === 0 && m.hp === 10, "หมดเวลาแล้วไม่เพิ่มดาเมจ");
    // ฆ่าด้วยพิษ → ผู้ก่อได้เครดิต
    const k = addMob(room, O.x - 2, O.y, { hp: 20 });
    const exp0 = me.p.exp, f2 = me.log.length;
    room.applyFx(k, { kind: "poison", src: "p1", durationMs: 3000, power: 25, by: "p1" }, NOW);
    room.tickStatuses(NOW + 1000);
    ok(k.alive === false && me.log.slice(f2).some((x) => x.t === "die" && x.id === k.id) && me.log.slice(f2).some((x) => x.t === "exp"), "พิษฆ่ามอน → ผู้ก่อได้ EXP/ของ (มอนตาย)", me.log.slice(f2).map((x) => x.t));
    ok(!room.fxActive.has(k) && k.fx.length === 0, "มอนตาย → ล้างสถานะ ไม่ติดตามต่อ");
    // พิษผู้เล่น: ไม่ฆ่า
    const v = addPlayer(room, "p2", { ...O, cls: "muay", hp: 30 });
    room.applyFx(v.p, { kind: "poison", src: "m", durationMs: 5000, power: 1000, by: "m" }, NOW);
    room.tickStatuses(NOW + 1000); room.tickStatuses(NOW + 2000);
    ok(v.p.hp === 1 && v.p.dead === false, "พิษไม่ทำให้ผู้เล่นเลือดต่ำกว่า 1 · ไม่สลบ", v.p.hp);
    // เจ้าของพิษออกจากห้อง → มอนตายเฉย ๆ ไม่ล้ม
    const k2 = addMob(room, O.x, O.y + 3, { hp: 10 });
    room.applyFx(k2, { kind: "poison", src: "gone", durationMs: 3000, power: 50, by: "gone" }, NOW);
    let threw = false; try { room.tickStatuses(NOW + 1000); } catch { threw = true; }
    ok(!threw && k2.alive === false, "ผู้ก่อไม่อยู่แล้ว → มอนตายเฉย ๆ ไม่มีรางวัล ไม่ล้ม");
  }

  // ====================================================================================================
  group("มึนผู้เล่น: ขยับ/ตี/ใช้สกิล/เก็บของ/แดช/auto ไม่ได้ · ใช้ยาได้ · หมดแล้วกลับมาทำได้");
  {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { muay_v1_a1: 3, muay_v1_b1: 3 } });
    const m = addMob(room, O.x + 1, O.y);
    room.applyFx(me.p, { kind: "stun", src: "m", durationMs: 300 }, Date.now());
    const sp0 = me.p.sp;
    await me.send({ t: "move", x: O.x + 2, y: O.y });
    await me.send({ t: "attack", target: m.id });
    await me.send({ t: "skill", id: "muay_v1_a1", target: m.id });
    await me.send({ t: "skill", id: "muay_v1_b1", target: "" });
    await me.send({ t: "skill", id: "flurry", target: m.id });
    await me.send({ t: "dash", dx: 1, dy: 0 });
    await me.send({ t: "auto", on: true });
    ok(me.p.path.length === 0 && me.p.target === null && me.p.skill === null && me.p.auto === false && me.p.dash === null && me.p.sp === sp0, "มึน: ทุกคำสั่งถูกทิ้ง ไม่หัก SP ไม่ตั้งเป้า", { target: me.p.target, skill: me.p.skill, sp: me.p.sp });
    ok(me.p.fx.filter((s: R) => s.kind === "muay_v1_b1").length === 0, "มึน: ใช้บัฟไม่ได้");
    me.p.target = m.id; me.p.nextAttackAt = 0; m.hp = m.maxHp;
    room.updatePlayer(me.p, Date.now());
    ok(m.hp === m.maxHp, "มึน: auto/ตีเป้าหมายเดิมก็ไม่ออก (updatePlayer หยุด)");
    ok(room.castLearned(me.p, m, D("muay_v1_a1"), 3, Date.now()) === false && me.p.sp === sp0, "มึน: เรียก castLearned ตรง ๆ ก็ไม่ผ่าน");
    await sleep(320);
    await me.send({ t: "skill", id: "muay_v1_b1", target: "" });
    ok(me.p.fx.some((s: R) => s.kind === "muay_v1_b1"), "พ้นมึนแล้วใช้สกิลได้");
    await me.send({ t: "move", x: O.x + 2, y: O.y + 2 });
    ok(me.p.path.length > 0, "พ้นมึนแล้วเดินได้");
  }
  {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay" });
    me.p.path = [{ x: O.x + 1, y: O.y }]; me.p.pickup = "g1"; me.p.talk = "n"; me.p.skill = "flurry";
    room.applyFx(me.p, { kind: "stun", src: "m", durationMs: 1000 }, Date.now());
    ok(me.p.path.length === 0 && me.p.pickup === null && me.p.talk === null && me.p.skill === null, "ติดมึน → หยุดเดิน/ยกเลิกเก็บของ/คุย/สกิลที่รอ");
    me.p.hp = 10; me.p.inv.set("potion_red", 3); me.p.nextPotionAt = 0;
    await me.send({ t: "use", item: "potion_red" });
    ok(me.p.hp > 10 && me.p.inv.get("potion_red") === 2, "มึนอยู่ก็กินยาได้ (ไม่บล็อกการใช้ไอเทม)", me.p.hp);
  }

  // ====================================================================================================
  group("กันโกง: client ส่งสกิล/สถานะปลอม · ใช้ SP/คูลดาวน์ซ้ำ · ผิดสาย · ยังไม่เรียน");
  {
    const room = makeRoom(), O = openSpot(room);
    const me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { muay_v1_a1: 2, muay_v1_b1: 1, muay_v1_p1: 3 } });
    const m = addMob(room, O.x + 1, O.y);
    const sp0 = me.p.sp;
    for (const id of ["gunner_v1_a1", "hermit_v1_a2", "dual_v1_b1", "muay_v1_a2", "muay_v1_a3", "nope", "constructor", "__proto__", "toString", "", 5, null, { x: 1 }]) await me.send({ t: "skill", id, target: m.id });
    ok(me.p.sp === sp0 && me.p.skill === null && me.p.target === null && !me.log.some((x) => x.t === "cast"), "ไม่ได้เรียน / ผิดสาย / id ปลอม → ไม่ทำอะไร ไม่หัก SP", { sp: me.p.sp, skill: me.p.skill });
    for (const bad of [{ t: "skill", id: "muay_v1_p1", target: m.id }]) await me.send(bad);
    ok(me.p.sp === sp0 && me.p.skill === null, "สกิลพาสซีฟสั่งใช้ไม่ได้");
    // ฟิลด์ที่ client แถมมา (ระดับ/ตัวปรับ/สถานะ/ดาเมจ) ต้องถูกเมิน
    await me.send({ t: "skill", id: "muay_v1_b1", target: "", level: 5, lv: 5, mods: { atkPct: 999 }, status: [{ kind: "stun" }], dmg: 99999, durationMs: 999999 });
    const st = me.p.fx.find((s: R) => s.kind === "muay_v1_b1");
    ok(!!st && J(st.mods) === J({ atkPct: 6, defPct: 4 }) && st.until - Date.now() <= 15_000 && st.until - Date.now() > 14_000, "ระดับ/ค่า/ระยะเวลาใช้ของ server (Lv1: +6/+4 นาน 15 วิ) ไม่เชื่อค่าที่ client แนบ", J(st));
    // ใช้ซ้ำทันที (คูลดาวน์) และ SP ไม่พอ
    const spAfter = me.p.sp, cnt = me.log.filter((x) => x.t === "cast").length;
    for (let i = 0; i < 5; i++) await me.send({ t: "skill", id: "muay_v1_b1", target: "" });
    ok(me.p.sp === spAfter && me.log.filter((x) => x.t === "cast").length === cnt, "กดซ้ำระหว่างคูลดาวน์ → ไม่ใช้ ไม่หัก SP");
    me.p.skillReady = {}; me.p.sp = 5;
    await me.send({ t: "skill", id: "muay_v1_b1", target: "" });
    ok(me.p.sp === 5 && me.log.filter((x) => x.t === "cast").length === cnt, "SP ไม่พอ → ไม่ใช้");
    me.p.sp = me.p.maxSp;
    // เป้าหมายปลอม
    const dead = addMob(room, O.x + 2, O.y); dead.alive = false;
    const other = addPlayer(room, "p2", { ...O });
    for (const target of ["tm-none", dead.id, other.p.id, "", 7, null, undefined, "constructor", "__proto__"]) await me.send({ t: "skill", id: "muay_v1_a1", target });
    ok(me.p.sp === me.p.maxSp && (me.p.target === null || (room.mobs.get(me.p.target)?.alive === true)), "เป้าหมายไม่มี/ตายแล้ว/เป็นผู้เล่น/ค่าแปลก → ไม่ใช้สกิลทันที (ถ้าเล็งต่อ ต้องเป็นมอนที่มีชีวิตจริงที่ server เลือกเอง)");
    // เป้าหมายถูกต้อง: เข้าคิว แล้วใช้เมื่อ updatePlayer
    await me.send({ t: "skill", id: "muay_v1_a1", target: m.id });
    ok(me.p.skill === "muay_v1_a1" && me.p.target === m.id, "เป้าถูกต้อง → เข้าคิว");
    const hp0 = m.hp; fixed(me.p); me.p.nextAttackAt = 0;
    const t0 = Date.now();
    await withRandom(() => room.updatePlayer(me.p, t0));
    await withRandom(() => room.tickWindups(t0 + 2000));   // หมัดตรง = หมัดรัวชิ่ง: หมัดทยอยลงตามคิว
    ok(m.hp < hp0 && me.p.skill === null && me.p.skillReady.muay_v1_a1 > Date.now(), "updatePlayer ใช้สกิลที่เข้าคิว: ดาเมจออก ตั้งคูลดาวน์");
    // เข้าคิวไว้แล้วไปเรียกตอนที่คูลดาวน์ยังอยู่ (ตั้งสองครั้ง) → ใช้ได้ครั้งเดียว
    const spBefore = me.p.sp;
    me.p.skill = "muay_v1_a1"; me.p.nextAttackAt = 0;
    await withRandom(() => room.updatePlayer(me.p, Date.now()));
    ok(me.p.sp === spBefore, "คิวสกิลที่คูลดาวน์ยังไม่หมด → ไม่หัก SP (ตีธรรมดาแทน)");
    // ผู้เล่นสลบใช้ไม่ได้
    me.p.dead = true; me.p.skillReady = {}; me.p.sp = me.p.maxSp;
    await me.send({ t: "skill", id: "muay_v1_b1", target: "" });
    ok(me.p.sp === me.p.maxSp && room.castLearned(me.p, null, D("muay_v1_b1"), 1, Date.now()) === false, "สลบอยู่ ใช้สกิลไม่ได้");
    me.p.dead = false;
    // skills.json ปิด implemented → ใช้ไม่ได้
    D("muay_v1_b1").implemented = false;
    me.p.skillReady = {};
    await me.send({ t: "skill", id: "muay_v1_b1", target: "" });
    ok(me.p.sp === me.p.maxSp, "สกิลที่ implemented:false → ไม่ออกฤทธิ์ แม้เรียนไว้");
    D("muay_v1_b1").implemented = true;
    // ระดับที่เรียนเกินสูงสุด (ข้อมูลเสีย) ถูกบีบ
    me.p.skl.levels.muay_v1_b1 = 99; me.p.skillReady = {}; me.p.sp = me.p.maxSp; me.p.fx.length = 0;
    await me.send({ t: "skill", id: "muay_v1_b1", target: "" });
    ok(me.p.fx.some((s: R) => s.mods.atkPct === 14), "ระดับเกินสูงสุดถูกบีบที่ Lv5");
  }
  {
    // สายผิดกับสวิตช์อาชีพ: ผู้เล่นที่ไม่มีอาชีพใช้ไม่ได้เมื่อระบบอาชีพเปิด
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: null, levels: { muay_v1_b1: 3 } });
    await me.send({ t: "skill", id: "muay_v1_b1", target: "" });
    ok(CLASS_ACTIVE ? me.p.fx.length === 0 : me.p.fx.length === 1, CLASS_ACTIVE ? "ยังไม่มีอาชีพ → ใช้สกิลสายไม่ได้" : "ระบบอาชีพปิด → ทุกคนเป็นสายมวย");
    const noSkl = addPlayer(room, "p2", { ...O, cls: "muay" });
    await noSkl.send({ t: "skill", id: "muay_v1_b1", target: "" });
    ok(noSkl.p.fx.length === 0, "ยังโหลดสกิลไม่เสร็จ/สวิตช์สกิลปิด (ไม่มี skl) → ใช้ไม่ได้");
  }

  // ====================================================================================================
  group("ตาย / ออกเกม / เปลี่ยนแมพ: ล้างสถานะ · วง · ไม่ค้างใน tick");
  {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { muay_v1_b1: 5 } });
    const base = { ...me.p.der };
    room.castLearned(me.p, null, D("muay_v1_b1"), 5, NOW);
    room.applyFx(me.p, { kind: "slow", src: "m", durationMs: 9000, power: 30 }, NOW);
    ok(me.p.fx.length === 2 && room.fxActive.has(me.p), "มีบัฟ + ช้า");
    const from = me.log.length;
    room.knockOut(me.p, "ทดสอบ", NOW);
    ok(me.p.fx.length === 0 && !room.fxActive.has(me.p) && me.p.moveMs === 150, "ตาย → ล้างสถานะทั้งหมด คืนความเร็ว");
    ok(J(me.p.der) === J(base), "ตาย → ค่าพลังกลับเท่าเดิม");
    ok(me.log.slice(from).some((x) => x.t === "fx" && x.id === "p1" && x.list.length === 0), "ตาย → ส่ง fx ว่าง");
    room.revivePlayer(me.p, NOW);
    ok(me.p.fx.length === 0, "ฟื้นแล้วสะอาด");
    // มอนตาย/เกิดใหม่
    const m = addMob(room, O.x + 1, O.y, { hp: 10 });
    room.applyFx(m, { kind: "slow", src: "p1", durationMs: 9000, power: 30 }, NOW);
    room.killMob(m, me.p, NOW);
    ok(m.fx.length === 0 && m.moveMs === MOBS[m.type].moveMs && !room.fxActive.has(m), "มอนตาย → ล้างสถานะ/ความเร็ว");
    ok(room.applyFx(m, { kind: "poison", src: "p1", durationMs: 1000, power: 5 }, NOW) === "ignored", "ใส่สถานะให้มอนที่ตายแล้วไม่ได้");
    ok(room.applyFx(me.p, { kind: "slow", src: "m", durationMs: 1000, power: 5 }, NOW) === "added" && (room.knockOut(me.p, "x", NOW), room.applyFx(me.p, { kind: "slow", src: "m", durationMs: 1000, power: 5 }, NOW) === "ignored"), "ผู้เล่นสลบอยู่ ใส่สถานะไม่ได้");
    // ออกจากห้อง
    const leaver = addPlayer(room, "p3", { ...O, cls: "muay", levels: { muay_v1_b1: 1 } });
    room.castLearned(leaver.p, null, D("muay_v1_b1"), 1, Date.now());
    room.players.delete("p3");
    room.tickStatuses(NOW);
    ok(!room.fxActive.has(leaver.p) && leaver.p.fx.length === 0, "ผู้เล่นออกจากห้อง → ไม่ค้างใน tick");
    // วงของเจ้าของที่ออก
    const h = addPlayer(room, "p4", { ...O, cls: "mage", levels: { hermit_v1_a3: 1 } });
    const tg = addMob(room, O.x + 1, O.y); fixed(h.p);
    // มณฑลแสงไม่ทิ้งวงที่พื้นแล้ว (SKILL_BURST) · กลไกวงยังใช้กับสกิลอื่นในอนาคต → ใส่วงตรง ๆ เพื่อเทสต์การล้างวง
    const mkZone = (owner: string) => room.zones.push({ owner, skill: "hermit_v1_a3", x: tg.x, y: tg.y, r: 2, max: 5, pct: 45, magic: true, nextAt: NOW + 500, left: 6 });
    mkZone("p4");
    ok(room.zones.length === 1, "วางวงแล้ว");
    room.players.delete("p4");
    await withRandom(() => room.tickZones(NOW + 1000));
    ok(room.zones.length === 0 && tg.hp === tg.maxHp, "เจ้าของวงออก → วงหาย ไม่ตีต่อ");
    const h2 = addPlayer(room, "p5", { ...O, cls: "mage", levels: { hermit_v1_a3: 1 } });
    fixed(h2.p); mkZone("p5");
    h2.p.dead = true;
    await withRandom(() => room.tickZones(NOW + 1000));
    ok(room.zones.length === 0, "เจ้าของวงสลบ → วงหาย");
    // ห้องว่าง: ล้างสถานะมอน/วงที่ค้าง (กลับมาแล้วพิษเก่าไม่ตกทีเดียว)
    const stuck = addMob(room, O.x + 2, O.y + 2, { hp: 500 });
    room.applyFx(stuck, { kind: "poison", src: "p4", durationMs: 9000, power: 99, by: "p4" }, NOW);
    room.applyFx(stuck, { kind: "slow", src: "p4", durationMs: 9000, power: 50 }, NOW);
    room.zones.push({ owner: "p4", skill: "hermit_v1_a3", x: 1, y: 1, r: 2, max: 5, pct: 45, magic: true, nextAt: NOW, left: 5 });
    room.players.clear(); room.stopLoop();
    ok(stuck.fx.length === 0 && stuck.moveMs === MOBS[stuck.type].moveMs && room.zones.length === 0 && room.fxActive.size === 0, "ห้องว่าง (ผู้เล่นคนสุดท้ายออก) → ล้างสถานะมอน/วง/รายการติดตาม");
    room.tickStatuses(NOW + 5000);
    ok(stuck.hp === 500, "กลับมาแล้วพิษเก่าไม่ตกลงมา");
  }

  // ====================================================================================================
  group("ไม่กระทบสกิลเริ่มต้น/ตีธรรมดา (สวิตช์เปิด แต่ไม่มีสถานะ): ตัวเลขเท่าเดิม");
  {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: null });
    const m = addMob(room, O.x + 1, O.y);
    me.p.der = { ...me.p.der, atk: 100, hit: 999, crit: 30, aspdMs: 1000 }; me.p.sp = 100; me.p.maxSp = 100;
    const lcg = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    // เควสประจำวัน (dailyCount "skill" ใน castSkill) สุ่มเควสของวันครั้งแรกด้วย Math.random → สุ่มให้ก่อนแพตช์ ลำดับสุ่มของการตีจะได้เทียบกับสูตรเดิมตรง ๆ
    (room as R).ensureDaily(me.p, NOW, true);
    const real = Math.random; Math.random = lcg(7);
    me.p.skill = "flurry"; room.castSkill(me.p, m, NOW);
    Math.random = real;
    const rng = lcg(7), def = MOBS.mud_crab;
    const expect = Array.from({ length: 4 }, () => physicalAttack({ atk: 60, hit: 999, crit: 30, noMiss: true, elemMul: 1 }, { flee: def.flee ?? 0, defPct: def.defPct ?? 0, defBonus: def.defBonus ?? 0 }, rng));
    const hit = me.log.find((x) => x.t === "skill_hit");
    ok(!!hit && J(hit.hits.map((h: R) => ({ dmg: h.dmg, crit: h.crit, miss: h.miss }))) === J(expect), "หมัดรัวเท่าเดิมทุกลูก", { got: J(hit?.hits), expect: J(expect) });
    ok(!me.log.some((x) => x.t === "cast" || x.t === "fx"), "ไม่มี cast/fx");
    ok(!("fx" in room.view(me.p)) && !("fx" in room.view(m)), "view() ไม่มี fx เมื่อไม่มีสถานะ");
    const e = addMob(room, O.x + (RANGED_ACTIVE ? 1 : 2), O.y);
    const f0 = me.log.length;
    me.p.target = e.id; me.p.nextAttackAt = 0; me.p.der.aspdMs = 1000;
    await withRandom(() => room.attack(me.p, e, NOW));
    ok(me.log.slice(f0).filter((x) => x.t === "hit").length === 1 && e.maxHp - e.hp === me.log.slice(f0).find((x) => x.t === "hit")!.dmg, "ตีธรรมดายังทำงาน");
  }
  {
    // view ของ entity ที่มีสถานะ → ส่ง fx ให้คนที่เพิ่งเข้าเห็น
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { muay_v1_b1: 2 } });
    room.castLearned(me.p, null, D("muay_v1_b1"), 2, Date.now());
    const v = room.view(me.p);
    ok(Array.isArray(v.fx) && v.fx.length === 1 && v.fx[0].k === "muay_v1_b1" && v.fx[0].ms > 17_000 && v.fx[0].ms <= 18_000, "view() ส่ง fx ปัจจุบัน (เหลือกี่ ms)", J(v.fx));
    ok(room.snapshot().some((e: R) => e.id === "p1" && e.fx), "snapshot (welcome) มี fx");
  }
}

console.log(`\nผ่าน ${pass} ข้อ ไม่ผ่าน ${fail} ข้อ`);
process.exit(fail ? 1 : 0);
