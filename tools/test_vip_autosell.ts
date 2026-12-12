// เทสต์ "ขายของอัตโนมัติ (VIP)" + "เก็บของอัตโนมัติ (VIP)" (shared/vipAutoSell.ts + MapRoom.vipAutoSell / vipDirectLoot): ฟังก์ชันล้วน + ค่าหน้าต่างบอท + MapRoom จริง (เก็บของเอง / สัตว์เลี้ยง / บอทออฟไลน์)
// รัน: node tools/run_ts.mjs tools/test_vip_autosell.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { ITEMS, DROP_OF_MOB } from "../shared/items";
import { QUESTS } from "../shared/quests";
import { gearOf } from "../shared/equipment";
import DROPS from "../shared/data/drops.json";
import { sellPriceOf } from "../shared/lootSell";
import { lockKey } from "../shared/itemLock";
import { matCap } from "../shared/bagLimit";
import { PICKUP_HIT_MS } from "../shared/constants";
import { VIP_AUTOSELL_LOG_MS, VIP_AUTOSELL_BATCH_MS, VIP_AUTOSELL_DEFAULT, VIP_AUTOSELL_ENABLED, VIP_AUTOLOOT_DEFAULT, VIP_AUTOLOOT_ENABLED, GEAR_SELL_QS, GEAR_SELL_TYPES, autoSellAdd, autoSellDue, autoSellPrice, autoSellText, gearTypeOf, parseGearQs, parseGearTypes } from "../shared/vipAutoSell";
import { gearSellPrice } from "../shared/lootSell";
import { isWbw } from "../shared/worldBossWeapons";
import { defaults, parse, toWire } from "../client/src/bot/botSettings";
import { equipOf, type ItemInst } from "../server/src/gearStore";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
const CLAW = DROP_OF_MOB["mob001"], PRICE = sellPriceOf(CLAW)!;
const ON = { on: true, vip: true };

group("ฟังก์ชันล้วน · ขายเฉพาะวัตถุดิบที่แม่ค้ายารับซื้อ ราคาเท่าขายเองที่ร้าน");
{
  ok(VIP_AUTOSELL_ENABLED && VIP_AUTOSELL_DEFAULT === false, "สวิตช์รวมเปิด · ช่องในหน้าต่างบอทปิดเป็นค่าเริ่มต้น");
  ok(autoSellPrice(CLAW, ON) === PRICE, "VIP + เปิดช่อง = ราคาเท่า sellPriceOf", [autoSellPrice(CLAW, ON), PRICE]);
  ok(autoSellPrice(CLAW, { on: false, vip: true }) === undefined, "ปิดช่อง = ไม่ขาย");
  ok(autoSellPrice(CLAW, { on: true, vip: false }) === undefined, "ไม่ใช่ VIP = ไม่ขาย");
  const drops = DROPS as { item: string }[];
  ok(drops.every((d) => autoSellPrice(d.item, ON) === sellPriceOf(d.item)), "วัตถุดิบประจำมอนทุกชิ้นขายอัตโนมัติได้ในราคาร้าน");
  const notSell = Object.entries(ITEMS).filter(([id]) => sellPriceOf(id) === undefined).map(([id]) => id);
  ok(notSell.length > 0 && notSell.every((id) => autoSellPrice(id, ON) === undefined), "ของที่ร้านไม่รับซื้อ (ยา อุปกรณ์ การ์ด ของร้านทอง ฯลฯ) ไม่ขายเลย", notSell.filter((id) => autoSellPrice(id, ON) !== undefined).slice(0, 5));
  const kinds = new Set(Object.entries(ITEMS).filter(([id]) => autoSellPrice(id, ON) !== undefined).map(([, d]) => d.kind));
  ok(kinds.size === 1 && kinds.has("material"), "ขายได้เฉพาะ kind material", [...kinds]);
  ok(Object.entries(ITEMS).filter(([id, d]) => autoSellPrice(id, ON) !== undefined && (d.card || d.mall || d.bound || d.packBound)).length === 0, "ไม่มีการ์ด/ของร้านทอง/ของผูกตัว");
  ok(autoSellPrice(CLAW, { ...ON, locks: [lockKey(CLAW)] }) === undefined, "ล็อกไว้ = ไม่ขาย");
  ok(autoSellPrice(CLAW, { ...ON, locks: [lockKey("lotus")] }) === PRICE, "ล็อกชิ้นอื่น ไม่กระทบ");
  ok(autoSellPrice(CLAW, { ...ON, questNeed: (i) => (i === CLAW ? 3 : 0) }) === undefined, "เควสเก็บของยังต้องใช้ = ไม่ขาย");
  ok(autoSellPrice(CLAW, { ...ON, questNeed: () => 0 }) === PRICE, "เควสครบแล้ว/ไม่เกี่ยว = ขาย");
  let b = autoSellAdd(undefined, CLAW, 2, PRICE * 2, 1000);
  b = autoSellAdd(b, CLAW, 1, PRICE, 2000);
  b = autoSellAdd(b, "lotus", 1, 7, 2500);
  ok(b.gain === PRICE * 3 + 7 && b.items.get(CLAW) === 3 && b.since === 1000, "รวมยอดต่อรอบ", J([...b.items]));
  ok(!autoSellDue(b, 1000 + VIP_AUTOSELL_BATCH_MS - 1) && autoSellDue(b, 1000 + VIP_AUTOSELL_BATCH_MS), "แจ้งเมื่อครบรอบ");
  const t = autoSellText(b);
  ok(t.startsWith("ขายอัตโนมัติ: ") && t.includes(`${ITEMS[CLAW].name} ×3`) && t.endsWith(`+${(PRICE * 3 + 7).toLocaleString("en-US")} เบี้ย`) && !t.includes("—"), "ข้อความแจ้ง", t);
  let many = autoSellAdd(undefined, "a", 1, 1, 0); for (const i of ["b", "c", "d", "e"]) many = autoSellAdd(many, i, 1, 1, 0);
  ok(autoSellText(many).includes("และอีก 2 ชนิด"), "เกิน 3 ชนิดย่อ", autoSellText(many));
}

