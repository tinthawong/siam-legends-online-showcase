// ร้านทอง (ไอเทมมอลล์): ใช้ทอง (characters.gold · ได้จากเติมเงินเท่านั้น) ซื้อของพิเศษ — แก้ราคา/เนื้อหาที่ไฟล์นี้ที่เดียว
// ดีไซน์จากผู้ใช้ (artifact ร้านทอง) · server ตัดสินทุกอย่าง (ตรวจทอง/จำนวน/ซื้อได้ครั้งเดียว → หักทอง + ให้ของใน D1 batch เดียว)
// ชุดแต่งตัว (คอสตูม) ยังไม่ทำ (ผู้ใช้สั่งแยกไปทำภายหลัง) · ขยายช่องกระเป๋า/คลัง/บัตรเปลี่ยนชื่อ: เกมยังไม่มีระบบรองรับ จึงแสดงเป็น "เร็ว ๆ นี้" ซื้อไม่ได้
export const MALL_ENABLED = true;
/** ของจากร้านทองทุกชิ้นผูกตัวละคร (เจ้าของสั่ง 2026-11-05 · server ให้แบบ _cb ผ่าน mallGrantItem ใน shared/items.ts) · ข้อความในหน้าร้าน */
export const MALL_BOUND_TEXT = "ผูกตัวละคร: ใช้ได้เฉพาะตัวละครที่ซื้อ · ขาย/ทิ้ง/เทรด/ฝากคลัง/ลงตลาดไม่ได้";
/** บัตร x2 EXP/ดรอปลงตลาด/เทรดได้ (ผู้ใช้สั่ง 2026-11-06 · shared/items.ts MALL_TRADABLE) */
export const MALL_TRADABLE_TEXT = "บัตรนี้ลงขายในตลาดและเทรดได้";
import { PET_FOODS, PET_SYSTEM_ENABLED } from "./petSystemConfig";
import { GACHA_WINGS } from "./wingGacha";
import { WB_WINGS } from "./worldBoss";
import { REBIRTH_WING } from "./rebirthConfig";
import { HW_NAMEPLATES, HW_WINGS } from "./halloweenGacha";
import { LOY_NAMEPLATES, LOY_WINGS } from "./loyEvent";
import { RIVER_NAMEBAR, RIVER_NAMEBAR_ITEM, RIVER_NAMEBAR_KIND, type RiverText } from "./riverTitles";
import { SPW_COLORS, SPW_COLOR_INFO, SPW_ITEM, SPW_NAME, SW2_COLORS, SW2_COLOR_INFO, SW2_ITEM, SW2_NAME, spwKind, sw2Kind } from "./spassWing";

export type MallCat = "starter" | "supply" | "card" | "pet" | "mount" | "wing" | "wskin" | "nameplate" | "costume";
export interface MallProduct {
  id: string; cat: MallCat; hot?: boolean; icon: "pack" | "ticket" | "bag";
  name: string; short: string; desc: string; lines: string[];
  price: number;                       // ทอง/ชุด (บัตร VIP: ดู CARD_DURATIONS)
  once?: boolean;                      // ซื้อได้ครั้งเดียวต่อบัญชี
  maxQty: number;                      // ซื้อได้ครั้งละกี่ชุด (once = 1)
  limit?: number;                      // ซื้อได้สูงสุดกี่ครั้งตลอดบัญชี (แถบ "ซื้อแล้ว n/limit")
  daily?: number;                      // ซื้อได้กี่ครั้งต่อวัน (รีเที่ยงคืนเวลาไทย · counts ของสินค้านี้ = ยอดวันนี้ · server/src/mallStore.ts loadMall)
  grant: { item: string; count: number }[];   // ของที่ได้ต่อ 1 ชุด (เข้ากระเป๋าตรง)
  food?: { id: string; count: number }[];   // อาหารสัตว์เลี้ยงที่ได้ต่อ 1 ชุด (เข้าคลังอาหารของบัญชี ตาราง pet_food · ไม่ผ่านกระเป๋า · ใช้กับระบบสัตว์เต็ม)
  soon?: boolean;                      // ยังไม่มีระบบรองรับ: แสดงแต่ซื้อไม่ได้
}

/** ปีกคริสตัลจันทรา + ออร่าฟ้า (คอสตูม ภาพล้วน): ซื้อครั้งเดียวต่อบัญชี สวมให้เองทุกตัวละคร · ผู้ซื้อ = นับจาก mall_log (ไม่ต้องมี migration) */
export const WING_CRYSTAL_PRODUCT = "wing_crystal";
export const WING_CRYSTAL_ITEM = "wing_crystal_item";
/** ปีกคอสตูมในร้านทอง: kind = แบบที่ client วาด · สวมได้ทีละแบบ · ซื้อครั้งเดียวต่อบัญชี (นับจาก mall_log) */
/** crystal/angel/phoenix = ร้านทอง · ที่เหลือ = ปีกกาชา (shared/wingGacha.ts GACHA_WINGS) */
export type WingKind = string;
export const WINGS: readonly { kind: WingKind; product: string; item: string; name: string }[] = [
  { kind: "crystal", product: WING_CRYSTAL_PRODUCT, item: WING_CRYSTAL_ITEM, name: "ปีกคริสตัลจันทรา" },
  { kind: "angel", product: "wing_angel", item: "wing_angel_item", name: "ปีกนางฟ้า" },
  { kind: "phoenix", product: "wing_phoenix", item: "wing_phoenix_item", name: "ปีกฟีนิกซ์" },
  // ปีกกาชา 8 แบบ (ได้จากกาชาปีกเท่านั้น · ไม่มีขายในร้าน · mall_log product gacha_wing_<kind>)
  ...GACHA_WINGS.map((w) => ({ kind: w.kind, product: w.product, item: w.item, name: w.th })),
  // ปีกบอสโลก 3 แบบ (ดรอปจากบอสโลก · ไม่มีขาย · ความเป็นเจ้าของ = มีไอเทมในกระเป๋า ไม่ใช่ mall_log)
  ...WB_WINGS.map((w) => ({ kind: w.kind, product: w.product, item: w.item, name: w.name })),
  // ปีกฮาโลวีน 4 แบบ (กาชา/ร้านแลกอีเวนต์ shared/halloweenGacha.ts · ไม่มีขาย · ความเป็นเจ้าของ = มีไอเทมในกระเป๋า)
  ...HW_WINGS.map((w) => ({ kind: w.kind, product: `hw_wing_${w.kind}`, item: `wing_${w.kind}_item`, name: w.name })),
  // ปีก Siam Pass ขั้น 50 (shared/spassWing.ts): ไอเทมเดียว 6 สี (kind spw_<สี>) · ความเป็นเจ้าของ = มีไอเทมในกระเป๋า · product ไม่มีขาย (ไม่อยู่ใน mall_log)
  ...SPW_COLORS.map((c) => ({ kind: spwKind(c), product: `spass_wing_${c}`, item: SPW_ITEM, name: `${SPW_NAME} (${SPW_COLOR_INFO[c].th})` })),
  // ปีกสายน้ำ Siam Pass ฤดู 2 (shared/spassWing.ts SW2_*): ไอเทมเดียว 4 สี (kind sw2_<สี>) · ความเป็นเจ้าของ = มีไอเทมในกระเป๋า · ไม่มีขาย
  ...SW2_COLORS.map((c) => ({ kind: sw2Kind(c), product: `spass2_wing_${c}`, item: SW2_ITEM, name: `${SW2_NAME} (${SW2_COLOR_INFO[c].th})` })),
  // ปีกจุติ (รางวัลจุติครั้งที่ 5 · shared/rebirthConfig.ts) · ความเป็นเจ้าของ = มีไอเทมในกระเป๋า · ไม่มีขาย
  { kind: REBIRTH_WING.kind, product: REBIRTH_WING.product, item: REBIRTH_WING.item, name: REBIRTH_WING.name },
  // ปีกลอยกระทง 4 แบบ (กิจกรรมลอยกระทง shared/loyEvent.ts · ไม่มีขาย · ความเป็นเจ้าของ = มีไอเทมในกระเป๋า · ภาพนิ่ง V2Wings)
  ...LOY_WINGS.map((w) => ({ kind: w.kind, product: `loy_wing_${w.kind}`, item: w.item, name: w.name })),
];
/** รหัสไอเทมแบบผูกตัวละคร "<ของเดิม>_cb" (ของขวัญจากเพื่อน · shared/mallGift.ts) → รหัสของเดิม (ค้นหาสกิน/กรอบชื่อ/ชุดได้ทั้งสองแบบ) */
export const cbBase = (id: unknown): unknown => (typeof id === "string" && id.endsWith("_cb") ? id.slice(0, -3) : id);
export const wingByProduct = (id: unknown) => WINGS.find((w) => w.product === id);
export const wingByItem = (id: unknown) => WINGS.find((w) => w.item === id);
export const wingByKind = (k: unknown) => WINGS.find((w) => w.kind === k);
/** สกินอาวุธในร้านทอง (ดีไซน์ผู้ใช้ mall_gun.html): เอฟเฟกต์ติดอาวุธตลอด แม้ตอนใช้สกิล + ตัวเลขดาเมจชุดเดียวกับสกิน · kind = ธีมที่ client วาด
 *  ซื้อครั้งเดียวต่อบัญชี (นับจาก mall_log ไม่ต้องมี migration) · ไอเท็มอยู่แท็บมอลในกระเป๋า กดใช้ = ใส่/ถอด · ใส่ได้ทีละแบบ · แต่งตัวอย่างเดียว ไม่มีผลต่อค่าพลัง */
