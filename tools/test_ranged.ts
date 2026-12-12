// เทสต์ระบบยิงไกล (สายปืน gun / ฤๅษี mage): ตรรกะล้วนของระยะ+เส้นสายตา · MapRoom จริง (ตรวจระยะ/กำแพง/เดินเข้าหา/สวิตช์) · ตรรกะกระสุนฝั่ง client
// ไม่ใช้ wrangler/D1 ของเกม (SQLite จริงในหน่วยความจำ) · รัน: node tools/run_test_ranged.mjs  (4 รอบ: สวิตช์ปิดทั้งหมด / อาชีพเปิด-ยิงไกลปิด / ยิงไกลเปิด-อาชีพปิด / เปิดทั้งคู่)
import { SKILL_RANGE_OVERRIDE } from "../shared/effectConfig";
import { DatabaseSync } from "node:sqlite";
import { starterSkillsUsable } from "../shared/skillConfig";
import { readdirSync, readFileSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { derive, newStats } from "../shared/game";
import { getMap } from "../shared/map";
import { NO_GEAR } from "../shared/equipment";
import { PLAYER_RANGE, cheb } from "../shared/constants";
import { CLASS_ACTIVE, CLASS_IDS } from "../shared/classConfig";
const STARTER_GONE = !starterSkillsUsable(CLASS_ACTIVE ? "muay" : null);   // ระบบอาชีพทำงาน + สวิตช์เปิด = ผู้เล่นมีอาชีพใช้หมัดรัว/หมัดทองไม่ได้ (server ปฏิเสธ)
import { PROJECTILE_PX_PER_SEC, RANGED_ACTIVE, RANGED_ENABLED, RANGED_MAX_RANGE } from "../shared/rangedConfig";
import { basicAttackRange, canShoot, hasLineOfSight, pathToShoot } from "../shared/ranged";
import { skillRangeOf } from "../shared/rangedSkill";
import { LEARNABLE } from "../shared/skillData";
import { SKILLS } from "../shared/skills";
import { SHOT_STYLE, flightMs, isShot, shotStyleOf } from "../client/src/ranged/rangedModel";
import { rangedEnabled } from "../client/src/ui/rangedFlag";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
console.log(`โหมด: RANGED_ENABLED=${RANGED_ENABLED} CLASS_ACTIVE=${CLASS_ACTIVE} → RANGED_ACTIVE=${RANGED_ACTIVE}`);
const ON = RANGED_ACTIVE;

// ======================================================================================================
// A) ตรรกะล้วน (ไม่ขึ้นกับสวิตช์)
// ======================================================================================================
group("ข้อมูล: ระยะโจมตีรายอาชีพมาจาก classes.json (ไม่ฮาร์ดโค้ด)");
{
  const raw = JSON.parse(readFileSync("shared/data/classes.json", "utf8"));
  ok(CLASS_IDS.every((c) => Number.isInteger(raw.classes[c].attackRange)), "ทุกอาชีพมี attackRange เป็นจำนวนเต็มใน classes.json");
  ok(basicAttackRange("muay") === 1 && basicAttackRange("twinblade") === 1, "muay และ twinblade = 1 (ประชิดเท่าเดิม)", [basicAttackRange("muay"), basicAttackRange("twinblade")]);
  ok(basicAttackRange("gun") === 7 && basicAttackRange("mage") === 5, "gun (พลแม่นปืน) = 7 ช่อง (2026-10-25) · mage (ฤๅษี) = 5 ช่อง", [basicAttackRange("gun"), basicAttackRange("mage")]);
  ok(basicAttackRange(null) === PLAYER_RANGE && basicAttackRange(undefined) === PLAYER_RANGE && basicAttackRange("nobody") === PLAYER_RANGE, "ไม่มีอาชีพ/ไม่รู้จัก = PLAYER_RANGE (ระยะเดิม)");
  ok(PLAYER_RANGE === 1, "PLAYER_RANGE ยังเป็น 1");
  const src = (readFileSync("shared/ranged.ts", "utf8") + readFileSync("shared/rangedSkill.ts", "utf8")).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");   // ตัดคอมเมนต์ออกก่อนตรวจ
  ok(!/=\s*5\b/.test(src) && !/return\s+5\b/.test(src), "โค้ดตรรกะไม่ฮาร์ดโค้ดเลข 5");
  ok(RANGED_MAX_RANGE >= 5 && PROJECTILE_PX_PER_SEC === 600, "เพดานระยะ ≥ 5 · ความเร็วกระสุน 600 px/วินาที");
}

group("ข้อมูล: ระยะรายสกิลใช้ตารางใน skills.json ตรง ๆ (ไม่แก้ตาราง)");
{
  const want: Record<string, number> = { muay_v1_a1: 1, muay_v1_a3: 1, gunner_v1_a1: 5, gunner_v1_a2: 5, gunner_v1_a3: 5, hermit_v1_a1: 5, hermit_v1_a2: 5, hermit_v1_a3: 5, dual_v1_a1: 1, dual_v1_a2: 1, dual_v1_a3: 3 };
  for (const [id, r] of Object.entries(want)) {
    ok(LEARNABLE.find((s) => s.id === id)?.range === r, `ตาราง: ${id}.range = ${r}`, LEARNABLE.find((s) => s.id === id)?.range);
    const eff = SKILL_RANGE_OVERRIDE[id] ?? r;   // สกิลปืนตั้งระยะทับ (effectConfig.SKILL_RANGE_OVERRIDE) · ตารางยังเป็น 5 เท่าเดิม
    ok(skillRangeOf(id, null) === eff, `skillRangeOf(${id}) = ${eff}`, skillRangeOf(id, null));
  }
  ok(skillRangeOf("dual_v1_a3", "twinblade") === 3, "ระยะสกิลมาจากตาราง ไม่ใช่ระยะตีธรรมดาของอาชีพ (ดาบคู่ a3 = 3)");
  ok(skillRangeOf("flurry", "gun") === 7 && skillRangeOf("golden_fist", "mage") === 5, "สกิลเริ่มต้น (ตารางไม่มี range) ของสายปืน/ฤๅษี = ระยะตีธรรมดาของอาชีพ (5)");
  ok(skillRangeOf("flurry", "muay") === 1 && skillRangeOf("golden_fist", "twinblade") === 1 && skillRangeOf("flurry", null) === 1, "สกิลเริ่มต้นของมวย/ดาบคู่/ไม่มีอาชีพ = 1 เท่าเดิม");
  ok(skillRangeOf("ไม่มีสกิลนี้", "gun") === 7, "สกิลที่ไม่รู้จัก → ระยะตีธรรมดาของอาชีพ");
  ok(Object.keys(SKILLS).join() === "flurry,golden_fist", "SKILLS (สกิลเริ่มต้น) ไม่ถูกแก้");
}

group("เส้นสายตา: hasLineOfSight / canShoot (ช่องเดินไม่ได้ทุกชนิดกั้นเส้นยิง)");
{
  const open = () => true;
  const wall = (cells: [number, number][]) => (x: number, y: number) => !cells.some(([a, b]) => a === x && b === y);
  ok(hasLineOfSight(open, 0, 0, 5, 0) && hasLineOfSight(open, 0, 0, 0, 5) && hasLineOfSight(open, 0, 0, 4, 4) && hasLineOfSight(open, 0, 0, 5, 2), "ที่โล่ง เห็นกันทุกแนว (ตรง/ทแยง/เฉียง)");
  ok(!hasLineOfSight(wall([[3, 0]]), 0, 0, 5, 0), "กำแพงบนเส้นตรง → บัง");
  ok(!hasLineOfSight(wall([[2, 2]]), 0, 0, 4, 4), "กำแพงบนเส้นทแยง → บัง");
  ok(hasLineOfSight(wall([[3, 3]]), 0, 0, 5, 0), "กำแพงนอกเส้น → ไม่บัง");
  ok(hasLineOfSight(wall([[0, 0], [5, 0]]), 0, 0, 5, 0), "ช่องต้นทาง/ปลายทางไม่นับเป็นสิ่งกีดขวาง");
  ok(!hasLineOfSight(wall([[1, 0], [0, 1]]), 0, 0, 3, 3), "ลอดช่องแคบเฉียงระหว่างของทึบสองก้อน → บัง (ตรงกับเดินทะลุมุมไม่ได้)");
  ok(hasLineOfSight(wall([[1, 0]]), 0, 0, 3, 3), "มุมเปิดด้านเดียว → ผ่าน");
  let monotone = true;
  for (let i = 0; i < 60; i++) {
    const a = [i % 7, (i * 3) % 5], b = [(i * 5) % 9 + 1, (i * 7) % 6 + 1], w = wall([[(i % 4) + 2, (i % 3) + 1]]);
    if (hasLineOfSight(w, a[0], a[1], b[0], b[1]) && !hasLineOfSight(open, a[0], a[1], b[0], b[1])) monotone = false;
  }
  ok(monotone, "เพิ่มกำแพงแล้วไม่ทำให้เห็นกันมากขึ้น");
  ok(canShoot(open, 0, 0, 5, 0, 5) && !canShoot(open, 0, 0, 6, 0, 5), "ในระยะ 5 ยิงได้ · 6 ไม่ได้");
  ok(!canShoot(wall([[2, 0]]), 0, 0, 5, 0, 5), "ในระยะแต่มีกำแพง → ไม่ได้");
  ok(canShoot(wall([[1, 0], [0, 1]]), 0, 0, 1, 1, 5) && canShoot(wall([[1, 0], [0, 1]]), 0, 0, 1, 1, 1), "ติดกัน (ทแยง) ตีได้เสมอ ไม่ตรวจสายตา (เท่ากติกาประชิดเดิม)");
  ok(!canShoot(open, 0, 0, 2, 0, 1) && canShoot(open, 0, 0, 1, 1, 1), "ระยะ 1 (ประชิด): ห่าง 2 ไม่ได้ · ติดกันได้");
}

group("แมพจริง ban-pak-ao: หาสนามทดสอบ (แถวโล่ง / แถวมีกำแพง) และ pathToShoot");
const map = getMap("ban-pak-ao");
const W = (x: number, y: number) => map.isWalkable(x, y);
const findRow = (pred: (x: number, y: number) => boolean) => { for (let y = 3; y < map.H - 3; y++) for (let x = 3; x < map.W - 14; x++) if (pred(x, y)) return { x, y }; return null; };
// แถวโล่ง: 12 ช่องติดกันเดินได้ทั้งหมด (รวมแถวบน/ล่างอีก 1 แถว)
const OPEN = findRow((x, y) => Array.from({ length: 12 }, (_, i) => i).every((i) => W(x + i, y) && W(x + i, y - 1) && W(x + i, y + 1)))!;
// แถวมีกำแพง: ตัวยิงที่ช่อง x เดินได้ ช่อง x+2 เดินไม่ได้ ช่อง x+5 (เป้า) เดินได้ → เส้นตรงแนวนอนโดนกำแพงแน่
const WALL = findRow((x, y) => W(x, y) && W(x + 1, y) && !W(x + 2, y) && W(x + 3, y) && W(x + 4, y) && W(x + 5, y) && W(x + 6, y) && W(x - 1, y))!;
ok(!!OPEN && !!WALL, "หาสนามทดสอบในแมพจริงเจอ", { OPEN, WALL });
{
  ok(hasLineOfSight(W, OPEN.x, OPEN.y, OPEN.x + 5, OPEN.y), "แถวโล่งในแมพจริง: เห็นกัน");
  ok(!hasLineOfSight(W, WALL.x, WALL.y, WALL.x + 5, WALL.y) && !canShoot(W, WALL.x, WALL.y, WALL.x + 5, WALL.y, 5), "แถวกำแพงในแมพจริง: เห็นไม่ได้ ทั้งที่ห่าง 5", WALL);
  const far = pathToShoot(map, OPEN.x, OPEN.y, OPEN.x + 10, OPEN.y, 5)!;
  const end = far.length ? far[far.length - 1] : { x: OPEN.x, y: OPEN.y };
  ok(!!far && cheb(end.x, end.y, OPEN.x + 10, OPEN.y) === 5, "pathToShoot: เดินไปหยุดที่ระยะ 5 พอดี ไม่เดินชิด", end);
  ok(pathToShoot(map, OPEN.x + 5, OPEN.y, OPEN.x + 10, OPEN.y, 5)!.length === 0, "อยู่ในระยะ+เห็นเป้าแล้ว: ไม่ต้องเดิน");
  const around = pathToShoot(map, WALL.x, WALL.y, WALL.x + 5, WALL.y, 5)!;
  const e2 = around.length ? around[around.length - 1] : { x: WALL.x, y: WALL.y };
  ok(!!around && around.length > 0 && canShoot(W, e2.x, e2.y, WALL.x + 5, WALL.y, 5), "ติดกำแพง: pathToShoot เดินไปช่องที่เห็นเป้า", e2);
}

group("ตรรกะกระสุนฝั่ง client (rangedModel)");
{
  ok(SHOT_STYLE.gun.glow === 0xffc62a && ((SHOT_STYLE.gun.glow >> 16) & 255) > 200 && (SHOT_STYLE.gun.glow & 255) < 100, "ปืน = เหลือง");
  const mg = SHOT_STYLE.mage;
  ok((mg.glow & 255) > 200 && ((mg.glow >> 16) & 255) < 160 && mg.core === 0xffffff, "ฤๅษี = ฟ้า + แกนขาว");
  ok(SHOT_STYLE.gun.glow !== SHOT_STYLE.mage.glow, "สีสองอาชีพต่างกัน");
  ok(!!shotStyleOf("gun") && !!shotStyleOf("mage") && shotStyleOf("muay") === null && shotStyleOf("twinblade") === null && shotStyleOf(null) === null && shotStyleOf(undefined) === null, "เฉพาะ gun/mage มีกระสุน · muay/twinblade/ไม่มีอาชีพ ไม่มี");
  ok(isShot("gun", 0, 0, 5, 0) && isShot("mage", 0, 0, 2, 2) && !isShot("gun", 0, 0, 1, 1) && !isShot("muay", 0, 0, 5, 0) && !isShot(null, 0, 0, 5, 0), "ยิงเมื่อเป็นสายยิงและห่างเกินประชิด · ปืนตีประชิด/มวย ไม่มีกระสุน");
  ok(flightMs(600) === 1000 && flightMs(300) === 500 && flightMs(160) === 267 && flightMs(1200) === 2000, "ความเร็วคงที่ 600 px/วินาที: 600px=1000ms · 300=500 · 160=267", [flightMs(600), flightMs(300), flightMs(160)]);
  ok(flightMs(0) === 1 && flightMs(-5) === 1 && flightMs(100, 100) === 1000, "ระยะ 0/ติดลบ ยังเป็น ≥1ms (0 = ไม่มีกระสุน) · ความเร็วเปลี่ยนได้");
  ok(Math.abs(flightMs(200) * 2 - flightMs(400)) <= 1, "เวลาบินเป็นสัดส่วนกับระยะ (ความเร็วคงที่)");
  ok(rangedEnabled("?ranged=1") && rangedEnabled("?class=1&ranged=1") && rangedEnabled("") && rangedEnabled("?ranged=true") && rangedEnabled("?class=1") && !rangedEnabled("?ranged=0"), "รอบ 2: ธง ranged เปิดเริ่มต้น ปิดด้วย ?ranged=0 เท่านั้น");
}

// ======================================================================================================
// B) MapRoom จริง
// ======================================================================================================
const D1_MAX_VARS = 100;
type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> };
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => { if (v.length > D1_MAX_VARS) throw new Error("D1_ERROR: too many SQL variables"); return mk(sql, v.map((x) => (x === undefined ? null : x))); },
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  return { prepare: (sql: string) => mk(sql), batch: async (stmts: S[]) => { for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[])); } };
}
const settle = () => new Promise<void>((r) => setTimeout(r, 2));

