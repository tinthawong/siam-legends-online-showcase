// Siam Pass ฤดู 2 หน้าลองใส่ แท็บ "ฉายา/กรอบชื่อ" (แพ็ก river_title_namebar 2026-12-03) · ทำที่ client อย่างเดียว ไม่ส่งอะไรให้ server · ลองได้ทุกคน
// ซ้าย: ตัวละครของเรา (ท่ายืน หมุน 8 ทิศ) + กรอบชื่อสายน้ำ (ชื่อเรา) + ป้ายฉายาเจ้ามหานที ขนาดเท่าในแมพ (ซูม 2) เรียง ตัวละคร → กรอบชื่อ → ฉายา แบบในเกม
// ขวา: ป้ายใหญ่ (ภาพ -600) ของทั้งสองชิ้น + ขั้นรางวัล · ลงทะเบียนกับ spassTry (registerSpassTry) ตอนโหลดหน้าต่าง Siam Pass (main.ts)
import { RIVER_NAMEBAR, RIVER_NAMEBAR_W, RIVER_TITLE, RIVER_TITLE_ACH_ID } from "../../../shared/riverTitles";
import S2 from "../../../shared/data/siam_pass_s2.json";
import { strokeShadow, titlePlateHtml } from "./titlePlate";
import { registerSpassTry, type SpTryCtx } from "./spassTry";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const DIRS = ["south", "south-west", "west", "north-west", "north", "north-east", "east", "south-east"];
/** พื้นที่ตัวละคร (CSS px) · Z = ซูมแบบในเกม · R = ความละเอียดแคนวาส */
const CW = 220, CH = 136, FOOT = 124, Z = 2, R = 2, DRAG_PX = 28;

/** ขั้นรางวัลของไอเทม (จาก siam_pass_s2.json · ไม่พบ = 0) */
const tierOf = (item: string): number => {
  for (const t of (S2 as unknown as { rewards: { tier: number; free?: { item?: string }; premium?: { item?: string } }[] }).rewards ?? []) {
    if (t.premium?.item === item || t.free?.item === item) return t.tier;
  }
  return 0;
};

let ctxM: CanvasRenderingContext2D | null = null;
/** ขนาดตัวอักษรชื่อให้อยู่ในช่องข้อความ (Sarabun ตัวหนา) */
function fitFs(text: string, maxW: number, maxFs: number): number {
  ctxM ??= document.createElement("canvas").getContext("2d");
  if (!ctxM) return maxFs;
  ctxM.font = `800 ${maxFs}px Sarabun, sans-serif`;
  const w = ctxM.measureText(text).width;
  return w > maxW ? Math.max(maxFs * 0.5, (maxFs * maxW) / w) : maxFs;
}
/** HTML กรอบชื่อสายน้ำ (ภาพเดียว ไม่ยืด · ชื่อที่ช่องข้อความ textCenter) · w = ความกว้าง px · big = ภาพ -600 */
export function riverNamebarHtml(name: string, w: number, big = false): string {
  const tx = RIVER_NAMEBAR.text, h = w * RIVER_NAMEBAR.ar, slot = (tx.x[1] - tx.x[0]) * w, fs = fitFs(name, slot, tx.h * h * 0.95);
  const img = `/ui/nameplate/np-river-${big || w > 200 ? "l" : "s"}.webp`;
  return `<span class="rvt-np" style="width:${w}px;aspect-ratio:${(1 / RIVER_NAMEBAR.ar).toFixed(4)};background-image:url(${img})"><b style="left:${(tx.x[0] * 100).toFixed(1)}%;right:${((1 - tx.x[1]) * 100).toFixed(1)}%;top:${(tx.cy * 100).toFixed(1)}%;font-size:${fs.toFixed(1)}px;color:${esc(tx.color)};text-shadow:${strokeShadow(tx.stroke, tx.glow)}">${esc(name)}</b></span>`;
}