export type WeaponSkinKind = "light" | "dark" | "rainbow" | "holo" | "blood" | "candy" | "hw_pumpkin" | "hw_wisp" | "hw_candy" | "hw_bone" | "lion_gold" | "tw_thunder" | "tw_wave" | "loy_leaf" | "loy_river" | "loy_candle" | "loy_lantern" | "loy_moon";
export const WEAPON_SKINS: readonly { kind: WeaponSkinKind; product: string; item: string; name: string }[] = [
  { kind: "light", product: "wskin_light", item: "wskin_light_item", name: "สกินอาวุธธาตุแสง" },
  { kind: "dark", product: "wskin_dark", item: "wskin_dark_item", name: "สกินอาวุธธาตุมืด" },
  { kind: "rainbow", product: "wskin_rainbow", item: "wskin_rainbow_item", name: "สกินอาวุธรุ้งอ้วนสดใส" },   // ดีไซน์ผู้ใช้ bub_rainbow
  { kind: "holo", product: "wskin_holo", item: "wskin_holo_item", name: "สกินอาวุธโฮโลแกรมรุ้ง" },   // ดีไซน์ผู้ใช้ rainbow_holo
  { kind: "blood", product: "wskin_blood", item: "wskin_blood_item", name: "สกินอาวุธเลือดหยด" },   // ดีไซน์ผู้ใช้ blood_drip
  { kind: "candy", product: "wskin_candy", item: "wskin_candy_item", name: "สกินอาวุธขนมหวาน" },   // ดีไซน์ผู้ใช้ candy (cute_candy)
  // ฮาโลวีน (แพ็ก weapon_costume_fx.html): ได้จากกาชาฮาโลวีนเท่านั้น ไม่ขายในร้านทอง (ตั้งใจไม่ใส่ใน MALL_PRODUCTS) · ถ้าบันทึกการได้มาใน mall_log ด้วย product ด้านล่าง ตอนเข้าเกมจะคืนไอเท็มให้เองเหมือนสกินที่ซื้อ
  { kind: "hw_pumpkin", product: "wskin_hw_pumpkin", item: "wskin_hw_pumpkin_item", name: "สกินอาวุธฟักทองไฟผี" },
  { kind: "hw_wisp", product: "wskin_hw_wisp", item: "wskin_hw_wisp_item", name: "สกินอาวุธไฟกระสือ" },
  { kind: "hw_candy", product: "wskin_hw_candy", item: "wskin_hw_candy_item", name: "สกินอาวุธลูกอมสาปแช่ง" },
  { kind: "hw_bone", product: "wskin_hw_bone", item: "wskin_hw_bone_item", name: "สกินอาวุธจันทน์ผีหลอก" },
  // รางวัลอันดับ 1 หอคอยรายสัปดาห์ (ไต่ครบ 100 ชั้นเร็วสุด · ผู้ใช้สั่ง 2026-10-26 · ดีไซน์ lion_gold_weapon_costumes.html) · ไม่ขายในร้านทอง · เทรดได้ (ความเป็นเจ้าของ = มีไอเทมในกระเป๋า)
  { kind: "lion_gold", product: "wskin_lion_gold", item: "wskin_lion_gold_item", name: "สกินอาวุธสิงห์ทองคำ" },   // เลิกแจก 2026-11-27 (แทนด้วยอัสนีบาต) · คนที่มีอยู่ใช้ต่อได้
  // รางวัลอันดับ 1 หอคอยรายสัปดาห์แทนสิงห์ทองคำ (tower_top1_thunder_skin_pack 2026-11-27) · เงื่อนไขรับ/ระยะเวลาเหมือนสิงห์ทองคำ · ไม่ขายในร้านทอง
  { kind: "tw_thunder", product: "wskin_tw_thunder", item: "wskin_tw_thunder_item", name: "สกินอัสนีบาตจ้าวหอคอย" },
  // คลื่นมหานที (แพ็ก update_20261203 skin_wave_reward · ธีม client/src/weaponSkin tw_wave): รางวัล Siam Pass ฤดู 2 พรีเมียมขั้น 20 เท่านั้น ไม่ขายในร้านทอง (ไม่ใส่ใน MALL_PRODUCTS) · ผูกตัวละคร · ความเป็นเจ้าของ = มีไอเทมในกระเป๋า (ไอเทมรหัสตาม siam_pass_s2.json)
  { kind: "tw_wave", product: "wskin_tw_wave", item: "skin_wave_weapon", name: "สกินอาวุธ คลื่นมหานที" },
  // ลอยกระทง (pack-20261117 05_loy_krathong_event · ธีม client/src/weaponSkin loy_*): ได้จากกิจกรรมลอยกระทงเท่านั้น ไม่ขายในร้านทอง (ตั้งใจไม่ใส่ใน MALL_PRODUCTS) · ความเป็นเจ้าของ = มีไอเทมในกระเป๋า
  { kind: "loy_leaf", product: "wskin_loy_leaf", item: "wskin_loy_leaf_item", name: "สกินอาวุธใบตองกระทง" },
  { kind: "loy_river", product: "wskin_loy_river", item: "wskin_loy_river_item", name: "สกินอาวุธสายน้ำจันทรา" },
  { kind: "loy_candle", product: "wskin_loy_candle", item: "wskin_loy_candle_item", name: "สกินอาวุธประทีปดาวเรือง" },
  { kind: "loy_lantern", product: "wskin_loy_lantern", item: "wskin_loy_lantern_item", name: "สกินอาวุธโคมลอยเพลิงทอง" },
  { kind: "loy_moon", product: "wskin_loy_moon", item: "wskin_loy_moon_item", name: "สกินอาวุธจันทร์เพ็ญ" },
];
export const wskinByProduct = (id: unknown) => WEAPON_SKINS.find((w) => w.product === id);
export const wskinByItem = (id: unknown) => WEAPON_SKINS.find((w) => w.item === cbBase(id));
/** สกินชุด (ผู้ใช้สั่ง 2026-10-22 · แพ็ก garuda_phaser_fx): เปลี่ยนภาพตัวละครทั้งตัว ใส่ได้เฉพาะอาชีพ/เพศที่กำหนด · ซื้อครั้งเดียวต่อบัญชี (นับจาก mall_log) */
export type CostumeKind = "garuda" | "monk" | "bangrachan" | "royal" | "boran";
export const COSTUMES: readonly { kind: CostumeKind; product: string; item: string; name: string; cls: string; gender: "male" | "female" | "any"; fitText: string; /** ซื้อได้เฉพาะอาชีพ/เพศที่ใส่ได้ (server ตรวจตอนซื้อ) */ buyOnlyFit?: boolean }[] = [
  { kind: "garuda", product: "costume_garuda", item: "costume_garuda_item", name: "ชุดครุฑ", cls: "twinblade", gender: "male", fitText: "ดาบคู่ชาย" },
  { kind: "monk", product: "costume_monk", item: "costume_monk_item", name: "ชุดพระ", cls: "mage", gender: "any", fitText: "ฤๅษี" },
  { kind: "bangrachan", product: "costume_dual_sword_bangrachan", item: "costume_dual_sword_bangrachan_item", name: "นายจันทร์หนวดเขี้ยว", cls: "twinblade", gender: "any", fitText: "ดาบคู่" },   // ผู้ใช้สั่ง 2026-11-08 · ร้านทอง 500 ทอง · ดาบคู่ทุกเพศ (สเปกไม่จำกัดเพศ)
  { kind: "royal", product: "costume_gunner_royal", item: "costume_gunner_royal_item", name: "พระนเรศวร", cls: "gun", gender: "any", fitText: "นักปืน", buyOnlyFit: true },
  { kind: "boran", product: "costume_muay_boran", item: "costume_muay_boran_item", name: "จาพนม", cls: "muay", gender: "any", fitText: "นักมวย", buyOnlyFit: true },   // ผู้ใช้สั่ง 2026-11-08 · ร้านทอง 500 ทอง · นักมวยทุกเพศ · แพ็กสั่ง: ซื้อได้เฉพาะนักมวย   // ผู้ใช้สั่ง 2026-11-08 · ร้านทอง 500 ทอง · นักปืนทุกเพศ · แพ็กสั่ง: ซื้อได้เฉพาะนักปืน   // ผู้ใช้สั่ง 2026-10-29 · ร้านทอง 500 ทอง · ฤๅษีทุกเพศ (สเปกไม่จำกัดเพศ)
];
export const costumeByProduct = (id: unknown) => COSTUMES.find((c) => c.product === id);
export const costumeByItem = (id: unknown) => COSTUMES.find((c) => c.item === cbBase(id));
/** ตัวละครนี้ใส่ชุดนี้ได้ไหม (อาชีพ + เพศ) */
export const costumeFits = (c: { cls: string; gender: string }, cls: string | null | undefined, gender: string | null | undefined): boolean => cls === c.cls && (c.gender === "any" || (gender === "female" ? "female" : "male") === c.gender);
/** กรอบชื่อ (ผู้ใช้ส่งภาพ nameplates-thin 2026-10-20): กรอบใต้ชื่อตัวละครที่ทุกคนเห็น · ซื้อครั้งเดียวต่อบัญชี (นับจาก mall_log)
 *  ไอเท็มเข้ากระเป๋า (แท็บมอล) กดใช้ = ใส่/ถอด ใส่ได้ทีละแบบ · ราคาตามความหายาก (ผู้ใช้เลือก: ธรรมดา 150 · พิเศษ 250 · หายาก 350 · ตำนาน 500)
 *  ภาพ client/public/ui/nameplate/np-<kind>_L/_M/_R.png (แบบยืดตามความยาวชื่อ) · np-<kind>-icon.png (ภาพเต็ม 120 px) */
