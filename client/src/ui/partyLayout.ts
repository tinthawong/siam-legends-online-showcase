// ตัวช่วยวางกล่องปาตี้ (กรอบสมาชิก/แผงปาร์ตี้) ให้ไม่ทับ HUD เดิม: ใช้ตัวเลือกที่ตั้งเดียวกับแผงเควส (questTrackSlot.chooseSlot)
// stack = ของที่อยู่มุมซ้ายบน (กล่องหลบโดยเลื่อนลงใต้มัน) · fixed = ของที่ห้ามทับ (แชท จอยสติ๊ก ปุ่มโจมตี ฯลฯ)
import { chooseSlot, type Rect, type Slot } from "./questTrackSlot";

const rectOf = (e: Element | null): Rect | null => {
  if (!e || !e.getClientRects().length) return null;
  const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? [r.left, r.top, r.right, r.bottom] : null;
};
export function safeLeft(): number {
  const p = document.createElement("div"); p.style.cssText = "position:fixed;left:0;top:0;width:env(safe-area-inset-left,0px);height:0;visibility:hidden";
  document.body.appendChild(p); const w = p.getBoundingClientRect().width; p.remove(); return w;
}
/**
 * หาช่องว่างที่ไม่ทับสิ่งใดเลย (ใช้เมื่อ chooseSlot หาที่พอไม่ได้ เช่นมือถือแนวนอน: เมนูเหรียญอยู่กลางจอ จอยสติ๊กอยู่ซ้ายล่าง)
 * ลองมุมซ้ายบนของกล่องที่ x = ขอบซ้าย หรือชิดขวาของสิ่งกีดขวางทุกชิ้น × y = ขอบบน หรือใต้สิ่งกีดขวางทุกชิ้น → เลือกที่ลงตัว (สูง ≥ minH) ก่อน เรียงบนสุด/ซ้ายสุด
 */
export function freeRect(obstacles: readonly Rect[], vw: number, vh: number, widths: readonly number[], minH: number, leftEdge: number): Slot | null {
  const GAP = 8;
  const xs = new Set<number>([leftEdge]);
  for (const o of obstacles) xs.add(Math.round(o[2] + GAP));
  const ys = new Set<number>([GAP]);
  for (const o of obstacles) ys.add(Math.round(o[3] + GAP));
  let best: (Slot & { h: number }) | null = null;
  for (const width of widths) for (const x of xs) {
    const w = Math.max(1, Math.min(width, vw - leftEdge - 12));
    if (x + w > vw - 12) continue;
    for (const y of ys) {
      const hit = (o: Rect) => !(o[2] <= x || o[0] >= x + w);
      if (obstacles.some((o) => hit(o) && o[3] > y && o[1] < y + 1)) continue;   // จุดเริ่มทับสิ่งกีดขวางอยู่แล้ว
      let bottom = vh - 12;
      for (const o of obstacles) if (hit(o) && o[1] >= y) bottom = Math.min(bottom, o[1] - GAP);
      const h = bottom - y;
      if (h < 60) continue;
      const cand = { left: x, top: y, width: w, maxBottom: bottom, mode: "band" as const, fits: h >= minH, h };
      const better = !best || (cand.fits && !best.fits) || (cand.fits === best.fits && (cand.fits ? (y < best.top || (y === best.top && x < best.left)) : h > best.h));
      if (better) best = cand;
    }
  }
  if (!best) return null;
  const { h: _h, ...slot } = best; return slot;
}

