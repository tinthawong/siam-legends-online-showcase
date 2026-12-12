// ต้นแบบ "เฟรมบัฟเฟอร์เท่าความละเอียดจอจริง" (ตัวเลือก ง) — เปิดด้วย ?hidpi=1 เท่านั้น ห้ามเปิดเป็นค่าเริ่มต้น
// ปัญหาเดิม: scale RESIZE ทำแคนวาสขนาด = ขนาด CSS ไม่สนใจ devicePixelRatio → ที่ DPR > 1 เบราว์เซอร์ขยายแคนวาสทั้งใบ (สไปรท์เป็นก้อน ข้อความแตก)
// ต้นแบบ: โหมด NONE ขนาดเกม = ขนาดจอ × DPR (พิกเซลอุปกรณ์) + zoom = 1/DPR ให้แคนวาสแสดงเท่าขนาด CSS เดิม · ซูมกล้อง × DPR
// ข้อจำกัดที่รู้ (ต้นแบบ ยังไม่แก้): วัตถุในแคนวาสที่ตั้งขนาด "คงที่บนจอ" ด้วย 1/ซูม (ดาเมจธาตุ, เครื่องหมายเควสเหนือหัว NPC, ลูกศรนำทาง, ก้อน +EXP, ชิปสถานะ) จะเล็กลง DPR เท่า — ต้องคูณ DPR_K เป็นรายจุด
import Phaser from "phaser";
export const DPR = window.devicePixelRatio || 1;
export const HIDPI = new URLSearchParams(location.search).get("hidpi") === "1" && DPR > 1.01;
/** ตัวคูณซูมกล้อง/ขนาดเกม: ปกติ 1 (ซูมวัดเป็นพิกเซล CSS) · hidpi = DPR (ซูมวัดเป็นพิกเซลอุปกรณ์) */
export const DPR_K = HIDPI ? DPR : 1;

export function hidpiScale(): Phaser.Types.Core.ScaleConfig {
  if (!HIDPI) return { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight };
  return { mode: Phaser.Scale.NONE, width: Math.round(window.innerWidth * DPR), height: Math.round(window.innerHeight * DPR), zoom: 1 / DPR };
}

/** เปลี่ยนขนาดหน้าต่าง (โหมด hidpi เท่านั้น: โหมด RESIZE ปรับเอง) */
export function bindHidpiResize(game: Phaser.Game) {
  if (!HIDPI) return;
  const fit = () => game.scale.resize(Math.round(window.innerWidth * DPR), Math.round(window.innerHeight * DPR));
  window.addEventListener("resize", fit);
}
