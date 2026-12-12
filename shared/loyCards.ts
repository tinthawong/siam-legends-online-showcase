// การ์ดลอยกระทง 20 ใบ 5 ระดับ (pack-20261117 05_loy_krathong_event · event_data.json cards) · ใส่ช่องการ์ดกาชา · ผูกตัวละคร
// ภาพเต็มมีชื่อ/ดาววาดทับป้ายแล้ว (ตาม plates) · ไอคอนกระเป๋า card-<slug>
export type LoyCardTier = 1 | 2 | 3 | 4 | 5;
export interface LoyCard { id: string; name: string; t: LoyCardTier; st: string; src: string }
export const LOY_CARDS: readonly LoyCard[] = [
  { id: "c01_kid", name: "เด็กน้อยถือกระทง", t: 1, st: "EXP ที่ได้ +3%", src: "สุ่มจากกระทง (รางวัลธรรมดา)" },
  { id: "c02_vendor", name: "แม่ค้ากระทง", t: 1, st: "เบี้ยที่ได้ +5%", src: "สุ่มจากกระทง (รางวัลธรรมดา)" },
  { id: "c03_boatman", name: "ลุงพายเรือส่งกระทง", t: 1, st: "ความเร็วเดิน +3%", src: "สุ่มจากกระทง (รางวัลธรรมดา)" },
  { id: "c04_ranat", name: "นักระนาดคืนเพ็ญ", t: 1, st: "ฟื้น SP +5%", src: "สุ่มจากกระทง (รางวัลธรรมดา)" },
  { id: "c05_lantern_girl", name: "หนูน้อยโคมลอย", t: 1, st: "ดรอป +2%", src: "สุ่มจากกระทง (รางวัลธรรมดา)" },
  { id: "c06_grandma_leaf", name: "ยายพับใบตอง", t: 1, st: "HP สูงสุด +3%", src: "สุ่มจากกระทง (รางวัลธรรมดา)" },
  { id: "c07_dancer", name: "นางรำฟ้อนเล็บ", t: 2, st: "ATK/MATK +4% · หลบ +3%", src: "สุ่มจากกระทง (รางวัลหายาก)" },
  { id: "c08_fish", name: "ปลาตะเพียนทอง", t: 2, st: "เบี้ยที่ได้ +8% · ดรอป +3%", src: "สุ่มจากกระทง (รางวัลหายาก)" },
  { id: "c09_turtle", name: "เต่าทองแห่งสายน้ำ", t: 2, st: "DEF/MDEF +6% · HP สูงสุด +4%", src: "สุ่มจากกระทง (รางวัลหายาก)" },
  { id: "c10_firefly", name: "ภูตหิ่งห้อย", t: 2, st: "SP สูงสุด +6% · ลดคูลดาวน์ 2%", src: "สุ่มจากกระทง (รางวัลหายาก)" },
  { id: "c11_lantern_maker", name: "ช่างประดิษฐ์โคม", t: 2, st: "ATK/MATK +3% · คริ +3%", src: "สุ่มจากกระทง (รางวัลหายาก)" },
  { id: "c12_giantess", name: "นางยักษ์นพมาศ", t: 3, st: "ATK/MATK +7% · HP สูงสุด +5%", src: "ร้านแลก 150 เหรียญ" },
  { id: "c13_bua_thip", name: "ยายบัวทิพย์", t: 3, st: "EXP ที่ได้ +8% · ฟื้น HP/SP +10%", src: "ร้านแลก 150 เหรียญ" },
  { id: "c14_kinnari", name: "กินรีคืนเพ็ญ", t: 3, st: "ATK/MATK +6% · ความเร็วตี +5%", src: "ร้านแลก 150 เหรียญ" },
  { id: "c15_phra_ruang", name: "พระร่วงเจ้า", t: 3, st: "ATK +8% · ดาเมจกับบอส +5%", src: "รางวัลสะสม 20,000 แต้ม" },
  { id: "c16_noppamas", name: "นางนพมาศ", t: 4, st: "ATK/MATK +11% · ลดคูลดาวน์ 4% · HP สูงสุด +5%", src: "โปรเติม ขั้น 3" },
  { id: "c17_naga", name: "นาคราชวาสุกรี", t: 4, st: "ATK/MATK +10% · ต้านธาตุน้ำ 15% · ดาเมจกับบอส +8%", src: "โปรเติม ขั้น 4" },
  { id: "c18_hamsa", name: "หงส์ทองคืนเพ็ญ", t: 4, st: "ATK/MATK +10% · คริ +6% · ความเร็วเดิน +5%", src: "โปรเติม ขั้น 5" },
  { id: "c19_khongkha", name: "พระแม่คงคา", t: 5, st: "ATK/MATK +15% · HP สูงสุด +10% · ฮีลที่ได้รับ +10%", src: "โปรเติม ขั้น 6" },
  { id: "c20_moon_god", name: "พระจันทร์ทรงม้า", t: 5, st: "ATK/MATK +16% · คริ +7% · ดาเมจกับบอส +12%", src: "โปรเติม ขั้น 7" },
];
export const LOY_CARD_TIER_NAME = ["", "ธรรมดา", "หายาก", "ล้ำค่า", "ตำนาน", "เทพ"] as const;
export const LOY_CARD_TIER_COLOR = ["", "#c9ccd6", "#5ab0ff", "#c58bff", "#ff9a3a", "#ff5a4a"] as const;
export const loyCard = (id: unknown): LoyCard | undefined => LOY_CARDS.find((c) => c.id === id);
export const loyCardsOfTier = (t: number): LoyCard[] => LOY_CARDS.filter((c) => c.t === t);
/** รหัสไอเทมการ์ดปกติ (การ์ดกาชา card_g_<id>) · ของที่ให้จากกิจกรรม = แบบผูกตัวละคร (loyCardItem) */
export const loyCardBaseItem = (id: string): string => `card_g_loy_${id}`;
export const loyCardItem = (id: string): string => `${loyCardBaseItem(id)}_cb`;
/** ภาพเต็ม (มีชื่อ/ดาวแล้ว) */
export const loyCardArt = (id: string): string => `/ui/loy/cards/${id}.webp`;
