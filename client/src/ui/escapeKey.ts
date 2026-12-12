// ปุ่ม Esc (ตรรกะล้วน มีเทสต์ tools/test_escape_key.ts): ปิดหน้าต่างที่เปิดอยู่ก่อน · ไม่มีหน้าต่างเปิด = เปิดตั้งค่า
// ไม่แย่งคีย์ตอนพิมพ์ (ช่องแชท/กรอกข้อความ) และไม่ซ้อนกับหน้าต่างแบบ uiKit ที่ปิดตัวเองด้วย Esc อยู่แล้ว
export type EscAction = { kind: "none" } | { kind: "close"; id: string } | { kind: "settings" };

export interface EscEnv {
  /** องค์ประกอบที่รับคีย์ (กำลังพิมพ์ = ไม่ทำอะไร) */
  target: { tagName?: string; isContentEditable?: boolean } | null;
  /** id ของหน้าต่างที่เปิดอยู่ตอนนี้ (เรียงตามลำดับที่ประกาศ) */
  openIds: string[];
  /** มีหน้าต่าง uiKit (เช่น ตีบวก) เปิดอยู่ — มันจัดการ Esc เอง */
  uiKitOpen: boolean;
  /** มีหน้าต่างแบบ overlay ใหญ่ (ร้าน/ตลาด/จดหมาย/หอคอย/เติมเงิน ฯลฯ) เปิดอยู่ตอนกด: มันปิดตัวเอง ไม่เปิดตั้งค่าซ้อนข้างหลัง (ตรวจบั๊ก 2026-11-15) */
  overlayOpen?: boolean;
}

const TYPING = new Set(["INPUT", "TEXTAREA", "SELECT"]);
export const isTyping = (t: EscEnv["target"]): boolean => !!t && (TYPING.has(String(t.tagName).toUpperCase()) || t.isContentEditable === true);

export function escapeAction(e: EscEnv): EscAction {
  if (isTyping(e.target) || e.uiKitOpen || e.overlayOpen) return { kind: "none" };
  if (e.openIds.length) return { kind: "close", id: e.openIds[0] };
  return { kind: "settings" };
}

// หน้าต่าง overlay ใหญ่ที่ลอยเหนือหน้าต่างหลัก (z 60-2000) · เปิดอยู่ = Esc ไม่เปิดตั้งค่า และคีย์ลัดไม่เปิดหน้าต่างไปซ่อนข้างหลัง (ตรวจบั๊ก 2026-11-15)
const OVERLAY_SEL = "#mk-ov, #mk-md, #mall-ov, #dlr-ov, .lw-ov, #tower-win, #prem-ov, #gw-ov, #shop-ov, .cls-ov, #sg-ov, #tw-ov, #sx-ov, #pw-ov, #mount-ov, #ach-ov, #pf-ov, #rk-ov, #cb-ov, #botw-ov, .an-ov, #spack-ov, #spass-ov, #mbook-ov, #link-ov, #dgs, #cg-root, #wgx, #hwev, #hwx, #egwin, #rpw-ov, #rn-ov, .qk-ov, #class-pick, #onboard, .pl-md, #rdx-win, #rdx-res, #rdx-vs";
/** มี overlay ใหญ่เปิดอยู่ไหม (ไม่นับ `ignore` = หน้าต่างของตัวเอง เช่น กด G ซ้ำเพื่อปิดกิลด์) */
export function blockingOverlayOpen(ignore?: Element | null): boolean {
  if (typeof document === "undefined") return false;
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(OVERLAY_SEL))) {
    if (el === ignore || el.hidden || !el.getClientRects().length) continue;
    if (getComputedStyle(el).visibility === "hidden") continue;
    return true;
  }
  return false;
}
