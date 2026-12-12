// ?skillmenu : เปิดเป็นค่าเริ่มต้น · ปิดด้วย ?skillmenu=0 = แถบเมนูขวาบนกลับเป็นเดิม (สกิลอยู่ใน "เพิ่มเติม" ไม่มีป้ายแต้มสกิล)
export const skillMenuEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("skillmenu") !== "0"; } catch { return true; }
};

/** จำนวนที่ขึ้นเป็นป้าย "+N" บนปุ่มสกิล: แต้มที่เหลือ (points.left ของข้อความ `skills`) · ปิดสวิตช์/ค่าไม่ถูกต้อง = 0 (ไม่ขึ้นป้าย) */
export const skillBadgePoints = (enabled: boolean, left: unknown): number => (enabled && typeof left === "number" && left > 0 ? Math.floor(left) : 0);
