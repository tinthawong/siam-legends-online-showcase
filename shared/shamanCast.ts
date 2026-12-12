// ไฟล์เล็ก (ไม่ import โมดูลเอฟเฟกต์) — ใช้ได้ทั้ง main chunk ของ client และ server
/** เวลาท่าสกิลหมอผี (ms จริง) ที่ตัวละครยังทำท่าอยู่: server ไม่ตีปกติแทรก (nextAttackAt) · client ไม่ยิงลูกไฟตีปกติช่วงนี้ (fxCastUntil)
 *  ผู้ใช้แจ้ง 2026-10-29 "ใช้สกิลแล้วโจมตีปกติอีก" · คำสาปทุกข์ทรมาน = ช่วงร่าย (ดวงตาค้างต่อเอง ตัวละครทำอย่างอื่นได้) */
export const SHAMAN_CAST_MS: Readonly<Record<string, number>> = { shaman_v1_a1: 3160, shaman_v1_a2: 1700, shaman_v1_b1: 3400, shaman_v2_a1: 2260, shaman_v2_a2: 2860, shaman_v2_a3: 1200, shaman_v2_b1: 3400, shaman_v3_a1: 3600, shaman_v3_a2: 5000, shaman_v3_a3: 5600, shaman_v3_b1: 3000 };
