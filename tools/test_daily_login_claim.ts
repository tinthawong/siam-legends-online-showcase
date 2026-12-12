// เทสต์รางวัลล็อกอิน 30 วัน (shared/dailyLogin.ts + MapRoom.dailyClaim) · รัน: node tools/run_ts.mjs tools/test_daily_login_claim.ts
// รอบ = เดือนปฏิทิน (เวลาไทย) · ช่องที่ N = ครั้งที่ N ที่รับในเดือน · วันเปลี่ยน 05:00 น. · ขึ้นเดือนใหม่ช่องที่ไม่ได้รับหาย · กันรับซ้ำ (รวมกดพร้อมกันหลายห้อง)
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, STAT_START } from "../shared/game";
import { emptyLog } from "../shared/quests";
import { ITEMS } from "../shared/items";
import RAW from "../shared/data/daily-login.json";
import { DAILY_DAYS, DAILY_REWARDS, DAILY_ROUND_MIN, dailyNext, dailyView, encodeClaims, loginDayKey, roundOfDay, thaiDayKey } from "../shared/dailyLogin";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const group = (n: string) => console.log("•", n);
type Msg = Record<string, any> & { t: string };

/** เวลาไทย (ปี, เดือน 1..12, วัน, ชม., นาที) → ms */
const TH = (y: number, m: number, d: number, h = 12, mi = 0) => Date.UTC(y, m - 1, d, h - 7, mi);
const roundAt = (ms: number) => roundOfDay(loginDayKey(ms));

group("วัน/รอบ");
ok(loginDayKey(TH(2026, 11, 2, 4, 59)) === loginDayKey(TH(2026, 11, 1, 12)) && loginDayKey(TH(2026, 11, 2, 5, 0)) === loginDayKey(TH(2026, 11, 1, 12)) + 1, "วันเปลี่ยนเวลา 05:00 น. (04:59 ยังเป็นเมื่อวาน)");
ok(roundAt(TH(2026, 12, 1, 4, 59)) === roundAt(TH(2026, 11, 30)) && roundAt(TH(2026, 12, 1, 5, 0)) === roundAt(TH(2026, 11, 30)) + 1, "รอบใหม่เริ่ม 05:00 น. ของวันที่ 1");
{
  const v = dailyView({ claims: 0, last: 0 }, TH(2026, 11, 15));
  ok(v.y === 2026 && v.m === 11 && v.days === 30 && v.date === 15 && v.claims === 0 && v.canClaim, "พ.ย. 2026: 30 วัน วันที่ 15", v);
  ok(v.nextAt === TH(2026, 11, 16, 5, 0), "nextAt = 05:00 น. วันถัดไป");
  ok(dailyView({ claims: 0, last: 0 }, TH(2026, 2, 10)).days === 28 && dailyView({ claims: 0, last: 0 }, TH(2026, 12, 10)).days === 31, "ก.พ. 28 วัน · ธ.ค. 31 วัน");
  const n3 = dailyView({ claims: 0, last: 0 }, TH(2026, 12, 1, 3));
  ok(n3.m === 11 && n3.date === 30, "ตี 3 ของ 1 ธ.ค. ยังนับเป็น 30 พ.ย.");
}
{
  const t = TH(2026, 11, 20), r = roundAt(t), k = loginDayKey(t);
  ok(dailyView({ claims: encodeClaims(r, 7), last: k - 5 }, t).claims === 7 && dailyNext({ claims: encodeClaims(r, 7), last: k - 5 }, t)?.slot === 8, "ไม่ต้องเข้าติดกัน: หายไป 5 วัน ได้ช่องถัดไป (8)");
  ok(dailyView({ claims: encodeClaims(r - 1, 25), last: k - 20 }, t).claims === 0 && dailyNext({ claims: encodeClaims(r - 1, 25), last: k - 20 }, t)?.claims === encodeClaims(r, 1), "รอบเดือนก่อน 25 ช่อง: ขึ้นรอบใหม่เริ่มช่อง 1 (ช่องที่เหลือหาย)");
  ok(!dailyView({ claims: encodeClaims(r, 3), last: k }, t).canClaim, "วันนี้รับแล้ว = รับไม่ได้");
  const t31 = TH(2026, 12, 31), r31 = roundAt(t31);
  ok(!dailyView({ claims: encodeClaims(r31, 30), last: loginDayKey(t31) - 1 }, t31).canClaim, "รับครบ 30 ช่องแล้ว (วันที่ 31) = รับไม่ได้");
  ok(dailyView({ claims: encodeClaims(r31, 30), last: loginDayKey(t31) - 1 }, TH(2027, 1, 1, 6)).canClaim, "ขึ้นเดือนใหม่รับได้อีก");
  // ข้อมูลระบบ 14 วันเดิม (login_claims < DAILY_ROUND_MIN · login_last = เลขวันแบบเที่ยงคืน)
  ok(13 < DAILY_ROUND_MIN && dailyView({ claims: 13, last: thaiDayKey(t) - 1 }, t).claims === 0 && dailyView({ claims: 13, last: thaiDayKey(t) - 1 }, t).canClaim, "ข้อมูลเดิม: เริ่มรอบนี้ที่ 0 ช่อง · เมื่อวานรับแล้ววันนี้รับได้");
  ok(!dailyView({ claims: 13, last: thaiDayKey(t) }, t).canClaim, "ข้อมูลเดิม: วันนี้รับไปแล้ว (ระบบเก่า) = รับซ้ำไม่ได้จนถึง 05:00 พรุ่งนี้");
  const early = TH(2026, 11, 21, 2);   // ตี 2: เลขวันแบบเที่ยงคืนเป็นวันที่ 21 แต่วันแบบ 05:00 ยังเป็นวันที่ 20
  ok(!dailyView({ claims: 13, last: thaiDayKey(early) }, TH(2026, 11, 21, 4)).canClaim && dailyView({ claims: 13, last: thaiDayKey(early) }, TH(2026, 11, 22, 5, 1)).canClaim, "ข้อมูลเดิมรับตอนตี 2: ไม่มีทางรับซ้ำ (รอได้ถึง 05:00 วันถัดไป)");
}

