// มอนซากประตูลม (heaven9_windgate_pack ผู้ใช้ส่ง 2026-11-26): mob121–126 Lv370–385 · ท่าตาม role · บอสพระพาย 4 ท่า + เรียกครุฑ 50% + พิโรธ 30% ลมพัดทั้งลาน
// รัน: node tools/run_test_wind_gate_mobs.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { ITEMS } from "../shared/items";
import { sellPriceOf } from "../shared/lootSell";
import { MOB_RAGE, MOB_RAGE_WIND, MOB_SKILLS, MOB_SKILL_LOOP, MOB_SUMMON } from "../shared/mobSkills";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const r = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
const sent: any[] = [];
r.map = getMap("wind-gate"); r.broadcast = (m: any) => { sent.push(m); }; r.send = () => {}; r.recalc = () => {}; r.stats = () => ({}); r.save = async () => {};
const cheb = (a: any, b: any) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

const WANT: [string, number, boolean][] = [["wind_garuda", 370, false], ["conch_giant", 372, false], ["wind_flag_spirit", 375, false], ["golden_wheel_asura", 378, false], ["wind_gate_golem", 381, false], ["phraphai_wind_god", 385, true]];
for (const [id, lv, boss] of WANT) {
  const d = MOBS[id];
  ok(!!d && d.level === lv && !!d.boss === boss && d.fierce === true, `${id} Lv${lv}${boss ? " บอส" : ""} มอนโหด`, d?.level);
  ok(!!d?.drop && !!ITEMS[d.drop.item]?.icon && (sellPriceOf(d.drop.item) ?? 0) > 0, `${id} มีวัตถุดิบดรอป ขายได้`, d?.drop);
  ok((d?.maxHp ?? 0) > 0 && (d?.atk ?? 0) > 0 && (d?.exp ?? 0) > 0, `${id} มีเลือด/ดาเมจ/EXP`);
}
ok(MOBS.phraphai_wind_god.noShadow === true && MOBS.phraphai_wind_god.respawnMs === 3_600_000, "บอสไม่มีเงา เกิดใหม่ 60 นาที");
ok(MOBS.wind_garuda.exp < MOBS.conch_giant.exp && MOBS.storm_kinnari.exp < MOBS.wind_garuda.exp && MOBS.ramasun_storm_lord.maxHp < MOBS.phraphai_wind_god.maxHp, "แรงกว่าพายุฟ้าม่วง (EXP/เลือดบอส)");
const mi = MOBS.wind_garuda_minion;
ok(!!mi && mi.minion === true && mi.exp === 0 && !mi.drop && mi.name !== MOBS.wind_garuda.name, "ครุฑที่เรียก: minion ไม่ให้ EXP/ของ ชื่อไม่ซ้ำ");

r.spawnMobs();
const mobs = [...(r.mobs as Map<string, any>).values()], per: Record<string, number> = {};
for (const m of mobs) per[m.type] = (per[m.type] ?? 0) + 1;
ok(per.phraphai_wind_god === 1 && WANT.every(([id]) => (per[id] ?? 0) > 0), "เกิดครบ 6 ชนิด บอส 1", per);
ok(mobs.every((m) => r.map.inZone(m.type, m.x, m.y) && r.map.isWalkable(m.x, m.y)), "ทุกตัวอยู่ในเขต เดินได้");
ok(MAPS["wind-gate"].exits.some((e) => e.to === "violet-storm") && MAPS["wind-gate"].exits.some((e) => e.to === "frost-isle" && e.entry === "west") && MAPS["frost-isle"].exits.some((e) => e.to === "wind-gate" && e.entry === "east"), "พายุฟ้าม่วง ↔ ซากประตูลม · ทางขวายังไม่เปิด");

