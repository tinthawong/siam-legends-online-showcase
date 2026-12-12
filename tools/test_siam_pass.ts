// เทสต์ Siam Pass (shared/siamPass.ts + server/src/siamPassServer.ts + จุดเชื่อมใน MapRoom) และเต่ายักษ์ศึก (สัตว์ขี่ถาวร · รางวัลพรีเมียมขั้น 1)
// รัน: node tools/run_ts.mjs tools/test_siam_pass.ts · ไม่ใช้ DB จริง (DB ปลอมในไฟล์นี้จำลอง gold / mall_log / inventory / mail)
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { MOBS, derive, newStats, classMoveMs } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { PLAYER_MOVE_MS } from "../shared/constants";
import { ITEMS } from "../shared/items";
import { parseLog } from "../shared/quests";
import { TURTLE_ID, TURTLE_NAME, TURTLE_SKIN, TURTLE_SPEED_PCT, MOUNT_SPEED_PCT, ROOSTER_SPEED_PCT, mountMoveMs } from "../shared/mountConfig";
import {
  SPASS_SEASONS, SPASS_MISSIONS, SPASS_TIERS, SPASS_TIER_PTS, SPASS_PREM_PRICE, SPASS_PLUS_PRICE, SPASS_TIER_PRICE, SPASS_PLUS_NAMEPLATE_ITEM, SPASS_WING_ITEM,
  thaiTime, spDayKey, spWeekKey, nextDailyReset, nextWeeklyReset, spRewards, spRewardReady, spTotal, spTier, spInTier, spNew, spCount, spLogin, spClaimMission, spCanClaim, spClaimable, spBadge, parseSpass, missionPts,
} from "../shared/siamPass";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const group = (n: string) => console.log("•", n);
const H = 3_600_000, D = 86_400_000;
const S1 = SPASS_SEASONS[0];

group("ค่าคงที่ฤดูกาล");
ok(S1.id === 1 && S1.start === thaiTime(2026, 11, 1, 21) && S1.end === thaiTime(2026, 12, 2, 4), "ฤดู 1 เปิด 1 พ.ย. 2026 21:00 (ไทย · ผู้ใช้สั่งเปิดทันที) จบ 2 ธ.ค. 04:00", new Date(S1.start).toISOString());
ok(SPASS_TIERS === 50 && SPASS_TIER_PTS === 1000 && SPASS_PREM_PRICE === 600 && SPASS_PLUS_PRICE === 1200 && SPASS_TIER_PRICE === 100, "50 ขั้น · 1,000 แต้ม/ขั้น · 600 / 1,200 / 100 ทอง");
const sum = (cat: string) => SPASS_MISSIONS.filter((m) => m.cat === cat && !m.hidden).reduce((a, m) => a + m.pts, 0);
ok(sum("d") === 900 && sum("w") === 3800 && sum("s") === 14500, "แต้มรวม รายวัน 900 · รายสัปดาห์ 3,800 · ฤดูกาล 14,500", [sum("d"), sum("w"), sum("s")]);
ok(SPASS_MISSIONS.filter((m) => m.hidden).every((m) => ["fish", "mine", "like"].includes(m.ev)) && SPASS_MISSIONS.filter((m) => ["fish", "mine", "like"].includes(m.ev)).every((m) => m.hidden), "ตกปลา/ขุดแร่/กดถูกใจ ซ่อนไว้ (เกมยังไม่มีระบบ)");

group("รอบรีเซ็ต 04:00 / วันจันทร์ 04:00");
const mon = thaiTime(2026, 11, 9, 4);   // จันทร์
ok(new Date(mon + 7 * H).getUTCDay() === 1, "9 พ.ย. 2026 = วันจันทร์");
ok(spDayKey(thaiTime(2026, 11, 3, 3) + 59 * 60_000) === spDayKey(thaiTime(2026, 11, 2, 4)) && spDayKey(thaiTime(2026, 11, 3, 4)) === spDayKey(thaiTime(2026, 11, 2, 4)) + 1, "วันพาสเปลี่ยนตอน 04:00 (03:59 ยังเป็นวันเดิม)");
ok(spWeekKey(mon - 60_000) === spWeekKey(thaiTime(2026, 11, 2, 4)) && spWeekKey(mon) === spWeekKey(mon - 60_000) + 1, "สัปดาห์เปลี่ยนวันจันทร์ 04:00 (จันทร์ 03:59 ยังสัปดาห์เดิม)");
ok(spWeekKey(thaiTime(2026, 11, 8, 23)) === spWeekKey(thaiTime(2026, 11, 3, 12)), "อาทิตย์ 23:00 = สัปดาห์เดียวกับอังคาร");
ok(nextDailyReset(thaiTime(2026, 11, 5, 10)) === thaiTime(2026, 11, 6, 4) && nextDailyReset(thaiTime(2026, 11, 5, 2)) === thaiTime(2026, 11, 5, 4), "รีเซ็ตรายวันถัดไป");
ok(nextWeeklyReset(thaiTime(2026, 11, 5, 10)) === mon && nextWeeklyReset(mon) === mon + 7 * D, "รีเซ็ตรายสัปดาห์ถัดไป = จันทร์ 04:00");

