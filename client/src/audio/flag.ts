// ?sound : เปิดเป็นค่าเริ่มต้น (รอบ 2) · ปิดด้วย ?sound=0 เพื่อกู้เร็ว · ฝั่ง server คุมแยกด้วย *_ENABLED ใน shared/
export const soundEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("sound") !== "0"; } catch { return true; }
};
