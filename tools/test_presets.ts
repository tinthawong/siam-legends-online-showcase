// เทสต์พรีเซ็ตอุปกรณ์ + สเตตัส (ชุด 1/2 · shared/gearPreset.ts · MapRoom.presetSwitch) บน MapRoom จริง + SQLite ในหน่วยความจำ (ไม่แตะ D1 จริง)
// รัน: node tools/run_ts.mjs tools/test_presets.ts
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats, statPointsTotal, expToNext, type Stats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { parseLog } from "../shared/quests";
import { PUROI_AMULETS, puroiKindOf } from "../shared/puroiAmulets";
import { PRESET_ENABLED, parsePresets, presetSpent, presetStatsFor } from "../shared/gearPreset";
import { equipOf, loadPlayerGear, mint, type D1Like, type ItemInst } from "../server/src/gearStore";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
if (!PRESET_ENABLED) { console.log("ข้าม: PRESET_ENABLED ปิด\n\nผ่าน 0 · ไม่ผ่าน 0"); process.exit(0); }

type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null>; run(): Promise<unknown> };
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => mk(sql, v.map((x) => (x === undefined ? null : x))),
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
    run: async () => db.prepare(sql).run(...(params as never[])),
  });
  const d1 = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: S[]) => { db.exec("BEGIN"); try { for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[])); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; } },
  };
  return { db, d1: d1 as unknown as D1Like };
}

const LV = 50, CLS = "muay";
const BAG = ["wpn_muay_knuckle_t1", "wpn_muay_wrap_t1", "armor_t1", "shoes_t1", "cloak_t1"];
function makeRoom(dbEnv: unknown = {}, opt: { items?: ItemInst[]; quests?: Record<string, unknown>; st?: Stats; points?: number; uid?: string; level?: number } = {}) {
  const lv = opt.level ?? LV;
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: dbEnv, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: Record<string, any>[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
  const items: ItemInst[] = opt.items ?? [];
  if (!opt.items) { let n = 0; for (const it of BAG) mint(items, it, 1, () => `i${n++}`); }
  const st = opt.st ?? newStats(), gear = gearOf(equipOf(items), {}), der = derive(lv, st, gear);
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: opt.uid ?? "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: lv, dead: false,
    ws, der, st: { ...st }, points: opt.points ?? statPointsTotal(lv), gear, money: 0, quests: opt.quests ?? { active: {}, done: [] }, inv: new Map(), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(),
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", cls: CLS, party: null,
  };
  room.players.set(p.id, p);
  room.recalc(p);
  const errors: unknown[] = [];
  const send = async (m: unknown) => { log.length = 0; try { await room.webSocketMessage(ws, J(m)); } catch (e) { errors.push(e); } };
  const sw = async (to: number) => { p.presetAt = 0; await send({ t: "preset_switch", to }); };
  const notices = () => log.filter((m) => m.t === "notice").map((m) => String(m.text));
  return { room, p, log, send, sw, notices, errors };
}
const worn = (p: Record<string, any>) => equipOf(p.items) as Record<string, string>;
const wornIds = (p: Record<string, any>) => Object.fromEntries((p.items as ItemInst[]).filter((i) => i.slot).map((i) => [i.slot, i.id]));
const total = (p: Record<string, any>) => p.points + presetSpent(p.st);
const noDup = (p: Record<string, any>) => new Set((p.items as ItemInst[]).map((i) => i.id)).size === p.items.length;

