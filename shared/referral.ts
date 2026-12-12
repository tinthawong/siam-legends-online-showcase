// ระบบชวนเพื่อน (Referral · แพ็กดีไซน์ referral_ui 2026-11-03) — ค่าและกติกาที่ใช้ร่วมกันทั้ง client/server
// กติกา (ผู้ใช้ตัดสินใจ 2026-11-03):
//  · ผู้ชวน: เพื่อนแต่ละคนที่เติมเงินครบ REF_NEED_THB ภายใน REF_TOPUP_DAYS วันหลังผูกโค้ด = กดรับ ทอง 300 + บัตร x2 EXP 1 วัน ×3 + บัตร x2 ดรอป 1 วัน ×3
//  · เพื่อนที่ถูกชวน: เติมครบ REF_NEED_THB เองภายในช่วงเดียวกัน = กดรับ บัตร x2 EXP 1 วัน ×2 + บัตร x2 ดรอป 1 วัน ×2 (ไม่ได้ตอนผูก)
//  · รับด้วยการกดปุ่ม (ไม่ส่งจดหมาย) · ยอดเติมนับจากตาราง payments ของ server เท่านั้น (ทุกช่องทาง รวมเติมมือ provider "manual")
//  · ผูกโค้ดได้ 1 ครั้ง ภายใน REF_BIND_DAYS วันแรกของบัญชี เปลี่ยนไม่ได้ · ห้ามโค้ดตัวเอง · บัญชีที่เคยใช้เครื่อง/IP เดียวกันไม่นับ
//  · โค้ด A-Z 0-9 ยาว 4–12 ตัว (ตัวใหญ่) ไม่ซ้ำ ไม่มีคำหยาบ · เปลี่ยนได้ 1 ครั้งต่อ REF_RENAME_DAYS วัน · โค้ดเก่ายังพาเพื่อนมาหาเราได้
// ความเป็นเจ้าของ = บัญชี (user_id) เหมือนทองและยอดเติม · ของรางวัลเข้ากระเป๋าตัวละครที่กำลังเล่นตอนกดรับ (ผูกตัวละคร)
export const REF_ENABLED = true;
export const REF_NEED_THB = 600;
export const REF_TOPUP_DAYS = 30;
export const REF_BIND_DAYS = 7;
export const REF_RENAME_DAYS = 30;
export const REF_CODE_MIN = 4, REF_CODE_MAX = 12;
export const REF_CODE_RE = /^[A-Z0-9]{4,12}$/;
export const REF_SITE = "https://siamlegendsonline.com";
const DAY = 86_400_000;
export const REF_TOPUP_MS = REF_TOPUP_DAYS * DAY, REF_BIND_MS = REF_BIND_DAYS * DAY, REF_RENAME_MS = REF_RENAME_DAYS * DAY;

/** บัตร 1 วัน (24 ชม. นับเวลาออนไลน์เหมือนบัตรเดิม · ผูกตัวละคร) — ไอเทมใน shared/items.ts */
export const REF_EXP_ITEM = "exp_ticket_1d_cb", REF_DROP_ITEM = "drop_ticket_1d_cb";
export interface RefReward { gold: number; items: readonly { item: string; qty: number }[] }
export const REF_REWARD_REFERRER: RefReward = { gold: 300, items: [{ item: REF_EXP_ITEM, qty: 3 }, { item: REF_DROP_ITEM, qty: 3 }] };
export const REF_REWARD_INVITEE: RefReward = { gold: 0, items: [{ item: REF_EXP_ITEM, qty: 2 }, { item: REF_DROP_ITEM, qty: 2 }] };

/** โค้ดที่ผู้เล่นพิมพ์ → ตัวใหญ่ ตัดช่องว่าง (ไม่ใช่สตริง = "") */
export const normRefCode = (raw: unknown): string => (typeof raw === "string" ? raw.replace(/\s+/g, "").toUpperCase().slice(0, 40) : "");
/** ตรวจรูปแบบโค้ด (ไม่รวมคำหยาบ/ซ้ำ ซึ่ง server ตรวจ) · ผ่าน = null */
export function refCodeError(code: string): string | null {
  if (code.length < REF_CODE_MIN || code.length > REF_CODE_MAX) return `โค้ดต้องยาว ${REF_CODE_MIN} ถึง ${REF_CODE_MAX} ตัว`;
  if (!REF_CODE_RE.test(code)) return "โค้ดใช้ได้เฉพาะ A-Z และ 0-9";
  return null;
}
export const refLink = (code: string): string => `${REF_SITE}/?ref=${encodeURIComponent(code)}`;

