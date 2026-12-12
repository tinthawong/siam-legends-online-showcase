// เทสต์ถอดธาตุอาวุธที่ช่างตีบวก (แพ็ก blacksmith v2 · ผู้ใช้สั่ง 2026-11-01 · shared/unelementConfig.ts)
// รัน: node tools/run_ts.mjs tools/test_unelement.ts
import { MapRoom } from "../server/src/MapRoom";
import { planUnelement, UNELEM_BIA, UNELEM_ITEM, scrollOfElement } from "../shared/unelementConfig";
import { UPGRADE_MONEY, UPGRADE_STEP } from "../shared/forgeConfig";
import { ITEMS } from "../shared/items";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };

ok(ITEMS[UNELEM_ITEM]?.name === "ยันต์ถอดธาตุ" && ITEMS.yan_uncard?.name === "ยันต์ถอดการ์ด", "ไอเทมใหม่ 2 ชิ้น");
ok(!!ITEMS[scrollOfElement("fire")]?.scroll, "คัมภีร์คืน = ม้วนคาถาธาตุเดิม");
ok(UPGRADE_MONEY === 200_000 && UPGRADE_STEP[3]?.rate === 20, "เลื่อนคุณภาพ 200,000 เบี้ย · 20%");
const base = { weapon: true, element: "fire", keep: false, money: 1e9, yantraHave: 0 };
ok(planUnelement(base).ok, "ถอดธรรมดา: เบี้ยอย่างเดียว");
ok((planUnelement({ ...base, keep: true }) as { code?: string }).code === "NO_YANTRA", "เก็บคัมภีร์ต้องมียันต์");
ok((planUnelement({ ...base, weapon: false }) as { code?: string }).code === "NOT_WEAPON" && (planUnelement({ ...base, element: null }) as { code?: string }).code === "NO_ELEMENT" && (planUnelement({ ...base, money: UNELEM_BIA - 1 }) as { code?: string }).code === "NO_MONEY", "ไม่ใช่อาวุธ / ไม่มีธาตุ / เบี้ยไม่พอ");

await (async () => {
  const sql: string[] = []; let failBatch = false;
  const mkSt = (q: string): any => { const st: any = { q, args: [] as unknown[], bind: (...a: unknown[]) => { st.args = a; return st; }, first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) }; return st; };
  const db = { prepare: (q: string) => mkSt(q), batch: async (sts: any[]) => { if (failBatch) throw new Error("x"); for (const s of sts) sql.push(s.q.split(" ").slice(0, 3).join(" ") + "|" + s.args.join(",")); return []; } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: db } as never) as unknown as Record<string, any>;
  room.invOf = () => []; room.questInvChanged = () => {}; room.gearChanged = () => {}; room.stats = () => ({});
  const log: any[] = [];
  const p: any = { id: "p", userId: "u", name: "t", dead: false, money: 200_000, inv: new Map([[UNELEM_ITEM, 1]]), ws: { send: (s: string) => log.push(JSON.parse(s)) },
    items: [{ id: "w", item: "wpn_muay_wrap_t1", enhance: 3, slot: null, element: "fire" }, { id: "a", item: "armor_t1", enhance: 0, slot: null, element: null }] };
  room.players.set("p", p);
  const last = (t: string) => [...log].reverse().find((m) => m.t === t);
  await room.unelement(p, { reqId: "e1", inst: "a", keep: false });
  ok(last("unelem_error")?.code === "NOT_WEAPON", "เสื้อถอดธาตุไม่ได้");
  failBatch = true;
  await room.unelement(p, { reqId: "e2", inst: "w", keep: true });
  ok(last("unelem_error")?.code === "SAVE_FAILED" && p.items[0].element === "fire" && p.money === 200_000 && p.inv.get(UNELEM_ITEM) === 1, "บันทึกล้ม: ไม่เปลี่ยนอะไร");
  failBatch = false;
  await room.unelement(p, { reqId: "e3", inst: "w", keep: true });
  ok(last("unelem_result")?.reqId === "e3" && p.items[0].element === null && p.items[0].enhance === 3 && p.money === 200_000 - UNELEM_BIA && p.inv.get(UNELEM_ITEM) === 0 && p.inv.get(scrollOfElement("fire")) === 1, "เก็บคัมภีร์: ธาตุหาย ค่าบวกอยู่ เสียเบี้ย+ยันต์ ได้คัมภีร์คืน", [p.items[0], p.money, [...p.inv]]);
  ok(sql.some((s) => s.includes(scrollOfElement("fire"))) && sql.some((s) => s.startsWith("UPDATE characters SET")), "เขียนลง D1 ครบ", sql);
  await room.unelement(p, { reqId: "e4", inst: "w", keep: false });
  ok(last("unelem_error")?.code === "NO_ELEMENT", "ไม่มีธาตุแล้วถอดซ้ำไม่ได้");
})();

console.log(`\nunelement: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
