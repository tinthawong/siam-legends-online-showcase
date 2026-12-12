// อ่านสัตว์เลี้ยงของตัวละครจาก D1 (คอลัมน์ characters.pet · migrations_pending/0021_pet.sql) — อ่านอย่างเดียว ไม่มีโค้ดเขียน
import type { D1Like } from "./gearStore";
import { petById } from "../../shared/petConfig";

/** คืนรหัสสัตว์ที่มีอยู่ในทะเบียน หรือ null · คอลัมน์ยังไม่มี/ล้มเหลว = null (ไม่พัง ไม่รบกวนการเข้าเกม) */
export async function loadPet(db: D1Like, userId: string): Promise<string | null> {
  try {
    const row = await db.prepare("SELECT pet FROM characters WHERE user_id = ?").bind(userId).first<{ pet: string | null }>();
    return petById(row?.pet) ? (row!.pet as string) : null;
  } catch { return null; }
}

/** สัตว์ + ชื่อที่ตั้ง (คอลัมน์ pet_name ยังไม่มี = ลองอ่านแค่ pet) */
export async function loadPetFull(db: D1Like, userId: string): Promise<{ pet: string | null; name: string | null }> {
  try {
    const row = await db.prepare("SELECT pet, pet_name FROM characters WHERE user_id = ?").bind(userId).first<{ pet: string | null; pet_name: string | null }>();
    return { pet: petById(row?.pet) ? (row!.pet as string) : null, name: row?.pet_name ?? null };
  } catch { return { pet: await loadPet(db, userId), name: null }; }
}
/** บันทึกชื่อ (best-effort: ยังไม่ได้รัน migration = ล้ม ไม่แจ้ง · ชื่ออยู่ในหน่วยความจำ/เครื่องผู้เล่นต่อ) */
export async function savePetName(db: D1Like, userId: string, name: string): Promise<boolean> {
  try { await db.prepare("UPDATE characters SET pet_name = ? WHERE user_id = ?").bind(name, userId).first(); return true; } catch { return false; }
}

/** บันทึกสัตว์ที่สวมอยู่ (server เรียกหลังตรวจสิทธิ์แล้วเท่านั้น · ล้มเหลว = false) */
export async function savePet(db: D1Like, userId: string, pet: string): Promise<boolean> {
  if (!petById(pet)) return false;
  try { await db.prepare("UPDATE characters SET pet = ? WHERE user_id = ?").bind(pet, userId).first(); return true; } catch { return false; }
}
