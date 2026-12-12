// เอฟเฟกต์ภาพของรามสูรเทพอสูรอัสนี + มอนพายุฟ้าม่วง (ภาพจาก heaven8_storm_pack/fx · 2026-11-25)
// วงเตือนวาดด้วยโค้ดใน bossSkillFx.ts (ตรงพื้นที่ดาเมจจริง) · ไฟล์นี้เติมภาพตอนกระแทก + ฟ้าผ่าซิกแซกวาดด้วยโค้ด (สุ่มใหม่ทุกครั้ง)
// มือถือ/เฟรมต่ำ: ลดกิ่งสายฟ้าและเม็ดฝนก่อน (lowFpsOn / MOBILE)
import Phaser from "phaser";
import { TILE } from "../../shared/constants";
import { mobSkillLine } from "../../shared/mobSkills";
import type { BossSkillMsg } from "./bossSkillFx";
import { MOBILE, lowFpsOn } from "./ui/mobileHeat";

export const STORM_BOSS_TYPE = "ramasun_storm_lord";
const NAMES = ["fx_axe_slash", "fx_axe_spin", "fx_bolt", "fx_chain", "fx_elec_ground", "fx_impact", "fx_prison", "fx_prison_boom", "fx_shock_ring", "fx_storm_aura", "fx_stormcloud"] as const;   // fx_sparks ในแพ็กไม่ได้ใช้
type Fx = (typeof NAMES)[number];
const key = (n: Fx) => `rmfx_${n}`;
const ADD = Phaser.BlendModes.ADD;
const lite = () => MOBILE || lowFpsOn();

export function ensureStormFx(scene: Phaser.Scene): void {
  const need = NAMES.filter((n) => !scene.textures.exists(key(n)));
  if (!need.length) return;
  for (const n of need) scene.load.image(key(n), `/fx/ramasun/${n}.webp`);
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

/** ฟ้าผ่าซิกแซก (สุ่มใหม่ทุกครั้ง) จาก (x1,y1) ไป (x2,y2): เส้นเรืองกว้าง + แกนขาว + กิ่ง (ตัดกิ่งบนมือถือ/เฟรมต่ำ) จางใน ~0.25 วิ */
export function zigBolt(scene: Phaser.Scene, x1: number, y1: number, x2: number, y2: number, depth = 89980, color = 0x8fd8ff): void {
  const g = scene.add.graphics().setDepth(depth).setBlendMode(ADD);
  const seg = (ax: number, ay: number, bx: number, by: number, n: number, amp: number): [number, number][] => {
    const pts: [number, number][] = [[ax, ay]], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    for (let i = 1; i < n; i++) { const k = i / n, o = (Math.random() * 2 - 1) * amp; pts.push([ax + dx * k + nx * o, ay + dy * k + ny * o]); }
    pts.push([bx, by]); return pts;
  };
  const draw = (pts: [number, number][], w: number, c: number, a: number) => { g.lineStyle(w, c, a).beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) g.lineTo(x, y); g.strokePath(); };
  const len = Math.hypot(x2 - x1, y2 - y1), main = seg(x1, y1, x2, y2, Math.max(4, Math.round(len / 18)), Math.min(22, len * 0.12));
  draw(main, 9, color, 0.35); draw(main, 3, 0xffffff, 0.95);
  if (!lite()) for (let b = 0; b < 2; b++) {   // กิ่ง
    const [bx, by] = main[1 + Math.floor(Math.random() * (main.length - 2))], a = Math.random() * Math.PI * 2, bl = 18 + Math.random() * 26;
    const br = seg(bx, by, bx + Math.cos(a) * bl, by + Math.sin(a) * bl, 3, 6); draw(br, 4, color, 0.3); draw(br, 1.5, 0xffffff, 0.8);
  }
  scene.tweens.add({ targets: g, alpha: 0, duration: 260, ease: "Cubic.easeIn", onComplete: () => g.destroy() });
}
/** ฟ้าผ่าลงจุด: สายฟ้าจากฟ้า (ภาพ + ซิกแซก) + แสงกระแทก */
function strike(scene: Phaser.Scene, x: number, y: number, w: number) {
  const b = img(scene, "fx_bolt", x, y + 6, w * 0.9, y + 120, true, 0.5, 0.95);
  if (b) { b.setAlpha(1); fade(scene, b, 120, 240); }
  zigBolt(scene, x + (Math.random() - 0.5) * 30, y - 260, x, y);
  pop(scene, img(scene, "fx_impact", x, y + 4, w * 0.9, y + 30, true, 0.5, 0.7), 90, 120, 260, 0.5);
}

