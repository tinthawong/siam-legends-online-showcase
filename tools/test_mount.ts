// เทสต์สัตว์ขี่ (ผู้ใช้สั่ง 2026-11-01): มีเฉพาะ GM · ขี่แล้วเร็วขึ้น 30% · ขึ้นขี่ตอนสู้ไม่ได้ · ตี/สลบ = ลง · ชุดอาน (สีแรกฟรี · สีอื่นต้องมีไอเทม) · ชุดอานในร้านทองซื้อได้เฉพาะคนมีควาย
// รัน: node tools/run_ts.mjs tools/test_mount.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { MOBS, derive, newStats, classMoveMs } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { PLAYER_MOVE_MS } from "../shared/constants";
import { MOUNT_ID, MOUNT_SPEED_PCT, ROOSTER_ID, ROOSTER_RENT_ITEM, ROOSTER_SKIN, SADDLE_FREE, mountMoveMs, saddleOfItem, saddleItem } from "../shared/mountConfig";
import { ROOSTER_IN_MALL, mallProductById } from "../shared/mallConfig";
import { ITEMS } from "../shared/items";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const group = (n: string) => console.log("•", n);
const GM = "00000000-0000-0000-0000-0000000000a1", USER = "00000000-0000-0000-0000-00000000abcd";

group("ค่าคงที่/ร้านทอง/ไอเทม");
ok(mountMoveMs(150, false) === 150 && mountMoveMs(150, true) === Math.round(150 / (1 + MOUNT_SPEED_PCT / 100)), "ขี่ = ms/1.2 (เร็วขึ้น 20%)", mountMoveMs(150, true));
ok(MOUNT_SPEED_PCT === 20, "ความเร็ว +20% (ผู้ใช้ปรับจาก 30)");
const saddleProducts = ["naga", "moon", "fire", "water", "wind", "earth", "light", "dark", "enh"].map((k) => mallProductById(`saddle_${k}`));
ok(saddleProducts.every((p) => !p), "ชุดอาน 9 สี: เอาออกจากร้านทอง (ผู้ใช้สั่ง 2026-11-02 · คนมีควายใช้ได้ทุกสี)", saddleProducts.map((p) => p?.id));
ok(!mallProductById(`saddle_${SADDLE_FREE}`), "สีแรก (ลงรักปิดทอง) ไม่ขายในร้าน (ได้พร้อมควาย)");
ok(["naga", "enh"].every((k) => ITEMS[`saddle_${k}`]?.saddle && ITEMS[`saddle_${k}`]?.mall), "ไอเทมชุดอาน kind use · แท็บมอล");
ok(saddleOfItem("saddle_fire") === "fire" && saddleOfItem("saddle_lacquer") === null && saddleOfItem("x") === null, "saddleOfItem");

