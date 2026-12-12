// เทสต์ชุด C (2026-11-01): บอทออฟไลน์คิดจากที่ฆ่าได้จริงก่อนออกเกม · ตายใน PK เบี้ยหายไป (ไม่ให้คนฆ่า)
// รัน: node tools/run_ts.mjs tools/test_security_c.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { MOBS, derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { OFFLINE_MIN_KILLS, OFFLINE_RATE_WINDOW_MS, OFFLINE_SEC_PER_KILL, offlineKills, offlineRate } from "../shared/botStamina";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const group = (n: string) => console.log("•", n);
const now = 2_000_000_000_000;
const B = OFFLINE_SEC_PER_KILL;

group("offlineRate (ฟังก์ชันล้วน)");
{
  const all = () => true;
  const ks = (n: number, gapSec: number, type = "a", end = now) => Array.from({ length: n }, (_, i) => ({ t: end - (n - 1 - i) * gapSec * 1000, type }));
  ok(offlineRate([], now, all) === null, "ไม่เคยฆ่า → null (ไม่มีบอทออฟไลน์)");
  ok(offlineRate(ks(OFFLINE_MIN_KILLS - 1, 10), now, all) === null, `ฆ่าไม่ถึง ${OFFLINE_MIN_KILLS} ตัว → null`);
  let r = offlineRate(ks(OFFLINE_MIN_KILLS, B * 3), now, all);
  ok(!!r && Math.abs(r.spk - B * 3) < 1e-6, "ช้ากว่าค่ากลาง → ใช้อัตราจริง", r?.spk);
  r = offlineRate(ks(20, 1), now, all);
  ok(!!r && r.spk === B, "เร็วกว่าค่ากลาง → ไม่เร็วกว่าค่ากลาง", r?.spk);
  r = offlineRate(ks(5, B * 2, "a", now - 60_000), now, all);
  ok(!!r && Math.abs(r.spk - (B * 2 * 4 + 60) / 4) < 1e-6, "ช่วงหลังฆ่าครั้งสุดท้ายจนออกเกมนับด้วย (หยุดฆ่าแล้วรีบออก = อัตราช้าลง)", r?.spk);
  const old = ks(10, 5, "a", now - OFFLINE_RATE_WINDOW_MS - 1000);
  ok(offlineRate(old, now, all) === null, "ฆ่านานเกิน 10 นาที → ไม่นับ");
  const mix = [...ks(6, 20, "weak"), ...ks(2, 60, "strong")].sort((x, y) => x.t - y.t);
  r = offlineRate(mix, now, all);
  ok(!!r && r.mobs.filter((m) => m === "weak").length === 6 && r.mobs.filter((m) => m === "strong").length === 2, "มอนสุ่มตามสัดส่วนที่ฆ่าจริง (ซ้ำตามจำนวน)", r?.mobs);
  r = offlineRate(mix, now, (t) => t === "weak");
  ok(!!r && r.mobs.every((m) => m === "weak"), "นับเฉพาะชนิดที่อยู่ในวงบอทตอนออก", r?.mobs);
  ok(offlineRate(mix, now, () => false) === null, "ไม่มีชนิดไหนในวงบอท → null");
  ok(offlineRate(ks(OFFLINE_MIN_KILLS, 5, "a", now + 60_000), now, all) === null, "เวลาอนาคต (ข้อมูลเพี้ยน) → ไม่นับ");
  r = offlineRate(ks(500, 1), now, all);
  ok(!!r && r.mobs.length === 200, "เก็บมอนไม่เกิน 200 รายการ", r?.mobs.length);
}

group("offlineKills ตามอัตรา");
ok(offlineKills(3_600_000) === Math.floor(3600 / B), "ไม่ส่งอัตรา = ค่ากลางเดิม (ข้อมูลบอทออฟไลน์ก่อนอัปเดต)");
ok(offlineKills(3_600_000, B * 4) === Math.floor(3600 / (B * 4)), "อัตราจริงช้ากว่า 4 เท่า → ได้ 1/4");
ok(offlineKills(3_600_000, 0.001) === Math.floor(3600 / B), "อัตราเร็วผิดปกติ → ไม่เกินค่ากลาง");

