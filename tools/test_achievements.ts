// เทสต์ความสำเร็จ + ฉายา (สเปกผู้ใช้ 2026-11-01 · shared/achievements.ts · server/src/achievements.ts)
// รัน: node tools/run_ts.mjs tools/test_achievements.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { MOBS, derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { PLAYER_MOVE_MS } from "../shared/constants";
import { parseLog } from "../shared/quests";
import { ACH_BY_ID, ACH_DEFS, ACH_HIDDEN, ACH_VISIBLE, BOSS_CARD_IDS, CARD_EQ_SLOTS, achEvaluate, emptyAch, parseAch, thaiShortDate, titleOf } from "../shared/achievements";
import { CBT_END_MS } from "../server/src/achievements";
import { CARDS } from "../shared/cardConfig";
import { LEARNABLE } from "../shared/skillData";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const group = (n: string) => console.log("•", n);
const last = (log: any[], t: string) => [...log].reverse().find((m) => m.t === t);

/** ห้องจำลอง · db(sql) = ผลของ first() ตาม SQL (ไม่ใส่ = null) */
function mk(opts: { db?: (sql: string, args: unknown[]) => unknown; id?: string; userId?: string; name?: string } = {}) {
  const mkSt = (sql: string, args: unknown[] = []): any => ({ bind: (...a: unknown[]) => mkSt(sql, a), first: async () => opts.db?.(sql, args) ?? null, all: async () => ({ results: [] }), run: async () => ({}) });
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: (s: string) => mkSt(s), batch: async () => [] } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const all: any[] = [];
  const bc = room.broadcast.bind(room); room.broadcast = (m: any, ex?: string) => { all.push(m); return bc(m, ex); };
  const add = (id: string, userId: string, name: string) => {
    const log: any[] = [];
    const st = newStats(), der = derive(5, st, NO_GEAR);
    const p: Record<string, any> = { id, kind: "player", name, userId, x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 5, dead: false, ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, st: { ...st }, points: 0, gear: NO_GEAR, money: 1000, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", moveMs: PLAYER_MOVE_MS, nextAttackAt: 0, cls: null, autoSkip: new Set() };
    room.players.set(id, p);
    return { p, log, send: (m: any) => room.handleMessage(p.ws, JSON.stringify(m)) };
  };
  const me = add(opts.id ?? "p1", opts.userId ?? "00000000-0000-0000-0000-00000000aaaa", opts.name ?? "ทดสอบ");
  room.playerOf = (ws: any) => [...room.players.values()].find((x: any) => x.ws === ws);
  return { room, all, add, ...me };
}
const flush = () => new Promise((r) => setTimeout(r, 5));

