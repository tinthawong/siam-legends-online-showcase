// เอฟเฟกต์สกิลบอสพญามกรบัว (15 ท่า 2 ร่าง · แพ็ก pack-20261117/02_dungeon_anodat) — ภาพ = sprites/fx/makara/<ชื่อ>.webp (ขาวทอง พื้นใส ไม่ย้อมสี)
// วงเตือน/จังหวะ/ใครโดน มาจากแผนของ server (shared/bossSkills.ts planMakaraCast + server/src/makaraFight.ts) · ท่าบอส = แถวใน sheet makara_f1/makara_f2 (spec.anim)
// วงเตือนบนพื้นใช้ภาพ warn_circle / warn_cone ทับวงเตือนของ engine · บอสไม่มีเงาวงรี · ร่าง 2 มีออร่าดอกบัวค้างที่เท้า
import Phaser from "phaser";
import { BOSS_SKILL, type BossShape, type BossShapePlan } from "../../../shared/bossSkills";
import { TAU, hsl, rnd, type BossFxEngine } from "./engine";
import { q } from "./quality";
import type { SkillEnv } from "./skills";
import type { BossActor } from "./types";

const FX_NAMES = ["leap_crater", "lotus_fireball", "petal_storm", "rage_aura", "roar_wave", "seedpod", "seedpod_burst", "tail_sweep", "warn_circle", "warn_cone", "water_beam", "whirlpool"];
const KEY = (n: string) => `mkfx_${n}`;
const RED: [number, number, number] = [4, 90, 55], CYAN: [number, number, number] = [200, 90, 55], PINK: [number, number, number] = [330, 85, 60];
const PURPLE: [number, number, number] = [275, 80, 60], BLUE: [number, number, number] = [212, 85, 55], GOLD: [number, number, number] = [44, 100, 55];
const GROUND_DEPTH = 5.6;
const live = new Set<Phaser.GameObjects.GameObject>();

/** โหลดภาพเอฟเฟกต์ (ตอนเข้าลาน / ร่ายครั้งแรก · ยังโหลดไม่เสร็จ = ข้ามภาพ วงเตือนยังขึ้น) */
export function ensureMakaraFx(scene: Phaser.Scene) {
  const L = scene.load;
  let need = false;
  for (const n of FX_NAMES) if (!scene.textures.exists(KEY(n))) { L.image(KEY(n), `sprites/fx/makara/${n}.webp`); need = true; }
  if (need && !L.isLoading()) L.start();
}
export function clearMakaraFx() { for (const o of live) o.destroy(); live.clear(); }

