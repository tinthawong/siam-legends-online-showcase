// ตัดสินว่าใครได้ EXP เมื่อมอนตาย (คำนวณล้วน ใช้ทั้ง MapRoom และเทสต์) · ค่าตัวเลขทั้งหมดอยู่ที่ shared/chatConfig.ts
import { cheb } from "./constants";
import { PARTY_ENABLED, PARTY_EXP_LEVEL_GAP, PARTY_EXP_RANGE, partyExpShare } from "./chatConfig";

export interface PartyCand {
  userId: string;
  x: number;
  y: number;
  dead: boolean;
  /** เลเวลปัจจุบัน · ไม่ส่ง = ไม่ตรวจช่วงเลเวล */
  level?: number;
  /** userId สมาชิกปาตี้ทุกคนตามที่ห้องนี้รู้ (รวมตัวเอง) · null/น้อยกว่า 2 = ไม่อยู่ปาตี้ */
  party: readonly string[] | null;
}

/**
 * killer = ผู้ฆ่า · inRoom = ผู้เล่นทุกคนที่อยู่ในแมพ (ห้อง) เดียวกับมอน (คนอยู่คนละแมพไม่อยู่ในรายการนี้ จึงไม่ได้ส่วนแบ่ง)
 * ผลลัพธ์ sharers มีผู้ฆ่าเสมอ · ผู้ฆ่าไม่อยู่ปาตี้ = [ผู้ฆ่า] และ each = exp เดิมทุกประการ
 */
export function partyExpPlan(exp: number, killer: PartyCand, inRoom: Iterable<PartyCand>, mob: { x: number; y: number }): { sharers: string[]; each: number } {
  const members = PARTY_ENABLED ? killer.party : null;
  const sharers = [killer.userId];
  if (members && members.length > 1) {
    for (const q of inRoom) {
      if (q.userId === killer.userId || !members.includes(q.userId)) continue;
      if (q.dead || cheb(q.x, q.y, mob.x, mob.y) > PARTY_EXP_RANGE) continue;
      if (q.level !== undefined && killer.level !== undefined && Math.abs(q.level - killer.level) > PARTY_EXP_LEVEL_GAP) continue;   // เลเวลห่างเกิน PARTY_EXP_LEVEL_GAP (20) = ไม่ได้ EXP (ต้องเลเวลใกล้เคียงกัน)
      if (!q.party || !q.party.includes(killer.userId)) continue;   // ฝั่งเขาต้องเห็นว่าอยู่ปาตี้เดียวกัน (กัน cache ค้างหลังออกปาตี้)
      sharers.push(q.userId);
    }
  }
  return { sharers, each: partyExpShare(exp, sharers.length) };
}

/** ข้อความ exp_gain: ใส่ party เฉพาะเมื่อแบ่ง EXP ปาตี้จริง (n ≥ 2) · ไม่งั้นได้ออบเจ็กต์เดิมทุกไบต์ (ไม่มี key party) */
export function expGainMsg(amount: number, exp: number, expNext: number, level: number, n?: number) {
  const m = { t: "exp_gain" as const, amount, exp, expNext, level };
  return n !== undefined && n >= 2 ? { ...m, party: { n } } : m;
}