/** ห้อง + ผู้เล่น 1 คน (ไม่ผ่าน fetch/WebSocketPair) · cls = อาชีพที่ server รู้ (p.cls) · mob = มอนเป้าหมายตั้งตำแหน่งได้ */
async function setup(cls: string | null, from: { x: number; y: number }, mobAt: { x: number; y: number }, level = 12) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: makeDb() } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  room.spawnMobs();
  for (const m of room.mobs.values()) { m.alive = false; m.respawnAt = Infinity; }   // เก็บมอนอื่นออก เหลือเป้าเดียว (เทสต์ไม่รัน AI มอน)
  const mob = [...room.mobs.values()].find((x: any) => x.type === "mud_crab") as Record<string, any>;
  mob.alive = true; mob.hp = mob.maxHp = 1e9; mob.x = mobAt.x; mob.y = mobAt.y; mob.path = []; mob.aggro = null;
  const log: Record<string, any>[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
  const st = newStats(), der = derive(level, st, NO_GEAR);
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: "u1", x: from.x, y: from.y, hp: der.maxHp, maxHp: der.maxHp, sp: 200, maxSp: 200, level, dead: false,
    ws, der: { ...der, atk: 100, hit: 999, crit: 0, aspdMs: 500 }, st: { ...st }, points: 0, gear: NO_GEAR, money: 0, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), coat: null,
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", dashEndAt: 0, saved: { x: 1 }, moveMs: 150, nextStepAt: 0, nextAttackAt: 0, chaseKey: null, pickup: null, talk: null,
    cls,
  };
  room.players.set(p.id, p);
  const errors: unknown[] = [];
  const send = async (msg: unknown) => { try { await room.webSocketMessage(ws, JSON.stringify(msg)); } catch (e) { errors.push(e); } await settle(); };
  let now = 1_000_000;
  /** เดิน tick ของผู้เล่นตามลำดับจริง (advance → updatePlayer) ทีละ 100ms */
  const tick = (n: number) => { for (let i = 0; i < n; i++) { now += 100; room.advance(p, now); room.updatePlayer(p, now); } };
  const hits = () => log.filter((x) => (x.t === "hit" || x.t === "skill_hit") && x.src === "p1");
  const dist = () => cheb(p.x, p.y, mob.x, mob.y);
  return { room, p, mob, log, send, tick, hits, dist, errors };
}
const at = (dx: number, dy = 0) => ({ x: OPEN.x + dx, y: OPEN.y + dy });
const origErr = console.error; console.error = (...a: unknown[]) => { if (String(a[0]).includes("failed")) return; origErr(...a); };

