// เทสต์หน่วย: ข้อมูลเซ็ตอุปกรณ์ T1–T10 (gear_sets.json) · รัน: node tools/run_test_gear_sets.mjs
import { readFileSync } from "node:fs";
import { QUALITY_NAMES, lineValue, qualityWeights, rollGear, rollJson, rollQuality, sanitizeRoll, scaleStat } from "../shared/gearRoll";
import { buildTooltip } from "../client/src/ui/tooltipModel";
import { rollLineText, setBonusText } from "../shared/gearText";
import { accDropPlan, mapF, rollMapGearDrops, tierDropPlan, normalDropPct as N } from "../shared/gearDrops";
import { BOSS_DROP_SCALE } from "../shared/sourceConfig";
import { GEAR_SET_DATA, SET_MAPS, SET_OF, TIERS, activeSets, setBonusTotal, setTierNumber, tierNumber, tiersOfMap, wearLevelOf } from "../shared/gearSets";
import { GEAR_SET_ENABLED } from "../shared/gearSetConfig";
import { MAPS } from "../shared/map";
import { EQUIP, NO_GEAR, RAW_STAT_ROWS, STAT_ROWS, buildEquip, equipDenied, gearOf, pctOfRaw, ringMatkRows, setsOf, type Equipped } from "../shared/equipment";
import { GEAR_RETIER_ENABLED, retierRows } from "../shared/gearTiers";
import { KILL_DROP_PCT } from "../shared/forgeConfig";
import { relevelRows, sheetWeaponAtk } from "../shared/gearLevels";
import { DEF_CAP, MDEF_CAP } from "../shared/equipmentConfig";
import { derive, newStats } from "../shared/game";
import GEAR_TIERS_DATA from "../shared/data/gear_tiers.json";
// เทสต์คณิตการดรอปใช้ผังแมพเดิม 3 แมพแรก (ปากอ่าว T1 · ทุ่งนา T1–T2 · ป่าชายเลน T1–T3) เป็นตัวอย่าง — ผังจริงตามสเปก 2026-10-19 ตรวจใน tools/test_spec_1019.ts
Object.assign(GEAR_TIERS_DATA.maps as Record<string, number[]>, { "ban-pak-ao": [1], "thung-na": [1, 2], "pa-chai-len": [1, 2, 3] });

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

group("สวิตช์");
console.log(`  (โหมดทดสอบ: GEAR_SET_ENABLED = ${GEAR_SET_ENABLED} · รันสองรอบ: ค่าจริง (เปิด) และ --gearset-flag=off)`);
ok(!GEAR_SET_ENABLED || readFileSync("shared/gearSetConfig.ts", "utf8").includes("GEAR_SET_ENABLED = true"), "โหมดเปิด: ไฟล์สวิตช์ตั้งเป็น true จริง (ล็อกค่าจริงที่ test_round2_switches)");

group("เลเวลที่ใส่ได้ = แมตช์เลเวลมอนของแมพ (ตามที่ผู้ใช้ยืนยัน)");
ok(TIERS.map((t) => wearLevelOf(t)).join() === "5,10,15,20,25,30,40,45,55,60", "T1..T10 = 5,10,15,20,25,30,40,45,55,60", TIERS.map((t) => wearLevelOf(t)));
ok(wearLevelOf(10) === 60 && wearLevelOf(0) === null && wearLevelOf(11) === null, "T10 = Lv.60 · ขั้นนอกช่วง = null");
const lv = TIERS.map((t) => wearLevelOf(t)!);
ok(lv.every((v, i) => i === 0 || v > lv[i - 1]), "เลเวลที่ใส่ได้เพิ่มขึ้นทุกขั้น");
ok(wearLevelOf(2) === 10 && wearLevelOf(3) === 15 && wearLevelOf(4) === 20, "ตัวอย่างผู้ใช้: ปากอ่าว (T1–T2) ใส่ Lv.10 ได้ · แมพมอน 10–20 (T3–T4) = 15 และ 20");

group("แมพ ↔ ขั้น");
ok(SET_MAPS.length === 17 && SET_MAPS.map((m) => m.tiers.join("-")).join() === "1-2,3-4,5-6,7-8,9-10,11-12,13-14,15-16,17-18,19-20,21-22,23-24,25-26,25-26,25-26,25-26,25-26", "13 แมพ + เกาะสวรรค์ 2–5 (ซากุระ/ไผ่/บึงบัว/ต้นไม้ทอง = 25-26 เท่าเขาราหู · 2026-11-08 · บึงบัว 2026-11-23) จับคู่ขั้น 1-2 … 25-26 (ภูผายักษ์/เขาราหู = planned ยังไม่มีแมพ (ทุ่งดินแดง = T13-14 · ป่าหิมพานต์ = T21-22 อาวุธ)");
ok(tiersOfMap("ban-pak-ao").join() === "1,2" && tiersOfMap("thung-na").join() === "3,4" && tiersOfMap("pa-chai-len").join() === "5,6" && tiersOfMap("peat").join() === "7,8" && tiersOfMap("emerald-cave").join() === "9,10" && tiersOfMap("nowhere").length === 0, "แมพที่มีในเกม: ปากอ่าว T1–T2 · ทุ่งนา T3–T4 · ป่าชายเลน T5–T6 · ไม่รู้จัก = []");
ok(SET_MAPS.filter((m) => m.id !== null && !["mist-mountain", "naga-river"].includes(m.id)).every((m) => !!MAPS[m.id!]), "id แมพที่ระบุมีอยู่จริงใน MAPS ของเกม");
ok(SET_MAPS.filter((m) => m.planned).every((m) => m.id === null), "แมพที่ยังไม่มีในเกม (planned) ไม่มี id");
ok(SET_MAPS.every((m, i) => i === 0 || m.minLv >= SET_MAPS[i - 1].maxLv), "ช่วงเลเวลมอนของแมพเรียงต่อกัน ไม่ทับกัน");

group("โบนัสเซ็ต (ต่างกันตามขั้น · T2→T10 ดีขึ้นเรื่อย ๆ)");
ok(TIERS.every((t) => !!SET_OF(t) && !!SET_OF(t)!.name && Object.keys(SET_OF(t)!.b2).length > 0 && Object.keys(SET_OF(t)!.b4).length > 0), "ทุกขั้นมีชื่อ + โบนัส 2 ชิ้น + โบนัส 4 ชิ้น");
ok(new Set(TIERS.map((t) => SET_OF(t)!.name)).size === 10, "ชื่อเซ็ตไม่ซ้ำกัน 10 ชื่อ");
ok(new Set(TIERS.map((t) => JSON.stringify([SET_OF(t)!.b2, SET_OF(t)!.b4]))).size === 10, "โบนัสของแต่ละขั้นไม่เหมือนกัน");
const sc = TIERS.map((t) => SET_OF(t)!.score).slice(1);
ok(sc.every((v, i) => i === 0 || v > sc[i - 1]), "คะแนนโบนัสรวม T2→T10 เพิ่มขึ้นทุกขั้น", sc);
const known = new Set<string>(GEAR_SET_DATA.stats);
ok(TIERS.every((t) => [...Object.keys(SET_OF(t)!.b2), ...Object.keys(SET_OF(t)!.b4)].every((k) => known.has(k))), "โบนัสใช้เฉพาะสเตตัสที่ประกาศไว้");
ok(TIERS.every((t) => [...Object.values(SET_OF(t)!.b2), ...Object.values(SET_OF(t)!.b4)].every((v) => Number.isFinite(v) && (v as number) > 0)), "ค่าโบนัสเป็นจำนวนบวกทั้งหมด");

