// ทดสอบโมเดลหน้าต่างสกิล (client/src/ui/skillWindowModel.ts + skillIcons.ts) — node tools/run_test_skill_window.mjs
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import * as M from "../client/src/ui/skillWindowModel";
import { MOCK_SKILLS as D, MOCK_SNAPSHOT as SNAP, MOCK_TIERS } from "../client/src/ui/skillWindowPreviewData";
import { SKILL_ICON_IDS_PATH, SKILL_ICON_IDS_SHAMAN, SKILL_ICON_IDS_V1, SKILL_ICON_IDS_V2, SKILL_ICON_URLS, registerSkillIcons, skillIconFile, skillIconHtml } from "../client/src/ui/skillIcons";
import { skillUiEnabled } from "../client/src/ui/skillWindowFlag";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const def = (id: string) => D.find((d) => d.id === id)!;
const S0 = () => M.newState(SNAP);
const addN = (st: M.SkillState, id: string, k: number) => { for (let i = 0; i < k; i++) st = M.add(D, st, id); return st; };

// ---- ข้อมูลจำลอง
assert.equal(M.spentSaved(D, S0()), 4); assert.equal(M.pointsLeft(D, S0()), 2); assert.equal(M.hasPending(D, S0()), false);
pass("ข้อมูลจำลอง: แต้มรวม 6 ใช้ที่บันทึก 4 เหลือ 2 ไม่มีร่างค้าง");

// ---- ปุ่ม +
let st = addN(S0(), "a3", 1);
assert.equal(M.draftLevel(st, "a3"), 1); assert.equal(M.addedLevels(st, "a3"), 1); assert.equal(M.pointsLeft(D, st), 1);
assert.deepEqual(M.tagOf(def("a3"), st), { kind: "added", text: "เพิ่ม +1" });
assert.deepEqual(M.pipsOf(def("a3"), st), ["green", "empty", "empty", "empty", "empty"]);
assert.deepEqual(M.pipsOf(def("a1"), st), ["gold", "gold", "empty", "empty", "empty"]);
pass("กด + : ระดับเพิ่ม 1 แต้มเหลือลดลง ป้าย 'เพิ่ม +1' จุดเขียวรอยืนยัน จุดทองคือที่บันทึก");
st = addN(st, "p2", 1);
assert.equal(M.pointsLeft(D, st), 0);
for (const d of D.filter((x) => x.id !== "b1")) assert.equal(M.addStatus(D, st, d), "no_points", d.id);
const before = st; st = M.add(D, st, "a1"); assert.equal(st, before);
pass("แต้มหมด: ปุ่ม + ปิดทุกสกิล (no_points) กดแล้วไม่เปลี่ยนอะไร");
// ถึงระดับสูงสุด
const rich = M.newState({ ...SNAP, totalPoints: 20 });
const r = addN(rich, "a1", 10);
assert.equal(M.draftLevel(r, "a1"), 5); assert.equal(M.addStatus(D, r, def("a1")), "max"); assert.equal(M.add(D, r, "a1"), r);
pass("ถึงระดับสูงสุด 5: ปุ่ม + ปิด (max) แม้แต้มเหลือ");
// ล็อกเลเวล
assert.equal(M.isLocked(def("b1"), 12), true); assert.equal(M.addStatus(D, S0(), def("b1")), "locked"); assert.equal(M.add(D, S0(), "b1").draft.b1 ?? 0, 0);
assert.deepEqual(M.tagOf(def("b1"), S0()), { kind: "locked", text: "ต้อง Lv.15" });
const lv15 = M.newState({ ...SNAP, level: 15 }); assert.equal(M.addStatus(D, lv15, def("b1")), "ok"); assert.equal(M.add(D, lv15, "b1").draft.b1, 1);
assert.equal(M.addStatus(D, M.newState({ ...SNAP, totalPoints: 0 }), def("b1")), "locked");   // ล็อกชนะแต้มไม่พอ
pass("ติดล็อกเลเวล: ปุ่ม + ปิด (ล็อกชนะเหตุผลอื่น) ป้าย 'ต้อง Lv.15' ถึง Lv.15 กดได้");

