// สีผม/ตาของสไปรต์อาชีพ: รหัส variant = "<hair>_<eyes>" ("" = ภาพต้นฉบับ) · แผ่นภาพทุกแบบ (แผ่นหลักของอาชีพ + แผ่นท่าสกิล skill-poses) ต้องทำ variant เดียวกัน ไม่งั้นตอนใช้สกิลผมกลับเป็นสีเดิม
import { eyeRampOf, hairRampOf, type Look } from "../../../shared/appearance";
import { recolorCellData } from "../recolor";

/** รหัสสีผม/ตาของ look ที่ต้องทำแผ่นใหม่ ("" = ผมดำ+ตาเทา = ภาพต้นฉบับ ไม่ต้องทำ) */
export const variantOf = (look: Look | null | undefined): string => (look && (hairRampOf(look.hair) || eyeRampOf(look.eyes)) ? `${look.hair}_${look.eyes}` : "");
export const lookOfVariant = (variant: string, gender: "male" | "female" = "male"): Look => { const [hair, eyes] = variant.split("_"); return { gender, hair, eyes } as Look; };

/** ทำแผ่นใหม่จากแผ่นต้นฉบับ: ทุกช่อง cell×cell หาผม/ตาใหม่ (รูปทรงหัวต่างกันตามท่า) · ช่องว่างข้าม */
export function recolorSheetCanvas(src: CanvasImageSource & { width: number; height: number }, cell: number, look: Look, torsoGuard = false): HTMLCanvasElement {
  const cv = document.createElement("canvas"); cv.width = src.width; cv.height = src.height;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0);
  const cols = Math.floor(src.width / cell), rows = Math.floor(src.height / cell);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const d = ctx.getImageData(c * cell, r * cell, cell, cell);
    let any = false;
    for (let i = 3; i < d.data.length; i += 4) if (d.data[i]) { any = true; break; }
    if (!any) continue;
    recolorCellData(d, look, torsoGuard);
    ctx.putImageData(d, c * cell, r * cell);
  }
  return cv;
}
