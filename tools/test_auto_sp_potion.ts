// ทดสอบกินยาฟ้าอัตโนมัติ (บอท: spAt) กับโค้ด MapRoom จริง จริง
//   node tools/run_test_auto_sp_potion.mjs        (ใช้ esbuild ที่มีอยู่ ไม่ต้องติดตั้งอะไรเพิ่ม · ไม่แตะฐานข้อมูล/wrangler)
import assert from "node:assert/strict";
import { MapRoom } from "../server/src/MapRoom";
import { MAPS } from "../shared/map";
import { NPCS, QUESTS, canClaim, autoAcceptAfter, emptyLog } from "../shared/quests";
import QUEST_DATA from "../shared/data/quests.json";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { ITEMS } from "../shared/items";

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
    potionAt: 0, nextPotionAt: 0,   // ตรงกับค่าเริ่มต้นใน MapRoom (join) · ไม่ใส่ = undefined → now >= undefined เป็น false ยาแดงไม่เคยกิน
  };
  room.players.set("p1", p);
  const send = (m: Msg) => room.webSocketMessage(ws, JSON.stringify(m));
  const clear = () => { msgs.length = 0; };
  return { room, p, send, msgs, clear };
}
const take = (msgs: Msg[], t: string) => msgs.filter((m) => m.t === t);


(async () => {
  const { room, p, send } = mk();
  const auto = (t: number) => (room as any).autoPotion(p, t);
  p.inv.set("potion_sky", 3); p.inv.set("potion_red", 3);
  p.maxSp = 100; p.sp = 20; p.hp = p.maxHp;
  // ปิดอยู่ (ค่าเริ่มต้น): ไม่กิน
  auto(10_000); assert.equal(p.inv.get("potion_sky"), 3); pass("ยังไม่ตั้งค่า: ไม่กินยาฟ้า");
  // ตั้ง 30% · SP 20% → กิน 1 ขวด เติม SP
  await send({ t: "bot", potionAt: 0, spAt: 30 });
  auto(10_000); assert.equal(p.inv.get("potion_sky"), 2); assert.ok(p.sp > 20); pass("SP ต่ำกว่าเกณฑ์ → กินยาฟ้า 1 ขวด SP เพิ่ม");
  // คูลดาวน์ร่วม: กินซ้ำทันทีไม่ได้
  p.sp = 20; auto(10_100); assert.equal(p.inv.get("potion_sky"), 2); pass("ติดคูลดาวน์ยา: ยังไม่กินซ้ำ");
  auto(12_000); assert.equal(p.inv.get("potion_sky"), 1); pass("พ้นคูลดาวน์: กินอีกขวด");
  // SP สูงกว่าเกณฑ์: ไม่กิน
  p.sp = 60; auto(20_000); assert.equal(p.inv.get("potion_sky"), 1); pass("SP สูงกว่าเกณฑ์: ไม่กิน");
  // เลือดมาก่อน: เลือดต่ำ + SP ต่ำ พร้อมกัน → กินยาแดงก่อน
  await send({ t: "bot", potionAt: 50, spAt: 30 });
  p.sp = 10; p.hp = Math.floor(p.maxHp * 0.2);
  auto(30_000); assert.equal(p.inv.get("potion_red"), 2); assert.equal(p.inv.get("potion_sky"), 1); pass("เลือดต่ำ+SP ต่ำพร้อมกัน: กินยาแดงก่อน");
  auto(32_000); assert.equal(p.inv.get("potion_sky") <= 1, true); 
  // ข้อความ bot ที่ไม่มี spAt (บอทผู้ชำนาญ) ไม่ล้างค่ายาฟ้า
  await send({ t: "bot", potionAt: 40 }); assert.equal(p.spAt, 30); pass("ข้อความ bot ที่ไม่ส่ง spAt: คงค่ายาฟ้าเดิม");
  // ค่านอกช่วง = ปิด · ไม่มียาฟ้า = ไม่ล้ม
  await send({ t: "bot", potionAt: 0, spAt: 999 }); assert.equal(p.spAt, 0); pass("spAt นอกช่วง = ปิด");
  p.inv.set("potion_sky", 0); await send({ t: "bot", potionAt: 0, spAt: 50 }); p.sp = 1; auto(50_000); assert.equal(p.sp, 1); pass("ไม่มียาฟ้า: ไม่ล้ม ไม่เปลี่ยนอะไร");
  console.log(`ผ่านทั้งหมด ${n} ข้อ`);
})();
