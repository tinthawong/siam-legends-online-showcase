// ทดสอบบอทนำทำเควส (ตรรกะล้วน จำลองโลก) — node tools/run_test_quest_bot.mjs
import assert from "node:assert/strict";
import { BOT, createQuestBot } from "../client/src/ui/questBot";
import { QUESTS, type QuestLog } from "../shared/quests";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const RAT = QUESTS.tn_q1.target;   // มอนเป้าหมายของ tn_q1
(QUESTS as any).t_col = { ...QUESTS.tn_q1, id: "t_col", type: "collect", target: "crab_claw", count: 2 };
(QUESTS as any).t_unk = { ...QUESTS.tn_q1, id: "t_unk", type: "collect", target: "mystery_item", count: 1 };
type P = { id: string; x: number; y: number };

function world(opts: { log?: QuestLog; me?: any; hp?: number; map?: string } = {}) {
  let now = 10_000;
  const w = {
    advance(ms: number) { now += ms; },
    me: { x: 5, y: 5, moving: false, targetId: null as string | null, dead: false, ...(opts.me ?? {}) },
    mobs: {} as Record<string, P[]>, ground: {} as Record<string, P[]>,
    log: opts.log ?? { active: { tn_q1: 0 }, done: [] }, inv: {} as Record<string, number>, hp: opts.hp ?? 1, map: opts.map ?? "thung-na",
    sent: [] as any[], toasts: [] as string[], walks: [] as [number, number][], exits: [] as string[], changes: [] as (string | null)[],
  };
  const bot = createQuestBot({
    now: () => now, send: (m) => w.sent.push(m), me: () => w.me, mobs: (t) => w.mobs[t] ?? [], ground: (i) => (w.ground[i] ?? []).map((g) => ({ ...g })),
    zone: (t) => (t === RAT ? { x0: 30, y0: 30, x1: 40, y1: 38 } : t === "mud_crab" ? { x0: 10, y0: 10, x1: 20, y1: 18 } : null),
    mobOfItem: (i) => (i === "crab_claw" ? "mud_crab" : null), walkTo: (x, y) => { w.walks.push([x, y]); return true; },
    log: () => w.log, inv: (i) => w.inv[i] ?? 0, mapId: () => w.map, questMap: () => "thung-na",
    goExit: (m) => { w.exits.push(m); return true; }, hpFrac: () => w.hp, toast: (s) => w.toasts.push(s), onChange: (a) => w.changes.push(a),
  });
  const run = (ticks: number) => { for (let i = 0; i < ticks; i++) { w.advance(BOT.TICK_MS); bot.tick(); } };
  return { w, bot, run };
}

