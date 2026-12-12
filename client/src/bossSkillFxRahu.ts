// เอฟเฟกต์ภาพของพระราหูอสุราผลึก (บอสผลึกอสุรา · ภาพจาก heaven7_asura_crystal_pack/fx · 2026-11-25)
// วงเตือนวาดด้วยโค้ดใน bossSkillFx.ts (ตรงพื้นที่ดาเมจจริง) ยกเว้นราหูอมจันทร์ (วงในเกม = วงปลอดภัย วาดที่นี่เป็นวงแสงจันทร์)
// มือถือ/เฟรมต่ำ: ลดจำนวนชิ้นก่อน (lowFpsOn / MOBILE)
import Phaser from "phaser";
import { TILE } from "../../shared/constants";
import type { BossSkillMsg } from "./bossSkillFx";
import { MOBILE, lowFpsOn } from "./ui/mobileHeat";

export const RAHU_BOSS_TYPE = "rahu_eclipse_lord";
const NAMES = ["fx_blood_aura", "fx_blood_wave", "fx_chains", "fx_claw", "fx_crystal_ring", "fx_eclipse", "fx_moon", "fx_rift", "fx_shadow_boom", "fx_shatter", "fx_spike", "fx_vortex"] as const;
type Fx = (typeof NAMES)[number];
const key = (n: Fx) => `rhfx_${n}`;
const ADD = Phaser.BlendModes.ADD;
const lite = () => MOBILE || lowFpsOn();

export function ensureRahuFx(scene: Phaser.Scene): void {
  const need = NAMES.filter((n) => !scene.textures.exists(key(n)));
  if (!need.length) return;
  for (const n of need) scene.load.image(key(n), `/fx/rahu/${n}.webp`);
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
  if (im) scene.tweens.add({ targets: im, alpha: 0, delay, duration: ms, ease: "Cubic.easeIn", onComplete: () => { scene.tweens.killTweensOf(im); im.destroy(); } });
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

/** ตัวช่วยหา view ของผู้เล่น (โซ่ใต้ตัวคนติดใบ้) */
export type ViewOf = (id: string) => { c: Phaser.GameObjects.Container } | undefined;

/** จอมืดทั้งจอ (พิกัดโลกตามมุมกล้อง) นาน ms แล้วจางหาย · คืนตัววัตถุ (ให้วงแสงจันทร์วางเหนือได้) */
function darken(scene: Phaser.Scene, ms: number, alpha: number): void {
  const cam = scene.cameras.main;
  const dark = scene.add.rectangle(0, 0, 10, 10, 0x05010c, 1).setOrigin(0, 0).setDepth(89970).setAlpha(0);
  let done = false;
  const fit = () => { if (done || !dark.active) return; const wv = cam.worldView; dark.setPosition(wv.x - 4, wv.y - 4).setSize(wv.width + 8, wv.height + 8); };
  const cleanup = () => { if (done) return; done = true; scene.events.off(Phaser.Scenes.Events.UPDATE, fit); scene.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup); scene.tweens.killTweensOf(dark); dark.destroy(); };
  fit();
  scene.events.on(Phaser.Scenes.Events.UPDATE, fit);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
  scene.tweens.add({ targets: dark, alpha, duration: 350, ease: "Sine.easeOut" });
  scene.tweens.add({ targets: dark, alpha: 0, delay: Math.max(400, ms - 300), duration: 300, ease: "Sine.easeIn", onComplete: cleanup });
}

