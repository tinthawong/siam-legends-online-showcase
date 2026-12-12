// ท่าแดช: ตัวเลขใช้ร่วมกัน server ตัดสินปลายทาง/คูลดาวน์ client เล่นท่าตามเวลาเฟรม

import type { Element } from "./elementConfig";
import type { Cell } from "./pathfind";

export const DASH_COOLDOWN_MS = 1500;
export const DASH_TILES = 3; // ระยะพุ่งแนวตรง 96 px = 3 ช่อง (พุ่งเฉพาะเฟรม 2–6) · ทแยง 2 ช่อง ≈ 90 px (3 ช่อง = 136 px ไกลเกิน)
export const DASH_TILES_DIAG = 2;
export const DASH_CELL = 64; // เซลล์ในชีต 64×64
export const DASH_FEET = 22; // จากกึ่งกลางเซลล์ลงถึงเท้า (px)
export const DASH_COLOR_NONE = "#7fd8ff";
/** สีเงาตามธาตุที่อาวุธเคลือบ (ไม่มีธาตุ = DASH_COLOR_NONE) */
export const DASH_COLOR: Record<Element, string> = {
  fire: "#ff8a3d", water: "#58b6ff", wind: "#9cf0c4", earth: "#c9a25e", light: "#fff2a8", dark: "#9b6bff",
};

export type DashRow = "south" | "east" | "north" | "west";
export const DASH_ROWS: DashRow[] = ["south", "east", "north", "west"]; // ลำดับแถวในชีต
export const DASH_COLS = 9;

/** ระยะเวลาต่อเฟรม (ms) · พุ่งเฉพาะเฟรม move[0]..move[1] */
export const DASH_ANIM: Record<DashRow, { dur: number[]; move: [number, number] }> = {
  east: { dur: [80, 60, 50, 45, 45, 45, 60, 80], move: [2, 6] },
  west: { dur: [80, 60, 50, 45, 45, 45, 60, 80], move: [2, 6] },
  south: { dur: [80, 70, 50, 45, 45, 45, 50, 70, 80], move: [2, 6] },
  north: { dur: [80, 70, 50, 45, 45, 45, 50, 70, 80], move: [2, 6] },
};

const sum = (a: number[], from: number, to: number) => a.slice(from, to + 1).reduce((s, v) => s + v, 0);
export const dashTotalMs = (row: DashRow) => sum(DASH_ANIM[row].dur, 0, DASH_ANIM[row].dur.length - 1);
/** เวลาก่อนเริ่มพุ่ง / ช่วงที่พุ่ง (ms) */
export const dashLeadMs = (row: DashRow) => sum(DASH_ANIM[row].dur, 0, DASH_ANIM[row].move[0] - 1);
export const dashMoveMs = (row: DashRow) => sum(DASH_ANIM[row].dur, DASH_ANIM[row].move[0], DASH_ANIM[row].move[1]);

/** ทิศ (dx,dy ∈ −1..1) → แถวภาพ: ทแยงฝั่งตะวันออก/ตะวันตกใช้แถว east/west */
export function dashRowOf(dx: number, dy: number): DashRow {
  if (dx > 0) return "east";
  if (dx < 0) return "west";
  return dy < 0 ? "north" : "south";
}

/** ช่องปลายทางพุ่ง: เดินตามทิศทีละช่องหยุดก่อนช่องที่เดินไม่ได้/ทางออก/ตัดมุม (ตรง 3 ช่อง ทแยง 2 ช่อง) */
export function dashTarget(from: Cell, dx: number, dy: number, walkable: (x: number, y: number) => boolean, isExit: (x: number, y: number) => boolean): Cell {
  let x = from.x, y = from.y;
  for (let i = 0; i < (dx && dy ? DASH_TILES_DIAG : DASH_TILES); i++) {
    const nx = x + dx, ny = y + dy;
    if (!walkable(nx, ny) || isExit(nx, ny)) break;
    if (dx && dy && (!walkable(x + dx, y) || !walkable(x, y + dy))) break; // ห้ามตัดมุม (เหมือน A*)
    x = nx; y = ny;
  }
  return { x, y };
}
