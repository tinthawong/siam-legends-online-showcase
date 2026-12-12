// อุปกรณ์แบบ item-instance (ขั้น A ของระบบตีบวก): อุปกรณ์ทุกชิ้น (kind "equip") เป็นแถวของตัวเองใน item_instances
// ของที่ซ้อนกองได้ (ยา วัตถุดิบ ยันต์ ไอเทมเควส) ยังอยู่ใน inventory เดิม · ไฟล์นี้ไม่ import cloudflare:workers เพื่อให้เทสต์ใน node ได้ (ใช้ SQLite จริงผ่าน node:sqlite)
// สถานะหลักอยู่ในหน่วยความจำของ MapRoom แล้วบันทึกด้วย batch เดียว · การแปลงของเดิม (inventory + characters.equip → instance) ทำตอนโหลด (lazy) และ idempotent
import { ENHANCE_MAX } from "../../shared/enhanceConfig";   // เพดานตีบวก (+25) · เดิมตัดที่ +10/+20 ตอนโหลด = ของ +11 ขึ้นไปแสดง/ได้รับเป็น +10
import { ITEMS } from "../../shared/items";
import { SLOTS, slotsFor, type EnhanceLevels, type Equipped, type SlotKey } from "../../shared/equipment";
import { asElement, type Element } from "../../shared/elementConfig";
import { GEAR_SET_ENABLED } from "../../shared/gearSetConfig";
import { rollJson, sanitizeRoll, type GearRoll } from "../../shared/gearRoll";
import { puroiKindOf } from "../../shared/puroiAmulets";

export interface ItemInst {
  id: string;
  item: string;
  enhance: number;          // +0..+10 (ขั้น A ยังไม่มีทางเปลี่ยนค่า — ขั้น B เขียนเองตอนตีบวก)
  slot: SlotKey | null;     // null = อยู่ในกระเป๋า · มีค่า = สวมอยู่ช่องนั้น
  element?: Element | null; // ธาตุของอาวุธ (ม้วนคาถาธาตุ) ติดชิ้นนี้ตลอด · ไม่มี/null = ไร้ธาตุ
  origin?: string | null;   // ชื่อเจ้าของแรก (เก็บในตาราง item_origin แยก · server/src/originStore.ts)
  cards?: (string | null)[] | null;   // การ์ดมอนที่ใส่ช่องไว้ (shared/cardConfig.ts · คอลัมน์ item_instances.cards JSON · migration 0051)
  roll?: GearRoll | null;   // ค่าสุ่มตอนได้ของ (คุณภาพ/ตัวคูณ/บรรทัดพิเศษ) · เขียนครั้งเดียว ไม่เปลี่ยนภายหลัง · ไม่มี/null = ธรรมดา ×1.0 · อ่าน/เขียนเฉพาะเมื่อ GEAR_SET_ENABLED (ต้องรัน migration 0020 ก่อน)
}