// ---- ปุ่ม −
assert.equal(M.canRemove(S0(), def("a1")), false);
const s1 = S0(); assert.equal(M.remove(D, s1, "a1"), s1);
let t = addN(S0(), "a1", 2); assert.equal(M.draftLevel(t, "a1"), 4);
t = M.remove(D, t, "a1"); t = M.remove(D, t, "a1"); assert.equal(M.draftLevel(t, "a1"), 2);
const t2 = M.remove(D, t, "a1"); assert.equal(t2, t); assert.equal(M.draftLevel(t2, "a1"), 2);
pass("ปุ่ม − ลดได้เฉพาะที่เพิ่มในร่าง: ต่ำกว่าระดับที่บันทึก (2) ไม่ได้");

// ---- รีเซ็ต / ยืนยัน
const dirty = addN(addN(S0(), "a3", 1), "p3", 1);
const back = M.reset(dirty);
assert.deepEqual(back.draft, { ...SNAP.saved }); assert.equal(M.hasPending(D, back), false); assert.equal(M.pointsLeft(D, back), 2);
assert.equal(M.draftLevel(back, "a1"), 2);
pass("รีเซ็ต = กลับค่าที่บันทึกล่าสุด (a1 ยัง 2 ไม่ใช่ 0) ไม่มีร่างค้าง");
assert.deepEqual(M.changesOf(D, dirty), [{ id: "a3", from: 0, to: 1 }, { id: "p3", from: 0, to: 1 }]);
const ok = M.applyConfirmed(dirty);
assert.equal(M.hasPending(D, ok), false); assert.equal(M.savedLevel(ok, "a3"), 1); assert.equal(M.spentSaved(D, ok), 6); assert.equal(M.pointsLeft(D, ok), 0);
assert.deepEqual(M.pipsOf(def("a3"), ok), ["gold", "empty", "empty", "empty", "empty"]);
assert.deepEqual(M.changesOf(D, ok), []); assert.equal(M.reset(ok).draft.a3, 1);
pass("ยืนยัน: changesOf บอกรายการเปลี่ยน · applyConfirmed ทำให้ร่างกลายเป็นที่บันทึก (จุดเขียวเป็นทอง) รีเซ็ตหลังยืนยันไม่ย้อน");
const keep = S0(); addN(keep, "a3", 1); assert.equal(M.draftLevel(keep, "a3"), 0); assert.equal(SNAP.saved.a3, 0);
pass("ไม่แก้ state เดิม (immutable)");

// ---- ป้าย/การ์ด
assert.deepEqual(M.tagOf(def("a1"), S0()), { kind: "learned", text: "เรียนแล้ว" });
assert.deepEqual(M.tagOf(def("a3"), S0()), { kind: "unlearned", text: "ยังไม่เรียน" });
assert.deepEqual(M.tagOf(def("a1"), addN(S0(), "a1", 1)), { kind: "added", text: "เพิ่ม +1" });
assert.deepEqual(M.cardState(def("a1"), S0(), "a1"), { look: "normal", selected: true, state: "selected" });
assert.deepEqual(M.cardState(def("a2"), S0(), "a1"), { look: "normal", selected: false, state: "normal" });
assert.deepEqual(M.cardState(def("b1"), S0(), null), { look: "locked", selected: false, state: "locked" });
assert.deepEqual(M.cardState(def("b1"), S0(), "b1"), { look: "locked", selected: true, state: "locked" });
pass("ป้าย เรียนแล้ว/เพิ่ม +n/ยังไม่เรียน/ต้อง Lv.n · การ์ด ปกติ/เลือกอยู่/ล็อก (ล็อกที่ถูกเลือกยังเป็นกรอบล็อก)");

