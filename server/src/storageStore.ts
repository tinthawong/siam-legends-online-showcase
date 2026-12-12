// คลังฝากของรวมของบัญชี: คำสั่ง D1 ทั้งหมด (ตาราง account_storage ใน migrations_pending/0029_account_storage.sql · ยังไม่รัน = ทุกฟังก์ชันอ่านคืน null)
// ฝาก/เบิก = D1 batch เดียว (ทั้งหมดหรือไม่ทำเลย) · จำนวนของในกระเป๋าตั้งเป็นค่าสัมบูรณ์จากหน่วยความจำห้อง (แบบเดียวกับตลาด)
import type { StorageRow } from "../../shared/protocol";
import type { PDb, PStmt } from "./premiumStore";
import { instInsert, instJson, parseInst, type GearSnap } from "./marketStore";

const GUARD_IF = (cond: string) => `INSERT INTO storage_guard (ok) SELECT NULL WHERE ${cond}`;
const UPSERT_STACK_INV = "INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count";

export interface SRow { id: number; kind: string; item: string; qty: number; inst: string | null; by_cls?: string | null; by_name?: string | null }
/** ผู้ฝาก (ใส่ป้ายบนช่อง) — ใช้เมื่อรัน migration 0039 แล้วเท่านั้น (v2) */
export interface DepositBy { cls: string | null; name: string }

/** null = ไม่มีตาราง (ยังไม่รัน migration) */
export async function storageRows(db: PDb, userId: string): Promise<SRow[] | null> {
  try { return (await db.prepare("SELECT id, kind, item, qty, inst, by_cls, by_name FROM account_storage WHERE user_id = ? ORDER BY id").bind(userId).all<SRow>()).results; } catch { /* ยังไม่มีคอลัมน์ผู้ฝาก (ไม่ได้รัน 0039) → อ่านแบบเดิม */ }
  try { return (await db.prepare("SELECT id, kind, item, qty, inst FROM account_storage WHERE user_id = ? ORDER BY id").bind(userId).all<SRow>()).results; } catch { return null; }
}
/** undefined = อ่านไม่ได้ · null = ไม่มีแถวนี้ (หรือไม่ใช่ของบัญชีนี้) */
export async function storageRow(db: PDb, userId: string, id: number): Promise<SRow | null | undefined> {
  try { return (await db.prepare("SELECT id, kind, item, qty, inst, by_cls, by_name FROM account_storage WHERE id = ? AND user_id = ?").bind(id, userId).first<SRow>()) ?? null; } catch { /* ยังไม่มีคอลัมน์ผู้ฝาก (ไม่ได้รัน 0039) → อ่านแบบเดิม */ }
  try { return (await db.prepare("SELECT id, kind, item, qty, inst FROM account_storage WHERE id = ? AND user_id = ?").bind(id, userId).first<SRow>()) ?? null; } catch { return undefined; }
}

export const storageView = (r: SRow): StorageRow => {
  const g = r.kind === "gear" ? parseInst(r.inst) : null;
  return { id: r.id, item: r.item, qty: r.qty, ...(r.by_cls ? { by: r.by_cls } : {}), ...(r.by_name ? { byName: r.by_name } : {}), ...(g ? { enhance: g.enhance, q: g.roll?.q ?? 0, element: g.element ?? null, roll: g.roll ?? null, origin: g.origin ?? null } : {}) };
};
export const rowSnap = (r: SRow): GearSnap | null => (r.kind === "gear" ? parseInst(r.inst) : null);

