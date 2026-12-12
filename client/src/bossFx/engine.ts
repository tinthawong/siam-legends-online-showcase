// เอฟเฟกต์สกิลบอส (โค้ดล้วน ไม่ใช้ภาพ) — แกนกลาง: อนุภาคแบบ pool + ชั้นวาด Graphics + ตัวจับเวลา + วงเตือน
// พอร์ตมาจากดีโม boss_skill_fx_demo.html (Canvas 2D → Phaser): ชื่อฟังก์ชัน/สูตรตามดีโม ปรับให้ใช้ Graphics + Image (ADD)
// ทุกอย่างวาดตามพิกัดโลกเกม (px) · วงกลมเป็นวงรีบีบแกน y ด้วย PY (ต้องตรง inBossShape ของ server)
import Phaser from "phaser";
import { BOSS_CFG, BOSS_PY as PY, BOSS_PY as PYD, type BossShape } from "../../../shared/bossSkills";
import { bossFxDebug, bossFxReduced, maxParts, q } from "./quality";
import type { BossActor } from "./types";
import { CastBarUi } from "./castBar";

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const eo = (p: number) => 1 - Math.pow(1 - p, 3);
export const eb = (p: number) => { const c = 2.70158; return 1 + c * Math.pow(p - 1, 3) + 1.70158 * Math.pow(p - 1, 2); };
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T>(a: T[]): T => a[(Math.random() * a.length) | 0];

/** HSL (องศา/%) → เลขสี 0xRRGGBB */
export function hsl(h: number, s: number, l: number): number {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1))); };
  return (Math.round(f(0) * 255) << 16) | (Math.round(f(8) * 255) << 8) | Math.round(f(4) * 255);
}

export type Layer = "under" | "underAdd" | "over" | "overAdd" | "none";
/** สีตามช่วงเวลา p (0→1): [สี, alpha] */
export type Col = (p: number) => [number, number];
/** C(h,s,l) = สีจางลงตามเวลา (alpha .95 → 0) เหมือนดีโม */
export const C = (h: number, s: number, l: number): Col => (p) => [hsl(h, s, l), Math.max(0, 1 - p) * 0.95];

export interface Fx {
  layer: Layer; dur: number; t: number; dead: boolean;
  /** วาดลงชั้น layer · drawAdd = ลงชั้น ADD ของคู่กัน (under↔underAdd, over↔overAdd) */
  draw?: (g: Phaser.GameObjects.Graphics, o: Fx, p: number) => void;
  drawAdd?: (g: Phaser.GameObjects.Graphics, o: Fx, p: number) => void;
  upd?: (o: Fx, dt: number, p: number) => void;
  end?: () => void;
  tag: Cast | null;
  /** วงเตือน */
  shape?: BossShape; res?: number; col?: [number, number, number]; isTele?: boolean;
}

export interface Part {
  img: Phaser.GameObjects.Image;
  x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number;
  s: number; ds: number; h: number; sa: number; l: number; type: "c" | "s" | "r" | "d"; rot: number; vr: number; add: boolean; a: number;
}
type PartIn = Partial<Omit<Part, "img" | "max">>;

/** สถานะท่าตี (ยืดเฟรมก่อนโดนให้พอดีเวลาเตือน) */
interface AtkState { res: number; hits: number[]; hold: number; loop: number; im: number; N: number; last: number }

/** การร่าย 1 ครั้ง: t = เวลาของท่า (วินาที จาก startAt) */
export class Cast {
  t: number;
  atk: AtkState | null = null;
  name = ""; windup = 0; barCol = "";
  cutDone = false; cutToken = { cut: false, done: false };
  constructor(public id: string, public skill: string, elapsed: number) { this.t = elapsed; }
}

/** สถานะยืดหดตัวบอส (ใช้เมื่อไม่มีเฟรมท่าตีจริง) */
interface BodyState { sx: number; sy: number; ox: number; rot: number; jit: number; aura: number | null; auraA: number; rainbow: boolean }

const ADD = Phaser.BlendModes.ADD;
const D_UNDER = 5, D_OVER = 89000;   // ใต้ตัวละคร/มอน · เหนือตัวละคร (ต่ำกว่าแถบ HP ที่ 90000)
const TEX = { dot: "bfx_dot", shard: "bfx_shard", rock: "bfx_rock", glow: "bfx_glow" };

/** สร้างลายอนุภาคครั้งเดียวต่อเกม (ตัวกรองเรียบ เพราะเกมตั้ง pixelArt = nearest) */
function ensureTextures(scene: Phaser.Scene) {
  const make = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
    if (scene.textures.exists(key)) return;
    const t = scene.textures.createCanvas(key, w, h);
    if (!t) return;
    draw(t.getContext());
    t.refresh();
    t.setFilter(Phaser.Textures.FilterMode.LINEAR);
  };
  make(TEX.dot, 32, 32, (c) => { c.fillStyle = "#fff"; c.beginPath(); c.arc(16, 16, 15, 0, TAU); c.fill(); });
  make(TEX.glow, 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.5, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  // เศษคริสตัล (ขนาดฐาน s=8: กว้าง 8 สูง 22.4 จุดหมุนอยู่ที่ y=16)
  make(TEX.shard, 16, 26, (c) => { c.fillStyle = "#fff"; c.beginPath(); c.moveTo(8, 1); c.lineTo(12, 17); c.lineTo(8, 23.4); c.lineTo(4, 17); c.closePath(); c.fill(); });
  // ก้อนหิน (ฐาน s=8)
  make(TEX.rock, 24, 24, (c) => {
    c.fillStyle = "#cfcfcf"; c.strokeStyle = "#fff"; c.lineWidth = 1.5; c.lineJoin = "round"; c.beginPath();
    [[-8, -3.2], [-1.6, -8], [8, -2.4], [4.8, 8], [-5.6, 5.6]].forEach(([x, y], i) => (i ? c.lineTo(12 + x, 12 + y) : c.moveTo(12 + x, 12 + y)));
    c.closePath(); c.fill(); c.stroke();
  });
}

