// เทสต์สมุดเควสต์ใหม่ (ต้นแบบ siam_quest_book.html 2026-10-19): ชาเลนจ์รายวัน (แต้ม/หีบ) · เควสประจำวันใหม่ ใช้สกิล/หลอม · ข้ามเควส · ตอนของเควสหลัก
// รัน: node tools/run_ts.mjs tools/test_daily_challenge.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, STAT_START } from "../shared/game";
import { DAILY_BONUS, DAILY_CHESTS, DAILY_IDS, DAILY_NEED, checkChest, chestsGot, counterQuest, dailyKey, dailyPoints, parseDailyChest, rollCounters } from "../shared/dailyQuest";
import { QUESTS, emptyLog, parseLog } from "../shared/quests";
import { QUEST_CHAPTERS, chapterOf, chapterUnlocked } from "../shared/questChapters";
import { ITEMS } from "../shared/items";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
type Msg = Record<string, any> & { t: string };
const T = Date.now(), D = dailyKey(T);

group("เควสประจำวันใหม่: ใช้สกิล 50 ครั้ง · หลอม 1 ครั้ง");
{
  const c = rollCounters(40, D);
  ok(c.skill?.need === 50 && c.forge?.need === 1 && DAILY_NEED.skill === 50 && DAILY_NEED.forge === 1, "สุ่มชุดวันนี้มีใช้สกิล 50 + หลอม 1", c);
  const qs = counterQuest("skill", c.skill!), qf = counterQuest("forge", c.forge!);
  ok(qs.id === DAILY_IDS.skill && qs.reward.exp === 120 && qs.reward.money === 150 && qs.category === "daily", "ใช้สกิล: EXP 120 + เบี้ย 150 (ตามต้นแบบ)", qs.reward);
  ok(qf.id === DAILY_IDS.forge && qf.reward.exp === 150 && qf.reward.gold === 2, "หลอม: EXP 150 + ทอง 2 (ตามต้นแบบ)", qf.reward);
  const l = parseLog(JSON.stringify({ active: {}, done: [], dailies: c }));
  ok(l.dailies?.skill?.need === 50 && l.dailies?.forge?.need === 1, "โหลดจาก D1 แล้วยังอยู่ครบ");
}

group("แต้มชาเลนจ์: เควสประจำวันที่รับรางวัลแล้ว × 20 ไม่เกิน 100");
{
  const c = rollCounters(40, D);
  const log = { dailies: c } as Parameters<typeof dailyPoints>[0];
  ok(dailyPoints(log, D) === 0, "ยังไม่รับ = 0");
  c.kill!.claimed = true; c.enh!.claimed = true;
  ok(dailyPoints(log, D) === 40, "รับ 2 ใบ = 40");
  c.skill!.claimed = true; c.forge!.claimed = true; if (c.drop) c.drop.claimed = true;
  const withBoss = { ...log, daily: { day: D, boss: "water_spirit", el: "fire", kills: 1, claimed: true } } as never;
  ok(dailyPoints(withBoss, D) === 100, "รับครบ 6 ใบ = ตัดที่ 100");
  ok(dailyPoints(log, D + 1) === 0, "ของเมื่อวานไม่นับวันนี้");
  ok(DAILY_CHESTS.map((x) => x.p).join() === "20,40,60,80,100", "หีบ 5 ขั้น 20/40/60/80/100");
  ok(DAILY_CHESTS.map((x) => `${x.item}x${x.count}`).join() === "exp_ticket_1h_cbx1,drop_ticket_1h_cbx1,exp_ticket_1h_cbx1,drop_ticket_1h_cbx1,exp_ticket_1h_cbx1" && DAILY_CHESTS.every((x) => !x.money && !x.exp && !x.gold && ITEMS[x.item!]?.charBound), "รางวัลหีบ (ผู้ใช้สั่ง 2026-10-21): สลับบัตร x2 EXP / x2 ดรอป 1 ชม. ผูกตัวละคร");
  ok(DAILY_CHESTS.every((x) => !x.item || ITEMS[x.item]), "ไอเทมในหีบมีอยู่จริง");
  ok(checkChest({ dailies: c }, 30, D) === "BAD_CHEST" && checkChest({ dailies: c, dchest: { day: D, got: [20] } }, 20, D) === "ALREADY" && checkChest({ dailies: c, dchest: { day: D - 1, got: [20] } }, 20, D) !== "ALREADY", "ขั้นที่ไม่มี/รับแล้ววันนี้/ของเมื่อวานไม่นับ");
  ok(JSON.stringify(parseDailyChest({ day: D, got: [20, 20, 33, "40"] })) === JSON.stringify({ day: D, got: [20, 40] }) && parseDailyChest({ day: 0 }) === undefined && chestsGot(undefined, D).length === 0, "parseDailyChest กรองค่าแปลก");
}