interface ImgOpt { ground?: boolean; py?: number; add?: boolean; rot?: number; s0?: number; s1?: number; alpha?: number; keep?: boolean; depth?: number; flipX?: boolean; sy?: number; spin?: number; tint?: number; ox?: number }
function img(E: BossFxEngine, n: string, x: number, y: number, w: number, dur: number, o: ImgOpt = {}): Phaser.GameObjects.Image | null {
  const scene = E.scene, key = KEY(n);
  if (!scene.textures.exists(key)) return null;
  const im = scene.add.image(x, y, key);
  const base = w / Math.max(1, im.width), sy = o.sy ?? (o.ground ? (o.py ?? 0.62) * (im.width / Math.max(1, im.height)) : 1), s0 = o.s0 ?? 1, s1 = o.s1 ?? s0, al = o.alpha ?? 1;
  im.setScale(base * s0, base * s0 * sy).setRotation(o.rot ?? 0).setAlpha(0).setFlipX(!!o.flipX).setOrigin(o.ox ?? 0.5, 0.5)
    .setDepth(o.depth ?? (o.ground ? GROUND_DEPTH : y + 40)).setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
  if (o.tint !== undefined) im.setTint(o.tint);
  const ms = dur * 1000;
  live.add(im); im.once(Phaser.GameObjects.Events.DESTROY, () => live.delete(im));
  scene.tweens.add({ targets: im, alpha: al, duration: Math.min(140, ms * 0.15) });
  if (s1 !== s0) scene.tweens.add({ targets: im, scaleX: base * s1, scaleY: base * s1 * sy, duration: ms, ease: "Cubic.Out" });
  if (o.spin) scene.tweens.add({ targets: im, angle: (o.rot ?? 0) * 57.3 + o.spin * dur, duration: ms });
  if (!o.keep) scene.tweens.add({ targets: im, alpha: 0, delay: ms * 0.75, duration: ms * 0.25, onComplete: () => im.destroy() });
  return im;
}
const sec = (ms: number) => ms / 1000;
const hitSec = (p: BossShapePlan | undefined, j = 0) => sec(p?.hits[j]?.at ?? 0);
const shapeOf = <K extends BossShape["k"]>(p: BossShapePlan, k: K) => p.shape as Extract<BossShape, { k: K }>;
const scrAng = (a: number, py: number) => Math.atan2(Math.sin(a) * py, Math.cos(a));
const pose = (S: SkillEnv, anim: string) => S.actor?.setAttackAnim?.(anim);
function sparks(E: BossFxEngine, x: number, y: number, n: number, h: number, sp = 260, l = 78) {
  for (let i = 0; i < q(n, Math.ceil(n / 3)); i++) { const a = rnd(0, TAU), v = rnd(sp * 0.25, sp); E.P({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 60, g: 380, life: rnd(0.35, 0.8), s: rnd(2, 4), h: h + rnd(-12, 12), sa: 100, l: rnd(l - 10, l + 8) }); }
}
/** กลีบบัวปลิว (ชมพู/ทอง) */
function petals(E: BossFxEngine, x: number, y: number, n: number, sp = 200) {
  for (let i = 0; i < q(n, Math.ceil(n / 3)); i++) { const a = rnd(0, TAU), v = rnd(sp * 0.3, sp); E.P({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 40, g: 120, life: rnd(0.6, 1.1), s: rnd(3, 5), type: "s", rot: rnd(0, TAU), vr: rnd(-6, 6), h: Math.random() < 0.6 ? rnd(320, 345) : 45, sa: 90, l: 72 }); }
}
function charge(S: SkillEnv, h: number, hue: number) {
  const { E, G, chest } = S, dur = Math.max(0.3, h);
  E.fx("underAdd", dur, (g, o) => { const p = Math.min(1, o.t / dur); g.lineStyle(5, hsl(hue, 95, 62), 0.25 + 0.45 * p).strokeEllipse(G.x, G.y, 170 + 40 * p, (170 + 40 * p) * 0.62); });
  for (let i = 0; i < q(16, 6); i++) S.at(Math.max(0, h - dur) + (dur * i) / 16, () => { const a = rnd(0, TAU), r = rnd(120, 190); E.P({ x: chest.x + Math.cos(a) * r, y: chest.y + Math.sin(a) * r * 0.7, vx: -Math.cos(a) * r * 2.2, vy: -Math.sin(a) * r * 1.5, life: 0.42, s: rnd(2, 4), h: hue + rnd(-10, 10), sa: 100, l: 75 }); });
}
function impact(E: BossFxEngine, x: number, y: number, r: number, hue: number, shake = 10) {
  E.ring(x, y, r, 0.45, (p) => [hsl(hue, 90, 70), Math.max(0, 1 - p) * 0.9], 6);
  E.ring(x, y, r * 0.6, 0.35, (p) => [0xffffff, Math.max(0, 1 - p) * 0.8], 4);
  E.shake(shake); sparks(E, x, y - 10, 14, hue, 240, 88);
}
/** วงเตือนภาพ warn_circle บนพื้นจนถึงจังหวะโดน */
function warnCircle(S: SkillEnv, x: number, y: number, r: number, from: number, to: number, tint?: number) {
  S.at(from, () => { const im = img(S.E, "warn_circle", x, y, r * 2.15, Math.max(0.2, to - Math.max(from, S.elapsed)) + 0.1, { ground: true, add: true, alpha: 0.85, tint }); if (im) S.E.scene.tweens.add({ targets: im, alpha: 0.45, duration: 160, yoyo: true, repeat: -1, delay: 150 }); });
}

