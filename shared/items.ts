import DROPS from "./data/drops.json";
import { LOTUS_PETAL, PETAL_SHARD, REBIRTH_LOTUS, REBIRTH_WING } from "./rebirthConfig";
import { WBW_DEFS } from "./worldBossWeapons";
import { BOSS_DROP_DEFS } from "./bossDropItems";
import { PUROI_AMULETS } from "./puroiAmulets";
import { CHALAWAN_GEAR, CHALAWAN_SCALE } from "./chalawanGear";
import { RAINBOW_BAR, RAINBOW_ORE, SCROLL_TRANSFER, SCROLL_TRANSFER_SUPREME, TPLUS_GEAR } from "./tplus";
import { EQUIP_BASE_LIST, eqIconFiles } from "./equipmentBase";
import { STARTER_GEAR } from "./starterKit";
import { SPK_BASES, spkId } from "./siamPack";
import { MALL_PRODUCTS, NAMEPLATES } from "./mallConfig";
import { GACHA_WINGS } from "./wingGacha";
import { WB_WINGS } from "./worldBoss";
import { HW_WINGS } from "./halloweenGacha";
import { LOY_MATS, LOY_POTION, LOY_POTION_HEAL, LOY_POTION_SP, LOY_TICKET, LOY_WINGS } from "./loyEvent";
import { PETS, petCardItem } from "./petConfig";
import { CANDIES } from "./halloween";
import { SPW_ITEM, SPW_NAME, SW2_ITEM, SW2_NAME, sw2Icon } from "./spassWing";
import { RIVER_NAMEBAR_ITEM, RIVER_TITLE, RIVER_TITLE_ACH_ID, RIVER_TITLE_ITEM } from "./riverTitles";
// ไอเท็ม — รูปอยู่ที่ client/public/sprites/items/<icon>-16.png (หล่นบนพื้น) และ <icon>-64.png (ในกระเป๋า)
// pixel: ภาพพิกเซลจริง 32×32 → บนพื้นใช้ <icon>-32.png ขนาดจริง, กระเป๋าใช้ -64 (ขยาย NEAREST) ย่อขยายไม่เกลี่ยสี
// ต้นฉบับอยู่ที่ art/items/
/** ชนิดไอเท็ม ใช้กรองตามแท็บในกระเป๋า (ใช้ได้ / อุปกรณ์ / วัตถุดิบ / เควส) */
export type ItemKind = "use" | "equip" | "material" | "quest";
/** แท็บในกระเป๋า: "mall" = ของจากมอล (ปีก/บัตร EXP/บัตรดรอป) */
export type BagTabKind = ItemKind | "mall";
export const itemInTab = (def: { kind: ItemKind; mall?: boolean }, tab: BagTabKind | null): boolean =>
  !tab || (tab === "mall" ? !!def.mall : tab === "use" ? def.kind === "use" && !def.mall : def.kind === tab);

export interface ItemDef {
  name: string;
  kind: ItemKind;
  icon?: string; // ไม่มี = ยังไม่มีภาพ (กระเป๋าแสดงชื่อแทน)
  heal?: number;  // ใช้แล้วเติมเลือดเท่านี้ (ยา)
  npcSell?: number;   // ราคาที่แม่ค้ายารับซื้อคืน (เบี้ย/ชิ้น · ไม่ใส่ = ไม่รับซื้อ · ถูกจำกัดไม่เกินครึ่งราคาร้านอีกชั้น)
  /** คูลดาวน์เฉพาะชนิดนี้ (ms) หลังใช้ขวดนี้ · ไม่มี = มีแค่คูลดาวน์ยารวม (POTION_COOLDOWN_MS) */
  cdMs?: number;
  sp?: number;    // ใช้แล้วเติม SP เท่านี้ (ยา)
  pixel?: boolean;
  /** ไอคอนชุดอุปกรณ์ใหม่ (sprites/items/eq/<eqIcon>-{48,96,144}.png ใช้ srcset) แทน icon */
  eqIcon?: string;
  /** ยังไม่มีทางได้ในเกมจริง (ไม่ดรอป ไม่ขาย) */
  unobtainable?: boolean;
  /** id เก่าที่ตัดออกจากเกมแต่ต้องยังโหลดได้ (ข้อมูลผู้เล่นเดิม): ซ่อนจากร้าน/ดรอป/adminGive ไม่ลบแถว ไม่ migration */
  legacy?: boolean;
  /** ม้วนคาถาธาตุ: ใช้ที่หน้าตีบวก → ใส่ธาตุนี้ให้อาวุธ (shared/elementScroll.ts) */
  scroll?: string;
  /** กล่องสุ่ม: ใช้แล้วเปิดได้ของ (กล่องหอคอย → shared/tower.ts rollBox) */
  box?: boolean;
  /** บัตรเพิ่ม EXP (ร้านทอง): ใช้แล้วได้เวลา EXP +% เพิ่ม (shared/mallConfig.ts) */
  expTicket?: boolean;
  /** บัตรเพิ่ม x2 ดรอป (ร้านทอง): ใช้แล้วได้เวลาดรอป x2 เพิ่ม (shared/mallConfig.ts) · เวลาเก็บใน quests.dropMs */
  dropTicket?: boolean;
  /** เวลาที่บัตร EXP/ดรอปใบนี้ให้ (ms · นับเฉพาะตอนออนไลน์) · ไม่ใส่ = ค่าเดิมของบัตร (EXP 2 ชม. · ดรอป 1 ชม.) */
  ticketMs?: number;
  expPassMs?: number;   // บัตร x2 EXP รายวัน: นับเวลาจริงตั้งแต่กดใช้ (ออฟไลน์ก็เดิน · ผู้ใช้สั่ง 2026-11-25 ตามข้อเสนอผู้เล่น)
  /** ปีกคริสตัลจันทรา (ร้านทอง): กดใช้ = สวม/ถอด ไม่หายจากกระเป๋า · สถานะเก็บใน quests.wingOff */
  wingToggle?: boolean;
  /** สกินอาวุธ (ร้านทอง): กดใช้ = ใส่/ถอด ไม่หายจากกระเป๋า · สถานะเก็บใน quests.wskinSel */
  wskinToggle?: boolean;
  /** สกินชุด (ร้านทอง · ชุดครุฑ): กดใช้ = ใส่/ถอด ไม่หายจากกระเป๋า · ใส่ได้เฉพาะอาชีพ/เพศที่กำหนด (shared/mallConfig.ts COSTUMES) */
  costumeToggle?: boolean;
  card?: boolean;     // การ์ดมอน (shared/cardConfig.ts) · ใส่ช่องบนอุปกรณ์ที่สมุดสะสม
  saddle?: boolean;
  buffaloPass?: boolean;   // ตั๋วควายศึก: กดใช้ = ได้ควายศึกถาวร (ต่อตัวละคร)
  /** ไอเทมฉายา (รางวัล Siam Pass): กดใช้ = ปลดฉายา id นี้ในหน้าความสำเร็จแล้วใส่ให้เลย (server AchEngine.passTitle) · มีแล้ว = ไม่หักไอเทม */
  achTitle?: number;
  anonPass?: boolean;   // สัตว์ขี่ปลาอานนท์ (รางวัล Siam Pass ฤดู 2 พรีเมียมขั้น 1): กดใช้ = ได้ปลาอานนท์ถาวร (ต่อตัวละคร · shared/mountConfig.ts ANON_*)
  elephPass?: boolean;   // บัตรช้างเผือกน้อย: กดใช้ = ได้ช้างเผือกน้อยถาวร (ต่อตัวละคร · แจกฟรีทางจดหมาย shared/mountConfig.ts ELEPH_GIFT_*)
  roosterRent?: boolean;
  roosterDays?: number;   // ตั๋วไก่: กี่วัน (0 = ถาวร · ไม่ใส่ = ROOSTER_RENT_DAYS)   // ตั๋วไก่ชนยักษ์: กดใช้ = ต่ออายุ ROOSTER_RENT_DAYS วัน   // ชุดอานสัตว์ขี่ (shared/mountConfig.ts) · กดใช้ = สวมชุดนี้ (ต้องมีควาย)
  /** กรอบชื่อ (ร้านทอง): กดใช้ = ใส่/ถอด ไม่หายจากกระเป๋า · สถานะเก็บใน quests.npSel */
  npToggle?: boolean;
  /** บัตรสัตว์เลี้ยง (ร้านทอง): กดใช้ได้สัตว์ชนิดนี้ (id ใน pets.json) นาน PET_CARD_MS */
  petCard?: string;
  /** ผูกตัวละคร (ของจากแพ็กเติมเงิน · ผู้ใช้สั่ง 2026-10-21): ขาย/ทิ้ง/เทรด/ฝากคลัง/ลงตลาดไม่ได้ */
  charBound?: boolean;
  /** บัตร VIP: กดใช้แล้ว VIP เพิ่มกี่วัน (ของตัวละครนี้) */
  vipDays?: number;
  /** บัตรเปลี่ยนอาชีพ (ร้านทอง · ผู้ใช้สั่ง 2026-10-21): กดใช้แล้วเลือกอาชีพใหม่ทันที · รีเซ็ตค่าพลัง/สกิล/สาย คืนแต้ม */
  classCard?: boolean;
  /** บัตรเปลี่ยนเพศ (ร้านทอง): ใช้แล้วสลับเพศตัวละคร ชาย↔หญิง (สีผม/ตาเดิม) · ใช้ครั้งเดียวหมดบัตร */
  genderCard?: boolean;
  /** บัตรเปลี่ยนชื่อตัวละคร (ร้านทอง): ใช้แล้วใส่ชื่อใหม่ (ชื่อซ้ำไม่ได้) · ใช้ครั้งเดียวหมดบัตร */
  renameCard?: boolean;
  /** ยันต์รีออฟ: ใช้แล้วเลือกอุปกรณ์ในกระเป๋าที่มีออฟ → สุ่มบรรทัดออฟใหม่ (ค่าหลัก/คุณภาพเดิม) · ดรอปจากดันเจี้ยน (การันตีทุกคนที่อยู่ในห้องตอนบอสตาย) */
  rerollScroll?: boolean;
  /** ของจากมอล: แสดงในแท็บ "มอล" ของกระเป๋า (ไม่อยู่แท็บ "ใช้ได้") */
  mall?: boolean;
  /** รูปหรือชื่อเป็นของชั่วคราว (ผู้ใช้จะวางรูปจริงทับ) — หน้าจอแสดงป้าย "ชั่วคราว" ให้แยกง่าย */
  temp?: boolean;
  price?: number; // ซื้อได้ในหน้าเงิน ราคาเป็นเบี้ย
  /** ผูกไอดี (อุปกรณ์มือใหม่ T0 · shared/starterKit.ts): ขาย/ลงตลาด/เทรด/ตีบวก/อัพสี/หลอมไม่ได้ · ทิ้งได้ (2026-10-20) · ฝากคลังได้ */
  bound?: boolean;
  /** อุปกรณ์ Siam Pack (bound ด้วย): ห้ามเทรด/ลงตลาด · ขายร้านได้ 0 เบี้ย · ตีบวก/ย้ายตีบวกได้ (ต่างจากชุดมือใหม่) */
  packBound?: boolean;
  /** ของ EXCLUSIVE ดันเจี้ยน (ชุดเกล็ดเพชรชาละวัน · แพ็ก dungeon_chalawan (1) "เทรดไม่ได้"): ห้ามเทรด/ลงตลาด · ฝากคลัง/ตีบวก/ขายร้านได้ */
  noTrade?: boolean;
}

