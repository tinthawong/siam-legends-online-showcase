// สัตว์เลี้ยงของบัญชี (ระบบเต็ม · shared/petSystemConfig.ts) — คำสั่ง D1 ทั้งหมดอยู่ที่นี่ · ตาราง: migrations_pending/0034_pet_roster.sql
// ยังไม่รัน migration = ทุกฟังก์ชันคืน null/ok:false เงียบ ๆ (ไม่พัง) · ทุกคำสั่งแก้ข้อมูลมี WHERE user_id (เจ้าของ) เสมอ · ฟังก์ชันรับ PDb (D1 หรือ SQLite ในเทสต์)
import { PET_FOODS, PET_RANGE_DEFAULT, PET_RARITY_ALL, PET_SLOTS_BASE, PET_SLOTS_MAX, petFoodById, type PetErrorCode } from "../../shared/petSystemConfig";
import { applyFeed, rangeUnlocked, type FeedResult } from "../../shared/petSystem";
import { petById } from "../../shared/petConfig";
import type { PDb } from "./premiumStore";

export interface PetRow {
  id: number; kind: string; name: string; hunger: number; level: number; exp: number;
  out: boolean; auto: boolean; range: number; mask: number; day: number; dayItems: number; totalItems: number; expiresAt: number; createdAt: number;
}
export interface Roster { pets: PetRow[]; foods: Record<string, number>; extraSlots: number }

interface RawRow { id: number; kind: string; name: string; hunger: number; level: number; exp: number; is_out: number; auto_pick: number; range_idx: number; rar_mask: number; day: number; day_items: number; total_items: number; expires_at: number; created_at: number }
const COLS = "id, kind, name, hunger, level, exp, is_out, auto_pick, range_idx, rar_mask, day, day_items, total_items, expires_at, created_at";
const toRow = (r: RawRow): PetRow => ({ id: r.id, kind: r.kind, name: r.name, hunger: r.hunger, level: r.level, exp: r.exp, out: r.is_out === 1, auto: r.auto_pick === 1, range: r.range_idx, mask: r.rar_mask, day: r.day, dayItems: r.day_items, totalItems: r.total_items, expiresAt: r.expires_at, createdAt: r.created_at });

/** วัน (เวลาไทย UTC+7) เป็นเลขวันตั้งแต่ epoch — ใช้รีเซ็ตตัวนับ "วันนี้" */
export const thaiDay = (now: number): number => Math.floor((now + 7 * 3_600_000) / 86_400_000);
/** ช่องสัตว์ทั้งหมดของบัญชี */
export const slotsOf = (extra: number): number => Math.min(PET_SLOTS_MAX, PET_SLOTS_BASE + Math.max(0, extra));

export async function petRosterReady(db: PDb): Promise<boolean> {
  try { await db.prepare("SELECT 1 AS x FROM pet_roster LIMIT 1").first(); await db.prepare("SELECT 1 AS x FROM pet_food LIMIT 1").first(); await db.prepare("SELECT 1 AS x FROM pet_account LIMIT 1").first(); return true; } catch { return false; }
}

/** อ่านทั้งหมดของบัญชี · null = ตารางยังไม่มี/อ่านไม่ได้ */
export async function loadRoster(db: PDb, userId: string): Promise<Roster | null> {
  try {
    const pets = await db.prepare(`SELECT ${COLS} FROM pet_roster WHERE user_id = ? ORDER BY id`).bind(userId).all<RawRow>();
    const food = await db.prepare("SELECT food, count FROM pet_food WHERE user_id = ? AND count > 0").bind(userId).all<{ food: string; count: number }>();
    const acc = await db.prepare("SELECT extra_slots FROM pet_account WHERE user_id = ?").bind(userId).first<{ extra_slots: number }>();
    const foods: Record<string, number> = {};
    for (const f of food.results) if (petFoodById(f.food)) foods[f.food] = f.count;
    return { pets: pets.results.map(toRow), foods, extraSlots: acc?.extra_slots ?? 0 };
  } catch { return null; }
}

export type GrantResult = { ok: true; id: number } | { ok: false; code: PetErrorCode };
/** ตั้งเวลาหมดอายุของสัตว์ (บัตรสัตว์ต่ออายุ) · คืน true = แก้แล้ว */
export async function setExpiry(db: PDb, userId: string, id: number, expiresAt: number): Promise<boolean> {
  try { const r = await db.batch([db.prepare("UPDATE pet_roster SET expires_at = ?1 WHERE id = ?2 AND user_id = ?3").bind(expiresAt, id, userId)]); return (r[0]?.meta?.changes ?? 0) >= 1; } catch { return false; }
}

