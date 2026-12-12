// สวิตช์ "ขายของมอนแทนดรอปเบี้ย" — แก้ที่นี่ที่เดียว · ไฟล์เล็ก ไม่ import ข้อมูล (client/server ใช้ค่าเดียวกัน)
/**
 * เปิด = มอนตายไม่ให้เบี้ยโดยตรงอีก · ดรอปวัตถุดิบประจำมอน (drops.json) ที่อัตรา LOOT_DROP_CHANCE · ขายให้ NPC ร้าน (npc_weapon / npc_potion) ได้เป็นเบี้ย
 *   ราคาขายต่อชิ้น = เบี้ยเฉลี่ยต่อตัวของมอนตัวนั้น (monsters.json) ÷ LOOT_DROP_CHANCE → รายได้เฉลี่ยต่อการฆ่า 1 ตัวเท่าเดิม (shared/lootSell.ts)
 * ปิด = เท่าเดิมทุกอย่าง (มอนให้เบี้ยสุ่มตรง ๆ · ไม่รับคำสั่งขาย)
 * ไม่ต้องมี migration (ใช้ characters.money / inventory เดิม) · ไม่เกี่ยวกับ MONSTER_REGEN_ENABLED / MONSTER_TUNING_ENABLED
 */
export const LOOT_SELL_ENABLED = true;   // เปิดแล้ว (ผู้ใช้สั่ง): มอนไม่ให้เบี้ยตรง ๆ · ขายของที่ดรอปให้แม่ค้ายา (npc_potion) เป็นเบี้ย

/**
 * มอนตายแล้วให้เบี้ยสุ่มตรง ๆ (moneyMin–moneyMax ใน monsters.json) หรือไม่ · ผู้ใช้สั่งปิด (จะทำระบบขายของที่ได้จากมอนเพื่อรับเบี้ยภายหลัง)
 * false = ฆ่ามอนไม่ได้เบี้ย (EXP/ดรอปเหมือนเดิม) · true = ให้เบี้ยเหมือนเดิม · ไม่แตะข้อมูลมอน/DB · LOOT_SELL_ENABLED เปิด = ไม่ให้เบี้ยตรง ๆ อยู่แล้ว
 */
export const MONSTER_MONEY_ENABLED = true;   // ผู้ใช้สั่ง 2026-10-21 "เพิ่มเงินดรอปตามมอน ไล่เลเวลไป": เปิดคู่กับขายของดรอป · ตามตาราง monsters.json (moneyMin–moneyMax)
/** ตัวคูณเบี้ยที่ได้ตรงจากมอน (ผู้ใช้สั่ง 2026-10-21 "ลดเงินเบี้ยที่ได้จากมอน 2 เท่า") · ราคาขายของดรอปให้แม่ค้าไม่เปลี่ยน */
export const MONSTER_MONEY_MULT = 0.5;
/** ช่วงเบี้ยที่มอนให้หลังคูณ (ใช้ทั้ง server และสมุดมอน) */
/** เบี้ยต่อตัวช่วง Lv.150 ขึ้นไปโตช้าลง (ผู้ใช้สั่ง 2026-11-01 "ทำให้เบี้ยมีค่า"): ×1 ที่ Lv.150 → ×0.5 ที่ Lv.245 · ใช้ทั้งเบี้ยจากมอนและราคาขายของประจำมอน */
export const HIGH_LV_MONEY_FROM = 150, HIGH_LV_MONEY_TO = 245, HIGH_LV_MONEY_MIN = 0.5;
export const highLvMoneyMult = (level: number): number => (level <= HIGH_LV_MONEY_FROM ? 1 : 1 - (1 - HIGH_LV_MONEY_MIN) * Math.min(1, (level - HIGH_LV_MONEY_FROM) / (HIGH_LV_MONEY_TO - HIGH_LV_MONEY_FROM)));
/** ตีวงฆ่าหลายตัวพร้อมกัน (ภายใน AOE_MONEY_WINDOW_MS): ตัวที่ k ได้เบี้ย ×min(1, AOE_MONEY_K/k) · ฆ่า 5 ตัวพร้อมกันได้รวมราว 3 ตัว · EXP เต็มเหมือนเดิม (2026-11-01) */
export const AOE_MONEY_WINDOW_MS = 400, AOE_MONEY_K = 1.5;
export const aoeMoneyMult = (k: number): number => Math.min(1, AOE_MONEY_K / Math.max(1, k));
export const mobMoneyRange = (min: number, max: number, level = 1): [number, number] => { const f = MONSTER_MONEY_MULT * highLvMoneyMult(level); return [Math.floor(min * f), Math.floor(max * f)]; };

/** โอกาสดรอปวัตถุดิบประจำมอน (0–1) เมื่อเปิดสวิตช์ · ตอนนี้ 0.5 (ผู้ใช้สั่ง 2026-10-16 · เดิม 1) ทุกมอนทุกแมพ · ราคาขายเพิ่มชดเชยอัตโนมัติ (÷ โอกาส) รายได้เฉลี่ยต่อการฆ่าเท่าเดิม */
export const LOOT_DROP_CHANCE = 0.5;

/** NPC ที่รับซื้อของจากมอน (ผู้ใช้กำหนด: แม่ค้ายาเท่านั้น) — ร้านอื่น (พ่อค้าอาวุธ ฯลฯ) ไม่รับซื้อ */
export const BUYER_NPC_IDS: readonly string[] = ["npc_potion"];
