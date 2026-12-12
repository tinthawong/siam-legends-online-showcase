// เทสต์ช่อง PK (ผู้ใช้สั่ง 2026-10-21): ตีผู้เล่นได้เฉพาะช่อง PK · ห้ามปาร์ตี้/กิลด์เดียวกัน/เมืองหลัก/เลเวล < 30 · ล้มได้เบี้ย 1% (ไม่เกิน 10,000)
// รัน: node <runt.mjs> tools/test_pk_channel.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { SKILLS } from "../shared/skills";
import { LEARNABLE } from "../shared/skillData";
import { PK_SKILL_CAP_PCT, PK_NORMAL_CAP_PCT, pkDefense, CHANNEL_COUNT, PK_CHANNEL, normChannel, pkMoneyLoss, isPkChannel, leastChannel, pickChannel, autoChannel, channelLabel } from "../shared/channelConfig";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
ok(PK_CHANNEL === CHANNEL_COUNT + 1 && normChannel(PK_CHANNEL) === PK_CHANNEL && normChannel(PK_CHANNEL + 1) === 1, "ช่อง PK = CH16 · ช่องเกิน = CH1");
ok(pkMoneyLoss(50_000) === 500 && pkMoneyLoss(5_000_000) === 10_000 && pkMoneyLoss(50) === 0, "เสียเบี้ย 1% ไม่เกิน 10,000");