/** ชนิดกรอบ = ชื่อไฟล์ภาพ (np-<kind>) · ชุดแรก 8 แบบ (nameplates-thin) + ชุดใหญ่ 32 แบบ (nameplates-pack · tools/import_nameplate_pack.py · 2026-10-20) */
export type NameplateKind = string;
/** ความกว้างหัว/ท้ายของกรอบชื่อลอยกระทง (ผลจาก tools/import_loy_assets.py) */
const LOY_NP_CUT: Readonly<Record<string, { cl: number; cr: number }>> = { loy_leaf: { cl: 38, cr: 38 }, loy_lantern: { cl: 40, cr: 40 }, loy_moon: { cl: 39, cr: 39 }, loy_lotus: { cl: 36, cr: 36 }, loy_gold: { cl: 36, cr: 36 }, loy_full: { cl: 36, cr: 36 } };
export type NameplateRarity = "ธรรมดา" | "พิเศษ" | "หายาก" | "ตำนาน";
export const NAMEPLATE_PRICE: Record<NameplateRarity, number> = { "ธรรมดา": 150, "พิเศษ": 250, "หายาก": 350, "ตำนาน": 500 };
/** h = ความสูงภาพ (พิกเซล) · cl/cr = ความกว้างภาพหัว/ท้าย (ไม่ระบุ = 34 เหมือนชุดแรก) · ty = แถบกลางอยู่ต่ำกว่ากึ่งกลางภาพกี่พิกเซล (วางตัวหนังสือบนแถบ · วัดจากภาพ _M) */
/** img = กรอบชื่อแบบภาพเดียว (ไม่ยืด · ชื่อย่อขนาดให้อยู่ในช่องข้อความ text) ภาพ /ui/nameplate/np-<kind>-s|l.webp · ar = สูง/กว้าง · pass = รางวัล Siam Pass เท่านั้น (ไม่ขายในร้านทอง) */
export const NAMEPLATES: readonly { kind: NameplateKind; product: string; item: string; name: string; rarity: NameplateRarity; h: number; cl?: number; cr?: number; ty?: number; img?: { ar: number; text: RiverText }; pass?: true }[] = [
  { kind: "lotus", product: "np_lotus", item: "np_lotus_item", name: "กรอบชื่อใบบัวเขียว", rarity: "ธรรมดา", h: 21 },
  { kind: "jasmine", product: "np_jasmine", item: "np_jasmine_item", name: "กรอบชื่อพวงมาลัยมะลิ", rarity: "ธรรมดา", h: 25 },
  { kind: "wave", product: "np_wave", item: "np_wave_item", name: "กรอบชื่อลายคลื่นน้ำ", rarity: "พิเศษ", h: 21 },
  { kind: "flame", product: "np_flame", item: "np_flame_item", name: "กรอบชื่อกนกไฟ", rarity: "พิเศษ", h: 24 },
  { kind: "silk", product: "np_silk", item: "np_silk_item", name: "กรอบชื่อสไบม่วงทอง", rarity: "หายาก", h: 25 },
  { kind: "naga", product: "np_naga", item: "np_naga_item", name: "กรอบชื่อหัวนาคคู่", rarity: "หายาก", h: 31 },
  { kind: "royal", product: "np_royal", item: "np_royal_item", name: "กรอบชื่อราชรัตน์", rarity: "ตำนาน", h: 28 },
  { kind: "garuda", product: "np_garuda", item: "np_garuda_item", name: "กรอบชื่อครุฑทองคำ", rarity: "ตำนาน", h: 29 },
  // ชุดใหญ่ (ผู้ใช้ส่ง nameplates-pack 2026-10-20 · tools/import_nameplate_pack.py)
  { kind: "bamboo", product: "np_bamboo", item: "np_bamboo_item", name: "กรอบชื่อไผ่เขียว", rarity: "ธรรมดา", h: 26, cl: 30, cr: 30, ty: 1 },   // ธรรมชาติและเทศกาล
  { kind: "hibiscus", product: "np_hibiscus", item: "np_hibiscus_item", name: "กรอบชื่อดอกชบา", rarity: "ธรรมดา", h: 24, cl: 31, cr: 31, ty: 0 },   // ธรรมชาติและเทศกาล
  { kind: "elephant", product: "np_elephant", item: "np_elephant_item", name: "กรอบชื่อช้างเผือก", rarity: "หายาก", h: 25, cl: 35, cr: 35, ty: 1 },   // ธรรมชาติและเทศกาล
  { kind: "krathong", product: "np_krathong", item: "np_krathong_item", name: "กรอบชื่อกระทงลอย", rarity: "พิเศษ", h: 29, cl: 32, cr: 33, ty: 2.5 },   // ธรรมชาติและเทศกาล
  { kind: "skylantern", product: "np_skylantern", item: "np_skylantern_item", name: "กรอบชื่อโคมลอยฟ้า", rarity: "พิเศษ", h: 26, cl: 30, cr: 30, ty: 2.5 },   // ธรรมชาติและเทศกาล
  { kind: "makara", product: "np_makara", item: "np_makara_item", name: "กรอบชื่อมกรทอง", rarity: "หายาก", h: 32, cl: 34, cr: 35, ty: 2.5 },   // ธรรมชาติและเทศกาล
  { kind: "hongsa", product: "np_hongsa", item: "np_hongsa_item", name: "กรอบชื่อหงส์ทอง", rarity: "ตำนาน", h: 30, cl: 36, cr: 35, ty: 2.5 },   // ธรรมชาติและเทศกาล
  { kind: "firegaruda", product: "np_firegaruda", item: "np_firegaruda_item", name: "กรอบชื่อพญาครุฑเพลิง", rarity: "ตำนาน", h: 36, cl: 32, cr: 31, ty: 5.5 },   // ธรรมชาติและเทศกาล
  { kind: "incense", product: "np_incense", item: "np_incense_item", name: "กรอบชื่อธูปเทียนแพ", rarity: "ธรรมดา", h: 41, cl: 34, cr: 34, ty: 3 },   // ของมงคลไทย
  { kind: "umbrella", product: "np_umbrella", item: "np_umbrella_item", name: "กรอบชื่อร่มกระดาษสา", rarity: "ธรรมดา", h: 38, cl: 34, cr: 34, ty: 2 },   // ของมงคลไทย
  { kind: "chofa", product: "np_chofa", item: "np_chofa_item", name: "กรอบชื่อช่อฟ้า", rarity: "พิเศษ", h: 44, cl: 29, cr: 30, ty: 4.5 },   // ของมงคลไทย
  { kind: "drum", product: "np_drum", item: "np_drum_item", name: "กรอบชื่อฆ้องกลองชัย", rarity: "พิเศษ", h: 39, cl: 35, cr: 34, ty: 1 },   // ของมงคลไทย
  { kind: "flag", product: "np_flag", item: "np_flag_item", name: "กรอบชื่อธงชัยมงคล", rarity: "พิเศษ", h: 41, cl: 47, cr: 48, ty: 4 },   // ของมงคลไทย
  { kind: "barge", product: "np_barge", item: "np_barge_item", name: "กรอบชื่อเรือหงส์มงคล", rarity: "หายาก", h: 37, cl: 40, cr: 40, ty: 3 },   // ของมงคลไทย
  { kind: "goldlotus", product: "np_goldlotus", item: "np_goldlotus_item", name: "กรอบชื่อบัวทอง", rarity: "หายาก", h: 34, cl: 38, cr: 38, ty: 2 },   // ของมงคลไทย
  { kind: "deitycrown", product: "np_deitycrown", item: "np_deitycrown_item", name: "กรอบชื่อมงกุฎเทพ", rarity: "ตำนาน", h: 46, cl: 37, cr: 37, ty: 9 },   // ของมงคลไทย
  { kind: "boxer", product: "np_boxer", item: "np_boxer_item", name: "กรอบชื่อนักมวย", rarity: "พิเศษ", h: 32, cl: 32, cr: 32, ty: -1 },   // สายอาชีพและยศ
  { kind: "gunner", product: "np_gunner", item: "np_gunner_item", name: "กรอบชื่อนักปืน", rarity: "พิเศษ", h: 36, cl: 35, cr: 35, ty: 1 },   // สายอาชีพและยศ
  { kind: "dual", product: "np_dual", item: "np_dual_item", name: "กรอบชื่อดาบคู่", rarity: "พิเศษ", h: 37, cl: 36, cr: 35, ty: 1 },   // สายอาชีพและยศ
  { kind: "hermit", product: "np_hermit", item: "np_hermit_item", name: "กรอบชื่อนักบุญ", rarity: "พิเศษ", h: 43, cl: 36, cr: 36, ty: 2.5 },   // สายอาชีพและยศ
  { kind: "newbie", product: "np_newbie", item: "np_newbie_item", name: "กรอบชื่อผู้กล้าหน้าใหม่", rarity: "ธรรมดา", h: 31, cl: 30, cr: 30, ty: 0 },   // สายอาชีพและยศ
  { kind: "conqueror", product: "np_conqueror", item: "np_conqueror_item", name: "กรอบชื่อผู้พิชิตดันเจี้ยน", rarity: "หายาก", h: 35, cl: 31, cr: 31, ty: 1 },   // สายอาชีพและยศ
  { kind: "king", product: "np_king", item: "np_king_item", name: "กรอบชื่อราชันย์", rarity: "ตำนาน", h: 39, cl: 38, cr: 37, ty: 4.5 },   // สายอาชีพและยศ
  { kind: "legend", product: "np_legend", item: "np_legend_item", name: "กรอบชื่อตำนานสยาม", rarity: "ตำนาน", h: 43, cl: 40, cr: 40, ty: 6.5 },   // สายอาชีพและยศ
  { kind: "fire", product: "np_fire", item: "np_fire_item", name: "กรอบชื่อธาตุไฟ", rarity: "พิเศษ", h: 31, cl: 26, cr: 26, ty: 3.5 },   // ธาตุและฤดู
  { kind: "water", product: "np_water", item: "np_water_item", name: "กรอบชื่อธาตุน้ำ", rarity: "พิเศษ", h: 29, cl: 30, cr: 30, ty: 2.5 },   // ธาตุและฤดู
  { kind: "wind", product: "np_wind", item: "np_wind_item", name: "กรอบชื่อธาตุลม", rarity: "พิเศษ", h: 33, cl: 34, cr: 34, ty: 3.5 },   // ธาตุและฤดู
  { kind: "earth", product: "np_earth", item: "np_earth_item", name: "กรอบชื่อธาตุดิน", rarity: "พิเศษ", h: 33, cl: 33, cr: 32, ty: 3 },   // ธาตุและฤดู
  { kind: "light", product: "np_light", item: "np_light_item", name: "กรอบชื่อธาตุแสง", rarity: "หายาก", h: 36, cl: 31, cr: 31, ty: 1.5 },   // ธาตุและฤดู
  { kind: "dark", product: "np_dark", item: "np_dark_item", name: "กรอบชื่อธาตุมืด", rarity: "หายาก", h: 37, cl: 27, cr: 29, ty: 5.5 },   // ธาตุและฤดู
  { kind: "songkran", product: "np_songkran", item: "np_songkran_item", name: "กรอบชื่อสงกรานต์", rarity: "พิเศษ", h: 35, cl: 35, cr: 35, ty: 3.5 },   // ธาตุและฤดู
  { kind: "rain", product: "np_rain", item: "np_rain_item", name: "กรอบชื่อฤดูฝน", rarity: "ธรรมดา", h: 33, cl: 31, cr: 32, ty: 1 },   // ธาตุและฤดู
  // ฮาโลวีน 4 แบบ (กาชา/ร้านแลกอีเวนต์ · ไม่มีขายในร้านทอง · ภาพ np-hw_<k> สูง 30)
  ...HW_NAMEPLATES.map((n) => ({ kind: n.kind, product: `np_${n.kind}`, item: `np_${n.kind}_item`, name: n.name, rarity: "หายาก" as NameplateRarity, h: n.h, cl: n.cl, cr: n.cr })),
  // ลอยกระทง 6 แบบ (กิจกรรมลอยกระทง · ไม่มีขายในร้านทอง · ภาพ np-loy_<k> สูง 34 · tools/import_loy_assets.py)
  ...LOY_NAMEPLATES.map((n) => ({ kind: n.kind, product: `np_${n.kind}`, item: n.item, name: n.name, rarity: "หายาก" as NameplateRarity, h: 34, ...LOY_NP_CUT[n.kind] })),
  // กรอบชื่อสายน้ำ (Siam Pass ฤดู 2 พรีเมียมขั้น 35 · แพ็ก river_title_namebar · shared/riverTitles.ts): ภาพเดียว ไม่ยืด · ไม่ขายในร้านทอง (ALL_MALL_PRODUCTS กรองด้วย pass)
  { kind: RIVER_NAMEBAR_KIND, product: `np_${RIVER_NAMEBAR_KIND}`, item: RIVER_NAMEBAR_ITEM, name: RIVER_NAMEBAR.name, rarity: "ตำนาน", h: 46, img: { ar: RIVER_NAMEBAR.ar, text: RIVER_NAMEBAR.text }, pass: true },
];
export const nameplateByProduct = (id: unknown) => NAMEPLATES.find((n) => n.product === id);
export const nameplateByItem = (id: unknown) => NAMEPLATES.find((n) => n.item === cbBase(id));
export const nameplateByKind = (k: unknown) => NAMEPLATES.find((n) => n.kind === k);
export const GENDER_CARD_ITEM = "gender_card";
export const RENAME_CARD_ITEM = "rename_card";
export const REROLL_SCROLL_ITEM = "reroll_scroll";
export const EXP_TICKET_ITEM = "exp_ticket_2h";
export const EXP_TICKET_MS = 2 * 3600_000;      // ใบละ 2 ชม. (นับเฉพาะเวลาออนไลน์)
export const DROP_TICKET_ITEM = "drop_ticket_1h";
export const DROP_TICKET_MS = 3600_000;         // ใบละ 1 ชม. (นับเฉพาะเวลาออนไลน์)
export const DROP_TICKET_MULT = 2;              // ดรอป x2 (ไม่ซ้อนกับกิจกรรมดรอปทั้งเซิร์ฟ: ใช้ค่าที่สูงกว่า)
export const EXP_TICKET_PCT = 100;              // บัตร EXP = x2 (EXP +100% · ผู้ใช้สั่ง 2026-10-21 · เดิม +50%)
export const CARD_EXP_PCT = 20;
/** สิทธิ์ถาวรตามชื่อตัวละคร (ตั้งในหน่วยความจำตอนเข้าเกม ไม่เขียนฐาน) · หยุด = ลบชื่อออกแล้ว deploy
 *  vip = เหมือนบัตร VIP · exp = EXP x2 (เท่าบัตร EXP) · drop = ดรอป x2 (เท่าบัตรดรอป)
 *  NotRealXI: ผู้ใช้สั่ง 2026-10-29 "เพิ่ม vip และ xp x2 drop x2 ให้ NotRealXI ตลอดเวลา จนกว่าผมจะให้หยุด"
 *  Peeplay: ผู้ใช้สั่ง 2026-10-29 "เพิ่ม vip กับ exp x2 ให้ Peeplay ตลอดจนกว่าผมจะบอกให้หยุด" + "เพิ่มให้ Peeplay เลย x2 drop ด้วย" */
