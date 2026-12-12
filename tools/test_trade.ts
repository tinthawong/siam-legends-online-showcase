// เทสต์เอนจินเทรด (server/src/trade.ts + shared/tradeConfig.ts) · ผู้เล่นจำลองในหน่วยความจำ ไม่ใช้ DB/wrangler
// รันด้วย: node tools/run_ts.mjs tools/test_trade.ts
import { isRedBound } from "../shared/marketConfig";
import { TradeEngine, type TradeActor } from "../server/src/trade";
import type { ItemInst } from "../server/src/gearStore";
import type { ServerMsg } from "../shared/protocol";
import { TRADE_ENABLED, TRADE_IDLE_TTL_MS, TRADE_INVITE_TTL_MS, TRADE_MAX_SLOTS, TRADE_RANGE_TILES, TRADE_RATE } from "../shared/tradeConfig";
import { GEAR_BAG_MAX } from "../shared/bagLimit";
import { ITEMS } from "../shared/items";
import { CARDS, boundCardId } from "../shared/cardConfig";   // ลงทะเบียนไอเทมการ์ด (ปกติ + ผูกตัวละคร)

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, i ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

const POTION = Object.keys(ITEMS).find((k) => ITEMS[k].kind === "use" && !ITEMS[k].legacy && !ITEMS[k].charBound && !ITEMS[k].bound && !ITEMS[k].mall)!;
const QUEST = Object.keys(ITEMS).find((k) => ITEMS[k].kind === "quest");
const GEARID = Object.keys(ITEMS).find((k) => ITEMS[k].kind === "equip" && !ITEMS[k].legacy && !ITEMS[k].bound && !ITEMS[k].charBound && !isRedBound(k, 0, 1))!;   // อุปกรณ์ธรรมดา (ของบอสตีบวกแล้ว = ผูกตัว เทรดไม่ได้ · กฎ 2026-10-28)

function actor(id: string, o: Partial<TradeActor> = {}): TradeActor {
  return { id, userId: `user-${id}`, name: id.toUpperCase(), level: 30, money: 1000, inv: new Map(), items: [], gearRemoved: new Set(), x: 10, y: 10, dead: false, busy: false, ...o };
}
let clock = 1_000_000;
function world(o: { enabled?: boolean; persistOk?: boolean; full?: boolean; vipA?: boolean; vipB?: boolean; daily?: Map<string, number> } = {}) {
  const actors = new Map<string, TradeActor>();
  const inbox = new Map<string, ServerMsg[]>();
  const applied: string[][] = [];
  const origins: [string, string][] = [];
  let persistOk = o.persistOk ?? true; let seq = 0;
  const eng = new TradeEngine({
    now: () => clock, byId: (id) => actors.get(id), byName: (n) => [...actors.values()].find((a) => a.name.toLowerCase() === n.toLowerCase()),
    send: (id, m) => { const a = inbox.get(id) ?? []; a.push(m); inbox.set(id, a); },
    persist: async () => persistOk, afterApply: (l) => applied.push(l.map((x) => x.id)), newInstId: () => `n${++seq}`,
    setOrigin: (_a, i, name) => { if (name) origins.push([i.id, name]); },
    isVip: (a) => (a.id === "a" ? o.vipA ?? true : o.vipB ?? true),
    ...(o.daily ? { daily: { left: (a) => 20 - (o.daily!.get(a.id) ?? 0), used: (a) => o.daily!.set(a.id, (o.daily!.get(a.id) ?? 0) + 1) } } : {}),
  }, { enabled: o.enabled ?? true, ...(o.full ? { countdownMs: 3000 } : { vipOnly: false, twoStep: false, feePct: 0 }) });
  const add = (a: TradeActor) => { actors.set(a.id, a); return a; };
  const last = (id: string, t: string) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as never as Record<string, unknown> | undefined;
  const errs = (id: string) => (inbox.get(id) ?? []).filter((m) => m.t === "trade_error").map((m) => (m as { code: string }).code);
  const A = add(actor("a")), B = add(actor("b"));
  const open = () => { eng.request("a", "B"); eng.respond("b", true); };
  const rev = () => (last("a", "trade_state") as { rev: number }).rev;
  const flush = () => new Promise((r) => setTimeout(r, 0));
  const lock = () => { eng.ready("a", rev(), true); eng.ready("b", rev(), true); };
  const confirm = (who = ["a", "b"]) => { for (const x of who) eng.confirm(x, rev(), true); };
  return { lock, confirm, eng, A, B, add, last, errs, open, rev, flush, applied, origins, inbox, setPersist: (v: boolean) => { persistOk = v; } };
}
const gear = (id: string, extra: Partial<ItemInst> = {}): ItemInst => ({ id, item: GEARID, enhance: 3, slot: null, ...extra });
const total = (...a: TradeActor[]) => ({ money: a.reduce((s, x) => s + x.money, 0), potion: a.reduce((s, x) => s + (x.inv.get(POTION) ?? 0), 0), gear: a.reduce((s, x) => s + x.items.length, 0) });