/** ตัวช่วยหา view ของผู้เล่น (กรงอัสนีติดตัว) */
export type ViewOf = (id: string) => { c: Phaser.GameObjects.Container } | undefined;

/** เรียกจาก GameScene ตอนได้ mob_skill ของรามสูร/มอนพายุ (หลังวงเตือนของ bossSkillFx) · คืน false = ไม่มีภาพ */
export function playStormFx(scene: Phaser.Scene, m: BossSkillMsg, boss: { x: number; y: number }, viewOf: ViewOf): boolean {
  ensureStormFx(scene);
  const at = (ms: number, fn: () => void) => scene.time.delayedCall(Math.max(0, ms), fn);
  const W = m.windupMs;
  const flash = (ms: number) => scene.cameras.main.flash(ms, 140, 200, 255);
  switch (m.skill) {
    case "cleave": {   // ขวานผ่าปฐพี: คมสายฟ้าเสี้ยวจันทร์ + กระแทก + พื้นไฟฟ้าในกรวย 2 วิ
      const c = m.cone; if (!c) return false;
      const dir = Math.atan2(c.dy || (c.dx ? 0 : 1), c.dx), len = (c.range + 0.5) * TILE, mx = boss.x + Math.cos(dir) * len * 0.5, my = boss.y + Math.sin(dir) * len * 0.5;
      at(W - 80, () => {
        const s = img(scene, "fx_axe_slash", mx, my, len * 1.05, my + 60);
        if (s) { s.setRotation(dir + Math.PI); pop(scene, s, 110, 160, 300, 0.6); }
        pop(scene, img(scene, "fx_impact", mx, my + 6, len * 0.8, my + 30, true, 0.5, 0.7), 100, 140, 300, 0.5);
        flash(140);
        const gnd = img(scene, "fx_elec_ground", mx, my, len * 1.1, 5);
        if (gnd) { gnd.setRotation(dir).setAlpha(0.85); scene.tweens.add({ targets: gnd, alpha: 0.5, yoyo: true, repeat: -1, duration: 200 }); fade(scene, gnd, Math.max(200, (m.burnMs ?? 2000) - 250), 250); }
      });
      return true;
    }
    case "throw": {   // ขวานอัสนีบาต: ขวานหมุนพุ่งไปสุดเส้นแล้วกลับ · ฟ้าผ่าตามรอย 4 จุด
      const len = m.len ?? 9, cells = mobSkillLine(m.x, m.y, m.dx ?? 0, m.dy ?? 1, len), end = cells[cells.length - 1];
      if (!end) return false;
      const gap = m.hitGapMs ?? 700, ex = cx(end.x), ey = cx(end.y);
      at(W - 260, () => {
        const a = img(scene, "fx_axe_spin", boss.x, boss.y - 14, TILE * 2.4, boss.y + 100);
        if (!a) return;
        scene.tweens.add({ targets: a, angle: 360 * 7, duration: 260 + gap + 300, ease: "Linear" });
        scene.tweens.add({ targets: a, x: ex, y: ey - 14, duration: 260, ease: "Cubic.easeOut" });
        scene.tweens.add({ targets: a, x: boss.x, y: boss.y - 14, delay: Math.max(gap, 280), duration: 260, ease: "Cubic.easeIn" });
        fade(scene, a, 260 + gap, 160);
      });
      for (let i = 1; i <= 4; i++) {   // ฟ้าผ่าตามรอยขวาน
        const c = cells[Math.min(cells.length - 1, Math.round((i * cells.length) / 5))];
        if (c) at(W + i * 70, () => strike(scene, cx(c.x), cx(c.y), TILE * 1.6));
      }
      return true;
    }
    case "chain_hit": {   // สายฟ้าโยงตัว (จังหวะผ่า): บอส → คนแรก → คนถัดไป ...
      const pts = (m.areas ?? []).map((a) => ({ x: cx(a.x), y: cx(a.y) - 18 }));
      let px = boss.x, py = boss.y - 60;
      pts.forEach((p, i) => {
        at(i * 70, () => {
          zigBolt(scene, px0(i), py0(i), p.x, p.y);
          const ch = img(scene, "fx_chain", (px0(i) + p.x) / 2, (py0(i) + p.y) / 2, Math.hypot(p.x - px0(i), p.y - py0(i)) * 1.05, 89979);
          if (ch) { ch.setRotation(Math.atan2(p.y - py0(i), p.x - px0(i))); fade(scene, ch, 120, 220); }
          pop(scene, img(scene, "fx_impact", p.x, p.y + 22, TILE * 2, p.y + 40, true, 0.5, 0.7), 80, 100, 240, 0.5);
        });
      });
      function px0(i: number) { return i === 0 ? px : pts[i - 1].x; }
      function py0(i: number) { return i === 0 ? py : pts[i - 1].y; }
      void px; void py;
      flash(160);
      return true;
    }
    case "prison": {   // กรงอัสนี: วงกรงติดตัวผู้เล่นที่ถูกเลือก + ตัวเลขนับถอยหลัง (ตามตัวไปด้วย)
      for (const id of m.marks ?? []) {
        const v = viewOf(id); if (!v) continue;
        const ring: Phaser.GameObjects.Image | Phaser.GameObjects.Ellipse | null = img(scene, "fx_prison", v.c.x, v.c.y + 6, side(m.radius) * 1.05, 6, true, 0.5, 0.7)
          ?? scene.add.ellipse(v.c.x, v.c.y, side(m.radius), side(m.radius) * 0.5, 0x7fd4ff, 0.18).setStrokeStyle(3, 0xbfe8ff, 0.9).setDepth(6);   // ภาพยังไม่โหลด: วงโค้ดแทน (ยังเห็นว่าโดนติด)
        const txt = scene.add.text(v.c.x, v.c.y - 96, String(Math.ceil(W / 1000)), { fontFamily: "Sarabun, sans-serif", fontSize: "34px", fontStyle: "800", color: "#e8f6ff", stroke: "#1a1250", strokeThickness: 6 }).setOrigin(0.5).setDepth(89995);
        const t0 = scene.time.now;
        const ev = scene.time.addEvent({ delay: 33, loop: true, callback: () => {
          const left = W - (scene.time.now - t0), vv = viewOf(id);
          if (left <= 0 || !vv) { ev.remove(); txt.destroy(); scene.tweens.add({ targets: ring, alpha: 0, duration: 120, onComplete: () => ring.destroy() }); return; }
          ring.setPosition(vv.c.x, vv.c.y + 6).setAlpha(0.65 + 0.35 * Math.sin(scene.time.now / (60 + left / 20)));
          txt.setPosition(vv.c.x, vv.c.y - 96).setText(String(Math.ceil(left / 1000)));
        } });
      }
      return true;
    }
    case "prison_boom": {   // กรงอัสนีระเบิด
      for (const a of m.areas ?? []) {
        const x = cx(a.x), y = cx(a.y);
        pop(scene, img(scene, "fx_prison_boom", x, y + TILE * 0.6, side(a.r) * 1.1, y + 50, true, 0.5, 0.85), 100, 160, 320, 0.5);
        const r = img(scene, "fx_shock_ring", x, y, side(a.r) * 0.6, 6);
        if (r) { const s = r.scaleX; scene.tweens.add({ targets: r, scale: s * 2.2, alpha: 0, duration: 500, ease: "Cubic.easeOut", onComplete: () => r.destroy() }); }
        zigBolt(scene, x, y - 240, x, y);
      }
      flash(200);
      return true;
    }
    case "rage_bolt": {   // ร่างคลั่ง: ฟ้าผ่าสุ่มลงหลังเตือน
      for (const a of m.areas ?? []) at(W, () => strike(scene, cx(a.x), cx(a.y), side(a.r)));   // ไม่วาบจอ (ลงทุก 3 วิ วาบทุกรอบ = จอกะพริบ)
      return true;
    }
    case "slam": {   // ยักษ์ตีกลองฟ้า: คลื่นเสียงวงรอบตัว
      for (let i = 0; i < 2; i++) at(i * 120, () => { const r = img(scene, "fx_shock_ring", boss.x, boss.y, TILE * 2, 6); if (r) { const s = r.scaleX; scene.tweens.add({ targets: r, scale: s * (side(m.radius) / (TILE * 2)) * 1.1, alpha: 0, duration: 450, ease: "Cubic.easeOut", onComplete: () => r.destroy() }); } });
      return true;
    }
    case "elec_ground": {   // คชสารชน: พื้นไฟฟ้ารอบเป้า
      const a = m.areas?.[0]; if (!a) return false;
      const g = img(scene, "fx_elec_ground", cx(a.x), cx(a.y), side(a.r) * 1.2, 5);
      if (g) { g.setAlpha(0.9); scene.tweens.add({ targets: g, alpha: 0.5, yoyo: true, repeat: -1, duration: 200 }); fade(scene, g, Math.max(200, (m.burnMs ?? 3000) - 250), 250); }
      return true;
    }
    case "summon": {   // เมฆพายุแยกร่าง: เมฆฝนลอยเหนือจุดเกิด แล้วฟ้าผ่าลงตอนเกิด
      for (const a of m.areas ?? []) {
        const x = cx(a.x), y = cx(a.y);
        const cl = img(scene, "fx_stormcloud", x, y - TILE * 2.4, TILE * 3, y + 120, true, 0.5, 0.5);
        if (cl) { cl.setAlpha(0); scene.tweens.add({ targets: cl, alpha: 1, y: cl.y + 10, duration: 500 }); fade(scene, cl, W, 300); }
        at(W - 100, () => strike(scene, x, y, TILE * 2));
      }
      return true;
    }
    default: return false;
  }
}

