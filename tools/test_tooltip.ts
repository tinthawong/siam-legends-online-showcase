// ทดสอบโมเดลทูลทิปไอเทม (ฟังก์ชันล้วน) — ใช้ข้อมูลจริงของเกม ไม่แตะ DOM/ฐานข้อมูล
import assert from "node:assert/strict";
import { buildTooltip, itemExtras, type TipContext } from "../client/src/ui/tooltipModel";
import { ENHANCE_MAX, enhancedStat, tierOf } from "../shared/enhanceConfig";
// ตีบวกสูงสุดเปลี่ยนจาก +10 เป็น ENHANCE_MAX (+25 · สเปกผู้ใช้ 2026-10-19 · migration 0046_enhance_max_25) → เทสต์อ่านค่าจาก config
import { EQUIP } from "../shared/equipment";
import { tooltipEnabled } from "../client/src/ui/tooltipFlag";

let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log("PASS", name); };
const ctx = (level = 20, equip: TipContext["equip"] = {}, equipInst: TipContext["equipInst"] = {}): TipContext => ({ level, equip, equipInst });

t("flag: ปิดเป็นค่าเริ่มต้น เปิดเฉพาะ ?tooltip=1", () => {
  assert.equal(tooltipEnabled(""), true); assert.equal(tooltipEnabled("?tooltip=0"), false); assert.equal(tooltipEnabled("?tooltip=1"), true); assert.equal(tooltipEnabled("?x=1&tooltip=1"), true);
});
t("ไม่ใช่อุปกรณ์ → null", () => { assert.equal(buildTooltip({ item: "potion_red", ctx: ctx() }), null); assert.equal(buildTooltip({ item: "ไม่มีจริง", ctx: ctx() }), null); });
t("อาวุธ +0: ไม่มีโบนัส เพชรปิดหมด ไม่มี +N", () => {
  const m = buildTooltip({ item: "sickle", ref: { id: "a", enhance: 0 }, ctx: ctx() })!;
  assert.equal(m.name, "เคียว"); assert.equal(m.tier, tierOf("sickle")); assert.equal(m.kindText, "อาวุธ");
  assert.equal(m.main!.value, String(EQUIP.sickle.atk)); assert.equal(m.main!.hasBonus, false);
  assert.equal(m.pips!.length, ENHANCE_MAX); assert.ok(m.pips!.every((x) => !x)); assert.equal(m.enhText, `+0 / +${ENHANCE_MAX} (เหลืออีก ${ENHANCE_MAX})`);
});
t("อาวุธ +7: ฐาน+ตีบวกตรง enhancedStat · เพชร 7 เม็ด · ชื่อมี +7", () => {
  const m = buildTooltip({ item: "sickle", ref: { id: "a", enhance: 7 }, ctx: ctx() })!;
  const v = enhancedStat(EQUIP.sickle.atk, "weapon", 7);
  assert.equal(m.name, "+7 เคียว"); assert.equal(m.main!.value, String(v)); assert.equal(m.main!.base, String(EQUIP.sickle.atk)); assert.equal(m.main!.bonus, v - EQUIP.sickle.atk);
  assert.equal(m.pips!.filter(Boolean).length, 7); assert.equal(m.enhText, `+7 / +${ENHANCE_MAX} (เหลืออีก ${ENHANCE_MAX - 7})`);
});
t(`+${ENHANCE_MAX}: สูงสุด · ค่าเกิน/ติดลบถูกบีบ`, () => {
  assert.equal(buildTooltip({ item: "sickle", ref: { id: "a", enhance: ENHANCE_MAX }, ctx: ctx() })!.enhText, `+${ENHANCE_MAX} / +${ENHANCE_MAX} (สูงสุด)`);
  assert.equal(buildTooltip({ item: "sickle", ref: { id: "a", enhance: 99 }, ctx: ctx() })!.pips!.filter(Boolean).length, ENHANCE_MAX);
  assert.equal(buildTooltip({ item: "sickle", ref: { id: "a", enhance: -3 }, ctx: ctx() })!.pips!.filter(Boolean).length, 0);
});
t("เกราะ: ค่าหลักเป็น DEF% และตีบวกเพิ่มตามตารางเกราะ", () => {
  const m = buildTooltip({ item: "iron_helmet", ref: { id: "h", enhance: 5 }, ctx: ctx() })!;
  const v = enhancedStat(EQUIP.iron_helmet.defPct, "armor", 5);
  assert.equal(m.main!.value, `${v}%`); assert.equal(m.rest[0].value, `${enhancedStat(EQUIP.iron_helmet.mdefPct, "armor", 5)}%`); assert.equal(m.kindText, "หัวบน");
});
// เครื่องประดับตีบวกได้แล้ว (enhance.json slotTable accessory → ตาราง accessory · สเปกผู้ใช้ 2026-10-18 commit c77e5e94) → มีเพชรและ +N
t("เครื่องประดับ: ตีบวกได้ (ตาราง accessory) แสดงเพชรและ +N", () => {
  const m = buildTooltip({ item: "sai_sin", ref: { id: "s", enhance: 4 }, ctx: ctx() })!;
  assert.equal(m.pips!.length, ENHANCE_MAX); assert.equal(m.pips!.filter(Boolean).length, 4); assert.equal(m.enhText, `+4 / +${ENHANCE_MAX} (เหลืออีก ${ENHANCE_MAX - 4})`); assert.equal(m.name, "+4 สายสิญจน์"); assert.equal(m.slotText, "เครื่องประดับ (ช่อง 1 หรือ 2)");
});
t("เลเวลไม่ถึง: reqOk=false + แถบเตือน (ยังสวมได้ตามกติกาเดิม)", () => {
  const lo = buildTooltip({ item: "sickle", ref: { id: "a", enhance: 0 }, ctx: ctx(3) })!, hi = buildTooltip({ item: "sickle", ref: { id: "a", enhance: 0 }, ctx: ctx(10) })!;
  assert.equal(lo.reqOk, false); assert.match(lo.warn!, /เลเวลไม่ถึง/); assert.equal(lo.reqLevel, EQUIP.sickle.level);
  assert.equal(hi.reqOk, true); assert.equal(hi.warn, null);
});
t("ธาตุ: แสดงเมื่อชิ้นนั้นมีธาตุ", () => {
  assert.equal(buildTooltip({ item: "sickle", ref: { id: "a", enhance: 0 }, ctx: ctx() })!.element, null);
  assert.deepEqual(buildTooltip({ item: "sickle", ref: { id: "a", enhance: 0, element: "fire" }, ctx: ctx() })!.element, { key: "fire", name: "ไฟ" });
});
t("ข้อมูลที่เกมยังไม่มี = null (ออฟชั่น/rarity/ราคาขาย/สายอาชีพ) ไม่สร้างค่าสมมติ", () => {
  assert.deepEqual(itemExtras("sickle"), { options: null, sellPrice: null });
  const m = buildTooltip({ item: "sickle", ref: { id: "a", enhance: 0 }, ctx: ctx() })!;
  assert.equal(m.options, null); assert.equal(m.rarity, null); assert.equal(m.sellPrice, null); assert.equal(m.classes, null);
});
t("เมื่อมีข้อมูลจริง: rarity = ออฟชั่นที่แรงที่สุด · ราคาขายแสดง", () => {
  const m = buildTooltip({ item: "sickle", ref: { id: "a", enhance: 0 }, ctx: ctx(), extras: { options: [{ text: "x", rarity: "b" }, { text: "y", rarity: "o" }, { text: "z", rarity: "p" }], sellPrice: 120 } })!;
  assert.equal(m.rarity, "o"); assert.equal(m.options!.length, 3); assert.equal(m.sellPrice, 120);
  assert.equal(buildTooltip({ item: "sickle", ctx: ctx(), extras: { options: [], sellPrice: null } })!.rarity, null);
});
t("สายอาชีพ: มีเฉพาะไอเทมที่มี classes · all → ทุกสาย · twinblade → ดาบคู่", () => {
  const all = buildTooltip({ item: "armor_t1", ctx: ctx() })!;
  assert.deepEqual(all.classes!.map((c) => c.label), ["ทุกสาย"]);
  const tw = buildTooltip({ item: "wpn_twinblade_twin-dagger_t1", ctx: ctx() })!;
  assert.deepEqual(tw.classes!.map((c) => `${c.label}:${c.state}`), ["มวยไทย:dim", "แม่นปืน:dim", "นักบุญ:dim", "ดาบคู่:ok"]);   // อาชีพ mage เปลี่ยนชื่อเป็น "นักบุญ" (shared/classNames.ts · tooltipModel CLASS_NAME)
});
t("เทียบกับที่สวมอยู่: ▲ เขียว / ▼ แดง / ชิ้นเดียวกัน = ไม่เทียบ / ไม่มีของสวม = ไม่เทียบ", () => {
  const worn = { weapon: "sickle" } as TipContext["equip"];
  const up = buildTooltip({ item: "sickle", ref: { id: "b", enhance: 5 }, ctx: ctx(20, worn, { weapon: { id: "a", enhance: 0 } }) })!;
  assert.equal(up.compare!.up, true); assert.match(up.compare!.text, /▲/);
  const dn = buildTooltip({ item: "sickle", ref: { id: "b", enhance: 0 }, ctx: ctx(20, worn, { weapon: { id: "a", enhance: 5 } }) })!;
  assert.equal(dn.compare!.up, false); assert.match(dn.compare!.text, /▼/);
  assert.equal(buildTooltip({ item: "sickle", ref: { id: "a", enhance: 0 }, ctx: ctx(20, worn, { weapon: { id: "a", enhance: 0 } }) })!.compare, null);
  assert.equal(buildTooltip({ item: "sickle", ref: { id: "b", enhance: 0 }, ctx: ctx() })!.compare, null);
});
console.log(`ผ่านทั้งหมด ${n} ข้อ`);