group("ฟังก์ชันล้วน: parsePresets / presetStatsFor");
{
  ok(parsePresets(null) === null && parsePresets("x") === null, "ไม่มี/ผิดชนิด = null");
  const g = parsePresets({ cur: 1, s: [{ st: { str: 10, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }, eq: { weapon: "a", armor: "a", bogus: "z", shoes: 5 } }, { st: { str: 1 } }] });
  ok(!!g && g.cur === 1 && g.s.length === 2 && g.s[1] === null, "ชุดที่ค่าพลังผิดรูป = null (ใช้ครั้งหน้าเริ่มจากของจริง)", g);
  ok(!!g && J(g.s[0]!.eq) === J({ armor: "a" }), "ช่องที่ไม่รู้จัก/ไม่ใช่สตริง/ชิ้นซ้ำ 2 ช่อง ถูกตัดทิ้ง", g?.s[0]);
  ok(parsePresets({ cur: 7, s: [] })!.cur === 0, "cur นอกช่วง = 0");
  ok(parsePresets({ cur: 0, s: [{ st: { str: 5000, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }, eq: {} }] })!.s[0] === null, "ค่าพลังเกินเพดานเก็บ = null");
  const r1 = presetStatsFor({ ...newStats(), str: 25 }, 49);
  ok(!r1.reset && r1.points === 29, "ใช้ 20 จาก 49 = แต้มว่าง 29");
  const r2 = presetStatsFor({ ...newStats(), str: 99 }, 49);
  ok(r2.reset && r2.points === 49 && J(r2.st) === J(newStats()), "ใช้แต้มเกินที่มี = รีเซ็ตเป็น 5 คืนแต้มทั้งหมด");
  const lg = parseLog(J({ active: {}, done: [], gp: { cur: 1, s: [{ st: newStats(), eq: { weapon: "i0" } }, null] } }));
  ok(lg.gp?.cur === 1 && lg.gp.s[0]?.eq.weapon === "i0", "parseLog เก็บฟิลด์ gp (ไม่ถูก whitelist ตัดทิ้ง)", lg.gp);
}

group("สลับไป-กลับ คืนอุปกรณ์ + สเตตัสตรงเป๊ะ");
const r = makeRoom();
{
  const { p } = r;
  await r.send({ t: "stat_add", stat: "str", amount: 20 });
  await r.send({ t: "equip", item: "wpn_muay_knuckle_t1", inst: "i0" });
  await r.send({ t: "equip", item: "armor_t1", inst: "i2" });
  ok(p.st.str === 25 && p.points === statPointsTotal(LV) - 20 && worn(p).weapon === "wpn_muay_knuckle_t1" && worn(p).armor === "armor_t1", "ตั้งชุด 1: STR 25 · สนับมือ + เกราะ", [p.st, p.points, worn(p)]);
  const s1 = { st: { ...p.st }, points: p.points, eq: wornIds(p) };
  await r.sw(1);
  ok(p.quests.gp?.cur === 1 && J(wornIds(p)) === J(s1.eq) && J(p.st) === J(s1.st), "ชุด 2 ครั้งแรก = สำเนาของจริง (ไม่มีอะไรเปลี่ยน)", r.notices());
  ok(r.room.stats(p).preset === 1, "stats บอกชุดที่ใช้อยู่ (preset: 1)");
  await r.send({ t: "stat_add", stat: "dex", amount: 10 });
  await r.send({ t: "unequip", slot: "armor" });
  await r.send({ t: "equip", item: "wpn_muay_wrap_t1", inst: "i1" });
  await r.send({ t: "equip", item: "shoes_t1", inst: "i3" });
  const s2 = { st: { ...p.st }, points: p.points, eq: wornIds(p) };
  ok(s2.st.dex === 15 && s2.points === s1.points - 10 && s2.eq.weapon === "i1" && !s2.eq.armor && s2.eq.shoes === "i3", "ตั้งชุด 2: + DEX 10 · ผ้าพัน · ถอดเกราะ · ใส่รองเท้า", s2);
  const n0 = p.items.length;
  await r.sw(0);
  ok(J(p.st) === J(s1.st) && p.points === s1.points && J(wornIds(p)) === J(s1.eq), "กลับชุด 1: สเตตัส/แต้มว่าง/อุปกรณ์ตรงเป๊ะ (รองเท้าถูกถอด)", [p.st, p.points, wornIds(p), r.notices()]);
  await r.sw(1);
  ok(J(p.st) === J(s2.st) && p.points === s2.points && J(wornIds(p)) === J(s2.eq), "กลับชุด 2: ตรงเป๊ะ", [p.st, p.points, wornIds(p)]);
  ok(p.items.length === n0 && noDup(p), "จำนวนชิ้นเท่าเดิม ไม่มีชิ้นซ้ำ");
  await r.send({ t: "preset_switch", to: 0 });
  ok(p.quests.gp.cur === 1 && r.notices().some((t) => t.includes("ถี่")), "สลับถี่กว่า 3 วิ = ปฏิเสธ", r.notices());
  await r.sw(1);
  ok(r.notices().some((t) => t.includes("อยู่แล้ว")), "สลับไปชุดที่ใช้อยู่ = แจ้งเฉย ๆ");
  for (const bad of [-1, 2, 0.5, "0", null]) { p.presetAt = 0; await r.send({ t: "preset_switch", to: bad }); }
  ok(p.quests.gp.cur === 1 && r.errors.length === 0, "ค่า to ผิดรูป = ไม่ทำอะไร ไม่ล้ม");
}

