// เทสต์โมเดลแถบสกิล/วงสกิล (client/src/ui/skillBarModel.ts) — ฟังก์ชันล้วน ไม่มี DOM · รัน: node tools/run_test_skillbar.mjs
import {
  applyOrder, swapTo,
  PC_SLOTS, WHEEL_SLOTS, POTION_SOCKETS, clampPage, keySlot, onCast, pageCount, pageSlots, pickSkillTarget, potionSent, potionSlots, showPager,
  skillAtKey, skillStatus, slotElement, slotsPerPage, tryUse, tryUsePotion, turnPage, type BarState, type PotionState,
} from "../client/src/ui/skillBarModel";
import { SKILL_LIST, type SkillDef } from "../shared/skills";
import { POTION_COOLDOWN_MS } from "../shared/constants";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
const why = (r: { send: boolean }) => (r as { reason?: string }).reason;

const mk = (i: number, over: Partial<SkillDef> = {}): SkillDef => ({ id: `s${i}`, name: `สกิล${i}`, key: String(i), sp: 10, cooldownMs: 4000, hits: 1, power: 1, fx: "x", ...over });
const many = (n: number) => Array.from({ length: n }, (_, i) => mk(i + 1));
const st = (over: Partial<BarState> = {}): BarState => ({ sp: 100, now: 10_000, readyAt: {}, ...over });

group("แบ่งหน้า: PC 9 ช่อง / วงมือถือ 4 ช่อง");
{
  ok(slotsPerPage("pc") === 9 && slotsPerPage("wheel") === 4 && PC_SLOTS === 9 && WHEEL_SLOTS === 4, "ขนาดหน้า");
  ok([0, 1, 2, 9].every((n) => pageCount(n, 9) === 1) && pageCount(10, 9) === 2 && pageCount(18, 9) === 2 && pageCount(19, 9) === 3, "จำนวนหน้า PC (ขั้นต่ำ 1)");
  ok(pageCount(4, 4) === 1 && pageCount(5, 4) === 2 && pageCount(8, 4) === 2 && pageCount(9, 4) === 3, "จำนวนหน้าวงมือถือ");
  ok(!showPager(0, 9) && !showPager(2, 9) && !showPager(9, 9) && showPager(10, 9), "ปุ่มสลับหน้า PC: ซ่อนจนสกิล > 9");
  ok(!showPager(4, 4) && showPager(5, 4), "ปุ่มสลับหน้าวง: ซ่อนจนสกิล > 4");
  ok(clampPage(5, 2) === 1 && clampPage(-3, 2) === 0 && clampPage(NaN, 3) === 0 && clampPage(1.9, 3) === 1 && clampPage(0, 0) === 0, "clampPage");
  ok(turnPage(0, 3, 1) === 1 && turnPage(2, 3, 1) === 0 && turnPage(0, 3, -1) === 2 && turnPage(0, 1, 1) === 0 && turnPage(0, 1, -1) === 0, "turnPage วนรอบ · หน้าเดียวอยู่ที่เดิม");
  const s = many(11), p1 = pageSlots(s, 0, 9, st()), p2 = pageSlots(s, 1, 9, st());
  ok(p1.length === 9 && p2.length === 9 && p1.every((x) => x.skill) && p1[8].skill!.id === "s9" && p2[0].skill!.id === "s10" && p2[1].skill!.id === "s11" && p2[2].status === "empty" && p2[2].skill === null, "11 สกิล: หน้า 1 เต็ม 9 · หน้า 2 มี 2 + ช่องว่าง 7");
  ok(p1.map((x) => x.label).join() === "1,2,3,4,5,6,7,8,9" && p2[0].label === 1, "ป้ายเลขนับใหม่ทุกหน้า 1–9");
  ok(pageSlots(s, 99, 9, st())[0].skill!.id === "s10", "หน้าเกิน → ถูกบีบเป็นหน้าสุดท้าย");
  const w = pageSlots(many(6), 1, 4, st());
  ok(w.length === 4 && w[0].skill!.id === "s5" && w[1].skill!.id === "s6" && w[2].status === "empty", "วง: 6 สกิล หน้า 2 = 2 ปุ่ม + ว่าง 2");
  ok(pageSlots([], 0, 9, st()).every((x) => x.status === "empty"), "ไม่มีสกิลเลย: ทุกช่องว่าง");
  ok(J(pageSlots(SKILL_LIST, 0, 9, st()).filter((x) => x.skill).map((x) => x.skill!.id)) === J(SKILL_LIST.map((x) => x.id)), "ใช้กับข้อมูลสกิลจริงของเกม (SKILL_LIST ส่งเป็นพารามิเตอร์)");
}

