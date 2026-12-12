// เทสต์หน่วยระบบธาตุ S1 (shared/elementConfig.ts + physicalAttack) รันด้วย: node tools/run_test_element.mjs — ไม่ใช้ wrangler/ฐานข้อมูล
import { ADMIN_COAT_MAX_MIN, COAT_MAX_MS, COAT_STEP_MS, ELEMENTS, MUL_MAX, MUL_MIN, activeCoat, applyCoat, asElement, attackElement, badElements, elementFields, elementMultiplier, type Coat, type Element } from "../shared/elementConfig";
import { MOBS, physicalAttack } from "../shared/game";
import { SKILLS } from "../shared/skills";
import type { ServerMsg } from "../shared/protocol";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

// ตารางจาก element_system.md ข้อ 2 (เขียนซ้ำที่นี่แยกจากโค้ด เพื่อเทียบ) แถว=ตี คอลัมน์=มอน: ไฟ น้ำ ลม ดิน แสง มืด (เปอร์เซ็นต์)
const EXPECT: Record<Element, number[]> = {
  fire:  [100, 75, 100, 125, 75, 75],
  water: [125, 100, 75, 100, 75, 75],
  wind:  [100, 125, 100, 75, 75, 75],
  earth: [75, 100, 125, 100, 75, 75],
  light: [100, 100, 100, 100, 100, 150],
  dark:  [100, 100, 100, 100, 150, 100],
};

// สูตรเดิมก่อนมีธาตุ (สำเนาจาก git ก่อนแก้) ใช้เทียบว่า "ไร้ธาตุ" ให้ผลเท่าเดิมทุกตัวเลข
function legacyAttack(att: { atk: number; hit: number; crit: number; noMiss?: boolean }, def: { flee: number; defPct: number; defBonus: number; perfectDodge?: number }, rng: () => number) {
  const hitPct = att.noMiss ? 100 : Math.min(95, Math.max(5, 80 + att.hit - def.flee));
  if (rng() * 100 >= hitPct) return { dmg: 0, crit: false, miss: true };
  if (!att.noMiss && def.perfectDodge && rng() * 100 < def.perfectDodge) return { dmg: 0, crit: false, miss: true };
  if (rng() * 100 < att.crit) return { dmg: Math.max(1, Math.round(att.atk * 1.4)), crit: true, miss: false };   // คริ ×1.4 ไม่หัก DEF (กลับเป็นแบบก่อน 2026-10-18 · ผู้ใช้สั่ง 2026-10-20)   // 2026-11-01: สุ่มคริหลังตีโดน (คริ % = % ของครั้งที่โดน)
  const dmg = Math.round(att.atk * (0.9 + rng() * 0.2) * (1 - def.defPct / 100) - def.defBonus);
  return { dmg: Math.max(1, dmg), crit: false, miss: false };
}
const seqRng = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };

group("ตารางแพ้ชนะครบ 36 ช่อง");
{
  let bad = 0;
  ELEMENTS.forEach((a) => ELEMENTS.forEach((d, j) => { const got = Math.round(elementMultiplier(a, d).mul * 100); if (got !== EXPECT[a][j]) { bad++; console.log("   ", a, "→", d, got, "ควรเป็น", EXPECT[a][j]); } }));
  ok(bad === 0, "36 ช่องตรงตารางใน element_system.md");
  ok(elementMultiplier("fire", "earth").advantage === 1 && elementMultiplier("fire", "water").advantage === -1 && elementMultiplier("fire", "fire").advantage === 0, "advantage: ได้เปรียบ 1 / เสียเปรียบ -1 / เป็นกลาง 0");
  ok(elementMultiplier("light", "dark").advantage === 1 && elementMultiplier("dark", "light").mul === 1.5, "แสงกับมืดตีกัน 150%");
}

