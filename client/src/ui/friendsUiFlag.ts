// ?friendsui : หน้าตาใหม่ของหน้าต่างเพื่อน/ปาตี้ (ตามดีไซน์ friends-ui) เปิดเป็นค่าเริ่มต้น · ปิดด้วย ?friendsui=0 เพื่อกลับหน้าตาเดิม
// ตรรกะล้วนและเล็ก: chat.ts เรียกแล้วส่งเป็น fx ให้โมดูลเพื่อน/ปาตี้ (ตัว UI โหลดด้วย dynamic import จึงไม่ import ไฟล์นี้เอง)
export const friendsUiEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("friendsui") !== "0"; } catch { return true; }
};