export const ITEMS: Record<string, ItemDef> = {
  wing_crystal_item: { name: "ปีกคริสตัลจันทรา + ออร่า", kind: "use", icon: "wing-crystal", wingToggle: true, mall: true, charBound: true },   // ร้านทอง · กดใช้เพื่อสวม/ถอด
  wing_angel_item: { name: "ปีกนางฟ้า + วงแหวนทอง", kind: "use", icon: "wing-angel", wingToggle: true, mall: true, charBound: true },
  wing_phoenix_item: { name: "ปีกฟีนิกซ์ + ออร่าไฟ", kind: "use", icon: "wing-phoenix", wingToggle: true, mall: true, charBound: true },
  ...Object.fromEntries((["naga", "moon", "fire", "water", "wind", "earth", "light", "dark", "enh"] as const).map((k) => [`saddle_${k}`, { name: `ชุดอาน${({ naga: "นาคราชมรกต", moon: "จันทราเงิน", fire: "ธาตุไฟ", water: "ธาตุน้ำ", wind: "ธาตุลม", earth: "ธาตุดิน", light: "ธาตุแสง", dark: "ธาตุมืด", enh: "ทองคำขาว" } as const)[k]}`, kind: "use", icon: `saddle-${k}`, saddle: true, mall: true }])),   // ชุดอานสัตว์ขี่ 9 สี (ร้านทอง · ผู้ใช้สั่ง 2026-11-01)
  buffalo_pass: { name: "ตั๋วควายศึก (ถาวร)", kind: "use", icon: "buffalo-pass", buffaloPass: true, mall: true, charBound: true },   // กดใช้ = ได้สัตว์ขี่ควายศึกถาวร · แจก TOP 5 ยอดเติม CBT ทางจดหมายตอนเปิด OBT (ผู้ใช้สั่ง 2026-11-01)
  eleph_pass: { name: "บัตรช้างเผือกน้อย (ถาวร)", kind: "use", icon: "eleph-pass", elephPass: true, mall: true, charBound: true },   // แจกฟรีทางจดหมาย ตัวละครละ 1 ใบ (ผู้ใช้สั่ง 2026-11-04) · กดใช้ = ได้สัตว์ขี่ช้างเผือกน้อยถาวร
  rooster_7d: { name: "ไก่ชนยักษ์ 7 วัน", kind: "use", icon: "rooster-7d", roosterRent: true, roosterDays: 7, mall: true, charBound: true },
  rooster_14d: { name: "ไก่ชนยักษ์ 14 วัน", kind: "use", icon: "rooster-7d", roosterRent: true, roosterDays: 14, mall: true, charBound: true },   // ร้านทอง 550 ทอง (ผู้ใช้สั่ง 2026-11-02)
  rooster_perm: { name: "ไก่ชนยักษ์ (ถาวร)", kind: "use", icon: "rooster-7d", roosterRent: true, roosterDays: 0, mall: true, charBound: true },   // ร้านทอง 1,200 ทอง ซื้อครั้งเดียว (ผู้ใช้สั่ง 2026-11-02)   // กดใช้ = ได้/ต่ออายุสัตว์ขี่ไก่ชนยักษ์ 7 วัน (shared/mountConfig.ts · ผู้ใช้สั่ง 2026-11-01)
  costume_monk_item: { name: "ชุดพระ", kind: "use", icon: "costume-monk", costumeToggle: true, mall: true, charBound: true },   // ร้านทอง 500 ทอง · ฤๅษีเท่านั้น (ผู้ใช้สั่ง 2026-10-29)
  costume_dual_sword_bangrachan_item: { name: "นายจันทร์หนวดเขี้ยว", kind: "use", icon: "costume-bangrachan", costumeToggle: true, mall: true, charBound: true },   // ร้านทอง 500 ทอง · ดาบคู่เท่านั้น (ผู้ใช้สั่ง 2026-11-08 · แพ็ก costume_dual_sword_bangrachan)
  costume_gunner_royal_item: { name: "พระนเรศวร", kind: "use", icon: "costume-royal", costumeToggle: true, mall: true, charBound: true },   // ร้านทอง 500 ทอง · นักปืนเท่านั้น (ผู้ใช้สั่ง 2026-11-08 · แพ็ก costume_gunner_royal · ชื่อยกเว้นกฎอาณาจักรสมมติ ผู้ใช้อนุญาต)
  costume_muay_boran_item: { name: "จาพนม", kind: "use", icon: "costume-boran", costumeToggle: true, mall: true, charBound: true },   // ร้านทอง 500 ทอง · นักมวยเท่านั้น (ผู้ใช้สั่ง 2026-11-08 · แพ็ก costume_muay_boran)
  costume_garuda_item: { name: "ชุดครุฑ", kind: "use", icon: "costume-garuda", costumeToggle: true, mall: true, charBound: true },   // ร้านทอง 2,000 ทอง · ดาบคู่ชายเท่านั้น (ผู้ใช้สั่ง 2026-10-22)
  wskin_light_item: { name: "สกินอาวุธธาตุแสง", kind: "use", icon: "wskin-light", wskinToggle: true, mall: true, charBound: true },   // ร้านทอง · กดใช้เพื่อใส่/ถอด
  wskin_dark_item: { name: "สกินอาวุธธาตุมืด", kind: "use", icon: "wskin-dark", wskinToggle: true, mall: true, charBound: true },
  wskin_rainbow_item: { name: "สกินอาวุธรุ้งอ้วนสดใส", kind: "use", icon: "wskin-rainbow", wskinToggle: true, mall: true, charBound: true },
  wskin_holo_item: { name: "สกินอาวุธโฮโลแกรมรุ้ง", kind: "use", icon: "wskin-holo", wskinToggle: true, mall: true, charBound: true },
  wskin_blood_item: { name: "สกินอาวุธเลือดหยด", kind: "use", icon: "wskin-blood", wskinToggle: true, mall: true, charBound: true },
  wskin_candy_item: { name: "สกินอาวุธขนมหวาน", kind: "use", icon: "wskin-candy", wskinToggle: true, mall: true, charBound: true },
  wskin_hw_pumpkin_item: { name: "สกินอาวุธฟักทองไฟผี", kind: "use", icon: "wskin-hw-pumpkin", wskinToggle: true, mall: true, charBound: true },   // กาชาฮาโลวีน (ไม่ขายในร้านทอง)
  wskin_hw_wisp_item: { name: "สกินอาวุธไฟกระสือ", kind: "use", icon: "wskin-hw-wisp", wskinToggle: true, mall: true, charBound: true },
  wskin_hw_candy_item: { name: "สกินอาวุธลูกอมสาปแช่ง", kind: "use", icon: "wskin-hw-candy", wskinToggle: true, mall: true, charBound: true },
  wskin_hw_bone_item: { name: "สกินอาวุธจันทน์ผีหลอก", kind: "use", icon: "wskin-hw-bone", wskinToggle: true, mall: true, charBound: true },
  wskin_loy_leaf_item: { name: "สกินอาวุธใบตองกระทง", kind: "use", icon: "wskin-loy-leaf", wskinToggle: true, mall: true, charBound: true },   // กิจกรรมลอยกระทง (ไม่ขายในร้านทอง) · ไอคอนชั่วคราว (wsk_icon.svg ของแพ็ก ย้อมสีต่อธีม)
  wskin_loy_river_item: { name: "สกินอาวุธสายน้ำจันทรา", kind: "use", icon: "wskin-loy-river", wskinToggle: true, mall: true, charBound: true },
  wskin_loy_candle_item: { name: "สกินอาวุธประทีปดาวเรือง", kind: "use", icon: "wskin-loy-candle", wskinToggle: true, mall: true, charBound: true },
  wskin_loy_lantern_item: { name: "สกินอาวุธโคมลอยเพลิงทอง", kind: "use", icon: "wskin-loy-lantern", wskinToggle: true, mall: true, charBound: true },
  wskin_loy_moon_item: { name: "สกินอาวุธจันทร์เพ็ญ", kind: "use", icon: "wskin-loy-moon", wskinToggle: true, mall: true, charBound: true },
  wskin_tw_thunder_item: { name: "สกินอัสนีบาตจ้าวหอคอย", kind: "use", icon: "wskin-tw-thunder", wskinToggle: true, mall: true },   // รางวัลอันดับ 1 หอคอยรายสัปดาห์ (แทนสิงห์ทองคำ 2026-11-27) · เงื่อนไขเหมือนสิงห์ทองคำ (เทรดได้) · ไอคอนจาก art/tower_top1_thunder card_thunder.png
  wskin_lion_gold_item: { name: "สกินอาวุธสิงห์ทองคำ", kind: "use", icon: "wskin-lion-gold", wskinToggle: true, mall: true },   // รางวัลอันดับ 1 หอคอยรายสัปดาห์ · เทรดได้ (ไม่ charBound) · ไอคอนตัดจาก art/tower_siam_pack/shop_cards/card_gold.png
  storage_card: { name: "บัตรขยายคลังเก็บของ", kind: "use", temp: true },   // ใช้ในหน้าคลังเพื่อขยายช่อง +10 (shared/storageConfig.ts) · ยังไม่มีรูป/ทางได้ในร้าน (แจกผ่านแอดมินได้) · รูปชั่วคราว = แสดงชื่อแทน
  rename_card: { name: "บัตรเปลี่ยนชื่อตัวละคร", kind: "use", icon: "rename-card", renameCard: true, mall: true },   // ร้านทอง
  yan_unelem: { name: "ยันต์ถอดธาตุ", kind: "material", icon: "yan-unelem" },   // ช่างตีบวก ถอดธาตุแบบเก็บคัมภีร์คืน (แพ็ก blacksmith v2 · ผู้ใช้สั่ง 2026-11-01 · ที่มารอผู้ใช้กำหนด)
  yan_uncard: { name: "ยันต์ถอดการ์ด", kind: "material", icon: "yan-uncard" },   // ช่างตีบวก ถอดการ์ดคืนกระเป๋า 1 ใบต่อครั้ง (แพ็ก blacksmith v2 · ที่มารอผู้ใช้กำหนด)
  reroll_line: { name: "ยันต์รีแถว", kind: "material", icon: "reroll-line" },   // ช่างตีบวก หน้ารีออฟ: สุ่มแถวเดียว (ผู้ใช้สั่ง 2026-11-01 · ร้านทอง 100 ทอง · shared/rerollConfig.ts)
  reroll_lock: { name: "ยันต์ล็อครีออฟ", kind: "material", icon: "reroll-lock" },   // ช่างตีบวก หน้ารีออฟ: ล็อค 1 แถวตอนรีทั้งหมด (ผู้ใช้สั่ง 2026-11-01 · ร้านทอง 100 ทอง)
  reroll_scroll: { name: "ยันต์รีออฟ", kind: "use", icon: "reroll-scroll", rerollScroll: true },   // มอล 100 ทอง (ผู้ใช้สั่ง 2026-10-22) · เอาออกจากร้านเบี้ย/แม่ค้ายาแล้ว (ผู้ใช้สั่ง 2026-10-23 · ไม่มี price = ซื้อด้วยเบี้ยไม่ได้)   // ดรอปดันเจี้ยน 100% · สุ่มออฟใหม่ให้อุปกรณ์ที่มีออฟ
  gender_card: { name: "บัตรเปลี่ยนเพศ", kind: "use", icon: "gender-card", genderCard: true, mall: true },   // ร้านทอง · ฟรี · ชาย ↔ หญิง
  drop_ticket_1h: { name: "บัตร x2 ดรอป 1 ชม.", kind: "use", icon: "drop-x2-card", dropTicket: true, ticketMs: 3_600_000, mall: true },
  drop_ticket_2h: { name: "บัตร x2 ดรอป 2 ชม.", kind: "use", icon: "drop-x2-card", dropTicket: true, ticketMs: 7_200_000, mall: true },   // ผู้ใช้สั่ง 2026-10-21 (1/2/3 ชม. · 100/200/300 ทอง)
  drop_ticket_3h: { name: "บัตร x2 ดรอป 3 ชม.", kind: "use", icon: "drop-x2-card", dropTicket: true, ticketMs: 10_800_000, mall: true },   // ร้านทอง · ใช้แล้วดรอป x2 นาน 1 ชม. (นับเฉพาะเวลาออนไลน์) · รูปใช้ของบัตร EXP ชั่วคราว
  exp_pass_1d: { name: "บัตร x2 EXP 1 วัน", kind: "use", icon: "exp-x2-card", expPassMs: 86_400_000, mall: true },   // นับเวลาจริง (ผู้ใช้สั่ง 2026-11-25 · 250 ทอง)
  exp_pass_3d: { name: "บัตร x2 EXP 3 วัน", kind: "use", icon: "exp-x2-card", expPassMs: 3 * 86_400_000, mall: true },   // 650 ทอง
  exp_pass_7d: { name: "บัตร x2 EXP 7 วัน", kind: "use", icon: "exp-x2-card", expPassMs: 7 * 86_400_000, mall: true },   // 1,350 ทอง
  exp_ticket_1h: { name: "บัตร x2 EXP 1 ชม.", kind: "use", icon: "exp-x2-card", expTicket: true, ticketMs: 3_600_000, mall: true },   // ผู้ใช้สั่ง 2026-10-21: บัตร EXP เป็น x2 (เดิม +50%) · 1/2/3 ชม. · 100/200/300 ทอง
  exp_ticket_2h: { name: "บัตร x2 EXP 2 ชม.", kind: "use", icon: "exp-x2-card", expTicket: true, ticketMs: 7_200_000, mall: true },
  exp_ticket_3h: { name: "บัตร x2 EXP 3 ชม.", kind: "use", icon: "exp-x2-card", expTicket: true, ticketMs: 10_800_000, mall: true },   // ร้านทอง · ใช้แล้ว EXP +50% นาน 2 ชม. (นับเวลาออนไลน์)
  red_crab_claw: { name: "ก้ามปูแดง", kind: "material", icon: "red-crab-claw" },
  // หมวกฟาง/หมวกเหล็ก/สายสิญจน์ เลิกใช้แล้ว (ผู้ใช้สั่ง · ของเทส): legacy = ซ่อนจากร้าน/ดรอป/adminGive แต่ตัวละครเดิมที่ถืออยู่ยังโหลด/สวมได้
  straw_hat: { name: "หมวกฟาง", kind: "equip", eqIcon: "helm-t1", legacy: true, unobtainable: true },
  // เคียวถูกตัดออกจากเกม (ผู้ใช้สั่ง): เก็บ id เป็น legacy ซ่อนไว้ ผู้เล่นเดิมที่ถืออยู่ยังโหลด/สวมได้ ไม่มีแถวผี · ไม่ขาย ไม่ดรอป adminGive ปฏิเสธ
  sickle: { name: "เคียว", kind: "equip", icon: "sickle", legacy: true, unobtainable: true },
  iron_helmet: { name: "หมวกเหล็ก", kind: "equip", eqIcon: "helm-t2", legacy: true, unobtainable: true },
  sai_sin: { name: "สายสิญจน์", kind: "equip", eqIcon: "sacred-cord", legacy: true, unobtainable: true },
  // ตีบวกอุปกรณ์ (shared/enhanceConfig.ts): ซ้อนกองได้ ชื่อ/คำอธิบายชั่วคราว ยังไม่มีรูป (กระเป๋าแสดงชื่อ) ยังไม่มีแหล่งดรอป/ขาย
  mat_enh_a: { name: "เหล็กกล้า", kind: "material", icon: "mat-enh-a" },   // รูปจริงแล้ว (art/items/mat-enh-a-source.png) · ดรอปจากมอนทุกตัว 10% (MapRoom MATERIAL_DROPS)      // วัสดุกลุ่ม A: ตีบวก +0→+5
  mat_enh_b: { name: "แก่นเสริมแกร่ง", kind: "material", icon: "mat-enh-b" },   // รูปจริงแล้ว (art/items/mat-enh-b-source.png)    // วัสดุกลุ่ม B: ตีบวก +5→+10
  charm_protect: { name: "ยันต์กันลดระดับ", kind: "material", eqIcon: "yantra-protect-v2" }, // ตีบวกล้มที่ +5 ขึ้นไปแล้วไม่ลดระดับ (หักเฉพาะตอนที่จะลดจริง)
  // หอคอย 100 ชั้น รุ่นแรก (เลิกใช้แล้ว: รางวัลใหม่เป็นกล่องบอสตายตัว ดู chestOf ใน shared/tower.ts) · เก็บไว้ให้ของที่ผู้เล่นอาจได้ไปแล้วยังโหลดได้ — ได้จากกล่องเท่านั้น · ยังไม่มีรูปไอคอน (กระเป๋าแสดงชื่อแทน)
  tower_box_1: { name: "กล่องหอคอย ขั้น 1", kind: "use", box: true, legacy: true },
  tower_box_2: { name: "กล่องหอคอย ขั้น 2", kind: "use", box: true, legacy: true },
  tower_box_3: { name: "กล่องหอคอย ขั้น 3", kind: "use", box: true, legacy: true },
  tower_box_4: { name: "กล่องหอคอย ขั้น 4", kind: "use", box: true, legacy: true },
  tower_lucky_box: { name: "กล่องสุ่มหอคอย", kind: "use", box: true, icon: "tower-lucky-box" },   // ได้ทุก 10 ชั้น · ซ้อนกองได้ เทรด/ขายตลาดได้ (ผู้ใช้สั่ง 2026-10-27) · เปิดได้ 1 อย่าง (shared/tower.ts TOWER_BOX_POOL) · ภาพผู้ใช้ 2026-10-26
  tower_shard: { name: "เศษศิลาหอคอย", kind: "material", legacy: true },
  tower_core: { name: "แก่นหอคอย", kind: "material", legacy: true },
  tower_seal: { name: "ตราหอคอย", kind: "material", legacy: true },
  tower_tonic: { name: "ยาหอคอย", kind: "use", heal: 900, cdMs: 2000, legacy: true },   // ฟื้นเลือดแรงกว่ายาแดงใหญ่ 3 เท่า · ไม่ขาย ได้จากกล่องหอคอยเท่านั้น
  charm_luck: { name: "ยันต์เสริมโชค", kind: "material", eqIcon: "yantra-luck-v2" },      // อัตราสำเร็จ +10% (หักทุกครั้งที่ใช้)   // รางวัลเควส q001 · ใช้ไอคอนใหม่ sacred-cord (ผู้ใช้สั่ง) ยังไม่มีค่าพลัง
  // ยา: มอนทุกตัวตอนตายสุ่มดรอปยาแดง 20% หรือยาฟ้า 20% (ไม่ได้ 60%) อย่างใดอย่างหนึ่ง (POTION_DROPS ใน server) · ยาแดงแทนยาสมุนไพรเดิม (migration 0013)
  potion_red: { name: "ยาแดง", kind: "use", icon: "potion-red", heal: 60, price: 50, pixel: true },   // 50 เบี้ย (ผู้ใช้สั่ง 2026-10-18 แก้เงินเฟ้อ · ก่อนหน้า 200)
  potion_sky: { name: "ยาฟ้า", kind: "use", icon: "potion-sky", sp: 30, price: 50, pixel: true },
  // ยาใหญ่ (ผู้ใช้สั่ง 2026-10-11): ขวดละ 250 เบี้ย (2026-10-18 · เดิม 1,000) · ใช้ซ้ำชนิดเดียวกันได้ทุก 5 วิ (cdMs) · ยาฟ้าใหญ่ SP 150 (ครึ่งหนึ่งของยาแดงใหญ่ เท่าสัดส่วนยาเล็ก)
  // ยากลาง (ผู้ใช้สั่ง 2026-10-18): HP 150 / SP 75 · 120 เบี้ย · ขายที่แม่ค้ายา · รูปใช้ของยาเล็กชั่วคราว (ยังไม่มีภาพ)
  potion_red_mid: { name: "ยาแดงกลาง", kind: "use", icon: "potion-red-mid", heal: 150, price: 120, pixel: true },
  potion_sky_mid: { name: "ยาฟ้ากลาง", kind: "use", icon: "potion-sky-mid", sp: 75, price: 120, pixel: true },
  potion_red_big: { name: "ยาแดงใหญ่", kind: "use", icon: "potion-red-big", heal: 300, price: 250, cdMs: 2000, pixel: true },
  potion_sky_big: { name: "ยาฟ้าใหญ่", kind: "use", icon: "potion-sky-big", sp: 150, price: 250, cdMs: 2000, pixel: true },
  // ยาใหม่ร้านยา (ผู้ใช้สั่ง 2026-10-27 ภาพ Ornate Pixel Potion Asset Sheet): ราคา ×2 ของเรตยาเดิม (ค่าความสะดวก + ดึงเบี้ยออกจากเกม) · คูลดาวน์ 2 วิเหมือนยาใหญ่
  potion_red_xl: { name: "ยาแดงพิเศษ", kind: "use", icon: "potion-red-xl", heal: 500, price: 840, cdMs: 2000, pixel: true },
  potion_sky_xl: { name: "ยาฟ้าพิเศษ", kind: "use", icon: "potion-sky-xl", sp: 500, price: 1660, cdMs: 2000, pixel: true },
  potion_red_jar: { name: "โถยาแดง", kind: "use", icon: "potion-red-jar", heal: 800, price: 1340, cdMs: 2000, pixel: true },
  potion_sky_jar: { name: "โถยาฟ้า", kind: "use", icon: "potion-sky-jar", sp: 800, price: 2660, cdMs: 2000, pixel: true },
  // ผอบยา (+2,000) / โกศยา (+5,000) · แพ็ก potions_2k5k (ผู้ใช้ส่ง 2026-11-26): ร้านยาซื้อไม่จำกัด · คูลดาวน์ 2 วิ (ร่วมกลุ่มยา HP / ยา SP แบบยาเดิม) · ขายคืนแม่ค้ายาครึ่งราคา · เทรด/ตลาดได้
  potion_hp2000: { name: "ผอบยาแดง", kind: "use", icon: "potion-hp2000", heal: 2000, price: 10000, cdMs: 2000, npcSell: 5000 },
  potion_hp5000: { name: "โกศยาแดง", kind: "use", icon: "potion-hp5000", heal: 5000, price: 25000, cdMs: 2000, npcSell: 12500 },
  potion_sp2000: { name: "ผอบยาฟ้า", kind: "use", icon: "potion-sp2000", sp: 2000, price: 15000, cdMs: 2000, npcSell: 7500 },
  potion_sp5000: { name: "โกศยาฟ้า", kind: "use", icon: "potion-sp5000", sp: 5000, price: 35000, cdMs: 2000, npcSell: 17500 },
  potion_purple: { name: "ยาม่วงพิเศษ", kind: "use", icon: "potion-purple", heal: 1000, sp: 1000, price: 8000, cdMs: 2000, pixel: true },   // HP + SP 1000 พร้อมกัน ขวดละ 8,000 (ผู้ใช้สั่ง 2026-10-27)
  // ยาบัฟฮาโลวีน (ผู้ใช้สั่ง 2026-10-24): กินแล้วเติม HP 500 + SP 500 ทันที · ได้จากของเกลือกาชาฮาโลวีน ×5 · ภาพ art/items/hw-potion-source.png (พื้นชมพูลบแล้ว)
  hw_potion: { name: "ยาบัฟฮาโลวีน", kind: "use", icon: "hw-potion", heal: 500, sp: 500 },
};