group("ค่าหน้าต่างบอท (botSettings) · เก็บในเครื่อง + ส่ง server");
{
  ok(defaults().autoSell === false && toWire(defaults(), 12).autoSell === false, "ค่าเริ่มต้นปิด");
  const e = parse(J({ ...defaults(), autoSell: true }));
  ok(e.autoSell === true && toWire(e, 12).autoSell === true, "เปิดแล้วบันทึก/อ่านกลับได้ และส่งใน wire");
  ok(parse(J({ autoSell: "yes" })).autoSell === false && parse("{bad").autoSell === false, "ค่าเสีย = ปิด");
}

// =============== MapRoom จริง (ไม่ใช้ DB: เก็บของ/ขายอยู่ในหน่วยความจำ บันทึกตามรอบปกติ) ===============
const infos: string[] = []; const origInfo = console.info;
console.info = (...a: unknown[]) => { const s = a.map(String).join(" "); if (s.startsWith("[autosell]")) infos.push(s); else origInfo(...a); };
function makeRoom(o: { vip?: boolean; sell?: boolean; inv?: Record<string, number> } = {}) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: Record<string, any>[] = [];
  const id = "p1";
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id }), close: () => {} };
  const items: ItemInst[] = [];
  const st = newStats(), gear = gearOf(equipOf(items), {}), der = derive(10, st, gear), pos = room.map.spawn;
  const now = Date.now();
  const p: Record<string, any> = {
    id, kind: "player", name: "เทสต์", userId: "u1-abcdefgh", x: pos.x, y: pos.y, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 10, dead: false,
    ws, der, st: { ...st }, points: 0, gear, money: 100, quests: { active: {}, done: [] }, inv: new Map(Object.entries(o.inv ?? {})), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(),
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: room.map.id, cls: null, party: null, pickup: null, pickAt: 0, autoSkip: new Set(),
    mall: { boostMs: 0, cardUntil: o.vip === false ? now - 1000 : now + 86_400_000, bagPacks: 0, at: now, savedBoostS: 0, busy: null, done: new Map(), times: [] },
    autoSell: o.sell ?? true,
  };
  room.players.set(id, p);
  let gs = 0;
  /** วางของบนพื้นใต้เท้าแล้วให้ผู้เล่นก้มเก็บจนเสร็จ */
  const pick = (item: string) => {
    const gid = `gt${++gs}`;
    room.ground.set(gid, { id: gid, item, x: p.x, y: p.y, owner: p.id, at: Date.now() });
    p.pickup = gid; p.pickAt = 0;
    const t = Date.now();
    room.updatePickup(p, t); room.updatePickup(p, t + PICKUP_HIT_MS + 1);
    return { gone: !room.ground.has(gid) };
  };
  return { room, p, log, pick };
}

