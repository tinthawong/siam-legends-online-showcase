// การ์ดตัวละคร (HP/SP) — ตรรกะล้วน ไม่มี DOM (ทดสอบด้วย node: tools/test_hud_card.ts)
// ขนาดการ์ด / เปอร์เซ็นต์แถบ / HP ต่ำ / รูปแบบเหรียญ / ตัดชื่อยาว / จังหวะแถบ "HP ที่เพิ่งเสีย"

/** HP ต่ำกว่านี้ (สัดส่วน) = สถานะต่ำ (ตาม docs/hud-status.md: 25%) */
export const LOW_HP = 0.25;

export type CardSize = "full" | "compact" | "mini";
/** สเกลของแต่ละขนาด (คูณขนาดอ้างอิงใน CSS) */
export const SIZE_SCALE: Record<CardSize, number> = { full: 1, compact: 0.84, mini: 0.84 };

export interface SizeEnv { device: "mobile" | "desktop"; width: number; height: number }
/**
 * เลือกขนาดการ์ด:
 * - จอเตี้ย (สูง ≤ 450 เช่นมือถือแนวนอน) = มินิ
 * - คอม (เมาส์) และจอ ≥ 900×560 = เต็ม
 * - นอกนั้น (มือถือแนวตั้ง / แท็บเล็ต / หน้าต่างคอมเล็ก) = กะทัดรัด
 */
export function chooseSize(e: SizeEnv): CardSize {
  if (e.height <= 450) return "mini";
  if (e.device === "desktop" && e.width >= 900 && e.height >= 560) return "full";
  return "compact";
}

const fin = (n: number) => (Number.isFinite(n) ? n : 0);
/** เปอร์เซ็นต์ 0–100 ของแถบ (หารศูนย์/ค่าติดลบ/ค่าเกิน/NaN ปลอดภัย) */
export function pct(cur: number, max: number): number {
  const c = fin(cur), m = fin(max);
  if (m <= 0 || c <= 0) return 0;
  return Math.min(100, (c / m) * 100);
}
/** สัดส่วน 0–1 (ใช้กับ scaleX) */
export const ratio = (cur: number, max: number) => pct(cur, max) / 100;

/** HP ต่ำ: ยังมีชีวิต (> 0) และต่ำกว่าเกณฑ์ (สลบ = ไม่ใช่สถานะต่ำ ให้หน้าต่างสลบทำงานแทน) */
export function isLowHp(cur: number, max: number, thr = LOW_HP): boolean {
  const c = fin(cur), m = fin(max);
  return m > 0 && c > 0 && c / m < thr;
}

/** HP ลด = แถบ "เพิ่งเสีย" ค้างแล้วค่อยหดตาม (follow) · HP เพิ่ม/เท่าเดิม = ตามทันที (snap) */
export function trailMode(prevPct: number, nextPct: number): "follow" | "snap" { return nextPct < prevPct ? "follow" : "snap"; }

/** เหรียญ: จำนวนเต็มไม่ติดลบ มีคอมมาคั่นหลักพัน (ไม่พึ่ง locale ของเครื่อง) */
export function fmtCoins(n: number): string {
  const v = Math.max(0, Math.floor(fin(n)));
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** แบ่งเป็นตัวอักษรที่ผู้ใช้เห็น (grapheme): พยัญชนะไทย + สระบน/ล่าง + วรรณยุกต์ + ำ ติดกันเสมอ */
export function graphemes(s: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(x: string): Iterable<{ segment: string }> } }).Segmenter;
  if (Seg) return Array.from(new Seg("th", { granularity: "grapheme" }).segment(s), (x) => x.segment);
  return s.match(/[^\p{M}ำ]\p{M}*ำ?\p{M}*|[\p{M}ำ]+/gu) ?? [];
}

/** ตัดชื่อยาวเกิน max ตัวอักษร (นับแบบ grapheme) แล้วต่อ … · ไม่ตัดกลางสระ/วรรณยุกต์ */
export function truncateName(name: string, max: number): string {
  const g = graphemes(name);
  if (max < 1) return "";
  return g.length <= max ? name : g.slice(0, max - 1).join("") + "…";
}
/** จำนวนตัวอักษรชื่อที่แสดงได้ต่อขนาด (ชื่อในเกมยาวสุด 16) · CSS ellipsis เป็นตัวกันอีกชั้น */
export const NAME_MAX: Record<CardSize, number> = { full: 16, compact: 14, mini: 10 };
