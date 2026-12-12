// เทสต์: สวมใส่อัตโนมัติ (shared/autoEquip.ts) + อัพค่าพลังอัตโนมัติ (shared/statAuto.ts) · รัน: node tools/run_ts.mjs tools/test_auto_equip.ts
import { EQUIP, SLOTS, slotsFor, type SlotKey } from "../shared/equipment";
import { planAutoEquip, powerOf, type AutoInst } from "../shared/autoEquip";
import { STAT_AUTO_WEIGHTS, planStatAuto } from "../shared/statAuto";
import { puroiKindOf, puroiRoll } from "../shared/puroiAmulets";
import { STAT_KEYS, STAT_MAX, STAT_START, statCost, type Stats } from "../shared/game";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra ?? ""); } };
const base: Stats = { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 };

// ---------- อัพค่าพลังอัตโนมัติ ----------
for (const cls of ["muay", "twinblade", "gun", "mage", null]) {
  const pts = 120, r = planStatAuto(base, pts, cls);
  const w = STAT_AUTO_WEIGHTS[cls ?? "none"];
  const spent = STAT_KEYS.reduce((a, k) => { let c = 0; for (let i = 0; i < r.add[k]; i++) c += statCost(base[k] + i); return a + c; }, 0);
  ok(r.used === spent && r.used <= pts && pts - r.used < 12, `${cls}: ใช้แต้ม ${r.used}/${pts} ตรงราคาจริง และเหลือน้อยกว่าราคาขั้นถัดไปของค่าที่ต้องการ`, r);
  ok(STAT_KEYS.every((k) => (w[k] ?? 0) > 0 || r.add[k] === 0), `${cls}: ไม่ลงค่าที่ไม่มีน้ำหนัก`, r.add);
  const top = [...STAT_KEYS].sort((a, b) => (w[b] ?? 0) - (w[a] ?? 0))[0];
  ok(STAT_KEYS.every((k) => r.add[top] >= r.add[k]), `${cls}: ค่าหลัก ${top} ได้มากสุด`, r.add);
}
{
  const capped: Stats = { ...base, int: STAT_MAX, dex: STAT_MAX - 1 };
  const r = planStatAuto(capped, 500, "mage");
  ok(r.add.int === 0 && r.add.dex <= 1, "ค่าเต็มเพดานไม่เพิ่ม", r.add);
  ok(planStatAuto(base, 0, "muay").used === 0 && planStatAuto(base, 1, "muay").used === 1, "ไม่มีแต้ม = ไม่แจก · มี 1 แต้ม = ใช้ 1 (ราคาขั้นละ 1)");
  ok(planStatAuto(base, 100, "ไม่มีอาชีพนี้" as never).used > 0, "อาชีพที่ไม่รู้จัก = ใช้สัดส่วนเริ่มต้น");
}