const mkSt = (): any => ({ bind: () => mkSt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
function mk(map: string, ch: number) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => mkSt(), batch: async () => [] } } as never) as unknown as Record<string, any>;
  room.map = getMap(map); room.channel = ch;
  const logs: Record<string, any[]> = {};
  const mkP = (id: string, level: number, money: number) => {
    const st = newStats(), der = derive(level, st, NO_GEAR); logs[id] = [];
    const p: Record<string, any> = { id, kind: "player", name: id, userId: "u-" + id, x: 10, y: 10, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level, dead: false,
      ws: { send: (s: string) => logs[id].push(...[].concat(JSON.parse(s))) }, der, st, points: 0, gear: NO_GEAR, money, quests: { active: {}, done: [] }, inv: new Map(), items: [], equip: {}, exp: 0, path: [], target: null, auto: false, skillReady: {}, party: null, dashEndAt: 0, nextAttackAt: 0, cls: null };
    room.players.set(id, p); return p;
  };
  return { room, mkP, logs };
}
{
  const { room, mkP, logs } = mk("peat", PK_CHANNEL);
  const a = mkP("a", 60, 0), b = mkP("b", 40, 100_000);
  b.x = 11; b.y = 10;
  ok(room.pkBlock(a, b) === null, "ช่อง PK นอกเมือง = ตีได้");
  b.hp = 1; a.target = `pk:${b.id}`;
  for (let t = 0; t < 50 && !b.dead; t++) room.pkTick(a, 1_000_000 + t * 2000);
  ok(b.dead === true, "ตีจนล้ม", { hp: b.hp });
  ok(b.money === 99_000 && a.money === 0, "คนตายเสียเบี้ย 1% · คนล้มไม่ได้รับ (เบี้ยหายไป · ชุด C)", [a.money, b.money]);
  ok(logs.a.some((m) => m.t === "notice" && /ล้ม b ได้/.test(m.text)) && logs.b.some((m) => m.t === "dead" || (m.t === "notice" && /ถูก a ล้ม/.test(m.text))), "แจ้งทั้งคนฆ่าและคนตาย");
  const tRev = Date.now();
  room.revivePlayer(b, tRev);
  ok(!b.dead && b.pkShieldUntil === tRev + 5000 && b.graceUntil >= tRev + 5000 && /เกราะอมตะ/.test(room.pkBlock(a, b) ?? ""), "ตายจาก PK แล้วเกิดใหม่ = เกราะอมตะ 5 วิ (ผู้เล่น+มอนตีไม่ได้)", [b.pkShieldUntil, room.pkBlock(a, b)]);
  ok(logs.b.some((m) => m.t === "notice" && /เกราะอมตะ 5 วินาที/.test(m.text)), "แจ้งเกราะอมตะ");
  { const hp0 = a.hp; room.pkDamage(b, a, 50, false, false, Date.now());   // คนมีเกราะไปตีคนอื่น = เกราะหายทันที (ผู้เล่นแจ้ง 2026-10-31)
    ok(a.hp < hp0 && b.pkShieldUntil === 0 && room.pkBlock(a, b) === null && logs.b.some((m) => m.t === "notice" && /เกราะอมตะหายแล้ว/.test(m.text)), "มีเกราะแล้วตีผู้เล่น = เกราะหาย ถูกตีกลับได้ทันที", [a.hp, hp0, b.pkShieldUntil]);
    a.hp = hp0; }
  b.pkShieldUntil = Date.now() - 1;
  ok(room.pkBlock(a, b) === null, "หมดเกราะ = ตีได้อีก");
  b.dead = true; b.pkDied = false; room.revivePlayer(b, tRev + 60_000);
  ok(b.pkShieldUntil < tRev + 60_000, "ตายจากอย่างอื่น (ไม่ใช่ PK) = ไม่มีเกราะ");
  {   // ตายจาก PK ครบ 3 ครั้ง = คืนชีพที่เดิมไม่ได้ ต้องกลับเมือง · กลับเมืองแล้วนับใหม่ (ผู้ใช้สั่ง 2026-10-31)
    const v = mkP("v", 40, 1_000_000), k = mkP("k", 60, 0); v.x = 11; v.y = 10;
    const killV = async () => { v.pkShieldUntil = 0; v.hp = 1; room.pkDamage(k, v, 999, false, false, Date.now()); };
    const offer = () => [...logs.v].reverse().find((m) => m.t === "revive_offer");
    for (let i = 1; i <= 2; i++) { await killV(); ok(v.dead && !offer()?.pkTown, `ตาย PK ครั้งที่ ${i}: คืนชีพที่เดิมได้`, offer()); await room.revivePaid(v, { reqId: "r" + i }, Date.now()); ok(!v.dead, `ครั้งที่ ${i} คืนชีพที่เดิมแล้ว`); }
    await killV();
    ok(v.dead && offer()?.pkTown === true, "ตาย PK ครั้งที่ 3: หน้าต่างบอกต้องกลับเมือง", offer());
    await room.revivePaid(v, { reqId: "r3" }, Date.now());
    ok(v.dead && [...logs.v].reverse().find((m) => m.t === "revive_error")?.code === "PK_TOWN", "ครั้งที่ 3 กดคืนชีพที่เดิม = ปฏิเสธ PK_TOWN");
    room.warp = async () => {}; room.returnToTown(v, Date.now());
    ok(v.pkDeaths === 0, "กลับเมืองแล้ว นับใหม่", v.pkDeaths);
    room.players.delete("v"); room.players.delete("k");
  }
  const c = mkP("c", 50, 0); c.party = { members: ["u-a", "u-c"] }; a.party = c.party;
  ok(/ปาร์ตี้/.test(room.pkBlock(a, c) ?? ""), "ปาร์ตี้เดียวกันตีไม่ได้");
  const d = mkP("d", 50, 0); a.gTag = "SL"; d.gTag = "SL";
  ok(/กิลด์/.test(room.pkBlock(a, d) ?? ""), "กิลด์เดียวกันตีไม่ได้");
  const e = mkP("e", 25, 0);
  ok(/Lv\.30/.test(room.pkBlock(a, e) ?? ""), "เลเวลต่ำกว่า 30 ตีไม่ได้");
}
{
  const { room, mkP } = mk("nakhon-suwan", PK_CHANNEL);
  const a = mkP("a", 60, 0), b = mkP("b", 60, 0);
  ok(/เมืองหลัก/.test(room.pkBlock(a, b) ?? ""), "เมืองหลักตีกันไม่ได้");
}
{
  const { room, mkP } = mk("peat", 3);
  const a = mkP("a", 60, 0), b = mkP("b", 60, 0);
  ok(/ช่อง PK/.test(room.pkBlock(a, b) ?? ""), "ช่องปกติตีผู้เล่นไม่ได้");
  ok(room.dropMult(a, Date.now()) === 1, "ช่องปกติ ดรอปไม่คูณ");
}
{
  const { room, mkP } = mk("peat", PK_CHANNEL);
  const a = mkP("a", 60, 0);
  ok(room.dropMult(a, Date.now()) === 1.25, "ช่อง PK ดรอป x1.25 (ผู้ใช้สั่ง 2026-11-01)");
}
{   // บอทตีผู้เล่น (ช่อง PK): หาผู้เล่นที่ตีได้ในวงก่อนมอน · ปิดตั้งค่า pk = ไม่ตีผู้เล่น · ปาร์ตี้เดียวกันไม่เลือก
  const { room, mkP } = mk("peat", PK_CHANNEL);
  const a = mkP("a", 60, 0), b = mkP("b", 60, 0), c = mkP("c", 60, 0);
  b.x = 11; c.x = 9; c.party = { members: ["u-a", "u-c"] }; a.party = c.party;
  a.auto = true; a.autoCenter = { x: 10, y: 10 }; a.autoRadius = 4; a.autoSkip = new Set();
  room.updatePlayer(a, 1_000_000);
  ok(a.target === "pk:b", "บอทเลือกผู้เล่นที่ตีได้ (ข้ามปาร์ตี้)", a.target);
  b.x = 17;
  room.updatePlayer(a, 1_002_000);
  ok(!String(a.target ?? "").startsWith("pk:"), "เป้าออกนอกวงบอท = เลิกไล่", a.target);
}
{
  const { room, mkP } = mk("peat", PK_CHANNEL);
  const a2 = mkP("a2", 60, 0), b = mkP("b", 60, 0); b.x = 11;
  a2.auto = true; a2.autoPk = false; a2.autoCenter = { x: 10, y: 10 }; a2.autoSkip = new Set();
  room.updatePlayer(a2, 1_000_000);
  ok(!String(a2.target ?? "").startsWith("pk:"), "ปิดตีผู้เล่นในบอท = ไม่เลือกผู้เล่น", a2.target);
}
{   // บอทตั้งตีมอนอย่างเดียว แต่ค้างเป้าผู้เล่นอยู่ก่อน (เล็งไว้ก่อนเปิดบอท / ค่าบอทมาช้า) = เลิกไล่ ไม่ตีคน (ผู้เล่นแจ้ง 2026-10-30)
  const { room, mkP } = mk("peat", PK_CHANNEL);
  const a3 = mkP("a3", 60, 0), b = mkP("b", 60, 0); b.x = 11;
  a3.auto = true; a3.autoPk = undefined; a3.autoCenter = { x: 10, y: 10 }; a3.autoSkip = new Set();
  room.updatePlayer(a3, 1_000_000);
  ok(a3.target === "pk:b", "ยังไม่ได้ค่าบอท (ค่าเริ่มต้นตีคนด้วย) = เล็งผู้เล่น", a3.target);
  const hp0 = b.hp;
  a3.autoPk = false;   // ค่าบอท "ตีมอนอย่างเดียว" มาถึงทีหลัง
  room.updatePlayer(a3, 1_002_000);
  ok(!String(a3.target ?? "").startsWith("pk:") && b.hp === hp0, "ค่าบอทมาถึง = เลิกเป้าผู้เล่นทันที ไม่ตี", { t: a3.target, hp: b.hp, hp0 });
  const m4 = mkP("m4", 60, 0); m4.target = "pk:b";   // ตีคนเอง (ไม่ได้เปิดบอท) ยังตีได้ตามเดิม
  m4.autoPk = false; room.updatePlayer(m4, 1_004_000);
  ok(m4.target === "pk:b", "ไม่ได้เปิดบอท: เล็งคนเองยังไล่ต่อ", m4.target);
}
{   // สกิลใส่ผู้เล่น: กดสกิลตอนเล็งผู้เล่น → ใช้เมื่ออยู่ในระยะ หัก SP + ลดเลือดผู้เล่น
  const { room, mkP, logs } = mk("peat", PK_CHANNEL);
  const a = mkP("a", 60, 0), b = mkP("b", 60, 0);
  b.x = 11;
  const sk = Object.values(SKILLS)[0];
  ok(room.pkSkillAim(a, sk.id, "b") === true && a.target === "pk:b" && a.skill === sk.id, "กดสกิลใส่ผู้เล่น = ตั้งเป้า+สกิลค้าง");
  const hp0 = b.hp, sp0 = a.sp;
  room.pkTick(a, 2_000_000);
  ok(a.sp === sp0 - sk.sp && (logs.a.some((m) => m.t === "skill_hit" && m.dst === "b")), "ใช้สกิลกับผู้เล่นแล้ว (หัก SP · ส่ง skill_hit)", [a.sp, sp0]);
  ok(b.hp <= hp0, "เลือดผู้เล่นลด (หรือหลบ)", [b.hp, hp0]);
  const e = mkP("e", 25, 0);
  ok(room.pkSkillAim(a, sk.id, "e") === true && a.target === "pk:b" && logs.a.some((m) => m.t === "notice" && /Lv\.30/.test(m.text)), "สกิลใส่ผู้เล่นที่ตีไม่ได้ = แจ้งเหตุผล ไม่เปลี่ยนเป้า");
}
{   // บอทยิงคนอย่างเดียว (2026-10-22): ไม่เลือกมอนเป็นเป้าในช่อง PK
  const { room, mkP } = mk("peat", PK_CHANNEL);
  const a = mkP("a", 60, 0); a.auto = true; a.autoPkOnly = true; a.autoCenter = { x: 10, y: 10 }; a.autoSkip = new Set();
  const mob = [...room.mobs.values()][0];
  if (mob) { mob.x = 11; mob.y = 10; a.target = mob.id; }
  room.updatePlayer(a, 1_000_000);
  ok(!a.target || String(a.target).startsWith("pk:"), "ยิงคนอย่างเดียว: ไม่ตีมอน (เลิกเป้ามอนที่ค้าง)", a.target);
}
{   // เพดานดาเมจสกิลใส่ผู้เล่น 15% ของเลือดสูงสุด (2026-10-22)
  const { room, mkP } = mk("peat", PK_CHANNEL);
  const a = mkP("a", 60, 0), b = mkP("b", 60, 0); b.x = 11;
  const hp0 = b.hp;
  room.pkDamage(a, b, 10_000_000, false, false, 1_000_000, undefined, true);
  const big = hp0 - b.hp;
  ok(big <= Math.ceil(b.maxHp * PK_SKILL_CAP_PCT / 100), "สกิลแรงมาก: ไม่เกินเพดานแข็ง (ไม่ตายทีเดียว)", [big, b.maxHp]);
  b.hp = hp0; room.pkDamage(a, b, 100, false, false, 1_000_000, undefined, true);
  ok(hp0 - b.hp >= 20 && hp0 - b.hp <= 30, "สกิลเบา: ไม่เกินดาเมจจริง × 30%", hp0 - b.hp);
  const mid = (n: number, skill: boolean) => { b.hp = b.maxHp = 100_000; room.pkDamage(a, b, n, false, false, 1_000_000, undefined, skill); return 100_000 - b.hp; };
  const r = mid(160_000, true) / mid(40_000, true);
  ok(r > 1.9 && r < 2.3, "พลัง ×4 = ดาเมจ ~×2.1 (ATK มีผลชัด)", r);
  b.maxHp = hp0; b.hp = hp0; room.pkDamage(a, b, 10_000_000, false, false, 1_000_000);
  ok(hp0 - b.hp <= Math.ceil(b.maxHp * PK_NORMAL_CAP_PCT / 100), "ตีธรรมดาแรงแค่ไหนไม่เกินเพดานแข็ง", [hp0 - b.hp, b.maxHp]);
}
{   // สมดุลอาชีพใน PK (2026-10-25): หมัดถึก · แอสหลบ/รับแรง · ปืนตีแรงรับแรง · ฤๅษีตีเบา
  const { room, mkP } = mk("peat", PK_CHANNEL);
  const a = mkP("a", 60, 0), b = mkP("b", 60, 0); b.x = 11; b.maxHp = 100_000;
  const hit = (ac: string | null, bc: string | null) => { a.cls = ac; b.cls = bc; b.hp = b.maxHp; const r = Math.random; Math.random = () => 0.99; room.pkDamage(a, b, 10_000, false, false, 1_000_000); Math.random = r; return b.maxHp - b.hp; };
  const base = hit(null, null), C = ["muay", "twinblade", "gun", "mage"];
  ok(C.every((x) => C.every((y) => x === y || (y === "twinblade" ? true : hit(x, y) === base))), "ไม่มีตัวคูณอาชีพ/แพ้ทาง (2026-10-26): ทุกคู่ดาเมจเท่ากัน", C.map((x) => C.map((y) => hit(x, y))));
  a.cls = null; b.cls = "twinblade"; let dodged = 0;
  for (let i = 0; i < 400; i++) { b.hp = b.maxHp; room.pkDamage(a, b, 10_000, false, false, 1_000_000); if (b.hp === b.maxHp) dodged++; }
  ok(dodged > 30 && dodged < 95, "แอสหลบใน PK ~15%", dodged);
  ok(pkDefense({ defPct: 38.9, defBonus: 50 }).defPct === 48.9 && pkDefense({ defPct: 38.9, defBonus: 50 }).defBonus === 0 && pkDefense({ defPct: 85, defBonus: 100 }).defPct === 90, "PK: VIT 10 แต้ม = ลดดาเมจ 1% (VIT 100 = +10%) · เพดาน 90%");
}
{   // สกิลพุ่งของมวย/ดาบคู่ใส่ผู้เล่น: ตัวพุ่งเข้าประชิดจริง (2026-10-22)
  const cands = ["muay_kacha_a1", "muay_tiger_t1", "muay_chi_a1", "twin_naga_a3", "dual_v1_a3"];
  let done = false;
  for (const id of cands) {
    const d = (LEARNABLE as any[]).find((x) => x.id === id); if (!d) continue;
    for (const cls of ["muay", "twinblade", "dual"]) {
      const { room, mkP, logs } = mk("peat", PK_CHANNEL);
      const a = mkP("a", 60, 0), b = mkP("b", 60, 0);
      a.cls = cls; a.skl = { levels: { [id]: 1 }, spent: 0 }; a.sp = 9999; if (d.path) a.pathSt = { path: { id: d.path }, bonus: {} };
      const sp = room.map.spawn, dx = [3, -3, 0, 0].find((k) => room.map.isWalkable(sp.x + k, sp.y)) ?? 3;   // ช่องเดินได้ (ยิงไกลต้องเห็นเป้า)
      a.x = sp.x; a.y = sp.y; b.x = sp.x + dx; b.y = sp.y;
      a.target = `pk:${b.id}`; a.skill = id;
      if (!room.pkCast(a, b, 2_000_000)) continue;
      const cast = logs.a.find((m) => m.t === "cast" && m.skill === id);
      ok(!!cast?.to && Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1, `${d.name}: พุ่งเข้าประชิดผู้เล่น`, { pos: [a.x, a.y], to: cast?.to });
      done = true; break;
    }
    if (done) break;
  }
  ok(done, "มีสกิลพุ่งที่ใช้ทดสอบได้");
}
{   // หมอผีสกิลใหม่ใส่ผู้เล่น (ผู้ใช้สั่ง 2026-10-29 "PK ดาเมจโดนคนมั้ย ทำให้โดนด้วย"): โดนเป้า+คนรอบ ๆ · วิญญาณหิวกระหายดูดเลือดคืน · คำสาปติดพิษ
  for (const id of ["shaman_v1_a3", "shaman_v2_a3"]) {
    const { room, mkP } = mk("peat", PK_CHANNEL);
    const a = mkP("a", 120, 0), b = mkP("b", 120, 0), c = mkP("c", 120, 0);
    a.cls = "shaman"; a.skl = { levels: { [id]: 5 }, spent: 0 }; a.sp = 99999; a.hp = Math.round(a.maxHp / 2);
    const sp = room.map.spawn; a.x = sp.x; a.y = sp.y; b.x = sp.x + 3; b.y = sp.y; c.x = sp.x + 4; c.y = sp.y;
    const hb = b.hp, hc = c.hp, ha = a.hp;
    a.target = `pk:${b.id}`; a.skill = id;
    ok(room.pkCast(a, b, 2_000_000) === true, `${id}: ร่ายใส่ผู้เล่นได้`);
    for (let t = 0; t <= 80; t++) room.tickWindups(2_000_000 + t * 100);
    ok(b.hp < hb && c.hp < hc, `${id}: โดนเป้าและผู้เล่นรอบ ๆ`, [hb - b.hp, hc - c.hp]);
    if (id === "shaman_v1_a3") ok(a.hp > ha, "วิญญาณหิวกระหาย: ดูดเลือดจากผู้เล่น", a.hp - ha);
    else ok((b.fx ?? []).some((f: { kind: string }) => f.kind === "poison") && (c.fx ?? []).some((f: { kind: string }) => f.kind === "poison"), "คำสาปทุกข์ทรมาน: ผู้เล่นติดพิษ");
  }
}
{   // ฮีลฤๅษีในช่อง PK (2026-10-25 "ลดฮีลพระ ดีเลย์ฮีล"): ต่อครั้งไม่เกิน 15% ของเลือด · คูลดาวน์ ×2 · ช่องปกติเหมือนเดิม
  const d = LEARNABLE.find((x) => x.id === "hermit_v1_a1")!;
  const heal = (ch: number) => {
    const { room, mkP } = mk("peat", ch);
    const a = mkP("a", 200, 0); a.cls = "mage"; a.der = { ...a.der, matkMin: 13_000, matkMax: 14_000 }; a.maxHp = 15_000; a.hp = 1_000; a.sp = 999;
    room.castLearned(a, null, d, 10, 1_000_000); room.tickWindups(1_010_000);   // ฮีลลงตอนวงบาน (ดีเลย์)
    return { healed: a.hp - 1_000, cd: a.skillReady[d.id] - 1_000_000 };
  };
  const pk = heal(PK_CHANNEL), norm = heal(1);
  ok(pk.healed === Math.ceil(15_000 * 0.17) && norm.healed === 14_000, "ฮีล PK ≤ 17% ของเลือด · ช่องปกติฮีลเต็มเหมือนเดิม", { pk, norm });
  ok(pk.cd === norm.cd * 2 && norm.cd > 0, "คูลดาวน์ฮีลใน PK ×2", { pk: pk.cd, norm: norm.cd });
}


