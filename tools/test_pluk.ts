// ทดสอบปลุกเสก (shared/plukConfig.ts · MapRoom.plukUp / plukCraft · แพ็ก blacksmith ชุดใหม่ 2026-11-09)
import { MapRoom } from "../server/src/MapRoom";
import { probeRolls } from "../server/src/gearStore";
import { MAPS } from "../shared/map";
import { emptyLog } from "../shared/quests";
import { derive, newStats } from "../shared/game";
import { EQUIP, gearOf } from "../shared/equipment";
import { ITEMS, RED_STONE, pooledCount } from "../shared/items";
import { rerollOff, rollJson, rollStatMul, sanitizeRoll, upgradeRoll } from "../shared/gearRoll";
import { PLUK_CRAFT, PLUK_ITEM, PLUK_LEVELS, planPlukCraft, plukCost, plukCraftMax, plukPct, plukRate, plukableSlot } from "../shared/plukConfig";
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
  const p: any = { id: "p1", kind: "player", name: "t", userId: "u", look: {}, x: 1, y: 1, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, path: [], ws, level: 60, exp: 0, money: 5_000_000, st, points: 0, der, gear, equip: {}, inv: new Map<string, number>(), items: [], gearV: 1, gearRemoved: new Set<string>(), weaponEl: null, coat: null, quests: emptyLog(), dead: false, talk: null, target: null, auto: false, pickup: null, skill: null, skillReady: {}, mapId: "ban-pak-ao" };
  room.players.set("p1", p);
  return { room, p, msgs, batches };
}
const last = (msgs: any[], t: string) => [...msgs].reverse().find((m) => m.t === t);
const WPN = Object.keys(EQUIP).find((k) => EQUIP[k].slot === "weapon" && EQUIP[k].atk > 50)!;

