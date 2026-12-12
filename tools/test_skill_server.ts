// เทสต์ระบบสกิลฝั่ง server (ขั้น B1): ข้อมูล skills.json, แต้ม, เรียน/รีเซ็ต (SQLite จริงในหน่วยความจำ + migration จริงทั้งชุด), regression สกิลเริ่มต้นเท่าเดิม
// รัน: node tools/run_test_skill_server.mjs  (รัน 2 รอบอัตโนมัติ: SKILL_SWITCH=off ใช้ค่าจริงในไฟล์ · SKILL_SWITCH=on แพตช์ SKILL_LEARN_ENABLED เป็น true เฉพาะในบันเดิลทดสอบ)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { MOBS, derive, newStats, physicalAttack } from "../shared/game";
import { getMap } from "../shared/map";
import { NO_GEAR } from "../shared/equipment";
import { MISS_LEVEL_GAP } from "../shared/constants";
import { SKILLS, SKILL_LIST } from "../shared/skills";
import { LEARNABLE } from "../shared/skillData";
import * as RULES from "../shared/skillRules";
import { learnStatements, resetStatements } from "../server/src/skillStore";
import { SKILL_LEARN_ENABLED, SKILL_RATE, SKILL_RESET_SAFE_MS, SKILL_TIERS, skillPointsTotal } from "../shared/skillConfig";
import { effectText, valueAt } from "../client/src/ui/skillWindowModel";
import { MOCK_SKILLS } from "../client/src/ui/skillWindowPreviewData";
import * as MODEL from "../client/src/ui/skillWindowModel";

const ON = process.env.SKILL_SWITCH === "on";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v as object).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v;
const eq = (a: unknown, b: unknown) => J(canon(a)) === J(canon(b));   // เทียบแบบไม่สนลำดับคีย์
const settle = () => new Promise<void>((r) => setTimeout(r, 5));

// ---------- SQLite จริง ห่อให้หน้าตาเหมือน D1 ----------
const D1_MAX_VARS = 100;
type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> };
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const state = { failNextBatch: false, prepares: 0, maxStmtVars: 0 };
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => { if (v.length > D1_MAX_VARS) throw new Error(`D1_ERROR: too many SQL variables (${v.length} > ${D1_MAX_VARS})`); state.maxStmtVars = Math.max(state.maxStmtVars, v.length); return mk(sql, v.map((x) => (x === undefined ? null : x))); },
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1 = {
    prepare: (sql: string) => { state.prepares++; return mk(sql); },
    batch: async (stmts: S[]) => {
      db.exec("BEGIN");
      try {
        for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[]));
        if (state.failNextBatch) { state.failNextBatch = false; throw new Error("จำลองบันทึกล้มกลางทาง"); }
        db.exec("COMMIT");
      } catch (e) { db.exec("ROLLBACK"); throw e; }
    },
  };
  const q = <T,>(sql: string, ...p: unknown[]) => db.prepare(sql).all(...(p as never[])) as T[];
  return { db, d1, state, q };
}

function seedChar(db: DatabaseSync, uid: string, level: number, money: number) {
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, money) VALUES (?, ?, ?, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 1, 1, ?)").run(uid, `ตัว-${uid}`, level, money);
}

/** ห้อง + ผู้เล่น 1 คน (ไม่ผ่าน fetch/WebSocketPair) — เหมือน harness ของเทสต์เดิม */
async function setup(o: { level?: number; money?: number; uid?: string; db?: ReturnType<typeof makeDb>; welcome?: boolean } = {}) {
  const m = o.db ?? makeDb(); const uid = o.uid ?? "u1";
  const level = o.level ?? 12, money = o.money ?? 100_000;
  if (!o.db) seedChar(m.db, uid, level, money);
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: m.d1 } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  room.spawnMobs();
  const log: Record<string, any>[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
  const st = newStats(), der = derive(level, st, NO_GEAR);
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: uid, x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level, dead: false,
    ws, der, st: { ...st }, points: 0, gear: NO_GEAR, money, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), coat: null,
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", dashEndAt: 0, saved: { x: 1 },
  };
  room.players.set(p.id, p);
  const errors: unknown[] = [];
  const send = async (msg: unknown) => { try { await room.webSocketMessage(ws, J(msg)); } catch (e) { errors.push(e); } await settle(); };
  const last = (t: string) => log.filter((x) => x.t === t).pop();
  const all = (t: string) => log.filter((x) => x.t === t);
  if (o.welcome !== false) { await room.skillWelcome(p); await settle(); }
  return { ...m, room, p, log, send, last, all, errors, uid };
}
const learn = (reqId: string, ...changes: [string, number][]) => ({ t: "skill_learn", reqId, changes: changes.map(([skill, to]) => ({ skill, to })) });
const origErr = console.error; console.error = (...a: unknown[]) => { if (String(a[0]).includes("failed")) return; origErr(...a); };

// ======================================================================================================
// A) ไม่ขึ้นกับสวิตช์: ข้อมูล / สูตรล้วน / regression สกิลเริ่มต้น
// ======================================================================================================
group("ค่าเริ่มต้นของสวิตช์ในไฟล์จริง = ปิด (ผู้ใช้เปิดเองตอนทดสอบ)");
{
  const src = readFileSync("shared/skillConfig.ts", "utf8");
  ok(/export const SKILL_LEARN_ENABLED = true;/.test(src), "shared/skillConfig.ts: SKILL_LEARN_ENABLED = true (release/round2 เปิดให้เพื่อนทดสอบ · รอบ off แพตช์เป็น false ในบันเดิล)");
  ok(SKILL_LEARN_ENABLED === ON, `บันเดิลรอบนี้ (SKILL_SWITCH=${ON ? "on" : "off"}) ค่า = ${ON}`, SKILL_LEARN_ENABLED);
}

group("regression: สกิลเริ่มต้น flurry/golden_fist ตัวเลขเท่าเดิมทุกค่า (ค่าอ้างอิงคัดลอกจาก shared/skills.ts ก่อนย้ายเข้า JSON)");
{
  const GOLDEN = {
    flurry: { id: "flurry", name: "หมัดรัว", key: "1", sp: 6, cooldownMs: 3000, hits: 4, power: 0.6, fx: "flurry" },
    golden_fist: { id: "golden_fist", name: "หมัดทอง", key: "2", sp: 12, cooldownMs: 6000, hits: 1, power: 2.5, fx: "golden-fist" },
  };
  ok(eq(SKILLS, GOLDEN), "SKILLS เท่าเดิมทุกฟิลด์ (ไม่มีฟิลด์เกิน/ขาด)", J(SKILLS));
  ok(eq(Object.keys(SKILLS), ["flurry", "golden_fist"]) && SKILL_LIST.length === 2, "สกิลเริ่มต้นมี 2 ตัว ลำดับเดิม");
  ok(SKILL_LIST[0].key === "1" && SKILL_LIST[1].key === "2" && SKILL_LIST.every((s) => s.element === undefined), "ปุ่ม 1 = หมัดรัว · 2 = หมัดทอง · ไม่มีธาตุ");
  ok(!("muay_v1_a1" in SKILLS) && !("muay_v1_b1" in SKILLS), "สกิลที่ต้องเรียน (implemented:false) ไม่อยู่ใน SKILLS → castSkill/ข้อความ skill ใช้ไม่ได้");
  const raw = JSON.parse(readFileSync("shared/data/skills.json", "utf8"));
  ok(raw.starters.length === 2 && raw.starters.every((s: any) => s.starter === true && s.implemented === true && s.class === "all"), "JSON: starters 2 ตัว starter:true implemented:true class:all");
  ok(raw.learnable.length === 29 && raw.learnable.every((s: any) => typeof s.implemented === "boolean" && ["muay", "gun", "mage", "twinblade"].includes(s.class) && !s.starter), "JSON: learnable 29 ตัว (4 สาย × 7 + พรปราบมารของพระ) มีธง implemented (B2: ตั้ง true เมื่อออกฤทธิ์ได้ — เทสต์ B2 ตรวจ) ไม่ใช่ starter และ class เป็น muay/gun/mage/twinblade");
  ok(["muay", "gun", "twinblade"].every((c) => raw.learnable.filter((s: any) => s.class === c).length === 7) && raw.learnable.filter((s: any) => s.class === "mage").length === 8, "สายละ 7 สกิล · พระ 8 (+พรปราบมาร)");
  ok(eq(raw.learnable.filter((s: any) => s.class === "muay").map((s: any) => s.id), ["a1", "a2", "a3", "p1", "p2", "p3", "b1"].map((x) => "muay_v1_" + x)), "สายมวย: ลำดับ a1 a2 a3 p1 p2 p3 b1 (id muay_v1_*)");
  ok(new Set(raw.learnable.map((s: any) => s.id)).size === 29 && raw.learnable.every((s: any) => /^(muay|gunner|hermit|dual)_v1_(a[123]|p[123]|b1)$/.test(s.id) || s.id === "hermit_v1_b2"), "id ไม่ซ้ำ ตามรูปแบบในตารางสกิล");
  ok(raw.learnable.every((s: any) => s.effects.every((e: any) => typeof e.stat === "string" && e.stat)), "ทุก effect มีฟิลด์ stat (B2/B3 อ่านไปใช้)");
  ok(eq(raw.learnable.filter((s: any) => s.class === "muay" && s.kind === "passive").map((s: any) => s.effects[0].stat), ["maxHpPct", "atkPct", "flee"]) && raw.learnable.find((s: any) => s.id === "muay_v1_b1").effects[0].stat === "atkPct", "stat ของติดตัว/บัฟสายมวยตรงตาราง");
  ok(raw.learnable.every((s: any) => s.effects.every((e: any) => !e.values || e.values.length === s.maxLevel)), "effects[].values มีครบตามระดับสูงสุด");
}