group("MapRoom · เก็บของเอง (VIP เปิดช่อง) = เป็นเบี้ยทันที ไม่เข้ากระเป๋า");
{
  const { room, p, log, pick } = makeRoom();
  const r = pick(CLAW);
  ok(r.gone && p.money === 100 + PRICE && !(p.inv.get(CLAW) > 0), "ของหายจากพื้น · เบี้ย +ราคาร้าน · ไม่เข้ากระเป๋า", [p.money, p.inv.get(CLAW)]);
  ok(log.some((m) => m.t === "picked") && p.asMoney === true, "ส่ง picked · เบี้ยรอส่งใน tick ถัดไป");
  ok(!log.some((m) => m.t === "notice" && String(m.text).startsWith("ขายอัตโนมัติ")), "ยังไม่แจ้งทันที (รวมรอบ)");
  pick(CLAW); pick(CLAW);
  ok(p.money === 100 + PRICE * 3 && p.asBatch?.items.get(CLAW) === 3, "เก็บ 3 ชิ้นรวมในรอบเดียว", [p.money]);
  p.asBatch.since -= VIP_AUTOSELL_BATCH_MS + 10_000;   // ก้มเก็บใช้เวลาจำลองล่วงหน้า
  log.length = 0; infos.length = 0;
  try { room.tick(); } catch (e) { console.log("tick err", e); }
  const n = log.filter((m) => m.t === "notice" && String(m.text).startsWith("ขายอัตโนมัติ"));
  ok(n.length === 1 && n[0].text.includes(`×3`) && n[0].text.includes(`+${(PRICE * 3).toLocaleString("en-US")} เบี้ย`), "tick ครบรอบ: แจ้ง 1 ข้อความ", n.map((m) => m.text));
  ok(infos.length === 0 && p.asLog?.gain === PRICE * 3, "log ตรวจสอบไม่เขียนทุกรอบ 5 วิ (สะสมไว้)", infos);
  pick(CLAW); p.asBatch.since -= VIP_AUTOSELL_BATCH_MS + 10_000; p.asLog.since -= VIP_AUTOSELL_LOG_MS;
  log.length = 0; room.tick();
  ok(infos.length === 1 && infos[0].includes(`gain ${PRICE * 4}`) && infos[0].includes(`${CLAW}x4`) && !p.asLog, "ครบ 10 นาที: log 1 บรรทัดรวมยอดทั้งช่วง", infos);
  infos.length = 0; pick(CLAW);
  room.saveFinal = async () => true; room.botGoOffline = async () => {};
  await room.drop(p.ws);
  ok(infos.length === 1 && infos[0].includes(" leave ") && infos[0].includes(`${CLAW}x1`), "ออกเกม: ยอดค้างเขียน log ทันที", infos);
  ok(p.asBatch === undefined, "ล้างยอดหลังแจ้ง");
  log.length = 0; room.tick();
  ok(!log.some((m) => m.t === "notice" && String(m.text).startsWith("ขายอัตโนมัติ")), "ไม่มีของใหม่ = ไม่แจ้งซ้ำ");
}

group("MapRoom · ขายหลายชิ้น = ส่ง stats (เบี้ย) ครั้งเดียวต่อ tick");
{
  const { room, p, log, pick } = makeRoom();
  let calls = 0; const st0 = room.stats.bind(room); room.stats = (...a: unknown[]) => { calls++; return st0(...a); };
  pick(CLAW); pick(CLAW); pick(CLAW);
  const c0 = calls; log.length = 0;
  try { room.tick(); } catch (e) { console.log("tick err", e); }
  const sm = log.filter((m) => m.t === "stats");
  ok(c0 === 0 && sm.length === 1 && sm[0].self.money === 100 + PRICE * 3 && !p.asMoney, "เก็บ 3 ชิ้น: ไม่คิด stats ทีละชิ้น · tick ส่งครั้งเดียวด้วยเบี้ยล่าสุด", [c0, sm.length, sm[0]?.self?.money]);
  room.stats = st0;
}

group("MapRoom · กรณีไม่ขาย (เข้ากระเป๋าตามเดิม)");
{
  { const { p, pick } = makeRoom({ vip: false }); pick(CLAW); ok(p.money === 100 && p.inv.get(CLAW) === 1, "VIP หมดอายุ = เข้ากระเป๋า", [p.money, p.inv.get(CLAW)]); }
  { const { p, pick } = makeRoom({ sell: false }); pick(CLAW); ok(p.money === 100 && p.inv.get(CLAW) === 1, "ปิดช่อง = เข้ากระเป๋า"); }
  { const { p, pick } = makeRoom(); p.quests.locks = [lockKey(CLAW)]; pick(CLAW); ok(p.money === 100 && p.inv.get(CLAW) === 1, "ล็อกไว้ = เข้ากระเป๋า"); }
  { const { p, pick } = makeRoom(); const pot = Object.keys(ITEMS).find((i) => ITEMS[i].kind === "use" && !ITEMS[i].legacy)!; pick(pot); ok(p.money === 100 && p.inv.get(pot) === 1, `ของใช้ (${pot}) = เข้ากระเป๋า`); }
  {
    const qid = "__test_collect";
    (QUESTS as Record<string, any>)[qid] = { id: qid, npc: "x", name: "ทดสอบ", type: "collect", target: CLAW, count: 2, requires: [], turnIn: "x", text: {} };
    const { p, pick } = makeRoom(); p.quests.active[qid] = 0;
    pick(CLAW); pick(CLAW);
    ok(p.money === 100 && p.inv.get(CLAW) === 2, "เควสเก็บของต้องการ 2 ชิ้น: 2 ชิ้นแรกเข้ากระเป๋า", [p.money, p.inv.get(CLAW)]);
    pick(CLAW);
    ok(p.money === 100 + PRICE && p.inv.get(CLAW) === 2, "ครบจำนวนเควสแล้ว ชิ้นต่อไปขาย", [p.money, p.inv.get(CLAW)]);
    delete (QUESTS as Record<string, any>)[qid];
  }
}

