// ปีกรางวัล Siam Pass ขั้น 50 (พรีเมียม · แพ็ก siam_pass_wing_v2 · ผู้ใช้สั่ง 2026-11-03): ปีกถาวร 1 ชิ้น เจ้าของสลับได้ 6 สีฟรีทุกเมื่อ
// ไอเทม 1 ชิ้น (SPW_ITEM) · ปีกที่สวม/ส่งให้คนอื่นเห็น = kind "spw_<สี>" (ระบบปีกเดิม: wing / quests.wingSel) · สีล่าสุดเก็บใน quests.spwCol (สีที่ใช้ตอนกดสวมจากกระเป๋า)
// (เดิม 2026-11-03: แต่งตัวอย่างเดียว ไม่มีค่าพลัง · 2026-11-21 เพิ่มค่าพลัง + สมุดปีก ด้านล่าง SPW_ATK_PCT) · ไม่อยู่ในสมุดปีก (shared/wingBook.ts) เพราะเก็บเข้าสมุดแล้วปีกหาย สลับสีไม่ได้
// ภาพ: client/public/sprites/wings/spass/ (tools/import_spass_wing.py) · เอฟเฟกต์ client/src/spassWingFx.ts
import S2 from "./data/siam_pass_s2.json";   // ปีกสายน้ำ ฤดูกาล 2 (ท้ายไฟล์)
export const SPW_ITEM = "wing_spass_item";
// ค่าพลังตอนสวม + สมุดปีก (ผู้ใช้สั่ง 2026-11-21 "มากกว่าปีกกิจกรรมนิดหน่อย กากกว่าปีกกาชามาก ๆ ยัดสมุดได้ เพิ่มช่อง Siam Pass")
//   เทียบ: ปีกลอยกระทง ATK หรือ MATK +5% · ฮาโลวีน HP/INT +4% · บอสโลก HP +3% ดรอป +5% · กาชาฟ้า 3/3 ม่วง 5/5 ส้ม 10/10 (+ดรอป/EXP)
//   ไม่ใช่สีไหนก็ค่าเท่ากัน · เก็บเข้าสมุดแล้วสวมไม่ได้จนกว่าจะเอาออก (ไอเทมชิ้นเดียว · ช่องสมุด SPW_BOOK_KIND)
export const SPW_ATK_PCT = 4, SPW_HP_PCT = 4;
/** ค่าพลังจากปีก Siam Pass ที่สวม (ไม่ใช่ = null) · ATK/MATK +% และ HP สูงสุด +% */
export const spwWingPct = (kind: unknown): { atk: number; hp: number } | null => (isSpwKind(kind) ? { atk: SPW_ATK_PCT, hp: SPW_HP_PCT } : null);
export const SPW_BONUS_TEXT = `ATK/MATK +${SPW_ATK_PCT}% · HP สูงสุด +${SPW_HP_PCT}%`;
/** รหัสช่องในสมุดปีก (quests.wingBook) · ไม่ใช่ kind ที่สวม (spw_<สี>) */
export const SPW_BOOK_KIND = "spw";
export const SPW_NAME = "ปีกหงส์เพลิง";
export const SPW_COLORS = ["red", "green", "blue", "purple", "black", "white"] as const;
export type SpwColor = (typeof SPW_COLORS)[number];
export const SPW_COLOR_INFO: Readonly<Record<SpwColor, { th: string; main: string; light: string }>> = {
  red: { th: "แดงชาด", main: "#ff4a1a", light: "#ffd24a" },
  green: { th: "เขียวมรกต", main: "#2adf8a", light: "#c8ffd8" },
  blue: { th: "น้ำเงินไพลิน", main: "#3aa8ff", light: "#e0f6ff" },
  purple: { th: "ม่วงอเมทิสต์", main: "#b25aff", light: "#ffd0ff" },
  black: { th: "ทมิฬอัคคี", main: "#ff3a1a", light: "#ffb04a" },
  white: { th: "ขาวสุวรรณ", main: "#ffe9a0", light: "#ffffff" },
};
export const SPW_DEFAULT_COLOR: SpwColor = "red";
export const isSpwColor = (c: unknown): c is SpwColor => typeof c === "string" && (SPW_COLORS as readonly string[]).includes(c);
export const spwKind = (c: SpwColor): string => `spw_${c}`;
export const isSpwKind = (k: unknown): boolean => typeof k === "string" && k.startsWith("spw_") && isSpwColor(k.slice(4));
export const spwColorOf = (k: unknown): SpwColor | null => (isSpwKind(k) ? ((k as string).slice(4) as SpwColor) : null);
/** สีที่จะใช้ตอนสวม: สีที่เลือกไว้ล่าสุด (ค่าผิด/ไม่มี = แดง) */
export const spwColorPick = (saved: unknown): SpwColor => (isSpwColor(saved) ? saved : SPW_DEFAULT_COLOR);
/** ไอคอนไอเทมตามสี (sprites/items/wing-spass-<สี>-16/32/64.png) · ไม่รู้สี = แดง */
export const spwIcon = (c: SpwColor | null | undefined): string => `wing-spass-${c ?? SPW_DEFAULT_COLOR}`;
/** มีปีกนี้ไหม (ไอเทมในกระเป๋า หรือแบบผูกตัวละครจากของขวัญ _cb) */
export const spwOwned = (count: (item: string) => number): boolean => count(SPW_ITEM) > 0 || count(`${SPW_ITEM}_cb`) > 0;
/** เปลี่ยนสีได้ไหม: null = ได้ · ข้อความ = เหตุผลที่ไม่ได้ (server ตรวจ) */
export function spwColorCheck(color: unknown, count: (item: string) => number): string | null {
  if (!isSpwColor(color)) return "ไม่มีสีนี้";
  if (!spwOwned(count)) return `ยังไม่มี${SPW_NAME}`;
  return null;
}

