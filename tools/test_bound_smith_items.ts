// เทสต์ของช่างตีบวกแบบผูกตัวละคร (<รหัส>_cb · รางวัลล็อกอิน 30 วัน / ดรอปที่ผูกตัวละคร): นับรวมกับของปกติ · หักแบบผูกก่อน · เขียน D1 ตามรหัสที่หักจริง
// รัน: node tools/run_ts.mjs tools/test_bound_smith_items.ts
import { MapRoom } from "../server/src/MapRoom";
import { probeCards, probeRolls } from "../server/src/gearStore";
import { CB_POOLED_ITEMS, ITEMS, RED_STONE, pooledCount, pooledSplit } from "../shared/items";
import { REROLL_ALL_ITEM, REROLL_LINE_ITEM, REROLL_LOCK_ITEM, rerollCost } from "../shared/rerollConfig";
import { UNELEM_BIA, UNELEM_ITEM } from "../shared/unelementConfig";
import { CARDS, UNCARD_ITEM } from "../shared/cardConfig";
import { UPGRADE_MONEY, Q_ORANGE } from "../shared/forgeConfig";
import { derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const group = (n: string) => console.log("•", n);

group("ไอเทมผูกตัวละคร");
const WANT = ["reroll_scroll", "reroll_line", "reroll_lock", "yan_unelem", "yan_uncard", "stone_red", "yan_move_wht", "yan_move_grn", "yan_move_blu", "yan_move_pur", "yan_move_org", "yan_move_red"];
ok(WANT.every((id) => CB_POOLED_ITEMS.includes(id)) && CB_POOLED_ITEMS.length === WANT.length, "รายการของที่มีแบบผูกตัวละคร", CB_POOLED_ITEMS);
for (const id of WANT) {
  const b = ITEMS[id], c = ITEMS[`${id}_cb`];
  ok(!!c && c.charBound === true && c.kind === b.kind && c.icon === b.icon && c.name === `${b.name} (ผูกตัวละคร)` && c.price === undefined && !b.charBound, `${id}_cb: ผูกตัวละคร รูป/ชนิดเดียวกับของปกติ`, c);
}
ok(ITEMS.reroll_scroll_cb.rerollScroll === true, "ยันต์รีออฟผูกตัวละครกดใช้จากกระเป๋าแล้วเปิดหน้ารีออฟได้เหมือนเดิม");

group("นับรวม / หักแบบผูกก่อน");
const inv = (o: Record<string, number>) => (i: string) => o[i] ?? 0;
ok(pooledCount("reroll_lock", inv({ reroll_lock: 2, reroll_lock_cb: 3 })) === 5, "นับรวม 2 + 3");
ok(pooledCount("charm_luck", inv({ charm_luck: 2, charm_luck_cb: 3 })) === 2, "ของนอกรายการ (ยันต์เสริมโชค · หน้าตีบวกนับแยกเอง) นับตรงตัว ไม่นับซ้ำ");
ok(JSON.stringify(pooledSplit("reroll_lock", 4, inv({ reroll_lock: 2, reroll_lock_cb: 3 }))) === JSON.stringify([["reroll_lock_cb", 3], ["reroll_lock", 1]]), "หัก 4: ผูก 3 ก่อน แล้วปกติ 1");
ok(JSON.stringify(pooledSplit("reroll_lock", 1, inv({ reroll_lock: 2 }))) === JSON.stringify([["reroll_lock", 1]]), "ไม่มีแบบผูก = หักของปกติ");

// ---------- server ----------
const mkDb = () => {
  const rows: string[] = []; let fail = false;
  const st = (q: string): any => { const s: any = { q, args: [] as unknown[], bind: (...a: unknown[]) => { s.args = a; return s; }, first: async () => null, all: async () => ({ results: [] }), run: async () => ({ meta: { changes: 1 } }) }; return s; };
  const db = { prepare: (q: string) => st(q), batch: async (sts: any[]) => { if (fail) throw new Error("x"); for (const s of sts) rows.push(s.args.join(",")); return sts.map(() => ({ meta: { changes: 1 } })); } };
  return { db, rows, setFail: (v: boolean) => { fail = v; } };
};
const mkRoom = (db: unknown) => {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: db } as never) as unknown as Record<string, any>;
  room.invOf = () => []; room.questInvChanged = () => {}; room.stats = () => ({}); room.bookSend = () => {};
  return room;
};
const mkP = (room: Record<string, any>, invInit: [string, number][]) => {
  const log: any[] = [];
  const st = newStats(), der = derive(60, st, NO_GEAR);
  const p: any = { id: "p", kind: "player", userId: "u", name: "t", dead: false, money: 10_000_000, inv: new Map(invInit), ws: { send: (s: string) => log.push(JSON.parse(s)) }, items: [], gearV: 1, gearRemoved: new Set(), der, st, gear: NO_GEAR, equip: {}, quests: { active: {}, done: [] }, level: 60, hp: der.maxHp, maxHp: der.maxHp, sp: 0, maxSp: 0, skillReady: {}, cls: null };
  room.players.set("p", p);
  const last = (t: string) => [...log].reverse().find((m) => m.t === t);
  return { p, last };
};
const W = "wpn_muay_wrap_t1";