/** extraStack = เพิ่มตัวเลือกของที่ต้องหลบอีก (เช่น กรอบสมาชิกปาตี้ตอนวางแผง) */
export function pickSlot(width: number, minH: number, extraStack: readonly string[] = [], shrinkTo = 0): Slot {
  const stack: Rect[] = [], fixed: Rect[] = [];
  const add = (sel: string) => { const r = rectOf(document.querySelector(sel)); if (!r) return; ((r[0] + r[2]) / 2 <= innerWidth / 2 && r[1] < innerHeight / 2 ? stack : fixed).push(r); };
  add("#hud-card .hc"); add("#vipBadge"); add("#exp-event"); add("#ch-exp");   // ป้าย VIP/กิจกรรมใต้การ์ด: กรอบปาร์ตี้หลบ (ผู้ใช้สั่ง 2026-10-30) add("#coin-menu"); add("#minimap-wrap"); add("#ch-chip"); add("#hud-status"); add("#status-bar");
  for (const s of extraStack) add(s);
  for (const id of ["chat", "chat-coin", "joystick", "attack-btn", "auto-btn", "skill-bar", "hud-exp"]) { const r = rectOf(document.getElementById(id)); if (r) fixed.push(r); }
  const edge = 12 + safeLeft();
  const slot = chooseSlot({ vw: innerWidth, vh: innerHeight, stack, fixed, width, minH, leftEdge: edge, desktopTop: null });
  if (slot.fits) return slot;
  // ลองลดความสูงที่ต้องการลงเหลือขั้นต่ำ 96 (เนื้อหาเลื่อนในกรอบ): คอลัมน์ซ้ายที่เหลือสูงไม่ถึง minH แต่ ≥ 96 (เช่นเหนือปุ่มแชทที่พับอยู่) ยังใช้ได้ ไม่ต้องถูกผลักไปขวาจนกินที่ของกล่องอื่น
  // (เฉพาะผู้เรียกที่ยอมให้เนื้อหาเลื่อนในกรอบ: shrinkTo > 0 — กรอบสมาชิกปาร์ตี้ · หน้าต่างอื่นอย่างแผงเพื่อน/แผงปาร์ตี้ต้องการความสูงเต็มจึงไม่ใช้)
  if (shrinkTo > 0 && minH > shrinkTo) { const lo = chooseSlot({ vw: innerWidth, vh: innerHeight, stack, fixed, width, minH: shrinkTo, leftEdge: edge, desktopTop: null }); if (lo.fits) return lo; }
  // จอเตี้ย/เมนูอยู่กลางจอ: หาช่องว่างที่ไม่ทับอะไรเลย (ลำดับ: ที่ลงตัว > ที่สูงที่สุด)
  const alt = freeRect([...stack, ...fixed], innerWidth, innerHeight, [width, 300, 270].filter((w) => w <= width), minH, edge);   // ลองแคบลงได้ (ต่ำสุด 270) ถ้าจอแคบ
  if (alt?.fits) return alt;
  // (จาก hud-bar) ยังไม่มีที่พอ + แชทกินช่วงกลางจอเตี้ย → ลองใต้แชท: เริ่มใต้ขอบล่างแชท +8px ถ้าเหลือที่อย่างน้อยเท่ากรอบเตี้ยสุด (96)
  const chat = rectOf(document.getElementById("chat"));
  if (chat && slot.top < chat[3] && slot.top + 96 > chat[1]) {
    const below = chooseSlot({ vw: innerWidth, vh: innerHeight, stack, fixed, width, minH: 96, leftEdge: edge, desktopTop: chat[3] + 8 });
    if (below.fits) return below;
  }
  // กรอบสมาชิกปาร์ตี้ (shrinkTo > 0): ที่ว่างที่ไม่พอ (สูง < 96) ใช้ไม่ได้: กรอบถูกบังคับสูงอย่างน้อย 96 จึงจะล้นไปทับสิ่งที่อยู่ใต้ (เช่นเมนูแถวเดียวของ hud-bar บนจอ 844×390) → คงที่ของ chooseSlot (ใต้เมนู) แทน
  if (alt && alt.maxBottom - alt.top >= (shrinkTo > 0 ? 96 : 0) && alt.maxBottom - alt.top > slot.maxBottom - slot.top) return alt;   // หน้าต่างอื่น (แผงเพื่อน/แผงปาร์ตี้) คงพฤติกรรมเดิม
  return slot;
}

/** ของที่ "ห้ามถูกทับเด็ดขาด" ตอนเล่น (ต่างจากการ์ด/เมนูเหรียญที่หลบได้): แชท จอยสติ๊ก ปุ่มโจมตี/ออโต้ แถบสกิล แถบ EXP มินิแมพ */
const CRITICAL = ["chat", "chat-coin", "joystick", "attack-btn", "auto-btn", "skill-bar", "hud-exp", "minimap-wrap"];