(async () => {
group("ค่าตั้ง + สวิตช์ปิด");
{
  ok(TRADE_ENABLED === false, "TRADE_ENABLED = false (นำระบบเทรดออก · ผู้ใช้สั่ง 2026-10-20)");
  const w = world({ enabled: false });
  ok(w.eng.request("a", "B") === "DISABLED" && w.eng.activeCount() === 0, "ปิด = DISABLED ไม่สร้างรายการ");
  ok(w.eng.respond("b", true) === "DISABLED" && w.eng.offer("a", { stacks: [], gear: [], money: 0 }) === "NO_SESSION", "ปิดแล้วคำสั่งอื่นไม่ทำอะไร");
}

group("ขอเทรด");
{
  const w = world();
  ok(w.eng.request("a", "A") === "SELF", "เทรดกับตัวเองไม่ได้");
  ok(w.eng.request("a", "ไม่มี") === "NOT_FOUND" && w.eng.request("a", 5) === "BAD_REQUEST", "ไม่พบ / ชื่อไม่ถูกต้อง");
  w.B.level = 5; ok(w.eng.request("a", "B") === "LEVEL", "เลเวลไม่ถึง"); w.B.level = 30;
  w.B.x = 10 + TRADE_RANGE_TILES + 2; ok(w.eng.request("a", "B") === "TOO_FAR", "ไกลเกินไป"); w.B.x = 10;
  w.B.dead = true; ok(w.eng.request("a", "B") === "NOT_FOUND", "อีกฝ่ายสลบ"); w.B.dead = false;
  ok(w.eng.request("a", "B") === null && w.last("b", "trade_invite") !== undefined, "ส่งคำเชิญสำเร็จ");
  ok(w.eng.request("a", "B") === "BUSY_ME", "มีรายการค้างแล้วขอซ้ำไม่ได้");
  const c = w.add(actor("c")); ok(w.eng.request("c", "B") === "BUSY_THEM" && c.id === "c", "อีกฝ่ายติดเทรดอยู่");
  ok(w.eng.respond("a", true) === "NO_SESSION", "ผู้เชิญตอบรับเองไม่ได้");
  w.eng.respond("b", false);
  ok(w.last("a", "trade_closed")?.reason === "declined" && !w.eng.inTrade("a"), "ปฏิเสธ → ปิดทั้งคู่");
  w.eng.request("a", "B"); clock += TRADE_INVITE_TTL_MS + 1; w.eng.sweep();
  ok(w.last("b", "trade_closed")?.reason === "expired", "คำเชิญหมดอายุ");
  let limited = false; for (let i = 0; i < TRADE_RATE.max + 3; i++) { w.eng.request("a", "A"); if (w.errs("a").includes("RATE_LIMITED")) limited = true; }
  ok(limited, "ขอรัว ๆ ถูกจำกัดอัตรา");
}

group("ตรวจรายการที่ยื่น");
{
  const w = world();
  w.A.inv.set(POTION, 10); w.A.items.push(gear("g1"), gear("g2", { slot: "weapon" as never }));
  if (QUEST) w.A.inv.set(QUEST, 3);
  w.open();
  const off = (o: object) => w.eng.offer("a", { stacks: [], gear: [], money: 0, ...o });
  ok(off({ stacks: [{ item: POTION, qty: 11 }] }) === "NOT_ENOUGH", "ยื่นเกินที่มี");
  ok(off({ stacks: [{ item: POTION, qty: 0 }] }) === "BAD_REQUEST" && off({ stacks: [{ item: POTION, qty: 1.5 }] }) === "BAD_REQUEST", "จำนวนไม่ถูกต้อง");
  ok(off({ stacks: [{ item: POTION, qty: 1 }, { item: POTION, qty: 2 }] }) === "BAD_REQUEST", "ชนิดซ้ำในรายการ");
  if (QUEST) ok(off({ stacks: [{ item: QUEST, qty: 1 }] }) === "NOT_ALLOWED", "ไอเท็มเควสเทรดไม่ได้");
  ok(off({ stacks: [{ item: "ไม่มีไอเท็มนี้", qty: 1 }] }) === "NOT_ALLOWED", "ไอเท็มที่ไม่มีในเกม");
  { const cd = CARDS[0].id; w.A.inv.set(cd, 2); w.A.inv.set(boundCardId(cd), 2);
    ok(off({ stacks: [{ item: boundCardId(cd), qty: 1 }] }) === "NOT_ALLOWED" && off({ stacks: [{ item: cd, qty: 1 }] }) === null, "การ์ดผูกตัวละคร (แลกผง) เทรดไม่ได้ · ใบปกติเทรดได้"); }
  ok(off({ gear: ["g2"] }) === "NOT_ENOUGH", "อุปกรณ์ที่สวมอยู่เทรดไม่ได้");
  ok(off({ gear: ["g1", "g1"] }) === "BAD_REQUEST" && off({ gear: ["xx"] }) === "NOT_ENOUGH", "อุปกรณ์ซ้ำ/ไม่มีของเรา");
  ok(off({ money: 1001 }) === "NOT_ENOUGH" && off({ money: -5 }) === "BAD_REQUEST" && off({ money: 1.5 }) === "BAD_REQUEST", "เบี้ยเกิน/ติดลบ/ทศนิยม");
  ok(off({ stacks: Array.from({ length: TRADE_MAX_SLOTS + 1 }, (_, i) => ({ item: `x${i}`, qty: 1 })) }) === "TOO_MANY", "เกินจำนวนรายการ");
  ok(w.eng.offer("a", { stacks: "x" as never, gear: [], money: 0 }) === "BAD_REQUEST", "รูปแบบผิด");
  ok(off({ stacks: [{ item: POTION, qty: 4 }], gear: ["g1"], money: 100 }) === null, "รายการถูกต้อง");
  const v = w.last("b", "trade_state") as { theirs: { gear: { id: string; enhance: number }[]; money: number } };
  ok(v.theirs.money === 100 && v.theirs.gear[0].id === "g1" && v.theirs.gear[0].enhance === 3, "อีกฝ่ายเห็นรายละเอียดอุปกรณ์ที่ยื่น");
}

group("พร้อม / รุ่นรายการ (กันสลับของตอนกดพร้อม)");
{
  const w = world();
  w.A.inv.set(POTION, 10); w.B.money = 500; w.open();
  w.eng.offer("a", { stacks: [{ item: POTION, qty: 5 }], gear: [], money: 0 });
  const seen = w.rev();
  w.eng.offer("b", { stacks: [], gear: [], money: 500 });   // B แก้รายการ → รุ่นเปลี่ยน
  ok(w.eng.ready("a", seen, true) === "STALE" && w.errs("a").includes("STALE"), "กดพร้อมด้วยรุ่นเก่า = ปฏิเสธ (ไม่แลกของที่เพิ่งเปลี่ยน)");
  ok(total(w.A, w.B).potion === 10 && w.A.inv.get(POTION) === 10, "ยังไม่มีอะไรย้าย");
  w.eng.ready("a", w.rev(), true);
  ok((w.last("b", "trade_state") as { theirs: { ready: boolean } }).theirs.ready === true, "อีกฝ่ายเห็นว่าเรากดพร้อม");
  w.eng.offer("a", { stacks: [{ item: POTION, qty: 6 }], gear: [], money: 0 });
  ok((w.last("b", "trade_state") as { theirs: { ready: boolean } }).theirs.ready === false, "ยื่นเพิ่ม = ยกเลิกพร้อม");
  w.eng.ready("b", w.rev(), true); w.eng.ready("b", w.rev(), false);
  ok((w.last("a", "trade_state") as { theirs: { ready: boolean } }).theirs.ready === false, "ยกเลิกพร้อมเองได้");
}

group("แลกสำเร็จ + รักษายอดรวม");
{
  const w = world();
  w.A.inv.set(POTION, 10); w.A.money = 1000; w.B.money = 300; w.B.inv.set(POTION, 2);
  w.A.items.push(gear("g1", { origin: "นายเอ", element: "fire" as never }), gear("g3"));
  w.B.items.push(gear("g9", { enhance: 7 }));
  const before = total(w.A, w.B);
  w.open();
  w.eng.offer("a", { stacks: [{ item: POTION, qty: 4 }], gear: ["g1"], money: 200 });
  w.eng.offer("b", { stacks: [{ item: POTION, qty: 1 }], gear: ["g9"], money: 50 });
  w.eng.ready("a", w.rev(), true); w.eng.ready("b", w.rev(), true);
  await w.flush();
  ok(w.A.inv.get(POTION) === 10 - 4 + 1 && w.B.inv.get(POTION) === 2 - 1 + 4, "ยาสลับกัน");
  ok(w.A.money === 1000 - 200 + 50 && w.B.money === 300 + 200 - 50, "เบี้ยสลับกัน");
  ok(w.A.items.some((i) => i.enhance === 7) && !w.A.items.some((i) => i.id === "g1") && w.B.items.some((i) => i.item === GEARID && i.enhance === 3 && i.element === "fire"), "อุปกรณ์ย้ายพร้อมระดับ/ธาตุ");
  ok(w.B.items.every((i) => i.id !== "g1") && w.A.gearRemoved.has("g1") && w.B.gearRemoved.has("g9"), "ชิ้นเดิมถูกลบจากเจ้าของเก่า (ได้รหัสใหม่ฝั่งผู้รับ)");
  ok(w.origins.length === 1 && w.origins[0][1] === "นายเอ", "เจ้าของแรกติดไปกับชิ้น");
  const after = total(w.A, w.B);
  ok(after.money === before.money && after.potion === before.potion && after.gear === before.gear, "ยอดรวมเบี้ย/ยา/อุปกรณ์ไม่เปลี่ยน (ไม่มีของเกิดหรือหาย)", { before, after });
  ok(w.applied.length === 1 && w.last("a", "trade_closed")?.reason === "done" && !w.eng.inTrade("a") && !w.eng.inTrade("b"), "แจ้งสำเร็จ + ปิดรายการ");
}


group("อุปกรณ์ที่ใส่การ์ด: เทรดไม่ได้ ต้องถอดการ์ดก่อน (ตรวจบั๊ก 2026-11-15 · เดิมการ์ดเด้งคืนผู้ให้ = ถอดฟรี)");
{
  const c0 = CARDS.find((c) => c.tier === "n")!.id, cb = boundCardId(CARDS.find((c) => c.tier === "n" && c.id !== c0)!.id);
  const w = world();
  w.A.inv.set(c0, 2);
  w.A.items.push(gear("g1", { cards: [c0] }), gear("g2", { cards: [cb] }), gear("g3"));
  w.open();
  ok(w.eng.offer("a", { stacks: [], gear: ["g1"], money: 0 }) === "CARD_INSIDE", "ชิ้นที่มีการ์ด = CARD_INSIDE");
  ok(w.eng.offer("a", { stacks: [], gear: ["g2"], money: 0 }) === "CARD_INSIDE", "การ์ดผูกตัวละครก็เช่นกัน");
  ok(w.A.items.find((i) => i.id === "g1")?.cards?.[0] === c0 && w.A.inv.get(c0) === 2, "การ์ดยังอยู่ในชิ้นเดิม ไม่เข้ากระเป๋า");
  ok(w.eng.offer("a", { stacks: [], gear: ["g3"], money: 0 }) === null, "ชิ้นไม่มีการ์ดเสนอได้ตามปกติ");
}


group("เทรดแบบใหม่: VIP + ล็อก + ยืนยัน + นับถอยหลัง + ค่าธรรมเนียม + โควตา");
{
  const mk = (o: Parameters<typeof world>[0] = {}) => world({ full: true, ...o });
  // ต้องเป็น VIP ทั้งคู่
  let w = mk({ vipA: false });
  ok(w.eng.request("a", "B") === "NOT_VIP_ME" && w.eng.activeCount() === 0, "เราไม่ใช่ VIP = ขอเทรดไม่ได้");
  w = mk({ vipB: false });
  ok(w.eng.request("a", "B") === "NOT_VIP_THEM", "อีกฝ่ายไม่ใช่ VIP = ขอเทรดไม่ได้");
  // โควตาต่อวัน
  const daily = new Map<string, number>([["b", 20]]);
  w = mk({ daily });
  ok(w.eng.request("a", "B") === "DAILY_THEM", "อีกฝ่ายครบโควตา = DAILY_THEM");
  daily.set("a", 20); daily.delete("b");
  ok(w.eng.request("a", "B") === "DAILY_ME", "เราครบโควตา = DAILY_ME");
  // ช่องสูงสุด 12
  ok(TRADE_MAX_SLOTS === 12, "ช่องยื่นสูงสุด 12");
  // ล็อก → ยืนยัน → นับถอยหลัง → โอน
  const d2 = new Map<string, number>();
  w = mk({ daily: d2 });
  w.A.inv.set(POTION, 10); w.A.money = 5000; w.B.money = 100;
  w.open();
  w.eng.offer("a", { stacks: [{ item: POTION, qty: 3 }], gear: [], money: 1000 });
  w.eng.offer("b", { stacks: [], gear: [], money: 50 });
  ok(w.eng.confirm("a", w.rev(), true) === "STALE", "ยังไม่ล็อกทั้งคู่ = ยืนยันไม่ได้");
  w.eng.ready("a", w.rev(), true);
  ok((w.last("b", "trade_state") as { theirs: { ready: boolean } }).theirs.ready === true, "อีกฝ่ายเห็นว่าเราล็อก");
  w.eng.ready("b", w.rev(), true);
  w.confirm(["a"]);
  clock += 5000; w.eng.sweep(); await w.flush();
  ok(w.A.inv.get(POTION) === 10, "ยืนยันฝ่ายเดียว = ไม่โอน");
  w.confirm(["b"]);
  const st = w.last("a", "trade_state") as { countdownEnd?: number };
  ok(typeof st.countdownEnd === "number" && st.countdownEnd === clock + 3000, "ทั้งคู่ยืนยัน = เริ่มนับถอยหลัง 3 วิ");
  clock += 1000; w.eng.sweep(); await w.flush();
  ok(w.A.inv.get(POTION) === 10, "ยังนับไม่ครบ = ยังไม่โอน");
  clock += 2100; w.eng.sweep(); await w.flush();
  ok(w.A.inv.get(POTION) === 7 && w.B.inv.get(POTION) === 3, "ครบนับถอยหลัง = โอนของ");
  // ค่าธรรมเนียม 2%: ผู้ส่งจ่ายเพิ่ม ผู้รับได้เต็ม
  ok(w.A.money === 5000 - 1000 - 20 + 50 && w.B.money === 100 + 1000 - 50 - 1, "ค่าธรรมเนียม 2% ผู้ส่งจ่ายเพิ่ม (A: 1000→20 · B: 50→1) ผู้รับได้เต็ม");
  ok(d2.get("a") === 1 && d2.get("b") === 1 && (w.last("a", "trade_daily") as { left: number }).left === 19, "เทรดสำเร็จ นับโควตาทั้งคู่");
  // เงินไม่พอรวมค่าธรรมเนียม
  w = mk(); w.A.money = 1000; w.open();
  ok(w.eng.offer("a", { stacks: [], gear: [], money: 1000 }) === "NOT_ENOUGH", "ยอด + ค่าธรรมเนียมเกินเงินที่มี = ปฏิเสธ");
  ok(w.eng.offer("a", { stacks: [], gear: [], money: 980 }) === null, "980 + 19 ≤ 1000 ผ่าน");
  // แก้ข้อเสนอระหว่างนับถอยหลัง = ยกเลิกการโอน
  w = mk(); w.A.inv.set(POTION, 10); w.open();
  w.eng.offer("a", { stacks: [{ item: POTION, qty: 3 }], gear: [], money: 0 });
  w.lock(); w.confirm();
  w.eng.offer("b", { stacks: [], gear: [], money: 10 });
  const st2 = w.last("a", "trade_state") as { countdownEnd?: number; mine: { ready: boolean; confirmed: boolean } };
  ok(st2.countdownEnd === undefined && !st2.mine.ready && !st2.mine.confirmed, "อีกฝ่ายแก้ระหว่างนับ = ปลดล็อก/ยกเลิกยืนยัน/ไม่มีนับถอยหลัง");
  clock += 9000; w.eng.sweep(); await w.flush();
  ok(w.A.inv.get(POTION) === 10, "ไม่โอนหลังถูกยกเลิก");
  // ปลดล็อกระหว่างนับ
  w.lock(); w.confirm(); w.eng.ready("a", w.rev(), false);
  clock += 9000; w.eng.sweep(); await w.flush();
  ok(w.A.inv.get(POTION) === 10 && (w.last("b", "trade_state") as { theirs: { confirmed: boolean } }).theirs.confirmed === false, "ปลดล็อกระหว่างนับ = ยกเลิก (ล้างการยืนยันทั้งคู่)");
  // VIP หมดอายุระหว่างนับ
  const vipDeps = { vipB: true };
  w = mk(vipDeps); w.A.inv.set(POTION, 10); w.open();
  w.eng.offer("a", { stacks: [{ item: POTION, qty: 1 }], gear: [], money: 0 });
  w.lock(); w.confirm();
  (w.eng as unknown as { deps: { isVip: (a: TradeActor) => boolean } }).deps.isVip = (a) => a.id === "a";
  clock += 4000; w.eng.sweep(); await w.flush();
  ok(w.A.inv.get(POTION) === 10 && w.errs("a").includes("VIP_LOST"), "VIP ฝ่ายหนึ่งหมดตอนโอน = ยกเลิก (VIP_LOST)");
}

group("ล้มเหลว = คืนสภาพเดิม");
{
  const w = world({ persistOk: false });
  w.A.inv.set(POTION, 10); w.A.items.push(gear("g1")); w.B.money = 400;
  w.open();
  w.eng.offer("a", { stacks: [{ item: POTION, qty: 5 }], gear: ["g1"], money: 100 }); w.eng.offer("b", { stacks: [], gear: [], money: 400 });
  w.eng.ready("a", w.rev(), true); w.eng.ready("b", w.rev(), true);
  await w.flush();
  ok(w.errs("a").includes("SAVE_FAILED") && w.A.inv.get(POTION) === 10 && w.A.money === 1000 && w.B.money === 400, "บันทึกล้ม = คืนของ/เบี้ยเดิม");
  ok(w.A.items.length === 1 && w.A.items[0].id === "g1" && w.B.items.length === 0 && w.A.gearRemoved.size === 0 && w.applied.length === 0, "อุปกรณ์กลับมาครบ ไม่มีชิ้นเกิน");
  ok(w.eng.inTrade("a"), "ยังเปิดรายการอยู่ ให้ลองใหม่ได้");
  w.setPersist(true);
  w.eng.ready("a", w.rev(), true); w.eng.ready("b", w.rev(), true);
  await w.flush();
  ok(w.A.inv.get(POTION) === 5 && w.B.inv.get(POTION) === 5 && w.B.items.length === 1, "ลองใหม่หลังคืนสภาพ แลกสำเร็จครั้งเดียว (ไม่ซ้ำ)");
}

group("ตรวจใหม่ตอนแลกจริง");
{
  // ของหายระหว่างรอ (ใช้ยาไปแล้ว)
  let w = world(); w.A.inv.set(POTION, 5); w.open();
  w.eng.offer("a", { stacks: [{ item: POTION, qty: 5 }], gear: [], money: 0 }); w.eng.offer("b", { stacks: [], gear: [], money: 0 });
  w.eng.ready("a", w.rev(), true); w.A.inv.set(POTION, 2); w.eng.ready("b", w.rev(), true); await w.flush();
  ok(w.errs("a").includes("NOT_ENOUGH") && w.A.inv.get(POTION) === 2 && w.B.inv.get(POTION) === undefined, "ของไม่พอตอนแลก = ยกเลิกการแลก ไม่ย้ายอะไร");
  // สวมอุปกรณ์ที่ยื่นไว้
  w = world(); w.A.items.push(gear("g1")); w.open();
  w.eng.offer("a", { stacks: [], gear: ["g1"], money: 0 }); w.eng.offer("b", { stacks: [], gear: [], money: 0 });
  w.eng.ready("a", w.rev(), true); w.A.items[0].slot = "weapon" as never; w.eng.ready("b", w.rev(), true); await w.flush();
  ok(w.errs("b").includes("NOT_ENOUGH") && w.B.items.length === 0, "สวมชิ้นที่ยื่นไว้แล้ว = แลกไม่ได้");
  // เดินห่าง / ตาย
  w = world(); w.A.inv.set(POTION, 5); w.open();
  w.eng.offer("a", { stacks: [{ item: POTION, qty: 5 }], gear: [], money: 0 }); w.eng.offer("b", { stacks: [], gear: [], money: 0 });
  w.eng.ready("a", w.rev(), true); w.B.x = 100; w.eng.ready("b", w.rev(), true); await w.flush();
  ok(w.last("a", "trade_closed")?.reason === "far" && w.A.inv.get(POTION) === 5, "ห่างเกินระยะตอนแลก = ปิด ไม่ย้าย");
  w = world(); w.A.inv.set(POTION, 5); w.open(); w.A.dead = true; w.eng.sweep();
  ok(w.last("b", "trade_closed")?.reason === "dead", "ฝ่ายใดสลบ = ปิดรายการ");
  // กระเป๋าเต็ม
  w = world(); w.A.items.push(gear("g1")); for (let i = 0; i < GEAR_BAG_MAX; i++) w.B.items.push(gear(`f${i}`)); w.open();
  w.eng.offer("a", { stacks: [], gear: ["g1"], money: 0 }); w.eng.offer("b", { stacks: [], gear: [], money: 0 });
  w.eng.ready("a", w.rev(), true); w.eng.ready("b", w.rev(), true); await w.flush();
  ok(w.errs("a").includes("BAG_FULL") && w.A.items.length === 1 && w.B.items.length === GEAR_BAG_MAX, "กระเป๋าอุปกรณ์อีกฝ่ายเต็ม = แลกไม่ได้");
  // สองฝ่ายสลับอุปกรณ์กันตอนกระเป๋าเต็มได้ (ออก 1 เข้า 1)
  w = world(); w.A.items.push(gear("g1")); for (let i = 0; i < GEAR_BAG_MAX - 1; i++) w.B.items.push(gear(`f${i}`)); w.B.items.push(gear("g9"));
  w.open(); w.eng.offer("a", { stacks: [], gear: ["g1"], money: 0 }); w.eng.offer("b", { stacks: [], gear: ["g9"], money: 0 });
  w.eng.ready("a", w.rev(), true); w.eng.ready("b", w.rev(), true); await w.flush();
  ok(w.B.items.length === GEAR_BAG_MAX && w.A.items.length === 1 && w.applied.length === 1, "สลับ 1:1 ตอนกระเป๋าเต็มได้");
}

group("ยกเลิก / ออก / หมดเวลา");
{
  const w = world(); w.open(); w.eng.cancel("a");
  ok(w.last("b", "trade_closed")?.reason === "cancelled" && !w.eng.inTrade("a") && !w.eng.inTrade("b"), "ยกเลิกปิดทั้งคู่");
  w.open(); w.eng.leave("b", "left"); ok(w.last("a", "trade_closed")?.reason === "left", "ผู้เล่นออก = ปิด");
  w.open(); clock += TRADE_IDLE_TTL_MS + 1; w.eng.sweep(); ok(w.last("a", "trade_closed")?.reason === "expired", "เทรดค้างเงียบหมดเวลา");
  w.eng.cancel("a"); ok(w.eng.activeCount() === 0, "ไม่มีรายการค้างหลังปิด");
  w.open(); w.eng.offer("a", { stacks: [], gear: [], money: 0 });
  w.eng.cancel("a"); ok(w.eng.offer("a", { stacks: [], gear: [], money: 0 }) === "NO_SESSION" && w.eng.ready("a", 1, true) === "NO_SESSION", "ปิดแล้วคำสั่งเก่าใช้ไม่ได้");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
})();