export class BossFxEngine {
  readonly scene: Phaser.Scene;
  private readonly gfx: Record<Exclude<Layer, "none">, Phaser.GameObjects.Graphics>;
  fxs: Fx[] = [];
  private timers: { t: number; f: () => void; tag: Cast | null }[] = [];
  parts: Part[] = [];
  private pool: Phaser.GameObjects.Image[] = [];
  private glows: Phaser.GameObjects.Image[] = []; private glowN = 0;
  casts: Cast[] = [];
  /** ท่าที่กำลังตั้งค่า (fx/ตัวจับเวลาที่สร้างจะติดแท็กท่านี้ ใช้ยกเลิกทีเดียว) */
  cur: Cast | null = null;
  clock = 0;
  /** ตัวคูณเวลา (preview: สโลว์) */
  timeScale = 1;
  showTele = true;
  /** dt ล่าสุดหลังคูณเวลา (ให้ฟังก์ชันวาดที่จำลองของตกใช้) */
  dt = 0;
  actor: BossActor | null = null;
  /** ธาตุของบอสตอนนี้ (ดัชนี ELH) · ตั้งจากข้อความ server */
  elHue = 12;
  readonly bs: BodyState = { sx: 1, sy: 1, ox: 0, rot: 0, jit: 0, aura: null, auraA: 0, rainbow: false };
  readonly ui = new CastBarUi();
  private flashA = 0; private flashC = 0xffffff; private dark = 0;
  private flashRect: Phaser.GameObjects.Rectangle; private darkRect: Phaser.GameObjects.Rectangle;
  private hs = 0; private slowed = false;
  private shakeUntil = 0; private shakeI = 0;
  private bodyApplied = false; private baseX = 0;
  private aura: Phaser.GameObjects.Sprite | null = null;
  private debugEl: HTMLDivElement | null = null; private dbgN = 0;
  private destroyed = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    ensureTextures(scene);
    const mk = (d: number, add: boolean) => { const g = scene.add.graphics().setDepth(d); if (add) g.setBlendMode(ADD); return g; };
    this.gfx = { under: mk(D_UNDER, false), underAdd: mk(D_UNDER + 0.1, true), over: mk(D_OVER, false), overAdd: mk(D_OVER + 1, true) };
    const big = (color: number, depth: number) => scene.add.rectangle(0, 0, 40000, 40000, color, 0).setScrollFactor(0).setDepth(depth).setVisible(false);
    this.flashRect = big(0xffffff, D_OVER + 5); this.darkRect = big(0x0a0020, D_OVER + 4);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.onUpdate, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    scene.events.once(Phaser.Scenes.Events.DESTROY, this.destroy, this);
    if (bossFxDebug()) {
      const d = document.createElement("div");
      d.style.cssText = "position:fixed;left:6px;top:6px;z-index:99999;font:11px/1.3 monospace;color:#9f9;background:rgba(0,0,0,.6);padding:3px 6px;border-radius:4px;pointer-events:none;white-space:pre";
      document.body.appendChild(d); this.debugEl = d;
    }
  }

  /** จุดกึ่งกลางหน้าจอในพิกัดโลก (ใช้วางเส้นพุ่งความเร็ว) */
  private get view() { return this.scene.cameras.main.worldView; }

  // ---------- ตัวจับเวลา / fx ----------
  later(sec: number, f: () => void) { this.timers.push({ t: sec, f, tag: this.cur }); }
  fx(layer: Layer, dur: number, draw: Fx["draw"] | null, upd?: Fx["upd"], t0 = 0): Fx {
    const o: Fx = { layer, dur, t: t0, dead: false, draw: draw ?? undefined, upd, tag: this.cur };
    this.fxs.push(o);
    return o;
  }
  /** แท็กท่าที่ตั้งค่าอยู่ ใช้ยกเลิกรวด */
  killTag(tag: Cast) {
    for (const o of this.fxs) if (o.tag === tag && !o.dead) { o.dead = true; o.end?.(); }
    this.timers = this.timers.filter((t) => t.tag !== tag);
  }
  /** ล้างทุกอย่าง (ห้องรีเซ็ต/บอสตาย/ปิดฉาก) */
  clearAll() {
    for (const c of this.casts) { if (c.atk) this.actor?.endAttack(); }
    this.casts = [];
    for (const o of this.fxs) { if (!o.dead) { o.dead = true; o.end?.(); } }
    this.fxs = []; this.timers = [];
    for (const p of this.parts) this.release(p.img);
    this.parts = [];
    this.flashA = 0; this.dark = 0;
    this.bs.sx = 1; this.bs.sy = 1; this.bs.ox = 0; this.bs.rot = 0; this.bs.jit = 0; this.bs.aura = null; this.bs.auraA = 0; this.bs.rainbow = false;
    this.ui.hideCast(); this.ui.hideGauge(); this.ui.hideBanner();
    this.unslow();
    this.paintOverlays();
    this.applyBody();
  }
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.onUpdate, this);
    this.unslow();
    try { this.clearAll(); } catch (e) { console.warn("bossFx clearAll ตอนปิดฉาก", e); }   // ห้าม throw ใน SHUTDOWN (ฉากใหม่จะไม่เริ่ม)
    for (const g of Object.values(this.gfx)) g.destroy();
    for (const im of this.pool) im.destroy();
    for (const im of this.glows) im.destroy();
    this.pool = []; this.glows = [];
    this.flashRect.destroy(); this.darkRect.destroy(); this.aura?.destroy(); this.aura = null;
    this.ui.destroy(); this.debugEl?.remove(); this.debugEl = null;
  }

  // ---------- อนุภาค ----------
  private acquire(): Phaser.GameObjects.Image {
    const im = this.pool.pop() ?? this.scene.add.image(0, 0, TEX.dot);
    return im.setVisible(true).setActive(true);
  }
  private release(im: Phaser.GameObjects.Image) { im.setVisible(false).setActive(false); this.pool.push(im); }
  P(o: PartIn) {
    if (this.parts.length > maxParts()) return;
    const p: Omit<Part, "img"> = { x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 1, s: 4, ds: 0, h: 30, sa: 100, l: 60, type: "c", rot: 0, vr: 0, add: true, a: 1, max: 1, ...o };
    p.max = p.life;
    const img = this.acquire();
    const tex = p.type === "s" ? TEX.shard : p.type === "r" ? TEX.rock : TEX.dot;
    img.setTexture(tex);
    if (p.type === "s") img.setOrigin(0.5, 17 / 26); else img.setOrigin(0.5, 0.5);
    img.setBlendMode(p.add ? ADD : Phaser.BlendModes.NORMAL).setDepth(p.add ? D_OVER + 2 : D_OVER - 1);
    img.setTint(p.type === "r" ? hsl(p.h % 60, 25, 36) : hsl(p.h, p.sa, p.l));
    this.parts.push({ ...p, img });
  }

  // ---------- จอ: สั่น / หยุดชั่ววูบ / แฟลช ----------
  /** v = ความแรงเป็นพิกเซลตามดีโม (5 เบา · 18 หนัก · 32 ระเบิดแกนรุ้ง) */
  shake(v: number) {
    const k = bossFxReduced() ? 0.35 : 1;
    const inten = Math.min(0.02, v * 0.0006) * k, dur = 110 + v * 8;
    const cam = this.scene.cameras.main, now = this.scene.time.now;
    if (inten <= 0) return;
    if (now < this.shakeUntil && inten <= this.shakeI) return;   // กำลังสั่งแรงกว่าอยู่
    this.shakeUntil = now + dur; this.shakeI = inten;
    cam.shake(dur, inten, true);
  }
  /** หยุดภาพชั่ววูบ ≤0.12 วิ (ชะลอเวลาเอฟเฟกต์/tween/animation ของฉาก — ไม่แตะ network หรือการเดิน) */
  hitstop(sec: number) {
    if (bossFxReduced()) return;
    this.hs = Math.max(this.hs, Math.min(0.12, sec));
    if (!this.slowed) { this.slowed = true; this.scene.tweens.timeScale = 0.05; this.scene.anims.globalTimeScale = 0.05; }
  }
  private unslow() {
    if (!this.slowed) return;
    this.slowed = false; this.hs = 0;
    if (this.scene.sys.isActive()) { this.scene.tweens.timeScale = 1; this.scene.anims.globalTimeScale = 1; }
  }
  flash(a: number, c: number) { if (bossFxReduced()) a *= 0.5; if (a > this.flashA) { this.flashA = a; this.flashC = c; } }
  setDark(v: number) { this.dark = v; }
  private paintOverlays() {
    const cam = this.scene.cameras?.main;
    if (!cam || !this.flashRect?.active || !this.darkRect?.active) return;   // ฉากกำลังปิด (SHUTDOWN): กล้องถูกถอดแล้ว · เดิม throw ใน listener ของ SHUTDOWN = ฉากถัดไปไม่เริ่ม ค้างหน้าโหลด (ผู้เล่นแจ้ง 2026-11-12 เข้าดัน/หอคอยค้าง 96%)
    this.flashRect.setPosition(cam.width / 2, cam.height / 2).setFillStyle(this.flashC, Math.min(1, this.flashA)).setVisible(this.flashA > 0.01);
    this.darkRect.setPosition(cam.width / 2, cam.height / 2).setFillStyle(0x0a0020, clamp(this.dark * 0.5, 0, 0.8)).setVisible(this.dark > 0.01);
  }

  // ---------- ตัวช่วยลักษณะเอฟเฟกต์ (จากดีโม) ----------
  speedlines(col: number, dur: number) {
    const n = 30, an = Array.from({ length: n }, () => rnd(0, TAU)), r0 = an.map(() => rnd(250, 360)), r1 = an.map(() => rnd(480, 640));
    this.fx("overAdd", dur, (g, _o, p) => {
      const v = this.view, kx = v.width / 960 * 1.6, ky = v.height / 540 * 0.95, k = eo(p) * 80;
      g.lineStyle(2, col, (1 - p) * 0.5);
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const c = Math.cos(an[i]), s = Math.sin(an[i]);
        g.moveTo(v.centerX + c * (r0[i] + k) * kx, v.centerY + s * (r0[i] + k) * ky);
        g.lineTo(v.centerX + c * (r1[i] + k) * kx, v.centerY + s * (r1[i] + k) * ky);
      }
      g.strokePath();
    });
  }
  /** แสงเรืองนุ่ม 1 ดวงในเฟรมนี้ (เรียกจากฟังก์ชันวาดของ fx ทุกเฟรม · ภาพแสงใช้ซ้ำจาก pool) w,h = ขนาดที่เห็น */
  glow(x: number, y: number, w: number, h: number, color: number, alpha: number) {
    let im = this.glows[this.glowN++];
    if (!im) { im = this.scene.add.image(0, 0, TEX.glow).setBlendMode(ADD).setDepth(D_OVER + 1); this.glows.push(im); }
    im.setPosition(x, y).setDisplaySize(w, h).setTint(color).setAlpha(alpha).setVisible(true);
  }
  ring(x: number, y: number, r: number, dur: number, col: Col, lw = 8, delay = 0) {
    const go = () => this.fx("overAdd", dur, (g, _o, p) => {
      const [c, a] = col(p);
      g.lineStyle(lw * (1 - p) + 1, c, a);
      const rr = r * eo(p);
      g.strokeEllipse(x, y, rr * 2, rr * 2 * PY, 40);
    });
    if (delay) this.later(delay, go); else go();
  }
  /** แสงวาบรัศมี r (วงรีบีบ PY) */
  coreFlash(x: number, y: number, r: number, dur: number, col = 0xffffff) {
    const im = this.scene.add.image(x, y, TEX.glow).setBlendMode(ADD).setDepth(D_OVER + 1).setTint(col).setDisplaySize(r * 2, r * 2 * PY);
    const o = this.fx("none", dur, null, (_o, _dt, p) => { im.setAlpha(1 - p); });
    o.end = () => im.destroy();
  }
  cracks(x: number, y: number, R: number, pal: Pal, n: number) {
    const L: { pts: [number, number][]; hue: number }[] = [];
    for (let i = 0; i < n; i++) {
      let a = i / n * TAU + rnd(-0.2, 0.2), r = 0;
      const pts: [number, number][] = [[0, 0]], hue = pal.h(), lim = R * rnd(0.7, 1);
      while (r < lim) { r += rnd(R / 9, R / 6); a += rnd(-0.28, 0.28); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
      L.push({ pts, hue });
    }
    this.fx("underAdd", 2.4, (g, o, p) => {
      const gr = Math.min(1, o.t / 0.16), al = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
      for (const l of L) {
        const m = Math.max(2, Math.floor(l.pts.length * gr));
        for (const [w, c, a] of [[7, hsl(l.hue, 100, 55), 0.55 * al], [2, hsl(l.hue, 100, 85), 0.9 * al]] as const) {
          g.lineStyle(w, c, a); g.beginPath();
          for (let i = 0; i < m; i++) { const px = x + l.pts[i][0], py = y + l.pts[i][1] * PY; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
          g.strokePath();
        }
      }
    });
  }
  crater(x: number, y: number, r: number) {
    this.fx("under", 6, (g, _o, p) => {
      const a = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
      g.fillStyle(0x0a0808, 0.22 * a).fillEllipse(x, y, r * 1.7, r * 1.7 * PY);
      g.fillStyle(0x080606, 0.3 * a).fillEllipse(x, y, r * 1.2, r * 1.2 * PY);
      g.fillStyle(0x060404, 0.3 * a).fillEllipse(x, y, r * 0.55, r * 0.55 * PY);
    });
  }
  debris(x: number, y: number, n: number, pal: Pal, pw = 1) {
    for (let i = 0; i < n; i++) {
      const rock = Math.random() < 0.5;
      this.P({ x: x + rnd(-30, 30), y, vx: rnd(-340, 340) * pw, vy: rnd(-760, -260) * pw, g: 1600, life: rnd(0.6, 1.15), s: rock ? rnd(5, 10) : rnd(5, 9), type: rock ? "r" : "s", rot: rnd(0, TAU), vr: rnd(-9, 9), h: pal.h(), sa: 100, l: 60, add: !rock });
    }
  }
  embers(x: number, y: number, n: number, pal: Pal) {
    for (let i = 0; i < n; i++) this.P({ x: x + rnd(-80, 80), y: y + rnd(-20, 10), vx: rnd(-60, 60), vy: -rnd(80, 300), g: -30, drag: 0.6, life: rnd(0.9, 1.8), s: rnd(1.5, 3.8), h: pal.h(), sa: 100, l: 62 });
  }
  dust(x: number, y: number, n: number, r: number) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU);
      this.P({ x: x + Math.cos(a) * r * 0.7, y: y + Math.sin(a) * r * 0.7 * PY, vx: Math.cos(a) * rnd(40, 140), vy: Math.sin(a) * rnd(10, 40) - 20, drag: 1.4, life: rnd(0.8, 1.3), s: rnd(10, 20), ds: 36, h: 30, sa: 12, l: 48, type: "d", add: false, a: 0.42 });
    }
  }
  impact(x: number, y: number, r: number, pal: Pal, o: { hs?: number; sh?: number; cn?: number; deb?: number; em?: number } = {}) {
    this.hitstop(o.hs ?? 0.07); this.shake(o.sh ?? 18); this.flash(0.35, pal.fl); this.speedlines(pal.fl, 0.35);
    this.ring(x, y, r * 1.5, 0.45, C(...pal.ring[0]), 12); this.ring(x, y, r * 2.2, 0.7, C(...pal.ring[1]), 6, 0.07); this.coreFlash(x, y, r * 1.2, 0.28);
    this.cracks(x, y, r * 1.9, pal, o.cn ?? 14);
    this.debris(x, y, q(o.deb ?? 34, 16), pal); this.embers(x, y, q(o.em ?? 50, 22), pal); this.dust(x, y, q(22, 9), r); this.crater(x, y, r);
    for (let i = 0; i < q(26, 12); i++) this.P({ x: x + rnd(-r * 0.4, r * 0.4), y: y + rnd(-8, 8), vy: -rnd(300, 640), vx: rnd(-40, 40), g: 700, life: rnd(0.35, 0.7), s: rnd(9, 17), ds: -16, h: pal.h(), sa: 100, l: 60 });
  }
  minImpact(x: number, y: number, r: number, pal: Pal) {
    this.shake(7); this.ring(x, y, r * 1.4, 0.4, C(...pal.ring[1]), 7); this.coreFlash(x, y, r * 0.9, 0.22);
    this.debris(x, y, q(12, 6), pal, 0.7); this.embers(x, y, q(16, 7), pal); this.dust(x, y, q(8, 4), r); this.crater(x, y, r * 0.7);
  }
  fissure(x0: number, y0: number, x1: number, y1: number, dur: number) {
    const n = 18, pts: [number, number][] = [];
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    for (let i = 0; i <= n; i++) { const t = i / n, j = i === 0 || i === n ? 0 : rnd(-16, 16); pts.push([x0 + dx * t + nx * j, y0 + dy * t + ny * j]); }
    this.fx("underAdd", 1.0, (g, o, p) => {
      const gr = Math.min(1, o.t / dur), m = Math.max(2, Math.floor(gr * (n + 1))), al = p > 0.5 ? 1 - (p - 0.5) * 2 : 1;
      for (const [w, c, a] of [[16, hsl(20, 100, 50), 0.5 * al], [4, hsl(44, 100, 80), 0.95 * al]] as const) {
        g.lineStyle(w, c, a); g.beginPath();
        for (let i = 0; i < m; i++) { if (i) g.lineTo(pts[i][0], pts[i][1]); else g.moveTo(pts[i][0], pts[i][1]); }
        g.strokePath();
      }
      if (gr < 1) { const qq = pts[m - 1]; for (let k = 0; k < 3; k++) this.P({ x: qq[0], y: qq[1], vx: rnd(-90, 90), vy: -rnd(60, 260), g: 500, life: rnd(0.3, 0.7), s: rnd(2, 4), h: rnd(14, 46) }); }
    });
  }
  /** คริสตัล 1 ต้น (w กว้าง h สูง ที่ฐาน x,y) e = ความสูงที่ยืดออกมา 0→1 */
  drawCrystal(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, hue: number, e: number, a = 1) {
    e = Math.max(0.01, e);
    const P = (px: number, py: number) => new Phaser.Math.Vector2(x + px, y + py * e);
    const body = [P(-w / 2, 0), P(-w * 0.42, -h * 0.68), P(-w * 0.08, -h), P(w * 0.2, -h * 0.86), P(w * 0.5, -h * 0.58), P(w / 2, 0)];
    g.fillStyle(hsl(hue, 90, 56), a).fillPoints(body, true);
    g.fillStyle(hsl(hue, 90, 30), a).fillPoints([P(-w / 2, 0), P(-w * 0.42, -h * 0.68), P(-w * 0.08, -h), P(-w * 0.14, -h * 0.3)], true);
    g.fillStyle(hsl(hue, 85, 76), a).fillPoints([P(w * 0.2, -h * 0.86), P(w * 0.5, -h * 0.58), P(w / 2, 0), P(w * 0.1, -h * 0.2)], true);
    g.fillStyle(hsl(hue, 100, 90), 0.55 * a).fillPoints([P(-w * 0.08, -h), P(w * 0.2, -h * 0.86), P(w * 0.1, -h * 0.2), P(-w * 0.12, -h * 0.3)], true);
    g.lineStyle(3, 0x0a080e, 0.95 * a).strokePoints(body, true);
    g.lineStyle(2, 0xffffff, 0.8 * a).lineBetween(x - w * 0.28, y - h * 0.55 * e, x - w * 0.1, y - h * 0.88 * e);
    this.glow(x, y - h * 0.35 * e, h * 1.1, h * 1.1 * Math.max(0.5, e), hsl(hue, 100, 60), 0.5 * a);   // เรืองรอบต้น
  }
  /** ต้นคริสตัลโผล่ (eb ยืดเด้ง) แล้วจางหาย — ใช้ซ้ำใน spike / twin / nova */
  crystalPop(x: number, y: number, w: number, h: number, hue: number | (() => number), dur: number) {
    const hh = typeof hue === "function" ? hue() : hue;
    this.fx("over", dur, (g, o, p) => {
      const e = p < 0.14 ? eb(p / 0.14) : 1, a = p > 0.8 ? 1 - (p - 0.8) / 0.2 : 1;
      this.drawCrystal(g, x, y, w, h, hh, e, a);
      void o;
    });
  }
  shardBurst(x: number, y: number, n: number, hueF: () => number, pw = 1) {
    for (let i = 0; i < n; i++) this.P({ x, y, vx: rnd(-380, 380) * pw, vy: rnd(-620, -120) * pw, g: 1300, life: rnd(0.5, 1.0), s: rnd(5, 10), type: "s", rot: rnd(0, TAU), vr: rnd(-10, 10), h: hueF(), sa: 95, l: 68 });
  }

  // ---------- วงเตือน ----------
  /** วงเตือนตามรูปทรงจากแผน server · showAt อยู่ก่อนปัจจุบัน → เริ่มที่ t0 (ชดเชย latency) */
  tele(shape: BossShape, res: number, col: [number, number, number], t0 = 0): Fx {
    const o = this.fx("under", res + 0.18, (g, oo) => this.drawTele(g, oo), undefined, t0);
    o.shape = shape; o.res = res; o.col = col; o.isTele = true;
    return o;
  }
  private drawTele(g: Phaser.GameObjects.Graphics, o: Fx) {
    if (!this.showTele || !o.shape || !o.col || o.res === undefined) return;
    const s = o.shape, p = Math.min(1, o.t / o.res), post = o.t > o.res ? Math.min(1, (o.t - o.res) / 0.18) : 0, al = 1 - post;
    const PY = s.py ?? PYD;
    const pul = 0.5 + 0.5 * Math.sin(o.t * 16), [h, sa, l] = o.col;   // pul = จังหวะกะพริบ (เหลือเฉพาะวงปลอดภัยของท่าไม้ตาย)
    const edge = p > 0.82 ? 0xffffff : hsl(h, sa, l + 22);
    if (s.k === "c") {
      const R = s.r;
      g.fillStyle(hsl(h, sa, l), BASE_A * al).fillEllipse(s.x, s.y, R * 2, R * 2 * PY, SEG);
      if (p > 0) g.fillStyle(hsl(h, sa, l), PROG_A * al).fillEllipse(s.x, s.y, R * 2 * p, R * 2 * p * PY, SEG);
      g.lineStyle(3.5, edge, 0.95 * al).strokeEllipse(s.x, s.y, R * 2, R * 2 * PY, SEG);
    } else if (s.k === "r") {
      const full = stripPts(s.x, s.y, s.len, s.w, s.ang, 1, PY);
      g.fillStyle(hsl(h, sa, l), BASE_A * al).fillPoints(full, true);
      if (p > 0) g.fillStyle(hsl(h, sa, l), PROG_A * al).fillPoints(stripPts(s.x, s.y, s.len, s.w, s.ang, p, PY), true);
      g.lineStyle(3, edge, 0.95 * al).strokePoints(full, true);
    } else if (s.k === "s") {   // พัด (บอสโลก)
      const pts = (rr: number) => { const n = Math.max(8, Math.ceil(s.w / 0.08)), out = [new Phaser.Math.Vector2(s.x, s.y)]; for (let i = 0; i <= n; i++) { const a = s.a - s.w / 2 + (s.w * i) / n; out.push(new Phaser.Math.Vector2(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr * PY)); } return out; };
      const full = pts(s.r);
      g.fillStyle(hsl(h, sa, l), BASE_A * al).fillPoints(full, true);
      if (p > 0) g.fillStyle(hsl(h, sa, l), PROG_A * al).fillPoints(pts(s.r * p), true);
      g.lineStyle(3, edge, 0.95 * al).strokePoints(full, true);
    } else if (s.k === "d") {   // วงแหวน (ข้างในปลอดภัย) — เส้นหนาเท่าความกว้างวงแหวน
      // เดิม: เส้นหนาเท่าความกว้างวงแหวน (strokeEllipse กว้างหลายร้อย px) = ชิ้นส่วนซ้อนกันเป็นรังสีแดงทั้งวง + วาดหนัก (ผู้ใช้แจ้ง 2026-10-25) → รูปหลายเหลี่ยมวงแหวนชิ้นเดียว
      const wd = s.r1 - s.r0;
      g.fillStyle(hsl(h, sa, l), BASE_A * al).fillPoints(ringPts(s.x, s.y, s.r0, s.r1, PY), true);
      if (p > 0.01) g.fillStyle(hsl(h, sa, l), PROG_A * al).fillPoints(ringPts(s.x, s.y, s.r0, s.r0 + wd * p, PY), true);
      g.lineStyle(3, edge, 0.95 * al).strokeEllipse(s.x, s.y, s.r1 * 2, s.r1 * 2 * PY, SEG).strokeEllipse(s.x, s.y, s.r0 * 2, s.r0 * 2 * PY, SEG);
    } else if (s.k === "m") {   // ทั้งลานยกเว้นวงปลอดภัยหลายวง: แดงทั้งจอ + วงเขียวทับ
      const v = this.scene.cameras.main.worldView;
      g.fillStyle(hsl(h, sa, l), (BASE_A + 0.12 * p) * al).fillRect(v.x - 40, v.y - 40, v.width + 80, v.height + 80);
      for (const z of s.safes) {
        g.fillStyle(0x1b5e33, 0.55 * al).fillEllipse(z.x, z.y, z.r * 2, z.r * 2 * PY, 48);
        g.lineStyle(4, 0x8cffb4, (0.8 + 0.2 * pul) * al).strokeEllipse(z.x, z.y, z.r * 2, z.r * 2 * PY, 48);
      }
    } else if (s.k === "g" && s.gs && s.gs.length > 1) {   // วงแหวนหลายช่องว่าง (ชาละวันเกล็ดเพชรระเบิด): ทาสีทีละช่วงระหว่างช่อง + เส้นเขียวกลางทุกช่อง
      const gs = [...s.gs].sort((a, b) => a - b);
      gs.forEach((g0, i) => {
        const a0 = g0 + s.gw / 2, a1 = (i + 1 < gs.length ? gs[i + 1] : gs[0] + TAU) - s.gw / 2;
        const seg = arcRingPts(s.x, s.y, s.r0, s.r1, a0, a1, PY);
        g.fillStyle(hsl(h, sa, l), BASE_A * al).fillPoints(seg, true);
        if (p > 0.01) g.fillStyle(hsl(h, sa, l), PROG_A * al).fillPoints(arcRingPts(s.x, s.y, s.r0, s.r0 + (s.r1 - s.r0) * p, a0, a1, PY), true);
        g.lineStyle(3, edge, 0.95 * al).strokePoints(seg, true);
        g.lineStyle(4, 0x8cffb4, (0.7 + 0.3 * pul) * al).lineBetween(s.x + Math.cos(g0) * s.r0, s.y + Math.sin(g0) * s.r0 * PY, s.x + Math.cos(g0) * s.r1, s.y + Math.sin(g0) * s.r1 * PY);
      });
    } else if (s.k === "g") {   // วงแหวนมีช่องว่าง (ปู่ร้อยพระ): ช่องว่างไม่ทาสี + เส้นเขียวบอกทางลอด
      const full = gapRingPts(s.x, s.y, s.r0, s.r1, s.ga, s.gw, PY);
      g.fillStyle(hsl(h, sa, l), BASE_A * al).fillPoints(full, true);
      if (p > 0.01) g.fillStyle(hsl(h, sa, l), PROG_A * al).fillPoints(gapRingPts(s.x, s.y, s.r0, s.r0 + (s.r1 - s.r0) * p, s.ga, s.gw, PY), true);
      g.lineStyle(3, edge, 0.95 * al).strokePoints(full, true);
      const gm = (s.r0 + s.r1) / 2;
      g.lineStyle(4, 0x8cffb4, (0.7 + 0.3 * pul) * al).lineBetween(s.x + Math.cos(s.ga) * s.r0, s.y + Math.sin(s.ga) * s.r0 * PY, s.x + Math.cos(s.ga) * s.r1, s.y + Math.sin(s.ga) * s.r1 * PY);
      void gm;
    } else {
      const A = BOSS_CFG.arena, M = 80;
      arenaMinusEllipse(g, A.x0 - M, A.y0 - M, A.x1 + M, A.y1 + M, s.sx, s.sy, s.sr, s.sr * PY, hsl(h, sa, l), (BASE_A + 0.04 + 0.1 * p) * al);
    }
  }
  /** วงปลอดภัยสีเขียว (ฝนคริสตัล) */
  safeZone(sz: { x: number; y: number; r: number }, dur: number, t0 = 0) {
    this.fx("under", dur, (g, o) => {
      const pul = 0.5 + 0.5 * Math.sin(o.t * 8), R = sz.r;
      g.fillStyle(0x5fd08a, 0.07).fillEllipse(sz.x, sz.y, R * 2, R * 2 * PY, 48);
      g.lineStyle(R * 0.28, 0x5fd08a, 0.12 + 0.06 * pul).strokeEllipse(sz.x, sz.y, R * 1.86, R * 1.86 * PY, 48);
      g.lineStyle(3.5, 0x8cffb4, 0.8 + 0.2 * pul).strokeEllipse(sz.x, sz.y, R * 2, R * 2 * PY, 48);
      dashEllipse(g, sz.x, sz.y, R * 0.8, R * 0.8 * PY, 10 / (R * 0.8), 9 / (R * 0.8), o.t * 30 / (R * 0.8), 2, 0x8cffb4, 0.8);
    }, undefined, t0);
  }

  // ---------- ตัวบอส: ยืดหด / ออร่า / ท่าตี ----------
  /** ยืดหดตัวบอส (เฉพาะเมื่อไม่มีเฟรมท่าตีจริง เหมือน tw ในดีโม) */
  tw(k: "sx" | "sy" | "ox" | "rot", to: number, dur: number, e: (p: number) => number = eo) {
    if (this.realAttack()) return;
    const from = this.bs[k];
    this.fx("none", dur, null, (_o, _dt, p) => { this.bs[k] = from + (to - from) * e(p); });
  }
  /** ออร่าสีทับตัวบอส (ADD) auraA = ความเข้ม */
  twAura(to: number, dur: number) {
    const from = this.bs.auraA;
    this.fx("none", dur, null, (_o, _dt, p) => { this.bs.auraA = from + (to - from) * eo(p); });
  }
  realAttack(): boolean { return (this.actor?.attackFrames() ?? 0) > 0; }
  /** เริ่มท่าตี: res = วินาทีที่ฟาดโดน · hits = จังหวะโดนเพิ่ม · hold/loop ตามดีโม */
  atk(cast: Cast, res: number, o: { hits?: number[]; hold?: number; loop?: number } = {}) {
    const a = this.actor;
    if (!a || a.attackFrames() <= 0) return;
    const N = a.attackFrames();
    cast.atk = { res, hits: [res, ...(o.hits ?? [])], hold: o.hold ?? 0, loop: o.loop ?? 0, im: clamp(a.impactFrame(), 0, N - 1), N, last: -1 };
  }
  private atkFrame(c: Cast): number {
    const a = c.atk!, e = c.t, Wd = Math.max(0.1, a.res - 0.12);
    if (e < Wd) return a.im === 0 ? 0 : Math.min(a.im - 1, Math.floor(e / Wd * a.im));
    if (e < a.res) return a.im;
    if (a.loop && e < a.res + a.loop) return Math.floor((e - a.res) * 14) % a.N;
    const last = Math.max(...a.hits), span = a.hold ? a.res + a.hold : a.loop ? a.res + a.loop : last + 0.14;
    if (e < span) return a.im;
    const qq = (e - span) / 0.45;
    if (qq < 1 && a.im < a.N - 1) return Math.min(a.N - 1, a.im + 1 + Math.floor(qq * (a.N - a.im - 1)));
    return -1;
  }
  /** ใช้ค่ายืดหด/สั่น/ออร่ากับสไปรต์บอส (ทำเมื่อมีการเปลี่ยนจากค่าปกติเท่านั้น แล้วคืนค่าเดิมตอนจบ) */
  private applyBody() {
    const a = this.actor, b = this.bs;
    if (!a || !a.sprite.active) { this.bodyApplied = false; return; }
    const s = a.sprite;
    const neutral = Math.abs(b.sx - 1) + Math.abs(b.sy - 1) + Math.abs(b.ox) + Math.abs(b.rot) + b.jit < 1e-4 && !(b.aura !== null && b.auraA > 0.005) && !b.rainbow;
    if (neutral) {
      if (this.bodyApplied) { s.setScale(a.baseScale).setRotation(0); s.x = this.baseX; this.bodyApplied = false; }
      if (this.aura) this.aura.setVisible(false);
      return;
    }
    if (!this.bodyApplied) { this.baseX = s.x; this.bodyApplied = true; }
    s.setScale(a.baseScale * b.sx, a.baseScale * b.sy).setRotation(b.rot);
    s.x = this.baseX + b.ox + (b.jit ? rnd(-b.jit, b.jit) : 0);
    // ออร่า: ภาพเงาสีทับตัวบอส (ADD) · ร่างสาม = ไล่สีรุ้งเบา ๆ ตลอด
    const col = b.rainbow ? hsl((this.clock * 90) % 360, 100, 60) : b.aura;
    const al = b.rainbow ? 0.22 + 0.1 * Math.sin(this.clock * 3) : b.auraA;
    if (col === null || al <= 0.005) { this.aura?.setVisible(false); return; }
    if (!this.aura || !this.aura.active) {
      this.aura = this.scene.add.sprite(0, 0, s.texture.key).setBlendMode(ADD);
      s.parentContainer?.add(this.aura);
    }
    if (this.aura.parentContainer !== s.parentContainer && s.parentContainer) s.parentContainer.add(this.aura);
    this.aura.setTexture(s.texture.key, s.frame.name).setOrigin(s.originX, s.originY).setPosition(s.x, s.y).setScale(s.scaleX, s.scaleY).setRotation(s.rotation).setFlipX(s.flipX).setTintFill(col).setAlpha(al).setVisible(true);
  }

  // ---------- วนทุกเฟรม ----------
  private onUpdate(_t: number, deltaMs: number) {
    if (this.destroyed) return;
    const raw = Math.min(0.05, deltaMs / 1000);
    let sc = this.timeScale;
    if (this.hs > 0) { this.hs -= raw; sc *= 0.04; if (this.hs <= 0) this.unslow(); }
    const dt = raw * sc;
    this.dt = dt; this.clock += dt;
    for (const c of this.casts) c.t += dt;
    // ตัวจับเวลา
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i]; t.t -= dt;
      if (t.t <= 0) { this.timers.splice(i, 1); this.cur = t.tag; try { t.f(); } finally { this.cur = null; } }
    }
    // fx
    for (const o of this.fxs) {
      if (o.dead) continue;
      o.t += dt;
      const p = Math.min(1, o.t / o.dur);
      this.cur = o.tag; o.upd?.(o, dt, p); this.cur = null;
      if (o.t >= o.dur) { o.dead = true; o.end?.(); }
    }
    for (let i = this.fxs.length - 1; i >= 0; i--) if (this.fxs[i].dead) this.fxs.splice(i, 1);
    // อนุภาค
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.life -= dt;
      if (p.life <= 0) { this.release(p.img); this.parts.splice(i, 1); continue; }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy *= k; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.s = Math.max(0.1, p.s + p.ds * dt);
      const sc2 = p.type === "c" || p.type === "d" ? p.s / 16 : p.s / 8;
      p.img.setPosition(p.x, p.y).setScale(sc2).setRotation(p.rot).setAlpha(Math.pow(Math.max(0, p.life / p.max), 0.7) * p.a);
    }
    // ท่าตี + แถบร่าย
    for (let i = this.casts.length - 1; i >= 0; i--) {
      const c = this.casts[i];
      if (c.atk && this.actor) {
        const f = this.atkFrame(c);
        if (f < 0) { this.actor.endAttack(); c.atk = null; }
        else if (f !== c.atk.last) { c.atk.last = f; this.actor.setAttackFrame(f); }
      }
      if (c.windup > 0) this.ui.setCast(c.name, c.t, c.windup, c.barCol);
      if (c.t > Math.max(c.windup + 0.25, 0.5) && !c.atk && !this.hasLive(c)) { this.casts.splice(i, 1); }
    }
    if (!this.casts.some((c) => c.windup > 0 && c.t <= c.windup + 0.25)) this.ui.hideCast();
    // จอ
    this.flashA = Math.max(0, this.flashA - raw * 2.2);
    this.paintOverlays();
    this.applyBody();
    // วาด
    for (const g of Object.values(this.gfx)) g.clear();
    this.glowN = 0;
    for (const o of this.fxs) {
      if (o.dead || o.layer === "none") continue;
      const p = Math.min(1, o.t / o.dur);
      if (o.draw) o.draw(this.gfx[o.layer], o, p);
      if (o.drawAdd) o.drawAdd(this.gfx[(o.layer + "Add") as "underAdd" | "overAdd"], o, p);
    }
    for (let i = this.glowN; i < this.glows.length; i++) if (this.glows[i].visible) this.glows[i].setVisible(false);
    if (this.debugEl && ++this.dbgN % 8 === 0) this.debugEl.textContent = `${Math.round(this.scene.game.loop.actualFps)} FPS · อนุภาค ${this.parts.length}/${maxParts()} · เอฟเฟกต์ ${this.fxs.length} · ธาตุ ${Math.round(this.elHue)}°${q("", " · คุณภาพต่ำ")}`;
  }
  private hasLive(c: Cast): boolean { return this.fxs.some((o) => o.tag === c && !o.dead) || this.timers.some((t) => t.tag === c); }
}

