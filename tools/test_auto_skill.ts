// ทดสอบใช้สกิลอัตโนมัติ (บอท: autoSkill · pickAutoSkill) กับโค้ด MapRoom จริง จริง
//   node tools/run_test_auto_skill.mjs        (ใช้ esbuild ที่มีอยู่ ไม่ต้องติดตั้งอะไรเพิ่ม · ไม่แตะฐานข้อมูล/wrangler)
import assert from "node:assert/strict";
import { MapRoom } from "../server/src/MapRoom";
import { MAPS } from "../shared/map";
import { NPCS, QUESTS, canClaim, autoAcceptAfter, emptyLog } from "../shared/quests";
import QUEST_DATA from "../shared/data/quests.json";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { ITEMS } from "../shared/items";
import { SKILLS } from "../shared/skills";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);

type Msg = { t: string; [k: string]: any };
function mk() {
  const room: any = new (MapRoom as any)({ getWebSockets: () => [] }, {});
  room.map = MAPS["ban-pak-ao"];
  const msgs: Msg[] = [];
  const ws: any = { send: (m: string) => msgs.push(JSON.parse(m)), deserializeAttachment: () => ({ id: "p1" }), close() {} };
  const st = newStats(), gear = gearOf({});
  const der = derive(1, st, gear);
  const p: any = {
    id: "p1", kind: "player", name: "t", userId: "u", look: {}, x: 1, y: 1, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp,
    path: [], ws, level: 1, exp: 0, money: 0, st, points: 0, der, gear, equip: {}, inv: new Map<string, number>(), items: [], gearV: 1, gearRemoved: new Set<string>(), weaponEl: null, coat: null, quests: emptyLog(),
    dead: false, talk: null, target: null, auto: false, pickup: null, skill: null, skillReady: {}, mapId: "ban-pak-ao",
  };
  room.players.set("p1", p);
  const send = (m: Msg) => room.webSocketMessage(ws, JSON.stringify(m));
  const clear = () => { msgs.length = 0; };
  return { room, p, send, msgs, clear };
}
const take = (msgs: Msg[], t: string) => msgs.filter((m) => m.t === t);


