// ตารางรางวัลเคลียร์ดันเจี้ยน (แพ็กดีไซน์หน้าต่างดันเจี้ยน dungeon_data.json · ผู้ใช้สั่ง 2026-11-03 ใช้เป็นรางวัลจริง)
//   ทุกคนที่อยู่ในห้องตอนบอสตายได้ต่อคน: ของ "amount" = ได้แน่นอน · ของ "pct" = สุ่มแยกทีละรายการต่อคนต่อรอบ (rng ของ server)
//   ใช้ร่วม client (ตารางในหน้าต่าง) / server (สุ่มจริง) · ของในเกมที่ได้จากดันเป็นแบบผูกตัวละคร (_cb) ตามแบบหอคอย/บอสโลก ยกเว้นหินแดง (ดันเจี้ยนให้แบบปกติมาตลอด)
//   การ์ดบอส (การ์ดจอมพลออร์คผลึกกระจก / การ์ดเจ้าพยัคฆ์ยันต์ทอง): มีแล้วตั้งแต่แพ็ก card_book_embed (2026-11-04 · shared/cardConfig.ts card_dg_<ดัน> ระดับ d)
//   ใช้ฝังสมุดอย่างเดียว · สุ่มต่อคนต่อรอบตาม DG_CARD_DROP (โอกาสเดิมของแพ็กดันเจี้ยน ไม่ได้ปรับ) · ดันที่ไม่มีในตาราง = ไม่ดรอปการ์ด
import { RED_STONE } from "./items";

export const DG_MONEY = "money";
/** icon = ไฟล์ใน client/public/ui/dungeon2/items/ (ไอคอนจากแพ็ก) */
export interface DgRewardDef { item: string; name: string; icon: string; amount?: number; pct?: number }
export type DgRewardTable = Record<string, Record<string, DgRewardDef[]>>;   // ดัน → คีย์ระดับ → รายการ

const BIA = (amount: number): DgRewardDef => ({ item: DG_MONEY, name: "เบี้ย", icon: "icon_bia", amount });
const RED = (pct: number): DgRewardDef => ({ item: RED_STONE, name: "หินแดง", icon: "red_stone", pct });
const STEEL = (amount: number): DgRewardDef => ({ item: "mat_enh_a", name: "เหล็กกล้า", icon: "icon_steel", amount });
const CORE = (amount: number): DgRewardDef => ({ item: "mat_enh_b", name: "แก่นเสริมแกร่ง", icon: "icon_core", amount });
const YANTRA = (guard: number, lock: number, luck: number, rerow: number): DgRewardDef[] => [
  { item: "charm_protect_cb", name: "ยันต์กันแตก", icon: "yan_guard2", pct: guard },
  { item: "reroll_lock_cb", name: "ยันต์ล็อค", icon: "yan_lock2", pct: lock },
  { item: "charm_luck_cb", name: "ยันต์เพิ่มโชค", icon: "yan_luck2", pct: luck },
  { item: "reroll_line_cb", name: "ยันต์รีแถว", icon: "yan_rerow", pct: rerow },
];
const M = YANTRA(1.5, 3, 0.15, 25), T = YANTRA(1, 2, 0.1, 20);