/** ฝากของซ้อนกอง: ตรวจที่ว่าง (ชนิดใหม่ต้องมีแถวเหลือ) → เพิ่มจำนวนในคลัง → ตั้งจำนวนคงเหลือในกระเป๋า */
export function putStackStatements(db: PDb, a: { userId: string; owner?: string; item: string; qty: number; stackAfter: number; max: number; now: number; by?: DepositBy }): PStmt[] {
  const upsert = a.by
    ? db.prepare("INSERT INTO account_storage (user_id, kind, item, qty, inst, created_at, by_cls, by_name) VALUES (?, 'stack', ?, ?, NULL, ?, ?, ?) ON CONFLICT (user_id, item) WHERE kind = 'stack' DO UPDATE SET qty = qty + excluded.qty, by_cls = excluded.by_cls, by_name = excluded.by_name").bind(a.owner ?? a.userId, a.item, a.qty, a.now, a.by.cls, a.by.name)
    : db.prepare("INSERT INTO account_storage (user_id, kind, item, qty, inst, created_at) VALUES (?, 'stack', ?, ?, NULL, ?) ON CONFLICT (user_id, item) WHERE kind = 'stack' DO UPDATE SET qty = qty + excluded.qty").bind(a.owner ?? a.userId, a.item, a.qty, a.now);
  return [
    db.prepare(GUARD_IF("NOT EXISTS (SELECT 1 FROM account_storage WHERE user_id = ?1 AND kind = 'stack' AND item = ?2) AND (SELECT COUNT(*) FROM account_storage WHERE user_id = ?1) >= ?3")).bind(a.owner ?? a.userId, a.item, a.max),
    upsert,
    db.prepare(UPSERT_STACK_INV).bind(a.userId, a.item, a.stackAfter),
  ];
}

/** ฝากอุปกรณ์: ตรวจที่ว่าง → เอาชิ้นออกจากกระเป๋า (ต้องไม่ได้สวม) → เก็บสำเนาข้อมูลชิ้นนั้นเข้าคลัง */
export function putGearStatements(db: PDb, a: { userId: string; owner?: string; instId: string; snap: GearSnap; max: number; now: number; by?: DepositBy }): PStmt[] {
  const ins = a.by
    ? db.prepare("INSERT INTO account_storage (user_id, kind, item, qty, inst, created_at, by_cls, by_name) VALUES (?, 'gear', ?, 1, ?, ?, ?, ?)").bind(a.owner ?? a.userId, a.snap.item, instJson(a.snap), a.now, a.by.cls, a.by.name)
    : db.prepare("INSERT INTO account_storage (user_id, kind, item, qty, inst, created_at) VALUES (?, 'gear', ?, 1, ?, ?)").bind(a.owner ?? a.userId, a.snap.item, instJson(a.snap), a.now);
  return [
    db.prepare(GUARD_IF("(SELECT COUNT(*) FROM account_storage WHERE user_id = ?) >= ?")).bind(a.owner ?? a.userId, a.max),
    db.prepare("DELETE FROM item_instances WHERE id = ? AND owner_id = ? AND slot IS NULL").bind(a.instId, a.userId),
    db.prepare(GUARD_IF("changes() = 0")),
    ins,
  ];
}

/** เบิกของซ้อนกอง: ลดจำนวนในคลัง (เบิกหมด = ลบแถว · เงื่อนไขต้องตรงกับจำนวนที่อ่านมา) → ตั้งจำนวนในกระเป๋า */
export function takeStackStatements(db: PDb, a: { userId: string; owner?: string; row: SRow; qty: number; stackAfter: number }): PStmt[] {
  const out: PStmt[] = a.qty >= a.row.qty
    ? [db.prepare("DELETE FROM account_storage WHERE id = ? AND user_id = ? AND kind = 'stack' AND qty = ?").bind(a.row.id, a.owner ?? a.userId, a.row.qty)]
    : [db.prepare("UPDATE account_storage SET qty = qty - ? WHERE id = ? AND user_id = ? AND kind = 'stack' AND qty = ?").bind(a.qty, a.row.id, a.owner ?? a.userId, a.row.qty)];
  out.push(db.prepare(GUARD_IF("changes() = 0")));
  out.push(db.prepare(UPSERT_STACK_INV).bind(a.userId, a.row.item, a.stackAfter));
  return out;
}

/** เบิกอุปกรณ์: ลบแถวคลัง → สร้างชิ้นใหม่ในกระเป๋า (รหัสใหม่) */
export function takeGearStatements(db: PDb, a: { userId: string; owner?: string; rowId: number; newInstId: string; snap: GearSnap; now: number }): PStmt[] {
  return [
    db.prepare("DELETE FROM account_storage WHERE id = ? AND user_id = ? AND kind = 'gear'").bind(a.rowId, a.owner ?? a.userId),
    db.prepare(GUARD_IF("changes() = 0")),
    ...instInsert(db, a.userId, a.newInstId, a.snap, a.now),
  ];
}