group("server: พลแม่นปืน (gun) ยิงในระยะ 5 โดยไม่ต้องเดินชิด");
{
  const t = await setup("gun", at(0), at(5));
  await t.send({ t: "attack", target: t.mob.id });
  t.tick(1);
  if (ON) {
    ok(t.hits().length === 1, "ห่าง 5 ช่อง เห็นกัน: ยิงทันที 1 ครั้ง", t.hits().length);
    ok(t.p.x === OPEN.x && t.p.path.length === 0, "ยืนที่เดิม ไม่เดินเข้าหา");
    ok(t.mob.hp < 1e9, "มอนเสียเลือด (server คิดดาเมจเอง)");
  } else {
    ok(t.hits().length === 0, "สวิตช์ปิด: ห่าง 5 ช่อง ยังไม่ยิง (ระยะ 1 เท่าเดิม)");
    ok(t.p.path.length > 0, "สวิตช์ปิด: เดินเข้าหา");
  }
}

group("server: เป้าเกินระยะ — ห่าง 6/8/10 ช่องถูกปฏิเสธ (ไม่ยิง) แล้วเดินเข้าไปหยุดที่ขอบระยะ");
for (const [cls, R, d] of [["mage", 5, 6], ["mage", 5, 8], ["mage", 5, 10], ["gun", 7, 9]] as const) {   // ปืน 7 ช่อง (2026-10-25) · ฤๅษี 5
  const t = await setup(cls, at(0), at(d));
  await t.send({ t: "attack", target: t.mob.id });
  t.tick(1);
  ok(t.hits().length === 0, `ห่าง ${d}: ยังไม่ยิงในจังหวะแรก (เกินระยะ ${R})`, t.hits().length);
  ok(t.p.path.length > 0, `ห่าง ${d}: สั่งเดินเข้าหา`);
  const moved = t.log.filter((x) => x.t === "move" && x.id === "p1").pop();
  const endCell = moved?.path?.[moved.path.length - 1];
  if (ON) ok(!!endCell && cheb(endCell.x, endCell.y, t.mob.x, t.mob.y) === R, `${cls} ห่าง ${d}: เส้นทางที่ broadcast ให้ client จบที่ระยะ ${R} (ไม่ใช่เดินชิดแล้วค่อยถูกหยุด)`, endCell);
  t.tick(60);
  if (ON) {
    ok(t.dist() === R, `${cls} ห่าง ${d}: หยุดที่ระยะ ${R} ไม่เดินชิด (ระยะจริง ${t.dist()})`, t.dist());
    ok(t.hits().length > 0 && t.p.path.length === 0, `ห่าง ${d}: ถึงระยะแล้วยิง`, t.hits().length);
  } else {
    ok(t.dist() <= 1, `สวิตช์ปิด ห่าง ${d}: เดินจนชิดแล้วค่อยตี (เหมือนเดิม) ระยะ ${t.dist()}`);
  }
}

