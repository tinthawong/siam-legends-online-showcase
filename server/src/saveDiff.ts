// แผนบันทึกผู้เล่นลง D1 แบบ "เขียนเฉพาะส่วนที่เปลี่ยน" (ลดแถวเขียนของ D1) — ฟังก์ชันล้วน ไม่มี network ทดสอบด้วย tools/test_save_diff.ts
// หลักการ: ไม่ติดธง dirty ที่จุดที่ข้อมูลเปลี่ยน (พลาดง่าย) แต่ตอน save เทียบสถานะปัจจุบันกับ "snapshot ของสิ่งที่เขียนสำเร็จล่าสุด"
//   · ลืมจุดไหนไม่ได้ (เทียบทั้งตัว) · เทียบพลาด = เขียนซ้ำเกิน ไม่ใช่ไม่บันทึก
//   · ไม่แน่ใจว่า snapshot ถูก (ไม่มี / เพิ่งล้ม / ถึงรอบซ่อมตัวเอง / หลุด / วาป) → เขียนเต็มแบบเดิมทั้งหมด (full)
// ข้อห้าม: แก้ SQL/รูปแบบข้อมูลใน D1 ไม่ได้ (ไม่มี migration) — ใช้คำสั่งชุดเดียวกับของเดิมทุกคำสั่ง
import type { QuestLog } from "../../shared/quests";
import { upsertInstArgs, upsertInstSql, equipOf, gearStatements, isGear, type D1Like, type D1Stmt, type ItemInst } from "./gearStore";

/** ซ่อมตัวเอง (30 นาที): เขียนเต็ม (ไม่ใช้ snapshot) ทุกกี่ ms ต่อผู้เล่น กัน snapshot ผิดที่เทสต์ไม่เจอ */
// ปรับจาก 30 นาที → 6 ชั่วโมง (2026-10-14): รอบซ่อมเขียน "ทุกชิ้นอุปกรณ์" ใหม่ทุกครั้ง · คนเก็บอุปกรณ์เป็นพัน ๆ ชิ้น = หลายพันแถวต่อ 30 นาที ทำให้ D1 rows written ทะลุโควตา (save ที่ล้ม/หลุด/วาป ยังเขียนเต็มเองอยู่แล้ว)
export const HEAL_EVERY_MS = 6 * 60 * 60_000;

export const UPDATE_CHARACTER_SQL =
  "UPDATE characters SET level_at = CASE WHEN level IS NOT ?1 THEN ?16 ELSE level_at END, level = ?1, exp = ?2, x = ?3, y = ?4, money = ?5, str = ?6, agi = ?7, vit = ?8, int = ?9, dex = ?10, luk = ?11, stat_points = ?12, quests = ?13, equip = ?14, gear_v = 1, map = ?15, updated_at = ?16 WHERE user_id = ?17";   // level_at = เวลาที่ถึงเลเวลปัจจุบัน (ตัดสินอันดับเมื่อเลเวล/EXP เท่ากัน ใครถึงก่อนอยู่บน · migration 0055 · ผู้เล่นแจ้ง 2026-11-03 เดิมเรียงตามชื่อ) · SET ฝั่งขวาเห็นค่าเดิมของแถว
export const UPSERT_STACK_SQL = "INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count";
/** กองที่เหลือ 0 = ลบแถว (ตรวจบั๊ก 2026-11-15: เดิม upsert เป็น 0 ค้าง 61,812 แถว ทุกที่อ่านแบบ count > 0 / ไม่มีแถว = 0 อยู่แล้ว) */
export const DELETE_STACK_SQL = "DELETE FROM inventory WHERE user_id = ? AND item = ?";
const UNEQUIP_ONE_SQL = "UPDATE item_instances SET slot = NULL WHERE id = ? AND owner_id = ?";
const DELETE_INST_SQL = "DELETE FROM item_instances WHERE id = ? AND owner_id = ?";

/** ส่วนของ Player ที่บันทึกลง D1 (structural: MapRoom.Player ใช้ได้ตรง ๆ) */
export interface SaveSource {
  userId: string; level: number; exp: number; x: number; y: number; money: number;
  st: { str: number; agi: number; vit: number; int: number; dex: number; luk: number };
  points: number; quests: QuestLog; mapId: string;
  items: ItemInst[]; inv: Map<string, number>; gearV: number; gearRemoved: Set<string>;
}

/** สิ่งที่เขียนสำเร็จล่าสุด: แถว characters (เป็นข้อความ JSON ไม่รวม updated_at) · จำนวนกองของ (เฉพาะ > 0) · ช่องของแต่ละ instance */
export interface Snapshot { row: string; inv: Record<string, number>; inst: Record<string, string | null> }
export type SaveMode = "full" | "diff";
export interface SavePlan { stmts: D1Stmt[]; next: Snapshot; mode: SaveMode; removed: string[] }

