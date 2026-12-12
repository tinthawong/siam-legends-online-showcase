// บัตร x2 EXP รายวัน (ผู้ใช้สั่ง 2026-11-25): 1/3/7 วัน 250/650/1,350 ทอง · นับเวลาจริง · ใช้ซ้อนต่อเวลา · ลงตลาดได้ก่อนใช้
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { ITEMS, MALL_TRADABLE } from "../shared/items";
import { MALL_PRODUCTS } from "../shared/mallConfig";
import { parseLog } from "../shared/quests";
let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
for (const [d, price] of [[1, 250], [3, 650], [7, 1350]] as const) {
  const prod = MALL_PRODUCTS.find((x) => x.id === `exppass${d}`);
  ok(!!prod && prod.price === price && prod.grant?.[0]?.item === `exp_pass_${d}d`, `ร้านทอง: บัตร ${d} วัน ${price} ทอง`, prod?.price);
  ok(ITEMS[`exp_pass_${d}d`]?.expPassMs === d * 86_400_000 && MALL_TRADABLE(`exp_pass_${d}d`), `บัตร ${d} วัน = ${d * 24} ชม. ลงตลาดได้`);
}
const r = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
r.map = getMap("ban-pak-ao"); r.broadcast = () => {}; r.send = () => {}; r.save = async () => {}; r.invOf = () => [];
const p: Record<string, any> = { id: "p", userId: "p", name: "p", dead: false, quests: {}, inv: new Map([["exp_pass_1d", 2], ["exp_pass_7d", 1]]), mall: { boostMs: 3_600_000 } };
const now = 1_000_000_000;
r.useExpPass(p, "exp_pass_1d", now);
ok(p.quests.expPassUntil === now + 86_400_000 && p.inv.get("exp_pass_1d") === 1, "ใช้ 1 วัน: หมดเวลาอีก 24 ชม. หักบัตร 1 ใบ");
r.useExpPass(p, "exp_pass_7d", now + 1000);
ok(p.quests.expPassUntil === now + 8 * 86_400_000, "ใช้ซ้อน: ต่อจากเวลาเดิม");
ok(r.expBoostLeft(p, now) === 8 * 86_400_000 + 3_600_000, "ป้ายนับถอยหลัง = รายวันเหลือ + รายชั่วโมง");
p.inv.set("exp_pass_7d", 0); r.useExpPass(p, "exp_pass_7d", now);
ok(p.quests.expPassUntil === now + 8 * 86_400_000, "ไม่มีบัตร = ไม่เพิ่ม");
ok(parseLog(JSON.stringify({ expPassUntil: 1_900_000_000_000, dropMs: 5000 })).expPassUntil === 1_900_000_000_000, "บันทึกแล้วโหลดใหม่ (วาป/ล็อกอิน) บัตรรายวันยังอยู่");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
