// เทสต์ตรรกะสมุดเควสต์ (client/src/ui/questBookModel.ts): สถานะ · การเรียง · ล็อกไม่เปิดเผยทั้งสาย · หมวด · ติดตาม
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear(), key: () => null, length: 0 } as Storage;
import { emptyLog, type QuestDef, type QuestLog } from "../shared/quests";
import { bookEntries, catOf, inCat, isTracked, objectiveText, progOf, readyCount, setTracked, stateOf, trackedEntries, TRACK_MAX } from "../client/src/ui/questBookModel";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };

const mk = (id: string, minLevel: number, type: QuestDef["type"], count: number, extra: Partial<QuestDef> = {}): QuestDef => ({
  id, npc: "npc_thit", name: id, minLevel, requires: [], type, target: type === "collect" ? "potion_red" : type === "kill" ? "mud_crab" : "npc_thit", count, turnIn: "npc_thit",
  text: { offer: "เสนอ", progress: "ระหว่างทำ", done: "จบ" }, reward: { exp: 10, money: 5, items: [] }, enabled: true, autoOffer: false, needNpc: false, claimRemote: true, skippable: false, ...extra,
});
const inv = (n: Record<string, number>) => (i: string) => n[i] ?? 0;
const log = (active: Record<string, number>, done: string[] = []): QuestLog => ({ ...emptyLog(), active, done });

const a = mk("a", 1, "kill", 5), b = mk("b", 5, "kill", 3, { requires: ["a"] }), c = mk("c", 20, "kill", 1, { requires: ["b"] }), d = mk("d", 3, "collect", 4, { category: "daily" }), t = mk("t", 1, "talk", 1), off = mk("off", 1, "kill", 1, { enabled: false });

ok(stateOf(a, log({}), 1, inv({})) === "new", "เลเวลถึง ไม่มีเควสก่อนหน้า = ใหม่");
ok(stateOf(a, log({}), 0, inv({})) === "locked", "เลเวลไม่ถึง = ล็อก");
ok(stateOf(b, log({}), 9, inv({})) === "locked", "เควสก่อนหน้ายังไม่เสร็จ = ล็อก");
ok(stateOf(b, log({}, ["a"]), 9, inv({})) === "new", "เควสก่อนหน้าเสร็จ = ใหม่");
ok(stateOf(a, log({ a: 2 }), 1, inv({})) === "active", "รับแล้วยังไม่ครบ = กำลังทำ");
ok(stateOf(a, log({ a: 5 }), 1, inv({})) === "ready", "นับมอนครบ = พร้อมรับ");
ok(stateOf(d, log({ d: 0 }), 5, inv({ potion_red: 4 })) === "ready" && stateOf(d, log({ d: 0 }), 5, inv({ potion_red: 3 })) === "active", "เควสเก็บของนับจากกระเป๋า");
ok(stateOf(t, log({ t: 0 }), 1, inv({})) === "active", "เควสคุย: ต้องไปคุยกับ NPC = กำลังทำ (ไม่ใช่พร้อมรับ)");
ok(stateOf(a, log({}, ["a"]), 1, inv({})) === "done", "ส่งแล้ว = เสร็จ");

const L = log({ a: 5, t: 0 }, []);
const es = bookEntries(L, 1, inv({}), [c, b, a, d, t, off]);
ok(es.map((e) => e.q.id).join() === "a,t,d", "แสดงเฉพาะที่เปิดใช้ + ล็อกเฉพาะถัดไป: b (เควสก่อนหน้า a ยังไม่ส่ง) และ c ซ่อน · off ปิดอยู่ซ่อน · เรียง พร้อมรับ → กำลังทำ → ใหม่/ล็อก", es.map((e) => `${e.q.id}:${e.st}`));
const es2 = bookEntries(log({}, ["a"]), 1, inv({}), [a, b, c]);
ok(es2.map((e) => `${e.q.id}:${e.st}`).join() === "b:locked,a:done", "a เสร็จ: b เห็นเป็นล็อก (เลเวลไม่ถึง) · c ยังซ่อน (b ไม่เสร็จ) · เควสเสร็จอยู่ท้ายสุด", es2.map((e) => `${e.q.id}:${e.st}`));
ok(catOf(d) === "daily" && catOf(a) === "main", "หมวด: ระบุ = ตามนั้น · ไม่ระบุ = เควสหลัก");
ok(inCat(es, "daily").length === 1 && inCat(es, "main").length === 2 && inCat(es, "event").length === 0, "แยกตามหมวด");
ok(readyCount(es, "main") === 1 && readyCount(es, "daily") === 0, "ป้ายจำนวนพร้อมรับต่อหมวด");
ok(progOf(a, "active", log({ a: 2 }), inv({})).pct === 40 && progOf(a, "ready", L, inv({})).done && progOf(a, "new", log({}), inv({})).cur === 0, "ความคืบหน้า: 2/5 = 40% · พร้อมรับ = เต็ม · ใหม่ = 0");
ok(objectiveText(d).startsWith("เก็บ") && objectiveText(a).startsWith("ปราบ") && objectiveText(t).startsWith("คุยกับ"), "ข้อความเป้าหมายตามชนิด");