group("ตารางรางวัล");
{
  const raw = (RAW as { days: { day: number; big: boolean; items: { id: string; qty: number; bound: boolean }[] }[] }).days;
  ok(DAILY_REWARDS.length === 30 && DAILY_DAYS === 30, "30 วัน");
  ok(DAILY_REWARDS.filter((d) => d.big).map((d) => d.day).join() === "7,14,21,28,30", "รางวัลใหญ่ 7 14 21 28 30");
  ok(DAILY_REWARDS.filter((d) => d.items.some((g) => g.gold === 10)).map((d) => d.day).join() === "5,10,15,20,25,30", "ทอง 10 ทุก 5 วัน");
  const EL = ["fire", "water", "wind", "earth", "light", "dark"];
  ok(DAILY_REWARDS.every((d, i) => d.items.filter((g) => g.item?.startsWith("yantra_")).length === 1 && d.items.some((g) => g.item === `yantra_${EL[i % 6]}_cb`)), "ทุกวันได้ม้วนคาถาธาตุ 1 ใบ วน ไฟ น้ำ ลม ดิน แสง มืด");
  ok(DAILY_REWARDS.flatMap((d) => d.items).filter((g) => g.item === "stone_red_cb").length === 1 && DAILY_REWARDS[29].items.some((g) => g.item === "stone_red_cb" && g.qty === 1), "หินแดงวันที่ 30 วันเดียว 1 ก้อน");
  ok(DAILY_REWARDS.every((d, i) => d.items.length === raw[i].items.length && d.items.every((g, k) => g.qty === raw[i].items[k].qty && g.bound === raw[i].items[k].bound && g.key === raw[i].items[k].id)), "ตรงกับ daily_rewards.json ทุกช่อง (จำนวน/ผูก)");
  const all = DAILY_REWARDS.flatMap((d) => d.items);
  ok(all.every((g) => (g.gold || g.money ? !g.bound && !g.item : g.bound && !!g.item && g.item.endsWith("_cb") && ITEMS[g.item].charBound === true)), "ผูกตัวละครทุกอย่างยกเว้นทองและเบี้ย (ไอเทมจริงเป็น _cb)");
  const MAP: Record<string, string> = { hp: "potion_red_big_cb", mp: "potion_sky_big_cb", luck: "charm_luck_cb", guard: "charm_protect_cb", move: "yan_move_wht_cb", lock: "reroll_lock_cb", scroll: "reroll_scroll_cb", unel: "yan_unelem_cb", uncard: "yan_uncard_cb", red: "stone_red_cb", el_fire: "yantra_fire_cb", el_water: "yantra_water_cb", el_wind: "yantra_wind_cb", el_earth: "yantra_earth_cb", el_light: "yantra_light_cb", el_dark: "yantra_dark_cb" };
  ok(all.every((g) => (g.gold || g.money) ? true : g.item === MAP[g.key]), "รหัสในแพ็ก → ไอเทมในเกม", all.filter((g) => g.item && g.item !== MAP[g.key]));
  ok(all.every((g) => !!g.name && !g.name.includes("ผูกตัวละคร")), "ชื่อที่แสดง = ชื่อไอเทมในเกม");
}

