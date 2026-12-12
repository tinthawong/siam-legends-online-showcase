// ลิงก์ชวนเพื่อน ?ref=CODE (shared/referral.ts): จำโค้ดไว้ในเครื่องตั้งแต่เปิดหน้า แล้วพาผ่านการสมัคร/Guest/ล็อกอิน Google (กลับมาหน้าเดิมแล้ว ?ref หายได้)
// เข้าเกมแล้ว main.ts ส่ง ref_bind (auto) ให้ server ตัดสินเอง (7 วันแรก · ไม่ใช่โค้ดตัวเอง · เครื่อง/IP ไม่ซ้ำ) · ส่งแล้วลบทิ้ง
import { REF_CODE_RE, normRefCode } from "../../../shared/referral";

const KEY = "slo_ref";
const KEEP_MS = 14 * 86_400_000;
/** อ่าน ?ref= ของหน้านี้ (ไม่ใช่ ?topup=…&ref=TU-… ของหน้าชำระเงิน) แล้วเก็บไว้ · ลบ ref ออกจากแถบที่อยู่ */
export function captureRefParam(): void {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has("topup") || !q.has("ref")) return;
    const code = normRefCode(q.get("ref"));
    if (REF_CODE_RE.test(code)) localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
    q.delete("ref");
    history.replaceState(null, "", location.pathname + (q.toString() ? `?${q}` : "") + location.hash);
  } catch { /* ไม่มีที่เก็บ */ }
}
/** โค้ดที่รอผูก (เกิน 14 วัน = ทิ้ง) */
export function pendingRef(): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { code?: string; at?: number } | null;
    if (!v?.code || !REF_CODE_RE.test(v.code) || Date.now() - (v.at ?? 0) > KEEP_MS) { localStorage.removeItem(KEY); return null; }
    return v.code;
  } catch { return null; }
}
export function clearPendingRef(): void { try { localStorage.removeItem(KEY); } catch { /* ข้าม */ } }