group("แต้ม / ขั้น");
ok(spTier(0) === 0 && spTier(999) === 0 && spTier(1000) === 1 && spTier(12_640) === 12 && spInTier(12_640) === 640, "ขั้น = แต้ม ÷ 1,000 · แต้มในขั้น");
ok(spTier(99_999) === 50 && spInTier(60_000) === 0, "สูงสุด 50 ขั้น");
ok(spTotal(640, 3, false) === 3640 && spTier(spTotal(640, 3, false)) === 3 && spInTier(spTotal(640, 3, false)) === 640, "ซื้อ 3 ขั้น: แต้มในขั้นเดิมไม่หาย");
ok(spTotal(500, 0, true) === 10_500, "พรีเมียม+ ข้าม 10 ขั้น");

group("ตารางรางวัล");
ok(spRewards(1, "p", 1)[0].kind === "turtle", "ขั้น 1 พรีเมียม = เต่ายักษ์ศึก");
ok(spRewards(11, "p", 1)[0].item === "mat_enh_b" && spRewards(11, "p", 1)[0].qty === 3, "ขั้น 11 พรีเมียม = แก่นเสริมแกร่ง ×3");
ok(spRewards(4, "f", 1)[0].kind === "money" && spRewards(4, "f", 1)[0].qty === 20_000 && spRewards(4, "p", 1)[0].kind === "gold" && spRewards(4, "p", 1)[0].qty === 40, "ขั้น 4: เบี้ย 20,000 / ทอง 40");
ok(spRewards(10, "f", 1)[0].kind === "gold" && spRewards(10, "p", 1)[0].item === "reroll_lock" && spRewards(10, "p", 1)[0].qty === 3, "ขั้น 10: ทอง 10 / ยันต์ล็อครีออฟ ×3");
ok(spRewards(40, "p", 1).map((r) => r.item).join() === "yan_uncard,yan_unelem", "ขั้น 40 พรีเมียม: ยันต์ถอดการ์ด + ยันต์ถอดธาตุ");
ok(spRewards(50, "f", 1).length === 2 && spRewards(50, "f", 1)[0].qty === 20 && spRewards(50, "f", 1)[1].item === "exp_ticket_1h_cb", "ขั้น 50 ฟรี: ทอง 20 + บัตร x2 EXP ×2");
ok(spRewards(50, "p", 1)[0].kind === "wing" && (SPASS_WING_ITEM === null) === !spRewardReady(50, "p", 1), "ขั้น 50 พรีเมียม = ปีก (ยังไม่มีภาพ = เร็ว ๆ นี้ รับไม่ได้)");
const allItems = [...Array(50)].flatMap((_, i) => [...spRewards(i + 1, "f", 1), ...spRewards(i + 1, "p", 1)]).filter((r) => r.kind === "item");
ok(allItems.every((r) => ITEMS[r.item!]), "ไอเทมรางวัลทุกชิ้นมีใน ITEMS", allItems.filter((r) => !ITEMS[r.item!]).map((r) => r.item));
ok(allItems.filter((r) => /potion|ticket|charm/.test(r.item!)).every((r) => ITEMS[r.item!].charBound), "ยา/บัตร/ยันต์ตีบวก = แบบผูกตัวละคร");
ok(ITEMS.hw_potion_cb?.charBound === true && ITEMS.hw_potion_cb.heal === ITEMS.hw_potion.heal, "ยาบัฟฮาโลวีน (ผูกตัวละคร) ใช้ได้เหมือนเดิม");

