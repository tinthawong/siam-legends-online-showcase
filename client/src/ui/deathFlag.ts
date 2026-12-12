// ?deathui : หน้าต่างเลือก "กลับเมือง / คืนชีพ" เปิดเป็นค่าเริ่มต้น · ปิดด้วย ?deathui=0 (เหลือปุ่ม "กลับเมือง" ปุ่มเดียวแบบเดิม) · ฝั่ง server คุมแยกด้วย DEATH_REVIVE_ENABLED ใน shared/deathConfig.ts
export const deathUiEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("deathui") !== "0"; } catch { return true; }
};
