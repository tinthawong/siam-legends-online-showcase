// สัตว์ขี่ (ผู้ใช้สั่ง 2026-11-01 · แพ็ก mount_ui + riders_sit_all): เพิ่มความเร็วเดินอย่างเดียว · ไม่มีเลเวล/EXP/ทักษะ/ค่าพลังอื่น · ตั้งชื่อไม่ได้
// ตอนนี้มีตัวเดียว "ควายศึก" · ใครมี = server/src/mountOwners.ts (ตอนนี้ GM · ภายหลัง Top 5 ยอดเติมเงิน)
// ชุดอาน 10 สี เปลี่ยนแค่หน้าตา: สีแรก (ลงรักปิดทอง) ได้พร้อมควาย · อีก 9 สีขายในร้านทอง SADDLE_PRICE ทอง ซื้อได้เฉพาะคนที่มีควาย
// ขึ้น/ลง: ปุ่มในหน้าต่าง หรือคีย์ R (คนมีสัตว์ขี่) · ขึ้นขี่ระหว่างต่อสู้ไม่ได้ · ตีมอน/ผู้เล่น = ลงจากหลังเอง (ผู้ขี่ไม่มีท่าโจมตีตอนนั่ง)
export const MOUNT_ENABLED = true;

export const MOUNT_ID = "buffalo";
export const MOUNT_NAME = "ควายศึก";
/** ขี่แล้วเดินเร็วขึ้นกี่ % (ผู้ใช้สั่ง 2026-11-01 · เดิม 30 "เดินเร็วไป ปรับเหลือ 20%") */
export const MOUNT_SPEED_PCT = 20;
/** ช่องในคอกที่เกมยังไม่มี: แสดงล็อก "เร็ว ๆ นี้" (แพ็กสั่งห้ามสร้างสัตว์ขี่ใหม่เอง) */
export const LOCKED_MOUNTS: readonly string[] = ["ม้าเทศ", "จระเข้ยักษ์", "ครุฑน้อย"];   // ช้างศึก → ช้างเผือกน้อย (ELEPHANT_ID)

export const SADDLE_KEYS = ["lacquer", "naga", "moon", "fire", "water", "wind", "earth", "light", "dark", "enh"] as const;
export type SaddleKey = (typeof SADDLE_KEYS)[number];
export const SADDLE_FREE: SaddleKey = "lacquer";
export const SADDLE_PRICE = 100;
export const SADDLE_NAMES: Readonly<Record<SaddleKey, string>> = {
  lacquer: "ลงรักปิดทอง", naga: "นาคราชมรกต", moon: "จันทราเงิน", fire: "ธาตุไฟ", water: "ธาตุน้ำ",
  wind: "ธาตุลม", earth: "ธาตุดิน", light: "ธาตุแสง", dark: "ธาตุมืด", enh: "ทองคำขาว",
};
export const isSaddleKey = (v: unknown): v is SaddleKey => typeof v === "string" && (SADDLE_KEYS as readonly string[]).includes(v);
/** ไอเทมชุดอานในกระเป๋า (แท็บมอล · ได้จากร้านทอง) · สีฟรีไม่มีไอเทม */
export const saddleItem = (k: SaddleKey): string => `saddle_${k}`;
export const saddleOfItem = (item: string): SaddleKey | null => { const k = item.startsWith("saddle_") ? item.slice(7) : ""; return isSaddleKey(k) && k !== SADDLE_FREE ? k : null; };
export const saddleProduct = (k: SaddleKey): string => `saddle_${k}`;
export const saddleSource = (k: SaddleKey): string => (k === SADDLE_FREE ? "ได้พร้อมควายศึก" : `ร้านทอง ${SADDLE_PRICE} ทอง`);

/** ไก่ชนยักษ์ (ผู้ใช้สั่ง 2026-11-01 · แพ็ก ไก่ชนยักษ์ pack): สัตว์ขี่เช่า · เร็วขึ้น 15% · ไม่มีชุดอานหลายสี
 *  ได้จาก: ร้านทอง เช่า 7 วัน 300 ทอง · แจกครั้งเดียว 7 วันให้คนที่ยอดเติมสะสมช่วง CBT ตั้งแต่ยอดที่กำหนด (ส่งจดหมายหลัง deploy) · ได้เป็นตั๋ว ROOSTER_RENT_ITEM กดใช้ = ต่ออายุ 7 วัน (ต่อตัวละคร) */