/**
 * pickSlot + ทางถอยสำหรับจอที่ที่ว่างไม่พอ (มือถือ/จอเตี้ยตอนเมนูเหรียญกางอยู่): ถ้า pickSlot หาที่พอไม่ได้
 * ยอมให้หน้าต่างลอยทับเมนู/การ์ดตัวละครได้ (ปิดด้วย ✕/Esc และเมนูย่อได้) แต่ห้ามทับของที่ใช้เล่นตลอด (CRITICAL)
 * ใช้กับแผงเพื่อน · แผงปาร์ตี้ยังใช้ pickSlot เดิม (ไม่เปลี่ยนพฤติกรรม)
 */
export function pickWindowSlot(width: number, minH: number, extraStack: readonly string[] = []): Slot {
  const base = pickSlot(width, minH, extraStack);
  if (base.fits) return base;
  const crit: Rect[] = [];
  for (const id of CRITICAL) { const r = rectOf(document.getElementById(id)); if (r) crit.push(r); }
  for (const s of extraStack) { const r = rectOf(document.querySelector(s)); if (r) crit.push(r); }   // หน้าต่างอื่นที่เปิดอยู่ (เช่น แผงปาร์ตี้) ก็ไม่ทับ
  // แชทพับอยู่ (มือถือ) แผงปาร์ตี้กินกลางจอได้เต็ม จึงลองแคบลงอีกขั้น (240) ก่อนยอมทับ
  const alt = freeRect(crit, innerWidth, innerHeight, [width, 300, 270, 240].filter((w) => w <= width), minH, 12 + safeLeft());
  if (alt && (alt.fits || alt.maxBottom - alt.top > base.maxBottom - base.top)) return alt;
  return base;
}

/**
 * หน้าต่างกว้าง (หน้าตาใหม่ของแผงเพื่อน): ลองกว้างสุดก่อน ลดลงทีละขั้นจนเจอที่ที่ "ลงตัวและไม่ทับ HUD" (pickSlot) · ไม่เจอเลย → ทางถอยเดิม (pickWindowSlot)
 * ต่างจาก pickWindowSlot ที่เลือกช่องบนสุดก่อนแล้วค่อยแคบลง (ได้แผงแคบสูงทั้งที่ล่างการ์ดมินิแมพมีที่กว้างพอ)
 */
export function pickWideWindowSlot(width: number, minH: number, extraStack: readonly string[] = []): Slot {
  const ws = [...new Set([width, 480, 420, 380, 340, 300].filter((w) => w <= width))];
  for (const w of ws) { const s = pickSlot(w, minH, extraStack); if (s.fits) return s; }
  const crit: Rect[] = [];
  for (const id of CRITICAL) { const r = rectOf(document.getElementById(id)); if (r) crit.push(r); }
  for (const s of extraStack) { const r = rectOf(document.querySelector(s)); if (r) crit.push(r); }
  for (const w of [...ws, 270, 240].filter((w) => w <= width)) { const a = freeRect(crit, innerWidth, innerHeight, [w], minH, 12 + safeLeft()); if (a?.fits) return a; }
  return pickWindowSlot(width, minH, extraStack);
}

/** HUD มือถือกะทัดรัด: กรอบสมาชิกปาร์ตี้วางใต้ป้ายเควส (แถวเดียวกับปุ่มแชท) ไม่ทับสิ่งใด — ที่ใต้ป้าย/ปุ่มแชทก่อน ไม่พอ → ข้างขวาป้ายเควส
 *  คืน avail = ความสูงที่ว่างจริงจาก top ถึงสิ่งกีดขวางด้านล่างที่ใกล้สุด · null = ไม่เจอที่สูง ≥ minH เลย (ผู้เรียกถอยไป pickSlot เดิม) */