export const DG_REWARDS: DgRewardTable = {
  mirror: {
    easy: [BIA(8_000), RED(5), ...M],
    normal: [BIA(18_000), RED(9), STEEL(8), ...M],
    hard: [BIA(35_000), RED(14), CORE(8), ...M],
    hell: [BIA(70_000), RED(20), CORE(15), ...M],
  },
  tiger: {
    easy: [BIA(5_000), RED(3), ...T],
    normal: [BIA(12_000), RED(6), STEEL(5), ...T],
    hard: [BIA(25_000), RED(10), CORE(5), ...T],
    hell: [BIA(50_000), RED(15), CORE(10), ...T],
  },
  // ชาละวันเกล็ดเพชร (แพ็ก dungeon_ui_v3 (1)): เบี้ยเท่านั้นในตารางนี้ · ชุดเกล็ดเพชร + เกล็ดเพชร สุ่มใน shared/chalawanGear.ts (ตัดหินแดง/แก่น/เหล็ก/ยันต์ออก)
  chalawan: { easy: [BIA(7_000)], normal: [BIA(16_000)], hard: [BIA(32_000)], hell: [BIA(65_000)] },
  // สระอโนดาตต้องสาป (แพ็ก 02_dungeon_anodat): เบี้ยทุกรอบที่ชนะ · กลีบบัว/แร่รุ้ง/ของ T+ เป็นโอกาส สุ่มใน shared/anodat.ts
  anodat: { easy: [BIA(120_000)], normal: [BIA(180_000)], hard: [BIA(260_000)], hell: [BIA(400_000)] },
};
/** การ์ดบอสดันเจี้ยน (โอกาส % ต่อคนต่อรอบเคลียร์ · ค่าเดิมของแพ็กหน้าต่างดันเจี้ยน) */
export const DG_CARD_DROP: Readonly<Record<string, { name: string; pct: number }>> = {
  mirror: { name: "การ์ดจอมพลออร์คผลึกกระจก", pct: 0.15 },
  tiger: { name: "การ์ดเจ้าพยัคฆ์ยันต์ทอง", pct: 0.1 },
  // แพ็ก card_book_1203 (dungeon_cards_3): เจ้าของเกมกำหนด 2026-12-03 = 0.1% ต่อคนต่อรอบที่ชนะ ทุกระดับความยาก (ระบุรายดัน ไม่ใช้ค่าเริ่มต้น)
  puroi: { name: "การ์ดปู่ร้อยพระ", pct: 0.1 },
  chalawan: { name: "การ์ดพญาชาละวัน", pct: 0.1 },
  anodat: { name: "การ์ดพญานาคบัวสวรรค์", pct: 0.1 },
};

/** @deprecated ชื่อเดิม */
export const DG_CARD_PENDING = DG_CARD_DROP;
/** แจกการ์ดบอสดันเจี้ยนตอนเคลียร์ (false = ปิด) */
export const DG_CARD_DROP_ON = true;
/** สุ่มการ์ดบอส 1 คน 1 รอบ: ได้ = รหัสไอเทม card_dg_<ดัน> · ไม่ได้/ปิด = null (เรียก rng 1 ครั้งเมื่อเปิด) */
export function rollDgCard(dg: string, rng: () => number = Math.random): string | null {
  if (!DG_CARD_DROP_ON) return null;
  const pct = DG_CARD_DROP[dg]?.pct;   // ดันที่ไม่อยู่ในตาราง = ไม่มีการ์ด (ไม่สุ่ม)
  return pct !== undefined && rng() * 100 < pct ? `card_dg_${dg}` : null;
}
export const dgRewardsOf = (dg: string, tier: string): DgRewardDef[] => DG_REWARDS[dg]?.[tier] ?? [];
export interface DgRewardRoll { money: number; items: { item: string; count: number }[] }
/** สุ่มรางวัล 1 คน 1 รอบ: ของแน่นอนได้ครบ · ของโอกาสสุ่ม rng() * 100 < pct แยกทีละรายการ (เรียก rng ครั้งละรายการตามลำดับตาราง) */
export function rollDgReward(dg: string, tier: string, rng: () => number = Math.random): DgRewardRoll {
  const out: DgRewardRoll = { money: 0, items: [] };
  for (const r of dgRewardsOf(dg, tier)) {
    const n = r.amount ?? (r.pct !== undefined && rng() * 100 < r.pct ? 1 : 0);
    if (n <= 0) continue;
    if (r.item === DG_MONEY) out.money += n;
    else out.items.push({ item: r.item, count: n });
  }
  return out;
}
