// เอฟเฟกต์ภาพของนางพญาหิมวันต์ + มอนเกาะน้ำแข็งทิพย์ (ภาพจาก heaven10_frost_pack/fx · 2026-11-26)
// วงเตือนวาดด้วยโค้ดใน bossSkillFx.ts (ตรงพื้นที่ดาเมจจริง) · ไฟล์นี้เติมภาพ: หนามน้ำแข็งงอกทีละช่อง พื้นน้ำแข็งค้าง วงสาป ตัวนับตีรูปปั้น ลูกเห็บ หิมะทั้งจอตอนพายุ
// มือถือ/เฟรมต่ำ: ลดเกล็ดหิมะและชิ้นแตกก่อน (lowFpsOn / MOBILE)
import Phaser from "phaser";
import { TILE } from "../../shared/constants";
import { mobSkillLine } from "../../shared/mobSkills";
import type { BossSkillMsg } from "./bossSkillFx";
import { MOBILE, lowFpsOn } from "./ui/mobileHeat";

export const FROST_BOSS_TYPE = "himavanta_frost_queen";
const NAMES = ["fx_blizzard", "fx_curse", "fx_frost_aura", "fx_frost_ring", "fx_hail", "fx_icefloor", "fx_shatter", "fx_slash", "fx_snowflakes", "fx_spikes", "fx_statue", "fx_summon"] as const;
type Fx = (typeof NAMES)[number];
const key = (n: Fx) => `frfx_${n}`;
const ADD = Phaser.BlendModes.ADD;
const lite = () => MOBILE || lowFpsOn();

