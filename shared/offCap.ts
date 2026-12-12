// ค่าตันและระดับค่าของออฟชั่นพิเศษ (ฟังก์ชันล้วน ไฟล์เล็ก main chunk ใช้ได้ · ไม่ import itemSources)
// rerollConfig.ts ใช้ตัดสินตอนรีออฟ · ทูลทิปใช้แสดงอัญมณีระดับและค่าตัน
import { lineValue, type OffKind, type RollKind } from "./gearRoll";
import BOSS from "./data/bossDrops.json";

/** ค่าตัน = ค่าเดิมของระดับนั้น × REROLL_CAP_MUL (ค่าเดิมอยู่ราวระดับดีมาก · ผู้ใช้เลือก "สูงสุดเกินค่าเดิม") */
export const REROLL_CAP_MUL = 1.3;
/** ค่าต่ำสุดที่รีได้ = สัดส่วนของค่าตัน (ไม่มีค่า +1/+2 อีก · ผู้ใช้เลือก 2026-11-03) */
export const REROLL_FLOOR = 0.5;

/** อุปกรณ์ที่ไม่อยู่ใน CATALOG (shared/itemSources.ts) → rerollConfig.offTierOf ใช้เลเวล 100 · ทูลทิปอ่าน CATALOG ไม่ได้ (main chunk) จึงจดไว้ที่นี่ · tools/test_yantra.ts ตรวจว่าตรงกันทุกชิ้น */
export const OFF_NO_CATALOG: ReadonlySet<string> = new Set(["sickle", "sai_sin", "spk_takrut"]);
/** ขั้นที่ใช้สุ่มออฟ: ชิ้นที่มีขั้น = rollTier · ไม่มีขั้น (เครื่องประดับ) = ตามเลเวลของชิ้น ÷ 10 (1–10) */
export const offTierFrom = (rollTier: number | null, level: number | undefined): number => (rollTier != null ? rollTier : Math.min(10, Math.max(1, Math.round((level ?? 100) / 10))));
/** ค่าตันของแถวชนิด k (boss = อาวุธบอสใช้ขั้น/คุณภาพของออฟบอส) */
export function lineCapOf(k: RollKind, kind: OffKind, tier: number, q: number | null | undefined, boss: boolean): number {
  const base = boss ? lineValue(k, BOSS.off.tier, BOSS.off.quality, kind) : lineValue(k, tier, q ?? 0, kind);
  return Math.max(base + 1, Math.round(base * REROLL_CAP_MUL));
}
/** ช่วงค่าของแต่ละระดับ [ต่ำ, สูง] (ระดับที่ว่าง = null · ค่าตันน้อยมีบางระดับว่าง) */
export function tierRanges(cap: number): ([number, number] | null)[] {
  const lo = Math.max(1, Math.ceil(cap * REROLL_FLOOR)), n = Math.max(0, cap - lo);   // ค่าใต้ตันแบ่ง 3 ส่วนเท่า ๆ กัน เริ่มที่พื้นครึ่งตัน
  const b1 = lo + Math.ceil(n / 3) - 1, b2 = lo + Math.ceil((2 * n) / 3) - 1;
  const r = (a: number, b: number): [number, number] | null => (a <= b ? [a, b] : null);
  return [r(lo, b1), r(b1 + 1, b2), r(b2 + 1, cap - 1), [cap, cap]];
}
/** ค่านี้อยู่ระดับไหน (0 ธรรมดา … 3 สูงสุด) */
export function lineTier(v: number, cap: number): number {
  if (v >= cap) return 3;
  const rs = tierRanges(cap);
  for (let i = 2; i >= 0; i--) { const x = rs[i]; if (x && v >= x[0]) return i; }
  return 0;
}
