// หน้าต่างสกิลบนมือถือแบบใหม่ (รายการสกิลเป็นแถว + แผงรายละเอียดหดตามจอ) = ค่าเริ่มต้น · ?skillwin2=0 = กลับเลย์เอาต์เดิม (ไม่ใส่คลาส sk-v2)
export const skillWin2Enabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("skillwin2") !== "0"; } catch { return true; }
};
