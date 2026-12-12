// ทดสอบย้ายตีบวก (ผู้ใช้สั่ง 2026-11-01 · shared/enhanceMoveConfig.ts · MapRoom.enhanceMove) · node tools/run_ts.mjs tools/test_enhance_move.ts
import { MapRoom } from "../server/src/MapRoom";
import { MAPS } from "../shared/map";
import { emptyLog } from "../shared/quests";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { ITEMS } from "../shared/items";
import { ENHANCE_MOVE_COST_PER_LV, MOVE_YANTRAS, planMove } from "../shared/enhanceMoveConfig";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
function mk(failDb = false) {
  const batches: string[][] = [];
  const db: any = { prepare: (sql: string) => ({ sql, bind: () => ({ sql }), all: async () => ({ results: [] }), first: async () => null, run: async () => ({}) }),
    batch: async (st: { sql: string }[]) => { if (failDb) throw new Error("D1 ล้ม"); batches.push(st.map((x) => x.sql)); return st.map(() => ({ meta: { changes: 1 } })); } };
  const room: any = new (MapRoom as any)({ getWebSockets: () => [] }, { DB: db });
  room.map = MAPS["ban-pak-ao"];
  const msgs: any[] = [];
  const ws: any = { send: (m: string) => msgs.push(JSON.parse(m)), deserializeAttachment: () => ({ id: "p1" }), close() {} };
  const st = newStats(), gear = gearOf({}), der = derive(60, st, gear);
  const p: any = { id: "p1", kind: "player", name: "t", userId: "u", look: {}, x: 1, y: 1, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, path: [], ws, level: 60, exp: 0, money: 1_000_000, st, points: 0, der, gear, equip: {}, inv: new Map<string, number>(), items: [], gearV: 1, gearRemoved: new Set<string>(), weaponEl: null, coat: null, quests: emptyLog(), dead: false, talk: null, target: null, auto: false, pickup: null, skill: null, skillReady: {}, mapId: "ban-pak-ao" };
  room.players.set("p1", p);
  return { room, p, msgs, batches };
}
const last = (msgs: any[], t: string) => [...msgs].reverse().find((m) => m.t === t);
(async () => {
  ok(MOVE_YANTRAS.every((y) => ITEMS[y.item]?.mall === true && ITEMS[y.item].kind === "material"), "ยันต์ย้ายตีบวก 6 สีลงทะเบียน (วัตถุดิบ · มอลล์)");
  {
    const { room, p, msgs, batches } = mk();
    p.items.push({ id: "a", item: "armor_t13", enhance: 9, slot: null, roll: { q: 3, m: 1.2, x: [] } }, { id: "b", item: "armor_t14", enhance: 4, slot: null, roll: { q: 2, m: 1.1, x: [] } }, { id: "w", item: "wpn_gun_pistol_t13", enhance: 0, slot: null, roll: { q: 2, m: 1, x: [] } });
    await room.enhanceMove(p, { t: "enhance_move", reqId: "r0", from: "a", to: "b" });
    ok(last(msgs, "enhance_move_error")?.code === "NO_YANTRA" && batches.length === 0, "ไม่มียันต์สีชิ้นใหม่ (ม่วง) = ปฏิเสธ");
    p.inv.set("yan_move_pur", 2);
    await room.enhanceMove(p, { t: "enhance_move", reqId: "r1", from: "a", to: "w" });
    ok(last(msgs, "enhance_move_error")?.code === "SLOT_MISMATCH", "เกราะ → อาวุธ = ช่องไม่ตรง");
    await room.enhanceMove(p, { t: "enhance_move", reqId: "r2", from: "a", to: "b" });
    const r = last(msgs, "enhance_move_result");
    ok(r?.level === 9 && p.items[1].enhance === 9 && p.items[0].enhance === 0, "ชิ้นใหม่ได้ +9 · ชิ้นเดิม +0 · ค่าบวกเดิมของชิ้นใหม่ (+4) ถูกแทน", p.items.map((i: any) => i.enhance));
    ok(p.inv.get("yan_move_pur") === 1 && p.money === 1_000_000 - 9 * ENHANCE_MOVE_COST_PER_LV, "หักยันต์ม่วง 1 · เบี้ย 9×20,000", [p.inv.get("yan_move_pur"), p.money]);
    ok(batches.length === 1 && batches[0].filter((q) => q.startsWith("UPDATE item_instances SET enhance")).length === 2 && batches[0].some((q) => q.includes("money")), "บันทึกครั้งเดียว: ค่าบวก 2 ชิ้น + ยันต์ + เบี้ย", batches);
    await room.enhanceMove(p, { t: "enhance_move", reqId: "r3", from: "a", to: "b" });
    ok(last(msgs, "enhance_move_error")?.code === "NO_ENHANCE", "ชิ้นเดิม +0 แล้วย้ายอีก = ปฏิเสธ");
  }
  {
    const { room, p, msgs } = mk();
    p.items.push({ id: "a", item: "armor_t13", enhance: 12, slot: null, roll: { q: 3, m: 1, x: [] } }, { id: "b", item: "armor_t14", enhance: 0, slot: null, roll: { q: 0, m: 1, x: [] } });
    p.inv.set("yan_move_wht", 1);
    await room.enhanceMove(p, { t: "enhance_move", reqId: "c1", from: "a", to: "b" });
    ok(last(msgs, "enhance_move_error")?.code === "OVER_CAP", "+12 ไปชิ้นขาว (ตันที่ +5) = เกินเพดาน");
    p.money = 10; p.items[0].enhance = 3; await room.enhanceMove(p, { t: "enhance_move", reqId: "c2", from: "a", to: "b" });
    ok(last(msgs, "enhance_move_error")?.code === "NO_MONEY", "เบี้ยไม่พอ = ปฏิเสธ");
  }
  {
    const { room, p, msgs } = mk(true);
    p.items.push({ id: "a", item: "armor_t13", enhance: 5, slot: null, roll: { q: 3, m: 1, x: [] } }, { id: "b", item: "armor_t14", enhance: 1, slot: null, roll: { q: 3, m: 1, x: [] } });
    p.inv.set("yan_move_org", 1);
    await room.enhanceMove(p, { t: "enhance_move", reqId: "f1", from: "a", to: "b" });
    ok(last(msgs, "enhance_move_error")?.code === "SAVE_FAILED" && p.items[0].enhance === 5 && p.items[1].enhance === 1 && p.inv.get("yan_move_org") === 1 && p.money === 1_000_000, "บันทึกล้ม = ไม่มีอะไรเปลี่ยน");
  }
  ok(!planMove({ item: "x", enhance: 3, q: 0, slot: "armor" }, { item: "y", enhance: 0, q: 0, slot: "armor" }, { money: 0, count: () => 1 }).ok, "planMove (ใช้ร่วม client) เบี้ยไม่พอ");
  console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
  process.exit(fail ? 1 : 0);
})();