group("สถานะต่อช่อง: ใช้ได้ / SP ไม่พอ / คูลดาวน์ (พร้อมเวลาที่เหลือ)");
{
  const a = mk(1, { sp: 10, cooldownMs: 4000 });
  let s = skillStatus(a, st({ sp: 10 }));
  ok(s.status === "ready" && s.cooldownLeftMs === 0 && s.spShort === 0, "SP พอดี = ใช้ได้");
  s = skillStatus(a, st({ sp: 9 }));
  ok(s.status === "no_sp" && s.spShort === 1, "SP ขาด 1 = SP ไม่พอ", J(s));
  s = skillStatus(a, st({ readyAt: { s1: 12_500 } }));
  ok(s.status === "cooldown" && s.cooldownLeftMs === 2500, "คูลดาวน์: เวลาที่เหลือ 2500ms", J(s));
  s = skillStatus(a, st({ readyAt: { s1: 10_000 } }));
  ok(s.status === "ready", "ถึงเวลาพอดี = ใช้ได้");
  s = skillStatus(a, st({ sp: 0, readyAt: { s1: 11_000 } }));
  ok(s.status === "cooldown" && s.spShort === 10, "ทั้งคูลดาวน์และ SP ไม่พอ: แสดงคูลดาวน์ก่อน (รายงาน spShort ไว้ด้วย)");
  const v = pageSlots([a], 0, 9, st({ readyAt: { s1: 12_000 } }))[0];
  ok(v.cooldownFrac === 0.5 && v.sp === 10 && v.cooldownLeftMs === 2000, "วงคูลดาวน์ 50% + ป้าย SP", J(v));
  ok(pageSlots([a], 0, 9, st({ readyAt: { s1: 99_999 } }))[0].cooldownFrac === 1, "เศษส่วนไม่เกิน 1");
  ok(pageSlots([mk(2, { cooldownMs: 0 })], 0, 9, st())[0].cooldownFrac === 0, "คูลดาวน์ 0 ไม่หารศูนย์");
  const two = pageSlots([mk(1), mk(2, { sp: 500 })], 0, 9, st({ sp: 50, readyAt: { s1: 11_000 } }));
  ok(two[0].status === "cooldown" && two[1].status === "no_sp" && two[2].status === "empty", "หลายช่องสถานะต่างกันในหน้าเดียว");
}

group("กดใช้: ไม่ผ่าน = ไม่ส่ง และไม่เริ่มวงคูลดาวน์ (server ปฏิเสธเงียบ)");
{
  const a = mk(1), base = st({ sp: 100 });
  const u = tryUse(a, base);
  ok(u.send === true && (u as { id: string }).id === "s1", "ผ่าน → ส่ง");
  ok(!tryUse(a, st({ sp: 3 })).send && why(tryUse(a, st({ sp: 3 }))) === "no_sp", "SP ไม่พอ → ไม่ส่ง reason no_sp");
  ok(!tryUse(a, st({ readyAt: { s1: 11_000 } })).send && why(tryUse(a, st({ readyAt: { s1: 11_000 } }))) === "cooldown", "คูลดาวน์ → ไม่ส่ง reason cooldown");
  ok(!tryUse(null, base).send && why(tryUse(undefined, base)) === "empty", "ช่องว่าง → ไม่ส่ง");
  const ready: Record<string, number> = {}, s0 = st({ sp: 0, readyAt: ready });
  for (let i = 0; i < 5; i++) tryUse(a, s0);
  ok(J(ready) === "{}" && skillStatus(a, st({ sp: 100, readyAt: ready })).status === "ready", "กดไม่ผ่านซ้ำ ๆ: ไม่เกิดคูลดาวน์ใด ๆ (หลัง SP พอ ใช้ได้ทันที)");
  const after = onCast(ready, a, 10_000);
  ok(after.s1 === 14_000 && ready.s1 === undefined, "onCast: ตั้งคูลดาวน์ใหม่ (ไม่แก้ของเดิม)");
  ok(!tryUse(a, st({ now: 12_000, readyAt: after })).send && skillStatus(a, st({ now: 12_000, readyAt: after })).cooldownLeftMs === 2000, "หลัง onCast: กดซ้ำไม่ส่ง เหลือ 2000ms");
  ok(tryUse(a, st({ now: 14_000, readyAt: after })).send, "ครบคูลดาวน์: ส่งได้อีก");
  ok(onCast(after, mk(2), 10_000).s1 === 14_000, "สกิลอื่นไม่กระทบคูลดาวน์กัน");
}

