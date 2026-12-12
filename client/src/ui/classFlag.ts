// ?class : เปิดเป็นค่าเริ่มต้น (รอบ 2) · ปิดด้วย ?class=0 เพื่อกู้เร็ว · ฝั่ง server คุมแยกด้วย *_ENABLED ใน shared/
// ตรรกะล้วนและเล็ก: main.ts เรียกได้โดยไม่ลากหน้าเลือกอาชีพ/ร้านชุดมือใหม่เข้า main chunk (ตัว UI โหลดด้วย dynamic import ./classUi)
export const classEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("class") !== "0"; } catch { return true; }
};
