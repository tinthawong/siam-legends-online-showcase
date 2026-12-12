// เมนูเหรียญแถวเดียว (?hudbar=1) — โมเดลล้วน ไม่มี DOM/CSS: ลำดับปุ่ม · หาช่วงว่างในแถบบนของจอ · วางกี่ปุ่ม/ขนาดเท่าไร · ตัวรวม badge ของปุ่มที่ซ่อนใน "เพิ่มเติม"
// ทดสอบด้วย node: tools/test_hud_bar.ts · ตัวต่อ DOM: coinBar.ts (โหลดเมื่อเปิด flag เท่านั้น)

/** ลำดับปุ่มของแถว (id ตรงกับ ITEMS ใน coinMenu.ts · "gear" = ปุ่มตั้งค่า) · skillFirst (?skillmenu ค่าเริ่มต้น) = "สกิล" ซ้ายสุดของแถวและเป็น 1 ใน 6 ปุ่มที่แสดงตลอด · false = ลำดับเดิม (สกิลอยู่ใน "เพิ่มเติม") */
export function barLayout(skillFirst: boolean): { always: readonly string[]; more: readonly string[]; order: readonly string[]; opts: { sMin?: number; minSlots?: number } } {
  const always = skillFirst ? ["spellbook", "emblem", "bag", "map", "notice"] : ["emblem", "bag", "map", "notice"];   // คลัง ย้ายไปบนสุดของ "เพิ่มเติม" (ผู้ใช้สั่ง 2026-10-17)
  const more = skillFirst ? ["siampack", "announce", "mail", "gacha", "cardgacha", "worldboss", "event", "element", "wiki", "party", "elephant", "friends", "referral", "rank", "chest", "mall", "market", "shop", "topup", "dungeon", "tower", "duel", "arena", "pet", "bot", "mount", "rebirth", "collection", "achievement", "guildwar", "yuttha", "pass", "report", "discord", "facebook", "gear", "storage"] : ["spellbook", "siampack", "announce", "mail", "gacha", "cardgacha", "worldboss", "event", "element", "wiki", "party", "elephant", "friends", "referral", "rank", "chest", "mall", "market", "shop", "topup", "dungeon", "tower", "duel", "arena", "pet", "bot", "mount", "rebirth", "collection", "achievement", "guildwar", "yuttha", "pass", "report", "discord", "facebook", "gear", "storage"];
  // Siam Pack (ผู้ใช้สั่ง 2026-11-01): ต้นรายการ "เพิ่มเติม" = ปุ่มแรกที่ได้ช่องเมื่อแถวมีที่เหลือ (ซ่อนเมื่อซื้อแล้ว)
  // 5 ปุ่ม + "เพิ่มเติม" = 6 ช่อง (คลังอยู่ในเพิ่มเติม): ลดขนาดปุ่มทั้งแถวลงเท่า ๆ กัน (ต่ำสุด 0.65 = กว้าง ~46 สูง ~53 px พื้นที่กดสูงเกิน 44)
  return { always, more, order: [...always, ...more], opts: skillFirst ? { sMin: SKILL_MENU_S_MIN, minSlots: 6 } : {} };
}
/** ปุ่มที่อยู่บนสุดของแผง "เพิ่มเติม" เสมอ (ผู้ใช้สั่ง 2026-10-17: คลัง) · ในลำดับเติมแถวอยู่ท้ายสุด จึงล้นเข้าแผงเป็นตัวแรกเมื่อแถวเต็ม */
export const PANEL_TOP: readonly string[] = ["storage"];
export const panelOrder = (hidden: readonly string[]): string[] => [...PANEL_TOP.filter((id) => hidden.includes(id)), ...hidden.filter((id) => !PANEL_TOP.includes(id))];
export const SKILL_MENU_S_MIN = 0.65;
/** ตัวเลือกวางแถวจริง: PC (pcRestore) = ขนาดก่อนปุ่มสกิลเข้าแถว (6 ช่อง ต่ำสุด 0.75 · สกิลยังซ้ายสุด ปุ่มท้ายแถวไปอยู่ใน "เพิ่มเติม") · อื่น ๆ = ตัวเลือกของ layout */
export const barOpts = (l: { opts: { sMin?: number; minSlots?: number } }, pcRestore: boolean): { sMin?: number; minSlots?: number } => (pcRestore ? {} : l.opts);
const DEFAULT_LAYOUT = barLayout(true);
/** แสดงตลอด (ซ้าย→ขวา) · อยู่ใน "เพิ่มเติม" เมื่อที่ไม่พอ · ลำดับทั้งหมด — ค่าเริ่มต้น (สกิลซ้ายสุด) · ลำดับเดิม = barLayout(false) */
export const ALWAYS_IDS: readonly string[] = DEFAULT_LAYOUT.always;
export const MORE_IDS: readonly string[] = DEFAULT_LAYOUT.more;
export const BAR_ORDER: readonly string[] = DEFAULT_LAYOUT.order;

