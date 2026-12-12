// แหล่งได้ของอุปกรณ์: ร้านค้า NPC + ดรอปจากมอน/บอส (ฟังก์ชันล้วน ไม่มี I/O · server ตัดสินจริง) — ใช้เมื่อ ITEM_SOURCES_ENABLED เปิด
// ข้อมูลกฎ: shared/data/shop.json + shared/data/gear_drops.json · เลเวลที่ใส่ได้/tier/สาย/ช่อง อ่านจาก equipment_stats.json + equipment_base.json เดิม (ไม่ลิสต์ id ซ้ำมือ)
// ไม่ถูก import จาก main chunk
import SHOP from "./data/shop.json";
import GDROPS from "./data/gear_drops.json";
import MONSTERS from "./data/monsters.json";
import { EQUIP_BASE_LIST } from "./equipmentBase";
import { STAT_ROWS } from "./equipment";
import { ITEMS } from "./items";
import type { ShopErrorCode } from "./classErrors";
import { BOSS_DROP_SCALE } from "./sourceConfig";
import { WEAPON_CLASS_OF, type ClassId } from "./classConfig";
import { isPuroiAmulet } from "./puroiAmulets";
import { isChalawanGear } from "./chalawanGear";
import { isTplus } from "./tplus";

// ---------- แค็ตตาล็อกอุปกรณ์ที่ขาย/ดรอปได้ ----------
export interface GearEntry { id: string; slot: string; level: number; cls: string; tier: string | null; high: boolean; set?: number; /** ของดันเจี้ยนเท่านั้น (พระเครื่อง/ชุดเกล็ดเพชร): ไม่ดรอปจากมอน ไม่ขายร้าน NPC */ excl?: boolean }
/** ของที่ได้จากดันเจี้ยนเท่านั้น (ห้ามเข้ากองดรอปมอน/ร้าน NPC · เดิมหลุดเข้ากองดรอปตามขั้น T จนดรอปจากมอนในแมพ · พบ 2026-11-15) */
export const isDungeonExclusive = (id: string): boolean => isPuroiAmulet(id) || isChalawanGear(id) || isTplus(id);   // + T+ (สระอโนดาต/โปรเติมเท่านั้น)
const HIGH_IDS = new Set(EQUIP_BASE_LIST.filter((e) => e.grade === "เกรดสูง").map((e) => e.id));
/** อุปกรณ์ทั้งหมดที่มีค่าในตาราง ยกเว้น legacy (เคียว หมวกฟาง หมวกเหล็ก สายสิญจน์) — เรียงตาม id */
export const CATALOG: readonly GearEntry[] = Object.entries(STAT_ROWS)
  .filter(([id]) => !ITEMS[id]?.legacy && !ITEMS[id]?.bound)   // ของผูกไอดี (T0) ไม่ขาย ไม่ดรอป
  .map(([id, r]) => ({ id, slot: r.slot, level: r.level, cls: r.cls, tier: r.tier ?? null, high: HIGH_IDS.has(id), ...(r.set ? { set: r.set } : {}), ...(isDungeonExclusive(id) ? { excl: true } : {}) }))
  .sort((a, b) => (a.id < b.id ? -1 : 1));
const byId = new Map(CATALOG.map((e) => [e.id, e]));
export const entryOf = (id: string): GearEntry | undefined => byId.get(id);

// ---------- ราคา ----------
type Mon = { level: number; boss?: boolean; moneyMin: number; moneyMax: number };
const NORMAL_MOBS = (MONSTERS as unknown as Mon[]).filter((m) => !m.boss);
/** เบี้ยเฉลี่ยต่อตัวของมอนปกติที่เลเวลใกล้ level ที่สุด (เท่ากัน = เลเวลต่ำกว่า) — จาก monsters.json จริง */
export function goldPerKill(level: number): number {
  let best = NORMAL_MOBS[0];
  for (const m of NORMAL_MOBS) if (Math.abs(m.level - level) < Math.abs(best.level - level) || (Math.abs(m.level - level) === Math.abs(best.level - level) && m.level < best.level)) best = m;
  return (best.moneyMin + best.moneyMax) / 2;
}
export const KILLS_PER_MIN = 60 / SHOP.params.secPerKill;
export const goldPerMin = (level: number): number => goldPerKill(level) * KILLS_PER_MIN;
const roundSig = (x: number, sig: number): number => {
  if (x < 1) return 0;
  const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(x)) + 1 - sig));
  return Math.max(1, Math.round(x / p) * p);
};
/** ราคาตามสูตร: นาทีฟาร์มของช่อง × เบี้ยต่อนาทีที่เลเวลที่ใส่ได้ (ปัด roundSig หลักสำคัญ) */
export const formulaPrice = (slot: string, wearLevel: number): number =>
  roundSig(((SHOP.params.minutes as Record<string, number>)[slot] ?? 0) * goldPerMin(wearLevel), SHOP.params.roundSig);