group("ข้อมูล: 93 รายการ · ซ่อนระบบที่ยังไม่มี");
{
  ok(ACH_DEFS.length === 93 + 13 + 5 + 3 + 1 + 3, "ครบ 93 รายการ + ฉายาดันเจี้ยน 13 + ฉายาจุติ 5 + ฉายาลอยกระทง 3 + ฉายา Siam Pass 1 + ฉายาศึกชิงเมือง 3", ACH_DEFS.length);
  ok(ACH_VISIBLE.every((a) => a.metric && !a.hidden) && ACH_DEFS.filter((a) => a.hidden).every((a) => ACH_HIDDEN[a.id]), "ทุกรายการที่แสดงมีตัววัด · ที่ซ่อนมีเหตุผล");
  ok(ACH_VISIBLE.length + Object.keys(ACH_HIDDEN).length === 93 + 13 + 5 + 3 + 1 + 3, "แสดง + ซ่อน = 93 + ฉายาดันเจี้ยน 13 + ฉายาจุติ 5 + ฉายาลอยกระทง 3 + ฉายา Siam Pass 1 + ฉายาศึกชิงเมือง 3", ACH_VISIBLE.length);
  for (const id of [18, 21, 37, 38, 46, 47, 48, 49, 50, 51, 52, 53, 54, 57, 58, 61, 63, 64, 65, 66, 67, 69, 70, 71, 72, 73, 80, 81, 87]) ok(ACH_BY_ID.get(id)!.hidden, `ซ่อน #${id} ${ACH_BY_ID.get(id)!.name}`);
  ok(!ACH_BY_ID.get(0)!.hidden && ACH_BY_ID.get(0)!.rarity === 4 && ACH_BY_ID.get(0)!.title === "ผู้บุกเบิกแห่งสยาม", "CBT แสดง · ระดับจำกัด");
  ok(ACH_BY_ID.get(59)!.goal === CARD_EQ_SLOTS.length && ACH_BY_ID.get(60)!.goal === BOSS_CARD_IDS.length && BOSS_CARD_IDS.length > 0, "เป้าใส่การ์ดครบ/การ์ดบอสครบ = ของจริงในเกม", [ACH_BY_ID.get(59)!.goal, ACH_BY_ID.get(60)!.goal]);
  ok(ACH_BY_ID.get(57)!.hidden && CARDS.filter((c) => !c.tier.startsWith("g")).length >= 100, "#57 ยังซ่อน (การ์ดมอน/บอสครบ 100 ชนิดแล้วตั้งแต่สมุดสวรรค์ · รอเจ้าของเกมเปิด)", CARDS.length);
  ok(MOBS.were_tiger?.name === "เสือสมิง" && !Object.values(MOBS).some((m) => m.name.startsWith("นาคน้ำ")), "เสือสมิง = were_tiger · ไม่มีนาคน้ำ");
  const s = emptyAch(); for (const k of ["kill", "lv", "money", "tower", "enh_w"] as const) s.m[k] = 1e12;
  const fresh = achEvaluate(s, Date.now());
  ok(fresh.length > 0 && fresh.every((id) => !ACH_BY_ID.get(id)!.hidden) && !fresh.includes(37) && !fresh.includes(38), "ค่ามหาศาล: ปลดเฉพาะรายการที่แสดง (ไม่ปลด +22/+25 ที่ซ่อน)");
  ok(titleOf(18) === null && titleOf(1)?.text === "นักเดินทางหน้าใหม่", "titleOf: ซ่อน = null");
  ok(/^\d{1,2} [ก-ฮ.]+ \d{2}$/.test(thaiShortDate(Date.UTC(2026, 9, 15, 5) / 1000)) && thaiShortDate(Date.UTC(2026, 9, 15, 5) / 1000).endsWith(" 69"), "วันที่ไทย 2569 → 69", thaiShortDate(Date.UTC(2026, 9, 15, 5) / 1000));
}

group("ถึงค่า (reach): เลเวล/เบี้ย เก็บค่าสูงสุด + ปลดพร้อมวันที่");
await (async () => {
  const u = mk();
  u.p.level = 12; u.p.money = 2_000_000;
  const t0 = Math.floor(Date.now() / 1000);
  u.room.achs.welcome(u.p);
  const a = u.p.quests.ach;
  ok(a.m.lv === 12 && a.m.money === 2_000_000, "เข้าเกม: อ่านเลเวล/เบี้ยปัจจุบัน (ผู้เล่นเก่าได้ทันที)", a.m);
  ok(a.u["1"] >= t0 && a.u["88"] >= t0 && !a.u["2"] && !a.u["90"], "ปลด Lv10 + เศรษฐีน้อย พร้อมเวลา · Lv20/คหบดียังไม่ปลด", a.u);
  const st = last(u.log, "ach_state");
  ok(st && st.fresh?.includes(1) && st.fresh?.includes(88) && st.s.u["1"], "ส่ง ach_state + fresh (แจ้งเตือน/จุดแดง)");
  u.p.money = 10; u.p.level = 3;
  u.room.achs.poll(u.p, Date.now() + 10_000);
  ok(a.m.money === 2_000_000 && a.m.lv === 12, "ค่าลดลง: ยังเก็บค่าสูงสุดเดิม");
  u.p.level = 25; u.room.achs.poll(u.p, Date.now() + 20_000);
  ok(a.m.lv === 25 && a.u["2"] && !a.u["3"], "เลเวลขึ้น: poll ปลด Lv20");
})();