group("MapRoom · กระเป๋าวัตถุดิบเต็มเพดาน = ยังขายได้ (ของไม่เข้ากระเป๋า)");
{
  const cap = Number.isFinite(matCap(CLAW)) ? matCap(CLAW) : 100;   // ไม่มีเพดาน = ทดสอบที่ 100 (ส่วนเกินไม่หาย)
  const capped = Number.isFinite(matCap(CLAW));
  const { p, pick } = makeRoom({ inv: { [CLAW]: cap } });
  pick(CLAW);
  ok(p.money === 100 + PRICE && p.inv.get(CLAW) === cap, "เต็มเพดานก็ได้เบี้ย", [cap, p.money]);
  const { p: p2, pick: pick2 } = makeRoom({ inv: { [CLAW]: cap }, sell: false });
  pick2(CLAW);
  ok(p2.money === 100 && p2.inv.get(CLAW) === (capped ? cap : cap + 1), capped ? "ปิดช่อง: ส่วนเกินหายตามเดิม" : "ปิดช่อง: เข้ากระเป๋าตามเดิม", [p2.inv.get(CLAW)]);
}

group("MapRoom · ข้อความ bot ตั้งค่า autoSell");
{
  const { room, p } = makeRoom({ sell: false });
  const ws = p.ws;
  await room.webSocketMessage(ws, J({ t: "bot", potionAt: 0, autoSell: true }));
  ok(p.autoSell === true, "autoSell: true → เปิด");
  await room.webSocketMessage(ws, J({ t: "bot", potionAt: 0 }));
  ok(p.autoSell === true, "ไม่ส่ง = คงค่าเดิม");
  await room.webSocketMessage(ws, J({ t: "bot", potionAt: 0, autoSell: "yes" }));
  ok(p.autoSell === false, "ค่าไม่ใช่ true = ปิด");
}

group("MapRoom · บอทออฟไลน์ (ค่าตอนออกเกม: sell + vip)");
{
  const mobs = ["mud_crab"];
  const settle = (sell: boolean, vip: boolean) => {
    const { room, p, log } = makeRoom({ vip, sell: false });
    p.bot = { day: 0, usedMs: 0, offAt: 0, off: null, ready: true, lastAt: Date.now(), savedAt: Date.now() };
    const now = Date.now(), offAt = now - 3_600_000;
    room.botSettle(p, { map: "ban-pak-ao", mobs, leftMs: 3_600_000, ...(sell ? { sell: true } : {}), lootOff: [], kinds: null, minTier: 0, minQ: 0, qs: null, vip, spk: 5 }, offAt, -1, now);
    return { p, log };
  };
  const a = settle(true, true);
  const rep = a.log.find((m) => m.t === "bot_report");
  ok(!!rep && rep.r.kills > 0, "มีรายงานบอทออฟไลน์", rep?.r?.kills);
  ok(a.p.money > 100 && !(a.p.inv.get(CLAW) > 0), "sell+VIP: ก้ามปูขายเป็นเบี้ย ไม่เข้ากระเป๋า", [a.p.money, a.p.inv.get(CLAW)]);
  ok(!rep.r.items.some((x: { item: string }) => x.item === CLAW), "รายงานไม่นับของที่ขายไปแล้ว");
  ok(a.log.some((m) => m.t === "notice" && String(m.text).startsWith("บอทออฟไลน์ · ขายอัตโนมัติ")), "แจ้งยอดขายบอทออฟไลน์", a.log.filter((m) => m.t === "notice").map((m) => m.text));
  const b = settle(false, true);
  ok(b.p.money === 100 && b.p.inv.get(CLAW) > 0, "ไม่ได้เปิดตอนออกเกม = เข้ากระเป๋า", [b.p.money, b.p.inv.get(CLAW)]);
  const c = settle(true, false);
  ok(c.p.money === 100 && c.p.inv.get(CLAW) > 0, "ไม่ใช่ VIP ตอนออกเกม = เข้ากระเป๋า", [c.p.money]);
}

// ======================= อุปกรณ์ขายอัตโนมัติ + เก็บของอัตโนมัติ (VIP · 2026-11-05) =======================
const GEARS = Object.keys(ITEMS).filter((id) => { const d = ITEMS[id]; return d.kind === "equip" && !d.bound && !d.charBound && !d.packBound && !d.mall && !d.legacy && !isWbw(id) && (gearSellPrice(id, 0, 0) ?? 0) > 0; });
const WPN = GEARS.find((id) => gearTypeOf(id) === "weapon")!, ARM = GEARS.find((id) => gearTypeOf(id) === "armor")!;
const GON = { ...ON, gearQs: [0, 4] };
const R = (q: number) => ({ q, m: 0, x: [] });