export const BTN_W = 70, BTN_H = 82;   // ขนาดอ้างอิงของปุ่ม (px) ที่ --cm-s = 1 (ตรงกับ index.html)
export const S_MIN = 0.75;             // เล็กสุด: ปุ่มกว้าง ~52px พื้นที่กดเกิน 44px
export const S_MAX = 1.0;              // ใหญ่สุด (เดิม 1.25 · ผู้ใช้บอกไอคอนปุ่มใหญ่ไป → ลดเป็นขนาดสเปกเดิม 70×82)
export const ALL_FIT_MIN_S = 0.9;      // วางครบทุกปุ่ม (ไม่มี "เพิ่มเติม") ก็ต่อเมื่อปุ่มไม่เล็กกว่านี้
export const MIN_SLOTS = 6;            // อย่างน้อย 5 ปุ่ม + "เพิ่มเติม"
export const GAP = 12;                 // ระยะห่างจากสิ่งกีดขวาง (px)
export const EDGE = 8;                 // ระยะจากขอบจอ (px)
export const TOP_PC = 4;               // PC: ชิดขอบบน

export interface Rect { x0: number; y0: number; x1: number; y1: number }
export type Interval = [number, number];

/** ช่วงแนวนอนที่ว่างในแถบแนวตั้ง band (y0..y1): ตัด [x0−gap, x1+gap] ของสิ่งกีดขวางที่แนวตั้งทับแถบ ออกจาก [edge, vw−edge] */
export function freeIntervals(vw: number, obstacles: readonly Rect[], band: { y0: number; y1: number }, gap = GAP, edge = EDGE): Interval[] {
  const cuts = obstacles.filter((o) => o.y1 > band.y0 && o.y0 < band.y1 && o.x1 > o.x0).map((o): Interval => [o.x0 - gap, o.x1 + gap]).sort((a, b) => a[0] - b[0]);
  const out: Interval[] = []; let cur = edge;
  for (const [a, b] of cuts) { if (a > cur) out.push([cur, Math.min(a, vw - edge)]); cur = Math.max(cur, b); }
  if (vw - edge > cur) out.push([cur, vw - edge]);
  return out.filter(([a, b]) => b - a > 0);
}
/** ช่วงที่กว้างสุด (กว้างเท่ากัน = ช่วงที่อยู่ขวากว่า) · ไม่มี = null */
export const widestInterval = (list: readonly Interval[]): Interval | null =>
  list.reduce<Interval | null>((best, iv) => (!best || iv[1] - iv[0] > best[1] - best[0] || (iv[1] - iv[0] === best[1] - best[0] && iv[0] > best[0]) ? iv : best), null);

export interface RowPlan {
  /** ตัวคูณขนาดปุ่ม (--cm-s) */ s: number;
  /** จำนวนช่องที่วาง (รวมปุ่ม "เพิ่มเติม" ถ้ามี) */ slots: number;
  shown: string[]; hidden: string[];
  /** มีปุ่ม "เพิ่มเติม" */ more: boolean;
  /** ความกว้างแถวจริง (px) ไม่เกิน avail */ width: number;
}
export interface PlanOpts { sMin?: number; sMax?: number; allFitMinS?: number; minSlots?: number; /** เพดานจำนวนช่อง (ปุ่ม + "เพิ่มเติม") — PC ใช้จำกัดไม่ให้แถวยาวเต็มจอ */ maxSlots?: number }
const floor2 = (v: number) => Math.floor(v * 100 + 1e-9) / 100;

/**
 * วางแถวเดียวในความกว้างว่าง avail ตามลำดับ order (ปุ่มที่มีอยู่จริงตอนนี้ ปุ่มที่ยังล็อกไม่เข้ามา):
 *  1) ถ้าวางครบทุกปุ่มได้โดยปุ่มไม่เล็กกว่า allFitMinS → วางครบ ไม่มี "เพิ่มเติม"
 *  2) ไม่งั้นมี "เพิ่มเติม": ปุ่มใหญ่ที่สุด (≤ sMax) ที่ยังได้ ≥ minSlots ช่อง (ไม่ต่ำกว่า sMin) → แสดง slots−1 ปุ่มแรกของ order ที่เหลือซ่อนใน "เพิ่มเติม"
 */
