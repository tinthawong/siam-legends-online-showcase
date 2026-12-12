// แผนที่โลกใหม่เป็นค่าเริ่มต้น · ?worldmap=0 = กลับไปใช้แผนที่แบบเดิม (ทางถอย) · ค่าอื่น/ไม่ใส่ = ใช้แบบใหม่ (ตรรกะล้วน มีเทสต์ tools/test_worldmap_flag.ts)
export const worldMapEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("worldmap") !== "0"; } catch { return true; }
};
