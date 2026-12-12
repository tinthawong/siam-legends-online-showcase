// เทสต์อันดับหอคอยรายสัปดาห์ (ผู้ใช้สั่ง 2026-10-26): ChatHub.towerRankSubmit/towerRankTop · ชั้นมากก่อน เท่ากันเร็วกว่าก่อน · แยกสัปดาห์ · สัปดาห์ก่อนเก็บไว้แจกรางวัล
import { ChatHub } from "../server/src/ChatHub";
import { rankWeek, weekResetAt } from "../shared/rankConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, info?: unknown) => { if (c) { pass++; console.log("  ✓", name); } else { fail++; console.log("  ✗", name, info ?? ""); } };
const store = new Map<string, unknown>();
const hub: any = Object.create(ChatHub.prototype);
hub.ctx = { storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => { store.set(k, v); } } };
hub.towerRank = new Map(); hub.towerRankLoaded = null; hub.towerRankSaving = false;
const realNow = Date.now;
let clock = weekResetAt(realNow()) - 3 * 86_400_000;
Date.now = () => clock;
(async () => {
  await hub.towerRankSubmit("a", "A", "muay", 200, 50, 900_000);
  await hub.towerRankSubmit("b", "B", "gun", 210, 50, 700_000);
  await hub.towerRankSubmit("c", "C", "mage", 220, 30, 100_000);
  let r = await hub.towerRankTop("a");
  ok(r.list.map((x: any) => x.name).join() === "B,A,C" && r.me.rank === 2 && r.me.ms === 900_000, "ชั้นเท่ากัน เร็วกว่าก่อน", r);
  await hub.towerRankSubmit("a", "A", "muay", 200, 50, 950_000);
  r = await hub.towerRankTop("a");
  ok(r.me.ms === 900_000, "ช้ากว่าเดิม = ไม่ทับ");
  await hub.towerRankSubmit("a", "A", "muay", 200, 100, 3_000_000);
  r = await hub.towerRankTop("a");
  ok(r.list[0].name === "A" && r.list[0].best === 100 && r.resetAt === weekResetAt(clock), "ชั้นมากกว่า = ขึ้นอันดับ 1 · มีเวลารีเซ็ต");
  const wk = rankWeek(clock);
  clock = weekResetAt(clock) + 1000;   // สัปดาห์ใหม่
  r = await hub.towerRankTop("a");
  ok(r.list.length === 0 && r.me === null, "สัปดาห์ใหม่เริ่มว่าง");
  await hub.towerRankSubmit("a", "A", "muay", 200, 10, 60_000);
  const prev = hub.towerRankSorted(wk);
  ok(prev.length === 3 && prev[0].uid === "a" && prev[0].best === 100, "ผลสัปดาห์ก่อนยังอยู่ (ไว้แจกรางวัล) ไม่ถูกผลใหม่ทับ", prev);
  ok(hub.towerRankSorted().length === 1, "สัปดาห์นี้ 1 คน");
  clock += 7 * 86_400_000;
  await hub.towerRankSubmit("b", "B", "gun", 210, 5, 30_000);
  ok(hub.towerRankSorted(wk).length === 0, "เก่ากว่าสัปดาห์ก่อน = ลบทิ้ง");
  await new Promise((res) => setTimeout(res, 0));
  ok(Array.isArray(store.get("towerRank")), "บันทึกลง storage");
  hub.towerRank = new Map(); hub.towerRankLoaded = null;
  store.set("towerRank", [["u1", { name: "old", cls: null, level: 1, best: 99, at: 1 }]]);
  r = await hub.towerRankTop("u1");
  ok(r.list.length === 0, "อันดับแบบเก่า (ตลอดกาล) ถูกทิ้ง");
  Date.now = realNow;
  console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
  process.exit(fail ? 1 : 0);
})();
