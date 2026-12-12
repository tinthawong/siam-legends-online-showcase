// เทสต์ "อุปกรณ์เล่นได้จริง" (ขั้น 1–3 ตามสวิตช์ EQUIP_WEARABLE_ENABLED ใน shared/equipmentConfig.ts)
// รัน 2 รอบ (สวิตช์ปิด = ต้องเท่า golden baseline · สวิตช์เปิดจำลองด้วย esbuild ไม่แก้ไฟล์จริง): node tools/run_test_equip_wearable.mjs
// ไม่ใช้ wrangler/D1/npm run dev
import { existsSync, readFileSync } from "node:fs";
import { DEF_CAP, DEF_K, EQUIP_WEARABLE_ENABLED, MDEF_CAP } from "../shared/equipmentConfig";
import { EQUIP, RAW_STAT_ROWS, SLOTS, STAT_ROWS, buildEquip, gearOf, pctOfRaw, slotsFor, type EquipDef } from "../shared/equipment";
import { STARTER_GEAR_IDS } from "../shared/starterKit";
import { derive, newStats } from "../shared/game";
import { ITEMS } from "../shared/items";
import { enhanceCost, enhancedStat, tierMultOf, tierOf } from "../shared/enhanceConfig";
import { EQUIP_BASE_LIST, EQUIP_LEGACY } from "../shared/equipmentBase";
import LEVELS from "../shared/data/levels.json";
import ENH from "../shared/data/enhance.json";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
const ON = EQUIP_WEARABLE_ENABLED;
console.log(`โหมดสวิตช์: ${ON ? "เปิด" : "ปิด"}`);

const golden = JSON.parse(readFileSync("tools/golden/gear_baseline.json", "utf8")) as {
  equip: Record<string, unknown>; items: Record<string, Record<string, unknown>>; cases: { eq: Record<string, string>; enh: number; level: number; st: string; gear: Record<string, unknown>; derived: Record<string, unknown> }[];
};

group("ขั้น 1 · เคียว = legacy ซ่อน · 3 ชิ้นเดิมใช้ไอคอนใหม่");
ok(ITEMS.sickle?.legacy === true && ITEMS.sickle.unobtainable === true && ITEMS.sickle.price === undefined, "เคียวยังอยู่ใน ITEMS แต่ติด legacy + unobtainable ไม่มีราคา");
ok(!!EQUIP.sickle && slotsFor("sickle").includes("weapon"), "เคียวยังอยู่ใน EQUIP โหลด/สวมได้ (ผู้เล่นเดิมไม่มีแถวผี)");
ok(ITEMS.straw_hat.eqIcon === "helm-t1" && ITEMS.iron_helmet.eqIcon === "helm-t2" && ITEMS.sai_sin.eqIcon === "sacred-cord", "หมวกฟาง/หมวกเหล็ก/สายสิญจน์ ใช้ eqIcon ใหม่");
ok(!ITEMS.straw_hat.icon && !ITEMS.iron_helmet.icon && !ITEMS.sai_sin.icon, "ไม่มี icon เดิม (เลิก keepOldIcon)");
ok(["helm-t1", "helm-t2", "sacred-cord"].every((i) => [48, 96, 144].every((px) => existsSync(`client/public/sprites/items/eq/${i}-${px}.png`))), "ไฟล์ไอคอนใหม่ 3 ชิ้น 48/96/144 มีครบ");
ok(["straw_hat", "iron_helmet", "sai_sin"].every((id) => EQUIP_LEGACY[id] && EQUIP_LEGACY[id].newIcon === ITEMS[id].eqIcon), "eqIcon ตรงกับ newIcon ในข้อมูลฐาน");
// ITEMS legacy มีของหอคอยรุ่นแรก (tower_* · เลิกใช้ ดู shared/items.ts) เพิ่มมาด้วย → นับเฉพาะอุปกรณ์ (kind equip)
ok(Object.keys(ITEMS).filter((id) => ITEMS[id].legacy && ITEMS[id].kind === "equip").sort().join() === "iron_helmet,sai_sin,sickle,straw_hat" && ["straw_hat", "iron_helmet", "sai_sin"].every((id) => ITEMS[id].unobtainable === true), "legacy 4 ชิ้น (เคียว + หมวกฟาง/หมวกเหล็ก/สายสิญจน์ที่เลิกใช้) ทั้งหมด unobtainable");

