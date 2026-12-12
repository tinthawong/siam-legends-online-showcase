// Siam Pass ฤดู 2: หน้าลองใส่ (แพ็ก siam_pass_s2_river "หน้าพาส: แท็บลองใส่") · ทำที่ client อย่างเดียว ไม่ส่งอะไรให้ server · ลองได้ทุกคน
// แท็บ: ปีก (ปีกสายน้ำ 4 สีบนตัวละครของเรา หมุน 8 ทิศ) · สัตว์ขี่ · ฉายา/กรอบชื่อ · สกินอาวุธ · การ์ด (การ์ดปลาอานนท์ใบใหญ่ เอียงตามเมาส์/นิ้ว)
// แท็บสัตว์ขี่/ฉายา/กรอบชื่อ/สกินอาวุธ: ระบบจริงมากับแพ็กแยก (anon_mount / river_title_namebar / skin_wave_reward) ให้ลงทะเบียนตัววาดด้วย registerSpassTry()
//   ยังไม่ลงทะเบียน = แสดงไอคอนรางวัล + "เร็ว ๆ นี้"
import S2 from "../../../shared/data/siam_pass_s2.json";
import { ITEMS } from "../../../shared/items";
import { SW2_BONUS_TEXT, SW2_COLORS, SW2_COLOR_INFO, SW2_NAME, type Sw2Color } from "../../../shared/spassWing";
import { Sw2Painter, Sw2Sim, drawSw2On, drawSw2Water } from "../spassWing2Fx";
import type { CharFrameFn } from "./wingPreview";

export type SpTryTab = "wing" | "mount" | "title" | "skin" | "card";
export interface SpTryCtx { body: HTMLElement; charFrame?: CharFrameFn }
/** ตัววาดแท็บ (คืนฟังก์ชันเก็บกวาดตอนเปลี่ยนแท็บ/ปิดหน้าต่าง) */
export type SpTryRenderer = (ctx: SpTryCtx) => (() => void) | void;
const EXT = new Map<SpTryTab, SpTryRenderer>();
/** ระบบสัตว์ขี่/ฉายา/กรอบชื่อ/สกินอาวุธ ลงทะเบียนหน้าลองใส่ของตัวเองที่นี่ */
export function registerSpassTry(tab: SpTryTab, r: SpTryRenderer): void { EXT.set(tab, r); }