// เควสประจำวันสุ่ม (log.daily) แสดงในสมุดหมวดประจำวัน
import { dailyKey } from "../shared/dailyQuest";
{
  const day = dailyKey(Date.now());
  const mkLog = (kills: number, claimed: boolean, d = day): QuestLog => ({ ...emptyLog(), daily: { day: d, boss: "water_spirit", el: "fire", kills, claimed } });
  const e1 = bookEntries(mkLog(0, false), 30, inv({}), []);
  ok(e1.length === 1 && e1[0].q.id === "daily_boss" && e1[0].st === "active" && catOf(e1[0].q) === "daily" && inCat(e1, "daily").length === 1, "เควสประจำวัน: ล่ายังไม่ได้ = กำลังทำ หมวดประจำวัน", e1);
  ok(bookEntries(mkLog(1, false), 30, inv({}), [])[0].st === "ready" && bookEntries(mkLog(1, true), 30, inv({}), [])[0].st === "done", "ล่าแล้ว = พร้อมรับ · รับแล้ว = เสร็จ");
  ok(bookEntries(mkLog(0, false, day - 1), 30, inv({}), []).length === 0, "เควสของเมื่อวาน (ข้าม 05:00 แล้ว) ไม่แสดง");
  ok(progOf(e1[0].q, "ready", mkLog(1, false), inv({})).done && !progOf(e1[0].q, "active", mkLog(0, false), inv({})).done, "ความคืบหน้า 0/1 → 1/1");
}
{
  const day = dailyKey(Date.now());
  const L: QuestLog = { ...emptyLog(), dailies: { drop: { day, got: 4, need: 10, claimed: false, item: "boar_tusk", map: "peat" }, kill: { day, got: 50, need: 50, claimed: false }, enh: { day, got: 3, need: 3, claimed: true } } };
  const es = bookEntries(L, 40, inv({}), []);
  ok(es.map((e) => `${e.q.id}:${e.st}`).join() === "daily_kill:ready,daily_drop:active,daily_enh:done", "ตัวนับประจำวัน 3 แบบ: เรียง พร้อมรับ → กำลังทำ → เสร็จ", es.map((e) => `${e.q.id}:${e.st}`));
  ok(inCat(es, "daily").length === 3 && progOf(es[1].q, es[1].st, L, inv({})).pct === 40 && objectiveText(es[1].q).startsWith("เก็บ") && objectiveText(es[0].q).includes("ที่ไหนก็ได้") && objectiveText(es[2].q).includes("ตีบวก"), "หมวดประจำวัน · ความคืบหน้า 4/10 = 40% · ข้อความเป้าหมายแต่ละแบบ");
}
// ติดตาม
mem.clear();
const many = [mk("x1", 1, "kill", 5), mk("x2", 1, "kill", 5), mk("x3", 1, "kill", 5), mk("x4", 1, "kill", 5)];
const L2 = log({ x1: 1, x2: 1, x3: 1, x4: 1 });
const e2 = bookEntries(L2, 1, inv({}), many);
ok(trackedEntries(e2).length === TRACK_MAX, "ติดตามอัตโนมัติไม่เกิน 3 เควส");
setTracked("x1", false);
ok(!isTracked("x1") && trackedEntries(e2).map((e) => e.q.id).join() === "x2,x3,x4", "เลิกติดตาม x1 → ตัวถัดไปขึ้นมาแทน");
setTracked("x1", true);
ok(isTracked("x1"), "ติดตามกลับ");
const eReady = bookEntries(log({ x1: 1, x2: 5 }), 1, inv({}), many.slice(0, 2));
ok(trackedEntries(eReady)[0].q.id === "x2", "พร้อมรับขึ้นก่อนในตัวติดตาม");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
