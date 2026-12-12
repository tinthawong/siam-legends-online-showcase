// เทสต์สกิลบอส (shared/mobSkills.ts + MapRoom.mobCastStart/mobCastTick) · รัน: node tools/run_ts.mjs tools/test_mob_skill.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, STAT_START } from "../shared/game";
import { emptyLog } from "../shared/quests";
import { MOB_SKILLS, MOB_SKILL_FIRST_MS, mobSkillReach } from "../shared/mobSkills";
import { MOBS } from "../shared/game";
import { existsSync, readFileSync } from "node:fs";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
type Msg = Record<string, any> & { t: string };

const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }) } };
const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
room.map = getMap("khao-rahu");
const bus: Msg[] = [];
room.broadcast = (m: Msg) => bus.push(m);
room.stats = () => ({});
const mkPlayer = (id: string, x: number, y: number, hp = 99999) => {
  const log: Msg[] = [];
  const der = derive(220, { str: STAT_START, agi: STAT_START, vit: STAT_START, int: STAT_START, dex: STAT_START, luk: STAT_START });
  const p: Record<string, any> = { id, kind: "player", name: id, userId: "u-" + id, x, y, hp, maxHp: hp, sp: 10, maxSp: 50, level: 220, exp: 0, dead: false, cls: null,
    ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, st: { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }, points: 0, money: 0, path: [], nextStepAt: 0, quests: emptyLog(), inv: new Map(), items: [], gearRemoved: new Set(), skillReady: {} };
  room.players.set(id, p);
  return { p, log };
};
const boss: Record<string, any> = { kind: "mob", id: "boss", type: "rahu_asura", alive: true, x: 36, y: 5, path: [], nextAttackAt: 0, nextStepAt: 0, aggro: "near", aggroFrom: { x: 36, y: 5 }, chaseKey: null, elem: { lavaUntil: 0, frozenUntil: 0 }, auraRefreshed: new Set() };
room.mobs.set("boss", boss);

ok(MOB_SKILLS.rahu_asura.length === 2 && mobSkillReach("rahu_asura") === 7 && mobSkillReach("mud_crab") === 0, "รัศมีร่ายไกลสุด = 7 · มอนธรรมดาไม่มีสกิล");
ok(MOB_SKILLS.rahu_asura.every((s) => s.windupMs < s.animMs && existsSync(`client/public/sprites/monsters/rahu-asura/${s.anim}_0.png`)), "ทุกสกิลมีภาพท่าและจังหวะดาเมจอยู่ในท่า");
const sheet = JSON.parse(readFileSync("client/public/sprites/monsters/rahu-asura/sheet.json", "utf8"));
ok(MOB_SKILLS.rahu_asura.every((s) => sheet.animations[s.anim]?.frames.length * sheet.animations[s.anim]?.frameMs === s.animMs), "animMs ตรงกับ sheet.json (เฟรม × ms)");

const near = mkPlayer("near", 37, 6), far = mkPlayer("far", 36, 20);
const t0 = 1_000_000;
ok(room.mobCastStart(boss, near.p, t0) === false && !boss.cast, "ยังไม่ถึงเวลาร่ายครั้งแรก (3 วิหลังโดนตี)");
const t1 = t0 + MOB_SKILL_FIRST_MS + 1;
ok(room.mobCastStart(boss, near.p, t1) === true && !!boss.cast, "เป้าอยู่ในรัศมี + ถึงเวลา → เริ่มร่าย");
const ms = bus.find((m) => m.t === "mob_skill");
ok(!!ms && ms.id === "boss" && ["skill1", "skill2"].includes(ms.anim) && ms.radius >= 5 && ms.x === 36 && ms.y === 5, "ส่ง mob_skill (ท่า/รัศมี/ตำแหน่ง)", ms);
ok(room.mobCastStart(boss, near.p, t1 + 10) === false, "ร่ายอยู่ ร่ายซ้อนไม่ได้");
const hpBefore = near.p.hp, hpFar = far.p.hp;
room.mobCastTick(boss, t1 + boss.cast.skill.windupMs - 50);
ok(near.p.hp === hpBefore, "ก่อนจังหวะดาเมจ ยังไม่เสียเลือด (เวลาเดินหนี)");
// ผู้เล่นเดินหนีออกนอกวงทันเวลา
near.p.x = 36; near.p.y = 20;
room.mobCastTick(boss, t1 + boss.cast.skill.windupMs + 5);
ok(near.p.hp === hpBefore, "เดินหนีออกนอกวงก่อนจังหวะดาเมจ = ไม่โดน");
ok(boss.cast.done === true, "จังหวะดาเมจเกิดครั้งเดียว");
room.mobCastTick(boss, t1 + boss.cast.skill.animMs + 5);
ok(boss.cast === undefined, "จบท่า → ล้างสถานะร่าย");
// ร่ายรอบใหม่ (สกิลที่ใช้ไปแล้วติดคูลดาวน์) แล้วยืนในวงรับดาเมจ
near.p.x = 37; near.p.y = 6; bus.length = 0;
const t2 = t1 + 20000;
ok(room.mobCastStart(boss, near.p, t2) === true, "พ้นคูลดาวน์ → ร่ายรอบสอง");
room.mobCastTick(boss, t2 + boss.cast.skill.windupMs + 1);
const hit = bus.find((m) => m.t === "hit" && m.dst === "near");
ok(near.p.hp < hpBefore && !!hit && hit.skill === true && hit.src === "boss" && hit.hp === near.p.hp, "ยืนในวง → โดนดาเมจ + ข้อความ hit ติดธง skill", [near.p.hp, hit]);
const expect = (MOBS.rahu_asura.atk ?? 1) * boss.cast.skill.mult;
ok(hpBefore - near.p.hp > 0 && hpBefore - near.p.hp <= expect * 1.25, "ดาเมจ ≈ ATK × ตัวคูณ (ความแปรปรวนของสูตรตี ≤ +25%)", [hpBefore - near.p.hp, expect]);
ok(far.p.hp === hpFar, "คนอยู่นอกวงไม่โดน");
// การ์ดลดดาเมจกายภาพมีผลกับท่าบอสแมพด้วย (เดิมไม่ผ่าน cardIn ตรวจบั๊ก 2026-11-15)
const carded = mkPlayer("carded", 37, 6); carded.p.cardMods = { physReducePct: 60, elemRes: {} };
const hpC = carded.p.hp;
boss.cast = { skill: MOB_SKILLS.rahu_asura[0], at: 0, endAt: 1, done: false, x: 36, y: 5 };
room.mobCastTick(boss, 5);
const expC = (MOBS.rahu_asura.atk ?? 1) * MOB_SKILLS.rahu_asura[0].mult;
ok(hpC - carded.p.hp > 0 && hpC - carded.p.hp <= expC * 1.25 * 0.4 + 1, "การ์ดลดดาเมจกายภาพ 60% = ท่าบอสเหลือ ≤ 40%", [hpC - carded.p.hp, expC]);
room.players.delete("carded");
// ตายด้วยสกิล
const weak = mkPlayer("weak", 36, 6, 1);
boss.cast = { skill: MOB_SKILLS.rahu_asura[0], at: 0, endAt: 1, done: false, x: 36, y: 5 };
room.mobCastTick(boss, 5);
ok(weak.p.dead === true && bus.some((m) => m.t === "dead" && m.id === "weak" && /ใช้ จันทรุปราคา/.test(m.cause)), "เลือดหมดจากสกิล → สลบ + ข้อความสาเหตุ");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