group("นับจากเหตุการณ์: ล้มมอน (killMob จริง) · เสือสมิง · ตีบวก · PvP · ดันเจี้ยน · บอสโลก");
await (async () => {
  const u = mk();
  u.room.achs.welcome(u.p);
  u.room.spawnMobs();
  const m0: any = [...u.room.mobs.values()].find((m: any) => !MOBS[m.type].boss && !MOBS[m.type].dummy);
  u.p.level = MOBS[m0.type].level;
  for (let i = 0; i < 3; i++) { m0.alive = true; m0.hp = 1; u.room.killMob(m0, u.p, Date.now()); }
  ok(u.p.quests.ach.m.kill === 3, "killMob 3 ครั้ง = ล้มมอน 3", u.p.quests.ach.m);
  u.p.quests.ach.m.kill = 99; m0.alive = true; u.room.killMob(m0, u.p, Date.now());
  ok(u.p.quests.ach.u["9"], "ครบ 100 = ปลด มือใหม่หัดล่า");
  const o = u.add("p2", "00000000-0000-0000-0000-00000000bbbb", "เพื่อน");
  u.room.achs.kill([u.p], [o.p], "were_tiger");
  ok(u.p.quests.ach.m.k_were_tiger === 1 && o.p.quests.ach.m.k_were_tiger === 1 && !o.p.quests.ach.m.kill, "เสือสมิง: ผู้ได้แบ่ง + ผู้ร่วมตีนับ · ผู้ร่วมตีไม่นับล้มมอนทั่วไป");

  // ตีบวก: แตก 10 ครั้ง · สำเร็จติดกัน 10 ครั้งไม่ใช้ยันต์ (ใช้ยันต์ = ตัดสตรีค)
  for (let i = 0; i < 10; i++) u.room.achs.enhance(u.p, false, false);
  ok(u.p.quests.ach.m.enh_fail === 10 && u.p.quests.ach.u["41"], "แตก 10 = ใจไม่สลาย");
  for (let i = 0; i < 9; i++) u.room.achs.enhance(u.p, true, false);
  u.room.achs.enhance(u.p, true, true);
  ok(!u.p.quests.ach.u["43"] && !u.p.quests.ach.es && u.p.quests.ach.m.enh_streak === 9, "สำเร็จ 9 + ใช้ยันต์ = สตรีคขาด");
  for (let i = 0; i < 10; i++) u.room.achs.enhance(u.p, true, false);
  ok(u.p.quests.ach.u["43"] && u.p.quests.ach.m.enh_streak === 10, "สำเร็จติดกัน 10 ไม่ใช้ยันต์ = โชคฟ้าประทาน");
  u.room.achs.redUp(u.p);
  ok(u.p.quests.ach.u["44"], "เลื่อนเป็นแดง = ปลด");
  for (const el of ["fire", "water", "wind", "earth", "light", "dark", "fire"]) u.room.achs.element(u.p, el);
  ok(u.p.quests.ach.m.elems === 6 && u.p.quests.ach.u["45"], "ใส่ธาตุครบ 6 (ซ้ำไม่นับ)");

  // PvP: ชนะ + สตรีค · ถูกล้ม = ตัดสตรีค
  for (let i = 0; i < 9; i++) u.room.achs.pvpKill(u.p, o.p);
  u.room.achs.pvpKill(o.p, u.p);
  for (let i = 0; i < 9; i++) u.room.achs.pvpKill(u.p, o.p);
  ok(u.p.quests.ach.m.pvp_win === 18 && u.p.quests.ach.u["75"] && !u.p.quests.ach.u["78"] && u.p.quests.ach.m.pvp_streak === 9, "ชนะ 18 (ปลด 10) · ถูกล้มกลางทาง = สตรีคไม่ถึง 10", u.p.quests.ach.m);
  u.room.achs.pvpKill(u.p, o.p);
  ok(u.p.quests.ach.u["78"], "ชนะติดกัน 10 = ล่าต่อเนื่อง");

  // ดันเจี้ยน
  const t = Date.now();
  u.room.achs.dungeonWin([u.p, o.p], "mirror", "normal", t - 4 * 60_000, false, t);
  ok(u.p.quests.ach.u["20"] && u.p.quests.ach.u["29"] && !u.p.quests.ach.u["30"], "ถ้ำกระจกปกติภายใน 4 นาที = ทะลุกระจก + สปีดรัน (ไม่ใช่ระดับยาก)");
  u.room.achs.died(o.p, t - 60_000);
  u.room.achs.dungeonWin([u.p, o.p], "tiger", "hard", t - 10 * 60_000, false, t);
  ok(u.p.quests.ach.u["19"] && u.p.quests.ach.u["30"] && !o.p.quests.ach.u["30"] && !u.p.quests.ach.u["28"], "พยัคฆ์ยาก: ชนะ · ไม่สลบ = ไร้รอยแผล (คนที่สลบในรอบไม่ได้) · ไม่ใช่เดี่ยว");
  u.room.achs.dungeonWin([u.p], "tiger", "easy", t, true, t);
  ok(u.p.quests.ach.u["28"], "พยัคฆ์คนเดียว = หมาป่าเดียวดาย");
  u.room.achs.worldBoss(u.p, 1, true); u.room.achs.worldBoss(o.p, 2, false);
  ok(u.p.quests.ach.u["22"] && u.p.quests.ach.u["25"] && !o.p.quests.ach.m.wb_win, "บอสโลก: ผ่านเกณฑ์ = ร่วมรบ · อันดับ 1 = ผู้ทำลายล้าง · ไม่ผ่านเกณฑ์ไม่นับ");
})();