group("สวิตช์ปิด · ITEMS/EQUIP/tier เท่า golden baseline (ยกเว้นส่วนตัดทิ้งที่สั่ง)");
if (!ON) {
  ok(J(EQUIP) === J(golden.equip), "EQUIP เท่า baseline ทุกฟิลด์ (มี 4 ชิ้น)");
  const ordered = new Set(["sickle", "straw_hat", "iron_helmet", "sai_sin"]);
  const diff: string[] = [];
  for (const [id, g] of Object.entries(golden.items)) {
    if (ordered.has(id)) continue;
    const d = ITEMS[id], now = { ...d, slots: slotsFor(id), tier: tierOf(id), tierMult: tierMultOf(id), cost0: enhanceCost(id, 0), cost9: enhanceCost(id, 9) };
    if (J(now) !== J(g)) diff.push(id);
  }
  ok(diff.length === 0, "ITEMS ทุก id (ยกเว้น 3 ชิ้นที่สั่งเปลี่ยน) เท่า baseline รวม slots/tier/ราคาตีบวก", diff.slice(0, 5));
  ok(Object.keys(ITEMS).length === Object.keys(golden.items).length, "จำนวน id ใน ITEMS เท่าเดิม ไม่มีเพิ่ม/ลด", Object.keys(ITEMS).length);
  for (const id of ["sickle", "straw_hat", "iron_helmet"]) {
    const g = golden.items[id], n = ITEMS[id];
    ok(J(g.slots) === J(slotsFor(id)) && g.tier === tierOf(id) && g.cost0 === enhanceCost(id, 0) && g.cost9 === enhanceCost(id, 9), `${id}: ช่อง/tier/ราคาตีบวก เท่าเดิม`);
    ok(g.name === n.name && g.kind === n.kind, `${id}: ชื่อ/ชนิด เท่าเดิม`);
  }
}

const slotKeys = SLOTS.map((s) => s.key);
const NEWKEYS = ["matk", "maxHp", "maxSp", "flee"];
group("สวิตช์ปิด · gearOf / derive เท่า golden baseline ทั้ง 256 เคส");
if (!ON) {
  let bad = 0, firstBad = "";
  const statsB = { ...newStats(), str: 40, agi: 25, vit: 60, int: 30, dex: 35, luk: 20 };
  for (const c of golden.cases) {
    const lv: Record<string, number> = {}; for (const s of Object.keys(c.eq)) lv[s] = c.enh;
    const g = gearOf(c.eq as never, lv), d = derive(c.level, c.st === "A" ? newStats() : statsB, g);
    const gOld: Record<string, unknown> = { ...g }; for (const k of NEWKEYS) delete gOld[k];
    const same = J(gOld) === J(c.gear) && J(d) === J(c.derived) && NEWKEYS.every((k) => (g as unknown as Record<string, number>)[k] === 0);
    if (!same) { bad++; if (!firstBad) firstBad = J(c.eq) + " enh" + c.enh + " Lv" + c.level; }
  }
  ok(golden.cases.length === 256, "golden มี 256 เคส", golden.cases.length);
  ok(bad === 0, "ทุกเคส: ค่าอุปกรณ์และ derive (ทุกฟิลด์) เท่าเดิมเป๊ะ และฟิลด์ใหม่ = 0", firstBad);
}
group("ข้อมูลฐาน 127 ชิ้น (119 จาก CSV + อาวุธ T9 8)");
ok(EQUIP_BASE_LIST.length === 379, "ลิสต์ฐาน 379 ชิ้น (T21–T26 อีก 96 · 127 + T11–T20 หมวก/เกราะ/อาวุธ 100 + ผ้าคลุม/รองเท้า T11–T20 20 + เครื่องประดับ T12–T20 36)", EQUIP_BASE_LIST.length);
ok(slotKeys.length === 8, "ช่องสวม 8 ช่อง (หัวกลาง/หัวล่างเอาออก 2026-10-19)");

// ---------- ขั้น 2 ----------
/** CSV 3 ไฟล์ของชุดส่งต่อ v2 (อ่านเอง ไม่พึ่ง equipment_base.json) */
function readCsv(f: string): Record<string, string>[] {
  const t = readFileSync(`art/_incoming/equipment/handoff_v2/${f}`, "utf8").replace(/^﻿/, "");
  const rows: string[][] = [];
  let cur: string[] = [], cell = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { cur.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; cur.push(cell); cell = ""; if (cur.some((x) => x)) rows.push(cur); cur = []; }
    else cell += c;
  }
  if (cell || cur.length) { cur.push(cell); rows.push(cur); }
  const head = rows[0];
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}
const col = (r: Record<string, string>, prefix: string) => Object.entries(r).find(([k]) => k.startsWith(prefix))?.[1]?.trim() ?? "";
const csvById = new Map<string, Record<string, string>>();
for (const f of ["equipment_items_proposal.csv", "equipment_items_cloak_shoes.csv", "equipment_items_t4_t10.csv"]) for (const r of readCsv(f)) csvById.set(col(r, "item_id"), r);   // ไฟล์หลังชนะ (t4_t10 แทน cloak_shoes ที่ซ้ำ ตาม README)
/** แยกตัวเลขจากข้อความค่าสถานะใน CSV (เขียนแยกจาก tools/import_equipment_base.py ตั้งใจ) */
function parseNote(text: string): Record<string, number> {
  let t = text;
  const o: Record<string, number> = {};
  let m = t.match(/DEF\/MDEF\s+(\d+)\/(\d+)/);
  if (m) { o.def = +m[1]; o.mdef = +m[2]; t = t.replace(m[0], " "); }
  for (const [key, f] of [["MATK", "matk"], ["ATK", "atk"], ["MAX HP", "maxHp"], ["MAX SP", "maxSp"], ["FLEE", "flee"], ["DEF", "def"]] as const) {
    m = t.match(new RegExp(`(?<![A-Z])${key}\\s*\\+?(\\d+)`));
    if (m) { o[f] = +m[1]; t = t.replace(m[0], " "); }
  }
  return o;
}