export function planRow(avail: number, order: readonly string[], o: PlanOpts = {}): RowPlan {
  const sMin = o.sMin ?? S_MIN, sMax = o.sMax ?? S_MAX, allFit = o.allFitMinS ?? ALL_FIT_MIN_S, minSlots = o.minSlots ?? MIN_SLOTS;
  const n = order.length;
  if (n === 0) return { s: sMax, slots: 0, shown: [], hidden: [], more: false, width: 0 };
  const sAll = floor2(Math.min(sMax, avail / (BTN_W * n)));
  if (sAll >= allFit && n <= (o.maxSlots ?? Infinity)) return { s: sAll, slots: n, shown: [...order], hidden: [], more: false, width: n * BTN_W * sAll };   // เพดานช่อง (PC 9) ใช้กับกรณีวางครบด้วย (เดิมจอกว้าง ~2000px กางครบ 29 ปุ่ม · ผู้ใช้แจ้ง 2026-11-01)
  const s = floor2(Math.min(sMax, Math.max(sMin, avail / (BTN_W * minSlots))));
  const slots = Math.max(1, Math.min(o.maxSlots ?? Infinity, Math.floor(avail / (BTN_W * s))));
  const shownN = Math.max(0, Math.min(n, slots - 1));
  if (shownN >= n) return { s, slots: n, shown: [...order], hidden: [], more: false, width: n * BTN_W * s };   // (กรณีขอบ) ที่พอครบพอดี
  return { s, slots: shownN + 1, shown: order.slice(0, shownN), hidden: order.slice(shownN), more: true, width: (shownN + 1) * BTN_W * s };
}

/** HUD มือถือกะทัดรัด (?compacthud): พื้นที่กดต่อปุ่มขั้นต่ำ (px) — ถ้าไม่พอใส่ ปุ่มท้ายเข้า "เพิ่มเติม" (ไม่ย่อพื้นที่กด) · กว้างสุดต่อปุ่ม (จอกว้างไม่ให้ห่างเกินไป) */
export const COMPACT_TILE_MIN = 40, COMPACT_TILE_MAX = 64;
export interface CompactPlan extends RowPlan { /** ความกว้างต่อช่อง (px) */ tile: number }
/** แถวเดียวชิดขอบบน เต็มความกว้างที่เหลือถัดจากการ์ด: ช่องละเท่ากัน ≥ 40px · พอครบทุกปุ่ม = ไม่มี "เพิ่มเติม" · ไม่พอ = แสดง slots−1 ปุ่มแรก ที่เหลือใน "เพิ่มเติม" */
export function planCompact(avail: number, order: readonly string[], minTile = COMPACT_TILE_MIN): CompactPlan {
  const n = order.length;
  if (n === 0) return { s: 1, slots: 0, shown: [], hidden: [], more: false, width: 0, tile: minTile };
  const maxSlots = Math.max(1, Math.floor((avail + 1e-9) / minTile));
  const slots = Math.min(n, maxSlots), more = n > maxSlots;
  const tile = Math.min(COMPACT_TILE_MAX, Math.max(minTile, Math.floor((avail / slots) * 100) / 100));
  const shownN = more ? Math.max(0, slots - 1) : n;
  return { s: 0.56, slots, shown: order.slice(0, shownN), hidden: order.slice(shownN), more, width: slots * tile, tile };
}

/** HUD มือถือกะทัดรัด: แถวคงที่ตามค่า config (row = ปุ่มที่แสดงตลอด ตามลำดับ) + ปุ่ม "เพิ่มเติม" ท้ายแถวเสมอ · ปุ่มอื่นที่ยังไม่ล็อกทั้งหมดเข้า "เพิ่มเติม" ตามลำดับ more แล้วตามลำดับ present ที่เหลือ
 *  ช่องเท่ากันเต็มความกว้าง ≥ minTile ถ้ากว้างไม่พอ (แคบมาก) ปุ่มท้ายแถวย้ายเข้า "เพิ่มเติม" ก่อน */