{   // ค่าติดตัวอาชีพ (CLASS_TRAITS 2026-10-26 ทั้งเกม)
  const { room, mkP } = mk("peat", 1);
  const hp: Record<string, number> = {};
  for (const c of [null, "muay", "mage", "twinblade", "gun"]) { const x = mkP("c" + c, 200, 0); x.cls = c; room.recalc(x); hp[String(c)] = x.maxHp; }
  const r = (c: string) => Math.round((hp[c] / hp["null"]) * 100) / 100;
  ok(r("muay") === 1.65 && r("mage") === 1.8 && r("twinblade") === 1.5 && r("gun") === 1, "เลือดตามอาชีพ มวย 1.65 · พระ 1.8 · แอส 1.5 · ปืน 1.0", hp);
}

{   // ค่าติดตัวอาชีพ: ATK / คริ / ตีไว / หลบ / ป้องกัน · ฮีลพระไม่ลดตาม ATK และแรงขึ้น 20%
  const { room, mkP } = mk("peat", 1);
  const D: Record<string, any> = {};
  for (const c of [null, "muay", "mage", "twinblade", "gun"]) { const x = mkP("d" + c, 200, 0); x.cls = c; x.st = { ...x.st, str: 100, int: 100, dex: 50, luk: 30 }; room.recalc(x); D[String(c)] = x.der; }   // ค่าพลังสูงพอให้อัตราส่วนไม่เพี้ยนจากการปัดเศษ
  const n = D["null"];
  ok(Math.abs(D.muay.atk / n.atk - 1.5) < 0.01 && Math.abs(D.twinblade.atk / n.atk - 1.65) < 0.01 && Math.abs(D.gun.atk / n.atk - 1.6) < 0.01 && Math.abs(D.mage.matkMax / n.matkMax - 0.92) < 0.01 && D.mage.mobDmgPct === 15, "ATK มวย 1.5 · แอส 1.65 · ปืน 1.6 · พระ 0.8 (+15% ใส่มอน)", [n.atk, D.muay.atk, D.twinblade.atk, D.gun.atk, n.matkMax, D.mage.matkMax]);
  ok(D.twinblade.crit === Math.min(100, n.crit + 10) && D.gun.crit === Math.min(100, n.crit + 20) && D.muay.crit === n.crit, "คริ แอส +10 · ปืน +20");
  ok(D.twinblade.aspdMs < n.aspdMs && D.gun.aspdMs < n.aspdMs && D.twinblade.flee === Math.round(n.flee * 1.1) && D.gun.flee === Math.round(n.flee * 0.5) && D.muay.flee === Math.round(n.flee * 0.5) && D.mage.flee === n.flee && D.twinblade.aspdMs < D.gun.aspdMs, "ตีไว แอส +15% / ปืน +10% · หลบ แอส +10% · ปืน −50% · มวย −50%");
  ok(D.muay.hit === Math.round(n.hit * 1.4) && D.gun.hit === Math.round(n.hit * 1.2) && D.twinblade.hit === n.hit, "HIT มวย +40% · ปืน +20%", [n.hit, D.muay.hit]);
  {   // ป้องกันอาชีพคิดเป็น % ของ DEF ดิบ (2026-10-26 "คิด % หน้า"): ต้องใส่ชุดถึงมี DEF ดิบ
    const { gearOf } = await import("../shared/equipment");
    const G: Record<string, any> = {};
    for (const c of [null, "muay", "gun", "mage"]) { const x = mkP("g" + c, 250, 0); x.cls = c; x.gear = gearOf({ head_top: "helm_t26", armor: "armor_t26", garment: "cloak_t26", shoes: "shoes_t26" }, { head_top: 25, armor: 25, garment: 25, shoes: 25 }); room.recalc(x); G[String(c)] = x.der; }
    const b = G["null"];
    ok(G.muay.rawDef === Math.round(b.rawDef * 1.2) && G.gun.rawDef === Math.round(b.rawDef * 0.85) && G.mage.rawDef === b.rawDef && G.muay.defPct > G.mage.defPct && G.mage.defPct === b.defPct && b.defPct > G.gun.defPct, "ป้องกัน: มวย DEF ดิบ +20% · พระ 0% · ปืน −15% (แล้วแปลงเป็น %)", [b.rawDef, b.defPct, G.muay.rawDef, G.muay.defPct, G.gun.rawDef, G.gun.defPct]);
  }
}

