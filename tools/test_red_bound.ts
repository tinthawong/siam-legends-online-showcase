// เทสต์กฎของแดงผูกตัวละคร (ผู้ใช้สั่ง 2026-10-28 ล่าสุด): แดงทุกชิ้น (รวมของบอสโลก/บอสดันเจี้ยน) +0 เทรด/ขาย/ฝากได้ · ตีบวกแล้วผูก
import { isRedBound, planMarketSell } from "../shared/marketConfig";
import { WBW_DEFS } from "../shared/worldBossWeapons";
import { ITEMS } from "../shared/items";
import { BOSS_DROP_DEFS } from "../shared/bossDropItems";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, info?: unknown) => { if (c) { pass++; console.log("  ✓", name); } else { fail++; console.log("  ✗", name, info ?? ""); } };
const gear = Object.keys(ITEMS).find((k) => ITEMS[k].kind === "equip" && /_t2[0-9]$/.test(k) && !ITEMS[k].bound)!;
const wbw = WBW_DEFS[0].item;
const dgb = BOSS_DROP_DEFS[0].item;   // อาวุธบอสดันเจี้ยน (ตกมา q 0)
const sell = (item: string, quality: number, enhance = 0) => planMarketSell({ item, gear: true, qty: 1, price: 1_000_000, quality, enhance, have: 1, used: 0, money: 1e9 });
ok(!isRedBound(gear, 5, 0) && isRedBound(gear, 5, 7) && !isRedBound(gear, 4, 9) && !isRedBound(gear, null, 5), "แดงเลื่อนขั้น: +0 ไม่ผูก · ตีบวกแล้วผูก · ส้ม/ไม่มีสุ่มตีบวก = ไม่ผูก", gear);
ok(!isRedBound(wbw, 5, 0) && isRedBound(wbw, 5, 1), "อาวุธบอสโลก: +0 ไม่ผูก · ตีบวกแล้วผูก", wbw);
ok(!isRedBound(dgb, 0, 0) && isRedBound(dgb, 0, 3), "อาวุธบอสดันเจี้ยน: +0 ไม่ผูก · ตีบวกแล้วผูก", dgb);
const rg = sell(gear, 5, 0), rw0 = sell(wbw, 5, 0), rw1 = sell(wbw, 5, 2), r4 = sell(gear, 4, 5);
ok(rg.ok || (rg as { code: string }).code !== "NOT_SELLABLE", "แดงเลื่อนขั้น +0 ลงขายได้", rg);
const rg2 = sell(gear, 5, 1);
ok(!rg2.ok && rg2.code === "NOT_SELLABLE", "แดงเลื่อนขั้น +1 ลงขายไม่ได้", rg2);
ok(rw0.ok || (rw0 as { code: string }).code !== "NOT_SELLABLE", "อาวุธบอสโลกแดง +0 ลงขายได้", rw0);
ok(!rw1.ok && rw1.code === "NOT_SELLABLE", "อาวุธบอสโลกแดงตีบวกแล้ว ลงขายไม่ได้", rw1);
ok(r4.ok || (r4 as { code: string }).code !== "NOT_SELLABLE", "ส้มตีบวกยังลงขายได้", r4);
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
