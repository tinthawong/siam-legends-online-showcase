// เอฟเฟกต์สกิลบอสเจ้าพยัคฆ์ยันต์ทอง (ดันเจี้ยนหินสี) — ดัดแปลงจากแพ็ก art/dungeon/tiger/pack/src/TigerSkills.js
// ต่างจากแพ็ก: วงเตือนก่อนโดนทุกท่า (ผู้ใช้สั่ง) · จังหวะ/รูปทรงมาจากแผนของ server (shared/data/bossSkills_tiger.json) · บอสไม่เคลื่อนที่จริง (พุ่งชน = เงาพุ่ง)
// ท่าบอส: แต่ละสกิลเลือกท่าใน sheet tiger_boss (attack/slam/tail/roar/skill) ผ่าน actor.setAttackAnim แล้วให้ engine ยืดเฟรมให้ฟาดตรงเวลาเตือน
import Phaser from "phaser";
import { BOSS_PY as PY, type BossShape, type BossShapePlan } from "../../../shared/bossSkills";
import { TAU, hsl, rnd, type BossFxEngine, type Pal } from "./engine";
import { q } from "./quality";
import type { SkillEnv } from "./skills";

const GOLD: Pal = { h: () => rnd(38, 52), fl: 0xffd24a, ring: [[48, 100, 72], [30, 100, 55]] };
const sec = (ms: number) => ms / 1000;
const hitSec = (p: BossShapePlan, j = 0) => sec(p.hits[j]?.at ?? 0);
const shapeOf = <K extends BossShape["k"]>(p: BossShapePlan, k: K) => p.shape as Extract<BossShape, { k: K }>;
const TELE: [number, number, number] = [42, 100, 55];   // วงเตือนสีทอง

/** ภาพรอยเล็บ/วงยันต์ของแพ็ก (โหลดตอนใช้ครั้งแรก · ยังไม่โหลดเสร็จ = ข้ามภาพนั้น ใช้อนุภาคแทน) */
function ensureTex(scene: Phaser.Scene) {
  const L = scene.load;
  let need = false;
  if (!scene.textures.exists("tg_claw")) { L.spritesheet("tg_claw", "sprites/fx/tiger/vfx_claw_strip.png", { frameWidth: 300, frameHeight: 390 }); need = true; }
  if (!scene.textures.exists("tg_sig")) { L.spritesheet("tg_sig", "sprites/fx/tiger/vfx_sigil_strip.png", { frameWidth: 420, frameHeight: 250 }); need = true; }
  if (need) {
    L.once(Phaser.Loader.Events.COMPLETE, () => {
      const A = scene.anims;
      if (scene.textures.exists("tg_claw") && !A.exists("tg_claw_fx")) A.create({ key: "tg_claw_fx", frameRate: 14, frames: A.generateFrameNumbers("tg_claw", { start: 0, end: 5 }) });
      if (scene.textures.exists("tg_sig") && !A.exists("tg_sig_loop")) A.create({ key: "tg_sig_loop", frameRate: 8, repeat: -1, frames: A.generateFrameNumbers("tg_sig", { start: 0, end: 5 }) });
    });
    if (!L.isLoading()) L.start();
  }
}

