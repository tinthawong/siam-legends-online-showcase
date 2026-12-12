// ตัวอย่างสกินอาวุธลอยกระทง (ปุ่ม "ดูตัวอย่าง" ในร้านกิจกรรมลอยกระทง): ตัวละครดาบคู่ตัวอย่าง + เอฟเฟกต์ที่อาวุธ (weaponSkin/weaponFx.ts) + เลขดาเมจชุดสกินเด้งเป็นระยะ (ทุก 3 ครั้งเป็นคริ พร้อมลายหลังเลขคริ weaponSkin/damageSkin.ts)
// ภาพตัวละคร/มาสก์อาวุธ ใช้ชุดเดียวกับลองใส่ฮาโลวีน (ui/halloween/ev/tryon/tr_dual_a.png + _m.png · 8 ทิศ ช่องละ 64×64) ไม่โหลดแผ่นใหญ่ของแพ็ก
// CSS ขอบเขตเฉพาะ: ราก #lkwsp · คลาสขึ้นต้น lkw- · ใส่ครั้งเดียว · ใช้ได้ทั้ง PC / มือถือแนวตั้ง / มือถือแนวนอน
import { WEAPON_SKINS } from "../../../shared/mallConfig";
import { PAD, WEAPON_THEMES, WeaponFx, prepareFrame, type WFrame } from "../weaponSkin/weaponFx";
import { DAMAGE_SKINS, drawCritDeco, fmtDamage, newSkinPart, renderSkinGlyphs, skinGlyphPal, stepSkinPart, type SkinPart, type SkinRect } from "../weaponSkin/damageSkin";

/** คำอธิบายต่อธีม (event_data.json weaponSkins.names: คำอธิบาย + ลายเลขคริ) */
const DESC: Record<string, [string, string]> = {
  loy_moon: ["อาวุธเงินนวลแสงจันทร์ + เลขดาเมจจันทร์เต็มดวง", "คริติคอล: พระจันทร์เต็มดวงขึ้นหลังเลข"],
  loy_lantern: ["อาวุธไฟส้มทอง โคมลอยจิ๋ว + เลขดาเมจโคมลอย", "คริติคอล: โคมลอยพุ่งเหนือเลข"],
  loy_candle: ["อาวุธทองลายไหม ดาวเรืองบาน + เลขดาเมจดาวเรือง", "คริติคอล: ดอกดาวเรืองบานรอบเลข"],
  loy_river: ["อาวุธคลื่นน้ำสีฟ้า + เลขดาเมจระลอกน้ำ", "คริติคอล: ระลอกน้ำแผ่ใต้เลข"],
  loy_leaf: ["อาวุธลายใบตอง ดาวเรืองร่วง + เลขดาเมจกระทง", "คริติคอล: กระทงจุดเทียนรองใต้เลข"],
};
const T = "/ui/halloween/ev/tryon/";
const FW = 64;                 // ขนาดช่องเฟรมตัวละคร
const S = 3;                   // พิกเซลจอต่อพิกเซลภาพ
const LW = 100, LH = 136;      // ขนาดฉาก (พิกเซลภาพ) · ผ้าใบ = LW*S × LH*S
const CX = LW / 2, TOP = LH - FW - 4;   // ตำแหน่งตัวละคร (กลาง / ขอบบนเฟรม)
const NUM_EVERY = 1.1;         // เลขดาเมจขึ้นทุกกี่วินาที