export interface Pal { h: () => number; fl: number; ring: [[number, number, number], [number, number, number]] }

/** วงรีประ (ส่วนโค้ง dash/gap เป็นมุมในระนาบ) */
/** วงเตือน (ผู้ใช้สั่ง 2026-10-25 "วาดให้เบาลง ลดชั้นแสงซ้อน ยังเห็นชัดว่าต้องหลบตรงไหน"): พื้นจางคงที่ (ไม่กะพริบ) + ชั้นนับถอยหลังที่ขยายจนถึงจังหวะโดน + เส้นขอบชัด */
const BASE_A = 0.16, PROG_A = 0.24, SEG = 40;
function dashEllipse(g: Phaser.GameObjects.Graphics, cx: number, cy: number, rx: number, ry: number, dash: number, gap: number, off: number, lw: number, col: number, a: number) {
  g.lineStyle(lw, col, a);
  for (let s = -off % (dash + gap); s < TAU; s += dash + gap) {
    const a0 = Math.max(0, s), a1 = Math.min(TAU, s + dash);
    if (a1 <= a0) continue;
    g.beginPath();
    const n = Math.max(2, Math.ceil((a1 - a0) / 0.15));
    for (let i = 0; i <= n; i++) { const a2 = a0 + (a1 - a0) * i / n, px = cx + Math.cos(a2) * rx, py = cy + Math.sin(a2) * ry; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.strokePath();
  }
}

/** แถบหมุนในระนาบ (ความยาว len กว้าง w มุม ang) ฉายลงจอด้วย PY · frac = ส่วนที่เติมจากปลายซ้าย (0..1) */
export function stripPts(cx: number, cy: number, len: number, w: number, ang: number, frac: number, py = PY): Phaser.Math.Vector2[] {
  const c = Math.cos(ang), s = Math.sin(ang), x0 = -len / 2, x1 = -len / 2 + len * frac, hw = w / 2;
  return ([[x0, -hw], [x1, -hw], [x1, hw], [x0, hw]] as const).map(([lx, ly]) => new Phaser.Math.Vector2(cx + lx * c - ly * s, cy + (lx * s + ly * c) * py));
}

/** เติมทั้งกรอบ (x0,y0)-(x1,y1) ยกเว้นวงรีปลอดภัย: แบ่งเป็นสามเหลี่ยมรอบวง (Graphics ไม่มีรูกลางให้เจาะ) */
function arenaMinusEllipse(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, cx: number, cy: number, rx: number, ry: number, color: number, alpha: number) {
  // รูปหลายเหลี่ยมชิ้นเดียวแบบรูกุญแจ: ขอบลาน (ทวนเข็ม) → สะพานเข้าวงรีที่มุม 0 → รอบวงรี (ตามเข็ม) → กลับ · เดิมวาดสามเหลี่ยมแยก ~100 ชิ้น/เฟรม (รอยต่อเห็นเป็นรังสี)
  const V = (x: number, y: number) => new Phaser.Math.Vector2(x, y);
  const pts = [V(x1, cy), V(x1, y0), V(x0, y0), V(x0, y1), V(x1, y1), V(x1, cy)];
  for (let i = 0; i <= SEG; i++) { const a = -(i / SEG) * TAU; pts.push(V(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry)); }
  g.fillStyle(color, alpha).fillPoints(pts, true);
}
/** วงแหวนวงรี (r0 ใน → r1 นอก · บีบแนวตั้ง py) เป็นรูปหลายเหลี่ยมชิ้นเดียวแบบรูกุญแจ */
/** วงแหวนที่เว้นช่องว่างมุม ga กว้าง gw (ปู่ร้อยพระ) = ส่วนโค้งชิ้นเดียวจาก ga+gw/2 ถึง ga+2π−gw/2 */
export function gapRingPts(cx: number, cy: number, r0: number, r1: number, ga: number, gw: number, py: number): Phaser.Math.Vector2[] {
  const out: Phaser.Math.Vector2[] = [], a0 = ga + gw / 2, span = TAU - gw, n = Math.max(12, Math.ceil(SEG * span / TAU));
  for (let i = 0; i <= n; i++) { const a = a0 + (span * i) / n; out.push(new Phaser.Math.Vector2(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * py)); }
  for (let i = n; i >= 0; i--) { const a = a0 + (span * i) / n; out.push(new Phaser.Math.Vector2(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * py)); }
  return out;
}
/** ช่วงวงแหวนจากมุม a0 ถึง a1 (เรเดียน ในระนาบ) */
function arcRingPts(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, py: number): Phaser.Math.Vector2[] {
  const out: Phaser.Math.Vector2[] = [], span = a1 - a0, n = Math.max(6, Math.ceil(SEG * Math.abs(span) / TAU));
  for (let i = 0; i <= n; i++) { const a = a0 + (span * i) / n; out.push(new Phaser.Math.Vector2(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * py)); }
  for (let i = n; i >= 0; i--) { const a = a0 + (span * i) / n; out.push(new Phaser.Math.Vector2(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * py)); }
  return out;
}
function ringPts(cx: number, cy: number, r0: number, r1: number, py: number): Phaser.Math.Vector2[] {
  const out: Phaser.Math.Vector2[] = [];
  for (let i = 0; i <= SEG; i++) { const a = (i / SEG) * TAU; out.push(new Phaser.Math.Vector2(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * py)); }
  for (let i = SEG; i >= 0; i--) { const a = (i / SEG) * TAU; out.push(new Phaser.Math.Vector2(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * py)); }
  return out;
}