// ---------- ปีกสายน้ำ (Siam Pass ฤดูกาล 2 "มหานทีสายน้ำ" · แพ็ก siam_pass_s2_river 2026-12-03) ----------
// ไอเทม 1 ชิ้น (SW2_ITEM) สลับได้ 4 สี · ปีกที่สวม = kind "sw2_<สี>" · สีล่าสุด quests.sw2Col · ข้อมูลสี/ค่าพลัง/สมุดจาก shared/data/siam_pass_s2.json (wings)
// ต่างจากฤดู 1: ค่าพลังสูงกว่า (HP +6% · ATK/MATK +6% · ทุกสเตตัส +2) · สมุดปีกระดับทอง · isSpwKind ยังเป็นของฤดู 1 อย่างเดียว
// ภาพ: client/public/sprites/wings/spass2/ (tools/import_spass_s2.py) · เอฟเฟกต์ client/src/spassWing2Fx.ts
export const SW2_ITEM: string = S2.wings.item;
export const SW2_NAME: string = S2.wings.name;
export const SW2_COLORS = ["sapphire", "crystal", "emerald", "moonriver"] as const;
export type Sw2Color = (typeof SW2_COLORS)[number];
/** ชื่อสี · [สีหลัก, สีสว่าง, สีเข้ม] ตามแพ็ก */
export const SW2_COLOR_INFO: Readonly<Record<Sw2Color, { th: string; c: readonly [string, string, string] }>> = Object.fromEntries(
  SW2_COLORS.map((k) => { const x = S2.wings.colors.find((c) => c.key === k)!; return [k, { th: x.name, c: [x.c[0], x.c[1], x.c[2]] as const }]; }),
) as Record<Sw2Color, { th: string; c: readonly [string, string, string] }>;
export const SW2_DEFAULT_COLOR: Sw2Color = "sapphire";
export const SW2_HP_PCT: number = S2.wings.statsData.hpPct, SW2_ATK_PCT: number = S2.wings.statsData.atkPct, SW2_MATK_PCT: number = S2.wings.statsData.matkPct, SW2_ALL_STATS: number = S2.wings.statsData.allStats;
export const SW2_BONUS_TEXT = `HP สูงสุด +${SW2_HP_PCT}% · ATK/MATK +${SW2_ATK_PCT}% · ทุกสเตตัส +${SW2_ALL_STATS}`;
/** รหัสช่องในสมุดปีก (ทั้ง 4 สีนับเป็นปีกเดียว) */
export const SW2_BOOK_KIND = "sw2";
export const isSw2Color = (c: unknown): c is Sw2Color => typeof c === "string" && (SW2_COLORS as readonly string[]).includes(c);
export const sw2Kind = (c: Sw2Color): string => `sw2_${c}`;
export const isSw2Kind = (k: unknown): boolean => typeof k === "string" && k.startsWith("sw2_") && isSw2Color(k.slice(4));
export const sw2ColorOf = (k: unknown): Sw2Color | null => (isSw2Kind(k) ? ((k as string).slice(4) as Sw2Color) : null);
export const sw2ColorPick = (saved: unknown): Sw2Color => (isSw2Color(saved) ? saved : SW2_DEFAULT_COLOR);
/** ไอคอนไอเทมตามสี (sprites/items/wing-spass2-<สี>-16/32/64.png) */
export const sw2Icon = (c: Sw2Color | null | undefined): string => `wing-spass2-${c ?? SW2_DEFAULT_COLOR}`;
export const sw2Owned = (count: (item: string) => number): boolean => count(SW2_ITEM) > 0 || count(`${SW2_ITEM}_cb`) > 0;
export function sw2ColorCheck(color: unknown, count: (item: string) => number): string | null {
  if (!isSw2Color(color)) return "ไม่มีสีนี้";
  if (!sw2Owned(count)) return `ยังไม่มี${SW2_NAME}`;
  return null;
}
/** ค่าพลังจากปีก Siam Pass ที่สวม (ฤดู 1 หรือ 2 · ไม่ใช่ = null) · atk/matk/hp เป็น % · stat = บวกทุกสเตตัส */
export const spassWingStats = (kind: unknown): { atk: number; matk: number; hp: number; stat: number } | null =>
  isSw2Kind(kind) ? { atk: SW2_ATK_PCT, matk: SW2_MATK_PCT, hp: SW2_HP_PCT, stat: SW2_ALL_STATS } : isSpwKind(kind) ? { atk: SPW_ATK_PCT, matk: SPW_ATK_PCT, hp: SPW_HP_PCT, stat: 0 } : null;
