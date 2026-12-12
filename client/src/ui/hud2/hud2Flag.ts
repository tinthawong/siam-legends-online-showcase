// HUD มือถือแบบใหม่ตามแบบที่ผู้ใช้ส่งมา (hud_closed.html / hud_menu_open.html · 1600×720)
// เปิดเอง: จอสัมผัส (pointer: coarse) + แนวนอนตอนเปิดเกม · ?hud2=1 บังคับเปิด · ?hud2=0 ปิด (กลับ HUD กะทัดรัดเดิม) · แนวตั้งยังใช้ HUD เดิม
// เปิดแล้ว: ไม่ใช้ compactHud/coinBar เดิม (ตัวจัดตำแหน่งแบบปรับอัตโนมัติ) · ใช้ตำแหน่งยึดมุมตามแบบ + หน่วย --u (1 หน่วยแบบ = --u px)
let cached: boolean | null = null;
export const hud2Enabled = (search: string = location.search): boolean => {
  if (cached !== null) return cached;
  let v = false;
  try {
    const q = new URLSearchParams(search).get("hud2");
    if (q === "1") v = true;
    else if (q === "0") v = false;
    else v = false;   // ปิดเป็นค่าเริ่มต้นชั่วคราว (เกมมือถือแครช กำลังไล่สาเหตุ) · ?hud2=1 เปิดเอง
  } catch { v = false; }
  cached = v;
  return v;
};