group("ฟังก์ชันล้วน · ขายอุปกรณ์ตามสี/ประเภท ราคาเท่าขายเองที่แม่ค้ายา");
{
  ok(!!WPN && !!ARM, "มีอุปกรณ์ทดสอบ", [WPN, ARM]);
  ok(autoSellPrice(WPN, ON) === undefined && autoSellPrice(WPN, { ...ON, gearQs: [] }) === undefined, "ไม่เลือกสี (ค่าเริ่มต้น) = ไม่ขายอุปกรณ์");
  ok(autoSellPrice(WPN, GON, { q: 0 }) === gearSellPrice(WPN, 0, 0), "ขาวติ๊กไว้ = ราคา gearSellPrice", [autoSellPrice(WPN, GON, { q: 0 }), gearSellPrice(WPN, 0, 0)]);
  ok(autoSellPrice(WPN, GON, { q: 4 }) === gearSellPrice(WPN, 0, 4), "เขียวติ๊กไว้ = ราคาตามคุณภาพ");
  ok(autoSellPrice(WPN, GON, { q: 1 }) === undefined && autoSellPrice(WPN, GON, { q: 3 }) === undefined, "ฟ้า/ส้มไม่ได้ติ๊ก = ไม่ขาย");
  ok(autoSellPrice(WPN, { ...ON, gearQs: [0, 4, 1, 2, 3, 5] }, { q: 5 }) === undefined, "สีแดงไม่ขายเด็ดขาด");
  ok(autoSellPrice(WPN, { ...GON, on: false }, { q: 0 }) === undefined && autoSellPrice(WPN, { ...GON, vip: false }, { q: 0 }) === undefined, "ปิดช่องหลัก/ไม่ใช่ VIP = ไม่ขาย");
  ok(autoSellPrice(WPN, GON, { q: 0, enhance: 1 }) === undefined, "ตีบวก +1 ขึ้นไป = ไม่ขาย");
  ok(autoSellPrice(WPN, GON, { q: 0, cards: [null, "c1"] }) === undefined && autoSellPrice(WPN, GON, { q: 0, cards: [null, null] }) !== undefined, "มีการ์ด = ไม่ขาย · ช่องว่าง = ขายได้");
  ok(autoSellPrice(WPN, GON, { q: 0, equipped: true }) === undefined, "สวมอยู่ = ไม่ขาย");
  ok(autoSellPrice(WPN, { ...GON, locks: [lockKey(WPN)] }, { q: 0 }) === undefined && autoSellPrice(WPN, { ...GON, locks: [lockKey(WPN, "i9")] }, { q: 0, inst: "i9" }) === undefined, "ล็อกชนิด/ล็อกชิ้น = ไม่ขาย");
  const ALLQ = { ...ON, gearQs: [...GEAR_SELL_QS] };
  const bound = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === "equip" && (ITEMS[id].bound || ITEMS[id].charBound || ITEMS[id].packBound || ITEMS[id].mall));
  ok(bound.length > 0 && bound.every((id) => autoSellPrice(id, ALLQ, { q: 0 }) === undefined), "ของผูกตัว/T0/Siam Pack/ร้านทอง ไม่ขาย", bound.filter((id) => autoSellPrice(id, ALLQ, { q: 0 }) !== undefined).slice(0, 5));
  ok(Object.keys(ITEMS).filter(isWbw).every((id) => autoSellPrice(id, ALLQ, { q: 0 }) === undefined), "อาวุธบอสโลกไม่ขาย");
  ok(autoSellPrice(WPN, { ...GON, gearTypes: ["armor"] }, { q: 0 }) === undefined && autoSellPrice(ARM, { ...GON, gearTypes: ["armor"] }, { q: 0 }) !== undefined, "เลือกประเภท: ชุดขาย อาวุธไม่ขาย");
  ok(GEARS.filter((id) => !GEAR_SELL_TYPES.some((t) => t.k === gearTypeOf(id))).length === 0, "อุปกรณ์ที่ขายได้ทุกชิ้นมีประเภทในรายการ");
  ok(J(parseGearQs([0, "4", 5, 9, 0, -1])) === "[0,4]" && J(parseGearQs("x")) === "[]", "ตรวจสีจาก client");
  ok(parseGearTypes(null) === null && parseGearTypes(GEAR_SELL_TYPES.map((t) => t.k)) === null && J(parseGearTypes(["weapon", "bad", "weapon"])) === '["weapon"]', "ตรวจประเภทจาก client");
}

group("ค่าหน้าต่างบอท · เก็บของอัตโนมัติ + ขายอุปกรณ์");
{
  const d = defaults(), w = toWire(d, 12);
  ok(VIP_AUTOLOOT_ENABLED && VIP_AUTOLOOT_DEFAULT === true && d.autoLoot === true && w.vipLoot === true, "เก็บของอัตโนมัติเปิดเป็นค่าเริ่มต้น");
  ok(J(d.sellQs) === "[]" && J(w.sellQs) === "[]" && w.sellTypes === null, "ขายอุปกรณ์ปิดเป็นค่าเริ่มต้น · ทุกประเภท");
  const e = parse(J({ ...d, autoLoot: false, sellQs: [0, 4, 5, "x"], sellTypes: ["weapon", "junk"] }));
  ok(e.autoLoot === false && J(e.sellQs) === "[0,4]" && J(e.sellTypes) === '["weapon"]', "อ่านกลับได้ · ตัดค่าเสีย", e);
  const w2 = toWire(e, 12);
  ok(w2.vipLoot === false && J(w2.sellQs) === "[0,4]" && J(w2.sellTypes) === '["weapon"]', "ส่ง wire", w2);
  ok(J(parse(J({ sellTypes: [] })).sellTypes) === J(GEAR_SELL_TYPES.map((t) => t.k)), "ประเภทว่าง = ทุกประเภท");
}