group("ตารางดรอป / คุณภาพ");
const d = GEAR_SET_DATA.drop, q = GEAR_SET_DATA.quality;
ok(d.base.length === 26 && d.boss.length === 26 && d.base.every((v, i) => i === 0 || v <= d.base[i - 1]) && d.boss.every((v, i) => i === 0 || v <= d.boss[i - 1]), "โอกาสดรอปมอน/บอส 26 ขั้น ลดลงตามขั้น (ขั้นสูงดรอปยากกว่า)");
ok(d.base.every((v, i) => v < d.boss[i]), "บอสดรอปง่ายกว่ามอนปกติทุกขั้น");
ok(d.fMin === 0.4 && Math.abs(d.fMin + d.fSpan - 1.6) < 1e-9, "ตัวคูณโอกาสตามเลเวลมอน 0.4 (ต่ำสุด) → 1.6 (สูงสุด)");
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
ok(sum(q.weightAtF0) === 100 && sum(q.weightAtF1) === 100 && q.names.length === 6 && q.weightAtF0[5] === 0 && q.weightAtF1[5] === 0, "น้ำหนักคุณภาพรวม 100 ทั้งมอนเลเวลต่ำสุด/สูงสุด · 6 ระดับ (ธรรมดา ดี ดีเยี่ยม ยอด เขียว + แดงที่ไม่ดรอป ได้จากอัพสีเท่านั้น)");
ok(q.weightAtF1[0] < q.weightAtF0[0] && q.weightAtF1.slice(1, 5).every((v, i) => v > q.weightAtF0[i + 1]), "มอนเลเวลสูง: ธรรมดาน้อยลง คุณภาพดีขึ้นทุกระดับมากขึ้น (ไม่นับแดง)");
ok(q.mult.slice(0, 4).every((r, i) => r[0] <= r[1] && (i === 0 || (r[0] >= q.mult[i - 1][0] && r[1] >= q.mult[i - 1][1]))), "ช่วงตัวคูณค่าหลักเพิ่มตามคุณภาพ (4 ระดับหลัก · เขียวอยู่ระหว่างธรรมดากับดี)", q.mult);
ok(q.extraLines.slice(1, 4).every((r, i) => i === 0 || (r[0] >= q.extraLines[i][0] && r[1] >= q.extraLines[i][1])) && q.extraLines[0][0] === 1 && q.extraLines[0][1] === 1, "ธรรมดา (ขาว) 1 บรรทัด (ออฟตามสี ขาว 1 · เขียว 2 · ฟ้า 3 · ม่วง 3 · ส้ม 4 — ผู้ใช้สั่ง 2026-10-21 แทน 3 บรรทัดของ 2026-10-19) · ดี→ยอด ไม่ลดตามคุณภาพ", q.extraLines);
ok(q.glow.length === 6 && q.glow[0] === null && q.glow.slice(1).every((c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)), "สีแสงตอนดรอป: ธรรมดาไม่มี · อีก 5 ระดับมีสี");

group("เชื่อมกับตารางอุปกรณ์ปัจจุบัน (ยังเป็นเลเวลเดิม ไม่แตะ)");
const gear = Object.entries(STAT_ROWS).filter(([id, r]) => !id.startsWith("spk_") && ["armor", "head_top", "garment", "shoes", "weapon"].includes(r.slot) && tierNumber(r.tier) !== null);   // spk_ = สำเนา Siam Pack (shared/siamPack.ts)
ok(gear.length === 104 + 208, "ชิ้นที่มีขั้น T1–T10 (เทียร์ใหม่ รวมชุดเดิม T1–T26): ชุด 4 ช่อง 104 + อาวุธ 208", gear.length);
ok(TIERS.every((t) => gear.some(([, r]) => tierNumber(r.tier) === t && r.slot === "armor")) && TIERS.every((t) => gear.some(([, r]) => tierNumber(r.tier) === t && r.slot === "weapon")), "ทุกขั้น 1–10 มีทั้งชุดและอาวุธในตาราง");
ok(gear.filter(([, r]) => r.slot !== "weapon").every(([, r]) => r.cls === "all"), "ชุดทุกชิ้นใส่ได้ทุกอาชีพ (cls = all)");
ok(tierNumber("T10") === 10 && tierNumber("T0") === null && tierNumber("T11") === null && tierNumber(undefined) === null && tierNumber("x") === null, "tierNumber อ่านเฉพาะ T1–T10");
ok(/GEAR_SET_ENABLED = (true|false);/.test(readFileSync("shared/gearSetConfig.ts", "utf8")), "ไฟล์สวิตช์มีค่า true/false ชัดเจน");

group("ขั้น 2 · ตัวนับเซ็ต (ซ้อนข้ามขั้นได้ · 2 ชิ้น/4 ชิ้น)");
const P = (slot: string, tier: string) => ({ slot, tier });
ok(activeSets([P("armor", "T3")]).length === 0, "ใส่ขั้นเดียว 1 ชิ้น = ไม่มีเซ็ต");
const a2 = activeSets([P("armor", "T3"), P("head_top", "T3")]);
ok(a2.length === 1 && a2[0].tier === 3 && a2[0].count === 2 && a2[0].two && !a2[0].four && a2[0].name === "ชุดพรานป่า", "2 ชิ้นขั้นเดียวกัน = ชั้นที่ 1 (ยังไม่ถึงชั้นที่ 2)", a2);
const a4 = activeSets([P("armor", "T3"), P("head_top", "T3"), P("garment", "T3"), P("shoes", "T3")]);
ok(a4.length === 1 && a4[0].count === 4 && a4[0].two && a4[0].four, "4 ชิ้นขั้นเดียวกัน = ชั้นที่ 1 + 2");
const a3 = activeSets([P("armor", "T3"), P("head_top", "T3"), P("garment", "T3"), P("shoes", "T4")]);
ok(a3.length === 1 && a3[0].count === 3 && a3[0].two && !a3[0].four, "3 ชิ้น T3 + 1 ชิ้น T4 = เปิดแค่ชั้นที่ 1 ของ T3 (ไม่ครบ 4)");
const x2 = activeSets([P("armor", "T3"), P("head_top", "T3"), P("garment", "T4"), P("shoes", "T4")]);
ok(x2.length === 2 && x2.map((x) => x.tier).join() === "3,4" && x2.every((x) => x.two && !x.four), "ซ้อนข้ามขั้น: T3 สองชิ้น + T4 สองชิ้น = เปิดชั้นที่ 1 ของทั้งสองขั้น");
ok(activeSets([P("weapon", "T3"), P("accessory", "T3"), P("acc1", "T3"), P("shield", "T3"), P("armor", "T3")]).length === 0, "อาวุธ/เครื่องประดับ/โล่ ไม่นับเข้าเซ็ต");
ok(activeSets([P("armor", ""), P("head_top", "T11"), P("garment", "x"), P("shoes", "T0")]).length === 0, "ไม่มีขั้น/ขั้นนอกช่วง ไม่นับ");
ok(activeSets([P("armor", "T9"), P("armor", "T9")]).length === 0, "ช่องเดียวซ้ำไม่นับเป็น 2 ชิ้น");
const tb = setBonusTotal(x2);
ok(tb.hit === 6 && tb.spPct === 5 && Object.keys(tb).length === 2, "โบนัสรวมซ้อนข้ามขั้น = T3 (HIT +6) + T4 (MAX SP +5%)", tb);
const t4 = setBonusTotal(a4);
ok(t4.hit === 6 && t4.atkPct === 3, "4 ชิ้น T3 = โบนัสชั้น 2 ชิ้น (HIT +6) + ชั้น 4 ชิ้น (ATK +3%)", t4);
const t10 = setBonusTotal(activeSets(["head_top", "armor", "garment", "shoes"].map((sl) => P(sl, "T10"))));
ok(t10.hpPct === 9 && t10.def === 16 && t10.atkPct === 11 && t10.matkPct === 11 && t10.flee === 14, "T10 ครบ 4 ชิ้น = HP+9% DEF+16 ATK+11% MATK+11% FLEE+14", t10);
const sumT = (t: number) => setBonusTotal(activeSets(["head_top", "armor", "garment", "shoes"].map((sl) => P(sl, `T${t}`))));
ok(TIERS.every((t) => Object.keys(sumT(t)).length > 0), "ทุกขั้นครบ 4 ชิ้นมีโบนัส");

group("ขั้น 2 · เชื่อมค่ารวมอุปกรณ์ (gearOf) · สวิตช์ปิด = เท่าเดิมเป๊ะ");
const full = (t: number): Equipped => ({ head_top: `helm_t${t}`, armor: `armor_t${t}`, garment: `cloak_t${t}`, shoes: `shoes_t${t}` });
ok(["helm_t3", "armor_t3", "cloak_t3", "shoes_t3", "straw_hat", "iron_helmet"].every((id) => !!EQUIP[id]?.tier), "ชิ้นฐานทุกชิ้นมีฟิลด์ tier (รวมหมวกฟาง/หมวกเหล็กเดิม)");
const eqOff = { ...full(3), weapon: "wpn_muay_knuckle_t3" } as Equipped;
ok(JSON.stringify(gearOf(eqOff, {}, EQUIP, GEAR_SET_ENABLED)) === JSON.stringify(gearOf(eqOff)), "gearOf ค่าเริ่มต้น = ผลของสวิตช์จริง (ปิด: เท่ากับสั่งปิดชัดเจน · เปิด: เท่ากับสั่งเปิดชัดเจน)");
const g0 = gearOf(full(3), {}, EQUIP, false), g1 = gearOf(full(3), {}, EQUIP, true);
ok(g0.atkPct === undefined && g0.hit === undefined, "ปิด: ไม่มีฟิลด์โบนัสเซ็ตใน Gear");
ok(g1.atkPct === 3 && g1.hit === 6 && g1.defPct === g0.defPct && g1.flee === g0.flee, "เปิด T3 ครบ 4: ATK +3% / HIT +6 ใน Gear · DEF/FLEE ไม่เปลี่ยน", g1);
const g10off = gearOf(full(10), {}, EQUIP, false), g10 = gearOf(full(10), {}, EQUIP, true);
ok(g10.flee === g10off.flee + 14 && g10.defPct > g10off.defPct && g10.hpPct === 9 && g10.atkPct === 11 && g10.matkPct === 11, "เปิด T10: FLEE +14 · DEF ดิบ +16 → % ลดดาเมจสูงขึ้น · HP/ATK/MATK %", [g10off.defPct, g10.defPct]);
const g1set = gearOf({ head_top: "straw_hat", armor: "armor_t1" } as Equipped, {}, EQUIP, true);
ok(g1set.hpPct === 2, "หมวกฟาง (T1 เดิม) + เกราะ T1 = เซ็ต T1 ชั้น 2 ชิ้น (HP +2%)", g1set);
const gx = gearOf({ head_top: "helm_t3", armor: "armor_t3", garment: "cloak_t4", shoes: "shoes_t4" } as Equipped, {}, EQUIP, true);
ok(gx.hit === 6 && gx.spPct === 5 && gx.atkPct === undefined, "ผ่าน gearOf: ซ้อนข้ามขั้น T3+T4 (2+2) ได้ HIT +6 และ MAX SP +5%", gx);
ok(setsOf(full(5)).length === 1 && setsOf(full(5))[0].tier === 5 && setsOf({}).length === 0, "setsOf ใช้โชว์ในหน้าอุปกรณ์: ขั้น 5 ครบ = 1 เซ็ต · ไม่สวมอะไร = ว่าง");
// gearOf ใส่ defFlat (DEF% คงที่ก่อนรวมค่าดิบ · ออฟ DEF % 2026-10-26) ทุกครั้ง → ต้องเป็น 0 และฟิลด์ที่เหลือเท่า NO_GEAR
{ const { defFlat, ...rest } = gearOf({}, {}, EQUIP, true) as Record<string, unknown>; ok(defFlat === 0 && JSON.stringify(rest) === JSON.stringify(NO_GEAR), "ไม่สวมอะไร (เปิดสวิตช์) = NO_GEAR (defFlat = 0)"); }

