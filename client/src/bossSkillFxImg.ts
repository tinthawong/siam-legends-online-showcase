// เอฟเฟกต์ภาพของท้าวยักษ์ทองพิทักษ์พฤกษ์ (ต้นไม้ทองคำ · ภาพจาก heaven5_golden_tree_pack/fx · ผู้ใช้แจ้ง 2026-11-25 "สกิลไม่สมูท เป็นแค่วงสกิล")
// วงเตือนยังวาดด้วยโค้ดใน bossSkillFx.ts (ตรงพื้นที่ดาเมจจริงแบบสี่เหลี่ยม) · ไฟล์นี้เติมภาพจริงตอนร่าย/จังหวะกระแทก ตาม fx ใน boss_skills.json ของแพ็ก
// ภาพเป็นภาพเดี่ยว (ไม่ใช่แผ่นเฟรม) → ขยับด้วย tween: ขยาย/จาง/หมุน/ตก · โหลดครั้งแรกที่เจอบอส (ensureGuardianFx)
import Phaser from "phaser";
import { TILE } from "../../shared/constants";
import type { BossSkillMsg } from "./bossSkillFx";

export const GUARDIAN_TYPE = "golden_giant_guardian";
const NAMES = ["fx_crater", "fx_leaf_blade", "fx_leaf_burst", "fx_leaf_whirl", "fx_light_pillar", "fx_rage_aura", "fx_roar_wave", "fx_root_trap", "fx_roots", "fx_smash_cone"] as const;
type Fx = (typeof NAMES)[number];
const key = (n: Fx) => `ggfx_${n}`;
const ADD = Phaser.BlendModes.ADD;
/** ภาพทุบกรวย: ปลายแหลมอยู่มุมซ้ายล่าง (พิกัดในภาพ 0–1) · แกนพัดชี้ขึ้นขวา −25.6° */
const CONE_TIP = { x: 0.002, y: 0.873 }, CONE_AXIS = (-25.6 * Math.PI) / 180;

export function ensureGuardianFx(scene: Phaser.Scene): void {
  const need = NAMES.filter((n) => !scene.textures.exists(key(n)));
  if (!need.length) return;
  for (const n of need) scene.load.image(key(n), `/fx/golden-guardian/${n}.webp`);
  if (!scene.load.isLoading()) scene.load.start();
}
const ready = (scene: Phaser.Scene, n: Fx) => scene.textures.exists(key(n));

/** วางภาพ (กว้าง w พิกเซลโลก รักษาสัดส่วน) ที่ (x,y) · origin กลาง-ล่างสำหรับของที่ตั้งบนพื้น */
function img(scene: Phaser.Scene, n: Fx, x: number, y: number, w: number, depth: number, add = true, ox = 0.5, oy = 0.5): Phaser.GameObjects.Image | null {
  if (!ready(scene, n)) return null;
  const im = scene.add.image(x, y, key(n)).setOrigin(ox, oy).setDepth(depth);
  im.setScale(w / im.width);
  if (add) im.setBlendMode(ADD);
  return im;
}
const fade = (scene: Phaser.Scene, im: Phaser.GameObjects.Image | null, delay: number, ms: number, extra: Record<string, unknown> = {}) => {
  if (im) scene.tweens.add({ targets: im, alpha: 0, delay, duration: ms, ease: "Cubic.easeIn", ...extra, onComplete: () => { scene.tweens.killTweensOf(im); im.destroy(); } });   // tween วน (พื้นไฟกะพริบ) ไม่ค้างบนภาพที่ทำลายแล้ว
};
/** ปะทุ: โผล่จากเล็ก → เต็มขนาด แล้วจาง */
function pop(scene: Phaser.Scene, im: Phaser.GameObjects.Image | null, growMs: number, holdMs: number, fadeMs: number, from = 0.4) {
  if (!im) return;
  const s = im.scaleX;
  im.setScale(s * from).setAlpha(0);
  scene.tweens.add({ targets: im, scale: s, alpha: 1, duration: growMs, ease: "Back.easeOut" });
  fade(scene, im, growMs + holdMs, fadeMs);
}
const cx = (t: number) => t * TILE + TILE / 2;
const side = (r: number) => (r * 2 + 1) * TILE;

