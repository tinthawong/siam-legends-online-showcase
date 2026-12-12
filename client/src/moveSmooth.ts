// ปรับตำแหน่งตัวเองกับเส้นทางใหม่จาก server แบบไม่ถอยหลัง (ฝั่งหน้าจอเท่านั้น ไม่เปลี่ยนกติกา/ความเร็ว)
// ปัญหาที่แก้: server นับตำแหน่งเป็นช่องและตามหลังภาพที่วาดได้ ~0–100 ms (tick) เมื่อได้ move ใหม่ ก้าวแรกของ path อาจอยู่หลังตัวที่วาด
// → ตัวถอยกลับ/โดนวาร์ปเมื่อห่างเกิน 1.5 ช่อง · วิธีใหม่: ฉายตำแหน่งที่วาดลงบนเส้นทางใหม่ (from → path) ตัดก้าวที่อยู่ข้างหลังจุดฉายทิ้งทั้งหมด
// ออกนอกเส้นไม่เกิน SOFT_TILES ไล่เข้าเส้นอย่างนุ่มใน BLEND_MS (เล็งจุดข้างหน้าบนเส้น) ห่างเกิน SNAP_TILES จึงวาร์ป
import { TILE } from "../../shared/constants";
import type { Cell } from "../../shared/pathfind";

/** ค่าเกณฑ์ปรับได้ที่เดียว */
export const MOVE_TUNE = {
  /** ห่างจากเส้นทางเกินนี้ (ช่อง) = วาร์ปไปตำแหน่ง server */
  SNAP_TILES: 3,
  /** ห่างจากเส้นไม่เกินนี้ (ช่อง) = ไล่เข้าเส้นอย่างนุ่ม (เกินนี้แต่ไม่ถึง SNAP ก็ไล่เข้าเช่นกัน ด้วยเส้นตรงไปจุดข้างหน้า) */
  SOFT_TILES: 2,
  /** ไล่เข้าเส้นภายในกี่ ms (เล็งจุดที่อยู่ข้างหน้าบนเส้น = ความเร็ว × เวลานี้) */
  BLEND_MS: 180,
  /** ห่างเส้นไม่เกินนี้ (px) ถือว่าอยู่บนเส้น ไม่ต้องไล่ */
  ON_LINE_PX: 1.5,
  /** ตามหลังตำแหน่ง server (เน็ตช้า/ข้อความมาช้า) = เดินเร็วขึ้นกี่เท่าจนทัน (แทนกระโดด/วาร์ป) */
  CATCHUP_MUL: 1.35,
};

export interface Pt { x: number; y: number }
export type ReconcileCause = "on-path" | "off-path" | "snap" | "stop-finish" | "stop" | "stop-ahead";
export interface Reconcile {
  cause: ReconcileCause;
  snap: boolean;
  /** ระยะห่างจากเส้นทาง (px) */
  lateral: number;
  /** ภาพล้ำหน้า `from` ตามแนวเส้นทางกี่ px (ระยะโค้งจาก from ถึงจุดฉาย) */
  lead: number;
  /** ก้าวที่เหลือ (ตัดข้างหลังจุดฉายแล้ว) */
  path: Cell[];
  /** จุดเล็งชั่วคราว (px) ก่อนเข้าก้าวแรกของ path · null = ไม่มี */
  wp: Pt | null;
  /** ระยะ (px) ที่ตามหลัง server → เดินเร็วขึ้น CATCHUP_MUL จนกินระยะนี้หมด (0 = ไม่ต้องเร่ง) */
  behind: number;
}

const center = (n: number) => n * TILE + TILE / 2;

/**
 * c = ตำแหน่งที่วาด (px) · from = ช่องที่ server นับว่าอยู่ · cells = path จาก server (ก้าวแรก = ก้าวที่กำลังเดิน)
 * finish = (ใช้ตอน server สั่งหยุด cells ว่าง) ช่องที่ตัวกำลังเดินไปอยู่ ถ้าตัวอยู่ระหว่างทางไปช่องนั้นแล้ว ให้เดินให้จบก้าวแทนถอยกลับ
 * speed = px ต่อ ms ของตัวนี้ (TILE / moveMs)
 */
export function reconcile(c: Pt, from: Cell, cells: Cell[], speed: number, finish: Cell | null = null, heading: Pt | null = null): Reconcile {
  const r = reconcile0(c, from, cells, speed, finish, heading);
  if (r.snap || !cells.length) return r;
  // ตามหลัง from (ข้อความเดินมาช้ากว่าที่ server เดินไปแล้ว): ระยะจากตัวถึง from ตามแนวก้าวแรก = ระยะที่ต้องเร่งตามให้ทัน
  const P0 = { x: center(from.x), y: center(from.y) }, N = { x: center(cells[0].x), y: center(cells[0].y) };
  const ax = N.x - P0.x, ay = N.y - P0.y, len = Math.hypot(ax, ay);
  const back = len ? -((c.x - P0.x) * ax + (c.y - P0.y) * ay) / len : 0;
  return { ...r, behind: back > TILE * 0.25 ? back : 0 };
}