const player = (id: string, x: number, y: number) => {
  const p: Record<string, any> = { id, userId: id, kind: "player", name: id, x, y, hp: 1e9, maxHp: 1e9, dead: false, warping: false, path: [], fx: [], der: { flee: 0, defPct: 0, defBonus: 0, perfectDodge: 0, mdefPct: 0 }, items: [], quests: {}, money: 0 };
  r.players.set(id, p); return p;
};
const mob = (t: string) => mobs.find((m) => m.type === t)!;
const sure = (fn: () => void) => { const real = Math.random; Math.random = () => 0.99; try { fn(); } finally { Math.random = real; } };
const clearAt = (t: string, need: number[][]) => mobs.filter((x) => x.type === t).find((x) => need.every(([dx, dy]) => r.map.isWalkable(x.x + dx, x.y + dy))) ?? mob(t);
{   // ครุฑ: ฟันคู่ 2 ครั้ง
  r.players.clear(); r.stabs = [];
  const m = mob("wind_garuda"), now = 1_000_000, p = player("p", m.x + 1, m.y);
  m.aggro = p.id;
  sure(() => r.mobAttack(m, p, now));
  ok(r.stabs.length === 1, "ครุฑ: ฟันคู่ (คิวครั้งที่ 2)");
}
{   // ยักษ์สังข์: กรวย 4 ผลักถอย 3
  r.players.clear();
  const m = clearAt("conch_giant", [[1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0]]), now = 2_000_000;
  const p = player("p", m.x + 3, m.y), q = player("q", m.x + 4, m.y);
  m.chargeAt = 0;
  sure(() => r.mobAttack(m, p, now));
  ok(p.x > m.x + 3 && q.hp < 1e9, "สังข์: ลมกรวยโดนคนข้างหลังด้วย ผลักถอย", p.x - m.x);
}
{   // ภูตธง: ใบมีดลมทะลุ 2 คน
  r.players.clear(); sent.length = 0;
  const m = clearAt("wind_flag_spirit", [[1, 0], [2, 0], [3, 0], [4, 0]]), now = 3_000_000;
  const p = player("p", m.x + 2, m.y), q = player("q", m.x + 4, m.y), side = player("s", m.x, m.y + 3);
  sure(() => r.mobAttack(m, p, now));
  ok(p.hp < 1e9 && q.hp < 1e9 && side.hp === 1e9 && sent.some((x) => x.skill === "wind_blade"), "ภูตธง: ทะลุไปโดนคนข้างหลัง (ไม่โดนคนด้านข้าง)");
}
{   // กังหัน: หมุนฟันรอบตัว 3 ครั้ง ดาเมจรวม ≈ ตี 1 ครั้ง
  r.players.clear(); r.stabs = []; sent.length = 0;
  const m = mob("golden_wheel_asura"), now = 4_000_000;
  const p = player("p", m.x + 1, m.y), q = player("q", m.x - 2, m.y + 1), far = player("f", m.x + 4, m.y);
  sure(() => r.mobAttack(m, p, now));
  ok(r.stabs.length === 3 && r.stabs.every((z: any) => z.aoe === 2) && sent.some((x) => x.skill === "wheel_spin"), "กังหัน: คิวหมุนฟัน 3 ครั้ง วง 2", r.stabs.length);
  sure(() => { r.stabTick(now); r.stabTick(now + 250); r.stabTick(now + 500); });
  ok(p.hp < 1e9 && q.hp < 1e9 && far.hp === 1e9 && r.stabs.length === 0, "กังหัน: ทุกคนในวง 2 โดน คนไกลไม่โดน");
  ok(1e9 - p.hp <= (MOBS.golden_wheel_asura.atk ?? 0) * 1.2, "กังหัน: ดาเมจรวม 3 ครั้งไม่เกินตี 1 ครั้ง", 1e9 - p.hp);
}
{   // ยักษ์หิน: ทุบวง 2 มึน 1 วิ
  r.players.clear();
  const m = mob("wind_gate_golem"), now = 5_000_000;
  const p = player("p", m.x + 1, m.y), q = player("q", m.x + 2, m.y + 1);
  m.chargeAt = 0; sure(() => r.mobAttack(m, p, now));
  ok(p.fx.some((f: any) => f.kind === "stun" && f.until === now + 1000) && q.fx.some((f: any) => f.kind === "stun"), "ยักษ์หิน: ทุบวง 2 มึน 1 วิ");
}
{   // บอสพระพาย
  ok(MOB_SKILLS.phraphai_wind_god.map((s) => s.id).join() === "wind_spear,wind_gale,wind_tornado,wind_vortex" && MOB_SKILL_LOOP.phraphai_wind_god.join() === "wind_spear,wind_gale,wind_tornado,wind_spear,wind_vortex,wind_gale", "บอส 4 ท่า วนตามแพ็ก");
  ok(MOB_SUMMON.phraphai_wind_god.hpPct === 50 && MOB_SUMMON.phraphai_wind_god.type === "wind_garuda_minion" && MOB_RAGE.phraphai_wind_god.hpPct === 30 && MOB_RAGE_WIND.phraphai_wind_god.everyMs === 1250, "เรียกครุฑ 50% · พิโรธ 30% ลมดัน 0.8 ช่อง/วิ");
  r.players.clear(); sent.length = 0; r.tornados = [];
  const b = mob("phraphai_wind_god"), now = 6_000_000;
  const p = player("p", b.x + 2, b.y);
  b.skillFirstAt = 0;
  const seq: string[] = [];
  for (let i = 0; i < 6; i++) { b.cast = undefined; b.skillAt = {}; r.mobCastStart(b, p, now + i); seq.push(b.cast?.skill.id); }
  ok(seq.join() === "wind_spear,wind_gale,wind_tornado,wind_spear,wind_vortex,wind_gale", "วนท่าตามลำดับ", seq);
  // พายุหมุน: 3 ลูก ไล่คนละคน · แตะแล้วลอย (มึน) 1 วิ
  const q = player("q", b.x - 3, b.y), z = player("z", b.x, b.y + 3);
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 2; r.mobCastStart(b, p, now);
  r.mobCastTick(b, b.cast.at);
  ok(r.tornados.length === 3 && new Set(r.tornados.map((t: any) => t.pid)).size === 3 && p.hp === 1e9, "พายุหมุน 3 ลูก ไล่คนละคน (ร่ายไม่มีดาเมจ)", r.tornados.length);
  const tp = r.tornados.find((t: any) => t.pid === p.id), d0 = Math.hypot(p.x - tp.x, p.y - tp.y);
  for (let k = 1; k <= 8; k++) r.tornadoTick(b.cast.at + k * 250);
  ok(p.hp < 1e9 && p.fx.some((f: any) => f.kind === "stun"), "พายุไล่ถึงตัว: โดน + ลอยขึ้น (มึน)", d0);
  ok(sent.some((x) => x.skill === "tornado_pos" && x.areas?.length === 3), "ส่งตำแหน่งพายุให้ client");
  const hitT = [...r.tornadoHitAt.entries()].find(([k]: any) => k.endsWith(":p"))?.[1] ?? 0, stun = p.fx.find((f: any) => f.kind === "stun");
  ok(hitT - stun.until >= 1000, "ลงจากลอยแล้วมีเวลาหนี ≥1 วิ ก่อนโดนซ้ำ (ไม่ลอยค้าง)", hitT, stun?.until);
  ok(r.tornadoHitAt.size >= 1, "คูลดาวน์ใช้ร่วมทุกลูก (key = บอส:ผู้เล่น)");
  r.tornadoTick(b.cast.at + 7000);
  ok(r.tornados.length === 0, "6 วิแล้วพายุหายเอง");
  // วังวนดูดกลืน: ดูดระหว่างเตือน 2 วิ แล้วระเบิดวง 3
  for (const x of [p, q, z]) { x.hp = 1e9; x.fx = []; }
  p.x = b.x + 6; p.y = b.y;
  const far = player("far", b.x + 12, b.y);
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 4; r.mobCastStart(b, p, now);
  ok(b.cast.skill.id === "wind_vortex", "วังวนดูดกลืน");
  const d1 = cheb(p, b);
  for (let k = 0; k < 2000; k += 460) r.mobCastTick(b, now + k);
  ok(cheb(p, b) < d1 && far.x === b.x + 12, "ระหว่างเตือน: ถูกดูดเข้าหาบอส (คนนอกระยะ 10 ไม่โดน)", d1, cheb(p, b));
  r.players.delete("far");
  // พัดโบกพายุ: ผลัก 4 ช่อง · ชนขอบ = มึน 1.5 วิ
  const gale = MOB_SKILLS.phraphai_wind_god.find((s) => s.id === "wind_gale")!;
  ok(gale.knock === 4 && gale.stunIfWallMs === 1500 && gale.shape === "cone" && gale.angle === 120, "พัดโบกพายุ: กรวย 120° ผลัก 4 ชนขอบมึน 1.5 วิ");
  // เรียกครุฑ 50% + พิโรธ 30% ลมพัด
  b.cast = undefined; b.hp = Math.floor(b.maxHp * 0.49); b.summoned = undefined; b.aggro = p.id; b.aggroFrom = { x: b.x, y: b.y };
  ok(r.mobSummonTick(b, now) === true, "เลือด ≤50%: เตือนเรียกครุฑ");
  r.mobSummonTick(b, now + 2000);
  const mins = [...r.mobs.values()].filter((x: any) => x.type === "wind_garuda_minion");
  ok(mins.length === 4, "เกิดครุฑ 4 ตัว");
  b.hp = Math.floor(b.maxHp * 0.29); b.rage = undefined; r.mobRageCheck(b, now);
  ok(b.rage === true, "เลือด ≤30% ร่างพิโรธ");
  p.x = b.x + 3; p.y = b.y; sent.length = 0;
  r.mobRageWind(b, now);
  const w = sent.find((x) => x.skill === "wind_dir");
  ok(!!w && (w.dx || w.dy) && b.windAt === now + 1250 && b.windTurnAt === now + 5000, "ลมพิโรธ: ส่งทิศลม ดันทุก 1.25 วิ เปลี่ยนทิศทุก 5 วิ", w);
  try { r.killMob(b, player("k", b.x, b.y + 1), now + 9000); } catch { /* ผู้เล่นจำลองไม่มีข้อมูลเควส */ }
  ok(mins.every((x: any) => !r.mobs.has(x.id)) && !b.rage && b.windDir === undefined && r.tornados.length === 0, "บอสตาย: ครุฑหาย ลมหยุด ล้างพายุ");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