group("ถึงค่าจากของ: ตีบวกอาวุธ/ชุดเกราะ · การ์ด · อาชีพ · สกิล");
await (async () => {
  const { EQUIP } = await import("../shared/equipment");
  const pick = (slot: string) => Object.keys(EQUIP).find((k) => EQUIP[k].slot === slot)!;
  const u = mk();
  u.p.items = [
    { id: "a", item: pick("weapon"), enhance: 12, slot: null, element: "fire" },
    { id: "b", item: pick("head_top"), enhance: 11, slot: "head_top" }, { id: "c", item: pick("armor"), enhance: 10, slot: "armor" },
    { id: "d", item: pick("garment"), enhance: 15, slot: "garment" },
  ];
  u.room.achs.welcome(u.p);
  ok(u.p.quests.ach.m.enh_w === 12 && u.p.quests.ach.u["33"] && !u.p.quests.ach.u["34"], "อาวุธ +12 ในกระเป๋า = ช่างใหญ่");
  ok(!u.p.quests.ach.m.enh_set, "ชุดเกราะไม่ครบ 4 ช่อง = 0");
  u.p.items.push({ id: "e", item: pick("shoes"), enhance: 10, slot: "shoes", cards: [CARDS.find((c) => c.slot === "shoes")!.id] });
  u.room.achs.poll(u.p, Date.now() + 60_000);
  ok(u.p.quests.ach.m.enh_set === 10 && u.p.quests.ach.u["39"], "ครบชุด ต่ำสุด +10 = เกราะเหล็ก");
  ok(u.p.quests.ach.m.card_eq === 1 && u.p.quests.ach.el?.includes("fire"), "การ์ดที่ใส่ในช่องที่ถูก = 1 · ธาตุอาวุธที่ถืออยู่นับ");
  u.p.quests.cardSeen = CARDS.slice(0, 12).map((c) => c.id).concat(BOSS_CARD_IDS);
  u.p.cls = "muay";
  const d = LEARNABLE.find((x) => x.class === "muay" && x.maxLevel > 0)!;
  u.p.skl = { levels: { [d.id]: d.maxLevel } };
  u.room.achs.poll(u.p, Date.now() + 120_000);
  ok(u.p.quests.ach.u["55"] && u.p.quests.ach.u["60"] && u.p.quests.ach.u["62"] && u.p.quests.ach.u["68"], "การ์ด 10+ · การ์ดบอสครบ · มีอาชีพ · สกิลเต็ม", u.p.quests.ach.m);
})();

group("ใส่/ถอดฉายา: ใส่ของที่ยังไม่ปลดไม่ได้ · broadcast ให้ทุกคน · EntityState.ttl");
await (async () => {
  const u = mk();
  const o = u.add("p2", "00000000-0000-0000-0000-00000000bbbb", "คนอื่น");
  u.p.level = 10; u.room.achs.welcome(u.p);
  await u.send({ t: "ach_equip", id: 7 });
  ok(u.p.quests.ach.eq === undefined && /ยังไม่ได้ปลด/.test(last(u.log, "notice")?.text ?? "") && !u.all.some((m) => m.t === "title"), "ยังไม่ปลด: ใส่ไม่ได้ ไม่ broadcast");
  await new Promise((r) => setTimeout(r, 320));
  await u.send({ t: "ach_equip", id: 18 });
  ok(u.p.quests.ach.eq === undefined, "รายการที่ซ่อน: ใส่ไม่ได้");
  await new Promise((r) => setTimeout(r, 320));
  await u.send({ t: "ach_equip", id: 1 });
  ok(u.p.quests.ach.eq === 1 && last(u.log, "ach_state")?.s.eq === 1, "ใส่ฉายาที่ปลดแล้ว");
  ok(u.all.some((m) => m.t === "title" && m.id === "p1" && m.title === 1) && o.log.some((m) => m.t === "title" && m.id === "p1" && m.title === 1), "broadcast title → ผู้เล่นคนอื่นได้รับทันที");
  ok(u.room.view(u.p).ttl === 1 && u.room.view(o.p).ttl === undefined, "EntityState.ttl (คนเพิ่งเข้าแมพเห็น) · ไม่ใส่ = ไม่ส่ง");
  ok(u.room.snapshot().find((e: any) => e.id === "p1")?.ttl === 1, "snapshot (welcome) มี ttl");
  await new Promise((r) => setTimeout(r, 320));
  await u.send({ t: "ach_equip", id: null });
  ok(u.p.quests.ach.eq === undefined && u.all.some((m) => m.t === "title" && m.id === "p1" && m.title === null) && u.room.view(u.p).ttl === undefined, "ถอดฉายา: broadcast null");
  await u.send({ t: "ach_open" });
  ok(last(u.log, "ach_state")?.s.eq === null, "ach_open ส่งสถานะ");
})();

