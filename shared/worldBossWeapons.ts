// อาวุธบอสโลก 24 ชิ้น (ผู้ใช้สั่ง 2026-10-23 · ภาพ boss_weapons_pack: 3 ชุด × 8 แบบ) — ใส่ได้ Lv WBW_LEVEL
// พลัง = ATK/MATK ของอาวุธตระกูลเดียวกัน (fam) เทียร์ WBW_BASE_TIER × WBW_POWER_MULT (ผู้ใช้สั่ง "โหดกว่า T8 สัก 30%" · คำนวณใน equipment.ts wbwRows) · ออฟสุ่ม WBW_OFF_LINES แถวตอนได้ของ (gearRoll wbwRoll)
// ได้จากบอสโลก (ผู้ใช้สั่ง 2026-10-23): ฆ่าสำเร็จ ผู้ติดอันดับดาเมจแต่ละคนสุ่ม WBW_DROP_PCT% ได้ 1 ชิ้นจากชุดของบอสตัวนั้น (ส่งเข้าจดหมาย) · GM แจกได้ด้วย /give wbw

export const WBW_LEVEL = 180;
export const WBW_OFF_LINES = 5;
export const WBW_DROP_PCT = 1;
export const WBW_BASE_TIER = "T8";
export const WBW_POWER_MULT = 1.3;
export const WBW_TIER_LABEL = "บอสโลก";

export const WBW_SETS = [
  { key: "erw", name: "เอราวัณมาร", boss: "wb_elephant" },
  { key: "nag", name: "พญานาค", boss: "wb_naga" },
  { key: "tsk", name: "ทศกัณฐ์", boss: "wb_demon" },
] as const;
/** ชนิดอาวุธ → อาชีพ + ตระกูลอาวุธเดิม (prefix รหัสใน equipment_stats เช่น wpn_muay_wrap_t22) */
export const WBW_KINDS = [
  { key: "wraps", name: "ผ้าพันมือ", cls: "muay", fam: "wpn_muay_wrap" },
  { key: "knuckles", name: "กำปั้นเหล็ก", cls: "muay", fam: "wpn_muay_knuckle" },
  { key: "pistol", name: "ปืนพก", cls: "gun", fam: "wpn_gun_pistol" },
  { key: "rifle", name: "ปืนยาว", cls: "gun", fam: "wpn_gun_rifle" },
  { key: "saber", name: "ดาบโค้งคู่", cls: "twinblade", fam: "wpn_twinblade_twinsword" },
  { key: "kris", name: "กริชคู่", cls: "twinblade", fam: "wpn_twinblade_twindagger" },
  { key: "scepter", name: "คฑา", cls: "mage", fam: "wpn_mage_staff" },
  { key: "scroll", name: "ใบลาน", cls: "mage", fam: "wpn_mage_scripture" },
] as const;

export interface WbwDef { item: string; name: string; icon: string; cls: string; fam: string; set: string; boss: string }
export const WBW_DEFS: readonly WbwDef[] = WBW_SETS.flatMap((s) => WBW_KINDS.map((k) => ({
  item: `wbw_${s.key}_${k.key}`, name: `${k.name}${s.name}`, icon: `wbw-${s.key}-${k.key}`, cls: k.cls, fam: k.fam, set: s.key, boss: s.boss,
})));
const IDS = new Set(WBW_DEFS.map((d) => d.item));
export const isWbw = (item: string): boolean => IDS.has(item);