export const ROOSTER_ID = "rooster";
export const ROOSTER_NAME = "ไก่ชนยักษ์";
export const ROOSTER_SPEED_PCT = 15;
export const ROOSTER_RENT_ITEM = "rooster_7d";
export const ROOSTER_RENT_DAYS = 7;
export const ROOSTER_RENT_PRICE = 300;
/** เต่ายักษ์ศึก (ผู้ใช้สั่ง 2026-11-01 · แพ็ก turtle_mount): สัตว์ขี่ถาวร · ได้จาก Siam Pass พรีเมียมขั้น 1 (QuestLog.turtle)
 *  เดินช้ากว่าควาย/ไก่ตามแพ็กแนะนำ (ปรับได้ที่นี่) · ผ้าอานสีเดียว ไม่มีชุดอาน */
export const TURTLE_ID = "turtle";
export const TURTLE_NAME = "เต่ายักษ์ศึก";
export const TURTLE_SPEED_PCT = 10;
/** ช้างเผือกน้อย (ผู้ใช้สั่ง 2026-11-02 · แพ็ก elephant_mount): ถาวร · เร็วขึ้น 10% · ได้จากแจกฟรีทางจดหมาย (ELEPH_GIFT_* ด้านล่าง · 2026-11-04) · GM ทดสอบได้ (QuestLog.elephant)
 *  ชีต 104×104 9 คอลัมน์ + ชั้นหัวช้างทับผู้ขี่ (S/SE/E/SW/W) · วางผู้ขี่แบบไก่ */
export const ELEPHANT_ID = "elephant";
export const ELEPHANT_NAME = "ช้างเผือกน้อย";
export const ELEPHANT_SPEED_PCT = 10;
export const ELEPHANT_SOURCE = "แจกฟรี ส่งเข้ากล่องจดหมาย";
/** แจกช้างเผือกน้อยฟรี (ผู้ใช้สั่ง 2026-11-04 · ประกาศ eleph): ทุกตัวละครที่ล็อกอินตั้งแต่ ELEPH_GIFT_FROM ได้ ELEPH_GIFT_ITEM ×1 ทางจดหมาย (ไม่หมดอายุ)
 *  ตัวละครละครั้ง: ธง QuestLog.elephGift + แถว mall_log (req = ELEPH_GIFT_PRODUCT:<uid#created_at> · PK กันส่งซ้ำแม้ธงยังไม่บันทึก) · มีช้างอยู่แล้ว = ไม่ส่ง
 *  ของผูกตัวละคร (charBound) เทรด/ขาย/ทิ้ง/ฝากคลังไม่ได้ · กดใช้ = QuestLog.elephant (server/src/MapRoom.ts useElephPass) */
export const ELEPH_GIFT_ENABLED = true;
export const ELEPH_GIFT_FROM = Date.UTC(2026, 10, 3, 17);   // 4 พ.ย. 2569 00:00 เวลาไทย
export const ELEPH_GIFT_ITEM = "eleph_pass";
export const ELEPH_GIFT_PRODUCT = "eleph_gift";
export const ELEPH_GIFT_TTL_MS = 100 * 365 * 86_400_000;   // ไม่มีวันหมดเขต (จดหมายแสดง "เก็บไว้จนกว่าจะรับ")
export const ELEPH_GIFT_MAIL = { title: "แจกฟรี: ช้างเผือกน้อย", from: "ทีมงาน Siam Legends", body: "ของขวัญจากทีมงาน: ช้างเผือกน้อย สัตว์ขี่ถาวร 1 ตัว\nกดรับของแนบ แล้วกดใช้ \"บัตรช้างเผือกน้อย (ถาวร)\" ในกระเป๋า จะได้ช้างเผือกน้อยถาวร (ความเร็วเดิน +10%) กด R หรือปุ่มสัตว์ขี่เพื่อขี่\nของผูกตัวละคร เทรด/ขายไม่ได้" } as const;
/** ลิงศึก (ผู้ใช้สั่ง 2026-11-02 · แพ็ก monkey_mount): ถาวร · เร็วขึ้น 10% เท่าช้าง · ยังไม่มีทางได้ (GM ทดสอบได้ · QuestLog.monkey) · ชีต 108×108 + ชั้นหัวลิง */
export const MONKEY_ID = "monkey";
export const MONKEY_NAME = "ลิงศึก";
export const MONKEY_SPEED_PCT = 10;
export const MONKEY_SOURCE = "โปรเติมลอยกระทง ขั้น 7";
/** ปลาอานนท์ (แพ็ก anon_mount 2026-12-03): ถาวร · เร็วขึ้น 20% (speedBonusPct ในแพ็ก) · ได้จาก Siam Pass ฤดูกาล 2 พรีเมียมขั้น 1 (ไอเทม ANON_ITEM กดใช้ = QuestLog.anon)
 *  ชีต sprites/mount/anon/ (เซลล์ต้นฉบับ 176 วาดย่อ 0.65 แบบเรียบ) · วางผู้ขี่แบบลิง/ไก่ ไม่มีชั้นหัวทับ · มีเงาวงรีของตัวเอง ปลาลอยเหนือพื้นเล็กน้อย */
