// แสงเรืองของโคม กองไฟ คริสตัล บ่อเรือง (แมพมีชีวิต · สัญญา types.ts · ค่าตั้ง config.ts lights)
// ภาพ AMB_TEX.glow ผสม ADD (ใช้ได้ทั้ง WebGL/Canvas) · ใช้พูลภาพจำกัดจำนวน (ต่ำ 24 สูง 60) เลือกดวงใกล้กลางจอทุก ~0.5 วิ
// ไฟวูบ = ผลรวม sine เร็ว 3 ลูก · หายใจ = sine ช้า (alpha 60–100%) · กองไฟมีประกายไฟลอยขึ้น (พูลต่อดวง สร้างครั้งเดียว)
import Phaser from "phaser";
import type { LightCfg } from "./config";
import { AMB_DEPTH, AMB_LIGHT_DZ, byLevel, type AmbCtx, type AmbLayer } from "./types";
import { AMB_TEX } from "./textures";

const GLOW_PX = 128;   // ขนาดจริงของ AMB_TEX.glow
const DOT_PX = 16;     // ขนาดจริงของ AMB_TEX.dot
const REPICK_MS = 500;
const FADE_IN_MS = 300;
const EMBER_COLORS = [0xffb347, 0xff8a2a, 0xffd27a, 0xff6a1e];
const TAU = Math.PI * 2;

interface Spark {
  img: Phaser.GameObjects.Image;
  age: number; life: number; delay: number;
  x0: number; y0: number; vy: number; wob: number; wf: number; wph: number; sc: number;
}

interface Src {
  x: number; y: number; cfg: LightCfg;
  /** ของต้นทาง (อ่าน depth ตอนจับคู่ภาพ) */
  prop: AmbCtx["props"][number];
  /** ขนาดแสดงพื้นฐาน (เส้นผ่านศูนย์กลาง px) / scale ของภาพ glow */
  d: number; sc: number;
  /** รัศมีเผื่อตรวจในจอ */
  rv: number;
  /** แอ่งแสงบนพื้น (AMB_DEPTH.glow) แทนทับตัวของ */
  ground: boolean;
  p1: number; p2: number; p3: number; pph: number;
  img: Phaser.GameObjects.Image | null;
  vis: number;
  /** รอบที่ถูกเลือกล่าสุด */
  pick: number;
  d2: number;
  sparks: Spark[] | null;
}