group("เลเวลอัพ: แต้มว่างของทั้งสองชุดเพิ่มเท่ากัน");
{
  const { p, room } = r;
  const t0 = total(p), pts1Before = t0 - presetSpent(p.quests.gp.s[0].st);
  room.gainExp(p, expToNext(p.level), undefined, true);
  ok(p.level === LV + 1 && total(p) === t0 + 1, "เลเวลขึ้น 1 = แต้มรวม +1", [p.level, total(p)]);
  const pts2 = p.points;
  await r.sw(0);
  ok(p.points === pts1Before + 1 && total(p) === t0 + 1, "ชุดที่ไม่ได้ใช้ได้แต้มใหม่ด้วย", [p.points, pts1Before]);
  await r.sw(1);
  ok(p.points === pts2, "ชุด 2 แต้มว่างเท่าเดิมหลังสลับไปกลับ");
}

group("ชุดใช้แต้มเกินที่มี = รีเซ็ตชุดนั้น คืนแต้ม (ไม่ได้แต้มเพิ่ม)");
{
  const { p } = r;
  const t0 = total(p);
  p.quests.gp.s[0].st = { ...newStats(), str: 100, agi: 100 };   // ข้อมูลเพี้ยน (เกินแต้มที่มี)
  await r.sw(0);
  ok(J(p.st) === J(newStats()) && p.points === t0 && total(p) === t0, "ค่าพลังกลับ 5 · แต้มว่าง = แต้มรวมเดิม", [p.st, p.points, t0]);
  ok(r.notices().some((t) => t.includes("รีเซ็ต")), "แจ้งผู้เล่น", r.notices());
  await r.send({ t: "stat_add", stat: "str", amount: 20 });   // ตั้งชุด 1 ใหม่
}

group("ของที่ขาย/ไม่อยู่กับตัวแล้ว = ข้าม ไม่ซ้ำ ไม่หาย");
{
  const { p } = r;
  ok(worn(p).weapon === "wpn_muay_knuckle_t1", "ชุด 1 ถือสนับมือ");
  const sold = p.items.findIndex((i: ItemInst) => i.id === "i1"); p.items.splice(sold, 1);   // จำลองขายผ้าพัน (ชุด 2 ต้องใช้)
  const n0 = p.items.length;
  await r.sw(1);
  ok(!p.items.some((i: ItemInst) => i.id === "i1") && p.items.length === n0 && noDup(p), "ไม่มีชิ้นที่ขายไปโผล่กลับ · จำนวนชิ้นเท่าเดิม · ไม่ซ้ำ", p.items.map((i: ItemInst) => i.id));
  ok(wornIds(p).weapon === "i0" && wornIds(p).shoes === "i3" && !wornIds(p).armor, "ช่องอาวุธคงของเดิม (สนับมือ) · ช่องอื่นตามชุด", wornIds(p));
  ok(r.notices().some((t) => t.includes("ข้าม 1")), "แจ้งจำนวนชิ้นที่ข้าม", r.notices());
}