/** ม้วนคาถาธาตุ 6 ธาตุ (เดิมชื่อ "ยันต์เคลือบธาตุ" เคลือบ 30 นาที — ตอนนี้ใช้ที่หน้าตีบวก → ใส่ธาตุให้อาวุธถาวร) (ไอคอน sprites/items/yantra-<ธาตุ>-16/32/64.png ย่อจากภาพชุด assets/ui/slot) */
for (const [el, th] of [["fire", "ไฟ"], ["water", "น้ำ"], ["wind", "ลม"], ["earth", "ดิน"], ["light", "แสง"], ["dark", "มืด"]] as const)
  ITEMS[`yantra_${el}`] = { name: `ม้วนคาถาธาตุ${th}`, kind: "material", icon: `yantra-${el}`, scroll: el };   // รหัสเดิม yantra_<ธาตุ>: ของผู้เล่นเดิมไม่หาย เปลี่ยนแค่ชื่อ/พฤติกรรม

/** หินหลอม (ระบบหลอม/อัพสี · shared/forgeConfig.ts): สีเขียว/ฟ้า/ม่วง/ส้ม แยกตามขั้น T1–T10 (stone_<สี>_t<n> · เทียร์ใหม่ shared/gearTiers.ts) + หินแดงใช้ได้ทุกขั้น
 *  ภาพจริงของผู้ใช้ sprites/items/gem-<สี>-{16,32,64}.png (tools/import_stone_icons.py) · ภาพชั่วคราวเดิม stone-<สี> ยังอยู่ (หินแดง/อื่น ๆ ใช้ต่อ) */
