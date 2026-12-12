// สมุดปีก (ผู้ใช้สั่ง 2026-11-01 · แพ็ก card_wing_book): ปีกแฟชั่นทุกชิ้นในเกม 1 ช่องต่อปีก · เก็บเข้าสมุดแล้วปีกในกระเป๋าหายไป (ผู้ใช้สั่ง)
// โบนัสต่อปีกที่เก็บ (ถาวร ต่อตัวละคร บวกกันทุกปีก): ฟ้า HP +150 สเตตัสหลัก +1% · ม่วง HP +500 +3% · ทอง HP +1,000 +5% (% ของค่าสเตตัสหลักแต่ละตัว)
import { WINGS } from "./mallConfig";
import { GACHA_WINGS } from "./wingGacha";
import { SPW_BOOK_KIND, SPW_ITEM, SPW_NAME, SW2_BOOK_KIND, SW2_ITEM, SW2_NAME, isSpwKind, isSw2Kind } from "./spassWing";
import { REBIRTH_WING } from "./rebirthConfig";   // ปีกจุติไม่อยู่ในสมุด (รางวัลจุติ ใส่ได้อย่างเดียว)

export const WING_BOOK_ENABLED = true;
export type WingTier = "blue" | "purple" | "gold";
export const WING_TIER_BONUS: Readonly<Record<WingTier, { hp: number; statPct: number; name: string }>> = {
  blue: { hp: 150, statPct: 1, name: "ฟ้า" }, purple: { hp: 500, statPct: 3, name: "ม่วง" }, gold: { hp: 1000, statPct: 5, name: "ทอง" },
};
const WING_TIER: Readonly<Record<string, WingTier>> = {
  garuda: "gold", kranok: "gold", wb_erw: "gold", wb_nag: "gold", wb_tsk: "gold",
  naga: "purple", kinnari: "purple", flame: "purple", crystal: "purple", angel: "purple", phoenix: "purple",
  hamsa: "blue", lotus: "blue", night: "blue", hw_pumpkin: "blue", hw_batcandy: "blue", hw_ghost: "blue", hw_skull: "blue",
  v2_loyleaf: "blue", v2_loylantern: "purple", v2_loyriver: "purple", v2_loymoon: "gold",   // ลอยกระทง: ตามระดับในกระทง (หายาก/ตำนาน/ตำนานสูงสุด)
  // ปีกกาชาชุด v2 (2026-11-01): ระดับสีตามระดับกาชา ตำนาน 5 = ทอง · มหากาพย์ 4 = ม่วง · หายาก 3 = ฟ้า
  ...Object.fromEntries(GACHA_WINGS.filter((w) => !w.limited).map((w) => [w.kind, w.tier === 5 ? "gold" : w.tier === 4 ? "purple" : "blue"])),
};
/** ภาพในสมุด: ปีกกาชา 8 แบบมีภาพจากแพ็ก (/ui/book/wings/wing-<kind>.png) · ปีกอื่นใช้ไอคอนไอเทมของเกม */
const PACK_ART = new Set(["flame", "garuda", "hamsa", "kinnari", "kranok", "lotus", "naga", "night", ...GACHA_WINGS.filter((w) => !w.limited).map((w) => w.kind)]);   // v2: tools/import_wing_gacha_v2.py
const SOURCE = (kind: string): string => kind.startsWith("wb_") ? "ดรอปจากบอสโลก" : kind.startsWith("hw_") ? "กิจกรรมฮาโลวีน" : kind.startsWith("v2_loy") ? "กิจกรรมลอยกระทง" : ["crystal", "angel", "phoenix"].includes(kind) ? "ร้านทอง (เลิกขายแล้ว)" : GACHA_WINGS.find((w) => w.kind === kind)?.limited ? "ลิมิเต็ด (กาชาปีกชุดแรก)" : "กาชาปีก";

export interface WingBookEntry { kind: string; item: string; name: string; tier: WingTier; art: string; src: string }
export const WING_BOOK: readonly WingBookEntry[] = WINGS.filter((w) => !isSpwKind(w.kind) && !isSw2Kind(w.kind) && w.kind !== REBIRTH_WING.kind).map((w) => ({   // ปีก Siam Pass (สลับสีได้) ไม่อยู่ในสมุด: เก็บเข้าสมุดแล้วปีกหาย
  kind: w.kind, item: w.item, name: w.name, tier: WING_TIER[w.kind] ?? "blue",
  art: PACK_ART.has(w.kind) ? `/ui/book/wings/wing-${w.kind}.png` : `/sprites/items/wing-${w.kind}-64.png`, src: SOURCE(w.kind),
})).concat([   // ปีก Siam Pass: 1 ช่อง (6 สีเป็นไอเทมเดียว) · ระดับม่วง (ผู้ใช้สั่ง 2026-11-21 ยัดสมุดได้ เพิ่มช่อง Siam Pass)
  { kind: SPW_BOOK_KIND, item: SPW_ITEM, name: SPW_NAME, tier: "purple", art: "/sprites/items/wing-spass-red-64.png", src: "Siam Pass (รางวัลขั้น 50 พรีเมียม)" },
  // ปีกสายน้ำ Siam Pass ฤดู 2: 1 ช่อง (4 สีเป็นไอเทมเดียว) · ระดับทอง HP +1,000 สเตตัสหลัก +5% (แพ็ก siam_pass_s2_river) · ภาพสีครามน้ำลึก
  { kind: SW2_BOOK_KIND, item: SW2_ITEM, name: SW2_NAME, tier: "gold", art: "/ui/book/wings/wing-sw2.png", src: "Siam Pass ฤดูกาล 2" },
]);
export const WING_BOOK_BY_ITEM: ReadonlyMap<string, WingBookEntry> = new Map(WING_BOOK.map((w) => [w.item, w]));
export const WING_BOOK_BY_KIND: ReadonlyMap<string, WingBookEntry> = new Map(WING_BOOK.map((w) => [w.kind, w]));

/** โบนัสรวมจากปีกที่เก็บแล้ว (kind[]) */
export function wingBookBonus(kinds: readonly string[]): { hp: number; statPct: number } {
  let hp = 0, statPct = 0;
  for (const k of new Set(kinds)) { const w = WING_BOOK_BY_KIND.get(k); if (w) { hp += WING_TIER_BONUS[w.tier].hp; statPct += WING_TIER_BONUS[w.tier].statPct; } }
  return { hp, statPct };
}
