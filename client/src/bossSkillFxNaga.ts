// เอฟเฟกต์ภาพของพญานาคราชเจ็ดเศียรธารทอง + มอนภูผาน้ำตกทอง (ภาพจาก heaven11_golden_falls_pack/fx · 2026-11-26)
// วงเตือนวาดด้วยโค้ดใน bossSkillFx.ts ยกเว้นธารทองท่วมลาน (แถบแนวนอนวาดที่นี่) และนาคพันธนาการ (ตราเหนือหัว)
// มือถือ/เฟรมต่ำ: ลดละอองทองก่อน (lowFpsOn / MOBILE)
import Phaser from "phaser";
import { TILE } from "../../shared/constants";
import { MOB_SKILLS } from "../../shared/mobSkills";
import type { BossSkillMsg } from "./bossSkillFx";
import { MOBILE, lowFpsOn } from "./ui/mobileHeat";

export const NAGA_BOSS_TYPE = "seven_head_naga_king";
const NAMES = ["fx_chain", "fx_geyser", "fx_gold_splash", "fx_gold_wave", "fx_mark", "fx_rage_aura", "fx_rage_ring", "fx_summon", "fx_tail", "fx_venom_orb", "fx_venom_pool", "fx_venom_splash"] as const;
type Fx = (typeof NAMES)[number];
const key = (n: Fx) => `ngfx_${n}`;
const ADD = Phaser.BlendModes.ADD;
const lite = () => MOBILE || lowFpsOn();

