// ของลอยในอากาศ (แมพมีชีวิต · สัญญา types.ts · ค่าตั้ง config.ts AirCfg)
// mote = ละอองแสงลอยขึ้น · petal/leaf = กลีบ/ใบปลิวตามลม · firefly = หิ่งห้อยวนรอบของที่ match · ember = ประกายไฟลอยขึ้น
// พูล Image สร้างครั้งเดียว ไม่มี tween ต่อเม็ด (คำนวณเองใน update) · อนุภาคอยู่รอบกล้องเท่านั้น (กรอบเห็น + ขอบ M) ออกนอกขอบ = เกิดใหม่
import Phaser from "phaser";
import { AMB_DEPTH, byLevel } from "./types";
import type { AmbCtx, AmbLayer } from "./types";
import type { AirCfg } from "./config";
import { AMB_TEX } from "./textures";

/** ขอบรอบกรอบกล้อง (px โลก) ที่ยังจำลองอนุภาคอยู่ */
const M = 80;
const TAU = Math.PI * 2;
/** ตรวจว่าของ (ที่หิ่งห้อยวน) อยู่ในจอทุกกี่ ms */
const ANCHOR_MS = 400;
const ADD = Phaser.BlendModes.ADD;
/** สีประกายไฟเริ่มต้น (ember ไม่ได้ตั้งสี) */
const EMBER_COLORS = [0xffa040, 0xff7a2e, 0xffd27a];
const NORMAL = Phaser.BlendModes.NORMAL;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: readonly T[]): T => a[(Math.random() * a.length) | 0];
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (e0: number, e1: number, v: number) => { const t = clamp01((v - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

/** สถานะอนุภาค 1 เม็ด (จองครั้งเดียว ใช้ซ้ำ) */
interface P {
  img: Phaser.GameObjects.Image;
  /** หิ่งห้อย: แกนจุดกลาง (img = แสงรอบ) */
  core: Phaser.GameObjects.Image | null;
  live: boolean;
  x: number; y: number; vx: number; vy: number;
  age: number; life: number;
  /** เฟสสุ่มสำหรับ sin ต่าง ๆ */
  p1: number; p2: number; p3: number;
  /** ความถี่สุ่ม (rad/วินาที) */
  f1: number; f2: number;
  /** สเกลฐานของภาพ */
  s: number;
  rot: number; spin: number;
  /** หิ่งห้อย: ทิศเดินปัจจุบัน + จุดบ้าน (ของที่วน) */
  hd: number; hx: number; hy: number; anchor: number;
}

type AnchorSet = { xs: Float32Array; ys: Float32Array; sc: Float32Array; inView: Uint8Array; vis: number[] };
/** anc = ชุดของที่เกาะ (หาไว้ครั้งเดียวตอนสร้าง ไม่ต่อสตริงคีย์ทุกเฟรม) */
interface Group { cfg: AirCfg; ps: P[]; seeded: boolean; anc: AnchorSet | undefined }

export function createAir(ctx: AmbCtx): AmbLayer | null {
  const list = ctx.cfg.air;
  if (!list?.length) return null;
  const scene = ctx.scene;
  const rm = ctx.reduceMotion;
  /** ลดการเคลื่อนไหว = ความเร็วครึ่งหนึ่ง */
  const spd = rm ? 0.5 : 1;
  const groups: Group[] = [];
  const all: Phaser.GameObjects.Image[] = [];
  // Canvas ไม่รองรับ tint (ภาพขาวล้วน) → ของ ADD (ละออง หิ่งห้อย ประกายไฟ) ลดความสว่าง ไม่ให้เป็นจุดขาวจ้า (แบบ lights.ts)
  const aMul = scene.sys.game.renderer.type === Phaser.CANVAS ? 0.45 : 1;

  // ของที่หิ่งห้อย/ประกายไฟเกาะ (กรองครั้งเดียวต่อกลุ่ม): ใช้ร่วมกันด้วยคีย์ near
  const anchorSets = new Map<string, AnchorSet>();
  const anchorKey = (c: AirCfg) => (c.near ?? []).join("|");
  for (const c of list) {
    if (!c.near?.length) continue;
    const k = anchorKey(c);
    if (anchorSets.has(k)) continue;
    const near = c.near;
    const hit = ctx.props.filter((p) => near.some((n) => p.kind.startsWith(n)));
    const n = hit.length;
    const s: AnchorSet = { xs: new Float32Array(n), ys: new Float32Array(n), sc: new Float32Array(n), inView: new Uint8Array(n), vis: [] };
    hit.forEach((p, i) => { s.xs[i] = p.x; s.ys[i] = p.y; s.sc[i] = p.scale || 1; });
    anchorSets.set(k, s);
  }

  for (const c of list) {
    let n = byLevel(c.count, ctx.level);
    if (rm) n = Math.floor(n / 2);
    if (n <= 0) continue;
    const colors = c.colors?.length ? c.colors : c.kind === "ember" ? EMBER_COLORS : null;
    if (!colors) continue;
    if (c.near?.length && !anchorSets.get(anchorKey(c))?.xs.length) continue; // แมพไม่มีของให้เกาะ
    const ps: P[] = [];
    for (let i = 0; i < n; i++) {
      const key = c.kind === "petal" ? AMB_TEX.petal : c.kind === "leaf" ? AMB_TEX.leaf : c.kind === "firefly" ? AMB_TEX.glow : AMB_TEX.dot;
      const img = scene.add.image(0, 0, key).setDepth(AMB_DEPTH.air).setVisible(false)
        .setBlendMode(c.kind === "petal" || c.kind === "leaf" ? NORMAL : ADD);
      all.push(img);
      let core: Phaser.GameObjects.Image | null = null;
      if (c.kind === "firefly") {
        core = scene.add.image(0, 0, AMB_TEX.dot).setDepth(AMB_DEPTH.air + 0.01).setVisible(false).setBlendMode(ADD);
        all.push(core);
      }
      ps.push({ img, core, live: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, p1: 0, p2: 0, p3: 0, f1: 1, f2: 1, s: 1, rot: 0, spin: 0, hd: 0, hx: 0, hy: 0, anchor: -1 });
    }
    groups.push({ cfg: { ...c, colors }, ps, seeded: false, anc: c.near?.length ? anchorSets.get(anchorKey(c)) : undefined });
  }
  if (!groups.length) { for (const o of all) o.destroy(); return null; }

  // กรอบจำลอง (กล้อง + ขอบ) อัปเดตทุกเฟรม
  let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
  let anchorT = -1e9;

  const hide = (p: P) => { p.live = false; p.img.setVisible(false); p.core?.setVisible(false); };

  /** ค่าสุ่มร่วมตอนเกิด (สี ขนาด เฟส) */
  const base = (p: P, c: AirCfg, texPx: number) => {
    const col = pick(c.colors);
    p.img.setTint(col); p.core?.setTint(col);
    p.s = rnd(c.size[0], c.size[1]) / texPx;
    p.p1 = Math.random() * TAU; p.p2 = Math.random() * TAU; p.p3 = Math.random() * TAU;
    p.age = 0; p.live = true;
  };

  /** จุดสุ่มในกรอบจำลอง (เห็น + ขอบ) */
  const inBox = (p: P) => { p.x = rnd(x0, x1); p.y = rnd(y0, y1); };

  /** จุดเกิดฝั่งต้นลม (ขอบนอกจอด้านที่ลมพัดมา) */
  const upwind = (p: P, dx: number, dy: number) => {
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (Math.random() * (ax + ay) < ax) { p.x = dx > 0 ? rnd(x0, x0 + M) : rnd(x1 - M, x1); p.y = rnd(y0, y1); }
    else { p.y = dy > 0 ? rnd(y0, y0 + M) : rnd(y1 - M, y1); p.x = rnd(x0, x1); }
  };

  /** อนุภาคหลุดไกลมาก (กล้องวาร์ป) = กลับมาเกิดในจอ ไม่ต้องรอไหลเข้ามาจากขอบ */
  const farOut = (p: P) => p.x < x0 - M * 2 || p.x > x1 + M * 2 || p.y < y0 - M * 2 || p.y > y1 + M * 2;
  const outBox = (p: P) => p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1;

  const spawnMote = (p: P, c: AirCfg) => {
    base(p, c, 16); inBox(p);
    p.life = rnd(4, 9);
    p.vy = -rnd(6, 14) * spd; p.vx = 0;
    p.f1 = rnd(0.6, 1.4); p.f2 = rnd(0.8, 1.8);
    p.img.setScale(p.s).setVisible(true).setAlpha(0);
  };

  const spawnFlutter = (p: P, c: AirCfg, edge: boolean) => {
    base(p, c, c.kind === "leaf" ? 18 : 16);
    const a = ((c.wind ?? 120) * Math.PI) / 180;
    const sp = (c.speed ?? 20) * rnd(0.7, 1.3) * spd;
    p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
    if (edge) upwind(p, p.vx, p.vy); else inBox(p);
    p.life = rnd(10, 18);
    p.f1 = rnd(1.2, 2.4) * spd; p.f2 = rnd(1.5, 3.2) * spd;
    p.rot = Math.random() * TAU; p.spin = rnd(0.6, 1.8) * (Math.random() < 0.5 ? -1 : 1) * spd;
    p.img.setScale(p.s).setRotation(p.rot).setVisible(true).setAlpha(0);
  };

  const spawnEmber = (p: P, c: AirCfg, anc: AnchorSet | undefined) => {
    if (anc) {
      if (!anc.vis.length) { hide(p); return; }
      const i = pick(anc.vis);
      base(p, c, 16);
      p.x = anc.xs[i] + rnd(-8, 8) * anc.sc[i]; p.y = anc.ys[i] - rnd(6, 16) * anc.sc[i];
    } else { base(p, c, 16); inBox(p); }
    p.life = rnd(1.2, 2.6);
    p.vy = -rnd(18, 34) * spd; p.vx = rnd(-4, 4) * spd;
    p.f1 = rnd(2, 4); p.f2 = 0;
    p.img.setScale(p.s).setVisible(true).setAlpha(0);
  };

  /** หิ่งห้อย: ผูกกับของในจอ 1 ชิ้น (ไม่มีค่า near = วนจุดสุ่มในจอ) */
  const spawnFly = (p: P, c: AirCfg, anc: AnchorSet | undefined) => {
    let hx: number, hy: number;
    if (anc) {
      if (!anc.vis.length) { hide(p); p.anchor = -1; return; }
      const i = pick(anc.vis);
      p.anchor = i;
      hx = anc.xs[i] + rnd(-14, 14) * anc.sc[i]; hy = anc.ys[i] - rnd(10, 40) * anc.sc[i];
    } else { p.anchor = -1; hx = rnd(x0 + M, x1 - M); hy = rnd(y0 + M, y1 - M); }
    base(p, c, 1);
    const sz = p.s; // px
    p.s = (sz * 4) / 128; // แสงรอบ ~ size*4
    p.hx = hx; p.hy = hy;
    const r = rnd(0, 36), a = Math.random() * TAU;
    p.x = hx + Math.cos(a) * r; p.y = hy + Math.sin(a) * r * 0.6;
    p.hd = Math.random() * TAU;
    p.life = 1e9;
    p.f1 = rnd(0.8, 1.6); p.f2 = rnd(TAU / 5, TAU / 2.5); // f2 = รอบกระพริบ 2.5–5 วิ
    p.vx = rnd(9, 17) * spd; // ใช้ vx เก็บความเร็วเดิน
    p.img.setScale(p.s).setVisible(true).setAlpha(0);
    p.core!.setScale(sz / 16).setVisible(true).setAlpha(0);
  };

  const refreshAnchors = () => {
    for (const anc of anchorSets.values()) {
      anc.vis.length = 0;
      for (let i = 0; i < anc.xs.length; i++) {
        const ok = anc.xs[i] >= x0 && anc.xs[i] <= x1 && anc.ys[i] >= y0 && anc.ys[i] <= y1;
        anc.inView[i] = ok ? 1 : 0;
        if (ok) anc.vis.push(i);
      }
    }
  };

  return {
    update(time, dtMs, view) {
      const dt = dtMs / 1000;
      const t = time / 1000;
      x0 = view.x - M; y0 = view.y - M; x1 = view.right + M; y1 = view.bottom + M;
      if (time - anchorT >= ANCHOR_MS) { anchorT = time; refreshAnchors(); }

      for (const g of groups) {
        const c = g.cfg;
        const anc = g.anc;
        const first = !g.seeded;
        g.seeded = true;

        for (const p of g.ps) {
          switch (c.kind) {
            case "mote": {
              // กล้องวาร์ป/เฟรมแรก (กรอบยังไม่ใช่จอจริง) = สุ่มอายุใหม่ ไม่ให้ทุกเม็ดจางเข้าพร้อมกัน
              if (!p.live || p.age >= p.life || outBox(p)) { const far = p.live && farOut(p); spawnMote(p, c); if (first || far) p.age = Math.random() * p.life; }
              p.age += dt;
              p.y += p.vy * dt;
              p.x += Math.sin(t * p.f1 + p.p1) * 7 * spd * dt;
              const fade = Math.min(1, p.age / 1, (p.life - p.age) / 1.2);
              const br = 0.2 + 0.7 * (0.5 + 0.5 * Math.sin(t * p.f2 + p.p2));
              p.img.setPosition(p.x, p.y).setAlpha(clamp01(fade) * br * aMul);
              break;
            }
            case "petal":
            case "leaf": {
              if (!p.live || p.age >= p.life) { spawnFlutter(p, c, false); if (first) p.age = Math.random() * p.life * 0.8; }
              else if (outBox(p)) { const far = farOut(p); spawnFlutter(p, c, !far); if (far) p.age = Math.random() * p.life * 0.8; }
              p.age += dt;
              // ไหวตั้งฉากกับลม + ช้า/เร็วเป็นจังหวะ (กลีบพลิ้ว)
              const sw = Math.sin(t * p.f1 + p.p1);
              const gust = 0.75 + 0.25 * Math.sin(t * p.f1 * 0.5 + p.p3);
              const sp = Math.hypot(p.vx, p.vy) || 1;
              const nx = -p.vy / sp, ny = p.vx / sp;
              p.x += (p.vx * gust + nx * sw * 14 * spd) * dt;
              p.y += (p.vy * gust + ny * sw * 14 * spd) * dt;
              p.rot += p.spin * dt;
              // พลิกสามมิติปลอม: scaleX แกว่งผ่านศูนย์
              const flip = Math.cos(t * p.f2 + p.p2);
              const sx = p.s * (Math.abs(flip) < 0.12 ? (flip < 0 ? -0.12 : 0.12) : flip);
              const fade = Math.min(1, p.age / 0.8, (p.life - p.age) / 1.2);
              p.img.setPosition(p.x, p.y).setRotation(p.rot + sw * 0.35).setScale(sx, p.s).setAlpha(clamp01(fade) * 0.92);
              break;
            }
            case "ember": {
              if (!p.live || p.age >= p.life || outBox(p)) {
                spawnEmber(p, c, anc);
                if (!p.live) break;
                if (first) p.age = Math.random() * p.life;
              }
              p.age += dt;
              p.y += p.vy * dt;
              p.x += (p.vx + Math.sin(t * p.f1 + p.p1) * 6 * spd) * dt;
              const k = p.age / p.life;
              const a = Math.min(1, p.age / 0.15) * (1 - k);
              p.img.setPosition(p.x, p.y).setScale(p.s * (1 - 0.5 * k)).setAlpha(clamp01(a) * aMul);
              break;
            }
            case "firefly": {
              // ของที่วนหลุดจอ (หรือยังไม่ได้ผูก) = ย้ายไปของชิ้นอื่นในจอ · ไม่มีของในจอเลย = ซ่อน
              const lost = anc ? (p.anchor < 0 || !anc.inView[p.anchor]) : outBox(p) || p.hx < x0 || p.hx > x1 || p.hy < y0 || p.hy > y1;
              if (!p.live || lost) {
                if (anc && !anc.vis.length) { if (p.live) hide(p); break; }
                spawnFly(p, c, anc);
                if (!p.live) break;
                if (first) p.age = rnd(0, 2);
              }
              p.age += dt;
              // เลี้ยวนุ่ม ๆ ด้วยผลรวม sin + ดึงกลับบ้านเมื่อห่างเกิน
              p.hd += (Math.sin(t * p.f1 + p.p1) * 1.8 + Math.sin(t * p.f1 * 2.3 + p.p3) * 0.9) * dt;
              const dx = p.hx - p.x, dy = p.hy - p.y;
              if (dx * dx + dy * dy > 48 * 48) {
                const want = Math.atan2(dy, dx);
                let d = want - p.hd;
                d -= Math.round(d / TAU) * TAU;
                p.hd += d * Math.min(1, dt * 2.2);
              }
              p.x += Math.cos(p.hd) * p.vx * dt;
              p.y += Math.sin(p.hd) * p.vx * 0.7 * dt;
              const on = smooth(-0.25, 0.55, Math.sin(t * p.f2 + p.p2));
              const a = clamp01(p.age / 0.8) * on;
              p.img.setPosition(p.x, p.y).setAlpha(a * 0.55 * aMul);
              p.core!.setPosition(p.x, p.y).setAlpha(a * 0.95 * aMul);
              break;
            }
          }
        }
      }
    },
    destroy() {
      for (const o of all) o.destroy();
      all.length = 0;
      groups.length = 0;
      anchorSets.clear();
    },
  };
}