const CSS = `
#lkwsp{position:fixed;inset:0;z-index:4000;display:flex;align-items:center;justify-content:center;padding:max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));background:rgba(6,8,22,.72);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);font-family:'Sarabun','Kanit','Noto Sans Thai',system-ui,sans-serif;font-weight:600;color:#fff4dc;box-sizing:border-box;animation:lkw-in .18s ease-out}
#lkwsp *{box-sizing:border-box}
@keyframes lkw-in{from{opacity:0}to{opacity:1}}
#lkwsp .lkw-card{position:relative;width:min(420px,100%);max-height:100%;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px 16px 14px;border-radius:16px;background:linear-gradient(180deg,#1d2350 0%,#121633 60%,#0d1026 100%);border:2px solid #e9bd55;box-shadow:0 0 0 1px #6a3a10 inset,0 12px 36px rgba(0,0,0,.6),0 0 28px var(--lkw-ac,rgba(255,190,90,.35))}
#lkwsp .lkw-x{position:absolute;top:8px;right:8px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(233,189,85,.6);background:rgba(0,0,0,.35);color:#ffe7a8;font:700 20px/1 'Sarabun',system-ui,sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}
#lkwsp .lkw-x:hover{background:rgba(233,189,85,.25)}
#lkwsp .lkw-stage{position:relative;flex:none;border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 50% 38%,var(--lkw-ac,rgba(255,190,90,.35)) 0%,rgba(30,36,84,.0) 58%),linear-gradient(180deg,#0b0f2e 0%,#1a2160 64%,#16306a 64.5%,#0f2350 100%);border:1px solid rgba(233,189,85,.45)}
#lkwsp .lkw-cv{display:block;width:min(${LW * S}px,72vw);height:auto;aspect-ratio:${LW}/${LH};image-rendering:pixelated;image-rendering:crisp-edges}
#lkwsp .lkw-rot{position:absolute;top:50%;transform:translateY(-50%);width:32px;height:44px;border:none;border-radius:8px;background:rgba(0,0,0,.35);color:#ffe7a8;font:700 22px/1 'Sarabun',system-ui,sans-serif;cursor:pointer;padding:0}
#lkwsp .lkw-rot:hover{background:rgba(233,189,85,.3)}
#lkwsp .lkw-l{left:4px}#lkwsp .lkw-r{right:4px}
#lkwsp .lkw-info{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;min-width:0;width:100%}
#lkwsp .lkw-t{margin:0;padding:0 30px;font-size:19px;font-weight:700;line-height:1.4;color:#ffe08a;text-shadow:0 2px 0 #5a1e08,0 0 10px rgba(255,170,60,.45)}
#lkwsp .lkw-d{margin:0;font-size:14px;line-height:1.5;color:#f4ead2}
#lkwsp .lkw-c{margin:0;font-size:13px;line-height:1.45;color:#ffcf7a}
#lkwsp .lkw-h{margin:0;font-size:12px;line-height:1.4;color:rgba(244,234,210,.62)}
#lkwsp .lkw-ok{margin-top:4px;min-width:140px;height:40px;padding:0 22px;border-radius:20px;border:1px solid #6a3a10;background:linear-gradient(180deg,#ffd774,#e9a23a);color:#3a1a04;font:700 15px/1 'Sarabun',system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 0 #7a4a12}
#lkwsp .lkw-ok:active{transform:translateY(1px);box-shadow:none}
@media (orientation:landscape) and (max-height:520px){
  #lkwsp .lkw-card{width:min(640px,100%);flex-direction:row;align-items:center;gap:14px;padding:12px 14px}
  #lkwsp .lkw-cv{width:auto;height:min(${LH * S}px,calc(100vh - 56px));height:min(${LH * S}px,calc(100dvh - 56px))}
  #lkwsp .lkw-info{flex:1;align-items:flex-start;text-align:left}
  #lkwsp .lkw-t{padding:0 34px 0 0}
  #lkwsp .lkw-ok{align-self:flex-start}
}
@media (max-width:360px){#lkwsp .lkw-t{font-size:17px}#lkwsp .lkw-d{font-size:13px}}
`;