{   // เพดาน PK ลดตาม ATK อาชีพ (2026-10-26 "มวยแรงไปมาก ๆ"): สกิลแรงมากของมวย ≤ 17.5% · ปืน ≤ 35%
  const { room, mkP } = mk("peat", PK_CHANNEL);
  const a = mkP("a", 60, 0), b = mkP("b", 60, 0); b.x = 11; b.maxHp = 100_000;
  const big = (c: string) => { a.cls = c; b.cls = null; b.hp = b.maxHp; const r = Math.random; Math.random = () => 0.99; room.pkDamage(a, b, 100_000_000, false, false, 1_000_000, undefined, true); Math.random = r; return b.maxHp - b.hp; };
  ok(big("muay") > 34_000 && big("muay") <= 35_000 && big("gun") > 34_000 && big("gun") <= 35_000, "สกิลชนเพดาน: ATK ≥ 1 เพดานเดิม 35% (ปืน ATK 1.4 ไม่ขยาย)", [big("muay"), big("gun")]);
}

{   // DEF หักหลังสุด (2026-10-26 "def ไม่ค่อยมีผล"): DEF 50% = ดาเมจครึ่งเดียว ทั้งตีธรรมดา สกิลชนเพดาน และคริ
  const { room, mkP } = mk("peat", PK_CHANNEL);
  const a = mkP("a", 60, 0), b = mkP("b", 60, 0); b.x = 11; b.maxHp = 100_000;
  const hit = (defPct: number, n: number, skill: boolean, crit = false) => { b.der = { ...b.der, defPct, defBonus: 0 }; b.hp = b.maxHp; const r = Math.random; Math.random = () => 0.99; room.pkDamage(a, b, n, crit, false, 1_000_000, undefined, skill); Math.random = r; return b.maxHp - b.hp; };
  const near = (x: number, y: number) => Math.abs(x / y - 0.5) < 0.02;
  ok(near(hit(50, 20_000, false), hit(0, 20_000, false)) && near(hit(50, 100_000_000, true), hit(0, 100_000_000, true)) && near(hit(50, 20_000, false, true), hit(0, 20_000, false, true)), "DEF 50% ลดดาเมจครึ่งจริง (ตีธรรมดา · สกิลชนเพดาน · คริ)", [hit(50, 20_000, false), hit(0, 20_000, false), hit(50, 1e8, true), hit(0, 1e8, true)]);
}

