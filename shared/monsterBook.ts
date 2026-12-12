// สมุดมอนสเตอร์ & ดรอป: ข้อมูลภาพรวมต่อมอน (ค่าจริงจาก monsters.json / MOBS / ตารางดรอปอุปกรณ์ — ไม่มีตัวเลขแยก) ใช้ที่หน้าสมุดในแผนที่โลก
import { GEAR_RETIER_ENABLED } from "./gearTiers";
import MONSTERS from "./data/monsters.json";
import { MOBS } from "./game";
import { ITEMS } from "./items";
import { dropGroups } from "./itemSources";
import { ITEM_SOURCES_ACTIVE } from "./sourceConfig";
import { MAPS } from "./map";
import { MATERIAL_DROPS } from "./dropTables";
import { GEAR_SET_ENABLED } from "./gearSetConfig";
import { accDropPlan, normalDropPct, tierDropPlan } from "./gearDrops";
import { QUALITY_NAMES, qualityWeights } from "./gearRoll";
import { TPLUS_MAP_DROP_PCT } from "./tplus";
import { mobMoneyRange } from "./lootSellConfig";
import { DROP_QUALITY_PCT, KILL_DROP_PCT, WHITE_ONLY_DROPS } from "./forgeConfig";
import { SET_OF } from "./gearSets";

export interface BookDrop { label: string; chance: number; note?: string; text?: string }   // chance = เปอร์เซ็นต์ 0–100 · text = แสดงข้อความนี้แทนตัวเลข (เช่น สัดส่วนคุณภาพ)
export interface BookMob {
  id: string; name: string; level: number; boss: boolean; element?: string; sheet?: string;   // sheet = โฟลเดอร์ภาพ sprites/monsters/<sheet>/
  hp: number; atk: number; exp: number; money: [number, number];
  drops: BookDrop[];
}
export interface BookMap { map: string; mobs: BookMob[]; lo: number; hi: number }

const GROUP_LABEL = (g: string): string => g === "acc" ? "เครื่องประดับ" : g === "accHigh" ? "เครื่องประดับเกรดสูง" : `อุปกรณ์ ${g}`;

