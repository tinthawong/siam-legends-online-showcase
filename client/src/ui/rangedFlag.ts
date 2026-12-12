// ?ranged : เปิดเป็นค่าเริ่มต้น (รอบ 2) · ปิดด้วย ?ranged=0 เพื่อกู้เร็ว · ฝั่ง server คุมแยกด้วย *_ENABLED ใน shared/
// ตรรกะล้วนและเล็ก: main.ts เรียกได้โดยไม่ลากโค้ดกระสุนเข้า main chunk (ตัวภาพโหลดด้วย dynamic import ./ranged/rangedFx)
export const rangedEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("ranged") !== "0"; } catch { return true; }
};