// ---------- กันพลาดตอน deploy: เปิดอ่าน/เขียนคอลัมน์ roll ต่อเมื่อฐานข้อมูลมีคอลัมน์นี้จริง (migration 0020 รันแล้ว) ----------
// GEAR_SET_ENABLED เปิดแต่ยังไม่รัน migration → ระบบเซ็ต/ดรอปตามแมพทำงาน แต่ไม่อ่าน/เขียน roll (ของที่ดรอปเป็นชิ้นธรรมดา) แทนที่จะทำให้โหลด/บันทึกอุปกรณ์ล้มทั้งเกม
// ผล "พร้อม" จำไว้ต่อ isolate (เป็น true แล้วไม่ตรวจซ้ำ) · "ไม่พร้อม" ตรวจใหม่ทุกครั้งที่ผู้เล่นโหลดอุปกรณ์ (ไม่ต้องรีสตาร์ตหลังรัน migration)
let rollsReady = false;
/** อ่าน/เขียนค่าสุ่มได้ไหมตอนนี้ (สวิตช์เปิด + พบคอลัมน์ roll แล้ว) */
export const rollsEnabled = (): boolean => GEAR_SET_ENABLED && rollsReady;
/** ตรวจว่ามีคอลัมน์ roll ไหม (SELECT ทดสอบ ไม่เขียนอะไร) · สวิตช์ปิด = false โดยไม่แตะฐานข้อมูล */
export async function probeRolls(db: { prepare(sql: string): { all<T = unknown>(): Promise<{ results: T[] }> } }): Promise<boolean> {
  if (!GEAR_SET_ENABLED) return false;
  if (rollsReady) return true;
  try { await db.prepare("SELECT roll FROM item_instances LIMIT 1").all(); rollsReady = true; } catch { rollsReady = false; }
  return rollsReady;
}
/** (เทสต์) ล้างผลที่จำไว้ */
export const resetRollsProbe = (): void => { rollsReady = false; };
/** คอลัมน์ cards (migration 0051): มีแล้วถึงอ่าน/เขียนการ์ดในช่อง · ยังไม่มี = ระบบการ์ดใส่ช่องไม่ได้ (ของเดิมไม่พัง) */
let cardsReady = false;
export const cardsColumnReady = (): boolean => cardsReady;
export async function probeCards(db: { prepare(sql: string): { all<T = unknown>(): Promise<{ results: T[] }> } }): Promise<boolean> {
  if (cardsReady) return true;
  try { await db.prepare("SELECT cards FROM item_instances LIMIT 1").all(); cardsReady = true; } catch { cardsReady = false; }
  return cardsReady;
}
/** บันทึกการ์ดในช่องของชิ้นนี้ (เขียนทันทีตอนใส่/ถอด เหมือนค่าตีบวก) */
export function cardsStatement(db: D1Like, userId: string, instId: string, cards: (string | null)[] | null): D1Stmt {
  return db.prepare("UPDATE item_instances SET cards = ? WHERE id = ? AND owner_id = ?").bind(cards && cards.some(Boolean) ? JSON.stringify(cards) : null, instId, userId);
}
const parseCards = (s: string | null | undefined): (string | null)[] | null => { try { const a = s ? JSON.parse(s) : null; return Array.isArray(a) ? a.slice(0, 4).map((x) => (typeof x === "string" && /^card_[a-z0-9_]{2,40}$/.test(x) ? x : null)) : null; } catch { return null; } };

/** ชนิดที่เป็น instance: ไอเทมที่ ITEMS ระบุ kind "equip" */
export const isGear = (item: string): boolean => ITEMS[item]?.kind === "equip";
export const GEAR_ITEM_IDS = Object.keys(ITEMS).filter(isGear);

/** D1 ผูกตัวแปรได้ไม่เกิน 100 ตัวต่อคำสั่ง · รายการอุปกรณ์ทั้งเกมยาวเกินนี้ (123+) จึงแบ่งเป็นก้อนละไม่เกิน GEAR_IN_CHUNK (+ user_id 1 ตัว) */
export const D1_MAX_VARS = 100;
export const GEAR_IN_CHUNK = 50;
if (GEAR_IN_CHUNK + 1 > D1_MAX_VARS) throw new Error("GEAR_IN_CHUNK + 1 ต้องไม่เกินขีดจำกัดตัวแปร D1");

const SLOT_KEYS = SLOTS.map((s) => s.key) as SlotKey[];
const asSlot = (v: unknown): SlotKey | null => (SLOT_KEYS.includes(v as SlotKey) ? (v as SlotKey) : null);

/** รหัส instance ใหม่ (สุ่ม 16 ตัวอักษร) — แทนได้ในเทสต์ */
export const newInstId = (): string => crypto.randomUUID().replace(/-/g, "").slice(0, 16);

// ---------- ฟังก์ชันล้วน (ไม่แตะ DB) ----------

