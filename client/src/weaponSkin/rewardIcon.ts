// ไอคอนรางวัลสกินอาวุธแบบวาดสด (พอร์ตจาก RewardSkinIcon.js แพ็ก update_20261203 skin_wave_reward) · ดาบตัวอย่าง 44×44 + เอฟเฟกต์ธีมจาก weaponFx.ts
// bg = พื้นน้ำลึก + แสงหมุน + คลื่นด้านล่าง · วงคลื่น 2 วงรอบดาบ · ฟองอากาศ · ประกาย · คริอัตโนมัติทุก critEvery วิ (วาบ + วงแหวน + ละอองแตก)
// วาดที่ความละเอียดต่ำ (canvas / scale) แล้วขยายแบบ nearest ลงผ้าใบจริง · ผู้เรียกตั้ง CSS image-rendering: pixelated
// mountLiveIcons(): ผูกไอคอนกับ <canvas data-wsk-live> ทุกตัวใน root · วาดเฉพาะตัวที่อยู่บนจอ (IntersectionObserver) · หลุดจาก DOM = เลิกวาดเอง
import { PAD, WeaponFx, prepareFrame, type WFrame } from "./weaponFx";

function mb(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const cv = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

/** ดาบตัวอย่าง 44×44 (ตามแพ็ก): ใบดาบเฉียง ด้ามทอง อัญมณีฟ้า พู่น้ำเงิน */
export function swordSprite(): HTMLCanvasElement {
  const S = cv(44, 44), q = S.getContext("2d")!;
  const px = (x: number, y: number, c: string) => { q.fillStyle = c; q.fillRect(x, y, 1, 1); };
  for (let i = 0; i < 30; i++) { const x = 8 + i, y = 35 - i; px(x, y, "#dfe8f4"); px(x + 1, y, "#aeb9cc"); px(x, y - 1, "#ffffff"); px(x + 1, y + 1, "#6d7890"); px(x - 1, y - 1, "#8794aa"); }
  px(39, 4, "#fff"); px(38, 5, "#fff");
  for (let k = -4; k <= 4; k++) { px(9 + k, 36 + k, "#f0c040"); px(10 + k, 36 + k, "#b07818"); px(9 + k, 35 + k, "#ffe080"); }
  px(5, 32, "#3ad0ff"); px(13, 40, "#3ad0ff"); px(9, 36, "#9af0ff");
  for (let i = 0; i < 6; i++) { const y = Math.min(43, 39 + i); px(6 - i, y, "#1a3a7a"); px(7 - i, y, "#2a5aa8"); }
  px(1, 43, "#f0c040"); px(2, 42, "#f0c040");
  return S;
}

export interface RewardIconOpts { theme?: string; scale?: number; bg?: boolean; critEvery?: number; seed?: number; intensity?: number; sprite?: HTMLCanvasElement }
interface Bub { x: number; y: number; v: number; sz: number; ph: number }
interface Spl { x: number; y: number; vx: number; vy: number; age: number; life: number }

export class RewardSkinIcon {
  private readonly o: Required<Omit<RewardIconOpts, "sprite">>;
  private readonly W: number; private readonly H: number;
  private readonly B: HTMLCanvasElement; private readonly b: CanvasRenderingContext2D;
  private readonly fx: WeaponFx; private readonly fr: WFrame | null;
  private t = 0; private nc: number; private ring = -1; private readonly r: () => number;
  private bub: Bub[] = []; private st: { x: number; y: number; ph: number; sp: number }[] = []; private spl: Spl[] = [];

  constructor(private readonly c: HTMLCanvasElement, o: RewardIconOpts = {}) {
    this.o = { theme: o.theme ?? "tw_wave", scale: o.scale ?? 5, bg: o.bg ?? false, critEvery: o.critEvery ?? 2.6, seed: o.seed ?? 7, intensity: o.intensity ?? 1.2 };
    const s = this.o.scale;
    this.W = Math.ceil(c.width / s); this.H = Math.ceil(c.height / s);
    this.B = cv(this.W, this.H); this.b = this.B.getContext("2d")!;
    this.fx = new WeaponFx(this.o.theme, this.o.seed, this.o.intensity);
    const spr = o.sprite ?? swordSprite();
    this.fr = prepareFrame(this.o.theme, spr, spr, spr.width, spr.height);
    this.fx.setFrame(this.fr);
    this.nc = this.o.critEvery * 0.45; this.r = mb(this.o.seed * 31 + 1);
    for (let i = 0; i < 14; i++) this.bub.push(this.nb(true));
    for (let i = 0; i < 10; i++) this.st.push({ x: this.r() * this.W, y: this.r() * this.H * 0.8, ph: this.r() * 7, sp: 2 + this.r() * 3 });
  }
  private nb(any: boolean): Bub { const r = this.r; return { x: this.W * 0.15 + r() * this.W * 0.7, y: any ? r() * this.H : this.H + 2, v: 4 + r() * 7, sz: r() < 0.25 ? 2 : 1, ph: r() * 6 }; }
  /** คริ: อาวุธวาบ + วงแหวนขยาย + ละอองแตก 16 เม็ด */
  crit(): void {
    this.fx.crit(); this.ring = 0;
    const cx = this.W / 2, cy = this.H / 2;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + this.r() * 0.3, sp = 22 + this.r() * 22; this.spl.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 10, age: 0, life: 0.55 + this.r() * 0.35 }); }
  }
  update(dt: number): void {
    dt = Math.min(dt, 0.05);
    this.t += dt; this.fx.update(dt);
    if (this.o.critEvery > 0) { this.nc -= dt; if (this.nc <= 0) { this.nc = this.o.critEvery; this.crit(); } }
    if (this.ring >= 0) { this.ring += dt; if (this.ring > 0.7) this.ring = -1; }
    for (let i = 0; i < this.bub.length; i++) { const p = this.bub[i]; p.y -= p.v * dt; p.ph += dt * 3; if (p.y < -3) this.bub[i] = this.nb(false); }
    this.spl = this.spl.filter((p) => { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.vx *= 0.97; return p.age < p.life; });
  }
  private p(x: number, y: number, c: string, a: number, w = 1, h = 1): void { const b = this.b; b.globalAlpha = Math.max(0, Math.min(1, a)); b.fillStyle = c; b.fillRect(Math.round(x), Math.round(y), w, h); }
  draw(): void {
    const b = this.b, W = this.W, H = this.H, t = this.t, cx = W / 2, cy = H / 2, s = this.o.scale, C = this.c.getContext("2d")!;
    b.clearRect(0, 0, W, H); b.globalAlpha = 1;
    if (this.o.bg) { const g = b.createRadialGradient(cx, cy, 1, cx, cy, Math.max(W, H) * 0.7); g.addColorStop(0, "#1d5fb0"); g.addColorStop(0.55, "#0b2a63"); g.addColorStop(1, "#041330"); b.fillStyle = g; b.fillRect(0, 0, W, H); }
    const R = Math.min(W, H) * 0.42;
    if (this.o.bg) for (let i = 0; i < 8; i++) { const a = t * 0.35 + (i / 8) * Math.PI * 2; for (let d = 6; d < R * 1.25; d += 1) this.p(cx + Math.cos(a) * d, cy + Math.sin(a) * d, "#9ae6ff", 0.16 * (1 - d / (R * 1.25)) * (0.6 + 0.4 * Math.sin(t * 2 + i))); }   // แสงหมุน 8 แฉก
    const crit = this.ring >= 0 ? 1 - this.ring / 0.7 : 0;
    for (let k = 0; k < 2; k++) {   // วงคลื่น 2 วงหมุนสวนกัน
      const rr = R * (k ? 0.78 : 1) + Math.sin(t * 2 + k) * 0.8, n = Math.round(rr * 6.3);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, ph = (a * 3 - t * (k ? -2.4 : 1.8)) % (Math.PI * 2), v = Math.sin(ph); if (v < -0.2) continue; this.p(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92, v > 0.85 ? "#ffffff" : v > 0.4 ? "#aeeaff" : "#3a9ae8", (k ? 0.45 : 0.7) * (0.4 + 0.6 * v) + crit * 0.3); }
    }
    if (this.o.bg) {   // คลื่นด้านล่าง
      const wy = H - 6;
      for (let x = 0; x < W; x++) {
        const y = wy + Math.sin(x * 0.28 - t * 3) * 1.6 + Math.sin(x * 0.11 + t * 1.3) * 1.2;
        for (let yy = Math.round(y); yy < H; yy++) { const d = yy - y; this.p(x, yy, d < 1 ? "#ffffff" : d < 2.5 ? "#9ee8ff" : d < 4 ? "#3aa6f0" : "#1a5ac0", d < 1 ? 0.85 : 0.55 - Math.min(0.3, d * 0.04)); }
        if (Math.sin(x * 0.9 + t * 5) > 0.93) this.p(x, y - 2, "#ffffff", 0.8);
      }
    }
    for (const q of this.bub) { const x = q.x + Math.sin(q.ph) * 1.2, a = Math.min(1, q.y / (H * 0.3)); if (q.sz === 1) this.p(x, q.y, "#c8f4ff", 0.8 * a); else { for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) this.p(x + dx, q.y + dy, "#9ee8ff", 0.75 * a); this.p(x - 1, q.y - 1, "#ffffff", 0.9 * a); } }
    for (const q of this.st) { const tw = Math.sin(t * q.sp + q.ph); if (tw < 0.2) continue; this.p(q.x, q.y, "#ffffff", tw); if (tw > 0.75) { for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this.p(q.x + dx, q.y + dy, "#9ee8ff", tw * 0.8); if (tw > 0.93) for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) this.p(q.x + dx, q.y + dy, "#5ac0ff", 0.6); } }
    b.globalAlpha = 1;
    if (crit > 0) { const g = b.createRadialGradient(cx, cy, 0, cx, cy, R * 1.3); g.addColorStop(0, `rgba(220,250,255,${0.55 * crit * crit})`); g.addColorStop(1, "rgba(120,210,255,0)"); b.fillStyle = g; b.fillRect(0, 0, W, H); }
    if (this.fr) {   // อาวุธ + เอฟเฟกต์ธีม (ผ้าใบ = เฟรม + PAD ทุกด้าน วางกึ่งกลาง)
      this.fx.render();
      const fcy = cy - (this.o.bg ? 2 : 0);
      b.globalAlpha = 1; b.drawImage(this.fx.canvas, Math.round(cx - this.fr.w / 2 - PAD), Math.round(fcy - this.fr.h / 2 - PAD));
    }
    if (this.ring >= 0) { const k = this.ring / 0.7; for (let j = 0; j < 2; j++) { const rr = 4 + k * R * (1.5 - j * 0.35), n = Math.round(rr * 6.3); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; this.p(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.85, j ? "#9ee8ff" : "#ffffff", (1 - k) * (j ? 0.6 : 0.95)); } } }
    for (const q of this.spl) { const f = q.age / q.life; this.p(q.x, q.y, f < 0.4 ? "#ffffff" : "#8fe2ff", 1 - f); this.p(q.x - q.vx * 0.03, q.y - q.vy * 0.03, "#3aa6f0", (1 - f) * 0.6); }
    b.globalAlpha = 1;
    C.clearRect(0, 0, this.c.width, this.c.height); C.imageSmoothingEnabled = false; C.drawImage(this.B, 0, 0, W * s, H * s);
  }
  /** เดิน dt วินาทีแล้ววาด */
  frame(dt: number): void { this.update(dt); this.draw(); }
}

