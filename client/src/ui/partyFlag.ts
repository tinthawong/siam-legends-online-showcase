// ?party : เปิดเป็นค่าเริ่มต้น (รอบ 2) · ปิดด้วย ?party=0 เพื่อกู้เร็ว · ฝั่ง server คุมแยกด้วย *_ENABLED ใน shared/
// ตรรกะล้วนและเล็ก: chat.ts/main.ts เรียกได้โดยไม่ลาก UI ปาตี้เข้า main chunk (ตัว UI โหลดด้วย dynamic import)
export const partyEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("party") !== "0"; } catch { return true; }
};
