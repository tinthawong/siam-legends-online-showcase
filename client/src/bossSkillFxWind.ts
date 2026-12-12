// เอฟเฟกต์ภาพของพระพายเทพวายุ + มอนซากประตูลม (ภาพจาก heaven9_windgate_pack/fx · 2026-11-26)
// วงเตือนวาดด้วยโค้ดใน bossSkillFx.ts (ตรงพื้นที่ดาเมจจริง) · ไฟล์นี้เติมภาพ + พายุหมุนไล่ล่า (ตำแหน่งจาก server ทุก 250ms) + เส้นลมทั้งจอตอนพิโรธ
// มือถือ/เฟรมต่ำ: ลดเส้นลมและฝุ่นก่อน (lowFpsOn / MOBILE)
import Phaser from "phaser";
import { TILE } from "../../shared/constants";
import { mobSkillLine } from "../../shared/mobSkills";
import type { BossSkillMsg } from "./bossSkillFx";
import { MOBILE, lowFpsOn } from "./ui/mobileHeat";

export const WIND_BOSS_TYPE = "phraphai_wind_god";
const NAMES = ["fx_air_ring", "fx_dust", "fx_fan_aura", "fx_feathers", "fx_gale", "fx_spear", "fx_summon", "fx_tornado", "fx_vortex", "fx_windboom", "fx_wind_ring", "fx_wind_stream"] as const;
type Fx = (typeof NAMES)[number];
const key = (n: Fx) => `wdfx_${n}`;
const ADD = Phaser.BlendModes.ADD;
const lite = () => MOBILE || lowFpsOn();