// ---------- ไอคอนสดในรายการ (หยุดวาดเมื่อพ้นจอ/ถูกถอดออก) ----------
interface Live { c: HTMLCanvasElement; ic: RewardSkinIcon; vis: boolean }
const lives = new Set<Live>();
let raf = 0, last = -1;
let io: IntersectionObserver | null = null;
const byEl = new WeakMap<Element, Live>();
function loop(now: number): void {
  const dt = last < 0 ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
  for (const L of lives) {
    if (!L.c.isConnected) { lives.delete(L); io?.unobserve(L.c); continue; }
    if (L.vis && document.visibilityState === "visible") { try { L.ic.frame(dt); } catch (e) { console.error("rewardIcon", e); lives.delete(L); } }
  }
  raf = lives.size ? requestAnimationFrame(loop) : 0;
  if (!raf) last = -1;
}
/**
 * ผูกไอคอนสดกับ canvas[data-wsk-live] ทุกตัวใน root ที่ยังไม่ผูก · ค่าใน data-wsk-live = ธีม (ว่าง = tw_wave)
 * ขนาดผ้าใบตามแพ็ก: 108×108 scale 2 (แสดงที่ 54 px) · วาดเฉพาะตอนอยู่บนจอ
 */
export function mountLiveIcons(root: ParentNode, o: RewardIconOpts = { scale: 2, bg: true }): void {
  const els = root.querySelectorAll<HTMLCanvasElement>("canvas[data-wsk-live]");
  if (!els.length) return;
  io ??= typeof IntersectionObserver === "function" ? new IntersectionObserver((es) => { for (const e of es) { const L = byEl.get(e.target); if (L) L.vis = e.isIntersecting; } }) : null;
  els.forEach((c, i) => {
    if (c.dataset.wskBound) return;
    c.dataset.wskBound = "1";
    const L: Live = { c, ic: new RewardSkinIcon(c, { ...o, theme: c.dataset.wskLive || o.theme || "tw_wave", seed: (o.seed ?? 7) + i }), vis: !io };
    byEl.set(c, L); lives.add(L); io?.observe(c);
    L.ic.frame(0);   // เฟรมแรกทันที (ไม่ว่างระหว่างรอ IntersectionObserver)
  });
  if (!raf) raf = requestAnimationFrame(loop);
}