/** รอยเล็บทอง (ภาพแพ็ก ADD) ที่ (x,y) ยาว len px หมุน ang */
function clawFx(E: BossFxEngine, x: number, y: number, ang: number, len: number, tint = 0xffffff) {
  const scene = E.scene;
  if (!scene.anims.exists("tg_claw_fx")) { for (let i = 0; i < q(24, 10); i++) E.P({ x: x + rnd(-len / 3, len / 3), y: y + rnd(-20, 20), vx: rnd(-200, 200), vy: rnd(-260, -40), g: 600, life: rnd(0.3, 0.6), s: rnd(2, 4), h: rnd(38, 52), sa: 100, l: 70 }); return; }
  const fl = ang < 0 ? -1 : 1, sc = len / 560;
  for (const [al, big] of [[1, 1], [0.55, 1.06]] as const) {
    const s = scene.add.sprite(x, y, "tg_claw").setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setAlpha(al).setDepth(95000)
      .setRotation(Math.abs(ang) - 0.8).setScale(sc * big * fl, sc * big);
    s.play("tg_claw_fx");
    s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => scene.tweens.add({ targets: s, alpha: 0, duration: 120, onComplete: () => s.destroy() }));
  }
}
/** วงยันต์เสือแบนบนพื้น (ภาพแพ็ก ADD) กว้าง w px อยู่ dur วินาที */
function sigil(E: BossFxEngine, x: number, y: number, w: number, dur: number, tint = 0xffffff) {
  const scene = E.scene;
  if (!scene.anims.exists("tg_sig_loop")) { E.ring(x, y, w / 2, dur, (p) => [hsl(45, 100, 65), Math.max(0, 1 - p) * 0.8], 6); return; }
  const s = scene.add.sprite(x, y, "tg_sig").setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setAlpha(0).setDepth(y - 2).play("tg_sig_loop");
  s.setDisplaySize(w * 0.3, w * 0.3 * 250 / 420);
  scene.tweens.add({ targets: s, displayWidth: w, displayHeight: w * 250 / 420, alpha: 1, duration: 350, ease: "Cubic.Out" });
  scene.tweens.add({ targets: s, alpha: 0, delay: Math.max(0, dur - 0.5) * 1000, duration: 500, onComplete: () => s.destroy() });
}
function sparks(E: BossFxEngine, x: number, y: number, n: number, sp: number) {
  for (let i = 0; i < q(n, Math.ceil(n / 3)); i++) { const a = rnd(0, TAU), v = rnd(sp * 0.2, sp); E.P({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 80, g: 500, life: rnd(0.35, 0.75), s: rnd(2, 4), h: rnd(36, 54), sa: 100, l: rnd(60, 85) }); }
}
function rings(E: BossFxEngine, x: number, y: number, r: number, n = 3) {
  for (let i = 0; i < n; i++) E.ring(x, y, r * (0.7 + i * 0.25), 0.7 + i * 0.25, (p) => [hsl(48 - i * 12, 100, 72 - i * 8), Math.max(0, 1 - p) * 0.9], 9 - i * 2, i * 0.06);
}
/** ใช้ท่าใน sheet บอสเป็นท่าตีของสกิลนี้ (ไม่มีท่านั้น = ท่าตีปกติ) */
const pose = (S: SkillEnv, anim: string) => S.actor?.setAttackAnim?.(anim);