group("ขั้น 2 · derive: % / HIT / CRIT จากเซ็ต");
const st = newStats(), L = 30;
const dBase = derive(L, st, g0), dSet = derive(L, st, g1);
ok(dSet.atk === Math.floor(dBase.atk * 1.03) && dSet.hit === dBase.hit + 6, "ATK +3% (ปัดลง) และ HIT +6", [dBase.atk, dSet.atk, dBase.hit, dSet.hit]);
const dB10 = derive(L, st, g10off), dS10 = derive(L, st, g10);
ok(dS10.maxHp === Math.floor(dB10.maxHp * 1.09) && dS10.matkMin === Math.floor(dB10.matkMin * 1.11) && dS10.flee === dB10.flee + 14, "T10: MAX HP +9% · MATK +11% · FLEE +14 ตรงสูตร", [dB10.maxHp, dS10.maxHp]);
const dNo = derive(L, st, NO_GEAR);
ok(JSON.stringify(derive(L, st, { ...NO_GEAR, atkPct: 0, hit: 0 })) === JSON.stringify(dNo), "ฟิลด์เป็น 0 = ค่าเดิมเป๊ะ (ไม่กระทบผู้เล่นที่ไม่มีเซ็ต)");
const dCrit = derive(L, st, { ...NO_GEAR, crit: 6 });
ok(dCrit.crit === dNo.crit + 6 && dCrit.atk === dNo.atk, "CRIT +6 บวกตรง ๆ ไม่แตะค่าอื่น");

group("ขั้น 3a · สุ่มคุณภาพ/ค่า (gearRoll)");
const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };
const lcg = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
{
  const w0 = qualityWeights(0), w1 = qualityWeights(1), wm = qualityWeights(0.5);
  ok(w0.join() === "75,12,2.5,0.5,10,0" && w1.join() === "43,30,12,3,12,0", "น้ำหนักคุณภาพที่ f=0 / f=1 ตรงตาราง", [w0, w1]);
  ok(Math.abs(wm.reduce((a, b) => a + b, 0) - 100) < 1e-9 && Math.abs(wm[0] - 59) < 1e-9 && Math.abs(wm[3] - 1.75) < 1e-9, "กึ่งกลาง f=0.5: รวม 100 · ธรรมดา 59% (เขียวแบ่งจากธรรมดา) ยอด 1.75% (เท่าที่ผู้ใช้เสนอ)", wm);
  ok(qualityWeights(-3).join() === w0.join() && qualityWeights(9).join() === w1.join(), "f นอกช่วงถูกตัดที่ 0..1");
  ok(rollQuality(0, () => 0) === 0 && rollQuality(0, () => 0.999999) === 4 && rollQuality(0, () => 0.80) === 1 && rollQuality(0, () => 0.885) === 2 && rollQuality(0, () => 0.896) === 3 && rollQuality(0, () => 0.95) === 4, "เส้นแบ่งคุณภาพที่ f=0: ธรรมดา 75 · ฟ้า 87 · ม่วง 89.5 · ส้ม 90 · เขียว ที่เหลือ");
  const N = 40000, rng = lcg(7), cnt0 = [0, 0, 0, 0, 0], cnt1 = [0, 0, 0, 0, 0];
  for (let i = 0; i < N; i++) { cnt0[rollQuality(0, rng)]++; cnt1[rollQuality(1, rng)]++; }
  ok(cnt0.every((c, i) => Math.abs(c / N * 100 - w0[i]) < 1.0) && cnt1.every((c, i) => Math.abs(c / N * 100 - w1[i]) < 1.0), "สุ่มจริง 40,000 ครั้ง ความถี่ใกล้น้ำหนัก (±1%)", [cnt0, cnt1]);
  ok(cnt1[0] < cnt0[0] && cnt1[3] > cnt0[3], "มอนเลเวลสูง: ธรรมดาน้อยลง ยอดมากขึ้น");
}
{
  const rng = lcg(11); let bad = 0, lines = [0, 0, 0, 0].map(() => [0, 0, 0, 0, 0, 0]);
  for (let i = 0; i < 4000; i++) {
    const t = 1 + (i % 10), q = i % 4, r = rollGear(t, 0.5, rng, q), [m0, m1] = GEAR_SET_DATA.quality.mult[q], [l0, l1] = GEAR_SET_DATA.quality.extraLines[q];
    if (r.q !== q || r.m < m0 - 1e-9 || r.m > m1 + 1e-9 || r.x.length > l1 || (q > 0 && r.x.length < l0) || new Set(r.x.map((l) => l.k)).size !== r.x.length || r.x.some((l) => l.v < 1)) bad++;
    lines[q][r.x.length]++;
  }
  ok(bad === 0, "rollGear 4,000 ชิ้น: คุณภาพ/ตัวคูณอยู่ในช่วง · จำนวนบรรทัดตามคุณภาพ · ไม่ซ้ำชนิด · ค่า ≥ 1", bad);
  // จำนวนบรรทัดตายตัวตามสี (ผู้ใช้สั่ง 2026-10-21): ขาว 1 · ดี (ฟ้า) 3 · ดีเยี่ยม (ม่วง) 3 · ยอด (ส้ม) 4
  ok(lines[0][1] === 1000 && lines[1][3] === 1000 && lines[2][3] === 1000 && lines[3][4] === 1000, "ธรรมดา (ขาว) = 1 · ดี = 3 · ดีเยี่ยม = 3 · ยอด = 4 บรรทัด ทุกชิ้น", lines);
  ok(rollGear(3, 0, seq(0, 0, 0)).m === 0.9 && rollGear(3, 0, () => 0.999999, 3).m === 1.35 && rollGear(3, 0, () => 0, 3).m === 1.2, "ตัวคูณขอบล่าง/บนของธรรมดา 0.90 และของยอด 1.20–1.35");
  ok(lineValue("hit", 1, 1) === 4 && lineValue("hit", 10, 1) === 17 && lineValue("str", 10, 3) === 7 && lineValue("crit", 1, 0) === 1, "ขนาดบรรทัดพิเศษสเกลตามขั้นและคุณภาพ (ขั้นสูง/คุณภาพสูง = ค่ามากกว่า)");
  ok(lineValue("hit", 10, 3) > lineValue("hit", 10, 0) && lineValue("hit", 10, 0) > lineValue("hit", 1, 0), "ขั้นสูงขึ้น/คุณภาพสูงขึ้น ค่าไม่ลดลง");
}
{
  const good = { q: 2, m: 1.15, x: [{ k: "hit", v: 5 }, { k: "dex", v: 2 }] };
  ok(JSON.stringify(sanitizeRoll(good)) === JSON.stringify(good) && JSON.stringify(sanitizeRoll(JSON.stringify(good))) === JSON.stringify(good), "sanitizeRoll รับค่าที่ถูกต้อง (ทั้ง object และข้อความ JSON)");
  const bads: unknown[] = [null, "", "x", 5, { q: 6, m: 1, x: [] }, { q: -1, m: 1, x: [] }, { q: 1.5, m: 1, x: [] }, { q: 1, m: 9, x: [] }, { q: 1, m: NaN, x: [] }, { q: 1, m: 1, x: "a" },
    { q: 1, m: 1, x: [{ k: "atk", v: 5 }] }, { q: 1, m: 1, x: [{ k: "hit", v: 0 }] }, { q: 1, m: 1, x: [{ k: "hit", v: 999 }] }, { q: 1, m: 1, x: [{ k: "hit", v: 3 }, { k: "hit", v: 4 }] },
    { q: 1, m: 1, x: [1, 2, 3, 4, 5, 6].map((i) => ({ k: "hit", v: i })) }, { m: 1, x: [] }];
  ok(bads.every((b) => sanitizeRoll(b) === null), "sanitizeRoll ปฏิเสธค่าผิดรูป/นอกช่วง/ชนิดไม่รู้จัก/ซ้ำ/เกินจำนวน");
  ok(rollJson(null) === null && rollJson(undefined) === null && sanitizeRoll(rollJson(good)!)!.q === 2, "rollJson ว่าง = null · วนกลับได้");
  ok(scaleStat(10, 1.35) === 14 && scaleStat(1, 0.9) === 1 && scaleStat(0, 1.35) === 0 && scaleStat(3, 0.9) === 3, "scaleStat: ปัดเศษ · ไม่ต่ำกว่า 1 ถ้าค่าเดิม ≥ 1 · 0 ไม่แตะ");
}