group("regression: castSkill / ข้อความ skill ของสกิลเริ่มต้น ผลเท่าเดิม (ดาเมจ SP คูลดาวน์)");
for (const gold of [{ id: "flurry", sp: 6, cd: 3000, hits: 4, power: 0.6 }, { id: "golden_fist", sp: 12, cd: 6000, hits: 1, power: 2.5 }]) {
  const t = await setup({ welcome: false });
  const mob = [...t.room.mobs.values()].find((x: any) => x.type === "mud_crab") as Record<string, any>;
  mob.hp = mob.maxHp = 1e9; mob.x = 6; mob.y = 5;
  t.p.der = { ...t.p.der, atk: 100, hit: 999, crit: 30, aspdMs: 1000 };
  t.p.sp = 100; t.p.maxSp = 100;
  const lcg = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const realRandom = Math.random;
  Math.random = lcg(7);
  const T = Date.now();
  t.p.skill = gold.id;
  t.room.castSkill(t.p, mob, T);
  Math.random = realRandom;
  const hit = t.last("skill_hit");
  const rng = lcg(7), def = MOBS.mud_crab;
  const expect = Array.from({ length: gold.hits }, () => physicalAttack(
    { atk: Math.max(1, Math.round(100 * gold.power)), hit: 999, crit: 30, noMiss: (def.level ?? 0) - t.p.level < MISS_LEVEL_GAP, elemMul: 1 },
    { flee: def.flee ?? 0, defPct: def.defPct ?? 0, defBonus: def.defBonus ?? 0 }, rng));
  ok(!!hit && hit.skill === gold.id && hit.hits.length === gold.hits, `${gold.id}: skill_hit ${gold.hits} ครั้ง`, J(hit));
  ok(hit && eq(hit.hits.map((h: any) => ({ dmg: h.dmg, crit: h.crit, miss: h.miss })), expect), `${gold.id}: ดาเมจ/คริ/พลาด ทุกลูกตรงสูตรเดิม ATK×power (ค่าอ้างอิงคิดจาก physicalAttack + ตัวเลขเดิม)`, J({ got: hit?.hits, expect }));
  ok(t.p.sp === 100 - gold.sp, `${gold.id}: หัก SP ${gold.sp}`, t.p.sp);
  ok(t.p.skillReady[gold.id] === T + gold.cd, `${gold.id}: คูลดาวน์ ${gold.cd} ms`, t.p.skillReady[gold.id]);
  ok(t.p.nextAttackAt === T + 1000 && t.p.skill === null, `${gold.id}: nextAttackAt = ASPD · เคลียร์ p.skill`);
  ok(mob.hp === 1e9 - hit.hits.reduce((a: number, h: any) => a + h.dmg, 0), `${gold.id}: HP มอนลดเท่าผลรวมดาเมจ`);
}
{
  // ข้อความ "skill" (รับคำสั่ง): ปฏิเสธเมื่อ SP ไม่พอ/คูลดาวน์/สกิลไม่มี · รับแล้วตั้ง p.skill + เป้าหมาย
  const t = await setup({ welcome: false });
  const mob = [...t.room.mobs.values()].find((x: any) => x.type === "mud_crab") as Record<string, any>;
  t.p.sp = 5;
  await t.send({ t: "skill", id: "flurry", target: mob.id });
  ok(t.p.skill === null, "SP 5 < 6: ปฏิเสธ (เหมือนเดิม)");
  t.p.sp = 6; t.p.skillReady = { flurry: Date.now() + 99999 };
  await t.send({ t: "skill", id: "flurry", target: mob.id });
  ok(t.p.skill === null, "คูลดาวน์ยังไม่หมด: ปฏิเสธ");
  t.p.skillReady = {};
  await t.send({ t: "skill", id: "muay_v1_a1", target: mob.id });
  ok(t.p.skill === null, "muay_v1_a1 (สกิลที่ต้องเรียน ยังไม่ออกฤทธิ์): ใช้ผ่านข้อความ skill ไม่ได้");
  await t.send({ t: "skill", id: "flurry", target: mob.id });
  ok(t.p.skill === "flurry" && t.p.target === mob.id, "SP พอ คูลดาวน์หมด: รับ ตั้ง p.skill และเป้าหมาย");
  t.p.skill = null; t.p.target = null; t.p.sp = 12;
  await t.send({ t: "skill", id: "golden_fist", target: mob.id });
  ok(t.p.skill === "golden_fist", "หมัดทอง SP 12 พอดี: รับ");
}

group("สูตรแต้ม: 1 แต้ม/เลเวล เริ่ม Lv.10");
{
  ok([1, 9].every((l) => skillPointsTotal(l) === 0), "Lv.1–9 = 0 แต้ม");
  ok(skillPointsTotal(10) === 1 && skillPointsTotal(11) === 2 && skillPointsTotal(12) === 3 && skillPointsTotal(44) === 35, "Lv.10=1 · 11=2 · 12=3 · 44=35");
  ok(skillPointsTotal(250) === 241 && skillPointsTotal(0) === 0 && skillPointsTotal(-5) === 0, "Lv.250 = 241 · ค่าติดลบ = 0");
  ok(RULES.skillResetCost(12, 1) === 100_000 && RULES.skillResetCost(1, 1) === 100_000 && RULES.skillResetCost(250, 5) === 100_000 && RULES.skillResetCost(0, 1) === 100_000, "ค่ารีเซ็ตสกิล = 100,000 เบี้ยทุกเลเวล (ผู้ใช้สั่ง 2026-10-17) · ครั้งที่ 2 ขึ้นไป");
  ok(RULES.skillResetCost(12) === 0 && RULES.skillResetCost(250, 0) === 0, "รีเซ็ตสกิลครั้งแรกฟรี (ผู้ใช้สั่ง 2026-10-23)");
  const pts = RULES.pointsOf(12, 2);
  ok(pts.total === 3 && pts.spent === 2 && pts.left === 1, "pointsOf: รวม 3 ใช้ 2 เหลือ 1");
  ok(RULES.pointsOf(10, 5).left === 0, "แต้มเหลือไม่ติดลบ");
  ok(RULES.spentOf({ muay_v1_a1: 2, muay_v1_p1: 1, zz: 9 }) === 3, "spentOf รวม costPerLevel × ระดับ (ไม่นับสกิลที่ไม่มี)");
  ok(SKILL_TIERS.length === 3 && SKILL_TIERS[1].reqLevel === 60 && SKILL_TIERS[2].reqLevel === 100, "ขั้น 1/60/100 (ผู้ใช้สั่ง)");
}