await (async () => {
  await probeRolls({ prepare: () => ({ all: async () => ({ results: [] }) }) } as never);

  group("รีออฟ: ยันต์รีแถว / ยันต์รีออฟ / ยันต์ล็อค แบบผูกตัวละคร");
  {
    const { db, rows, setFail } = mkDb(), room = mkRoom(db); room.gearChanged = () => {};
    const { p, last } = mkP(room, [[`${REROLL_LINE_ITEM}_cb`, 1], [REROLL_LINE_ITEM, 1], [`${REROLL_ALL_ITEM}_cb`, 1], [`${REROLL_LOCK_ITEM}_cb`, 1], [REROLL_LOCK_ITEM, 1]]);
    p.items.push({ id: "w", item: W, enhance: 0, slot: null, roll: { q: 3, m: 1.2, x: [{ k: "str", v: 5 }, { k: "agi", v: 5 }, { k: "luk", v: 5 }, { k: "dex", v: 5 }] } });
    const cost = rerollCost(W);
    await room.smithReroll(p, "a", "w", { mode: "line", idx: 0 });
    ok(last("reroll_result")?.reqId === "a" && p.inv.get(`${REROLL_LINE_ITEM}_cb`) === 0 && p.inv.get(REROLL_LINE_ITEM) === 1 && rows.includes(`u,${REROLL_LINE_ITEM}_cb,0`), "รีแถว: หักยันต์รีแถวผูกตัวละครก่อน (D1 เขียนรหัส _cb)", [[...p.inv], rows]);
    await room.smithReroll(p, "b", "w", { mode: "line", idx: 1 });
    ok(last("reroll_result")?.reqId === "b" && p.inv.get(REROLL_LINE_ITEM) === 0, "รีแถวครั้งที่ 2: หมดแบบผูก ใช้ของปกติ");
    // รีทั้งหมด ล็อค 2 แถว: มีล็อคผูก 1 + ปกติ 1 · ยันต์รีออฟมีแต่แบบผูก
    rows.length = 0;
    const keep = [p.items[0].roll.x[0], p.items[0].roll.x[1]];
    await room.smithReroll(p, "c", "w", { mode: "all", locks: [0, 1] });
    ok(last("reroll_result")?.reqId === "c" && p.items[0].roll.x[0] === keep[0] && p.items[0].roll.x[1] === keep[1], "รีทั้งหมด ล็อค 2 แถว ด้วยยันต์รีออฟผูกตัวละคร + ล็อคผูก 1 ปกติ 1");
    ok(p.inv.get(`${REROLL_ALL_ITEM}_cb`) === 0 && p.inv.get(`${REROLL_LOCK_ITEM}_cb`) === 0 && p.inv.get(REROLL_LOCK_ITEM) === 0, "หักครบ: รีออฟ_cb 1 · ล็อค_cb 1 · ล็อค 1", [...p.inv]);
    ok(rows.includes(`u,${REROLL_ALL_ITEM}_cb,0`) && rows.includes(`u,${REROLL_LOCK_ITEM}_cb,0`) && rows.includes(`u,${REROLL_LOCK_ITEM},0`) && p.money === 10_000_000 - 3 * cost, "D1 ได้ทุกรหัสที่หัก + เบี้ย", rows);
    p.inv.set(`${REROLL_ALL_ITEM}_cb`, 1); setFail(true);
    await room.smithReroll(p, "d", "w", { mode: "all", locks: [] });
    ok(last("reroll_error")?.code === "SAVE_FAILED" && p.inv.get(`${REROLL_ALL_ITEM}_cb`) === 1, "บันทึกล้ม: ยันต์ผูกไม่หาย");
    setFail(false);
    p.inv.set(`${REROLL_ALL_ITEM}_cb`, 0);
    await room.smithReroll(p, "e", "w", { mode: "all", locks: [] });
    ok(last("reroll_error")?.code === "NO_SCROLL", "ไม่มีทั้งสองแบบ = ยันต์รีออฟไม่พอ");
  }

  group("ย้ายตีบวก: ยันต์ย้ายผูกตัวละคร");
  {
    const { db, rows } = mkDb(), room = mkRoom(db); room.gearChanged = () => {};
    const { p, last } = mkP(room, [["yan_move_wht_cb", 1], ["yan_move_wht", 1]]);
    p.items.push({ id: "a", item: "armor_t13", enhance: 4, slot: null, roll: { q: 3, m: 1, x: [] } }, { id: "b", item: "armor_t14", enhance: 0, slot: null, roll: { q: 0, m: 1, x: [] } });
    await room.enhanceMove(p, { t: "enhance_move", reqId: "m1", from: "a", to: "b" });
    ok(last("enhance_move_result")?.reqId === "m1" && p.items[1].enhance === 4 && p.inv.get("yan_move_wht_cb") === 0 && p.inv.get("yan_move_wht") === 1 && rows.includes("u,yan_move_wht_cb,0"), "หักยันต์ย้ายขาวผูกตัวละครก่อน", [[...p.inv], rows]);
    p.inv.set("yan_move_wht", 0); p.inv.set("yan_move_wht_cb", 1); p.items[1].enhance = 0; p.items[0].enhance = 3;
    await room.enhanceMove(p, { t: "enhance_move", reqId: "m2", from: "a", to: "b" });
    ok(last("enhance_move_result")?.reqId === "m2" && p.inv.get("yan_move_wht_cb") === 0, "มีแต่แบบผูก = ย้ายได้");
  }

  group("ถอดธาตุ: ยันต์ถอดธาตุผูกตัวละคร");
  {
    const { db, rows } = mkDb(), room = mkRoom(db); room.gearChanged = () => {};
    const { p, last } = mkP(room, [[`${UNELEM_ITEM}_cb`, 1]]);
    p.items.push({ id: "w", item: W, enhance: 3, slot: null, element: "fire" });
    await room.unelement(p, { reqId: "e1", inst: "w", keep: true });
    ok(last("unelem_result")?.reqId === "e1" && p.items[0].element === null && p.inv.get(`${UNELEM_ITEM}_cb`) === 0 && p.money === 10_000_000 - UNELEM_BIA && rows.includes(`u,${UNELEM_ITEM}_cb,0`), "เก็บคัมภีร์ด้วยยันต์ถอดธาตุผูกตัวละคร", [[...p.inv], rows]);
  }

  group("ถอดการ์ด: ยันต์ถอดการ์ดผูกตัวละคร");
  {
    const { db, rows } = mkDb(), room = mkRoom(db);
    await probeCards(db as never);
    const card = [...CARDS].find((c) => c.slot === "weapon")!;
    const { p, last } = mkP(room, [[`${UNCARD_ITEM}_cb`, 1], [UNCARD_ITEM, 2]]);
    p.items.push({ id: "w", item: W, enhance: 0, slot: null, roll: { q: 3, m: 1, x: [] }, cards: [card.id] });
    await room.cardRemove(p, "c1", "w");
    ok(last("card_result")?.op === "remove" && !p.items[0].cards?.[0] && p.inv.get(card.id) === 1 && p.inv.get(`${UNCARD_ITEM}_cb`) === 0 && p.inv.get(UNCARD_ITEM) === 2 && rows.includes(`u,${UNCARD_ITEM}_cb,0`), "หักยันต์ถอดการ์ดผูกตัวละครก่อน", [[...p.inv], rows, last("card_error")]);
  }

  group("เลื่อนคุณภาพส้ม→แดง: หินแดงผูกตัวละคร");
  {
    const { db, rows } = mkDb(), room = mkRoom(db); room.gearChanged = () => {};
    const { p, last } = mkP(room, [[`${RED_STONE}_cb`, 1], [RED_STONE, 1]]);
    p.items.push({ id: "o", item: "armor_t10", enhance: 0, slot: null, roll: { q: Q_ORANGE, m: 1.3, x: [{ k: "str", v: 9 }] } });
    const orig = Math.random; Math.random = () => 0.99;
    await room.forgeUp(p, { t: "forge_up", reqId: "f1", inst: "o" });
    Math.random = orig;
    ok(last("forge_result")?.stone === `${RED_STONE}_cb` && p.inv.get(`${RED_STONE}_cb`) === 0 && p.inv.get(RED_STONE) === 1 && p.money === 10_000_000 - UPGRADE_MONEY && rows.includes(`u,${RED_STONE}_cb,0`), "ใช้หินแดงผูกตัวละครก่อน", [[...p.inv], rows, last("forge_error")]);
    p.inv.set(RED_STONE, 0); p.inv.set(`${RED_STONE}_cb`, 1);
    await room.forgeUp(p, { t: "forge_up", reqId: "f2", inst: "o" });
    ok(last("forge_result")?.reqId === "f2", "มีแต่หินแดงผูกตัวละคร = เลื่อนได้");
  }
})();

console.log(`\nbound_smith_items: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
