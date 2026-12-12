// ตรรกะล้วนของระยะยิง + เส้นสายตา (ไม่แตะ Phaser/server) — ใช้ร่วม server (ตัดสิน) และเทสต์ · client ใช้แค่ basicAttackRange (ภาพกระสุน)
// ข้อมูลระยะอยู่ shared/data/classes.json (attackRange ต่ออาชีพ) ไม่ฮาร์ดโค้ด · ระยะรายสกิลอยู่ shared/rangedSkill.ts
import DATA from "./data/classes.json";
import { PLAYER_RANGE, cheb } from "./constants";
import { RANGED_MAX_RANGE } from "./rangedConfig";
import { findPath, type Cell } from "./pathfind";
import type { GameMap } from "./map";

const CLASSES = DATA.classes as unknown as Record<string, { attackRange?: unknown }>;

/** ระยะโจมตีธรรมดาของอาชีพ (ช่อง) · ไม่มีอาชีพ/ไม่รู้จัก/ค่าใน JSON ใช้ไม่ได้ = PLAYER_RANGE (เท่าเดิม) */
export function basicAttackRange(cls: string | null | undefined): number {
  const v = cls ? CLASSES[cls]?.attackRange : undefined;
  return typeof v === "number" && Number.isInteger(v) && v >= PLAYER_RANGE ? Math.min(v, RANGED_MAX_RANGE) : PLAYER_RANGE;
}

export type Walkable = (x: number, y: number) => boolean;

/**
 * เส้นสายตาจากช่อง a ไปช่อง b: เดินตามเส้นตรงทีละช่อง (Bresenham จากกึ่งกลางช่อง) ช่อง "ระหว่างทาง" ต้องเดินได้ทั้งหมด (ไม่นับช่องต้นทาง/ปลายทาง)
 * ข้อมูลทึบจริงของแมพไม่มีแยก (มีแต่ isWalkable = น้ำ/ป่า/ฐานของ/ช่องปิดตาย รวมกัน) จึงถือว่า "ช่องเดินไม่ได้ทุกชนิดกั้นเส้นยิง"
 * ก้าวทแยงที่ช่องข้างทั้งสองเป็นของทึบ (ช่องแคบเฉียง) กั้นด้วย
 */
export function hasLineOfSight(walkable: Walkable, ax: number, ay: number, bx: number, by: number): boolean {
  const dx = Math.abs(bx - ax), dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx - dy, x = ax, y = ay;
  while (x !== bx || y !== by) {
    const e2 = 2 * err;
    let stepX = false, stepY = false;
    if (e2 > -dy) { err -= dy; stepX = true; }
    if (e2 < dx) { err += dx; stepY = true; }
    if (stepX && stepY && !walkable(x + sx, y) && !walkable(x, y + sy)) return false;   // ลอดช่องแคบเฉียงระหว่างของทึบสองก้อน
    if (stepX) x += sx;
    if (stepY) y += sy;
    if ((x !== bx || y !== by) && !walkable(x, y)) return false;
  }
  return true;
}

/**
 * ยิง/ตีเป้าได้ไหมจากช่อง a ไปช่อง b ด้วยระยะ range:
 * ห่างเกิน range = ไม่ได้ · ติดกัน (≤ PLAYER_RANGE) = ได้เสมอ (เท่ากติกาประชิดเดิม ไม่ตรวจสายตา) · ไกลกว่านั้นต้องมีเส้นสายตา
 */
export function canShoot(walkable: Walkable, ax: number, ay: number, bx: number, by: number, range: number): boolean {
  const d = cheb(ax, ay, bx, by);
  if (d > range) return false;
  if (d <= PLAYER_RANGE) return true;
  return hasLineOfSight(walkable, ax, ay, bx, by);
}

/** เดินไปช่องแรกที่ยิงเป้าได้ (อยู่ในระยะ + เห็นเป้า) — ไม่เดินชิดกว่าที่จำเป็น · ไปไม่ได้ = null */
export function pathToShoot(m: GameMap, sx: number, sy: number, tx: number, ty: number, range: number): Cell[] | null {
  const w: Walkable = (x, y) => m.isWalkable(x, y);
  return findPath(m, sx, sy, (x, y) => canShoot(w, x, y, tx, ty, range), (x, y) => Math.max(0, cheb(x, y, tx, ty) - range));
}