// ---------- server ----------
const realNow = Date.now;
let NOW = TH(2026, 11, 15);
Date.now = () => NOW;
const mkDb = (claims: number, last: number) => {
  const row = { login_claims: claims, login_last: last, gold: 100 };
  const log: { sql: string; args: unknown[] }[] = [];
  const S = { throwOnRun: false, delay: 0 };
  const db = {
    prepare: (sql: string) => ({ bind: (...args: unknown[]) => ({
      first: async () => (sql.includes("login_claims") ? { login_claims: row.login_claims, login_last: row.login_last } : null),
      all: async () => ({ results: [] }),
      run: async () => {
        log.push({ sql, args });
        if (S.delay) await new Promise((r) => setTimeout(r, S.delay));
        if (S.throwOnRun) throw new Error("boom");
        if (sql.startsWith("UPDATE characters SET login_claims")) {   // จำลอง D1: เงื่อนไข WHERE + บวกทองในคำสั่งเดียว
          const [nc, nl, gold, , oc, ol] = args as number[];
          if (row.login_claims === oc && row.login_last === ol && row.login_last < nl) { row.login_claims = nc; row.login_last = nl; row.gold += gold; return { meta: { changes: 1 } }; }
          return { meta: { changes: 0 } };
        }
        return { meta: { changes: 1 } };
      },
    }) }),
  };
  return { db, row, log, S };
};
const mkRoom = (db: unknown) => {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: db } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  room.stats = () => ({});
  room.questInvChanged = () => {};
  return room;
};
const mkP = (room: Record<string, any>, id = "a") => {
  const log: Msg[] = [];
  const der = derive(40, { str: STAT_START, agi: STAT_START, vit: STAT_START, int: STAT_START, dex: STAT_START, luk: STAT_START });
  const p: Record<string, any> = {
    id, kind: "player", name: id, userId: "u-a", x: 5, y: 5, hp: 999, maxHp: 999, sp: 10, maxSp: 50, level: 40, exp: 0, dead: false, cls: null,
    ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, coat: null, st: { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }, points: 0, money: 0,
    path: [], nextStepAt: 0, nextAttackAt: 0, target: null, auto: false, quests: emptyLog(), inv: new Map(), items: [], gearV: 1, gearRemoved: new Set(), skillReady: {}, skill: null,
  };
  room.players.set(id, p);
  return { p, log };
};
const join = async (claims: number, last: number) => {
  const D = mkDb(claims, last), room = mkRoom(D.db), { p, log } = mkP(room);
  await room.dailyWelcome(p);
  return { ...D, room, p, log };
};
const lastMsg = (log: Msg[], t: string) => [...log].reverse().find((m) => m.t === t);

