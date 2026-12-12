// เทสต์ดันเจี้ยนเจ้าพยัคฆ์ยันต์ทอง (ดันเจี้ยนหินสี 4 ระดับ · ผู้ใช้สั่ง 2026-10-21)
// รัน: node <runt.mjs> tools/test_tiger_dungeon.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { ITEMS } from "../shared/items";
import { emptyLog } from "../shared/quests";
import { MOBS } from "../shared/game";
import { DUNGEON_DEFS, DUNGEON_STONE_RED_PCT, TIER_STONES_REMOVED, TIGER_DUNGEON_ID, dungeonTier, isDungeonMap, rollStoneReward, dungeonByMap } from "../shared/dungeon";
import { BOSS_CFGS, BOSS_SKILL, bossCfgFor, planBossCast, mulberry32 } from "../shared/bossSkills";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra ?? ""); } };

// ระดับ / เลเวลเข้า / รางวัลตามสเปก
const T = DUNGEON_DEFS.tiger;
ok(T.mapId === TIGER_DUNGEON_ID && isDungeonMap(TIGER_DUNGEON_ID) && dungeonByMap(TIGER_DUNGEON_ID) === T && isDungeonMap("mirror-dungeon") && !isDungeonMap("ban-pak-ao"), "ทะเบียนดันเจี้ยน: มายา + เสือ");
const spec: [string, string, number, number, number, number][] = [["easy", "ง่าย", 50, 1, 3, 5000], ["normal", "ปกติ", 100, 4, 6, 10000], ["hard", "ยาก", 150, 7, 9, 20000], ["hell", "นรก", 200, 9, 10, 35000]];
for (const [k, label, lv, a, b, money] of spec) {
  const t = dungeonTier(T, k);
  ok(t.key === k && t.label === label && t.minLevel === lv && t.open && t.reward?.tMin === a && t.reward?.tMax === b && t.reward?.count === 5 && t.reward?.money === money, `ระดับ${label}: Lv${lv} · T${a}–T${b} · 5 เม็ด · ${money} เบี้ย`, t);
  const m = MOBS[t.mob];
  ok(!!m && m.bossFight === true && m.exp === 0 && m.money?.[0] === 0 && m.money?.[1] === 0 && !m.drop && m.maxHp === BOSS_CFGS[`tiger_${k}`].forms[0].hp, `บอส${label}: ไม่ให้ EXP/เบี้ย/ดรอป · เลือดตามระดับ`, m && { exp: m.exp, money: m.money, hp: m.maxHp });
  ok(bossCfgFor(t.mob).key === `tiger_${k}`, `บอส${label} ใช้ชุดสกิลเสือ`);
}
ok(dungeonTier(T, "zzz").key === "easy" && dungeonTier(DUNGEON_DEFS.mirror, undefined).key === "easy", "ระดับไม่รู้จัก = ระดับแรก (มายามี 4 ระดับตั้งแต่ 2026-11-03)");
ok(MOBS.tiger_boss_easy.maxHp < MOBS.tiger_boss_normal.maxHp && MOBS.tiger_boss_normal.maxHp < MOBS.tiger_boss_hard.maxHp && MOBS.tiger_boss_hard.maxHp < MOBS.tiger_boss_hell.maxHp, "เลือดบอสเพิ่มตามระดับ");
ok((BOSS_CFGS.tiger_easy.dmgMul ?? 1) < (BOSS_CFGS.tiger_hell.dmgMul ?? 1) && BOSS_CFGS.mirror.dmgMul === undefined, "ดาเมจสกิลเพิ่มตามระดับ · มายาเหมือนเดิม");

// สุ่มหิน: 5 เม็ด 4 สี สีละ ~25% · T ในช่วง · หินแดงแยกโอกาส 10% ต่อรอบ (ผู้ใช้สั่ง 2026-10-24 กันหินแดงเฟ้อ)
// หินสี T เอาออกจากเกม (ผู้ใช้สั่ง 2026-10-30): รางวัลหินเหลือแค่โอกาสหินแดง DUNGEON_STONE_RED_PCT (+ เบี้ย)
{
  let red = 0, bad = false;
  for (let i = 0; i < 4000; i++) { const r = rollStoneReward(T.tiers[3].reward!); if (r.some((x) => x !== "stone_red") || r.length > 1) bad = true; red += r.length; }
  ok(TIER_STONES_REMOVED && !bad, "ไม่มีหินสี T · ได้หินแดงไม่เกิน 1 ต่อรอบ");
  ok(Math.abs(red / 4000 - DUNGEON_STONE_RED_PCT / 100) < 0.02, "หินแดง ~10% ต่อรอบ", red);
  ok(rollStoneReward(T.tiers[0].reward!, () => 0).join() === "stone_red" && rollStoneReward(T.tiers[0].reward!, () => 0.999).length === 0, "rnd 0 = หินแดง · rnd สูงสุด = ไม่ได้อะไร");
}