type Skill = (S: SkillEnv) => void;
/** ฟาดหาง / ฟาดหางคู่: พัดเตือน (ภาพ warn_cone) → ภาพหางกวาด + กระเด็น */
function tail(S: SkillEnv) {
  const { E } = S;
  pose(S, "tail"); S.atk(hitSec(S.plan.shapes[0]), { hits: S.plan.shapes.slice(1).map((x) => hitSec(x)) }); charge(S, hitSec(S.plan.shapes[0]), 170);
  S.plan.shapes.forEach((sh, i) => {
    const s = shapeOf(sh, "s"), h = hitSec(sh), PY = s.py ?? 0.62;
    S.tele(i, RED);
    S.at(0, () => img(E, "warn_cone", s.x + Math.cos(s.a) * s.r * 0.5, s.y + Math.sin(s.a) * s.r * 0.5 * PY, s.r * 1.6, h + 0.1, { add: true, alpha: 0.7, rot: scrAng(s.a, PY) + Math.PI / 2, sy: PY, depth: GROUND_DEPTH }));
    S.at(h, () => {
      const cx = s.x + Math.cos(s.a) * s.r * 0.55, cy = s.y + Math.sin(s.a) * s.r * 0.55 * PY;
      img(E, "tail_sweep", cx, cy - 24, s.r * 1.35, 0.55, { add: true, rot: scrAng(s.a, PY) * 0.4, flipX: Math.cos(s.a) < 0 || i === 1, s0: 0.75, s1: 1.1 });
      impact(E, cx, cy, s.r * 0.6, 165, i ? 9 : 7); petals(E, cx, cy - 20, 12);
    });
  });
}
/** ลำน้ำ: ภาพ water_beam ยืดตามความยาว หมุนตามมุม (กวาด = หมุนจาก a0 ไป a0+span) */
function beamImg(S: SkillEnv, x: number, y: number, len: number, w: number, a0: number, a1: number, start: number, dur: number) {
  const PY = 0.62;
  S.at(start, () => {
    const im = img(S.E, "water_beam", x, y - 36, len, dur + 0.15, { add: true, rot: scrAng(a0, PY), sy: (w * 1.6) / len * (494 / 300), ox: 0.02, s0: 0.3, s1: 1 });
    if (im && a1 !== a0) S.E.scene.tweens.add({ targets: im, rotation: scrAng(a1, PY), duration: dur * 1000 });
    S.E.fx("none", dur, null, (_o, _dt, p) => { if (Math.random() < 0.6) { const a = scrAng(a0 + (a1 - a0) * p, PY); S.E.P({ x: x + Math.cos(a) * len, y: y - 36 + Math.sin(a) * len, vx: rnd(-60, 60), vy: rnd(-90, -20), g: 300, life: 0.5, s: rnd(2, 4), h: 195, sa: 80, l: 82 }); } });
    for (let t = 0; t < dur; t += 0.3) S.E.later(t, () => S.E.shake(4));
  });
}

