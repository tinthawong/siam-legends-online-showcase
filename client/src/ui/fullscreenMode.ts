// เต็มจอ (Android/คอม): แตะครั้งแรกในเกมบนมือถือ = เข้าเต็มจอเอง (ต้องมี user gesture ตามกติกาเบราว์เซอร์) + สวิตช์ "เต็มจอ" ในตั้งค่าไว้เข้า/ออกเอง · ปิดด้วย ?fullscreen=0
// มือถือจะซ่อนแถบที่อยู่เว็บ/ปุ่มระบบ แล้วล็อกแนวนอน (ล้มได้ไม่แจ้ง) · ไม่แตะ server/โปรโตคอล
import { shouldAutoFullscreen, showFsRow, type FsEnv } from "./fullscreenModel";

type Doc = Document & { webkitFullscreenElement?: Element | null; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => Promise<void> | void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
const KEY = "fs-pref";

const doc = document as Doc;
const supported = () => !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
const isFull = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
const standalone = () => matchMedia("(display-mode: fullscreen)").matches || matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const mobile = () => matchMedia("(pointer: coarse)").matches;
const getPref = (): boolean | null => { try { const v = localStorage.getItem(KEY); return v === "1" ? true : v === "0" ? false : null; } catch { return null; } };
const setPref = (v: boolean) => { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* ไม่มีที่เก็บ: ข้าม */ } };

/** ต้องเรียกจาก user gesture */
export function enterFullscreen(): void {
  const el = document.documentElement as FsEl;
  let p: Promise<void> | void;
  try { p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: "hide" }) : el.webkitRequestFullscreen?.(); } catch { return; }
  Promise.resolve(p).then(() => {
    /* ไม่ล็อกจอแนวนอนแล้ว (ผู้ใช้แจ้ง 2026-10-22: เข้าเต็มจอแล้วหมุนกลับแนวตั้งไม่ได้ ค้างแนวนอน) · ผู้เล่นหมุนเครื่องเอง */
  }, () => undefined);
}
export function exitFullscreen(): void {
  try { void (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.()); } catch { /* ข้าม */ }
  try { (screen.orientation as unknown as { unlock?: () => void }).unlock?.(); } catch { /* ข้าม */ }
}

export function mountFullscreen(): { destroy(): void } {
  const row = document.getElementById("set-fs-row") as HTMLElement | null, sw = document.getElementById("set-fs") as HTMLInputElement | null;
  const env = (triedAuto: boolean): FsEnv => ({ supported: supported(), mobile: mobile(), fullscreen: isFull(), standalone: standalone(), pref: getPref(), triedAuto });
  let tried = false;
  const sync = () => { if (sw) sw.checked = isFull(); };
  if (row) row.hidden = !showFsRow(env(false));
  sync();
  // สวิตช์ในตั้งค่า: เปิด = เข้าเต็มจอ (และจำว่าอยากเต็มจอ) · ปิด = ออก (และไม่เข้าเองอีก)
  const onSw = () => { if (!sw) return; if (sw.checked) { setPref(true); enterFullscreen(); } else { setPref(false); exitFullscreen(); } };
  sw?.addEventListener("change", onSw);
  const onChange = () => sync();
  doc.addEventListener("fullscreenchange", onChange); doc.addEventListener("webkitfullscreenchange", onChange);
  // แตะครั้งแรก (บนมือถือ): เข้าเต็มจอเอง ครั้งเดียวต่อรอบหน้า
  const onFirst = () => {
    if (!shouldAutoFullscreen(env(tried))) { if (tried || isFull()) removeEventListener("pointerup", onFirst, true); return; }
    tried = true;
    removeEventListener("pointerup", onFirst, true);
    enterFullscreen();
  };
  addEventListener("pointerup", onFirst, true);
  return { destroy() { sw?.removeEventListener("change", onSw); doc.removeEventListener("fullscreenchange", onChange); doc.removeEventListener("webkitfullscreenchange", onChange); removeEventListener("pointerup", onFirst, true); } };
}
