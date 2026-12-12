// สะพานเล็ก ๆ ระหว่างหน้ากิลด์ (guildWindow.ts · อยู่ใน chat.ts) กับสถานะเกม (main.ts): ส่งข้อความทางซ็อกเก็ตเกม (หักเบี้ยสร้าง/บริจาค) + อ่านเบี้ย/เลเวล
// main.ts ตั้งค่าตอนสร้างเกม · ยังไม่ตั้ง = ปุ่มที่ต้องใช้เกมจะแจ้ง "ยังไม่พร้อม" (ไม่พัง)
import type { ClientMsg } from "../../../shared/protocol";
export const guildBridge: { sendGame?: (m: ClientMsg) => void; money?: () => number; gold?: () => number; level?: () => number; openChat?: () => void } = {};