{   // เจาะเกราะใน PK (2026-10-26): ปืนติดตัวครึ่งแรง (7.5) · ไม่ซ้อน · ลด DEF ผู้เล่นจริง
  const { room, mkP } = mk("peat", PK_CHANNEL);
  const a = mkP("a", 250, 0), b = mkP("b", 250, 0); b.x = 11; a.cls = "gun"; a.der = { ...a.der, hit: 9999 }; 
  { const { gearOf } = await import("../shared/equipment"); b.gear = gearOf({ head_top: "helm_t26", armor: "armor_t26", garment: "cloak_t26", shoes: "shoes_t26" }, { head_top: 25, armor: 25, garment: 25, shoes: 25 }); b.level = 250; room.recalc(b); }
  const def0 = b.der.defPct;
  room.procRng = () => 0;   // ติดทุกครั้ง
  const r = Math.random; Math.random = () => 0.5; room.pkHit(a, b, 1_000_000); Math.random = r;
  const brk = (b.fx ?? []).filter((x: any) => x.kind === "armor_break");
  ok(brk.length === 1 && brk[0].power === 7.5, "ปืนเจาะเกราะผู้เล่น 7.5 (ครึ่งของ 15)", brk);
  room.pkHit(a, b, 1_000_100); room.pkHit(a, b, 1_000_200);
  const brk2 = (b.fx ?? []).filter((x: any) => x.kind === "armor_break");
  ok(brk2.length === 1 && brk2[0].stacks === 1, "ไม่ซ้อน (ยังชั้นเดียว)", brk2);
  ok(def0 > 10 && Math.abs(def0 - b.der.defPct - 7.5) < 0.2, "DEF ผู้เล่นลดลง 7.5 จุดจริง", [def0, b.der.defPct]);
}

