// ?classpick : หน้าเลือกสายอาชีพที่เด้งเองตอนถึงเลเวล 10 = เปิดเป็นค่าเริ่มต้น (รอบ 2) · ?classpick=0 = ปิด กลับไปคุยครูแล้วเลือกในกล่องเดิม
// ตรรกะล้วนและเล็ก ไม่ import CSS/ภาพ: main.ts เรียกได้โดยไม่ลากหน้านี้เข้า main chunk (ตัวหน้าโหลดด้วย dynamic import เฉพาะตอนเข้าเงื่อนไข)
export const classPickEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("classpick") !== "0"; } catch { return true; }
};

/** เด้งเมื่อ: ระบบอาชีพเปิด (server ส่ง cls เป็น null = ยังไม่มีอาชีพ · ไม่ส่ง = ระบบปิด) + เลเวลถึง + ยังไม่เคยเด้งในเซสชันนี้ */
export const shouldOfferClassPick = (s: { level: number; cls?: string | null }, minLevel: number, alreadyShown: boolean): boolean =>
  !alreadyShown && s.cls === null && s.level >= minLevel;