group("server: ยิงผ่านกำแพงถูกปฏิเสธ (ในระยะแต่ไม่เห็นเป้า) — เดินอ้อมไปช่องที่เห็นก่อนยิง");
{
  const t = await setup("gun", { x: WALL.x, y: WALL.y }, { x: WALL.x + 5, y: WALL.y });
  await t.send({ t: "attack", target: t.mob.id });
  t.tick(1);
  ok(!hasLineOfSight(W, WALL.x, WALL.y, WALL.x + 5, WALL.y), "ยืนยัน: ตำแหน่งเริ่มถูกกำแพงบังจริง");
  ok(t.hits().length === 0, "ห่าง 5 แต่มีกำแพงคั่น: ไม่ยิง", t.hits().length);
  ok(t.p.path.length > 0, "สั่งเดินหาช่องที่เห็นเป้า");
  const mv = t.log.filter((x) => x.t === "move" && x.id === "p1").pop();
  const ec = mv?.path?.[mv.path.length - 1];
  if (ON) ok(!!ec && canShoot(W, ec.x, ec.y, t.mob.x, t.mob.y, 5) && cheb(ec.x, ec.y, t.mob.x, t.mob.y) > 1, "เส้นทางที่ broadcast จบที่ช่องแรกที่ยิงเป้าได้ (ในระยะ+เห็นเป้า) ไม่เดินชิด", ec);
  t.tick(120);
  if (ON) {
    ok(t.hits().length > 0, "เดินไปช่องที่เห็นเป้าแล้วจึงยิง", t.hits().length);
    ok(hasLineOfSight(W, t.p.x, t.p.y, t.mob.x, t.mob.y) && t.dist() <= 5, "ตำแหน่งที่ยิง: อยู่ในระยะและเห็นเป้า", { x: t.p.x, y: t.p.y });
  }
}

