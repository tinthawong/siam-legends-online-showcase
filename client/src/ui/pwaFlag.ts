// ปุ่ม/แบนเนอร์ "ติดตั้งเกม" (PWA) = ปิดเป็นค่าเริ่มต้น เปิดด้วย ?pwa=1 เท่านั้น (manifest เปิดตลอด ไม่เกี่ยวกับ flag นี้)
// ตรรกะล้วน (มีเทสต์ tools/test_pwa.ts) · ตัว UI อยู่ pwaInstall.ts โหลดด้วย dynamic import
export const pwaEnabled = (search: string): boolean => {   // เปิดเป็นค่าเริ่มต้น (ผู้ใช้สั่ง 2026-10-21: ให้ Android ติดตั้งลงหน้าจอโฮมได้) · ?pwa=0 ปิด
  try { return new URLSearchParams(search).get("pwa") !== "0"; } catch { return true; }
};

/** เบราว์เซอร์ในแอป (Messenger/Facebook/LINE/Instagram ฯลฯ) ติดตั้งไม่ได้ */
export const isInAppBrowser = (ua: string): boolean => /FBAN|FBAV|FB_IAB|Messenger|Line\/|Instagram|MicroMessenger|TikTok|musical_ly|Snapchat/i.test(ua);

export const isIOS = (ua: string, maxTouchPoints = 0): boolean => /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);

export type InstallView = "hidden" | "inapp" | "prompt" | "ios" | "android";

export const isAndroid = (ua: string): boolean => /Android/i.test(ua);

export interface InstallEnv {
  /** เปิดแบบติดตั้งแล้ว (display-mode: fullscreen/standalone หรือ navigator.standalone ของ iOS) */
  installed: boolean;
  ua: string;
  maxTouchPoints?: number;
  /** ได้ beforeinstallprompt มาแล้ว (Android/Chrome) */
  hasPrompt: boolean;
}

/** ตัดสินว่าจะโชว์อะไร: ติดตั้งแล้ว = ซ่อน · เบราว์เซอร์ในแอป = บอกให้เปิดใน Chrome/Safari · Android มี prompt = ปุ่มติดตั้ง · iOS = คำแนะนำ แชร์ > เพิ่มลงหน้าจอโฮม */
export function installView(e: InstallEnv): InstallView {
  if (e.installed) return "hidden";
  if (isInAppBrowser(e.ua)) return "inapp";
  if (isIOS(e.ua, e.maxTouchPoints)) return "ios";
  if (e.hasPrompt) return "prompt";
  return isAndroid(e.ua) ? "android" : "hidden";   // Android ที่ยังไม่ได้ beforeinstallprompt (Samsung Internet/ Chrome บางรุ่น): บอกวิธีจากเมนู
}

export const INAPP_TEXT = "เปิดเกมใน Chrome หรือ Safari เพื่อติดตั้งลงหน้าจอโฮม";
export const IOS_TEXT = "ติดตั้งเกม: กดปุ่มแชร์ แล้วเลือก “เพิ่มลงหน้าจอโฮม”";
export const ANDROID_TEXT = "ติดตั้งเกม: กดเมนู ⋮ มุมขวาบน แล้วเลือก “ติดตั้งแอป” หรือ “เพิ่มลงในหน้าจอหลัก”";