export function ensureFrostFx(scene: Phaser.Scene): void {
  const need = NAMES.filter((n) => !scene.textures.exists(key(n)));
  if (!need.length) return;
  for (const n of need) scene.load.image(key(n), `/fx/frostqueen/${n}.webp`);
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
function ring(scene: Phaser.Scene, x: number, y: number, from: number, to: number, ms: number) {
  const r = img(scene, "fx_frost_ring", x, y, from, 6);
  if (r) { const s = r.scaleX; scene.tweens.add({ targets: r, scale: s * (to / from), alpha: 0, duration: ms, ease: "Cubic.easeOut", onComplete: () => r.destroy() }); }
}

/** ตัวช่วยหา view (วงสาปตามตัวผู้เล่น / ตัวนับเหนือรูปปั้น) */
export type ViewOf = (id: string) => { c: Phaser.GameObjects.Container } | undefined;
/** ตัวนับ "ตีแตก x/5" เหนือรูปปั้นแต่ละตัว */
const statueText = new WeakMap<Phaser.Scene, Map<string, Phaser.GameObjects.Text>>();

/** เรียกจาก GameScene ตอนได้ mob_skill ของนางพญา/มอนเกาะน้ำแข็ง · คืน false = ไม่มีภาพ */
export function playFrostFx(scene: Phaser.Scene, m: BossSkillMsg & { hits?: number }, boss: { x: number; y: number }, viewOf: ViewOf): boolean {
  ensureFrostFx(scene);
  const at = (ms: number, fn: () => void) => scene.time.delayedCall(Math.max(0, ms), fn);
  const W = m.windupMs;
  switch (m.skill) {
    case "frost_slash": {   // ฟันพระขรรค์หิมะ: รอยฟันในกรวย + เศษน้ำแข็ง
      const c = m.cone; if (!c) return false;
      const dir = Math.atan2(c.dy || (c.dx ? 0 : 1), c.dx), len = (c.range + 0.5) * TILE, mx = boss.x + Math.cos(dir) * len * 0.5, my = boss.y + Math.sin(dir) * len * 0.5;
      at(W - 80, () => {
        const s = img(scene, "fx_slash", mx, my - 8, len * 1.05, my + 60);
        if (s) { s.setRotation(dir); pop(scene, s, 110, 160, 300, 0.6); }
        if (!lite()) pop(scene, img(scene, "fx_shatter", mx, my, len * 0.7, my + 70), 100, 160, 300, 0.5);
      });
      return true;
    }
    case "frost_wave": {   // คลื่นหนามน้ำแข็ง: หนามงอกทีละช่องไปตามแนว
      const cells = mobSkillLine(m.x, m.y, m.dx ?? 0, m.dy ?? 1, m.len ?? 9);
      cells.forEach((c, i) => at(W - 60 + i * 45, () => {
        const sp = img(scene, "fx_spikes", cx(c.x), cx(c.y) + 10, TILE * 1.8, cx(c.y) + 30, false, 0.5, 0.9);
        if (sp) { const s = sp.scaleY; sp.setScale(sp.scaleX, s * 0.2); scene.tweens.add({ targets: sp, scaleY: s, duration: 120, ease: "Back.easeOut" }); fade(scene, sp, 600, 300); }
      }));
      return true;
    }
    case "frost_floor": {   // ปฐพีเยือกแข็ง: พื้นน้ำแข็งค้าง burnMs (ลื่น · เผาเย็นทุกวิ)
      const hold = (m.burnMs ?? 8000);
      for (const a of m.areas ?? []) {
        const x = cx(a.x), y = cx(a.y);
        at(W, () => {
          const f = img(scene, "fx_icefloor", x, y, side(a.r) * 1.15, 4, false);
          if (f) { f.setAlpha(0); scene.tweens.add({ targets: f, alpha: 0.9, duration: 250 }); fade(scene, f, hold - 300, 300); }
          ring(scene, x, y, TILE, side(a.r), 400);
        });
      }
      return true;
    }
    case "frost_statue": {   // วงสาปบนคนที่ถูกเลือก + นับถอยหลัง (ตามตัว)
      for (const id of m.marks ?? []) {
        const v = viewOf(id); if (!v) continue;
        const cr = img(scene, "fx_curse", v.c.x, v.c.y + 4, TILE * 3, 6, true, 0.5, 0.6);
        const txt = scene.add.text(v.c.x, v.c.y - 96, String(Math.ceil(W / 1000)), { fontFamily: "Sarabun, sans-serif", fontSize: "32px", fontStyle: "800", color: "#e8f8ff", stroke: "#123a66", strokeThickness: 6 }).setOrigin(0.5).setDepth(89995);
        const t0 = scene.time.now;
        const ev = scene.time.addEvent({ delay: 33, loop: true, callback: () => {
          const left = W - (scene.time.now - t0), vv = viewOf(id);
          if (left <= 0 || !vv) { ev.remove(); txt.destroy(); if (cr) fade(scene, cr, 0, 150); return; }
          cr?.setPosition(vv.c.x, vv.c.y + 4).setAngle(cr.angle + 2);
          txt.setPosition(vv.c.x, vv.c.y - 96).setText(String(Math.ceil(left / 1000)));
        } });
      }
      return true;
    }
    case "statue_hits": {   // รูปปั้น: ตัวนับ "ตีแตก x/5" เหนือรูปปั้น (m.id = รูปปั้น)
      const all = statueText.get(scene) ?? statueText.set(scene, new Map()).get(scene)!;
      let t = all.get(m.id);
      const v = viewOf(m.id), x = v?.c.x ?? cx(m.x), y = (v?.c.y ?? cx(m.y)) - 84;
      if (!t || !t.active) { t = scene.add.text(x, y, "", { fontFamily: "Sarabun, sans-serif", fontSize: "20px", fontStyle: "800", color: "#bff0ff", stroke: "#0b2a4a", strokeThickness: 5 }).setOrigin(0.5).setDepth(89996); all.set(m.id, t); }
      t.setPosition(x, y).setText(`ตีแตก ${m.hits ?? 0}/${m.radius}`);
      if (m.hits) { scene.tweens.killTweensOf(t); t.setScale(1); scene.tweens.add({ targets: t, scale: 1.25, yoyo: true, duration: 90 }); if (!lite()) pop(scene, img(scene, "fx_shatter", x, y + 70, TILE * 1.6, y + 160), 60, 40, 180, 0.6); }
      return true;
    }
    case "statue_break": {   // รูปปั้นแตก
      const all = statueText.get(scene), t = all?.get(m.id);
      if (t) { t.destroy(); all!.delete(m.id); }
      const x = cx(m.x), y = cx(m.y);
      pop(scene, img(scene, "fx_shatter", x, y - 10, TILE * 3, y + 60), 90, 140, 320, 0.5);
      ring(scene, x, y, TILE, TILE * 4, 450);
      return true;
    }
    case "hail_bolt": {   // พายุหิมะ: ลูกเห็บตกตรงวงเตือน
      for (const a of m.areas ?? []) {
        const x = cx(a.x), y = cx(a.y);
        at(W - 260, () => {
          const h = img(scene, "fx_hail", x + 40, y - 300, side(a.r) * 0.9, y + 120, false, 0.5, 0.9);
          if (!h) return;
          scene.tweens.add({ targets: h, x, y: y + 8, duration: 260, ease: "Cubic.easeIn", onComplete: () => { fade(scene, h, 0, 160); pop(scene, img(scene, "fx_shatter", x, y, side(a.r), y + 40), 80, 100, 240, 0.5); } });
        });
      }
      return true;
    }
    case "summon": {   // เทียนหิมะแยกร่าง
      for (const a of m.areas ?? []) {
        const x = cx(a.x), y = cx(a.y);
        const s = img(scene, "fx_summon", x, y, TILE * 2.6, y + 20, true, 0.5, 0.7);
        if (s) { s.setAlpha(0); scene.tweens.add({ targets: s, alpha: 1, duration: 400 }); fade(scene, s, W + 200, 300); }
      }
      return true;
    }
    case "slam": {   // ยักษ์หิมะทุบพื้น: วงน้ำแข็ง + เศษ (แช่แข็ง 1 วิ)
      ring(scene, boss.x, boss.y, TILE * 1.2, side(m.radius) * 1.1, 420);
      if (!lite()) pop(scene, img(scene, "fx_shatter", boss.x, boss.y, side(m.radius) * 0.8, boss.y + 40), 80, 100, 260, 0.5);
      return true;
    }
    default: return false;
  }
}

/** พายุหิมะ (เลือด 30%): วงน้ำแข็ง + คืนภาพออร่าหลังตัว (ค้างจนตาย) · ยังไม่โหลด = null */
export function frostRage(scene: Phaser.Scene, boss: { x: number; y: number }, bodyW: number, bodyH: number): Phaser.GameObjects.Image | null {
  ensureFrostFx(scene);
  ring(scene, boss.x, boss.y, TILE * 3, TILE * 10, 900);
  scene.cameras.main.flash(220, 200, 235, 255);
  if (!ready(scene, "fx_frost_aura")) return null;
  const a = scene.add.image(0, -bodyH * 0.5, key("fx_frost_aura")).setOrigin(0.5, 0.55).setBlendMode(ADD);
  a.setScale(Math.max(150, bodyW * 1.3) / a.width).setAlpha(0.85);
  return a;
}

/** หิมะพัดทั้งจอตอนพายุหิมะ (จุดหิมะวาดในกราฟิกเดียว) · active() เป็นเท็จ = เก็บ */
export function frostWeather(scene: Phaser.Scene, active: () => boolean): void {
  if (scene.children.getByName("frost_snow")) return;
  const cam = scene.cameras.main;
  const tint = scene.add.rectangle(0, 0, 10, 10, 0xdff4ff, 0.12).setOrigin(0, 0).setDepth(89970).setName("frost_snow");
  const g = scene.add.graphics().setDepth(89971);
  const n = lite() ? 50 : 120;
  const flakes = Array.from({ length: n }, () => ({ u: Math.random(), w: Math.random(), v: 0.12 + Math.random() * 0.18, s: 1 + Math.random() * 2 }));
  let last = scene.time.now, done = false;
  const cleanup = () => { if (done) return; done = true; scene.events.off(Phaser.Scenes.Events.UPDATE, tick); scene.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup); tint.destroy(); g.destroy(); };
  const tick = () => {
    if (!active() || !g.active) { cleanup(); return; }
    const now = scene.time.now, dt = Math.min(0.05, (now - last) / 1000); last = now;
    const wv = cam.worldView, z = cam.zoom || 1;
    tint.setPosition(wv.x - 4, wv.y - 4).setSize(wv.width + 8, wv.height + 8);
    g.clear().fillStyle(0xffffff, 0.75);
    for (const f of flakes) {
      f.w += f.v * dt; f.u += Math.sin((now / 700) + f.w * 9) * dt * 0.03 - f.v * dt * 0.3;
      if (f.w > 1.02) { f.w = -0.02; f.u = Math.random() * 1.2; }
      if (f.u < -0.05) f.u += 1.1;
      g.fillCircle(wv.x + f.u * wv.width, wv.y + f.w * wv.height, f.s / z);
    }
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
}