group("server: ชั้นป้องกันที่สอง — เรียก attack()/castSkill() ตรง ๆ นอกระยะหรือติดกำแพง ไม่มีผล");
{
  const far = await setup("gun", at(0), at(9));
  far.room.attack(far.p, far.mob, 5_000_000);
  if (ON) ok(far.hits().length === 0 && far.mob.hp === 1e9, "attack() ห่าง 9: ไม่ยิง ไม่เสียเลือดมอน");
  else ok(far.hits().length === 1, "สวิตช์ปิด: attack() เหมือนเดิม (ไม่เพิ่มด่านตรวจ)");
  const wall = await setup("gun", { x: WALL.x, y: WALL.y }, { x: WALL.x + 5, y: WALL.y });
  wall.room.attack(wall.p, wall.mob, 5_000_000);
  if (ON) ok(wall.hits().length === 0, "attack() ติดกำแพง: ไม่ยิง");
  const sk = await setup("gun", at(0), at(9));
  sk.p.skill = "flurry";
  sk.room.castSkill(sk.p, sk.mob, 5_000_000);
  if (ON) ok(sk.hits().length === 0 && sk.p.sp === 200 && !sk.p.skillReady.flurry, "castSkill() ห่าง 9: ไม่ใช้สกิล ไม่เสีย SP ไม่ติดคูลดาวน์");
}

