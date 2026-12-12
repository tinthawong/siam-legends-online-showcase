// ป๊อปอัพชี้ทาง 2 อัน (#lvup "เลเวลอัพ! แตะเพื่ออัพสเตตัส" และ #quest-guide "แตะเพื่อเดินไป…") = ซ่อนเป็นค่าเริ่มต้น (ผู้ใช้สั่ง: รก)
// ?hints=1 = แสดงกลับเหมือนเดิม · ซ่อนด้วย CSS เท่านั้น ตรรกะ/ลูกศรนำทางในฉาก/การเปิดหน้าต่างค่าพลังไม่เปลี่ยน
export const hintsHidden = (search: string): boolean => {
  try { return new URLSearchParams(search).get("hints") !== "1"; } catch { return true; }
};