export const bagOf = (insts: ItemInst[]) => insts.filter((i) => i.slot === null);

/** ระดับตีบวกของของที่สวมอยู่ ช่อง → +N (ส่งให้ gearOf คิดค่าสถานะ) */
export function enhOf(insts: ItemInst[]): EnhanceLevels {
  const out: EnhanceLevels = {};
  for (const i of insts) if (i.slot && i.enhance > 0) out[i.slot] = i.enhance;
  return out;
}

/** คำสั่งเขียนระดับตีบวก — ทางเดียวที่เขียน enhance ของแถวที่มีอยู่ (gearStatements ไม่แตะค่านี้) */
/** ธาตุของอาวุธที่สวมอยู่ (ช่อง weapon) — ไม่สวมอาวุธ = null (มือเปล่า/ถอดอาวุธ = ไม่มีธาตุ) */
export function weaponElementOf(insts: ItemInst[]): Element | null {
  const w = insts.find((i) => i.slot === "weapon");
  return (w && asElement(w.element)) || null;
}

/** คำสั่งเขียนธาตุ — ทางเดียวที่เขียน element ของแถวที่มีอยู่ (gearStatements ไม่แตะค่านี้ เหมือน enhance) · null = ล้างธาตุ */
export function elementStatement(db: D1Like, userId: string, instId: string, element: Element | null): D1Stmt {
  return db.prepare("UPDATE item_instances SET element = ? WHERE id = ? AND owner_id = ?").bind(element, instId, userId);
}

export function enhanceStatement(db: D1Like, userId: string, instId: string, level: number): D1Stmt {
  return db.prepare("UPDATE item_instances SET enhance = ? WHERE id = ? AND owner_id = ?").bind(level, instId, userId);
}

/** ของที่สวมอยู่: ช่อง → รหัสไอเท็ม (สำเนาเข้ากันได้กับ Equipped เดิม / characters.equip) */
export function equipOf(insts: ItemInst[]): Equipped {
  const out: Equipped = {};
  for (const i of insts) if (i.slot) out[i.slot] = i.item;
  return out;
}

/** จำนวนอุปกรณ์ในกระเป๋าต่อชนิด */
export function bagCounts(insts: ItemInst[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const i of bagOf(insts)) m.set(i.item, (m.get(i.item) ?? 0) + 1);
  return m;
}

/** เพิ่มอุปกรณ์เข้ากระเป๋า n ชิ้น (+0) */
export function mint(insts: ItemInst[], item: string, n: number, genId: () => string = newInstId, roll: GearRoll | null = null): ItemInst[] {
  const out: ItemInst[] = [];
  for (let k = 0; k < n; k++) { const i: ItemInst = { id: genId(), item, enhance: 0, slot: null, ...(roll ? { roll } : {}) }; insts.push(i); out.push(i); }
  return out;
}

/** เลือกชิ้นจากกระเป๋า: ระบุ inst = ชิ้นนั้น · ไม่ระบุ = บวกสูงสุดก่อน แล้วตามรหัส (กำหนดได้แน่นอน) */
export function pickFromBag(insts: ItemInst[], item: string, instId?: string): ItemInst | null {
  const c = bagOf(insts).filter((i) => i.item === item && (instId === undefined || i.id === instId));
  if (!c.length) return null;
  return c.sort((a, b) => b.enhance - a.enhance || (a.id < b.id ? -1 : 1))[0];
}