// ---------- v2: ขยายช่อง + เบี้ยในคลัง (ตาราง storage_meta · migrations_pending/0039_storage_v2.sql) ----------
export interface StorageMetaRow { v2: boolean; extra: number; bei: number }
/** อ่านข้อมูลคลัง · ยังไม่มีตาราง (ไม่ได้รัน 0039) = v2:false (ขยาย/เบี้ยไม่ได้ ส่วนอื่นใช้ได้) */
export async function storageMeta(db: PDb, owner: string): Promise<StorageMetaRow> {
  try {
    const r = await db.prepare("SELECT extra, bei FROM storage_meta WHERE owner = ?").bind(owner).first<{ extra: number; bei: number }>();
    return { v2: true, extra: r?.extra ?? 0, bei: r?.bei ?? 0 };
  } catch { return { v2: false, extra: 0, bei: 0 }; }
}
const EXTRA_GUARD = "COALESCE((SELECT extra FROM storage_meta WHERE owner = ?1), 0) + ?2 > ?3";
const META_EXTRA_UP = "INSERT INTO storage_meta (owner, extra) VALUES (?1, ?2) ON CONFLICT (owner) DO UPDATE SET extra = extra + ?2";

/** ขยายช่องด้วยทอง: เกินเพดาน/ทองไม่พอ = ทั้ง batch ย้อนกลับ (ไม่หักทอง ไม่เพิ่มช่อง) */
export function expandGoldStatements(db: PDb, a: { userId: string; owner: string; step: number; maxExtra: number; cost: number }): PStmt[] {
  return [
    db.prepare(GUARD_IF(EXTRA_GUARD)).bind(a.owner, a.step, a.maxExtra),
    db.prepare("UPDATE characters SET gold = gold - ?1 WHERE user_id = ?2 AND gold >= ?1").bind(a.cost, a.userId),
    db.prepare(GUARD_IF("changes() = 0")),
    db.prepare(META_EXTRA_UP).bind(a.owner, a.step),
  ];
}
/** ขยายช่องด้วยบัตร: จำนวนบัตรที่เหลือตั้งเป็นค่าสัมบูรณ์จากหน่วยความจำห้อง (แบบเดียวกับฝากของ) */
export function expandCardStatements(db: PDb, a: { userId: string; owner: string; step: number; maxExtra: number; item: string; cardsAfter: number }): PStmt[] {
  return [
    db.prepare(GUARD_IF(EXTRA_GUARD)).bind(a.owner, a.step, a.maxExtra),
    db.prepare(UPSERT_STACK_INV).bind(a.userId, a.item, a.cardsAfter),
    db.prepare(META_EXTRA_UP).bind(a.owner, a.step),
  ];
}
/** ฝากเบี้ยเข้าคลัง: เกินเพดานคลัง = ย้อนกลับ · เบี้ยในกระเป๋าตั้งเป็นค่าสัมบูรณ์ (moneyAfter) */
export function moneyInStatements(db: PDb, a: { userId: string; owner: string; amount: number; max: number; moneyAfter: number }): PStmt[] {
  return [
    db.prepare(GUARD_IF("COALESCE((SELECT bei FROM storage_meta WHERE owner = ?1), 0) + ?2 > ?3")).bind(a.owner, a.amount, a.max),
    db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(a.moneyAfter, a.userId),
    db.prepare("INSERT INTO storage_meta (owner, bei) VALUES (?1, ?2) ON CONFLICT (owner) DO UPDATE SET bei = bei + ?2").bind(a.owner, a.amount),
  ];
}
/** ถอนเบี้ยออกจากคลัง: เบี้ยในคลังไม่พอ = ย้อนกลับ */
export function moneyOutStatements(db: PDb, a: { userId: string; owner: string; amount: number; moneyAfter: number }): PStmt[] {
  return [
    db.prepare(GUARD_IF("COALESCE((SELECT bei FROM storage_meta WHERE owner = ?1), 0) < ?2")).bind(a.owner, a.amount),
    db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(a.moneyAfter, a.userId),
    db.prepare("UPDATE storage_meta SET bei = bei - ?2 WHERE owner = ?1").bind(a.owner, a.amount),
  ];
}
