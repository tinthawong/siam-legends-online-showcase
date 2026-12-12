// โทนสีของภาพฉากหลัง (ภาพพื้น ของตั้ง ของโปรย ลายพื้น) — ปรับที่ตัวภาพตอนสร้าง (tools/build_tones.py) ไม่ใช้ shader/filter ตอนเล่น
// vivid = ต้นฉบับที่ path เดิม · comfort/soft = client/public/tones/<โทน>/<path เดิม> · ผู้เล่นโหลดเฉพาะชุดที่เลือก
// ค่าที่ตั้งเก็บใน localStorage ของเครื่อง · ?tone=vivid|comfort|soft ทับค่าที่ตั้งไว้ครั้งนั้น (ไม่บันทึก) · มีผลตอนเข้าแมพ/โหลดเกมใหม่
import CFG from "../../shared/data/tones.json";

export type ToneId = "vivid" | "comfort" | "soft";
export const TONE_IDS = Object.keys(CFG.tones) as ToneId[];
export const TONE_LABEL = Object.fromEntries(Object.entries(CFG.tones).map(([k, v]) => [k, v.label])) as Record<ToneId, string>;
export const DEFAULT_TONE = CFG.default as ToneId;
export const VIGNETTE_DEFAULT = CFG.vignette.default;
export const VIGNETTE_STRENGTH = CFG.vignette.strength;

const KEY = "tone", VKEY = "vignette", SEEN = "toneNoticeSeen";
const isTone = (v: unknown): v is ToneId => typeof v === "string" && (TONE_IDS as string[]).includes(v);
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ไม่มีที่เก็บ = ใช้แค่รอบนี้ */ } };

/** โทนที่ใช้ตอนโหลดภาพ: ?tone= (ไม่บันทึก) > ค่าที่ตั้ง > ค่าเริ่มต้น (สบายตา) */
export function getTone(): ToneId {
  const q = new URLSearchParams(location.search).get("tone");
  if (isTone(q)) return q;
  const s = read(KEY);
  return isTone(s) ? s : DEFAULT_TONE;
}
/** โทนที่บันทึกไว้ (ไม่นับ ?tone=) ใช้แสดงในหน้าตั้งค่า */
export function getSavedTone(): ToneId { const s = read(KEY); return isTone(s) ? s : DEFAULT_TONE; }
export const setTone = (t: ToneId) => write(KEY, t);

export const getVignette = (): boolean => { const v = read(VKEY); return v === null ? VIGNETTE_DEFAULT : v === "1"; };
export const setVignette = (on: boolean) => write(VKEY, on ? "1" : "0");

/** ผู้เล่นยังไม่เคยเห็นข้อความแจ้งโทนใหม่? (แสดงครั้งเดียว) */
export const toneNoticePending = () => read(SEEN) === null;
export const markToneNoticeSeen = () => write(SEEN, "1");

/** path ของภาพฉากหลังตามโทน (path เทียบ client/public เหมือนที่ Phaser loader ใช้) */
export const toneUrl = (path: string, tone: ToneId = getTone()) => (tone === "vivid" ? path : `tones/${tone}/${path}`);
