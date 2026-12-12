// Siam Pass: ลองใส่ปีกรางวัลขั้น 50 (ปีกหงส์เพลิง 6 สี · ผู้ใช้สั่ง 2026-11-03) บนตัวละครของเรา (ท่ายืนจริง GameScene.previewFrame)
// ทำที่ client อย่างเดียว ไม่ส่งอะไรให้ server · ลองได้ทุกคนแม้ยังไม่มีปีก/ยังไม่ซื้อพรีเมียม · ปิดหน้าต่าง = จบ (ตัวในเกมไม่ถูกแตะ)
// ปีก/เอฟเฟกต์/ตำแหน่ง ชุดเดียวกับในเกม (spassWingFx.ts · spassWings.ts) · ภาพ sprites/wings/spass/<สี>_hi.webp (ละเอียด 2 เท่าของในเกม)
import { SPW_COLORS, SPW_COLOR_INFO, SPW_NAME, type SpwColor } from "../../../shared/spassWing";
import { SpwPainter, drawSpwOn } from "../spassWingFx";
import type { CharFrameFn } from "./wingPreview";

const DIRS = ["south", "south-west", "west", "north-west", "north", "north-east", "east", "south-east"];   // หมุนตามเข็มนาฬิกา เริ่มหันหน้าเข้ากล้อง
const DIR_ANG: Record<string, number> = { south: 0, "south-east": 45, east: 90, "north-east": 135, north: 180, "north-west": 225, west: 270, "south-west": 315 };
const VW = 150, VH = 130, FOOT = 112, Z = 3, WING_H = 77, DRAG_PX = 28;
const painters = new Map<SpwColor, SpwPainter | "loading">();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function painter(c: SpwColor): SpwPainter | null {
  const p = painters.get(c);
  if (p && p !== "loading") return p;
  if (!p) {
    painters.set(c, "loading");
    const im = new Image();
    im.onload = () => { try { painters.set(c, new SpwPainter(im, c)); } catch (e) { console.error("spassWingTry", e); painters.delete(c); } };
    im.onerror = () => painters.delete(c);
    im.src = `/sprites/wings/spass/${c}_hi.webp`;
  }
  return null;
}

/** เปิดหน้าลองใส่ใน host (หน้าต่าง Siam Pass · ใช้กรอบหน้าต่างย่อย .spass-dlgbg เดิม) */
export function openSpwTry(host: HTMLElement, frame: CharFrameFn | undefined, start: SpwColor = "red"): void {
  host.querySelector(".spass-dlgbg")?.remove();
  let color = start, dir = 0, raf = 0;
  const bg = document.createElement("div"); bg.className = "spass-dlgbg";
  bg.innerHTML = `<div class="spass-dlg spass-try" role="dialog" aria-label="ลองใส่${esc(SPW_NAME)}"><h3>ลองใส่ · ${esc(SPW_NAME)}</h3>
    <div class="spass-tryv"><button class="spass-ghost" data-r="-1" aria-label="หมุนซ้าย">‹</button><canvas width="${VW * Z}" height="${VH * Z}" aria-label="ตัวอย่างปีกบนตัวละครของคุณ ลากซ้าย-ขวาเพื่อหมุน"></canvas><button class="spass-ghost" data-r="1" aria-label="หมุนขวา">›</button></div>
    <div class="spass-trycn"></div>
    <div class="spass-trysw" role="radiogroup" aria-label="สีปีก">${SPW_COLORS.map((c) => `<button data-c="${c}" role="radio" style="--c0:${SPW_COLOR_INFO[c].main};--c1:${SPW_COLOR_INFO[c].light}"><img src="/sprites/wings/spass/${c}.webp" alt=""><span>${SPW_COLOR_INFO[c].th}</span></button>`).join("")}</div>
    <p class="spass-note">${frame ? "ลากซ้าย-ขวาเพื่อหมุน · " : ""}ลองดูเท่านั้น ตัวละครในเกมไม่เปลี่ยน · ได้ปีกแล้วเปลี่ยนสีได้ฟรีที่กระเป๋า</p>
    <div class="spass-row"><button class="spass-nob" data-n>ปิด</button></div></div>`;
  const cv = bg.querySelector("canvas")!, g = cv.getContext("2d")!;
  const cn = bg.querySelector<HTMLElement>(".spass-trycn")!;
  const sync = () => {
    cn.textContent = `สี${SPW_COLOR_INFO[color].th}`;
    bg.querySelectorAll<HTMLElement>("[data-c]").forEach((b) => { const on = b.dataset.c === color; b.classList.toggle("spass-on", on); b.setAttribute("aria-checked", String(on)); });
  };
  const turn = (n: number) => { dir = (dir + n + DIRS.length) % DIRS.length; };
  bg.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === bg || t.closest("[data-n]")) { bg.remove(); return; }
    const r = t.closest<HTMLElement>("[data-r]"); if (r) { turn(Number(r.dataset.r)); return; }
    const c = t.closest<HTMLElement>("[data-c]"); if (c) { color = c.dataset.c as SpwColor; sync(); }
  });
  let x0: number | null = null;
  cv.addEventListener("pointerdown", (e) => { x0 = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", (e) => { if (x0 === null) return; const d = e.clientX - x0; if (Math.abs(d) >= DRAG_PX) { turn(d > 0 ? -1 : 1); x0 = e.clientX; } });
  const up = () => { x0 = null; };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);

  const draw = (now: number) => {
    const t = now / 1000, d = DIRS[dir], th = (DIR_ANG[d] ?? 0) * Math.PI / 180, f = frame?.(d, now) ?? null;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    // เงาใต้เท้า
    g.fillStyle = "rgba(0,0,0,.28)"; g.beginPath(); g.ellipse((VW / 2) * Z, FOOT * Z, 15 * Z, 4 * Z, 0, 0, 7); g.fill();
    // ตำแหน่งปีกแบบในเกม (spassWings.ts): กรอบตัว = เฟรมท่ายืน · กึ่งกลางปีกระดับอก · สูง 77 px
    const dh = f ? f.sh : 64, top = FOOT - (f ? f.foot : 56) + dh * 0.1, hh = dh * 0.83;
    const cx = VW / 2 - Math.sin(th) * 7.8, cy = top + hh * 0.36 + 6.2, sx = Math.max(0.2, Math.abs(Math.cos(th))), front = Math.cos(th) < -0.2;
    const p = painter(color);
    const wing = () => { if (p) drawSpwOn(g, p, t, cx * Z, cy * Z, WING_H * Z, sx); };
    const body = () => {
      if (!f) return;
      const L = Math.round(VW / 2 - f.sw / 2), T = Math.round(FOOT - f.foot);
      g.save(); g.imageSmoothingEnabled = false;
      if (f.flip) { g.translate((L * 2 + f.sw) * Z, 0); g.scale(-1, 1); }
      g.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, L * Z, T * Z, f.sw * Z, f.sh * Z);
      g.restore();
    };
    g.imageSmoothingEnabled = true;
    if (front) { body(); wing(); } else { wing(); body(); }
  };
  const loop = (now: number) => {
    if (!bg.isConnected) { raf = 0; return; }   // ปิดหน้าลองใส่/ปิดหน้าต่าง Siam Pass = หยุดวาด
    try { draw(now); } catch (e) { console.error("spassWingTry", e); }
    raf = requestAnimationFrame(loop);
  };
  sync();
  host.appendChild(bg);
  raf = requestAnimationFrame(loop);
  void raf;
}
