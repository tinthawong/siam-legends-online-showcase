// ส่งของเมื่อ server ยืนยันการจ่ายแล้วเท่านั้น (server/src/premiumStore.ts creditPayment) · ของเข้าจดหมาย + ทองเข้ายอดทอง
// อุปกรณ์ = สำเนาผูกตัวละครของชิ้นจริงขั้น T1 (ใส่ได้ Lv.10) ตีบวก +5 มาแล้ว · ห้ามเทรด/ลงตลาด · ขายร้านได้ 0 เบี้ย · ตีบวกต่อได้
// ไฟล์นี้ห้าม import equipment/items (กันวน) · ค่าที่ผู้ใช้แก้เองได้อยู่ในไฟล์นี้ที่เดียว
export const SIAM_PACK_ENABLED = true;
export const SIAM_PACK_THB = 0;
export const SIAM_PACK_FULL_THB = 0;
export const SIAM_PACK_GOLD = 100;
export const SIAM_PACK_ENHANCE = 5;
export const SIAM_PACK_LEVEL = 10;
export const SIAM_PACK_PRODUCT = "siam_pack";   // mall_log.product (สิทธิ์ 1 ครั้งต่อตัวละคร)
/** ของแถม (เข้าจดหมาย) */
export const SIAM_PACK_BONUS: readonly { item: string; count: number }[] = [
  { item: "exp_ticket_1h_cb", count: 3 },   // บัตร x2 EXP 1 ชม. (ผูกตัวละคร เหมือนแพ็กเติมเงินอื่น)
  { item: "hw_potion", count: 100 },        // ยาฟื้นพลังใหญ่ = ยาบัฟฮาโลวีน HP 500 + SP 500 (ผู้ใช้สั่ง)
  { item: "mat_enh_a", count: 20 },         // เหล็กกล้า
];
export type SpkClass = "muay" | "twinblade" | "gun" | "mage" | "shaman";
export const SPK_CLASSES: readonly { cls: SpkClass; name: string }[] = [
  { cls: "muay", name: "นักมวย" }, { cls: "twinblade", name: "ดาบคู่" }, { cls: "gun", name: "นักปืน" }, { cls: "mage", name: "ฤๅษี" }, { cls: "shaman", name: "หมอผี" },
];
export const isSpkClass = (v: unknown): v is SpkClass => SPK_CLASSES.some((c) => c.cls === v);
/** ชิ้นจริงที่ใช้ทำสำเนา (ขั้น T1 ตัวท็อปที่ใส่ได้ Lv.10) · แหวนใส่ได้ Lv.10 ไม่มีในเกม จึงใช้ตะกรุด (เครื่องประดับ Lv.10) */
export const SPK_WEAPON: Readonly<Record<SpkClass, string>> = {
  muay: "wpn_muay_wrap_t3", twinblade: "wpn_twinblade_twin-sword_t3", gun: "wpn_gun_rifle_t3", mage: "wpn_mage_scripture_t3", shaman: "wpn_mage_staff_t3",
};
export const SPK_COMMON: readonly string[] = ["helm_t3", "armor_t3", "takrut"];
export const SPK_BASES: readonly string[] = [...Object.values(SPK_WEAPON), ...SPK_COMMON];
/** รหัสสำเนาผูกตัวละคร */
export const spkId = (base: string): string => `spk_${base}`;
export const spkGearOf = (cls: SpkClass): string[] => [SPK_WEAPON[cls], ...SPK_COMMON].map(spkId);
/** แพ็กเกจเติมเงินของ Siam Pack (แยกจาก TOPUP_PACKAGES · id บอกอาชีพที่เลือกตอนซื้อ) */
export const spkPkgId = (cls: SpkClass): string => `spk_${cls}`;
export const spkClassOfPkg = (pkg: unknown): SpkClass | null => {
  const m = typeof pkg === "string" ? /^spk_([a-z]+)$/.exec(pkg) : null;
  return m && isSpkClass(m[1]) ? m[1] : null;
};
/** สิทธิ์ต่อตัวละคร: ใช้เวลาสร้างตัวละครแยกตัวในบัญชีเดียวกัน (เหมือนชุดมือใหม่) */
export const spkReq = (userId: string, charCreatedAt: number): string => `spk:${userId}:${charCreatedAt}`;
