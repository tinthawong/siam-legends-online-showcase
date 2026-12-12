// ผอบยา (+2,000) / โกศยา (+5,000) · แพ็ก potions_2k5k (ผู้ใช้ส่ง 2026-11-26): ร้านยาซื้อได้ · กดใช้ได้ · คูลดาวน์ 2 วิ · บอทกินยาเลือกได้ · ขายคืนครึ่งราคา
// รัน: node tools/run_test_potions_2k5k.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { equipOf, type ItemInst } from "../server/src/gearStore";
import { ITEMS } from "../shared/items";
import { POTION_COOLDOWN_MS, MAX_BUY_USE } from "../shared/constants";
import { shopRows } from "../shared/itemSources";
import { sellPriceOf, planSell } from "../shared/lootSell";
import { autoSellPrice } from "../shared/vipAutoSell";
import { planShopBuy } from "../shared/itemSources";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const NEW = [["potion_hp2000", "ผอบยาแดง", 2000, 0, 10000], ["potion_hp5000", "โกศยาแดง", 5000, 0, 25000], ["potion_sp2000", "ผอบยาฟ้า", 0, 2000, 15000], ["potion_sp5000", "โกศยาฟ้า", 0, 5000, 35000]] as const;
for (const [id, name, hp, sp, price] of NEW) {
  const d = ITEMS[id];
  ok(!!d && d.name === name && d.kind === "use" && (d.heal ?? 0) === hp && (d.sp ?? 0) === sp && d.price === price && d.cdMs === 2000 && !d.charBound, `${name}: ฟื้น ${hp || sp} ราคา ${price} คูลดาวน์ 2 วิ เทรดได้`, d);
  ok(sellPriceOf(id) === price / 2, `${name}: ขายคืนแม่ค้ายาครึ่งราคา`, sellPriceOf(id));
  ok(autoSellPrice(id, { on: true, vip: true } as never) === undefined, `${name}: ขายอัตโนมัติ VIP ไม่ขายยา`);
}
const rows = shopRows("npc_potion");
ok(rows.slice(-4).map((r) => `${r.item}:${r.price}`).join() === "potion_hp2000:10000,potion_hp5000:25000,potion_sp2000:15000,potion_sp5000:35000", "ร้านยา: ต่อท้ายยาเดิม เรียงผอบแดง โกศแดง ผอบฟ้า โกศฟ้า", rows.slice(-4));
{   // ซื้อ: เบี้ยพอ = ได้ · ไม่พอ = ไม่ได้ · ครั้งละไม่เกิน 999
  const buy = (count: number, money: number) => planShopBuy({ npc: "npc_potion", item: "potion_hp5000", count, level: 300, money, cls: "muay", nearNpc: () => true, maxCount: MAX_BUY_USE, invLimit: null, haveKinds: [] });
  const a = buy(10, 250_000), b = buy(10, 249_999), c = buy(1000, 1e12);
  ok(a.ok && (a as { cost: number }).cost === 250_000, "ซื้อโกศยาแดง 10 ขวด = 250,000", a);
  ok(!b.ok && !c.ok, "เบี้ยไม่พอ / เกิน 999 ต่อครั้ง = ซื้อไม่ได้", [b, c]);
}
{   // ขายคืน
  const s = planSell({ npc: "npc_potion", item: "potion_sp5000", count: 3, have: () => 5, nearNpc: () => true });
  ok(s.ok && (s as { gain: number }).gain === 3 * 17500, "ขายโกศยาฟ้า 3 ขวด ได้ 52,500", s);
}
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: {}, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
room.map = getMap("ban-pak-ao");
const ws = { send: () => {}, deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
const items: ItemInst[] = []; const st = newStats(), der = derive(300, st, gearOf(equipOf(items), {}));
const gear = gearOf(equipOf(items), {});
const p: Record<string, any> = { id: "p1", kind: "player", name: "x", userId: "u", x: 5, y: 5, hp: 10, maxHp: 30_000, sp: 0, maxSp: 20_000, level: 300, dead: false, ws, der, st: { ...st }, points: 0, gear, money: 0, quests: { active: {}, done: [] }, inv: new Map(), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", cls: null, party: null, dashEndAt: 0, fx: [], potionCd: {}, nextPotionAt: 0, nextSpPotionAt: 0 };
room.players.set("p1", p);
const T0 = 1_000_000;
{   // กดใช้
  p.inv = new Map([["potion_hp2000", 3], ["potion_hp5000", 3], ["potion_sp2000", 3], ["potion_sp5000", 3], ["potion_red_jar", 3]]);
  ok(room.usePotion(p, "potion_hp2000", T0) && p.hp === 2010 && p.inv.get("potion_hp2000") === 2, "ผอบยาแดง: +2,000 HP", p.hp);
  ok(!room.usePotion(p, "potion_hp5000", T0 + 500), "ยา HP กลุ่มเดียวกัน: ติดคูลดาวน์รวมของยา HP");
  ok(room.usePotion(p, "potion_hp5000", T0 + POTION_COOLDOWN_MS + 10) && p.hp === 7010, "พ้นคูลดาวน์ 2 วิ: โกศยาแดง +5,000", p.hp);
  ok(!room.usePotion(p, "potion_hp2000", T0 + POTION_COOLDOWN_MS + 500), "ยา HP กินได้ทีละขวดทุก 2 วิ (ร่วมกลุ่ม)");
  ok(room.usePotion(p, "potion_hp2000", T0 + POTION_COOLDOWN_MS * 2 + 20), "ครบ 2 วิ ผอบยาแดงใช้ได้อีก");
  ok(room.usePotion(p, "potion_sp5000", T0 + 10) && p.sp === 5000, "โกศยาฟ้า: +5,000 SP (คูลดาวน์แยกจากยา HP)", p.sp);
  p.hp = p.maxHp; ok(!room.usePotion(p, "potion_hp5000", T0 + 50_000), "เลือดเต็ม = ไม่เสียยา");
  p.hp = p.maxHp - 100; const before = p.hp; room.usePotion(p, "potion_hp5000", T0 + 60_000);
  ok(p.hp === p.maxHp && p.hp - before === 100, "ฟื้นไม่เกินเลือดสูงสุด");
}
{   // บอทกินยา
  const ord = (pref: string | undefined, kind: "heal" | "sp" = "heal") => { p.potionPref = pref; return room.potionOrder(p, kind).join(); };
  p.inv = new Map([["potion_hp2000", 2], ["potion_hp5000", 2], ["potion_red_jar", 2], ["potion_red", 2], ["potion_sp2000", 2], ["potion_sp5000", 2], ["potion_sky_jar", 2]]);
  ok(ord("big_first") === "potion_hp5000,potion_hp2000,potion_red_jar,potion_red", "ใหญ่ก่อน: โกศ → ผอบ → โถยา → เล็ก", ord("big_first"));
  ok(ord("small_first") === "potion_red,potion_red_jar,potion_hp2000,potion_hp5000", "เล็กก่อน: เล็ก → โถยา → ผอบ → โกศ", ord("small_first"));
  ok(ord("big_first", "sp") === "potion_sp5000,potion_sp2000,potion_sky_jar", "ยา SP ใหญ่ก่อน: โกศฟ้า → ผอบฟ้า → โถยาฟ้า", ord("big_first", "sp"));
  p.potionPref = "big_first"; p.potionAt = 50; p.hp = 100; p.nextPotionAt = 0; p.potionCd = {};
  room.autoPotion(p, 9_000_000);
  ok(p.inv.get("potion_hp5000") === 1 && p.hp === 5100, "บอท (ใหญ่ก่อน) กินโกศยาแดงเมื่อเลือดต่ำ", [p.hp, [...p.inv]]);
  p.spAt = 50; p.sp = 0; p.nextSpPotionAt = 0;
  room.autoPotion(p, 9_000_100);
  ok(p.inv.get("potion_sp5000") === 1 && p.sp === 5000, "บอทกินโกศยาฟ้าเมื่อ SP ต่ำ", [p.sp, [...p.inv]]);
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