// ---- ห้องจำลอง (แบบเดียวกับ test_daily_quest.ts)
function makeRoom() {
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

group("ห้องจำลอง: ชุดวันนี้ที่ออกก่อนอัปเดต ได้เควสใหม่เพิ่มโดยไม่สุ่มของเดิม");
{
  const { room, mk } = makeRoom();
  const a = mk("a", 40);
  const old = rollCounters(40, D); delete old.skill; delete old.forge; old.kill!.got = 17;
  a.p.quests.dailies = old;
  room.ensureDaily(a.p, T, true);
  ok(a.p.quests.dailies.kill.got === 17 && a.p.quests.dailies.skill?.day === D && a.p.quests.dailies.forge?.day === D, "เติม skill/forge · ล่ามอนยังนับ 17 เท่าเดิม", a.p.quests.dailies);
}

group("ห้องจำลอง: นับใช้สกิล/หลอม → รับรางวัล → แต้ม → หีบ");
{
  const { room, mk } = makeRoom();
  const a = mk("a", 40);
  room.ensureDaily(a.p, T, true);
  const ds = a.p.quests.dailies;
  for (let i = 0; i < 60; i++) room.dailyCount(a.p, "skill", 1, T);
  ok(ds.skill.got === 50, "ใช้สกิลครบ 50 (เกินไม่นับ)");
  room.dailyCount(a.p, "forge", 1, T);
  ok(ds.forge.got === 1, "หลอม 1 ครั้งครบ");
  a.log.length = 0;
  room.questClaim(a.p, DAILY_IDS.skill, T);
  ok(ds.skill.claimed && a.p.money === DAILY_BONUS.skill.money && a.p.exp + a.p.level > 40 && a.log.some((m) => m.t === "quest_claimed" && m.id === "daily_skill" && m.rewards.money === 150), "รับรางวัลใช้สกิล: ได้เบี้ย 150 + EXP", a.log.filter((m) => m.t === "quest_claimed"));
  ok(a.log.some((m) => m.t === "notice" && /ชาเลนจ์รายวัน 20\/100/.test(m.text)), "แจ้งแต้มชาเลนจ์ 20/100");
  room.questClaim(a.p, DAILY_IDS.forge, T + 1000);
  ok(ds.forge.claimed && dailyPoints(a.p.quests, D) === 40, "รับรางวัลหลอม → 40 แต้ม (ทองบันทึกผ่าน D1)");
  a.log.length = 0;
  room.dailyChest(a.p, 20, T + 2000);
  ok(a.p.inv.get("exp_ticket_1h_cb") === 1 && chestsGot(a.p.quests.dchest, D).includes(20) && a.log.some((m) => m.t === "quests"), "หีบ 20: บัตร x2 EXP 1 ใบ");
  room.dailyChest(a.p, 20, T + 3000);
  ok(a.p.inv.get("exp_ticket_1h_cb") === 1 && a.log.some((m) => m.t === "notice" && /รับหีบขั้นนี้แล้ว/.test(m.text)), "กดหีบ 20 ซ้ำไม่ได้ซ้ำ");
  room.dailyChest(a.p, 40, T + 4000);
  ok(a.p.inv.get("drop_ticket_1h_cb") === 1 && chestsGot(a.p.quests.dchest, D).join() === "20,40", "หีบ 40: บัตร x2 ดรอป 1 ใบ");
  room.dailyChest(a.p, 60, T + 5000);
  ok(a.p.inv.get("exp_ticket_1h_cb") === 1 && a.log.some((m) => m.t === "notice" && /ต้องมี 60 แต้ม/.test(m.text)), "แต้มไม่ถึง 60 = รับไม่ได้");
  ds.kill.got = 50; room.questClaim(a.p, DAILY_IDS.kill, T + 6000);
  room.dailyChest(a.p, 60, T + 7000);
  ok(a.p.inv.get("exp_ticket_1h_cb") === 2, "ครบ 60 แต้ม: หีบ 60 ได้บัตร x2 EXP อีกใบ", a.p.inv.get("exp_ticket_1h_cb"));
  // ข้ามวัน: หีบรีเซ็ต
  const T2 = T + 25 * 3600_000;
  ok(checkChest(a.p.quests, 20, dailyKey(T2)) === "NOT_ENOUGH", "ข้ามวัน: แต้มเป็น 0 หีบรับใหม่ได้เมื่อทำใหม่");
}

group("ข้ามเควส: เฉพาะเควสที่ตั้ง skippable · ไม่ได้รางวัล");
{
  const { room, mk } = makeRoom();
  const a = mk("a", 5);
  const q = QUESTS.q101, was = q.skippable;
  q.skippable = false;
  room.questSkip(a.p, "q101", T);
  ok(!a.p.quests.done.includes("q101"), "ไม่ได้ตั้ง skippable = ข้ามไม่ได้");
  q.skippable = true;
  a.p.quests.active.q101 = 2;
  room.questSkip(a.p, "q101", T + 1000);
  ok(a.p.quests.done.includes("q101") && !("q101" in a.p.quests.active) && a.p.money === 0 && a.p.exp === 0, "ข้ามแล้ว = จบเควส ไม่ได้ EXP/เบี้ย");
  q.skippable = was;
}

group("ตอนของเควสหลัก: 1 แมพ = 1 ตอน · ปลดล็อกที่เลเวลเริ่มต้นของแมพ");
{
  ok(QUEST_CHAPTERS.length === 13 && QUEST_CHAPTERS[0].map === "ban-pak-ao" && QUEST_CHAPTERS[0].lo === 1 && QUEST_CHAPTERS[2].lo === 20 && QUEST_CHAPTERS[12].lo === 200, "13 ตอนตามแมพ · Lv เริ่ม 1/20/…/200", QUEST_CHAPTERS.map((c) => c.lo));
  ok(chapterOf("ban-pak-ao", 1).n === 1 && chapterOf("thung-na", 12).n === 2 && chapterOf("nakhon-suwan", 25).n === 3, "NPC ในแมพ = ตอนของแมพ · NPC ในเมือง = ตอนตามเลเวลเควส");
  ok(chapterUnlocked(QUEST_CHAPTERS[1], 12) && !chapterUnlocked(QUEST_CHAPTERS[1], 11), "ตอนที่ 2 ปลดล็อกที่ Lv.12");
  ok(Object.values(QUESTS).filter((q) => q.enabled).every((q) => chapterOf(undefined, q.minLevel)), "ทุกเควสมีตอน");
}

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
