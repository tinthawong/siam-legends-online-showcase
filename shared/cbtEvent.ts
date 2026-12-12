// กิจกรรม CBT แจกของตามเลเวล (ผู้ใช้สั่ง 2026-10-21): Lv10–100 ขั้นละ 10 · ถึงเลเวลแล้วกดรับเองในสมุดเควสต์ แท็บกิจกรรม · ตัวละครละครั้งต่อขั้น
// รางวัล = เบี้ย เลเวล × 100 (เพดาน 10,000) + แพ็กยาแดง/ฟ้าอย่างละ 30 (Lv10–30 ยาเล็ก · Lv40–60 ยากลาง · Lv70–100 ยาใหญ่) · server ตัดสิน (MapRoom.cbtClaim)
// ที่รับแล้วเก็บใน quests.cbt (เลขเลเวล) · ปิดกิจกรรม = CBT_LEVEL_EVENT_ENABLED false
export const CBT_LEVEL_EVENT_ENABLED = true;
export interface CbtReward { lv: number; money: number; items: { item: string; count: number }[] }
const potions = (lv: number): { item: string; count: number }[] => {
  const s = lv <= 30 ? "" : lv <= 60 ? "_mid" : "_big";
  return [{ item: `potion_red${s}_cb`, count: 30 }, { item: `potion_sky${s}_cb`, count: 30 }];   // ผูกตัวละคร (ตรวจบั๊ก 2026-11-15: เดิมย้ายได้ = ปั๊มตัวใหม่เอายา)
};
export const CBT_LEVEL_REWARDS: readonly CbtReward[] = Array.from({ length: 10 }, (_, i) => (i + 1) * 10).map((lv) => ({ lv, money: Math.min(10_000, lv * 100), items: potions(lv) }));
export const cbtRewardOf = (lv: unknown): CbtReward | undefined => CBT_LEVEL_REWARDS.find((r) => r.lv === lv);
/** อ่านรายการที่รับแล้วจาก quests.cbt (ค่าเสีย = ทิ้ง) */
export const parseCbt = (v: unknown): number[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const out = [...new Set(v.filter((x) => Number.isInteger(x) && cbtRewardOf(x)))] as number[];
  return out.length ? out.sort((a, b) => a - b) : undefined;
};