// ---------- ร้านค้า ----------
export interface ShopRow { item: string; price: number; minLevel: number; maxLevel?: number; ownClass?: string; slot: string }
interface ShopRule { tier?: string; set?: number; slots?: string[]; item?: string; maxLevel?: number; minLevel?: string | number; ownClass?: boolean; fixed?: Record<string, number> }
type ShopNpc = { title: string; sell: ShopRule[] };
const SHOP_NPCS = SHOP.npcs as unknown as Record<string, ShopNpc>;
export const shopNpcIds = (): string[] => Object.keys(SHOP_NPCS);
export const shopTitle = (npc: string): string => SHOP_NPCS[npc]?.title ?? "";

/** รายการขายทั้งหมดของ NPC (ยังไม่กรองตามผู้เล่น) สร้างจากกฎ */
export function shopRows(npc: string): ShopRow[] {
  const out: ShopRow[] = [];
  const seen = new Set<string>();
  for (const rule of SHOP_NPCS[npc]?.sell ?? []) {
    if (rule.item) {
      const def = ITEMS[rule.item];
      if (def?.price && !def.legacy && !seen.has(rule.item)) { seen.add(rule.item); out.push({ item: rule.item, price: def.price, minLevel: 1, slot: "use" }); }
      continue;
    }
    for (const e of CATALOG) {
      if (e.excl || (rule.set !== undefined ? (e.set ?? null) !== rule.set : e.tier !== rule.tier) || !rule.slots?.includes(e.slot) || seen.has(e.id)) continue;   // excl = ของดันเจี้ยน ไม่ขายร้าน   // set = ชุดเดิม (เทียร์ใหม่ 1 เทียร์มีหลายชุด)
      seen.add(e.id);
      const minLevel = rule.minLevel === "wear" ? e.level : typeof rule.minLevel === "number" ? rule.minLevel : 1;
      out.push({ item: e.id, price: rule.fixed?.[e.slot] ?? formulaPrice(e.slot, e.level), minLevel, ...(rule.maxLevel !== undefined ? { maxLevel: rule.maxLevel } : {}), ...(rule.ownClass ? { ownClass: e.cls } : {}), slot: e.slot });
    }
  }
  return out;
}
/** รายการที่ผู้เล่นเห็นในร้าน: ตัดอาวุธสายอื่น (ไม่มีอาชีพ = ไม่เห็นอาวุธสายเลย) และของที่เกินเลเวลสูงสุดของร้าน */
/** สายอาวุธของอาชีพ: หมอผีใช้อาวุธฤๅษี (WEAPON_CLASS_OF · ผู้ใช้สั่ง 2026-10-28 · เดิมร้าน/ดรอปไม่ให้อาวุธหมอผีเลย) */
export const weaponClassOf = (cls: string | null): string | null => (cls === null ? null : WEAPON_CLASS_OF[cls as ClassId] ?? cls);
export const shopVisible = (npc: string, level: number, cls: string | null): ShopRow[] =>
  shopRows(npc).filter((r) => (r.maxLevel === undefined || level <= r.maxLevel) && (!r.ownClass || (cls !== null && (r.ownClass === cls || r.ownClass === weaponClassOf(cls)))));
/** NPC ที่ขายไอเทมนี้ (ใช้ตรวจระยะของคำสั่ง buy ยา) */
export const sellersOf = (item: string): string[] => shopNpcIds().filter((n) => shopRows(n).some((r) => r.item === item));

export type ShopPlan = { ok: true; item: string; count: number; cost: number; row: ShopRow } | { ok: false; code: ShopErrorCode };
/** ตรวจก่อนซื้อ: ชนิดข้อมูล → ร้านขายชิ้นนี้ไหม → อาชีพ → ระยะ → เลเวล → เบี้ย → กระเป๋า */
export function planShopBuy(inp: {
  npc: unknown; item: unknown; count: unknown; level: number; money: number; cls: string | null;
  nearNpc: (npc: string) => boolean; maxCount: number; invLimit: number | null; haveKinds: Iterable<string>;
}): ShopPlan {
  const n = typeof inp.count === "number" && Number.isInteger(inp.count) ? inp.count : NaN;
  if (typeof inp.npc !== "string" || typeof inp.item !== "string" || !(n >= 1 && n <= inp.maxCount)) return { ok: false, code: "BAD_REQUEST" };
  const row = shopRows(inp.npc).find((r) => r.item === inp.item);
  if (!row) return { ok: false, code: "NOT_FOR_SALE" };
  if (row.ownClass) {
    if (inp.cls === null) return { ok: false, code: "NO_CLASS" };
    if (row.ownClass !== inp.cls && row.ownClass !== weaponClassOf(inp.cls)) return { ok: false, code: "WRONG_CLASS" };
  }
  if (!inp.nearNpc(inp.npc)) return { ok: false, code: "TOO_FAR" };
  if (row.maxLevel !== undefined && inp.level > row.maxLevel) return { ok: false, code: "LEVEL_TOO_HIGH" };
  if (inp.level < row.minLevel) return { ok: false, code: "LEVEL_TOO_LOW" };
  const cost = row.price * n;
  if (inp.money < cost) return { ok: false, code: "NOT_ENOUGH_MONEY" };
  if (inp.invLimit !== null && new Set([...inp.haveKinds, row.item]).size > inp.invLimit) return { ok: false, code: "INV_FULL" };
  return { ok: true, item: row.item, count: n, cost, row };
}

