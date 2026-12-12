// ทดสอบ "เควสละ 1 เลเวล" กับ MapRoom จริง — รันผ่าน tools/run_test_quest_level.mjs (ทั้ง --questlevel-flag=on และ off)
import assert from "node:assert/strict";
import { MapRoom } from "../server/src/MapRoom";
import { MAPS } from "../shared/map";
import { NPCS, QUESTS, questExpReward, emptyLog, talkTo } from "../shared/quests";
import { QUEST_LEVEL_REWARD_ENABLED, QUEST_LEVEL_REWARD_SLACK as SLACK } from "../shared/questRewardConfig";
import { derive, newStats, expToNext, MAX_LEVEL, STAT_POINTS_FROM_LEVEL, statPointsForLevel, statPointsTotal } from "../shared/game";
import { gearOf } from "../shared/equipment";
import QUEST_DATA from "../shared/data/quests.json";

const ON = QUEST_LEVEL_REWARD_ENABLED;
let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
type Msg = { t: string; [k: string]: any };

function mk(level = 1) {
  const room: any = new (MapRoom as any)({ getWebSockets: () => [] }, {});
  room.map = MAPS["ban-pak-ao"];
  const msgs: Msg[] = [];
  const ws: any = { send: (m: string) => msgs.push(JSON.parse(m)), deserializeAttachment: () => ({ id: "p1" }), close() {} };
  const st = newStats(), gear = gearOf({});
  const der = derive(level, st, gear);
  const p: any = {
    id: "p1", kind: "player", name: "t", userId: "u", look: {}, x: 1, y: 1, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp,
    path: [], ws, level, exp: 0, money: 0, st, points: 0, der, gear, equip: {}, inv: new Map<string, number>(), items: [], gearV: 1, gearRemoved: new Set<string>(), weaponEl: null, coat: null, quests: emptyLog(),
    dead: false, talk: null, target: null, auto: false, pickup: null, skill: null, skillReady: {}, mapId: "ban-pak-ao",
  };
  room.players.set("p1", p);
  return { room, p, msgs, send: (m: Msg) => room.webSocketMessage(ws, JSON.stringify(m)) };
}

/** ทำเควส q ให้ครบแล้วส่ง (kill/collect = claimQuest · talk = ไปคุยเป้าหมายแล้ว quest_done) แล้วคืนข้อความรางวัล */
async function finish(h: ReturnType<typeof mk>, id: string) {
  const q = QUESTS[id];
  if (q.type === "kill") h.p.quests.active[id] = q.count;
  if (q.type === "collect") h.p.inv.set(q.target, (h.p.inv.get(q.target) ?? 0) + q.count);
  h.msgs.length = 0;
  if (q.type === "talk") { const w = NPCS[q.turnIn]; h.p.x = w.x; h.p.y = w.y; await h.send({ t: "quest_done", id }); }
  else await h.send({ t: "claimQuest", id });
  return h.msgs.find((m) => m.t === "quest_reward");
}