group("ภารกิจ (ฟังก์ชันล้วน)");
{
  const t0 = S1.start + 2 * H, st = spNew(1);
  ok(spLogin(st, t0) && !spLogin(st, t0 + H), "ล็อกอินนับวันละครั้ง");
  ok(spClaimMission(st, "d_login", t0, false) === 150 && st.pt === 150, "รับแต้มล็อกอินรายวัน 150");
  ok(spClaimMission(st, "d_login", t0, false) === "CLAIMED", "รับซ้ำไม่ได้");
  ok(spClaimMission(st, "d_hunt", t0, false) === "NOT_DONE", "ยังไม่ครบ = รับไม่ได้");
  const done = spCount(st, "hunt", 300, t0);
  ok(done.some((m) => m.id === "d_hunt") && !done.some((m) => m.id === "w_hunt"), "ล่า 300 = ครบรายวัน (รายสัปดาห์ยังไม่ครบ)");
  ok(spClaimMission(st, "d_hunt", t0, true) === 240, "พรีเมียม: แต้มรายวัน ×1.2 (200 → 240)");
  ok(missionPts(SPASS_MISSIONS.find((m) => m.id === "w_hunt")!, true) === 800, "รายสัปดาห์ไม่คูณ");
  ok(spLogin(st, t0 + D), "วันใหม่ (04:00) ล็อกอินนับใหม่");
  ok(spClaimMission(st, "d_login", t0 + D, false) === 150, "ภารกิจรายวันรีเซ็ตแล้วรับได้อีก");
  ok(st.m.s_login.n === 2, "ล็อกอินฤดูกาล นับ 2 วัน", st.m.s_login);
  spCount(st, "fish", 100, t0);
  ok(!st.m.d_fish, "ภารกิจที่ซ่อนไม่นับ");
  const back = parseSpass(JSON.parse(JSON.stringify(st)));
  ok(!!back && back.pt === st.pt && back.m.s_login.n === 2 && back.ld === st.ld, "อ่านกลับจาก JSON ได้ครบ");
  ok(spCanClaim(st, 1, "p", 5, false) === "LOCKED_PREM" && spCanClaim(st, 6, "f", 5, false) === "LOCKED_TIER" && spCanClaim(st, 1, "f", 5, false) === true, "ล็อกพรีเมียม / ยังไม่ถึงขั้น / รับได้");
  ok(spClaimable(st, 5, true).length === 10 && spClaimable(st, 5, false).length === 5, "ขั้น 5: ฟรี 5 + พรีเมียม 5");
}

// ---------- ห้องจำลอง + DB ปลอม ----------
interface Row { product: string; qty: number; req: string }
function fakeDb() {
  const db = { gold: 5000, quests: null as string | null, money: null as number | null, log: [] as Row[], inv: new Map<string, number>(), mail: [] as { title: string; money: number; items: string }[], fail: false, batches: 0 };
  const stmt = (sql: string, args: unknown[] = []): any => ({
    sql, args, bind: (...a: unknown[]) => stmt(sql, a),
    first: async () => {
      if (/SELECT created_at FROM characters/.test(sql)) return { created_at: 123 };
      if (/SELECT gold FROM characters/.test(sql)) return { gold: db.gold };
      if (/SELECT COUNT\(\*\) AS n FROM mail/.test(sql)) return { n: db.mail.length };
      return null;
    },
    all: async () => {
      if (/FROM mall_log/.test(sql)) {
        const want = args.slice(1).filter((x) => typeof x === "string") as string[];
        const m = new Map<string, number>();
        for (const r of db.log) if (!want.length || /IN \(\?, \?\)/.test(sql) ? want.includes(r.product) : true) m.set(r.product, (m.get(r.product) ?? 0) + r.qty);
        return { results: [...m].map(([product, n]) => ({ product, n })) };
      }
      return { results: [] };
    },
    run: async () => ({ meta: { changes: 1 } }),
  });
  const api = {
    prepare: (sql: string) => stmt(sql),
    batch: async (list: any[]) => {
      if (db.fail) throw new Error("D1 ล้ม (ทดสอบ)");
      db.batches++;
      const out: any[] = []; let last = 0;
      for (const s of list) {
        const a = s.args;
        if (/UPDATE characters SET gold = gold - \?1/.test(s.sql)) {
          const [cost, , product] = a; const once = /NOT EXISTS/.test(s.sql);
          last = db.gold >= cost && (!once || !db.log.some((r) => r.product === product)) ? 1 : 0;
          if (last) db.gold -= cost;
        } else if (/INSERT INTO mall_log/.test(s.sql)) { if (last) db.log.push({ req: a[0], product: a[2], qty: a[3] }); }
        else if (/UPDATE characters SET gold = gold \+ \?, money = \?, quests = \?/.test(s.sql)) { db.gold += a[0]; db.money = a[1]; db.quests = a[2]; last = 1; }
        else if (/UPDATE characters SET gold = gold \+ \?, quests = \?/.test(s.sql)) { db.gold += a[0]; db.quests = a[1]; last = 1; }
        else if (/INSERT INTO inventory/.test(s.sql)) { db.inv.set(a[1], a[2]); }
        else if (/INSERT INTO mail/.test(s.sql)) { db.mail.push({ title: a[2], money: a[6], items: a[7] }); last = 1; }
        out.push({ meta: { changes: last, last_row_id: db.mail.length } });
      }
      return out;
    },
  };
  return { db, api };
}
function mk(userId = "00000000-0000-0000-0000-00000000beef") {
  const F = fakeDb();
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: F.api } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: any[] = [], all: any[] = [];
  const st = newStats(), der = derive(20, st, NO_GEAR);
  const p: Record<string, any> = { id: "p1", kind: "player", name: "t", userId, x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false, ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, st: { ...st }, points: 0, gear: NO_GEAR, money: 1000, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", moveMs: PLAYER_MOVE_MS, nextAttackAt: 0, cls: null };
  room.players.set("p1", p);
  room.playerOf = () => p;
  const bc = room.broadcast.bind(room); room.broadcast = (m: any, ex?: string) => { all.push(m); return bc(m, ex); };
  return { room, p, log, all, F, send: (m: any) => room.handleMessage(p.ws, JSON.stringify(m)) };
}
const last = (log: any[], t: string) => [...log].reverse().find((m) => m.t === t);
const realNow = Date.now;
let NOW = S1.start + 5 * H;   // อังคาร? (จันทร์ 2 พ.ย. 09:00)
Date.now = () => NOW;

