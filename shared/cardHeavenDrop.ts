// โอกาสดรอปการ์ดมอนในแมพแดนสวรรค์ (ผู้ใช้สั่ง 2026-12-03 "มอนในแมพสวรรค์ 25,000 ตัวได้ 1 ใบ · บอสลดสัดส่วนตามด้วย")
//   มอนธรรมดา 0.01% → 0.004% · บอสแมพ 0.05% → 0.02% (×0.4 ทั้งคู่) · แมพอื่นเท่าเดิม (CARD_DROP ใน shared/cardConfig.ts)
//   ใช้ทั้ง server (MapRoom.killMob) และหน้าสมุดการ์ด/หน้ากาชาการ์ด
export const CARD_HEAVEN_MAPS: ReadonlySet<string> = new Set(["lotus-landing", "sakura-garden", "bamboo-lion", "golden-lotus-marsh", "golden-tree", "flame-barge", "asura-crystal", "violet-storm", "wind-gate", "frost-isle", "golden-falls"]);
/** ชื่อแมพภาษาไทยของแมพสวรรค์ (การ์ดเก็บชื่อแมพไทยใน cards.json) */
export const CARD_HEAVEN_MAP_NAMES: ReadonlySet<string> = new Set(["ลานบัวทิพย์", "สวนซากุระทิพย์", "ป่าไผ่สิงห์หิน", "บึงบัวมังกรทอง", "ต้นไม้ทองคำ", "ลานเพลิงเรือทอง", "ผลึกอสุรา", "พายุฟ้าม่วง", "ซากประตูลม", "เกาะน้ำแข็งทิพย์", "ภูผาน้ำตกทอง"]);
export const CARD_HEAVEN_MULT = 0.4;
/** โอกาส (สัดส่วน 0–1) ของการ์ดมอนเมื่อฆ่าในแมพนี้ */
export const cardDropAt = (base: number, mapId: string): number => (CARD_HEAVEN_MAPS.has(mapId) ? base * CARD_HEAVEN_MULT : base);
/** โอกาสตามชื่อแมพภาษาไทยของการ์ด (หน้าสมุดการ์ด) */
export const cardDropAtMapName = (base: number, mapName: string): number => (CARD_HEAVEN_MAP_NAMES.has(mapName) ? base * CARD_HEAVEN_MULT : base);
