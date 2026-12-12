// ?hudbar : เปิดเป็นค่าเริ่มต้น (รอบ 2) · ปิดด้วย ?hudbar=0 เพื่อกู้เร็ว · ฝั่ง server คุมแยกด้วย *_ENABLED ใน shared/
export const hudBarEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("hudbar") !== "0"; } catch { return true; }
};
