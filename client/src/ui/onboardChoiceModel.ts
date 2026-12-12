// โมเดลล้วนของหน้าเลือกเส้นทาง (ไม่มี DOM/network): เงื่อนไขถาม · การเก็บ/อ่านค่า · ข้อความตาม BOT_READY — มีเทสต์ tools/test_onboard_choice.ts
// ขั้น A: UI อย่างเดียว · เลือก "ผู้ชำนาญ" = บันทึกค่า path = "veteran" เท่านั้น (ขั้น B จะอ่านด้วย getOnboardPath แล้วเปิดบอท) · ไม่แตะ server/shared/DB
// ที่เก็บ: localStorage (หลัก · อ่านแบบซิงก์ได้) + Supabase user_metadata.onboard_path (สำรอง ข้ามเครื่อง) — เป็นค่า "การแสดงผล" เท่านั้น ห้ามใช้ตัดสินสิทธิ์ (ผู้ใช้แก้เองได้)
import { getOnboardPath, isPath, onboardEnabled, onboardEligible, pathKey, safeStorage, type Path, type StorageLike } from "./onboardFlag";
export { getOnboardPath, isPath, pathKey };
export type { Path, StorageLike };

/** ขั้น B เปลี่ยนเป็น true เมื่อมีบอทฟาร์มจริง — true = ข้อความ "ให้บอทฟาร์มแทนคุณ" · false = ห้ามมีคำว่า "บอท" บนหน้า */
export const BOT_READY = true;

export const PATHS: readonly Path[] = ["newbie", "veteran"];

export const META_KEY = "onboard_path";


/** อ่านค่าที่เคยเลือก: localStorage ก่อน แล้ว user_metadata · ไม่มี/ผิดรูปแบบ = null */
export function readStoredPath(userId: string, metadata?: Record<string, unknown> | null, storage: StorageLike | null = safeStorage()): Path | null {
  try { const v = storage?.getItem(pathKey(userId)); if (isPath(v)) return v; } catch { /* storage ใช้ไม่ได้ */ }
  const m = metadata?.[META_KEY];
  return isPath(m) ? m : null;
}


export interface AskInput { level: number; exp: number; stored: Path | null; search: string }
/** ถามเมื่อ: เปิดใช้ (ไม่มี ?onboard=0) · Lv.1 EXP 0 · ยังไม่เคยเลือก */
export const shouldAsk = (i: AskInput): boolean => onboardEnabled(i.search) && onboardEligible(i) && i.stored === null;

export interface SaveDeps {
  userId: string;
  storage?: StorageLike | null;
  /** บันทึกลง user_metadata (ส่งได้ทั้ง reject และ { error }) · ไม่ส่ง = ข้าม */
  updateMetadata?: (data: Record<string, unknown>) => Promise<unknown>;
  /** เวลารอสูงสุดของการบันทึกสำรอง (ms) ไม่ให้หน้าค้างตอนเน็ตช้า */
  timeoutMs?: number;
}
export interface SaveResult { local: boolean; remote: boolean }
/** บันทึกค่า: localStorage ทันที (หลัก) + user_metadata พยายามสำรอง · ใช้ไม่ได้ = ตกกลับ localStorage อย่างเดียว ไม่ throw */
export async function savePath(path: Path, d: SaveDeps): Promise<SaveResult> {
  let local = false, remote = false;
  try { const s = d.storage === undefined ? safeStorage() : d.storage; if (s) { s.setItem(pathKey(d.userId), path); local = true; } } catch { /* โหมดส่วนตัว/เต็ม */ }
  if (d.updateMetadata) {
    try {
      const res = await Promise.race([
        d.updateMetadata({ [META_KEY]: path }),
        new Promise<"timeout">((r) => setTimeout(() => r("timeout"), d.timeoutMs ?? 2500)),
      ]);
      remote = res !== "timeout" && !(res && typeof res === "object" && "error" in res && (res as { error: unknown }).error);
    } catch { remote = false; }
  }
  return { local, remote };
}

// ---------- ข้อความ ----------
export interface ChoiceText { name: string; sub: string; desc: [string, string]; pills: [string, string]; confirm: string }
export const PAGE_TEXT = {
  brand: "SIAM LEGENDS", brandSub: "ONLINE", title: "เลือกเส้นทางของคุณ", question: "คุณเป็นผู้เล่นใหม่ หรือผู้ชำนาญ MMORPG อยู่แล้ว?",
} as const;
export function choiceText(path: Path, botReady: boolean): ChoiceText {
  if (path === "newbie") return { name: "ผู้เล่นใหม่", sub: "เริ่มต้นการผจญภัย", desc: ["มีคำแนะนำพาเล่นทีละขั้น", "เหมาะกับคนที่เพิ่งเริ่มเล่น"], pills: ["มีคำแนะนำ", "เริ่มที่เลเวล 1"], confirm: "เริ่มต้นการผจญภัย" };
  return botReady
    ? { name: "ผู้ชำนาญ MMORPG", sub: "ให้บอทฟาร์มแทนคุณ", desc: ["ข้ามเควสสอนเล่น", "ให้บอทฟาร์มถึงเลเวล 10"], pills: ["บอทฟาร์ม", "ถึง Lv.10"], confirm: "เปิดบอทฟาร์มเลย" }
    : { name: "ผู้ชำนาญ MMORPG", sub: "เล่นเองได้เลย", desc: ["ข้ามเควสสอนเล่น", "ลุยตามสไตล์คุณ"], pills: ["ข้ามเควสสอน", "เล่นเอง"], confirm: "เริ่มเล่นเลย" };
}
/** ข้อความทั้งหมดที่หน้าแสดงตามเส้นทางและ BOT_READY (ไว้ตรวจว่าไม่มีคำว่า "บอท" ตอนยังไม่พร้อม) */
export const allTexts = (botReady: boolean): string[] => [...Object.values(PAGE_TEXT), ...PATHS.flatMap((p) => { const t = choiceText(p, botReady); return [t.name, t.sub, ...t.desc, ...t.pills, t.confirm]; })];

/** ลูกศรซ้าย/ขวาสลับการ์ด (วนรอบ 2 ใบ) */
export const nextPath = (cur: Path, dir: 1 | -1): Path => { const i = PATHS.indexOf(cur); return PATHS[(i + dir + PATHS.length) % PATHS.length]; };
