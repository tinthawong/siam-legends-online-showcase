// ทดสอบฉายาบอสดันเจี้ยน (แพ็ก dungeon_titles · shared/achievements.ts) · node tools/run_ts.mjs tools/test_dungeon_titles.ts
import { ACH_BY_ID, ACH_VISIBLE, DG_ANNOUNCE_IDS, DG_MASTER_ID, DG_TITLE_KEYS, achEquip, achEvaluate, dgHellMetric, dgTitleId, emptyAch, equippedTitle, parseAch, titleOf } from "../shared/achievements";
import { AchEngine, type AchPlayer } from "../server/src/achievements";
import type { ServerMsg } from "../shared/protocol";

let pass = 0, fail = 0;
const ok = (c: unknown, msg: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("ไม่ผ่าน:", msg, extra ?? ""); } };

// ข้อมูล
ok(DG_TITLE_KEYS.length === 4, "4 ดัน");
for (const k of DG_TITLE_KEYS) for (const t of [1, 2, 3]) {
  const a = ACH_BY_ID.get(dgTitleId(k, t));
  ok(a && a.plate && a.plate.id === `${k}_${t}` && !a.hidden && a.cat === "dgt", `ฉายา ${k}_${t}`, a);
  ok(a?.goal === [0, 100, 500, 1000][t], `เป้า ${k}_${t}`, a?.goal);
  ok(a?.plate?.shine === ["", "none", "slow", "fast"][t], `แสงวิ่ง ${k}_${t}`);
}
ok(ACH_BY_ID.get(DG_MASTER_ID)?.title === "จอมราชันย์ดันเจี้ยน", "ฉายาพิเศษ");
ok(ACH_VISIBLE.filter((a) => a.cat === "dgt").length === 13, "หมวดฉายาดันเจี้ยน 13 รายการ");
ok(new Set(ACH_BY_ID.keys()).size === ACH_BY_ID.size && ACH_BY_ID.get(0)?.cat === "sp", "id ไม่ชนของเดิม");
ok(DG_ANNOUNCE_IDS.size === 5 && DG_ANNOUNCE_IDS.has(dgTitleId("tiger", 3)) && !DG_ANNOUNCE_IDS.has(dgTitleId("tiger", 2)), "ประกาศเฉพาะระดับ 3 + พิเศษ");
ok(dgHellMetric("puroi") === "dgh_puroi" && dgHellMetric("nope") === null && dgHellMetric(undefined) === null, "ตัววัดตามดัน");
ok(titleOf(dgTitleId("chalawan", 1))?.plate?.color === "#e9fff6", "titleOf มีป้าย");
ok(!titleOf(1)?.plate, "ฉายาเดิมไม่มีป้าย");

// ปลด
const s = emptyAch();
s.m.dgh_mirror = 99; ok(achEvaluate(s, Date.now()).length === 0, "99 รอบยังไม่ได้");
s.m.dgh_mirror = 100; ok(achEvaluate(s, Date.now()).includes(dgTitleId("mirror", 1)), "100 รอบได้ระดับ 1");
s.m.dgh_mirror = 1000; const f = achEvaluate(s, Date.now());
ok(f.includes(dgTitleId("mirror", 2)) && f.includes(dgTitleId("mirror", 3)), "1000 รอบได้ระดับ 2 และ 3 พร้อมกัน", f);
ok(!f.includes(DG_MASTER_ID) && s.m.dg_master === 1, "ระดับ 3 ดันเดียวยังไม่ได้ฉายาพิเศษ", s.m.dg_master);
s.m.dgh_tiger = 1000; s.m.dgh_puroi = 1000; achEvaluate(s, Date.now());
s.m.dgh_chalawan = 1000; const f2 = achEvaluate(s, Date.now());
ok(f2.includes(dgTitleId("chalawan", 3)) && f2.includes(DG_MASTER_ID), "ระดับ 3 ครบ 4 ดัน = ฉายาพิเศษในรอบเดียวกัน", f2);
ok(achEquip(s, DG_MASTER_ID) === null && equippedTitle(s) === DG_MASTER_ID, "ใส่ฉายาพิเศษได้");
const back = parseAch(JSON.parse(JSON.stringify(s)));
ok(back?.m.dgh_chalawan === 1000 && back?.eq === DG_MASTER_ID && back.m.dg_master === 4, "บันทึก/อ่านกลับ", back);
const s2 = emptyAch(); ok(achEquip(s2, dgTitleId("puroi", 1)) === "LOCKED", "ยังไม่ปลด = ใส่ไม่ได้");

// server: นับเฉพาะระดับนรก + ประกาศ
const sent: ServerMsg[] = [], ann: string[] = [];
const eng = new AchEngine({ send: (_p, m) => sent.push(m), broadcast: () => {}, here: () => true, db: () => undefined, ownerKey: async () => "", announce: (t) => ann.push(t) });
const mk = (name: string): AchPlayer => ({ id: name, userId: name, name, level: 250, money: 0, quests: { active: {}, done: [] } as never, items: [] });
const p = mk("ทดสอบ");
eng.dungeonWin([p], "puroi", "hard", 0, true);
ok(!(p.quests.ach?.m.dgh_puroi), "ระดับยากไม่นับ");
eng.dungeonWin([p], "puroi", "hell", 0, true);
ok(p.quests.ach?.m.dgh_puroi === 1, "ระดับนรกนับ 1", p.quests.ach?.m);
p.quests.ach!.m.dgh_puroi = 999;
eng.dungeonWin([p], "puroi", "hell", 0, true);
ok(ann.length === 1 && ann[0].includes("เจ้าแห่งร้อยพระ") && ann[0].includes("ทดสอบ"), "ได้ระดับ 3 = ประกาศทั้งเซิร์ฟ", ann);
p.quests.ach!.m.dgh_puroi = 99; delete p.quests.ach!.u[String(dgTitleId("puroi", 1))];
ann.length = 0; eng.dungeonWin([p], "puroi", "hell", 0, true);
ok(ann.length === 0 && p.quests.ach!.u[String(dgTitleId("puroi", 1))], "ระดับ 1 ไม่ประกาศ แต่ปลด", ann);
eng.dungeonWin([p], "chalawan", "hell", 0, true);
ok(p.quests.ach!.m.dgh_chalawan === 1, "ชาละวันนับได้");

console.log(`ฉายาดันเจี้ยน: ผ่าน ${pass} ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
