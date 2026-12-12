// เอฟเฟกต์ภาพของทศกัณฐ์ราชันเพลิง (ลานเพลิงเรือทอง · ภาพจาก heaven6_flame_barge_pack/fx · 2026-11-25)
// วงเตือนวาดด้วยโค้ดใน bossSkillFx.ts (ตรงพื้นที่ดาเมจจริง) · ไฟล์นี้เติมภาพจริงตอนร่าย/จังหวะกระแทก ตาม fx ใน boss_skills.json ของแพ็ก
// ภาพเดี่ยว ขยับด้วย tween · โหลดครั้งแรกที่เจอบอส (ensureFlameFx)
import Phaser from "phaser";
import { TILE } from "../../shared/constants";
import { mobSkillLine } from "../../shared/mobSkills";
import type { BossSkillMsg } from "./bossSkillFx";

export const FLAME_BOSS_TYPE = "thotsakan_flame_king";
const NAMES = ["fx_burn", "fx_disc", "fx_explode", "fx_fire_pillar", "fx_fire_steps", "fx_flurry", "fx_meteor", "fx_rage_aura", "fx_roar_wave", "fx_slash", "fx_summon"] as const;
type Fx = (typeof NAMES)[number];
const key = (n: Fx) => `tsfx_${n}`;
const ADD = Phaser.BlendModes.ADD;

export function ensureFlameFx(scene: Phaser.Scene): void {
  const need = NAMES.filter((n) => !scene.textures.exists(key(n)));
  if (!need.length) return;
  for (const n of need) scene.load.image(key(n), `/fx/thotsakan/${n}.webp`);
  if (!scene.load.isLoading()) scene.load.start();
}
const ready = (scene: Phaser.Scene, n: Fx) => scene.textures.exists(key(n));

function img(scene: Phaser.Scene, n: Fx, x: number, y: number, w: number, depth: number, add = true, ox = 0.5, oy = 0.5): Phaser.GameObjects.Image | null {
  if (!ready(scene, n)) return null;
  const im = scene.add.image(x, y, key(n)).setOrigin(ox, oy).setDepth(depth);
  im.setScale(w / im.width);
  if (add) im.setBlendMode(ADD);
  return im;
}
const fade = (scene: Phaser.Scene, im: Phaser.GameObjects.Image | null, delay: number, ms: number) => {
  if (im) scene.tweens.add({ targets: im, alpha: 0, delay, duration: ms, ease: "Cubic.easeIn", onComplete: () => { scene.tweens.killTweensOf(im); im.destroy(); } });   // tween วน (พื้นไฟกะพริบ) ไม่ค้างบนภาพที่ทำลายแล้ว
};
function pop(scene: Phaser.Scene, im: Phaser.GameObjects.Image | null, growMs: number, holdMs: number, fadeMs: number, from = 0.4) {
  if (!im) return;
  const s = im.scaleX;
  im.setScale(s * from).setAlpha(0);
  scene.tweens.add({ targets: im, scale: s, alpha: 1, duration: growMs, ease: "Back.easeOut" });
  fade(scene, im, growMs + holdMs, fadeMs);
}
const cx = (t: number) => t * TILE + TILE / 2;
const side = (r: number) => (r * 2 + 1) * TILE;
const wave = (scene: Phaser.Scene, x: number, y: number, to: number) => {
  const w = img(scene, "fx_roar_wave", x, y, TILE * 3, 6);
  if (w) { const s = w.scaleX; w.setScale(s * 0.4).setAlpha(0.95); scene.tweens.add({ targets: w, scale: s * to, alpha: 0, duration: 900, ease: "Cubic.easeOut", onComplete: () => w.destroy() }); }
};