group("server: อาชีพประชิดใช้ระยะไกลไม่ได้ (muay / twinblade / ไม่มีอาชีพ)");
for (const cls of ["muay", "twinblade", null, "ไม่รู้จัก"]) {
  const t = await setup(cls, at(0), at(5));
  await t.send({ t: "attack", target: t.mob.id });
  t.tick(1);
  ok(t.hits().length === 0, `${cls ?? "ไม่มีอาชีพ"}: ห่าง 5 ไม่ยิง`, t.hits().length);
  const t2 = await setup(cls, at(0), at(2));
  await t2.send({ t: "attack", target: t2.mob.id });
  t2.tick(1);
  ok(t2.hits().length === 0 && t2.p.path.length > 0, `${cls ?? "ไม่มีอาชีพ"}: ห่าง 2 ก็ไม่ยิง ต้องเดินเข้าไปก่อน`);
  t2.tick(40);
  ok(t2.dist() <= 1 && t2.hits().length > 0, `${cls ?? "ไม่มีอาชีพ"}: เดินชิดแล้วจึงตี (เท่าเดิม)`, t2.dist());
}

group("server: ฤๅษี (mage) ยิงไกลเหมือนกัน + สกิลยิงจากระยะไกลได้");
{
  const t = await setup("mage", at(0), at(5));
  await t.send({ t: "attack", target: t.mob.id });
  t.tick(1);
  ok(t.hits().length === (ON ? 1 : 0), `ฤๅษี ห่าง 5: ${ON ? "ยิง" : "ไม่ยิง (สวิตช์ปิด)"}`);
  for (const cls of ["gun", "mage"]) {
    const s = await setup(cls, at(0), at(5));
    await s.send({ t: "skill", id: "flurry", target: s.mob.id });
    s.tick(1);
    const sh = s.log.find((x) => x.t === "skill_hit");
    ok(STARTER_GONE ? !sh && s.p.sp === 200 : ON ? !!sh && sh.hits.length === 4 && s.p.sp === 200 - 6 : !sh, `${cls} ใช้หมัดรัวห่าง 5: ${ON ? "ออกฤทธิ์ทันที (ระยะสกิล 5) หัก SP" : "ยังไม่ออก ต้องเดินเข้า"}`, sh);
  }
  const m = await setup("muay", at(0), at(3));
  await m.send({ t: "skill", id: "flurry", target: m.mob.id });
  m.tick(1);
  ok(!m.log.some((x) => x.t === "skill_hit"), "มวยใช้หมัดรัวห่าง 3: ยังไม่ออก (ระยะ 1)");
  m.tick(40);
  ok(STARTER_GONE ? !m.log.some((x) => x.t === "skill_hit") : m.log.some((x) => x.t === "skill_hit") && m.dist() <= 1, "มวยเดินชิดแล้วจึงใช้สกิล (หมัดรัวหลังมีอาชีพ server ปฏิเสธ: ไม่ออกเลย)", m.dist());
}