const TABS: readonly { k: SpTryTab; label: string }[] = [
  { k: "wing", label: "ปีก" }, { k: "mount", label: "สัตว์ขี่" }, { k: "title", label: "ฉายา/กรอบชื่อ" }, { k: "skin", label: "สกินอาวุธ" }, { k: "card", label: "การ์ด" },
];
/** รหัสไอเทมรางวัล → แท็บลองใส่ (ไม่ใช่ของลองใส่ = null) */
export function spTryTabOf(item: string | undefined, wing: boolean): SpTryTab | null {
  if (wing) return "wing";
  if (!item) return null;
  if (item === "mount_anon") return "mount";
  if (item === "namebar_river" || item === "title_lord_river") return "title";
  if (item === "skin_wave_weapon") return "skin";
  if (item.replace(/_cb$/, "") === S2.card.item) return "card";
  return null;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const DIRS = ["south", "south-west", "west", "north-west", "north", "north-east", "east", "south-east"];
const DIR_ANG: Record<string, number> = { south: 0, "south-east": 45, east: 90, "north-east": 135, north: 180, "north-west": 225, west: 270, "south-west": 315 };
const VW = 150, VH = 140, FOOT = 112, Z = 3, WING_H = 66, DRAG_PX = 28;
const painters = new Map<Sw2Color, Sw2Painter | "loading">();
function painter(c: Sw2Color): Sw2Painter | null {
  const p = painters.get(c);
  if (p && p !== "loading") return p;
  if (!p) {
    painters.set(c, "loading");
    const im = new Image();
    im.onload = () => { try { painters.set(c, new Sw2Painter(im, c, true)); } catch (e) { console.error("spassTry", e); painters.delete(c); } };
    im.onerror = () => painters.delete(c);
    im.src = `/sprites/wings/spass2/${c}_hi.webp`;
  }
  return null;
}

/** แท็บปีก: ตัวละครของเรา + ปีกสายน้ำ (ตำแหน่ง/ขนาดแบบในเกม spassWings2.ts) */
function wingTab(ctx: SpTryCtx): () => void {
  let color: Sw2Color = "sapphire", dir = 0, raf = 0, last = -1;
  const sim = new Sw2Sim(90);
  ctx.body.innerHTML = `<div class="spass-tryv"><button class="spass-ghost" data-r="-1" aria-label="หมุนซ้าย">‹</button><canvas width="${VW * Z}" height="${VH * Z}" aria-label="ตัวอย่างปีกบนตัวละครของคุณ ลากซ้าย-ขวาเพื่อหมุน"></canvas><button class="spass-ghost" data-r="1" aria-label="หมุนขวา">›</button></div>
    <div class="spass-trycn"></div>
    <div class="spass-trysw spt-sw4" role="radiogroup" aria-label="สีปีก">${SW2_COLORS.map((c) => `<button data-c="${c}" role="radio" style="--c0:${SW2_COLOR_INFO[c].c[0]};--c1:${SW2_COLOR_INFO[c].c[1]}"><img src="/sprites/wings/spass2/${c}.webp" alt=""><span>${esc(SW2_COLOR_INFO[c].th)}</span></button>`).join("")}</div>
    <p class="spass-note">${esc(SW2_BONUS_TEXT)} · ฝังสมุดปีกได้ (ทอง)<br>${ctx.charFrame ? "ลากซ้าย-ขวาเพื่อหมุน · " : ""}ลองดูเท่านั้น ได้ปีกแล้วเปลี่ยนสีได้ฟรีที่กระเป๋า</p>`;
  const cv = ctx.body.querySelector("canvas")!, g = cv.getContext("2d")!, cn = ctx.body.querySelector<HTMLElement>(".spass-trycn")!;
  const sync = () => {
    cn.textContent = `${SW2_NAME} · ${SW2_COLOR_INFO[color].th}`;
    ctx.body.querySelectorAll<HTMLElement>("[data-c]").forEach((b) => { const on = b.dataset.c === color; b.classList.toggle("spass-on", on); b.setAttribute("aria-checked", String(on)); });
  };
  const turn = (n: number) => { dir = (dir + n + DIRS.length) % DIRS.length; };
  const onClick = (e: Event) => {
    const t = e.target as HTMLElement;
    const r = t.closest<HTMLElement>("[data-r]"); if (r) { turn(Number(r.dataset.r)); return; }
    const c = t.closest<HTMLElement>("[data-c]"); if (c) { color = c.dataset.c as Sw2Color; sim.parts = []; sync(); }
  };
  ctx.body.addEventListener("click", onClick);
  let x0: number | null = null;
  cv.addEventListener("pointerdown", (e) => { x0 = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", (e) => { if (x0 === null) return; const d = e.clientX - x0; if (Math.abs(d) >= DRAG_PX) { turn(d > 0 ? -1 : 1); x0 = e.clientX; } });
  const up = () => { x0 = null; };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  const draw = (now: number) => {
    const t = now / 1000, dt = last < 0 ? 0 : (now - last) / 1000, d = DIRS[dir], th = (DIR_ANG[d] ?? 0) * Math.PI / 180, f = ctx.charFrame?.(d, now) ?? null;
    last = now;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = "rgba(0,0,0,.28)"; g.beginPath(); g.ellipse((VW / 2) * Z, FOOT * Z, 15 * Z, 4 * Z, 0, 0, 7); g.fill();
    const dh = f ? f.sh : 64, top = FOOT - (f ? f.foot : 56) + dh * 0.1, hh = dh * 0.83;
    const cx = VW / 2 - Math.sin(th) * 7.8, cy = top + hh * 0.36 + 6.2 - 5.5, sx = Math.max(0.2, Math.abs(Math.cos(th))), front = Math.cos(th) < -0.2;
    const p = painter(color);
    if (p) sim.step(p, dt, t);
    const wing = () => { if (p) drawSw2On(g, p, t, cx * Z, cy * Z, WING_H * Z, sx); };
    const water = () => { if (p) drawSw2Water(g, p, sim, t, cx * Z, cy * Z, WING_H * Z, sx, (top + hh) * Z); };
    const body = () => {
      if (!f) return;
      const L = Math.round(VW / 2 - f.sw / 2), T = Math.round(FOOT - f.foot);
      g.save(); g.imageSmoothingEnabled = false;
      if (f.flip) { g.translate((L * 2 + f.sw) * Z, 0); g.scale(-1, 1); }
      g.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, L * Z, T * Z, f.sw * Z, f.sh * Z);
      g.restore();
    };
    g.imageSmoothingEnabled = true;
    if (front) { body(); wing(); water(); } else { water(); wing(); body(); }   // หันหน้า: น้ำ/ละอองหลังตัว ไม่ทับหน้า
  };
  const loop = (now: number) => {
    if (!cv.isConnected) { raf = 0; return; }
    try { draw(now); } catch (e) { console.error("spassTry", e); }
    raf = requestAnimationFrame(loop);
  };
  sync();
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); ctx.body.removeEventListener("click", onClick); };
}