// ---- ล่ามอน
{
  const { w, bot, run } = world();
  bot.start("tn_q1"); assert.equal(bot.active(), "tn_q1");
  run(1); assert.deepEqual(w.walks, [[35, 34]]); assert.equal(w.sent.length, 0);
  w.me.x = 33; w.me.y = 33; w.me.moving = false; w.mobs[RAT] = [{ id: "m2", x: 36, y: 36 }, { id: "m1", x: 34, y: 33 }];
  run(3); assert.deepEqual(w.sent, [{ t: "attack", target: "m1" }]);
  const c = w.sent.length; w.me.targetId = "m1"; run(6); assert.equal(w.sent.length, c);
  w.me.targetId = null; w.mobs[RAT] = [{ id: "m2", x: 36, y: 36 }]; run(3);
  assert.deepEqual(w.sent[w.sent.length - 1], { t: "attack", target: "m2" });
  pass("เควสล่ามอน: เดินเข้าโซน → ตีตัวใกล้สุด → รอจนตาย (ไม่สั่งซ้ำ) → ตัวถัดไป");
}
// ---- คุมจังหวะ + รอเกิดใหม่
{
  const { w, bot, run } = world({ me: { x: 33, y: 33 } });
  w.mobs[RAT] = [{ id: "m1", x: 34, y: 33 }]; bot.start("tn_q1");
  w.advance(BOT.TICK_MS); bot.tick(); w.advance(100); bot.tick(); w.advance(100); bot.tick();
  assert.equal(w.sent.length, 1);
  w.mobs[RAT] = []; w.sent.length = 0; w.walks.length = 0; run(5);
  assert.equal(w.sent.length, 0); assert.equal(w.walks.length, 0); assert.equal(bot.active(), "tn_q1");
  pass("คุมจังหวะสั่ง (ไม่รัว) · อยู่ในโซนแต่ไม่มีมอน = รอเกิดใหม่ ไม่เดินวน ไม่หยุดบอท");
}
// ---- คิว
{
  const { w, bot, run } = world({ me: { x: 33, y: 33 }, log: { active: { tn_q1: 0, tn_q2: 0 }, done: [] } });
  w.mobs[RAT] = [{ id: "m1", x: 34, y: 33 }]; bot.start("tn_q1"); bot.start("tn_q2"); bot.start("tn_q1");
  assert.deepEqual(bot.queued(), ["tn_q1", "tn_q2"]);
  w.log.active.tn_q1 = 10; run(1); assert.equal(bot.active(), "tn_q2");
  delete w.log.active.tn_q2; w.log.done.push("tn_q2"); run(1); assert.equal(bot.active(), null);
  assert.deepEqual(w.changes.slice(-2), ["tn_q2", null]);
  pass("ครบแล้วไปเควสถัดไปเอง (เรียงตามที่รับ ไม่ซ้ำ) · หมดคิว = บอทหยุด · แจ้งหน้าจอทุกครั้งที่เปลี่ยน");
}
// ---- เก็บของ
{
  const { w, bot, run } = world({ me: { x: 12, y: 12 }, log: { active: { t_col: 0 }, done: [] } });
  w.ground.crab_claw = [{ id: "g2", x: 18, y: 18 }, { id: "g1", x: 13, y: 12 }]; w.mobs.mud_crab = [{ id: "c1", x: 14, y: 14 }];
  bot.start("t_col"); run(1);
  assert.deepEqual(w.sent, [{ t: "pickup", id: "g1" }]);
  run(2); assert.equal(w.sent.length, 1);
  w.ground.crab_claw = []; run(3);
  assert.deepEqual(w.sent[w.sent.length - 1], { t: "attack", target: "c1" });
  pass("เควสเก็บของ: เก็บของบนพื้นก่อน (ใกล้สุด) แล้วรอเก็บเสร็จ · ไม่มีของ → ตีมอนที่ดรอปของนั้น");
}
{
  const { w, bot, run } = world({ log: { active: { t_unk: 0 }, done: [] } });
  bot.start("t_unk"); run(2);
  assert.equal(bot.active(), null); assert.ok(w.toasts.some((s) => s.includes("ไม่รู้ว่ามอนตัวไหนดรอป")));
  pass("เก็บของที่ไม่รู้ว่ามอนไหนดรอป: บอทหยุดพร้อมแจ้งเหตุผล (ไม่เดาเอง)");
}
// ---- หยุดเอง
{
  let o = world({ me: { x: 33, y: 33 } }); o.w.mobs[RAT] = [{ id: "m1", x: 34, y: 33 }];
  o.bot.start("tn_q1"); o.bot.userControl(); assert.equal(o.bot.active(), null); o.run(5); assert.equal(o.w.sent.length, 0);
  o = world({ me: { x: 33, y: 33, dead: true } }); o.bot.start("tn_q1"); o.run(1); assert.equal(o.bot.active(), null); assert.ok(o.w.toasts[0].includes("สลบ"));
  o = world({ me: { x: 33, y: 33 }, hp: 0.2 }); o.bot.start("tn_q1"); o.run(1); assert.equal(o.bot.active(), null); assert.ok(o.w.toasts[0].includes("เลือดต่ำ"));
  o = world({ map: "ban-pak-ao" }); o.bot.start("tn_q1"); o.run(1); assert.equal(o.bot.active(), null); assert.deepEqual(o.w.exits, ["thung-na"]);
  o = world(); o.bot.start("no_such_quest"); assert.equal(o.bot.active(), null);
  o = world(); o.bot.start("tn_q1"); o.bot.reset(); assert.equal(o.bot.active(), null); o.run(3); assert.equal(o.w.sent.length + o.w.walks.length, 0);
  pass("หยุดเอง: ผู้เล่นสั่งเอง · สลบ · เลือดต่ำ · คนละแมพ (พาไปใกล้ทางออก ไม่วาร์ปเอง) · เควสไม่รู้จัก · reset");
}
// ---- ใช้เฉพาะ attack / pickup
{
  const { w, bot, run } = world({ me: { x: 12, y: 12 }, log: { active: { tn_q1: 0, t_col: 0 }, done: [] } });
  w.ground.crab_claw = [{ id: "g1", x: 13, y: 12 }]; w.mobs[RAT] = [{ id: "m1", x: 14, y: 12 }]; w.mobs.mud_crab = [{ id: "c1", x: 14, y: 13 }];
  bot.start("tn_q1"); bot.start("t_col"); run(40);
  for (const m of w.sent) assert.ok(m.t === "attack" || m.t === "pickup", JSON.stringify(m));
  pass("บอทส่งได้เฉพาะความตั้งใจเดิม (attack / pickup + เดินผ่าน walkTo) ไม่ส่งตำแหน่ง/ดาเมจ/รางวัล");
}
// ---- จังหวะเร็ว: เก็บเสร็จ (ของหายจากพื้น) แล้วไปต่อทันที · ตัวเดิมตายแล้วตีตัวต่อไปภายใน 1 รอบ
{
  const { w, bot, run } = world({ me: { x: 12, y: 12 }, log: { active: { t_col: 0 }, done: [] } });
  w.ground.crab_claw = [{ id: "g1", x: 13, y: 12 }]; w.mobs.mud_crab = [{ id: "c1", x: 14, y: 14 }];
  bot.start("t_col"); run(1); assert.deepEqual(w.sent, [{ t: "pickup", id: "g1" }]);
  w.me.moving = true; run(2); assert.equal(w.sent.length, 1);       // ยังเดินไปเก็บ: ไม่สั่งซ้ำ
  w.ground.crab_claw = []; w.me.moving = false; run(2);              // เก็บเสร็จ (ของหาย) → ตีมอนต่อภายใน ~2 รอบ ไม่ต้องรอ 2.6 วินาที
  assert.deepEqual(w.sent[w.sent.length - 1], { t: "attack", target: "c1" });
  assert.ok(BOT.TICK_MS <= 250 && BOT.CMD_GAP_MS <= 500);
  w.me.targetId = "c1"; run(3); const k = w.sent.length; w.me.targetId = null; w.mobs.mud_crab = [{ id: "c2", x: 14, y: 13 }]; run(1);
  assert.equal(w.sent.length, k + 1); assert.deepEqual(w.sent[k], { t: "attack", target: "c2" });   // ตายแล้วตัวต่อไปทันทีในรอบเดียว
  pass("จังหวะเร็ว: เก็บเสร็จแล้วไปต่อทันที (ไม่รอเวลาตายตัว) · มอนตายแล้วสั่งตีตัวต่อไปภายใน 1 รอบ (≤ 200ms)");
}
console.log(`\nผ่านทั้งหมด ${n} กลุ่ม`);