group("MapRoom · ข้อความ bot ตั้งค่า vipLoot / sellQs / sellTypes");
{
  const { room, p } = makeRoom();
  await room.webSocketMessage(p.ws, J({ t: "bot", potionAt: 0, vipLoot: false, sellQs: [0, 3, 5], sellTypes: ["weapon"] }));
  ok(p.vipLoot === false && J(p.sellQs) === "[0,3]" && J(p.sellTypes) === '["weapon"]', "ตั้งค่าได้ (แดงตัดทิ้ง)", [p.vipLoot, p.sellQs, p.sellTypes]);
  await room.webSocketMessage(p.ws, J({ t: "bot", potionAt: 0, vipLoot: "no" }));
  ok(p.vipLoot === false && J(p.sellQs) === "[0,3]", "ไม่ส่ง/ค่าเสีย = คงค่าเดิม");
  await room.webSocketMessage(p.ws, J({ t: "bot", potionAt: 0, vipLoot: true, sellQs: [], sellTypes: null }));
  ok(p.vipLoot === true && J(p.sellQs) === "[]" && p.sellTypes === null, "ล้างค่าได้");
}

group("MapRoom · เก็บของอัตโนมัติ (VIP) = เข้ากระเป๋าทันที ไม่หล่นพื้น");
{
  const POT = Object.keys(ITEMS).find((i) => ITEMS[i].kind === "use" && !ITEMS[i].legacy && !ITEMS[i].mall)!;
  const T = () => Date.now();
  {
    const { room, p, log } = makeRoom({ sell: false });
    ok(room.vipDirectLoot(p, CLAW, undefined, T()) === true && p.inv.get(CLAW) === 1 && p.money === 100, "VIP: วัตถุดิบเข้ากระเป๋า", [p.inv.get(CLAW)]);
    ok(room.vipDirectLoot(p, POT, undefined, T()) === true && p.inv.get(POT) === 1, "VIP: ยาเข้ากระเป๋า");
    ok(log.filter((m) => m.t === "gear_drop").length === 2 && !log.some((m) => m.t === "drop") && !log.some((m) => m.t === "inv"), "แจ้ง gear_drop (ได้รับ … x1) · ไม่ส่ง drop · inv รอ tick", log.map((m) => m.t));
    ok(p.alInv === true && room.ground.size === 0, "ตั้งรอส่งกระเป๋า · ไม่มีของบนพื้น");
    log.length = 0; try { room.tick(); } catch (e) { console.log("tick err", e); }
    ok(log.filter((m) => m.t === "inv").length === 1 && !p.alInv, "tick ส่ง inv ครั้งเดียว", log.filter((m) => m.t === "inv").length);
    ok(room.vipDirectLoot(p, WPN, R(0), T()) === true && p.items.some((i: ItemInst) => i.item === WPN && !i.slot), "VIP: อุปกรณ์เข้ากระเป๋า", p.items.length);
  }
  { const { room, p } = makeRoom({ vip: false }); ok(room.vipDirectLoot(p, CLAW, undefined, T()) === false && !(p.inv.get(CLAW) > 0), "ไม่ใช่ VIP = หล่นพื้นตามเดิม"); }
  { const { room, p } = makeRoom(); p.vipLoot = false; ok(room.vipDirectLoot(p, CLAW, undefined, T()) === false, "ปิดช่องเก็บของอัตโนมัติ = หล่นพื้น"); }
  { const { room, p } = makeRoom(); p.dead = true; ok(room.vipDirectLoot(p, CLAW, undefined, T()) === false, "สลบ = หล่นพื้น"); }
  { const { room, p } = makeRoom(); room.players.delete(p.id); ok(room.vipDirectLoot(p, CLAW, undefined, T()) === false, "ไม่ได้อยู่ในห้อง = หล่นพื้น"); }
  { const { room, p } = makeRoom({ sell: false }); p.autoLootOff = new Set([CLAW]); ok(room.vipDirectLoot(p, CLAW, undefined, T()) === false && !(p.inv.get(CLAW) > 0), "ตัวกรองไม่เก็บรายชิ้น = หล่นพื้น"); }
  { const { room, p } = makeRoom({ sell: false }); p.autoLootKinds = new Set(["use"]); ok(room.vipDirectLoot(p, CLAW, undefined, T()) === false && room.vipDirectLoot(p, POT, undefined, T()) === true, "ตัวกรองหมวด: วัตถุดิบหล่นพื้น ยาเข้ากระเป๋า"); }
  { const { room, p } = makeRoom({ sell: false }); p.autoQs = new Set([1]); ok(room.vipDirectLoot(p, WPN, R(0), T()) === false && room.vipDirectLoot(p, WPN, R(1), T()) === true, "ตัวกรองสี: ขาวหล่นพื้น ฟ้าเข้ากระเป๋า"); }
  {
    const { room, p } = makeRoom({ sell: false });
    const max = room.bagMax(p); for (let i = 0; i < max; i++) p.items.push({ id: `x${i}`, item: WPN, enhance: 0, slot: null });
    ok(room.vipDirectLoot(p, WPN, R(0), T()) === false && p.items.length === max, "กระเป๋าอุปกรณ์เต็ม = หล่นพื้น (ไม่หาย)", [max, p.items.length]);
    ok(room.vipDirectLoot(p, CLAW, undefined, T()) === true, "อุปกรณ์เต็มแต่วัตถุดิบยังเข้าได้");
  }
  if (Number.isFinite(matCap(CLAW))) { const { room, p } = makeRoom({ sell: false, inv: { [CLAW]: matCap(CLAW) } }); ok(room.vipDirectLoot(p, CLAW, undefined, T()) === false && p.inv.get(CLAW) === matCap(CLAW), "วัตถุดิบเต็มเพดาน = หล่นพื้น (ไม่หาย)"); }
  { const { room, p } = makeRoom({ inv: { [CLAW]: Number.isFinite(matCap(CLAW)) ? matCap(CLAW) : 100 } });
    ok(room.vipDirectLoot(p, CLAW, undefined, T()) === true && p.money === 100 + PRICE, "เปิดขายอัตโนมัติ: เต็มเพดานก็ขายเป็นเบี้ย", p.money); }
  {
    const { room, p } = makeRoom(); p.sellQs = [0];
    ok(room.vipDirectLoot(p, WPN, R(0), T()) === true && p.money === 100 + gearSellPrice(WPN, 0, 0)! && !p.items.some((i: ItemInst) => i.item === WPN), "ขายอุปกรณ์สีขาว: เป็นเบี้ย ไม่เข้ากระเป๋า", p.money);
    ok(room.vipDirectLoot(p, WPN, R(1), T()) === true && p.items.some((i: ItemInst) => i.item === WPN), "สีฟ้าไม่ได้ติ๊ก: เข้ากระเป๋า");
    p.quests.locks = [lockKey(ARM)];
    room.vipDirectLoot(p, ARM, R(0), T());
    ok(p.items.some((i: ItemInst) => i.item === ARM), "ชนิดที่ล็อกไว้: เข้ากระเป๋า ไม่ขาย");
    const max = room.bagMax(p); while (p.items.length < max) p.items.push({ id: `y${p.items.length}`, item: WPN, enhance: 0, slot: null });
    const m0 = p.money;
    ok(room.vipDirectLoot(p, WPN, R(0), T()) === true && p.money === m0 + gearSellPrice(WPN, 0, 0)!, "กระเป๋าเต็มแต่สีที่ขาย = ยังขายได้");
  }
  {
    const { room, p } = makeRoom(); p.sellQs = [0];
    const it: ItemInst = { id: "keep1", item: WPN, enhance: 3, slot: null }; p.items.push(it);
    room.vipDirectLoot(p, WPN, R(0), T());
    ok(p.items.includes(it), "ของในกระเป๋า (ตีบวก) ไม่ถูกขายย้อนหลัง");
  }
  {
    const { room, p } = makeRoom({ sell: false }); let n = 0; const dc = room.dailyCount.bind(room); room.dailyCount = (...a: unknown[]) => { if (a[1] === "drop") n++; return dc(...a); };
    room.vipDirectLoot(p, CLAW, undefined, T()); p.autoSell = true; room.vipDirectLoot(p, CLAW, undefined, T());
    ok(n === 2, "เข้ากระเป๋า/ขาย ก็นับเควสเก็บของดรอป", n);
  }
}