export const FORGE_STONE_COLORS = [["green", "เขียว"], ["blue", "ฟ้า"], ["purple", "ม่วง"], ["orange", "ส้ม"]] as const;
export type ForgeStoneColor = (typeof FORGE_STONE_COLORS)[number][0] | "red";
export const FORGE_TIER_MAX = 10;   // เทียร์ใหม่ T1–T10 (shared/gearTiers.ts · เดิม 26)
export const RED_STONE = "stone_red";
/** หินแดงมีชนิดเดียว ใช้เลื่อนขั้นได้ทุก T (ผู้ใช้ยืนยัน 2026-10-19 · ดรอปจากดันเจี้ยน/บอสโลกเท่านั้น) */
export const stoneId = (color: ForgeStoneColor, tier: number): string => (color === "red" ? RED_STONE : `stone_${color}_t${tier}`);
for (const [c, th] of FORGE_STONE_COLORS) for (let t = 1; t <= FORGE_TIER_MAX; t++) ITEMS[stoneId(c, t)] = { name: `หิน${th} T${t}`, kind: "material", icon: `gem-${c}` };   // ภาพจริงของผู้ใช้ (tools/import_stone_icons.py · 2026-10-21) แทนภาพชั่วคราว stone-<สี>
ITEMS[RED_STONE] = { name: "หินแดง", kind: "material", icon: "stone-red" };
// ยันต์ย้ายตีบวก 6 สี (ผู้ใช้สั่ง 2026-11-01 · shared/enhanceMoveConfig.ts · ภาพจากแพ็ก blacksmith_pack) · ขายในร้านทอง
for (const [id, th, ic] of [["yan_move_wht", "ขาว", "wht"], ["yan_move_grn", "เขียว", "grn"], ["yan_move_blu", "ฟ้า", "blu"], ["yan_move_pur", "ม่วง", "pur"], ["yan_move_org", "ส้ม", "org"], ["yan_move_red", "แดง", "red"]] as const) ITEMS[id] = { name: `ยันต์ย้ายตีบวก${th}`, kind: "material", icon: `yan-move-${ic}`, mall: true };
for (const c of CANDIES) ITEMS[c.item] = { name: c.name, kind: "material", icon: c.icon };   // แคนดี้ฮาโลวีน 5 ระดับ (shared/halloween.ts) · แลกแต้มกับยักษ์แจกขนม

