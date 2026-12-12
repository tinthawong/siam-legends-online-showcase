// ?status : เปิดเป็นค่าเริ่มต้น (รอบ 2) · ปิดด้วย ?status=0 เพื่อกู้เร็ว · ฝั่ง server คุมแยกด้วย *_ENABLED ใน shared/
// ไฟล์เล็ก: main.ts เรียกได้โดยไม่ลากโค้ดแสดงสถานะ (statusFx.ts / statusHud.ts / ตารางสกิล) เข้า main chunk — ตัวจริงโหลดด้วย dynamic import
export const statusEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("status") !== "0"; } catch { return true; }
};