// ---- แท็บขั้น
assert.deepEqual(MOCK_TIERS.map((x) => M.tabState(x, 1, 12)), ["active", "locked", "locked"]);
assert.deepEqual(MOCK_TIERS.map((x) => M.tabState(x, 2, 60)), ["inactive", "active", "locked"]);
assert.equal(M.tabLockText(MOCK_TIERS[1]), "Lv.60");
pass("แท็บขั้น: ขั้นที่ใช้อยู่=active ขั้นอื่นที่ถึงเลเวล=inactive ยังไม่ถึง=locked (บอก Lv.)");

// ---- ค่าของสกิล
assert.equal(M.effectText(def("a1").effects[0], 0), "—"); assert.equal(M.effectText(def("a1").effects[0], 1), "150%"); assert.equal(M.effectText(def("a1").effects[0], 2), "170%");
assert.equal(M.effectText(def("p1").effects[0], 2), "+6%"); assert.equal(M.effectText(def("p2").effects[0], 3), "+12"); assert.equal(M.effectText(def("b1").effects[0], 5), "+8%");
assert.deepEqual(M.detailRows(def("a1"), S0()), [{ label: "ดาเมจ", now: "170%", next: "190%" }]);
assert.deepEqual(M.detailRows(def("a3"), S0()), [{ label: "ดาเมจ", now: "—", next: "180%" }]);
assert.equal(M.detailRows(def("a1"), addN(rich, "a1", 10))[0].next, null);
pass("ค่าตอนนี้/ระดับถัดไป: ระดับ 0 = '—' · ระดับเต็ม = ไม่มีระดับถัดไป · สูตร base + perLevel×(L−1)");

// ---- rebase / ข้อความสถานะ
const rb = M.rebase(D, dirty, { ...SNAP, totalPoints: 5 });   // แต้มรวมลดเหลือ 5 → ร่างที่เกินถูกตัด (ไม่ต่ำกว่าที่บันทึก)
assert.equal(M.pointsLeft(D, rb) >= 0, true); assert.equal(M.draftLevel(rb, "a1"), 2); assert.equal(M.hasPending(D, rb), true);
assert.equal(M.rebase(D, dirty, { ...SNAP, level: 5 }).draft.a3 ?? 0, 0);
pass("ข้อมูลจริงเปลี่ยน (rebase): ร่างที่เกินแต้ม/เลเวลที่ลดถูกตัด ไม่ต่ำกว่าที่บันทึก");
assert.equal(M.statusText(D, dirty), "รอยืนยัน: ใช้แต้ม 2"); assert.equal(M.statusText(D, S0()), "เลือกสกิล แล้วกด + เพื่อเพิ่มระดับ"); assert.equal(M.statusText(D, ok), "แต้มสกิลหมดแล้ว"); assert.equal(M.statusText([], M.newState({ ...SNAP, saved: {} })), "ระบบสกิลกำลังจะเปิดเร็ว ๆ นี้");
pass("ข้อความสถานะ: รอยืนยัน / เลือกสกิล / แต้มหมด / ยังไม่มีสกิล");

// ---- ไอคอน
assert.match(skillIconHtml("fist"), /^<svg/); assert.match(skillIconHtml("ไม่รู้จัก"), /^<svg/); assert.equal(skillIconHtml(""), ""); assert.equal(skillIconHtml(null), "");
registerSkillIcons({ fist: "/ui/skill/icons/fist.webp" });
assert.match(skillIconHtml("fist"), /^<img src="\/ui\/skill\/icons\/fist\.webp"/);
delete SKILL_ICON_URLS.fist; assert.match(skillIconHtml("fist"), /^<svg/);
pass("ไอคอน: มีภาพในแมป = <img> · ไม่มี = SVG พื้นฐาน · id ว่าง = ช่องว่าง · เพิ่มภาพภายหลังด้วยแมปอย่างเดียว");