export const ANON_ID = "anon";
export const ANON_NAME = "ปลาอานนท์";
export const ANON_SPEED_PCT = 20;
export const ANON_ITEM = "mount_anon";
export const ANON_SOURCE = "Siam Pass ฤดูกาล 2 พรีเมียม ขั้น 1";
export const ANON_SKIN = "anon";
/** ปลาลอยเหนือพื้นกี่พิกเซลโลก (เงาวงรีอยู่ที่พื้น) · ครึ่งความกว้างเงาตามทิศ (ด้านข้างยาวกว่า) · ใช้ทั้งในเกม (client/src/mountRig.ts) และหน้าต่างสัตว์ขี่/ลองใส่ */
export const ANON_LIFT = 4;
export const ANON_SHADOW_RX: Readonly<Record<string, number>> = { S: 20, SE: 27, E: 32, NE: 27, N: 20 };
export type MountId = typeof MOUNT_ID | typeof ROOSTER_ID | typeof TURTLE_ID | typeof ELEPHANT_ID | typeof MONKEY_ID | typeof ANON_ID;
export const isMountId = (v: unknown): v is MountId => v === MOUNT_ID || v === ROOSTER_ID || v === TURTLE_ID || v === ELEPHANT_ID || v === MONKEY_ID || v === ANON_ID;
export const mountSpeedPct = (id: MountId): number => (id === ROOSTER_ID ? ROOSTER_SPEED_PCT : id === TURTLE_ID ? TURTLE_SPEED_PCT : id === ELEPHANT_ID ? ELEPHANT_SPEED_PCT : id === MONKEY_ID ? MONKEY_SPEED_PCT : id === ANON_ID ? ANON_SPEED_PCT : MOUNT_SPEED_PCT);
export const mountNameOf = (id: MountId): string => (id === ROOSTER_ID ? ROOSTER_NAME : id === TURTLE_ID ? TURTLE_NAME : id === ELEPHANT_ID ? ELEPHANT_NAME : id === MONKEY_ID ? MONKEY_NAME : id === ANON_ID ? ANON_NAME : MOUNT_NAME);
/** ช่อง mount/skin ที่ส่งให้ผู้เล่นอื่น: ขี่ไก่ = "rooster" · ขี่เต่า = "turtle" · ขี่ควาย = ชุดอาน */
export const ROOSTER_SKIN = "rooster";
export const TURTLE_SKIN = "turtle";
export const ELEPHANT_SKIN = "elephant";
export const MONKEY_SKIN = "monkey";

/** ms ต่อช่องตอนขี่ (ตัวที่ขี่อยู่ · ไม่ขี่ = null/false) */
export const mountMoveMs = (ms: number, riding: MountId | boolean | null | undefined): number => {
  if (!riding) return ms;
  const pct = riding === true ? MOUNT_SPEED_PCT : mountSpeedPct(riding);
  return Math.max(1, Math.round(ms / (1 + pct / 100)));
};

/** สถานะสัตว์ขี่ของตัวเอง (server → client: ข้อความ mount_state) */
export interface MountState {
  owned: boolean;          // มีควายศึก
  riding: boolean;         // กำลังขี่
  skin: SaddleKey;         // ชุดอานที่ใส่อยู่
  saddles: SaddleKey[];    // ชุดอานที่มี
  speedPct: number;
  /** สัตว์ขี่ทุกตัว (ไก่ = เช่า มีวันหมดอายุ ms) · sel = ตัวที่เลือกไว้ (R ขี่ตัวนี้) */
  mounts?: { id: MountId; name: string; owned: boolean; until?: number; speedPct: number }[];
  sel?: MountId;
}
