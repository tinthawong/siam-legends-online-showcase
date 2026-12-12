// โบนัสต่อเนื่องที่ไม่ใช่บัฟสกิล (บัฟกิลด์ · ปีกที่สวม) — รูปที่ server ส่งให้ client แสดงผลเท่านั้น (ผู้ใช้สั่ง 2026-11-04 "แสดงบัฟที่กำลังมีผล")
// ไฟล์นี้ไม่มี import (client ใช้จัดข้อความได้โดยไม่ลากข้อมูลปีก/กิลด์เข้า bundle) · ค่าจริงคิดที่ server (MapRoom.gainExp / dropMult / recalc) ไม่ใช่จากตัวเลขนี้
// ตัวคำนวณจากสถานะผู้เล่นอยู่ shared/perkSource.ts (ฝั่ง server)

/** k = ชนิด (guild | wing) · nm = ชื่อที่แสดง · ค่าที่เหลือเป็น % (ไม่มี/0 = ไม่มีผล)
 *  exp EXP · drop ดรอป · atk ATK · atkm ATK/MATK · hp HP สูงสุด · stat ค่าพลังหลักทุกค่า · int INT · statN ทุกสเตตัส +N (ค่าตรง ไม่ใช่ % · ปีกสายน้ำ Siam Pass ฤดู 2) */
export interface PerkWire { k: "guild" | "wing"; nm: string; exp?: number; drop?: number; atk?: number; atkm?: number; hp?: number; stat?: number; int?: number; statN?: number }

const PARTS: readonly [keyof PerkWire, string][] = [["exp", "EXP"], ["drop", "ดรอป"], ["atk", "ATK"], ["atkm", "ATK/MATK"], ["hp", "HP สูงสุด"], ["stat", "ค่าพลังทุกค่า"], ["int", "INT"], ["statN", "ทุกสเตตัส"]];
const FLAT: ReadonlySet<keyof PerkWire> = new Set(["statN"]);

/** ข้อความผลทีละส่วน เช่น ["EXP +5%", "ดรอป +5%"] (เรียงตามลำดับคงที่ · ค่า 0/ไม่ใช่ตัวเลขข้าม) */
export function perkParts(p: PerkWire): string[] {
  const out: string[] = [];
  for (const [k, lb] of PARTS) { const v = Number(p[k]); if (Number.isFinite(v) && v > 0) out.push(`${lb} +${Math.round(v * 10) / 10}${FLAT.has(k) ? "" : "%"}`); }
  return out;
}

/** รับรายการจาก server (ไม่เชื่อรูปแบบ): ตัดตัวที่ผิด/ไม่มีผล · จำกัดความยาวชื่อ */
export function cleanPerks(raw: unknown): PerkWire[] {
  if (!Array.isArray(raw)) return [];
  const out: PerkWire[] = [];
  for (const r of raw.slice(0, 8)) {
    if (!r || typeof r !== "object") continue;
    const x = r as Record<string, unknown>;
    if (x.k !== "guild" && x.k !== "wing") continue;
    const p: PerkWire = { k: x.k, nm: typeof x.nm === "string" && x.nm ? x.nm.slice(0, 40) : x.k === "guild" ? "บัฟกิลด์" : "ปีก" };
    for (const [k] of PARTS) { const v = Number(x[k]); if (Number.isFinite(v) && v > 0) (p as unknown as Record<string, number>)[k] = Math.min(1000, v); }
    if (perkParts(p).length) out.push(p);
  }
  return out;
}

/** ลายเซ็นไว้เทียบว่าเปลี่ยนไหม (server ส่งเฉพาะตอนเปลี่ยน) */
export const perkSig = (list: readonly PerkWire[]): string => JSON.stringify(list);