group("เข้าเกม: สถานะ + ล็อกอิน + ป้ายแดง");
const u = mk();
await u.room.spass.welcome(u.p, NOW);
let s = last(u.log, "spass_state")?.s;
ok(s?.on === true && s.sid === 1 && s.tier === 0 && s.prem === 0, "spass_state: ฤดู 1 · ขั้น 0 · พาสฟรี", s);
ok(s.missions.find((m: any) => m.id === "d_login")?.n === 1 && spBadge(s) === 1, "ล็อกอินวันนี้ครบ · ป้ายแดง 1");
ok(!s.missions.some((m: any) => m.id === "d_fish"), "ภารกิจที่ซ่อนไม่ส่งให้ client");

group("นับภารกิจจากเหตุการณ์ในเกม");
u.room.spawnMobs();
const mob: any = [...u.room.mobs.values()].find((m: any) => !MOBS[m.type].boss && !MOBS[m.type].dummy);
for (let i = 0; i < 300; i++) { mob.alive = true; mob.hp = 0; mob.x = u.p.x + 1; mob.y = u.p.y; u.room.killMob(mob, u.p, NOW); }
s = u.room.spass.view(u.p, NOW);
ok(s.missions.find((m: any) => m.id === "d_hunt").n === 300 && s.missions.find((m: any) => m.id === "w_hunt").n === 300 && s.missions.find((m: any) => m.id === "s_hunt").n === 300, "ฆ่ามอน 300 ตัว: รายวัน/สัปดาห์/ฤดูกาล นับ", s.missions.find((m: any) => m.id === "d_hunt"));
ok(s.missions.find((m: any) => m.id === "d_phunt").n === 0, "ไม่ได้อยู่ปาร์ตี้: ไม่นับล่ากับปาร์ตี้");
u.p.party = { members: ["a", "b"] };
mob.alive = true; mob.hp = 0; u.room.killMob(mob, u.p, NOW);
ok(u.room.spass.view(u.p, NOW).missions.find((m: any) => m.id === "d_phunt").n === 1, "อยู่ปาร์ตี้: นับล่ากับปาร์ตี้");
u.p.party = undefined;
ok(u.log.some((m) => m.t === "notice" && /ภารกิจ Siam Pass สำเร็จ/.test(m.text)), "ครบแล้วแจ้งเตือน");
for (const ev of ["enh", "enh", "enh", "tower", "dungeon", "skill"] as const) u.room.spass.count(u.p, ev, 1, NOW);
s = u.room.spass.view(u.p, NOW);
ok(s.missions.find((m: any) => m.id === "d_enh").n === 3 && s.missions.find((m: any) => m.id === "d_tower").n === 1 && s.missions.find((m: any) => m.id === "d_dungeon").n === 1, "ตีบวก/หอคอย/ดันเจี้ยน นับ");

