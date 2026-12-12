// ตำแหน่งปุ่มควบคุมล่างขวาตามแบบ hud_closed.html (1600×720): จุดกึ่งกลาง (x,y) + เส้นผ่านศูนย์กลางเป็น "หน่วยแบบ" แล้วแปลงเป็น px จากมุมขวาล่างของจอ
// ใช้โดย skillButtons.layout เมื่อ body.hud2 · ปุ่มโจมตีวางด้วย CSS (hud2.css) ไม่ผ่านที่นี่
import type { Placed } from "../skillLayout";

export const HUD2_W = 1600, HUD2_H = 720, HUD2_MIN_U = 0.38;
export const hud2Unit = (vw: number, vh: number): number => Math.max(HUD2_MIN_U, Math.min(vw / HUD2_W, vh / HUD2_H));

/** [x กึ่งกลาง, y กึ่งกลาง, เส้นผ่านศูนย์กลาง] ในพิกัดแบบ */
const SLOT: ReadonlyArray<readonly [number, number, number]> = [
  [1368, 646, 80],   // สกิล 1 (ซ้ายล่างของปุ่มตี)
  [1384, 552, 80],   // สกิล 2
  [1456, 478, 80],   // สกิล 3
  [1556, 486, 64],   // ช่องที่ 4 (ตำแหน่งปุ่มบัฟในแบบ)
];
const POTION: readonly [number, number, number] = [1292, 662, 54];   // ยาเลือด (แดง)
const MANA: readonly [number, number, number] = [1228, 662, 54];     // ยา SP (ฟ้า)
const AUTO: readonly [number, number, number] = [1294, 598, 64];
const DASH: readonly [number, number, number] = [1164, 616, 56];    // ไม่มีในแบบ: วางซ้ายของ AUTO
const PAGER: readonly [number, number, number] = [1380, 410, 44];   // ไม่มีในแบบ: เหนือสกิล 2

/** วางปุ่มทั้งหมดจากมุมขวาล่าง (แบบ = จอ 1600×720 · หน่วย u px ต่อหน่วยแบบ) */
export function hud2Plan(vw: number, vh: number, slots: number, hasPager: boolean): Placed[] {
  const u = hud2Unit(vw, vh);
  const at = (id: string, p: readonly [number, number, number]): Placed => ({ id, cx: vw - (HUD2_W - p[0]) * u, cy: vh - (HUD2_H - p[1]) * u, size: p[2] * u, moved: false, shrunk: false, failed: false });
  const out: Placed[] = [];
  for (let i = 0; i < Math.min(slots, SLOT.length); i++) out.push(at(`s${i}`, SLOT[i]));
  out.push(at("potion", POTION), at("mana", MANA), at("auto", AUTO), at("dash", DASH));
  if (hasPager) out.push(at("pager", PAGER));
  return out;
}
