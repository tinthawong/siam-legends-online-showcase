// เลย์เอาต์ปุ่มสกิล (?skillbtn=1) — ฟังก์ชันล้วน ไม่มี DOM มีเทสต์ tools/test_skill_layout.ts
// มือถือ: ยึดสัดส่วนจากปุ่มโจมตี (D = เส้นผ่านศูนย์กลาง) สกิล 4 ปุ่มเรียงครึ่งวงกลมซ้าย-บน แดช/AUTO/ยาเลือด/ปุ่มสลับหน้ารอบ ๆ
// คอม: แถบล่างกลาง 8 ช่อง + ยา + แดช + ปุ่มโจมตีขวาสุด
// กฎ: ทุกปุ่ม ≥ 44px · ชนกับสิ่งอื่น = เลื่อนไปจุดว่างที่ใกล้ที่สุดก่อน ไม่ได้จึงลดขนาด (ไม่ต่ำกว่า 44) · ไม่มีที่เลย = รายงาน failed (ไม่ซ่อน)

export type Rect = [number, number, number, number];
export type Obstacle = { kind: "rect"; r: Rect } | { kind: "circle"; cx: number; cy: number; r: number };
export interface Placed { id: string; cx: number; cy: number; size: number; moved: boolean; shrunk: boolean; failed: boolean }
export interface Want { id: string; cx: number; cy: number; size: number; /** ป้ายใต้ปุ่ม [กว้าง, สูง] px (ป้าย SP / จำนวนยา) — ต้องไม่ชนปุ่ม/ป้ายอื่น */ label?: [number, number] }

export const MIN_TOUCH = 44;
export const SKILL_ANGLES = [0, 36, 72, 108] as const;
export const LABEL_SP: [number, number] = [76, 15];   // ป้าย 'SP 100 · 14วิ' ≈ 11px (เพิ่มคูลดาวน์ 2026-10-23 · เดิม 46)
export const LABEL_DY = -3;                              // ป้ายซ้อนขอบล่างปุ่มเล็กน้อย
const GAP = 3;   // ช่องว่างขั้นต่ำระหว่างปุ่มกับสิ่งอื่น (px)

export const rectOf = (p: { cx: number; cy: number; size: number }): Rect => [p.cx - p.size / 2, p.cy - p.size / 2, p.cx + p.size / 2, p.cy + p.size / 2];
export const rectsOverlap = (a: Rect, b: Rect, tol = 0): boolean => a[0] < b[2] - tol && b[0] < a[2] - tol && a[1] < b[3] - tol && b[1] < a[3] - tol;

function hit(cx: number, cy: number, size: number, o: Obstacle, gap: number): boolean {
  const r = size / 2 + gap;
  if (o.kind === "circle") return Math.hypot(cx - o.cx, cy - o.cy) < r + o.r;
  // วงกลม vs สี่เหลี่ยม: จุดบนสี่เหลี่ยมที่ใกล้ศูนย์กลางที่สุด
  const nx = Math.max(o.r[0], Math.min(cx, o.r[2])), ny = Math.max(o.r[1], Math.min(cy, o.r[3]));
  return Math.hypot(cx - nx, cy - ny) < r;
}

export const labelRect = (cx: number, cy: number, size: number, l: [number, number]): Rect => [cx - l[0] / 2, cy + size / 2 + LABEL_DY, cx + l[0] / 2, cy + size / 2 + LABEL_DY + l[1]];