group("ไร้ธาตุ / ธาตุเดียวกัน / ข้อมูลเพี้ยน");
{
  ok(ELEMENTS.every((e) => elementMultiplier(null, e).mul === 1 && elementMultiplier(e, null).mul === 1 && elementMultiplier(undefined, e).advantage === 0), "ไร้ธาตุทั้งสองทาง = 1.0 เป็นกลาง");
  ok(ELEMENTS.every((e) => elementMultiplier(e, e).mul === 1), "ธาตุเดียวกัน = 1.0");
  ok(asElement("plasma") === null && asElement(5) === null && asElement({}) === null && asElement(null) === null && asElement("") === null && asElement("FIRE") === null, "ค่าไม่รู้จัก = ไร้ธาตุ (ไม่พัง)");
  ok(elementMultiplier("plasma", "fire").mul === 1 && elementMultiplier("fire", "plasma").mul === 1, "ธาตุพิมพ์ผิดในคู่ตี = ตัวคูณ 1");
  ok(badElements({ a: { element: "fire" }, b: { element: "plasma" }, c: {} }).join() === "b: plasma", "badElements รายงานเฉพาะค่าที่ผิด");
  ok(badElements(MOBS).length === 0 && badElements(SKILLS).length === 0, "ข้อมูลมอน/สกิลจริงไม่มีธาตุพิมพ์ผิด");
}

group("เพดานตัวคูณ 0.6–1.5");
{
  ok(elementMultiplier("fire", "earth", { bonus: 2 }).mul === MUL_MAX, "125% × โบนัส 2 → เพดาน 1.5");
  ok(elementMultiplier("light", "dark", { bonus: 1.3 }).mul === MUL_MAX, "150% × 1.3 ไม่เกิน 1.5");
  ok(elementMultiplier("fire", "water", { bonus: 0.5 }).mul === MUL_MIN, "75% × 0.5 → พื้น 0.6");
  ok(elementMultiplier("fire", "earth", { bonus: NaN }).mul === 1.25 && elementMultiplier("fire", "earth", { bonus: Infinity }).mul === 1.25, "โบนัสที่ไม่ใช่ตัวเลขปกติถูกเมิน");
  ok(elementMultiplier("fire", "water", { bonus: 2 }).advantage === -1, "advantage นับจากแพ้ชนะล้วน ไม่รวมโบนัส");
  ok(MUL_MIN === 0.6 && MUL_MAX === 1.5, "เพดานตั้งต้นตามกติกา");
}

group("ไร้ธาตุ = สูตรเดิมทุกตัวเลข (เทียบกับสูตรก่อนแก้)");
{
  let diff = 0, n = 0;
  const rngs = [0.0, 0.01, 0.2, 0.5, 0.77, 0.999];
  for (const atk of [1, 2, 7, 33, 100, 241, 999, 5000]) for (const crit of [0, 5, 50]) for (const defPct of [0, 10, 33.3, 80]) for (const defBonus of [0, 3, 40]) for (const noMiss of [true, false]) for (let k = 0; k < rngs.length; k++) {
    const seq = [rngs[k], rngs[(k + 2) % 6], rngs[(k + 4) % 6], rngs[(k + 1) % 6]];
    const att = { atk, hit: 20, crit, noMiss }, def = { flee: 15, defPct, defBonus, perfectDodge: 3 };
    const a = legacyAttack(att, def, seqRng(seq));
    const b = physicalAttack(att, def, seqRng(seq));                              // ไม่ใส่ elemMul
    const c = physicalAttack({ ...att, elemMul: 1 }, def, seqRng(seq));          // ใส่ 1 (ไร้ธาตุ)
    n++; if (JSON.stringify(a) !== JSON.stringify(b) || JSON.stringify(a) !== JSON.stringify(c)) diff++;
  }
  ok(diff === 0, `ผลเท่าสูตรเดิม ${n} กรณี`, diff);
}

group("ลำดับปัดเศษ (ตัวคูณก่อนปัด ปัดครั้งเดียว)");
{
  const def = { flee: 0, defPct: 0, defBonus: 0 };
  const r = (e: number) => physicalAttack({ atk: 7, hit: 0, crit: 0, noMiss: true, elemMul: e }, def, seqRng([0.99, 0.5, 0.5]));   // rng สุ่ม 0.5 → ×1.0
  ok(r(1.25).dmg === Math.round(7 * 1.0 * 1.25) && r(1.25).dmg === 9, "7×1.25=8.75 → 9 (ปัดทีเดียว)", r(1.25));
  ok(r(0.75).dmg === Math.round(7 * 0.75) && r(0.75).dmg === 5, "7×0.75=5.25 → 5", r(0.75));
  const crit = physicalAttack({ atk: 10, hit: 0, crit: 100, noMiss: true, elemMul: 1.25 }, { flee: 0, defPct: 50, defBonus: 99 }, seqRng([0]));
  ok(crit.crit && crit.dmg === Math.round(10 * 1.4 * 1.25), "คริติคอล ×1.4 ไม่หัก DEF และคูณธาตุ", crit);
  const crit2 = physicalAttack({ atk: 100, hit: 0, crit: 100, noMiss: true, elemMul: 1.25 }, { flee: 0, defPct: 20, defBonus: 10 }, seqRng([0]));
  ok(crit2.crit && crit2.dmg === 175, "คริติคอล 100 × 1.4 × 1.25 = 175 (ไม่หัก DEF)", crit2);
  const withBonus = physicalAttack({ atk: 100, hit: 0, crit: 0, noMiss: true, elemMul: 1.25 }, { flee: 0, defPct: 0, defBonus: 20 }, seqRng([0.99, 0.5, 0.5]));
  ok(withBonus.dmg === Math.round(100 * 1.0 * 1.25 - 20), "DEF เสริมลบหลังคูณธาตุ", withBonus);
  ok(physicalAttack({ atk: 1, hit: 0, crit: 0, noMiss: true, elemMul: 0.6 }, { flee: 0, defPct: 0, defBonus: 50 }, seqRng([0.99, 0.5, 0.5])).dmg === 1, "ดาเมจต่ำสุด 1 ยังคงอยู่");
}