group("คีย์ลัด 1–9 (e.code ก่อน — แป้นไทยแถวเลขให้ e.key เป็นอักษรไทย)");
{
  ok(keySlot("Digit1", "1") === 0 && keySlot("Digit9", "9") === 8 && keySlot("Numpad5", "5") === 4, "Digit/Numpad → ช่อง");
  ok(keySlot("Digit3", "ภ") === 2 && keySlot("KeyA", "ฟ") === null, "แป้นไทย: ใช้ code แม้ key เป็นอักษรไทย · ตัวอักษรไม่นับ");
  ok(keySlot(undefined, "4") === 3 && keySlot(undefined, "0") === null && keySlot("Digit0", "0") === null && keySlot(undefined, undefined) === null, "ไม่มี code ใช้ key · 0 ไม่ใช่ช่อง");
  const s = many(11);
  ok(skillAtKey(s, 0, 9, "Digit1", "1")?.id === "s1" && skillAtKey(s, 0, 9, "Digit9", "9")?.id === "s9", "หน้า 1: คีย์ 1 → s1, 9 → s9");
  ok(skillAtKey(s, 1, 9, "Digit1", "1")?.id === "s10" && skillAtKey(s, 1, 9, "Digit2", "2")?.id === "s11" && skillAtKey(s, 1, 9, "Digit3", "3") === null, "หน้า 2: คีย์ 1 → s10, 3 → ไม่มี");
  ok(skillAtKey(s, 0, 4, "Digit5", "5") === null && skillAtKey(s, 0, 4, "Digit4", "4")?.id === "s4", "วง 4 ช่อง: คีย์ 5 ไม่มีช่อง");
  ok(skillAtKey(many(2), 0, 9, "Digit1", "1")?.id === "s1" && skillAtKey(many(2), 0, 9, "Digit5", "5") === null, "สกิลน้อยกว่าช่อง: ช่องว่างไม่ตอบ");
}

group("ลูกแก้วธาตุ: ธาตุสกิล > ธาตุอาวุธ > ไม่มี");
{
  ok(slotElement(mk(1, { element: "fire" }), "water") === "fire", "สกิลมีธาตุ ชนะอาวุธ");
  ok(slotElement(mk(1), "water") === "water", "สกิลไม่มีธาตุ ใช้ธาตุอาวุธ");
  ok(slotElement(mk(1), null) === null && slotElement(mk(1), undefined) === null, "ไม่มีทั้งสอง = ไม่มีลูกแก้ว");
  ok(slotElement(mk(1, { element: "bogus" }), "dark") === "dark" && slotElement(mk(1), "bogus") === null, "ค่าธาตุที่ผิด ถูกมองว่าไม่มี");
  ok(slotElement(null, "fire") === null, "ช่องว่างไม่มีธาตุ");
}

group("ช่องยา 2 ช่อง (ตายตัว: 1 = potion_red, 2 = potion_sky)");
{
  ok(POTION_SOCKETS.length === 2 && POTION_SOCKETS[0].item === "potion_red" && POTION_SOCKETS[1].item === "potion_sky", "รายการช่องยา");
  const ps = (over: Partial<PotionState> = {}): PotionState => ({ count: (i) => ({ potion_red: 5, potion_sky: 3 } as Record<string, number>)[i] ?? 0, hp: 50, maxHp: 100, sp: 20, maxSp: 100, now: 10_000, readyAt: 0, ...over });
  let v = potionSlots(ps());
  ok(v.length === 2 && v[0].item === "potion_red" && v[0].count === 5 && v[0].status === "ready" && v[1].item === "potion_sky" && v[1].status === "ready" && v[0].name === "ยาแดง" && v[1].name === "ยาฟ้า", "ปกติ: พร้อมกินทั้งสอง + ชื่อ/จำนวน", J(v));
  v = potionSlots(ps({ count: () => 0 }));
  ok(v.every((x) => x.status === "empty" && x.count === 0), "ไม่มียา = empty");
  v = potionSlots(ps({ hp: 100, sp: 100 }));
  ok(v.every((x) => x.status === "full"), "เลือด/SP เต็ม = full (server ปฏิเสธเงียบ จึงไม่ส่ง)");
  v = potionSlots(ps({ hp: 100 }));
  ok(v[0].status === "full" && v[1].status === "ready", "เลือดเต็มแต่ SP ไม่เต็ม: ช่องยาแดง full · ยาฟ้า ready");
  v = potionSlots(ps({ readyAt: 10_400 }));
  ok(v.every((x) => x.status === "cooldown" && x.cooldownLeftMs === 400 && Math.abs(x.cooldownFrac - 400 / POTION_COOLDOWN_MS) < 1e-9), "คูลดาวน์ยา: เหลือ 400ms (สัดส่วนตามคูลดาวน์ยา)", J(v[0]));
  v = potionSlots(ps({ dead: true }));
  ok(v.every((x) => x.status === "full"), "สลบ: กินไม่ได้ (ไม่ส่ง)");
  ok(potionSlots(ps({ readyAt: 10_400, count: () => 0 })).every((x) => x.status === "empty"), "ไม่มียา ชนะคูลดาวน์");
  const s0 = ps(), a = tryUsePotion(0, s0), b = tryUsePotion(1, s0);
  ok(a.send && (a as { item: string }).item === "potion_red" && b.send && (b as { item: string }).item === "potion_sky", "กดช่อง 1/2 → ส่ง use ยาแดง/ยาฟ้า");
  const n = tryUsePotion(0, ps({ hp: 100 }));
  ok(!n.send && why(n) === "full", "เลือดเต็ม → ไม่ส่ง reason full");
  ok(!tryUsePotion(2, s0).send && !tryUsePotion(-1, s0).send, "ช่องที่ไม่มี → ไม่ส่ง");
  ok(potionSent(10_000) === 10_000 + POTION_COOLDOWN_MS, "หลังส่ง: กันกดซ้ำตามคูลดาวน์เดียวกับ server");
  const during = ps({ readyAt: potionSent(10_000), now: 10_300 });
  ok(!tryUsePotion(0, during).send && !tryUsePotion(1, during).send && tryUsePotion(0, ps({ readyAt: potionSent(10_000), now: 10_000 + POTION_COOLDOWN_MS })).send, "กดซ้ำในช่วงคูลดาวน์ไม่ส่ง · พ้นแล้วส่งได้");
}