// ---------- สวมใส่อัตโนมัติ ----------
const slotItems = (slot: SlotKey) => Object.values(EQUIP).filter((e) => slotsFor(e.item).includes(slot) && e.level <= 20 && (e.cls === "all" || !e.cls)).sort((a, b) => a.level - b.level);
const ctx = { level: 60, cls: null as string | null, stats: { ...base, str: 30 } };
{
  const heads = slotItems("head_top"), armors = slotItems("armor");
  ok(heads.length >= 2 && armors.length >= 2, "มีของทดสอบพอ", [heads.length, armors.length]);
  const lo = heads[0], hi = heads[heads.length - 1];
  const items: AutoInst[] = [{ id: "a", item: lo.item, enhance: 0, slot: "head_top" }, { id: "b", item: hi.item, enhance: 0, slot: null }];
  const r = planAutoEquip(items, ctx);
  const pLo = powerOf(ctx, { head_top: lo.item }, {}, {}), pHi = powerOf(ctx, { head_top: hi.item }, {}, {});
  if (pHi > pLo) ok(r.assign.b === "head_top" && r.assign.a === null && r.changed === 1 && r.after > r.before, "เลือกชิ้นที่ค่ารวมดีกว่ามาใส่แทน", r);
  else ok(r.changed === 0, "ชิ้นในกระเป๋าไม่ดีกว่า = ไม่เปลี่ยน", r);
  const r2 = planAutoEquip([{ id: "a", item: hi.item, enhance: 0, slot: "head_top" }, { id: "b", item: lo.item, enhance: 0, slot: null }], ctx);
  ok(r2.changed === 0 && r2.assign.a === "head_top", "ที่ใส่อยู่ดีที่สุดแล้ว = ไม่สลับ", r2);
  // ตีบวก/ค่าสุ่มเข้าสูตร: ชิ้นเดียวกัน +10 ต้องไม่แย่กว่า +0
  const r3 = planAutoEquip([{ id: "x", item: armors[0].item, enhance: 0, slot: "armor" }, { id: "y", item: armors[0].item, enhance: 10, slot: null }], ctx);
  ok(r3.assign.y === "armor" || r3.changed === 0, "ชิ้นซ้ำที่ตีบวกสูงกว่าไม่ถูกมองข้าม", r3);
}
{
  // เครื่องประดับ 2 ช่อง: ชิ้นเดียวไม่ถูกใส่ซ้ำ 2 ช่อง
  const acc = slotItems("acc1").slice(-2);
  const items: AutoInst[] = acc.map((e, i) => ({ id: `c${i}`, item: e.item, enhance: 0, slot: null }));
  const r = planAutoEquip(items, ctx);
  const slots = Object.values(r.assign).filter(Boolean);
  ok(new Set(slots).size === slots.length, "ไม่มีสองชิ้นในช่องเดียว", r.assign);
  ok(Object.entries(r.assign).every(([id, s]) => !s || slotsFor(items.find((i) => i.id === id)!.item).includes(s)), "ลงเฉพาะช่องที่ชิ้นนั้นใส่ได้", r.assign);
}
{
  // อาวุธต่างสายอาชีพ: ไม่หยิบอาวุธของสายอื่น (นักมวยใช้อาวุธฤๅษีไม่ได้)
  const weapons = Object.values(EQUIP).filter((e) => slotsFor(e.item).includes("weapon") && e.cls && e.cls !== "all");
  const muay = weapons.find((e) => e.cls === "muay" && e.level <= 20), mage = weapons.find((e) => e.cls === "mage" && e.level <= 20);
  if (muay && mage) {
    const items: AutoInst[] = [{ id: "m", item: muay.item, enhance: 0, slot: null }, { id: "g", item: mage.item, enhance: 0, slot: null }];
    const r = planAutoEquip(items, { level: 60, cls: "muay", stats: { ...base, str: 40, int: 40 } });
    ok(r.assign.g === null, "ไม่หยิบอาวุธของสายอื่น", r.assign);
    ok(r.assign.m === "weapon", "หยิบอาวุธของสายตัวเอง", r.assign);
  }
  const lowLv = Object.values(EQUIP).filter((e) => slotsFor(e.item).includes("head_top")).sort((a, b) => b.level - a.level)[0];
  const r = planAutoEquip([{ id: "z", item: lowLv.item, enhance: 0, slot: null }], { level: 1, cls: null, stats: base });
  ok(lowLv.level <= 1 || r.assign.z === null, "เลเวลไม่ถึง = ไม่ใส่", [lowLv.level, r.assign]);
  ok(SLOTS.length === 8, "8 ช่อง (หัวกลาง/หัวล่างเอาออก 2026-10-19)");
}
{   // ของม่วงที่ได้ STR/SP% เพิ่ม (ค่ารองปัดทิ้งเป็น 0) ต้องถูกสวมแทนชิ้นเดียวกันที่ธรรมดา (ผู้ใช้แจ้ง 2026-10-16)
  const staff = "wpn_mage_staff_t1";
  const r = planAutoEquip([
    { id: "a", item: staff, enhance: 0, slot: "weapon", roll: { q: 0, m: 1, x: [] } },
    { id: "b", item: staff, enhance: 0, slot: null, roll: { q: 2, m: 1, x: [{ k: "str", v: 2 }, { k: "spPct", v: 1 }] } },
  ], { level: 10, cls: "mage", stats: base });
  ok(r.assign.b === "weapon" && r.assign.a === null, "ของที่โบนัสดีกว่าเล็กน้อย (คะแนนหลักเท่ากัน) ถูกสวมแทน", r.assign);
}
// ---------- พระเครื่องชนิดเดียวกันห้ามอยู่ทั้ง acc1/acc2 (ตรวจบั๊ก 2026-11-15) ----------
for (const cls of ["muay", "twinblade", "gun", "mage", "shaman"]) {
  const r = planAutoEquip([
    { id: "p1", item: "amulet_pr_red_hell", enhance: 0, slot: null, roll: puroiRoll("amulet_pr_red_hell", () => 0.99) },
    { id: "p2", item: "amulet_pr_red_hell", enhance: 0, slot: null, roll: puroiRoll("amulet_pr_red_hell", () => 0.98) },
    { id: "p3", item: "amulet_pr_red_hard", enhance: 0, slot: null, roll: puroiRoll("amulet_pr_red_hard", () => 0.9) },
  ], { level: 250, cls, stats: base });
  const worn = Object.entries(r.assign).filter(([, s]) => s === "acc1" || s === "acc2").map(([id]) => id);
  ok(worn.length <= 1, `${cls}: พระสีเดียวกัน 3 องค์ สวมได้แค่ 1 ช่อง`, r.assign);
  const r2 = planAutoEquip([
    { id: "p1", item: "amulet_pr_red_hell", enhance: 0, slot: null, roll: puroiRoll("amulet_pr_red_hell", () => 0.99) },
    { id: "p2", item: "amulet_pr_orange_hell", enhance: 0, slot: null, roll: puroiRoll("amulet_pr_orange_hell", () => 0.99) },
  ], { level: 250, cls, stats: base });
  const k = Object.entries(r2.assign).filter(([, s]) => s === "acc1" || s === "acc2").map(([id]) => puroiKindOf(id === "p1" ? "amulet_pr_red_hell" : "amulet_pr_orange_hell"));
  ok(k.length === 2 && k[0] !== k[1], `${cls}: พระต่างสี สวมได้ 2 ช่อง`, r2.assign);
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