const rowOf = (p: SaveSource): string =>
  JSON.stringify([p.level, p.exp, p.x, p.y, p.money, p.st.str, p.st.agi, p.st.vit, p.st.int, p.st.dex, p.st.luk, p.points, JSON.stringify(p.quests), JSON.stringify(equipOf(p.items)), p.mapId]);

/** กองของที่ไม่ใช่อุปกรณ์ ตามที่ save เขียน (รวมกอง 0) */
const stacksOf = (p: SaveSource): [string, number][] => [...p.inv].filter(([item]) => !isGear(item));

/** snapshot จากสถานะปัจจุบัน (ใช้หลัง batch สำเร็จ) · กองที่ count ≤ 0 ถือเท่ากับ "ไม่มี" */
export function snapshotOf(p: SaveSource): Snapshot {
  const inv: Record<string, number> = {};
  for (const [item, count] of stacksOf(p)) if (count > 0) inv[item] = count;
  const inst: Record<string, string | null> = {};
  for (const i of p.items) inst[i.id] = i.slot;
  return { row: rowOf(p), inv, inst };
}

/**
 * สร้างคำสั่งบันทึกของผู้เล่น 1 คน
 *  - full  = ชุดเดิมทั้งหมด (แถว characters + ทุกกองของ + ถอดทุกช่องแล้ว upsert ทุกชิ้น + ล้างอุปกรณ์เดิมถ้า gear_v = 0)
 *  - diff  = เฉพาะส่วนต่างจาก snap · ถ้า snap ไม่มี หรือ gear_v = 0 จะใช้ full เสมอ
 */
export function planSave(db: D1Like, p: SaveSource, snap: Snapshot | null, mode: SaveMode, now: number): SavePlan {
  const removed = [...p.gearRemoved];
  const next = snapshotOf(p);
  const charStmt = () => db.prepare(UPDATE_CHARACTER_SQL).bind(p.level, p.exp, p.x, p.y, p.money, p.st.str, p.st.agi, p.st.vit, p.st.int, p.st.dex, p.st.luk, p.points, JSON.stringify(p.quests), JSON.stringify(equipOf(p.items)), p.mapId, now, p.userId);
  const upS = db.prepare(UPSERT_STACK_SQL), del0 = db.prepare(DELETE_STACK_SQL);
  const stack = { bind: (uid: string, item: string, count: number) => (count > 0 ? upS.bind(uid, item, count) : del0.bind(uid, item)) };

  if (mode === "full" || !snap || p.gearV === 0) {
    return { mode: "full", removed, next, stmts: [charStmt(), ...stacksOf(p).map(([item, count]) => stack.bind(p.userId, item, count)), ...gearStatements(db, p.userId, p.items, p.gearV, now, removed)] };
  }

  const stmts: D1Stmt[] = [];
  if (next.row !== snap.row) stmts.push(charStmt());

  // กองของ: เขียนเฉพาะที่จำนวนต่างจาก snapshot (ไม่มี = 0) · ลดเป็น 0 = ลบแถว
  const cur = new Map(stacksOf(p).map(([item, count]) => [item, count > 0 ? count : 0]));
  for (const item of new Set([...Object.keys(snap.inv), ...cur.keys()])) {
    const c = cur.get(item) ?? 0;
    if (c !== (snap.inv[item] ?? 0)) stmts.push(stack.bind(p.userId, item, c));
  }

  // อุปกรณ์: ลบ → ถอดชิ้นที่ช่องเปลี่ยน (ว่างช่องก่อน กัน unique ชน) → ใส่ชิ้นใหม่/ชิ้นที่สวมช่องใหม่
  const ids = new Set(p.items.map((i) => i.id));
  const del = new Set(removed);
  for (const id of Object.keys(snap.inst)) if (!ids.has(id)) del.add(id);
  for (const id of del) stmts.push(db.prepare(DELETE_INST_SQL).bind(id, p.userId));
  const unequip = db.prepare(UNEQUIP_ONE_SQL), up = db.prepare(upsertInstSql());
  const ups: ItemInst[] = [];
  for (const i of p.items) {
    const had = i.id in snap.inst, old = had ? snap.inst[i.id] : null;
    if (had && old === i.slot) continue;
    if (had && old !== null) stmts.push(unequip.bind(i.id, p.userId));   // ออกจากช่องเดิมก่อนเสมอ
    if (!had || i.slot !== null) ups.push(i);                            // ชิ้นใหม่ หรือเข้าช่องใหม่ (ถอดอย่างเดียว = จบที่ UPDATE ข้างบน)
  }
  for (const i of ups) stmts.push(up.bind(...upsertInstArgs(p.userId, i, now)));
  return { mode: "diff", removed, next, stmts };
}