export function ensureWindFx(scene: Phaser.Scene): void {
  const need = NAMES.filter((n) => !scene.textures.exists(key(n)));
  if (!need.length) return;
  for (const n of need) scene.load.image(key(n), `/fx/phraphai/${n}.webp`);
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
function ring(scene: Phaser.Scene, x: number, y: number, from: number, to: number, ms: number, n: Fx = "fx_wind_ring") {
  const r = img(scene, n, x, y, from, 6);
  if (r) { const s = r.scaleX; scene.tweens.add({ targets: r, scale: s * (to / from), alpha: 0, duration: ms, ease: "Cubic.easeOut", onComplete: () => r.destroy() }); }
}

/** พายุหมุนที่กำลังไล่ (ต่อบอส): ภาพตามตำแหน่งล่าสุดจาก server */
const tornadoViews = new WeakMap<Phaser.Scene, Map<string, Phaser.GameObjects.Image[]>>();
function clearTornados(scene: Phaser.Scene, id: string) {
  const all = tornadoViews.get(scene), list = all?.get(id);
  if (!list) return;
  for (const t of list) { scene.tweens.killTweensOf(t); fade(scene, t, 0, 220); }
  all!.delete(id);
}

/** เรียกจาก GameScene ตอนได้ mob_skill ของพระพาย/มอนซากประตูลม · คืน false = ไม่มีภาพ */
export function playWindFx(scene: Phaser.Scene, m: BossSkillMsg, boss: { x: number; y: number }): boolean {
  ensureWindFx(scene);
  const at = (ms: number, fn: () => void) => scene.time.delayedCall(Math.max(0, ms), fn);
  const W = m.windupMs;
  switch (m.skill) {
    case "wind_spear": {   // หอกวายุทะลวง: หอกลมพุ่งเป็นเส้นไปทางเป้า
      const cells = mobSkillLine(m.x, m.y, m.dx ?? 0, m.dy ?? 1, m.len ?? 7), end = cells[cells.length - 1];
      if (!end) return false;
      const ex = cx(end.x), ey = cx(end.y), dir = Math.atan2(ey - boss.y, ex - boss.x), len = Math.hypot(ex - boss.x, ey - boss.y) + TILE;
      at(W - 120, () => {
        const sp = img(scene, "fx_spear", boss.x, boss.y - 10, len, boss.y + 80, true, 0, 0.5);
        if (sp) { sp.setRotation(dir).setScale(sp.scaleX * 0.2, sp.scaleY); scene.tweens.add({ targets: sp, scaleX: sp.scaleY, duration: 140, ease: "Cubic.easeOut" }); fade(scene, sp, 260, 220); }
        if (!lite()) for (const c of cells.filter((_, i) => i % 2)) pop(scene, img(scene, "fx_dust", cx(c.x), cx(c.y) + 6, TILE * 1.6, cx(c.y) + 20, false, 0.5, 0.7), 90, 80, 260, 0.6);
      });
      return true;
    }
    case "wind_gale": {   // พัดโบกพายุ: ลมกรวยใหญ่ + ฝุ่น
      const c = m.cone; if (!c) return false;
      const dir = Math.atan2(c.dy || (c.dx ? 0 : 1), c.dx), len = (c.range + 0.5) * TILE, mx = boss.x + Math.cos(dir) * len * 0.5, my = boss.y + Math.sin(dir) * len * 0.5;
      at(W - 80, () => {
        const g = img(scene, "fx_gale", mx, my, len * 1.15, my + 60);
        if (g) { g.setRotation(dir); pop(scene, g, 120, 200, 320, 0.5); }
        if (!lite()) pop(scene, img(scene, "fx_feathers", mx, my, len * 0.8, my + 70), 120, 220, 320, 0.6);
      });
      return true;
    }
    case "wind_tornado": {   // ร่ายพายุหมุน: วงลมรอบบอส (พายุจริงมากับ tornado_pos)
      ring(scene, boss.x, boss.y, TILE * 2, TILE * 6, 700, "fx_air_ring");
      return true;
    }
    case "tornado_pos": {   // ตำแหน่งพายุหมุนล่าสุด (ทุก 250ms)
      const all = tornadoViews.get(scene) ?? tornadoViews.set(scene, new Map()).get(scene)!;
      let list = all.get(m.id);
      const pts = m.areas ?? [];
      if (!list) { list = []; all.set(m.id, list); }
      while (list.length > pts.length) { const t = list.pop()!; scene.tweens.killTweensOf(t); fade(scene, t, 0, 200); }
      pts.forEach((a, i) => {
        const x = a.x * TILE + TILE / 2, y = a.y * TILE + TILE / 2;
        let t = list![i];
        if (!t || !t.active) {
          const im = img(scene, "fx_tornado", x, y + 10, TILE * 2.6, y + 60, false, 0.5, 0.9);
          if (!im) return;
          im.setAlpha(0); scene.tweens.add({ targets: im, alpha: 0.95, duration: 200 });
          scene.tweens.add({ targets: im, scaleX: im.scaleX * -1, yoyo: true, repeat: -1, duration: 180 });   // หมุน (กลับซ้ายขวาเร็ว ๆ)
          list![i] = t = im;
        }
        scene.tweens.add({ targets: t, x, y: y + 10, duration: 250, ease: "Linear" });
        t.setDepth(y + 60);
        const tt = t; (tt.getData("kill") as Phaser.Time.TimerEvent | undefined)?.remove();
        tt.setData("kill", scene.time.delayedCall(1500, () => { if (!tt.active) return; const l = tornadoViews.get(scene)?.get(m.id); if (l) { const i = l.indexOf(tt); if (i >= 0) l.splice(i, 1); } scene.tweens.killTweensOf(tt); fade(scene, tt, 0, 200); }));   // ไม่ได้ตำแหน่งใหม่ 1.5 วิ (พลาดข้อความจบ) = เก็บเอง
      });
      return true;
    }
    case "tornado_end": { clearTornados(scene, m.id); return true; }
    case "wind_vortex": {   // วังวนดูดกลืน: วังวนหมุนใต้บอส (ดูดเข้า 2 วิ) แล้วระเบิดลม
      const vx = img(scene, "fx_vortex", boss.x, boss.y, side(m.radius) * 2.2, 5);
      if (vx) { vx.setAlpha(0); scene.tweens.add({ targets: vx, alpha: 0.85, duration: 250 }); scene.tweens.add({ targets: vx, angle: -720, duration: W, ease: "Sine.easeIn" }); fade(scene, vx, W - 120, 200); }
      at(W, () => { pop(scene, img(scene, "fx_windboom", boss.x, boss.y, side(m.radius) * 1.3, boss.y + 60), 100, 160, 320, 0.5); ring(scene, boss.x, boss.y, side(m.radius) * 0.5, side(m.radius) * 1.4, 520); });
      return true;
    }
    case "summon": {   // ม้าลมแยกร่าง: วงเรียก + พายุตรงจุดเกิด
      for (const a of m.areas ?? []) {
        const x = cx(a.x), y = cx(a.y);
        const s = img(scene, "fx_summon", x, y, TILE * 2.6, y + 20, true, 0.5, 0.7);
        if (s) { s.setAlpha(0); scene.tweens.add({ targets: s, alpha: 1, duration: 400 }); fade(scene, s, W + 200, 300); }
      }
      return true;
    }
    case "wheel_spin": {   // กังหันอสูรทอง: วงลมหมุนรอบตัว (ตามจำนวนครั้ง)
      const n = Math.max(1, Math.round((m.animMs || 750) / 250));
      for (let i = 0; i < n; i++) at(i * 250, () => ring(scene, boss.x, boss.y, TILE * 1.2, side(m.radius) * 1.1, 300));
      return true;
    }
    case "wind_blade": {   // ภูตธงลม: ใบมีดลมทะลุ (เส้นจากภูตไปคนสุดท้าย)
      const last = m.areas?.[m.areas.length - 1]; if (!last) return false;
      const ex = cx(last.x), ey = cx(last.y) - 16, dir = Math.atan2(ey - (boss.y - 30), ex - boss.x), len = Math.hypot(ex - boss.x, ey - (boss.y - 30));
      const s = img(scene, "fx_wind_stream", boss.x, boss.y - 30, Math.max(TILE, len), boss.y + 40, true, 0, 0.5);
      if (s) { s.setRotation(dir).setScale(s.scaleX, s.scaleY * 0.5); fade(scene, s, 120, 200); }
      return true;
    }
    default: return false;
  }
}

/** ร่างพิโรธ (เลือด 30%): วงลม + คืนภาพออร่าพัดหลังตัว (ค้างจนตาย) · ยังไม่โหลด = null */
export function windRage(scene: Phaser.Scene, boss: { x: number; y: number }, bodyW: number, bodyH: number): Phaser.GameObjects.Image | null {
  ensureWindFx(scene);
  ring(scene, boss.x, boss.y, TILE * 3, TILE * 10, 900);
  scene.cameras.main.flash(200, 170, 255, 230);
  if (!ready(scene, "fx_fan_aura")) return null;
  const a = scene.add.image(0, -bodyH * 0.5, key("fx_fan_aura")).setOrigin(0.5, 0.55).setBlendMode(ADD);
  a.setScale(Math.max(150, bodyW * 1.3) / a.width).setAlpha(0.85);
  return a;
}

/** ลมพัดทั้งลานตอนพิโรธ: เส้นลมทั่วจอไปตามทิศ (ทิศมาจากข้อความ wind_dir) · active() เป็นเท็จ = เก็บ */
const windState = new WeakMap<Phaser.Scene, { dx: number; dy: number }>();
export function windDir(scene: Phaser.Scene, dx: number, dy: number): void {
  const st = windState.get(scene);
  if (st) { st.dx = dx; st.dy = dy; }
  else windState.set(scene, { dx, dy });
}
export function windWeather(scene: Phaser.Scene, active: () => boolean): void {
  if (scene.children.getByName("wind_lines")) return;
  const cam = scene.cameras.main;
  const g = scene.add.graphics().setDepth(89971).setName("wind_lines");
  const n = lite() ? 30 : 70;
  const lines = Array.from({ length: n }, () => ({ u: Math.random(), w: Math.random(), v: 0.5 + Math.random() * 0.5, l: 0.04 + Math.random() * 0.05 }));
  let last = scene.time.now, done = false;
  const cleanup = () => { if (done) return; done = true; scene.events.off(Phaser.Scenes.Events.UPDATE, tick); scene.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup); g.destroy(); windState.delete(scene); };
  const tick = () => {
    if (!active() || !g.active) { cleanup(); return; }
    const st = windState.get(scene); if (!st) return;
    const now = scene.time.now, dt = Math.min(0.05, (now - last) / 1000); last = now;
    const wv = cam.worldView, z = cam.zoom || 1, k = Math.hypot(st.dx, st.dy) || 1, ux = st.dx / k, uy = st.dy / k;
    g.clear().lineStyle(2 / z, 0xe8fff6, 0.5).beginPath();
    for (const s of lines) {
      s.u += ux * s.v * dt * 0.6; s.w += uy * s.v * dt * 0.6;
      if (s.u < -0.1 || s.u > 1.1 || s.w < -0.1 || s.w > 1.1) { s.u = ux > 0 ? -0.05 : ux < 0 ? 1.05 : Math.random(); s.w = uy > 0 ? -0.05 : uy < 0 ? 1.05 : Math.random(); if (ux && !uy) s.w = Math.random(); if (uy && !ux) s.u = Math.random(); }
      const x = wv.x + s.u * wv.width, y = wv.y + s.w * wv.height, L = s.l * wv.width;
      g.moveTo(x, y); g.lineTo(x - ux * L, y - uy * L);
    }
    g.strokePath();
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
}