/** เรียกจาก GameScene ตอนได้ mob_skill ของบอสนี้ (หลังวงเตือนของ bossSkillFx) · คืน false = ไม่ใช่สกิลที่มีภาพ */
export function playGuardianFx(scene: Phaser.Scene, m: BossSkillMsg, boss: { x: number; y: number }): boolean {
  ensureGuardianFx(scene);
  const at = (ms: number, fn: () => void) => scene.time.delayedCall(Math.max(0, ms), fn);
  const W = m.windupMs, after = Math.max(300, m.animMs - m.windupMs);
  switch (m.skill) {
    case "smash": {   // ทุบกรวย: พัดคมทองฟาดไปทางเป้า + หลุมแตกหน้าบอส
      const c = m.cone; if (!c) return false;
      const dir = Math.atan2(c.dy || (c.dx ? 0 : 1), c.dx), len = (c.range + 0.5) * TILE;
      at(W - 80, () => {
        const fan = img(scene, "fx_smash_cone", boss.x, boss.y, len * 1.15, boss.y + 40, true, CONE_TIP.x, CONE_TIP.y);
        if (fan) { fan.setRotation(dir - CONE_AXIS); pop(scene, fan, 120, 160, 260, 0.55); }
        const hx = boss.x + Math.cos(dir) * len * 0.45, hy = boss.y + Math.sin(dir) * len * 0.45;
        pop(scene, img(scene, "fx_crater", hx, hy, len * 0.9, 6), 140, 260, 380, 0.5);
      });
      return true;
    }
    case "spin": {   // หมุนรอบตัว: วงใบไม้ทองหมุนตั้งแต่ร่ายจนจบท่า (รัศมีตามวงจริง)
      const w = side(m.radius) * 1.05;
      const wh = img(scene, "fx_leaf_whirl", boss.x, boss.y - 8, w, boss.y + 40);
      if (!wh) return false;
      const s = wh.scaleX;
      wh.setAlpha(0).setScale(s * 0.5);
      scene.tweens.add({ targets: wh, alpha: 0.55, scale: s * 0.8, duration: W, ease: "Sine.easeIn" });
      scene.tweens.add({ targets: wh, angle: 360 * ((W + after) / 700), duration: W + after, ease: "Linear" });
      at(W, () => scene.tweens.add({ targets: wh, alpha: 1, scale: s * 1.08, duration: 160, ease: "Back.easeOut" }));
      fade(scene, wh, W + after * 0.55, after * 0.45 + 200);
      return true;
    }
    case "roots": {   // คำราม: คลื่นเสียงจากบอส · กับดักรากใต้ผู้เล่นแต่ละคน → รากพุ่งขึ้นตอนจังหวะ
      const wave = img(scene, "fx_roar_wave", boss.x, boss.y, TILE * 4, 6);
      if (wave) { const s = wave.scaleX; wave.setScale(s * 0.3).setAlpha(0.9); scene.tweens.add({ targets: wave, scale: s * 2.2, alpha: 0, duration: 900, ease: "Cubic.easeOut", onComplete: () => wave.destroy() }); }
      for (const a of m.areas ?? []) {
        const x = cx(a.x), y = cx(a.y), w = side(a.r) * 1.25;
        const trap = img(scene, "fx_root_trap", x, y, w, 5, false);
        if (trap) { trap.setAlpha(0); scene.tweens.add({ targets: trap, alpha: 0.9, duration: W * 0.6, ease: "Sine.easeOut" }); fade(scene, trap, W + 250, 300); }
        at(W - 60, () => {
          const r = img(scene, "fx_roots", x, y + TILE * 0.5, w * 0.95, y + 60, false, 0.5, 1);
          if (!r) return;
          const sy = r.scaleY; r.setScale(r.scaleX, sy * 0.1);
          scene.tweens.add({ targets: r, scaleY: sy, duration: 180, ease: "Back.easeOut" });
          fade(scene, r, 180 + 1600, 350);   // ค้างพอ ๆ กับเวลาตรึง (2 วิ)
        });
      }
      return true;
    }
    case "rain": {   // ฝนใบทอง: ใบมีดทองตกลงแต่ละวง (ทยอยเล็กน้อย) แล้วแตกกระจาย
      (m.areas ?? []).forEach((a, i) => {
        const x = cx(a.x), y = cx(a.y), w = side(a.r);
        const fall = 380, t0 = W - fall + (i % 4) * 25;
        at(t0, () => {
          const b = img(scene, "fx_leaf_blade", x + TILE * 1.2, y - TILE * 5, w * 0.55, y + 80, true, 0.5, 1);
          if (b) { b.setAlpha(0.95); scene.tweens.add({ targets: b, x, y, duration: fall, ease: "Quad.easeIn", onComplete: () => b.destroy() }); }
        });
        at(t0 + fall, () => pop(scene, img(scene, "fx_leaf_burst", x, y, w * 1.1, y + 30), 110, 140, 320, 0.5));
      });
      return true;
    }
    case "leap": {   // กระโดดทุบ: เสาแสงลงที่จุด + หลุมแตก
      const a = m.areas?.[0]; if (!a) return false;
      const x = cx(a.x), y = cx(a.y), w = side(a.r);
      at(W - 120, () => {
        const p = img(scene, "fx_light_pillar", x, y + TILE * 0.6, w * 0.8, y + 80, true, 0.5, 1);
        if (p) { const sy = p.scaleY; p.setScale(p.scaleX, sy * 1.6).setAlpha(0); scene.tweens.add({ targets: p, scaleY: sy, alpha: 1, duration: 140, ease: "Cubic.easeOut" }); fade(scene, p, 260, 420); }
      });
      at(W, () => pop(scene, img(scene, "fx_crater", x, y, w * 1.05, 6), 120, 380, 450, 0.45));
      return true;
    }
    default: return false;
  }
}

/** ร่างคลั่ง: คลื่นคำราม (ครั้งเดียว) · คืนภาพออร่าเปลวทองไว้ใส่ใต้ตัวบอส (ค้างจนตาย) · ภาพยังไม่โหลด = null (ผู้เรียกใช้วงรีแทน) */
export function guardianRage(scene: Phaser.Scene, boss: { x: number; y: number }, bodyW: number): Phaser.GameObjects.Image | null {
  ensureGuardianFx(scene);
  const wave = img(scene, "fx_roar_wave", boss.x, boss.y, TILE * 4, 6);
  if (wave) { const s = wave.scaleX; wave.setScale(s * 0.3); scene.tweens.add({ targets: wave, scale: s * 2.6, alpha: 0, duration: 1000, ease: "Cubic.easeOut", onComplete: () => wave.destroy() }); }
  if (!ready(scene, "fx_rage_aura")) return null;
  const a = scene.add.image(0, 10, key("fx_rage_aura")).setOrigin(0.5, 0.92).setBlendMode(ADD);
  a.setScale(Math.max(120, bodyW * 1.15) / a.width).setAlpha(0.75);
  return a;
}