// แผนสกิลเสือ: ทุกท่ามีวงเตือนก่อนโดน (showAt < hit.at) และอยู่ในลาน
{
  const cfg = BOSS_CFGS.tiger_normal, A = cfg.arena;
  let allOk = true;
  for (const id of cfg.forms[0].skills) {
    const sk = BOSS_SKILL[id];
    const plan = planBossCast(id, { bx: 24 * 32 + 16, by: 15 * 32 + 16, tx: 30 * 32, ty: 20 * 32, rnd: mulberry32(7), element: "light" }, cfg);
    if (!plan.shapes.length || plan.shapes.some((s) => s.hits.some((h) => h.at - s.showAt < 600))) { allOk = false; console.log("   ท่า", id, "วงเตือนสั้นเกิน/ไม่มีรูปทรง"); }
    if (!sk || plan.durMs < Math.max(...plan.shapes.flatMap((s) => s.hits.map((h) => h.at)))) { allOk = false; console.log("   ท่า", id, "จบก่อนโดน"); }
    for (const s of plan.shapes) if (s.shape.k === "c" && (s.shape.x < A.x0 || s.shape.x > A.x1)) { allOk = false; console.log("   ท่า", id, "นอกลาน"); }
  }
  ok(allOk, "สกิลเสือ 6 ท่า: วงเตือนก่อนโดน ≥ 0.6 วิ · จบหลังจังหวะสุดท้าย");
}

// ห้องดันเจี้ยนเสือ: บอสตามระดับ · ชนะ = หิน 5 + เบี้ย ทุกคน ไม่มียันต์รีออฟ/อาวุธ
{
  const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }) } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
  room.map = getMap(TIGER_DUNGEON_ID);
  ok(room.map.id === TIGER_DUNGEON_ID && room.map.W === 48, "getMap(tiger-dungeon) = แมพลานวัดเสือ");
  room.spawnMobs();
  const boss = [...room.mobs.values()].find((m: any) => MOBS[m.type]?.bossFight);
  ok(!!boss && boss.type === "tiger_boss_easy" && boss.x === 24 && boss.y === 17, "แมพเสือมีบอส 1 ตัวกลางลาน (24,17)", boss && { t: boss.type, x: boss.x, y: boss.y });
  {   // ตัวควบคุมสกิลของบอสในห้องจริงต้องใช้ชุดสกิลเสือ (เดิมไม่ส่ง cfg = ได้ชุดบอสมายา: ร่ายท่ามายา + เปลี่ยนร่าง 3 ร่างด้วยเลือดมายา)
    const f = room.bossFightOf(boss);
    ok(f.cfg?.key === "tiger_easy" && f.cfg.forms.length === 1 && f.cfg.forms[0].skills.every((id: string) => id.startsWith("tg_")), "บอสเสือในห้องจริงใช้ชุดสกิลเสือ (6 ท่า tg_ · ร่างเดียว)", f.cfg?.key);
    room.bossFights.clear();
  }
  const given: string[] = [], msgs: any[] = [];
  room.give = (q: any, item: string) => given.push(q.userId + ":" + item);
  room.invOf = () => []; room.questInvChanged = () => {}; room.stats = () => ({});
  const mk = (id: string) => ({ id, userId: "u-" + id, name: id, level: 120, money: 100, dead: false, quests: emptyLog(), ws: { send: (s: string) => msgs.push([id, JSON.parse(s)]) } });
  const a = mk("a"), b = mk("b");
  room.players.set("a", a); room.players.set("b", b);
  room.dungeon = { inst: "t", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "u-a", members: ["u-a", "u-b"], ready: new Set(), goAt: 0, started: true, readySig: "", def: T, tier: dungeonTier(T, "normal") };
  // ตารางรางวัลใหม่ (shared/dungeonRewards.ts · แพ็กหน้าต่างดันเจี้ยน 2026-11-03): เสือปกติ = 12,000 เบี้ย + เหล็กกล้า 5 แน่นอน + ของโอกาส
  const rnd = Math.random; Math.random = () => 0.999;   // ของโอกาสไม่ติด
  try { room.dungeonWin(["u-a"], 1000); } finally { Math.random = rnd; }
  const ga = given.filter((g) => g.startsWith("u-a:")), gb = given.filter((g) => g.startsWith("u-b:"));
  ok(ga.join() === "u-a:mat_enh_a" && gb.join() === "u-b:mat_enh_a", "ปกติ: เหล็กกล้าแน่นอนทุกคน (รวมคนที่ไม่ได้ตีบอส) · ไม่มีหินสี T", given);
  ok(a.money === 12100 && b.money === 12100, "ทุกคนได้ 12,000 เบี้ย", [a.money, b.money]);
  ok(!given.some((g) => g.includes("reroll_scroll") || g.includes("boss_")), "ไม่มียันต์รีออฟ/อาวุธแดง (ของเดิมเฉพาะถ้ำกระจกนรก)");
  const end = msgs.find(([id, m]) => id === "a" && m.t === "dungeon_end")?.[1];
  ok(end && end.dname === "เจ้าพยัคฆ์ยันต์ทอง" && end.money === 12000 && end.drops.filter((x: string) => x === "mat_enh_a").length === 5, "หน้าสรุป: ชื่อดัน · เบี้ย · ของที่ได้", end);
}