/** ข้อมูลสมุดทั้งหมด จัดกลุ่มตามชื่อแมพ (ตามลำดับใน monsters.json) */
export function buildMonsterBook(): BookMap[] {
  const out: BookMap[] = [];
  const byName = new Map(Object.values(MOBS).filter((d) => !d.towerOnly && !d.bossFight).map((d) => [d.name, d]));   // ไม่เอาร่างหอคอย (ชื่อเดียวกัน เลือด ×2 เลเวลชั้น) มาทับค่ามอนในแมพ (ผู้ใช้เห็นเงามืด HP 19,866 = ร่างหอคอยชั้น 100 · 2026-10-30)
  for (const m of MONSTERS) {
    const def = byName.get(m.name) ?? [...byName.values()].find((d) => d.name.startsWith(`${m.name} (`) && d.level === m.level);   // ชื่อในเกมเติมวงเล็บ (เช่น "(ร่างอวตาร)") ยังเป็นตัวเดียวกัน
    if (!def) continue;   // ยังไม่ลงทะเบียนใน MOBS = ยังไม่อยู่ในเกม
    let g = out.find((x) => x.map === m.map);
    if (!g) out.push(g = { map: m.map, mobs: [], lo: m.level, hi: m.level });
    const drops: BookDrop[] = [];
    if (def.drop) drops.push({ label: ITEMS[def.drop.item]?.name ?? def.drop.item, chance: def.drop.chance * 100, note: "ของประจำมอน (ขายแม่ค้ายาได้ · เควสรายวันเก็บของ)" });
    if (m.boss !== true) for (const d of MATERIAL_DROPS) drops.push({ label: ITEMS[d.item]?.name ?? d.item, chance: d.chance * 100, note: "วัสดุตีบวก (ตกจากมอนทุกตัวยกเว้นบอส)" });
    const mapId = Object.values(MAPS).find((x) => x.name === m.map)?.id;
    if (ITEM_SOURCES_ACTIVE && GEAR_SET_ENABLED && mapId) {
      // อุปกรณ์ตามแมพ (ตรงกับ rollMapGearDrops: ขั้นของแมพ × กลุ่มชุดเกราะ/อาวุธ · สุ่มชิ้นในกลุ่มเท่า ๆ กัน)
      const gear: typeof drops = [];
      for (const p of tierDropPlan(mapId, m.level, m.boss === true)) {
        const set = GEAR_RETIER_ENABLED ? "" : ` ${SET_OF(p.tier)?.name ?? `T${p.tier}`}`;   // เทียร์ใหม่: 1 เทียร์มีหลายเซ็ต
        gear.push({ label: `T${p.tier}${set} · ${p.group === "armor" ? "ชุดเกราะ" : p.group === "acc" ? "ประดับ" : "อาวุธ"}`, chance: p.chance, note: `สุ่ม 1 ใน ${p.items.length}: ${p.items.map((i) => ITEMS[i]?.name ?? i).join(", ")}` });
      }
      const ap = accDropPlan(mapId, m.level, m.boss === true);
      if (ap) gear.push({ label: `เครื่องประดับเกรดสูง T${ap.tier}`, chance: ap.chance, note: `สุ่ม 1 ใน ${ap.items.length}: ${ap.items.map((i) => ITEMS[i]?.name ?? i).join(", ")}` });
      for (const d of dropGroups(m.level, m.boss === true, null)) if (d.group === "acc") gear.push({ label: GROUP_LABEL(d.group), chance: m.boss === true ? d.chance : normalDropPct(d.chance), note: "สุ่มชิ้นในกลุ่ม (ตามช่วงเลเวลมอน)" });
      if (m.boss !== true) {   // มอนธรรมดา: ได้อุปกรณ์ต่อการฆ่ารวม = ผลรวม KILL_DROP_PCT แบ่งตามน้ำหนักของแต่ละกลุ่ม (ตรงกับ rollKillGear)
        const tot = gear.reduce((x, y) => x + y.chance, 0), all = Object.values(KILL_DROP_PCT).reduce((x, y) => x + y, 0);
        for (const e of gear) e.chance = tot > 0 ? e.chance / tot * all : 0;
      }
      drops.push(...gear);
      const f = tierDropPlan(mapId, m.level, m.boss === true)[0]?.f ?? 0.5, w = qualityWeights(f), tot = w.reduce((x, y) => x + y, 0);
      if (WHITE_ONLY_DROPS) drops.push({ label: "คุณภาพอุปกรณ์ที่ได้", chance: 0, text: `${QUALITY_NAMES[0]} 100%`, note: "มอนทุกตัว (รวมบอส) ดรอปสีขาวเท่านั้น · เลื่อนขั้นสีได้ที่เตาหลอม" });
      else if (m.boss !== true) drops.push({ label: "อุปกรณ์ต่อการฆ่า 1 ตัว", chance: 0, text: [0, 4, 1, 2, 3].map((q) => `${QUALITY_NAMES[q]} ${fmtChance(KILL_DROP_PCT[q])}`).join(" · "), note: "สุ่มสีก่อน แล้วสุ่มชิ้นจากของที่แมพนี้ดรอปได้ · ได้ไม่เกิน 1 ชิ้นต่อตัว" });
      else drops.push({ label: "คุณภาพอุปกรณ์ที่ได้", chance: 0, text: [4, 1, 2, 3].map((q) => `${QUALITY_NAMES[q]} ${fmtChance(DROP_QUALITY_PCT[q])}`).join(" · "), note: "มอนทุกตัว (รวมบอส) · ที่เหลือเป็นสีขาว" });   // ผู้ใช้สั่ง 2026-10-21
    } else if (ITEM_SOURCES_ACTIVE) for (const d of dropGroups(m.level, m.boss === true, null)) drops.push({ label: GROUP_LABEL(d.group), chance: d.chance, note: d.group === "accHigh" || m.boss ? "" : "สุ่มชิ้นในกลุ่ม" });
    for (const [t, pct] of Object.entries((mapId && TPLUS_MAP_DROP_PCT[mapId]) || {})) if (pct) drops.push({ label: `อุปกรณ์ T${t}+ (${TPLUS_TIER_COLOR[Number(t)] ?? ""})`, chance: pct, note: "ตามอาชีพผู้ฆ่า สุ่ม 1 ใน 5 ช่อง · โอกาสคงที่ ไม่เพิ่มจากกิจกรรม/บัตรดรอป/ยันต์" });   // T+ แมพสวรรค์ (shared/tplus.ts TPLUS_MAP_DROP_PCT)
    g.mobs.push({ id: m.id, name: m.name, level: m.level, boss: m.boss === true, element: def.element, sheet: def.sheet, hp: def.maxHp, atk: m.atk, exp: def.exp, money: mobMoneyRange(m.moneyMin, m.moneyMax, m.level), drops });
    g.lo = Math.min(g.lo, m.level); g.hi = Math.max(g.hi, m.level);
  }
  return out;
}
const TPLUS_TIER_COLOR: Record<number, string> = { 1: "เขียว", 2: "ฟ้า", 3: "ม่วง", 4: "ส้ม", 5: "แดง" };
export const fmtChance = (c: number): string => {
  if (c > 0 && c < 0.01) return `${String(+c.toPrecision(2))}%`;   // โอกาสเล็กมาก (T+ 0.0001%) · เดิมปัด 2 ตำแหน่งเป็น "0%"
  const t = c >= 10 ? c.toFixed(0) : c >= 1 ? c.toFixed(1) : c.toFixed(2);
  return (t.includes(".") ? t.replace(/\.?0+$/, "") : t) + "%";
};
