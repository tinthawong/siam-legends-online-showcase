// ตรรกะล้วนของ popup หมุนจอ / ป้ายเต็มจอ (ทดสอบด้วย node: tools/test_rotate_hint.ts) · ไม่แตะ DOM
export type HintView = "none" | "portrait" | "landscape";

export interface HintEnv {
  /** มือถือ/แท็บเล็ต = detectDevice() === "mobile" (pointer: coarse) */
  mobile: boolean;
  portrait: boolean;
  /** เปิดจากไอคอนที่ติดตั้ง (display-mode: standalone/fullscreen หรือ navigator.standalone) */
  standalone: boolean;
  /** document.fullscreenElement มีค่า */
  fullscreen: boolean;
  /** ผู้เล่นกด "เล่นแนวตั้งต่อ" แล้ว (ตลอด session) */
  portraitDismissed: boolean;
  /** ป้ายเต็มจอถูกปิด/ใช้ไปแล้ว (ตลอด session) */
  landscapeDone: boolean;
}

/** popup แนวตั้ง: มือถือ+แนวตั้ง+ยังไม่กด "เล่นแนวตั้งต่อ" · ป้ายแนวนอน: มือถือ+แนวนอน+ยังไม่เต็มจอ/ไม่ได้ติดตั้ง/ยังไม่ปิด */
export function hintView(e: HintEnv): HintView {
  if (!e.mobile) return "none";
  if (e.portrait) return e.portraitDismissed ? "none" : "portrait";
  if (e.standalone || e.fullscreen || e.landscapeDone) return "none";
  return "landscape";
}

/** ปุ่ม "เข้าโหมดเต็มจอ" ใน popup แนวตั้งไม่มีประโยชน์เมื่อเต็มจออยู่แล้ว/ติดตั้งแล้ว */
export const showFullscreenButton = (e: Pick<HintEnv, "standalone" | "fullscreen">): boolean => !e.standalone && !e.fullscreen;

export interface FsApi {
  fullscreenEnabled?: boolean;
  webkitFullscreenEnabled?: boolean;
  documentElement?: { requestFullscreen?: unknown; webkitRequestFullscreen?: unknown };
}
/** รองรับ Fullscreen API จริงไหม (iPhone Safari ไม่มี → ต้องแสดงคำแนะนำแทน) */
export function fullscreenSupported(d: FsApi): boolean {
  const el = d.documentElement;
  const has = typeof el?.requestFullscreen === "function" || typeof el?.webkitRequestFullscreen === "function";
  return has && d.fullscreenEnabled !== false && d.webkitFullscreenEnabled !== false;
}

export const TXT = {
  rotate: "หมุนเครื่องเป็นแนวนอน เพื่อเล่นได้เต็มจอ",
  fsBtn: "เข้าโหมดเต็มจอ",
  stay: "เล่นแนวตั้งต่อ",
  badge: "แตะเพื่อเต็มจอ",
  close: "ปิด",
  iosTip: "กดแชร์ แล้วเพิ่มที่หน้าจอโฮม เพื่อเล่นเต็มจอ",
  otherTip: "เบราว์เซอร์นี้ไม่รองรับเต็มจอ ลองเปิดใน Chrome หรือเพิ่มเกมที่หน้าจอโฮม",
} as const;

/** คำแนะนำเมื่อเข้าเต็มจอไม่ได้ (ไม่รองรับ หรือ requestFullscreen ถูกปฏิเสธ) */
export const fullscreenTip = (ios: boolean): string => (ios ? TXT.iosTip : TXT.otherTip);