group("planLearn: ตรวจทุกเงื่อนไข ทั้งชุดหรือไม่เลย");
{
  const P = (level: number, levels: Record<string, number> = {}, spent = 0) => ({ level, levels, spent });
  const code = (r: ReturnType<typeof RULES.planLearn>) => (r.ok ? "OK" : r.code);
  ok(code(RULES.planLearn(P(12), [{ skill: "muay_v1_a1", to: 2 }])) === "OK", "ปกติ ผ่าน");
  const r = RULES.planLearn(P(12), [{ skill: "muay_v1_a1", to: 3 }]);
  ok(r.ok && r.cost === 3 && eq(r.writes, [{ skill: "muay_v1_a1", level: 3 }]) && r.levels.muay_v1_a1 === 3, "ข้ามหลายระดับ: คิดแต้มส่วนต่างจากระดับเดิมที่ server (0→3 = 3)");
  const r2 = RULES.planLearn(P(12, { muay_v1_a1: 2 }, 2), [{ skill: "muay_v1_a1", to: 3 }]);
  ok(r2.ok && r2.cost === 1, "ระดับเดิม 2 → 3 คิด 1 แต้ม (ไม่ใช่ 3)");
  ok(code(RULES.planLearn(P(9), [{ skill: "muay_v1_a1", to: 1 }])) === "LEVEL_TOO_LOW", "Lv.9 < reqLevel 10: LEVEL_TOO_LOW");
  ok(code(RULES.planLearn(P(14), [{ skill: "muay_v1_b1", to: 1 }])) === "LEVEL_TOO_LOW" && code(RULES.planLearn(P(15), [{ skill: "muay_v1_b1", to: 1 }])) === "OK", "b1 reqLevel 15: Lv.14 ไม่ได้ Lv.15 ได้");
  ok(code(RULES.planLearn(P(100), [{ skill: "muay_v1_a1", to: 6 }])) === "MAX_LEVEL", "เกินระดับสูงสุด 5");
  ok(code(RULES.planLearn(P(100), [{ skill: "muay_v1_a1", to: 5 }])) === "OK", "ระดับสูงสุด 5 พอดีผ่าน");
  ok(code(RULES.planLearn(P(12, { muay_v1_a1: 2 }, 2), [{ skill: "muay_v1_a1", to: 2 }])) === "NOT_INCREASING", "เท่าเดิม: NOT_INCREASING");
  ok(code(RULES.planLearn(P(12, { muay_v1_a1: 2 }, 2), [{ skill: "muay_v1_a1", to: 1 }])) === "NOT_INCREASING", "ลดระดับผ่านทางเรียนไม่ได้");
  ok(code(RULES.planLearn(P(12), [{ skill: "muay_v1_a1", to: 0 }])) === "NOT_INCREASING" && code(RULES.planLearn(P(12), [{ skill: "muay_v1_a1", to: -3 }])) === "NOT_INCREASING", "to = 0 หรือติดลบ: NOT_INCREASING");
  ok(code(RULES.planLearn(P(12, {}, 0), [{ skill: "muay_v1_a1", to: 4 }])) === "NOT_ENOUGH_POINTS", "Lv.12 มี 3 แต้ม ขอ 4: แต้มไม่พอ");
  ok(code(RULES.planLearn(P(12, { muay_v1_a1: 3 }, 3), [{ skill: "muay_v1_a2", to: 1 }])) === "NOT_ENOUGH_POINTS", "ใช้หมดแล้วขอเพิ่ม: แต้มไม่พอ");
  ok(code(RULES.planLearn(P(12), [{ skill: "zzz", to: 1 }])) === "UNKNOWN_SKILL", "สกิลไม่มีจริง");
  ok(code(RULES.planLearn(P(12), [{ skill: "flurry", to: 1 }])) === "UNKNOWN_SKILL", "สกิลเริ่มต้นเรียนไม่ได้ (ไม่อยู่ใน learnable)");
  { const d = LEARNABLE.find((x) => x.id === "muay_v1_a1")!, was = d.implemented; d.implemented = false;   // B2: ทุกสกิล implemented:true แล้ว จึงพลิกธงชั่วคราวเพื่อทดสอบด่าน
    ok(code(RULES.planLearn(P(12), [{ skill: "muay_v1_a1", to: 1 }], { allowUnimplemented: false })) === "NOT_IMPLEMENTED", "ไม่อนุญาต implemented:false → NOT_IMPLEMENTED");
    ok(code(RULES.planLearn(P(12), [{ skill: "muay_v1_a1", to: 1 }], { allowUnimplemented: true })) === "OK", "อนุญาต implemented:false เมื่อเปิดสวิตช์ทดสอบ");
    d.implemented = was; }
  ok(code(RULES.planLearn(P(12), [{ skill: "muay_v1_a1", to: 1 }], { allowUnimplemented: true })) === "OK", "อนุญาต → ผ่าน");
  // ทั้งชุดหรือไม่เลย: ตัวที่ 2 ผิด → ไม่ได้อะไรเลย
  ok(code(RULES.planLearn(P(12), [{ skill: "muay_v1_a1", to: 1 }, { skill: "muay_v1_b1", to: 1 }])) === "LEVEL_TOO_LOW", "ชุดที่มีรายการผิดหนึ่งรายการ: ปฏิเสธทั้งชุด");
  ok(code(RULES.planLearn(P(12), [{ skill: "muay_v1_a1", to: 2 }, { skill: "muay_v1_a2", to: 2 }])) === "NOT_ENOUGH_POINTS", "ราคารวมของทั้งชุดเกินแต้ม (2+2 > 3): ปฏิเสธทั้งชุด");
  ok(code(RULES.planLearn(P(12), [{ skill: "muay_v1_a1", to: 1 }, { skill: "muay_v1_a1", to: 2 }])) === "BAD_REQUEST", "สกิลซ้ำในชุด: BAD_REQUEST");
  for (const bad of [null, undefined, "x", 5, {}, [], [null], [1], [{}], [{ skill: 1, to: 1 }], [{ skill: "muay_v1_a1" }], [{ skill: "muay_v1_a1", to: "1" }], [{ skill: "muay_v1_a1", to: 1.5 }], [{ skill: "muay_v1_a1", to: NaN }], [{ skill: "muay_v1_a1", to: Infinity }]])
    ok(code(RULES.planLearn(P(12), bad)) === "BAD_REQUEST", `รูปแบบผิดไม่เชื่อ: ${J(bad) ?? "undefined"}`);
  ok(code(RULES.planLearn(P(250), Array.from({ length: LEARNABLE.length + 1 }, (_, i) => ({ skill: `a${i}`, to: 1 })))) === "BAD_REQUEST", "จำนวนรายการเกินจำนวนสกิล: BAD_REQUEST");
  const withFrom = RULES.planLearn(P(12), [{ skill: "muay_v1_a1", to: 2, from: 99 } as never]);
  ok(withFrom.ok && withFrom.cost === 2, "ฟิลด์ from ที่ client แถมมาถูกเมิน (คิดจากระดับใน server)");
  ok(!JSON.stringify(RULES.planLearn(P(12), [{ skill: "muay_v1_a1", to: 1 }])).includes("from"), "ผลแผนไม่มี from");
}