function mk(userId: string) {
  const mkSt = (): any => ({ bind: () => mkSt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => mkSt(), batch: async () => [] } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: any[] = [], all: any[] = [];
  const st = newStats(), der = derive(20, st, NO_GEAR);
  const p: Record<string, any> = { id: "p1", kind: "player", name: "t", userId, x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false, ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, st: { ...st }, points: 0, gear: NO_GEAR, money: 1000, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", moveMs: PLAYER_MOVE_MS, nextAttackAt: 0, cls: null };
  room.players.set("p1", p);
  const bc = room.broadcast.bind(room); room.broadcast = (m: any, ex?: string) => { all.push(m); return bc(m, ex); };
  return { room, p, log, all, send: (m: any) => room.handleMessage(p.ws, JSON.stringify(m)) };
}
const last = (log: any[], t: string) => [...log].reverse().find((m) => m.t === t);
const T = Date.now();

group("ร้านทอง: ชุดอานซื้อได้เฉพาะคนมีควาย");
await (async () => {
  const u = mk(USER);
  u.room.env = { DB: {} };
  u.room.playerOf = () => u.p;
  await u.send({ t: "mall_buy", product: "saddle_fire", reqId: "r1" });
  ok(last(u.log, "mall_error")?.code === "NEED_MOUNT", "ไม่มีควาย: NEED_MOUNT", last(u.log, "mall_error"));
})();

group("ไก่ชนยักษ์ (เช่า 7 วัน · ผู้ใช้สั่ง 2026-11-01)");
await (async () => {
  ok(ROOSTER_IN_MALL ? mallProductById("rooster_rent")?.price === 300 : !mallProductById("rooster_rent"), "เช่าไก่ในร้านตามสวิตช์ ROOSTER_IN_MALL");
  ok(ITEMS[ROOSTER_RENT_ITEM]?.roosterRent === true, "ร้านทอง: เช่า 7 วัน 300 ทอง ได้ตั๋ว");
  const u = mk(USER);
  u.room.playerOf = () => u.p;
  await u.send({ t: "mount_ride", on: true });
  ok(!u.p.riding, "ยังไม่มีไก่ = ขี่ไม่ได้");
  u.p.inv.set(ROOSTER_RENT_ITEM, 2);
  const t0 = Date.now();
  await u.send({ t: "use", item: ROOSTER_RENT_ITEM });
  ok(u.p.inv.get(ROOSTER_RENT_ITEM) === 1 && Math.abs(u.p.quests.roosterUntil - (t0 + 7 * 86_400_000)) < 5000 && u.p.quests.mountSel === ROOSTER_ID, "ใช้ตั๋ว: ได้ไก่ 7 วัน · เลือกไก่ให้เลย", u.p.quests);
  await u.send({ t: "use", item: ROOSTER_RENT_ITEM });
  ok(Math.abs(u.p.quests.roosterUntil - (t0 + 14 * 86_400_000)) < 5000, "ใช้ตั๋วอีกใบ: ต่ออายุต่อจากวันหมดเดิม (14 วัน)");
  await u.send({ t: "mount_ride", on: true });
  ok(u.p.riding && u.p.rideId === ROOSTER_ID && u.p.moveMs === mountMoveMs(classMoveMs(PLAYER_MOVE_MS, null), ROOSTER_ID) && u.all.some((m) => m.t === "mount" && m.skin === ROOSTER_SKIN), "ขี่ไก่: เร็วขึ้น 15% · ผู้เล่นอื่นเห็นไก่", u.p.moveMs);
  ok(mountMoveMs(1000, ROOSTER_ID) === Math.round(1000 / 1.15) && mountMoveMs(1000, MOUNT_ID) === Math.round(1000 / (1 + MOUNT_SPEED_PCT / 100)), "ความเร็วแยกตามตัว");
  await u.send({ t: "mount_select", id: MOUNT_ID });
  ok(u.p.rideId === ROOSTER_ID && /ยังไม่มีสัตว์ขี่ตัวนี้/.test(last(u.log, "notice")?.text ?? ""), "เลือกควายที่ไม่มีไม่ได้");
  u.p.quests.roosterUntil = Date.now() - 1;
  u.room.mountExpire(u.p, Date.now());
  ok(!u.p.riding && /หมดอายุ/.test(last(u.log, "notice")?.text ?? ""), "หมดอายุระหว่างขี่ = ลงจากหลัง");
})();

group("ตั๋วควายศึก (ถาวร · แจก TOP 5 ยอดเติม CBT · ผู้ใช้สั่ง 2026-11-01)");
await (async () => {
  ok(ITEMS.buffalo_pass?.buffaloPass === true && ITEMS.buffalo_pass?.charBound === true, "ไอเทม buffalo_pass ผูกตัวละคร");
  const u = mk(USER);
  u.room.playerOf = () => u.p;
  u.p.inv.set("buffalo_pass", 2);
  await u.send({ t: "use", item: "buffalo_pass" });
  ok(u.p.quests.buffalo === true && u.p.inv.get("buffalo_pass") === 1 && u.p.quests.mountSel === MOUNT_ID, "ใช้ตั๋ว: ได้ควายถาวร · หัก 1 ใบ · เลือกควาย", [u.p.quests, u.p.inv.get("buffalo_pass")]);
  await u.send({ t: "use", item: "buffalo_pass" });
  ok(u.p.inv.get("buffalo_pass") === 1 && /มีควายศึกอยู่แล้ว/.test(last(u.log, "notice")?.text ?? ""), "มีแล้ว = ไม่หักตั๋ว");
  await u.send({ t: "mount_ride", on: true });
  ok(u.p.riding === true && u.p.rideId === MOUNT_ID, "ขี่ควายได้");
})();

group("ไก่ชนยักษ์ขายในร้านทอง 3 แบบ (ผู้ใช้สั่ง 2026-11-02)");
await (async () => {
  ok(mallProductById("rooster_rent")?.price === 300 && mallProductById("rooster_rent14")?.price === 550 && mallProductById("rooster_perm")?.price === 1200 && mallProductById("rooster_perm")?.once === true, "7 วัน 300 · 14 วัน 550 · ถาวร 1,200 (ซื้อครั้งเดียว)");
  const u = mk(USER); u.room.playerOf = () => u.p;
  u.p.inv.set("rooster_14d", 1);
  const t0 = Date.now();
  await u.send({ t: "use", item: "rooster_14d" });
  ok(Math.abs((u.p.quests.roosterUntil ?? 0) - (t0 + 14 * 86_400_000)) < 5000, "ตั๋ว 14 วัน = 14 วัน", u.p.quests.roosterUntil);
  u.p.inv.set("rooster_perm", 1);
  await u.send({ t: "use", item: "rooster_perm" });
  ok(u.p.quests.roosterPerm === true && !u.p.inv.get("rooster_perm"), "ตั๋วถาวร: ได้ไก่ถาวร หักตั๋ว");
  u.p.quests.roosterUntil = Date.now() - 1;
  u.room.mountExpire(u.p, Date.now());
  await u.send({ t: "mount_ride", on: true });
  ok(u.p.riding && u.p.rideId === ROOSTER_ID, "ถาวร: เลยวันเช่าแล้วยังขี่ได้");
  u.p.inv.set("rooster_7d", 1);
  await u.send({ t: "use", item: "rooster_7d" });
  ok(u.p.inv.get("rooster_7d") === 1 && /ถาวรอยู่แล้ว/.test(last(u.log, "notice")?.text ?? ""), "มีถาวรแล้ว ใช้ตั๋วเช่าไม่หักตั๋ว");
})();

console.log(`\nmount: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
void T;