group("พระชนิดเดียวกัน 2 ช่อง: ข้ามชิ้นที่ชน ช่องนั้นคงของเดิม (ไม่ว่าง)");
{
  const byKind = new Map<string, string[]>();
  for (const d of PUROI_AMULETS) { const k = puroiKindOf(d.item)!; byKind.set(k, [...(byKind.get(k) ?? []), d.item]); }
  const ids = [...byKind.values()].find((v) => v.length >= 2)!, other = [...byKind.values()].find((v) => v !== ids)![0];
  const items: ItemInst[] = [];
  const [A] = mint(items, ids[0], 1, () => "A"), [B] = mint(items, ids[1], 1, () => "B"), [C] = mint(items, other, 1, () => "C"), [S] = mint(items, other, 1, () => "S");
  const x = makeRoom({}, { items, level: 250 });
  await x.send({ t: "equip", item: A.item, inst: "A", slot: "acc1" });
  await x.send({ t: "equip", item: S.item, inst: "S", slot: "acc2" });
  ok(wornIds(x.p).acc1 === "A" && wornIds(x.p).acc2 === "S", "ชุด 1: acc1 = พระ A · acc2 = S", wornIds(x.p));
  await x.sw(1);
  await x.send({ t: "unequip", slot: "acc1" }); await x.send({ t: "unequip", slot: "acc2" });
  await x.send({ t: "equip", item: C.item, inst: "C", slot: "acc1" });
  await x.send({ t: "equip", item: B.item, inst: "B", slot: "acc2" });
  ok(wornIds(x.p).acc1 === "C" && wornIds(x.p).acc2 === "B", "ชุด 2: acc1 = C · acc2 = พระ B (ชนิดเดียวกับ A)", wornIds(x.p));
  x.p.items.splice(x.p.items.indexOf(S), 1);   // ขาย S (ชุด 1 ต้องใช้ที่ acc2)
  await x.sw(0);
  ok(wornIds(x.p).acc1 === "C" && wornIds(x.p).acc2 === "B", "กลับชุด 1: A ชน B → ข้าม A · acc1 คง C · acc2 คง B (ไม่มีช่องว่าง)", wornIds(x.p));
  ok(x.p.items.length === 3 && noDup(x.p) && x.notices().some((t) => t.includes("ข้าม 2")), "ไม่หาย/ไม่ซ้ำ · แจ้งข้าม 2 ชิ้น (S ขายแล้ว + A ชน)", x.notices());
  const pr = x.p.items.filter((i: ItemInst) => i.slot && puroiKindOf(i.item) === puroiKindOf(A.item));
  ok(pr.length === 1, "ไม่มีพระชนิดเดียวกันสวม 2 ช่อง");
}

group("สลับไม่ได้: PK / ดวล / เทรด / ทำรายการอื่น / สลบ");
{
  const { p, room } = r;
  const cur = p.quests.gp.cur, eq = J(wornIds(p)), st = J(p.st);
  const same = () => p.quests.gp.cur === cur && J(wornIds(p)) === eq && J(p.st) === st;
  p.pkAt = Date.now();
  await r.sw(1 - cur);
  ok(same() && r.notices().some((t) => t.includes("ผู้เล่น")), "ติดล็อก PK = ปฏิเสธ", r.notices());
  p.pkAt = Date.now() - 60_000;
  room.rk = { ph: "fight" };
  await r.sw(1 - cur);
  ok(same() && r.notices().some((t) => t.includes("ดวล")), "ห้องดวลระหว่างยก = ปฏิเสธ", r.notices());
  room.rk = { ph: "count" }; await r.sw(1 - cur);
  ok(same(), "ห้องดวลช่วงนับถอยหลัง = ปฏิเสธ");
  room.rk = null;
  room.tradeEng = { inTrade: () => true };
  await r.sw(1 - cur);
  ok(same() && r.notices().some((t) => t.includes("เทรด")), "เปิดเทรดอยู่ = ปฏิเสธ", r.notices());
  room.tradeEng = null;
  p.shopBusy = "x"; await r.sw(1 - cur); p.shopBusy = null;
  ok(same() && r.notices().some((t) => t.includes("รายการอื่น")), "กำลังทำรายการร้าน = ปฏิเสธ");
  p.warping = true; await r.sw(1 - cur); p.warping = false;
  ok(same(), "กำลังวาป = ปฏิเสธ");
  p.dead = true; await r.sw(1 - cur); p.dead = false;
  ok(same(), "สลบ = ปฏิเสธ");
  await r.sw(1 - cur);
  ok(p.quests.gp.cur === 1 - cur, "พ้นทุกเงื่อนไขแล้วสลับได้");
  await r.sw(cur);
}

group("รีเซ็ตสเตตัสมีผลกับชุดที่ใช้อยู่เท่านั้น");
{
  const { p } = r;
  const cur = p.quests.gp.cur, other = 1 - cur;
  await r.sw(other); const keepSt = { ...p.st }; await r.sw(cur);
  ok(J(p.quests.gp.s[other].st) === J(keepSt), "บันทึกชุดอีกชุดไว้แล้ว");
  const t0 = total(p);
  await r.send({ t: "stat_reset" });
  ok(J(p.st) === J(newStats()) && p.points === t0, "ชุดที่ใช้อยู่ถูกรีเซ็ต", [p.st, p.points]);
  ok(J(p.quests.gp.s[other].st) === J(keepSt), "ชุดอีกชุดไม่ถูกแตะ");
  await r.sw(other);
  ok(J(p.st) === J(keepSt) && total(p) === t0, "สลับไปชุดอีกชุด = ค่าพลังเดิม แต้มรวมเท่าเดิม", [p.st, keepSt]);
}

