// ค่าตั้งของระบบอาชีพ — แก้ที่นี่ที่เดียว · ไฟล์เล็ก ไม่ import ข้อมูลอาชีพ (main chunk ใช้ได้)
import { EQUIP_WEARABLE_ENABLED } from "./equipmentConfig";

/**
 * สวิตช์ฝั่ง server (และค่าคงที่ที่ build เข้า client): เปิด = เลือกอาชีพที่ครู + ชุดเริ่มต้น T1 + ร้านชุด T1 ที่ npc_weapon + ด่านสวมอาวุธตามอาชีพ
 * ปิด (ค่าเริ่มต้น) = เท่าเดิมทุกอย่าง (ไม่มีข้อความอาชีพ ไม่ส่ง cls ไม่เขียนคอลัมน์ class)
 * ฝั่ง client ต้องเปิดด้วย ?class=1 ด้วยจึงจะเห็นหน้าเลือกอาชีพ/ร้าน (ธรรมเนียมเดิม · client/src/ui/classFlag.ts)
 * ต้องรัน migration 0018 ก่อนเปิด และต้องเปิด EQUIP_WEARABLE_ENABLED ด้วย (ชุด T1 เป็นอุปกรณ์ฐาน — ปิดอันนั้นอยู่ ระบบอาชีพไม่ทำงาน)
 */
export const CLASS_SYSTEM_ENABLED = true;
/** ทำงานจริงเมื่อสวิตช์อาชีพเปิด "และ" อุปกรณ์ฐานสวมได้ */
export const CLASS_ACTIVE: boolean = CLASS_SYSTEM_ENABLED && EQUIP_WEARABLE_ENABLED;

export const CLASS_IDS = ["muay", "gun", "mage", "twinblade", "shaman"] as const;
export type ClassId = (typeof CLASS_IDS)[number];
export const isClassId = (v: unknown): v is ClassId => typeof v === "string" && (CLASS_IDS as readonly string[]).includes(v);
/** อาชีพที่ยังซ่อน: ผู้เล่นเลือกเองไม่ได้ (ไม่มีครู · ไม่อยู่ในบัตรเปลี่ยนอาชีพ) · GM เปลี่ยนตัวเองได้ด้วย /class */
export const HIDDEN_CLASS_IDS: readonly ClassId[] = [];   // หมอผีเปิดให้ผู้เล่นแล้ว (ผู้ใช้สั่ง 2026-10-29 · ครู npc_shaman ป่าชายเลน)
export const PICKABLE_CLASS_IDS: readonly ClassId[] = CLASS_IDS.filter((c) => !HIDDEN_CLASS_IDS.includes(c));
export const isPickableClass = (v: unknown): v is ClassId => isClassId(v) && !HIDDEN_CLASS_IDS.includes(v);
/** อาชีพที่ใช้อาวุธของอาชีพอื่น: หมอผีใช้อาวุธแบบเดียวกับฤๅษี (ผู้ใช้สั่ง 2026-10-28) */
export const WEAPON_CLASS_OF: Readonly<Partial<Record<ClassId, ClassId>>> = { shaman: "mage" };
/** อาชีพเวท (ตีปกติ/ATK ที่แสดงใช้ MATK) */
export const isMagicClass = (cls: string | null | undefined): boolean => cls === "mage" || cls === "shaman";

/** เลเวลต่ำสุดที่เลือกอาชีพได้ */
export const CLASS_MIN_LEVEL = 10;
/** จำกัดอัตราคำขอเลือกอาชีพ (ต่อผู้เล่น) และจำนวนผลที่จำไว้เทียบ reqId ซ้ำ */
export const CLASS_RATE = { max: 6, ms: 10_000 };
export const CLASS_MEMORY = 20;

/**
 * สร้างตัวละครหญิงใหม่ได้ไหม — ปิด (false): รอบแรกของสไปรต์รายอาชีพมีแต่ชาย · server ปฏิเสธการสร้างตัวหญิง (POST /api/character) และหน้าสร้างตัวละครซ่อนแถวเลือกเพศ
 * ตัวละครหญิงที่มีอยู่แล้วเล่นต่อได้ตามเดิมทุกอย่าง (ภาพเดิม) · เปิดกลับเมื่อมีสไปรต์หญิง
 */
export const CLASS_FEMALE_CREATE_ENABLED = true;
