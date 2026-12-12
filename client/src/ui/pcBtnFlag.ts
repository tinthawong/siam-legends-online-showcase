// ?pcbtn : เปิดเป็นค่าเริ่มต้น · ปิดด้วย ?pcbtn=0 = แถบเมนูขวาบนบน PC กลับเป็นแบบปัจจุบัน (7 ช่อง ต่ำสุด 0.65 → ปุ่มเล็กลงที่จอ < ~1900)
// ใช้เฉพาะจอที่ตัวชี้ละเอียด (pointer: fine) — มือถือ/แท็บเล็ต (pointer: coarse) ไม่เปลี่ยน
export const pcBtnEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("pcbtn") !== "0"; } catch { return true; }
};
