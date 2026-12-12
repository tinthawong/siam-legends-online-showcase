// ทดสอบทิ้งของในกระเป๋า (discard) กับโค้ด MapRoom จริง จริง
//   node tools/run_test_discard.mjs        (ใช้ esbuild ที่มีอยู่ ไม่ต้องติดตั้งอะไรเพิ่ม · ไม่แตะฐานข้อมูล/wrangler)
import assert from "node:assert/strict";
import { MapRoom } from "../server/src/MapRoom";
import { MAPS } from "../shared/map";
import { NPCS, QUESTS, canClaim, autoAcceptAfter, emptyLog } from "../shared/quests";
import QUEST_DATA from "../shared/data/quests.json";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { ITEMS } from "../shared/items";
import { SKILLS } from "../shared/skills";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);

type Msg = { t: string; [k: string]: any };
function mk() {
  const room: any = new (MapRoom as any)({ getWebSockets: () => [] }, {});
  room.map = MAPS["ban-pak-ao"];
  const msgs: Msg[] = [];
  const ws: any = { send: (m: string) => msgs.push(JSON.parse(m)), deserializeAttachment: () => ({ id: "p1" }), close() {} };
  const st = newStats(), gear = gearOf({});
  const der = derive(1, st, gear);
  const p: any = {
    id: "p1", kind: "player", name: "t", userId: "u", look: {}, x: 1, y: 1, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp,
    path: [], ws, level: 1, exp: 0, money: 0, st, points: 0, der, gear, equip: {}, inv: new Map<string, number>(), items: [], gearV: 1, gearRemoved: new Set<string>(), weaponEl: null, coat: null, quests: emptyLog(),
    dead: false, talk: null, target: null, auto: false, pickup: null, skill: null, skillReady: {}, mapId: "ban-pak-ao",
  };
  room.players.set("p1", p);
  const send = (m: Msg) => room.webSocketMessage(ws, JSON.stringify(m));
  const clear = () => { msgs.length = 0; };
  return { room, p, send, msgs, clear };
}
const take = (msgs: Msg[], t: string) => msgs.filter((m) => m.t === t);


(async () => {
  const { room, p, send, msgs, clear } = mk();
  const notices = () => msgs.filter((m) => m.t === "notice").map((m) => m.text);
  p.inv.set("potion_red", 5);
  await send({ t: "discard", item: "potion_red", count: 2 }); assert.equal(p.inv.get("potion_red"), 3); pass("ของซ้อนกอง: ทิ้ง 2 จาก 5 เหลือ 3");
  assert.ok(msgs.some((m) => m.t === "inv"), "ส่ง inv ใหม่"); pass("ส่งกระเป๋าใหม่ให้ client");
  await send({ t: "discard", item: "potion_red", count: 9 }); assert.equal(p.inv.get("potion_red"), 3); pass("ทิ้งเกินที่มี = ไม่ทำอะไร");
  await send({ t: "discard", item: "potion_red", count: 0 }); await send({ t: "discard", item: "potion_red", count: -1 }); await send({ t: "discard", item: "potion_red", count: "x" }); assert.equal(p.inv.get("potion_red"), 3); pass("จำนวน 0 / ลบ / ไม่ใช่ตัวเลข = ไม่ทำอะไร");
  await send({ t: "discard", item: "potion_red" }); assert.equal(p.inv.get("potion_red"), 2); pass("ไม่ส่งจำนวน = ทิ้ง 1");
  await send({ t: "discard", item: "not_an_item", count: 1 }); pass("ไอเท็มที่ไม่รู้จัก = ไม่ล้ม");
  const questItem = Object.entries(ITEMS).find(([, d]) => d.kind === "quest")?.[0];
  if (questItem) { p.inv.set(questItem, 2); clear(); await send({ t: "discard", item: questItem, count: 1 }); assert.equal(p.inv.get(questItem), 2); assert.ok(notices().includes("ไอเท็มเควสทิ้งไม่ได้")); pass("ไอเท็มเควสทิ้งไม่ได้ + แจ้งเตือน"); }
  // อุปกรณ์
  const gearId = Object.keys(ITEMS).find((k) => ITEMS[k].kind === "equip" && !(ITEMS[k] as any).legacy)!;
  p.items.push({ id: "i-bag", item: gearId, enhance: 3, slot: null }, { id: "i-worn", item: gearId, enhance: 0, slot: "weapon" });
  await send({ t: "discard", item: gearId }); assert.equal(p.items.length >= 2 && p.items.some((i: any) => i.id === "i-bag"), true); pass("อุปกรณ์ไม่ระบุ inst = ไม่ทำอะไร");
  await send({ t: "discard", item: gearId, inst: "i-worn" }); assert.ok(p.items.some((i: any) => i.id === "i-worn")); pass("ของที่สวมอยู่ทิ้งไม่ได้");
  await send({ t: "discard", item: gearId, inst: "i-none" }); assert.ok(p.items.some((i: any) => i.id === "i-bag")); pass("inst ที่ไม่มี = ไม่ทำอะไร");
  await send({ t: "discard", item: "potion_red", inst: "i-bag" });
  await send({ t: "discard", item: gearId, inst: "i-bag" });
  assert.ok(!p.items.some((i: any) => i.id === "i-bag") && p.items.some((i: any) => i.id === "i-worn") && p.gearRemoved.has("i-bag")); pass("ทิ้งอุปกรณ์ในกระเป๋าด้วย inst: หายจากรายการ + จดไว้ลบแถวตอนบันทึก (ชิ้นที่สวมไม่โดน)");
  p.shopBusy = "x"; p.inv.set("potion_red", 4); await send({ t: "discard", item: "potion_red", count: 1 }); assert.equal(p.inv.get("potion_red"), 4); p.shopBusy = null; pass("กำลังบันทึกร้านค้า = ไม่ทิ้ง");
  p.dead = true; await send({ t: "discard", item: "potion_red", count: 1 }); assert.equal(p.inv.get("potion_red"), 4); pass("สลบอยู่ = ไม่ทิ้ง");
  console.log(`ผ่านทั้งหมด ${n} ข้อ`);
})();