/** ได้สัตว์ตัวใหม่ (เรียกจาก server หลังซื้อ/แจกเท่านั้น) · ช่องเต็ม = SLOTS_FULL · ชนิดที่ไม่มีในทะเบียน = BAD_REQUEST */
export async function grantPet(db: PDb, userId: string, kind: string, now: number, name = "", expiresAt = 0): Promise<GrantResult> {
  const def = petById(kind);
  if (!def) return { ok: false, code: "BAD_REQUEST" };
  const ro = await loadRoster(db, userId);
  if (!ro) return { ok: false, code: "NOT_READY" };
  if (ro.pets.length >= slotsOf(ro.extraSlots)) return { ok: false, code: "SLOTS_FULL" };
  try {
    // INSERT ... SELECT ที่นับช่องซ้ำในคำสั่งเดียว กันสองคำขอพร้อมกันเกินช่อง
    const cap = slotsOf(ro.extraSlots);
    const r = await db.batch([db.prepare("INSERT INTO pet_roster (user_id, kind, name, range_idx, rar_mask, expires_at, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT COUNT(*) FROM pet_roster WHERE user_id = ?1) < ?8")
      .bind(userId, kind, (name || def.name).slice(0, 30), PET_RANGE_DEFAULT, PET_RARITY_ALL, expiresAt, now, cap)]);
    if ((r[0]?.meta?.changes ?? 0) < 1) return { ok: false, code: "SLOTS_FULL" };
    const row = await db.prepare("SELECT id FROM pet_roster WHERE user_id = ? ORDER BY id DESC LIMIT 1").bind(userId).first<{ id: number }>();
    return { ok: true, id: row?.id ?? 0 };
  } catch { return { ok: false, code: "ERROR" }; }
}

/** เกมเดิมมีสัตว์ตัวเดียว (characters.pet / pet_name): บัญชีที่ยังไม่มีสัตว์ในรายการ → สร้างจากข้อมูลเดิม 1 ตัว (ครั้งเดียว) แล้วให้ออกมาอยู่ข้างนอก */
export async function seedFromLegacy(db: PDb, userId: string, kind: string | null, name: string | null, now: number, expiresAt = 0): Promise<boolean> {
  if (!kind || !petById(kind)) return false;
  const g = await grantPet(db, userId, kind, now, name ?? "", expiresAt);
  if (!g.ok) return false;
  await setOut(db, userId, g.id, true);
  return true;
}

/** ออกมา/เก็บเข้ากระเป๋า: ออกได้ทีละตัว (ตัวอื่นถูกเก็บให้) · ตัวที่หมดอายุออกมาไม่ได้ */
export async function setOut(db: PDb, userId: string, id: number, out: boolean, now = Date.now()): Promise<boolean> {
  try {
    if (!out) { const r = await db.batch([db.prepare("UPDATE pet_roster SET is_out = 0 WHERE id = ?1 AND user_id = ?2").bind(id, userId)]); return (r[0]?.meta?.changes ?? 0) >= 1; }
    const r = await db.batch([
      db.prepare("UPDATE pet_roster SET is_out = 0 WHERE user_id = ?1 AND is_out = 1 AND id <> ?2").bind(userId, id),
      db.prepare("UPDATE pet_roster SET is_out = 1 WHERE id = ?1 AND user_id = ?2 AND (expires_at = 0 OR expires_at > ?3)").bind(id, userId, now),
    ]);
    return (r[1]?.meta?.changes ?? 0) >= 1;
  } catch { return false; }
}

export async function renamePet(db: PDb, userId: string, id: number, name: string): Promise<boolean> {
  try { const r = await db.batch([db.prepare("UPDATE pet_roster SET name = ?1 WHERE id = ?2 AND user_id = ?3").bind(name, id, userId)]); return (r[0]?.meta?.changes ?? 0) >= 1; } catch { return false; }
}

export interface PetPrefs { auto?: boolean; range?: number; mask?: number }
/** ตั้งค่าการเก็บของ · ระยะที่ยังไม่ปลดล็อก (สนิทไม่ถึง) = LOCKED_RANGE */
export async function setPrefs(db: PDb, userId: string, id: number, pf: PetPrefs): Promise<{ ok: true } | { ok: false; code: PetErrorCode }> {
  try {
    const row = await db.prepare(`SELECT ${COLS} FROM pet_roster WHERE id = ? AND user_id = ?`).bind(id, userId).first<RawRow>();
    if (!row) return { ok: false, code: "NOT_FOUND" };
    const cur = toRow(row);
    const auto = pf.auto ?? cur.auto, range = pf.range ?? cur.range, mask = pf.mask ?? cur.mask;
    if (!Number.isInteger(range) || range < 0 || range > 2 || !Number.isInteger(mask) || mask < 0 || mask > PET_RARITY_ALL) return { ok: false, code: "BAD_REQUEST" };
    if (pf.range !== undefined && !rangeUnlocked(range, cur.level)) return { ok: false, code: "LOCKED_RANGE" };
    await db.batch([db.prepare("UPDATE pet_roster SET auto_pick = ?1, range_idx = ?2, rar_mask = ?3 WHERE id = ?4 AND user_id = ?5").bind(auto ? 1 : 0, range, mask, id, userId)]);
    return { ok: true };
  } catch { return { ok: false, code: "ERROR" }; }
}

