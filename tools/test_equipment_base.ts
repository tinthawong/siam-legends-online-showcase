// เทสต์หน่วย: ไอเทมอุปกรณ์ฐาน (equipment_base.json) · รัน: node tools/run_test_equipment_base.mjs
import { existsSync, readFileSync } from "node:fs";
import { EQUIP_BASE_LIST, EQUIP_LEGACY, EMPTY_SLOT_ICONS } from "../shared/equipmentBase";
import { ITEMS } from "../shared/items";
import { EQUIP, gearOf, NO_GEAR, parseEquip } from "../shared/equipment";
import DROPS from "../shared/data/drops.json";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const OLD = ["straw_hat", "sickle", "iron_helmet", "sai_sin"];

group("ลงทะเบียนครบ ไม่ซ้ำ");
const ids = EQUIP_BASE_LIST.map((e) => e.id);
ok(ids.length === 379, "ไอเทมใหม่ 379 ชิ้น (T21–T26 อีก 96 · T11–T20 อีก 156 = หมวก/เกราะ/อาวุธ 100 + ผ้าคลุม/รองเท้า T11–T20 20 + เครื่องประดับ T12–T20 36) (CSV 122 แถว − ของเดิม 3 = 119 + อาวุธ T9 ที่เพิ่มเอง 8 · tools/add_weapon_t9.py)", ids.length);
ok(new Set(ids).size === ids.length, "id ไม่ซ้ำ");
ok(ids.every((id) => !OLD.includes(id)), "ไม่ลงทะเบียนของเดิมซ้ำ");
ok(ids.every((id) => !!ITEMS[id] && ITEMS[id].kind === "equip"), "ทุกชิ้นอยู่ใน ITEMS (kind equip)");
ok(ids.every((id) => ITEMS[id].unobtainable === true && ITEMS[id].price === undefined), "ทุกชิ้นติดธง unobtainable และไม่มี price");
ok(ids.every((id) => !EQUIP[id]), "ไม่อยู่ใน EQUIP (ไม่นับเข้า gearOf / server สวมไม่ได้)");
ok(EQUIP_BASE_LIST.every((e) => ["head_top", "armor", "weapon", "garment", "shoes", "accessory"].includes(e.slot)), "ช่องสวมเป็นชื่อช่องของเกม");
ok(EQUIP_BASE_LIST.every((e) => ["all", "muay", "gun", "twinblade", "mage"].includes(e.classes) && e.level >= 1), "สายอาชีพ/เลเวลถูกรูปแบบ");

group("ไอคอนมีไฟล์ครบ");
const miss: string[] = [];
const need = new Set([...EQUIP_BASE_LIST.map((e) => e.icon), ...Object.values(EQUIP_LEGACY).map((v) => v.newIcon), ...EMPTY_SLOT_ICONS]);
for (const i of need) for (const px of [48, 96, 144]) if (!existsSync(`client/public/sprites/items/eq/${i}-${px}.png`)) miss.push(`${i}-${px}`);
ok(miss.length === 0, "ไฟล์ 48/96/144 ครบทุกไอคอน", miss.slice(0, 5));
ok(need.size === 390, "ไอคอน 390 (T21–T26 อีก 96 · T11–T20 อีก 156 · 130 + เงา 8 · 130 = 122 ของ CSV + ไอคอนอาวุธ T9 8)", need.size);

group("ของเดิมไม่เปลี่ยน");
const eq0 = JSON.parse(readFileSync("shared/data/equipment.json", "utf8"));
ok(eq0.length === 4, "equipment.json ยังมี 4 ชิ้น");
ok(ITEMS.straw_hat.eqIcon === "helm-t1" && !ITEMS.straw_hat.icon, "หมวกฟางใช้ไอคอนใหม่ helm-t1 (เลิก keepOldIcon)");
ok(ITEMS.iron_helmet.eqIcon === "helm-t2" && !ITEMS.iron_helmet.icon, "หมวกเหล็กใช้ไอคอนใหม่ helm-t2 (เลิก keepOldIcon)");
ok(ITEMS.sickle.icon === "sickle" && ITEMS.sickle.legacy === true && ITEMS.sickle.unobtainable === true, "เคียวเป็น legacy ซ่อน (ยังใช้ไอคอนเดิม)");
ok(Object.values(EQUIP_LEGACY).every((v) => !("keepOldIcon" in v)), "ข้อมูล legacy ไม่มี keepOldIcon แล้ว");
ok(ITEMS.sai_sin.eqIcon === "sacred-cord" && !ITEMS.sai_sin.icon, "สายสิญจน์ใช้ไอคอนใหม่ sacred-cord");
ok(EQUIP.sickle.atk === 3 && EQUIP.iron_helmet.level === 12 && EQUIP.straw_hat.level === 8, "ค่าเดิม (เคียว atk 3, หมวกเหล็ก Lv12, หมวกฟาง Lv8) ไม่เปลี่ยน");
ok(ITEMS.sai_sin.price === undefined && ITEMS.sickle.price === undefined, "ของเดิมไม่ถูกใส่ราคา");

group("gearOf ไม่นับค่าร่าง");
const g = gearOf({ weapon: "wpn_muay_knuckle_t3", armor: "armor_t3", head_top: "helm_t3" } as never);
ok(g.atk === 0 && g.defPct === 0 && g.mdefPct === 0 && Object.values(g.bonus).every((v) => v === 0), "สวมไอเทมใหม่ = ค่าเท่า NO_GEAR", g);
// gearOf ใส่ defFlat (= DEF% แบบคงที่ก่อนรวมค่าดิบ · ออฟ DEF % ชุด 2026-10-26) ทุกครั้ง → ต้องเป็น 0 และฟิลด์ที่เหลือเท่า NO_GEAR
{ const { defFlat, ...rest } = g as typeof g & { defFlat?: number }; ok(defFlat === 0 && JSON.stringify(rest) === JSON.stringify(NO_GEAR), "เหมือน NO_GEAR ทุกฟิลด์ (defFlat = 0)", [g, NO_GEAR]); }
ok(Object.keys(parseEquip({ weapon: "wpn_muay_knuckle_t1" })).length === 0, "parseEquip ทิ้งไอเทมใหม่ (ยังสวมไม่ได้)");
const g2 = gearOf({ weapon: "sickle" });
ok(g2.atk === 3, "gearOf ของเดิม (เคียว) ยังได้ atk 3", g2);

group("ไม่หลุดเข้าดรอป/ร้าน");
const dropIds = new Set((DROPS as { item: string }[]).map((d) => d.item));
ok(ids.every((id) => !dropIds.has(id)), "ไม่อยู่ในตารางดรอปมอน");
ok(Object.entries(ITEMS).filter(([, d]) => d.price).every(([id]) => !ids.includes(id)), "ไม่อยู่ในรายการร้าน (ไม่มี price)");

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
