// เทสต์เควสประจำวันสุ่ม "ล่าบอส → ม้วนคาถาธาตุ" (shared/dailyQuest.ts + MapRoom) · รัน: node tools/run_test_daily_quest.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, MOBS, STAT_START } from "../shared/game";
import { DAILY_BOSS_ID, DAILY_IDS, DAILY_MIN_LEVEL, DAILY_NEED, DAILY_REWARD, bossPool, counterQuest, dailyBossQuest, dailyKey, dailyKindOf, dailyPhase, dropPool, isDailyId, msToReset, parseDaily, parseDailies, rollCounters, rollDaily } from "../shared/dailyQuest";
import { emptyLog, parseLog } from "../shared/quests";
import { ELEMENTS } from "../shared/elementConfig";
import { ITEMS } from "../shared/items";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
type Msg = Record<string, any> & { t: string };

// ---- วันรีเซ็ต 05:00 ICT
group("dailyKey: เปลี่ยนทุก 05:00 น. เวลาไทย");
{
  const ict = (y: number, mo: number, d: number, h: number, mi: number) => Date.UTC(y, mo - 1, d, h - 7, mi);   // เวลาไทย → ms
  ok(dailyKey(ict(2026, 10, 11, 4, 59)) === dailyKey(ict(2026, 10, 11, 0, 0)) && dailyKey(ict(2026, 10, 11, 5, 0)) === dailyKey(ict(2026, 10, 11, 4, 59)) + 1, "04:59 กับ 05:00 คนละวัน (ตัดรอบที่ 05:00)");
  ok(dailyKey(ict(2026, 10, 11, 23, 59)) === dailyKey(ict(2026, 10, 11, 5, 0)) && dailyKey(ict(2026, 10, 12, 4, 59)) === dailyKey(ict(2026, 10, 11, 5, 0)), "05:00–04:59 วันถัดไป = วันเดียวกัน (24 ชม.)");
  const t = ict(2026, 10, 11, 20, 50);
  ok(msToReset(t) === 8 * 3600_000 + 10 * 60_000 && dailyKey(t + msToReset(t)) === dailyKey(t) + 1 && dailyKey(t + msToReset(t) - 1) === dailyKey(t), "เหลือเวลาก่อนรีเซ็ต: 20:50 → อีก 8 ชม. 10 นาที ตรง 05:00", msToReset(t));
}

group("สุ่มบอส/ธาตุ");
{
  ok(bossPool(30).includes("water_spirit") && bossPool(30).includes("river_crocodile") && !bossPool(30).includes("were_tiger"), "เลเวล 30: มีพรายน้ำ(30) พญาจระเข้(20) ตะกวด(12) · ยังไม่มีเสือสมิง(45) ที่สูงเกิน +5", bossPool(30));
  ok(bossPool(30).every((id) => MOBS[id].boss) && bossPool(30).length >= 1, "ทุกตัวในกองเป็นบอส");
  ok(bossPool(100).includes("muay_thai_giant") && !bossPool(100).includes("white_tiger_king") === true, "เลเวล 100: ไม่ออกบอสที่ยังไม่มีแมพ (พญาเสือขาวไม่มี zone)");
  const seen = new Set<string>(), els = new Set<string>();
  for (let i = 0; i < 400; i++) { const d = rollDaily(80, 1)!; seen.add(d.boss); els.add(d.el); }
  ok(els.size === ELEMENTS.length && seen.size >= 2, "สุ่มผ่านหลายครั้ง: ได้ครบทั้ง 6 ธาตุ และบอสหลายตัว (ผู้เล่นต่างกันได้ไม่เหมือนกัน)", [...els, ...seen]);
  ok(rollDaily(5, 1) === null || bossPool(5).length > 0, "เลเวลต่ำไม่มีบอสในช่วง = ไม่ออกเควส");
  ok(rollDaily(60, 7, () => 0)!.boss === bossPool(60)[0] && rollDaily(60, 7, () => 0)!.el === ELEMENTS[0], "ฉีดสุ่มได้ (เทสต์)");
}