/** สวมจากกระเป๋า: ช่องว่างช่องแรกที่ใส่ได้ ถ้าเต็มทุกช่องสลับกับช่องแรก (ของเก่ากลับกระเป๋า) · คืนช่องที่สวม หรือ null ถ้าสวมไม่ได้ */
export function equipInst(insts: ItemInst[], item: string, instId?: string, prefSlot?: string): SlotKey | null {
  const slots = slotsFor(item);
  const inst = slots.length ? pickFromBag(insts, item, instId) : null;
  if (!inst) return null;
  const at = (s: SlotKey) => insts.find((i) => i.slot === s);
  // ผู้เล่นเลือกช่อง (เช่นกดช่องเครื่องประดับ 2) = ใส่ช่องนั้น (ถ้าชิ้นนี้ใส่ช่องนั้นได้) · ไม่ระบุ = ช่องว่างช่องแรก · เต็มทุกช่อง = ช่องแรก
  const want = prefSlot ? slots.find((s) => s === prefSlot) : undefined;
  // พระเครื่องปู่ร้อยพระ: ใส่ชนิดเดียวกันซ้ำ 2 ช่องไม่ได้ (แพ็ก) → มีชนิดเดียวกันสวมอยู่ = สลับลงช่องนั้น · ผู้เล่นเลือกอีกช่องเอง = ไม่ใส่
  const kind = puroiKindOf(item), same = kind ? slots.find((s) => puroiKindOf(at(s)?.item) === kind) : undefined;
  if (same && want && want !== same) return null;
  const slot = same ?? want ?? slots.find((s) => !at(s)) ?? slots[0];
  const old = at(slot);
  if (old) old.slot = null;      // ถอดของเก่าก่อน แล้วค่อยสวมของใหม่ (unique ของช่อง)
  inst.slot = slot;
  return slot;
}

/** ถอดจากช่อง กลับกระเป๋า · คืนชิ้นที่ถอด */
export function unequipInst(insts: ItemInst[], slot: SlotKey): ItemInst | null {
  const i = insts.find((x) => x.slot === slot);
  if (!i) return null;
  i.slot = null;
  return i;
}

/** เอาออกจากกระเป๋า n ชิ้น (บวกต่ำสุดก่อน) · คืนชิ้นที่เอาออกจริง (ผู้เรียกต้องส่งต่อให้ gearStatements ลบแถวใน DB) — ใช้กับเควสเก็บของ */
export function takeFromBag(insts: ItemInst[], item: string, n: number): ItemInst[] {
  const c = bagOf(insts).filter((i) => i.item === item).sort((a, b) => a.enhance - b.enhance || (a.id < b.id ? 1 : -1)).slice(0, n);
  for (const i of c) insts.splice(insts.indexOf(i), 1);
  return c;
}

/**
 * แปลงข้อมูลเดิม (inventory จำนวนต่อชนิด + characters.equip) เป็น instance · idempotent: รหัสกำหนดได้จาก (ผู้เล่น, ชนิด, ลำดับ/ช่อง)
 * จึงแปลงซ้ำกี่ครั้งก็ได้ชุดเดิม และ existing (แถวที่มีอยู่แล้วใน DB) ชนะเสมอ (ไม่ทับค่า enhance)
 */
export function convertLegacy(userId: string, legacyInv: { item: string; count: number }[], legacyEquip: Equipped, existing: ItemInst[]): ItemInst[] {
  const out = [...existing];
  const have = new Set(out.map((i) => i.id));
  const add = (i: ItemInst) => { if (!have.has(i.id)) { have.add(i.id); out.push(i); } };
  for (const s of SLOT_KEYS) {
    const item = legacyEquip[s];
    if (item && isGear(item) && slotsFor(item).includes(s)) add({ id: `lg:${userId}:${item}:eq:${s}`, item, enhance: 0, slot: s });
  }
  for (const r of legacyInv) {
    if (!isGear(r.item) || !(r.count > 0)) continue;
    for (let n = 0; n < Math.floor(r.count); n++) add({ id: `lg:${userId}:${r.item}:${n}`, item: r.item, enhance: 0, slot: null });
  }
  // ช่องซ้ำ (ข้อมูลเสีย) → เหลือชิ้นแรก ที่เหลือกลับกระเป๋า
  const seen = new Set<string>();
  for (const i of out) if (i.slot) { if (seen.has(i.slot)) i.slot = null; else seen.add(i.slot); }
  return out;
}

