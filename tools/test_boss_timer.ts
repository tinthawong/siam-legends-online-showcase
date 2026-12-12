// เทสต์ป้ายนับถอยหลังบอสเกิดใหม่ (ผู้ใช้ขอ 2026-10-19): บอสในแมพตาย → broadcast boss_timer (ms ≈ 60 วิ) · เข้าแมพตอนบอสยังไม่เกิด → ได้ boss_timer · มอนปกติไม่ส่ง
// รัน: node tools/run_ts.mjs tools/test_boss_timer.ts
import { addMob, addPlayer, makeRoom, openSpot, type R } from "./status_harness";
import { MOBS } from "../shared/game";
import { BOSS_RESPAWN_MS } from "../shared/constants";
import { PK_BOSS, PK_CHANNEL } from "../shared/channelConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, info?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, info ?? ""); } };
const boss = Object.keys(MOBS).find((k) => MOBS[k].boss && !MOBS[k].bossFight)!;
const normal = Object.keys(MOBS).find((k) => !MOBS[k].boss && !MOBS[k].dummy && !MOBS[k].bossFight)!;
const NOW = Date.now();
{
  const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O });
  const b: R = addMob(room, O.x + 1, O.y, { type: boss, hp: 1 }), n: R = addMob(room, O.x + 2, O.y, { type: normal, hp: 1 });
  b.hp = 0; room.killMob(b, me.p, NOW);
  const msg = me.log.find((x: R) => x.t === "boss_timer");
  ok(msg?.type === boss && msg.ms === BOSS_RESPAWN_MS, "บอสตาย → boss_timer 60 วิ", msg);
  const before = me.log.filter((x: R) => x.t === "boss_timer").length;
  n.hp = 0; room.killMob(n, me.p, NOW);
  ok(me.log.filter((x: R) => x.t === "boss_timer").length === before, "มอนปกติตาย ไม่ส่ง boss_timer");
}
// ช่อง PK (ผู้ใช้สั่ง 2026-10-26): บอสแมพตีแรง x2 · เลือด x2 · เกิด 5 นาที · มอนปกติเหมือนเดิม
{
  const room = makeRoom(); room.channel = PK_CHANNEL;
  const O = openSpot(room), me = addPlayer(room, "p1", { ...O });
  ok(room.pkBoss(boss) && !room.pkBoss(normal), "ช่อง PK: นับเฉพาะบอส");
  room.mobs.clear(); room.map = { ...room.map, zones: { [boss]: { count: 1 }, [normal]: { count: 1 } } }; room.randomCell = () => ({ x: O.x + 1, y: O.y });
  room.spawnMobs();
  const ms = [...room.mobs.values()] as R[], b = ms.find((m) => m.type === boss)!, n = ms.find((m) => m.type === normal)!;
  ok(b.maxHp === Math.round(MOBS[boss].maxHp * 2) && b.hp === b.maxHp && n.maxHp === MOBS[normal].maxHp, "เลือดบอส x2 · มอนปกติเท่าเดิม", [b.maxHp, MOBS[boss].maxHp]);
  me.p.der = { ...me.p.der, flee: 0, defPct: 0, defBonus: 0, perfectDodge: 0 };
  const hits = (m: R) => { let t = 0; for (let i = 0; i < 40; i++) { me.p.hp = me.p.maxHp = 1e9; m.nextAttackAt = 0; room.mobAttack(m, me.p, NOW); t += 1e9 - me.p.hp; } return t / 40; };
  const pk = hits(b); room.channel = 1; const nor = hits(b); room.channel = PK_CHANNEL;
  ok(Math.abs(pk / nor - PK_BOSS.atkMul) < 0.25, "ตีแรง x2", [pk, nor]);
  b.hp = 0; me.log.length = 0; room.killMob(b, me.p, NOW);
  ok(me.log.find((x: R) => x.t === "boss_timer")?.ms === 5 * 60_000, "เกิดใหม่ 5 นาที");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