const CSS = `
#spass-ov .rvt{display:grid;grid-template-columns:minmax(0,260px) minmax(0,1fr);gap:12px 16px;align-items:start}
#spass-ov .rvt-l{display:grid;justify-items:center;gap:6px}
#spass-ov .rvt-stage{position:relative;width:${CW}px;height:234px;border-radius:12px;background:radial-gradient(ellipse at 50% 40%,#14407a,#061630 75%);box-shadow:inset 0 0 0 2px #c9ab76;overflow:hidden;touch-action:none;cursor:grab}
#spass-ov .rvt-stage canvas{position:absolute;left:0;top:0;width:${CW}px;height:${CH}px}
#spass-ov .rvt-under{position:absolute;left:0;right:0;top:${FOOT + 8}px;display:flex;flex-direction:column;align-items:center;pointer-events:none}
#spass-ov .rvt-under .tplate{margin-top:-2px}
#spass-ov .rvt-rot{display:flex;gap:8px;align-items:center}
#spass-ov .rvt-r{display:grid;gap:10px}
#spass-ov .rvt-it{display:grid;justify-items:center;gap:4px;padding:10px 8px;background:var(--paper);box-shadow:inset 0 0 0 1.5px var(--rule);border-radius:12px;text-align:center}
#spass-ov .rvt-it>b{font-size:14px;color:#7a1a0c}#spass-ov .rvt-it>small{font-size:12px;color:var(--ink-2)}
#spass-ov .rvt-big{width:100%;display:flex;justify-content:center}
.rvt-np{position:relative;display:inline-block;flex:none;background:center/100% 100% no-repeat;font-family:Sarabun,sans-serif;line-height:1.2;pointer-events:none;vertical-align:middle}
.rvt-np>b{position:absolute;transform:translateY(-50%);text-align:center;white-space:nowrap;font-weight:800;letter-spacing:.01em}
@media (max-width:560px){#spass-ov .rvt{grid-template-columns:minmax(0,1fr)}#spass-ov .rvt-l{justify-self:center}}
`;
let injected = false;
function inject() {
  if (injected) return;
  injected = true;
  const st = document.createElement("style"); st.id = "river-title-try-css"; st.textContent = CSS; document.head.appendChild(st);
}