// ---------- SQL (ใช้ผ่านตัวห่อ D1 หรือ SQLite ในเทสต์) ----------

export interface D1Stmt {
  bind(...v: unknown[]): D1Stmt;
  all<T = unknown>(): Promise<{ results: T[] }>;
  first<T = unknown>(): Promise<T | null>;
}
export interface D1Like {
  prepare(sql: string): D1Stmt;
  batch(stmts: D1Stmt[]): Promise<unknown>;
}

/** อ่าน instance ของผู้เล่น + ธงการแปลง (gear_v: 0 = ยังเป็นข้อมูลเดิม, 1 = แปลงแล้ว) */
export async function loadGear(db: D1Like, userId: string, rollsOnArg?: boolean): Promise<{ gearV: number; insts: ItemInst[] }> {
  const rollsOn = rollsOnArg ?? (await probeRolls(db as never));
  const cardsOn = await probeCards(db as never);
  const row = await db.prepare("SELECT gear_v FROM characters WHERE user_id = ?").bind(userId).first<{ gear_v: number }>();
  // สวิตช์ปิด = คำสั่งเดิมเป๊ะ (ไม่แตะคอลัมน์ roll ที่อาจยังไม่มีในฐานข้อมูล) · เปิด = อ่านค่าสุ่มด้วย (ต้องรัน migration 0020 แล้ว)
  const rows = await db.prepare(`SELECT id, item, enhance, slot, element${rollsOn ? ", roll" : ""}${cardsOn ? ", cards" : ""} FROM item_instances WHERE owner_id = ?`).bind(userId).all<{ id: string; item: string; enhance: number; slot: string | null; element: string | null; roll?: string | null }>();
  return { gearV: row?.gear_v ?? 0, insts: instsOfRows(rows.results, rollsOn) };
}
/** แถว item_instances → ItemInst (ใช้ร่วมกับการอ่านเป็นก้อนของอันดับพลังรบ) */
export function instsOfRows(rows: { id: string; item: string; enhance: number; slot: string | null; element: string | null; roll?: string | null; cards?: string | null }[], rollsOn: boolean): ItemInst[] {
  return rows.filter((r) => isGear(r.item)).map((r): ItemInst => ({ ...(r.cards ? { cards: parseCards(r.cards) } : {}), id: r.id, item: r.item, enhance: Math.max(0, Math.min(ENHANCE_MAX, r.enhance | 0)), slot: asSlot(r.slot), element: asElement(r.element), ...(rollsOn && r.roll ? { roll: sanitizeRoll(r.roll) } : {}) }));
}

/** โหลดอุปกรณ์ตอนผู้เล่นเข้าเกม: gear_v = 0 → แปลงจากข้อมูลเดิม (idempotent) · gear_v = 1 → ใช้แถวใน item_instances ตรง ๆ (ไม่แปลงซ้ำแม้ inventory เดิมยังมีค่าค้าง) */
export async function loadPlayerGear(db: D1Like, userId: string, legacyInv: { item: string; count: number }[], legacyEquip: Equipped): Promise<{ items: ItemInst[]; gearV: number }> {
  const g = await loadGear(db, userId);
  return { items: g.gearV === 0 ? convertLegacy(userId, legacyInv, legacyEquip, g.insts) : g.insts, gearV: g.gearV };
}

/** upsert instance: อัปเดตแค่เจ้าของ/ช่อง — ไม่ทับ enhance และ element (สองค่านี้เขียนผ่าน enhanceStatement/elementStatement เท่านั้น) · ใช้ร่วมกับ saveDiff */
export const UPSERT_INST_SQL = "INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at, element) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET owner_id = excluded.owner_id, slot = excluded.slot";