/** ร่างคลั่งรามสูร: วงพายุ (หลังตัว) + คืนภาพออร่า · ยังไม่โหลด = null */
export function stormRage(scene: Phaser.Scene, boss: { x: number; y: number }, bodyW: number, bodyH: number): Phaser.GameObjects.Image | null {
  ensureStormFx(scene);
  const r = img(scene, "fx_shock_ring", boss.x, boss.y, TILE * 3, 6);
  if (r) { const s = r.scaleX; scene.tweens.add({ targets: r, scale: s * 3, alpha: 0, duration: 900, ease: "Cubic.easeOut", onComplete: () => r.destroy() }); }
  zigBolt(scene, boss.x, boss.y - 300, boss.x, boss.y);
  scene.cameras.main.flash(220, 140, 200, 255);
  if (!ready(scene, "fx_storm_aura")) return null;
  const a = scene.add.image(0, -bodyH * 0.45, key("fx_storm_aura")).setOrigin(0.5, 0.55).setBlendMode(ADD);
  a.setScale(Math.max(130, bodyW * 1.3) / a.width).setAlpha(0.85);
  return a;
}

/** อากาศพายุตอนรามสูรคลั่ง: จอมืดลง + ฝนตก (เม็ดฝนวาดในกราฟิกเดียว ไม่สร้างวัตถุใหม่ทุกเฟรม) · active() = false แล้วหายเอง */
export function stormWeather(scene: Phaser.Scene, active: () => boolean): void {
  const cam = scene.cameras.main;
  if (scene.children.getByName("storm_dark")) return;   // มีอยู่แล้ว (ได้ข้อความคลั่งซ้ำ)
  const dark = scene.add.rectangle(0, 0, 10, 10, 0x0a0620, 0.22).setOrigin(0, 0).setDepth(89970).setName("storm_dark");
  const rain = scene.add.graphics().setDepth(89971);
  const n = lite() ? 50 : 110;
  const drops = Array.from({ length: n }, () => ({ u: Math.random(), w: Math.random(), v: 0.55 + Math.random() * 0.4 }));   // ตำแหน่งเป็นสัดส่วนของจอ (ไม่ขึ้นกับซูม)
  let last = scene.time.now, done = false;
  const cleanup = () => { if (done) return; done = true; scene.events.off(Phaser.Scenes.Events.UPDATE, tick); scene.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup); dark.destroy(); rain.destroy(); };
  const tick = () => {
    if (!active() || !dark.active) { cleanup(); return; }
    const now = scene.time.now, dt = Math.min(0.05, (now - last) / 1000); last = now;
    const wv = cam.worldView, z = cam.zoom || 1;
    dark.setPosition(wv.x - 4, wv.y - 4).setSize(wv.width + 8, wv.height + 8);   // พิกัดโลกตามมุมกล้อง: เต็มจอทุกระดับซูม
    rain.clear().lineStyle(1.5 / z, 0xb8d4ff, 0.45).beginPath();
    for (const d of drops) {
      d.w += d.v * dt; d.u -= d.v * dt * 0.12;
      if (d.w > 1) { d.w = -0.02; d.u = Math.random() * 1.1; }
      const x = wv.x + d.u * wv.width, y = wv.y + d.w * wv.height;
      rain.moveTo(x, y); rain.lineTo(x - 3 / z, y + 14 / z);
    }
    rain.strokePath();
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);   // ฉากปิด/วาปออก: เก็บทันที
}
