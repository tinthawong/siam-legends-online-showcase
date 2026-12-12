// โหมดเริ่มต้นของแชทตามอุปกรณ์ + ตัวบอกข้อความใหม่ตอนพับ — ตรรกะล้วน (เทสต์ด้วย node)
//  - มือถือ (เกณฑ์เดียวกับแผงเควส: trackerMode ≠ pc = จอกว้าง ≤ 560 หรือสูง ≤ 450) เริ่มพับ เหลือแค่ปุ่มแชท · PC เริ่มเปิดแบบย่อ ("c") เหมือนเดิมทุกประการ
//  - ผู้เล่นเปิด/พับเองแล้ว จำไว้ตลอดหน้านี้ (ในหน่วยความจำ ไม่เก็บลง storage → เข้าเกมใหม่/รีเฟรชเริ่มตามอุปกรณ์อีกครั้ง)
import { trackerMode } from "./questTrackerLayout";

export type ChatMode = "c" | "f" | "x";   // c = ย่อ (เปิด) · f = เต็ม · x = พับ (เหลือปุ่มแชท)

export const isMobileScreen = (vw: number, vh: number): boolean => trackerMode(vw, vh) !== "pc";
/** โหมดเริ่มต้นตามขนาดจอ */
export const defaultChatMode = (vw: number, vh: number): ChatMode => (isMobileScreen(vw, vh) ? "x" : "c");

let chosen: "c" | "x" | null = null;   // สถานะที่ผู้เล่นเลือกเองในหน้านี้ (เปิด/พับ)
/** โหมดตอนสร้างแชท: ที่ผู้เล่นเลือกไว้ ถ้าไม่มี = ตามอุปกรณ์ */
export const initialChatMode = (vw: number, vh: number): ChatMode => chosen ?? defaultChatMode(vw, vh);
/** ผู้เล่นเปลี่ยนโหมดเอง (เต็ม "f" นับเป็นเปิด) */
export const rememberChatMode = (m: ChatMode): void => { chosen = m === "x" ? "x" : "c"; };
export const _resetChatModeForTest = (): void => { chosen = null; };

/** ข้อความนี้ต้องขึ้นตัวบอกที่ปุ่มแชทไหม (เฉพาะตอนพับ · ไม่นับของเราเอง · ช่องที่ผู้เล่นเลือกให้โชว์ในแชทย่อ ยกเว้น exp และข้อความระบบ (เช่น "เข้าสู่แมพ" ตอนเข้าเกม ไม่ใช่ข่าวใหม่) · หรือมีคนเอ่ยถึงเรา) */
export const shouldBadge = (a: { folded: boolean; mine: boolean; ch: string; mini: readonly string[]; mention: boolean }): boolean =>
  a.folded && !a.mine && ((a.mini.includes(a.ch) && a.ch !== "exp" && a.ch !== "sys") || a.mention);