group("ขั้น 2 · ตารางค่าอุปกรณ์ฐาน = CSV (ATK อาวุธ = สูตรชีต)");
const HI = ["amulet_hi", "beads_hi", "bracelet_hi", "naga_ring_hi"];
const W9 = ["muay_knuckle", "muay_wrap", "gun_pistol", "gun_rifle", "mage_scripture", "mage_staff", "twinblade_twindagger", "twinblade_twinsword"].map((f) => `wpn_${f}_t9`);
{
  const rows = Object.entries(STAT_ROWS);
  ok(Object.keys(RAW_STAT_ROWS).length === 381, "equipment_stats มี 381 ชิ้น (T21–T26 อีก 96 · 283 ใหม่รวมเครื่องประดับเกรดสูง 4 และอาวุธ T9 8 + หมวกเดิม 2)", Object.keys(RAW_STAT_ROWS).length);
  // STAT_ROWS (ที่เกมใช้) = 381 + อาวุธบอสโลก wbw_* 24 (wbwRows) + ดรอปบอส boss_* 8 (BOSS_DROP_ROWS) + ชุดมือใหม่ t0_* (STARTER_ROWS) ที่เพิ่มทีหลัง
  const extraIds = rows.map(([id]) => id).filter((id) => !RAW_STAT_ROWS[id]);
  ok(extraIds.every((id) => /^(wbw_|boss_|amulet_pr_|chalawan_)/.test(id) || STARTER_GEAR_IDS.has(id)) && extraIds.filter((id) => id.startsWith("wbw_")).length === 24 && extraIds.filter((id) => id.startsWith("boss_")).length === 8, "STAT_ROWS = ตารางต้นทาง + wbw 24 + boss 8 + ชุดมือใหม่ เท่านั้น", [rows.length, extraIds.length]);
  // เครื่องประดับเกรดสูง 4 ชิ้น: คำนวณตามกฎ (งบ 30 แต้ม = 1.5 × naga_ring Lv20 × DEF เกราะ Lv90 ÷ Lv20) ผ่าน tools/gen_equipment_stats.py
  const hv = (id: string) => STAT_ROWS[id] as typeof STAT_ROWS[string];
  ok(HI.every((id) => !!STAT_ROWS[id] && hv(id).level === (["amulet_hi", "beads_hi"].includes(id) ? 15 : 30) && hv(id).tier === (["amulet_hi", "beads_hi"].includes(id) ? "T1" : "T2") && hv(id).slot === "accessory" && hv(id).cls === "all" && RAW_STAT_ROWS[id].level === 90), "เครื่องประดับเกรดสูง 4 ชิ้นมีค่าในตาราง (เทียร์ใหม่: สร้อย/ลูกประคำ T1 Lv15 · กำไล/แหวนนาค T2 Lv30 · ตารางต้นทาง Lv90 · ช่องเครื่องประดับ ทุกสาย)", HI.map((id) => [hv(id).tier, hv(id).level]));
  const ratio = RAW_STAT_ROWS.armor_t10.def! / RAW_STAT_ROWS.armor_t3.def!, budget = 1.5 * RAW_STAT_ROWS.naga_ring.atk! * ratio;
  ok(ratio === 10 && budget === 30, "งบรวมต่อชิ้น = 1.5 × 2 (naga_ring Lv20) × 10 (DEF เกราะ T10 ÷ T3 ในตารางต้นทาง) = 30 แต้ม", [ratio, budget]);
  ok(hv("amulet_hi").maxHp === budget * 0.6 * 10 && hv("amulet_hi").def === budget * 0.4 && !hv("amulet_hi").bonus, "amulet_hi = HP/DEF (HP 180, DEF 12)", hv("amulet_hi"));
  ok(hv("beads_hi").bonus?.int === budget * 0.6 && hv("beads_hi").mdef === budget * 0.4 * 2, "beads_hi = INT/MDEF (INT +18, MDEF 24)", hv("beads_hi"));
  ok(hv("bracelet_hi").atk === budget * 0.6 && hv("bracelet_hi").bonus?.dex === budget * 0.4, "bracelet_hi = ATK/HIT (ATK +18, DEX +12 → HIT +12)", hv("bracelet_hi"));
  // ตารางต้นทาง naga_ring_hi = LUK 30 ตามงบ · ตารางที่เกมใช้: แหวนทุกวง = MATK เท่า ATK กำไลคู่ + LUK เท่า DEX กำไลคู่ (ringMatkRows · ผู้ใช้สั่ง 2026-10-19)
  ok(RAW_STAT_ROWS.naga_ring_hi.bonus?.luk === budget && hv("naga_ring_hi").bonus?.luk === hv("bracelet_hi").bonus?.dex && hv("naga_ring_hi").matk === hv("bracelet_hi").atk && Object.keys(hv("naga_ring_hi")).filter((k) => !["slot", "level", "cls", "bonus", "tier", "rollTier", "matk"].includes(k)).length === 0, "naga_ring_hi = LUK/CRI (ต้นทาง LUK +30) · ที่เกมใช้ = MATK/LUK คู่กำไลเกรดสูง (ringMatkRows) · มีแค่เทียร์ใหม่เพิ่ม", hv("naga_ring_hi"));
  // ไม่แรงกว่าชุด T10 เต็มชุด: ทั้ง 4 ชิ้นรวมกัน (ต่อค่าแต่ละชนิด) ต่ำกว่าค่าเดียวกันของเกราะ/อาวุธ T10
  const sumHi = (k: "def" | "mdef" | "maxHp" | "atk") => HI.reduce((a, id) => a + (hv(id)[k] ?? 0), 0);
  const setT10 = (k: "def" | "mdef") => ["armor_t10", "helm_t10", "cloak_t10", "shoes_t10"].reduce((a, id) => a + (STAT_ROWS[id][k] ?? 0), 0);
  ok(sumHi("def") < setT10("def") * 0.1 && sumHi("mdef") < setT10("mdef") * 0.2 && sumHi("atk") < STAT_ROWS.wpn_muay_knuckle_t10.atk! * 0.1, "เครื่องประดับเกรดสูงทั้ง 4 ชิ้นรวมกัน ไม่แรงกว่าชุด T10 เต็มชุด (DEF <10% MDEF <20% ATK <10%)", [sumHi("def"), setT10("def"), sumHi("mdef"), setT10("mdef")]);
  ok(EQUIP_BASE_LIST.every((e) => !!STAT_ROWS[e.id]), "ไอเทมฐานทั้ง 127 ชิ้นมีค่าในตาราง");
  const bad: string[] = [], badAtk: string[] = [], badRef: string[] = [];
  const LEVEL_OVERRIDE: Record<string, number> = { prayer_beads: 15, silver_bracelet: 15 };   // สเปกผู้ใช้ 2026-10-20: กำไลเงิน/ประคำไม้ Lv15 (CSV เดิม 8/12)
  for (const [id, live] of rows) {
    if (STARTER_GEAR_IDS.has(id)) continue;   // ชุดมือใหม่ T0 (shared/starterKit.ts) ไม่มีใน CSV
    if (/^(wbw_|boss_)/.test(id)) continue;   // อาวุธบอสโลก/ดรอปบอส (wbwRows · BOSS_DROP_ROWS) ไม่มีใน CSV
    const r = RAW_STAT_ROWS[id] ?? live;   // เทียร์ใหม่ (gearTiers.ts) เปลี่ยนเลเวล/ค่าในตารางที่เกมใช้ → เทียบ CSV กับตารางต้นทาง (equipment_stats.json)
    if (id === "straw_hat" || id === "iron_helmet" || HI.includes(id)) continue;   // หมวกเดิมและเครื่องประดับเกรดสูง: ค่ากำหนดเอง/คำนวณตามกฎ (ตรวจแยก)   // หมวกเดิม: ผู้ใช้กำหนดค่าเอง (ตรวจแยก)
    if (W9.includes(id) || /_t(1[1-9]|2[0-6])$/.test(id)) continue;
    if (id.startsWith("amulet_pr_") || id.startsWith("chalawan_")) continue;   // พระเครื่องปู่ร้อยพระ (shared/puroiAmulets.ts · ไม่มีใน CSV)   // T11–T20 ไม่มีใน CSV (tools/add_gear_t11_20.py)
    if (false) continue;   // อาวุธ T9 ไม่มีใน CSV (ผู้ใช้เพิ่มเอง · tools/add_weapon_t9.py) → ตรวจแยกด้านล่าง
    const c = csvById.get(id);
    if (!c) { bad.push(id + ":ไม่มีใน CSV"); continue; }
    const n = parseNote(col(c, "ค่าสถานะฐาน"));
    const slotRaw = col(c, "ช่องสวม");
    const slotCsv = slotRaw.startsWith("acc") ? "accessory" : slotRaw === "head" ? "head_top" : slotRaw === "body" ? "armor" : slotRaw;
    const clsCsv = col(c, "สายอาชีพ") === "ทุกสาย" ? "all" : col(c, "สายอาชีพ");
    const lvCsv = LEVEL_OVERRIDE[id] ?? +col(c, "เลเวลที่ใส่ได้");
    if (r.level !== lvCsv || r.slot !== slotCsv || r.cls !== clsCsv) bad.push(`${id}:meta`);
    for (const k of ["def", "mdef", "matk", "maxHp", "maxSp", "flee"] as const) if ((r[k] ?? 0) !== (n[k] ?? 0)) bad.push(`${id}:${k}`);
    if (r.slot === "weapon") {
      const exp = Math.floor((LEVELS.playerAtk[r.level - 1] / (1 + 0.02 * r.level)) * 0.02 * r.level + 0.5);
      if (n.atk !== undefined && r.atk !== exp) badAtk.push(`${id}:${r.atk}≠${exp}`);
      if ((r.csvAtk ?? 0) !== (n.atk ?? 0)) badRef.push(id);
    } else if ((r.atk ?? 0) !== (n.atk ?? 0)) bad.push(`${id}:atk`);
  }
  ok(bad.length === 0, "ช่อง/เลเวล/สาย/DEF/MDEF/MATK/HP/SP/FLEE/ATK เครื่องประดับ ตรง CSV ทุกแถว", bad.slice(0, 5));
  ok(badAtk.length === 0, "ATK อาวุธทุกชิ้น = สูตรชีต (ATK สายตี × 0.02 × เลเวลของ)", badAtk.slice(0, 5));
  ok(badRef.length === 0, "csvAtk เก็บค่าในตาราง CSV ตรงทุกอาวุธ", badRef.slice(0, 5));
  const atkOf = (id: string) => RAW_STAT_ROWS[id].atk;
  ok([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => atkOf(`wpn_muay_knuckle_t${t}`)).join() === "3,13,29,55,90,137,196,267,353,498", "ตารางต้นทาง: ATK อาวุธ T1..T10 เดิม = 3,13,29,55,90,137,196,267,353,498 (T9 = 353 ตามสูตรชีตที่ Lv.90 อยู่ระหว่าง T8 กับ T10)");
  const liveAtk = [1, 4, 7, 10, 13, 16, 19, 22, 25, 26].map((t) => STAT_ROWS[`wpn_muay_knuckle_t${t}`].atk!);
  ok([1, 2, 3].every((t) => STAT_ROWS[`wpn_muay_knuckle_t${t}`].atk === liveAtk[0]) && liveAtk.every((v, i) => i === 0 || v > liveAtk[i - 1]), "เทียร์ใหม่: ATK อาวุธเท่ากันในเทียร์เดียวกัน (T1–T3 เดิม = T1) · เพิ่มขึ้นทุกเทียร์ใหม่ T1→T10", liveAtk);
  {
  // อาวุธ T9 (เพิ่มเอง ไม่มีใน CSV): 8 แบบ ครบทุกสาย · Lv.90 · ค่าอยู่ระหว่าง T8 กับ T10 ของสายเดียวกัน (ATK/MATK) · csvAtk ร่าง = 390
  const w9 = W9.map((id) => RAW_STAT_ROWS[id]);   // ตารางต้นทาง (T9 เดิม)
  ok(w9.every((r) => !!r && r.slot === "weapon" && r.level === 90 && r.tier === "T9"), "อาวุธ T9 ครบ 8 แบบ Lv.90 ช่องอาวุธ", W9.filter((id) => !STAT_ROWS[id]));
  ok(["muay", "gun", "mage", "twinblade"].every((c) => w9.filter((r) => r.cls === c).length === 2), "อาวุธ T9 สายละ 2 แบบ (มวย/ปืน/เวท/ดาบคู่)");
  const between = W9.every((id) => { const a = RAW_STAT_ROWS[id.replace("_t9", "_t8")], b = RAW_STAT_ROWS[id.replace("_t9", "_t10")], r = RAW_STAT_ROWS[id], k = r.cls === "mage" ? "matk" : "atk"; return (a[k] ?? 0) < (r[k] ?? 0) && (r[k] ?? 0) < (b[k] ?? 0); });
  ok(between, "ค่า ATK/MATK ของ T9 อยู่ระหว่าง T8 กับ T10 ทุกแบบ");
  ok(w9.filter((r) => r.cls !== "mage").every((r) => r.atk === Math.floor((LEVELS.playerAtk[89] / (1 + 0.02 * 90)) * 0.02 * 90 + 0.5) && r.csvAtk === 390), "ATK T9 = สูตรชีต Lv.90 และ csvAtk = 390 (สายไม่ใช่เวท)");
}
  ok(RAW_STAT_ROWS.straw_hat.level === 1 && RAW_STAT_ROWS.straw_hat.def === 2 && RAW_STAT_ROWS.straw_hat.mdef === 1 && RAW_STAT_ROWS.iron_helmet.level === 10 && RAW_STAT_ROWS.iron_helmet.def === 5 && RAW_STAT_ROWS.iron_helmet.mdef === 2, "หมวกเดิม (ตารางต้นทาง): helm_t1 = 2/1 Lv1 · helm_t2 = 5/2 Lv10 (ผู้ใช้กำหนด)");
  ok(["straw_hat", "iron_helmet"].every((id) => STAT_ROWS[id].tier === "T1" && STAT_ROWS[id].level === 10 && STAT_ROWS[id].def === STAT_ROWS.helm_t3.def && STAT_ROWS[id].mdef === STAT_ROWS.helm_t3.mdef) && STAT_ROWS.straw_hat.set === 1 && STAT_ROWS.iron_helmet.set === 2, "เทียร์ใหม่: หมวกฟาง/หมวกเหล็ก = T1 Lv10 ค่าเท่าหมวก T3 เดิม (เทียร์เดียวกัน) · เซ็ตยังเป็นชุด 1/2 เดิม", [STAT_ROWS.straw_hat, STAT_ROWS.iron_helmet]);
}