export const TIGER_SKILLS: Record<string, (S: SkillEnv) => void> = {
  /** กรงเล็บพยัคฆ์: แถบไปทางเป้า · ตะปบสองรอย */
  tg_claw(S) {
    const { E } = S, sh = S.plan.shapes[0], r = shapeOf(sh, "r"), h = hitSec(sh);
    pose(S, "attack"); S.atk(h); S.tele(0, TELE); ensureTex(E.scene);
    S.at(h, () => {
      const mx = r.x, my = r.y;
      clawFx(E, mx, my - 30, 0.55, r.len * 1.1); clawFx(E, mx, my - 30, -0.45, r.len, 0xfff3b0);
      E.shake(10); E.flash(0.25, 0xffe6a0); sparks(E, mx, my, 40, 380);
    });
  },
  /** ทุบพสุธา: วงรอบตัวบอส · รอยแตก + วงยันต์ */
  tg_slam(S) {
    const { E } = S, sh = S.plan.shapes[0], c = shapeOf(sh, "c"), h = hitSec(sh);
    pose(S, "slam"); S.atk(h); S.tele(0, TELE); ensureTex(E.scene);
    E.tw("sy", 1.08, Math.max(0.2, h - 0.2));
    S.at(h, () => {
      E.tw("sy", 1, 0.25);
      E.impact(c.x, c.y, c.r, GOLD, { sh: 22, cn: 12 }); rings(E, c.x, c.y, c.r); sigil(E, c.x, c.y, c.r * 2.6, 1.5);
      E.flash(0.5, 0xffe6a0); sparks(E, c.x, c.y - 20, 60, 520);
    });
  },
  /** พยัคฆ์พุ่งชน: แถบยาวไปทางเป้า · เงาเสือทองพุ่งตามแถบ แล้วกระแทกปลายแถบ */
  tg_charge(S) {
    const { E } = S, sh = S.plan.shapes[0], r = shapeOf(sh, "r"), h = hitSec(sh);
    pose(S, "attack"); S.atk(h); S.tele(0, TELE); ensureTex(E.scene);
    const half = r.len / 2, dx = Math.cos(r.ang), dy = Math.sin(r.ang) * PY;
    const x0 = r.x - dx * half, y0 = r.y - dy * half, x1 = r.x + dx * half, y1 = r.y + dy * half;
    S.at(Math.max(0, h - 0.35), () => {
      E.speedlines(0xffc040, 0.4);
      E.fx("overAdd", 0.4, (g, o) => {   // แสงพุ่งตามแถบ
        const p = Math.min(1, o.t / 0.35), x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p;
        g.fillStyle(0xffc040, 0.35 * (1 - p * 0.5)).fillEllipse(x, y - 30, 90, 60);
        g.lineStyle(10, 0xfff0a8, 0.6 * (1 - p)).lineBetween(x0, y0 - 30, x, y - 30);
      });
    });
    S.at(h, () => {
      E.impact(x1, y1, 120, GOLD, { sh: 26 }); clawFx(E, x1, y1 - 40, 0.2, 360); rings(E, x1, y1, 140, 2);
      E.flash(0.6, 0xffe6a0); E.dust(x1, y1, q(30, 12), 120);
    });
  },
  /** ฟาดหาง: วงใกล้รอบตัว · หางกวาดเป็นเสี้ยววง */
  tg_tail(S) {
    const { E } = S, sh = S.plan.shapes[0], c = shapeOf(sh, "c"), h = hitSec(sh);
    pose(S, "tail"); S.atk(h); S.tele(0, TELE);
    S.at(h, () => {
      E.fx("overAdd", 0.55, (g, o) => {
        const p = Math.min(1, o.t / 0.5), a0 = Math.PI * 1.05, a1 = a0 + Math.PI * 1.35 * p;
        for (let k = 0; k < 14; k++) {
          const t = k / 14, a = a0 + (a1 - a0) * t, a2 = a + (a1 - a0) / 14;
          g.lineStyle(c.r * (0.05 + 0.1 * t), k > 10 ? 0xfff6c8 : 0xff9a1a, (1 - p) * (0.2 + t * 0.8));
          g.lineBetween(c.x + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r * PY, c.x + Math.cos(a2) * c.r, c.y + Math.sin(a2) * c.r * PY);
        }
      });
      E.ring(c.x, c.y, c.r, 0.6, (p) => [hsl(45, 100, 70), Math.max(0, 1 - p) * 0.8], 6);
      E.shake(8); E.dust(c.x, c.y, q(20, 8), c.r);
    });
  },
  /** คำรามยันต์ทอง: วงกว้างรอบตัว · คลื่นเสียงหลายชั้น + อักขระยันต์ลอย */
  tg_roar(S) {
    const { E } = S, sh = S.plan.shapes[0], c = shapeOf(sh, "c"), h = hitSec(sh);
    pose(S, "roar"); S.atk(h); S.tele(0, TELE); ensureTex(E.scene);
    S.at(Math.max(0, h - 0.6), () => sigil(E, c.x, c.y, c.r * 1.6, 1.4));
    S.at(h, () => {
      rings(E, c.x, S.chest.y + 30, c.r, 4); E.coreFlash(S.chest.x, S.chest.y, 140, 0.4, 0xffe6a0);
      E.flash(0.55, 0xfff0b0); E.shake(16); E.hitstop(0.06);
      for (let i = 0; i < q(30, 12); i++) { const a = rnd(0, TAU), v = rnd(120, 420); E.P({ x: S.chest.x, y: S.chest.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, drag: 1.4, life: rnd(0.6, 1.2), s: rnd(3, 6), h: rnd(40, 52), sa: 100, l: 72 }); }
    });
  },
  /** สังหารสิบพยัคฆ์: จอมืด · วงเตือนทีละจุด · เงาเสือทองพุ่งลงแต่ละจุด */
  tg_ult(S) {
    const { E } = S, n = S.plan.shapes.length;
    pose(S, "skill"); S.atk(hitSec(S.plan.shapes[0]), { hold: Math.max(0, hitSec(S.plan.shapes[n - 1]) - hitSec(S.plan.shapes[0])) }); ensureTex(E.scene);
    E.setDark(0.45); sigil(E, S.G.x, S.G.y, 520, sec(S.plan.durMs));
    S.plan.shapes.forEach((sh, i) => {
      const c = shapeOf(sh, "c"), h = hitSec(sh);
      S.tele(i, TELE);
      S.at(Math.max(0, h - 0.3), () => E.fx("overAdd", 0.3, (g, o) => {   // เงาเสือพุ่งลง
        const p = Math.min(1, o.t / 0.3); g.fillStyle(0xffb02e, 0.45 * (1 - p * 0.4)).fillEllipse(c.x, c.y - 140 * (1 - p), 70, 50);
      }));
      S.at(h, () => { E.minImpact(c.x, c.y, c.r, GOLD); clawFx(E, c.x, c.y - 30, rnd(-0.9, 0.9), 220); E.shake(6); });
    });
    S.at(sec(S.plan.durMs) - 0.3, () => E.setDark(0));
  },
};