export type FeedOutcome = { ok: true; result: FeedResult; pet: PetRow } | { ok: false; code: PetErrorCode };
/** ให้อาหาร: ตรวจอาหารพอ/ยังไม่อิ่มเต็ม → ปรับสัตว์ + หักอาหารใน batch เดียว (เงื่อนไขซ้อนกัน: หักอาหารได้เฉพาะเมื่อสัตว์ถูกปรับแล้ว) · ชนกับการเปลี่ยนค่าพร้อมกัน = ERROR (ลองใหม่) */
export async function feedPet(db: PDb, userId: string, id: number, foodId: string, qty: number, hungerNow?: number): Promise<FeedOutcome> {
  const food = petFoodById(foodId);
  if (!food || !Number.isInteger(qty) || qty < 1) return { ok: false, code: "BAD_REQUEST" };
  try {
    const raw = await db.prepare(`SELECT ${COLS} FROM pet_roster WHERE id = ? AND user_id = ?`).bind(id, userId).first<RawRow>();
    if (!raw) return { ok: false, code: "NOT_FOUND" };
    const pet = toRow(raw);
    if (hungerNow !== undefined) pet.hunger = Math.max(0, Math.min(100, hungerNow));   // ความอิ่มสดในหน่วยความจำ (ยังไม่ได้เขียนลง D1)
    if (pet.hunger >= 100) return { ok: false, code: "FULL_ALREADY" };
    const have = await db.prepare("SELECT count FROM pet_food WHERE user_id = ? AND food = ?").bind(userId, food.id).first<{ count: number }>();
    if ((have?.count ?? 0) < qty) return { ok: false, code: "NOT_ENOUGH_FOOD" };
    const res = applyFeed(pet, food, qty);
    const r = await db.batch([
      db.prepare("UPDATE pet_roster SET hunger = ?1, level = ?2, exp = ?3 WHERE id = ?4 AND user_id = ?5 AND level = ?6 AND exp = ?7 AND EXISTS (SELECT 1 FROM pet_food WHERE user_id = ?5 AND food = ?8 AND count >= ?9)")
        .bind(res.hunger, res.level, res.exp, id, userId, raw.level, raw.exp, food.id, qty),
      db.prepare("UPDATE pet_food SET count = count - ?1 WHERE user_id = ?2 AND food = ?3 AND count >= ?1 AND EXISTS (SELECT 1 FROM pet_roster WHERE id = ?4 AND user_id = ?2 AND hunger = ?5 AND level = ?6 AND exp = ?7)")
        .bind(qty, userId, food.id, id, res.hunger, res.level, res.exp),
    ]);
    if ((r[0]?.meta?.changes ?? 0) < 1 || (r[1]?.meta?.changes ?? 0) < 1) return { ok: false, code: "ERROR" };
    return { ok: true, result: res, pet: { ...pet, hunger: res.hunger, level: res.level, exp: res.exp } };
  } catch { return { ok: false, code: "ERROR" }; }
}

/** เพิ่มอาหารให้บัญชี (เรียกจาก server หลังซื้อ/ดรอป/ได้รางวัลเท่านั้น) */
export async function grantFood(db: PDb, userId: string, foodId: string, n: number): Promise<boolean> {
  if (!petFoodById(foodId) || !Number.isInteger(n) || n < 1 || n > 10_000) return false;
  try { await db.batch([db.prepare("INSERT INTO pet_food (user_id, food, count) VALUES (?1, ?2, ?3) ON CONFLICT (user_id, food) DO UPDATE SET count = count + ?3").bind(userId, foodId, n)]); return true; } catch { return false; }
}

/** เพิ่มช่องสัตว์ที่ปลดล็อก (สูงสุด PET_SLOTS_MAX รวม) */
export async function grantSlot(db: PDb, userId: string): Promise<boolean> {
  try {
    const max = PET_SLOTS_MAX - PET_SLOTS_BASE;
    const r = await db.batch([db.prepare("INSERT INTO pet_account (user_id, extra_slots) VALUES (?1, 1) ON CONFLICT (user_id) DO UPDATE SET extra_slots = extra_slots + 1 WHERE extra_slots < ?2").bind(userId, max)]);
    return (r[0]?.meta?.changes ?? 0) >= 1;
  } catch { return false; }
}

export interface PetProgress { id: number; hunger: number; day: number; dayItems: number; totalItems: number }
/** บันทึกความอิ่ม/ตัวนับ (autosave ทุก ~60 วิ และตอนออก: เขียนเฉพาะตัวที่เปลี่ยน) */
export async function saveProgress(db: PDb, userId: string, rows: PetProgress[]): Promise<boolean> {
  if (!rows.length) return true;
  try {
    await db.batch(rows.map((r) => db.prepare("UPDATE pet_roster SET hunger = ?1, day = ?2, day_items = ?3, total_items = ?4 WHERE id = ?5 AND user_id = ?6")
      .bind(Math.max(0, Math.min(100, Math.floor(r.hunger))), r.day, r.dayItems, r.totalItems, r.id, userId)));
    return true;
  } catch { return false; }
}

export { PET_FOODS };