(async () => {
  await probeRolls({ prepare: () => ({ all: async () => ({ results: [] }) }) } as never);   // ฐานจำลองมีคอลัมน์ roll
  // ---- ตาราง/สูตร ----
  ok(PLUK_LEVELS.map((l) => [l.rate, l.cost, l.pct].join("/")).join(",") === "100/50000/2,80/100000/4,60/200000/7,40/400000/10,20/800000/15", "ตารางขั้นตามแพ็ก");
  ok(plukPct(0) === 0 && plukPct(3) === 7 && plukPct(5) === 15 && plukPct(9) === 15, "ค่าพื้นฐาน % ต่อขั้น");
  ok(plukRate(1, 0) === 80 && plukRate(1, 2) === 90 && plukRate(4, 20) === 100 && plukRate(5, 0) === 0, "โอกาส + แต้มโชค 5%/ครั้ง ไม่เกิน 100 · เต็มขั้น = 0");
  ok(plukCost(0) === 50_000 && plukCost(4) === 800_000 && plukCost(5) === 0, "ค่าเบี้ยตามขั้น");
  ok(ITEMS[PLUK_ITEM]?.kind === "material" && ITEMS[`${PLUK_ITEM}_cb`]?.charBound === true, "หินปลุกเสก + แบบผูกตัว");
  ok(plukCraftMax(35, 1_000_000) === 3 && plukCraftMax(1000, 50_000) === 2, "หลอมสูงสุด = ตามหินแดงและเบี้ย");
  {
    const pl = planPlukCraft(3, 15, 100, 1e9, () => 0.99)!;   // ผูกตัว 15 = ก้อนแรกผูกเต็ม ก้อนสองปน → ผูก 2 ก้อน
    ok(pl.useBound === 15 && pl.useNormal === 15 && pl.outBound === 2 && pl.outNormal === 1 && pl.bonus === 0 && pl.cost === 3 * PLUK_CRAFT.money, "ใช้ผูกตัวก่อน · ก้อนที่ปนผูกตัวได้ผูกตัว", pl);
    const lucky = planPlukCraft(2, 0, 20, 1e9, () => 0.01)!;
    ok(lucky.bonus === 2 && lucky.outNormal === 4, "พรศักดิ์สิทธิ์ 5% (สุ่มได้ทุกก้อน = ได้เพิ่มก้อนละ 1)");
    ok(planPlukCraft(2, 0, 19, 1e9) === null && planPlukCraft(1, 0, 10, 100) === null && planPlukCraft(0, 0, 10, 1e9) === null, "หินแดง/เบี้ยไม่พอ หรือจำนวนผิด = null");
  }
  // ---- roll: เก็บ/อ่าน/คงขั้นตอนรีออฟและเลื่อนคุณภาพ ----
  {
    const r = sanitizeRoll(JSON.stringify({ q: 3, m: 1.2, x: [{ k: "str", v: 5 }], p: 3, pl: 2 }))!;
    ok(r.p === 3 && r.pl === 2 && JSON.parse(rollJson(r)!).p === 3, "roll อ่าน/เขียนขั้นปลุกเสกและแต้มโชค");
    ok(sanitizeRoll(JSON.stringify({ q: 3, m: 1.2, x: [], p: "x" }))?.p === undefined && sanitizeRoll(JSON.stringify({ q: 1, m: 1, x: [], p: 99 }))?.p === 5, "ขั้นผิดรูป = ไม่มี · เกิน = ตัดที่ 5");
    ok(Math.abs(rollStatMul(r) - 1.2 * 1.07) < 1e-9 && rollStatMul(null) === 1, "ตัวคูณค่าพื้นฐาน = คุณภาพ × (1 + ปลุกเสก %)");
    ok(rerollOff(r, 5, false)?.p === 3 && upgradeRoll(r, 5, 4).p === 3, "รีออฟ/เลื่อนคุณภาพ ขั้นปลุกเสกไม่หาย");
    const g0 = gearOf({ weapon: WPN }, {}, undefined, undefined, { weapon: { q: 3, m: 1.2, x: [] } }), g5 = gearOf({ weapon: WPN }, {}, undefined, undefined, { weapon: { q: 3, m: 1.2, x: [], p: 5 } });
    ok(g5.atk > g0.atk && Math.abs(g5.atk / g0.atk - 1.15) < 0.03, "ปลุกเสกขั้น 5 = ATK อาวุธ ~+15%", [g0.atk, g5.atk]);
  }
  // ---- server: ปลุกเสก ----
  {
    const { room, p, msgs, batches } = mk();
    p.items.push({ id: "w", item: WPN, enhance: 7, slot: null, roll: { q: 3, m: 1.2, x: [] } });
    await room.plukUp(p, { t: "pluk_up", reqId: "a0", inst: "w" });
    ok(last(msgs, "pluk_error")?.code === "NO_STONE" && batches.length === 0, "ไม่มีหิน = ปฏิเสธ");
    p.inv.set(PLUK_ITEM, 3); p.inv.set(`${PLUK_ITEM}_cb`, 1);
    const rnd = Math.random; Math.random = () => 0.5;
    await room.plukUp(p, { t: "pluk_up", reqId: "a1", inst: "w" });   // ขั้น 0→1 = 100%
    let r = last(msgs, "pluk_result");
    ok(r?.success && r.to === 1 && p.items[0].roll.p === 1 && p.items[0].enhance === 7, "ขั้น 1 สำเร็จ 100% · ค่าตีบวกไม่เปลี่ยน");
    ok(p.inv.get(`${PLUK_ITEM}_cb`) === 0 && p.inv.get(PLUK_ITEM) === 3 && p.money === 5_000_000 - 50_000, "ใช้หินผูกตัวก่อน · หักเบี้ย 50,000");
    ok(batches.length === 1 && batches[0].some((q) => q.startsWith("UPDATE item_instances SET roll")) && batches[0].some((q) => q.includes("money")), "บันทึกครั้งเดียว (roll + หิน + เบี้ย)");
    Math.random = () => 0.95;   // 80% → พลาด
    await room.plukUp(p, { t: "pluk_up", reqId: "a2", inst: "w" });
    r = last(msgs, "pluk_result");
    ok(!r.success && r.to === 1 && r.fails === 1 && p.items[0].roll.p === 1 && p.items[0].roll.pl === 1, "พลาด = ขั้นคงเดิม แต้มโชค +1 ของไม่แตก");
    Math.random = () => 0.84;   // 80+5 = 85% → สำเร็จเพราะแต้มโชค
    await room.plukUp(p, { t: "pluk_up", reqId: "a3", inst: "w" });
    r = last(msgs, "pluk_result");
    ok(r.success && r.to === 2 && !p.items[0].roll.pl, "แต้มโชคช่วยให้สำเร็จ แล้วรีเซ็ต");
    Math.random = rnd;
    p.items[0].roll.p = 5;
    await room.plukUp(p, { t: "pluk_up", reqId: "a4", inst: "w" });
    ok(last(msgs, "pluk_error")?.code === "MAXED", "เต็มขั้น 5 = ปฏิเสธ");
    await room.plukUp(p, { t: "pluk_up", reqId: "a5", inst: "nope" });
    ok(last(msgs, "pluk_error")?.code === "NO_ITEM", "ไม่มีชิ้นนี้ (เช่นลงขายอยู่) = ปฏิเสธ");
  }
  {   // ปลุกเสกได้: อาวุธ + ชุด หมวก ผ้าคลุม รองเท้า (2026-11-10) + เครื่องประดับ (2026-11-12)
    const { room, p, msgs } = mk();
    const ACC = Object.keys(EQUIP).find((k) => EQUIP[k].slot === "accessory" && (EQUIP[k].def || EQUIP[k].maxHp))!;
    p.items.push({ id: "a", item: ACC, enhance: 0, slot: null, roll: { q: 1, m: 1, x: [] } });
    p.inv.set(PLUK_ITEM, 1);
    await room.plukUp(p, { t: "pluk_up", reqId: "n1", inst: "a" });
    ok(last(msgs, "pluk_result") && p.items[0].roll.p === 1 && (p.inv.get(PLUK_ITEM) ?? 0) === 0, "เครื่องประดับ ปลุกเสกได้ (ขั้น 1 สำเร็จ 100%)", last(msgs, "pluk_error"));
    for (const sl of ["armor", "head_top", "garment", "shoes", "accessory"]) ok(plukableSlot(sl), `ปลุกเสกได้: ${sl}`);
    ok(plukableSlot("weapon") && !plukableSlot(undefined), "อาวุธได้ · ไม่มีช่อง ไม่ได้");
    const g0 = gearOf({ acc1: ACC }, {}, EQUIP, false, { acc1: { q: 1, m: 1, x: [] } }), g1 = gearOf({ acc1: ACC }, {}, EQUIP, false, { acc1: { q: 1, m: 1, x: [], p: 5 } });
    ok(g1.maxHp > g0.maxHp || g1.defPct > g0.defPct, "เครื่องประดับปลุกเสก: ค่าพื้นฐานเพิ่ม", [g0.maxHp, g1.maxHp, g0.defPct, g1.defPct]);
  }

  {
    const { room, p, msgs } = mk();
    p.items.push({ id: "old", item: WPN, enhance: 0, slot: null, roll: null });
    p.inv.set(PLUK_ITEM, 1);
    await room.plukUp(p, { t: "pluk_up", reqId: "o1", inst: "old" });
    ok(last(msgs, "pluk_result")?.success && p.items[0].roll?.p === 1 && p.items[0].roll.m === 1 && p.items[0].roll.q === 0, "ชิ้นเก่าไม่มีค่าสุ่ม: สร้าง roll ตัวคูณ 1 แล้วปลุกเสกได้");
  }
  {
    const { room, p, msgs } = mk(true);
    p.items.push({ id: "w", item: WPN, enhance: 0, slot: null, roll: { q: 1, m: 1, x: [] } });
    p.inv.set(PLUK_ITEM, 1);
    await room.plukUp(p, { t: "pluk_up", reqId: "f1", inst: "w" });
    ok(last(msgs, "pluk_error")?.code === "SAVE_FAILED" && !p.items[0].roll.p && p.inv.get(PLUK_ITEM) === 1 && p.money === 5_000_000, "บันทึกล้ม = ไม่เปลี่ยนอะไร");
  }
  // ---- server: หลอมหิน ----
  {
    const { room, p, msgs, batches } = mk();
    p.inv.set(RED_STONE, 25); p.inv.set(`${RED_STONE}_cb`, 5);
    const rnd = Math.random; Math.random = () => 0.99;
    await room.plukCraft(p, { t: "pluk_craft", reqId: "c1", n: 3 });
    Math.random = rnd;
    const r = last(msgs, "pluk_result");
    ok(r?.kind === "craft" && r.got === 3 && r.bound === 1 && p.inv.get(`${PLUK_ITEM}_cb`) === 1 && p.inv.get(PLUK_ITEM) === 2, "หลอม 3 ก้อน: ผูกตัว 1 (หินผูกตัว 5 ปน) · ปกติ 2", r);
    ok(p.inv.get(RED_STONE) === 0 && p.inv.get(`${RED_STONE}_cb`) === 0 && p.money === 5_000_000 - 60_000 && batches.length === 1, "หักหินแดง 30 (ผูกตัวก่อน) · เบี้ย 60,000 · บันทึกครั้งเดียว");
    await room.plukCraft(p, { t: "pluk_craft", reqId: "c2", n: 1 });
    ok(last(msgs, "pluk_error")?.code === "NO_RED", "หินแดงไม่พอ = ปฏิเสธ");
    await room.plukCraft(p, { t: "pluk_craft", reqId: "c3", n: 0 });
    ok(last(msgs, "pluk_error")?.code === "BAD_N", "จำนวน 0 = ปฏิเสธ");
    ok(pooledCount(PLUK_ITEM, (i) => p.inv.get(i) ?? 0) === 3, "นับหินปลุกเสกรวมผูกตัว");
  }
  console.log(`test_pluk: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
  process.exit(fail ? 1 : 0);
})();
