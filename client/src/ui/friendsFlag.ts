// ?friends : เปิดเป็นค่าเริ่มต้น (รอบ 2) · ปิดด้วย ?friends=0 เพื่อกู้เร็ว · ฝั่ง server คุมแยกด้วย *_ENABLED ใน shared/
// ตรรกะล้วนและเล็ก: main.ts/chat.ts เรียกได้โดยไม่ลาก UI เพื่อนเข้า main chunk (ตัว UI โหลดด้วย dynamic import)
export const friendsEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("friends") !== "0"; } catch { return true; }
};
