// ข้อความที่ยังอยู่ในแคนวาส Phaser (ตัวเลขดาเมจ ข้อความลอย +EXP ป้ายเอฟเฟกต์) ให้คมที่สุดเท่าที่แคนวาสทำได้
// • resolution = min(4, ceil(ซูมกล้อง × devicePixelRatio)) — วาดเท็กซ์เจอร์ข้อความละเอียดพอสำหรับซูมปัจจุบัน
// • ตัวกรอง LINEAR เฉพาะเท็กซ์เจอร์ข้อความ (เกมตั้ง pixelArt = NEAREST ทั้งหมด ซึ่งทำให้ตัวหนังสือที่ย่อ/ขยายเป็นขั้นบันได) · สไปรท์/ฉากยัง NEAREST เหมือนเดิม
// • padding บน 6 / ล่าง 4 กันวรรณยุกต์/สระไทยถูกตัด (typography.json)
// ข้อจำกัด: เฟรมบัฟเฟอร์ของแคนวาสเป็นขนาด CSS (เกมไม่จัดการ DPR) จึงที่ DPR > 1 เบราว์เซอร์ยังขยายแคนวาสทั้งใบ — ป้ายชื่อจึงย้ายเป็น DOM (worldLabels.ts) และต้นแบบ ?hidpi=1 แก้ที่เฟรมบัฟเฟอร์
import Phaser from "phaser";

export const TEXT_PAD = { top: 6, bottom: 4 };

export const textRes = (scene: Phaser.Scene): number => Math.min(4, Math.ceil((scene.cameras.main.zoom || 1) * (window.devicePixelRatio || 1)));

export function crisp<T extends Phaser.GameObjects.Text>(t: T, scene: Phaser.Scene): T {
  t.setPadding({ top: TEXT_PAD.top, bottom: TEXT_PAD.bottom });
  t.setResolution(textRes(scene));
  t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return t;
}