export type PermaPerk = "vip" | "exp" | "drop";
export const PERMA_PERKS: Readonly<Record<string, readonly PermaPerk[]>> = {
  NotRealXI: ["vip", "exp", "drop"],
  Peeplay: ["vip", "exp", "drop"],
};
export const hasPermaPerk = (name: string | undefined | null, perk: PermaPerk): boolean => !!name && Object.prototype.hasOwnProperty.call(PERMA_PERKS, name) && PERMA_PERKS[name].includes(perk);                 // บัตร VIP EXP +20%
/** สิทธิ์ VIP เพิ่ม (ผู้ใช้สั่ง 2026-10-21): ดรอป +20% (ไม่มีผลในดันเจี้ยน) · เกิดจุดเดิมฟรีวันละ 5 ครั้ง · วาปฟรีทุกแมพ (มีอยู่แล้ว) · ค่าตีบวกเบี้ย −20% (enhanceConfig VIP_ENHANCE_DISCOUNT_PCT) */
export const CARD_DROP_PCT = 20;
/** VIP: เบี้ยที่ได้จากมอนเพิ่ม % (ผู้ใช้สั่ง 2026-10-22) */
export const CARD_MONEY_PCT = 20;
export const VIP_REVIVE_FREE_PER_DAY = 5;
/** ของขวัญรายวันของบัตร VIP (ได้เมื่อเข้าเกมวันละครั้ง ตามเวลาไทย) */
/** ของขวัญรายวันของ VIP 1 กล่อง ส่งเข้าจดหมาย (ผู้ใช้สั่ง 2026-10-21: ยาแดง 20 · ยาฟ้า 20 · เดิมยาแดง/ฟ้า 10 เข้ากระเป๋าตรง) */
export const CARD_DAILY_GIFT: { item: string; count: number }[] = [{ item: "potion_red", count: 20 }, { item: "potion_sky", count: 20 }];