group("กดรับแต้มภารกิจ → ขั้นขึ้น");
for (const id of ["d_login", "d_hunt", "d_enh", "d_tower", "d_dungeon"]) await u.send({ t: "spass_mission", id });
s = last(u.log, "spass_state").s;
ok(s.total === 650 && s.tier === 0, "150+200+100+100+100 = 650 แต้ม (ขั้น 0)", s.total);
await u.send({ t: "spass_mission", id: "d_hunt" });
ok(/รับแต้มภารกิจนี้แล้ว/.test(last(u.log, "spass_err")?.text ?? ""), "กดรับซ้ำ = ปฏิเสธ");
u.room.spass.count(u.p, "skill", 199, NOW);
await u.send({ t: "spass_mission", id: "d_skill" });
ok(last(u.log, "spass_state").s.total === 750, "ใช้สกิล 200 ครั้ง +100");
u.p.quests.spass.pt += 250;   // ครบ 1,000
ok(u.room.spass.view(u.p, NOW).tier === 1, "ครบ 1,000 แต้ม = ขั้น 1");

group("รับรางวัล (ครั้งเดียว · พรีเมียมล็อก)");
await u.send({ t: "spass_claim", tier: 1, lane: "p" });
ok(/พรีเมียม/.test(last(u.log, "spass_err")?.text ?? "") && !u.p.quests.turtle, "ยังไม่ซื้อพรีเมียม: รับแถวพรีเมียมไม่ได้");
await u.send({ t: "spass_claim", tier: 2, lane: "f" });
ok(/ถึงขั้น 2/.test(last(u.log, "spass_err")?.text ?? ""), "ยังไม่ถึงขั้น 2: รับไม่ได้");
const red0 = u.p.inv.get("potion_red_big_cb") ?? 0;
await u.send({ t: "spass_claim", tier: 1, lane: "f" });
ok((u.p.inv.get("potion_red_big_cb") ?? 0) === red0 + 5 && u.p.quests.spass.f.includes(1), "รับขั้น 1 ฟรี: ยาแดงใหญ่ (ผูก) ×5");
ok(u.F.db.inv.get("potion_red_big_cb") === red0 + 5 && JSON.parse(u.F.db.quests!).spass.f.includes(1), "เขียน DB ก้อนเดียว: กระเป๋า + quests (รับแล้ว)");
ok(last(u.log, "spass_got")?.title === "ได้รับรางวัล ขั้น 1" && last(u.log, "spass_got").items[0].item === "potion_red_big_cb", "pop-up: ได้รับรางวัล ขั้น 1");
await u.send({ t: "spass_claim", tier: 1, lane: "f" });
ok((u.p.inv.get("potion_red_big_cb") ?? 0) === red0 + 5 && /รับรางวัลนี้แล้ว/.test(last(u.log, "spass_err")?.text ?? ""), "รับซ้ำไม่ได้");
// DB ล้ม = ไม่มีอะไรเปลี่ยน
u.p.quests.spass.pt += 3000;   // ขั้น 4
u.F.db.fail = true;
const money0 = u.p.money;
await u.send({ t: "spass_claim", tier: 4, lane: "f" });
ok(u.p.money === money0 && !u.p.quests.spass.f.includes(4) && /ไม่สำเร็จ/.test(last(u.log, "spass_err")?.text ?? ""), "DB ล้ม: ไม่ได้ของ ไม่ทำเครื่องหมายรับ");
u.F.db.fail = false;
await u.send({ t: "spass_claim", tier: 4, lane: "f" });
ok(u.p.money === money0 + 20_000 && u.F.db.money === money0 + 20_000, "ขั้น 4 ฟรี: เบี้ย 20,000 (เขียน money ใน DB)");

