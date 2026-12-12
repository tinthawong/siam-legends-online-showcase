// เทสต์สเปกผู้ใช้ 2026-10-19: แมพดรอปเทียร์ · STR ไม่เพิ่ม ATK สายยิง · ตีบวก +25 ตามสี · โอนตีบวกตอนสวม · มอน/บอสตีก่อน
// รัน: node tools/run_ts.mjs tools/test_spec_1019.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { MOBS, derive, newStats, physAtkOf } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { newTiersOfMap } from "../shared/gearTiers";
import { tierDropPlan } from "../shared/gearDrops";
import { ENHANCE_MAX, canTransferEnhance, enhanceCapOf, planEnhanceTransfer } from "../shared/enhanceConfig";
import { aggroRangeOf, chaseRangeOf, MAP_NO } from "../shared/aggroConfig";
import { ITEMS } from "../shared/items";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const byNo = Object.fromEntries(Object.entries(MAP_NO).map(([k, v]) => [v, k]));

group("1. แมพดรอปเทียร์");
for (const [nos, tiers] of [[[1, 2, 3], [1, 2, 3]], [[4, 5], [1, 2, 3, 4, 5, 6]], [[6, 7, 8], [4, 5, 6]], [[9, 10, 11, 12], [7, 8, 9]], [[13], [10]]] as const) {
  for (const n of nos) {
    const id = byNo[n], got = newTiersOfMap(id);
    ok(got.join() === tiers.join(), `แมพ ${n} (${id}) ดรอป T${tiers.join("/T")}`, got);
    const plan = [...new Set(tierDropPlan(id, 1, false).map((p) => p.tier))];
    // ข้อยกเว้นที่ตั้งใจ (shared/gearDrops.ts newTierDropPlan · ผู้ใช้แจ้ง 2026-10-22 ดอยหมอกไม่ดรอป): ถ้าทุกชิ้นของเทียร์แมพเกินเพดานเลเวลมอนในแมพ
    // ใช้เทียร์สูงสุดที่ไม่เกินเพดานแทน (ต่ำกว่าเทียร์ของแมพ) — เช่นแมพ 9 ได้ T6
    ok(plan.every((t) => (tiers as readonly number[]).includes(t) || t < Math.min(...tiers)), `แมพ ${n}: แผนดรอปจริงมีแค่เทียร์ของแมพ (หรือเทียร์ต่ำกว่าเมื่อเทียร์แมพเกินเพดานเลเวล)`, plan);
  }
}

group("2. STR ไม่เพิ่ม ATK ให้สายยิง (ปืน)");
{
  const lo = newStats(), hi = { ...newStats(), str: 99 };
  const dl = derive(50, lo, NO_GEAR), dh = derive(50, hi, NO_GEAR);
  ok(physAtkOf("gun", dh) > physAtkOf("gun", dl), "ปืน: STR เพิ่ม ATK อีกครั้ง (เลิกกฎ 10-19 · ผู้ใช้สั่ง 2026-10-21)", [physAtkOf("gun", dl), physAtkOf("gun", dh)]);
  ok(physAtkOf("sword", dh) > physAtkOf("sword", dl), "สายประชิด: STR ยังเพิ่ม ATK");
  ok(dh.maxHp > dl.maxHp, "ผลอื่นของ STR (HP) ยังเหมือนเดิม");
}

group("3. ตีบวก +25 ตามสีขอบ");
ok(ENHANCE_MAX === 25, "สูงสุด +25");
ok(enhanceCapOf(0) === 5 && enhanceCapOf(4) === 10 && enhanceCapOf(1) === 15 && enhanceCapOf(2) === 20 && enhanceCapOf(3) === 25 && enhanceCapOf(5) === 25 && enhanceCapOf(undefined) === 5, "ขาว 5 · เขียว 10 · ฟ้า 15 · ม่วง 20 · ส้ม 25 · แดง 25");