const ld = (u: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
let sheet: Promise<[HTMLImageElement, HTMLImageElement]> | null = null;
const loadSheet = () => (sheet ??= Promise.all([ld(`${T}tr_dual_a.png`), ld(`${T}tr_dual_a_m.png`)]).catch((e) => { sheet = null; throw e; }));
const cvs = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

interface Num { img: HTMLCanvasElement; crit: boolean; age: number; life: number; dx: number; x: number; y: number; parts: SkinPart[] }
let close: (() => void) | null = null;

/** เปิดหน้าต่างตัวอย่างสกินอาวุธลอยกระทง · kind = loy_leaf / loy_river / loy_candle / loy_lantern / loy_moon (หรือรหัสไอเทม wskin_loy_x_item) */
export function openLoyWskinPreview(kind: string): void {
  kind = String(kind).replace(/^wskin_/, "").replace(/_item(_cb)?$/, "");
  if (!WEAPON_THEMES[kind]) return;
  close?.();
  if (!document.getElementById("lkwsp-css")) { const st = document.createElement("style"); st.id = "lkwsp-css"; st.textContent = CSS; document.head.appendChild(st); }
  const th = WEAPON_THEMES[kind], ds = DAMAGE_SKINS[kind], name = WEAPON_SKINS.find((w) => w.kind === kind)?.name ?? `สกินอาวุธ${th.name}`, [desc, crit] = DESC[kind] ?? ["", ""];
  const ac = th.glow[0];
  const root = document.createElement("div");
  root.id = "lkwsp";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", name);
  root.innerHTML = `<div class="lkw-card" style="--lkw-ac:rgba(${ac[0]},${ac[1]},${ac[2]},.42)">
    <button type="button" class="lkw-x" data-a="x" aria-label="ปิด">×</button>
    <div class="lkw-stage"><canvas class="lkw-cv" width="${LW * S}" height="${LH * S}"></canvas>
      <button type="button" class="lkw-rot lkw-l" data-a="l" aria-label="หมุนตัวละครไปทางซ้าย">‹</button><button type="button" class="lkw-rot lkw-r" data-a="r" aria-label="หมุนตัวละครไปทางขวา">›</button></div>
    <div class="lkw-info"><h3 class="lkw-t">${esc(name)}</h3>${desc ? `<p class="lkw-d">${esc(desc)}</p>` : ""}${crit ? `<p class="lkw-c">${esc(crit)}</p>` : ""}
      <p class="lkw-h">ตัวอย่างบนตัวละครดาบคู่ · เลขทุกครั้งที่ 3 เป็นคริติคอล</p>
      <button type="button" class="lkw-ok" data-a="x">ปิด</button></div></div>`;
  document.body.appendChild(root);
  const cv = root.querySelector<HTMLCanvasElement>(".lkw-cv")!, g = cv.getContext("2d")!;
  g.imageSmoothingEnabled = false;

  let open = true, raf = 0, last = 0, dir = 1, numAcc = 0.5, numSeq = 0;
  let frames: { f: HTMLCanvasElement; wf: WFrame | null }[] = [];
  const nums: Num[] = [];
  const wfx = new WeaponFx(kind, 7);
  /** สี่เหลี่ยมในพิกัดของเลขหนึ่งตัว: จุดกำเนิด (ox, oy) พิกเซลจอ · 1 หน่วย = L พิกเซลจอ */
  const rectAt = (ox: number, oy: number, L: number): SkinRect => (x, y, w, h, c, a) => {
    if (a <= 0) return;
    const X0 = Math.round(ox + x * L), Y0 = Math.round(oy + y * L);
    g.globalAlpha = Math.min(1, a); g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
    g.fillRect(X0, Y0, Math.max(1, Math.round(ox + (x + w) * L) - X0), Math.max(1, Math.round(oy + (y + h) * L) - Y0));
  };

  loadSheet().then(([sI, mI]) => {
    if (!open) return;
    frames = Array.from({ length: Math.max(1, Math.floor(sI.naturalWidth / FW)) }, (_, i) => {
      const f = cvs(FW, FW), m = cvs(FW, FW);
      f.getContext("2d")!.drawImage(sI, i * FW, 0, FW, FW, 0, 0, FW, FW);
      m.getContext("2d")!.drawImage(mI, i * FW, 0, FW, FW, 0, 0, FW, FW);
      return { f, wf: prepareFrame(kind, f, m, FW, FW) };
    });
  }).catch(() => { /* โหลดภาพไม่ได้: แสดงเฉพาะเลขดาเมจ */ });

  const spawnNum = () => {
    if (!ds) return;
    const c = ++numSeq % 3 === 0, v = c ? 3000 + Math.random() * 6000 : 800 + Math.random() * 2400;
    const img = renderSkinGlyphs(fmtDamage(v), skinGlyphPal(ds, c));
    const parts: SkinPart[] = [];
    if (ds.sp) for (let i = 0, n = c ? 14 : 6; i < n; i++) parts.push(newSkinPart(ds, img.width, img.height));
    nums.push({ img, crit: c, age: 0, life: c ? 1.25 : 0.95, dx: (Math.random() - 0.5) * 10, x: CX + (Math.random() - 0.5) * 8, y: TOP + 14, parts });
  };

  const loop = (now: number) => {
    if (!open) return;
    raf = requestAnimationFrame(loop);
    const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0; last = now;
    g.globalAlpha = 1; g.clearRect(0, 0, cv.width, cv.height);
    const fr = frames.length ? frames[((dir % frames.length) + frames.length) % frames.length] : null;
    if (fr) {
      g.drawImage(fr.f, Math.round((CX - FW / 2) * S), TOP * S, FW * S, FW * S);
      wfx.setFrame(fr.wf); wfx.update(dt); wfx.render();
      g.drawImage(wfx.canvas, Math.round((CX - FW / 2 - PAD) * S), (TOP - PAD) * S, wfx.width * S, wfx.height * S);
    }
    numAcc += dt;
    if (numAcc >= NUM_EVERY) { numAcc = 0; spawnNum(); }
    for (const n of nums) {   // ท่าทางเดียวกับ spawnSkinNumber ในเกม: ลอยขึ้น · เด้งแล้วหด (คริแรงกว่า + สั่น) · 70% หลังจาง · คริใหญ่กว่า 1.4 เท่า (ในเกมฟอนต์ 34 เทียบ 24)
      n.age += dt;
      const t = n.age / n.life; if (t >= 1 || !ds) continue;
      const big = n.crit ? 1.4 : 1, L = S * big;   // 1 พิกเซลฟอนต์ = L พิกเซลจอ
      const e = 1 - Math.pow(1 - Math.min(1, t * 1.6), 3), rise = (n.crit ? 14 : 12) * e;
      const pk = Math.min(1, n.age / (n.crit ? 0.18 : 0.1)), sc = 1 + (n.crit ? 0.4 : 0.2) * Math.pow(1 - pk, 3);
      const a = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      const ox = (n.x + (n.dx * Math.min(1, t * 2) * (n.crit ? 0.5 : 1) + (n.crit && n.age < 0.25 ? Math.sin(n.age * 70) * 1.2 : 0)) * big) * S, oy = (n.y - rise * big) * S;
      const r = rectAt(ox, oy, L);
      if (n.crit) drawCritDeco(r, ds, n.age, n.life, 0, 0, n.img.width, n.img.height, sc, Math.max(1, Math.round(L * sc)) / L, a, n.dx);
      for (const p of n.parts) stepSkinPart(r, ds, p, dt, 0, 0, a);
      const w = n.img.width * sc * L, h = n.img.height * sc * L;
      g.globalAlpha = Math.max(0, a);
      g.drawImage(n.img, Math.round(ox - w / 2), Math.round(oy - h / 2), Math.round(w), Math.round(h));
    }
    g.globalAlpha = 1;
    for (let i = nums.length - 1; i >= 0; i--) if (nums[i].age >= nums[i].life) nums.splice(i, 1);
  };
  raf = requestAnimationFrame(loop);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close?.(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); dir--; }
    else if (e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); dir++; }
  };
  const doClose = () => {
    if (!open) return;
    open = false; cancelAnimationFrame(raf);
    window.removeEventListener("keydown", onKey, true);
    root.remove();
    if (close === doClose) close = null;
  };
  close = doClose;
  window.addEventListener("keydown", onKey, true);
  // แตะ/คลิกในหน้าต่างไม่ทะลุไปถึงเกม · แตะพื้นหลังนอกการ์ด = ปิด
  for (const ev of ["pointerdown", "pointerup", "touchstart", "touchend", "wheel", "contextmenu"]) root.addEventListener(ev, (e) => e.stopPropagation(), { passive: ev !== "contextmenu" });
  root.addEventListener("click", (e) => {
    e.stopPropagation();
    const el = e.target as HTMLElement, a = el.closest<HTMLElement>("[data-a]")?.dataset.a;
    if (a === "x" || el === root) doClose();
    else if (a === "l") dir--;
    else if (a === "r") dir++;
  });
  root.querySelector<HTMLButtonElement>(".lkw-ok")?.focus({ preventScroll: true });
}
