// ซ่อน/แสดงกล่องเควสด้านซ้าย (#qa-track) ทั้งกล่อง — สวิตช์จากปุ่ม "เควสต์" ในเมนูเหรียญ (coinMenu.ts) · ค่าเริ่มต้น = แสดง
// จำในเครื่องผู้เล่น (localStorage ครอบ try/catch · ใช้ไม่ได้ = จำในหน่วยความจำของหน้า) · เปลี่ยนแล้วยิง event "questtrackervisible" ให้กล่องเควส/ปุ่มวาดใหม่
export const QT_HIDDEN_KEY = "questTrackerHidden";
export const QT_VISIBLE_EVENT = "questtrackervisible";
export const QT_BADGE_EVENT = "questtrackerbadge";   // questAuto ยิงเมื่อจำนวนเควสใหม่/พร้อมรับรางวัลเปลี่ยน (ค่าอยู่ที่ document.body.dataset.qaBadge)
let mem: boolean | null = null;
export function isTrackerHidden(): boolean {
  try { const v = localStorage.getItem(QT_HIDDEN_KEY); if (v === "1") return true; if (v === "0") return false; } catch { /* ใช้ค่าในหน่วยความจำ */ }
  return mem ?? false;
}
export function setTrackerHidden(hidden: boolean): void {
  mem = hidden;
  try { localStorage.setItem(QT_HIDDEN_KEY, hidden ? "1" : "0"); } catch { /* ไม่มีที่เก็บ = ใช้แค่รอบนี้ */ }
  window.dispatchEvent(new Event(QT_VISIBLE_EVENT));
}
export const toggleTrackerHidden = (): boolean => { setTrackerHidden(!isTrackerHidden()); return isTrackerHidden(); };
export const trackerBadge = (): number => Number(document.body.dataset.qaBadge ?? 0) || 0;