{   // พระ: ดาเมจใส่มอน +15% ไม่ใช้กับผู้เล่น (PK หักออก) · ฮีลไม่เพิ่มตาม · ช่องบัฟ 4
  const { loadCap } = await import("../shared/skillLoadout");
  ok(loadCap("buff", "mage") === 4 && loadCap("buff", "gun") === 2 && loadCap("buff") === 2, "ช่องบัฟ: พระ 4 · อาชีพอื่น 2");
  const { room, mkP } = mk("peat", PK_CHANNEL);
  const a = mkP("a", 60, 0), b = mkP("b", 60, 0); b.x = 11; b.maxHp = 100_000;
  const hit = (raw: number) => { b.hp = b.maxHp; const r = Math.random; Math.random = () => 0.99; room.pkDamage(a, b, raw, false, false, 1_000_000); Math.random = r; return b.maxHp - b.hp; };
  a.der = { ...a.der, mobDmgPct: 0 }; const base = hit(10_000);
  a.der = { ...a.der, mobDmgPct: 15 }; const withBonus = hit(11_500);   // ATK ที่บวกโบนัสใส่มอนแล้ว
  ok(Math.abs(withBonus - base) <= 2, "PK: หักโบนัสดาเมจใส่มอนออก (ผู้เล่นไม่โดนแรงขึ้นจากบัฟ)", [base, withBonus]);
  const { classHealMatk } = await import("../shared/game");
  const h = classHealMatk({ matkMin: 920, matkMax: 920, mobDmgPct: 15 }, "mage");   // 1000 × ATK 0.8 × ใส่มอน 1.15
  ok(h.matkMin === 1200, "ฮีลพระไม่เพิ่มตามโบนัสใส่มอน (1000 × ฮีล +20%)", h);
}