export function planCompactFixed(avail: number, present: readonly string[], row: readonly string[], more: readonly string[], minTile = COMPACT_TILE_MIN): CompactPlan {
  const have = new Set(present);
  const rowIds = row.filter((id) => have.has(id));
  const rest = [...more, ...present].filter((id, i, a) => have.has(id) && !rowIds.includes(id) && a.indexOf(id) === i);
  const maxRow = Math.max(0, Math.floor((avail + 1e-9) / minTile) - (rest.length || 0 ? 1 : 0));
  const shown = rowIds.slice(0, maxRow), hidden = [...rowIds.slice(maxRow), ...rest];
  const slots = shown.length + (hidden.length ? 1 : 0);
  const tile = slots ? Math.min(COMPACT_TILE_MAX, Math.max(minTile, Math.floor((avail / slots) * 100) / 100)) : minTile;
  return { s: 0.56, slots, shown, hidden, more: hidden.length > 0, width: slots * tile, tile };
}

/** รวม badge ของปุ่มที่ซ่อน: "N"/"+N" นับเป็นตัวเลข รวมกัน (เกิน 99 = "99+") · "" (จุด) / "!" ถ้าไม่มีตัวเลข = จุดแดง · ไม่มีเลย = ไม่แสดง */
export function aggregateBadges(hidden: readonly (string | null)[]): { text: string | null; dot: boolean } {
  let sum = 0, dot = false;
  for (const t of hidden) {
    if (t == null) continue;
    const m = /^\+?(\d+)$/.exec(t.trim());
    if (m) sum += Number(m[1]); else dot = true;   // "" / "!" / ข้อความอื่น = จุด
  }
  if (sum > 0) return { text: sum > 99 ? "99+" : String(sum), dot: false };
  return dot ? { text: "", dot: true } : { text: null, dot: false };
}

/** มือถือ (ตรงกับ media query ใน coinMenu.ts/index.html): กว้าง ≤ 900 และจอสัมผัส หรือกว้าง ≤ 560 */
export const isPhone = (vw: number, coarse: boolean): boolean => (vw <= 900 && coarse) || vw <= 560;

/** มือถือแนวนอน (กว้างกว่าสูง) */
export const isLandscape = (vw: number, vh: number): boolean => vw > vh;
/** แถบแนวนอน [x0,x1] × [top, top+h] ชนกรอบใดใน blockers หรือไม่ (ใช้ตัดสินว่าแถวใต้การ์ดของมือถือแนวนอนชนจอย/ปุ่มโจมตี/สกิล/AUTO/แชทจริง ๆ ไหม — จอเตี้ยชน จอสูงไม่ชน) */
export const bandBlocked = (iv: Interval, top: number, h: number, blockers: readonly Rect[], tol = 4): boolean =>
  blockers.some((o) => o.x1 > o.x0 && o.x1 > iv[0] && o.x0 < iv[1] && o.y1 > top + tol && o.y0 < top + h - tol);

export interface BarPlacement { top: number; interval: Interval; avail: number; align: "left" | "right" }
/**
 * ตำแหน่งแถว:
 *  - PC: ชิดขอบบน (TOP_PC) ในช่วงว่างที่กว้างสุดของแถบบน (กันแถบข้อมูล/การ์ด/มินิแมพ/กรอบอื่นที่ลงทะเบียน) ชิดขวาของช่วง
 *  - มือถือ: ใต้สิ่งกีดขวาง "หัวจอ" (ที่เริ่มสูงกว่า y=40: การ์ดตัวละคร/มินิแมพ/แถบข้อมูล) +8px เต็มความกว้างจอ ชิดซ้าย · กรอบอื่นที่เริ่มต่ำกว่านั้นแค่ทำให้ช่วงว่างแคบลง
 * obstacles = กรอบของสิ่งที่ต้องหลบ (px) rowH = ความสูงแถวที่ใหญ่สุดที่เป็นไปได้ ใช้กำหนดแถบ
 */
export function placeBar(vw: number, phone: boolean, obstacles: readonly Rect[], rowH = BTN_H * S_MAX, topInset = 0): BarPlacement | null {
  if (phone) {
    const top = Math.round(Math.max(topInset + EDGE, ...obstacles.filter((o) => o.y0 < 40).map((o) => o.y1 + 8)));
    const iv = widestInterval(freeIntervals(vw, obstacles.filter((o) => o.y1 > top && o.y0 < top + rowH), { y0: top, y1: top + rowH }, GAP, 10));
    return iv ? { top, interval: iv, avail: iv[1] - iv[0], align: "left" } : null;
  }
  const top = TOP_PC + topInset;
  const iv = widestInterval(freeIntervals(vw, obstacles, { y0: top, y1: top + rowH }));
  return iv ? { top, interval: iv, avail: iv[1] - iv[0], align: "right" } : null;
}