group("planReset");
{
  const R = (o: Partial<{ level: number; money: number; spent: number; busy: boolean; used: number }> = {}) => RULES.planReset({ level: 12, money: 100_000, spent: 2, busy: false, used: 1, ...o });
  const rr = R();
  ok(rr.ok && rr.cost === 100_000, "ปกติ: ราคา 100,000");
  ok(!R({ busy: true }).ok && (R({ busy: true }) as any).code === "IN_COMBAT", "กำลังต่อสู้: IN_COMBAT");
  ok((R({ spent: 0 }) as any).code === "NOTHING_TO_RESET", "ยังไม่ได้เรียน: NOTHING_TO_RESET");
  ok((R({ money: 99_999 }) as any).code === "NOT_ENOUGH_MONEY" && R({ money: 100_000 }).ok, "เบี้ย 99,999 ไม่พอ · 100,000 พอดีผ่าน");
  ok((R({ busy: true, spent: 0 }) as any).code === "IN_COMBAT", "ลำดับตรวจ: ต่อสู้ก่อน");
  { const f = R({ used: 0, money: 0 }); ok(f.ok && f.cost === 0, "ครั้งแรก (used 0): ฟรี เบี้ย 0 ก็รีเซ็ตได้", f); }
}

group("ข้อมูลสกิล ↔ หน้าต่างสกิล (สูตร valueAt เดียวกัน · ตารางสกิล v1)");
{
  // ภายหลังเปิดชุด V2 (MUAY/GUN/HERMIT_V2_ENABLED), สกิลสาย (CLASS_PATH_ENABLED) และหมอผี (skills_shaman.json) → LEARNABLE โตเกินตาราง V1
  // จึงตรวจเฉพาะตาราง V1 ของ 4 อาชีพเดิม (id `<สาย>_v1_*`) · ส่วนที่เพิ่มต้องเป็นสายเดียวกันและต่อท้าย V1
  const isV1 = (id: string) => /^(muay|gunner|hermit|dual)_v1_/.test(id);
  const wire = RULES.wireFor("muay").filter((w) => isV1(w.id));
  ok(RULES.wireAll().filter((w) => isV1(w.id)).length === 29 && wire.length === 7 && eq(wire.map((w) => w.id), ["a1", "a2", "a3", "p1", "p2", "p3", "b1"].map((x) => "muay_v1_" + x)) && eq(RULES.wireFor("muay").slice(0, 7), wire), "wireAll (ตาราง V1) 29 ตัว · wireFor(muay) ขึ้นต้นด้วย V1 7 ตัวเรียง a1 a2 a3 p1 p2 p3 b1");
  for (const w of RULES.wireAll()) {
    const d = LEARNABLE.find((x) => x.id === w.id)!;
    const same = w.cls === d.class && w.slot === d.slot && w.name === d.name && w.maxLevel === d.maxLevel && w.reqLevel === d.reqLevel && w.sp === d.sp && w.cooldownSec === d.cooldownSec && w.iconId === d.iconId
      && eq(w.effects.map((e) => e.values ?? null), d.effects.map((e) => e.values ?? null)) && w.range === d.range && w.hits === d.hits;
    if (!same) ok(false, `${w.id}: ข้อความ wire ตรงข้อมูล`, J(w));
  }
  const a1 = wire[0], p1 = wire[3];
  ok(valueAt(a1.effects[0], 3) === 380 && valueAt(a1.effects[0], 5) === 430 && valueAt(a1.effects[0], 1) === 330, "ดาเมจหมัดตรงระดับ 1/3/5 = 330/380/430 (ตามตาราง หลังปรับสมดุล)");
  ok(effectText(a1.effects[0], 0) === "—" && effectText(p1.effects[0], 2) === "+8%", "ข้อความค่า: ระดับ 0 = '—' · กายเหล็กระดับ 2 = '+8%' (ตาราง 4/8/12/16/20)");
  const g3 = RULES.wireFor("gun").find((w) => w.id === "gunner_v1_a3")!;
  // ตาราง skills.json ปัจจุบัน values [27,29,32,35,38] × GUN_DMG_MUL 0.85 (shared/skillBalance.ts ผู้ใช้สั่ง 2026-10-22) = [23,25,27,30,32] ไม่ใช่เส้นตรง base+perLevel
  ok(eq([1, 2, 3, 4, 5].map((l) => valueAt(g3.effects[0], l)), [23, 25, 27, 30, 32]), "พายุกระสุน: ใช้ values ต่อระดับ (ไม่ใช่เส้นตรง) ตามตาราง × ตัวปรับปืน 0.85");
  ok(eq(RULES.wireFor("mage").filter((w) => isV1(w.id)).length, 8) && RULES.wireFor("mage").every((w) => w.cls === "mage") && eq(RULES.wireFor("twinblade").filter((w) => isV1(w.id)).length, 7) && RULES.wireFor("twinblade").every((w) => w.cls === "twinblade"), "wireFor แต่ละสายมีเฉพาะสกิลสายนั้น (V1 ฤๅษี 8 · ดาบคู่ 7)");
  ok(RULES.wireFor(null).length === 0 && RULES.wireFor("wizard").length === 0, "ไม่มีอาชีพ/อาชีพที่ไม่มี = ไม่ส่งสกิลสาย");
  // หน้าต่างรับข้อมูลจากข้อความ server แล้วคิดแต้มตรงกับ server
  const levels = { muay_v1_a1: 2, muay_v1_p1: 1 };
  const snap = { className: "นักมวยไทย", level: 12, totalPoints: skillPointsTotal(12), saved: levels };
  const st = MODEL.newState(snap);
  ok(MODEL.pointsLeft(wire, st) === RULES.pointsOf(12, RULES.spentOf(levels)).left && MODEL.pointsLeft(wire, st) === 0, "โมเดลหน้าต่างคิดแต้มเหลือ = ที่ server คิด (Lv.12 ใช้ 3 เหลือ 0)");
  const st2 = MODEL.add(wire, MODEL.newState({ ...snap, saved: { muay_v1_a1: 2 } }), "muay_v1_a2");
  const ch = MODEL.changesOf(wire, st2);
  ok(eq(ch, [{ id: "muay_v1_a2", from: 0, to: 1 }]), "changesOf ให้ {id,from,to} → main.ts แปลงเป็น {skill,to} ตัด from ทิ้ง");
}

group("migration 0017: เพิ่มอย่างเดียว ข้อมูลเดิมไม่เปลี่ยน");
{
  const { db, q } = makeDb(); seedChar(db, "old", 30, 777);
  ok(q<any>("SELECT skill_points_spent AS s FROM characters WHERE user_id='old'")[0].s === 0, "ตัวละครเดิม skill_points_spent = 0");
  ok(q<any>("SELECT COUNT(*) AS n FROM character_skills")[0].n === 0, "ตาราง character_skills ว่าง");
  ok(q<any>("SELECT money AS m FROM characters WHERE user_id='old'")[0].m === 777, "ข้อมูลเดิม (เงิน) ไม่เปลี่ยน");
  db.prepare("INSERT INTO character_skills VALUES ('old','muay_v1_a1',2)").run();
  let dup = false; try { db.prepare("INSERT INTO character_skills VALUES ('old','muay_v1_a1',3)").run(); } catch { dup = true; }
  ok(dup, "PRIMARY KEY (user_id, skill_id) กันแถวซ้ำ");
  let bad = false; try { db.prepare("INSERT INTO character_skills VALUES ('old','muay_v1_a2',0)").run(); } catch { bad = true; }
  ok(bad, "ระดับ 0 เก็บไม่ได้ (CHECK ≥ 1)");
}