(async () => {
  const { room, p, send } = mk();
  const pick = (t: number) => (room as any).pickAutoSkill(p, t);
  p.cls = "muay"; p.skl = { levels: { muay_v1_a1: 1, muay_v1_a2: 1 } }; p.skillReady = {};
  p.maxSp = 100; p.sp = 100;
  const starters = Object.keys(SKILLS);
  const first = pick(1000);
  assert.equal(first, "muay_v1_a2"); pass("เลือกสกิลที่เรียนที่กิน SP มากสุดก่อน (หมัดยักษ์ 14 > หมัดตรง 10)");
  p.skillReady = { muay_v1_a2: 5000 };
  assert.equal(pick(1000), "muay_v1_a1"); pass("ตัวแรงสุดติดคูลดาวน์ → ใช้ตัวถัดไป");
  p.skillReady = { muay_v1_a2: 5000, muay_v1_a1: 5000 };
  const rest = pick(1000);
  assert.ok(rest === null || starters.includes(rest)); pass(`ติดคูลดาวน์ทุกตัว → ไม่เลือกสกิลที่เรียน (${rest ?? "ตีธรรมดา"})`);
  p.skillReady = {}; p.sp = 11;
  assert.equal(pick(1000), "muay_v1_a1"); pass("SP 11: หมัดยักษ์ (14) ไม่พอ → หมัดตรง (10)");
  p.sp = 3;
  const low = pick(1000);
  assert.ok(low === null || (SKILLS[low] && SKILLS[low].sp <= 3)); pass("SP ไม่พอทุกสกิล → ไม่เลือก (ตีธรรมดา)");
  p.skl = { levels: {} }; p.sp = 100;
  const none = pick(1000);
  assert.ok(none === null || starters.includes(none)); pass("ยังไม่เรียนสกิลเลย → ไม่เลือกสกิลที่เรียน");
  p.cls = undefined; p.skl = { levels: { muay_v1_a1: 3 } };
  const wrong = pick(1000);
  assert.ok(wrong !== "muay_v1_a1"); pass("คนละอาชีพ (ไม่มีอาชีพ) ใช้สกิลมวยไม่ได้");
  // กระสุนทะลวงของปืน (target line) บอทต้องกดให้: เดิมถูกข้ามเพราะรับแค่ mob/area
  p.cls = "gun"; p.skl = { levels: { gunner_v1_a2: 1 } }; p.skillReady = {}; p.sp = 100; p.maxSp = 100; p.autoMobs = undefined; p.autoKeepMp = 0;
  assert.equal(pick(1000), "gunner_v1_a2"); pass("บอทกดกระสุนทะลวง (gunner_v1_a2 · line) ให้เมื่อพร้อม");
  p.autoMobs = new Set(["x"]); assert.equal(pick(1000), "gunner_v1_a2"); pass("ปืน + เลือกชนิดมอนไว้: ยังใช้สกิลทะลวงให้ (ผู้ใช้สั่ง)"); p.cls = "muay"; p.skl = { levels: { muay_v1_a3: 1 } }; p.cls = "gun"; p.skl = { levels: { gunner_v1_a2: 1 } };
  p.autoAtkAll = true; assert.equal(pick(1000), "gunner_v1_a2"); pass("เลือกชนิดมอน + ตีทุกตัวที่ขวาง: ใช้สกิลทะลวงได้"); p.autoMobs = undefined; p.autoAtkAll = false;
  p.skl = { levels: { gunner_v1_a1: 1, gunner_v1_a2: 1 } };
  assert.equal(pick(1000), "gunner_v1_a2"); pass("มีทั้งยิงสามนัด (12 SP) กับทะลวง (16 SP): เลือกตัวกิน SP มากสุดก่อน (ตามกติกาเดิม)");
  p.skillReady = { gunner_v1_a2: 9999 }; assert.equal(pick(1000), "gunner_v1_a1"); pass("ทะลวงติดคูลดาวน์ → ใช้ยิงสามนัดแทน");
  p.skillReady = {}; p.autoMobs = new Set(["leopard"]); p.skl = { levels: { gunner_v1_a2: 1 } };
  const lineSel = pick(1000); assert.equal(lineSel, "gunner_v1_a2"); pass("ปืน + เลือกชนิดมอนไว้: ใช้สกิลเส้น (ผู้ใช้สั่ง)"); p.autoMobs = undefined;
  // นักมวย: เข่าลอยทะลวง (muay_v1_a3 · area) บอทต้องกดให้ทั้งตอนไม่เลือกชนิดมอน และตอนเลือกชนิดมอนไว้
  p.cls = "muay"; p.skl = { levels: { muay_v1_a3: 1 } }; p.skillReady = {}; p.sp = 100; p.maxSp = 100; p.autoKeepMp = 0; p.autoMobs = undefined;
  assert.equal(pick(1000), "muay_v1_a3"); pass("มวย: บอทกดเข่าลอยทะลวงให้ (ไม่เลือกชนิดมอน)");
  p.autoMobs = new Set(["x"]); assert.equal(pick(1000), "muay_v1_a3"); pass("มวย + เลือกชนิดมอนไว้: ยังกดเข่าลอยทะลวงให้ (ผู้ใช้สั่ง)"); p.autoMobs = undefined;
  // ข้อความ bot
  await send({ t: "bot", potionAt: 0, autoSkill: true }); assert.equal(p.autoSkill, true); pass("bot autoSkill:true เปิดใช้");
  await send({ t: "bot", potionAt: 40 }); assert.equal(p.autoSkill, true); pass("ข้อความ bot ที่ไม่ส่ง autoSkill (บอทผู้ชำนาญ) คงค่าเดิม");
  await send({ t: "bot", potionAt: 0, autoSkill: false }); assert.equal(p.autoSkill, false); pass("autoSkill:false ปิด");
  // ---- สกิลออกทันที: skillUsable ตัดสินว่าข้ามรอ ASPD ได้ไหม
  {
    const u = (id: string, t: number) => (room as any).skillUsable(p, id, t);
    p.cls = "muay"; p.skl = { levels: { muay_v1_a1: 1 } }; p.skillReady = {}; p.sp = 100; p.dead = false; p.fx = [];
    assert.equal(u("muay_v1_a1", 1000), true); pass("สกิลที่เรียน พร้อมใช้ (SP พอ/พ้นคูลดาวน์) = ข้ามรอ ASPD ได้");
    p.skillReady = { muay_v1_a1: 9000 }; assert.equal(u("muay_v1_a1", 1000), false); pass("ติดคูลดาวน์ = ต้องรอ (ไม่ข้าม)");
    p.skillReady = {}; p.sp = 1; assert.equal(u("muay_v1_a1", 1000), false); pass("SP ไม่พอ = ไม่ข้าม (กันตีธรรมดาเร็วเกินจากการกดสกิลรัว)");
    p.sp = 100; p.skl = { levels: {} }; assert.equal(u("muay_v1_a1", 1000), false); pass("ยังไม่เรียน = ไม่ข้าม");
    assert.equal(u("golden_fist", 1000), true); p.sp = 0; assert.equal(u("golden_fist", 1000), false); pass("สกิลเริ่มต้น: SP พอ = ข้าม · SP หมด = ไม่ข้าม");
    p.dead = true; p.sp = 100; assert.equal(u("golden_fist", 1000), false); p.dead = false; pass("ตายแล้ว = ไม่ข้าม");
  }
  // ---- ฤๅษี (mage): มณฑลแสง (วงที่พื้น · target area) ต้องถูกเลือกตอน auto แม้ตั้งกรองชนิดมอนไว้ (ผู้ใช้แจ้งบัก)
  {
    p.cls = "mage"; p.skl = { levels: { hermit_v1_a3: 1 } }; p.skillReady = {}; p.sp = 100; p.maxSp = 100; p.dead = false; p.fx = []; p.level = 60;
    p.autoMobs = null; p.autoAtkAll = false; p.autoKeepMp = 0;
    assert.equal((room as any).pickAutoSkill(p, 1000), "hermit_v1_a3"); pass("ฤๅษี: ไม่กรองมอน → auto เลือกมณฑลแสง");
    p.autoMobs = new Set(["mud_crab"]);
    assert.equal((room as any).pickAutoSkill(p, 1000), "hermit_v1_a3"); pass("ฤๅษี: กรองชนิดมอน → ยังเลือกมณฑลแสง (วงลงที่ตัวเป้า)");
    p.autoMobs = null;
  }
  // ---- บอทเลือกชนิดมอน: สกิลที่ลามไปโดนชนิดอื่นต้องไม่ตี (botSkips ใน strike)
  {
    const mob = (type: string) => ({ id: "m", type, hp: 100, x: 2, y: 2, alive: true });
    p.auto = true; p.autoAtkAll = false; p.autoMobs = new Set(["boss1"]);
    assert.equal((room as any).botSkips(p, mob("mud_crab")), true); pass("auto + เลือกชนิดบอส: มอนชนิดอื่นที่สกิลลามไปโดน = ข้าม");
    assert.equal((room as any).botSkips(p, mob("boss1")), false); pass("ชนิดที่เลือก = ตีปกติ");
    const m2: any = mob("mud_crab"); const r = (room as any).strike(p, m2, 100, false, 1, 1000);
    assert.equal(r.dmg, 0); assert.equal(m2.hp, 100); pass("strike ใส่มอนชนิดอื่นตอนบอทเลือกชนิด: ไม่หัก HP");
    p.autoAtkAll = true; assert.equal((room as any).botSkips(p, mob("mud_crab")), false); pass("เปิด โจมตีทุกตัว = ไม่กรอง");
    p.autoAtkAll = false; p.auto = false; assert.equal((room as any).botSkips(p, mob("mud_crab")), false); pass("ไม่ได้ auto (กดสกิลเอง) = ไม่กรอง");
    p.autoMobs = null; p.auto = true; assert.equal((room as any).botSkips(p, mob("mud_crab")), false); pass("ไม่ได้เลือกชนิด = ตีทุกชนิดเหมือนเดิม");
    p.auto = false;
  }
  // ---- ชุดสกิลที่ใส่ช่อง (ผู้ใช้สั่ง 2026-10-22): โจมตี ≤ 6 บัฟ ≤ 2 · ไม่ได้ใส่ช่อง = กดเอง/บอทใช้ไม่ได้
  {
    const { room, p, send } = mk();
    const L = (await import("../shared/skillData")).LEARNABLE as any[];
    const PATH = "muay_kacha";
    const base = L.filter((d) => d.class === "muay" && !d.path && (d.kind === "active" || d.kind === "buff"));
    const path = L.filter((d) => d.path === PATH && (d.kind === "active" || d.kind === "buff"));
    const levels: Record<string, number> = {};
    for (const d of [...base, ...path]) levels[d.id] = 1;
    levels[(await import("../shared/classPathConfig")).pathRowId(PATH)] = 1;   // แถวบันทึกสายที่เลือก
    // เข้าแมพ/วาป: skillSync มาก่อน recalc (pathSt ยังไม่คิด) → ชุดสกิลต้องยังมีสกิลสาย
    p.cls = "muay"; p.level = 250; p.pathSt = null; p.skl = { levels, spent: 0, busy: null, done: new Map(), times: [] }; p.sp = 9999; p.maxSp = 9999; p.skillReady = {}; p.autoKeepMp = 0; p.autoMobs = undefined;
    const lv = (id: string) => (room as any).learnedLevel(p, L.find((d) => d.id === id));
    const lo: string[] = (room as any).loadoutList(p);
    const kindOf = (id: string) => L.find((d) => d.id === id)!.kind;
    assert.equal(lo.filter((id) => kindOf(id) === "active").length, 6); assert.equal(lo.filter((id) => kindOf(id) === "buff").length, 2);
    pass(`เรียนโจมตี ${[...base, ...path].filter((d) => d.kind === "active").length} บัฟ ${[...base, ...path].filter((d) => d.kind === "buff").length}: ชุดเริ่มต้นใส่ได้ โจมตี 6 บัฟ 2`);
    const out = [...base, ...path].find((d) => !lo.includes(d.id) && d.kind === "active")!;
    assert.equal(lv(out.id), 0); pass(`สกิลโจมตีที่ไม่ได้ใส่ช่อง (${out.id}) ใช้ไม่ได้`);
    for (const id of lo) p.skillReady[id] = 1e12;
    const picked = (room as any).pickAutoSkill(p, 1000);
    assert.ok(picked === null || !levels[picked]); pass("ทุกสกิลในช่องติดคูลดาวน์: บอทไม่หยิบสกิลนอกช่องมาใช้");
    p.skillReady = {};
    await send({ t: "skill_loadout", ids: [out.id, ...lo] });
    p.pathSt = { path: { id: PATH } };
    const lo2: string[] = (room as any).loadoutList(p);
    assert.ok(lo2.includes(out.id) && lo2.length === 8 && lo2.filter((id) => kindOf(id) === "active").length === 6); assert.ok(lv(out.id) > 0);
    const dropped = lo.find((id) => !lo2.includes(id))!;
    assert.ok(dropped && lv(dropped) === 0); assert.deepEqual(p.quests.skillLoadout, lo2);
    pass(`ตั้งชุดใหม่ใส่ ${out.id}: เกินโควตาตัดตัวท้าย (${dropped}) ออก ใช้ไม่ได้แล้ว · บันทึกใน quests`);
    p.pathSt = null; p.skl.load = undefined;
    assert.ok((room as any).loadoutList(p).includes(out.id)); pass("วาป/เข้าเกมใหม่ (pathSt ยังไม่คิด): สกิลสายที่ใส่ช่องไว้ยังอยู่ในชุด");
    p.pathSt = { path: { id: PATH } };
    await send({ t: "skill_loadout", ids: base.filter((d) => d.kind === "buff").map((d) => d.id).concat(path.filter((d) => d.kind === "buff").map((d) => d.id)) });
    assert.equal((room as any).loadoutList(p).filter((id: string) => kindOf(id) === "buff").length, 2); pass("ส่งบัฟเกิน 2: เก็บแค่ 2");
    await send({ t: "skill_loadout", ids: ["zzz_fake", "muay_v1_a1", "muay_v1_a1"] });
    const lo3: string[] = (room as any).loadoutList(p);
    assert.ok(!lo3.includes("zzz_fake") && lo3.filter((x) => x === "muay_v1_a1").length === 1 && lo3.length === 1); pass("ไอดีปลอม/ซ้ำ ถูกตัด · ชุดที่ตั้งเองไม่เติมช่องว่างให้ (เอาออกได้)");
    const keep = lo2.filter((x) => x !== out.id);
    await send({ t: "skill_loadout", ids: keep }); p.skl.load = undefined;
    assert.ok(!(room as any).loadoutList(p).includes(out.id) && lv(out.id) === 0); pass(`เอา ${out.id} ออกจากช่อง: ไม่เด้งกลับ · ใช้ไม่ได้`);
    p.skl.levels = { ...p.skl.levels, zz_new: 1 }; p.skl.load = undefined;
    assert.ok(!(room as any).loadoutList(p).includes(out.id)); pass("เข้าแมพใหม่/คิดชุดใหม่: สกิลที่เอาออกยังไม่กลับมาเอง");
  }
  // ---- สกิลสายขั้น 4 (Lv.100) ต้องได้เข้าช่อง: ทุกอาชีพมีสกิลโจมตีพื้นฐาน 6 ท่าเต็มโควตาพอดี เดิมเติมช่องตามลำดับข้อมูล → สกิลสายไม่เคยเข้าช่อง
  //      ผู้เล่นดาบคู่ Lv.125 แจ้ง 2026-11-05: แทงเงาพิษ/ฟันเลือดไหลไม่หยุด ไม่ขึ้นในช่องสกิล บอทไม่ใช้
  {
    const { room, p, msgs, send } = mk();
    const L = (await import("../shared/skillData")).LEARNABLE as any[];
    const { pathRowId } = await import("../shared/classPathConfig");
    const kindOf = (id: string) => L.find((d) => d.id === id)!.kind;
    const tb = (lvls: Record<string, number>, saved?: string[]) => {
      p.cls = "twinblade"; p.level = 125; p.pathSt = { path: { id: "twin_naga" }, bonus: {} }; p.sp = 9999; p.maxSp = 9999; p.skillReady = {}; p.autoKeepMp = 0; p.autoMobs = undefined; p.dead = false; p.fx = [];
      p.skl = { levels: { [pathRowId("twin_naga")]: 1, ...lvls }, spent: 0, busy: null, done: new Map(), times: [] };
      p.quests = { ...p.quests, skillLoadout: saved, skillLoadoutOff: undefined };
    };
    const base = { dual_v1_a1: 10, dual_v1_a2: 10, dual_v1_a3: 10, dual_v1_b1: 5, dual_v2_a1: 10, dual_v2_a2: 10, dual_v2_a3: 10, dual_v2_b1: 5 };
    tb({ ...base, twin_naga_a1: 4, twin_naga_a2: 10 });
    const lo: string[] = (room as any).loadoutList(p);
    assert.ok(lo.includes("twin_naga_a1") && lo.includes("twin_naga_a2"), lo.join());
    assert.equal(lo.filter((id) => kindOf(id) === "active").length, 6); assert.equal(lo.filter((id) => kindOf(id) === "buff").length, 2);
    pass("ดาบคู่ Lv.125 (พื้นฐาน 6 ท่า + สายนาคา 2 ท่า): ชุดเริ่มต้นใส่แทงเงาพิษ/ฟันเลือดไหลไม่หยุด (โจมตียังไม่เกิน 6)");
    const order = L.map((d) => d.id);
    assert.deepEqual(lo, [...lo].sort((a, b) => order.indexOf(a) - order.indexOf(b))); pass("ลำดับในช่อง (คีย์ลัด) ยังเรียงตามข้อมูลเดิม");
    for (const id of ["twin_naga_a1", "twin_naga_a2"]) assert.ok((room as any).learnedLevel(p, L.find((d) => d.id === id)) > 0);
    for (const id of lo) if (!id.startsWith("twin_naga")) p.skillReady[id] = 1e12;
    const got = new Set<string>();
    for (let i = 0; i < 4; i++) { const sk = (room as any).pickAutoSkill(p, 1000); got.add(sk); p.skillReady[sk] = 1e12; }
    assert.ok(got.has("twin_naga_a1") && got.has("twin_naga_a2"), [...got].join()); pass("บอทเลือกแทงเงาพิษ/ฟันเลือดไหลไม่หยุดเมื่อพร้อม");
    // server ร่ายจริง (เป้าเดี่ยว · หัก SP · ติดคูลดาวน์)
    let mx = -1, my = -1;
    for (let y = 2; y < 60 && mx < 0; y++) for (let x = 2; x < 60 && mx < 0; x++) if (room.map.isWalkable(x, y) && room.map.isWalkable(x + 1, y)) { mx = x + 1; my = y; p.x = x; p.y = y; }
    for (const id of ["twin_naga_a1", "twin_naga_a2"]) {
      const m: any = { kind: "mob", id: "nm_" + id, type: "mud_crab", name: "x", alive: true, x: mx, y: my, hp: 9e8, maxHp: 9e8, moveMs: 500, path: [], nextStepAt: 0, respawnAt: 0, nextWanderAt: Infinity, aggro: null, aggroFrom: null, nextAttackAt: 0, chaseKey: null, elem: (await import("../server/src/elementEngine")).newElemState(), auraRefreshed: new Set() };
      room.mobs.set(m.id, m);
      const d = L.find((x) => x.id === id); p.skillReady = {}; p.sp = 9999; p.castUntil = 0;
      assert.equal((room as any).castLearned(p, m, d, (room as any).learnedLevel(p, d), 5_000_000), true);
      assert.ok(p.sp < 9999 && (p.skillReady[id] ?? 0) > 5_000_000); room.mobs.delete(m.id);
    }
    pass("server ร่ายแทงเงาพิษ/ฟันเลือดไหลไม่หยุดได้จริง (หัก SP + ติดคูลดาวน์)");
    // ทุกอาชีพ/ทุกสาย: เรียนครบทุกท่า ชุดเริ่มต้นได้สกิลสายครบโควตา
    const { PATHS } = await import("../shared/classPathConfig") as any;
    let checked = 0;
    for (const path of (PATHS ?? []) as { id: string; cls?: string; class?: string }[]) {
      const pd = L.filter((d) => d.path === path.id && d.kind === "active" && d.implemented);
      if (!pd.length) continue;
      const cls = pd[0].class, all: Record<string, number> = { [pathRowId(path.id)]: 1 };
      for (const d of L.filter((x) => x.class === cls && (!x.path || x.path === path.id))) all[d.id] = 1;
      p.cls = cls; p.pathSt = { path: { id: path.id }, bonus: {} }; p.skl = { levels: all, spent: 0, busy: null, done: new Map(), times: [] }; p.quests = { ...p.quests, skillLoadout: undefined, skillLoadoutOff: undefined };
      const lo2: string[] = (room as any).loadoutList(p);
      const atk = lo2.filter((id) => kindOf(id) === "active");
      assert.ok(atk.length === 6 && pd.every((d) => atk.includes(d.id)), `${path.id}: ${atk.join()}`);
      checked++;
    }
    assert.ok(checked >= 12, `ตรวจ ${checked} สาย`); pass(`ทุกสาย (${checked}): เรียนครบ ชุดเริ่มต้นได้สกิลโจมตีของสายครบ`);
    // ชุดที่บันทึกไว้แล้วเต็ม: เรียนท่าใหม่ไม่ดันของเดิมออก (ช่องเต็ม = สลับเอง) แต่บอกผู้เล่น
    const six = ["dual_v1_a1", "dual_v1_a2", "dual_v1_a3", "dual_v2_a1", "dual_v2_a2", "dual_v2_a3", "dual_v1_b1", "dual_v2_b1"];
    tb({ ...base, twin_naga_a1: 4, twin_naga_a2: 10 }, six);
    assert.deepEqual((room as any).loadoutList(p), six); pass("ชุดที่ผู้เล่นตั้งไว้เต็ม: คงเดิม (ไม่สลับให้เอง)");
    msgs.length = 0;
    (room as any).loadoutFullNotice(p, { ...base, twin_naga_a1: 4 });
    const nt = msgs.filter((m) => m.t === "notice").map((m) => m.text).join();
    assert.ok(nt.includes("ฟันเลือดไหลไม่หยุด") && !nt.includes("แทงเงาพิษ"), nt); pass("เรียนท่าใหม่ตอนช่องเต็ม: แจ้งชื่อสกิลที่ยังไม่ได้ใส่ช่อง (เฉพาะท่าที่เพิ่งเรียน)");
    // ผู้เล่นใส่สกิลสายลงช่องเอง (แทนช่องโจมตี 1) ผ่านข้อความจริง
    p.pathSt = null; p.skl.load = undefined;
    await send({ t: "skill_loadout", ids: ["twin_naga_a1", ...six.slice(1)] });
    assert.deepEqual((room as any).loadoutList(p), ["twin_naga_a1", ...six.slice(1)]); pass("ใส่สกิลสาย (แทงเงาพิษ) ลงช่องโจมตี 1 เอง: server รับ แทนสกิลเดิม");
    p.pathSt = { path: { id: "twin_naga" }, bonus: {} };
    assert.ok((room as any).learnedLevel(p, L.find((d) => d.id === "twin_naga_a1")) > 0 && (room as any).learnedLevel(p, L.find((d) => d.id === "dual_v1_a1")) === 0); pass("สกิลสายที่ใส่ช่องใช้ได้ · ตัวที่ถูกแทนใช้ไม่ได้");
    // ปุ่ม "ใส่สกิลสายแทนสกิลพื้นฐาน" (promoteHighTier) กับชุดเต็มที่บันทึกไว้
    const { promoteHighTier, promotable } = await import("../shared/skillLoadout");
    const learnedW = L.filter((d) => p.skl.levels[d.id] >= 1 && (d.kind === "active" || d.kind === "buff")).map((d) => ({ id: d.id, kind: d.kind, tier: d.tier }));
    assert.deepEqual(promotable(six, learnedW, "twinblade"), ["twin_naga_a1", "twin_naga_a2"]); pass("ชุดเต็มขั้น 1–2: ปุ่มเสนอใส่ แทงเงาพิษ/ฟันเลือดไหลไม่หยุด");
    const pr = promoteHighTier(six, learnedW, "twinblade");
    assert.deepEqual(pr, ["dual_v1_a1", "twin_naga_a1", "twin_naga_a2", "dual_v2_a1", "dual_v2_a2", "dual_v2_a3", "dual_v1_b1", "dual_v2_b1"]); pass("ใส่สกิลสายแทนตัวขั้น 1 ท้าย ๆ ในช่องเดิม (ช่อง 2–3) ตัวอื่นคงช่อง");
    await send({ t: "skill_loadout", ids: six }); await send({ t: "skill_loadout", ids: pr });
    assert.deepEqual((room as any).loadoutList(p), pr); assert.deepEqual(promotable(pr, learnedW, "twinblade"), []); pass("server รับชุดที่ปุ่มสร้าง · กดแล้วไม่มีอะไรให้เสนออีก");
    const withBuff = [...learnedW, { id: "twin_naga_b1", kind: "buff", tier: 4 }];
    const pb = promoteHighTier(six, withBuff, "twinblade");
    assert.ok(pb.includes("twin_naga_b1") && pb.filter((id) => id.endsWith("_b1")).length === 2 && !pb.includes("dual_v1_b1")); pass("บัฟสายแทนบัฟขั้น 1 (ช่องบัฟ 2)");
    await send({ t: "skill_loadout", ids: six });
    msgs.length = 0; (room as any).loadoutFullNotice(p, p.skl.levels); assert.equal(msgs.filter((m) => m.t === "notice").length, 0); pass("ไม่ได้เรียนท่าใหม่ = ไม่แจ้ง");
  }
  // ---- ปล่อยจอย/WASD เร็ว: สั่งเดินไกลแล้วสั่งหยุดที่ช่องเดิม = หยุด (ผู้ใช้แจ้ง 2026-10-22: กดทีเดียวเดินยาว)
  {
    const { room, p, send } = mk();
    let st = { x: 0, y: 0 }, far: { x: number; y: number } | null = null;   // หาช่องเดินได้ที่มีทางตรงไปทางขวา 6 ช่อง
    for (let y = 1; y < 80 && !far; y++) for (let x = 1; x < 80 && !far; x++) if ([0, 1, 2, 3, 4, 5, 6].every((k) => room.map.isWalkable(x + k, y))) { st = { x, y }; far = { x: x + 6, y }; }
    assert.ok(far);
    p.x = st.x; p.y = st.y; p.path = []; p.moveMs = 200; p.castUntil = 0;
    await send({ t: "move", x: far!.x, y: far!.y }); assert.ok(p.path.length >= 3); pass(`สั่งเดินไกล ${p.path.length} ก้าว`);
    await send({ t: "move", x: st.x, y: st.y }); assert.ok(p.path.length <= 1); pass("สั่งหยุดที่ช่องเดิมทันที (ยังไม่ก้าว): หยุดหลังก้าวที่ค้าง ไม่เดินต่อ/ไม่ถอยกลับ");
    p.path = []; await send({ t: "move", x: st.x, y: st.y }); assert.equal(p.path.length, 0); pass("ยืนนิ่งแล้วสั่งช่องเดิม: ไม่เดิน");
  }
  console.log(`ผ่านทั้งหมด ${n} ข้อ`);
})();
