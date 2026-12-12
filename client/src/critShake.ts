// ตั้งค่า "จอสั่นตอนคริติคอล" (เปิดเป็นค่าเริ่มต้น · ผู้เล่นปิดได้ในหน้าตั้งค่า) · เก็บใน localStorage · ปิด = ไม่สั่นจอตอนตีคริ/หมัดทอง/เลขคริสุดยอด (จอสั่นตอนโดนตีธรรมดายังอยู่)
const KEY = "critShake";
let on = true;
try { on = localStorage.getItem(KEY) !== "0"; } catch { /* ไม่มี storage = เปิด */ }
export const critShakeOn = (): boolean => on;
export function bindCritShake(box: HTMLInputElement | null): void {
  if (!box) return;
  box.checked = on;
  box.onchange = () => { on = box.checked; try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* ignore */ } };
}
