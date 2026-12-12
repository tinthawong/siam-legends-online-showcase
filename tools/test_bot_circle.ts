// เทสต์วงบอท + เลือกมอนที่จะตี (MapRoom: bot msg mobs/radius · auto msg ศูนย์กลาง · nearestMob/nearestLoot ในวง)
// รัน: node tools/run_test_bot_circle.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { AUTO_RADIUS, BOT_RADIUS_MAX, BOT_RADIUS_MIN } from "../shared/constants";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

function setup() {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: {} } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: Record<string, any>[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
  const st = newStats(), der = derive(20, st, NO_GEAR);
  const p: Record<string, any> = { id: "p1", kind: "player", name: "เทสต์", userId: "u1", x: 30, y: 22, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false, ws, der, st: { ...st }, points: 0, gear: NO_GEAR, money: 0, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", autoSkip: new Set() };
  room.players.set(p.id, p);
  const addMob = (id: string, type: string, x: number, y: number) => room.mobs.set(id, { id, kind: "mob", type, x, y, alive: true, hp: 10, maxHp: 10, path: [] });
  const send = async (m: unknown) => { await room.webSocketMessage(ws, JSON.stringify(m)); };
  return { room, p, log, send, addMob };
}

group("เปิด auto = ปักวงที่ช่องที่ยืน");
{
  const r = setup();
  await r.send({ t: "auto", on: true });
  const a = r.log.find((m) => m.t === "auto");
  ok(!!a && a.on === true && a.cx === 30 && a.cy === 22 && a.r === AUTO_RADIUS, "auto on: ส่ง cx,cy,r (ค่าเริ่มต้น = AUTO_RADIUS)", a);
  ok(r.p.autoCenter?.x === 30 && r.p.autoCenter?.y === 22, "server จำศูนย์กลาง");
  r.p.x = 35; r.log.length = 0;
  await r.send({ t: "auto", on: false });
  ok(r.p.autoCenter === null && r.log.some((m) => m.t === "auto" && m.on === false && m.cx === undefined), "auto off: ล้างศูนย์กลาง ไม่ส่งวง");
}

group("รัศมีวงบอท (bot msg)");
{
  const r = setup();
  await r.send({ t: "bot", potionAt: 0, radius: 99 });
  ok(r.p.autoRadius === BOT_RADIUS_MAX, "เกินสูงสุด → ปรับเป็นสูงสุด", r.p.autoRadius);
  await r.send({ t: "bot", potionAt: 0, radius: 1 });
  ok(r.p.autoRadius === BOT_RADIUS_MIN, "ต่ำกว่าต่ำสุด → ปรับเป็นต่ำสุด", r.p.autoRadius);
  await r.send({ t: "bot", potionAt: 0, radius: 7.4 });
  ok(r.p.autoRadius === 7, "ทศนิยมปัดเป็นจำนวนเต็ม");
  await r.send({ t: "bot", potionAt: 0, radius: "abc" as never });
  ok(r.p.autoRadius === AUTO_RADIUS, "ค่าไม่ใช่ตัวเลข → ค่าเริ่มต้น");
  await r.send({ t: "bot", potionAt: 0 });
  ok(r.p.autoRadius === AUTO_RADIUS, "ไม่ส่ง radius ในรอบถัดไป = (ค่าล่าสุดคงอยู่)");
  await r.send({ t: "bot", potionAt: 0, radius: 6 });
  await r.send({ t: "bot", potionAt: 0 });
  ok(r.p.autoRadius === 6, "ไม่ส่ง radius = คงค่าเดิม", r.p.autoRadius);
}

group("หามอนในวง (ระยะวงกลม)");
{
  const r = setup();
  r.p.auto = true; r.p.autoCenter = { x: 30, y: 22 }; r.p.autoRadius = 5; r.p.x = 30; r.p.y = 22;
  r.addMob("in", "mud_crab", 33, 22);        // ห่าง 3 → ในวง
  r.addMob("edge", "mud_crab", 34, 25);      // ห่าง 5 → ในวง
  r.addMob("corner", "mud_crab", 34, 26);    // cheb 4 แต่วงกลม 5.66 → นอกวง
  r.addMob("far", "mud_crab", 40, 22);
  ok(r.room.nearestMob(r.p, true) === "in", "เลือกตัวที่ใกล้สุดในวง");
  r.room.mobs.get("in").alive = false;
  ok(r.room.nearestMob(r.p, true) === "edge", "ขอบวง (ระยะ 5) ยังนับ");
  r.room.mobs.get("edge").alive = false;
  ok(r.room.nearestMob(r.p, true) === null, "มุมที่ cheb ≤ 5 แต่นอกวงกลม + ตัวไกล = ไม่เลือก (เป็นวงกลมจริง ไม่ใช่สี่เหลี่ยม)");
  // วงอ้างอิงจุดที่กด AUTO ไม่ใช่ที่ยืนตอนนี้
  r.p.x = 38; r.p.y = 22; r.room.mobs.get("far").alive = true;
  ok(r.room.nearestMob(r.p, true) === null, "ยืนไกลศูนย์กลาง: มอนใกล้ตัวแต่อยู่นอกวง = ไม่เลือก");
  r.p.autoCenter = { x: 40, y: 22 };
  ok(r.room.nearestMob(r.p, true) === "far", "เลื่อนศูนย์กลางไปที่มอน = เลือกได้");
  ok(r.room.nearestMob(r.p) === "far", "ไม่ใช่ auto: ใช้รัศมีรอบตัวเดิม (AUTO_RADIUS)");
}

group("เลือกชนิดมอน");
{
  const r = setup();
  r.p.auto = true; r.p.autoCenter = { x: 30, y: 22 }; r.p.x = 30; r.p.y = 22; r.p.autoRadius = 12;
  const types = Object.keys(r.room.map.zones);
  ok(types.length >= 2, "แมพทดสอบมีเขตมอนอย่างน้อย 2 ชนิด", types);
  const [t1, t2] = types;
  r.addMob("a", t1, 31, 22); r.addMob("b", t2, 32, 22);
  ok(r.room.nearestMob(r.p, true) === "a", "ไม่เลือกชนิด = ตีทุกตัว (ใกล้สุด)");
  await r.send({ t: "bot", potionAt: 0, mobs: [t2] });
  ok(r.room.nearestMob(r.p, true) === "b", "เลือกเฉพาะ t2 = ข้ามตัว t1 ที่ใกล้กว่า", [...(r.p.autoMobs ?? [])]);
  await r.send({ t: "bot", potionAt: 0, mobs: ["ไม่มีชนิดนี้", 5 as never, t1] });
  ok([...r.p.autoMobs].join() === t1, "ชนิดที่ไม่มีในแมพ/ไม่ใช่ข้อความ ถูกตัดทิ้ง", [...r.p.autoMobs]);
  await r.send({ t: "bot", potionAt: 0, mobs: ["ไม่มีชนิดนี้"] });
  ok(r.p.autoMobs === null && r.room.nearestMob(r.p, true) === "a", "ไม่เหลือชนิดที่ใช้ได้ = กลับเป็นทุกตัว");
  await r.send({ t: "bot", potionAt: 0, mobs: [t2] });
  await r.send({ t: "bot", potionAt: 0, mobs: null });
  ok(r.p.autoMobs === null, "mobs: null = ตีทุกตัว");
  await r.send({ t: "bot", potionAt: 0, mobs: [t2] });
  await r.send({ t: "bot", potionAt: 0 });
  ok(r.p.autoMobs?.has(t2) === true, "ไม่ส่ง mobs = คงค่าเดิม");
  await r.send({ t: "bot", potionAt: 0, mobs: Array.from({ length: 40 }, () => t1) });
  ok(r.p.autoMobs.size === 1, "ส่งยาวผิดปกติไม่พัง (จำกัดจำนวน)");
}

group("เป้าเดิมไม่ตรงชนิดที่เลือก = ทิ้งเป้า");
{
  const r = setup();
  const [t1, t2] = Object.keys(r.room.map.zones);
  r.p.auto = true; r.p.autoCenter = { x: 30, y: 22 }; r.p.x = 30; r.p.y = 22; r.p.autoRadius = 12;
  r.addMob("a", t1, 33, 22); r.addMob("b", t2, 32, 22);
  r.p.target = "a";
  await r.send({ t: "bot", potionAt: 0, mobs: [t2] });
  r.room.updatePlayer(r.p, Date.now());
  ok(r.p.target === "b", "กำลังตี t1 แล้วติ๊ก t2 = เปลี่ยนไปตี t2 ทันที", r.p.target);
}

group("เก็บของเฉพาะในวง");
{
  const r = setup();
  r.p.auto = true; r.p.autoCenter = { x: 30, y: 22 }; r.p.x = 30; r.p.y = 22; r.p.autoRadius = 4;
  r.room.ground.set("g1", { id: "g1", owner: "p1", item: "potion_red", x: 33, y: 22 });
  r.room.ground.set("g2", { id: "g2", owner: "p1", item: "potion_red", x: 36, y: 22 });
  r.room.ground.set("g3", { id: "g3", owner: "other", item: "potion_red", x: 31, y: 22 });
  ok(r.room.nearestLoot(r.p) === "g1", "เก็บของของเราที่อยู่ในวง (ข้ามที่นอกวง/ของคนอื่น)");
  r.room.ground.delete("g1");
  ok(r.room.nearestLoot(r.p) === null, "ที่เหลืออยู่นอกวง = ไม่เดินไปเก็บ");
}

group("หน้าต่างบอท: ไม่จำกัดพื้นที่ · หมวดของ · โหมด · ตีทุกตัว · บัฟอย่างเดียว · เก็บ SP");
{
  const r = setup();
  await r.send({ t: "bot", potionAt: 0, radius: 0 });
  r.p.auto = true; r.p.autoCenter = { x: 30, y: 22 }; r.p.x = 30; r.p.y = 22;
  const t1 = Object.keys(r.room.map.zones)[0];
  r.addMob("far", t1, 55, 40);
  ok(r.p.autoRadius === 0 && r.room.nearestMob(r.p, true) === "far", "radius 0 = ไม่จำกัด หามอนไกลทั้งแมพได้");
  r.log.length = 0; await r.send({ t: "auto", on: true });
  ok(r.log.some((m) => m.t === "auto" && m.on && m.r === 0), "auto msg: r=0 (ไม่วาดวง)", r.log);
  r.p.autoRadius = 12; r.p.x = 30; r.p.y = 22; r.p.autoCenter = { x: 30, y: 22 };
  r.room.ground.set("pot", { id: "pot", owner: "p1", item: "potion_red", x: 31, y: 22 });
  r.room.ground.set("claw", { id: "claw", owner: "p1", item: "red_crab_claw", x: 32, y: 22 });
  await r.send({ t: "bot", potionAt: 0, lootKinds: ["mat"] });
  ok(r.room.nearestLoot(r.p) === "claw", "เก็บเฉพาะหมวดวัตถุดิบ ข้ามยา");
  await r.send({ t: "bot", potionAt: 0, lootKinds: ["use"] });
  ok(r.room.nearestLoot(r.p) === "pot", "เก็บเฉพาะหมวดของใช้");
  await r.send({ t: "bot", potionAt: 0, lootKinds: null, lootOff: ["potion_red"] });
  ok(r.room.nearestLoot(r.p) === "claw", "ไอเทมที่ติ๊กไม่เก็บ ถูกข้าม (หมวดทั้งหมด)");
  await r.send({ t: "bot", potionAt: 0, lootKinds: [], lootOff: [] });
  ok(r.room.nearestLoot(r.p) === null, "ไม่เลือกหมวดเลย = ไม่เก็บอะไร");
  await r.send({ t: "bot", potionAt: 0, lootKinds: ["bogus" as never, "use"], lootOff: [5 as never, "ไม่มี"] });
  ok([...r.p.autoLootKinds].join() === "use" && r.p.autoLootOff.size === 0, "ค่าผิดรูปแบบถูกตัดทิ้ง");
  // ระดับอุปกรณ์ที่เก็บ: ขั้น T ขั้นต่ำ + คุณภาพค่าสุ่มขั้นต่ำ (ใช้กับอุปกรณ์เท่านั้น ของอย่างอื่นไม่โดน)
  r.room.ground.clear();
  r.room.ground.set("e5", { id: "e5", owner: "p1", item: "armor_t5", x: 31, y: 22, q: 3 });
  r.room.ground.set("e15", { id: "e15", owner: "p1", item: "armor_t15", x: 32, y: 22, q: 0 });
  r.room.ground.set("e15q", { id: "e15q", owner: "p1", item: "armor_t15", x: 33, y: 22, q: 2 });
  r.room.ground.set("pot2", { id: "pot2", owner: "p1", item: "potion_red", x: 34, y: 22 });
  await r.send({ t: "bot", potionAt: 0, lootKinds: null, lootOff: [], lootMinTier: 0, lootMinQ: 0 });
  ok(["e5", "e15", "e15q", "pot2"].every((id) => r.room.lootWanted(r.p, r.room.ground.get(id).item, r.room.ground.get(id).q)), "ไม่ตั้งระดับ = เก็บอุปกรณ์ทุกชิ้น");
  await r.send({ t: "bot", potionAt: 0, lootMinTier: 10 });
  const want = (id: string) => r.room.lootWanted(r.p, r.room.ground.get(id).item, r.room.ground.get(id).q);
  ok(!want("e5") && want("e15") && want("e15q") && want("pot2"), "ขั้นขั้นต่ำ T10: ข้าม T5 · เก็บ T15 · ยาไม่โดนกรอง");
  await r.send({ t: "bot", potionAt: 0, lootMinTier: 0, lootMinQ: 2 });
  ok(want("e5") && !want("e15") && want("e15q") && want("pot2"), "คุณภาพขั้นต่ำ 2: ข้ามคุณภาพ 0 · เก็บ 2 และ 3");
  await r.send({ t: "bot", potionAt: 0, lootMinTier: 10, lootMinQ: 2 });
  ok(!want("e5") && !want("e15") && want("e15q"), "ตั้งทั้งสองอย่าง = ต้องผ่านทั้งขั้นและคุณภาพ");
  r.room.ground.set("nq", { id: "nq", owner: "p1", item: "armor_t15", x: 35, y: 22 });
  ok(r.room.lootWanted(r.p, "armor_t15", undefined), "ไม่รู้คุณภาพ (ระบบเซ็ตปิด) = ไม่กรองด้วยคุณภาพ");
  await r.send({ t: "bot", potionAt: 0, lootMinTier: 0, lootMinQ: 0, lootQs: [0, 3] });
  ok(want("e5") && want("e15") && !want("e15q") && want("pot2"), "เลือกสี ธรรมดา+ส้ม (0,3): เก็บ q0 และ q3 · ข้าม q2 (ม่วง) · ยาไม่โดนกรอง");
  await r.send({ t: "bot", potionAt: 0, lootQs: [2] });
  ok(!want("e5") && !want("e15") && want("e15q"), "เลือกเฉพาะม่วง (2)");
  await r.send({ t: "bot", potionAt: 0, lootQs: [0, 1, 2, 3] });
  ok(want("e5") && want("e15") && want("e15q"), "เลือกครบ 4 สี = ทุกระดับ");
  await r.send({ t: "bot", potionAt: 0, lootQs: [] });
  ok(r.p.autoQs === null, "ส่งรายการว่าง = ไม่กรอง (ไม่ให้เก็บอะไรไม่ได้เลยโดยไม่ตั้งใจ)");
  await r.send({ t: "bot", potionAt: 0, lootMinTier: 99 as never, lootMinQ: -5 as never });
  ok(r.p.autoMinTier === 20 && r.p.autoMinQ === 0, "ค่าเกินช่วงถูกบีบเข้า 0–20 / 0–3", [r.p.autoMinTier, r.p.autoMinQ]);
  await r.send({ t: "bot", potionAt: 0, lootMinTier: 0, lootMinQ: 0 });
  await r.send({ t: "bot", potionAt: 0, lootKinds: null, lootOff: [], mode: "exp" });
  r.room.mobs.clear(); r.addMob("near", t1, 33, 22);
  r.p.target = null; r.room.updatePlayer(r.p, Date.now());
  ok(r.p.target === "near" && !r.p.pickup, "โหมดเอา EXP ก่อน: มีมอนในวง = ไปตีก่อน ไม่ไปเก็บของ", { t: r.p.target, pk: r.p.pickup });
  await r.send({ t: "bot", potionAt: 0, mode: "loot" });
  r.p.target = null; r.p.pickup = null; r.room.updatePlayer(r.p, Date.now());
  ok(!!r.p.pickup, "โหมดเก็บของก่อน: เดินไปเก็บของก่อนตี", r.p.pickup);
  const [ta, tb] = Object.keys(r.room.map.zones);
  r.room.mobs.clear(); r.p.pickup = null; r.room.ground.clear();
  r.addMob("a", ta, 31, 22); r.addMob("b", tb, 32, 22);
  await r.send({ t: "bot", potionAt: 0, mobs: [tb], atkAll: false });
  ok(r.room.nearestMob(r.p, true) === "b", "เลือกชนิด tb");
  await r.send({ t: "bot", potionAt: 0, atkAll: true });
  ok(r.room.nearestMob(r.p, true) === "a", "ตีทุกตัว: ไม่สนชนิดที่เลือก (ใกล้สุด)");
  await r.send({ t: "bot", potionAt: 0, buffOnly: true });
  r.p.target = null; r.room.updatePlayer(r.p, Date.now());
  ok(r.p.target === null && !r.p.pickup, "บัฟอย่างเดียว: ไม่เลือกเป้า ไม่เก็บของ");
  await r.send({ t: "bot", potionAt: 0, buffOnly: false, keepMp: 50 });
  r.p.maxSp = 100; r.p.sp = 30;
  ok(r.room.pickAutoSkill(r.p, Date.now()) === null, "SP ต่ำกว่าเกณฑ์ที่เก็บไว้ = ไม่ใช้สกิลโจมตี");
  await r.send({ t: "bot", potionAt: 0, keepMp: 0 });
  ok(r.p.autoKeepMp === 0, "keepMp 0 = ปิด");
  await r.send({ t: "bot", potionAt: 0, keepMp: 500 });
  ok(r.p.autoKeepMp === 0, "keepMp เกินช่วง = 0");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