await (async () => {
  const R = roundAt(NOW), K = loginDayKey(NOW);

  group("เข้าเกม: สถานะรอบ");
  {
    const { log } = await join(encodeClaims(R, 4), K - 1);
    const d = lastMsg(log, "daily");
    ok(d && d.claims === 4 && d.canClaim === true && d.y === 2026 && d.m === 11 && d.days === 30 && d.date === 15 && d.nextAt === TH(2026, 11, 16, 5), "ส่ง daily: 4/30 รับได้ · พ.ย. 2026", d);
  }

  group("รับรางวัล: ครบทุกวัน (ของ/จำนวน/ผูก · เบี้ย · ทองใน UPDATE เดียว)");
  for (let n = 1; n <= DAILY_DAYS; n++) {
    const J = await join(encodeClaims(R, n - 1), K - 1);
    await J.room.dailyClaim(J.p, NOW);
    const want = DAILY_REWARDS[n - 1];
    const gold = want.items.reduce((a, g) => a + (g.gold ?? 0), 0), money = want.items.reduce((a, g) => a + (g.money ?? 0), 0);
    const items = want.items.filter((g) => g.item);
    ok(items.every((g) => J.p.inv.get(g.item!) === g.qty && ITEMS[g.item!].charBound === true) && J.p.inv.size === items.length && J.p.money === money, `วันที่ ${n}: ของผูกตัวละคร ${items.length} อย่างตรงจำนวน + เบี้ย ${money}`, [[...J.p.inv], J.p.money]);
    ok(J.row.gold === 100 + gold && J.row.login_claims === encodeClaims(R, n) && J.row.login_last === K, `วันที่ ${n}: ทอง +${gold} และบันทึกช่อง ${n} ในคำสั่งเดียว`, J.row);
    const d = lastMsg(J.log, "daily");
    ok(d?.got === n && d.claims === n && d.canClaim === false, `วันที่ ${n}: ตอบ daily got=${n}`, d);
  }

  group("วันละครั้ง · 05:00");
  {
    const J = await join(encodeClaims(R, 2), K - 1);
    await J.room.dailyClaim(J.p, NOW);
    const n0 = J.log.filter((m) => m.t === "inv").length;
    await J.room.dailyClaim(J.p, NOW);
    ok(J.row.login_claims === encodeClaims(R, 3) && J.log.filter((m) => m.t === "inv").length === n0 && /รับรางวัลล็อกอินแล้ว/.test(lastMsg(J.log, "notice")?.text), "กดซ้ำวันเดียวกัน: ไม่ได้ของ ไม่แตะ DB");
    NOW = TH(2026, 11, 16, 4, 59);
    await J.room.dailyClaim(J.p, NOW);
    ok(J.row.login_claims === encodeClaims(R, 3), "04:59 ของวันถัดไปยังรับไม่ได้");
    NOW = TH(2026, 11, 16, 5, 0);
    J.room.sendDaily(J.p);
    ok(lastMsg(J.log, "daily")?.canClaim === true, "05:00 ขอสถานะใหม่ (daily_state) = รับได้");
    await J.room.dailyClaim(J.p, NOW);
    ok(J.row.login_claims === encodeClaims(R, 4) && J.p.inv.get(DAILY_REWARDS[3].items[0].item!) === 1, "05:00 รับช่องที่ 4 ได้");
    NOW = TH(2026, 11, 15);
  }

  group("ขึ้นรอบใหม่: ช่องที่ไม่ได้รับหาย");
  {
    NOW = TH(2026, 12, 1, 5, 30);
    const J = await join(encodeClaims(R, 22), loginDayKey(TH(2026, 11, 29)));
    ok(lastMsg(J.log, "daily")?.claims === 0 && lastMsg(J.log, "daily")?.m === 12, "1 ธ.ค.: สถานะเริ่ม 0/30 ของรอบ ธ.ค.");
    await J.room.dailyClaim(J.p, NOW);
    ok(J.row.login_claims === encodeClaims(roundAt(NOW), 1) && J.p.inv.get("yantra_fire_cb") === 1 && J.p.money === 5000, "ได้รางวัลวันที่ 1 ของรอบใหม่", J.row);
    NOW = TH(2026, 11, 15);
  }
  {
    NOW = TH(2026, 12, 31);
    const J = await join(encodeClaims(roundAt(NOW), 30), loginDayKey(NOW) - 1);
    await J.room.dailyClaim(J.p, NOW);
    ok(J.log.every((m) => m.t !== "inv") && /ครบ 30 วัน/.test(lastMsg(J.log, "notice")?.text), "วันที่ 31 ของเดือนที่รับครบ 30 แล้ว: รับไม่ได้", lastMsg(J.log, "notice"));
    NOW = TH(2026, 11, 15);
  }

  group("ผู้เล่นเดิม (ระบบ 14 วัน)");
  {
    const J = await join(9, thaiDayKey(NOW));
    ok(lastMsg(J.log, "daily")?.claims === 0 && lastMsg(J.log, "daily")?.canClaim === false, "รับระบบเก่าไปแล้ววันนี้: 0/30 รอพรุ่งนี้");
    const J2 = await join(9, thaiDayKey(NOW) - 1);
    await J2.room.dailyClaim(J2.p, NOW);
    ok(J2.row.login_claims === encodeClaims(R, 1) && J2.p.inv.get("yantra_fire_cb") === 1, "ข้อมูลเก่า: เริ่มรอบใหม่ช่อง 1");
  }

  group("กันรับซ้ำ");
  {
    // คนเดียวกดรัว (ห้องเดียว): dailyBusy
    const J = await join(encodeClaims(R, 0), K - 1);
    J.S.delay = 10;
    await Promise.all([J.room.dailyClaim(J.p, NOW), J.room.dailyClaim(J.p, NOW), J.room.dailyClaim(J.p, NOW)]);
    ok(J.p.inv.get("yantra_fire_cb") === 1 && J.p.money === 5000 && J.row.login_claims === encodeClaims(R, 1) && J.log.filter((m) => m.t === "inv").length === 1, "กดรัว 3 ครั้งพร้อมกัน: ได้ครั้งเดียว", [[...J.p.inv], J.p.money]);
  }
  {
    // บัญชีเดียวกันสองห้อง (สถานะในหน่วยความจำเก่าทั้งคู่) กดพร้อมกัน: compare-and-swap ใน DB ให้ผ่านได้ห้องเดียว · ทองบวกครั้งเดียว
    const D = mkDb(encodeClaims(R, 4), K - 1);
    D.S.delay = 10;
    const r1 = mkRoom(D.db), r2 = mkRoom(D.db), a = mkP(r1, "a"), b = mkP(r2, "b");
    await r1.dailyWelcome(a.p); await r2.dailyWelcome(b.p);
    await Promise.all([r1.dailyClaim(a.p, NOW), r2.dailyClaim(b.p, NOW)]);
    const got = [a, b].filter((x) => x.p.inv.size > 0);
    ok(got.length === 1 && D.row.gold === 110 && D.row.login_claims === encodeClaims(R, 5), "สองห้องพร้อมกัน: ได้ของห้องเดียว ทอง +10 ครั้งเดียว", [a.p.inv.size, b.p.inv.size, D.row]);
    const loser = got[0] === a ? b : a;
    ok(/รับรางวัลล็อกอินแล้ว/.test(lastMsg(loser.log, "notice")?.text) && lastMsg(loser.log, "daily")?.canClaim === false && lastMsg(loser.log, "daily")?.claims === 5 && !loser.p.dailyBusy, "ห้องที่แพ้: โหลดสถานะจริงจาก DB แจ้งว่ารับแล้ว", lastMsg(loser.log, "daily"));
    ok(D.log.filter((x) => x.sql.startsWith("UPDATE characters SET login_claims")).every((x) => /gold = gold \+ \?3/.test(x.sql) && /login_claims = \?5 AND login_last = \?6/.test(x.sql)), "SQL: gold = gold + ? และเงื่อนไขค่าเดิม (CAS)");
  }
  {
    const J = await join(encodeClaims(R, 1), K - 1);
    J.S.throwOnRun = true;
    await J.room.dailyClaim(J.p, NOW);
    ok(/ไม่สำเร็จ/.test(lastMsg(J.log, "notice")?.text) && !J.p.dailyBusy && J.p.inv.size === 0 && J.row.login_claims === encodeClaims(R, 1), "DB ล้ม: แจ้งลองใหม่ ไม่ให้ของ ไม่ค้าง");
    J.S.throwOnRun = false;
    await J.room.dailyClaim(J.p, NOW);
    ok(J.row.login_claims === encodeClaims(R, 2) && J.p.inv.size > 0, "ลองใหม่แล้วรับได้");
  }
})();

Date.now = realNow;
console.log(`\ndaily_login: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