group("MapRoom · เก็บของเอง: ขายอุปกรณ์ตามสีที่เลือก");
{
  const { room, p } = makeRoom(); p.sellQs = [4];
  let k = 0;
  const put = (q: number) => { const gid = `gq${++k}`; room.ground.set(gid, { id: gid, item: WPN, x: p.x, y: p.y, owner: p.id, at: Date.now(), q, roll: R(q) }); p.pickup = gid; p.pickAt = 0; const t = Date.now(); room.updatePickup(p, t); room.updatePickup(p, t + PICKUP_HIT_MS + 1); };
  put(4); ok(p.money === 100 + gearSellPrice(WPN, 0, 4)! && !p.items.length, "เก็บอุปกรณ์สีเขียว (ติ๊ก) = ขาย", p.money);
  put(0); ok(p.items.length === 1, "เก็บสีขาว (ไม่ติ๊ก) = เข้ากระเป๋า");
}

group("MapRoom · บอทออฟไลน์ขายอุปกรณ์ตามสีที่ตั้งตอนออกเกม");
{
  const run = (gs?: number[]) => {
    const { room, p, log } = makeRoom({ sell: false });
    room.gearRng = () => 0;
    p.bot = { day: 0, usedMs: 0, offAt: 0, off: null, ready: true, lastAt: Date.now(), savedAt: Date.now() };
    const now = Date.now();
    room.botSettle(p, { map: "ban-pak-ao", mobs: ["mud_crab"], leftMs: 600_000, sell: true, ...(gs ? { gs, gt: null } : {}), lootOff: [], kinds: null, minTier: 0, minQ: 0, qs: null, vip: true, spk: 5 }, now - 600_000, -1, now);
    return { p, rep: log.find((m) => m.t === "bot_report") };
  };
  const a = run(), b = run([0, 4, 1, 2, 3]);
  ok(a.p.items.length > 0, "ไม่ตั้งขายอุปกรณ์: อุปกรณ์เข้ากระเป๋า", a.p.items.length);
  ok(b.p.items.length === 0 && b.p.money > a.p.money, "ตั้งขายทุกสี: อุปกรณ์ขายเป็นเบี้ยหมด", [b.p.items.length, a.p.money, b.p.money]);
  ok(!!b.rep && !b.rep.r.items.some((x: { item: string }) => ITEMS[x.item]?.kind === "equip"), "รายงานไม่นับอุปกรณ์ที่ขายแล้ว");
  const { room: r2, p: p2 } = makeRoom(); p2.auto = true; p2.sellQs = [0]; p2.sellTypes = ["weapon"];
  p2.bot = { day: 0, usedMs: 0, offAt: 0, off: null, ready: true, lastAt: Date.now(), savedAt: Date.now() };
  r2.botSave = async () => {};
  r2.offlineRateFor = undefined;
  const now = Date.now();
  p2.autoKills = Array.from({ length: 60 }, (_, i) => ({ t: now - i * 3000, type: "mud_crab" }));
  room2Mobs(r2, p2);
  await r2.botGoOffline(p2, now);
  const off = p2.bot.off;
  ok(!!off && J(off.gs) === "[0]" && J(off.gt) === '["weapon"]', "ออกเกม: จำสี/ประเภทที่ขาย", off);
}
function room2Mobs(room: Record<string, any>, p: Record<string, any>) {
  room.mobs.set("mt1", { id: "mt1", type: "mud_crab", x: p.x + 1, y: p.y, alive: true });
}