group("เป้าหมายสกิล: เป้าที่เลือก > ใกล้สุด · ไม่มีเป้า = ไม่ส่ง");
{
  const cands = [{ id: "far", dist: 9, alive: true }, { id: "near", dist: 2, alive: true }, { id: "dead", dist: 1, alive: false }, { id: "out", dist: 30, alive: true }];
  ok(pickSkillTarget("far", cands, 12) === "far", "เป้าที่เลือกอยู่ ชนะมอนที่ใกล้กว่า");
  ok(pickSkillTarget(null, cands, 12) === "near", "ไม่เลือก: ใกล้สุดที่ยังมีชีวิต (ข้ามตัวตาย)");
  ok(pickSkillTarget("dead", cands, 12) === "near", "เป้าที่เลือกตายแล้ว → ใกล้สุด");
  ok(pickSkillTarget("gone", cands, 12) === "near", "เป้าที่เลือกหายไปจากรายการ → ใกล้สุด");
  ok(pickSkillTarget(null, [{ id: "out", dist: 30, alive: true }], 12) === null && pickSkillTarget(null, [], 12) === null, "ไม่มีใครในรัศมี = null");
  ok(pickSkillTarget(null, [{ id: "a", dist: 3, alive: true }, { id: "b", dist: 3, alive: true }], 12) === "a", "ระยะเท่ากัน = ตัวแรก");
}

group("ลำดับสกิลที่ผู้เล่นจัดเอง (hotkey สกิล)");
{
  const ids = ["a", "b", "c", "d"], by = (x: string) => x;
  ok(JSON.stringify(applyOrder(ids, [], by)) === JSON.stringify(ids), "ไม่เคยจัด = ลำดับเดิม");
  ok(JSON.stringify(applyOrder(ids, ["c", "a"], by)) === '["c","a","b","d"]', "จัดบางตัว: ตัวที่จัดมาก่อน ที่เหลือต่อท้ายตามเดิม");
  ok(JSON.stringify(applyOrder(ids, ["x", "d", "x2"], by)) === '["d","a","b","c"]', "id ที่ไม่มีแล้ว (สกิลเปลี่ยน) ถูกข้าม");
  ok(JSON.stringify(applyOrder(["a", "b", "z"], ["b", "a"], by)) === '["b","a","z"]', "สกิลใหม่ที่เรียนทีหลัง = ต่อท้าย");
  ok(JSON.stringify(swapTo(ids, "a", 2)) === '["c","b","a","d"]', "ย้าย a ไปช่อง 3 = สลับกับ c");
  ok(JSON.stringify(swapTo(ids, "d", 0)) === '["d","b","c","a"]', "ย้าย d ไปช่อง 1 = สลับกับ a");
  ok(JSON.stringify(swapTo(ids, "b", 99)) === '["a","d","c","b"]', "ช่องเกิน = ช่องสุดท้าย");
  ok(JSON.stringify(swapTo(ids, "zz", 1)) === JSON.stringify(ids) && JSON.stringify(swapTo(ids, "b", 1)) === JSON.stringify(ids), "ไม่มี id / ช่องเดิม = ไม่เปลี่ยน");
  ok(ids.join() === "a,b,c,d", "ไม่แก้ array เดิม");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