export function createLights(ctx: AmbCtx): AmbLayer | null {
  const cfgs = ctx.cfg.lights;
  if (!cfgs?.length) return null;
  const scene = ctx.scene;
  const srcs: Src[] = [];
  const level = ctx.level;
  // ของ 1 ชิ้นจับได้หลายค่าตั้ง (โคม + แอ่งแสงบนพื้น)
  for (const p of ctx.props) {
    for (const c of cfgs) {
      if (!c.match.some((m) => p.kind.startsWith(m))) continue;
      const ps = p.scale || 1;
      const d = c.radius * 2 * ps;
      // ชั้นความลึก: ไฟวูบทับตัวของ · แสงหายใจล้วน ระดับต่ำลงพื้น (รวม ADD เป็นชุดเดียว ไม่สลับโหมดผสมกลางของ/ตัวละคร)
      const ground = c.layer ? c.layer === "ground" : c.flicker <= 0 && level === "low";
      srcs.push({
        x: p.x + (c.dx ?? 0) * ps * (p.flip ? -1 : 1), y: p.y - c.dy * ps, cfg: c, prop: p, d, sc: d / GLOW_PX, rv: d * 0.6, ground,
        p1: Math.random() * TAU, p2: Math.random() * TAU, p3: Math.random() * TAU, pph: Math.random() * TAU,
        img: null, vis: 0, pick: -1, d2: 0, sparks: null,
      });
    }
  }
  if (!srcs.length) return null;

  const cap = Math.min(srcs.length, byLevel([24, 60] as const, level));
  const perEmber = byLevel([4, 10] as const, level);
  const useEmbers = !ctx.reduceMotion;
  // Canvas ไม่รองรับ tint (ภาพขาวล้วน) → ลดความสว่างลงไม่ให้เป็นวงขาวจ้า
  const isCanvas = scene.sys.game.renderer.type === Phaser.CANVAS;
  const aMul = isCanvas ? 0.45 : 1;

  // พูลภาพแสง สร้างครั้งเดียวเท่าเพดาน
  const free: Phaser.GameObjects.Image[] = [];
  const all: Phaser.GameObjects.Image[] = [];
  for (let i = 0; i < cap; i++) {
    const g = scene.add.image(0, 0, AMB_TEX.glow).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    all.push(g); free.push(g);
  }
  const sparksAll: Phaser.GameObjects.Image[] = [];
  const cand: Src[] = [];
  let round = 0;
  let nextPick = 0;

  const release = (s: Src) => {
    if (s.img) { s.img.setVisible(false); free.push(s.img); s.img = null; }
    if (s.sparks) for (const k of s.sparks) { k.img.setVisible(false); k.age = k.life; k.delay = Math.random() * 400; }
  };
  const assign = (s: Src) => {
    const g = free.pop();
    if (!g) return;
    s.img = g; s.vis = 0;
    g.setPosition(s.x, s.y).setTint(s.cfg.color).setScale(s.sc).setAlpha(0)
      .setDepth(s.ground ? AMB_DEPTH.glow : s.prop.img.depth + AMB_LIGHT_DZ).setVisible(true);
  };
  const makeSparks = (s: Src): Spark[] => {
    const out: Spark[] = [];
    const dep = (s.ground ? AMB_DEPTH.glow : s.prop.img.depth + AMB_LIGHT_DZ) + 0.01;
    for (let i = 0; i < perEmber; i++) {
      const img = scene.add.image(s.x, s.y, AMB_TEX.dot).setBlendMode(Phaser.BlendModes.ADD)
        .setTint(EMBER_COLORS[i % EMBER_COLORS.length]).setDepth(dep).setVisible(false);
      sparksAll.push(img);
      out.push({ img, age: 1, life: 1, delay: Math.random() * 900, x0: 0, y0: 0, vy: 0, wob: 0, wf: 0, wph: 0, sc: 0 });
    }
    return out;
  };

  /** เลือกดวงในจอที่ใกล้กลางจอที่สุดไม่เกินเพดาน · ดวงเดิมที่ยังถูกเลือกคงภาพเดิม (ไม่กระพริบ) */
  const repick = (view: Phaser.Geom.Rectangle) => {
    round++;
    const cx = view.centerX, cy = view.centerY;
    cand.length = 0;
    for (const s of srcs) {
      if (s.x + s.rv < view.x || s.x - s.rv > view.right || s.y + s.rv < view.y || s.y - s.rv > view.bottom) continue;
      const dx = s.x - cx, dy = s.y - cy;
      s.d2 = dx * dx + dy * dy;
      cand.push(s);
    }
    if (cand.length > cap) { cand.sort((a, b) => a.d2 - b.d2); cand.length = cap; }
    for (const s of cand) s.pick = round;
    for (const s of srcs) if (s.img && s.pick !== round) release(s);
    for (const s of cand) if (!s.img) assign(s);
  };

  const updSparks = (s: Src, dt: number) => {
    const ks = s.sparks ?? (s.sparks = makeSparks(s));
    const ps = s.prop.scale || 1;
    for (const k of ks) {
      if (k.age >= k.life) {
        k.delay -= dt;
        if (k.delay > 0) continue;
        k.age = 0; k.life = 0.8 + Math.random() * 0.7;
        k.x0 = s.x + (Math.random() - 0.5) * 14 * ps; k.y0 = s.y + (Math.random() - 0.5) * 8 * ps;
        k.vy = 20 + Math.random() * 20; k.wob = 3 + Math.random() * 5; k.wf = 3 + Math.random() * 4; k.wph = Math.random() * TAU;
        k.sc = (2 + Math.random() * 2.5) / DOT_PX;
        k.img.setVisible(true);
      }
      k.age += dt / 1000;
      if (k.age >= k.life) { k.img.setVisible(false); k.delay = Math.random() * 400; continue; }
      const u = k.age / k.life;
      const a = (u < 0.12 ? u / 0.12 : Math.pow(1 - (u - 0.12) / 0.88, 1.2)) * aMul;
      k.img.setPosition(k.x0 + Math.sin(k.age * k.wf + k.wph) * k.wob, k.y0 - k.vy * k.age)
        .setScale(k.sc * (1 - 0.5 * u)).setAlpha(a);
    }
  };

  return {
    update(time, dt, view) {
      if (time >= nextPick) { nextPick = time + REPICK_MS; repick(view); }
      const sec = time / 1000;
      for (const s of cand) {
        const g = s.img;
        if (!g) continue;
        const inView = !(s.x + s.rv < view.x || s.x - s.rv > view.right || s.y + s.rv < view.y || s.y - s.rv > view.bottom);
        if (!inView) {
          if (g.visible) g.setVisible(false);
          if (s.sparks) for (const k of s.sparks) if (k.age < k.life) { k.img.setVisible(false); k.age = k.life; }
          continue;
        }
        if (!g.visible) g.setVisible(true);
        const c = s.cfg;
        s.vis = Math.min(1, s.vis + dt / FADE_IN_MS);
        let am = 1, sm = 1;
        if (c.flicker > 0) {
          const n = 0.5 * Math.sin(sec * 9.7 + s.p1) + 0.3 * Math.sin(sec * 15.3 + s.p2) + 0.2 * Math.sin(sec * 23.1 + s.p3);
          am *= 1 + c.flicker * 0.35 * n;
          sm *= 1 + c.flicker * 0.08 * n;
        }
        if (c.pulse > 0) {
          const b = Math.sin((TAU * sec) / c.pulse + s.pph);
          am *= 0.8 + 0.2 * b;
          sm *= 0.97 + 0.03 * b;
        }
        g.setAlpha(Math.min(1, c.alpha * am * s.vis * aMul)).setScale(s.sc * sm);
        if (c.embers && useEmbers) updSparks(s, dt);
      }
    },
    destroy() {
      for (const g of all) g.destroy();
      for (const g of sparksAll) g.destroy();
      all.length = 0; free.length = 0; sparksAll.length = 0; cand.length = 0;
      for (const s of srcs) { s.img = null; s.sparks = null; }
      srcs.length = 0;
    },
  };
}