group("3b. โอนย้ายตีบวกตอนสวมชิ้นใหม่ (ปิดแล้ว 2026-10-21 · ฟังก์ชันวางแผนยังอยู่)");
ok(canTransferEnhance(0, 4) && canTransferEnhance(4, 4) && canTransferEnhance(1, 2) && !canTransferEnhance(4, 0) && !canTransferEnhance(2, 1), "สีเดียวกัน/สูงกว่า = ได้ · ต่ำกว่า = ไม่ได้");
ok(canTransferEnhance(5, 3) && canTransferEnhance(3, 5) && !canTransferEnhance(5, 2), "ส้ม↔แดง ได้ (เพดาน +25 เท่ากัน) · แดง→ม่วง ไม่ได้");
ok(JSON.stringify(planEnhanceTransfer({ enhance: 7, q: 4 }, { enhance: 2, q: 1 })) === JSON.stringify({ to: 7, from: 0 }), "เขียว +7 → ฟ้า +2: ชิ้นใหม่ +7 ชิ้นเก่า +0");
ok(planEnhanceTransfer({ enhance: 3, q: 4 }, { enhance: 5, q: 1 }) === null, "ชิ้นใหม่ตีบวกสูงกว่าอยู่แล้ว = ไม่โอน");
ok(planEnhanceTransfer({ enhance: 9, q: 1 }, { enhance: 0, q: 4 }) === null, "ฟ้า → เขียว (สีต่ำกว่า) = ไม่โอน");
{
  const log: any[] = [], batches: number[] = [];
  const mkSt = (): any => ({ bind: () => mkSt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => mkSt(), batch: async (s: unknown[]) => { batches.push(s.length); return []; } } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const eq = Object.keys(ITEMS).find((k) => ITEMS[k].kind === "equip" && !ITEMS[k].bound && /^armor_t/.test(k))!;
  const st = newStats(), der = derive(99, st, NO_GEAR);
  const p: Record<string, any> = { id: "p1", kind: "player", name: "t", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 99, dead: false, ws: { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} }, der, st: { ...st }, points: 0, gear: NO_GEAR, money: 0, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", gearV: 1, gearRemoved: new Set(),
    items: [{ id: "old", item: eq, enhance: 6, slot: "armor", roll: { q: 4, m: 1, x: [] } }, { id: "new", item: eq, enhance: 1, slot: null, roll: { q: 1, m: 1, x: [] } }] };
  room.players.set("p1", p);
  await room.webSocketMessage(p.ws, JSON.stringify({ t: "equip", item: eq, inst: "new" }));
  await new Promise((r) => setTimeout(r, 20));
  const o = p.items.find((i: any) => i.id === "old"), n = p.items.find((i: any) => i.id === "new");
  ok(n.slot === "armor" && n.enhance === 1 && o.enhance === 6 && o.slot === null && batches.length === 0, "ปิดโอนย้ายตีบวกแล้ว (ผู้ใช้สั่ง 2026-10-21): สวมชิ้นใหม่ + ของแต่ละชิ้นคงเดิม", { n: n.enhance, o: o.enhance, batches });
  ok(!log.some((m) => m.t === "notice" && /โอนย้ายตีบวก/.test(m.text)), "ไม่มีข้อความโอนย้าย");
}

group("4–5. มอน/บอสตีก่อน");
const bossOf = (id: string) => Object.entries(MOBS).find(([, d]) => d.boss)?.[1];
const anyMob = Object.values(MOBS).find((d) => !d.boss && !d.dummy && !d.bossFight)!;
const boss = bossOf("x")!;
for (let n = 1; n <= 13; n++) {
  const id = byNo[n];
  ok(aggroRangeOf(id, anyMob) === (n >= 6 && n <= 10 ? 3 : 0), `แมพ ${n}: มอนธรรมดา ${n >= 6 && n <= 10 ? "ตีก่อน 3 ช่อง" : "ไม่ตีก่อน"}`);
  ok(chaseRangeOf(id, anyMob, 8) === (n >= 6 && n <= 10 ? 6 : 8) && chaseRangeOf(id, boss, 8) === (n >= 6 && n <= 10 ? 6 : 8), `แมพ ${n}: ระยะไล่ ${n >= 6 && n <= 10 ? 6 : 8} ช่อง`);
  ok(aggroRangeOf(id, boss) === (n >= 6 ? 5 : 0), `แมพ ${n}: บอส ${n >= 6 ? "ตีก่อน 5 ช่อง" : "ไม่ตีก่อน"}`);
}
ok(aggroRangeOf("tower", anyMob) === 0 && aggroRangeOf("rainforest-waterfall", { bossFight: true }) === 0 && aggroRangeOf("rainforest-waterfall", { dummy: true }) === 0, "หอคอย/บอสดันเจี้ยน/หุ่นซ้อม ไม่เกี่ยว");
{
  const mkSt = (): any => ({ bind: () => mkSt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => mkSt(), batch: async () => [] } } as never) as unknown as Record<string, any>;
  room.map = getMap("rainforest-waterfall");
  const type = Object.keys(MOBS).find((k) => MOBS[k] === anyMob)!;
  const m: Record<string, any> = { id: "m1", kind: "mob", type, x: 20, y: 20, alive: true, aggro: null, aggroFrom: null, path: [], nextAttackAt: 0, chaseKey: null, nextWanderAt: 0 };
  const p: Record<string, any> = { id: "p1", kind: "player", x: 23, y: 20, dead: false, ws: { send: () => {} } };
  room.players.set("p1", p);
  const now = Date.now();
  ok(room.aggroScan(m, now) === true && m.aggro === "p1", "แมพ 6: ผู้เล่นห่าง 3 ช่อง → มอนเข้าตี");
  m.aggro = null; m.scanAt = 0; p.x = 24;
  ok(room.aggroScan(m, now) === false && m.aggro === null, "ห่าง 4 ช่อง → ยังไม่เห็น");
  room.map = getMap("ban-pak-ao"); m.scanAt = 0; p.x = 21;
  ok(room.aggroScan(m, now) === false, "แมพ 1: ไม่ตีก่อนแม้ยืนติดกัน");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