export interface CompactSlot { left: number; top: number; width: number; avail: number }
const COMPACT_OBSTACLES = ["#hud-card .hc", "#vipBadge", "#exp-event", "#ch-exp", "#coin-menu", "#cm-panel:not([hidden])", "#minimap-wrap", "#ch-chip", "#hud-status", "#status-bar", "#chat-coin", "#qa-track", "#quest-guide", "#minimap-name", "#joystick", "#attack-btn", "#auto-btn", "#ch-chat.show", "#chat", "#skill-bar .skill-btn"];
export function compactObstacles(): Rect[] {
  const out: Rect[] = [];
  for (const sel of COMPACT_OBSTACLES) for (const e of Array.from(document.querySelectorAll(sel))) { const r = rectOf(e); if (r) out.push(r); }
  return out;
}
export function compactPartySlot(width: number, want: number, minH: number): CompactSlot | null {
  const GAP = 6, vw = innerWidth, vh = innerHeight, edge = 8 + safeLeft();
  const obs = compactObstacles();
  const q = rectOf(document.getElementById("qa-track")) ?? rectOf(document.getElementById("quest-guide")), coin = rectOf(document.getElementById("chat-coin"));
  const exp = rectOf(document.getElementById("ch-exp")), card = rectOf(document.querySelector("#hud-card .hc"));
  const row = Math.max(q?.[3] ?? 0, coin?.[3] ?? 0, exp?.[3] ?? 0, card?.[3] ?? 0);   // ใต้แถวบน (การ์ด · EXP · ปุ่มแชท · ป้ายเควส)
  const cands: Array<[number, number]> = [[edge, row + GAP]];   // A: ใต้ป้ายเควส/ปุ่มแชท ชิดซ้าย
  if (q) cands.push([q[0], q[3] + GAP]);                        // C: ตรงใต้ป้ายเควส (ชิดซ้ายป้าย) — จอแนวนอนที่ใต้ปุ่มแชทเตี้ยเกินไป
  if (coin) cands.push([coin[2] + GAP, Math.max(q?.[3] ?? 0, exp?.[3] ?? 0, card?.[3] ?? 0) + GAP]);   // A2: ข้างขวาปุ่มแชท ใต้การ์ด/EXP/ป้ายเควส (จอเตี้ยที่ใต้ปุ่มแชทไม่พอ)
  if (q) cands.push([q[2] + GAP, q[1]]);                        // B: ข้างขวาป้ายเควส
  // ตัวเลือกเสริม (ใช้เมื่อที่ข้างบนไม่พอ เช่น แชทจริงกางอยู่กลางคอลัมน์): ชิดซ้ายใต้ขอบล่างของสิ่งกีดขวางแต่ละชิ้น เรียงจากบนลงล่าง
  for (const y of [...new Set(obs.map((o) => Math.round(o[3] + GAP)))].sort((a, b) => a - b)) if (y > row) cands.push([edge, y]);
  let best: (CompactSlot & { fits: boolean }) | null = null;
  for (const [x, y] of cands) {
    let w = Math.min(width, vw - x - 8);
    for (const o of obs) if (o[0] >= x && o[3] > y && o[1] < y + minH) w = Math.min(w, o[0] - GAP - x);   // สิ่งกีดขวางทางขวาในช่วงความสูงขั้นต่ำ → ลดความกว้าง (ที่อยู่ต่ำกว่านั้นคุมที่ขอบล่างแทน)
    if (w < 140) continue;
    if (obs.some((o) => !(o[2] <= x || o[0] >= x + w) && o[3] > y && o[1] < y + 1)) continue;   // จุดเริ่มทับสิ่งกีดขวางอยู่แล้ว
    let bottom = vh - 12; for (const o of obs) if (!(o[2] <= x || o[0] >= x + w) && o[1] >= y) bottom = Math.min(bottom, o[1] - GAP);
    const c = { left: Math.round(x), top: Math.round(y), width: Math.round(w), avail: Math.floor(bottom - y), fits: bottom - y >= want };
    if (c.fits) return c;
    if (!best || c.avail > best.avail) best = c;
  }
  return best && best.avail >= minH ? best : null;
}