group("parseLog / parseDaily เก็บเควสประจำวัน");
{
  const d = { day: 123, boss: "water_spirit", el: "fire", kills: 1, claimed: false };
  const l = parseLog(JSON.stringify({ active: {}, done: [], daily: d }));
  ok(JSON.stringify(l.daily) === JSON.stringify(d), "โหลดจาก D1 แล้วยังอยู่ครบ", l.daily);
  ok(parseLog(JSON.stringify({ active: {}, done: [] })).daily === undefined && parseDaily({ day: 1, boss: "nope", el: "fire" }) === undefined && parseDaily({ day: 1, boss: "water_spirit", el: "plasma" }) === undefined && parseDaily("x") === undefined, "ข้อมูลเสีย/บอสไม่มี/ธาตุแปลก = ทิ้ง");
  ok(parseDaily({ ...d, kills: 99 })!.kills === 1, "kills บีบเหลือ 0–1");
  ok(dailyPhase({ ...d, kills: 0, claimed: false } as never) === "active" && dailyPhase(d as never) === "ready" && dailyPhase({ ...d, claimed: true } as never) === "done", "สถานะ ทำอยู่/รอรับ/รับแล้ว");
  const q = dailyBossQuest(d as never);
  ok(q.id === DAILY_BOSS_ID && q.type === "kill" && q.target === "water_spirit" && q.count === 1 && q.reward.items[0].item === "yantra_fire_cb" && q.category === "daily" && !!ITEMS[q.reward.items[0].item], "เควสเสมือนสำหรับสมุดเควสต์: ล่า 1 ตัว รางวัลม้วนไฟ", q);
}

// ---- ห้องจำลอง
const T = Date.now();
function makeRoom(level = 35) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  room.spawnMobs();
  const mk = (id: string, lv: number) => {
    const log: Msg[] = [];
    const der = derive(lv, { str: STAT_START, agi: STAT_START, vit: STAT_START, int: STAT_START, dex: STAT_START, luk: STAT_START });
    const p: Record<string, any> = {
      id, kind: "player", name: id, userId: id, x: 5, y: 5, hp: 999, maxHp: 999, sp: 10, maxSp: 50, level: lv, exp: 0, dead: false, cls: null,
      ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, coat: null, st: { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }, points: 0, money: 0,
      path: [], nextStepAt: 0, nextAttackAt: 0, target: null, auto: false, quests: emptyLog(), inv: new Map(), items: [], gearV: 1, gearRemoved: new Set(), skillReady: {}, skill: null,
    };
    room.players.set(id, p);
    return { p, log };
  };
  room.stats = () => ({});
  return { room, mk };
}
const pick = (log: Msg[], t: string) => log.filter((m) => m.t === t);

group("ออกเควส: เลเวล ≥ 30 · วันละครั้ง · ข้ามวันออกใหม่");
{
  const { room, mk } = makeRoom();
  const a = mk("a", DAILY_MIN_LEVEL - 1), b = mk("b", DAILY_MIN_LEVEL);
  room.ensureDaily(a.p, T); room.ensureDaily(b.p, T);
  ok(a.p.quests.daily === undefined, "เลเวล 29 ยังไม่ได้เควส");
  ok(!!b.p.quests.daily && b.p.quests.daily.day === dailyKey(T) && b.p.quests.daily.kills === 0 && b.p.quests.daily.claimed === false && pick(b.log, "quests").length === 1, "เลเวล 30 ได้เควส + ส่ง quests ให้ client", b.p.quests.daily);
  const first = JSON.stringify(b.p.quests.daily); b.log.length = 0;
  room.ensureDaily(b.p, T + 3600_000);
  ok(JSON.stringify(b.p.quests.daily) === first && b.log.length === 0, "วันเดียวกันเรียกซ้ำ = ไม่ออกใหม่/ไม่ส่งซ้ำ", [first, JSON.stringify(b.p.quests.daily), b.log.length]);
  a.p.level = 30; room.ensureDaily(a.p, T);
  ok(!!a.p.quests.daily, "ขึ้นเลเวล 30 ระหว่างเล่น → ได้เควสในรอบตรวจถัดไป");
  b.p.quests.daily.claimed = true; b.p.quests.daily.kills = 1;
  room.ensureDaily(b.p, T + 25 * 3600_000);
  ok(b.p.quests.daily.day === dailyKey(T + 25 * 3600_000) && b.p.quests.daily.claimed === false && b.p.quests.daily.kills === 0, "ข้ามวัน: ออกเควสใหม่ (รีเซ็ตสถานะรับ/ล่า)");
  const diff = new Set<string>(); for (let i = 0; i < 80; i++) { const x = mk(`r${i}`, 90); room.ensureDaily(x.p, T); diff.add(`${x.p.quests.daily.boss}/${x.p.quests.daily.el}`); }
  ok(diff.size >= 8, "ผู้เล่น 80 คน ได้ชุดสุ่มต่างกันหลายแบบ (บอส/ธาตุ)", diff.size);
}