/** เรียกจาก GameScene ตอนได้ mob_skill ของทศกัณฐ์ (หลังวงเตือนของ bossSkillFx) · คืน false = ไม่มีภาพ */
export function playFlameFx(scene: Phaser.Scene, m: BossSkillMsg, boss: { x: number; y: number }): boolean {
  ensureFlameFx(scene);
  const at = (ms: number, fn: () => void) => scene.time.delayedCall(Math.max(0, ms), fn);
  const W = m.windupMs;
  switch (m.skill) {
    case "slash": {   // ฟันดาบเพลิง: คมเพลิงเสี้ยวจันทร์ฟาดไปทางเป้า
      const c = m.cone; if (!c) return false;
      const dir = Math.atan2(c.dy || (c.dx ? 0 : 1), c.dx), len = (c.range + 0.5) * TILE;
      at(W - 80, () => {
        const x = boss.x + Math.cos(dir) * len * 0.5, y = boss.y + Math.sin(dir) * len * 0.5;
        const s = img(scene, "fx_slash", x, y, len * 1.05, y + 60);
        if (!s) return;
        s.setRotation(dir + Math.PI);   // ภาพโค้งนูนทางซ้าย → หมุนให้ด้านนูนชี้ออกจากบอส
        pop(scene, s, 110, 180, 300, 0.6);
        scene.tweens.add({ targets: s, rotation: s.rotation + 0.5, duration: 400, ease: "Cubic.easeOut" });
      });
      return true;
    }
    case "flurry": {   // พายุศาสตราสิบแขน: วงอาวุธหมุนรอบตัว · กะพริบทุกจังหวะ
      const n = Math.max(1, m.hits ?? 1), gap = m.hitGapMs ?? 180, w = side(m.radius);
      const ring = img(scene, "fx_flurry", boss.x, boss.y - 6, w * 1.05, boss.y + 40);
      if (!ring) return false;
      const s = ring.scaleX;
      ring.setAlpha(0).setScale(s * 0.6);
      scene.tweens.add({ targets: ring, alpha: 0.6, scale: s * 0.85, duration: W, ease: "Sine.easeIn" });
      scene.tweens.add({ targets: ring, angle: 720, duration: W + n * gap + 300, ease: "Sine.easeInOut" });
      for (let i = 0; i < n; i++) at(W + i * gap, () => { ring.setAlpha(1).setScale(s * (1 + 0.04 * (i % 2))); });
      fade(scene, ring, W + n * gap, 300);
      return true;
    }
    case "rain": {   // ฝนเพลิงลงกา: คลื่นคำราม · อุกกาบาตตกทีละวง → ระเบิด → พื้นไฟค้าง burnMs
      wave(scene, boss.x, boss.y, 3);
      (m.areas ?? []).forEach((a, i) => {
        const x = cx(a.x), y = cx(a.y), w = side(a.r), fall = 420, t0 = W - fall + (i % 5) * 30;
        at(t0, () => {
          const mt = img(scene, "fx_meteor", x + TILE * 4, y - TILE * 6, w * 0.75, y + 90, true, 0.22, 0.8);   // หัวลูกไฟอยู่ซ้ายล่าง
          if (mt) scene.tweens.add({ targets: mt, x, y, duration: fall, ease: "Quad.easeIn", onComplete: () => mt.destroy() });
        });
        at(t0 + fall, () => {
          pop(scene, img(scene, "fx_explode", x, y + TILE * 0.3, w * 1.1, y + 40, true, 0.5, 0.75), 110, 150, 320, 0.5);
          const b = img(scene, "fx_burn", x, y, w * 1.15, 5);
          if (b) { b.setAlpha(0); scene.tweens.add({ targets: b, alpha: 0.95, duration: 200 }); scene.tweens.add({ targets: b, alpha: 0.7, yoyo: true, repeat: -1, duration: 380, delay: 200 }); fade(scene, b, Math.max(300, (m.burnMs ?? 3000) - 300), 300); }
        });
      });
      return true;
    }
    case "disc": {   // จักรทองพิฆาต: จักรหมุนพุ่งไปสุดเส้นแล้วหมุนกลับ (โดน 2 ครั้ง)
      const len = m.len ?? 8, cells = mobSkillLine(m.x, m.y, m.dx ?? 0, m.dy ?? 1, len), end = cells[cells.length - 1];
      if (!end) return false;
      const gap = m.hitGapMs ?? 600, ex = cx(end.x), ey = cx(end.y);
      at(W - 260, () => {
        const d = img(scene, "fx_disc", boss.x, boss.y - 10, TILE * 2.2, boss.y + 100);
        if (!d) return;
        scene.tweens.add({ targets: d, angle: 360 * 6, duration: 260 + gap + 300, ease: "Linear" });
        scene.tweens.add({ targets: d, x: ex, y: ey - 10, duration: 260, ease: "Cubic.easeOut" });
        scene.tweens.add({ targets: d, x: boss.x, y: boss.y - 10, delay: 260 + gap - 260, duration: 260, ease: "Cubic.easeIn" });
        fade(scene, d, 260 + gap, 160);
      });
      return true;
    }
    case "summon": {   // เรียกพลยักษ์: วงอัญเชิญใต้บอส · เสาไฟตรงจุดที่พลยักษ์เกิด
      wave(scene, boss.x, boss.y, 2.6);
      const c = img(scene, "fx_summon", boss.x, boss.y + 10, TILE * 5, 6, true, 0.5, 0.7);
      if (c) { c.setAlpha(0); scene.tweens.add({ targets: c, alpha: 1, duration: 400 }); fade(scene, c, W, 400); }
      for (const a of m.areas ?? []) at(W - 150, () => {
        const p = img(scene, "fx_fire_pillar", cx(a.x), cx(a.y) + TILE * 0.5, TILE * 2.4, cx(a.y) + 60, true, 0.5, 0.95);
        if (p) { const sy = p.scaleY; p.setScale(p.scaleX, sy * 0.2); scene.tweens.add({ targets: p, scaleY: sy, duration: 160, ease: "Back.easeOut" }); fade(scene, p, 420, 380); }
      });
      return true;
    }
    case "slam": {   // กุมภัณฑ์ทุบพื้น (มอนธรรมดา): ระเบิดไฟรอบตัว
      pop(scene, img(scene, "fx_explode", boss.x, boss.y + TILE * 0.3, side(m.radius) * 0.9, boss.y + 30, true, 0.5, 0.75), 100, 120, 300, 0.5);
      return true;
    }
    default: return false;
  }
}