group("ไม่เติมเลือดจากการสลับ (ชุด VIT สูง ↔ ต่ำ)");
{
  const x = makeRoom();
  const { p } = x;
  await x.sw(1);   // ชุด 2 = สำเนา (VIT 5)
  await x.sw(0);
  await x.send({ t: "stat_add", stat: "vit", amount: 40 });   // ชุด 1 VIT สูง
  const hiMax = p.maxHp;
  await x.sw(1); const loMax = p.maxHp;
  ok(loMax < hiMax, "ชุด 2 เลือดสูงสุดต่ำกว่า", [hiMax, loMax]);
  p.hp = 10;
  let peak = p.hp;
  for (const to of [0, 1, 0, 1, 0]) { await x.sw(to); peak = Math.max(peak, p.hp); ok(p.hp <= p.maxHp && p.hp >= 1, `HP อยู่ในช่วงหลังสลับไปชุด ${to + 1}`, [p.hp, p.maxHp]); }
  ok(peak === 10, "สลับไปมาหลายรอบ HP ไม่เพิ่ม (10 ตลอด)", peak);
  p.hp = hiMax; await x.sw(1);
  ok(p.hp === p.maxHp && p.maxHp === loMax, "เลือดเต็มชุดสูง → ชุดต่ำ = ตัดเหลือเลือดสูงสุดใหม่", [p.hp, p.maxHp]);
  await x.sw(0);
  ok(p.hp === loMax, "กลับชุดสูง = ไม่ได้เลือดเพิ่ม", [p.hp, loMax]);
}

group("บันทึก/โหลด: ฐาน + parseLog เก็บพรีเซ็ตไว้ครบ");
{
  const { db, d1 } = makeDb();
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, equip, money, \"class\") VALUES ('u9', 'ชื่อu9', ?, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, ?, 0, 0, '{}', 0, ?)").run(LV, statPointsTotal(LV), CLS);
  const a = makeRoom(d1, { uid: "u9" });
  await a.send({ t: "stat_add", stat: "str", amount: 15 });
  await a.send({ t: "equip", item: "wpn_muay_knuckle_t1", inst: "i0" });
  await a.sw(1);
  await a.send({ t: "unequip", slot: "weapon" });
  await a.send({ t: "equip", item: "cloak_t1", inst: "i4" });
  const s2 = { st: { ...a.p.st }, eq: wornIds(a.p) };
  await a.room.save([a.p], { full: true });
  const row = db.prepare("SELECT quests, str, stat_points FROM characters WHERE user_id = 'u9'").get() as { quests: string; str: number; stat_points: number };
  const log = parseLog(row.quests);
  ok(log.gp?.cur === 1 && log.gp.s[0]?.st.str === 20 && log.gp.s[0]?.eq.weapon === "i0", "ฐานเก็บ gp: ชุดที่ใช้อยู่ + ชุด 1 (STR 20 · สนับมือ)", log.gp);
  // เข้าเกมใหม่: ของจาก item_instances + quests ผ่าน parseLog + ค่าพลังจากคอลัมน์
  const g = await loadPlayerGear(d1, "u9", [], {});
  const st: Stats = { ...newStats(), str: row.str };
  const b = makeRoom(d1, { uid: "u9", items: g.items, quests: log as never, st, points: row.stat_points });
  ok(J(wornIds(b.p)) === J(s2.eq) && J(b.p.st) === J(s2.st), "โหลดกลับ = ชุด 2 ตามที่ออก", [wornIds(b.p), s2.eq]);
  await b.sw(0);
  ok(b.p.st.str === 20 && wornIds(b.p).weapon === "i0" && !wornIds(b.p).garment, "สลับกลับชุด 1 หลังเข้าเกมใหม่ได้ตรง", [b.p.st, wornIds(b.p)]);
  await b.sw(1);
  ok(J(wornIds(b.p)) === J(s2.eq) && J(b.p.st) === J(s2.st), "และกลับชุด 2 ได้ตรง");
}

ok(r.errors.length === 0, "ไม่มีข้อผิดพลาดระหว่างเทสต์", r.errors);
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