function riverTab(ctx: SpTryCtx, myName: () => string): () => void {
  inject();
  const name = myName() || "ชื่อตัวละคร";
  let dir = 0, np = true, tt = true, raf = 0;
  const bigW = 300;
  ctx.body.innerHTML = `<div class="rvt">
    <div class="rvt-l">
      <div class="rvt-stage" aria-label="ตัวอย่างกรอบชื่อและฉายาบนตัวละครของคุณ ลากซ้าย-ขวาเพื่อหมุน"><canvas width="${CW * R}" height="${CH * R}"></canvas><div class="rvt-under"></div></div>
      <div class="rvt-rot"><button class="spass-ghost" data-r="-1" aria-label="หมุนซ้าย">‹</button><span class="spt-mtog" style="margin:0"><button data-t="np">กรอบชื่อ</button><button data-t="tt">ฉายา</button></span><button class="spass-ghost" data-r="1" aria-label="หมุนขวา">›</button></div>
    </div>
    <div class="rvt-r">
      <div class="rvt-it"><div class="rvt-big">${riverNamebarHtml(name, bigW, true).replace(`width:${bigW}px`, `width:min(${bigW}px, 100%)`)}</div><b>${esc(RIVER_NAMEBAR.name)}</b><small>รางวัลพรีเมียมขั้น ${tierOf(RIVER_NAMEBAR.item)} · กดใช้ในกระเป๋า (แท็บมอล) เพื่อใส่/ถอด</small></div>
      <div class="rvt-it"><div class="rvt-big">${(titlePlateHtml(RIVER_TITLE_ACH_ID, bigW, true) ?? "").replace(`width:${bigW}px`, `width:min(${bigW}px, 100%)`)}</div><b>ฉายา ${esc(RIVER_TITLE.name)}</b><small>รางวัลพรีเมียมขั้น ${tierOf(RIVER_TITLE.item)} · ใช้ไอเทมแล้วอยู่ในหน้าความสำเร็จ หมวด Siam Pass</small></div>
    </div>
  </div>
  <p class="spass-note">ฉายาและกรอบชื่อไว้โชว์ ไม่เพิ่มพลัง · ผู้เล่นทุกคนเห็น · แสงวิ่งบนป้ายฉายาปิดได้ในตั้งค่า · ลองดูเท่านั้น</p>`;
  const stage = ctx.body.querySelector<HTMLElement>(".rvt-stage")!, cv = stage.querySelector("canvas")!, g = cv.getContext("2d")!, under = stage.querySelector<HTMLElement>(".rvt-under")!;
  const sync = () => {
    under.innerHTML = (np ? riverNamebarHtml(name, RIVER_NAMEBAR_W) : `<span style="font:800 14px Sarabun,sans-serif;color:#fff;text-shadow:${strokeShadow("#1b0f08")};padding:6px 0">${esc(name)}</span>`) + (tt ? titlePlateHtml(RIVER_TITLE_ACH_ID, 140) ?? "" : "");
    ctx.body.querySelectorAll<HTMLElement>("[data-t]").forEach((b) => { const on = b.dataset.t === "np" ? np : tt; b.classList.toggle("spass-on", on); b.setAttribute("aria-pressed", String(on)); });
  };
  const turn = (n: number) => { dir = (dir + n + DIRS.length) % DIRS.length; };
  const onClick = (e: Event) => {
    const t = e.target as HTMLElement;
    const r = t.closest<HTMLElement>("[data-r]"); if (r) { turn(Number(r.dataset.r)); return; }
    const b = t.closest<HTMLElement>("[data-t]"); if (b) { if (b.dataset.t === "np") np = !np; else tt = !tt; sync(); }
  };
  ctx.body.addEventListener("click", onClick);
  let x0: number | null = null;
  stage.addEventListener("pointerdown", (e) => { x0 = e.clientX; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener("pointermove", (e) => { if (x0 === null) return; const d = e.clientX - x0; if (Math.abs(d) >= DRAG_PX) { turn(d > 0 ? -1 : 1); x0 = e.clientX; } });
  const up = () => { x0 = null; };
  stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
  const draw = (now: number) => {
    const f = ctx.charFrame?.(DIRS[dir], now) ?? null, k = Z * R;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.ellipse((CW / 2) * R, FOOT * R, 11 * k, 3 * k, 0, 0, 7); g.fill();
    if (!f) return;
    const L = CW / 2 - (f.sw * Z) / 2, T = FOOT - f.foot * Z;
    g.save(); g.imageSmoothingEnabled = false;
    if (f.flip) { g.translate((L * 2 + f.sw * Z) * R, 0); g.scale(-1, 1); }
    g.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, Math.round(L * R), Math.round(T * R), f.sw * k, f.sh * k);
    g.restore();
  };
  const loop = (now: number) => {
    if (!cv.isConnected) { raf = 0; return; }
    try { draw(now); } catch (e) { console.error("riverTitleTry", e); }
    raf = requestAnimationFrame(loop);
  };
  sync();
  if (document.fonts?.ready) void document.fonts.ready.then(() => { if (cv.isConnected) sync(); });   // Sarabun โหลดเสร็จ: วัดชื่อใหม่
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); ctx.body.removeEventListener("click", onClick); };
}

/** ลงทะเบียนแท็บ "ฉายา/กรอบชื่อ" ของหน้าลองใส่ Siam Pass · myName = ชื่อตัวละครเรา */
export function registerRiverTitleTry(myName: () => string): void { registerSpassTry("title", (ctx) => riverTab(ctx, myName)); }