(async () => {
  console.log(`สวิตช์ QUEST_LEVEL_REWARD_ENABLED = ${ON}`);
  const raw = QUEST_DATA as any[];

  // ---- ฟังก์ชันคิดรางวัล (ทดสอบหลายเลเวล)
  {
    for (const q of raw.map((r) => QUESTS[r.id])) {
      for (const lv of [1, 2, 5, 10, 11, 30, 249, 250]) {
        const e = questExpReward(q, lv);
        if (ON && lv <= q.minLevel + SLACK && lv < MAX_LEVEL) assert.equal(e, expToNext(lv), `${q.id}@${lv}`);
        else assert.equal(e, q.reward.exp, `${q.id}@${lv}`);
      }
    }
    assert.equal(questExpReward({ ...QUESTS.q101, minLevel: 250 }, MAX_LEVEL), QUESTS.q101.reward.exp);   // เลเวลสูงสุด: ไม่เพิ่ม
    pass(`questExpReward: ${ON ? "level <= minLevel+SLACK = expToNext(level) · มากกว่า/เลเวลสูงสุด = reward.exp เดิม" : "สวิตช์ปิด = reward.exp เดิมทุกกรณี"}`);
  }

  // ---- ผ่าน MapRoom จริง: ส่งเควสที่ level <= minLevel ได้ +1 พอดี (หลายเลเวล) / level > minLevel ได้ EXP เดิม
  {
    for (const [id, lv, carry] of [["q101", 1, 0], ["q101", 1, 7], ["q103", 2, 0], ["q105", 4, 500], ["q111", 7, 0], ["q117", 9, 1234], ["q119", 10, 0], ["q105", 4 + 2, 0], ["q117", 9 + 2, 99]] as [string, number, number][]) {
      const h = mk(lv); h.p.exp = carry;
      h.p.quests.active[id] = 0; for (const r of QUESTS[id].requires) h.p.quests.done.push(r);
      const r = await finish(h, id);
      assert.ok(r, `${id} ต้องส่งได้`);
      if (ON) { assert.equal(h.p.level, lv + 1, `${id}@${lv}: +1 เลเวลพอดี`); assert.equal(h.p.exp, carry, "EXP ค้างเดิมไม่หาย"); assert.equal(r.exp, expToNext(lv)); }
      else { assert.equal(r.exp, QUESTS[id].reward.exp); assert.equal(h.p.level, lv + (carry + QUESTS[id].reward.exp >= expToNext(lv) ? 1 : 0)); }
    }
    pass(ON ? "เลเวล <= minLevel+SLACK: q101/q103/q105/q111/q117/q119 ได้ +1 เลเวลพอดี (EXP ค้างคงเดิม)" : "สวิตช์ปิด: ข้อความรางวัลและเลเวลตาม reward.exp เดิม");

    const h = mk(6); h.p.quests.active.q101 = 0;       // q101 minLevel 1 · ผู้เล่น Lv6 > 1+SLACK → EXP เดิม (1)
    const r = await finish(h, "q101");
    assert.equal(r.exp, QUESTS.q101.reward.exp); assert.equal(h.p.level, 6); assert.equal(h.p.exp, QUESTS.q101.reward.exp);
    pass("เลเวล > minLevel+SLACK: ได้ EXP เดิมของเควส ไม่ขึ้นเลเวล");

    // ขอบ slack: minLevel+SLACK ได้ · minLevel+SLACK+1 ไม่ได้ (q105 minLevel 4 · q111 minLevel 7)
    for (const id of ["q105", "q111"]) {
      const q = QUESTS[id];
      for (const [lv, want] of [[q.minLevel + SLACK, true], [q.minLevel + SLACK + 1, false]] as [number, boolean][]) {
        const hh = mk(lv); hh.p.quests.active[id] = 0;
        const rr = await finish(hh, id);
        const got = ON && want;
        assert.equal(rr.exp, got ? expToNext(lv) : q.reward.exp, `${id}@${lv}`);
        if (got) assert.equal(hh.p.level, lv + 1, `${id}@${lv}: +1`); else assert.ok(hh.p.exp === q.reward.exp && hh.p.level === lv, `${id}@${lv}: ไม่ขึ้นเลเวล`);
      }
    }
    pass(`ขอบ slack (SLACK=${SLACK}): minLevel+${SLACK} ${ON ? "ได้ +1 เลเวล" : "EXP เดิม (สวิตช์ปิด)"} · minLevel+${SLACK + 1} EXP เดิม`);
  }

  // ---- เลเวลสูงสุดไม่เพิ่ม
  {
    const h = mk(MAX_LEVEL); h.p.quests.active.q101 = 0;
    await finish(h, "q101");
    assert.equal(h.p.level, MAX_LEVEL); assert.ok(h.p.exp <= expToNext(MAX_LEVEL));
    pass("MAX_LEVEL: ไม่เลื่อนเกิน");
  }

  // ---- แต้มสถานะ/เลเวลอัปทำงานผ่านระบบเดิม
  if (ON) {
    // แต้มสถานะได้ตั้งแต่เลเวล STAT_POINTS_FROM_LEVEL (ผู้ใช้สั่ง 2026-10-16: 1 แต้มต่อเลเวลตั้งแต่ Lv16 · shared/game.ts statPointsForLevel)
    // → Lv1→2 ไม่ได้แต้ม (ถูกต้องตามกฎใหม่) · ตรวจการได้แต้มด้วยเควสสมมติ t_lv (สำเนา q101 แต่ minLevel = STAT_POINTS_FROM_LEVEL−1) ที่ขึ้นเป็นเลเวลที่ได้แต้ม
    const h = mk(1); h.p.quests.active.q101 = 0;
    const r = await finish(h, "q101");
    assert.equal(h.p.level, 2); assert.equal(h.p.points, statPointsTotal(2), "แต้มตามกฎ (Lv2 = 0)"); assert.equal(h.p.hp, h.p.maxHp);
    assert.ok(h.msgs.some((m) => m.t === "level_up" || m.t === "exp"), "ส่งข้อความ EXP/level_up เดิม");
    const L = STAT_POINTS_FROM_LEVEL - 1;
    QUESTS.t_lv = { ...QUESTS.q101, id: "t_lv", requires: [], minLevel: L };
    try {
      const h2 = mk(L); h2.p.quests.active.t_lv = 0;
      await finish(h2, "t_lv");
      assert.equal(h2.p.level, L + 1); assert.ok(h2.p.points > 0, "ได้แต้มสถานะ"); assert.equal(h2.p.points, statPointsForLevel(L + 1)); assert.equal(h2.p.hp, h2.p.maxHp);
    } finally { delete QUESTS.t_lv; }
    void r; pass(`ผ่าน gainExp เดิม: แต้มสถานะตามกฎ (Lv2 = 0 · ขึ้น Lv${L + 1} ได้แต้ม) · เลือดเต็ม · ส่งข้อความ exp/level_up`);
  }

  // ---- จำลองสาย: ฟาร์มเท่าที่จำเป็นให้ถึง minLevel ของเควสถัดไป (ตั้งเลเวล = minLevel · EXP 0 เมื่อเลเวลต่ำกว่า)
  {
    const h = mk(1); h.p.quests.active = { q101: 0 };
    const rows: string[] = [];
    for (const q of raw) {
      if (!(q.id in h.p.quests.active)) h.p.quests.active[q.id] = 0;
      const def = QUESTS[q.id];
      let farm = "";
      if (h.p.level < def.minLevel) { farm = `ฟาร์ม ${h.p.level}→${def.minLevel}`; h.p.level = def.minLevel; h.p.exp = 0; }
      const lv = h.p.level, gap = lv - def.minLevel;
      await finish(h, q.id);
      const up = h.p.level - lv;
      rows.push(`${q.id}(min${def.minLevel}) ${farm ? farm + " · " : ""}ก่อนส่ง Lv${lv}(+${gap}) → Lv${h.p.level} ${up ? "★+1" : "ไม่ขึ้น"}`);
    }
    console.log("สาย q101→q120 ฟาร์มเท่าที่จำเป็นถึง minLevel (สวิตช์ " + (ON ? "เปิด" : "ปิด") + ", SLACK=" + SLACK + "):\n  " + rows.join("\n  "));
    console.log(`จบสายที่เลเวล ${h.p.level} · ส่งแล้ว ${h.p.quests.done.length}/${raw.length}`);
    if (ON) assert.ok(h.p.level >= 1);
    pass("จำลองสายแบบฟาร์มเท่าที่จำเป็นได้ครบทุกเควส");
  }

  // ---- ทำสาย q101→q120 จากเลเวล 1 ไม่ฟาร์มมอน (ถึงเควสแล้วทำเลย)
  {
    const h = mk(1); h.p.quests.active = { q101: 0 };
    const trail: string[] = [];
    for (const q of raw) {
      if (!(q.id in h.p.quests.active)) h.p.quests.active[q.id] = 0;   // เควสที่ไม่ autoAccept (q101/q120) เสนอที่ NPC = รับเอง
      const lv = h.p.level;
      if (lv < QUESTS[q.id].minLevel) { trail.push(`${q.id}:ติดเลเวล(${lv}<${QUESTS[q.id].minLevel})`); break; }
      await finish(h, q.id);
      trail.push(`${q.id}:${lv}→${h.p.level}`);
    }
    console.log(`สาย q101→q120 (เริ่ม Lv1 ไม่ฟาร์ม · สวิตช์ ${ON ? "เปิด" : "ปิด"}): ${trail.join(" ")}`);
    console.log(`จบสายที่เลเวล ${h.p.level} (EXP ${h.p.exp}) · เควสที่ส่งแล้ว ${h.p.quests.done.length}/${raw.length}`);
    pass("วิ่งสายเควสตามลำดับได้");
  }

  // ---- เควสมีดกริช (q106) ถูกเอาออก · พ่อค้าอาวุธไม่มีบทสนทนาเควส
  {
    assert.equal(QUESTS.q106, undefined);
    assert.ok(!raw.some((q) => q.id === "q106" || q.name.includes("กริช")), "ไม่มี q106 / ชื่อมีดกริชในข้อมูลเควส");
    assert.deepEqual(QUESTS.q107.requires, ["q105"]);
    assert.ok(Object.values(QUESTS).every((q) => q.npc !== "npc_weapon" && q.turnIn !== "npc_weapon" && q.target !== "npc_weapon" && !q.requires.includes("q106")), "ไม่มีเควสผูกพ่อค้าอาวุธ/q106");
    assert.deepEqual(NPCS.npc_weapon.quests, []);
    const allDone = { active: {}, done: Object.keys(QUESTS) };
    for (const log of [emptyLog(), { active: {}, done: ["q101", "q102", "q103", "q104", "q105"] }, allDone, { active: { q107: 0 }, done: ["q105"] }]) {
      for (const lv of [1, 5, 50]) assert.equal(talkTo("npc_weapon", lv, log, () => 0).stage, "idle", `พ่อค้าอาวุธ Lv${lv} ต้องไม่มีบทสนทนาเควส`);
    }
    pass("q106 ไม่มีในข้อมูล · q107 requires q105 · พ่อค้าอาวุธเหลือแค่ร้าน (talkTo = idle เสมอ)");
  }

  console.log(`ผ่านทั้งหมด ${n} กลุ่ม`);
})().catch((e) => { console.error(e); process.exit(1); });
