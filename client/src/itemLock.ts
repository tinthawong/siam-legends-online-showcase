// ล็อกไอเทม: server เป็นผู้เก็บและบังคับ (QuestLog.locks · shared/itemLock.ts — ขาย/ทิ้ง/หลอมไม่ได้) · ฝั่งเครื่องเก็บสำเนาไว้แสดงผลทันที
// อุปกรณ์ล็อกรายชิ้น (id ชิ้น) · ของกองซ้อน (วัตถุดิบ/ยา) ล็อกทั้งชนิด · ค่าของแต่ละตัวละครมาจาก server เท่านั้น
import { lockKey } from "../../shared/itemLock";
import type { ClientMsg } from "../../shared/protocol";

const KEY = "itemLocks";   // คีย์เดิมในเครื่อง: ไม่ใช้แล้ว ลบทิ้ง
// เดิมเขียนสำเนาค่าล็อกของ server ลงคีย์นี้ (คีย์เดียวทั้งเครื่อง) แล้วส่ง item_lock_sync ตอน server ยังไม่มีค่า (= ตัวละครที่เพิ่งสร้างทุกตัว)
// → ตัวละครใหม่ในเครื่องเดียวกันได้ล็อกของตัวอื่นไปด้วย ขายยา/วัตถุดิบไม่ได้ · ตัวละครเก่าย้ายค่าขึ้น server ไปแล้วตั้งแต่ 2026-10-19 และรีเซ็ตข้อมูลไปแล้ว
// ตอนนี้สำเนาอยู่ในหน่วยความจำอย่างเดียว · server ยังไม่มีค่า = ไม่มีล็อก (ตรวจบั๊ก 2026-11-15)
let cache = new Set<string>(), sender: ((m: ClientMsg) => void) | null = null;
const read = (): Set<string> => cache;
const dropLegacy = () => { try { localStorage.removeItem(KEY); } catch { /* ไม่มี storage = ข้าม */ } };
const changed = () => document.dispatchEvent(new CustomEvent("item-locks-changed"));   // กระเป๋าวาดไอคอนล็อกใหม่ (main.ts)

export { lockKey };
export const isLocked = (item: string, instId?: string | null): boolean => read().has(lockKey(item, instId));
export function setLocked(item: string, instId: string | null | undefined, on: boolean): void {
  const k = lockKey(item, instId), s = read();
  if (on) s.add(k); else s.delete(k);
  sender?.({ t: "item_lock", item, ...(instId ? { inst: instId } : {}), on });   // server บันทึก/บังคับจริง
}
export const toggleLocked = (item: string, instId?: string | null): boolean => { const on = !isLocked(item, instId); setLocked(item, instId, on); return on; };

/** ช่องทางส่งคำสั่งให้ server (GameScene ตั้งตอนเริ่ม) */
export function bindLockSender(send: (m: ClientMsg) => void): void { sender = send; }
/** ค่าล็อกจาก server (welcome / quests) · undefined = ตัวละครนี้ยังไม่เคยล็อกอะไร */
export function applyServerLocks(keys: readonly string[] | undefined): void {
  dropLegacy();
  const next = new Set(keys ?? []), cur = read();
  if (next.size === cur.size && [...next].every((k) => cur.has(k))) return;
  cache = next; changed();
}
