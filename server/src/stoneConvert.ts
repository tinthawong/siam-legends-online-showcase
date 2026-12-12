// เอาหินสี T (เขียว/ฟ้า/ม่วง/ส้ม T1..) ออกจากเกม เหลือแค่หินแดง (ผู้ใช้สั่ง 2026-10-30 "เอาหิน T ต่างๆออกจากเกมให้หมด ให้เหลือแค่หินแดง")
// ของเดิมของผู้เล่น: "หินทั้งหมด 20 หินรวมกัน = แดง 1 เม็ด" (ผู้ใช้สั่ง · รวมทุกสีทุก T · เศษที่ไม่ครบ 20 หายไปพร้อมหินสี)
// แปลงตอนเข้าเกม (index.ts /ws: หลังเตะห้องเก่าและบันทึกแล้ว ไม่มีห้องไหนถือกระเป๋าค้างในหน่วยความจำ) · กระเป๋า + คลัง (account_storage ทุก owner ของบัญชีนี้: บัญชี + รายตัวละคร)
// ของที่ยังลงขายในตลาด/แนบจดหมาย: หมดอายุ/รับแล้วเข้ากระเป๋า → แปลงตอนเข้าเกมครั้งถัดไป
import { parseStone } from "../../shared/forgeConfig";
import { RED_STONE } from "../../shared/items";

export const T_STONES_PER_RED = 20;
export const isTierStone = (id: string): boolean => parseStone(id) !== null;

interface Stmt { bind(...v: unknown[]): Stmt; all<T>(): Promise<{ results: T[] }> }
interface Db { prepare(sql: string): Stmt; batch(s: Stmt[]): Promise<unknown> }

/** แปลงในกระเป๋า: คืนรายการกระเป๋าใหม่ (ไม่มีหินสี T · หินแดงเพิ่ม) · บันทึกลงฐานใน batch เดียว · ล้ม = คืนรายการเดิม (ลองใหม่รอบหน้า) */
export async function convertTierStones(db: Db, uid: string, inv: { item: string; count: number }[]): Promise<{ item: string; count: number }[]> {
  const t = inv.filter((r) => isTierStone(r.item));
  const stmts: Stmt[] = [];
  let out = inv;
  if (t.length) {
    const n = t.reduce((s, r) => s + Math.max(0, r.count | 0), 0), red = Math.floor(n / T_STONES_PER_RED);
    stmts.push(...t.map((r) => db.prepare("DELETE FROM inventory WHERE user_id = ? AND item = ?").bind(uid, r.item)));
    if (red > 0) stmts.push(db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = count + excluded.count").bind(uid, RED_STONE, red));
    const cur = inv.find((r) => r.item === RED_STONE)?.count ?? 0;
    out = [...inv.filter((r) => !isTierStone(r.item) && r.item !== RED_STONE), ...(cur + red > 0 ? [{ item: RED_STONE, count: cur + red }] : [])];
    console.info("[stone-convert] กระเป๋า", uid.slice(0, 8), "หินสี", n, "→ หินแดง", red);
  }
  // คลัง: ทุก owner ของบัญชีนี้ (บัญชี = uid · รายตัวละคร = uid#slot) แปลงแยกต่อ owner
  try {
    const rows = (await db.prepare("SELECT user_id, item, qty FROM account_storage WHERE kind = 'stack' AND (user_id = ? OR user_id LIKE ?) AND item GLOB 'stone_*_t*'").bind(uid, `${uid}#%`).all<{ user_id: string; item: string; qty: number }>()).results.filter((r) => isTierStone(r.item));
    const by = new Map<string, number>();
    for (const r of rows) by.set(r.user_id, (by.get(r.user_id) ?? 0) + Math.max(0, r.qty | 0));
    for (const [owner, n] of by) {
      const red = Math.floor(n / T_STONES_PER_RED);
      stmts.push(db.prepare("DELETE FROM account_storage WHERE kind = 'stack' AND user_id = ? AND item GLOB 'stone_*_t*' AND item <> ?").bind(owner, RED_STONE));
      if (red > 0) stmts.push(db.prepare("INSERT INTO account_storage (user_id, kind, item, qty, created_at) VALUES (?, 'stack', ?, ?, ?) ON CONFLICT (user_id, item) WHERE kind = 'stack' DO UPDATE SET qty = qty + excluded.qty").bind(owner, RED_STONE, red, Date.now()));
      console.info("[stone-convert] คลัง", owner.slice(0, 10), "หินสี", n, "→ หินแดง", red);
    }
  } catch (e) { console.warn("[stone-convert] อ่านคลังไม่ได้ (ข้าม)", String(e)); }
  if (!stmts.length) return inv;
  try { await db.batch(stmts); return out; } catch (e) { console.error("[stone-convert] บันทึกไม่สำเร็จ (ลองใหม่ตอนเข้าเกมครั้งหน้า)", String(e)); return inv; }
}
