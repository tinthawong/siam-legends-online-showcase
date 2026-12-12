// ทดสอบระบบเควสเด้งเอง (server ตัดสินทั้งหมด) กับโค้ด MapRoom จริงในโหนด ไม่แตะ wrangler/ฐานข้อมูล
//   node tools/run_test_quest_auto.mjs
import assert from "node:assert/strict";
import { MapRoom } from "../server/src/MapRoom";
import { MAPS } from "../shared/map";
import { QUESTS, emptyLog, type QuestLog } from "../shared/quests";
import { offerable, remoteClaimable, wouldOverflow, QUEST_AUTO_RATE } from "../shared/questAuto";
import QUEST_DATA from "../shared/data/quests.json";
import TN from "../shared/data/quests_thungna.json";
import { derive, expToNext, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
type Msg = { t: string; [k: string]: any };

function mk(mapId = "thung-na", level = 12, log: QuestLog = emptyLog()) {
  const room: any = new (MapRoom as any)({ getWebSockets: () => [] }, {});
  room.map = MAPS[mapId];
  room.chatPresence = () => {};   // ไม่มี ChatHub ในเทสต์
  const msgs: Msg[] = [];
  const ws: any = { send: (m: string) => msgs.push(JSON.parse(m)), deserializeAttachment: () => ({ id: "p1" }), close() {} };
  const st = newStats(), gear = gearOf({});
  const der = derive(level, st, gear);
  const p: any = {
    id: "p1", kind: "player", name: "t", userId: "u", look: {}, x: 1, y: 1, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp,
    path: [], ws, level, exp: 0, money: 0, st, points: 0, der, gear, equip: {}, inv: new Map<string, number>(), quests: log,
    items: [], gearV: 1, gearRemoved: new Set<string>(), weaponEl: null,   // อุปกรณ์แบบ instance (enhance-system): รางวัล/ถอนของผ่าน give/take/invOf
    dead: false, talk: null, target: null, auto: false, pickup: null, skill: null, skillReady: {}, mapId,
  };
  room.players.set("p1", p);
  const send = (m: Msg) => room.webSocketMessage(ws, JSON.stringify(m));
  const sendRaw = (m: unknown) => room.webSocketMessage(ws, JSON.stringify(m));
  return { room, p, send, sendRaw, msgs, clear: () => { msgs.length = 0; } };
}
const take = (msgs: Msg[], t: string, id?: string) => msgs.filter((m) => m.t === t && (id === undefined || m.id === id));
const enable = (...ids: string[]) => { for (const id of ids) (QUESTS[id] as any).enabled = true; };
const disable = (...ids: string[]) => { for (const id of ids) (QUESTS[id] as any).enabled = false; };
// เทสต์นี้ตรวจร่าง tn_* และเควสเดิม · ปิดเควสแมพ mq_* (2026-10-30 · ตรวจแยกใน tools/test_map_quests.ts) ไม่ให้ปนการเสนอ/นับมอนในทุ่งนา
disable(...Object.keys(QUESTS).filter((id) => id.startsWith("mq_")));

(async () => {
  // ---- ข้อมูล
  {
    const tn = TN as any[];
    assert.equal(tn.length, 6);
    for (const q of tn) { assert.equal(q.enabled, false, q.id); assert.equal(q.npc, "npc_farmer"); assert.equal(q.skippable, false); assert.equal(q.auto_offer, true); assert.equal(q.need_npc, false); assert.equal(q.claim_remote, true); }
    const want: Record<string, [number, number]> = { tn_q1: [7400, 3700], tn_q2: [7900, 3900], tn_q3: [8900, 4500], tn_q4: [11000, 5500], tn_q5: [12000, 6000], tn_q6: [44100, 17600] };
    for (const [id, [exp, money]] of Object.entries(want)) { assert.equal(QUESTS[id].reward.exp, exp, id); assert.equal(QUESTS[id].reward.money, money, id); assert.equal(QUESTS[id].enabled, false, id); }
    assert.deepEqual(QUESTS.tn_q1.reward.items, [{ item: "potion_red", count: 5 }]);
    assert.deepEqual(QUESTS.tn_q2.reward.items, [{ item: "potion_sky", count: 5 }]);
    assert.deepEqual(QUESTS.tn_q6.reward.items, []);
    assert.deepEqual(QUESTS.tn_q3.requires, ["tn_q1"]); assert.deepEqual(QUESTS.tn_q6.requires, ["tn_q4"]);
    assert.equal(QUESTS.tn_q1.target, "field_rat"); assert.equal(QUESTS.tn_q6.target, "river_crocodile");
    pass("เควส thung-na 6 ข้อ: enabled:false ทั้งหมด · รางวัลแบบ 25% ตามที่อนุมัติ · ไอเทมตามไฟล์ (potion_red/potion_sky) · prerequisite ถูกต้อง");
    for (const q of QUEST_DATA as any[]) { const d = QUESTS[q.id]; assert.equal(d.needNpc, false, q.id); assert.equal(d.autoOffer, true, q.id); assert.equal(d.enabled, true, q.id); assert.equal(remoteClaimable(d), q.type !== "talk", q.id); assert.equal(d.offerWhen?.map, q.offer_when?.map ?? "ban-pak-ao", q.id); }   // q100 (เควสมือใหม่ เพิ่ม 2026-10-20 commit 3452df86) มี offer_when = nakhon-suwan · ที่เหลือแมพของลุงทิศ
    pass("เควสเดิม q101–q120 (QUEST_ANYWHERE): รับที่ไหนก็ได้ (เสนอเองในแมพของ NPC) · ส่ง/รับรางวัลระยะไกลได้ ยกเว้นเควสคุย");
  }

  // ---- ปิดอยู่ = ไม่เสนอ/รับไม่ได้
  {
    const { room, p, send, msgs } = mk("thung-na", 20);
    room.questOffers(p);
    assert.equal(take(msgs, "quest_offer").length, 0);
    await send({ t: "quest_accept", id: "tn_q1" });
    assert.equal(Object.keys(p.quests.active).length, 0);
    assert.equal(take(msgs, "quest_error", "tn_q1")[0]?.code, "BAD_REQUEST");
    assert.equal(offerable(QUESTS.tn_q1, 20, emptyLog(), "thung-na"), false);
    pass("enabled:false: ไม่เสนอ · quest_accept → BAD_REQUEST · ไม่เปลี่ยนสถานะ");
  }

  enable("tn_q1", "tn_q2", "tn_q3", "tn_q4", "tn_q5", "tn_q6");
  try {
    // ---- เงื่อนไขเสนอ
    {
      const a = mk("thung-na", 12); a.room.questOffers(a.p);
      const tnOnly = (m: { id: string }) => m.id.startsWith("tn_");   // ทุ่งนามีเควสแมพ mq_tn_* (2026-10-30) ด้วย · ส่วนนี้ตรวจเฉพาะร่าง tn_*
      assert.deepEqual(take(a.msgs, "quest_offer").filter(tnOnly).map((m) => m.id).sort(), ["tn_q1", "tn_q2"]);
      const b = mk("thung-na", 11); b.room.questOffers(b.p); assert.equal(take(b.msgs, "quest_offer").filter(tnOnly).length, 0);
      const c = mk("ban-pak-ao", 20); c.room.questOffers(c.p); assert.equal(take(c.msgs, "quest_offer").filter((m) => m.id.startsWith("tn_")).length, 0);
      const d = mk("thung-na", 20, { active: {}, done: ["tn_q1", "tn_q2"] }); d.room.questOffers(d.p);
      assert.deepEqual(take(d.msgs, "quest_offer").filter(tnOnly).map((m) => m.id).sort(), ["tn_q3", "tn_q4"]);
      pass("เสนอเฉพาะที่เข้าเงื่อนไข: เลเวล 12 → tn_q1,tn_q2 · เลเวล 11/คนละแมพ → ไม่เสนอ · ทำ q1,q2 แล้ว → q3,q4 (q5 ต้อง q3 · q6 ต้อง q4 ก่อน) · ผู้เล่นเดิมที่ทำไปแล้วไม่ถูกเสนอซ้ำ");
    }

    // ---- เสนอครั้งเดียวต่อการเชื่อมต่อ + เชื่อมต่อใหม่เสนออีก
    {
      const { room, p, msgs } = mk("thung-na", 12);
      room.questOffers(p); room.questOffers(p); room.questOffers(p);
      assert.equal(take(msgs, "quest_offer", "tn_q1").length, 1);
      const again = mk("thung-na", 12); again.room.questOffers(again.p);
      assert.equal(take(again.msgs, "quest_offer", "tn_q1").length, 1);
      pass("quest_offer ส่งครั้งเดียวต่อเควสต่อการเชื่อมต่อ · เข้าแมพ/เชื่อมต่อใหม่แล้วเสนออีก (ตอบ 'ภายหลัง' ไม่ถูกจำถาวร)");
    }

    // ---- รับเควส: ต้องถูกเสนอก่อน · ซ้ำไม่ซ้อน
    {
      const { room, p, send, msgs, clear } = mk("thung-na", 12);
      await send({ t: "quest_accept", id: "tn_q1" });
      assert.equal(take(msgs, "quest_error", "tn_q1")[0]?.code, "BAD_REQUEST");
      assert.equal("tn_q1" in p.quests.active, false);
      room.questOffers(p); clear();
      await send({ t: "quest_accept", id: "tn_q1" });
      assert.equal(p.quests.active.tn_q1, 0);
      assert.equal(take(msgs, "quest_progress", "tn_q1")[0]?.n, 0);
      clear(); await send({ t: "quest_accept", id: "tn_q1" });
      assert.equal(p.quests.active.tn_q1, 0); assert.equal(take(msgs, "quest_error").length, 0);
      await send({ t: "quest_accept", id: "tn_q3" });   // ติด prerequisite + ไม่ได้ถูกเสนอ
      assert.equal(take(msgs, "quest_error", "tn_q3")[0]?.code, "BAD_REQUEST"); assert.equal("tn_q3" in p.quests.active, false);
      pass("quest_accept: ยังไม่ถูกเสนอ/ไม่เข้าเงื่อนไข = BAD_REQUEST · เสนอแล้วรับได้ (quest_progress n=0) · ส่งซ้ำไม่เกิดซ้อน/ไม่ error");
    }

    // ---- ความคืบหน้า + ครบ + รับรางวัล + รับซ้ำ
    {
      const { room, p, send, msgs, clear } = mk("thung-na", 12);
      room.questOffers(p); await send({ t: "quest_accept", id: "tn_q1" }); clear();
      for (let i = 0; i < 9; i++) room.countKill(p, "field_rat");
      assert.deepEqual(take(msgs, "quest_progress", "tn_q1").map((m) => m.n), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
      assert.equal(take(msgs, "quest_complete").length, 0);
      await send({ t: "quest_claim", id: "tn_q1" });
      assert.equal(take(msgs, "quest_error", "tn_q1")[0]?.code, "NOT_COMPLETE");
      assert.equal("tn_q1" in p.quests.active, true); assert.equal(p.money, 0);
      clear(); room.countKill(p, "field_rat"); room.countKill(p, "field_rat");   // ตัวที่ 10 + เกินเป้า
      assert.equal(take(msgs, "quest_progress", "tn_q1").map((m) => m.n).join(), "10");
      assert.equal(take(msgs, "quest_complete", "tn_q1").length, 1);
      pass("ความคืบหน้านับที่ server (quest_progress 1..10) · quest_complete ครั้งเดียวเมื่อครบ · ฆ่าเกินไม่ส่งซ้ำ · รับก่อนครบ = NOT_COMPLETE ไม่มีอะไรเปลี่ยน");
      clear();
      const expBefore = p.exp, lvBefore = p.level;
      await send({ t: "quest_claim", id: "tn_q1" });
      const c = take(msgs, "quest_claimed", "tn_q1");
      assert.equal(c.length, 1);
      assert.deepEqual(c[0].rewards, { exp: 7400, money: 3700, items: [{ item: "potion_red", count: 5 }] });
      assert.equal(p.money, 3700); assert.equal(p.inv.get("potion_red"), 5);
      assert.ok(p.exp > expBefore || p.level > lvBefore);
      assert.equal(p.quests.done.includes("tn_q1"), true); assert.equal("tn_q1" in p.quests.active, false);
      pass("quest_claim ครบแล้ว: ได้ EXP 7,400 / เบี้ย 3,700 / ยาแดง 5 ในจังหวะเดียว · quest_claimed ตรงรางวัล · ย้ายเข้า done");
      clear();
      const money = p.money, red = p.inv.get("potion_red"), exp = p.exp, lv = p.level;
      await send({ t: "quest_claim", id: "tn_q1" });
      assert.equal(take(msgs, "quest_error", "tn_q1")[0]?.code, "ALREADY_CLAIMED");
      assert.equal(p.money, money); assert.equal(p.inv.get("potion_red"), red); assert.equal(p.exp, exp); assert.equal(p.level, lv);
      assert.equal(p.quests.done.filter((x: string) => x === "tn_q1").length, 1);
      pass("รับซ้ำ = ALREADY_CLAIMED ไม่ได้รางวัลเพิ่ม ไม่มี id ซ้ำใน done");
    }

    // ---- เควสถัดไป (prerequisite) + เสนอตอนเลเวลขึ้น
    {
      const { room, p, send, msgs, clear } = mk("thung-na", 12);
      room.questOffers(p); await send({ t: "quest_accept", id: "tn_q1" });
      for (let i = 0; i < 10; i++) room.countKill(p, "field_rat");
      clear(); await send({ t: "quest_claim", id: "tn_q1" });
      assert.equal(take(msgs, "quest_offer", "tn_q3").length, 0);   // เลเวลยังไม่ถึง 14
      p.level = 13; p.exp = 0; clear();
      room.gainExp(p, expToNext(13));                               // เลเวลขึ้นเป็น 14 → เสนอ tn_q3 (ทำ q1 แล้ว)
      assert.equal(p.level >= 14, true);
      assert.equal(take(msgs, "quest_offer", "tn_q3").length, 1);
      assert.equal(take(msgs, "quest_offer", "tn_q1").length, 0);
      pass("เลเวลขึ้น → เสนอเควสที่เลเวลถึง (tn_q3) · เควสที่ทำแล้วไม่เสนอซ้ำ · ทำ q1 สำเร็จแต่เลเวลไม่ถึง = ยังไม่เสนอ q3");
    }

    // ---- ทำเควสก่อนหน้าสำเร็จ → เสนอเควสถัดไปทันที
    {
      const { room, p, send, msgs, clear } = mk("thung-na", 20, { active: {}, done: [] });
      room.questOffers(p); await send({ t: "quest_accept", id: "tn_q1" });
      for (let i = 0; i < 10; i++) room.countKill(p, "field_rat");
      clear(); await send({ t: "quest_claim", id: "tn_q1" });
      assert.equal(take(msgs, "quest_offer", "tn_q3").length, 1);
      pass("claim เควสก่อนหน้า → เสนอเควสถัดไปที่เข้าเงื่อนไขทันที (tn_q3)");
    }

    // ---- จำกัดอัตรา
    {
      const { room, p, send, msgs, clear } = mk("thung-na", 12);
      room.questOffers(p); clear();
      for (let i = 0; i < QUEST_AUTO_RATE.max + 3; i++) await send({ t: "quest_claim", id: "tn_q2" });   // ยังไม่ได้รับ → BAD_REQUEST แต่นับอัตรา
      const codes = take(msgs, "quest_error", "tn_q2").map((m) => m.code);
      assert.equal(codes.filter((c) => c === "BAD_REQUEST").length, QUEST_AUTO_RATE.max);
      assert.equal(codes.filter((c) => c === "RATE_LIMITED").length, 3);
      assert.equal(Object.keys(p.quests.active).length, 0);
      pass(`จำกัดอัตรา: เกิน ${QUEST_AUTO_RATE.max} ครั้งใน ${QUEST_AUTO_RATE.ms / 1000} วิ → RATE_LIMITED ไม่มีสถานะเปลี่ยน`);
    }

    // ---- กระเป๋าเต็ม: ไม่เสียเควส ไม่เสียรางวัล
    {
      const { room, p, send, msgs, clear } = mk("thung-na", 12);
      room.questOffers(p); await send({ t: "quest_accept", id: "tn_q1" });
      for (let i = 0; i < 10; i++) room.countKill(p, "field_rat");
      p.inv.set("a", 1); p.inv.set("b", 1);
      room.invLimit = 2; clear();
      await send({ t: "quest_claim", id: "tn_q1" });
      assert.equal(take(msgs, "quest_error", "tn_q1")[0]?.code, "INVENTORY_FULL");
      assert.equal("tn_q1" in p.quests.active, true); assert.equal(p.quests.done.includes("tn_q1"), false);
      assert.equal(p.money, 0); assert.equal(p.inv.get("potion_red") ?? 0, 0);
      room.invLimit = 5; clear(); await send({ t: "quest_claim", id: "tn_q1" });
      assert.equal(take(msgs, "quest_claimed", "tn_q1").length, 1); assert.equal(p.money, 3700);
      assert.equal(wouldOverflow(new Map([["a", 1]]), [{ item: "b", count: 1 }], 1), true);
      assert.equal(wouldOverflow(new Map([["a", 1]]), [{ item: "a", count: 3 }], 1), false);
      assert.equal(wouldOverflow(new Map([["a", 1]]), [{ item: "b", count: 1 }], null), false);
      pass("กระเป๋าเต็ม: INVENTORY_FULL · เควสยัง active (ทำเสร็จรอรับ) · ไม่เสียรางวัล · เพิ่มช่องแล้วรับได้ · ไม่มีเพดาน (ค่าปัจจุบัน) = ไม่ทริกเกอร์");
    }

    // ---- เควสเก็บของ (จำลองเควสเด้งเองแบบ collect): ความคืบหน้าจากกระเป๋า
    {
      (QUESTS as any).t_col = { ...QUESTS.tn_q1, id: "t_col", name: "ทดสอบเก็บของ", type: "collect", target: "crab_claw", count: 3, requires: [], reward: { exp: 10, money: 5, items: [] } };
      const { room, p, send, msgs, clear } = mk("thung-na", 12);
      room.questOffers(p); await send({ t: "quest_accept", id: "t_col" }); clear();
      p.inv.set("crab_claw", 2); room.questInvChanged(p);
      assert.equal(take(msgs, "quest_progress", "t_col").map((m) => m.n).join(), "2"); assert.equal(take(msgs, "quest_complete").length, 0);
      p.inv.set("crab_claw", 3); room.questInvChanged(p);
      assert.equal(take(msgs, "quest_complete", "t_col").length, 1);
      room.questInvChanged(p); assert.equal(take(msgs, "quest_complete", "t_col").length, 1);
      clear(); await send({ t: "quest_claim", id: "t_col" });
      assert.equal(take(msgs, "quest_claimed", "t_col").length, 1); assert.equal(p.inv.get("crab_claw"), 0);
      delete (QUESTS as any).t_col;
      pass("เควสเก็บของ: ความคืบหน้าตามกระเป๋า · quest_complete ครั้งเดียว · รับแล้วหักของที่ส่ง");
    }

    // ---- เควสเดิม (QUEST_ANYWHERE): รับ/ส่งที่ไหนก็ได้ · เควสคุยรับได้แต่ส่งต้องไปคุยจริง
    {
      // q101 ต้องทำ q100 (เควสมือใหม่ที่นครสุวรรณ · commit 3452df86) ก่อน → เริ่มจากสถานะที่ส่ง q100 แล้ว
      const { room, p, send, msgs, clear } = mk("ban-pak-ao", 1, { active: {}, done: ["q100"] });
      room.questOffers(p);
      assert.deepEqual(take(msgs, "quest_offer").map((m: any) => m.id), ["q101"]);   // เสนอเอง (เลเวล 1 ได้ q101 อย่างเดียว)
      clear(); await send({ t: "quest_accept", id: "q101" });                              // ไม่ต้องอยู่ใกล้ NPC
      assert.equal("q101" in p.quests.active, true);
      p.quests.active.q101 = 6; clear();
      await send({ t: "quest_claim", id: "q101" });                                        // ส่งระยะไกลได้
      assert.equal(take(msgs, "quest_claimed", "q101").length, 1);
      p.level = 5; p.quests.done.push("q101", "q102", "q103", "q104", "q105"); room.questOffers(p); clear();
      // เควสคุยไม่มีในข้อมูลจริงแล้ว (q106 ถูกเอาออก) — ฉีดเควสสมมติ t_talk เฉพาะเทสต์นี้เพื่อตรวจกลไก
      QUESTS.t_talk = { ...QUESTS.q101, id: "t_talk", requires: [], minLevel: 1, type: "talk", target: "npc_weapon", turnIn: "npc_weapon", count: 1, reward: { exp: 0, money: 0, items: [] } };
      room.questOffers(p); clear();                                                  // เสนอเควสสมมติ (qOffered)
      assert.equal(remoteClaimable(QUESTS.t_talk), false); assert.equal(remoteClaimable(QUESTS.q101), true);
      await send({ t: "quest_accept", id: "t_talk" });                                     // เควสคุย: รับระยะไกลได้
      assert.equal("t_talk" in p.quests.active, true); clear();
      await send({ t: "quest_claim", id: "t_talk" });                                      // แต่ส่งต้องไปคุยกับ NPC เป้าหมายจริง
      assert.equal(take(msgs, "quest_error", "t_talk")[0]?.code, "BAD_REQUEST");
      delete QUESTS.t_talk;
      pass("เควสเดิม: เสนอเอง · quest_accept/quest_claim ไม่ต้องอยู่ใกล้ NPC · เควสคุยรับระยะไกลได้แต่ส่งระยะไกลไม่ได้");
    }
    // ---- ข้อมูลเสีย/โจมตี
    {
      const { p, sendRaw, msgs, clear } = mk("thung-na", 12);
      for (const bad of [{ t: "quest_claim" }, { t: "quest_claim", id: 5 }, { t: "quest_claim", id: "x".repeat(500) }, { t: "quest_claim", id: "no_such" }, { t: "quest_accept", id: {} }]) { clear(); await sendRaw(bad); }
      assert.equal(p.money, 0); assert.equal(p.quests.done.length, 0);
      pass("ข้อมูลผิดรูปแบบ (id ไม่ใช่สตริง/ยาวเกิน/ไม่มีเควส) ไม่ทำให้ล้มและไม่มีผลต่อสถานะ");
    }

    // ---- เข้าแมพ: ซิงก์ความคืบหน้าของเควสที่รับค้างอยู่ + เสนอเควสใหม่
    {
      const { room, p, msgs } = mk("thung-na", 12, { active: { tn_q1: 10 }, done: [] });
      room.questSync(p); room.questOffers(p);
      assert.equal(take(msgs, "quest_progress", "tn_q1")[0]?.n, 10); assert.equal(take(msgs, "quest_complete", "tn_q1").length, 1);
      assert.equal(take(msgs, "quest_offer", "tn_q1").length, 0); assert.equal(take(msgs, "quest_offer", "tn_q2").length, 1);
      pass("เข้าแมพ: ส่งความคืบหน้า+ครบแล้วของเควสที่ค้างอยู่ · ไม่เสนอเควสที่กำลังทำ · เสนอเควสอื่นที่เข้าเงื่อนไข");
    }

    // ---- เชื่อมต่อใหม่/เข้าแมพรอบถัดไป: เควสที่รับแล้ว/กำลังทำ/ส่งและรับรางวัลแล้ว ไม่ถูกเสนอซ้ำ
    {
      // 1) ผู้เล่นเดินเควสจนรับรางวัล แล้ว "เชื่อมต่อใหม่" (สร้างผู้เล่นใหม่จากสถานะที่บันทึก: quests = {active, done})
      const s1 = mk("thung-na", 20, { active: {}, done: [] });
      s1.room.questOffers(s1.p); s1.send({ t: "quest_accept", id: "tn_q1" });                  // รับแล้ว (กำลังทำ)
      const saved1 = JSON.parse(JSON.stringify(s1.p.quests));
      const r1 = mk("thung-na", 20, saved1); r1.room.questSync(r1.p); r1.room.questOffers(r1.p);
      assert.equal(take(r1.msgs, "quest_offer", "tn_q1").length, 0);                            // กำลังทำ → ไม่เสนอซ้ำ
      assert.equal(take(r1.msgs, "quest_offer", "tn_q2").length, 1);                            // เควสอื่นที่ยังไม่ได้รับ → เสนอ
      assert.equal(take(r1.msgs, "quest_progress", "tn_q1").length, 1);                         // ได้ซิงก์ความคืบหน้าแทน
      // 2) ทำครบแล้ว (รอรับรางวัล) แล้วเชื่อมต่อใหม่ → ไม่เสนอซ้ำ ได้ quest_complete เพื่อให้รับรางวัลต่อได้
      for (let i = 0; i < 10; i++) s1.room.countKill(s1.p, "field_rat");
      const saved2 = JSON.parse(JSON.stringify(s1.p.quests));
      const r2 = mk("thung-na", 20, saved2); r2.room.questSync(r2.p); r2.room.questOffers(r2.p);
      assert.equal(take(r2.msgs, "quest_offer", "tn_q1").length, 0);
      assert.equal(take(r2.msgs, "quest_complete", "tn_q1").length, 1);
      // 3) รับรางวัลแล้ว (done) → เชื่อมต่อใหม่/เข้าแมพรอบถัดไปกี่ครั้งก็ไม่เสนอ tn_q1 อีก
      r2.send({ t: "quest_claim", id: "tn_q1" });
      assert.equal(r2.p.quests.done.includes("tn_q1"), true);
      let saved = JSON.parse(JSON.stringify(r2.p.quests));
      for (let round = 0; round < 3; round++) {
        const rr = mk("thung-na", 20, saved); rr.room.questSync(rr.p); rr.room.questOffers(rr.p);
        assert.equal(take(rr.msgs, "quest_offer", "tn_q1").length, 0);
        assert.equal(Object.keys(rr.p.quests.active).includes("tn_q1"), false);
        saved = JSON.parse(JSON.stringify(rr.p.quests));
      }
      // 4) ต่อให้เสนอให้ใหม่แล้วถูก accept ซ้ำ ก็ไม่ได้เควสที่ทำแล้วกลับมา
      const rx = mk("thung-na", 20, saved); rx.room.questOffers(rx.p); rx.send({ t: "quest_accept", id: "tn_q1" });
      assert.equal("tn_q1" in rx.p.quests.active, false); assert.equal(take(rx.msgs, "quest_error", "tn_q1")[0]?.code, "ALREADY_CLAIMED");
      pass("เชื่อมต่อใหม่/เข้าแมพรอบถัดไป: เควสที่กำลังทำ → ไม่เสนอซ้ำ (ซิงก์ความคืบหน้าแทน) · ครบรอรับ → ไม่เสนอซ้ำ + quest_complete · รับรางวัลแล้ว → ไม่เสนออีกกี่รอบก็ตาม และ quest_accept ซ้ำ = ALREADY_CLAIMED");
    }
  } finally {
    disable("tn_q1", "tn_q2", "tn_q3", "tn_q4", "tn_q5", "tn_q6");
  }

  console.log(`\nผ่านทั้งหมด ${n} กลุ่ม`);
})().catch((e) => { console.error(e); process.exit(1); });
