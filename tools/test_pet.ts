// เทสต์สัตว์เลี้ยง: ชื่อ (cleanPetName) · server โหลดสัตว์ (ค่าเริ่มต้นทุกคน/จาก DB) + ตั้งชื่อ (ตรวจ/จำกัดความถี่/บันทึก) · ไฟล์ภาพ
// ใช้ SQLite จริง + migrations ทั้งชุด + migrations/0021_pet.sql (คอลัมน์ pet, pet_name)
// รัน: node tools/run_test_pet.mjs
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { ITEMS } from "../shared/items";
import { PETS, cleanPetName, PET_DEFAULT } from "../shared/petConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

group("ชื่อสัตว์เลี้ยง");
ok(cleanPetName("ช้างน้อย") === "ช้างน้อย" && cleanPetName("  Bobo  2 ") === "Bobo 2", "ไทย/อังกฤษ/ตัวเลข/เว้นวรรค ผ่าน (ตัดช่องว่างหัวท้าย)");
ok(cleanPetName("") === null && cleanPetName("   ") === null && cleanPetName("a".repeat(13)) === null, "ว่าง/เกิน 12 ตัว ไม่ผ่าน");
ok(cleanPetName("<b>x</b>") === null && cleanPetName("a;b") === null && cleanPetName(5 as never) === null, "อักขระพิเศษ/ไม่ใช่ข้อความ ไม่ผ่าน");

group("ไฟล์ภาพ + ทะเบียน");
ok(PETS.length >= 1 && PETS.every((p) => existsSync(`client/public/sprites/pets/${p.sprite}/sheet.png`)), "ทุกสัตว์ในทะเบียนมีแผ่นภาพ");

