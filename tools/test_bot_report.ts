// เทสต์รายงานบอทออฟไลน์ (ผู้ใช้สั่ง 2026-10-19): ส่ง bot_report แทน notice · ไม่มีเบี้ย · VIP EXP +20% · นับมอน/ไอเทม · สตามิน่าหมดก่อนกลับ = out
// รัน: node tools/run_ts.mjs tools/test_bot_report.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { MOBS, derive, expLevelMult, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { expBoostMult } from "../shared/eventConfig";
import { BOT_UNLIMITED, OFFLINE_SEC_PER_KILL, OFFLINE_VIP_EXP_PCT } from "../shared/botStamina";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const mob = Object.keys(MOBS).find((k) => !MOBS[k].boss && !MOBS[k].dummy && !MOBS[k].bossFight && MOBS[k].exp > 0)!;
function mk(vip: boolean) {
  const mkSt = (): any => ({ bind: () => mkSt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => mkSt(), batch: async () => [] } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: any[] = [];
  const st = newStats(), der = derive(20, st, NO_GEAR);
  const p: Record<string, any> = { id: "p1", kind: "player", name: "t", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false, ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, st: { ...st }, points: 0, gear: NO_GEAR, money: 1000, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", bot: { ready: true, day: 1, usedMs: 0, offAt: 0, off: null } };
  room.players.set("p1", p);
  const off = { map: "ban-pak-ao", mobs: [mob], leftMs: 3_600_000, lootOff: [], kinds: null, minTier: 0, minQ: 0, qs: null, vip };
  return { room, p, log, off };
}
const now = 2_000_000_000_000;
{
  const { room, p, log, off } = mk(false);
  room.botSettle(p, off, now - 30 * 60_000, 1, now);   // ออฟไลน์ 30 นาที (สตามิน่าเหลือ 1 ชม.)
  const r = log.find((m) => m.t === "bot_report")?.r;
  const kills = Math.floor(30 * 60 / OFFLINE_SEC_PER_KILL);
  ok(!!r && r.kills === kills && r.ms === 30 * 60_000 && r.out === false, "ส่ง bot_report: ฆ่าตามเวลา · ฝึกตลอดที่ออฟไลน์", r);
  ok(!log.some((m) => m.t === "notice" && /บอทออฟไลน์/.test(m.text)), "ไม่ส่งข้อความ notice แบบเดิมแล้ว");
  ok(p.money === 1000 && !("money" in (r ?? {})), "ไม่ให้เบี้ย");
  ok(r.mons.length === 1 && r.mons[0].type === mob && r.mons[0].n === kills, "นับมอนที่ล้มรายชนิด");
  ok(r.exp === Math.floor(Math.floor(MOBS[mob].exp * expLevelMult(20, MOBS[mob].level ?? 1)) * kills * expBoostMult(Date.now())) && r.vip === false && r.lv0 === 20, "EXP ปกติ (ไม่ใช่ VIP)", r.exp);
}
{
  const { room, p, log, off } = mk(true);
  room.botSettle(p, off, now - 2 * 3_600_000, 1, now);   // ออฟไลน์ 2 ชม. แต่สตามิน่าเหลือ 1 ชม.
  const r = log.find((m) => m.t === "bot_report")?.r;
  const kills = Math.floor(3600 / OFFLINE_SEC_PER_KILL);
  ok(r.out === true && r.ms === 3_600_000 && r.awayMs === 2 * 3_600_000, "สตามิน่าหมดก่อนกลับ = out · ฝึกจริงเท่าสตามิน่าที่เหลือ", r);
  ok(r.vip === true && r.exp === Math.floor(Math.floor(Math.floor(MOBS[mob].exp * expLevelMult(20, MOBS[mob].level ?? 1)) * kills * (1 + OFFLINE_VIP_EXP_PCT / 100)) * expBoostMult(Date.now())), `VIP: EXP +${OFFLINE_VIP_EXP_PCT}%`, r.exp);
}
{   // สตามิน่าหมดตั้งแต่ตอนออก (ผู้ใช้สั่ง 2026-10-20): บอทออฟไลน์อยู่ต่อได้ แต่ไม่ได้ EXP/ไอเท็ม · ยังได้รายงาน
  const { room, p, log, off } = mk(false);
  const lv = p.level, exp0 = p.exp;
  room.botSettle(p, { ...off, leftMs: 0 }, now - 3_600_000, 1, now);
  const r = log.find((m) => m.t === "bot_report")?.r;
  ok(!!r && r.out === true && r.kills === 0 && r.exp === 0 && r.items.length === 0 && p.level === lv && p.exp === exp0, "สตามิน่าหมด: บอทออฟไลน์ไม่ได้ EXP/ไอเท็ม แต่ส่งรายงาน", r);
}
{   // ออนไลน์: สตามิน่าหมดขณะ auto = auto ไม่หยุด · ฆ่ามอนไม่ได้ EXP/ไอเท็ม · ปิด auto = ได้ตามปกติ
  const { room, p, log } = mk(false);
  p.auto = true; p.bot = { day: 0, usedMs: 0, offAt: 0, off: null, ready: true, lastAt: now, savedAt: now };
  room.botRoll(p, now); p.bot.usedMs = 6 * 3_600_000 - 500; p.bot.lastAt = now - 1000; p.bot.savedAt = now;
  room.botTick(p, now);
  ok(p.auto === true && !log.some((m) => m.t === "auto" && m.on === false), "สตามิน่าหมด: auto ไม่หยุด");
  ok(BOT_UNLIMITED || log.some((m) => m.t === "notice" && /ไม่ได้รับ EXP และไอเท็ม/.test(m.text)), "แจ้งว่าหมด (ไม่ได้ EXP/ไอเท็ม) · ไม่จำกัดเวลาบอท = ข้าม");
  ok(room.botAllowAuto(p, now) === true, "สตามิน่าหมด: เปิด auto ได้");
  room.spawnMobs();
  const m0: any = [...room.mobs.values()].find((m: any) => !MOBS[m.type].boss && MOBS[m.type].exp > 0);
  const kill = () => { m0.alive = true; m0.hp = 0; m0.x = p.x + 1; m0.y = p.y; room.killMob(m0, p, now); };
  const lv = p.level, exp0 = p.exp, g0 = room.ground.size;
  for (let i = 0; i < 30; i++) kill();
  ok(BOT_UNLIMITED ? p.exp > exp0 || p.level > lv : p.level === lv && p.exp === exp0 && room.ground.size === g0, BOT_UNLIMITED ? "ไม่จำกัดเวลาบอท: auto ใช้เวลาเกินเดิมยังได้ EXP" : "auto + สตามิน่าหมด: ไม่ได้ EXP และไม่มีของดรอป", { exp: p.exp, ground: room.ground.size });
  p.auto = false; kill();
  ok(p.exp > exp0 || p.level > lv, "ปิด auto: ฆ่าเองได้ EXP ตามปกติ");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