const FOOD_PACK = 10;
const FOOD_PACK_PRICE: Record<string, number> = Object.fromEntries(PET_FOODS.map((f) => [f.id, Math.round(f.exp * (f.gold ? 1.2 : 1))]));   // ทอง/ชุด 10 ชิ้น = สนิทต่อชิ้น (1 ทอง = สนิท 10) · อาหารทองแพงขึ้น 20% (ผู้ใช้สั่ง 2026-10-20 สมดุลกับค่าที่ได้)
/** ยันต์ย้ายตีบวกในร้านทอง: เปิดขายพร้อมหน้าช่างตีบวกใหม่ (ผู้ใช้สั่ง 2026-11-01 "เอาใส่มาก่อนในร้านทอง" · เดิมซ่อนไว้) · false = ซ่อน */
export const MOVE_YANTRA_IN_MALL = true;
const ALL_MALL_PRODUCTS: readonly MallProduct[] = [
  // แพ็กเติมเงิน (ผู้ใช้สั่ง 2026-10-21 · แทนแพ็กเดิม 2 แบบ): ซื้อได้ครั้งเดียวต่อตัวละคร · ของทุกชิ้นผูกตัวละคร (ขาย/ทิ้ง/เทรด/ฝากคลัง/ลงตลาดไม่ได้) · รูปแพ็กผู้ใช้จะส่งให้ทีหลัง
  { id: "pack_rookie", cat: "starter", hot: true, icon: "pack", name: "แพ็กเริ่มต้นมือใหม่", short: "VIP 1 วัน + บัตร x2 EXP + ยาใหญ่ 200 ขวด", price: 100, once: true, maxQty: 1,
    desc: "ซื้อได้ครั้งเดียวต่อตัวละคร · ของทุกชิ้นผูกตัวละคร ขาย/ทิ้ง/เทรด/ฝากคลัง/ลงตลาดไม่ได้", lines: ["บัตร VIP 1 วัน ×1", "บัตร x2 EXP 1 ชม. ×1", "ยา HP ใหญ่ ×100", "ยา SP ใหญ่ ×100"],
    grant: [{ item: "vip_card_1d", count: 1 }, { item: "exp_ticket_1h_cb", count: 1 }, { item: "potion_red_big_cb", count: 100 }, { item: "potion_sky_big_cb", count: 100 }] },   // ยาใหญ่ (ผู้ใช้สั่ง 2026-12-03 ผู้เล่นบ่นยาเล็ก · เดิมยาเล็ก)
  { id: "pack_amateur", cat: "starter", icon: "pack", name: "แพ็กมือสมัครเล่น", short: "VIP 7 วัน + บัตร x2 EXP ×6 + ยากลาง 300 ขวด", price: 450, once: true, maxQty: 1,
    desc: "ซื้อได้ครั้งเดียวต่อตัวละคร · ของทุกชิ้นผูกตัวละคร ขาย/ทิ้ง/เทรด/ฝากคลัง/ลงตลาดไม่ได้", lines: ["บัตร VIP 7 วัน ×1", "บัตร x2 EXP 1 ชม. ×6", "ยา HP กลาง ×150", "ยา SP กลาง ×150"],
    grant: [{ item: "vip_card_7d", count: 1 }, { item: "exp_ticket_1h_cb", count: 6 }, { item: "potion_red_mid_cb", count: 150 }, { item: "potion_sky_mid_cb", count: 150 }] },
  { id: "pack_expert", cat: "starter", icon: "pack", name: "แพ็กผู้ชำนาญ", short: "VIP 30 วัน + บัตร x2 EXP/ดรอป ×10 + ยาใหญ่ 500 ขวด", price: 1350, once: true, maxQty: 1,
    desc: "ซื้อได้ครั้งเดียวต่อตัวละคร · ของทุกชิ้นผูกตัวละคร ขาย/ทิ้ง/เทรด/ฝากคลัง/ลงตลาดไม่ได้", lines: ["บัตร VIP 30 วัน ×1", "บัตร x2 EXP 1 ชม. ×10", "บัตร x2 ดรอป 1 ชม. ×10", "ยา HP ใหญ่ ×250", "ยา SP ใหญ่ ×250"],
    grant: [{ item: "vip_card_30d", count: 1 }, { item: "exp_ticket_1h_cb", count: 10 }, { item: "drop_ticket_1h_cb", count: 10 }, { item: "potion_red_big_cb", count: 250 }, { item: "potion_sky_big_cb", count: 250 }] },
  { id: "card", cat: "card", hot: true, icon: "ticket", name: "บัตร VIP 30 วัน", short: "EXP/ดรอป +20% · เกิดที่เดิมฟรี · วาปฟรี · ตีบวก −20%", price: 1350, maxQty: 1,
    desc: "รับของขวัญทุกวันที่ล็อกอิน และได้ EXP เพิ่มระหว่างที่บัตรยังไม่หมดอายุ", lines: ["EXP +20% / ดรอป +20% (ดรอปไม่มีผลในดันเจี้ยน)", "เบี้ยจากมอนสเตอร์ +20%", "เกิดจุดเดิมฟรีวันละ 5 ครั้ง", "วาปฟรีทุกแผนที่", "ค่าตีบวกเบี้ย −20%", "ช้างเลี้ยงฟรีตลอดอายุ VIP", "ช่องกระเป๋าอุปกรณ์ +150 (รวม 250)", "ของขวัญรายวัน 1 กล่อง (ยาแดง 20 · ยาฟ้า 20) เข้าจดหมาย", "ใช้ได้เฉพาะตัวละครที่ซื้อ"], grant: [] },
  // ขยายช่องกระเป๋า: ทุกคน 100 ช่อง (shared/bagLimit.ts GEAR_BAG_MAX) · ขายเพิ่มชุดละ +10 ช่อง 100 ทอง (ผู้ใช้สั่ง 2026-10-21)
  { id: "bag10", cat: "supply", icon: "bag", name: "ขยายช่องกระเป๋า +10", short: "ช่องอุปกรณ์ +10 ถาวร", price: 100, maxQty: 1, limit: 10,   // ซื้อได้ 10 ครั้งต่อตัวละคร (ผู้ใช้สั่ง 2026-10-25)
    desc: "เพิ่มช่องเก็บอุปกรณ์ในกระเป๋า 10 ช่องถาวร ใช้ได้เฉพาะตัวละครที่ซื้อ ซื้อได้สูงสุด 10 ครั้งต่อตัวละคร ช่องบวกต่อกัน", lines: ["ช่องอุปกรณ์ +10 ถาวร", "ซื้อได้ 10 ครั้งต่อตัวละคร ช่องบวกต่อกัน", "ใช้ได้เฉพาะตัวละครที่ซื้อ"], grant: [] },
  // ขยายคลังเก็บของ: เอาออก (ผู้ใช้สั่ง 2026-10-21)
  // แถวบนของใช้เสริม: บัตรเปลี่ยนอาชีพ · บัตรเปลี่ยนเพศ · บัตรเปลี่ยนชื่อ (ผู้ใช้สั่ง 2026-10-21)
  // บัตรเปลี่ยนอาชีพ: เอากลับเข้ามอลล์เหมือนเดิม (ผู้ใช้สั่ง 2026-11-01 คืน · เคยเอาออกช่วงเช้า)
  { id: "classcard", cat: "supply", icon: "ticket", name: "บัตรเปลี่ยนอาชีพ", short: "เลือกอาชีพใหม่ทันที", price: 50,   /* ผู้ใช้สั่ง 2026-10-28 (เดิม 100) */ maxQty: 1,
    desc: "ซื้อแล้วบัตรเข้ากระเป๋า (แท็บมอล) กดใช้แล้วเลือกอาชีพใหม่ได้ทันที ค่าพลัง สกิล และสายถูกรีเซ็ต คืนแต้มทั้งหมด อาวุธของอาชีพเดิมถูกถอดเข้ากระเป๋า", lines: ["เลือกอาชีพใหม่ได้ทันที", "รีเซ็ตค่าพลัง/สกิล/สาย คืนแต้ม", "อาวุธอาชีพเดิมถอดเข้ากระเป๋า"], grant: [{ item: "class_card", count: 1 }] },
  { id: "reroll", cat: "supply", icon: "ticket", name: "ยันต์รีออฟ", short: "สุ่มออฟเสริมอุปกรณ์ใหม่ 1 ครั้ง", price: 50, maxQty: 10,   // ผู้ใช้สั่ง 2026-10-22 · ราคา 100 → 50 ทอง (2026-10-25) (ร้านแม่ค้ายาขาย 100,000 เบี้ยด้วย)
    desc: "ซื้อแล้วยันต์เข้ากระเป๋า กดใช้แล้วเลือกอุปกรณ์ที่มีออฟเสริม เพื่อสุ่มค่าออฟเสริมใหม่ทั้งหมด (จำนวนบรรทัดเท่าเดิม)", lines: ["สุ่มค่าออฟเสริมของอุปกรณ์ใหม่ทั้งหมด 1 ครั้ง", "จำนวนบรรทัดออฟเท่าเดิม", "ใช้กับอุปกรณ์ที่มีออฟเสริมเท่านั้น"], grant: [{ item: REROLL_SCROLL_ITEM, count: 1 }] },
  { id: "reroll_line", cat: "supply", icon: "ticket", name: "ยันต์รีแถว", short: "สุ่มออฟเสริมใหม่ทีละแถว", price: 30, maxQty: 10,   // ผู้ใช้สั่ง 2026-11-01 (หน้ารีออฟ ช่างตีบวก) · ราคาเดิม 100 → 50 → 30
    desc: "ใช้ที่ช่างตีบวก หน้ารีออฟ กด \"รีแถวนี้\" เพื่อสุ่มแถวที่เลือกใหม่ 1 แถว แถวอื่นไม่เปลี่ยน", lines: ["สุ่มออฟเสริมใหม่ 1 แถว", "แถวอื่นไม่เปลี่ยน", "ใช้ที่ช่างตีบวก หน้ารีออฟ (เสียเบี้ยตามเทียร์ของชิ้น)"], grant: [{ item: "reroll_line", count: 1 }] },
  { id: "reroll_lock", cat: "supply", icon: "ticket", name: "ยันต์ล็อครีออฟ", short: "ล็อคแถวที่ชอบตอนรีทั้งหมด", price: 150, maxQty: 10,   // ผู้ใช้สั่ง 2026-11-01 (หน้ารีออฟ ช่างตีบวก) · ราคาเดิม 100 → 150
    desc: "ใช้ที่ช่างตีบวก หน้ารีออฟ ล็อคแถวที่ชอบก่อนกด \"รีทั้งหมด\" แถวที่ล็อคไม่เปลี่ยน ใช้ 1 ใบต่อแถว หักเมื่อรีสำเร็จเท่านั้น", lines: ["ล็อค 1 แถวตอนรีทั้งหมด", "ล็อคได้สูงสุด จำนวนแถว - 1", "หักยันต์เมื่อรีสำเร็จเท่านั้น"], grant: [{ item: "reroll_lock", count: 1 }] },
  { id: "pha_yant", cat: "supply", icon: "ticket", name: "ผ้ายันต์", short: "ใช้สุ่มยันต์ลงอาวุธ 1 ครั้ง", price: 50, maxQty: 10,   // ผู้ใช้สั่ง 2026-11-09 (ระบบลงยันต์ shared/yantraConfig.ts)
    desc: "ใช้ที่ช่างตีบวก หน้าลงยันต์ สุ่มยันต์ลงอาวุธ 1 ครั้ง (ผ้ายันต์ 1 ผืน + 30,000 เบี้ย) สุ่มได้ยันต์ใหม่เลือกใช้หรือคงยันต์เดิมได้", lines: ["สุ่มยันต์ลงอาวุธ 1 ครั้ง", "ยันต์ 57 แบบ 5 ระดับ ครบ 150 ครั้งการันตีล้ำค่าขึ้นไป", "ใช้ที่ช่างตีบวก หน้าลงยันต์ (เสีย 30,000 เบี้ยต่อครั้ง)"], grant: [{ item: "pha_yant", count: 1 }] },
  { id: "charm_protect", cat: "supply", icon: "ticket", name: "ยันต์กันลดระดับ", short: "ตีบวกล้มแล้วไม่ลดระดับ", price: 50, maxQty: 10,   // ผู้ใช้สั่ง 2026-10-22 · ราคา 100 → 50 ทอง (2026-10-25)
    desc: "ซื้อแล้วยันต์เข้ากระเป๋า เลือกใช้ที่หน้าตีบวก ตีบวกตั้งแต่ +5 ขึ้นไปแล้วล้ม ระดับไม่ลด (หักยันต์เฉพาะตอนที่จะลดระดับจริง)", lines: ["ตีบวก +5 ขึ้นไปล้มแล้วไม่ลดระดับ", "เลือกใช้ที่หน้าตีบวก", "หักยันต์เฉพาะตอนที่จะลดระดับจริง"], grant: [{ item: "charm_protect", count: 1 }] },
  { id: "charm_luck", cat: "supply", icon: "ticket", name: "ยันต์เสริมโชค", short: "อัตราตีบวกสำเร็จ +10%", price: 100, maxQty: 10,   // ผู้ใช้สั่ง 2026-10-22
    desc: "ซื้อแล้วยันต์เข้ากระเป๋า เลือกใช้ที่หน้าตีบวก อัตราตีบวกสำเร็จ +10% (หักยันต์ทุกครั้งที่ใช้)", lines: ["อัตราตีบวกสำเร็จ +10%", "เลือกใช้ที่หน้าตีบวก", "หักยันต์ 1 ใบทุกครั้งที่ใช้"], grant: [{ item: "charm_luck", count: 1 }] },
  { id: "scroll_transfer_supreme", cat: "supply", icon: "ticket", name: "ใบย้ายทิพย์ชั้นเอก", short: "ย้ายค่าบวกของ T+ ได้ครบทุกขั้น", price: 100, maxQty: 10,   // แพ็ก 20261117/01_tplus_smith (ผู้ใช้อนุมัติ 100 ทอง) · ผูกตัวละคร
    desc: "ใช้ที่ยักษ์ช่างทอง (ลานบัวทิพย์) แท็บย้ายตีบวก T+ ย้ายค่าบวกจากของ T+ ไปของ T+ ช่องเดียวกันได้ครบทุกขั้น (ใช้บาร์รุ้ง 10 + 2,000,000 เบี้ย ต่อครั้ง)", lines: ["ย้ายค่าบวก T+ ได้ครบทุกขั้น", "ใช้ที่ยักษ์ช่างทอง ลานบัวทิพย์", "ผูกตัวละคร"], grant: [{ item: "scroll_transfer_supreme", count: 1 }] },
  { id: "yan_move_wht", cat: "supply", icon: "ticket", name: "ยันต์ย้ายตีบวกขาว", short: "ย้ายค่าบวกไปอุปกรณ์ขาว", price: 20, maxQty: 10,   // ผู้ใช้สั่ง 2026-11-01 (แพ็ก blacksmith_pack · ราคาที่เสนอ)
    desc: "ใช้ที่ช่างตีบวก หน้าย้ายตีบวก ย้ายค่าบวกทั้งหมดจากชิ้นเดิมไปอุปกรณ์คุณภาพขาวช่องเดียวกัน สำเร็จ 100% (เสียเบี้ย ค่าบวก × 20,000)", lines: ["ย้ายค่าบวกไปชิ้นใหม่ สำเร็จ 100%", "ใช้กับชิ้นใหม่คุณภาพขาว", "ชิ้นเดิมกลับเป็น +0"], grant: [{ item: "yan_move_wht", count: 1 }] },
  { id: "yan_move_grn", cat: "supply", icon: "ticket", name: "ยันต์ย้ายตีบวกเขียว", short: "ย้ายค่าบวกไปอุปกรณ์เขียว", price: 40, maxQty: 10,   // ผู้ใช้สั่ง 2026-11-01 (แพ็ก blacksmith_pack · ราคาที่เสนอ)
    desc: "ใช้ที่ช่างตีบวก หน้าย้ายตีบวก ย้ายค่าบวกทั้งหมดจากชิ้นเดิมไปอุปกรณ์คุณภาพเขียวช่องเดียวกัน สำเร็จ 100% (เสียเบี้ย ค่าบวก × 20,000)", lines: ["ย้ายค่าบวกไปชิ้นใหม่ สำเร็จ 100%", "ใช้กับชิ้นใหม่คุณภาพเขียว", "ชิ้นเดิมกลับเป็น +0"], grant: [{ item: "yan_move_grn", count: 1 }] },
  { id: "yan_move_blu", cat: "supply", icon: "ticket", name: "ยันต์ย้ายตีบวกฟ้า", short: "ย้ายค่าบวกไปอุปกรณ์ฟ้า", price: 80, maxQty: 10,   // ผู้ใช้สั่ง 2026-11-01 (แพ็ก blacksmith_pack · ราคาที่เสนอ)
    desc: "ใช้ที่ช่างตีบวก หน้าย้ายตีบวก ย้ายค่าบวกทั้งหมดจากชิ้นเดิมไปอุปกรณ์คุณภาพฟ้าช่องเดียวกัน สำเร็จ 100% (เสียเบี้ย ค่าบวก × 20,000)", lines: ["ย้ายค่าบวกไปชิ้นใหม่ สำเร็จ 100%", "ใช้กับชิ้นใหม่คุณภาพฟ้า", "ชิ้นเดิมกลับเป็น +0"], grant: [{ item: "yan_move_blu", count: 1 }] },
  { id: "yan_move_pur", cat: "supply", icon: "ticket", name: "ยันต์ย้ายตีบวกม่วง", short: "ย้ายค่าบวกไปอุปกรณ์ม่วง", price: 150, maxQty: 10,   // ผู้ใช้สั่ง 2026-11-01 (แพ็ก blacksmith_pack · ราคาที่เสนอ)
    desc: "ใช้ที่ช่างตีบวก หน้าย้ายตีบวก ย้ายค่าบวกทั้งหมดจากชิ้นเดิมไปอุปกรณ์คุณภาพม่วงช่องเดียวกัน สำเร็จ 100% (เสียเบี้ย ค่าบวก × 20,000)", lines: ["ย้ายค่าบวกไปชิ้นใหม่ สำเร็จ 100%", "ใช้กับชิ้นใหม่คุณภาพม่วง", "ชิ้นเดิมกลับเป็น +0"], grant: [{ item: "yan_move_pur", count: 1 }] },
  { id: "yan_move_org", cat: "supply", icon: "ticket", name: "ยันต์ย้ายตีบวกส้ม", short: "ย้ายค่าบวกไปอุปกรณ์ส้ม", price: 300, maxQty: 10,   // ผู้ใช้สั่ง 2026-11-01 (แพ็ก blacksmith_pack · ราคาที่เสนอ)
    desc: "ใช้ที่ช่างตีบวก หน้าย้ายตีบวก ย้ายค่าบวกทั้งหมดจากชิ้นเดิมไปอุปกรณ์คุณภาพส้มช่องเดียวกัน สำเร็จ 100% (เสียเบี้ย ค่าบวก × 20,000)", lines: ["ย้ายค่าบวกไปชิ้นใหม่ สำเร็จ 100%", "ใช้กับชิ้นใหม่คุณภาพส้ม", "ชิ้นเดิมกลับเป็น +0"], grant: [{ item: "yan_move_org", count: 1 }] },
  { id: "yan_move_red", cat: "supply", icon: "ticket", name: "ยันต์ย้ายตีบวกแดง", short: "ย้ายค่าบวกไปอุปกรณ์แดง", price: 500, maxQty: 10,   // ผู้ใช้สั่ง 2026-11-01 (แพ็ก blacksmith_pack · ราคาที่เสนอ)
    desc: "ใช้ที่ช่างตีบวก หน้าย้ายตีบวก ย้ายค่าบวกทั้งหมดจากชิ้นเดิมไปอุปกรณ์คุณภาพแดงช่องเดียวกัน สำเร็จ 100% (เสียเบี้ย ค่าบวก × 20,000)", lines: ["ย้ายค่าบวกไปชิ้นใหม่ สำเร็จ 100%", "ใช้กับชิ้นใหม่คุณภาพแดง", "ชิ้นเดิมกลับเป็น +0"], grant: [{ item: "yan_move_red", count: 1 }] },
  { id: "gender", cat: "supply", icon: "ticket", name: "บัตรเปลี่ยนเพศ", short: "ชาย ↔ หญิง", price: 100, maxQty: 1,
    desc: "กดใช้จากแท็บมอลในกระเป๋า สลับเพศตัวละคร ชายเป็นหญิง หรือหญิงเป็นชาย สไปรต์ตามอาชีพเดิม สีผมและสีตาคงเดิม", lines: ["ชายเป็นหญิง / หญิงเป็นชาย", "สีผม/สีตาตามเดิม", "ใช้ได้ครั้งละ 1 ใบ"],
    grant: [{ item: GENDER_CARD_ITEM, count: 1 }] },
  { id: "rename", cat: "supply", icon: "ticket", name: "บัตรเปลี่ยนชื่อตัวละคร", short: "ใช้ได้ 1 ครั้ง", price: 300, maxQty: 1,
    desc: "ซื้อแล้วบัตรเข้ากระเป๋า (แท็บมอล) กดใช้แล้วตั้งชื่อใหม่ได้ ชื่อต้องไม่ซ้ำกับผู้เล่นอื่น", lines: ["ใช้ได้ 1 ครั้ง", "ชื่อเก่าจะว่างให้คนอื่นใช้"], grant: [{ item: RENAME_CARD_ITEM, count: 1 }] },
  // บัตร x2 (ผู้ใช้สั่ง 2026-10-25): เหลือแบบ 1 ชม. ใบละ 50 ทอง (EXP/ดรอป) · เอา 2/3 ชม. ออก (ไอเทมเดิมยังใช้ได้) · เดิม EXP 100/200/300 · ดรอป 150/200/250
  { id: "pack_x2", cat: "supply", hot: true, icon: "pack", name: "แพ็กบัตร x2 รายวัน", short: "บัตร x2 EXP 1 ชม. ×6 + บัตร x2 ดรอป 1 ชม. ×6", price: 500, maxQty: 1, daily: 1,   // ผู้ใช้สั่ง 2026-10-25: 500 ทอง ซื้อได้วันละ 1 ครั้ง รีเที่ยงคืน
    desc: "บัตร x2 EXP 1 ชม. 6 ใบ และบัตร x2 ดรอป 1 ชม. 6 ใบ ซื้อได้วันละ 1 ครั้ง (รีเที่ยงคืน)", lines: ["บัตร x2 EXP 1 ชม. ×6", "บัตร x2 ดรอป 1 ชม. ×6", "ซื้อได้วันละ 1 ครั้ง รีเที่ยงคืน"],
    grant: [{ item: "exp_ticket_1h", count: 6 }, { item: "drop_ticket_1h", count: 6 }] },
  ...([1] as const).map((h): MallProduct => ({ id: `exp${h}`, cat: "supply", icon: "ticket", name: `บัตร x2 EXP ${h} ชม.`, short: "EXP x2 นับเวลาที่ออนไลน์", price: 50, maxQty: 9,
    desc: "ค่าประสบการณ์จากการต่อสู้เป็นสองเท่า นับเวลาเฉพาะตอนออนไลน์ กดใช้จากกระเป๋าแล้วมีเวลานับถอยหลัง", lines: [`EXP x2 นาน ${h} ชม./ใบ`, "เวลาไม่เดินตอนออฟไลน์", "ใช้ซ้อนได้ เวลาจะบวกต่อกัน"], grant: [{ item: `exp_ticket_${h}h`, count: 1 }] })),
  // บัตร x2 EXP รายวัน (ผู้ใช้สั่ง 2026-11-25 ตามข้อเสนอผู้เล่น Japan^^): นับเวลาจริงตั้งแต่กดใช้ · 1 วัน 250 · 3 วัน 650 · 7 วัน 1,350
  ...([[1, 250], [3, 650], [7, 1350]] as const).map(([d, price]): MallProduct => ({ id: `exppass${d}`, cat: "supply", hot: d === 1, icon: "ticket", name: `บัตร x2 EXP ${d} วัน`, short: "EXP x2 นับเวลาจริงตั้งแต่กดใช้", price, maxQty: 9,
    desc: `ค่าประสบการณ์จากการต่อสู้เป็นสองเท่า ${d} วันเต็มนับจากกดใช้ (ออฟไลน์เวลาก็เดิน) · ระหว่างนี้บัตร x2 EXP รายชั่วโมงหยุดนับ ไม่เสียเวลา`, lines: [`EXP x2 นาน ${d} วัน (${d * 24} ชม.)`, "นับเวลาจริง ออฟไลน์ก็เดิน", "ใช้ซ้อนได้ เวลาบวกต่อกัน · บัตรรายชั่วโมงหยุดนับระหว่างนี้"], grant: [{ item: `exp_pass_${d}d`, count: 1 }] })),
  ...([[1, 50]] as const).map(([h, price]): MallProduct => ({ id: `drop${h}`, cat: "supply", icon: "ticket", name: `บัตร x2 ดรอป ${h} ชม.`, short: "ดรอป x2 นับเวลาที่ออนไลน์", price, maxQty: 9,
    desc: "ของที่มอนดรอปมากขึ้นเป็นสองเท่า นับเวลาเฉพาะตอนออนไลน์ กดใช้จากกระเป๋าแล้วมีเวลานับถอยหลัง", lines: [`ดรอป x2 นาน ${h} ชม./ใบ`, "เวลาไม่เดินตอนออฟไลน์", "ใช้ซ้อนได้ เวลาจะบวกต่อกัน"], grant: [{ item: `drop_ticket_${h}h`, count: 1 }] })),
  // ปีกร้านทอง 3 แบบ (คริสตัลจันทรา · นางฟ้า · ฟีนิกซ์) เอาออกจากร้าน + คืนทองคนที่ซื้อ (ผู้ใช้สั่ง 2026-10-25) · ไอเทม/ภาพยังอยู่ใน WINGS ให้ข้อมูลเดิมโหลดได้
  // ชุดครุฑ (costume_garuda) เอาออกจากร้าน (ผู้ใช้สั่ง 2026-10-22 · ยังไม่มีคนซื้อ) — ระบบสกินชุดยังอยู่ ใส่กลับได้โดยคืนรายการนี้จาก git (17d4e90e)
  { id: "rooster_rent", cat: "mount", hot: true, icon: "pack", name: "เช่าไก่ชนยักษ์ 7 วัน", short: "สัตว์ขี่ เดินเร็วขึ้น 15% · 7 วัน", price: 300, maxQty: 10,   // ผู้ใช้สั่ง 2026-11-01
    desc: "ได้ตั๋วไก่ชนยักษ์ 7 วัน กดใช้ในกระเป๋าเพื่อขี่ไก่ชนยักษ์ เดินเร็วขึ้น 15% ใช้ซ้ำได้ ต่ออายุเพิ่มครั้งละ 7 วัน", lines: ["สัตว์ขี่ไก่ชนยักษ์ 7 วัน", "เดินเร็วขึ้น 15%", "ใช้ตั๋วเพิ่มเพื่อต่ออายุ"], grant: [{ item: "rooster_7d", count: 1 }] },
  { id: "rooster_rent14", cat: "mount", icon: "pack", name: "เช่าไก่ชนยักษ์ 14 วัน", short: "สัตว์ขี่ เดินเร็วขึ้น 15% · 14 วัน", price: 550, maxQty: 10,   // ผู้ใช้สั่ง 2026-11-02
    desc: "ได้ตั๋วไก่ชนยักษ์ 14 วัน กดใช้ในกระเป๋าเพื่อขี่ไก่ชนยักษ์ เดินเร็วขึ้น 15% ต่ออายุต่อจากวันหมดเดิม", lines: ["สัตว์ขี่ไก่ชนยักษ์ 14 วัน", "เดินเร็วขึ้น 15%", "คุ้มกว่าเช่า 7 วัน 2 ครั้ง"], grant: [{ item: "rooster_14d", count: 1 }] },
  { id: "rooster_perm", cat: "mount", hot: true, icon: "pack", name: "ไก่ชนยักษ์ (ถาวร)", short: "สัตว์ขี่ เดินเร็วขึ้น 15% · ถาวร", price: 1200, once: true, maxQty: 1,   // ผู้ใช้สั่ง 2026-11-02 · ซื้อได้ครั้งเดียวต่อตัวละคร
    desc: "ได้ตั๋วไก่ชนยักษ์ถาวร กดใช้ในกระเป๋าแล้วได้ไก่ชนยักษ์ตลอดไป เดินเร็วขึ้น 15%", lines: ["สัตว์ขี่ไก่ชนยักษ์ ถาวร", "เดินเร็วขึ้น 15%", "ซื้อได้ครั้งเดียว"], grant: [{ item: "rooster_perm", count: 1 }] },
  // ชุดอานสัตว์ขี่ 9 สี (ผู้ใช้สั่ง 2026-11-01 · 100 ทอง · ซื้อได้เฉพาะคนมีควาย: server ตรวจ ownsMount) · เปลี่ยนแค่หน้าตา
  ...(["naga", "moon", "fire", "water", "wind", "earth", "light", "dark", "enh"] as const).map((k): MallProduct => {
    const n = ({ naga: "นาคราชมรกต", moon: "จันทราเงิน", fire: "ธาตุไฟ", water: "ธาตุน้ำ", wind: "ธาตุลม", earth: "ธาตุดิน", light: "ธาตุแสง", dark: "ธาตุมืด", enh: "ทองคำขาว" } as const)[k];
    return { id: `saddle_${k}`, cat: "costume", icon: "pack", name: `ชุดอาน${n}`, short: "ชุดอานควายศึก · เปลี่ยนแค่หน้าตา", price: 100, once: true, maxQty: 1,
      desc: `ชุดอานสี${n}สำหรับควายศึก เปลี่ยนแค่หน้าตา ไม่เพิ่มค่าใด ๆ ผู้เล่นทุกคนเห็น ซื้อได้เฉพาะคนที่มีควายศึก สวมได้ที่หน้าต่างสัตว์ขี่ หรือกดใช้ในกระเป๋า (แท็บมอล)`,
      lines: ["เปลี่ยนสีชุดอานควายศึก", "ซื้อได้เฉพาะคนที่มีควายศึก", "ซื้อครั้งเดียวใช้ได้ตลอด"], grant: [{ item: `saddle_${k}`, count: 1 }] };
  }),
  { id: "costume_monk", cat: "costume", hot: true, icon: "pack", name: "ชุดพระ", short: "ฟรี! สกินชุดพระ ห่มจีวร ถือบาตร · ฤๅษีเท่านั้น", price: 0, once: true, maxQty: 1,   // ผู้ใช้สั่ง 2026-10-29 (500 ทอง) · 2026-11-06 ฟรี (หลังบัคปั๊มชุดพระ · คืนทองคนที่ซื้อแล้ว)
    desc: "เปลี่ยนภาพตัวละครเป็นพระห่มจีวรถือบาตรและลูกประคำ ท่ายืน เดิน และท่าตีใหม่ทั้งชุด ผู้เล่นทุกคนเห็น ใส่ได้เฉพาะอาชีพฤๅษี ซื้อครั้งเดียวต่อบัญชี กดใช้ในกระเป๋า (แท็บมอล) เพื่อใส่/ถอด", lines: ["ภาพตัวละครชุดพระทั้งชุด", "ใส่ได้เฉพาะฤๅษี", "ไม่เพิ่มค่าพลัง"],
    grant: [{ item: "costume_monk_item", count: 1 }] },
  { id: "costume_dual_sword_bangrachan", cat: "costume", icon: "pack", name: "นายจันทร์หนวดเขี้ยว", short: "คอสตูมนักรบบางระจัน สองดาบ · ดาบคู่เท่านั้น", price: 500, once: true, maxQty: 1,   // ผู้ใช้สั่ง 2026-11-08
    desc: "เปลี่ยนภาพตัวละครเป็นนายจันทร์หนวดเขี้ยว นักรบบ้านบางระจัน ถือดาบสองมือ ท่ายืน เดิน ท่าตี และท่าสกิลดาบคู่ใหม่ทั้งชุด ผู้เล่นทุกคนเห็น ใส่ได้เฉพาะอาชีพดาบคู่ ซื้อครั้งเดียว กดใช้ในกระเป๋า (แท็บมอล) เพื่อใส่/ถอด", lines: ["ภาพตัวละครนายจันทร์หนวดเขี้ยวทั้งชุด", "ท่าสกิลดาบคู่ใหม่ทุกสาย", "ใส่ได้เฉพาะดาบคู่ · ไม่เพิ่มค่าพลัง"],
    grant: [{ item: "costume_dual_sword_bangrachan_item", count: 1 }] },
  { id: "costume_gunner_royal", cat: "costume", icon: "pack", name: "พระนเรศวร", short: "คอสตูมเกราะทองอยุธยา ปืนคาบศิลา · เฉพาะนักปืน", price: 500, once: true, maxQty: 1,   // ผู้ใช้สั่ง 2026-11-08 (แพ็ก costume_gunner_royal)
    desc: "เปลี่ยนภาพตัวละครเป็นพระนเรศวร สวมเกราะทองอยุธยา ถือปืนคาบศิลา ท่ายืน เดิน ท่ายิง และท่าสกิลนักปืนใหม่ทั้งชุด ผู้เล่นทุกคนเห็น ซื้อได้และใส่ได้เฉพาะอาชีพนักปืน ซื้อครั้งเดียวใช้ได้ถาวร กดใช้ในกระเป๋า (แท็บมอล) เพื่อใส่/ถอด", lines: ["ภาพตัวละครพระนเรศวรทั้งชุด", "ท่าสกิลนักปืนใหม่ทุกสาย", "เฉพาะนักปืน · ไม่เพิ่มค่าพลัง"],
    grant: [{ item: "costume_gunner_royal_item", count: 1 }] },
  { id: "costume_muay_boran", cat: "costume", icon: "pack", name: "จาพนม", short: "คอสตูมมวยโบราณ มือพันเชือก · เฉพาะนักมวย", price: 500, once: true, maxQty: 1,   // ผู้ใช้สั่ง 2026-11-08 (แพ็ก costume_muay_boran)
    desc: "เปลี่ยนภาพตัวละครเป็นจาพนม นักมวยโบราณ มือพันเชือก ผมยุ่งเสยหลัง ท่ายืน เดิน ท่าต่อย และท่าสกิลนักมวยใหม่ทั้งชุด ผู้เล่นทุกคนเห็น ซื้อได้และใส่ได้เฉพาะอาชีพนักมวย ซื้อครั้งเดียวใช้ได้ถาวร กดใช้ในกระเป๋า (แท็บมอล) เพื่อใส่/ถอด", lines: ["ภาพตัวละครจาพนมทั้งชุด", "ท่าสกิลนักมวยใหม่ทุกสาย", "เฉพาะนักมวย · ไม่เพิ่มค่าพลัง"],
    grant: [{ item: "costume_muay_boran_item", count: 1 }] },
  { id: "wskin_light", cat: "wskin", icon: "pack", name: "สกินอาวุธธาตุแสง", short: "อาวุธเรืองแสงทอง + เลขดาเมจชุดแสง", price: 500, once: true, maxQty: 1,
    desc: "ใส่แล้วอาวุธเรืองแสงทอง มีประกายดาวรอบอาวุธตลอดเวลา แม้ตอนใช้สกิล และตัวเลขดาเมจที่คุณตีเปลี่ยนเป็นชุดธาตุแสง ผู้เล่นทุกคนเห็น ซื้อครั้งเดียว ใช้ได้เฉพาะตัวละครที่ซื้อ (แต่งตัวอย่างเดียว ไม่มีผลต่อค่าพลัง)", lines: ["เอฟเฟกต์ติดอาวุธตลอด แม้ใช้สกิล", "เลขดาเมจชุดธาตุแสง", "กดใช้จากกระเป๋า (แท็บมอล) เพื่อใส่/ถอด"],
    grant: [{ item: "wskin_light_item", count: 1 }] },
  { id: "wskin_dark", cat: "wskin", icon: "pack", name: "สกินอาวุธธาตุมืด", short: "อาวุธควันม่วง + เลขดาเมจชุดมืด", price: 500, once: true, maxQty: 1,
    desc: "ใส่แล้วอาวุธมีไอมืดสีม่วงลอยรอบตลอดเวลา แม้ตอนใช้สกิล และตัวเลขดาเมจที่คุณตีเปลี่ยนเป็นชุดธาตุมืด ผู้เล่นทุกคนเห็น ซื้อครั้งเดียว ใช้ได้เฉพาะตัวละครที่ซื้อ (แต่งตัวอย่างเดียว ไม่มีผลต่อค่าพลัง)", lines: ["เอฟเฟกต์ติดอาวุธตลอด แม้ใช้สกิล", "เลขดาเมจชุดธาตุมืด", "กดใช้จากกระเป๋า (แท็บมอล) เพื่อใส่/ถอด"],
    grant: [{ item: "wskin_dark_item", count: 1 }] },
  { id: "wskin_rainbow", cat: "wskin", icon: "pack", name: "สกินอาวุธรุ้งอ้วนสดใส", short: "อาวุธแถบรุ้ง + เลขดาเมจรุ้งตัวอ้วน", price: 500, once: true, maxQty: 1,
    desc: "ใส่แล้วอาวุธมีแถบรุ้งกวาดผ่าน ออร่าเปลี่ยนสีวนไปเรื่อย ๆ และประกายรุ้งรอบอาวุธตลอดเวลา แม้ตอนใช้สกิล ตัวเลขดาเมจที่คุณตีเปลี่ยนเป็นเลขพิกเซลตัวอ้วน แต่ละหลักคนละสี เด้งดึ๋ง ผู้เล่นทุกคนเห็น ซื้อครั้งเดียว ใช้ได้เฉพาะตัวละครที่ซื้อ (แต่งตัวอย่างเดียว ไม่มีผลต่อค่าพลัง)", lines: ["เอฟเฟกต์ติดอาวุธตลอด แม้ใช้สกิล", "เลขดาเมจรุ้งตัวอ้วน หลักละสี", "กดใช้จากกระเป๋า (แท็บมอล) เพื่อใส่/ถอด"],
    grant: [{ item: "wskin_rainbow_item", count: 1 }] },
  { id: "wskin_holo", cat: "wskin", icon: "pack", name: "สกินอาวุธโฮโลแกรมรุ้ง", short: "อาวุธสีรุ้งโฮโลแกรม + เลขดาเมจไล่รุ้ง", price: 500, once: true, maxQty: 1,
    desc: "ใส่แล้วอาวุธมีสีรุ้งโฮโลแกรมไหลวนทั่วทั้งชิ้น ออร่าเปลี่ยนสีวนไปเรื่อย ๆ และประกายดาวรอบอาวุธตลอดเวลา แม้ตอนใช้สกิล ตัวเลขดาเมจที่คุณตีเปลี่ยนเป็นเลขพิกเซลไล่สีรุ้ง 7 แถบ ขอบน้ำเงินเข้ม ผู้เล่นทุกคนเห็น ซื้อครั้งเดียว ใช้ได้เฉพาะตัวละครที่ซื้อ (แต่งตัวอย่างเดียว ไม่มีผลต่อค่าพลัง)", lines: ["เอฟเฟกต์ติดอาวุธตลอด แม้ใช้สกิล", "เลขดาเมจไล่รุ้ง 7 แถบ", "กดใช้จากกระเป๋า (แท็บมอล) เพื่อใส่/ถอด"],
    grant: [{ item: "wskin_holo_item", count: 1 }] },
  { id: "wskin_blood", cat: "wskin", icon: "pack", name: "สกินอาวุธเลือดหยด", short: "อาวุธเลือดหยดย้อย + เลขดาเมจเลือด", price: 500, once: true, maxQty: 1,
    desc: "ใส่แล้วอาวุธมีเส้นเลือดเต้นตุบ ๆ ออร่าแดงเข้ม เลือดหยดย้อยจากอาวุธและกระเซ็นรอบตัวตลอดเวลา แม้ตอนใช้สกิล ตัวเลขดาเมจที่คุณตีเปลี่ยนเป็นเลขพิกเซลสีแดงเลือด มีหยดเลือดไหลย้อยจากตัวเลข ผู้เล่นทุกคนเห็น ซื้อครั้งเดียว ใช้ได้เฉพาะตัวละครที่ซื้อ (แต่งตัวอย่างเดียว ไม่มีผลต่อค่าพลัง)", lines: ["เอฟเฟกต์ติดอาวุธตลอด แม้ใช้สกิล", "เลขดาเมจสีเลือด มีหยดย้อย", "กดใช้จากกระเป๋า (แท็บมอล) เพื่อใส่/ถอด"],
    grant: [{ item: "wskin_blood_item", count: 1 }] },
  { id: "wskin_candy", cat: "wskin", icon: "pack", name: "สกินอาวุธขนมหวาน", short: "อาวุธลูกอมชมพู + คอนเฟตติ + เลขดาเมจชมพูลูกอม", price: 500, once: true, maxQty: 1,
    desc: "ใส่แล้วอาวุธเรืองชมพู-มิ้นต์แบบลูกอม มีคอนเฟตติพาสเทลโปรยจากอาวุธและประกายดาวตลอดเวลา แม้ตอนใช้สกิล ตัวเลขดาเมจที่คุณตีเปลี่ยนเป็นเลขพิกเซลสีขาวไล่ชมพูลูกอม มีคอนเฟตติหลากสีโปรย ผู้เล่นทุกคนเห็น ซื้อครั้งเดียว ใช้ได้เฉพาะตัวละครที่ซื้อ (แต่งตัวอย่างเดียว ไม่มีผลต่อค่าพลัง)", lines: ["เอฟเฟกต์ติดอาวุธตลอด แม้ใช้สกิล", "เลขดาเมจชมพูลูกอม + คอนเฟตติ", "กดใช้จากกระเป๋า (แท็บมอล) เพื่อใส่/ถอด"],
    grant: [{ item: "wskin_candy_item", count: 1 }] },
  { id: "pet_monkey", cat: "pet", icon: "pack", name: "ลิงกัง", short: "ช่วยเก็บของอัตโนมัติ · ขี้เล่นสุด ๆ", price: 300, maxQty: 9,
    desc: "ซื้อแล้วได้บัตรเข้าช่องมอลในกระเป๋า กดใช้ได้สัตว์ 7 วัน (ใช้ซ้ำ = ต่ออายุ) · สัตว์เลี้ยงตัวเล็กที่เดินตามคุณไปทุกแมพและช่วยเก็บของที่ตกให้อัตโนมัติ ซื้อครั้งเดียว ใช้ได้เฉพาะตัวละครที่ซื้อ", lines: ["ช่วยเก็บของที่ดรอปให้อัตโนมัติ", "ตั้งชื่อให้ได้เองในเมนูตั้งค่า", "ไม่เพิ่มพลังโจมตีหรือป้องกัน"], grant: [{ item: "petcard_pet_monkey", count: 1 }] },
  { id: "pet_dog", cat: "pet", icon: "pack", name: "ลูกหมาไทยหลังอาน", short: "ช่วยเก็บของอัตโนมัติ · ซื่อสัตย์ ขี้อ้อน", price: 300, maxQty: 9,
    desc: "ซื้อแล้วได้บัตรเข้าช่องมอลในกระเป๋า กดใช้ได้สัตว์ 7 วัน (ใช้ซ้ำ = ต่ออายุ) · ลูกหมาไทยหลังอานที่ซื่อสัตย์ เดินตามคุณไปทุกแมพและช่วยเก็บของที่ตกให้อัตโนมัติ ซื้อครั้งเดียว ใช้ได้เฉพาะตัวละครที่ซื้อ", lines: ["ช่วยเก็บของที่ดรอปให้อัตโนมัติ", "ตั้งชื่อให้ได้เองในเมนูตั้งค่า", "ไม่เพิ่มพลังโจมตีหรือป้องกัน"], grant: [{ item: "petcard_pet_dog", count: 1 }] },
  { id: "pet_chick", cat: "pet", icon: "pack", name: "ลูกไก่ไทย", short: "ช่วยเก็บของอัตโนมัติ · ตัวเล็กใจใหญ่", price: 300, maxQty: 9,
    desc: "ซื้อแล้วได้บัตรเข้าช่องมอลในกระเป๋า กดใช้ได้สัตว์ 7 วัน (ใช้ซ้ำ = ต่ออายุ) · ลูกไก่ชนไทยตัวเล็กใจใหญ่ เดินตามคุณไปทุกแมพและช่วยเก็บของที่ตกให้อัตโนมัติ ซื้อครั้งเดียว ใช้ได้เฉพาะตัวละครที่ซื้อ", lines: ["ช่วยเก็บของที่ดรอปให้อัตโนมัติ", "ตั้งชื่อให้ได้เองในเมนูตั้งค่า", "ไม่เพิ่มพลังโจมตีหรือป้องกัน"], grant: [{ item: "petcard_pet_chick", count: 1 }] },
  // กรอบชื่อ (ผู้ใช้สั่ง 2026-10-20): ซื้อครั้งเดียวต่อบัญชี · ไอเท็มเข้ากระเป๋า (แท็บมอล) กดใช้ใส่/ถอด · ราคาตามความหายาก
  ...NAMEPLATES.filter((n) => !n.pass).map((n): MallProduct => ({
    id: n.product, cat: "nameplate", icon: "pack", name: n.name, short: `ระดับ${n.rarity} · กรอบใต้ชื่อที่ทุกคนเห็น`, price: NAMEPLATE_PRICE[n.rarity], once: true, maxQty: 1,
    desc: `เปลี่ยนกรอบชื่อตัวละครของคุณเป็น${n.name.replace("กรอบชื่อ", "ลาย")} ผู้เล่นทุกคนเห็น ซื้อครั้งเดียว ใช้ได้เฉพาะตัวละครที่ซื้อ (แต่งตัวอย่างเดียว ไม่มีผลต่อค่าพลัง)`,
    lines: [`กรอบชื่อระดับ${n.rarity}`, "ยืดตามความยาวชื่อ", "กดใช้จากกระเป๋า (แท็บมอล) เพื่อใส่/ถอด"],
    grant: [{ item: n.item, count: 1 }],
  })),
  // อาหารสัตว์เลี้ยง (ผู้ใช้สั่ง: ขายที่ร้านทอง) · ชุดละ 10 ชิ้น · ราคาเป็นค่าเสนอ แก้ที่ FOOD_PACK_PRICE · ซื้อได้เมื่อเปิดระบบสัตว์เต็ม (PET_SYSTEM_ENABLED)
  ...PET_FOODS.map((f): MallProduct => ({
    id: `food_${f.id}`, cat: "pet", icon: "pack", name: `${f.name} ×${FOOD_PACK}`, short: `ความอิ่ม +${f.hunger} · สนิท +${f.exp} ต่อชิ้น`, price: FOOD_PACK_PRICE[f.id] ?? 20, maxQty: 9,
    desc: `อาหารสัตว์เลี้ยง ${FOOD_PACK} ชิ้น เข้าคลังอาหารของบัญชี ให้อาหารได้ที่หน้าสัตว์เลี้ยง (ของโปรดของสัตว์แต่ละตัวได้ความสนิท x2)`, lines: [`${f.name} ${FOOD_PACK} ชิ้นต่อชุด`, `ความอิ่ม +${f.hunger} ต่อชิ้น`], grant: [], food: [{ id: f.id, count: FOOD_PACK }], soon: !PET_SYSTEM_ENABLED,
  })),
];
/** เช่าไก่ชนยักษ์ในร้านทอง: ซ่อนจนกว่าภาพไก่ฝั่ง client จะเสร็จ (2026-11-01) · true = ขาย */
export const ROOSTER_IN_MALL = true;   // เปิดขาย 3 แบบ: 7 วัน 300 · 14 วัน 550 · ถาวร 1,200 (ผู้ใช้สั่ง 2026-11-02)
export const MALL_PRODUCTS: readonly MallProduct[] = ALL_MALL_PRODUCTS.filter((x) => (MOVE_YANTRA_IN_MALL || !x.id.startsWith("yan_move_")) && (ROOSTER_IN_MALL || !x.id.startsWith("rooster_")) && !x.id.startsWith("saddle_") && !x.id.startsWith("np_hw_") && !x.id.startsWith("np_loy_")   /* กรอบชื่อกิจกรรม (ฮาโลวีน/ลอยกระทง) ไม่ขายในร้านทอง */   /* ชุดอานควาย: เอาออกจากร้าน คนมีควายใช้ได้ทุกสี (ผู้ใช้สั่ง 2026-11-02) */);
export const mallProductById = (id: unknown): MallProduct | undefined => MALL_PRODUCTS.find((p) => p.id === id);