group("ซื้อพรีเมียม (ครั้งเดียว) → รับย้อนหลัง · เต่า");
u.F.db.gold = 500;
await u.send({ t: "spass_buy", reqId: "b1", plus: false });
ok(/ทองไม่พอ/.test(last(u.log, "spass_err")?.text ?? "") && u.F.db.log.length === 0, "ทองไม่พอ: ซื้อไม่ได้ ไม่หักทอง");
u.F.db.gold = 5000;
await u.send({ t: "spass_buy", reqId: "b2", plus: false });
ok(u.F.db.gold === 5000 - SPASS_PREM_PRICE && u.F.db.log.some((r) => r.product === "spass_s1" && r.qty === 1), "ซื้อพรีเมียม 600 ทอง · บันทึก mall_log spass_s1", u.F.db.log);
s = last(u.log, "spass_state").s;
ok(s.prem === 1 && s.missions.find((m: any) => m.id === "d_login").pts === 180, "สถานะพรีเมียม · แต้มรายวันแสดง ×1.2");
await u.send({ t: "spass_buy", reqId: "b3", plus: true });
ok(u.F.db.gold === 5000 - SPASS_PREM_PRICE && /ซื้อ Siam Pass ฤดูกาลนี้ไปแล้ว/.test(last(u.log, "spass_err")?.text ?? ""), "ซื้อซ้ำในฤดูเดียวกันไม่ได้");
await u.send({ t: "spass_buy", reqId: "b2", plus: false });
ok(u.F.db.log.filter((r) => r.product === "spass_s1").length === 1, "คำขอซ้ำ (reqId เดิม): ไม่หักซ้ำ");
await u.send({ t: "spass_claim", tier: 1, lane: "p" });
ok(u.p.quests.turtle === true && JSON.parse(u.F.db.quests!).turtle === true, "รับขั้น 1 พรีเมียม (ย้อนหลัง) = ได้เต่ายักษ์ศึก (บันทึกใน quests)");
ok(last(u.log, "mount_state")?.s.mounts.some((m: any) => m.id === TURTLE_ID && m.owned), "mount_state: มีเต่าแล้ว");
const gold1 = u.F.db.gold;
await u.send({ t: "spass_claim_all" });
const got = last(u.log, "spass_got");
ok(/ได้รับรางวัล \d+ รายการ/.test(got?.title ?? "") && u.p.quests.spass.f.length === 4 && u.p.quests.spass.p.length === 4, "รับทั้งหมด: ขั้น 1-4 ครบสองแถว", [u.p.quests.spass.f, u.p.quests.spass.p]);
ok(u.F.db.gold === gold1 + 40, "ทอง 40 (ขั้น 4 พรีเมียม) เข้าบัญชีใน DB", u.F.db.gold - gold1);
ok(last(u.log, "premium")?.gold === u.F.db.gold, "แถบทองอัปเดต (ข้อความ premium)");

group("ซื้อขั้น");
const tierB = u.room.spass.view(u.p, NOW).tier, inB = u.room.spass.view(u.p, NOW).inTier, goldB = u.F.db.gold;
await u.send({ t: "spass_buy_lv", reqId: "l1", n: 3 });
s = last(u.log, "spass_state").s;
ok(s.tier === tierB + 3 && s.inTier === inB && u.F.db.gold === goldB - 300, "ซื้อ 3 ขั้น 300 ทอง · แต้มในขั้นไม่หาย", [s.tier, s.inTier]);
await u.send({ t: "spass_buy_lv", reqId: "l2", n: 60 });
ok(/จำนวนขั้นไม่ถูกต้อง|ไม่เกิน/.test(last(u.log, "spass_err")?.text ?? "") && u.F.db.gold === goldB - 300, "เกินขั้น 50: ปฏิเสธ");
await u.send({ t: "spass_buy_lv", reqId: "l3", n: SPASS_TIERS - s.tier + 1 });
ok(/ไม่เกิน/.test(last(u.log, "spass_err")?.text ?? ""), "ซื้อเกินขั้นที่เหลือไม่ได้");
// ขั้นที่ซื้ออ่านใหม่จาก mall_log (เข้าเกมใหม่)
const v2 = mk(); v2.F.db.log = [...u.F.db.log]; v2.p.quests = parseLog(JSON.parse(JSON.stringify(u.p.quests)));
await v2.room.spass.welcome(v2.p, NOW);
ok(last(v2.log, "spass_state").s.prem === 1 && last(v2.log, "spass_state").s.tier === s.tier, "เข้าเกมใหม่: พรีเมียม/ขั้นที่ซื้อ อ่านจาก mall_log", last(v2.log, "spass_state").s.tier);