/** วางตามลำดับความสำคัญ: ที่ที่ต้องการ → จุดว่างที่ใกล้สุด (ขั้น 2px ในรัศมี maxShift) → ลดขนาดลงทีละ 2px แล้วลองใหม่ */
export function placeAll(wants: readonly Want[], obstacles: readonly Obstacle[], vw: number, vh: number, opts: { margin?: number; maxShift?: number; min?: number } = {}): Placed[] {
  const margin = opts.margin ?? 4, maxShift = opts.maxShift ?? 90, min = opts.min ?? MIN_TOUCH;
  const placed: Placed[] = [];
  const taken: Obstacle[] = [...obstacles];
  const inView = (cx: number, cy: number, s: number) => cx - s / 2 >= margin && cx + s / 2 <= vw - margin && cy - s / 2 >= margin && cy + s / 2 <= vh - margin;
  const rectHit = (r: Rect, o: Obstacle): boolean => {
    if (o.kind === "rect") return rectsOverlap(r, o.r);
    const nx = Math.max(r[0], Math.min(o.cx, r[2])), ny = Math.max(r[1], Math.min(o.cy, r[3]));
    return Math.hypot(o.cx - nx, o.cy - ny) < o.r + 1;
  };
  const free = (cx: number, cy: number, s: number, l?: [number, number]) => {
    if (!inView(cx, cy, s) || taken.some((o) => hit(cx, cy, s, o, GAP))) return false;
    if (!l) return true;
    const r = labelRect(cx, cy, s, l);
    return r[0] >= 0 && r[2] <= vw && r[3] <= vh && !taken.some((o) => rectHit(r, o));
  };
  // ออฟเซตเรียงตามระยะ (คำนวณครั้งเดียว)
  const offs: [number, number][] = [];
  for (let dx = -maxShift; dx <= maxShift; dx += 2) for (let dy = -maxShift; dy <= maxShift; dy += 2) if (Math.hypot(dx, dy) <= maxShift) offs.push([dx, dy]);
  offs.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  for (const w of wants) {
    let out: Placed | null = null;
    for (let s = Math.max(w.size, min); s >= min && !out; s -= 2) {
      const size = Math.max(s, min);
      for (const [dx, dy] of offs) {
        if (free(w.cx + dx, w.cy + dy, size, w.label)) { out = { id: w.id, cx: w.cx + dx, cy: w.cy + dy, size, moved: dx !== 0 || dy !== 0, shrunk: size < Math.max(w.size, min), failed: false }; break; }
      }
      if (size === min) break;
    }
    const res = out ?? { id: w.id, cx: w.cx, cy: w.cy, size: Math.max(w.size, min), moved: false, shrunk: false, failed: true };
    placed.push(res);
    taken.push({ kind: "circle", cx: res.cx, cy: res.cy, r: res.size / 2 });
    if (w.label && !res.failed) taken.push({ kind: "rect", r: labelRect(res.cx, res.cy, res.size, w.label) });
  }
  return placed;
}

export interface Attack { cx: number; cy: number; D: number }

/** รัศมีวงโค้ง: R = 0.98D สกิลขนาด 0.44D (มุม 0/36/72/108°) — ป้ายต้นทุน SP ใต้ปุ่มกับลวดลายกรอบทองของปุ่มข้างเคียงไม่ชนกัน
 *  จอเล็กที่ 0.44D < 44px: ขนาดขั้นต่ำ 44 แล้วขยาย R ให้ปุ่มข้างกันห่าง ≥ GAP (คอร์ดของมุม 36° = 2R·sin18°) */
export function wheelRadius(D: number): { R: number; size: number } {
  const size = Math.max(MIN_TOUCH, 0.44 * D);
  let R = Math.max(0.98 * D, (size + GAP + 1) / (2 * Math.sin((18 * Math.PI) / 180)));
  // ป้าย SP ของปุ่มหนึ่งต้องไม่ทับกรอบทองของปุ่มก่อนหน้าในวงโค้ง (จอเล็กที่ถูกบังคับให้ใหญ่กว่า 0.44D จึงต้องขยาย R)
  const clash = (r: number) => SKILL_ANGLES.slice(1).some((deg, i) => {
    const a = (SKILL_ANGLES[i] * Math.PI) / 180, b = (deg * Math.PI) / 180;
    const [ax, ay, bx, by] = [-r * Math.cos(a), -r * Math.sin(a), -r * Math.cos(b), -r * Math.sin(b)];
    const l = labelRect(bx, by, size, LABEL_SP);
    const nx = Math.max(l[0], Math.min(ax, l[2])), ny = Math.max(l[1], Math.min(ay, l[3]));
    return Math.hypot(ax - nx, ay - ny) < size / 2 + 2;
  });
  while (clash(R) && R < 2 * D) R += 1;
  return { R, size };
}

/** ตำแหน่งที่ต้องการของมือถือ (ก่อนหลบสิ่งกีดขวาง · ยึดภาพอ้างอิง out-Portrait) · ลำดับ = ลำดับความสำคัญ
 *  แดช 0.41D ที่ (−1.22D, +0.52D) ห่างขอบ EXP · ยาเลือด 0.41D ที่ (−0.24D, −1.52D) */
export function wheelWants(a: Attack, hasPager: boolean, compact = false): Want[] {
  const { R, size } = wheelRadius(a.D);
  const w: Want[] = SKILL_ANGLES.map((deg, i) => {
    const t = (deg * Math.PI) / 180;
    return { id: `s${i}`, cx: a.cx - R * Math.cos(t), cy: a.cy - R * Math.sin(t), size, label: LABEL_SP };
  });
  w.push({ id: "dash", cx: a.cx - 1.55 * a.D, cy: a.cy + 0.52 * a.D, size: 0.41 * a.D });
  // AUTO อยู่เหนือปุ่มแดช (ผู้ใช้สั่ง · ทั้งโหมดปกติและ ?compacthud) ขนาดเล็กกว่าแดช
  w.push({ id: "auto", cx: a.cx - 1.55 * a.D, cy: a.cy + 0.07 * a.D, size: 0.34 * a.D });
  w.push({ id: "potion", cx: a.cx - 0.24 * a.D, cy: a.cy - 1.52 * a.D, size: 0.41 * a.D, label: [34, 15] });
  w.push({ id: "mana", cx: a.cx + 0.2 * a.D, cy: a.cy - 1.52 * a.D, size: 0.41 * a.D, label: [34, 15] });   // ยาฟ้า (SP) ข้างขวาของยาเลือด
  if (hasPager) {   // วงนอกถัดจากวงโค้ง (มุม 54°) ห่างจากปุ่มสกิล/ยาเลือดพอสมควร ไม่ล้นขอบขวา
    const t = (54 * Math.PI) / 180, r2 = R + size + 4;
    w.push({ id: "pager", cx: a.cx - r2 * Math.cos(t), cy: a.cy - r2 * Math.sin(t), size: MIN_TOUCH });
  }
  return w;
}