// CH10 = ช่อง PK ที่สอง (ผู้ใช้สั่ง 2026-10-30) · ระบบไม่พาเข้าเอง
{
  ok(isPkChannel(10) && isPkChannel(PK_CHANNEL) && !isPkChannel(9) && channelLabel(10) === "CH10 PK", "CH10 เป็นช่อง PK");
  const counts = Array.from({ length: CHANNEL_COUNT }, (_, i) => (i === 9 ? 0 : 50));
  ok(leastChannel(counts) !== 10 && autoChannel(counts.map(() => 0), 15, () => 0.45) !== 10, "เข้าแมพเอง (ไม่เลือกช่อง) ไม่พาไป CH10", [leastChannel(counts)]);
  ok(pickChannel(10, counts) === 10 && pickChannel(3, counts.map((_, i) => (i === 9 ? 0 : 100))) !== 10, "เลือก CH10 เองได้ · ช่องเต็มไม่ถูกย้ายไป CH10");
  const { room, mkP } = mk("peat", 10);
  const a = mkP("a", 60, 0), b = mkP("b", 60, 0); b.x = 11;
  ok(room.pkBlock(a, b) === null, "CH10 ตีผู้เล่นได้");
}
// บอทโหมด "ตีเฉพาะมอนและคนที่ตีก่อน" (ผู้ใช้สั่ง 2026-10-30)
{
  const { room, mkP } = mk("peat", PK_CHANNEL);
  const a = mkP("a", 60, 0), b = mkP("b", 60, 0), c = mkP("c", 60, 0);
  b.x = 11; c.x = 12; a.auto = true; a.autoPkRevenge = true; a.autoR = undefined;
  room.autoR = () => 12;
  ok(room.nearestFoe(a) === null, "ยังไม่มีใครตี = ไม่ตีคน");
  room.pkDamage(c, a, 10, false, false, Date.now());
  ok(room.nearestFoe(a) === "c", "c ตีเราก่อน → บอทเลือกตีสวน c (ไม่ใช่ b ที่ใกล้กว่า)", room.nearestFoe(a));
  a.pkHitBy.set("c", Date.now() - 31_000);
  ok(room.nearestFoe(a) === null, "เกิน 30 วิ = เลิกนับ");
  a.autoPkRevenge = false;
  ok(room.nearestFoe(a) === "b", "โหมดปกติ = ตีคนใกล้สุด");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