/** ร่างทศพักตร์คลั่ง: คลื่นคำราม + เสาไฟ · คืนภาพวงสิบพักตร์ไว้วางหลังหัว (ค้างจนตาย) · ยังไม่โหลด = null */
export function flameRage(scene: Phaser.Scene, boss: { x: number; y: number }, bodyW: number, bodyH: number): Phaser.GameObjects.Image | null {
  ensureFlameFx(scene);
  wave(scene, boss.x, boss.y, 3.2);
  const p = img(scene, "fx_fire_pillar", boss.x, boss.y + 6, TILE * 3.2, boss.y + 120, true, 0.5, 0.95);
  if (p) fade(scene, p, 500, 500);
  if (!ready(scene, "fx_rage_aura")) return null;
  const a = scene.add.image(0, -bodyH * 0.55, key("fx_rage_aura")).setOrigin(0.5, 0.6).setBlendMode(ADD);   // กึ่งกลางวงอยู่ระดับหัว
  a.setScale(Math.max(110, bodyW * 1.25) / a.width).setAlpha(0.85);
  return a;
}

/** ร่างคลั่งเดินทิ้งรอยไฟ: วางรอยเท้าไฟที่ (x,y) จางใน 3 วิ */
export function flameStep(scene: Phaser.Scene, x: number, y: number, flip: boolean): void {
  const s = img(scene, "fx_fire_steps", x, y + 6, TILE * 2.1, 5);
  if (!s) return;
  if (flip) s.setFlipX(true);
  s.setAlpha(0.9);
  fade(scene, s, 2400, 600);
}
