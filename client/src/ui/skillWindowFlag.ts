// หน้าต่างสกิลใหม่ = ค่าเริ่มต้น (ผู้ใช้สั่ง) · ?skillui=0 = ทางถอย: ปุ่ม "สกิล" ขึ้น "เร็ว ๆ นี้" เหมือนเดิม ไม่สร้างหน้าต่าง ไม่โหลดโค้ด/CSS/ภาพของหน้าต่างเลย
// ไม่ใส่ / =2 / ค่าอื่น = เปิด (ตรรกะล้วน มีเทสต์ tools/test_skill_window.ts · แบบเดียวกับ worldMapEnabled)
// ไฟล์นี้เล็กและไม่ import CSS/ภาพ: main.ts เรียกได้โดยไม่ลากหน้าต่างเข้ามา (ตัวหน้าต่างโหลดแบบ dynamic import หลังเช็ก flag)
export const skillUiEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("skillui") !== "0"; } catch { return true; }
};

/** เปลือกว่างของหน้าต่าง (ซ่อนอยู่) — สร้างก่อน bindHud เพื่อให้เข้า panelIds (toggle/Esc) · เนื้อหา/CSS มาจาก skillWindow.ts ทีหลัง */
export function createSkillPanelShell(): HTMLElement {
  let el = document.getElementById("skill-panel");
  if (el) return el;
  el = document.createElement("section");
  el.id = "skill-panel"; el.className = "window panel-pop frame-lacquer"; el.hidden = true; el.setAttribute("aria-label", "สกิล");
  (document.getElementById("hud") ?? document.body).appendChild(el);
  return el;
}