for (const d of DROPS) ITEMS[d.item] = { name: d.name, kind: "material", icon: d.icon };
/** มอน (mobNNN) → ไอเท็มที่ดรอป */
export const DROP_OF_MOB: Record<string, string> = Object.fromEntries(DROPS.map((d) => [d.mob, d.item]));

/** ไอเทมอุปกรณ์ฐาน (ร่าง) จาก equipment_base.json: ติดธง unobtainable ไม่มี price ไม่อยู่ใน EQUIP (ไม่นับเข้า gearOf และ server สวมให้ไม่ได้) */
for (const w of WBW_DEFS) ITEMS[w.item] = { name: w.name, kind: "equip", eqIcon: w.icon, unobtainable: true };   // อาวุธบอสโลก 24 ชิ้น (shared/worldBossWeapons.ts · Lv180 · ออฟ 5 แถว) ยังไม่มีทางได้ในเกม
for (const b of BOSS_DROP_DEFS) ITEMS[b.item] = { name: b.name, kind: "equip", eqIcon: `boss-${b.icon}`, unobtainable: true };   // ดรอปบอส Special 8 ชิ้น (shared/bossDropItems.ts)
for (const d of PUROI_AMULETS) ITEMS[d.item] = { name: d.name, kind: "equip", eqIcon: `puroi-amulet-${d.color}` };
for (const d of CHALAWAN_GEAR) ITEMS[d.item] = { name: d.name, kind: "equip", eqIcon: `chalawan-${d.piece}-${d.color}`, noTrade: true };   // ชุดเกล็ดเพชรชาละวัน (shared/chalawanGear.ts · แพ็ก dungeon_chalawan)
ITEMS[CHALAWAN_SCALE] = { name: "เกล็ดเพชรชาละวัน", kind: "material", icon: "chalawan-scale" };   // ได้ทุกรอบดันชาละวัน · สะสม 1,500 แลกชิ้นชุดแดง (ระบบแลกยังไม่มี)   // พระเครื่องตำหนักปู่ร้อยพระ 8 ชนิด × 4 ระดับ (shared/puroiAmulets.ts) · คุณภาพอยู่ใน roll ของชิ้น
ITEMS[REBIRTH_WING.item] = { name: REBIRTH_WING.name, kind: "use", icon: `wing-${REBIRTH_WING.kind}`, wingToggle: true, mall: true, charBound: true };   // ปีกจุติ: รางวัลจุติครั้งที่ 5 เท่านั้น
ITEMS[LOTUS_PETAL] = { name: "กลีบบัวทิพย์", kind: "material", icon: "lotus-petal" };   // ร้อย 10 กลีบเป็นดอกบัวจุติที่ยายทิพย์ (shared/rebirthConfig.ts · แพ็ก lotus_petal 2026-11-17) · ลงตลาด/เทรดได้ · ที่มา: ดันเจี้ยนสระอโนดาต (ยังไม่เปิด) + GM /give
ITEMS[PETAL_SHARD] = { name: "เศษกลีบบัวทิพย์", kind: "material", icon: "petal-shard", charBound: true };   // ได้ 1 ชิ้นทุกรอบที่ชนะสระอโนดาต (กันดวงซวย 2026-11-22) · แลก 100 ชิ้น = กลีบ 1 ที่ยายทิพย์ · ผูกตัวละคร
ITEMS[REBIRTH_LOTUS] = { name: "ดอกบัวจุติ", kind: "material", icon: "rebirth-lotus", charBound: true };
// อุปกรณ์ T1+ ถึง T5+ และวัสดุ (shared/tplus.ts · แพ็ก 20261117/01_tplus_smith) · ของ T+ ดรอปมาซื้อขายได้ สวมครั้งแรกผูกตัวละคร (roll.b)
for (const d of TPLUS_GEAR) ITEMS[d.item] = { name: d.name, kind: "equip", eqIcon: d.icon };
ITEMS[RAINBOW_ORE] = { name: "แร่รุ้ง", kind: "material", icon: "rainbow-ore" };   // ลงตลาดได้ · ดรอปแดนสวรรค์ (สระอโนดาต)
ITEMS[RAINBOW_BAR] = { name: "บาร์รุ้ง", kind: "material", icon: "rainbow-bar", charBound: true };   // หลอมจากแร่รุ้ง 4 (เดิม 5 · 2026-11-22) + 200,000 เบี้ย ที่ยักษ์ช่างทอง
ITEMS[SCROLL_TRANSFER] = { name: "ใบย้ายทิพย์", kind: "material", icon: "scroll-transfer" };   // ย้ายตีบวก T+ ไป T+ ลด 2 ขั้น
ITEMS[SCROLL_TRANSFER_SUPREME] = { name: "ใบย้ายทิพย์ชั้นเอก", kind: "material", icon: "scroll-transfer-supreme", mall: true, charBound: true };   // ย้ายครบทุกขั้น · มอลล์ 100 ทอง   // ใช้จุติ (1/3/5/8/12 ดอก) · ผูกตัวละคร ไม่ขายในมอล · ได้จากร้อยกลีบเท่านั้น
for (const w of HW_WINGS) ITEMS[`wing_${w.kind}_item`] = { name: w.name, kind: "use", icon: `wing-${w.kind}`, wingToggle: true, mall: true, charBound: true };   // ปีกฮาโลวีน (shared/halloweenGacha.ts) · HP +4% INT +4%
ITEMS.hw_ticket = { name: "ตั๋วกาชาฮาโลวีน", kind: "use", icon: "hw-ticket", charBound: true };   // สุ่มกาชาฮาโลวีน 1 ครั้งฟรี (ใช้ในหน้ากิจกรรม) · ได้จากรางวัลสะสม
// กิจกรรมลอยกระทง (shared/loyEvent.ts): วัตถุดิบ 5 ชนิด (ดรอปเฉพาะช่วงกิจกรรม · ลงตลาดได้) · ตั๋ว/ยา/ปีก/กรอบชื่อ ผูกตัวละคร · ไม่มีขายใน NPC/ร้านทอง
for (const [i, m] of LOY_MATS.entries()) ITEMS[m.item] = { name: m.name, kind: "material", icon: `loy-m${i + 1}` };
ITEMS[LOY_TICKET] = { name: "ตั๋วลอยกระทง", kind: "material", icon: "loy-ticket", charBound: true };   // ลอยกระทงฟรี 1 ใบ (ใช้ในหน้ากิจกรรม)
ITEMS[LOY_POTION] = { name: "ยาลอยกระทง", kind: "use", icon: "loy-potion", heal: LOY_POTION_HEAL, sp: LOY_POTION_SP, charBound: true };   // HP +500 SP +500 ทันที (แบบยาบัฟฮาโลวีน)
for (const w of LOY_WINGS) ITEMS[w.item] = { name: w.name, kind: "use", icon: `wing-${w.kind}`, wingToggle: true, mall: true, charBound: true };   // ปีกลอยกระทง ATK/MATK +5%
for (const w of WB_WINGS) ITEMS[w.item] = { name: w.name, kind: "use", icon: `wing-${w.kind}`, wingToggle: true, mall: true, charBound: true };   // ปีกบอสโลก (shared/worldBoss.ts WB_WINGS) · กดใส่/ถอดเหมือนปีกกาชา
for (const w of GACHA_WINGS) ITEMS[w.item] = { name: w.th, kind: "use", icon: `wing-${w.kind}`, wingToggle: true, mall: true, charBound: true };   // กาชาปีก (shared/wingGacha.ts)
ITEMS[SPW_ITEM] = { name: SPW_NAME, kind: "use", icon: "wing-spass-red", wingToggle: true, mall: true, charBound: true };   // ปีกรางวัล Siam Pass ขั้น 50 (shared/spassWing.ts) · สลับได้ 6 สี · ไม่มีค่าพลัง
ITEMS[SW2_ITEM] = { name: SW2_NAME, kind: "use", icon: sw2Icon(null), wingToggle: true, mall: true, charBound: true };   // ปีกสายน้ำ รางวัลพรีเมียมขั้น 50 Siam Pass ฤดู 2 (shared/spassWing.ts) · สลับได้ 4 สี · ไม่ขายในร้าน
/** ของรางวัล Siam Pass ฤดู 2 (ชื่อตาม shared/data/siam_pass_s2.json) ที่ระบบสวมใส่ยังไม่มา (แพ็กแยก: สัตว์ขี่/สัตว์เลี้ยง/สกินอาวุธ/ฉายา/กรอบชื่อ): ได้เข้ากระเป๋า (แท็บมอล) แต่ยังใช้ไม่ได้ (ขึ้น "เร็ว ๆ นี้")
 *  ผูกตัวละคร · ไม่มีราคา ไม่ดรอป ไม่อยู่ในร้าน (tools/test_spass_s2.ts ตรวจทุกทางที่ได้ของ) · ระบบจริงมาแล้วให้แทนที่นิยามตรงนี้ด้วยรหัสเดิม */