group("คำสั่ง D1: ไม่เกิน 100 ตัวแปรต่อคำสั่ง");
{
  const { d1, state } = makeDb();
  // ตาราง V1 สายมวย 7 สกิล (ชุด V2/สกิลสายเปิดภายหลัง ทำให้ class muay มี 42 สกิล → ตรวจเฉพาะชุด V1 ตามเจตนาเดิม)
  const all = LEARNABLE.filter((d) => d.class === "muay" && d.id.startsWith("muay_v1_")).map((d) => ({ skill: d.id, level: d.maxLevel }));
  const st = learnStatements(d1 as never, "u", all, 35) as unknown as S[];
  ok(st.length === 8 && st.every((s) => s.params.length <= 3), "เรียนทุกสกิล: 8 คำสั่ง แต่ละคำสั่งผูก ≤ 3 ตัวแปร", st.map((s) => s.params.length).join(","));
  const rs = resetStatements(d1 as never, "u", 5) as unknown as S[];
  ok(rs.length === 2 && rs.every((s) => s.params.length <= 3), "รีเซ็ต: 2 คำสั่ง ≤ 3 ตัวแปร");
  ok(state.maxStmtVars <= 3, "ตัวจำลองไม่เคยเห็นคำสั่งผูกเกิน 3 ตัว");
  let threw = false; try { d1.prepare("SELECT 1").bind(...Array.from({ length: 101 }, (_, i) => i)); } catch (e) { threw = String(e).includes("too many SQL variables"); }
  ok(threw, "ตัวจำลองโยน error เมื่อผูกเกิน 100 (เหมือน D1)");
}

// ======================================================================================================
// B) สวิตช์ปิด (รอบ off): server ต้องไม่ส่ง skills ไม่แตะ D1 ไม่รับเรียน/รีเซ็ต → หน้าต่างสกิลคง "เร็ว ๆ นี้"
// ======================================================================================================
if (!ON) {
  group("สวิตช์ปิด: ไม่ส่ง skills · ไม่แตะ D1 · ปฏิเสธเรียน/รีเซ็ต");
  const t = await setup({ level: 50, welcome: false });
  const before = t.state.prepares;
  await t.room.skillWelcome(t.p); await settle();
  ok(t.all("skills").length === 0 && t.p.skl === undefined, "welcome: ไม่ส่ง skills ไม่ตั้ง p.skl");
  ok(t.state.prepares === before, "ไม่มีคำสั่ง SQL สักคำสั่ง (ไม่แตะตาราง character_skills — ยังไม่รัน migration ก็ไม่พัง)");
  await t.send(learn("r1", ["muay_v1_a1", 1]));
  ok(eq(t.last("skill_error"), { t: "skill_error", reqId: "r1", code: "DISABLED" }), "skill_learn → skill_error DISABLED", J(t.last("skill_error")));
  await t.send({ t: "skill_reset", reqId: "r2" });
  ok(t.last("skill_error")?.code === "DISABLED" && t.last("skill_error")?.reqId === "r2", "skill_reset → DISABLED");
  ok(t.all("skills").length === 0 && t.all("skill_ok").length === 0, "ไม่มี skills/skill_ok เลย");
  ok(t.q<any>("SELECT COUNT(*) AS n FROM character_skills")[0].n === 0 && t.p.money === 100_000, "ไม่มีแถวสกิล เงินไม่เปลี่ยน");
  await t.send({ t: "skill_learn", reqId: "x".repeat(100), changes: "ผิด" });
  ok(t.last("skill_error")?.code === "DISABLED", "ส่งขยะตอนปิด: ก็ DISABLED ไม่โยน error", J(t.errors));
  ok(t.errors.length === 0, "ไม่มี exception");
}