// ปุ่มออกจากดันเจี้ยน (ผู้ใช้สั่ง 2026-10-23): ออกได้ทุกเมื่อ · ออกก่อนเริ่ม = ไม่ค้างรอคนที่ออก · ระหว่างสู้ = ออกได้
{
  const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }) } };
  const mkRoom = (started: boolean) => {
    const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
    room.map = getMap(TIGER_DUNGEON_ID);
    const out: string[] = [];
    room.towerSendOut = (q: any) => { out.push(q.userId); room.players.delete(q.id); };
    const mk = (id: string) => { const ws = { send: () => {} }; const p = { id, userId: "u-" + id, name: id, level: 120, money: 100, dead: false, quests: emptyLog(), ws }; room.players.set(id, p); return { p, ws }; };
    const a = mk("a"), b = mk("b");
    room.playerOf = (ws: any) => [...room.players.values()].find((q: any) => q.ws === ws);
    room.dungeon = { inst: "t", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "u-a", members: ["u-a", "u-b"], ready: new Set(["u-b"]), goAt: 0, started, readySig: "", def: T, tier: dungeonTier(T, "easy") };
    let counted = false; room.dgStartCountdown = () => { counted = true; }; room.dgReadySync = () => {};
    return { room, a, b, out, counted: () => counted };
  };
  const r1 = mkRoom(false);
  await r1.room.webSocketMessage(r1.a.ws, JSON.stringify({ t: "dungeon_leave" }));
  ok(r1.out.includes("u-a") && !r1.room.dungeon.members.includes("u-a") && r1.counted(), "ออกก่อนเริ่ม: ส่งกลับเมือง · ไม่อยู่ในรายชื่อรอ · คนที่เหลือที่พร้อมแล้วเริ่มนับถอยหลังได้", { out: r1.out, members: r1.room.dungeon.members });
  const r2 = mkRoom(true);
  await r2.room.webSocketMessage(r2.b.ws, JSON.stringify({ t: "dungeon_leave" }));
  ok(r2.out.includes("u-b") && !r2.room.dungeon.done, "ระหว่างสู้บอส: ออกได้ทันที (ไม่ได้รางวัล)", r2.out);
}

// โซโล่ (คนเดียว) เลือดบอส 50% ของปาร์ตี้ (ผู้ใช้สั่ง 2026-10-23) · รวมร่างถัดไปของบอสหลายร่าง (ถ้ำกระจก)
{
  const M = DUNGEON_DEFS.mirror;
  const mkRoom = (members: string[]) => {
    const room = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
    room.map = getMap(M.mapId); room.broadcast = () => {};
    room.dungeon = { inst: "t", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: members[0], members, ready: new Set(), goAt: 0, started: true, readySig: "", def: M, tier: dungeonTier(M, "normal") };
    return room;
  };
  const solo = mkRoom(["u-a"]), party = mkRoom(["u-a", "u-b"]);
  ok(solo.dgHpMul() === 0.5 && party.dgHpMul() === 1, "ตัวคูณเลือดบอส: โซโล่ 0.5 · ปาร์ตี้ 1", [solo.dgHpMul(), party.dgHpMul()]);
  const cfg = bossCfgFor("mirror_boss");
  if (cfg.forms.length > 1) {
    for (const [room, mul, name] of [[solo, 0.5, "โซโล่"], [party, 1, "ปาร์ตี้"]] as const) {
      const boss = { id: "b1", type: "mirror_boss", x: 10, y: 10, hp: 0, maxHp: 100, alive: true };
      const changed = room.bossFightOf(boss).onZero(boss, 1000);
      ok(changed && boss.maxHp === Math.round(cfg.forms[1].hp * mul) && boss.hp === boss.maxHp, `${name}: ร่างที่ 2 เลือด ${Math.round(cfg.forms[1].hp * mul).toLocaleString()}`, { hp: boss.hp, max: boss.maxHp });
    }
  }
}

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
