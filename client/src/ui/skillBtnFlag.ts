// ปุ่มสกิลชุดใหม่ (วงสกิลมือถือ / แถบ 8 ช่องคอม / ปุ่มยา / Space โจมตี / Shift แดช) · เปิดเป็นค่าเริ่มต้น · ?skillbtn=0 = ปิด (กลับเป็นปุ่มเดิม)
export const skillBtnEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("skillbtn") !== "0"; } catch { return true; }
};