group("server: ห้ามเชื่อ client เรื่องระยะ/อาชีพ (ฟิลด์แปลกในข้อความไม่มีผล)");
{
  const t = await setup("muay", at(0), at(5));
  await t.send({ t: "attack", target: t.mob.id, range: 99, cls: "gun", dist: 0, x: t.mob.x, y: t.mob.y, attackRange: 99 });
  t.tick(1);
  ok(t.hits().length === 0 && t.p.cls === "muay", "มวยโกหกว่า range:99 cls:gun → ไม่ยิง อาชีพไม่เปลี่ยน");
  await t.send({ t: "skill", id: "flurry", target: t.mob.id, range: 99, cls: "gun" });
  t.tick(1);
  ok(!t.log.some((x) => x.t === "skill_hit"), "สกิลก็ไม่เชื่อ range จาก client");
  const g = await setup("gun", at(0), at(9));
  await g.send({ t: "attack", target: g.mob.id, range: 99, dist: 1 });
  g.tick(1);
  ok(g.hits().length === 0, "ปืนโกหก dist:1 range:99 ที่ห่าง 9 → ไม่ยิง");
}

group("server: ตี/ยิงมอนที่ตายแล้วหรือไม่มีจริง ไม่พัง");
{
  const t = await setup("gun", at(0), at(3));
  await t.send({ t: "attack", target: "ไม่มีมอนนี้" });
  t.mob.alive = false;
  await t.send({ t: "attack", target: t.mob.id });
  t.tick(3);
  ok(t.hits().length === 0 && t.errors.length === 0, "เป้าไม่มี/ตายแล้ว: ไม่ยิง ไม่มี error", t.errors);
}

group("สวิตช์: ไฟล์จริงปิดไว้");
{
  const src = readFileSync("shared/rangedConfig.ts", "utf8");
  ok(/export const RANGED_ENABLED = true;/.test(src), "shared/rangedConfig.ts: RANGED_ENABLED = true (release/round2 เปิดให้เพื่อนทดสอบ · รอบปิดใช้ --all-off)");
  ok(/RANGED_ACTIVE: boolean = RANGED_ENABLED && CLASS_ACTIVE;/.test(src), "RANGED_ACTIVE = เปิดสวิตช์ และ ระบบอาชีพทำงาน");
  ok(ON === (RANGED_ENABLED && CLASS_ACTIVE), "RANGED_ACTIVE ตรงกับสวิตช์ในบันเดิลนี้");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
