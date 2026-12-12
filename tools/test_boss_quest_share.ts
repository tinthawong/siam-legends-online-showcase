// เทสต์เควสล่าบอสนับให้ทุกคนที่ร่วมตี (ผู้ใช้แจ้ง 2026-10-21: ตีตะกวดเฒ่าแล้วเควส q119 ไม่ผ่าน เพราะเดิมนับเฉพาะคนตีปิด)
// รัน: node <runt.mjs> tools/test_boss_quest_share.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { MOBS, derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const mkSt = (): any => ({ bind: () => mkSt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => mkSt(), batch: async () => [] } } as never) as unknown as Record<string, any>;
room.map = getMap("ban-pak-ao");
const mkP = (id: string) => {
  const st = newStats(), der = derive(14, st, NO_GEAR), log: any[] = [];
  const p: Record<string, any> = { id, kind: "player", name: id, userId: "u-" + id, x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 14, dead: false,
    ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, st, points: 0, gear: NO_GEAR, money: 0, quests: { active: { q119: 0 }, done: [] }, inv: new Map(), items: [], equip: {}, exp: 0, path: [], target: null, auto: false, skillReady: {}, party: null, dashEndAt: 0, cls: null };
  room.players.set(id, p); return p;
};
const a = mkP("a"), b = mkP("b"), c = mkP("c");
const day = (await import("../shared/dailyQuest")).dailyKey(Date.now());
for (const q of [a, b, c]) { q.level = 40; q.quests.daily = { day, boss: "monitor_lizard", el: "fire", kills: 0, claimed: false }; }   // เควสประจำวันล่าบอสตัวเดียวกัน (a/b/c ไม่ได้อยู่ปาร์ตี้เดียวกัน)
room.spawnMobs();
const boss: any = [...room.mobs.values()].find((m: any) => m.type === "monitor_lizard");
ok(!!boss && !!MOBS.monitor_lizard?.boss, "ตะกวดเฒ่าเกิดในบ้านปากอ่าว และเป็นบอส");
room.markHit(boss, a); room.markHit(boss, b);   // a และ b ตีโดน · c ไม่ได้ตี
boss.hp = 0; room.killMob(boss, b, Date.now());   // b ตีปิด
ok(b.quests.active.q119 === 1, "คนตีปิดได้นับ", b.quests.active);
ok(a.quests.active.q119 === 1, "คนที่ร่วมตีแต่ไม่ได้ตีปิดได้นับด้วย", a.quests.active);
ok(c.quests.active.q119 === 0, "คนที่ไม่ได้ตีไม่ได้นับ", c.quests.active);
ok(boss.hitBy === undefined, "ล้างรายชื่อคนตีตอนบอสตาย");
ok(a.quests.daily.kills === 1 && b.quests.daily.kills === 1, "เควสประจำวันล่าบอส: คนร่วมตี (ไม่อยู่ปาร์ตี้) ได้นับด้วย", [a.quests.daily, b.quests.daily]);
ok(c.quests.daily.kills === 0, "เควสประจำวันล่าบอส: คนไม่ได้ตีไม่ได้นับ", c.quests.daily);
const mob: any = [...room.mobs.values()].find((m: any) => !MOBS[m.type].boss);
room.markHit(mob, a);
ok(mob.hitBy === undefined, "มอนทั่วไปไม่เก็บรายชื่อ (นับเฉพาะคนตีปิดเหมือนเดิม)");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