group("ยันต์เคลือบอาวุธ");
{
  const t0 = 1_000_000;
  let c: Coat | null = applyCoat(null, "fire", t0);
  ok(!!c && c.element === "fire" && c.expiresAt === t0 + COAT_STEP_MS, "ใช้ครั้งแรก = 30 นาที", c);
  const c2 = applyCoat(c, "fire", t0 + 10 * 60_000);
  ok(c2!.expiresAt === c!.expiresAt + COAT_STEP_MS, "ธาตุเดิมซ้ำ = ต่อเวลา +30 นาที", c2);
  const c3 = applyCoat(c2, "water", t0 + 11 * 60_000);
  ok(c3!.element === "water" && c3!.expiresAt === t0 + 11 * 60_000 + COAT_STEP_MS, "ธาตุใหม่ = แทนที่ (เริ่ม 30 นาทีใหม่)", c3);
  let x: Coat | null = null; for (let i = 0; i < 20; i++) x = applyCoat(x, "earth", t0);
  ok(x!.expiresAt === t0 + COAT_MAX_MS && COAT_MAX_MS === 5 * 3_600_000, "ต่อได้สูงสุด 5 ชั่วโมง", x);
  ok(activeCoat(x, t0 + COAT_MAX_MS - 1) !== null && activeCoat(x, t0 + COAT_MAX_MS) === null, "หมดอายุตรงเวลา");
  const old = applyCoat(null, "dark", t0);
  const renew = applyCoat(old, "dark", t0 + COAT_STEP_MS + 5);   // หมดแล้วใช้ธาตุเดิม = เริ่มใหม่ ไม่ต่อจากเวลาเก่า
  ok(renew!.expiresAt === t0 + COAT_STEP_MS + 5 + COAT_STEP_MS, "หมดแล้วใช้ซ้ำ = เริ่ม 30 นาทีใหม่", renew);
  ok(applyCoat(null, "plasma", t0) === null && applyCoat(c, "plasma", t0 + 1)?.element === "fire", "ธาตุยันต์ที่ไม่รู้จักถูกเมิน (ยันต์เดิมคงอยู่)");
  ok(applyCoat(null, "fire", t0, 60_000)!.expiresAt === t0 + 60_000, "stepMs ตั้งได้ (คำสั่งทดสอบ)");
  ok(ADMIN_COAT_MAX_MIN === 300, "เพดานคำสั่งทดสอบทีมงาน 300 นาที");
}

group("ธาตุของการโจมตี: สกิล > ยันต์ > ไร้ธาตุ");
{
  const now = 5_000_000, coat: Coat = { element: "water", expiresAt: now + 1000 };
  ok(attackElement("fire", coat, now) === "fire", "สกิลมีธาตุ ใช้ธาตุสกิล (ไม่ขึ้นกับยันต์)");
  ok(attackElement(undefined, coat, now) === "water", "สกิลไม่มีธาตุ ใช้ยันต์");
  ok(attackElement(undefined, coat, now + 1000) === null, "ยันต์หมดอายุ = ไร้ธาตุ");
  ok(attackElement(undefined, null, now) === null, "ไม่เคลือบ = ไร้ธาตุ");
  ok(attackElement("plasma", coat, now) === "water", "ธาตุสกิลที่พิมพ์ผิด = ถือไม่มี → ใช้ยันต์");
  ok(Object.values(SKILLS).every((s) => s.element === undefined), "สกิลทุกตัวยังไม่ถูกกำหนดธาตุ (เจ้าของเกมกรอก)");
}

