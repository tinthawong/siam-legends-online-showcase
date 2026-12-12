// ทดสอบรับรางวัลเควสระยะไกล (claimQuest) + รับเควสถัดไปอัตโนมัติ (autoAccept) กับโค้ด MapRoom จริง
//   node tools/run_test_quest_claim.mjs        (ใช้ esbuild ที่มีอยู่ ไม่ต้องติดตั้งอะไรเพิ่ม · ไม่แตะฐานข้อมูล/wrangler)
import assert from "node:assert/strict";
import { MapRoom } from "../server/src/MapRoom";
import { MAPS } from "../shared/map";
import { NPCS, QUESTS, canClaim, autoAcceptAfter, emptyLog } from "../shared/quests";
import QUEST_DATA from "../shared/data/quests.json";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { ITEMS } from "../shared/items";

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

// เควสคุย (talk) ไม่มีในข้อมูลจริงแล้ว (q106 ถูกเอาออก) — ทดสอบกลไกด้วยเควสสมมติที่ฉีดเข้า QUESTS เฉพาะเทสต์นี้
QUESTS.t_talk = { ...QUESTS.q102, id: "t_talk", requires: [], minLevel: 1, type: "talk", target: "npc_weapon", turnIn: "npc_weapon", count: 1, autoAccept: false, reward: { exp: 0, money: 0, items: [] } };

// ---- ข้อมูล: claim popup ทุกข้อ · autoAccept ทุกข้อยกเว้น q120 (q101 รับต่อจากเควสมือใหม่ q100 ตั้งแต่ 2026-10-20) · q100 = เควสคุยกับชาวบ้าน ไม่อยู่ในสายนี้
const raw = (QUEST_DATA as any[]).filter((q) => q.id !== "q100");
assert.ok((QUEST_DATA as any[]).some((q) => q.id === "q100" && q.type === "talk"), "มีเควสมือใหม่ q100 (คุยกับชาวบ้าน)");
assert.equal(raw.length, 19);
assert.ok(!raw.some((q) => q.id === "q106") && !QUESTS.q106, "q106 (มีดกริชเล่มแรก) ถูกเอาออกแล้ว");
for (const q of raw) {
  assert.equal(q.claim, "popup", q.id);
  assert.equal(!!q.autoAccept, q.id !== "q120", q.id);
}
pass("quests.json: ทั้ง 19 ข้อ claim:popup · autoAccept ทุกข้อยกเว้น q120 · ไม่มี q106");

