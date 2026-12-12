// อุปกรณ์ T+ (แพ็ก 20261117/01_tplus_smith): 125 ชิ้น · ค่าหลัก × เทียร์ × ตีบวก · เซ็ต · ต้องจุติ · ออปชั่นสุ่ม · วัสดุ
import { existsSync } from "node:fs";
import { EQUIP, equipDeniedFor, gearOf } from "../shared/equipment";
import { ITEMS } from "../shared/items";
import { RAINBOW_BAR, RAINBOW_ORE, SCROLL_TRANSFER, SCROLL_TRANSFER_SUPREME, TPLUS_GEAR, isTplus, parseTplus, tplusBonusPct, tplusEnhRow, tplusFullSet, tplusId, tplusMainStat, tplusPick, tplusRoll, TPLUS_MAP_DROP_PCT, rollTplusMapDrop, tplusRowCap, TPLUS_SET_PK } from "../shared/tplus";
import { sanitizeRoll, rollJson } from "../shared/gearRoll";
import { MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { dropGroups, sellersOf, CATALOG } from "../shared/itemSources";
import { tierDropPlan, accDropPlan } from "../shared/gearDrops";
import { upgradeStone, planSmelt } from "../shared/forgeConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };

ok(TPLUS_GEAR.length === 125 && new Set(TPLUS_GEAR.map((d) => d.item)).size === 125, "125 ชิ้นไม่ซ้ำ");
ok(TPLUS_GEAR.every((d) => EQUIP[d.item] && ITEMS[d.item]?.kind === "equip" && ITEMS[d.item].eqIcon), "ทุกชิ้นอยู่ใน EQUIP + ITEMS พร้อมไอคอน");
ok(TPLUS_GEAR.every((d) => [48, 96, 144].every((s) => existsSync(`client/public/sprites/items/eq/${d.icon}-${s}.png`))), "ไฟล์ไอคอนครบ 48/96/144");
ok([RAINBOW_ORE, RAINBOW_BAR, SCROLL_TRANSFER, SCROLL_TRANSFER_SUPREME].every((i) => ITEMS[i] && [16, 32, 64].every((s) => existsSync(`client/public/sprites/items/${ITEMS[i].icon}-${s}.png`))), "วัสดุ 4 ชนิดมีไอคอน");
ok(!ITEMS[RAINBOW_ORE].charBound && ITEMS[RAINBOW_BAR].charBound === true, "แร่รุ้งลงตลาดได้ · บาร์รุ้งผูกตัวละคร");
ok(parseTplus("tp_muay_t3_helm")?.tier === 3 && !isTplus("tp_muay_t6_helm") && !isTplus("helm_t26"), "แยก id ถูก");
// ค่าหลักมวย: ฐาน × ตัวคูณเทียร์ (1776 × 1.15 = 2042)
const B = (1.45 * 1.25) / 1.15;
ok(EQUIP.tp_muay_t1_weapon.atk === Math.round(1776 * 1.15 * B) && EQUIP.tp_muay_t5_weapon.atk === Math.round(1776 * 1.8 * B), "อาวุธมวย T1+/T5+", EQUIP.tp_muay_t1_weapon.atk);
ok(EQUIP.tp_mage_t1_weapon.matk === Math.round(1776 * 1.3 * 1.15 * B) && !EQUIP.tp_mage_t1_weapon.atk, "อาวุธฤาษี = MATK ×1.3 (สัดส่วนชุด T10 เดิม)");
ok(EQUIP.tp_muay_t1_armor.def === Math.round(520 * 1.15 * B) && EQUIP.tp_muay_t1_cape.mdef === Math.round(300 * 1.15 * B), "เกราะ DEF / ผ้าคลุม MDEF");
ok(EQUIP.tp_muay_t1_weapon.level === 250 && EQUIP.tp_muay_t5_weapon.level === 370, "เลเวลใส่ได้ 250..370");
ok(tplusBonusPct(0) === 0 && tplusBonusPct(10) === 55 && tplusBonusPct(20) === 200 && tplusEnhRow(20)?.ratePct === 1, "โบนัสตีบวก (ตารางอาวุธเดิม) +10 = 55% · +20 = 200%");
const W1 = EQUIP.tp_muay_t1_weapon.atk;
ok(tplusMainStat("tp_muay_t1_weapon", 20)?.value === Math.round(W1 * 3), "ค่าหลัก +20", tplusMainStat("tp_muay_t1_weapon", 20));
// T1+ ต้องแรงกว่า T10 แดงค่าสูงสุด ที่ระดับตีบวกเท่ากันทุกระดับ (ผู้ใช้สั่ง 2026-11-18)
for (const lv of [0, 5, 10, 15, 20]) {
  const t10w = gearOf({ weapon: "wpn_muay_knuckle_t26" }, { weapon: lv }, undefined, undefined, { weapon: { q: 5, m: 1.45, x: [] } }).atk;
  const tpw = gearOf({ weapon: "tp_muay_t1_weapon" }, { weapon: lv }).atk;
  const t10a = gearOf({ armor: "armor_t26" }, { armor: lv }, undefined, undefined, { armor: { q: 5, m: 1.45, x: [] } }), tpa = gearOf({ armor: "tp_muay_t1_armor" }, { armor: lv });
  ok(tpw >= t10w * 1.2 && (tpa.rawDef ?? 0) >= (t10a.rawDef ?? 0) * 1.2 && (tpa.hpPct ?? 0) >= (t10a.hpPct ?? 0), `T1+ +${lv} แรงกว่า T10 แดง +${lv} ≥ 20%`, tpw, t10w, tpa.rawDef, t10a.rawDef);
}
// gearOf: ตีบวกคูณทั้งชิ้น
const g0 = gearOf({ weapon: "tp_muay_t1_weapon" }), g10 = gearOf({ weapon: "tp_muay_t1_weapon" }, { weapon: 10 });
ok(g0.atk === W1 && g10.atk === Math.round(W1 * 1.55), "gearOf อาวุธ +10 = ×1.55", g0.atk, g10.atk);
// เซ็ต
const set4 = gearOf({ weapon: "tp_muay_t1_weapon", head_top: "tp_muay_t2_helm", armor: "tp_muay_t1_armor", garment: "tp_muay_t1_cape" });
ok(set4.hpPct === 15 && set4.atkPct === 36 && set4.bossPct === 10, "เซ็ต 4 ชิ้น (ผสมเทียร์): HP +15% ATK +36% บอส +10% (ยก 2026-11-22)", set4.hpPct, set4.atkPct, set4.bossPct);
const set4m = gearOf({ weapon: "tp_mage_t1_weapon", head_top: "tp_mage_t1_helm", armor: "tp_mage_t1_armor", garment: "tp_mage_t1_cape" });
ok(set4m.matkPct === 36 && !set4m.atkPct, "เซ็ตฤาษี = MATK +36%");
{   // ออปชั่นสุ่ม T+ (ชุด D 2026-11-22): ค่าต่ำสุดครึ่งเพดาน · อาวุธมี ATK% · ชิ้นอื่นมี HP%/DEF% · เพดาน % ไม่เกินของแดง
  let minOk = true, wOk = true, aOk = true, seenW = new Set<string>(), seenA = new Set<string>();
  for (let i = 0; i < 4000; i++) for (const t of [1, 3, 5]) {
    const w = tplusRoll(tplusId("muay", t, "weapon"), Math.random), a = tplusRoll(tplusId("muay", t, "armor"), Math.random);
    for (const l of [...w.x, ...a.x]) if (l.v < Math.ceil(tplusRowCap(t, l.k) / 2) || l.v > tplusRowCap(t, l.k)) minOk = false;
    for (const l of w.x) { seenW.add(l.k); if (l.k === "hpPct" || l.k === "defPct") wOk = false; }
    for (const l of a.x) { seenA.add(l.k); if (l.k === "atkPct") aOk = false; }
  }
  ok(minOk, "ออปชั่นทุกแถวได้อย่างน้อยครึ่งเพดาน ไม่เกินเพดาน");
  ok(wOk && seenW.has("atkPct"), "อาวุธสุ่มได้ ATK% (ไม่มี HP%/DEF%)", [...seenW]);
  ok(aOk && seenA.has("hpPct") && seenA.has("defPct"), "ชิ้นอื่นสุ่มได้ HP%/DEF% (ไม่มี ATK%)", [...seenA]);
  ok(tplusRowCap(1, "hpPct") === 11 && tplusRowCap(5, "atkPct") === 13 && tplusRowCap(1, "defPct") === 5 && tplusRowCap(5, "defPct") === 6, "เพดาน %: HP/ATK 11→13 · DEF 5→6");
  ok(TPLUS_SET_PK[2].hpPct === 8 && TPLUS_SET_PK[4].atkPct === 30, "ช่อง PK ใช้เซ็ตค่าเดิม 8% / 30%");
}
ok(gearOf({ weapon: "tp_muay_t1_weapon", head_top: "tp_gun_t1_helm" }).hpPct === undefined, "ต่างสายไม่นับเซ็ต");
// สวม: ต้องจุติ + เลเวล + สาย
ok(equipDeniedFor("tp_muay_t1_weapon", 250, "muay", 0) === "REBIRTH" && equipDeniedFor("tp_muay_t1_weapon", 250, "muay", 1) === null, "T1+ ต้องจุติ 1");
ok(equipDeniedFor("tp_muay_t2_weapon", 279, "muay", 2) === "LEVEL" && equipDeniedFor("tp_muay_t2_weapon", 280, "muay", 1) === "REBIRTH", "T2+ Lv280 จุติ 2");
ok(equipDeniedFor("tp_gun_t1_weapon", 250, "muay", 1) === "CLASS" && equipDeniedFor("tp_mage_t1_helm", 250, "shaman", 1) === null, "สายไม่ตรงสวมไม่ได้ (หมอผีใส่ของฤาษีได้)");
// ออปชั่นสุ่ม
let rowsOk = true, capOk = true;
for (let i = 0; i < 300; i++) for (const t of [1, 2, 3, 4, 5]) {
  const r = tplusRoll(tplusId("gun", t, "armor")), [a, b] = ({ 1: [2, 3], 2: [3, 3], 3: [3, 4], 4: [4, 4], 5: [4, 5] } as Record<number, number[]>)[t];
  if (r.x.length < a || r.x.length > b || r.q !== ({ 1: 4, 2: 1, 3: 2, 4: 3, 5: 5 } as Record<number, number>)[t]) rowsOk = false;
  if (r.x.some((l) => l.v < 1 || l.v > tplusRowCap(t, l.k))) capOk = false;
}
ok(rowsOk && capOk, "ออปชั่นสุ่ม: จำนวนแถว/สี/เพดานตามเทียร์");
const rb = sanitizeRoll(rollJson({ ...tplusRoll("tp_muay_t1_helm"), b: 1 }));
ok(rb?.b === 1, "ธงผูกตัวละครเก็บ/อ่านกลับได้");
ok(/^tp_gun_t3_(weapon|helm|armor|cape|boots)$/.test(tplusPick("gun", 3)) && /^tp_muay_t1_/.test(tplusPick(null, 1)), "สุ่มชิ้นตามอาชีพ (ไม่มีอาชีพ = มวย)");
ok(tplusFullSet("shaman", 2).length === 5 && tplusFullSet("shaman", 2).every((i) => i.startsWith("tp_shaman_t2_")), "ชุดครบ 5 ช่อง");
// ทางที่ได้ของ: ห้ามดรอปมอน/ขายร้าน/อัพสี/หลอมหิน (ได้จากสระอโนดาตและโปรเติมเท่านั้น · บทเรียน 2026-11-15)
const TP = new Set(TPLUS_GEAR.map((d) => d.item));
let leak: string[] = [];
for (let L = 1; L <= 400; L += 3) for (const boss of [false, true]) for (const cls of [null, "muay", "gun", "mage", "twinblade", "shaman"]) for (const g of dropGroups(L, boss, cls)) for (const i of g.items) if (TP.has(i)) leak.push(`dropGroups ${L} ${i}`);
for (const mapId of Object.keys(MAPS)) for (const L of [1, 100, 200, 250, 265, 300, 400]) for (const boss of [false, true]) {
  for (const pl of tierDropPlan(mapId, L, boss)) for (const i of pl.items) if (TP.has(i)) leak.push(`tierDropPlan ${mapId} ${i}`);
  for (const i of accDropPlan(mapId, L, boss)?.items ?? []) if (TP.has(i)) leak.push(`accDropPlan ${mapId} ${i}`);
}
for (const i of TP) { if (sellersOf(i).length) leak.push(`shop ${i}`); for (const q of [0, 1, 2, 3, 4, 5]) if (upgradeStone(i, q)) leak.push(`upgradeStone ${i}`); }
ok(leak.length === 0, "T+ ไม่หลุดดรอปมอน/ร้าน/อัพสี", leak.slice(0, 5));
ok(CATALOG.filter((e) => TP.has(e.id)).every((e) => e.excl), "CATALOG ติดธง excl ทุกชิ้น");
ok(planSmelt([1, 2, 3, 4, 5].map(() => ({ item: "tp_muay_t1_helm", q: 4 })) as never).ok === false, "หลอมเป็นหินไม่ได้");
// ---------- ดรอป T+ แมพสวรรค์ (ผู้ใช้ยืนยัน 2026-12-03) ----------
{
  const T = TPLUS_MAP_DROP_PCT;
  ok(Object.keys(T).every((m) => !!MAPS[m]) && !T["sakura-garden"] && !T["lotus-landing"] && Object.values(T).every((t) => !t[5]), "ตารางดรอป: แมพมีจริง · h1/h2 ไม่มี · ไม่มี T5+");
  ok(T["violet-storm"][4] === 0.0001 && T["golden-falls"][4] === 0.0001 && !T["asura-crystal"][4] && T["bamboo-lion"][1] === 0.002 && T["flame-barge"][2] === 0.001, "อัตราตามที่ยืนยัน (ส้ม T4+ 0.0001% เฉพาะ h8–h11)");
  ok(rollTplusMapDrop("nakhon-suwan", "gun", () => 0).length === 0 && rollTplusMapDrop("sakura-garden", "gun", () => 0).length === 0, "แมพอื่นไม่ดรอป T+");
  const all = rollTplusMapDrop("violet-storm", "gun", () => 0);
  ok(all.length === 3 && all.every((i) => isTplus(i) && i.startsWith("tp_gun_t")) && all.map((i) => parseTplus(i)!.tier).sort().join() === "2,3,4", "rng ต่ำสุด = ได้ทุกเทียร์ของแมพ ตามอาชีพผู้ฆ่า", all);
  ok(rollTplusMapDrop("violet-storm", "gun", () => 0.9999999).length === 0, "rng สูง = ไม่ได้");
  // โอกาสจริง: T4+ 0.0001% → ต้อง rng < 0.000001
  ok(rollTplusMapDrop("violet-storm", "mage", () => 0.0000009).some((i) => parseTplus(i)!.tier === 4) && !rollTplusMapDrop("violet-storm", "mage", () => 0.0000011).some((i) => parseTplus(i)!.tier === 4), "T4+ ส้ม = 0.0001% พอดี");
  ok(rollTplusMapDrop("golden-tree", null, () => 0).every((i) => i.startsWith("tp_muay_")), "ยังไม่มีอาชีพ = สายมวย");
}
void MOBS;
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