// ======================================================================================================
// C) สวิตช์เปิด (รอบ on): เรียน/บันทึก/รีเซ็ตจริงบน SQLite
// ======================================================================================================
if (ON) {
  group("welcome: โหลดจาก D1 แล้วส่ง skills");
  {
    const t = await setup({ level: 12 });
    const s = t.last("skills");
    // defs = wireFor("muay") ทั้งหมด (V1 7 + V2 + สกิลสาย 3 สาย หลังเปิดสวิตช์ V2/CLASS_PATH) — V1 7 ตัวอยู่ต้นรายการ
    ok(!!s && s.defs.length === RULES.wireFor("muay").length && s.defs.filter((d: any) => d.id.startsWith("muay_v1_")).length === 7 && eq(s.levels, {}) && eq(s.points, { total: 3, spent: 0, left: 3 }) && s.resetCost === 0, "ส่ง skills: defs ครบสายมวย (V1 7 ตัว) · levels ว่าง · แต้ม 3/0/3 · ราคารีเซ็ต 0 (ครั้งแรกฟรี skillResetCost ผู้ใช้สั่ง 2026-10-23)", J({ n: s?.defs.length, w: RULES.wireFor("muay").length, levels: s?.levels, points: s?.points, resetCost: s?.resetCost }));
    ok(eq(s.defs, RULES.wireFor("muay")), "defs = สกิลสายมวยจาก skills.json (wireFor muay · ระบบอาชีพปิด = ทุกคนเป็นสายมวย)");
    ok(t.p.skl && t.p.skl.spent === 0 && t.p.skl.busy === null, "ตั้ง p.skl");
    // ตัวละครที่มีข้อมูลอยู่แล้วใน D1
    const m = makeDb(); seedChar(m.db, "u9", 20, 0); m.db.prepare("UPDATE characters SET skill_points_spent = 3 WHERE user_id='u9'").run();
    m.db.prepare("INSERT INTO character_skills VALUES ('u9','muay_v1_a1',2),('u9','muay_v1_p1',1)").run();
    const t2 = await setup({ db: m, uid: "u9", level: 20 });
    ok(eq(t2.last("skills").levels, { muay_v1_a1: 2, muay_v1_p1: 1 }) && t2.last("skills").points.spent === 3 && t2.last("skills").points.left === 8, "โหลดระดับ/แต้มที่เคยบันทึก: a1=2 p1=1 ใช้ 3 เหลือ 8 (Lv.20 = 11 แต้ม)", J(t2.last("skills")?.points));
  }

  group("welcome: D1 ล้ม/ยังไม่รัน migration → ไม่ส่ง skills ไม่พัง");
  {
    const m = makeDb(); seedChar(m.db, "u1", 12, 0);
    m.db.exec("DROP TABLE character_skills");
    const t = await setup({ db: m });
    ok(t.all("skills").length === 0 && t.p.skl === undefined && t.errors.length === 0, "ไม่มีตาราง: ไม่ส่ง skills ไม่มี exception (หน้าต่างแสดง 'เร็ว ๆ นี้' ตามเดิม)");
    await t.send(learn("r1", ["muay_v1_a1", 1]));
    ok(t.last("skill_error")?.code === "BUSY", "ยังโหลดไม่สำเร็จ: เรียนไม่ได้ (BUSY) ไม่เขียน D1");
  }

  group("เรียน: สำเร็จ บันทึกทันที แต้มเปลี่ยน");
  {
    const t = await setup({ level: 12 });
    await t.send(learn("r1", ["muay_v1_a1", 2]));
    ok(eq(t.last("skill_ok"), { t: "skill_ok", reqId: "r1", what: "learn" }), "skill_ok", J(t.last("skill_ok")));
    const s = t.last("skills");
    ok(eq(s.levels, { muay_v1_a1: 2 }) && eq(s.points, { total: 3, spent: 2, left: 1 }), "skills ใหม่: a1=2 · ใช้ 2 เหลือ 1", J(s.levels) + J(s.points));
    ok(eq(t.q("SELECT skill_id, level FROM character_skills WHERE user_id='u1'"), [{ skill_id: "muay_v1_a1", level: 2 }]) && t.q<any>("SELECT skill_points_spent AS s FROM characters WHERE user_id='u1'")[0].s === 2, "D1: character_skills a1=2 · skill_points_spent = 2");
    ok(t.p.skl.levels.muay_v1_a1 === 2 && t.p.skl.spent === 2, "หน่วยความจำตรง D1");
    // ลำดับ: skill_ok มาก่อน skills
    const iOk = t.log.findIndex((x) => x.t === "skill_ok"), iSk = t.log.map((x) => x.t).lastIndexOf("skills");
    ok(iOk >= 0 && iSk > iOk, "ลำดับข้อความ: skill_ok แล้วตามด้วย skills ค่าใหม่");
    // ข้ามห้อง: เข้าใหม่ด้วย D1 เดิม ข้อมูลคงอยู่
    const t2 = await setup({ db: { db: t.db, d1: t.d1, state: t.state, q: t.q } as never, level: 12 });
    ok(eq(t2.last("skills").levels, { muay_v1_a1: 2 }) && t2.last("skills").points.left === 1, "ปิดเกม/เข้าใหม่: ระดับและแต้มยังอยู่");
    // เรียนเพิ่มต่อ + หลายสกิลในชุดเดียว
    await t.send(learn("r2", ["muay_v1_a1", 3]));
    ok(t.p.skl.levels.muay_v1_a1 === 3 && t.p.skl.spent === 3, "เรียนเพิ่ม a1 2→3 ใช้ 1 แต้ม");
    ok(t.q<any>("SELECT COUNT(*) AS n FROM character_skills")[0].n === 1, "ไม่เกิดแถวซ้ำ (upsert)");
  }

  group("เรียน: ปฏิเสธทุกกรณี ไม่มีอะไรเปลี่ยนทั้ง D1 และหน่วยความจำ");
  {
    const t = await setup({ level: 12 });
    const state = () => J({ rows: t.q("SELECT * FROM character_skills ORDER BY skill_id"), spent: t.q<any>("SELECT skill_points_spent AS s FROM characters")[0].s, mem: t.p.skl.levels, memSpent: t.p.skl.spent });
    const base = state();
    const cases: [string, unknown, string][] = [
      ["เลเวลไม่ถึง (b1 ต้อง 15)", learn("e1", ["muay_v1_b1", 1]), "LEVEL_TOO_LOW"],
      ["เกินระดับสูงสุด", learn("e2", ["muay_v1_a1", 6]), "MAX_LEVEL"],
      ["แต้มไม่พอ (4 > 3)", learn("e3", ["muay_v1_a1", 4]), "NOT_ENOUGH_POINTS"],
      ["สกิลไม่มี", learn("e4", ["nope", 1]), "UNKNOWN_SKILL"],
      ["สกิลเริ่มต้นเรียนไม่ได้", learn("e5", ["flurry", 1]), "UNKNOWN_SKILL"],
      ["ทั้งชุด: ตัวแรกดี ตัวสองผิด (atomic)", learn("e6", ["muay_v1_a1", 1], ["muay_v1_b1", 1]), "LEVEL_TOO_LOW"],
      ["ทั้งชุด: รวมเกินแต้ม (atomic)", learn("e7", ["muay_v1_a1", 2], ["muay_v1_a2", 2]), "NOT_ENOUGH_POINTS"],
      ["สกิลซ้ำในชุด", learn("e8", ["muay_v1_a1", 1], ["muay_v1_a1", 2]), "BAD_REQUEST"],
      ["changes ว่าง", { t: "skill_learn", reqId: "e9", changes: [] }, "BAD_REQUEST"],
      ["changes ไม่ใช่ array", { t: "skill_learn", reqId: "e10", changes: { skill: "muay_v1_a1", to: 1 } }, "BAD_REQUEST"],
      ["to เป็นสตริง", { t: "skill_learn", reqId: "e11", changes: [{ skill: "muay_v1_a1", to: "1" }] }, "BAD_REQUEST"],
      ["ไม่มี reqId", { t: "skill_learn", changes: [{ skill: "muay_v1_a1", to: 1 }] }, "BAD_REQUEST"],
      ["reqId ยาวเกิน 64", { t: "skill_learn", reqId: "x".repeat(65), changes: [{ skill: "muay_v1_a1", to: 1 }] }, "BAD_REQUEST"],
      ["reqId ไม่ใช่สตริง", { t: "skill_learn", reqId: 5, changes: [{ skill: "muay_v1_a1", to: 1 }] }, "BAD_REQUEST"],
    ];
    for (const [name, msg, code] of cases) {
      t.p.skl.times = [];   // ไม่ให้ rate limit บัง
      await t.send(msg);
      ok(t.last("skill_error")?.code === code, `${name} → ${code}`, J(t.last("skill_error")));
      ok(state() === base, `${name}: D1 และหน่วยความจำไม่เปลี่ยน`);
    }
    ok(t.all("skill_ok").length === 0, "ไม่มี skill_ok สักครั้ง");
    ok(t.errors.length === 0, "ไม่มี exception");
    // ลดระดับผ่านทางเรียน
    await t.send(learn("d0", ["muay_v1_a1", 2]));
    t.p.skl.times = [];
    const afterLearn = state();
    await t.send(learn("d1", ["muay_v1_a1", 1])); ok(t.last("skill_error")?.code === "NOT_INCREASING" && state() === afterLearn, "ลดระดับ 2→1 ผ่านทางเรียน: NOT_INCREASING ไม่เปลี่ยน");
    t.p.skl.times = [];
    await t.send(learn("d2", ["muay_v1_a1", 2])); ok(t.last("skill_error")?.code === "NOT_INCREASING" && state() === afterLearn, "เท่าเดิม 2→2: NOT_INCREASING");
    t.p.skl.times = [];
    await t.send(learn("d3", ["muay_v1_a1", 0])); ok(t.last("skill_error")?.code === "NOT_INCREASING" && state() === afterLearn, "to = 0: NOT_INCREASING");
    // ไม่เชื่อ from ที่ client ส่งมา
    t.p.skl.times = [];
    await t.send({ t: "skill_learn", reqId: "d4", changes: [{ skill: "muay_v1_a1", from: 0, to: 3 }] });
    ok(t.p.skl.levels.muay_v1_a1 === 3 && t.p.skl.spent === 3, "from:0 ปลอม ไม่มีผล: a1 2→3 หักแค่ 1 แต้ม (รวมใช้ 3)", J(t.p.skl));
  }

  group("เรียน: reqId ซ้ำ = ผลเดิม ไม่หักซ้ำ");
  {
    const t = await setup({ level: 12 });
    await t.send(learn("same", ["muay_v1_a1", 2]));
    const spent1 = t.p.skl.spent, n = t.all("skill_ok").length;
    await t.send(learn("same", ["muay_v1_a1", 2]));
    await t.send(learn("same", ["muay_v1_a1", 2]));
    ok(t.p.skl.spent === spent1 && spent1 === 2, "ส่ง reqId เดิมซ้ำ 2 ครั้ง: แต้มยังใช้ 2 ไม่เพิ่ม");
    ok(t.all("skill_ok").length === n + 2 && t.last("skill_ok").reqId === "same", "ตอบ skill_ok เดิมกลับไป (ผลเดิม)");
    ok(t.q<any>("SELECT level FROM character_skills")[0].level === 2, "D1 ยัง a1 = 2");
    // reqId เดิมแต่เนื้อหาต่าง = ยังได้ผลเดิม (ไม่ประมวลผลใหม่)
    await t.send(learn("same", ["muay_v1_a2", 1]));
    ok(!t.p.skl.levels.muay_v1_a2, "reqId ซ้ำแต่เนื้อหาต่าง: ไม่ประมวลผลใหม่");
    // ผลปฏิเสธก็จำ
    await t.send(learn("bad", ["muay_v1_a1", 9]));
    const e1 = t.last("skill_error");
    await t.send(learn("bad", ["muay_v1_a1", 9]));
    ok(e1.code === "MAX_LEVEL" && t.last("skill_error").code === "MAX_LEVEL", "คำขอที่ปฏิเสธ ส่งซ้ำได้ผลเดิม");
  }

  group("เรียน: บันทึก D1 ล้มกลางทาง → ย้อนกลับทั้งก้อน (atomic) ลองใหม่ได้");
  {
    const t = await setup({ level: 12 });
    t.state.failNextBatch = true;
    await t.send(learn("f1", ["muay_v1_a1", 1], ["muay_v1_a2", 1]));
    ok(t.last("skill_error")?.code === "SAVE_FAILED" && t.all("skill_ok").length === 0, "ตอบ SAVE_FAILED", J(t.last("skill_error")));
    ok(t.q<any>("SELECT COUNT(*) AS n FROM character_skills")[0].n === 0 && t.q<any>("SELECT skill_points_spent AS s FROM characters")[0].s === 0, "D1: ไม่มีแถวสักแถว (ย้อนทั้ง transaction) แต้มไม่เปลี่ยน");
    ok(eq(t.p.skl.levels, {}) && t.p.skl.spent === 0 && t.p.skl.busy === null, "หน่วยความจำไม่เปลี่ยน · busy ปลด");
    await t.send(learn("f1", ["muay_v1_a1", 1], ["muay_v1_a2", 1]));
    ok(t.all("skill_ok").length === 1 && t.p.skl.spent === 2, "ลองใหม่ด้วย reqId เดิม: สำเร็จ (ผลล้มไม่ถูกจำ)");
  }

  group("เรียน: พร้อมกัน/อัตรา");
  {
    const t = await setup({ level: 100 });
    // คำขอที่สองระหว่างบันทึกคำขอแรก = BUSY
    const r1 = t.room.webSocketMessage(t.p.ws, J(learn("c1", ["muay_v1_a1", 1])));
    const r2 = t.room.webSocketMessage(t.p.ws, J(learn("c2", ["muay_v1_a2", 1])));
    await r1; await r2; await settle();
    ok(t.all("skill_error").some((x) => x.reqId === "c2" && x.code === "BUSY") && t.p.skl.levels.muay_v1_a1 === 1 && !t.p.skl.levels.muay_v1_a2, "ระหว่างบันทึก c1 คำขอ c2 → BUSY ไม่ซ้อน");
    // rate limit
    const t2 = await setup({ level: 100 });
    for (let i = 0; i < SKILL_RATE.max; i++) await t2.send(learn(`q${i}`, ["muay_v1_a1", i + 1]));
    ok(t2.all("skill_ok").length === SKILL_RATE.max, `รับได้ ${SKILL_RATE.max} ครั้งแรก`);
    await t2.send(learn("q-over", ["muay_v1_a2", 1]));
    ok(t2.last("skill_error")?.code === "RATE_LIMITED" && !t2.p.skl.levels.muay_v1_a2, "ครั้งที่ 6 ในช่วงเวลา: RATE_LIMITED ไม่บันทึก");
    t2.p.skl.times = t2.p.skl.times.map((x: number) => x - SKILL_RATE.ms - 1);
    await t2.send(learn("q-over", ["muay_v1_a2", 1]));
    ok(t2.p.skl.levels.muay_v1_a2 === 1, "พ้นช่วงเวลาแล้วใช้ reqId เดิมลองใหม่ได้ (RATE_LIMITED ไม่ถูกจำ)");
    // เรียนทั้ง 7 สกิลเต็มที่ในชุดเดียว (8 คำสั่งใน batch เดียว)
    const t3 = await setup({ level: 250 });
    await t3.send({ t: "skill_learn", reqId: "all", changes: LEARNABLE.filter((d) => d.class === "muay" && d.id.startsWith("muay_v1_")).map((d) => ({ skill: d.id, to: d.maxLevel })) });
    ok(t3.p.skl.spent === 35 && t3.q<any>("SELECT COUNT(*) AS n FROM character_skills")[0].n === 7 && t3.state.maxStmtVars <= 3, "เรียนเต็มทั้ง 7 สกิลในชุดเดียว: ใช้ 35 แต้ม 7 แถว ทุกคำสั่ง ≤ 3 ตัวแปร");
    ok(t3.q<any>("SELECT skill_points_spent AS s FROM characters")[0].s === RULES.spentOf(t3.p.skl.levels), "skill_points_spent ใน D1 = ผลรวม costPerLevel × ระดับ (สอดคล้องกันเสมอ)");
  }

  group("รีเซ็ต: ในการต่อสู้ปฏิเสธ · นอกการต่อสู้จ่ายเบี้ยแล้วล้าง");
  {
    const make = async (money = 100_000, used = 1) => { const t = await setup({ level: 12, money }); await t.send(learn("L", ["muay_v1_a1", 2], ["muay_v1_p1", 1])); t.p.skl.times = []; t.p.quests.skillResets = used; return t; };   // used = เคยรีเซ็ตกี่ครั้ง (ครั้งแรกฟรี · ทดสอบราคาเต็มใช้ 1)
    const state = (t: any) => J({ rows: t.q("SELECT * FROM character_skills ORDER BY skill_id"), mem: t.p.skl.levels, spent: t.p.skl.spent, money: t.p.money });
    const mobNear = (t: any) => [...t.room.mobs.values()].find((x: any) => x.type === "mud_crab") as Record<string, any>;
    const busyCases: [string, (t: any) => void][] = [
      ["มีเป้าหมาย", (t) => { t.p.target = mobNear(t).id; }],
      ["เปิด auto", (t) => { t.p.auto = true; }],
      ["สกิลรอใช้", (t) => { t.p.skill = "flurry"; }],
      ["กำลังแดช", (t) => { t.p.dashEndAt = Date.now() + 5000; }],
      ["มอนไล่อยู่ (aggro)", (t) => { mobNear(t).aggro = t.p.id; }],
      ["เพิ่งถูกตี 1 วินาทีก่อน", (t) => { t.p.hurtAt = Date.now() - 1000; }],
      ["ถูกตีเมื่อกี้ (ขอบเขต SAFE−1 ms)", (t) => { t.p.hurtAt = Date.now() - (SKILL_RESET_SAFE_MS - 100); }],
    ];
    for (const [name, apply] of busyCases) {
      const t = await make(); const base = state(t);
      apply(t);
      await t.send({ t: "skill_reset", reqId: "R" });
      ok(t.last("skill_error")?.code === "IN_COMBAT", `${name}: รีเซ็ตไม่ได้ (IN_COMBAT)`, J(t.last("skill_error")));
      ok(state(t) === base, `${name}: ระดับ/แต้ม/เงิน/D1 ไม่เปลี่ยน`);
    }
    {
      const t = await make(); t.p.dead = true;
      const base = state(t);
      await t.send({ t: "skill_reset", reqId: "R" });
      ok(state(t) === base && t.all("skill_ok").length === 1, "ตายอยู่: ข้อความถูกเมิน (ทำอะไรไม่ได้นอกจากกลับเมือง) ไม่เปลี่ยนอะไร");
    }
    {
      // นอกการต่อสู้ (ถูกตีนานกว่า SAFE) = รีเซ็ตได้
      const t = await make();
      t.p.skillReady = { flurry: Date.now() + 5000, muay_v1_a1: Date.now() + 5000, muay_v1_b1: Date.now() + 9000 };
      t.p.hurtAt = Date.now() - SKILL_RESET_SAFE_MS - 1;
      t.p.saved = { x: 1 };
      await t.send({ t: "skill_reset", reqId: "R1" });
      ok(eq(t.last("skill_ok"), { t: "skill_ok", reqId: "R1", what: "reset" }), "รีเซ็ตสำเร็จ", J(t.last("skill_error")));
      ok(t.p.money === 100_000 - 100_000, "หักเบี้ย 100,000", t.p.money);
      ok(t.q<any>("SELECT COUNT(*) AS n FROM character_skills")[0].n === 0 && t.q<any>("SELECT skill_points_spent AS s FROM characters")[0].s === 0, "D1: ล้างแถวสกิล · skill_points_spent = 0");
      ok(t.q<any>("SELECT money AS m FROM characters")[0].m === 100_000 - 100_000, "D1: เบี้ยถูกเขียนตรงพร้อมกัน");
      ok(eq(t.last("skills").levels, {}) && eq(t.last("skills").points, { total: 3, spent: 0, left: 3 }), "skills ใหม่: ว่าง แต้มคืนครบ 3");
      ok(t.p.skillReady.flurry !== undefined && t.p.skillReady.muay_v1_a1 !== undefined && t.p.skillReady.muay_v1_b1 !== undefined, "รีเซ็ตแล้วคูลดาวน์ทุกสกิลคงอยู่ (ผู้ใช้สั่ง 2026-11-16 · เดิมล้างของสกิลที่เรียน)");
      ok(t.p.saved === null, "p.saved = null → รอบ save หน้าเขียนเต็ม");
      ok(t.last("stats") && t.last("stats").self.money === 100_000 - 100_000, "ส่ง stats เบี้ยใหม่ให้ client");
      // ส่งซ้ำ = ผลเดิม ไม่หักซ้ำ
      await t.send({ t: "skill_reset", reqId: "R1" });
      ok(t.p.money === 100_000 - 100_000, "reqId ซ้ำ: ไม่หักเบี้ยซ้ำ");
      // รีเซ็ตอีกครั้งตอนไม่มีอะไร
      await t.send({ t: "skill_reset", reqId: "R2" });
      ok(t.last("skill_error")?.code === "NOTHING_TO_RESET" && t.p.money === 100_000 - 100_000, "ไม่มีอะไรให้รีเซ็ต: NOTHING_TO_RESET ไม่หักเบี้ย");
      // เรียนใหม่ได้หลังรีเซ็ต
      await t.send(learn("again", ["muay_v1_a2", 3]));
      ok(t.p.skl.levels.muay_v1_a2 === 3 && t.p.skl.spent === 3, "หลังรีเซ็ตเรียนใหม่ได้เต็มแต้ม");
    }
    {
      // ครั้งแรกฟรี: ไม่หักเบี้ย · นับครั้ง → ครั้งต่อไปราคาเต็ม (ผู้ใช้สั่ง 2026-10-23)
      const t = await make(0, 0); t.p.hurtAt = Date.now() - SKILL_RESET_SAFE_MS - 1;
      ok(t.last("skills")?.resetCost === 0, "ข้อความ skills: ราคารีเซ็ตครั้งแรก 0", t.last("skills")?.resetCost);
      await t.send({ t: "skill_reset", reqId: "F1" });
      ok(t.last("skill_ok")?.reqId === "F1" && t.p.money === 0 && t.p.skl.spent === 0 && t.p.quests.skillResets === 1, "ครั้งแรกฟรี: รีเซ็ตได้ เบี้ย 0 ไม่ลด · นับ 1 ครั้ง", { m: t.p.money, n: t.p.quests.skillResets });
      ok(t.last("skills")?.resetCost === 100_000, "หลังใช้ฟรีแล้ว ราคาครั้งต่อไป 100,000");
      await t.send(learn("L2", ["muay_v1_a1", 1])); t.p.skl.times = [];
      await t.send({ t: "skill_reset", reqId: "F2" });
      ok(t.last("skill_error")?.code === "NOT_ENOUGH_MONEY" && t.p.skl.spent === 1, "ครั้งที่ 2 เบี้ยไม่พอ: NOT_ENOUGH_MONEY");
    }
    {
      const t = await make(99_999);
      const base = state(t);
      await t.send({ t: "skill_reset", reqId: "R" });
      ok(t.last("skill_error")?.code === "NOT_ENOUGH_MONEY" && state(t) === base, "เบี้ย 99,999 < 100,000: NOT_ENOUGH_MONEY ไม่เปลี่ยน");
      t.p.money = 100_000;
      await t.send({ t: "skill_reset", reqId: "R3" });
      ok(t.all("skill_ok").length === 2 && t.p.money === 0, "เบี้ย 100,000 พอดี: รีเซ็ตได้ เหลือ 0");
    }
    {
      const t = await make(); const base = state(t);
      t.state.failNextBatch = true;
      await t.send({ t: "skill_reset", reqId: "RF" });
      ok(t.last("skill_error")?.code === "SAVE_FAILED" && state(t) === base, "บันทึกล้ม: คืนเบี้ย ระดับ/แต้ม/D1 เดิม", state(t));
      ok(t.p.skl.busy === null, "busy ปลด");
      await t.send({ t: "skill_reset", reqId: "RF" });
      ok(t.p.money === 100_000 - 100_000 && t.p.skl.spent === 0, "ลองใหม่ reqId เดิม: สำเร็จ");
    }
    {
      // IN_COMBAT ไม่ถูกจำ: ผ่านไปแล้วใช้ reqId เดิมได้
      const t = await make(); t.p.target = mobNear(t).id;
      await t.send({ t: "skill_reset", reqId: "RC" });
      t.p.target = null;
      await t.send({ t: "skill_reset", reqId: "RC" });
      ok(t.all("skill_ok").length === 2 && t.p.skl.spent === 0, "ออกจากการต่อสู้แล้ว ใช้ reqId เดิมรีเซ็ตได้ (IN_COMBAT ไม่ถูกจำ)");
    }
    {
      const t = await make(); t.p.skl.times = [];
      for (let i = 0; i < SKILL_RATE.max; i++) { t.p.target = "x"; await t.send({ t: "skill_reset", reqId: `Q${i}` }); }
      t.p.target = null;
      await t.send({ t: "skill_reset", reqId: "Qover" });
      ok(t.last("skill_error")?.code === "RATE_LIMITED", "รีเซ็ตรัว ๆ: RATE_LIMITED (ใช้โควตาเดียวกับเรียน)");
    }
  }

  group("mobAttack บันทึก hurtAt (ใช้ตัดสินว่าอยู่ในการต่อสู้)");
  {
    const t = await setup({ level: 12 });
    const mob = [...t.room.mobs.values()].find((x: any) => x.type === "mud_crab") as Record<string, any>;
    const T = Date.now() + 12345;
    t.p.hurtAt = undefined;
    t.room.mobAttack(mob, t.p, T);
    ok(t.p.hurtAt === T, "ถูกมอนตี → p.hurtAt = เวลาที่ถูกตี", t.p.hurtAt);
  }
}