function setup(petCol: string | null, nameCol: string | null) {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql") && x < "0021").sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  db.exec(readFileSync("migrations/0021_pet.sql", "utf8"));
  db.exec(readFileSync("migrations/0023_premium.sql", "utf8"));
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, pet, pet_name) VALUES ('u1','เทสต์',20,0,'ban-pak-ao',5,5,'male','black','black',5,5,5,5,5,5,0,0,0,?,?)").run(petCol, nameCol);
  const mk = (sql: string, params: unknown[] = []): any => ({
    bind: (...v: unknown[]) => mk(sql, v.map((x) => (x === undefined ? null : x))),
    first: async () => (db.prepare(sql).get(...(params as never[])) ?? null),
    all: async () => ({ results: db.prepare(sql).all(...(params as never[])) }),
    run: async () => db.prepare(sql).run(...(params as never[])),
  });
  const d1 = { prepare: (s: string) => mk(s), batch: async () => undefined };
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1 } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: Record<string, any>[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
  const st = newStats(), der = derive(20, st, NO_GEAR);
  const p: Record<string, any> = { id: "p1", kind: "player", name: "เทสต์", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false, ws, der, st: { ...st }, points: 0, gear: NO_GEAR, money: 0, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao" };
  room.players.set(p.id, p);
  const send = async (m: unknown) => { await room.webSocketMessage(ws, JSON.stringify(m)); };
  return { room, p, log, send, db };
}

group("เข้าเกม: โหลดสัตว์");
{
  const r = setup(null, null);
  await r.room.petWelcome(r.p);
  ok(!r.p.pet && !r.log.some((m) => m.t === "pet" && m.id === "p1"), "ไม่มีสัตว์ใน DB = ไม่มีสัตว์ (เลิกแจกช้างฟรี · ผู้ใช้สั่ง 2026-10-21)");
  const r2 = setup("pet_01", "โบโบ้");
  await r2.room.petWelcome(r2.p);
  ok(r2.p.petName === "โบโบ้" && r2.log.some((m) => m.t === "pet" && m.name === "โบโบ้"), "มีชื่อใน DB = ส่งชื่อมาด้วย");
}

group("ตั้งชื่อ");
{
  const r = setup(PET_DEFAULT, null);   // มีสัตว์ (เลิกแจกช้างฟรีแล้ว ต้องมีใน DB)
  await r.room.petWelcome(r.p); r.log.length = 0;
  await r.send({ t: "pet_name", name: "ช้างน้อยจอมซน" });
  ok(r.p.petName === "ช้างน้อยจอมซน" && r.log.some((m) => m.t === "pet" && m.name === "ช้างน้อยจอมซน"), "ชื่อถูกต้อง = ตั้งแล้ว broadcast");
  await new Promise((res) => setTimeout(res, 20));
  ok((r.db.prepare("SELECT pet_name FROM characters WHERE user_id='u1'").get() as { pet_name: string }).pet_name === "ช้างน้อยจอมซน", "บันทึกลง DB (คอลัมน์ pet_name)");
  r.log.length = 0;
  await r.send({ t: "pet_name", name: "ชื่ออื่น" });
  ok(r.p.petName === "ช้างน้อยจอมซน", "ตั้งรัวภายใน 3 วิ = ไม่เปลี่ยน");
  r.p.petNameAt = 0; r.log.length = 0;
  await r.send({ t: "pet_name", name: "<script>" });
  ok(r.p.petName === "ช้างน้อยจอมซน" && r.log.some((m) => m.t === "notice"), "ชื่อผิดกติกา = ไม่เปลี่ยน + แจ้ง");
  const r3 = setup(null, null);   // ยังไม่ได้เรียก petWelcome = ไม่มีสัตว์
  await r3.send({ t: "pet_name", name: "ทดสอบ" });
  ok(r3.p.petName === undefined, "ไม่มีสัตว์ = ตั้งชื่อไม่ได้");
}
group("ช่องเซิร์ฟเวอร์ (shared/channelConfig + MapRoom.channel_switch/evictUser)");
{
  const C = await import("../shared/channelConfig");
  ok(C.normChannel(2) === 2 && C.normChannel("3") === 3 && C.normChannel(0) === 1 && C.normChannel(99) === 1 && C.normChannel("x") === 1 && C.normChannel(2.9) === 2, "normChannel: ช่วง 1..CHANNEL_COUNT ที่เหลือ = ช่อง 1");
  ok(C.roomName("ban-pak-ao", 1) === "ban-pak-ao" && C.roomName("ban-pak-ao", 2) === "ban-pak-ao~2", "roomName: ช่อง 1 = ชื่อเดิม ช่อง 2+ = แมพ~ช่อง");
  ok(C.parseRoom("ban-pak-ao~3").map === "ban-pak-ao" && C.parseRoom("ban-pak-ao~3").ch === 3 && C.parseRoom("thung-na").ch === 1 && C.mapOfRoom(null) === "", "parseRoom / mapOfRoom");
  const r = setup(null, null);
  r.room.channel = 1;
  await r.send({ t: "channel_switch", ch: 1 });
  ok(r.log.some((m) => m.t === "notice" && /อยู่แล้ว/.test(m.text)) && !r.log.some((m) => m.t === "warp"), "ช่องเดิม = แจ้ง ไม่ย้าย");
  r.log.length = 0;
  await r.send({ t: "channel_switch", ch: C.CHANNEL_COUNT + 1 });
  ok(r.log.some((m) => m.t === "notice") && !r.log.some((m) => m.t === "warp"), "ช่องที่ไม่มี (เกิน CHANNEL_COUNT) = ปฏิเสธ");
  r.log.length = 0;
  await r.send({ t: "channel_switch", ch: 12 });
  await new Promise((res) => setTimeout(res, 50));
  const w = r.log.find((m) => m.t === "warp");
  ok(!!w && w.map === "ban-pak-ao" && w.ch === 12, "ย้ายช่อง 12: ส่ง warp แมพเดิม + ch=12", w);
  ok(!r.room.players.has("p1"), "ผู้เล่นออกจากห้องเดิมแล้ว");
  const r2 = setup(null, null);
  const got = await r2.room.evictUser("u1");
  await new Promise((res) => setTimeout(res, 50));
  ok(got === undefined && r2.log.some((m) => m.t === "kicked") && !r2.room.players.has("p1"), "evictUser: เตะ + บันทึก + ออกจากห้อง");
  await r2.room.evictUser("ไม่มีคนนี้");
  ok(true, "evictUser คนที่ไม่อยู่ในห้อง = ไม่ทำอะไร ไม่พัง");
}
group("ทอง/ร้านพิเศษ → ห้องเกม (refreshPremium + หมดอายุ)");
{
  const r = setup(null, null);
  await r.room.petWelcome(r.p);
  ok(r.log.some((m) => m.t === "premium" && m.gold === 0 && m.petUntil === 0), "เข้าเกม: ส่ง premium (ทอง 0) เมื่อรัน migration แล้ว");
  const until = Date.now() + 3 * 86_400_000;
  r.db.prepare("UPDATE characters SET gold = 500, pet = 'pet_01', pet_until = ? WHERE user_id='u1'").run(until);
  r.log.length = 0;
  await r.room.refreshPremium("u1");
  ok(r.log.some((m) => m.t === "premium" && m.gold === 500 && m.petUntil === until) && r.p.petUntil === until && r.p.pet === "pet_01", "เติม/ซื้อแล้ว refresh: ส่งทอง + วันหมดอายุ ตั้งสัตว์", r.log.map((m) => m.t));
  // หมดอายุระหว่างเล่น
  r.p.petUntil = Date.now() - 1000; r.log.length = 0;
  r.room.updatePet(r.p, Date.now());
  ok(r.p.pet === null && r.log.some((m) => m.t === "pet" && m.pet === null) && r.log.some((m) => m.t === "notice" && /หมดอายุ/.test(m.text)), "หมดอายุ: สัตว์หาย + แจ้ง + ส่ง pet:null");
  // เข้าเกมใหม่ตอนหมดอายุแล้ว (DB ยังมี pet แต่เลยกำหนด) ไม่ได้สัตว์ที่ซื้อ
  const r2 = setup("pet_01", null);
  r2.db.prepare("UPDATE characters SET pet_until = ? WHERE user_id='u1'").run(Date.now() - 5000);
  r2.room.petWelcome = r2.room.petWelcome.bind(r2.room);
  await r2.room.petWelcome(r2.p);
  ok(r2.p.petUntil === 0, "สัตว์ใน DB หมดอายุแล้ว: ไม่ถือว่าเป็นสัตว์ที่ซื้อ (petUntil=0 · ตกไปค่าเริ่มต้นช่วงทดสอบ)", r2.p.petUntil);
}
group("สัตว์เก็บของ + ตัวกรองบอท (สี/หมวด)");
{
  const r = setup("pet_01", null);
  await r.room.petWelcome(r.p);
  r.p.pet = "pet_01"; r.p.dead = false; r.p.nextPetAt = 0;
  const put = (id: string, item: string, q?: number) => r.room.ground.set(id, { id, item, x: r.p.x, y: r.p.y, owner: r.p.id, ...(q === undefined ? {} : { q }) });
  const eq = Object.keys(ITEMS).find((k) => ITEMS[k].kind === "equip" && !/_t\d+$/.test(k)) ?? Object.keys(ITEMS).find((k) => ITEMS[k].kind === "equip")!;
  // บอทปิด: เก็บทุกอย่าง
  put("g1", eq, 2); r.p.auto = false;
  r.room.updatePet(r.p, Date.now());
  ok(!r.room.ground.has("g1"), "บอทปิด: สัตว์เก็บของม่วงตามปกติ");
  // บอทเปิด + เลือกเก็บเฉพาะส้ม: ม่วงไม่เก็บ ส้มเก็บ
  r.p.auto = true; r.p.autoQs = new Set([3]); r.p.nextPetAt = 0;
  put("g2", eq, 2);
  r.room.updatePet(r.p, Date.now());
  ok(!r.room.ground.has("g2"), "บอทเปิด + บอทเก็บแต่ส้ม: สัตว์ยังเก็บของม่วง (สัตว์ไม่ใช้ตัวกรองบอท · ผู้ใช้สั่ง 2026-10-22)");
  r.room.ground.delete("g2"); r.p.nextPetAt = 0; put("g3", eq, 3);
  r.room.updatePet(r.p, Date.now());
  ok(!r.room.ground.has("g3"), "บอทเปิด + เก็บแต่ส้ม: สัตว์เก็บของส้ม");
  // ไม่มีระยะใกล้/ไกล (ผู้ใช้สั่ง 2026-10-18): ของไกล 40 ช่อง (หลังหน้าผา/อีกฝั่งน้ำ) ก็เก็บ + แจ้ง client ว่าสัตว์เก็บ
  r.p.auto = false; r.p.autoQs = null; r.p.nextPetAt = 0; r.log.length = 0;
  r.room.ground.set("g4", { id: "g4", item: eq, x: r.p.x + 40 * 32, y: r.p.y, owner: r.p.id, q: 1 });
  r.room.updatePet(r.p, Date.now());
  ok(!r.room.ground.has("g4") && r.log.some((m: any) => m.t === "picked" && m.id === "g4" && m.pet === true), "ของไกล 40 ช่องก็เก็บ (ไม่มีระยะ) · picked มี pet:true");
}
group("เควสเก็บของดรอปรายวัน: บอท/สัตว์เก็บของที่เควสต้องการเสมอ แม้ตัวกรองไม่เก็บ");
{
  const r = setup("pet_01", null);
  await r.room.petWelcome(r.p);
  r.p.pet = "pet_01"; r.p.dead = false; r.p.nextPetAt = 0; r.p.auto = true; r.p.autoLootKinds = new Set(["use"]);   // เก็บเฉพาะยา = วัตถุดิบถูกกรองออก
  const dayNow = Math.floor((Date.now() + 7 * 3600_000 - 4 * 3600_000) / 86_400_000);
  const put = (id: string, item: string) => r.room.ground.set(id, { id, item, x: r.p.x, y: r.p.y, owner: r.p.id });
  put("d1", "wolf_fur"); r.room.updatePet(r.p, Date.now());
  ok(!r.room.ground.has("d1"), "บอทตั้งไม่เก็บวัตถุดิบ: สัตว์ยังเก็บ (สัตว์ไม่ใช้ตัวกรองบอท · ผู้ใช้สั่ง 2026-10-22)");
  r.p.quests.dailies = { drop: { day: r.room.constructor ? (await import("../shared/dailyQuest")).dailyKey(Date.now()) : dayNow, got: 0, need: 10, claimed: false, item: "wolf_fur" } };
  r.p.nextPetAt = 0; r.room.updatePet(r.p, Date.now());
  ok(!r.room.ground.has("d1"), "เควสรายวันต้องการขนหมาป่า = เก็บแม้ตัวกรองไม่เก็บวัตถุดิบ");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