/** แบบมีคอลัมน์ roll (ใช้เฉพาะเมื่อ GEAR_SET_ENABLED + รัน migration 0020 แล้ว) · ตอนชนรหัสซ้ำยังอัปเดตแค่เจ้าของ/ช่อง = ค่าสุ่มเขียนครั้งเดียวตอนสร้างแถว ไม่ถูกทับ */
export const UPSERT_INST_ROLL_SQL = "INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at, element, roll) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET owner_id = excluded.owner_id, slot = excluded.slot";
/** คำสั่ง + ตัวผูกค่าของ upsert instance ตามสวิตช์ (ปิด = ชุดเดิม 7 ค่าเป๊ะ) */
export const upsertInstSql = (rollsOn: boolean = rollsEnabled()): string => (rollsOn ? UPSERT_INST_ROLL_SQL : UPSERT_INST_SQL);
export const upsertInstArgs = (userId: string, i: ItemInst, now: number, rollsOn: boolean = rollsEnabled()): unknown[] =>
  rollsOn ? [i.id, userId, i.item, i.enhance, i.slot, now, i.element ?? null, rollJson(i.roll)] : [i.id, userId, i.item, i.enhance, i.slot, now, i.element ?? null];
/** ค่าสุ่มของของที่สวมอยู่ ช่อง → ค่าสุ่ม (ส่งให้ gearOf) · ไม่มีค่าสุ่ม = ไม่ใส่ช่องนั้น */
export function rollsOf(insts: ItemInst[]): Partial<Record<SlotKey, GearRoll>> {
  const out: Partial<Record<SlotKey, GearRoll>> = {};
  for (const i of insts) if (i.slot && i.roll) out[i.slot] = i.roll;
  return out;
}

/**
 * คำสั่งบันทึกอุปกรณ์ของผู้เล่น 1 คน (ใส่ใน db.batch เดียวกับการบันทึกอื่น = ทั้งหมดหรือไม่ทำเลย) ลำดับสำคัญ:
 *  1) ถอดทุกช่องของผู้เล่นใน DB ก่อน → 2) ค่อยใส่แต่ละชิ้นพร้อมช่องใหม่ จึงไม่ชน unique index (owner_id, slot) ตอนสลับของ
 * upsert ตามรหัส: อัปเดตแค่เจ้าของ/ช่อง — **ไม่แตะ enhance ของแถวที่มีอยู่** (ค่า enhance เขียนเฉพาะตอนตีบวกหรือแถวใหม่)
 * ถ้ายังไม่แปลง (gearV = 0): ล้างจำนวนอุปกรณ์เดิมใน inventory ใน batch เดียวกัน
 */
export function gearStatements(db: D1Like, userId: string, insts: ItemInst[], gearV: number, now: number, removed: Iterable<string> = [], rollsOn: boolean = rollsEnabled()): D1Stmt[] {
  const out: D1Stmt[] = [db.prepare("UPDATE item_instances SET slot = NULL WHERE owner_id = ? AND slot IS NOT NULL").bind(userId)];
  const del = db.prepare("DELETE FROM item_instances WHERE id = ? AND owner_id = ?");
  for (const id of removed) out.push(del.bind(id, userId));
  const up = db.prepare(upsertInstSql(rollsOn));
  for (const i of insts) out.push(up.bind(...upsertInstArgs(userId, i, now, rollsOn)));
  if (gearV === 0) {   // ก้อนละไม่เกิน GEAR_IN_CHUNK id ใน batch เดียวกัน (ยังเป็น transaction เดียว) — ห้ามผูกทั้งรายการในคำสั่งเดียว (เกิน 100 ตัวแปร D1)
    for (let i = 0; i < GEAR_ITEM_IDS.length; i += GEAR_IN_CHUNK) {
      const part = GEAR_ITEM_IDS.slice(i, i + GEAR_IN_CHUNK);
      out.push(db.prepare(`UPDATE inventory SET count = 0 WHERE user_id = ? AND item IN (${part.map(() => "?").join(",")})`).bind(userId, ...part));
    }
  }
  return out;
}