group("ขั้น 3a · ค่าสุ่มเข้า gearOf / derive (ชิ้นไม่มีค่าสุ่ม = เท่าเดิมเป๊ะ)");
{
  const eq0: Equipped = { weapon: "wpn_muay_knuckle_t3", armor: "armor_t3" };
  const base = gearOf(eq0, {}, EQUIP, false);
  ok(JSON.stringify(gearOf(eq0, {}, EQUIP, false, {})) === JSON.stringify(base) && JSON.stringify(gearOf(eq0, {}, EQUIP, false, { weapon: null, armor: undefined })) === JSON.stringify(base), "ไม่มีค่าสุ่ม/เป็น null = ผลเท่าเดิมเป๊ะ");
  const plainRoll = { q: 0, m: 1, x: [] };
  ok(JSON.stringify(gearOf(eq0, {}, EQUIP, false, { weapon: plainRoll, armor: plainRoll })) === JSON.stringify(base), "ค่าสุ่ม ×1.0 ไม่มีบรรทัดพิเศษ = เท่าเดิมเป๊ะ (ชิ้นเก่าที่ถือเป็นธรรมดา)");
  const top = { q: 3, m: 1.3, x: [{ k: "hit", v: 7 }, { k: "flee", v: 4 }, { k: "str", v: 2 }, { k: "crit", v: 2 }, { k: "hpPct", v: 3 }] };
  const g = gearOf(eq0, {}, EQUIP, false, { weapon: top, armor: top });
  ok(g.atk === scaleStat(EQUIP.wpn_muay_knuckle_t3.atk, 1.3) && g.atk > base.atk, "อาวุธ: ATK × ตัวคูณ", [base.atk, g.atk]);
  ok(g.defPct > base.defPct, "เกราะ: DEF × ตัวคูณ → % ลดดาเมจสูงขึ้น", [base.defPct, g.defPct]);
  ok(g.bonus.str === base.bonus.str + 4 && g.flee === base.flee + 8 && g.hit === 14 && g.crit === 4 && g.hpPct === 6, "บรรทัดพิเศษ 2 ชิ้นรวมกัน: STR +4 · FLEE +8 · HIT +14 · CRIT +4 · HP% +6", g);
  const gl = gearOf({ weapon: "wpn_muay_knuckle_t3" }, { weapon: 5 }, EQUIP, false, { weapon: top }), gp = gearOf({ weapon: "wpn_muay_knuckle_t3" }, { weapon: 5 }, EQUIP, false);
  ok(gl.atk > gp.atk, "ตีบวกยังใช้ร่วมกับค่าสุ่มได้ (ตัวคูณคิดก่อนตีบวก)", [gp.atk, gl.atk]);
  const gs = gearOf({ ...full(3) }, {}, EQUIP, true, { armor: { q: 1, m: 1, x: [{ k: "hit", v: 3 }] } });
  ok(gs.hit === 6 + 3 && gs.atkPct === 3, "บรรทัดพิเศษ HIT รวมกับโบนัสเซ็ต (6 + 3)", gs);
  const gm = gearOf({ weapon: "wpn_mage_staff_t3" }, {}, EQUIP, false, { weapon: top });
  ok(gm.matk === scaleStat(EQUIP.wpn_mage_staff_t3.matk!, 1.3), "อาวุธเวท: MATK × ตัวคูณ", gm.matk);
  const before = JSON.stringify(EQUIP.wpn_muay_knuckle_t3);
  gearOf(eq0, {}, EQUIP, false, { weapon: top });
  ok(JSON.stringify(EQUIP.wpn_muay_knuckle_t3) === before, "หลังเรียก gearOf ด้วยค่าสุ่ม ตาราง EQUIP ไม่เปลี่ยน");
}