group("stat_reset ครั้งแรกฟรี");
{
  // รีเซ็ตค่าพลัง: ครั้งแรกฟรี ครั้งต่อไป 100,000 เบี้ย (ผู้ใช้สั่ง 2026-10-23)
  const t = await setup({ level: 30, money: 150_000 });
  t.p.st.str = 20; t.p.points = 0;
  ok(t.room.stats(t.p).statResetCost === 0, "stats: ราคารีเซ็ตครั้งแรก 0");
  await t.send({ t: "stat_reset" });
  ok(t.p.money === 150_000 && t.p.st.str === 5 && t.p.quests.statResets === 1, "ครั้งแรกฟรี: ค่าพลังกลับ 5 เบี้ยไม่ลด", { m: t.p.money, n: t.p.quests.statResets });
  ok(t.last("stats")?.self.statResetCost === 100_000, "ครั้งต่อไปราคา 100,000");
  await t.send({ t: "stat_reset" });
  ok(t.p.money === 50_000 && t.p.quests.statResets === 2, "ครั้งที่ 2: หัก 100,000", t.p.money);
  await t.send({ t: "stat_reset" });
  ok(t.p.money === 50_000 && t.p.quests.statResets === 2, "ครั้งที่ 3 เบี้ยไม่พอ: ไม่รีเซ็ต ไม่หัก");
}

console.log(`\n${fail === 0 ? "ผ่านทั้งหมด" : "ไม่ผ่าน"} (${ON ? "สวิตช์เปิด" : "สวิตช์ปิด"}): ${pass} ข้อผ่าน, ${fail} ข้อไม่ผ่าน`);
process.exit(fail === 0 ? 0 : 1);