// ---------- ดรอปอุปกรณ์ ----------
const W = GDROPS.window;
/** กลุ่มสุ่ม: tier (T1–T10) / acc = เครื่องประดับธรรมดา / accHigh = เกรดสูง */
export const groupOf = (e: GearEntry): string => (e.high ? "accHigh" : e.slot === "accessory" ? "acc" : (e.tier as string));

export interface DropGroup { group: string; chance: number; items: string[] }
/**
 * กลุ่มดรอปที่เข้าข่ายสำหรับมอนเลเวล mobLevel (boss = บอส) และผู้ได้สาย cls
 * อาวุธ: เฉพาะสาย cls (ไม่มีอาชีพ = ไม่มีอาวุธ) · เครื่องประดับเกรดสูง: เฉพาะบอสเลเวล ≥ minBossLevel · มอนปกติ: tier ≤ maxTier เท่านั้น
 */
export function dropGroups(mobLevel: number, boss: boolean, cls: string | null): DropGroup[] {
  const lo = mobLevel - W.below, hi = mobLevel + W.above;
  const by = new Map<string, string[]>();
  for (const e of CATALOG) {
    if (e.excl || e.level < lo || e.level > hi) continue;   // ของดันเจี้ยน ไม่ดรอปจากมอน
    if (e.slot === "weapon" && (cls === null || (e.cls !== cls && e.cls !== weaponClassOf(cls)))) continue;   // weapons = ownClass (หมอผี = อาวุธฤๅษี)
    const g = groupOf(e);
    (by.get(g) ?? by.set(g, []).get(g)!).push(e.id);
  }
  const out: DropGroup[] = [];
  for (const [group, items] of by) {
    // tier ที่ไม่มีในตารางของมอนปกติ (T9/T10) และเครื่องประดับเกรดสูง = ของบอสอย่างเดียว (ไม่มีโอกาส = ข้าม)
    const chance = boss
      ? (group === "accHigh" ? GDROPS.boss.accHigh.chance : group === "acc" ? GDROPS.boss.acc : (GDROPS.boss.chance as Record<string, number>)[group]) * BOSS_DROP_SCALE
      : group === "acc" ? GDROPS.normal.acc : (GDROPS.normal.chance as Record<string, number>)[group];
    if (chance > 0) out.push({ group, chance, items });
  }
  return out.sort((a, b) => (a.group < b.group ? -1 : 1));
}
/** สุ่มดรอปอุปกรณ์ 1 ครั้งต่อกลุ่ม · คืนรหัสไอเทมที่ได้ (0 ชิ้นขึ้นไป) */
export function rollGearDrops(mobLevel: number, boss: boolean, cls: string | null, rng: () => number = Math.random): string[] {
  const got: string[] = [];
  for (const g of dropGroups(mobLevel, boss, cls)) if (rng() * 100 < g.chance) got.push(g.items[Math.min(g.items.length - 1, Math.floor(rng() * g.items.length))]);
  return got;
}

// ---------- แหล่งได้ต่อชิ้น (ใช้ตรวจความครบ/รายงาน) ----------
export interface SourceInfo { shop: string[]; normalMobLevels: number[]; bossLevels: number[] }
const BOSS_LEVELS = (MONSTERS as unknown as Mon[]).filter((m) => m.boss).map((m) => m.level);
const NORMAL_LEVELS = [...new Set(NORMAL_MOBS.map((m) => m.level))];
/** แหล่งได้ของชิ้นหนึ่ง: ร้านที่ขาย + เลเวลมอนปกติ/บอสใน monsters.json ที่ทำให้ชิ้นนี้เข้าข่ายดรอป (อาวุธ: สายของชิ้นนั้นเอง) */
export function sourcesOf(id: string): SourceInfo {
  const e = byId.get(id);
  const shop = e ? shopNpcIds().filter((n) => shopRows(n).some((r) => r.item === id)) : [];
  const ok = (boss: boolean, L: number) => dropGroups(L, boss, e && e.slot === "weapon" ? e.cls : null).some((g) => g.items.includes(id));
  return {
    shop,
    normalMobLevels: e ? NORMAL_LEVELS.filter((L) => ok(false, L)).sort((a, b) => a - b) : [],
    bossLevels: e ? BOSS_LEVELS.filter((L) => ok(true, L)).sort((a, b) => a - b) : [],
  };
}
export const DROP_RULES = GDROPS;
export const SHOP_PARAMS = SHOP.params;