(async () => {
  // ---- canClaim (ฟังก์ชันตัดสินที่ server/client ใช้ร่วมกัน)
  {
    const log = { active: { q101: 5 }, done: [] as string[] };
    assert.equal(canClaim(QUESTS.q101, log, () => 0), false);
    log.active.q101 = 6;
    assert.equal(canClaim(QUESTS.q101, log, () => 0), true);
    assert.equal(canClaim(QUESTS.q101, { active: {}, done: [] }, () => 0), false);            // ไม่ได้รับเควส
    assert.equal(canClaim(QUESTS.q101, { active: {}, done: ["q101"] }, () => 0), false);      // ส่งไปแล้ว
    assert.equal(canClaim(QUESTS.t_talk, { active: { t_talk: 0 }, done: [] }, () => 0), false);   // เควสคุย: ต้องไปคุยกับ NPC เป้าหมายจริง
    assert.equal(canClaim(QUESTS.q102, { active: { q102: 0 }, done: [] }, (i) => (i === "crab_claw" ? 2 : 0)), false);
    assert.equal(canClaim(QUESTS.q102, { active: { q102: 0 }, done: [] }, (i) => (i === "crab_claw" ? 3 : 0)), true);
    pass("canClaim: ไม่ครบเป้า/ไม่ได้รับ/ส่งแล้ว/เควสคุย = false · ครบ = true");
  }

  // ---- เควสถัดไปตามธง autoAccept (ตรวจเลเวลด้วย)
  {
    const L = (done: string[]) => ({ active: {}, done });
    assert.deepEqual(autoAcceptAfter("q101", 1, L(["q101"])).map((q) => q.id), ["q102"]);
    assert.deepEqual(autoAcceptAfter("q102", 1, L(["q101", "q102"])).map((q) => q.id), []);          // q103 ต้องเลเวล 2
    assert.deepEqual(autoAcceptAfter("q102", 2, L(["q101", "q102"])).map((q) => q.id), ["q103"]);
    assert.deepEqual(autoAcceptAfter("q105", 5, L(["q101", "q102", "q103", "q104", "q105"])).map((q) => q.id), ["q107"]);   // q106 ถูกเอาออก: q107 รับต่อจาก q105 ทันที (เลเวล 5)
    assert.deepEqual(autoAcceptAfter("q119", 10, L(["q118", "q119"])).map((q) => q.id), []);        // q120 ไม่ตั้ง autoAccept
    pass("autoAcceptAfter: q102 รับให้ · q103 รอเลเวล 2 · q107 รับต่อจาก q105 · q120 ไม่รับให้");
  }

  // ---- server: ส่งซ้ำไม่ได้รางวัลซ้ำ + รับเควสถัดไป
  {
    const { p, send, msgs, clear } = mk();
    p.quests.active = { q101: 6 };
    await send({ t: "claimQuest", id: "q101" });
    assert.deepEqual(p.quests.done, ["q101"]);
    assert.equal(p.money, 20);
    assert.ok("q102" in p.quests.active, "q102 ควรถูกรับอัตโนมัติ");
    const r = take(msgs, "quest_reward");
    assert.equal(r.length, 1); assert.deepEqual(r[0].next, ["q102"]);
    clear();
    await send({ t: "claimQuest", id: "q101" });                    // ส่งซ้ำ
    await send({ t: "claimQuest", id: "q101" });                    // ส่งซ้ำอีก (เหมือนสองแท็บ)
    assert.deepEqual(p.quests.done, ["q101"]);
    assert.equal(p.money, 20);
    assert.equal(take(msgs, "quest_reward").length, 0);
    pass("claimQuest ซ้ำ/สองครั้งติด: ได้รางวัลครั้งเดียว (เบี้ย 20) · q102 ถูกรับให้ครั้งเดียว");
  }

  // ---- ไม่ครบเป้าส่งไม่ได้ / เควสที่ไม่ได้รับส่งไม่ได้
  {
    const { p, send, msgs } = mk();
    p.quests.active = { q101: 5 };
    await send({ t: "claimQuest", id: "q101" });
    await send({ t: "claimQuest", id: "q103" });                    // ไม่ได้รับเควสนี้
    await send({ t: "claimQuest", id: "nope" });
    assert.equal(p.money, 0); assert.deepEqual(p.quests.done, []); assert.equal(take(msgs, "quest_reward").length, 0);
    pass("ฆ่าไม่ครบ / เควสที่ไม่ได้รับ / id ปลอม: ไม่ได้รางวัล ไม่ข้ามเควส");
  }

  // ---- collect: หักของครั้งเดียว ให้ไอเท็ม ไม่ครบไม่ได้
  {
    const { p, send } = mk();
    p.quests.active = { q102: 0 };
    p.inv.set("crab_claw", 2);
    await send({ t: "claimQuest", id: "q102" });
    assert.deepEqual(p.quests.done, []); assert.equal(p.inv.get("crab_claw"), 2);
    p.inv.set("crab_claw", 4);
    await send({ t: "claimQuest", id: "q102" });
    await send({ t: "claimQuest", id: "q102" });
    assert.equal(p.inv.get("crab_claw"), 1);                         // หัก 3 ครั้งเดียว
    assert.equal(p.inv.get("potion_red"), 2);
    assert.equal(p.money, 30);
    pass("collect: ของไม่พอส่งไม่ได้ · พอแล้วหัก 3 ครั้งเดียว (4→1) ได้ยาแดง 2 เบี้ย 30 ไม่ซ้ำ");
  }

  // ---- claim ที่ไม่ใช่ popup ยังต้องใกล้ NPC: ใช้ quest_done เดิม
  {
    const saved = QUESTS.q101.claim;
    QUESTS.q101.claim = undefined;                                   // จำลองเควสที่ไม่ตั้ง claim
    const { p, send } = mk();
    p.quests.active = { q101: 6 };
    await send({ t: "claimQuest", id: "q101" });
    assert.deepEqual(p.quests.done, [], "ไม่ใช่ popup: claimQuest ต้องไม่ผ่าน");
    const thit = NPCS["npc_thit"];
    p.x = thit.x + 20; p.y = thit.y + 20;                            // ไกล NPC
    await send({ t: "quest_done", id: "q101" });
    assert.deepEqual(p.quests.done, [], "quest_done ไกล NPC ต้องไม่ผ่าน");
    p.x = thit.x; p.y = thit.y;                                       // ใกล้ NPC
    await send({ t: "quest_done", id: "q101" });
    assert.deepEqual(p.quests.done, ["q101"]);
    QUESTS.q101.claim = saved;
    pass("เควสที่ไม่ใช่ popup: claimQuest ไม่ผ่าน · quest_done ไกล NPC ไม่ผ่าน · ใกล้ NPC ผ่าน (พฤติกรรมเดิม)");
  }

  // ---- เควสคุย (สมมติ t_talk) ที่ตั้ง claim:popup ห้ามข้ามการไปคุย
  {
    const { p, send } = mk();
    p.quests.active = { t_talk: 0 };
    QUESTS.t_talk.claim = "popup";
    await send({ t: "claimQuest", id: "t_talk" });
    assert.deepEqual(p.quests.done, []);
    const w = NPCS["npc_weapon"]; p.x = w.x; p.y = w.y;
    await send({ t: "quest_done", id: "t_talk" });
    assert.deepEqual(p.quests.done, ["t_talk"]);
    pass("เควสคุย: claimQuest ข้ามไม่ได้ · ส่งที่ NPC เป้าหมายได้");
  }

  // ---- q107 รับได้เมื่อ q105 สำเร็จ ไม่ว่าจะมี q106 ค้างอยู่ใน done / unknown หรือไม่ (ผู้เล่นเดิมไม่พัง)
  {
    const { parseLog, canAccept } = await import("../shared/quests");
    for (const [label, raw] of [
      ["ไม่มี q106", { active: {}, done: ["q101", "q102", "q103", "q104", "q105"] }],
      ["q106 อยู่ใน done (ทำไปแล้ว → ไปอยู่ unknown)", { active: {}, done: ["q101", "q102", "q103", "q104", "q105", "q106"] }],
      ["q106 อยู่ใน unknown.done", { active: {}, done: ["q101", "q102", "q103", "q104", "q105"], unknown: { active: {}, done: ["q106"] } }],
    ] as [string, unknown][]) {
      const log = parseLog(JSON.stringify(raw));
      assert.equal(canAccept(QUESTS.q107, 5, log), true, label);
      assert.equal(canAccept(QUESTS.q107, 4, log), false, `${label}: เลเวลไม่ถึง`);
    }
    const stuck = parseLog(JSON.stringify({ active: { q106: 0 }, done: ["q101", "q102", "q103", "q104", "q105"] }));   // ค้างทำ q106 อยู่
    assert.equal(canAccept(QUESTS.q107, 5, stuck), true, "ค้าง q106 (active) → q107 รับได้");
    assert.deepEqual(stuck.active, {}, "q106 ที่ค้างไม่ถูกนำไปใช้");
    assert.deepEqual(stuck.unknown?.active, { q106: 0 }, "แต่เก็บไว้ใน unknown ให้ save เขียนกลับ (ไม่ทำข้อมูลหาย)");
    assert.equal(canAccept(QUESTS.q107, 5, parseLog(JSON.stringify({ active: {}, done: ["q101", "q102", "q103", "q104"] }))), false, "ยังไม่ทำ q105 → ยังรับไม่ได้");
    pass("q107 รับได้เมื่อมี q105 done ทั้งกรณีมี/ไม่มี q106 ใน done/unknown และกรณีค้าง q106 · ไม่ทำ q105 = รับไม่ได้");
  }

  // ---- วิ่งทั้งสาย q101–q120 ด้วย claimQuest: ผลรวมรางวัลตรงข้อมูล · รับถัดไปตามธง
  {
    const { p, send, msgs } = mk();
    p.level = 10;                                                      // ให้เลเวลถึงทุกข้อ (ทดสอบธงและรางวัล ไม่ใช่เลเวล)
    p.quests.active = { q101: 0 };
    let exp = 0, money = 0, potions = 0;
    const auto: string[] = [];
    for (const q of raw) {
      assert.ok(q.id in p.quests.active, `${q.id} ควรอยู่ใน active (เริ่มสาย/ถูกรับอัตโนมัติ)`);
      if (q.type === "kill") p.quests.active[q.id] = q.count;
      if (q.type === "collect") p.inv.set(QUESTS[q.id].target, (p.inv.get(QUESTS[q.id].target) ?? 0) + q.count);
      msgs.length = 0;
      await send({ t: "claimQuest", id: q.id });
      const r = take(msgs, "quest_reward")[0];
      assert.ok(r, `${q.id} ต้องส่งได้`);
      exp += r.exp; money += r.money; potions += (r.items.find((i: any) => i.item === "potion_red")?.count ?? 0);
      for (const a of r.next) auto.push(a);
      // เควสถัดไปที่ไม่ใช่ autoAccept (q120) ต้องให้เสนอที่ NPC = ยังไม่อยู่ใน active
      const nxt = raw[raw.indexOf(q) + 1];
      if (nxt && !nxt.autoAccept) { assert.ok(!(nxt.id in p.quests.active), `${nxt.id} ไม่ควรถูกรับให้`); p.quests.active[nxt.id] = 0; }
    }
    assert.equal(p.quests.done.filter((x: string) => x !== "q100").length, 19);
    assert.equal(money, raw.reduce((a, q) => a + q.reward.money, 0)); assert.equal(money, 9850); assert.equal(p.money, 9850);
    assert.equal(exp, raw.reduce((a, q) => a + q.reward.exp, 0)); assert.equal(exp, 1305);
    assert.equal(potions, raw.reduce((a, q) => a + q.reward.items.filter((i: any) => i.id === "potion_red").reduce((b: number, i: any) => b + i.count, 0), 0));
    assert.ok(!auto.includes("q101") && !auto.includes("q120"));
    assert.ok(ITEMS.potion_red);
    pass(`ทั้งสาย 19 ข้อ: เบี้ย ${money} / EXP ${exp} / ยาแดง ${potions} ตรงข้อมูล · รับอัตโนมัติ ${auto.length} ข้อ (ไม่รวม q101/q120)`);
  }

  console.log(`ผ่านทั้งหมด ${n} กลุ่ม`);
})().catch((e) => { console.error(e); process.exit(1); });
