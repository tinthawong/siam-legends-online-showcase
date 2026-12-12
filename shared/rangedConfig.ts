// ค่าตั้งของระบบยิงไกล (สายปืน/ฤๅษี) — แก้ที่นี่ที่เดียว · ไฟล์เล็ก ไม่ import ข้อมูลอาชีพ/สกิล
import { CLASS_ACTIVE } from "./classConfig";

/**
 * สวิตช์ฝั่ง server: เปิด = อาชีพที่มี `attackRange` > 1 ใน shared/data/classes.json (gun, mage) ตีจากระยะไกลได้ มีเส้นสายตา
 * ปิด (ค่าเริ่มต้น) = เท่าเดิมทุกอย่าง ทุกการโจมตีใช้ระยะติดตัว PLAYER_RANGE (1 ช่อง) · ฝั่ง client ต้องเปิด ?ranged=1 ด้วยจึงเห็นกระสุน
 * ต้องเปิดระบบอาชีพ (CLASS_SYSTEM_ENABLED + EQUIP_WEARABLE_ENABLED) ด้วย — ระยะยิงผูกกับอาชีพ ผู้เล่นที่ไม่มีอาชีพใช้ระยะเดิมเสมอ
 */
export const RANGED_ENABLED = true;
/** ทำงานจริงเมื่อสวิตช์ยิงไกลเปิด "และ" ระบบอาชีพทำงาน */
export const RANGED_ACTIVE: boolean = RANGED_ENABLED && CLASS_ACTIVE;

/** ความเร็วกระสุน/ลำแสงบนจอ (พิกเซล/วินาที · ภาพเท่านั้น — server ไม่รอภาพ) */
export const PROJECTILE_PX_PER_SEC = 600;
/** ระยะยิงที่ตั้งได้สูงสุด (ช่อง) — ค่าใน classes.json เกินนี้ถูกตัด กันพิมพ์ผิดจนยิงทั้งแมพ */
export const RANGED_MAX_RANGE = 12;