// ---- ข้อมูลจำลองต้องไม่รั่วเข้าโค้ดเกม
for (const f of ["client/src/main.ts", "client/src/ui/skillWindow.ts", "client/src/ui/skillWindowModel.ts", "client/src/ui/coinMenu.ts"]) {
  assert.doesNotMatch(readFileSync(f, "utf8"), /skillWindowPreviewData/, `${f} ห้าม import ข้อมูลจำลอง`);
}
pass("ข้อมูลจำลองอยู่ในไฟล์พรีวิวเท่านั้น (main.ts / skillWindow.ts / โมเดล / coinMenu ไม่ import)");
// ---- flag: หน้าต่างสกิลใหม่เป็นค่าเริ่มต้น · ?skillui=0 = ทางถอย (ปุ่มสกิล "เร็ว ๆ นี้" ไม่โหลดอะไร)
assert.equal(skillUiEnabled(""), true); assert.equal(skillUiEnabled("?skillui=2"), true); assert.equal(skillUiEnabled("?a=1&skillui=2"), true);
for (const q of ["?skillui=1", "?skillui=", "?skillui=22", "?skillui=00", "?worldmap=0", "?questui=0", "?SKILLUI=0", "skillui=1", "?skillui=true"]) assert.equal(skillUiEnabled(q), true, q);
for (const q of ["?skillui=0", "?x=1&skillui=0", "?skillui=0&x=1", "skillui=0"]) assert.equal(skillUiEnabled(q), false, q);
pass("flag: ปิดเฉพาะ ?skillui=0 เท่านั้น · ไม่ใส่ / =2 / ค่าอื่น = เปิด (ไม่ชนกับ ?worldmap=0 ?questui=0)");
const main = readFileSync("client/src/main.ts", "utf8");
assert.doesNotMatch(main, /from "\.\/ui\/skillWindow"/, "main.ts ห้าม import ตัวหน้าต่างแบบ static (=0 ต้องไม่ลาก CSS/ภาพ)");
assert.match(main, /import\("\.\/ui\/skillWindow"\)/); assert.match(main, /skillOn \? createSkillPanelShell\(\) : null/); assert.match(main, /if \(skillRoot\) \{/);
assert.match(main, /const skillOn = skillUiEnabled\(location\.search\)/);
assert.match(main, /createCoinMenu\(\(\) => toast\("เร็ว ๆ นี้"\), skillRoot \?/);
assert.doesNotMatch(readFileSync("client/index.html", "utf8"), /skill-panel|sk2|ui\/skill\/window/, "index.html ต้องไม่เปลี่ยน (=0 ไม่มีของใหม่ในหน้า)");
assert.doesNotMatch(readFileSync("client/src/ui/skillWindowFlag.ts", "utf8"), /import .*(\.css|\.webp|skillWindow")/, "ไฟล์ flag ต้องเล็ก ไม่ import CSS/ภาพ");
pass("=0 = ของเดิม: main.ts โหลดหน้าต่างด้วย dynamic import หลังเช็ก flag เท่านั้น · index.html ไม่แตะ · ปุ่มสกิลเดิม 'เร็ว ๆ นี้'");
// ---- ปุ่มสกิลตัวเดียว ไม่มีกล่องซ้อนสองชุด
const coinSrc = readFileSync("client/src/ui/coinMenu.ts", "utf8");
assert.equal((coinSrc.match(/id: "spellbook"/g) ?? []).length, 1, "coin-menu ต้องมีปุ่มสกิลตัวเดียว");
assert.equal((main.match(/createSkillPanelShell\(/g) ?? []).length, 1); assert.equal((main.match(/mountSkillWindow\(/g) ?? []).length, 1);
assert.match(readFileSync("client/src/ui/skillWindowFlag.ts", "utf8"), /document\.getElementById\("skill-panel"\);\s*\n?\s*if \(el\) return el;/, "เปลือกต้องใช้ตัวเดิมถ้ามีแล้ว (ไม่ซ้อน)");
assert.match(readFileSync("client/src/ui/skillWindow.ts", "utf8"), /mounted\.get\(root\);\s*\n?\s*if \(prev\) return prev;/, "mount ซ้ำบน root เดิมต้องคืนตัวเดิม (ไม่สร้างหัว/เนื้อหาซ้อน)");
pass("ปุ่มสกิลใน coin-menu ตัวเดียว · เปลือก/mount เรียกครั้งเดียวใน main.ts และกันซ้ำ (ตรวจ DOM จริงในหน้า skill-window-boot-test.html ทั้ง 3 โหมด)");
// ---- เอกสาร: ไม่ค้างว่าต้องใส่ ?skillui=2
const runbook = readFileSync("docs/launch-runbook.md", "utf8");
assert.match(runbook, /\?skillui=0/); assert.doesNotMatch(runbook, /ต้องใส่ \?skillui=2|\?skillui=2\s*\(เปิด/);
pass("docs/launch-runbook.md มี ?skillui=0 (ทางถอย) ไม่ค้างว่าต้องใส่ =2");
// ---- คีย์ K ไม่ชนคีย์เดิม
const keysDecl = main.match(/const keys: Record<string, string> = \{([^}]*)\}/)![1];
assert.doesNotMatch(keysDecl, /(^|[ ,])k:/); assert.doesNotMatch(keysDecl, /"า"/);
assert.match(main, /if \(document\.getElementById\("skill-panel"\)\) \{ keys\.k = "skill-panel"; keys\["า"\] = "skill-panel"; \}/);
const SKILL_KEYS = ["1", "2"]; assert.ok(!SKILL_KEYS.includes("k"));
pass("คีย์ K (แป้นไทย า) ผูกเฉพาะเมื่อมีหน้าต่างสกิล · ไม่ชนคีย์เดิม (c i g b m / สกิล 1 2 / Space แดช / Alt+…)");
// ---- ชั้น z-index: หน้าต่างสกิลใช้ชั้นของ .panel-pop (--z-win) ไม่ตั้งเอง
assert.doesNotMatch(readFileSync("client/src/ui/skillWindow.css", "utf8"), /(?:#skill-panel[^{}]*|\.sk2)\s*\{[^}]*z-index\s*:/, "skillWindow.css ห้ามตั้ง z-index เองที่ตัวหน้าต่าง (z-index ย่อยภายในได้ เพราะอยู่ใน stacking context ของหน้าต่าง)");
assert.match(readFileSync("client/src/ui/skillWindowFlag.ts", "utf8"), /panel-pop/);
pass("หน้าต่างสกิลใช้ชั้น .panel-pop (--z-win) ของระบบ ไม่ตั้ง z-index เอง");
// ---- รีเซ็ตสกิลทั้งหมด (จ่ายเบี้ย): canReset / ข้อความ / afterReset
{
  const cost = 72_000;
  assert.deepEqual(M.canReset(D, S0(), 100_000, cost, false), { ok: true });
  assert.deepEqual(M.canReset(D, S0(), cost, cost, false), { ok: true });   // เบี้ยพอดี = ผ่าน
  const poor = M.canReset(D, S0(), cost - 1, cost, false); assert.equal(poor.ok, false); assert.match((poor as { reason: string }).reason, /เบี้ยไม่พอ.*72,000/);
  const none = M.canReset(D, M.newState({ ...SNAP, saved: {} }), 999_999, cost, false); assert.equal(none.ok, false); assert.match((none as { reason: string }).reason, /ยังไม่ได้เรียน/);
  const zeros = M.canReset(D, M.newState({ ...SNAP, saved: { a1: 0, p1: 0 } }), 999_999, cost, false); assert.equal(zeros.ok, false);
  const busy = M.canReset(D, S0(), 999_999, cost, true); assert.equal(busy.ok, false); assert.match((busy as { reason: string }).reason, /กำลังบันทึก/);
  // ราคา 0 = รีเซ็ตครั้งแรกฟรี (skillResetCost ผู้ใช้สั่ง 2026-10-23) จึงกดได้ · ไม่ทราบราคา (NaN/ติดลบ) = ไม่ให้กด
  assert.equal(M.canReset(D, S0(), 0, 0, false).ok, true);
  assert.equal(M.canReset(D, S0(), 999_999, NaN, false).ok, false);
  assert.equal(M.canReset(D, S0(), 999_999, -1, false).ok, false);
  assert.equal(M.canReset(D, addN(S0(), "a3", 1), 100_000, cost, false).ok, true);   // มีร่างค้างก็รีเซ็ตได้ (ร่างถูกล้างตอนสำเร็จ)
  pass("canReset: ผ่านเมื่อมีสกิลที่บันทึก+เบี้ยพอ(พอดีผ่าน) · ปิดเมื่อไม่ได้เรียน/เบี้ยไม่พอ/รอ server/ไม่รู้ราคา พร้อมเหตุผล");
  assert.equal(M.resetLabel(72_000), "รีเซ็ตสกิล (72,000 เบี้ย)"); assert.equal(M.resetLabel(1_800_000), "รีเซ็ตสกิล (1,800,000 เบี้ย)");
  const t = M.resetConfirmText(72_000, 4);
  assert.ok(t.lines[0].includes("72,000 เบี้ย") && t.lines[1].includes("4 แต้ม") && t.lines[1].includes("คืนให้"));
  pass("ป้ายปุ่ม/กล่องยืนยันบอกราคาและแต้มที่จะคืน");
  const after = M.afterReset(addN(S0(), "a3", 1));
  assert.deepEqual(after.snap.saved, {}); assert.deepEqual(after.draft, {}); assert.equal(M.hasPending(D, after), false);
  assert.equal(M.pointsLeft(D, after), SNAP.totalPoints); assert.equal(M.canReset(D, after, 999_999, cost, false).ok, false);
  pass("afterReset: ที่บันทึกว่าง ร่างว่าง แต้มกลับเป็นแต้มรวม ปุ่มรีเซ็ตปิดอีกครั้ง");
  assert.equal(M.reset(addN(S0(), "a3", 1)).draft.a1, 2);
  pass("ปุ่มเก่า (ล้างร่าง M.reset) ยังกลับค่าที่บันทึก ไม่ล้างสกิล");
}
// ---- ตารางสกิล v1: ค่าต่อระดับ (values) / กรองตามอาชีพ / ข้อความว่าง / ไอคอน
{
  const ef = (values: number[]): M.SkillEffect => ({ label: "x", base: values[0], perLevel: (values[4] - values[0]) / 4, unit: "%", values });
  const e = ef([36, 39, 43, 47, 50]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((l) => M.valueAt(e, l)), [0, 36, 39, 43, 47, 50]);
  assert.equal(M.valueAt({ label: "x", base: 10, perLevel: 5, unit: "" }, 3), 20);   // ไม่มี values = สูตรเส้นตรงเดิม
  assert.equal(M.effectText(e, 4), "47%");
  pass("valueAt ใช้ values ต่อระดับ (พายุกระสุน 36/39/43/47/50) · ไม่มี values = สูตรเดิม base + perLevel × (L−1)");
  const mk = (id: string, cls?: string): M.SkillView => ({ ...D[0], id, cls });
  const defs = [mk("o1"), mk("m1", "muay"), mk("g1", "gun"), mk("t1", "twinblade"), mk("all1", "all")];
  assert.deepEqual(M.visibleDefs(defs, "gun").map((d) => d.id), ["o1", "g1", "all1"]);
  assert.deepEqual(M.visibleDefs(defs, "muay").map((d) => d.id), ["o1", "m1", "all1"]);
  assert.deepEqual(M.visibleDefs(defs, null).map((d) => d.id), ["o1", "all1"]);
  assert.deepEqual(M.visibleDefs(defs, undefined).map((d) => d.id), ["o1", "m1", "g1", "t1", "all1"]);
  pass("visibleDefs: แสดงสาย all + สายของอาชีพเท่านั้น · ไม่มีอาชีพ = เฉพาะ all · undefined (ระบบอาชีพปิด) = ไม่กรอง");
  assert.equal(M.emptyText(0, null), "เลือกอาชีพที่เลเวล 10 เพื่อเรียนสกิล");
  assert.equal(M.emptyText(0, undefined), "ระบบสกิลกำลังจะเปิดเร็ว ๆ นี้"); assert.equal(M.emptyText(5, "muay"), "ยังไม่มีสกิลในขั้นนี้"); assert.equal(M.emptyText(0, "gun"), "ระบบสกิลกำลังจะเปิดเร็ว ๆ นี้");
  assert.equal(M.NO_CLASS_TEXT, "เลือกอาชีพที่เลเวล 10 เพื่อเรียนสกิล");
  pass("ข้อความหน้าต่างว่าง: ไม่มีอาชีพ = 'เลือกอาชีพที่เลเวล 10 เพื่อเรียนสกิล'");
  // ไอคอนตารางสกิล v1: icon_id ทั้ง 28 ใน skills.json มีไฟล์ภาพจริง 48 และ 96 (PNG ขนาดถูก) และถูกต่อเข้า SKILL_ICON_URLS ครบ
  const raw = JSON.parse(readFileSync("shared/data/skills.json", "utf8"));
  const ids: string[] = raw.learnable.map((x: { iconId: string }) => x.iconId);
  assert.equal(new Set(ids).size, 28);
  // พรปราบมาร (hermit_v1_b2 เพิ่มภายหลัง) ใช้ไอคอน icon_hermit_buff ร่วมกับให้พร → skills.json มี 29 แถวแต่ id ไอคอนไม่ซ้ำ 28
  assert.deepEqual([...new Set(ids)].sort(), [...SKILL_ICON_IDS_V1].sort());
  const missing: string[] = [], badSize: string[] = [];
  for (const id of ids) for (const px of [48, 96] as const) {
    const f = `client/public${skillIconFile(id, px)}`;
    if (!existsSync(f)) { missing.push(f); continue; }
    const b = readFileSync(f);
    if (b.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" || b.readUInt32BE(16) !== px || b.readUInt32BE(20) !== px) badSize.push(f);
  }
  assert.deepEqual(missing, [], "icon_id ในข้อมูลสกิลต้องมีไฟล์จริงครบ 48 และ 96"); assert.deepEqual(badSize, [], "ไฟล์ต้องเป็น PNG ขนาด 48×48 / 96×96");
  // ไอคอน V2 (ชีตผู้ใช้ 4 สาย × 7 ชิ้น = 28 id): มีไฟล์ 48/96 ครบ ขนาดถูก · ทุกสกิล v2 ใน skills_*_v2.json ชี้ id ที่ลงทะเบียนไว้ · 4 สกิลต่อสายไม่ใช้ไอคอนซ้ำกัน
  assert.equal(SKILL_ICON_IDS_V2.length, 28);
  for (const id of SKILL_ICON_IDS_V2) for (const px of [48, 96] as const) { const f = `client/public${skillIconFile(id, px)}`; assert.ok(existsSync(f), `ไม่พบ ${f}`); const b = readFileSync(f); assert.ok(b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" && b.readUInt32BE(16) === px && b.readUInt32BE(20) === px, `ไฟล์ผิดขนาด ${f}`); }
  for (const f of ["muay", "dual", "gun", "hermit"]) { const list = JSON.parse(readFileSync(`shared/data/skills_${f}_v2.json`, "utf8")) as { id: string; iconId: string }[]; const used = list.map((x) => x.iconId); assert.equal(new Set(used).size, used.length, `${f}: ไอคอน v2 ซ้ำกัน`); for (const x of list) assert.ok(SKILL_ICON_IDS_V2.includes(x.iconId), `${x.id} ชี้ไอคอนที่ไม่ได้ลงทะเบียน ${x.iconId}`); }
  // ภายหลังเพิ่มสายนักมวย 3 สาย (รวม 12 สาย × 10 ไอคอน) และไอคอนหมอผี (SKILL_ICON_IDS_SHAMAN) → นับจากรายการที่ลงทะเบียนไว้ทุกชุด × 2 ขนาด
  const registered = [...SKILL_ICON_IDS_V1, ...SKILL_ICON_IDS_V2, ...SKILL_ICON_IDS_PATH, ...SKILL_ICON_IDS_SHAMAN].flatMap((id) => [48, 96].map((px) => skillIconFile(id, px as 48 | 96).split("/").pop()!));
  assert.deepEqual(readdirSync("client/public/ui/skill/icons").sort(), [...registered].sort(), "โฟลเดอร์ไอคอน: v1 28×2 + v2 28×2 + สาย 12 สาย 10×2 + หมอผี 20×2 ไฟล์ ไม่มีของแปลกปลอม");
  assert.equal(registered.length, 392);
  assert.ok(ids.every((id) => SKILL_ICON_URLS[id] === `/ui/skill/icons/${id}-96.png`), "ทั้ง 28 ต่อเข้า SKILL_ICON_URLS แล้ว");
  for (const id of ids) {
    const lg = skillIconHtml(id, "lg"), sm = skillIconHtml(id, "sm");
    assert.ok(lg.startsWith("<img") && lg.includes(`${id}-96.png`) && !lg.includes("srcset"), `${id} lg ใช้ 96`);
    assert.ok(sm.includes(`src="/ui/skill/icons/${id}-48.png"`) && sm.includes(`${id}-96.png 2x`), `${id} sm ใช้ 48 (+96 สำหรับจอ 2x)`);
  }
  assert.equal(skillIconHtml(undefined), ""); assert.ok(skillIconHtml("icon_ไม่มีจริง").startsWith("<svg"));
  assert.notEqual(skillIconHtml("icon_gunner_a1"), skillIconHtml("icon_muay_a1"));
  pass("icon_id 28 ตัวตรง skills.json · ไฟล์จริง 48/96 ครบ (PNG ขนาดถูก, 56 ไฟล์) · ต่อ SKILL_ICON_URLS ครบ · sm=48(+96 2x) lg=96 · id ไม่รู้จัก = ไอคอนเส้น");
  const main0 = readFileSync("client/src/main.ts", "utf8");
  assert.ok(!main0.includes("skillIcons") && !main0.includes("/ui/skill/icons"), "main.ts ไม่ import/ฝังไอคอนสกิล (อยู่ใน chunk หน้าต่างสกิลและเป็นไฟล์ภาพ)");
  pass("main.ts ไม่อ้างไอคอนสกิล");
  // ซอร์สหน้าต่าง: กรองด้วย cls และใช้ข้อความว่างจากโมเดล · main ส่ง cls จาก stats
  const win = readFileSync("client/src/ui/skillWindow.ts", "utf8"), main = readFileSync("client/src/main.ts", "utf8");
  assert.ok(win.includes("M.visibleDefs(deps.defs(), deps.cls?.(), deps.paths?.()?.chosen ?? null)") && win.includes("M.emptyText(defs().length, deps.cls?.())"));
  assert.ok(main.includes("cls: () => lastStats?.cls"));
  pass("skillWindow.ts กรองสกิลตาม deps.cls + ข้อความว่างจากโมเดล · main.ts ส่ง cls จาก stats");
}
console.log(`ผ่านทั้งหมด ${n} กลุ่ม`);