group("ขั้น 2 · buildEquip (จำลองสวิตช์ปิด/เปิดทั้งสองแบบ)");
const T0 = buildEquip(false, STAT_ROWS), T1 = buildEquip(true, STAT_ROWS);
ok(Object.keys(T0).length === 4 && J(T0) === J(golden.equip), "buildEquip(false) = 4 ชิ้นเดิม เท่า golden");
ok(Object.keys(T1).length === Object.keys(STAT_ROWS).length + 2, "buildEquip(true) = STAT_ROWS ทุก id + เคียว + สายสิญจน์ (เดิม 381 + 2 · ตอนนี้ STAT_ROWS มี wbw/boss/ชุดมือใหม่เพิ่ม)", Object.keys(T1).length);
ok(J(T1.sickle) === J(T0.sickle) && J(T1.sai_sin) === J(T0.sai_sin), "เคียวและสายสิญจน์ไม่ถูกเปลี่ยน");
ok(T1.straw_hat.defPct === 0 && T1.straw_hat.def === T1.helm_t3.def && T1.straw_hat.level === 10 && T1.iron_helmet.defPct === 0 && T1.iron_helmet.def === T1.helm_t3.def && T1.iron_helmet.level === 10, "หมวกฟาง/หมวกเหล็ก ถูกแทนด้วยค่าใหม่ (เทียร์ใหม่ T1 Lv10 · ไม่ใช้ defPct เดิมซ้ำ)");
ok(Object.keys(T1).every((id) => slotsFor(id, T1).length > 0), "ทุก id ในตารางเปิดสวิตช์ได้ช่องสวม (slotsFor ไม่ว่าง)");
ok(slotsFor("wpn_muay_wrap_t1", T1).join() === "weapon" && slotsFor("takrut", T1).join() === "acc1,acc2" && slotsFor("cloak_t1", T1).join() === "garment" && slotsFor("shoes_t1", T1).join() === "shoes" && slotsFor("helm_t3", T1).join() === "head_top", "ช่องสวมถูก: อาวุธ/เครื่องประดับ(2 ช่อง)/ผ้าคลุม/รองเท้า/หมวก");
ok(HI.every((id) => !!T1[id] && slotsFor(id, T1).join() === "acc1,acc2" && T1[id].level === (["amulet_hi", "beads_hi"].includes(id) ? 15 : 30)), "เกรดสูง 4 ชิ้น สวมได้ที่ acc1/acc2 เมื่อเปิดสวิตช์ (สร้อย/ลูกประคำ Lv15 · กำไล/แหวนนาค Lv30)");
ok(EQUIP_BASE_LIST.filter((e) => !T1[e.id]).length === 0, "ฐาน 127 ชิ้นสวมได้ครบเมื่อเปิดสวิตช์");
ok(J(EQUIP) === J(ON ? T1 : T0), "EQUIP จริงตามสวิตช์");