group("บันทึก: JSON round-trip ผ่าน parseLog");
{
  const u = mk();
  u.p.level = 30; u.room.achs.welcome(u.p);
  u.room.achs.enhance(u.p, true, false); u.room.achs.element(u.p, "wind");
  u.p.quests.ach.eq = 3;
  const back = parseLog(JSON.parse(JSON.stringify(u.p.quests)));
  const canon = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));
  ok(canon(back.ach) === canon(u.p.quests.ach), "quests.ach เหมือนเดิมหลังบันทึก/โหลด", [back.ach, u.p.quests.ach]);
  const bad = parseAch({ m: { kill: -5, nope: 3, lv: "x", money: 7 }, u: { "1": 100, "999": 5, "2": -1 }, eq: 2, el: ["fire", 3, "<b>"], es: 2 });
  ok(JSON.stringify(bad) === JSON.stringify({ m: { money: 7 }, u: { "1": 100 }, es: 2, el: ["fire"] }) || (bad!.m.money === 7 && !bad!.m.kill && !("nope" in bad!.m) && Object.keys(bad!.u).join() === "1" && bad!.eq === undefined && bad!.el?.join() === "fire"), "ค่าเสียถูกทิ้ง · ใส่ฉายาที่ยังไม่ปลดไม่ได้", bad);
  ok(parseAch(null) === undefined && parseLog({ active: {}, done: [] }).ach === undefined, "ไม่มีข้อมูล = ไม่มีฟิลด์");
}

group("ฉายา CBT: แจกฝั่ง server");
await (async () => {
  const a = mk({ db: (sql) => (/FROM cbt_players/.test(sql) ? { x: 1 } : null) });
  a.room.achs.welcome(a.p); await flush();
  ok(a.p.quests.ach.u["0"] > 0 && last(a.log, "ach_state")?.fresh?.includes(0), "บัญชีอยู่ใน cbt_players = ได้ฉายา + แจ้งเตือน");
  const b = mk({ db: (sql) => (/FROM characters/.test(sql) ? { created_at: CBT_END_MS - 86_400_000 } : null) });
  b.room.achs.welcome(b.p); await flush();
  ok(b.p.quests.ach.u["0"] > 0, "ตัวละครสร้างก่อนปิด CBT = ได้ (ฐานยังไม่ถูกล้าง)");
  const c = mk({ db: (sql) => (/FROM characters/.test(sql) ? { created_at: CBT_END_MS + 1000 } : null) });
  c.room.achs.welcome(c.p); await flush();
  ok(!c.p.quests.ach.u["0"], "สร้างหลังปิด CBT + ไม่อยู่ในรายชื่อ = ไม่ได้");
  const e = mk();
  e.p.quests.ach = { m: { kill: 5 }, u: {} };
  e.room.achs.add(e.p, "cbt" as never, 5);
  ok(!e.p.quests.ach.u["0"], "CBT ไม่ได้มาจาก progress (ไม่มีตัวนับ)" );
})();

group("ตัววัดจากฐาน: เพื่อน / ขายในตลาด / ทองที่ใช้");
await (async () => {
  const u = mk({ db: (sql) => (/friendships/.test(sql) ? { c: 10 } : /market_sales/.test(sql) ? { c: 1000 } : /mall_log/.test(sql) ? { g: 12_000 } : /created_at FROM characters/.test(sql) ? { created_at: CBT_END_MS + 5 } : null) });
  u.room.achs.welcome(u.p); await flush();
  ok(u.p.quests.ach.u["82"] && u.p.quests.ach.u["91"] && u.p.quests.ach.u["92"], "เพื่อน 10 · ขาย 1,000 · ทอง 12,000 = ปลด", u.p.quests.ach.m);
})();

console.log(`\nผล: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
