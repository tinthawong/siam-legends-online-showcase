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

group("ขึ้น/ลง (GM มีควาย · คนอื่นไม่มี)");
await (async () => {
  const u = mk(USER);
  u.room.playerOf = () => u.p;
  await u.send({ t: "mount_ride", on: true });
  ok(!u.p.riding && last(u.log, "notice")?.text === "ยังไม่มีสัตว์ขี่", "ผู้เล่นทั่วไป: ขี่ไม่ได้");
  await u.send({ t: "mount_open" });
  ok(last(u.log, "mount_state")?.s.owned === false && last(u.log, "mount_state")?.s.saddles.length === 0, "mount_state owned=false");

  const g = mk(GM);
  g.room.playerOf = () => g.p;
  await g.send({ t: "mount_ride" });
  ok(g.p.riding === true && g.p.moveMs === mountMoveMs(classMoveMs(PLAYER_MOVE_MS, null), true), "GM: R (สลับ) = ขึ้นขี่ · เดินเร็วขึ้น", g.p.moveMs);
  ok(g.all.some((m) => m.t === "mount" && m.id === "p1" && m.skin === SADDLE_FREE), "ประกาศทุกคน: mount skin ลงรักปิดทอง");
  ok(g.room.view(g.p).mount === SADDLE_FREE, "EntityState.mount = ชุดอาน (คนที่เพิ่งเข้าแมพเห็น)");
  ok(g.p.quests.mounted === true, "จำว่าขี่อยู่ (เข้าใหม่ขี่ต่อ)");
  await g.send({ t: "mount_ride" });
  ok(!g.p.riding && g.p.moveMs === classMoveMs(PLAYER_MOVE_MS, null) && g.all.some((m) => m.t === "mount" && m.skin === null), "R อีกครั้ง = ลง · ความเร็วเดิม");
  ok(!g.p.quests.mounted, "ลงแล้วไม่จำ");

  // ขึ้นขี่ระหว่างต่อสู้ไม่ได้
  g.p.hurtAt = Date.now();
  await g.send({ t: "mount_ride", on: true });
  ok(!g.p.riding && /ต่อสู้/.test(last(g.log, "notice")?.text ?? ""), "เพิ่งโดนตี: ขึ้นขี่ไม่ได้");
  g.p.hurtAt = undefined; g.p.auto = true;
  await g.send({ t: "mount_ride", on: true });
  ok(!g.p.riding, "เปิด auto (กำลังสู้): ขึ้นขี่ไม่ได้");
  g.p.auto = false; g.p.pkAt = Date.now();
  await g.send({ t: "mount_ride", on: true });
  ok(!g.p.riding, "เพิ่งสู้กับผู้เล่น: ขึ้นขี่ไม่ได้");
  g.p.pkAt = undefined;
  await g.send({ t: "mount_ride", on: true });
  ok(g.p.riding === true, "ไม่ได้สู้: ขึ้นขี่ได้");

  // ตีมอน = ลง
  g.room.spawnMobs();
  const m0: any = [...g.room.mobs.values()].find((m: any) => !MOBS[m.type].boss && !MOBS[m.type].dummy);
  m0.x = g.p.x + 1; m0.y = g.p.y;
  g.p.nextAttackAt = 0;
  g.room.attack(g.p, m0, Date.now());
  ok(!g.p.riding, "ตีมอน: ลงจากหลังเอง");

  await g.send({ t: "mount_ride", on: true });
  ok(!g.p.riding, "เพิ่งตีมอน (มอนไล่อยู่): ขึ้นขี่ไม่ได้");
  // สลบ = ลง
  for (const m of g.room.mobs.values()) m.aggro = null; g.p.target = null; g.p.hurtAt = undefined;
  await g.send({ t: "mount_ride", on: true });
  ok(g.p.riding === true, "เลิกสู้แล้ว: ขึ้นใหม่ได้");
  g.room.knockOut(g.p, "test", Date.now());
  ok(!g.p.riding, "สลบ: ลงจากหลัง");
  g.p.dead = false;

  // ชุดอาน
  await g.send({ t: "mount_saddle", skin: "fire" });
  ok(g.p.saddle === "fire", "มีควาย = สวมชุดอานได้ทุกสี ไม่ต้องมีไอเทม (2026-11-02)");
  g.p.inv.set(saddleItem("fire"), 1);
  await g.send({ t: "mount_saddle", skin: "fire" });
  ok(g.p.saddle === "fire" && g.p.quests.saddleSel === "fire", "มีไอเทมแล้ว: สวมได้ จำไว้", g.p.saddle);
  ok(last(g.log, "mount_state")?.s.saddles.includes("fire") && last(g.log, "mount_state")?.s.skin === "fire", "mount_state: มีธาตุไฟ ใส่ธาตุไฟ");
  await g.send({ t: "mount_ride", on: true });
  g.all.length = 0;
  await g.send({ t: "use", item: saddleItem("fire") });
  await g.send({ t: "mount_saddle", skin: "lacquer" });
  ok(g.p.saddle === "lacquer" && g.all.some((m) => m.t === "mount" && m.skin === "lacquer"), "ขี่อยู่แล้วเปลี่ยนชุดอาน: ทุกคนเห็นสีใหม่");
  g.p.inv.set(saddleItem("naga"), 1);
  await g.send({ t: "use", item: saddleItem("naga") });
  ok(g.p.saddle === "naga", "กดใช้ไอเทมชุดอานในกระเป๋า = สวม");
  await g.send({ t: "mount_saddle", skin: "bogus" });
  ok(g.p.saddle === "naga", "ชุดอานไม่มีจริง: ไม่เปลี่ยน");

  // เข้าใหม่: ขี่ต่อ + ชุดอานเดิม
  const r = mk(GM);
  r.p.quests = { active: {}, done: [], mounted: true, saddleSel: "naga" }; r.p.inv.set(saddleItem("naga"), 1);
  r.room.mountRestore(r.p);
  ok(r.p.riding === true && r.p.saddle === "naga", "เข้าใหม่: ขี่ต่อ ชุดอานเดิม");
  const r2 = mk(GM);
  r2.p.quests = { active: {}, done: [], mounted: true, saddleSel: "naga" };
  r2.room.mountRestore(r2.p);
  ok(r2.p.saddle === "naga", "เข้าใหม่: ชุดอานที่เลือกไว้ยังใช้ได้ (ทุกสีใช้ได้ ไม่ต้องมีไอเทม)");
  const r3 = mk(USER);
  r3.p.quests = { active: {}, done: [], mounted: true };
  r3.room.mountRestore(r3.p);
  ok(!r3.p.riding, "ไม่มีควาย: ไม่ขี่ต่อแม้ข้อมูลบอกว่าขี่อยู่");
})();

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
  const g = mk(GM);
  g.room.playerOf = () => g.p;
  g.p.quests.roosterUntil = Date.now() + 3600_000;
  await g.send({ t: "mount_select", id: ROOSTER_ID });
  await g.send({ t: "mount_ride" });
  ok(g.p.rideId === ROOSTER_ID, "มีทั้งสองตัว: R ขี่ตัวที่เลือก (ไก่)");
  await g.send({ t: "mount_select", id: MOUNT_ID });
  ok(g.p.rideId === MOUNT_ID && g.all.some((m) => m.t === "mount" && m.skin === SADDLE_FREE), "ขี่อยู่แล้วเลือกตัวใหม่ = สลับตัวทันที");
  const st = last(g.log, "mount_state")?.s;
  ok(st?.mounts?.length === 6 && st.sel === MOUNT_ID && st.mounts.filter((m: any) => m.id !== "turtle").every((m: any) => m.owned), "mount_state: รายการ 6 ตัว (ควาย ไก่ เต่า ช้างเผือกน้อย ลิงศึก ปลาอานนท์) + ตัวที่เลือก", st);
  ok(st.mounts.find((m: any) => m.id === "turtle")?.owned === false && st.mounts.find((m: any) => m.id === "turtle")?.speedPct === 10, "เต่ายักษ์ศึก: ยังไม่มี (ได้จาก Siam Pass) · +10%");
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
