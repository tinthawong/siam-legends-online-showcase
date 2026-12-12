// โหมดเต็มจอ (Android/คอม) — ตรรกะล้วน ไม่แตะ DOM · ทดสอบใน tools/test_fullscreen_mode.ts
export interface FsEnv {
  supported: boolean;      // เบราว์เซอร์รองรับ Fullscreen API (iOS Safari ไม่รองรับ)
  mobile: boolean;         // มือถือ (pointer: coarse)
  fullscreen: boolean;     // อยู่เต็มจอแล้ว
  standalone: boolean;     // เปิดแบบแอปติดตั้งแล้ว (display-mode: fullscreen/standalone) = เต็มจออยู่แล้ว
  pref: boolean | null;    // ผู้ใช้ตั้งไว้ในหน้าตั้งค่า: true เปิด · false ปิด · null = ยังไม่เคยตั้ง
  triedAuto: boolean;      // ลองเข้าเต็มจออัตโนมัติไปแล้วในรอบหน้านี้
}
/** เข้าเต็มจออัตโนมัติตอนแตะครั้งแรกไหม: มือถือที่รองรับ ยังไม่เต็มจอ ไม่ใช่แอปติดตั้ง ผู้ใช้ไม่ได้ปิดไว้ และยังไม่เคยลองในรอบนี้ (ปุ่มปิดในตั้งค่า = ไม่เข้าเองอีก) */
export const shouldAutoFullscreen = (e: FsEnv): boolean => e.supported && e.mobile && !e.fullscreen && !e.standalone && e.pref !== false && !e.triedAuto;
/** แถวสวิตช์ในตั้งค่าแสดงไหม: เฉพาะที่รองรับ · แอปติดตั้งแล้วเต็มจออยู่แล้ว ไม่ต้องมีสวิตช์ */
export const showFsRow = (e: Pick<FsEnv, "supported" | "standalone">): boolean => e.supported && !e.standalone;
/** ?fullscreen=0 = ปิดทั้งหมด (ค่าเริ่มต้น เปิด) */
export const fullscreenModeEnabled = (search: string): boolean => { try { return new URLSearchParams(search).get("fullscreen") !== "0"; } catch { return true; } };
