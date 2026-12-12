// เทสต์ "สกิลเริ่มต้น (หมัดรัว/หมัดทอง) หายเมื่อมีอาชีพ" — server ปฏิเสธเอง · ปุ่ม/แถบไม่แสดง · รีเซ็ตสกิลไม่ทำให้กลับมา · สวิตช์ปิด = เดิม
// รัน: node tools/run_test_starter_skills.mjs  (2 รอบ: ค่าจริงในไฟล์ แล้วแพตช์ STARTER_SKILLS_REMOVED_ON_CLASS = false ในบันเดิล)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { derive, newStats } from "../shared/game";
import { getMap } from "../shared/map";
import { NO_GEAR } from "../shared/equipment";
import { SKILLS, SKILL_LIST } from "../shared/skills";
import { STARTER_SKILLS_REMOVED_ON_CLASS, starterSkillsUsable } from "../shared/skillConfig";
import { CLASS_ACTIVE } from "../shared/classConfig";

const ON = STARTER_SKILLS_REMOVED_ON_CLASS;
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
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

const origErr = console.error; console.error = (...a: unknown[]) => { if (String(a[0]).includes("failed")) return; origErr(...a); };
const T = Date.now();
async function withMob(cls: string | null) {
  const t = await setup({ level: 12 });
  t.p.cls = cls;
  const mob = [...t.room.mobs.values()].find((x: any) => x.type === "mud_crab") as Record<string, any>;
  mob.hp = mob.maxHp = 1e9; mob.x = 6; mob.y = 5;
  t.p.der = { ...t.p.der, atk: 100, hit: 999, crit: 30, aspdMs: 1000 };
  t.p.sp = 100; t.p.maxSp = 100;
  return { t, mob };
}

group(`สวิตช์ STARTER_SKILLS_REMOVED_ON_CLASS = ${ON} · CLASS_ACTIVE = ${CLASS_ACTIVE}`);
ok(CLASS_ACTIVE, "CLASS_ACTIVE ทำงานจริงในรอบทดสอบนี้");
ok(starterSkillsUsable(null) && starterSkillsUsable(undefined), "ไม่มีอาชีพ / ระบบอาชีพปิด (undefined) = ใช้ได้เสมอ");
ok(starterSkillsUsable("muay") === !ON && starterSkillsUsable("gun") === !ON, `มีอาชีพ: ใช้ได้ = ${!ON}`);
ok(Object.keys(SKILLS).join() === "flurry,golden_fist" && SKILL_LIST.length === 2, "ข้อมูลสกิลเริ่มต้น 2 ตัวไม่ถูกแตะ");
ok(readFileSync("shared/skillConfig.ts", "utf8").includes("export const STARTER_SKILLS_REMOVED_ON_CLASS = "), "ค่าสวิตช์อยู่ใน shared/skillConfig.ts");

group("ไม่มีอาชีพ: ใช้หมัดรัว/หมัดทองได้เหมือนเดิม");
for (const [id, sp, cd] of [["flurry", 6, 3000], ["golden_fist", 12, 6000]] as const) {
  const { t, mob } = await withMob(null);
  await t.send({ t: "skill", id, target: mob.id });
  ok(t.p.skill === id && t.p.target === mob.id, `${id}: รับคำสั่ง`);
  t.room.castSkill(t.p, mob, T);
  const hit = t.last("skill_hit");
  ok(!!hit && hit.skill === id && t.p.sp === 100 - sp && t.p.skillReady[id] === T + cd, `${id}: ออกฤทธิ์ หัก SP ${sp} คูลดาวน์ ${cd}`, hit);
  ok(!t.log.some((x) => x.t === "notice"), `${id}: ไม่มีข้อความปฏิเสธ`);
}

group(`มีอาชีพแล้ว: server ${ON ? "ปฏิเสธ" : "ยังรับเหมือนเดิม (สวิตช์ปิด)"}`);
for (const cls of ["muay", "gun", "mage", "twinblade"]) for (const id of ["flurry", "golden_fist"]) {
  const { t, mob } = await withMob(cls);
  await t.send({ t: "skill", id, target: mob.id });
  if (ON) {
    ok(t.p.skill === null && t.p.target === null, `${cls}/${id}: ไม่ตั้ง p.skill/เป้า`);
    ok(t.all("notice").length === 1 && /ใช้ไม่ได้/.test(t.last("notice")!.text), `${cls}/${id}: ตอบ notice สุภาพ`, t.last("notice"));
    ok(t.errors.length === 0, `${cls}/${id}: ไม่ล้ม`, t.errors);
    ok(t.p.sp === 100 && t.p.skillReady[id] === undefined, `${cls}/${id}: ไม่หัก SP ไม่ติดคูลดาวน์`);
  } else ok(t.p.skill === id, `${cls}/${id}: สวิตช์ปิด = รับเหมือนเดิม`);
}
{ // ตั้ง p.skill ไว้ตอนยังไม่มีอาชีพ แล้วได้อาชีพก่อนถึงจังหวะตี → ไม่ใช้สกิล ตีธรรมดาแทน
  const { t, mob } = await withMob(null);
  await t.send({ t: "skill", id: "golden_fist", target: mob.id });
  t.p.cls = "muay";
  t.room.castSkill(t.p, mob, T);
  if (ON) ok(!t.log.some((x) => x.t === "skill_hit") && t.p.sp === 100 && t.p.skill === null && !("golden_fist" in t.p.skillReady), "ได้อาชีพระหว่างรอ: ไม่ใช้สกิล ไม่หัก SP ไม่ติดคูลดาวน์");
  else ok(!!t.last("skill_hit"), "สวิตช์ปิด: ใช้ได้เหมือนเดิม");
}
{
  const { t, mob } = await withMob("muay");
  for (const id of ["constructor", "__proto__", "nope", ""]) await t.send({ t: "skill", id, target: mob.id });
  ok(t.errors.length === 0 && t.p.skill === null, "id แปลก/ไม่มีอยู่: ไม่ล้ม ไม่ตั้งสกิล");
}