group("ขั้น 3b · ดรอปตามแมพ (gearDrops) · แยกสองกลุ่ม ชุด/อาวุธ");
{
  const pick = (plan: ReturnType<typeof tierDropPlan>, tier: number, group: string) => plan.find((p) => p.tier === tier && p.group === group)!;
  ok(mapF("ban-pak-ao", 1) === 0 && mapF("ban-pak-ao", 12) === 1 && mapF("ban-pak-ao", 99) === 1 && mapF("ban-pak-ao", -5) === 0 && Math.abs(mapF("thung-na", 16)! - 0.5) < 1e-9 && mapF("nowhere", 5) === null, "mapF: ตำแหน่งเลเวลมอนในแมพ 0..1 · นอกช่วงตัดขอบ · แมพไม่รู้จัก = null");
  const lo = tierDropPlan("ban-pak-ao", 1, false), hi = tierDropPlan("ban-pak-ao", 12, false);
  ok(lo.length === 3 && lo.map((p) => `${p.tier}${p.group}`).join() === "1armor,1weapon,1acc", "ปากอ่าว: เทียร์ใหม่ T1 เทียร์เดียว · 3 กลุ่ม (ชุด / อาวุธ / ประดับ)", lo.map((p) => `${p.tier}${p.group}`));
  ok(Math.abs(pick(lo, 1, "armor").chance - N(2.32)) < 1e-9 && Math.abs(pick(lo, 1, "weapon").chance - N(2.32)) < 1e-9 && Math.abs(pick(lo, 1, "acc").chance - N(5.8 * 0.17 * 0.4)) < 1e-9 && Math.abs(pick(hi, 1, "armor").chance - 1.0) < 1e-9 && Math.abs(pick(hi, 1, "weapon").chance - 1.0) < 1e-9 && Math.abs(pick(hi, 1, "acc").chance - N(5.8 * 0.17 * 1.6)) < 1e-9, "มอนธรรมดาอยู่ในช่วง 0.1–1.0% (ผู้ใช้สั่ง 2026-10-18 · เดิม 2.32→9.28%): ปูนา Lv.1 ชุด/อาวุธ 0.25% · Lv.12 = 1.0% · ประดับ 0.1→0.17%", [lo.map((p) => p.chance), hi.map((p) => p.chance)]);
  const tn = tierDropPlan("thung-na", 14, false), pc = tierDropPlan("pa-chai-len", 25, false);
  // เพดานเลเวลของที่ดรอป = มอนสูงสุดในแมพ + 5 (mapDropLevelCap · ผู้ใช้สั่ง 2026-10-21): ทุ่งนา 23 ตัด T2 (Lv25) · ป่าชายเลน 33 ตัด T3 (Lv45) — โอกาสรวมของกลุ่มเท่าเดิม แบ่งให้เทียร์ที่เหลือ
  ok([...new Set(tn.map((p) => p.tier))].join() === "1" && [...new Set(pc.map((p) => p.tier))].join() === "1,2" && Math.abs(pick(pc, 2, "armor").chance / pick(pc, 1, "armor").chance - 0.7) < 1e-9 && Math.abs(pick(tn, 1, "armor").chance - N(5 * (0.4 + 1.2 * 0.25))) < 1e-9, "ทุ่งนา T1 (T2 เกินเพดาน) · ป่าชายเลน T1–T2 (T3 เกินเพดาน) · เทียร์สูงขึ้น 1 ขั้น โอกาส ×0.7 · รวมต่อกลุ่ม = ปริมาณเดิมของแมพย่อเข้าช่วง 0.1–1.0%", [tn, pc].map((pl) => pl.map((p) => [p.tier, p.group, p.chance])));
  ok(tierDropPlan("nowhere", 5, false).length === 0 && tierDropPlan("ban-pak-ao", 5, true).length === 3, "แมพไม่อยู่ในตาราง = ไม่ดรอปตามขั้น");
  const mid = tierDropPlan("ban-pak-ao", 5, false);
  ok(pick(mid, 1, "armor").items.length === 12 && pick(pc, 2, "armor").items.length === 12 && pick(mid, 1, "weapon").items.length === 24 && pick(mid, 1, "acc").items.join() === "amulet_hi,beads_hi", "กลุ่มชุด = 12 ชิ้น (ชุดเดิม 3 ชุด × หัวบน/ชุด/ผ้าคลุม/รองเท้า) · กลุ่มอาวุธ = 24 ชิ้น (3 ชุด × 8 แบบ ทุกสาย) · ประดับ T1 = สร้อย/ลูกประคำเกรดสูง");
  ok(pick(mid, 1, "armor").items.includes("straw_hat") && pick(mid, 1, "armor").items.includes("iron_helmet") && !pick(pc, 2, "armor").items.includes("iron_helmet"), "หมวกฟาง/หมวกเหล็ก (เซ็ต T1/T2 เดิม) เปิดให้ดรอปในกลุ่มชุดเทียร์ใหม่ T1 → เซ็ตเดิมครบ 4 ชิ้นได้");
  ok(mid.every((p) => p.items.every((id) => tierNumber(STAT_ROWS[id].tier) === p.tier && (STAT_ROWS[id].slot === "accessory") === (p.group === "acc"))), "ทุกชิ้นตรงขั้นของกลุ่ม · ชุด/อาวุธไม่ปนเครื่องประดับ · กลุ่มประดับมีแต่เครื่องประดับ");
  ok(["muay", "gun", "mage", "twinblade"].every((c) => pick(mid, 1, "weapon").items.some((id) => STAT_ROWS[id].cls === c)) && pick(mid, 1, "armor").items.every((id) => STAT_ROWS[id].cls === "all"), "อาวุธครบทุกสายอาชีพ (ไม่มีอาชีพก็มีโอกาสได้ · ใส่ไม่ได้ถ้าไม่ใช่สายนั้น) · ชุดใส่ได้ทุกอาชีพ");
  ok([tn, pc].every((pl) => pl.every((p) => p.items.length === (p.group === "armor" ? 12 : p.group === "weapon" ? 24 : 2))), "เทียร์ใหม่ T1–T3: กลุ่มชุด 12 ชิ้น · กลุ่มอาวุธ 24 ชิ้น · ประดับ 2 ชิ้น (เฉพาะเทียร์ที่มีประดับ)");
  const b = tierDropPlan("ban-pak-ao", 12, true);
  ok(b.length === 3 && Math.abs(pick(b, 1, "armor").chance - 49) < 1e-9 && Math.abs(pick(b, 1, "weapon").chance - 49) < 1e-9 && Math.abs(pick(b, 1, "acc").chance - 49 * 0.17) < 1e-9 && b.every((p) => p.f === 1), "บอสใช้ตารางบอสตรง ๆ (T1 49% = T1 25 + T2 24 เดิม ต่อกลุ่ม · ประดับ 49 × 0.17 = 8.33% · ไม่คูณ BOSS_DROP_SCALE 0.01) · คุณภาพคิดที่ f = 1", b.map((p) => p.chance));
  ok(GEAR_SET_DATA.drop.bossScale === 1 && BOSS_DROP_SCALE === 0.05, "ตัวคูณบอสของระบบนี้ = 1 · ค่าเดิม BOSS_DROP_SCALE ยัง 0.05 (ระบบเก่า/เครื่องประดับไม่เปลี่ยน)");
  ok(tierDropPlan("ban-pak-ao", 1, true)[0].chance === tierDropPlan("ban-pak-ao", 12, true)[0].chance, "โอกาสบอสไม่ขึ้นกับเลเวลมอนในแมพ");

  // สุ่มจริง: บังคับ rng
  ok(rollMapGearDrops("ban-pak-ao", 5, false, () => 0.999999).length === 0, "สุ่มไม่ติดเลย = ไม่ได้ของ");
  // มอนธรรมดา: สุ่มสีต่อการฆ่า แล้วได้ไม่เกิน 1 ชิ้น (rollKillGear · 2026-10-21 "ดรอปสีต่อตัว") · rng=0 ตกช่องแรกของ rollKillQuality = ส้ม (q 3) — เดิมสุ่มทุกกลุ่มแยกกัน ได้ 2 ชิ้นคุณภาพต่ำสุด
  const all = rollMapGearDrops("ban-pak-ao", 5, false, () => 0).filter((d) => STAT_ROWS[d.item].slot !== "accessory");
  const [mq0, mq1] = GEAR_SET_DATA.quality.mult[3];
  ok(all.length === 1 && all.map((d) => STAT_ROWS[d.item].tier).join() === "T1" && all.every((d) => d.roll.q === 3 && d.roll.m >= mq0 && d.roll.m <= mq1), "สุ่มติด (rng=0): ได้ 1 ชิ้น เทียร์ใหม่ T1 · สีส้ม (ช่องแรกของการสุ่มสีต่อตัว)", all.map((d) => [d.item, d.roll.q, d.roll.m]));
  const rng = (() => { let s = 99; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  let nA = 0, nW = 0; const clsSeen = new Set<string>(), hats = new Set<string>();
  for (let i = 0; i < 20000; i++) for (const d of rollMapGearDrops("ban-pak-ao", 12, false, rng)) { const r = STAT_ROWS[d.item]; if (r.slot === "accessory") continue; if (r.slot === "weapon") { nW++; clsSeen.add(r.cls); } else { nA++; if (r.slot === "head_top") hats.add(d.item); } }
  // ต่อตัว: ได้ของ = ผลรวม KILL_DROP_PCT (ทุกสี) แล้วเลือกกลุ่มตามน้ำหนักโอกาสในแผน (ชุด 1.0 : อาวุธ 1.0 : ประดับ) — ชุดกับอาวุธยังเท่ากัน
  const killPct = Object.values(KILL_DROP_PCT).reduce((a, b) => a + b, 0) / 100, plan12 = tierDropPlan("ban-pak-ao", 12, false), wSum = plan12.reduce((a, p) => a + p.chance, 0);
  const expectEach = 20000 * killPct * (plan12.find((p) => p.group === "armor")!.chance / wSum);
  ok(Math.abs(nA - expectEach) < expectEach * 0.2 && Math.abs(nW - expectEach) < expectEach * 0.2, "มอน Lv.12 ปากอ่าว 20,000 ตัว: กลุ่มชุดและกลุ่มอาวุธออกเท่า ๆ กัน (≈ โอกาสได้ของต่อตัว × สัดส่วนกลุ่ม)", [nA, nW, expectEach]);
  ok(clsSeen.size === 4 && hats.has("straw_hat") && hats.has("iron_helmet") && hats.has("helm_t3") && !hats.has("helm_t4"), "อาวุธออกครบทุกสาย · หมวกฟาง/หมวกเหล็ก/หมวก T3 เดิม (เทียร์ใหม่ T1) ออกจริง · หมวก T4 เดิม (เทียร์ใหม่ T2) ไม่ออกที่ปากอ่าว", [[...clsSeen], [...hats]]);
  const accRolls: string[] = []; const rng2 = (() => { let s = 5; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  for (let i = 0; i < 5000; i++) for (const d of rollMapGearDrops("ban-pak-ao", 12, false, rng2)) if (STAT_ROWS[d.item].slot === "accessory") accRolls.push(d.item);
  ok(accRolls.length > 0 && accRolls.every((id) => STAT_ROWS[id].slot === "accessory"), "เครื่องประดับยังดรอปตามกฎเดิม (ตามช่วงเลเวล) และได้ค่าสุ่มด้วย", accRolls.length);
}

group("ขั้น 4 · ทูลทิป: คุณภาพ / บรรทัดพิเศษ / การ์ดเซ็ต");
{
  const ctx = (equip: Equipped = {}, equipInst: Record<string, unknown> = {}) => ({ level: 60, equip, equipInst: equipInst as never });
  const top = { q: 3, m: 1.3, x: [{ k: "hit" as const, v: 7 }, { k: "hpPct" as const, v: 3 }] };
  const plain = buildTooltip({ item: "wpn_muay_knuckle_t3", ref: { id: "a", enhance: 0 }, ctx: ctx() })!;
  ok(plain.quality === null && plain.options === null && plain.set === null && plain.rarity === null, "ชิ้นไม่มีค่าสุ่ม (ชิ้นเก่า): ไม่มีคุณภาพ/ออฟชั่น/การ์ดเซ็ต · ทูลทิปเท่าเดิม");
  const t = buildTooltip({ item: "wpn_muay_knuckle_t3", ref: { id: "a", enhance: 0, roll: top }, ctx: ctx() })!;
  ok(t.main!.value === String(scaleStat(EQUIP.wpn_muay_knuckle_t3.atk, 1.3)) && Number(t.main!.value) > Number(plain.main!.value), "ค่าหลักในทูลทิป = ฐาน × ตัวคูณ (ตรงกับที่ gearOf คิด)", [plain.main!.value, t.main!.value]);
  ok(t.quality!.name === "ยอด" && t.quality!.q === 3 && t.quality!.mult === 1.3 && t.quality!.color === "#ffb347" && t.rarity === "o", "คุณภาพ ยอด: ชื่อ/สีส้ม/ตัวคูณ · ชื่อไอเท็มใช้ความหายากสีส้ม");
  ok(t.options!.length === 2 && t.options![0].text === "HIT +7" && t.options![1].text === "MAX HP % +3%" && t.options!.every((o) => o.rarity === "o"), "บรรทัดพิเศษแสดงเป็นออฟชั่น (HIT +7 / MAX HP % +3%) สีตามคุณภาพ", t.options);
  const p0 = buildTooltip({ item: "armor_t3", ref: { id: "b", enhance: 0, roll: { q: 0, m: 1, x: [] } }, ctx: ctx() })!;
  ok(p0.quality!.q === 0 && p0.rarity === null && p0.options === null, "คุณภาพธรรมดา ไม่มีบรรทัดพิเศษ: ไม่ระบายสีชื่อ ไม่มีออฟชั่น");
  const p1 = buildTooltip({ item: "armor_t3", ref: { id: "b", enhance: 0, roll: { q: 1, m: 1.05, x: [{ k: "str", v: 2 }] } }, ctx: ctx() })!;
  ok(p1.rarity === "b" && p1.options![0].text === "STR +2" && p1.quality!.name === "ดี", "คุณภาพ ดี = ฟ้า · ตัวอย่าง STR +2");
  const worn = buildTooltip({ item: "wpn_muay_knuckle_t3", ref: { id: "c", enhance: 0 }, ctx: ctx({ weapon: "wpn_muay_knuckle_t3" }, { weapon: { id: "w", enhance: 0, roll: top } }) })!;
  ok(worn.compare!.up === false && worn.compare!.text.includes("▼"), "เทียบกับที่สวมอยู่: ใช้ค่าที่สุ่มของชิ้นที่สวมด้วย (ชิ้นธรรมดาน้อยกว่าชิ้นยอด)", worn.compare);

  const sc = (item: string, equip: Equipped, sets?: boolean) => buildTooltip({ item, ref: { id: "z", enhance: 0 }, ctx: ctx(equip), ...(sets === undefined ? {} : { sets }) })!.set;
  ok((sc("armor_t3", { armor: "armor_t3", head_top: "helm_t3" }) === null) === !GEAR_SET_ENABLED, "การ์ดเซ็ตตามสวิตช์จริง: ปิด = ไม่มีการ์ด · เปิด = มีการ์ด");
  const s2 = sc("armor_t3", { armor: "armor_t3", head_top: "helm_t3" }, true)!;
  ok(s2.name === "ชุดพรานป่า" && s2.count === 2 && s2.total === 4 && s2.lines[0].need === 2 && s2.lines[0].text === "HIT +6" && s2.lines[0].on && s2.lines[1].text === "ATK +3%" && !s2.lines[1].on, "สวม 2/4: ชั้น 2 ชิ้นเปิด (HIT +6) ชั้น 4 ชิ้นยังปิด (ATK +3%)", s2);
  const s4 = sc("shoes_t3", { armor: "armor_t3", head_top: "helm_t3", garment: "cloak_t3", shoes: "shoes_t3" }, true)!;
  ok(s4.count === 4 && s4.lines.every((l) => l.on), "สวมครบ 4/4: เปิดทั้งสองชั้น");
  ok(sc("armor_t3", {}, true)!.count === 0 && sc("armor_t3", { armor: "armor_t4", head_top: "helm_t4" }, true)!.count === 0, "ยังไม่สวมขั้นเดียวกัน = 0/4 (ขั้นอื่นไม่นับ)");
  ok(sc("wpn_muay_knuckle_t3", { armor: "armor_t3" }, true) === null && sc("naga_ring", {}, true) === null, "อาวุธ/เครื่องประดับ ไม่มีการ์ดเซ็ต");
  ok(sc("straw_hat", { armor: "armor_t1", head_top: "straw_hat" }, true)!.name === "ชุดชาวบ้านปากอ่าว" && sc("straw_hat", { armor: "armor_t1", head_top: "straw_hat" }, true)!.count === 2, "หมวกฟาง (T1 เดิม) อยู่ในเซ็ต T1");
  ok(s2.lines[1].text === setBonusText(SET_OF(3)!.b4) && setBonusText({ hpPct: 10, def: 20 }) === "MAX HP +10% · DEF +20" && rollLineText({ k: "spPct", v: 4 }) === "MAX SP % +4%", "ข้อความโบนัสเซ็ต/บรรทัดพิเศษ จัดรูปแบบถูก");
}

group("ขั้น 5 · เลเวลที่ใส่ได้ใหม่ (relevelRows) · ใช้เมื่อเปิดสวิตช์เท่านั้น");
{
  const raw = RAW_STAT_ROWS, rawJson = JSON.stringify(raw), nw = relevelRows(raw);
  ok(JSON.stringify(raw) === rawJson, "relevelRows ไม่แก้ตารางเดิม (คัดลอก)");
  // STAT_ROWS ต่อจาก relevelRows ด้วยเทียร์ใหม่ (retierRows · GEAR_RETIER_ENABLED สเปก 2026-10-18) + แหวน MATK (ringMatkRows · 2026-10-19) และเพิ่มอาวุธบอสโลก/ดรอปบอส/ชุดมือใหม่ (wbw_/boss_/t0_) ที่ไม่มีในตารางต้นทาง
  const live = GEAR_SET_ENABLED ? relevelRows(raw) : raw, expRows = ringMatkRows(GEAR_RETIER_ENABLED ? retierRows(live) : live);
  const statCore = Object.fromEntries(Object.entries(STAT_ROWS).filter(([id]) => id in raw));
  ok(JSON.stringify(statCore) === JSON.stringify(expRows) && Object.keys(STAT_ROWS).filter((id) => !(id in raw)).every((id) => /^(wbw_|boss_|t0_|spk_|amulet_pr_|chalawan_|tp_)/.test(id)), "STAT_ROWS ตามสวิตช์จริง: ปิด = ตารางเดิม · เปิด = ตารางเลเวลใหม่ 5,10,15,…,60 (แล้วผ่านเทียร์ใหม่/แหวน MATK)");
  ok(raw.armor_t10.level === 90 && raw.wpn_muay_knuckle_t10.level === 100, "ยืนยันตารางเดิมยังเลเวลเดิม (ชุด T10 = 90 · อาวุธ T10 = 100)");
  const tiered = Object.entries(nw).filter(([, r]) => tierNumber(r.tier) !== null && ["armor", "head_top", "garment", "shoes", "weapon"].includes(r.slot));
  ok(tiered.length === 40 + 80 && tiered.every(([, r]) => r.level === wearLevelOf(tierNumber(r.tier)!)), "ทุกชิ้นที่มีขั้น (ชุด 40 + อาวุธ 80) ได้เลเวลที่ใส่ได้ตามขั้น", tiered.length);
  ok(["armor_t1", "armor_t3", "armor_t10", "wpn_gun_rifle_t5", "wpn_mage_staff_t9", "wpn_muay_wrap_t10"].map((id) => nw[id].level).join() === "5,15,60,25,55,60", "ตัวอย่างเลเวลใหม่: T1=5 · T3=15 · T10=60 · T5=25 · T9=55");
  ok(nw.straw_hat.level === 5 && nw.iron_helmet.level === 10 && nw.iron_helmet.def === raw.iron_helmet.def, "หมวกฟาง/หมวกเหล็กเดิม (T1/T2) ได้เลเวล 5/10 · หมวกเหล็ก (T2 สเกล ×1) ค่า DEF เท่าเดิม");
  ok(Object.entries(nw).every(([id, r]) => !tiered.some(([i]) => i === id) && !["amulet_hi", "beads_hi", "bracelet_hi", "naga_ring_hi"].includes(id) ? JSON.stringify(r) === JSON.stringify(raw[id]) : true), "ชิ้นที่ไม่มีขั้น (เครื่องประดับธรรมดา) ไม่ถูกแตะเลย (เกรดสูง 4 ชิ้นปรับแยก ดูกลุ่ม 5b)");
  const defKeys = ["flee", "maxHp", "maxSp", "cls", "slot", "tier"] as const;
  ok(tiered.every(([id, r]) => defKeys.every((k) => (r as Record<string, unknown>)[k] === (raw[id] as Record<string, unknown>)[k])), "FLEE/HP/SP/สาย/ช่อง/ขั้น ของชุดและอาวุธ คงเดิม (DEF/MDEF ปรับสเกลแยกด้านล่าง)");
    // ---- ตัดสินให้สมดุล: DEF%/MDEF% ที่เลเวลหนึ่ง = เส้นโค้งเดิมของชีต (DEF% ∝ เลเวลของ) ----
  const setRaw = (rows: typeof raw, t: number, k: "def" | "mdef") => ["armor", "head_top", "garment", "shoes"].reduce((a, sl) => a + Object.values(rows).filter((r) => tierNumber(r.tier) === t && r.slot === sl).reduce((x, r) => x + (r[k] ?? 0), 0), 0);
  const pcOld = (k: "def" | "mdef", cap: number) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => [raw[`armor_t${t}`].level, pctOfRaw(setRaw(raw, t, k), cap)] as [number, number]);
  const at = (pts: [number, number][], x: number) => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (x - pts[i - 1][0])) / (pts[i][0] - pts[i - 1][0]); return pts[pts.length - 1][1]; };
  const cd = pcOld("def", DEF_CAP), cm = pcOld("mdef", MDEF_CAP);
  const devs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => Math.max(Math.abs(pctOfRaw(setRaw(nw, t, "def"), DEF_CAP) - at(cd, wearLevelOf(t)!)), Math.abs(pctOfRaw(setRaw(nw, t, "mdef"), MDEF_CAP) - at(cm, wearLevelOf(t)!))));
  ok(Math.max(...devs) < 0.8, "DEF%/MDEF% ของชุดครบแต่ละขั้น ตรงเส้นโค้งเดิมที่เลเวลที่ใส่ได้ใหม่ (คลาดเคลื่อน < 0.8 จุดจากการปัดเลข)", devs);
  const dn = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => pctOfRaw(setRaw(nw, t, "def"), DEF_CAP));
  ok(dn.every((v, i) => i === 0 || v > dn[i - 1]), "DEF% ของชุดเพิ่มขึ้นทุกขั้น", dn);
  ok(dn[9] > 26 && dn[9] < 28 && dn[9] < pctOfRaw(setRaw(raw, 10, "def"), DEF_CAP) - 4, "T10 ครบที่ Lv.60 ≈ 27% (เดิม 32.6%) → เหลือที่ว่างใต้เพดาน 40% ราว 13 จุดสำหรับขั้นสูงกว่า", dn[9]);
  ok(setRaw(nw, 2, "def") === setRaw(raw, 2, "def") && setRaw(nw, 1, "def") > setRaw(raw, 1, "def") && setRaw(nw, 3, "def") < setRaw(raw, 3, "def"), "T2 เท่าเดิม (เลเวลที่ใส่ได้ Lv.10 ตรงเดิม) · T1 เพิ่มขึ้น (เลเวล 1→5) · T3 ลดลง (20→15)");
  ok([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every((t) => ["armor", "head_top", "garment", "shoes"].every((sl) => Object.values(nw).filter((r) => tierNumber(r.tier) === t && r.slot === sl).every((r) => (r.def ?? 1) >= 1 && (r.mdef ?? 1) >= 1))), "ทุกชิ้นของชุดยังมี DEF/MDEF ≥ 1 หลังปรับสเกล");
  ok(sheetWeaponAtk(10) === 3 && sheetWeaponAtk(100) === 498 && sheetWeaponAtk(90) === 353, "sheetWeaponAtk ตรงค่าเดิมในตาราง (Lv.10 = 3 · Lv.90 = 353 · Lv.100 = 498)");
  const atkSeq = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => nw[`wpn_muay_knuckle_t${t}`].atk);
  ok(atkSeq.join() === "1,3,7,13,19,29,55,77,118,137", "ATK อาวุธใหม่ T1..T10 = สูตรชีตที่เลเวล 5,10,15,20,25,30,40,45,55,60", atkSeq);
  ok(atkSeq.every((v, i) => i === 0 || v > atkSeq[i - 1]), "ATK อาวุธเพิ่มขึ้นทุกขั้น");
  const fam = ["gun_pistol", "gun_rifle", "twinblade_twindagger", "twinblade_twinsword", "muay_wrap"];
  ok(fam.every((f) => [4, 7, 10].every((t) => nw[`wpn_${f}_t${t}`].atk === nw[`wpn_muay_knuckle_t${t}`].atk)), "ทุกสายที่ใช้ ATK แรงเท่ากันที่ขั้นเดียวกัน");
  ok(["mage_scripture", "mage_staff"].every((f) => [1, 4, 7, 9, 10].every((t) => nw[`wpn_${f}_t${t}`].matk === nw[`wpn_muay_knuckle_t${t}`].atk && nw[`wpn_${f}_t${t}`].atk === undefined)), "สายเวท: MATK = ค่าเดียวกับ ATK สายอื่นที่ขั้นเดียวกัน (ไม่มี ATK)");
  ok(JSON.stringify(relevelRows(nw)) === JSON.stringify(nw), "ทำซ้ำได้ผลเดิม (idempotent)");
  // ใช้กับกติกาสวม: ตาราง EQUIP ที่สร้างจากแถวใหม่
  const T = buildEquip(true, nw);
  ok(equipDenied("armor_t3", 14, true, T) === "LEVEL" && equipDenied("armor_t3", 15, true, T) === null && equipDenied("armor_t10", 59, true, T) === "LEVEL" && equipDenied("armor_t10", 60, true, T) === null, "สวมเกราะ T3 ได้ที่ Lv.15 · T10 ที่ Lv.60 (ผู้เล่นเลเวล 60 ใส่ชุดสูงสุดได้)");
  ok(equipDenied("wpn_muay_knuckle_t1", 4, true, T, { cls: "muay" }) === "LEVEL" && equipDenied("wpn_muay_knuckle_t1", 5, true, T, { cls: "muay" }) === null && equipDenied("wpn_gun_pistol_t1", 99, true, T, { cls: "muay" }) === "CLASS", "อาวุธ T1 สวมได้ที่ Lv.5 · สายอื่นยังสวมไม่ได้");
  const g = gearOf({ weapon: "wpn_muay_knuckle_t10" }, {}, T, false), gOld = gearOf({ weapon: "wpn_muay_knuckle_t10" }, {}, buildEquip(true, raw), false);
  ok(g.atk === 137 && gOld.atk === 498, "gearOf ใช้ ATK ใหม่ (137) เมื่อใช้ตารางใหม่ · ตารางเดิมยัง 498");
  const sets = (rows: typeof nw) => ["helm_t3", "armor_t3", "cloak_t3", "shoes_t3"].map((id) => rows[id].level);
  ok(sets(nw).every((l) => l === 15) && sets(raw).every((l) => l === 20), "ชุดขั้นเดียวกันทุกช่องเลเวลเท่ากัน (เซ็ต T3 ใส่ครบได้ที่ Lv.15)");
}