group("ขั้น 2 · สูตร DEF/MDEF → % (CAP 40/30, K 100)");
{
  const set = (t: number) => ({ armor: `armor_t${t}`, head_top: t === 1 ? "straw_hat" : t === 2 ? "iron_helmet" : `helm_t${t}`, garment: `cloak_t${t}`, shoes: `shoes_t${t}` });
  const FIRST_SET = [1, 4, 7, 10, 13, 16, 19, 22, 25, 26];   // ชุดเดิมชุดแรกของเทียร์ใหม่ T1..T10
  const dp: number[] = [], mp: number[] = [];
  for (const t of FIRST_SET) { const g = gearOf(set(t) as never, {}, T1); dp.push(g.defPct); mp.push(g.mdefPct); }
  const same = (t: number) => J(gearOf(set(t) as never, {}, T1));
  ok([[1, 2, 3], [4, 5, 6], [22, 23, 24]].every((g) => g.every((t) => same(t) === same(g[0]))), "ชุดเดิมในเทียร์ใหม่เดียวกัน (T1–T3 / T4–T6 / T22–T24 เดิม) ได้ DEF/MDEF เท่ากันทุกชุด");
  ok(dp[0] === 7.5 && dp[1] === 15 && dp[2] === 22.8 && dp[3] === 28.2 && dp[9] === 36.2, "DEF% ชุดเต็มเทียร์ใหม่ T1,T2,T3,T4,T10 = 7.5, 15, 22.8, 28.2, 36.2 (T10 = T8 ×1.25 · TOP_TIER_MULT ผู้ใช้สั่ง 2026-10-23 · เดิม 36.6)", dp);
  ok(mp[0] === 3.2 && mp[9] === 24.9, "MDEF% ชุดเต็มเทียร์ใหม่ T1 = 3.2 , T10 = 24.9 (T10 = T8 ×1.25 · 2026-10-23)", mp);
  ok(dp.every((v, i) => i === 0 || v > dp[i - 1]) && mp.every((v, i) => i === 0 || v > mp[i - 1]), "% เพิ่มขึ้นทุกเทียร์ใหม่ (T1<T2<…<T10) ทั้ง DEF และ MDEF");
  ok(dp.every((v) => v < DEF_CAP) && mp.every((v) => v < MDEF_CAP), "ไม่ถึงเพดาน (DEF < 40, MDEF < 30) ทุก tier");
  ok(pctOfRaw(10, DEF_CAP) === 3.6 && pctOfRaw(0, DEF_CAP) === 0 && pctOfRaw(-5, DEF_CAP) === 0 && pctOfRaw(1e9, DEF_CAP) <= DEF_CAP && DEF_K === 100, "pctOfRaw: S=10 → 3.6 · S≤0 → 0 · S ใหญ่ ๆ ไม่เกินเพดาน");
  // ชิ้นเดิมที่เก็บเป็น % บวกหลังคำนวณ แล้วจำกัดรวม (ใช้ตารางจำลอง)
  const fake: Record<string, EquipDef> = { ...T1, legacy_cap: { item: "legacy_cap", slot: "head_mid", level: 1, atk: 0, defPct: 30, mdefPct: 25, bonus: T1.sickle.bonus } };
  const capped = gearOf({ head_mid: "legacy_cap", armor: "armor_t10", head_top: "helm_t10" } as never, {}, fake);
  ok(capped.defPct === DEF_CAP && capped.mdefPct === MDEF_CAP, "ชิ้นเดิมแบบ % (30%) + ค่าดิบ: รวมแล้วจำกัดที่เพดาน 40 / 30", [capped.defPct, capped.mdefPct]);
  const sai = gearOf({ acc1: "sai_sin", armor: "armor_t1" } as never, {}, T1);
  ok(sai.mdefPct === 2.4 && sai.defPct === 3.6, "สายสิญจน์ (mdef 1% แบบเดิม) บวกหลังคำนวณ: MDEF 1+1.4 = 2.4 · DEF จากเกราะ T1 (เทียร์ใหม่ S=10) = 3.6", [sai.defPct, sai.mdefPct]);
  ok(J(gearOf({ acc1: "sai_sin" } as never, {}, T1)) === J(gearOf({ acc1: "sai_sin" } as never, {}, T0)), "สายสิญจน์ใส่เดี่ยว ค่าเท่าสวิตช์ปิด");
}