export const MAKARA_SKILLS: Record<string, Skill> = {
  mk_tail: tail,
  mk_tail2: tail,
  /** พ่นธารอโนดาต: เส้นฟ้า → ลำน้ำ 6 ครั้ง */
  mk_water(S) {
    const sh = S.plan.shapes[0], r = shapeOf(sh, "r"), h = hitSec(sh), last = hitSec(sh, sh.hits.length - 1), ex = S.plan.extra;
    pose(S, "water"); S.atk(h, { hold: Math.max(0, last - h) }); S.tele(0, CYAN); charge(S, h, 200);
    beamImg(S, ex.bx ?? S.G.x, ex.by ?? S.G.y, r.len, r.w, r.ang, r.ang, h - 0.05, last - h + 0.35);
  },
  /** ธารอโนดาตกวาด: พัดฟ้า 90° → ลำน้ำกวาดจากซ้ายไปขวา */
  mk_water2(S) {
    const ex = S.plan.extra, beams = S.plan.shapes.filter((x) => x.hits.length), h = hitSec(beams[0]), last = hitSec(beams[beams.length - 1]);
    pose(S, "water"); S.atk(h, { hold: Math.max(0, last - h) }); S.tele(0, CYAN, h); charge(S, h, 200);
    beamImg(S, ex.bx ?? S.G.x, ex.by ?? S.G.y, ex.len ?? 690, ex.aw ?? 80, ex.a0 ?? 0, (ex.a0 ?? 0) + (ex.span ?? 0), h - 0.05, last - h + 0.2);
  },
  /** พายุกลีบบัว: วงชมพู → กลีบบัวหมุนรอบตัว */
  mk_storm(S) {
    const { E } = S, sh = S.plan.shapes[0], c = shapeOf(sh, "c"), h = hitSec(sh), last = hitSec(sh, sh.hits.length - 1);
    pose(S, "storm"); S.atk(h); S.tele(0, PINK); charge(S, h, 330);
    S.at(h, () => { img(E, "petal_storm", c.x, c.y - 10, c.r * 2.6, last - h + 0.5, { ground: true, add: true, spin: 400 }); E.fx("overAdd", last - h, () => { if (Math.random() < 0.6) petals(E, c.x + rnd(-c.r, c.r), c.y + rnd(-c.r * 0.5, c.r * 0.5) - 20, 1, 120); }); });
    sh.hits.forEach((_x, j) => S.at(hitSec(sh, j), () => E.shake(3)));
  },
  /** ตะครุบ (1–2 ครั้ง): วงเตือนที่จุดลง → บอสกระโดด (server ย้ายตัว) → หลุมกระแทก */
  mk_leap(S) { leap(S); },
  mk_leap2(S) { leap(S); },
  /** ลูกไฟบัว: วงเล็กใต้เป้า → ลูกไฟพุ่งโค้งจากปาก → ระเบิดดอกบัว */
  mk_fire(S) {
    const { E } = S, h0 = hitSec(S.plan.shapes[0]);
    pose(S, "fire"); S.atk(h0); charge(S, h0, 25);
    S.plan.shapes.forEach((sh, i) => {
      const c = shapeOf(sh, "c"), h = hitSec(sh), fly = 0.55;
      S.tele(i, RED); warnCircle(S, c.x, c.y, c.r, 0, h);
      S.at(Math.max(0, h - fly), () => {
        const im = img(E, "lotus_fireball", S.chest.x, S.chest.y, 70, fly + 0.1, { add: true, rot: Math.atan2(c.y - S.chest.y, c.x - S.chest.x) });
        if (im) E.fx("none", fly, null, (_o, _dt, p) => { const x = S.chest.x + (c.x - S.chest.x) * p, y = S.chest.y + (c.y - 20 - S.chest.y) * p - Math.sin(p * Math.PI) * 90; im.setPosition(x, y).setDepth(y + 80); E.P({ x, y, vx: 0, vy: -30, life: 0.3, s: 4, h: 30, sa: 100, l: 60 }); });
      });
      S.at(h, () => { img(E, "seedpod_burst", c.x, c.y - 20, c.r * 3, 0.5, { add: true, s0: 0.6, s1: 1.1 }); impact(E, c.x, c.y, c.r * 1.3, 25, 5); });
    });
  },
  /** วังน้ำวน: วงน้ำหมุน 1.5 วิ → วังน้ำวนกลางลาน (server ดูดผู้เล่นเข้า) */
  mk_whirl(S) {
    const { E } = S, big = shapeOf(S.plan.shapes[0], "c"), core = S.plan.shapes[1], w = sec(S.plan.extra.w ?? 1500), to = sec(S.plan.extra.pull?.to ?? 5500);
    pose(S, "storm"); S.atk(w); S.tele(0, CYAN, w); S.tele(1, BLUE, w); charge(S, w, 195);
    S.at(w, () => {
      img(E, "whirlpool", big.x, big.y, big.r * 2.1, to - w + 0.3, { ground: true, add: true, spin: 300, s0: 0.5, s1: 1 });
      E.fx("overAdd", to - w, (_g, o) => { if (Math.random() < 0.8) { const a = o.t * 6 + rnd(0, TAU), R = big.r * rnd(0.4, 1); E.P({ x: big.x + Math.cos(a) * R, y: big.y + Math.sin(a) * R * 0.62 - 10, vx: -Math.cos(a) * R * 1.4 - Math.sin(a) * 90, vy: (-Math.sin(a) * R * 1.4 + Math.cos(a) * 90) * 0.62, life: 0.5, s: rnd(2, 3.5), h: 195, sa: 90, l: 80 }); } });
    });
    core.hits.forEach((_x, j) => S.at(hitSec(core, j), () => E.shake(3)));
  },
  /** คำสาปอโนดาต: วงม่วงตามตัวคนที่โดนสาป + นับถอยหลัง → ระเบิด */
  mk_curse(S) {
    const { E } = S, K = S.plan.extra.curse, h = sec(K?.at ?? 3000);
    pose(S, "fire"); S.atk(Math.min(0.8, h)); charge(S, Math.min(0.8, h), 275);
    if (!K) return;
    for (const id of K.ids) {
      const pos = () => S.pos?.(id) ?? null;
      const im = img(E, "warn_circle", 0, 0, K.r * 2.15, Math.max(0.2, h - S.elapsed) + 0.15, { ground: true, add: true, alpha: 0.9, tint: 0xc070ff, keep: true });
      E.fx("over", Math.max(0.05, h - S.elapsed), (g, o) => {
        const p = pos(); if (!p) return;
        im?.setPosition(p.x, p.y + 10);
        const left = Math.max(0, h - S.elapsed - o.t);
        g.fillStyle(0x2a0040, 0.75).fillRoundedRect(p.x - 34, p.y - 92, 68, 20, 6);
        g.fillStyle(0xc08aff, 1).fillRect(p.x - 30, p.y - 78, 60 * Math.min(1, left / Math.max(0.1, h)), 4);
        if (Math.random() < 0.3) E.P({ x: p.x + rnd(-K.r, K.r), y: p.y + rnd(-K.r * 0.4, K.r * 0.4), vx: 0, vy: rnd(-60, -20), life: 0.5, s: rnd(2, 3), h: 275, sa: 90, l: 70 });
      });
      S.at(h, () => { im?.destroy(); const p = pos(); if (!p) return; img(E, "seedpod_burst", p.x, p.y - 20, K.r * 2.4, 0.6, { add: true, tint: 0xd0a0ff, s0: 0.6, s1: 1.1 }); impact(E, p.x, p.y, K.r, 275, 12); });
    }
  },
  /** สระท่วมลาน: ทั้งลานเป็นน้ำ 4 วิ + ใบบัวทอง 3 จุด (จุดละ 2 คน) → น้ำซัด */
  mk_tide(S) {
    const { E } = S, T = S.plan.extra.tide, h = sec(T?.at ?? 4000);
    pose(S, "storm"); S.atk(Math.min(1, h)); S.tele(0, BLUE, h); charge(S, Math.min(1, h), 210);
    if (!T) return;
    E.fx("over", Math.max(0.05, h - S.elapsed), (g, o) => {
      const pul = 0.5 + 0.5 * Math.sin(o.t * 8);
      for (const z of T.pads) { g.lineStyle(5, 0xffe39a, 0.7 + 0.3 * pul).strokeEllipse(z.x, z.y, z.r * 2, z.r * 2 * 0.62); g.fillStyle(0x78e678, 0.25 + 0.15 * pul).fillEllipse(z.x, z.y, z.r * 2, z.r * 2 * 0.62); }
    });
    S.at(h, () => { E.flash(0.45, 0x78c8ff); E.shake(20); img(E, "whirlpool", S.G.x, S.G.y + 120, 900, 1.6, { ground: true, add: true, spin: 200, s0: 0.4, s1: 1.1 }); for (const z of T.pads) sparks(E, z.x, z.y - 10, 10, 50); });
  },
  /** คำรามคืนร่าง: ดอกบัวบนหลังบาน คลื่นคำราม แสงวาบ → ร่าง 2 */
  mk_roar(S) {
    const { E, G, chest } = S;
    pose(S, "roar"); S.atk(0.3, { hold: 1.2 });
    S.at(0.2, () => { E.flash(0.5, 0xffc0e0); E.shake(18); img(E, "roar_wave", G.x, G.y - 30, 700, 1.1, { add: true, s0: 0.3, s1: 1.3 }); img(E, "rage_aura", G.x, G.y, 420, 1.4, { ground: true, add: true, s0: 0.4, s1: 1.2 }); petals(E, chest.x, chest.y, 40, 420); });
  },
  /** พายุกลีบบัวเพลิง: วงในระเบิดก่อน → วงแหวนนอก */
  mk_storm2(S) {
    const { E } = S, a = S.plan.shapes[0], b = S.plan.shapes[1], ci = shapeOf(a, "c"), ring = shapeOf(b, "d"), h1 = hitSec(a), h2 = hitSec(b);
    pose(S, "storm"); S.atk(h1, { hold: Math.max(0, h2 - h1) }); S.tele(0, PINK); S.tele(1, RED); charge(S, h1, 340);
    S.at(h1, () => { img(E, "petal_storm", ci.x, ci.y - 6, ci.r * 2.6, 1.0, { ground: true, add: true, spin: 500 }); impact(E, ci.x, ci.y, ci.r, 335, 8); });
    S.at(h2, () => { img(E, "rage_aura", ring.x, ring.y, ring.r1 * 2.3, 1.0, { ground: true, add: true, s0: 0.5, s1: 1.1 }); img(E, "roar_wave", ring.x, ring.y, ring.r1 * 2.4, 0.9, { ground: true, add: true, s0: 0.4, s1: 1.15 }); E.shake(12); petals(E, ring.x, ring.y - 10, 30, 380); });
  },
  /** ฝักบัวระเบิด: ฝักบัวตกจากฟ้าลงวงเตือน แล้วระเบิดเรียงกัน */
  mk_pods(S) {
    const { E } = S, h0 = hitSec(S.plan.shapes[0]);
    pose(S, "storm"); S.atk(Math.min(1, h0)); charge(S, Math.min(1, h0), 340);
    S.plan.shapes.forEach((sh, i) => {
      const c = shapeOf(sh, "c"), h = hitSec(sh), show = sec(sh.showAt);
      S.tele(i, PINK); warnCircle(S, c.x, c.y, c.r, show, h);
      S.at(show, () => { const im = img(E, "seedpod", c.x, c.y - 260, 64, h - show + 0.1, { add: false, depth: c.y + 80 }); if (im) E.scene.tweens.add({ targets: im, y: c.y - 24, duration: Math.max(80, (h - show) * 330), ease: "Quad.In" }); });
      S.at(h, () => { img(E, "seedpod_burst", c.x, c.y - 24, c.r * 2.6, 0.6, { add: true, s0: 0.6, s1: 1.1 }); impact(E, c.x, c.y, c.r, 335, 8); petals(E, c.x, c.y - 10, 16, 300); });
    });
  },
  /** บัวบานกลืนแสง: ดอกบัวบนหลังเรือง → ออร่าดูดเลือดทั้งลาน (เกจหยุด = boss_cut) */
  mk_bloom(S) {
    const { E, G, chest } = S, D = S.plan.extra.drain, from = sec(D?.from ?? 1000), to = sec(D?.to ?? 7000);
    pose(S, "roar"); S.atk(from, { hold: Math.max(0, to - from) }); charge(S, from, 330);
    S.at(from, () => { img(E, "rage_aura", G.x, G.y, 380, to - from + 0.2, { ground: true, add: true, spin: 120 }); img(E, "roar_wave", chest.x, chest.y, 300, 0.9, { add: true, s0: 0.4, s1: 1.1 }); E.shake(8); });
    S.at(from, () => E.fx("overAdd", to - from, () => { if (Math.random() < 0.5) { const a = rnd(0, TAU), r = rnd(200, 420), x = G.x + Math.cos(a) * r, y = G.y + Math.sin(a) * r * 0.62; E.P({ x, y: y - 20, vx: (chest.x - x) * 1.1, vy: (chest.y - y) * 1.1, life: 0.9, s: rnd(3, 4), h: 340, sa: 90, l: 62 }); } }));
  },
};