export function ensureNagaFx(scene: Phaser.Scene): void {
  const need = NAMES.filter((n) => !scene.textures.exists(key(n)));
  if (!need.length) return;
  for (const n of need) scene.load.image(key(n), `/fx/nagaking/${n}.webp`);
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
export type ViewOf = (id: string) => { c: Phaser.GameObjects.Container } | undefined;

/** เรียกจาก GameScene ตอนได้ mob_skill ของพญานาคราช/มอนภูผาน้ำตกทอง · คืน false = ไม่มีภาพ */
export function playNagaFx(scene: Phaser.Scene, m: BossSkillMsg & { marks?: string[] }, boss: { x: number; y: number }, viewOf: ViewOf): boolean {
  ensureNagaFx(scene);
  const at = (ms: number, fn: () => void) => scene.time.delayedCall(Math.max(0, ms), fn);
  const W = m.windupMs;
  switch (m.skill) {
    case "naga_tail": {   // ฟาดหางทองคำ
      const c = m.cone; if (!c) return false;
      const dir = Math.atan2(c.dy || (c.dx ? 0 : 1), c.dx), len = (c.range + 0.5) * TILE, mx = boss.x + Math.cos(dir) * len * 0.5, my = boss.y + Math.sin(dir) * len * 0.5;
      at(W - 80, () => {
        const s = img(scene, "fx_tail", mx, my - 8, len * 1.1, my + 60);
        if (s) { s.setRotation(dir); pop(scene, s, 110, 160, 300, 0.6); }
        if (!lite()) pop(scene, img(scene, "fx_gold_splash", mx, my, len * 0.7, my + 70), 100, 160, 300, 0.5);
      });
      return true;
    }
    case "naga_venom": {   // พิษเจ็ดเศียร: ลูกพิษโค้งจากหัวบอสไปตกทีละลูก แล้วเป็นแอ่งพิษค้าง
      const hold = m.burnMs ?? 6000;
      (m.areas ?? []).forEach((a, i) => {
        const x = cx(a.x), y = cx(a.y), d0 = Math.max(0, W - 520 + i * 90);
        at(d0, () => {
          const orb = img(scene, "fx_venom_orb", boss.x, boss.y - 110, TILE * 1.1, 89980);
          if (!orb) return;
          const sx = orb.x, sy = orb.y, k = { t: 0 };
          scene.tweens.add({ targets: k, t: 1, duration: 420, ease: "Linear", onUpdate: () => { const t = k.t; orb.setPosition(sx + (x - sx) * t, sy + (y - sy) * t - Math.sin(t * Math.PI) * 120); }, onComplete: () => {
            orb.destroy();
            pop(scene, img(scene, "fx_venom_splash", x, y, side(a.r) * 1.1, y + 30), 80, 100, 260, 0.5);
            const pool = img(scene, "fx_venom_pool", x, y, side(a.r) * 1.25, 4, false);
            if (pool) { pool.setAlpha(0); scene.tweens.add({ targets: pool, alpha: 0.85, duration: 200 }); fade(scene, pool, Math.max(300, hold - 300), 300); }
          } });
        });
      });
      return true;
    }
    case "naga_flood": {   // ธารทองท่วมลาน: แถบเตือนแนวนอน แล้วคลื่นทองวิ่งข้ามลาน (ระลอกสองสลับทิศ)
      const sk = MOB_SKILLS[NAGA_BOSS_TYPE]?.find((s) => s.id === "naga_flood");
      if (!sk?.lanes) return false;
      const hw = (sk.laneW ?? 16) * TILE, lh = (sk.laneH ?? 2.3) * TILE, gap = sk.hitGapMs ?? 1900;
      sk.lanes.forEach((ln, wi) => {
        const t0 = wi * gap;   // ระลอก 2 เตือนต่อจากระลอกแรก
        for (const o of ln.ys) {
          const ly = cx(m.y) + o * TILE, bx = cx(m.x);
          const bar = scene.add.rectangle(bx, ly, hw * 2, lh, 0xffc640, 0.18).setStrokeStyle(2, 0xffe08a, 0.9).setDepth(5).setAlpha(0);
          scene.tweens.add({ targets: bar, alpha: 1, delay: t0, duration: 200 });
          scene.tweens.add({ targets: bar, alpha: 0.5, delay: t0 + 200, yoyo: true, repeat: Math.max(0, Math.floor((W - 200) / 260)), duration: 130 });
          at(t0 + W + 300, () => bar.destroy());
          at(t0 + W - 200, () => {
            const wave = img(scene, "fx_gold_wave", ln.dir > 0 ? bx - hw : bx + hw, ly, lh * 2.2, ly + 40);
            if (!wave) return;
            if (ln.dir < 0) wave.setFlipX(true);
            scene.tweens.add({ targets: wave, x: ln.dir > 0 ? bx + hw : bx - hw, duration: 520, ease: "Linear", onComplete: () => fade(scene, wave, 0, 160) });
          });
        }
      });
      return true;
    }
    case "naga_bind": {   // ตราเหนือหัว 2 คน + ตัวนับ (ตามตัว)
      for (const id of m.marks ?? []) {
        const v = viewOf(id); if (!v) continue;
        const mk = img(scene, "fx_mark", v.c.x, v.c.y - 110, TILE * 1.6, 89990);
        const txt = scene.add.text(v.c.x, v.c.y - 150, String(Math.ceil(W / 1000)), { fontFamily: "Sarabun, sans-serif", fontSize: "30px", fontStyle: "800", color: "#fff1b0", stroke: "#4a2a00", strokeThickness: 6 }).setOrigin(0.5).setDepth(89995);
        const t0 = scene.time.now;
        const ev = scene.time.addEvent({ delay: 33, loop: true, callback: () => {
          const left = W - (scene.time.now - t0), vv = viewOf(id);
          if (left <= 0 || !vv) { ev.remove(); txt.destroy(); if (mk) fade(scene, mk, 0, 150); return; }
          mk?.setPosition(vv.c.x, vv.c.y - 110 + Math.sin(scene.time.now / 120) * 4);
          txt.setPosition(vv.c.x, vv.c.y - 150).setText(String(Math.ceil(left / 1000)));
        } });
      }
      return true;
    }
    case "naga_geyser": {   // รัด (โซ่รอบตัว) แล้วน้ำพุทองพุ่งใต้ตัวตอนจบ
      for (const a of m.areas ?? []) {
        const x = cx(a.x), y = cx(a.y);
        const ch = img(scene, "fx_chain", x, y - 20, TILE * 2.4, y + 50, false);
        if (ch) { ch.setAlpha(0); scene.tweens.add({ targets: ch, alpha: 1, duration: 150 }); fade(scene, ch, Math.max(0, W - 150), 150); }
        at(W, () => pop(scene, img(scene, "fx_geyser", x, y + 10, TILE * 2.4, y + 80, true, 0.5, 0.95), 120, 200, 320, 0.4));
      }
      return true;
    }
    case "gold_bolt": {   // ทองหลอมถล่มฟ้า: น้ำพุทองพุ่งตรงวงเตือน
      for (const a of m.areas ?? []) { const x = cx(a.x), y = cx(a.y); at(W - 60, () => pop(scene, img(scene, "fx_geyser", x, y + 10, side(a.r) * 1.1, y + 80, true, 0.5, 0.95), 110, 160, 300, 0.4)); }
      return true;
    }
    case "summon": {
      for (const a of m.areas ?? []) {
        const x = cx(a.x), y = cx(a.y);
        const s = img(scene, "fx_summon", x, y, TILE * 2.6, y + 20, true, 0.5, 0.7);
        if (s) { s.setAlpha(0); scene.tweens.add({ targets: s, alpha: 1, duration: 400 }); fade(scene, s, W + 200, 300); }
      }
      return true;
    }
    case "slam": {   // อสูรหินอำพันทุบพื้น: วงทอง + ละออง (ผลักถอย)
      const r = img(scene, "fx_rage_ring", boss.x, boss.y, TILE * 1.2, 6);
      if (r) { const s = r.scaleX; scene.tweens.add({ targets: r, scale: s * (side(m.radius) * 1.1 / (TILE * 1.2)), alpha: 0, duration: 420, ease: "Cubic.easeOut", onComplete: () => r.destroy() }); }
      if (!lite()) pop(scene, img(scene, "fx_gold_splash", boss.x, boss.y, side(m.radius) * 0.8, boss.y + 40), 80, 100, 260, 0.5);
      return true;
    }
    default: return false;
  }
}

/** ทองหลอมถล่มฟ้า (เลือด 30%): วงทอง + คืนภาพออร่าหลังตัว (ค้างจนตาย) · ยังไม่โหลด = null */
export function nagaRage(scene: Phaser.Scene, boss: { x: number; y: number }, bodyW: number, bodyH: number): Phaser.GameObjects.Image | null {
  ensureNagaFx(scene);
  const r = img(scene, "fx_rage_ring", boss.x, boss.y, TILE * 3, 6);
  if (r) { const s = r.scaleX; scene.tweens.add({ targets: r, scale: s * 3, alpha: 0, duration: 900, ease: "Cubic.easeOut", onComplete: () => r.destroy() }); }
  scene.cameras.main.flash(220, 255, 210, 90);
  if (!ready(scene, "fx_rage_aura")) return null;
  const a = scene.add.image(0, -bodyH * 0.5, key("fx_rage_aura")).setOrigin(0.5, 0.55).setBlendMode(ADD);
  a.setScale(Math.max(170, bodyW * 1.3) / a.width).setAlpha(0.85);
  return a;
}

/** ฝนทองหลอมตกทั้งจอตอนคลั่ง (เส้นทองวาดในกราฟิกเดียว) · active() เป็นเท็จ = เก็บ */
export function nagaWeather(scene: Phaser.Scene, active: () => boolean): void {
  if (scene.children.getByName("naga_rain")) return;
  const cam = scene.cameras.main;
  const tint = scene.add.rectangle(0, 0, 10, 10, 0x3a1a00, 0.16).setOrigin(0, 0).setDepth(89970).setName("naga_rain");
  const g = scene.add.graphics().setDepth(89971);
  const n = lite() ? 45 : 100;
  const drops = Array.from({ length: n }, () => ({ u: Math.random(), w: Math.random(), v: 0.5 + Math.random() * 0.4 }));
  let last = scene.time.now, done = false;
  const cleanup = () => { if (done) return; done = true; scene.events.off(Phaser.Scenes.Events.UPDATE, tick); scene.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup); tint.destroy(); g.destroy(); };
  const tick = () => {
    if (!active() || !g.active) { cleanup(); return; }
    const now = scene.time.now, dt = Math.min(0.05, (now - last) / 1000); last = now;
    const wv = cam.worldView, z = cam.zoom || 1;
    tint.setPosition(wv.x - 4, wv.y - 4).setSize(wv.width + 8, wv.height + 8);
    g.clear().lineStyle(2 / z, 0xffc640, 0.55).beginPath();
    for (const d of drops) {
      d.w += d.v * dt; if (d.w > 1) { d.w = -0.02; d.u = Math.random(); }
      const x = wv.x + d.u * wv.width, y = wv.y + d.w * wv.height;
      g.moveTo(x, y); g.lineTo(x - 2 / z, y + 12 / z);
    }
    g.strokePath();
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
}
