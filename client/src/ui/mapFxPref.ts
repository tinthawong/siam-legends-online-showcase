// เอฟเฟกต์แมพ (แมพมีชีวิต · client/src/ambient/): ปิด/ต่ำ/สูง · เก็บในเครื่อง (คีย์ mapFx · ไม่มี = อัตโนมัติ)
// อัตโนมัติ: ภาพแบบเบา/เครื่องแรมน้อย/ซีพียูน้อย = ปิด · คอม = สูง · มือถือ = ต่ำ
// ลดการเคลื่อนไหว ไม่บังคับปิด (ส่งไปให้ชั้นเอฟเฟกต์ลดการขยับเอง) · ?mapfx=off|low|high ที่ URL ชนะทุกอย่าง
import { isPc, lowGfx } from "./liteMode";

export type MapFx = "off" | "low" | "high";
const KEY = "mapFx";
const isFx = (v: unknown): v is MapFx => v === "off" || v === "low" || v === "high";
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* ไม่มีที่เก็บ = ใช้แค่รอบนี้ */ } };

/** ค่าที่ผู้เล่นตั้งเอง (ไม่มี = null = อัตโนมัติ) */
export const mapFxPref = (): MapFx | null => { const v = read(KEY); return isFx(v) ? v : null; };

/** ค่าอัตโนมัติตามเครื่อง */
export function mapFxAuto(): MapFx {
  if (lowGfx()) return "off";
  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) return "off";
    if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 2) return "off";
  } catch { /* ไม่มี navigator */ }
  return isPc() ? "high" : "low";
}

/** ระดับที่ใช้จริง: URL > ตั้งเอง > อัตโนมัติ */
export function mapFx(): MapFx {
  try { const q = new URLSearchParams(location.search).get("mapfx"); if (isFx(q)) return q; } catch { /* ไม่มี location */ }
  return mapFxPref() ?? mapFxAuto();
}

/** ตั้งค่า (null = กลับอัตโนมัติ) · แจ้ง map-fx-change ให้ฉากสร้างเอฟเฟกต์ใหม่ทันที */
export function setMapFx(v: MapFx | null) {
  write(KEY, v);
  window.dispatchEvent(new Event("map-fx-change"));
}