group("class_ok ล้าง p.skill ที่ค้างเป็นสกิลเริ่มต้น (ตรวจต้นทาง)");
{
  const src = readFileSync("server/src/MapRoom.ts", "utf8");
  // ภายหลังมีบรรทัดรีเซ็ตค่าพลังตอนเลือกอาชีพแทรกระหว่างกัน → ยอมให้คั่นได้ไม่เกิน 3 บรรทัด (ยังอยู่ในบล็อกเดียวกันหลังตั้งอาชีพ)
  ok(/p\.cls = plan\.cls;\s*\n(?:[^\n]*\n){0,3}?\s*if \(p\.skill && .*starterOk\(p\)\) p\.skill = null;/.test(src), "MapRoom: หลัง p.cls = plan.cls ล้าง p.skill ที่เป็นสกิลเริ่มต้น");
}

group("เรียน/รีเซ็ตสกิล ไม่ทำให้สกิลเริ่มต้นกลับมา และไม่แตะแต้ม");
{
  const { t, mob } = await withMob("muay");
  t.p.money = 1e7; t.p.level = 20;
  const q = (sql: string) => t.q<{ c: number }>(sql, t.uid)[0].c;
  await t.send({ t: "skill_learn", reqId: "L1", changes: [{ skill: "muay_v1_a1", to: 1 }] });
  ok(t.last("skills")?.levels?.muay_v1_a1 === 1, "เรียนสกิลอาชีพได้ตามปกติ", t.last("skill_error"));
  const defsOk = (m: any) => !!m && !m.defs.some((d: any) => d.id === "flurry" || d.id === "golden_fist");
  ok(defsOk(t.last("skills")), "ข้อความ skills ไม่มีสกิลเริ่มต้น");
  const pointsBefore = t.last("skills")?.points;
  t.p.lastHurtAt = 0; t.p.lastHitAt = 0; t.p.combatAt = 0;
  await t.send({ t: "skill_reset", reqId: "R1" });
  ok(t.last("skill_ok")?.what === "reset", "รีเซ็ตสำเร็จ", t.last("skill_error"));
  const after = t.last("skills");
  ok(defsOk(after) && Object.keys(after.levels).length === 0, "หลังรีเซ็ต: ไม่มีสกิลเริ่มต้นกลับมา · ระดับสกิลเป็นศูนย์");
  ok(after.points.total === pointsBefore.total && after.points.spent === 0 && after.points.left === after.points.total, "แต้มสกิลหลังรีเซ็ต = แต้มรวมเต็ม ไม่เพี้ยน", { pointsBefore, after: after.points });
  ok(q("SELECT COUNT(*) c FROM character_skills WHERE user_id = ? AND skill_id IN ('flurry','golden_fist')") === 0, "ตาราง character_skills ไม่เคยมีแถวสกิลเริ่มต้น");
  await t.send({ t: "skill", id: "flurry", target: mob.id });
  ok(ON ? t.p.skill === null : t.p.skill === "flurry", `หลังรีเซ็ต: ส่ง flurry ${ON ? "ยังถูกปฏิเสธ" : "รับเหมือนเดิม"}`);
}

group("ฝั่ง client: แถบ/ปุ่มไม่แสดงสกิลเริ่มต้นเมื่อมีอาชีพ (ตรวจต้นทาง)");
{
  const sb = readFileSync("client/src/ui/skillButtons.ts", "utf8"), mn = readFileSync("client/src/main.ts", "utf8");
  ok(sb.includes("d.showStarters?.() ?? true ? d.starters : []"), "skillButtons: entries กรองสกิลเริ่มต้นด้วย showStarters (ไม่ใส่ = แสดง)");
  ok(mn.includes("showStarters: starterOn") && mn.includes("starterSkillsUsable(lastStats?.cls)"), "main: ส่ง showStarters ตาม lastStats.cls");
  ok(mn.includes("if (sk && starterOn()) scene.useSkill(sk.id)") && mn.includes("u.btn.hidden = !starterOn()"), "main: แถบเก่า (ไม่ใช้ ?skillbtn) ซ่อนปุ่ม + คีย์ 1/2 ไม่ส่ง");
  ok(mn.includes("if (starterShown !== starterOn())") && mn.includes("sbar?.refresh()"), "main: class_ok → stats ใหม่ / เข้าเกมด้วยตัวที่มีอาชีพ → จัดช่องใหม่");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