function leap(S: SkillEnv) {
  const { E } = S, lands = S.plan.extra.lands ?? [];
  pose(S, "leap"); S.atk(hitSec(S.plan.shapes[0]), { hits: S.plan.shapes.slice(1).map((x) => hitSec(x)) }); charge(S, Math.min(0.8, hitSec(S.plan.shapes[0])), 40);
  S.plan.shapes.forEach((sh, i) => {
    const c = shapeOf(sh, "c"), h = hitSec(sh);
    S.tele(i, GOLD); warnCircle(S, c.x, c.y, c.r, sec(sh.showAt), h);
    S.at(h, () => { img(E, "leap_crater", c.x, c.y, c.r * 2.8, 1.0, { ground: true, add: true, s0: 0.7, s1: 1 }); E.flash(0.2, 0xfff0c0); impact(E, c.x, c.y, c.r * 1.2, 45, 14); E.dust(c.x, c.y, q(16, 6), c.r); if (i < lands.length - 1) pose(S, "leap"); });
  });
}

/** ร่าง 2: ออร่าดอกบัวค้างที่เท้า (เรียกจาก boss_form · ซ้ำไม่ได้ · ล้างตอนบอสตาย) */
export function makaraAura(E: BossFxEngine, a: BossActor | null, bossId: string) {
  if (!a || [...live].some((o) => o.getData?.("aura") === bossId)) return;
  ensureMakaraFx(E.scene);
  const im = img(E, "rage_aura", a.x, a.y + 8, 300, 9999, { ground: true, add: true, keep: true, alpha: 0.5 });
  if (!im) { E.scene.time.delayedCall(800, () => makaraAura(E, a, bossId)); return; }
  im.setData("aura", bossId);
  const scene = E.scene, upd = () => {
    if (!im.active) { scene.events.off("update", upd); return; }
    im.setPosition(a.x, a.y + 8);
    if (Math.random() < 0.3) E.P({ x: a.x + rnd(-110, 110), y: a.y + rnd(-20, 10), vx: rnd(-10, 10), vy: rnd(-80, -30), life: rnd(0.6, 1.1), s: rnd(2, 3.5), h: Math.random() < 0.5 ? 335 : 45, sa: 100, l: 68 });
  };
  scene.events.on("update", upd);
  scene.tweens.add({ targets: im, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });
}
export const isMakaraSkill = (id: string): boolean => id.startsWith("mk_") && !!BOSS_SKILL[id];
