// ค่าคงที่ระบบสกิล (ขั้น B1) — แก้ที่นี่ที่เดียว · ไฟล์เล็ก ไม่ import ข้อมูลสกิล (main chunk ใช้ได้)

/**
 * สวิตช์ฝั่ง server: เปิดระบบเรียน/รีเซ็ตสกิลใหม่ · ปิด (ค่าเริ่มต้น) = server ไม่ส่ง `skills` ไม่แตะตาราง character_skills
 * หน้าต่างสกิลจึงแสดง "กำลังจะเปิดเร็ว ๆ นี้" เหมือนเดิม · เปิดเฉพาะตอนทดสอบเครื่องตัวเอง (ต้องรัน migration 0017 ก่อน) วิธีดู docs/launch-runbook.md
 */
export const SKILL_LEARN_ENABLED = true;
/** true = เรียนสกิลที่ implemented:false ได้เมื่อสวิตช์เปิด (ไว้ทดสอบการเรียน/บันทึกก่อนที่ B2 ทำให้ออกฤทธิ์) · B2 เสร็จแล้วตั้ง false */
export const SKILL_LEARN_UNIMPLEMENTED = true;

/** แต้มสกิล: ได้ PER_LEVEL แต้มต่อเลเวล เริ่มที่เลเวล FROM_LEVEL (เลเวลนั้นได้ครั้งแรก) · แต้มรวมที่เลเวล L = max(0, L − FROM + 1) × PER */
export const SKILL_POINTS_FROM_LEVEL = 10;
export const SKILL_POINTS_PER_LEVEL = 1;
/** แต้มสกิลรวมที่ได้ตั้งแต่ต้นจนถึงเลเวล level (client กับ server ใช้สูตรเดียวกัน) */
export const skillPointsTotal = (level: number, bonus = 0): number =>   // bonus = แต้มถาวรนอกสูตรเลเวล (จุติครั้งที่ 4 +20 · shared/rebirthConfig.ts)
  Math.max(0, Math.floor(level) - SKILL_POINTS_FROM_LEVEL + 1) * SKILL_POINTS_PER_LEVEL + Math.max(0, Math.floor(bonus));

/** ราคารีเซ็ตสกิล (เบี้ย) ราคาเดียวทุกเลเวล (ผู้ใช้สั่ง 2026-10-17: 100,000 เท่ากับรีเซ็ตค่าพลัง · เดิมเลเวล² × 500) · ที่เดียวของราคา: server คิดจริงจาก skillResetCost, client ใช้แสดงเท่านั้น (ราคาที่แสดงมาจาก resetCost ในข้อความ skills) */
export const SKILL_RESET_COST = 100_000;
/** ครั้งแรกฟรี ครั้งต่อไป SKILL_RESET_COST (ผู้ใช้สั่ง 2026-10-23) · used = จำนวนครั้งที่เคยรีเซ็ต */
export const skillResetCost = (_level: number, used = 0): number => (used > 0 ? SKILL_RESET_COST : 0);
/** รีเซ็ตได้เมื่อไม่ถูกตี/ไม่ได้ตีมานานกี่ ms */
export const SKILL_RESET_SAFE_MS = 10_000;

/** จำกัดอัตราคำขอเรียน/รีเซ็ต: ไม่เกิน max ครั้งต่อ ms ต่อผู้เล่น · จำรหัสคำขอ (reqId) ล่าสุดกี่รายการ */
export const SKILL_RATE = { max: 5, ms: 10_000 } as const;
export const SKILL_MEMORY = 20;

/** ขั้น (แท็บ) ของหน้าต่างสกิล */
export const SKILL_TIERS = [{ tier: 1, reqLevel: 1 }, { tier: 2, reqLevel: 60 }, { tier: 3, reqLevel: 100 }] as const;

/**
 * สวิตช์: true = ผู้เล่นที่มีอาชีพแล้ว (cls ไม่ว่าง) ใช้สกิลเริ่มต้น (หมัดรัว / หมัดทอง) ไม่ได้ · server ปฏิเสธเอง ปุ่ม/แถบสกิลไม่แสดง
 * false = กลับเป็นเดิมทุกอย่าง (ทุกคนใช้ได้) · ไม่แตะแต้มสกิล/ตาราง character_skills (สกิลเริ่มต้นไม่เสียแต้ม ไม่เก็บใน D1)
 */
export const STARTER_SKILLS_REMOVED_ON_CLASS = true;
/** cls: undefined = ระบบอาชีพปิด (client) · null = ยังไม่มีอาชีพ → ใช้ได้ · มีอาชีพ → ใช้ไม่ได้ (เมื่อสวิตช์เปิด) */
export const starterSkillsUsable = (cls: string | null | undefined): boolean => !(STARTER_SKILLS_REMOVED_ON_CLASS && typeof cls === "string" && cls !== "");