group("PVP ไม่ใช้ธาตุ");
{
  ok(ELEMENTS.every((a) => ELEMENTS.every((d) => elementMultiplier(a, d, { pvp: true }).mul === 1 && elementMultiplier(a, d, { pvp: true }).advantage === 0)), "pvp = ตัวคูณ 1 ทุกคู่ (เกมยังไม่มี PVP เตรียมจุดตรวจไว้)");
}

group("ธาตุมอนในอ่าวสยาม (ตามข้อเสนอข้อ 7)");
{
  const want: Record<string, Element> = { mud_crab: "earth", lotus_frog: "water", grasshopper: "wind", mudskipper: "water", fiddler_crab: "earth", monitor_lizard: "dark" };
  ok(Object.entries(want).every(([id, e]) => MOBS[id]?.element === e), "ปูนา=ดิน กบบัว=น้ำ ตั๊กแตน=ลม ปลาตีน=น้ำ ปูก้ามดาบ=ดิน ตะกวดเฒ่า=มืด", Object.entries(want).filter(([id, e]) => MOBS[id]?.element !== e));
  const ELS = ["fire", "water", "wind", "earth", "light", "dark"];
  ok(Object.entries(MOBS).filter(([k, d]) => !d.dummy && !d.towerOnly && !k.startsWith("wb_") && !d.structure).every(([, d]) => d.element !== undefined && ELS.includes(d.element)), "มอนทุกตัว (78) มีธาตุ ยกเว้นบอสโลก (ผู้ใช้สั่ง 2026-11-01) (ผู้ใช้สั่งให้ใส่ · แก้ได้ใน MOBS ของ shared/game.ts)", Object.entries(MOBS).filter(([, d]) => !d.dummy && !d.towerOnly).filter(([, d]) => !d.element).map(([id]) => id));
  { const mapMobs = Object.entries(MOBS).filter(([k, d]) => !d.dummy && !d.towerOnly && !d.bossFight && !k.startsWith("wb_")); ok(mapMobs.length === 90 && ["bamboo_leopard", "emperor_stone_lion", "heavenly_butterfly", "floating_stone_turtle", "crystal_crane", "jade_rabbit", "sakura_deer", "sakura_golem"].every((k) => !!MOBS[k]), "มอนแมพครบ 90 ตัว (78 + สวนซากุระทิพย์ mob079–084 + ป่าไผ่สิงห์หิน mob085–090 · ไม่นับบอสดันเจี้ยน/บอสโลก)", mapMobs.length); }
  ok(elementMultiplier("fire", MOBS.mud_crab.element).mul === 1.25 && elementMultiplier("light", MOBS.monitor_lizard.element).mul === 1.5, "ไฟตีปูนา 125% · แสงตีตะกวดเฒ่า 150%");
  ok(elementMultiplier(null, MOBS.mud_crab.element).mul === 1, "ไร้ธาตุตีมอนมีธาตุ = 100%");
}

group("เหตุการณ์โจมตี: field ใหม่ถูกต้องและเป็น optional");
{
  ok(Object.keys(elementFields(null, 0)).length === 0, "ไร้ธาตุ = ไม่ส่ง element/advantage เลย");
  ok(JSON.stringify(elementFields("fire", 1)) === '{"element":"fire","advantage":1}' && elementFields("water", -1).advantage === -1 && elementFields("wind", 0).advantage === 0, "มีธาตุ = ส่ง element + advantage");
  const old: ServerMsg = { t: "hit", src: "a", dst: "b", dmg: 1, crit: false, hp: 5 };   // รูปแบบเดิมต้องยังถูกต้อง (หน้าจอเก่า)
  const neu: ServerMsg = { t: "hit", src: "a", dst: "b", dmg: 1, crit: false, hp: 5, ...elementFields("fire", 1) };
  const sk: ServerMsg = { t: "skill_hit", src: "a", dst: "b", skill: "x", hits: [], hp: 1, ...elementFields("light", -1) };
  ok(!("element" in old) && (neu as { element?: string }).element === "fire" && (sk as { advantage?: number }).advantage === -1, "hit/skill_hit ทั้งแบบเดิมและแบบใหม่ใช้ได้");
  ok(JSON.parse(JSON.stringify({ ...old })).element === undefined, "หน้าจอเก่าอ่านข้อความเดิมได้ (ไม่มี field ใหม่)");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