export const CARD_DURATIONS: readonly { d: number; p: number; note: string; best?: boolean }[] = [
  { d: 1, p: 100, note: "ลองใช้ 1 วัน" },   // 1 วัน 100 ทอง (ผู้ใช้สั่ง 2026-10-21)
  { d: 7, p: 450, note: "ลองใช้ดูก่อน" }, { d: 30, p: 1350, note: "วันละ 45 ทอง", best: true },
];

/** คำนวณแผนซื้อ (ฟังก์ชันล้วน · ใช้ทั้ง server ตัดสินและ client แสดงยอด) */
export type MallBuyErr = "UNKNOWN_PRODUCT" | "SOON" | "BAD_QTY" | "ALREADY_OWNED" | "LIMIT_REACHED" | "NOT_ENOUGH_GOLD";
export function planMallBuy(p: { product: unknown; qty: unknown; dur: unknown; gold: number; counts: Record<string, number> }):
  { ok: true; product: MallProduct; qty: number; cost: number; days: number } | { ok: false; code: MallBuyErr } {
  const prod = mallProductById(p.product);
  if (!prod) return { ok: false, code: "UNKNOWN_PRODUCT" };
  if (prod.soon) return { ok: false, code: "SOON" };
  const qty = p.qty === undefined ? 1 : p.qty;
  if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > prod.maxQty) return { ok: false, code: "BAD_QTY" };
  const bought = p.counts[prod.id] ?? 0;
  if (prod.once && bought >= 1) return { ok: false, code: "ALREADY_OWNED" };
  if (prod.limit !== undefined && bought + qty > prod.limit) return { ok: false, code: "LIMIT_REACHED" };
  if (prod.daily !== undefined && bought + qty > prod.daily) return { ok: false, code: "LIMIT_REACHED" };   // สินค้ารายวัน: counts = ยอดวันนี้
  let unit = prod.price, days = 0;
  if (prod.id === "card") {
    const d = CARD_DURATIONS.find((x) => x.d === p.dur);
    if (!d) return { ok: false, code: "BAD_QTY" };
    unit = d.p; days = d.d;
  }
  const cost = unit * qty;
  if (p.gold < cost) return { ok: false, code: "NOT_ENOUGH_GOLD" };
  return { ok: true, product: prod, qty, cost, days };
}

/** ตัวคูณ EXP จากร้านทอง: 1 + บัตร EXP (ถ้ายังมีเวลา) + บัตร VIP (ถ้ายังไม่หมดอายุ) */
export const mallExpMult = (boostMs: number, cardUntil: number, now: number): number =>
  1 + (boostMs > 0 ? EXP_TICKET_PCT / 100 : 0) + (cardUntil > now ? CARD_EXP_PCT / 100 : 0);