export const SPASS_S2_SOON: Readonly<Record<string, { name: string; icon: string }>> = {};   // ว่างแล้ว: ของเด่นฤดู 2 มีระบบจริงครบ (สัตว์ขี่ สัตว์เลี้ยง สกินอาวุธ ฉายา กรอบชื่อ)
for (const [id, d] of Object.entries(SPASS_S2_SOON)) ITEMS[id] = { name: d.name, kind: "material", icon: d.icon, mall: true, charBound: true };
/** สกินอาวุธคลื่นมหานที (แพ็ก skin_wave_reward · ชื่อตาม siam_pass_s2.json): รางวัลพรีเมียมขั้น 20 · กดใช้ = ใส่/ถอด (shared/mallConfig.ts WEAPON_SKINS kind tw_wave · server toggleWeaponSkin) · ผูกตัวละคร ไม่มีราคา ไม่ดรอป ไม่อยู่ในร้าน */
ITEMS.skin_wave_weapon = { name: "สกินอาวุธ คลื่นมหานที", kind: "use", icon: "spass2-skin-wave", wskinToggle: true, mall: true, charBound: true };
/** สัตว์เลี้ยงปลาตะเพียนทองน้อย (แพ็ก pet_golden_carp · ชื่อตาม siam_pass_s2.json): รางวัลพรีเมียมขั้น 25 = บัตรสัตว์ 30 วัน (petCardMsOf · ระบบบัตรสัตว์เดิม usePetCard) · ผูกตัวละคร ไม่มีราคา ไม่ดรอป ไม่อยู่ในร้าน */
ITEMS.pet_golden_carp = { name: "สัตว์เลี้ยง ปลาตะเพียนทองน้อย (30 วัน)", kind: "use", icon: "spass2-pet-carp", petCard: "pet_golden_carp", mall: true, charBound: true };
/** สัตว์ขี่ปลาอานนท์ (แพ็ก anon_mount · ชื่อตาม siam_pass_s2.json): รางวัลพรีเมียมขั้น 1 เข้ากระเป๋า กดใช้ = ได้ปลาอานนท์ถาวร (server/src/MapRoom.ts useAnonPass) · ผูกตัวละคร ไม่มีราคา ไม่ดรอป ไม่อยู่ในร้าน */
ITEMS.mount_anon = { name: "สัตว์ขี่ ปลาอานนท์มหานที (ถาวร)", kind: "use", icon: "spass2-mount-anon", anonPass: true, mall: true, charBound: true };
/** ฉายาเจ้ามหานที (แพ็ก river_title_namebar · shared/riverTitles.ts): รางวัลพรีเมียมขั้น 45 · กดใช้ = ปลดฉายาหมวด Siam Pass ในหน้าความสำเร็จ + ใส่ให้เลย · ผูกตัวละคร ไม่มีราคา ไม่ดรอป ไม่อยู่ในร้าน */
ITEMS[RIVER_TITLE_ITEM] = { name: `ฉายา ${RIVER_TITLE.name}`, kind: "use", icon: "spass2-title-river", achTitle: RIVER_TITLE_ACH_ID, mall: true, charBound: true };
for (const n of NAMEPLATES) ITEMS[n.item] = { name: n.name, kind: "use", icon: `np-${n.kind}`, npToggle: true, mall: true, charBound: true };   // ทุกกรอบชื่อผูกตัวละคร (2026-11-05: ของถาวรร้านทอง mallWelcome คืนให้ทุกครั้งที่เข้าแมพ ถ้าขาย/เทรดได้ = ปั๊มของ)   // ฮาโลวีน (hw_*) ผูกตัวละคร   // กรอบชื่อ (ร้านทอง · ผู้ใช้สั่ง 2026-10-20)
ITEMS[RIVER_NAMEBAR_ITEM] = { ...ITEMS[RIVER_NAMEBAR_ITEM], icon: "spass2-namebar-river" };   // กรอบชื่อสายน้ำ (รางวัลพรีเมียมขั้น 35 Siam Pass ฤดู 2 · mallConfig NAMEPLATES kind river): ไอคอนรางวัลพาส ไม่ใช่ np-<kind>
// ของผูกตัวละครจากแพ็กเติมเงิน (ผู้ใช้สั่ง 2026-10-21): สำเนาของปกติ + charBound · รหัส <ของเดิม>_cb · รูปเดียวกับของปกติ
export const CHAR_BOUND_TEXT = "ของผูกตัวละคร: ขาย/ทิ้ง/เทรด/ฝากคลัง/ลงตลาดไม่ได้";
export const charBoundOf = (id: string): string | undefined => (ITEMS[`${id}_cb`]?.charBound ? `${id}_cb` : undefined);
for (const id of ["potion_red", "potion_sky", "potion_red_mid", "potion_sky_mid", "potion_red_big", "potion_sky_big", "exp_ticket_1h", "drop_ticket_1h"]) {
  const b = ITEMS[id];
  ITEMS[`${id}_cb`] = { ...b, name: `${b.name} (ผูกตัวละคร)`, charBound: true, mall: true, price: undefined };
}
// ผอบ/โกศยาแบบผูกตัวละคร (รางวัล Siam Pass ฤดู 2 · ไม่มีราคา ร้านยาไม่รับซื้อ · ปุ่มยา/บอทใช้แบบผูกก่อนเหมือนยาอื่น)
for (const id of ["potion_hp2000", "potion_sp2000", "potion_hp5000", "potion_sp5000"]) {
  const b = ITEMS[id];
  ITEMS[`${id}_cb`] = { ...b, name: `${b.name} (ผูกตัวละคร)`, charBound: true, mall: true, price: undefined, npcSell: undefined };
}
// บัตร 1 วันจากระบบชวนเพื่อน (shared/referral.ts · ผู้ใช้สั่ง 2026-11-03): ผูกตัวละคร · ใช้แล้วต่อเวลา 24 ชม. (นับเวลาออนไลน์เหมือนบัตรเดิม · ไม่ซ้อนตัวคูณ)
ITEMS.exp_ticket_1d_cb = { name: "บัตร x2 EXP 1 วัน (ผูกตัวละคร)", kind: "use", icon: "exp-x2-card", expTicket: true, ticketMs: 86_400_000, mall: true, charBound: true };
ITEMS.drop_ticket_1d_cb = { name: "บัตร x2 ดรอป 1 วัน (ผูกตัวละคร)", kind: "use", icon: "drop-x2-card", dropTicket: true, ticketMs: 86_400_000, mall: true, charBound: true };
// รางวัลรายวัน (ผู้ใช้สั่ง 2026-10-24 ปิดช่องโหว่ปั๊มตัวละครแล้วขายยันต์ให้ตัวหลัก): ยันต์กันลดระดับ/เสริมโชค/ม้วนคาถาธาตุแบบผูกตัวละคร · ใช้ที่หน้าตีบวกได้เหมือนของปกติ (ใช้แบบผูกก่อน)
for (const id of ["charm_luck", "charm_protect", ...["fire", "water", "wind", "earth", "light", "dark"].map((e) => `yantra_${e}`)]) {
  const b = ITEMS[id];
  ITEMS[`${id}_cb`] = { ...b, name: `${b.name} (ผูกตัวละคร)`, charBound: true, price: undefined };
}
ITEMS.pluk_stone = { name: "หินปลุกเสก", kind: "material", icon: "pluk-stone" };   // ปลุกเสกอุปกรณ์ (shared/plukConfig.ts) · หลอมจากหินแดง 10 ก้อนที่ช่างตีบวก
ITEMS.pha_yant = { name: "ผ้ายันต์", kind: "material", icon: "pha-yant" };   // ลงยันต์อาวุธ (shared/yantraConfig.ts) · ดรอปมอน/บอส · ภารกิจรายวัน · ดันเจี้ยน · ร้านช่างตีบวก
/** รางวัลล็อกอิน 30 วัน (ผู้ใช้สั่ง 2026-11-01): ของช่างตีบวกแบบผูกตัวละคร · ช่างตีบวกนับรวมกับของปกติและหักแบบผูกตัวละครก่อน (pooledCount / pooledSplit) */
export const CB_POOLED_ITEMS: readonly string[] = ["pluk_stone", "reroll_scroll", "reroll_line", "reroll_lock", "yan_unelem", "yan_uncard", RED_STONE, "yan_move_wht", "yan_move_grn", "yan_move_blu", "yan_move_pur", "yan_move_org", "yan_move_red"];
for (const id of CB_POOLED_ITEMS) {
  const b = ITEMS[id];
  ITEMS[`${id}_cb`] = { ...b, name: `${b.name} (ผูกตัวละคร)`, charBound: true, price: undefined };
}
const POOLED = new Set(CB_POOLED_ITEMS);
/** จำนวนที่ใช้ได้ = ของปกติ + แบบผูกตัวละคร (เฉพาะของใน CB_POOLED_ITEMS · ของอื่นนับตรงตัว) */
export const pooledCount = (id: string, count: (item: string) => number): number => count(id) + (POOLED.has(id) ? count(`${id}_cb`) : 0);
/** หัก n ชิ้น: แบบผูกตัวละครก่อนแล้วค่อยของปกติ · คืน [รหัส, จำนวน] ที่หักจริง (เฉพาะจำนวน > 0) */
export const pooledSplit = (id: string, n: number, count: (item: string) => number): [string, number][] => {
  const c = POOLED.has(id) ? Math.min(n, Math.max(0, count(`${id}_cb`))) : 0;
  return ([[`${id}_cb`, c], [id, n - c]] as [string, number][]).filter(([, k]) => k > 0);
};
{ const b = ITEMS.hw_potion; ITEMS.hw_potion_cb = { ...b, name: `${b.name} (ผูกตัวละคร)`, charBound: true, price: undefined }; }   // รางวัล Siam Pass (shared/siamPass.ts)
ITEMS.class_card = { name: "บัตรเปลี่ยนอาชีพ", kind: "use", icon: "gender-card", classCard: true, mall: true };   // รูปชั่วคราว (ใช้รูปบัตรเปลี่ยนเพศ)
for (const d of [1, 7, 30]) ITEMS[`vip_card_${d}d`] = { name: `บัตร VIP ${d} วัน`, kind: "use", icon: "exp-x2-card", vipDays: d, charBound: true, mall: true };   // รูปชั่วคราว (ผู้ใช้จะส่งรูป)
ITEMS.vip_card_3h = { name: "บัตร VIP 3 ชั่วโมง", kind: "use", icon: "exp-x2-card", vipDays: 3 / 24, charBound: true, mall: true };   // แจกทุกคนทางจดหมายช่วงเปิด OBT (ผู้ใช้สั่ง 2026-11-01) · vipDays เป็นเศษวันได้ (server คูณ ms)
for (const d of PETS) if (d.product) ITEMS[petCardItem(d.id)] = { name: `${d.name} (7 วัน)`, kind: "use", icon: `petcard-${d.sprite}`, petCard: d.id, mall: true };   // บัตรสัตว์เลี้ยง 7 วัน (ผู้ใช้สั่ง 2026-10-21) · รูปจากเฟรมแรกของสไปรต์สัตว์
for (const g of STARTER_GEAR) ITEMS[g.id] = { name: g.name, kind: "equip", bound: true, icon: g.id.replace(/_/g, "-") };   // ชุดมือใหม่ T0 · รูป t0-club/hat/shirt/shoes (ผู้ใช้ส่ง 2026-10-19 · tools/import_starter_icons.py)
for (const e of EQUIP_BASE_LIST) if (!ITEMS[e.id]) ITEMS[e.id] = { name: e.name, kind: "equip", eqIcon: e.icon, unobtainable: true };
for (const b of SPK_BASES) { const base = ITEMS[b]; if (base) ITEMS[spkId(b)] = { ...base, bound: true, packBound: true, unobtainable: true }; }   // อุปกรณ์ Siam Pack = สำเนาผูกตัวละครของชิ้นจริง (shared/siamPack.ts)