group("พรีเมียม+ (ข้าม 10 ขั้น + กรอบชื่อ)");
const w = mk();
await w.room.spass.welcome(w.p, NOW);
await w.send({ t: "spass_buy", reqId: "x1", plus: true });
s = last(w.log, "spass_state").s;
ok(s.prem === 2 && s.tier === 10 && w.F.db.gold === 5000 - SPASS_PLUS_PRICE, "พรีเมียม+ 1,200 ทอง · ข้ามไปขั้น 10", s.tier);
ok((w.p.inv.get(SPASS_PLUS_NAMEPLATE_ITEM) ?? 0) === 1 && w.F.db.inv.get(SPASS_PLUS_NAMEPLATE_ITEM) === 1, "ได้กรอบชื่อ (กระเป๋า + DB)", SPASS_PLUS_NAMEPLATE_ITEM);

group("จบฤดู: ของที่ยังไม่รับส่งจดหมาย · ทองเข้าบัญชี · รีเซ็ต");
NOW = S1.end + H;
const e = mk();
e.F.db.log = [{ req: "r", product: "spass_s1", qty: 1 }];
e.p.quests = parseLog({ active: {}, done: [], spass: { ...spNew(1), pt: 4500, f: [1], p: [] } });
const goldE = e.F.db.gold;
await e.room.spass.welcome(e.p, NOW);
ok(e.F.db.gold === goldE + 40 && e.p.quests.turtle === true, "ทองที่ค้าง (ขั้น 4 พรีเมียม 40) เข้าบัญชี · เต่าที่ค้างได้เลย", e.F.db.gold - goldE);
ok(e.F.db.mail.length === 1 && /ฤดูกาลที่ 1/.test(e.F.db.mail[0].title) && e.F.db.mail[0].money === 20_000, "ส่งจดหมาย 1 ฉบับ (เบี้ย 20,000 + ของ)", e.F.db.mail);
const mailed = JSON.parse(e.F.db.mail[0].items);
ok(mailed.some((i: any) => i.item === "mat_enh_a") && mailed.some((i: any) => i.item === "charm_luck_cb") && !mailed.some((i: any) => i.item === "potion_red_big_cb"), "ของในจดหมาย = ช่องที่ถึงแต่ยังไม่กด (ฟรี 2-4 · พรีเมียม 2-3)", mailed);
ok(e.p.quests.spass?.s === 0 && !e.p.quests.spass.mail && e.p.quests.spass.f.length === 0, "สถานะรีเซ็ต (ไม่มีฤดูถัดไป = s 0) · ส่งจดหมายแล้วลบรายการค้าง", e.p.quests.spass);
await e.room.spass.welcome(e.p, NOW + H);
ok(e.F.db.mail.length === 1, "เข้าเกมอีกครั้ง: ไม่ส่งซ้ำ");
ok(last(e.log, "spass_state")?.s.on === false, "ไม่มีฤดูเปิด: on = false");
// ส่งจดหมายล้ม = ลองใหม่ครั้งหน้า
const e2 = mk();
e2.p.quests = parseLog({ active: {}, done: [], spass: { ...spNew(1), pt: 2000, f: [], p: [] } });
let mailFail = true; const origBatch = e2.F.api.batch;
e2.F.api.batch = async (l: any[]) => { if (mailFail && /INSERT INTO mail/.test(l[0]?.sql ?? "")) throw new Error("mail ล้ม"); return origBatch(l); };
await e2.room.spass.welcome(e2.p, NOW);
ok(e2.F.db.mail.length === 0 && !!e2.p.quests.spass?.mail, "ส่งจดหมายล้ม: เก็บรายการค้างไว้");
mailFail = false;
await e2.room.spass.welcome(e2.p, NOW + H);
ok(e2.F.db.mail.length === 1 && !e2.p.quests.spass?.mail, "เข้าเกมครั้งหน้า: ส่งสำเร็จ");
NOW = S1.start + 5 * H;

