// ?rotatehint : เปิดเป็นค่าเริ่มต้น · ปิดทั้ง popup แนวตั้งและป้ายเต็มจอด้วย ?rotatehint=0 · ตัวโค้ดจริงอยู่ rotateHint.ts (dynamic import เฉพาะมือถือ)
export const rotateHintEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("rotatehint") !== "0"; } catch { return true; }
};