// ของขวัญจากร้านทอง (shared/mallGift.ts · เพื่อนส่งให้): ของที่ผู้รับได้ต้องผูกตัวละคร → ใช้ระบบ _cb เดิม (สำเนา + charBound)
// ของในร้านทองที่ยังไม่ผูกตัวละครและยังไม่มีแบบ _cb ได้สำเนาแบบ _cb ที่นี่ (ใช้งานเหมือนของปกติ: ตัวค้นหาใน mallConfig/server รับรหัส _cb ด้วย)
for (const p of MALL_PRODUCTS) for (const g of p.grant) {
  const b = ITEMS[g.item];
  if (b && !b.charBound && !ITEMS[`${g.item}_cb`]) ITEMS[`${g.item}_cb`] = { ...b, name: `${b.name} (ผูกตัวละคร)`, charBound: true, price: undefined };
}
/** รหัสไอเทมแบบผูกตัวละครของ id (ผูกอยู่แล้ว = ตัวเดิม · มีแบบ _cb = ตัวนั้น · ไม่มี = null) */
export const giftItemOf = (id: string): string | null => (ITEMS[id]?.charBound ? id : ITEMS[`${id}_cb`]?.charBound ? `${id}_cb` : null);
/** ของที่ได้จากการซื้อในร้านทอง (เจ้าของสั่ง 2026-11-05 "ของมอลทุกอย่างผูกตัวละคร ลงตลาดไม่ได้"): ให้แบบผูกตัวละครเสมอ (ระบบเดียวกับของขวัญ)
 *  ของในร้านทองทุกชิ้นมีแบบผูกแล้ว (ลูปด้านบน) · ไม่มี = ให้ตามเดิม (กันของหาย · tools/test_mall_bound.ts ตรวจว่าไม่มีกรณีนี้) */