group("ฤดูกาล 2 (มหานทีสายน้ำ · เปิด 3 ธ.ค. 2569 00:00): ปิดฤดู 1 แล้วเริ่มขั้น 0 · พรีเมียมซื้อใหม่ · รับรางวัลจาก json");
{
  const S2 = SPASS_SEASONS.find((x) => x.id === 2)!;
  ok(S2.start === Date.UTC(2026, 11, 2, 17) && S1.end <= S2.start, "ฤดู 2 เริ่ม 3 ธ.ค. 00:00 เวลาไทย หลังฤดู 1 จบ");
  NOW = S2.start + H;
  const g = mk();
  g.F.db.log = [{ req: "r", product: "spass_s1", qty: 1 }];   // ซื้อพรีเมียมฤดู 1 ไว้
  g.p.quests = parseLog({ active: {}, done: [], spass: { ...spNew(1), pt: 3000, f: [1, 2, 3], p: [1, 2, 3] } });
  await g.room.spass.welcome(g.p, NOW);
  let sv = last(g.log, "spass_state").s;
  ok(g.p.quests.spass?.s === 2 && sv.on && sv.sid === 2 && sv.tier === 0 && sv.prem === 0 && sv.f.length === 0, "เข้าเกมหลังฤดู 2 เปิด: ฤดู 2 ขั้น 0 · พรีเมียมฤดู 1 ไม่ติดมา", sv);
  ok(sv.wing === "wing_spass_s2" && sv.missions.some((m: any) => m.id === "hell30") && !sv.missions.some((m: any) => m.id === "d_login"), "สถานะส่งปีก/ภารกิจฤดู 2");
  ok(sv.missions.find((m: any) => m.id === "login")?.n === 1, "ล็อกอินวันนี้นับในฤดู 2");
  g.p.quests.spass!.pt = 50_000;
  await g.send({ t: "spass_buy", reqId: "s2b", plus: false });
  ok(g.F.db.log.some((r: any) => r.product === "spass_s2"), "ซื้อพรีเมียมฤดู 2 (mall_log spass_s2)");
  const gold0 = g.F.db.gold, money0 = g.p.money;
  await g.send({ t: "spass_claim_all" });
  sv = last(g.log, "spass_state").s;
  ok(sv.f.length === 50 && sv.p.length === 50, "รับครบ 100 ช่อง", [sv.f.length, sv.p.length]);
  ok(g.F.db.gold - gold0 === 460 && g.p.money - money0 === 1_500_000, "ทอง 60 + 400 · เบี้ย 1,500,000", [g.F.db.gold - gold0, g.p.money - money0]);
  ok(["wing_spass_s2", "mount_anon", "pet_golden_carp", "namebar_river", "title_lord_river", "skin_wave_weapon", "card_pass_anon_cb"].every((i) => (g.p.inv.get(i) ?? 0) === 1), "ของเด่นเข้ากระเป๋าครบ (ปีก สัตว์ขี่ สัตว์เลี้ยง กรอบชื่อ ฉายา สกิน การ์ด)");
  ok(!g.p.quests.turtle, "ฤดู 2 ไม่แจกเต่า");
  NOW = S1.start + 5 * H;
}

group("เต่ายักษ์ศึก (สัตว์ขี่)");
ok(TURTLE_NAME === "เต่ายักษ์ศึก" && TURTLE_SPEED_PCT === 10 && TURTLE_SPEED_PCT < ROOSTER_SPEED_PCT && ROOSTER_SPEED_PCT < MOUNT_SPEED_PCT, "เร็วขึ้น 10% (ช้ากว่าไก่/ควาย)");
ok(mountMoveMs(150, TURTLE_ID) === Math.round(150 / 1.1), "ms ต่อช่องตอนขี่เต่า", mountMoveMs(150, TURTLE_ID));
const t = mk();
await t.send({ t: "mount_ride", on: true });
ok(!t.p.riding, "ยังไม่มีเต่า: ขี่ไม่ได้");
t.p.quests.turtle = true;
await t.send({ t: "mount_ride", on: true });
ok(t.p.riding === true && t.p.rideId === TURTLE_ID && t.p.moveMs === mountMoveMs(classMoveMs(PLAYER_MOVE_MS, null), TURTLE_ID), "มีเต่า: ขี่ได้ · ความเร็ว +10%", t.p.moveMs);
ok(t.all.some((m) => m.t === "mount" && m.skin === TURTLE_SKIN) && t.room.view(t.p).mount === TURTLE_SKIN, "ผู้เล่นอื่นเห็นเต่า (skin turtle)");
await t.send({ t: "mount_saddle", skin: "fire" });
ok(t.room.view(t.p).mount === TURTLE_SKIN, "ชุดอานควายไม่มีผลกับเต่า");
const r = mk(); r.p.quests = parseLog({ active: {}, done: [], turtle: true, mounted: true, mountSel: "turtle" });
r.room.mountRestore(r.p);
ok(r.p.riding === true && r.p.rideId === TURTLE_ID, "เข้าใหม่: ขี่เต่าต่อ (ถาวร)");

Date.now = realNow;
console.log(fail ? `\n✗ ไม่ผ่าน ${fail} ข้อ (ผ่าน ${pass})` : `\n✓ ผ่านทั้งหมด ${pass} ข้อ`);
process.exit(fail ? 1 : 0);
