// สวมใส่อัตโนมัติ: เลือกของจากกระเป๋า+ที่สวมอยู่ให้ "ค่ารวมดีที่สุด" ต่อช่อง (ฟังก์ชันล้วน · server ตัดสินและสลับของเอง)
// วิธี: ไล่ทีละช่อง ลองใส่ทุกชิ้นที่ใส่ได้ (ช่องตรง + เลเวล/อาชีพผ่าน equipDeniedFor) แล้วคิดค่าจริงด้วย gearOf + derive ตัวเดียวกับเกม (ครบทั้งตีบวก/ค่าสุ่ม/โบนัสเซ็ต)
// เลือกชิ้นที่ได้ "คะแนนพลัง" สูงสุด (powerOf) · ทำซ้ำหลายรอบเพราะเซ็ต/เครื่องประดับสองช่องส่งผลถึงกัน · ชิ้นที่สวมอยู่เปลี่ยนก็ต่อเมื่อดีกว่าจริง (เท่ากัน = ไม่สลับ)
import { EQUIP, SLOTS, equipDeniedFor, gearOf, slotsFor, type EnhanceLevels, type EquipRolls, type Equipped, type SlotKey } from "./equipment";
import { derive, type Stats } from "./game";
import type { GearRoll } from "./gearRoll";
import { isMagicClass } from "./classConfig";
import { puroiDupBlocked } from "./puroiAmulets";

export interface AutoInst { id: string; item: string; enhance: number; slot: SlotKey | null; roll?: GearRoll | null }
export interface AutoCtx { level: number; cls: string | null; stats: Stats }

/** คะแนนพลังรวม (ถ่วงน้ำหนักตามสาย): โจมตีหลัก (ฤๅษี = MATK เฉลี่ย · สายอื่น = ATK/ATK ไกล ตัวที่สูงกว่า) เป็นหลัก + เลือด/ป้องกัน/หลบ/แม่น/คริ เป็นรอง
 *  ตัวเลขน้ำหนักปรับที่นี่ที่เดียว */
export function powerOf(ctx: AutoCtx, eq: Equipped, enh: EnhanceLevels, rolls: EquipRolls): number {
  const g = gearOf(eq, enh, undefined, undefined, rolls);
  const d = derive(ctx.level, ctx.stats, g);
  // ตัวตัดสินเมื่อคะแนนหลักเท่ากัน (ผู้ใช้แจ้ง: ของม่วงที่ได้ STR/SP% เพิ่มแต่ค่ารองปัดทิ้ง ไม่ถูกสวมให้): ค่าโบนัสดิบทุกตัวมีน้ำหนักเล็กน้อย
  const tie = Object.values(g.bonus).reduce((s, v) => s + (v ?? 0), 0) * 0.5 + (g.spPct ?? 0) * 0.3 + (g.hpPct ?? 0) * 0.3 + g.matk * 0.1 + g.maxHp * 0.01 + g.maxSp * 0.01;
  const mage = isMagicClass(ctx.cls);
  const off = mage ? (d.matkMin + d.matkMax) / 2 : Math.max(d.atk, d.ratk);
  return off * 10 + d.maxHp * 0.2 + d.maxSp * (mage ? 0.3 : 0.05) + d.defPct * 25 + d.mdefPct * 12 + d.flee + d.hit + d.crit * 4 + tie;
}

export interface AutoEquipPlan { assign: Record<string, SlotKey | null>; before: number; after: number; changed: number }

export function planAutoEquip(items: readonly AutoInst[], ctx: AutoCtx): AutoEquipPlan {
  const gear = items.filter((i) => EQUIP[i.item] && slotsFor(i.item).length);
  const cur: Partial<Record<SlotKey, AutoInst>> = {};
  for (const i of gear) if (i.slot) cur[i.slot] = i;
  const initial = { ...cur };
  const score = (c: Partial<Record<SlotKey, AutoInst>>): number => {
    const eq: Equipped = {}, enh: EnhanceLevels = {}, rolls: EquipRolls = {};
    for (const [s, i] of Object.entries(c) as [SlotKey, AutoInst][]) { eq[s] = i.item; if (i.enhance > 0) enh[s] = i.enhance; if (i.roll) rolls[s] = i.roll; }
    return powerOf(ctx, eq, enh, rolls);
  };
  const before = score(cur);
  // ใส่ได้ = ช่องตรง + เลเวล/อาชีพผ่าน (ชิ้นที่สวมอยู่เดิมไม่ตรวจซ้ำ: ไม่เตะของที่ใส่อยู่แล้วเพราะกฎเปลี่ยน)
  // พระเครื่องชนิดเดียวกันห้ามอยู่ทั้ง acc1 และ acc2 (เดิมปุ่มนี้ข้ามกฎ = ค่าพลัง/ความสามารถพระสองเท่า · ตรวจบั๊ก 2026-11-15)
  const dupAmulet = (i: AutoInst, slot: SlotKey): boolean => puroiDupBlocked(i.item, slot, Object.fromEntries(Object.entries(cur).map(([s, x]) => [s, x!.item])));
  const wearable = (i: AutoInst, slot: SlotKey): boolean => slotsFor(i.item).includes(slot) && (cur[slot] === i || initial[slot] === i || equipDeniedFor(i.item, ctx.level, ctx.cls) === null) && !dupAmulet(i, slot);
  for (let round = 0; round < 4; round++) {
    let improved = false;
    for (const { key: slot } of SLOTS) {
      const used = new Set(Object.entries(cur).filter(([s]) => s !== slot).map(([, i]) => i!.id));
      let best: AutoInst | null = cur[slot] ?? null, bestScore = score(cur);
      for (const cand of gear) {
        if (cand === cur[slot] || used.has(cand.id) || !wearable(cand, slot)) continue;
        const s = score({ ...cur, [slot]: cand });
        if (s > bestScore + 1e-9 || (!best && s >= bestScore && s > 0)) { best = cand; bestScore = s; }
      }
      if (best && cur[slot] !== best) { cur[slot] = best; improved = true; }
    }
    if (!improved) break;
  }
  const assign: Record<string, SlotKey | null> = {};
  for (const i of gear) assign[i.id] = null;
  for (const [s, i] of Object.entries(cur) as [SlotKey, AutoInst][]) assign[i.id] = s;
  let changed = 0;   // จำนวน "ช่อง" ที่ของเปลี่ยน
  for (const { key } of SLOTS) if ((initial[key]?.id ?? null) !== (cur[key]?.id ?? null)) changed++;
  return { assign, before, after: score(cur), changed };
}