group("ขั้น 2 · ค่าอื่น (ATK/MATK/MaxHP/MaxSP/FLEE) เข้า gearOf และ derive");
{
  const st = newStats();
  const d0 = derive(20, st, gearOf({}, {}, T1));
  const w = gearOf({ weapon: "wpn_muay_knuckle_t5" } as never, {}, T1);
  ok(w.atk === 21 && derive(20, st, w).atk === d0.atk + 21, "อาวุธ ATK เข้า derive (สนับมือ T5 เดิม = เทียร์ใหม่ T2 = +21)", w.atk);
  const hp = gearOf({ acc1: "buddha_amulet" } as never, {}, T1), sp = gearOf({ acc1: "prayer_beads" } as never, {}, T1), fl = gearOf({ acc1: "takrut", shoes: "shoes_t3" } as never, {}, T1);
  ok(hp.maxHp === 20 && derive(20, st, hp).maxHp === d0.maxHp + 20, "พระเครื่อง MaxHP +20 เข้า derive");
  ok(sp.maxSp === 10 && derive(20, st, sp).maxSp === d0.maxSp + 10, "ลูกประคำ MaxSP +10 เข้า derive");
  ok(fl.flee === 5 && derive(20, st, fl).flee === d0.flee + 5, "ตะกรุด FLEE +3 + รองเท้า T3 เดิม (เทียร์ใหม่ T1) FLEE +2 เข้า derive", fl.flee);
  const mg = gearOf({ weapon: "wpn_mage_staff_t1" } as never, {}, T1);
  ok(mg.matk === 10 && mg.atk === 0 && derive(20, st, mg).matkMax === d0.matkMax + 10 && derive(20, st, mg).matkMin === d0.matkMin + 10, "อาวุธเวท MATK +10 เข้า matkMin/Max (ยังไม่มีผลในการต่อสู้)");
  ok(gearOf({ acc1: "naga_ring" } as never, {}, T1).matk === 2 && gearOf({ acc1: "naga_ring" } as never, {}, T1).atk === 0, "แหวนนาคา MATK +2 (แหวนทุกวง = MATK ฐาน · 2026-10-19)");
  const sets = [{ armor: "armor_t5" }, { head_top: "helm_t4", garment: "cloak_t4", shoes: "shoes_t4" }, { acc1: "takrut", acc2: "buddha_amulet" }];
  ok(sets.every((e) => J(derive(40, st, gearOf(e as never, {}, T0))) !== J(derive(40, st, gearOf(e as never, {}, T1)))), "ตารางเปิดสวิตช์ให้ค่าต่างจากปิดจริง (ไม่ใช่ no-op)");
  ok(sets.every((e) => J(derive(40, st, gearOf(e as never, {}, T0))) === J(derive(40, st, gearOf({}, {}, T0)))), "ตารางปิดสวิตช์: ชิ้นใหม่ไม่มีผลเลย");
}