group("MapRoom: จำการฆ่าตอน auto → บอทออฟไลน์ใช้อัตราจริง");
function mk() {
  const mkSt = (): any => ({ bind: () => mkSt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => mkSt(), batch: async () => [] } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: any[] = [];
  const st = newStats(), der = derive(20, st, NO_GEAR);
  const p: Record<string, any> = { id: "p1", kind: "player", name: "t", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false, ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, st: { ...st }, points: 0, gear: NO_GEAR, money: 1000, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", bot: { ready: true, day: 1, usedMs: 0, offAt: 0, off: null } };
  room.players.set("p1", p);
  room.spawnMobs();
  return { room, p, log };
}
await (async () => {
  const { room, p } = mk();
  const m0: any = [...room.mobs.values()].find((m: any) => !MOBS[m.type].boss && !MOBS[m.type].dummy && !MOBS[m.type].bossFight && MOBS[m.type].exp > 0);
  p.x = m0.x; p.y = m0.y;
  const kill = (t: number) => { m0.alive = true; m0.hp = 0; room.killMob(m0, p, t); };
  p.auto = false;
  kill(now - 5000);
  ok(!(p.autoKills?.length), "ปิด auto: ไม่จำการฆ่า");
  p.auto = true; p.autoCenter = { x: p.x, y: p.y };
  for (let i = 0; i < 10; i++) kill(now - (9 - i) * 30_000);   // 10 ตัวใน 4.5 นาที
  ok(p.autoKills?.length === 10 && p.autoKills.every((k: any) => k.type === m0.type), "เปิด auto: จำการฆ่า 10 ตัว", p.autoKills?.length);
  m0.alive = true; m0.hp = m0.maxHp;
  p.bot = { day: room.botDay?.(now) ?? 0, usedMs: 0, offAt: 0, off: null, ready: true, lastAt: now, savedAt: now };
  room.botSave = async () => {};
  await room.botGoOffline(p, now);
  const off = p.bot.off;
  ok(!!off && off.mobs.length === 10 && off.mobs.every((t: string) => t === m0.type), "ออกเกม: บันทึกมอนที่ฆ่าจริง", off?.mobs);
  ok(!!off && Math.abs(off.spk - Math.max(B, 270 / 9)) < 1e-6, "ออกเกม: อัตรา = เวลา ÷ จำนวนช่วงที่ฆ่า (ไม่เร็วกว่าค่ากลาง)", off?.spk);

  const q = mk();
  q.p.auto = true; q.p.autoCenter = { x: q.p.x, y: q.p.y };
  q.p.bot = { day: 0, usedMs: 0, offAt: 0, off: null, ready: true, lastAt: now, savedAt: now };
  q.room.botSave = async () => {};
  await q.room.botGoOffline(q.p, now);
  ok(q.p.bot.off === null && q.p.bot.offAt === 0, "เปิด auto แต่ไม่ได้ฆ่าเลย (ยืนข้างมอนที่ฆ่าไม่ได้) → ไม่มีบอทออฟไลน์", q.p.bot.off);

  // คิดผลด้วยอัตราจริง
  const s = mk();
  const offR = { map: "ban-pak-ao", mobs: [m0.type], leftMs: 10 * 3_600_000, lootOff: [], kinds: null, minTier: 0, minQ: 0, qs: null, vip: false, spk: B * 5 };
  s.room.botSettle(s.p, offR, now - 3_600_000, 1, now);
  const rep = s.log.find((m) => m.t === "bot_report")?.r;
  ok(!!rep && rep.kills === Math.floor(3600 / (B * 5)), "คิดผลออฟไลน์ตามอัตราจริง", rep?.kills);
})();

group("ตายใน PK: เบี้ยหายไป ไม่ให้คนฆ่า (ดูเพิ่ม test_pk_channel)");
{
  const src = (await import("node:fs")).readFileSync("server/src/MapRoom.ts", "utf8");
  ok(src.includes("q.money -= loss; q.saved = null;") && !/p\.money \+= loss/.test(src), "ไม่มีการโอนเบี้ยให้คนฆ่า");
}

console.log(`\nsecurity C: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