/** ยกเว้น (ผู้ใช้สั่ง 2026-11-06 "ใบ exp x2 xdrop สามารถลงขายในตลาดได้"): บัตร x2 EXP / x2 ดรอปที่ซื้อในร้านทอง ให้แบบปกติ (ลงตลาด/เทรดได้) · ของขวัญจากเพื่อนยังผูกตัวละคร (giftItemOf) */
export const MALL_TRADABLE = (id: string): boolean => { const d = ITEMS[id]; return !!d && !d.charBound && !!(d.expTicket || d.dropTicket || d.expPassMs); };   // + บัตร x2 EXP รายวัน (ก่อนกดใช้ = ลงตลาด/เทรดได้เหมือนบัตรอื่น)
export const mallGrantItem = (id: string): string => (MALL_TRADABLE(id) ? id : giftItemOf(id) ?? id);

/** พร็อปไอคอนสำหรับ ItemSlot: ชุดใหม่ (eqIcon) ใช้ srcset 48/96/144 · ชุดเดิมใช้ -64.png · ไม่มีภาพ = ไม่ใส่ (ช่องแสดงชื่อแทน) */
export function slotIcon(def?: ItemDef): { iconUrl?: string; iconSrcset?: string; pixel?: boolean } {
  if (!def) return {};
  if (def.eqIcon) { const f = eqIconFiles(def.eqIcon); return { iconUrl: f.src, iconSrcset: f.srcset }; }
  return { iconUrl: def.icon ? `/sprites/items/${def.icon}-64.png` : undefined, pixel: def.pixel };
}