group("ขั้น 2 · ตีบวก (ใช้ค่าดิบ DEF) + tier T6–T10");
{
  const base = gearOf({ armor: "armor_t3" } as never, {}, T1), plus5 = gearOf({ armor: "armor_t3" } as never, { armor: 5 }, T1);
  const d3 = T1.armor_t3.def!;   // เทียร์ใหม่ T1 = DEF 10
  ok(d3 === 10 && base.defPct === pctOfRaw(d3, DEF_CAP) && plus5.defPct === pctOfRaw(enhancedStat(d3, "armor", 5), DEF_CAP) && plus5.defPct > base.defPct, "ตีบวก +5 เพิ่ม DEF ดิบก่อนแปลงเป็น % (เกราะ T3 เดิม = เทียร์ใหม่ T1 DEF 10)", [base.defPct, plus5.defPct]);
  const sh = gearOf({ shoes: "shoes_t4" } as never, { shoes: 5 }, T1);
  ok(sh.defPct === pctOfRaw(enhancedStat(8, "armor", 5), DEF_CAP) && sh.flee === 4, "รองเท้า: DEF ตีบวกได้ FLEE ไม่เพิ่มตามระดับ (รองเท้า T4 เดิม = เทียร์ใหม่ T2 DEF 8 FLEE 4)", [sh.defPct, sh.flee]);
  ok(gearOf({ acc1: "takrut" } as never, { acc1: 0 }, T1).flee === 3 && gearOf({ acc1: "takrut" } as never, { acc1: 9 }, T1).flee === Math.round(3 * 1.45), "เครื่องประดับตีบวก: ค่าของชิ้น +5% ต่อระดับ (ผู้ใช้สั่ง 2026-10-18 · +9 = ×1.45)");
  const tm = ENH.tierMult as Record<string, number>;
  ok(["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10"].every((t, i) => tm[t] === Math.round(1.5 ** i * 100) / 100), "tierMult T1..T10 = 1.5^(n−1) (1, 1.5, 2.25, …, 38.44)", tm);
  ok(tierOf("straw_hat") === "T1" && tierOf("iron_helmet") === "T1" && tierOf("sickle") === "T1", "itemTier ของเดิมผ่านเทียร์ใหม่: หมวกฟาง T1 · หมวกเหล็ก T2 เดิม → T1 · เคียว T1");
  if (ON) {
    const all = Object.entries(STAT_ROWS).filter(([id, r]) => r.tier && !STARTER_GEAR_IDS.has(id) && !HI.includes(id) && !id.startsWith("amulet_pr_") && !id.startsWith("chalawan_"));   // พระเครื่องปู่ร้อยพระ · ชุดเกล็ดเพชรชาละวัน: ป้าย T ของตัวเอง (ไม่อยู่ในตารางตีบวก)   // T0 ผูกไอดีตีบวกไม่ได้ · เกรดสูงเป็นเครื่องประดับ (ไม่มีเกรดตีบวก = ค่าเริ่มต้น)
    ok(all.every(([id, r]) => tierOf(id) === r.tier), "เปิดสวิตช์: tierOf ทุกชิ้นตรงเทียร์ใหม่ T1–T10 (รวมหมวกฟาง/หมวกเหล็ก = T1)", all.filter(([id, r]) => tierOf(id) !== r.tier).slice(0, 3));
    ok(tierMultOf("armor_t10") === 3.38 && tierMultOf("wpn_muay_knuckle_t7") === 2.25 && tierMultOf("armor_t26") === 38.44 && enhanceCost("armor_t6", 0) === 2500 && enhanceCost("armor_t26", 0) === 2500, "tierMult ตามเทียร์ใหม่ของชิ้น · ราคาตีบวกไม่คูณเทียร์แล้ว (ผู้ใช้สั่ง 2026-10-20)");
    ok(tierOf("takrut") === "T1", "เครื่องประดับไม่มีเกรด = ค่าเริ่มต้น T1 (ตีบวกไม่ได้)");
  } else {
    ok(tierOf("armor_t6") === "T1" && tierOf("armor_t10") === "T1", "สวิตช์ปิด: ชิ้นฐานยังได้ tier ค่าเริ่มต้น เท่า baseline");
  }
  // ตารางตีบวกที่ตกลงไว้ (docs/enhance/enhance_table_v2.csv) ตรง enhance.json
  const csv = readFileSync("docs/enhance/enhance_table_v2.csv", "utf8").replace(/^﻿/, "").trim().split(/\r?\n/).slice(1).map((l) => l.split(","));
  const c2 = (i: number) => csv.map((r) => Number(r[i]));
  ok(J(c2(2)) === J(ENH.rate), "enhance.json: อัตราสำเร็จ ตรง enhance_table_v2.csv (ราคา/วัสดุเปลี่ยนตามผู้ใช้สั่ง 2026-10-20 · ตรวจใน test_enhance)");
  ok(J([0, ...c2(7)]) === J(ENH.bonusWeapon) && J([0, ...c2(8)]) === J(ENH.bonusArmor), "enhance.json: โบนัสอาวุธ/เกราะสะสม ตรง enhance_table_v2.csv");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
