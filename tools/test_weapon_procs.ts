// เทสต์ผลพิเศษของอาวุธตอนตีสำเร็จ (shared/weaponProcs.ts + MapRoom.weaponProc) ที่ระดับห้องจำลองในโหนด
// รัน: node tools/run_test_weapon_procs.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, MOBS, STAT_START } from "../shared/game";
import { CLASS_PROCS, procOf, rollProc } from "../shared/weaponProcs";
import { isStunImmune } from "../shared/effectConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
type Msg = Record<string, any> & { t: string };

// ---- ฟังก์ชันล้วน
group("rollProc / procOf");
ok(procOf(null) === null && procOf(undefined) === null && procOf("nope") === null && procOf("muay") === CLASS_PROCS.muay, "ไม่มีอาชีพ/อาชีพแปลก = ไม่มีผล · อาชีพจริง = ตามตาราง");
ok(rollProc("muay", 0)?.id === "quake" && rollProc("muay", CLASS_PROCS.muay.chance - 1e-9)?.id === "quake" && rollProc("muay", CLASS_PROCS.muay.chance) === null && rollProc("muay", 0.99) === null, "สุ่ม: ต่ำกว่าโอกาส = ติด · เท่ากับ/สูงกว่า = ไม่ติด");
ok(Object.values(CLASS_PROCS).every((p) => p.chance > 0 && p.chance <= 0.2 && p.name.length > 0), "โอกาสทุกอาชีพอยู่ในช่วงอ่อน (≤ 20%)");

const T = Date.now();
function makeRoom(cls: string | null) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  room.spawnMobs();
  const log: Msg[] = [];
  const der = derive(20, { str: STAT_START, agi: STAT_START, vit: STAT_START, int: STAT_START, dex: STAT_START, luk: STAT_START });
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: "u1", x: 5, y: 5, hp: 999, maxHp: 999, sp: 10, maxSp: 50, level: 20, dead: false, cls,
    ws: { send: (s: string) => log.push(JSON.parse(s)) }, der: { ...der, crit: 0, atk: 100, ratk: 100, hit: 999, aspdMs: 1000 }, coat: null,
    path: [], nextStepAt: 0, nextAttackAt: 0, target: null, auto: false, quests: { active: {}, done: [] }, inv: new Map(), items: [], gearV: 1, gearRemoved: new Set(), skillReady: {}, skill: null,
  };
  room.players.set(p.id, p);
  room.stats = () => ({});
  room.procRng = () => 0;   // ติดเสมอ
  const crab = [...room.mobs.values()].find((x: Record<string, any>) => x.type === "mud_crab") as Record<string, any>;
  crab.hp = crab.maxHp = 1e7; crab.x = 6; crab.y = 6;
  return { room, p, log, crab };
}
const pick = (log: Msg[], t: string) => log.filter((m) => m.t === t);
const fxOf = (m: Record<string, any>, kind: string) => (m.fx ?? []).find((s: { kind: string }) => s.kind === kind);

group("มวย: หมัดสะเทือน = มึน");
{ const { room, p, log, crab } = makeRoom("muay");
  room.attack(p, crab, T);
  const pr = pick(log, "proc");
  ok(pr.length === 1 && pr[0].id === "quake" && pr[0].src === "p1" && pr[0].dst === crab.id && pr[0].name === CLASS_PROCS.muay.name && pr[0].color === CLASS_PROCS.muay.color, "ประกาศ proc ให้ client", pr);
  const st = fxOf(crab, "stun");
  ok(!!st && st.until - T <= 800 + 50 && st.until - T >= 700, "มอนติดมึน ~0.8 วิ", st);
}
group("ปืน: เจาะเกราะ = เกราะแตก 15%");
{ const { room, p, log, crab } = makeRoom("gun");
  room.attack(p, crab, T);
  const st = fxOf(crab, "armor_break");
  ok(pick(log, "proc")[0]?.id === "pierce" && st?.power === 15 && st.until - T <= 5050, "เกราะแตก power 15 นาน ~5 วิ", st);
}
group("ดาบคู่: แผลเลือด = พิษ 12% ของ ATK");
{ const { room, p, log, crab } = makeRoom("twinblade");
  room.attack(p, crab, T);
  const st = fxOf(crab, "poison");
  ok(pick(log, "proc")[0]?.id === "bleed" && st?.power === 12 && st.by === "p1", "พิษ: ดาเมจต่อวินาที = 12% ของ ATK 100 = 12 · ผู้ฆ่าเป็นคนตี", st);
}
group("จอมเวท: ดูดมานา = คืน SP 3%");
{ const { room, p, log, crab } = makeRoom("mage");
  room.attack(p, crab, T);
  ok(pick(log, "proc")[0]?.id === "siphon" && p.sp === 12, "SP 10 → 12 (3% ของ 50 = 1.5 ปัด 2)", p.sp);
  const full = makeRoom("mage"); full.p.sp = 50; full.room.attack(full.p, full.crab, T);
  ok(pick(full.log, "proc").length === 0 && full.p.sp === 50, "SP เต็มแล้ว = ไม่ติด ไม่ประกาศ");
}
group("เงื่อนไขที่ไม่ติด");
{ const a = makeRoom(null); a.room.attack(a.p, a.crab, T);
  ok(pick(a.log, "proc").length === 0 && !fxOf(a.crab, "stun"), "ยังไม่มีอาชีพ (ตัวเริ่มต้น): ไม่มีผลพิเศษ");
  const b = makeRoom("muay"); b.room.procRng = () => 0.99; b.room.attack(b.p, b.crab, T);
  ok(pick(b.log, "proc").length === 0 && !fxOf(b.crab, "stun"), "สุ่มไม่ติด = ไม่มีผล");
  const c = makeRoom("muay"); c.p.der.hit = -999; c.p.der.crit = 0;
  const hitsBefore = pick(c.log, "hit").length; c.room.attack(c.p, c.crab, T);
  const h = pick(c.log, "hit").slice(hitsBefore)[0];
  if (h?.miss) ok(pick(c.log, "proc").length === 0, "ตีพลาด = ไม่ติด");
  const boss = Object.entries(MOBS).find(([k, d]) => isStunImmune(d as never, k));
  if (boss) { const d = makeRoom("muay"); const bm = [...d.room.mobs.values()].find((x: Record<string, any>) => x.type === boss[0]) as Record<string, any> | undefined;
    if (bm) { bm.hp = bm.maxHp = 1e7; bm.x = 6; bm.y = 6; d.room.attack(d.p, bm, T); ok(pick(d.log, "proc").length === 0 && !fxOf(bm, "stun"), "มอนที่กันมึนได้ (บอส): ไม่ติด ไม่ประกาศ"); } }
  const e = makeRoom("muay"); e.crab.hp = 1; e.room.attack(e.p, e.crab, T);
  ok(pick(e.log, "proc").length === 0, "ตีจนมอนตาย: ไม่ติดผลพิเศษ (ไม่มีประโยชน์)");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