/**
 * วางปุ่มมือถือทั้งวง: ใช้ตำแหน่งปกติก่อน · ถ้า "ยาฟ้า" หาที่ว่างไม่ได้ (จอเล็ก/จอแนวนอนที่แน่น) ลองตำแหน่งสำรองตามลำดับ
 * (เหนือยาเลือด → ซ้ายยาเลือด → เหนือปุ่มโจมตี) แล้วเลือกแบบแรกที่ไม่มีปุ่มไหนวางไม่ได้ · ไม่มีแบบไหนได้ = คืนแผนปกติ (ปุ่มยาฟ้า failed → ผู้เรียกซ่อน)
 */
export function wheelPlan(a: Attack, hasPager: boolean, compact: boolean, obstacles: readonly Obstacle[], vw: number, vh: number): Placed[] {
  const base = wheelWants(a, hasPager, compact);
  const first = placeAll(base, obstacles, vw, vh);
  if (!first.some((p) => p.id === "mana" && p.failed)) return first;
  const alts: [number, number][] = [[-0.24, -2.0], [-0.7, -1.52], [0.2, -2.1], [-0.7, -2.0]];
  for (const [fx, fy] of alts) {
    const wants = base.map((w) => (w.id === "mana" ? { ...w, cx: a.cx + fx * a.D, cy: a.cy + fy * a.D } : w));
    const plan = placeAll(wants, obstacles, vw, vh);
    if (!plan.some((p) => p.failed)) return plan;
  }
  return first;
}

export interface PcPlan { wants: Want[]; slot: number; gap: number; left: number; right: number; cy: number }

/** แถบคอม: [8 ช่อง] ช่องห่าง [ยา] [แดช] [โจมตี 84] จัดกึ่งกลางล่าง · แคบเกินก็ลดขนาดช่อง (ไม่ต่ำกว่า 44) */
export function pcWants(vw: number, bottom: number, availLeft = 0, availRight = vw): PcPlan {
  const slots = 8, gap = 4, split = 16, atk = 84;
  const width = (s: number) => slots * s + (slots - 1) * gap + split + s + gap + s + gap + s + gap + atk;   // ช่อง×8 + ยาเลือด + ยาฟ้า + แดช + โจมตี
  let slot = 56;
  const avail = Math.max(0, availRight - availLeft - 16);
  while (slot > MIN_TOUCH && width(slot) > avail) slot -= 2;
  const total = width(slot);
  const left = Math.max(availLeft + 8, Math.round((availLeft + availRight) / 2 - total / 2));
  const cy = bottom - atk / 2;   // ปุ่มโจมตีสูงสุดกำหนดความสูงแถว · ปุ่มอื่นอยู่แนวเดียวกับกึ่งกลาง
  const wants: Want[] = [];
  let x = left;
  for (let i = 0; i < slots; i++) { wants.push({ id: `s${i}`, cx: x + slot / 2, cy: bottom - slot / 2 - (atk - slot) / 2 + 0, size: slot }); x += slot + gap; }
  x += split - gap;
  wants.push({ id: "potion", cx: x + slot / 2, cy: bottom - slot / 2 - (atk - slot) / 2, size: slot }); x += slot + gap;
  wants.push({ id: "mana", cx: x + slot / 2, cy: bottom - slot / 2 - (atk - slot) / 2, size: slot }); x += slot + gap;
  wants.push({ id: "dash", cx: x + slot / 2, cy: bottom - slot / 2 - (atk - slot) / 2, size: slot }); x += slot + gap;
  wants.push({ id: "attack", cx: x + atk / 2, cy: bottom - atk / 2, size: atk });
  return { wants, slot, gap, left, right: x + atk, cy };
}

/** ปุ่มสลับหน้าบนคอม: ต่อท้ายแถวทางซ้ายของช่องแรก */
export const pcPagerWant = (plan: PcPlan): Want => ({ id: "pager", cx: plan.left - MIN_TOUCH / 2 - 6, cy: plan.wants[0].cy, size: MIN_TOUCH });
