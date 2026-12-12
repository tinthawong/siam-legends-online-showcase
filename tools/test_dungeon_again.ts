// เทสต์ "เล่นอีกรอบ" ในห้องดันเจี้ยนเดิม (ผู้เล่นแจ้ง 2026-10-27 ต้องออกไปเปิดห้องใหม่ทุกรอบ): หัวหน้ากด = บอสเกิดใหม่ ปาร์ตี้เดิม กดพร้อมใหม่ · คนอื่นกด = รอหัวหน้า
// รัน: sed "s#tools/test_world_boss.ts#tools/test_dungeon_again.ts#" tools/run_test_world_boss.mjs > _r.mjs; node _r.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { MOBS } from "../shared/game";
import { emptyLog } from "../shared/quests";
import { DUNGEON_DEFS, DUNGEON_ID, dungeonTier } from "../shared/dungeon";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, extra?: unknown) => { if (c) { pass++; console.log("PASS", name); } else { fail++; console.log("  ✗", name, extra ?? ""); } };

const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }) }, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } };
const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
room.map = getMap(DUNGEON_ID);
const def = DUNGEON_DEFS.mirror, tier = dungeonTier(def, "");
room.dungeon = { inst: "t1", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "u-a", members: ["u-a", "u-b"], ready: new Set(), goAt: 0, started: true, readySig: "", def, tier };
room.spawnMobs();
const boss = [...room.mobs.values()].find((m: any) => MOBS[m.type]?.bossFight);
ok(!!boss, "ห้องถ้ำกระจกมีบอส");
const msgs: Record<string, any[]> = { a: [], b: [] };
const mk = (id: string) => ({ id, userId: "u-" + id, name: id, level: 250, dead: false, warping: false, quests: emptyLog(), x: 5, y: 5, path: [], fx: [], ws: { send: (s: string) => msgs[id].push(JSON.parse(s)) } });
const a = mk("a"), b = mk("b");
room.players.set("a", a); room.players.set("b", b);
const now = Date.now();
// บอสตาย → ชนะ
const killAll = (_t: number) => { boss.alive = false; boss.hp = 0; boss.maxHp = 22_000_000; boss.respawnAt = Infinity; };   // จำลองบอสตายร่างสุดท้าย (เลือดสูงสุดค้างค่าร่างหลัง)
killAll(now);
room.dungeon.done = true; room.dungeon.endAt = now + 30_000; room.dungeon.dmg.set("u-a", { name: "a", cls: null, dmg: 10 });
ok(!boss.alive, "บอสตายแล้ว");

// คนที่ไม่ใช่หัวหน้ากด = รอหัวหน้า (ไม่ถูกส่งกลับเอง) บอสยังไม่เกิด
room.dungeonAgain(b, now);
ok(!boss.alive && room.dungeon.done && b.dgStay === true, "สมาชิกกด = อยู่รอ ไม่เริ่มรอบใหม่", { alive: boss.alive, done: room.dungeon.done });
ok(msgs.b.some((m) => m.t === "notice" && /รอหัวหน้า/.test(m.text)), "แจ้งสมาชิกว่ารอหัวหน้า");

// สลบอยู่ = เริ่มไม่ได้
b.dead = true; room.dungeonAgain(a, now);
ok(!boss.alive && msgs.a.some((m) => m.t === "notice" && /เล่นอีกรอบไม่ได้/.test(m.text)), "มีคนสลบอยู่ = เล่นอีกรอบไม่ได้ (บอกชื่อ)");
b.dead = false;

// หัวหน้ากด = บอสเกิดใหม่ เลือดเต็ม ร่างแรก · สถานะรอบใหม่ · ทุกคนได้ dungeon_again + แผงพร้อม
msgs.a.length = 0; msgs.b.length = 0;
room.dungeonAgain(a, now + 10);
const dg = room.dungeon;
ok(boss.alive && boss.hp === boss.maxHp && boss.maxHp === MOBS[boss.type].maxHp, "บอสเกิดใหม่เลือดเต็ม (2 คน = เลือดเต็มสูตร)", { alive: boss.alive, hp: boss.hp, max: boss.maxHp });
ok(!dg.done && !dg.started && dg.endAt === 0 && dg.goAt === 0 && dg.ready.size === 0 && dg.dmg.size === 0, "สถานะรอบใหม่: ยังไม่เริ่ม รอกดพร้อม ดาเมจเริ่มนับใหม่", dg);
ok(dg.members.length === 2 && dg.members.includes("u-a") && dg.members.includes("u-b"), "สมาชิกรอบใหม่ = ทุกคนในห้อง");
ok(!a.dgStay && !b.dgStay, "ล้างสถานะ 'อยู่ต่อ'");
for (const id of ["a", "b"]) {
  ok(msgs[id].some((m) => m.t === "dungeon_again"), `${id}: ได้ dungeon_again (ปิดหน้าสรุป)`);
  ok(msgs[id].some((m) => m.t === "dg_ready_state" && m.started === false), `${id}: ได้แผงกดพร้อม`);
  ok(msgs[id].some((m) => m.t === "boss_form" && m.form === 0), `${id}: บอสกลับเป็นร่างแรก`);
  ok(msgs[id].some((m) => m.t === "spawn" && m.e.id === boss.id), `${id}: เห็นบอสเกิด`);
}
// ทุกคนพร้อม = นับถอยหลัง → เริ่ม
dg.ready.add("u-a"); dg.ready.add("u-b"); room.dgReadyCheck(now + 20);
ok(dg.goAt > 0, "ทุกคนกดพร้อม = เริ่มนับ 3 2 1");
// ระหว่างรอบ กดเล่นอีกรอบไม่มีผล
room.dungeonAgain(a, now + 30);
ok(dg.goAt > 0 && !dg.done, "ยังไม่จบรอบ = กดไม่มีผล");

// คนเดียว (อีกคนออกไปแล้ว): บอสเลือดโซโล่
killAll(now + 40); dg.done = true;
room.players.delete("b");
room.dungeonAgain(a, now + 50);
ok(boss.alive && dg.members.length === 1 && boss.maxHp === Math.max(1, Math.round(MOBS[boss.type].maxHp * room.dgHpMul())) && room.dgHpMul() !== 1, "เหลือคนเดียว: เลือดบอสแบบโซโล่", { max: boss.maxHp, mul: room.dgHpMul() });

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