/** สถานะแถวชวนเพื่อน: wait ยังไม่ครบ · claim กดรับได้ · done รับแล้ว · expired เกิน 30 วันแล้วยังไม่ครบ · void ไม่นับ (เครื่อง/IP เดียวกัน) */
export type RefSt = "wait" | "claim" | "done" | "expired" | "void";
export function refStatus(o: { thb: number; boundAt: number; claimedAt: number; voided: boolean; now: number }): RefSt {
  if (o.voided) return "void";
  if (o.claimedAt > 0) return "done";
  if (o.thb >= REF_NEED_THB) return "claim";
  return o.now >= o.boundAt + REF_TOPUP_MS ? "expired" : "wait";
}

export interface RefFriendView { id: string; name: string; level: number; boundAt: number; thb: number; st: RefSt }
export interface RefMineView {
  /** ผูกโค้ดได้ตอนนี้ (ยังไม่ผูก + ยังอยู่ใน 7 วันแรก) */
  canBind: boolean;
  /** หมดเวลาผูกโค้ด (ms epoch) */
  bindUntil: number;
  /** ผูกแล้ว: โค้ดและชื่อผู้ชวน */
  code?: string; name?: string; boundAt?: number;
  thb: number;
  st: RefSt | "none";
}
export interface RefView {
  on: boolean;
  code: string;
  /** เปลี่ยนโค้ดได้อีกเมื่อไร (0 = เปลี่ยนได้เลย) */
  changeAt: number;
  friends: RefFriendView[];
  count: number; qualified: number; gold: number;
  mine: RefMineView;
  now: number;
}
/** จำนวนรางวัลที่กดรับได้ (ป้ายแดงที่ปุ่มเมนู) */
export const refBadge = (v: RefView): number => v.friends.filter((f) => f.st === "claim").length + (v.mine.st === "claim" ? 1 : 0);
/** ข้อความผิดพลาดตามรหัสจาก server */
export const REF_ERR_TEXT: Record<string, string> = {
  BAD_FORMAT: "โค้ดใช้ได้เฉพาะ A-Z และ 0-9 ยาว 4 ถึง 12 ตัว",
  BAD_WORD: "โค้ดนี้มีคำไม่เหมาะสม ใช้โค้ดอื่น",
  TAKEN: "โค้ดนี้มีผู้ใช้แล้ว ลองโค้ดอื่น",
  SAME: "นี่คือโค้ดปัจจุบันของคุณอยู่แล้ว",
  COOLDOWN: `เปลี่ยนโค้ดได้ ${REF_RENAME_DAYS} วันครั้ง`,
  NOT_FOUND: "ไม่พบโค้ดนี้ ตรวจตัวอักษรอีกครั้ง",
  SELF: "ใช้โค้ดของตัวเองไม่ได้",
  BOUND: "ผูกโค้ดเพื่อนไปแล้ว เปลี่ยนไม่ได้",
  TOO_LATE: `ผูกโค้ดได้เฉพาะ ${REF_BIND_DAYS} วันแรกที่เริ่มเล่น`,
  SAME_DEVICE: "บัญชีในเครื่องหรือ IP เดียวกันใช้โค้ดของกันไม่ได้",
  NOT_READY: "ยังรับไม่ได้ ยอดเติมยังไม่ครบ",
  CLAIMED: "รับรางวัลนี้แล้ว",
  VOID: "รายการนี้ไม่นับ (บัญชีในเครื่องหรือ IP เดียวกัน)",
  BUSY: "กำลังทำรายการก่อนหน้า",
  ERROR: "ระบบยังไม่พร้อม ลองใหม่อีกครั้ง",
  OFF: "ระบบชวนเพื่อนยังไม่เปิด",
};

export type RefClientMsg =
  | { t: "ref_open" }
  | { t: "ref_code"; code: string }   // ตั้ง/เปลี่ยนโค้ดของตัวเอง
  | { t: "ref_bind"; code: string; auto?: boolean }   // ผูกโค้ดเพื่อน (auto = มาจากลิงก์ ?ref=)
  | { t: "ref_claim"; side: "referrer" | "invitee"; id?: string };   // กดรับ (referrer: id = บัญชีเพื่อน)
export type RefServerMsg =
  | { t: "ref_state"; s: RefView }
  | { t: "ref_ok"; kind: "code" | "bind" | "claim" | "claim_mine"; code?: string; reward?: RefReward }
  | { t: "ref_err"; code: string; until?: number };
