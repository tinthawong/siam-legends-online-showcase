// ?tooltip : เปิดเป็นค่าเริ่มต้น (รอบ 2) · ปิดด้วย ?tooltip=0 เพื่อกู้เร็ว · ฝั่ง server คุมแยกด้วย *_ENABLED ใน shared/
export const tooltipEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("tooltip") !== "0"; } catch { return true; }
};