group("ล่าบอส → รับม้วนคาถา");
{
  const { room, mk } = makeRoom();
  const a = mk("a", 40), b = mk("b", 40), c = mk("c", 40);
  room.ensureDaily(a.p, T, true); room.ensureDaily(b.p, T, true); room.ensureDaily(c.p, T, true);
  a.p.quests.daily.boss = "water_spirit"; a.p.quests.daily.el = "water";
  b.p.quests.daily.boss = "water_spirit"; b.p.quests.daily.el = "dark";
  c.p.quests.daily.boss = "river_crocodile"; c.p.quests.daily.el = "light";
  a.log.length = 0; b.log.length = 0; c.log.length = 0;
  room.dailyBossKill([a.p, b.p, c.p], "water_spirit", T);   // ผู้ฆ่า a + b ได้แบ่ง EXP (c ไม่เกี่ยว)
  ok(a.p.quests.daily.kills === 1 && b.p.quests.daily.kills === 1 && c.p.quests.daily.kills === 0, "ล่าสำเร็จเฉพาะคนที่ได้บอสตัวนั้น (ทั้งผู้ฆ่าและผู้ได้แบ่ง EXP)");
  ok(pick(a.log, "quests").length === 1 && pick(c.log, "quests").length === 0, "แจ้ง client เฉพาะคนที่ความคืบหน้าเปลี่ยน");
  room.questClaim(c.p, DAILY_BOSS_ID, T);
  ok(pick(c.log, "quest_error")[0]?.code === "NOT_COMPLETE" && (c.p.inv.get("yantra_light_cb") ?? 0) === 0, "ยังไม่ได้ล่า = รับไม่ได้ (NOT_COMPLETE)");
  room.questClaim(a.p, DAILY_BOSS_ID, T);
  const cl = pick(a.log, "quest_claimed")[0];
  ok(a.p.inv.get("yantra_water_cb") === 1 && cl?.id === DAILY_BOSS_ID && cl.rewards.items[0].item === "yantra_water_cb" && a.p.quests.daily.claimed === true, "รับม้วนคาถาธาตุน้ำ 1 ม้วนตามที่สุ่มไว้", cl);
  room.questClaim(a.p, DAILY_BOSS_ID, T + 1);
  ok(a.p.inv.get("yantra_water_cb") === 1 && pick(a.log, "quest_error").some((e) => e.code === "ALREADY_CLAIMED"), "กดซ้ำไม่ได้ของซ้ำ (ALREADY_CLAIMED)");
  room.questClaim(b.p, DAILY_BOSS_ID, T); ok(b.p.inv.get("yantra_dark_cb") === 1 && !b.p.inv.get("yantra_water_cb"), "อีกคนได้ธาตุของตัวเอง (มืด) ไม่เหมือนกัน");
  room.dailyBossKill([a.p], "water_spirit", T + 5);
  ok(a.p.quests.daily.kills === 1 && a.p.quests.daily.claimed === true, "รับแล้วล่าบอสซ้ำ ไม่นับ/ไม่เปิดรับใหม่ในวันเดียวกัน");
  // ข้ามวัน
  room.questClaim(c.p, DAILY_BOSS_ID, T + 26 * 3600_000);
  ok(c.p.quests.daily.day === dailyKey(T + 26 * 3600_000) && c.p.quests.daily.kills === 0, "รับตอนข้ามวันแล้ว: ของเก่าหมดอายุ ได้เควสใหม่แทน");
}
group("รูปแบบที่ 2–4: ตัวนับ (เก็บของแมพยาก · ล่ามอน · ตีบวก)");
{
  const hard30 = dropPool(30), hard45 = dropPool(45), hardMax = dropPool(500);
  ok(hard30.length > 0 && hard30.every((x) => x.map === "peat") && hard30.every((x) => !MOBS[x.mob].boss && !!x.item), "เลเวล 30: แมพยาก = พรุ (มอนเฉลี่ย 36 ≥ 30) · ไม่มีบอส", hard30.map((x) => x.mob));
  ok(hard45.every((x) => x.map === "emerald-cave") && hardMax.length > 0 && hardMax.every((x) => x.map === "golden-falls"), "เลเวล 45 = ถ้ำมรกต · เลเวลสูงเกินทุกแมพ = แมพที่ยากที่สุด (ต้นไม้ทองคำ · เดิมบึงบัว/ป่าไผ่สิงห์หิน Lv250–265)");
  ok(rollCounters(60, 5, () => 0).kill!.need === DAILY_NEED.kill && rollCounters(60, 5, () => 0).enh!.need === DAILY_NEED.enh && !!rollCounters(60, 5, () => 0).drop?.item, "ออกครบ 3 ตัวนับ (ล่ามอน 50 · ตีบวก 3 · เก็บของ 10)");
  const seen = new Set<string>(); for (let i = 0; i < 300; i++) seen.add(rollCounters(50, 5)!.drop!.item);
  ok(seen.size >= 3, "ของที่ต้องเก็บสุ่มหลายชนิดในแมพยาก", [...seen]);
  const d = { drop: { day: 9, got: 4, need: 10, claimed: false, item: "mosquito_proboscis", map: "peat" }, kill: { day: 9, got: 99, need: 50, claimed: true }, enh: { day: 9, got: 1, need: 3, claimed: false }, junk: 1 };
  const pd = parseDailies(d)!;
  ok(pd.drop?.item === "mosquito_proboscis" && pd.kill?.got === 50 && pd.kill.claimed && pd.enh?.got === 1 && !("junk" in pd), "parse: คงค่า · got บีบไม่เกิน need · ทิ้งคีย์แปลก");
  ok(parseDailies({ drop: { day: 9, got: 0, need: 10, claimed: false, item: "nope" } }) === undefined && parseDailies("x") === undefined, "ของที่ไม่มีในเกม/ข้อมูลเสีย = ทิ้ง");
  ok(JSON.stringify(parseLog(JSON.stringify({ active: {}, done: [], dailies: d })).dailies) === JSON.stringify(pd), "โหลดจาก D1 ผ่าน parseLog ครบ");
  ok(isDailyId("daily_boss") && isDailyId("daily_drop") && dailyKindOf("daily_enh") === "enh" && !isDailyId("q101"), "ตัวตรวจ id เควสประจำวัน");
  const q = counterQuest("drop", pd.drop!);
  ok(q.id === "daily_drop" && q.type === "collect" && q.target === "mosquito_proboscis" && q.count === 10 && q.reward.items[0].item === "charm_luck_cb" && q.name.includes("ยากแมพ") === false, "เควสเสมือนเก็บของ: รางวัลยันต์เสริมโชค", q);
  ok(DAILY_REWARD.enh[0].item === "charm_protect_cb" && DAILY_REWARD.kill.length === 2 && Object.values(DAILY_REWARD).flat().every((r) => !!ITEMS[r.item]), "รางวัลทุกชิ้นเป็นไอเทมที่มีจริงในเกม");
  ok(Object.values(DAILY_REWARD).flat().every((r) => ITEMS[r.item].charBound) && ITEMS.yantra_fire_cb.charBound && ITEMS.yantra_fire_cb.scroll === "fire", "รางวัลรายวันผูกตัวละครทั้งหมด (ปิดช่องโหว่ปั๊มตัวละคร) · ม้วนคาถาผูกตัวละครยังใส่ธาตุได้");
}
group("ห้องจำลอง: นับ/รับรางวัลตัวนับ");
{
  const { room, mk } = makeRoom();
  const a = mk("a", 35);
  room.ensureDaily(a.p, T, true);
  const ds = a.p.quests.dailies;
  ok(!!ds?.kill && !!ds.enh && ds.kill.day === dailyKey(T), "ได้ตัวนับครบตอนเลเวล 30+");
  const lo = mk("lo", 29); room.ensureDaily(lo.p, T, true);
  ok(lo.p.quests.dailies === undefined, "เลเวล 29 ยังไม่ได้ตัวนับ");
  ds.drop = { day: dailyKey(T), got: 0, need: 10, claimed: false, item: "boar_tusk", map: "peat" };
  a.log.length = 0;
  for (let i = 0; i < 3; i++) room.dailyCount(a.p, "drop", 1, T, "boar_tusk");
  ok(ds.drop.got === 3 && a.log.filter((m) => m.t === "quests").length === 3, "เก็บของตรงชนิดนับทีละชิ้น + แจ้ง client");
  room.dailyCount(a.p, "drop", 1, T, "bat_wing"); ok(ds.drop.got === 3, "ของคนละชนิดไม่นับ");
  for (let i = 0; i < 20; i++) room.dailyCount(a.p, "drop", 1, T, "boar_tusk");
  ok(ds.drop.got === 10 && a.log.some((m) => m.t === "notice" && /สำเร็จ/.test(m.text)), "ครบ 10 แล้วหยุดนับ + ข้อความสำเร็จ");
  room.questClaim(a.p, DAILY_IDS.kill, T);
  ok(a.log.some((m) => m.t === "quest_error" && m.code === "NOT_COMPLETE") && !a.p.inv.get("potion_red_big_cb"), "ล่ามอนยังไม่ครบ = รับไม่ได้");
  room.questClaim(a.p, DAILY_IDS.drop, T);
  ok(a.p.inv.get("charm_luck_cb") === 1 && ds.drop.claimed === true && a.log.some((m) => m.t === "quest_claimed" && m.id === "daily_drop"), "รับยันต์เสริมโชค 1 ม้วน");
  room.questClaim(a.p, DAILY_IDS.drop, T + 1);
  ok(a.p.inv.get("charm_luck_cb") === 1 && a.log.some((m) => m.t === "quest_error" && m.code === "ALREADY_CLAIMED"), "กดซ้ำไม่ได้ซ้ำ");
  for (let i = 0; i < 60; i++) room.dailyCount(a.p, "kill", 1, T);
  ok(ds.kill.got === 50, "ล่ามอนครบ 50 (เกินไม่นับ)");
  room.questClaim(a.p, DAILY_IDS.kill, T);
  ok(a.p.inv.get("potion_red_big_cb") === 3 && a.p.inv.get("potion_sky_big_cb") === 3, "รับยาแดงใหญ่ ×3 + ยาฟ้าใหญ่ ×3");
  for (let i = 0; i < 5; i++) room.dailyCount(a.p, "enh", 1, T);
  ok(ds.enh.got === 3, "ตีบวก 3 ครั้งครบ");
  room.questClaim(a.p, DAILY_IDS.enh, T);
  ok(a.p.inv.get("charm_protect_cb") === 1, "รับยันต์กันลดระดับ 1 ม้วน");
  // ข้ามวัน
  room.ensureDaily(a.p, T + 25 * 3600_000, true);
  const d2 = a.p.quests.dailies;
  ok(d2.kill.day === dailyKey(T + 25 * 3600_000) && d2.kill.got === 0 && d2.kill.claimed === false && d2.enh.got === 0, "ข้ามวัน (05:00): ตัวนับรีเซ็ตทั้งชุด");
  room.questClaim(a.p, DAILY_IDS.kill, T);   // รับด้วยเวลาเก่าของเมื่อวาน
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