const SLOT_TH: Record<string, string> = { weapon: "อาวุธ", helm: "หมวก", armor: "เสื้อ", cloak: "ผ้าคลุม", shoes: "รองเท้า", acc: "ของประดับ" };
const EL_TH: Record<string, string> = { fire: "ไฟ", water: "น้ำ", wind: "ลม", earth: "ดิน", light: "แสง", dark: "มืด" };
/** แท็บการ์ด: การ์ดใบใหญ่ ชื่อบนแถบบน (y 10.5%) ดาว 6 ดวงบนป้ายแดงล่าง (y 89.3%) แสงวิ่งผ่าน เอียงตามเมาส์/นิ้ว */
function cardTab(ctx: SpTryCtx): () => void {
  const c = S2.card, el = SW2_COLOR_INFO.sapphire.c[0];
  const star = `<svg viewBox="-12 -12 24 24" aria-hidden="true"><polygon points="${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 4.6 : 10.5; return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`; }).join(" ")}" fill="#ffd54a" stroke="#5a1a04" stroke-width="2" stroke-linejoin="round"/></svg>`;
  ctx.body.innerHTML = `<div class="spt-cardv"><div class="spt-cw"><div class="spt-card" style="--el:${el}"><img src="/ui/spass/s2/card_anon.webp" alt="${esc(c.name)}"><span class="spt-cn">${esc(c.name)}</span><span class="spt-cs" aria-label="${c.stars} ดาว">${star.repeat(c.stars)}</span><i class="spt-shine"></i></div></div>
    <div class="spt-ci"><b>${esc(c.name)}</b><dl><dt>ระดับ</dt><dd>การ์ดบอสดันเจี้ยน ★${c.stars}</dd><dt>ช่อง</dt><dd>${esc(SLOT_TH[c.slot] ?? c.slot)}</dd><dt>ธาตุ</dt><dd>${esc(EL_TH[c.element] ?? c.element)}</dd><dt>เอฟเฟกต์</dt><dd>${c.fx.map((x) => esc(x)).join("<br>")}</dd></dl>
    <p class="spt-ok">ฝังสมุดได้ (หน้า Siam Pass)</p><p class="spass-note">ได้จาก Siam Pass ฤดูกาล 2 เท่านั้น (พรีเมียมขั้น 10) ไม่ดรอปจากมอน</p></div></div>`;
  const card = ctx.body.querySelector<HTMLElement>(".spt-card")!, wrap = ctx.body.querySelector<HTMLElement>(".spt-cw")!;
  const tilt = (e: PointerEvent) => {
    const r = wrap.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    card.classList.add("spt-held");
    card.style.transform = `rotateY(${(x * 24).toFixed(1)}deg) rotateX(${(-y * 18).toFixed(1)}deg)`;
    card.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(0)}%`); card.style.setProperty("--gy", `${((y + 0.5) * 100).toFixed(0)}%`);
  };
  const reset = () => { card.classList.remove("spt-held"); card.style.transform = ""; };
  wrap.addEventListener("pointermove", tilt); wrap.addEventListener("pointerdown", tilt);
  wrap.addEventListener("pointerleave", reset); wrap.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") reset(); }); wrap.addEventListener("pointercancel", reset);
  return () => {};
}

/** แท็บที่ระบบยังไม่ลงทะเบียน: ไอคอนรางวัลใหญ่ + เร็ว ๆ นี้ */
const SOON: Readonly<Record<"mount" | "title" | "skin", { items: { item: string; img: string; tier: number }[]; note: string }>> = {
  mount: { items: [{ item: "mount_anon", img: "ic_mount-anon", tier: 1 }], note: "ตัวอย่างการขี่บนตัวละครจะมาพร้อมระบบสัตว์ขี่ปลาอานนท์" },   // ปกติไม่ใช้: main.ts ลงทะเบียน client/src/ui/anonMountTry.ts ก่อนสร้างหน้าต่าง Siam Pass
  title: { items: [{ item: "namebar_river", img: "ic_namebar-river", tier: 35 }, { item: "title_lord_river", img: "ic_title-river", tier: 45 }], note: "ลองใส่บนตัวละครจะมาพร้อมระบบฉายาและกรอบชื่อสายน้ำ" },
  skin: { items: [{ item: "skin_wave_weapon", img: "ic_skin-wave", tier: 20 }], note: "ตัวอย่างเอฟเฟกต์อาวุธจะมาพร้อมระบบสกินอาวุธคลื่นมหานที" },
};
function soonTab(k: "mount" | "title" | "skin", ctx: SpTryCtx): void {
  const s = SOON[k];
  ctx.body.innerHTML = `<div class="spt-soon">${s.items.map((x) => `<div class="spt-si"><img src="/ui/spass/s2/${x.img}.webp" alt=""><b>${esc(ITEMS[x.item]?.name ?? x.item)}</b><small>รางวัลพรีเมียมขั้น ${x.tier}</small></div>`).join("")}</div><p class="spass-note"><b class="spt-soonb">เร็ว ๆ นี้</b> ${esc(s.note)} · รับรางวัลแล้วของจะอยู่ในกระเป๋า (แท็บมอล)</p>`;
}

/** เปิดหน้าลองใส่ใน host (หน้าต่าง Siam Pass · ใช้กรอบหน้าต่างย่อย .spass-dlgbg เดิม) */
export function openSpassTry(host: HTMLElement, frame: CharFrameFn | undefined, start: SpTryTab = "wing"): void {
  host.querySelector(".spass-dlgbg")?.remove();
  let tab = start, cleanup: (() => void) | void = undefined;
  const bg = document.createElement("div"); bg.className = "spass-dlgbg";
  bg.innerHTML = `<div class="spass-dlg spass-try spt-win" role="dialog" aria-label="ลองใส่รางวัล Siam Pass"><h3>ลองใส่ · รางวัลฤดูกาล 2</h3>
    <nav class="spt-tabs" role="tablist">${TABS.map((t) => `<button role="tab" data-tt="${t.k}">${esc(t.label)}</button>`).join("")}</nav>
    <div class="spt-body"></div>
    <div class="spass-row"><button class="spass-nob" data-n>ปิด</button></div></div>`;
  const body = bg.querySelector<HTMLElement>(".spt-body")!;
  const show = (k: SpTryTab) => {
    try { cleanup?.(); } catch { /* ไม่เป็นไร */ }
    tab = k; body.innerHTML = "";
    bg.querySelectorAll<HTMLElement>("[data-tt]").forEach((b) => { const on = b.dataset.tt === k; b.classList.toggle("spass-on", on); b.setAttribute("aria-selected", String(on)); });
    const ctx: SpTryCtx = { body, charFrame: frame }, ext = EXT.get(k);
    try { cleanup = ext ? ext(ctx) : k === "wing" ? wingTab(ctx) : k === "card" ? cardTab(ctx) : soonTab(k, ctx); }
    catch (e) { console.error("spassTry", e); body.innerHTML = `<p class="spass-note">แสดงตัวอย่างไม่สำเร็จ</p>`; }
  };
  bg.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === bg || t.closest("[data-n]")) { try { cleanup?.(); } catch { /* */ } bg.remove(); return; }
    const b = t.closest<HTMLElement>("[data-tt]"); if (b && b.dataset.tt !== tab) show(b.dataset.tt as SpTryTab);
  });
  host.appendChild(bg);
  show(tab);
}