console.info = origInfo;
group("จดหมายกระเป๋าอุปกรณ์เต็มเกินเพดาน (ตรวจบั๊ก 2026-11-15): สีต่ำสุดขายร้านอัตโนมัติ · สีสูงกว่ายังส่งจดหมาย");
{
  const { room, p, log } = makeRoom({ sell: false });
  const m0 = p.money;
  room.mailGear(p, WPN, R(0), Date.now());
  ok(p.money === m0 && p.bagMailN === 1, "ยังไม่ถึงเพดาน = ส่งจดหมาย (นับเพิ่ม)", [p.money, p.bagMailN]);
  p.bagMailN = 200; p.bagFullAt = 0;
  const gain = gearSellPrice(WPN, 0, 0)!;
  room.mailGear(p, WPN, R(0), Date.now());
  ok(gain > 0 && p.money === m0 + gain && p.bagMailN === 200 && p.asMoney === true, "ถึงเพดาน + สีธรรมดา = ขายร้าน ได้เบี้ยราคาร้าน", [p.money, m0, gain]);
  ok(log.some((m) => m.t === "notice" && String(m.text).includes("ขาย") && !String(m.text).includes("—")), "แจ้งผู้เล่น", log.filter((m) => m.t === "notice").map((m) => m.text));
  const m1 = p.money;
  room.mailGear(p, WPN, R(4), Date.now());
  ok(p.money === m1 + gearSellPrice(WPN, 0, 4)!, "สีเขียว (อันดับต่ำ) = ขายร้านด้วย");
  const m2 = p.money;
  room.mailGear(p, WPN, R(1), Date.now());
  ok(p.money === m2 && p.bagMailN === 201, "สีดีขึ้นไป = ส่งจดหมายเหมือนเดิม ไม่ขาย", [p.money, p.bagMailN]);
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);

// ผู้เล่นแจ้ง 2026-11-05 "ขายออโต้ไม่ขายหมวก": หมวกฟาง/หมวกเหล็ก (ของรุ่นเก่าที่ยังดรอปและร้านรับซื้อ) ต้องขายอัตโนมัติได้
{
  const c = { on: true, vip: true, gearQs: [0, 4, 1, 2, 3] as number[], gearTypes: null };
  for (const it of ["straw_hat", "iron_helmet"]) {
    const p = autoSellPrice(it, c, { q: 0, enhance: 0 });
    if (!(typeof p === "number" && p > 0)) { console.log("✗ ขายอัตโนมัติหมวกรุ่นเก่า", it, p); process.exitCode = 1; } else console.log("  ✓ ขายอัตโนมัติหมวกรุ่นเก่า", it, p);
  }
}
