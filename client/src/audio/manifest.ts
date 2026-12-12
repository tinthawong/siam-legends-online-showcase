// manifest เสียง (client/public/audio/manifest.json): ชื่อเหตุการณ์ → ไฟล์จริง + ไฟล์ placeholder สำรอง + ระดับเสียง
// ชื่อที่ขึ้นต้น bgm_ = เพลง (วนลูป ทีละเพลง) ที่เหลือ = เสียงเอฟเฟกต์

export interface EventEntry {
  /** ไฟล์จริง (ที่อยู่ต่อจาก /audio/) — ไม่มี/โหลดไม่ได้ = ลอง fallback */
  file?: string;
  /** ไฟล์สังเคราะห์สำรอง (placeholder/…) */
  fallback?: string;
  /** ระดับเสียงของเหตุการณ์นี้ 0..1 (คูณกับ sfx/bgm และ master อีกที) */
  volume: number;
  /** เสียงซ้อนสูงสุดของชนิดนี้ (เกิน = ทิ้งเสียงใหม่) */
  max: number;
  /** เฉพาะเพลง: ชื่อเพลงถัดไปที่เล่นต่อเมื่อเพลงนี้จบ (ไม่วนซ้ำตัวเอง) — เพลงสองเพลงชี้หากันเป็นวงกลม = เล่นสลับกันไม่หยุด */
  next?: string;
}
export interface Manifest { version: number; events: Record<string, EventEntry> }

export const isBgm = (name: string): boolean => name.startsWith("bgm_");
export const DEFAULT_MAX = 3;

const num = (v: unknown, d: number, lo: number, hi: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const path = (v: unknown): string | undefined => (typeof v === "string" && v.length > 0 && !v.includes("..") && !v.startsWith("/") && !/^[a-z]+:/i.test(v) ? v : undefined);

/** แปลง JSON ดิบเป็น Manifest ที่ปลอดภัย (ค่าเพี้ยน = ใช้ค่าเริ่มต้น · รายการที่ไม่มีไฟล์เลย = ทิ้ง) ไม่ throw */
export function parseManifest(raw: unknown): Manifest {
  const out: Manifest = { version: 1, events: {} };
  const ev = (raw as { events?: unknown } | null)?.events;
  if (!ev || typeof ev !== "object") return out;
  for (const [name, e] of Object.entries(ev as Record<string, unknown>)) {
    if (!/^[a-z0-9_-]+$/i.test(name) || !e || typeof e !== "object") continue;
    const o = e as Record<string, unknown>;
    const file = path(o.file), fallback = path(o.fallback);
    if (!file && !fallback) continue;
    const next = typeof o.next === "string" && /^bgm_[a-z0-9_-]+$/i.test(o.next) && name.startsWith("bgm_") ? o.next : undefined;
    out.events[name] = { file, fallback, volume: num(o.volume, 1, 0, 1), max: Math.round(num(o.max, DEFAULT_MAX, 1, 16)), ...(next ? { next } : {}) };
  }
  return out;
}

/** รายการ URL ที่จะลองตามลำดับ (ไฟล์จริงก่อน แล้ว placeholder) */
export const candidateUrls = (e: EventEntry, base = "/audio/"): string[] => [e.file, e.fallback].filter((x): x is string => !!x).map((p) => base + p);