group("ขั้น 5b · เครื่องประดับเกรดสูง (เซ็ตแรก) ลงมาอยู่ T1–T2 / T3–T4 + ดรอปตามแมพ");
{
  const raw = RAW_STAT_ROWS, nw = relevelRows(raw), HI = ["amulet_hi", "beads_hi", "bracelet_hi", "naga_ring_hi"];
  ok(HI.every((id) => raw[id].level === 90), "ตารางเดิม: เกรดสูงยัง Lv.90 (สวิตช์ปิด ไม่เปลี่ยน)");
  ok(["amulet_hi", "beads_hi"].every((id) => nw[id].level === 10) && ["bracelet_hi", "naga_ring_hi"].every((id) => nw[id].level === 20), "ตารางใหม่: สร้อย+ลูกประคำ = Lv.10 (T2 ปากอ่าว) · กำไล+แหวนนาค = Lv.20 (T4 ทุ่งนา)");
  ok(nw.amulet_hi.maxHp === 18 && nw.amulet_hi.def === 1 && nw.beads_hi.mdef === 2 && nw.beads_hi.bonus?.int === 2 && nw.bracelet_hi.atk === 4 && nw.bracelet_hi.bonus?.dex === 2 && nw.naga_ring_hi.bonus?.luk === 6, "ค่าใหม่ตามแต้ม (คู่ T2 = 3 แต้ม · คู่ T4 = 6 แต้ม) ตามแนวเดิม HP/DEF · INT/MDEF · ATK/DEX · LUK", HI.map((id) => nw[id]));
  ok(HI.every((id) => !("atk" in nw[id] && "maxHp" in nw[id]) && nw[id].slot === "accessory" && nw[id].cls === "all"), "ยังเป็นเครื่องประดับ ใส่ได้ทุกอาชีพ ไม่มีขั้น (ไม่เข้าเซ็ตชุด)");
  ok(nw.amulet_hi.tier === undefined && !("matk" in nw.bracelet_hi) && !("maxHp" in nw.bracelet_hi) && !("def" in nw.naga_ring_hi), "ค่าเดิม (Lv.90) ถูกล้างหมดก่อนใส่ค่าใหม่ ไม่ปนกัน");
  const tierPow = (id: string) => { const r = nw[id]; return (r.maxHp ?? 0) / 10 + (r.def ?? 0) + (r.mdef ?? 0) / 2 + (r.atk ?? 0) + Object.values(r.bonus ?? {}).reduce((a, b) => a + b, 0); };
  ok(HI.slice(2).every((b) => HI.slice(0, 2).every((a) => tierPow(b) > tierPow(a))), "คู่ T4 แรงกว่าคู่ T2 ทุกชิ้น (ลำดับเดียวกับเซ็ตชุด)");
  const raw2 = JSON.stringify(raw); relevelRows(raw); ok(JSON.stringify(raw) === raw2, "ไม่แก้ตารางเดิม");
  ok(["prayer_beads", "takrut", "silver_bracelet", "buddha_amulet", "naga_ring"].every((id) => JSON.stringify(nw[id]) === JSON.stringify(raw[id])), "เครื่องประดับธรรมดา 5 ชิ้นไม่ถูกแตะ");

  const accOf = (m: string, lv: number, boss: boolean) => tierDropPlan(m, lv, boss).filter((p) => p.group === "acc");
  const a1 = accOf("ban-pak-ao", 1, false), a12 = accOf("ban-pak-ao", 12, false), a2 = accOf("thung-na", 16, false);
  ok(["ban-pak-ao", "thung-na", "pa-chai-len", "nowhere"].every((m) => accDropPlan(m, 10, false) === null && accDropPlan(m, 10, true) === null), "เทียร์ใหม่: accDropPlan ปิด (null) · เกรดสูงย้ายไปอยู่กลุ่มประดับของ tierDropPlan");
  // ทุ่งนา: ประดับ T2 (กำไล/แหวนนาค Lv30) เกินเพดานเลเวลดรอปของแมพ 18 + 5 = 23 (mapDropLevelCap · ผู้ใช้สั่ง 2026-10-21) → เหลือ T1 รับโอกาสรวมทั้งกลุ่ม
  ok(a1.length === 1 && a1[0].tier === 1 && a1[0].items.join() === "amulet_hi,beads_hi" && a2.map((p) => `${p.tier}:${p.items.join("+")}`).join() === "1:amulet_hi+beads_hi", "แผนดรอป: ปากอ่าว = สร้อย/ลูกประคำ (เทียร์ใหม่ T1) · ทุ่งนา = T1 สร้อย/ลูกประคำ (T2 เกินเพดานแมพ)", [a1, a2]);
  ok(Math.abs(a1[0].chance - N(5.8 * 0.17 * 0.4)) < 1e-9 && Math.abs(a12[0].chance - N(5.8 * 0.17 * 1.6)) < 1e-9 && Math.abs(a2[0].chance - N(5 * 0.17)) < 1e-9, "โอกาสประดับ = โอกาสรวมแมพ × 0.17 × (0.4–1.6) ย่อเข้าช่วง 0.1–1.0%: ปากอ่าว Lv.1 = 0.1% · Lv.12 = 0.17% · ทุ่งนา T1 ได้ทั้งกลุ่ม", [a1[0].chance, a12[0].chance, a2.map((p) => p.chance)]);
  const ab = accOf("ban-pak-ao", 5, true);
  const ah = accOf("himmapan-forest", 176, false), gh = tierDropPlan("himmapan-forest", 176, false).filter((p) => p.group === "armor");
  ok(ah.length > 0 && gh.length > 0 && [ah, gh].every((pl) => { const s = pl.reduce((x, p) => x + p.chance, 0); return s >= 0.1 - 1e-9 && s <= 1.0 + 1e-9; }), "แมพสูง (ป่าหิมพานต์): ประดับ/ชุด รวมต่อกลุ่มอยู่ในช่วง 0.1–1.0%", ah.map((p) => [p.tier, p.chance]));
  ok(ab.length === 1 && Math.abs(ab[0].chance - 49 * 0.17) < 1e-9 && ab[0].f === 1 && accOf("nowhere", 5, false).length === 0, "บอส 49 × 0.17 = 8.33% (ตารางตรง ๆ · f = 1) · แมพไม่รู้จัก = ไม่มีประดับตามแมพ");
  const rng = (() => { let s = 123; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const got = new Map<string, number>(); let nAll = 0;
  for (let i = 0; i < 60000; i++) for (const d of rollMapGearDrops("ban-pak-ao", 12, false, rng)) if (HI.includes(d.item)) { got.set(d.item, (got.get(d.item) ?? 0) + 1); nAll++; }
  // ต่อตัว: โอกาสได้ของ (ผลรวม KILL_DROP_PCT) × สัดส่วนกลุ่มประดับในแผน (rollKillGear · 2026-10-21)
  const p12 = tierDropPlan("ban-pak-ao", 12, false), expHi = 60000 * (Object.values(KILL_DROP_PCT).reduce((a, b) => a + b, 0) / 100) * (p12.find((p) => p.group === "acc")!.chance / p12.reduce((a, p) => a + p.chance, 0));
  ok([...got.keys()].sort().join() === "amulet_hi,beads_hi" && Math.abs(nAll - expHi) < expHi * 0.3 && Math.abs((got.get("amulet_hi") ?? 0) / nAll - 0.5) < 0.12, "สุ่มจริง 60,000 ตัวที่ปากอ่าว Lv.12: ได้เฉพาะสร้อย/ลูกประคำ ≈ โอกาสต่อตัว × สัดส่วนประดับ · สัดส่วนครึ่งต่อครึ่ง", [nAll, expHi, [...got]]);
  const rng3 = (() => { let s = 7; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const seenT = new Map<string, number>(); let any = 0;
  for (let i = 0; i < 20000; i++) for (const d of rollMapGearDrops("thung-na", 20, false, rng3)) if (HI.includes(d.item)) { any++; seenT.set(d.item, (seenT.get(d.item) ?? 0) + 1); }
  const t2n = (seenT.get("bracelet_hi") ?? 0) + (seenT.get("naga_ring_hi") ?? 0);
  ok(any > 0 && seenT.size === 2 && t2n === 0, "ทุ่งนา: ได้เกรดสูง T1 (สร้อย/ลูกประคำ) ทั้งคู่ · T2 (กำไล/แหวนนาค Lv30) ไม่ออก เพราะเกินเพดานดรอปแมพ 23", [any, [...seenT]]);
  ok(rollMapGearDrops("ban-pak-ao", 5, true, () => 0).some((d) => d.item === "amulet_hi") && !rollMapGearDrops("ban-pak-ao", 5, false, () => 0.999999).length, "บอสดรอปเครื่องประดับเกรดสูงตามแผน · สุ่มไม่ติด = ไม่ได้");
}

console.log("• เซ็ตโบนัส T11–T20 (ผู้ใช้สั่งเปิด)");
{
  const slots = ["head_top", "armor", "garment", "shoes"];
  for (let t = 11; t <= 20; t++) {
    const d = SET_OF(t);
    const pcs = slots.map((sl) => ({ slot: sl, tier: `T${t}` }));
    const two = activeSets(pcs.slice(0, 2)), four = activeSets(pcs);
    const tot2 = setBonusTotal(two), tot4 = setBonusTotal(four);
    const sum = (b: Record<string, number | undefined>) => Object.values(b).reduce<number>((a, v) => a + (v ?? 0), 0);
    ok(!!d && d.name.startsWith("ชุด") && two.length === 1 && two[0].two && !two[0].four && four[0].four, `T${t}: ${d?.name} 2 ชิ้นได้ชั้นแรก · 4 ชิ้นได้ครบ`);
    ok(sum(tot2) > 0 && sum(tot4) > sum(tot2) && JSON.stringify(tot2) === JSON.stringify(d!.b2), `T${t}: ค่าโบนัสตรงข้อมูล (2 ชิ้น = b2 · 4 ชิ้น = b2+b4)`);
  }
  ok(setTierNumber("T20") === 20 && setTierNumber("T26") === 26 && setTierNumber("T27") === null && tierNumber("T11") === null, "setTierNumber รู้ถึง T26 · tierNumber (ปรับเลเวล) ยังจำกัด T1–T10");
  ok(activeSets([{ slot: "head_top", tier: "T15" }, { slot: "armor", tier: "T16" }]).length === 0, "ต่างขั้นกัน (T15+T16) ไม่นับเป็นเซ็ต");
  ok(activeSets([{ slot: "weapon", tier: "T15" }, { slot: "accessory", tier: "T15" }, { slot: "armor", tier: "T15" }]).length === 0, "อาวุธ/เครื่องประดับไม่นับเข้าเซ็ต");
}

console.log("• กิจกรรมดรอป x (chanceMult)");
{
  // มอนธรรมดาสุ่มสีต่อการฆ่า (rollKillQuality: โอกาสรวม = ผลรวม KILL_DROP_PCT × chanceMult · 2026-10-21) → เลือกค่าสุ่มที่อยู่ระหว่างโอกาส x1 กับ x2
  const killTot = Object.values(KILL_DROP_PCT).reduce((a, b) => a + b, 0);
  const rng = () => (killTot * 1.5) / 100;   // สูงกว่าโอกาสได้ของที่ x1 (ไม่ติด) · ต่ำกว่าที่ x2 (ติด)
  const t78 = (d: { item: string }) => STAT_ROWS[d.item]?.slot !== "accessory" && ["T7", "T8"].includes(STAT_ROWS[d.item]?.tier ?? "");
  ok(rollMapGearDrops("himmapan-forest", 176, false, rng, 1).length === 0 && rollMapGearDrops("himmapan-forest", 176, false, rng, 2).filter(t78).length > 0, "ดรอป x2: ชุด/อาวุธ เทียร์ใหม่ T7–T8 ที่สุ่มไม่ติดที่ x1 ติดเมื่อคูณ 2");
  ok(rollMapGearDrops("himmapan-forest", 176, false, () => 0.999999, 2).length === 0, "คูณ 2 แล้วสุ่มสูงสุดก็ยังไม่ได้ (ไม่ได้ทุกครั้ง)");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