function reconcile0(c: Pt, from: Cell, cells: Cell[], speed: number, finish: Cell | null, heading: Pt | null): Reconcile {
  const P0 = { x: center(from.x), y: center(from.y) };
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  if (!cells.length) {
    // server สั่งหยุด: ถ้าตัวอยู่ระหว่าง from → finish (เลย from ไปแล้วและยังไม่ถึง finish) เดินให้จบก้าวนั้น ไม่ถอยกลับ
    if (finish) {
      const F = { x: center(finish.x), y: center(finish.y) };
      const ax = F.x - P0.x, ay = F.y - P0.y, len2 = ax * ax + ay * ay;
      const t = len2 ? ((c.x - P0.x) * ax + (c.y - P0.y) * ay) / len2 : 0;
      const off = len2 ? Math.abs((c.x - P0.x) * ay - (c.y - P0.y) * ax) / Math.sqrt(len2) : dist(c, P0);
      if (t > 0 && t < 1 && off <= TILE * MOVE_TUNE.SOFT_TILES) return { cause: "stop-finish", snap: false, lateral: off, lead: Math.sqrt(len2) * t, path: [finish], wp: null, behind: 0 };
    }
    const lateral = dist(c, P0);
    // เน็ตแกว่ง: ข้อความหยุดมาช้า ตัวเดินเลย from ไปแล้วตามทิศที่เดินอยู่ = หยุดในช่องที่ยืนอยู่ ไม่ถูกดึงถอยหลัง (ห่างไม่เกิน SOFT_TILES)
    if (heading && lateral > TILE * 0.5 && lateral <= TILE * MOVE_TUNE.SOFT_TILES && (c.x - P0.x) * heading.x + (c.y - P0.y) * heading.y > 0) {
      const here = { x: Math.floor(c.x / TILE), y: Math.floor(c.y / TILE) };
      return { cause: "stop-ahead", snap: false, lateral, lead: lateral, path: [here], wp: null, behind: 0 };
    }
    return { cause: "stop", snap: lateral > TILE * MOVE_TUNE.SNAP_TILES, lateral, lead: 0, path: [from], wp: null, behind: 0 };
  }
  const pts: Pt[] = [P0, ...cells.map((n) => ({ x: center(n.x), y: center(n.y) }))];
  // จุดฉายที่ใกล้ที่สุด (เท่ากัน = เลือกช่วงหลัง เพื่อให้จุดที่ตัวอยู่บนมุมตัดก้าวก่อนหน้าทิ้ง)
  let bj = 0, bt = 0, bd = Infinity;
  for (let j = 0; j < pts.length - 1; j++) {
    const a = pts[j], b = pts[j + 1], ax = b.x - a.x, ay = b.y - a.y, len2 = ax * ax + ay * ay;
    const t = len2 ? Math.max(0, Math.min(1, ((c.x - a.x) * ax + (c.y - a.y) * ay) / len2)) : 0;
    const d = dist(c, { x: a.x + ax * t, y: a.y + ay * t });
    if (d <= bd + 1e-6) { bd = d; bj = j; bt = t; }
  }
  let lead = 0;
  for (let j = 0; j < bj; j++) lead += dist(pts[j], pts[j + 1]);
  lead += dist(pts[bj], pts[bj + 1]) * bt;
  if (bd > TILE * MOVE_TUNE.SNAP_TILES) return { cause: "snap", snap: true, lateral: bd, lead, path: cells.slice(), wp: null, behind: 0 };

  const last = cells[cells.length - 1];
  if (bd <= MOVE_TUNE.ON_LINE_PX) {
    // อยู่บนเส้น: ตัดก้าวที่อยู่ข้างหลังจุดฉายทิ้งทั้งหมด (จุดฉายผ่านช่อง j+1 แล้ว t≈1 → เริ่มที่ช่อง j+2)
    const rest = cells.slice(bt >= 0.999 ? bj + 1 : bj);
    return { cause: "on-path", snap: false, lateral: bd, lead, path: rest.length ? rest : [last], wp: null, behind: 0 };
  }
  // ออกนอกเส้น: เล็งจุดที่อยู่ข้างหน้าจุดฉายตามเส้น A = ความเร็ว × BLEND_MS (ไล่เข้าเส้นอย่างนุ่ม ไม่ถอยหลัง) แล้วเดินตามก้าวที่เหลือ
  let A = speed * MOVE_TUNE.BLEND_MS, e = bj;
  let pos: Pt = { x: pts[bj].x + (pts[bj + 1].x - pts[bj].x) * bt, y: pts[bj].y + (pts[bj + 1].y - pts[bj].y) * bt };
  for (; e < pts.length - 1; e++) {
    const seg = dist(pos, pts[e + 1]);
    if (A <= seg) { const k = seg ? A / seg : 0; pos = { x: pos.x + (pts[e + 1].x - pos.x) * k, y: pos.y + (pts[e + 1].y - pos.y) * k }; A = 0; break; }
    A -= seg; pos = pts[e + 1];
  }
  if (A > 0) return { cause: "off-path", snap: false, lateral: bd, lead, path: [last], wp: null, behind: 0 };   // เส้นเหลือสั้นกว่าระยะไล่เข้า: เดินตรงเข้าช่องสุดท้าย
  return { cause: "off-path", snap: false, lateral: bd, lead, path: cells.slice(e), wp: pos, behind: 0 };
}