/** เรียกจาก GameScene ตอนได้ mob_skill ของพระราหู · คืน false = ไม่มีภาพ */
export function playRahuFx(scene: Phaser.Scene, m: BossSkillMsg & { marks?: string[] }, boss: { x: number; y: number }, viewOf: ViewOf): boolean {
  ensureRahuFx(scene);
  const at = (ms: number, fn: () => void) => scene.time.delayedCall(Math.max(0, ms), fn);
  const W = m.windupMs;
  switch (m.skill) {
    case "rahu_claw": {   // กรงเล็บราหู: รอยกรงเล็บพาดในกรวย
      const c = m.cone; if (!c) return false;
      const dir = Math.atan2(c.dy || (c.dx ? 0 : 1), c.dx), len = (c.range + 0.5) * TILE, mx = boss.x + Math.cos(dir) * len * 0.55, my = boss.y + Math.sin(dir) * len * 0.55;
      at(W - 80, () => {
        const s = img(scene, "fx_claw", mx, my - 10, len * 1.1, my + 60);
        if (s) { s.setRotation(dir); pop(scene, s, 110, 160, 300, 0.6); }
        scene.cameras.main.flash(120, 170, 90, 255);
      });
      return true;
    }
    case "crystal_rain": {   // ฝนผลึกอสุรา: แท่งผลึกตกลงแต่ละวง แล้วแตกกระจาย
      const list = m.areas ?? [];
      list.forEach((a, i) => {
        const x = cx(a.x), y = cx(a.y), w = side(a.r);
        if (lite() && i % 2) { at(W, () => pop(scene, img(scene, "fx_shatter", x, y, w * 0.9, y + 30, true, 0.5, 0.7), 90, 120, 260, 0.5)); return; }
        at(W - 260, () => {
          const sp = img(scene, "fx_spike", x, y - 260, w * 0.55, y + 100, true, 0.5, 1);
          if (!sp) return;
          scene.tweens.add({ targets: sp, y: y + 6, duration: 260, ease: "Cubic.easeIn", onComplete: () => fade(scene, sp, 60, 160) });
        });
        at(W, () => {
          pop(scene, img(scene, "fx_shatter", x, y, w * 0.9, y + 30, true, 0.5, 0.7), 90, 120, 260, 0.5);
          const r = img(scene, "fx_crystal_ring", x, y, w * 0.5, 6);
          if (r) { const s = r.scaleX; scene.tweens.add({ targets: r, scale: s * 2, alpha: 0, duration: 420, ease: "Cubic.easeOut", onComplete: () => r.destroy() }); }
        });
      });
      return true;
    }
    case "eclipse_vortex": {   // วังวนคราส: วังวนหมุนใต้บอส (ดูดเข้า) แล้วระเบิดเงา + คลื่นเลือด
      const vx = img(scene, "fx_vortex", boss.x, boss.y, side(m.radius) * 1.6, 5);
      if (vx) { vx.setAlpha(0); scene.tweens.add({ targets: vx, alpha: 0.9, duration: 250 }); scene.tweens.add({ targets: vx, angle: -540, duration: W, ease: "Sine.easeIn" }); fade(scene, vx, W - 120, 200); }
      at(W, () => {
        pop(scene, img(scene, "fx_shadow_boom", boss.x, boss.y + 10, side(m.radius) * 1.2, boss.y + 60, true, 0.5, 0.8), 100, 160, 320, 0.5);
        const r = img(scene, "fx_blood_wave", boss.x, boss.y, side(m.radius) * 0.6, 6);
        if (r) { const s = r.scaleX; scene.tweens.add({ targets: r, scale: s * 2.2, alpha: 0, duration: 520, ease: "Cubic.easeOut", onComplete: () => r.destroy() }); }
        scene.cameras.main.flash(160, 140, 60, 255);
      });
      return true;
    }
    case "devour": {   // ราหูอมจันทร์: จอมืด + จันทร์คราสเหนือบอส · วงแสงจันทร์ (วงปลอดภัย) สว่างอยู่เหนือความมืด
      darken(scene, W + 400, 0.62);
      const ec = img(scene, "fx_eclipse", boss.x, boss.y - 150, TILE * 5, 89978);
      if (ec) { ec.setAlpha(0); scene.tweens.add({ targets: ec, alpha: 1, duration: 500 }); fade(scene, ec, W, 400); }
      for (const a of m.areas ?? []) {
        const x = cx(a.x), y = cx(a.y), w = side(a.r) * 1.25;
        const mo = img(scene, "fx_moon", x, y, w, 89975);
        const ring = scene.add.ellipse(x, y, side(a.r), side(a.r) * 0.62, 0xfff2c0, 0.16).setStrokeStyle(3, 0xfff2c0, 0.95).setDepth(89976);   // ขอบวงตรงพื้นที่จริง (ภาพยังไม่โหลดก็ยังเห็น)
        if (mo) { mo.setAlpha(0); scene.tweens.add({ targets: mo, alpha: 1, duration: 300 }); scene.tweens.add({ targets: mo, scale: mo.scaleX * 1.06, yoyo: true, repeat: -1, duration: 420 }); fade(scene, mo, W, 250); }
        scene.tweens.add({ targets: ring, alpha: 0, delay: W, duration: 250, onComplete: () => ring.destroy() });
      }
      at(W, () => { pop(scene, img(scene, "fx_shadow_boom", boss.x, boss.y + 10, TILE * 7, boss.y + 60, true, 0.5, 0.8), 100, 200, 360, 0.5); scene.cameras.main.shake(260, 0.006); });
      return true;
    }
    case "eclipse_hit": {   // คนที่ไม่ได้อยู่ในวงแสงจันทร์: โซ่ใต้ตัว (ใบ้) ตามตัวไปจนหมดเวลา
      const dur = m.animMs || 3000;
      for (const id of m.marks ?? []) {
        const v = viewOf(id); if (!v) continue;
        const ch = img(scene, "fx_chains", v.c.x, v.c.y + 4, TILE * 2.4, 7, false);
        if (!ch) continue;
        const t0 = scene.time.now;
        const ev = scene.time.addEvent({ delay: 50, loop: true, callback: () => {
          const vv = viewOf(id);
          if (!vv || scene.time.now - t0 >= dur || !ch.active) { ev.remove(); if (ch.active) fade(scene, ch, 0, 200); return; }
          ch.setPosition(vv.c.x, vv.c.y + 4);
        } });
      }
      return true;
    }
    case "summon": {   // เงาราหูแยกร่าง: รอยแยกเปิดที่จุดเกิด แล้ววงผลึกตอนออกมา
      for (const a of m.areas ?? []) {
        const x = cx(a.x), y = cx(a.y);
        const rf = img(scene, "fx_rift", x, y, TILE * 2.6, y + 20, true, 0.5, 0.7);
        if (rf) { rf.setAlpha(0); scene.tweens.add({ targets: rf, alpha: 1, duration: 400 }); fade(scene, rf, W + 200, 300); }
        at(W, () => { const r = img(scene, "fx_crystal_ring", x, y, TILE * 1.5, 6); if (r) { const s = r.scaleX; scene.tweens.add({ targets: r, scale: s * 2, alpha: 0, duration: 420, onComplete: () => r.destroy() }); } });
      }
      return true;
    }
    default: return false;
  }
}

/** จันทร์เลือดคราส (เลือด 30%): คลื่นเลือด + คืนภาพออร่าหลังตัว (ค้างจนตาย) · ยังไม่โหลด = null */
export function rahuRage(scene: Phaser.Scene, boss: { x: number; y: number }, bodyW: number, bodyH: number): Phaser.GameObjects.Image | null {
  ensureRahuFx(scene);
  const r = img(scene, "fx_blood_wave", boss.x, boss.y, TILE * 3, 6);
  if (r) { const s = r.scaleX; scene.tweens.add({ targets: r, scale: s * 3, alpha: 0, duration: 900, ease: "Cubic.easeOut", onComplete: () => r.destroy() }); }
  scene.cameras.main.flash(220, 255, 60, 80);
  if (!ready(scene, "fx_blood_aura")) return null;
  const a = scene.add.image(0, -bodyH * 0.45, key("fx_blood_aura")).setOrigin(0.5, 0.55).setBlendMode(ADD);
  a.setScale(Math.max(150, bodyW * 1.3) / a.width).setAlpha(0.85);
  return a;
}
