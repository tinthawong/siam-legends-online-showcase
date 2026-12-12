// สวิตช์ "เควสละ 1 เลเวล" — แก้ที่นี่ที่เดียว · ไฟล์เล็ก ไม่ import ข้อมูล (client/server ใช้ค่าเดียวกัน)
/**
 * เปิด = ส่งเควสสำเร็จ แล้วเลเวลผู้เล่น <= minLevel + QUEST_LEVEL_REWARD_SLACK ของเควส → EXP รางวัล = expToNext(เลเวลปัจจุบัน) (ผ่าน gainExp เดิม ได้ +1 เลเวลพอดี)
 *        เลเวลผู้เล่น > minLevel + SLACK หรืออยู่เลเวลสูงสุด → ใช้ reward.exp เดิมของเควส · server เป็นผู้คำนวณ (ดู questExpReward ใน shared/quests.ts)
 * ปิด = ใช้ reward.exp เดิมทุกเควส
 */
/** ระบบเควสทั้งหมด (ผู้ใช้สั่ง 2026-10-11: เอาออกจากเกม) · false = ไม่มีเควส/NPC ไม่เสนอเควส/ซ่อนปุ่มและตัวติดตามเควส · ข้อมูลเดิมสำรองที่ docs/archive/quests-removed-20261011.json · เปิดกลับ = true (ข้อมูลใน shared/data/quests*.json ยังอยู่) */
export const QUEST_SYSTEM_ENABLED = true;
export const QUEST_LEVEL_REWARD_ENABLED = true;

/** เลเวลผู้เล่นเกิน minLevel ได้อีกกี่ขั้นถึงยังได้รางวัล +1 เลเวล (ปรับที่นี่ที่เดียว) · 0 = ต้องไม่เกิน minLevel */
export const QUEST_LEVEL_REWARD_SLACK = 2;
