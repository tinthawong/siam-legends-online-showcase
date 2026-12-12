// เอฟเฟกต์สกิลบอส (วาดด้วยโค้ดล้วน ไม่ใช้ภาพ) — ภาพเท่านั้น: ดาเมจ/วงจริงคิดที่ server (shared/mobSkills.ts · MapRoom.mobCastTick)
// ช่วงร่าย: พื้นวงเตือนสี่เหลี่ยมเท่าพื้นที่ดาเมจจริง + วงอักขระหมุน + แสงไหลเข้าหาบอส + เส้นปิดวงที่หดเข้า (บอกเวลาที่เหลือ)
// จังหวะระเบิด: แสงวาบ + คลื่นกระแทกวงแหวน 3 ชั้น + เศษประกาย/เถ้าพุ่งออก + จอสั่น
// สี/ลวดลายตามสกิล: eclipse = ม่วง-ทองจันทร์เสี้ยว · moonbeam = ฟ้าขาวลำแสง
import Phaser from "phaser";
import { TILE } from "../../shared/constants";
import { mobSkillLine } from "../../shared/mobSkills";

export interface BossSkillMsg { id: string; skill: string; name: string; x: number; y: number; radius: number; windupMs: number; animMs: number; dx?: number; dy?: number; len?: number; areas?: { x: number; y: number; r: number }[]; cone?: { dx: number; dy: number; range: number; angle: number }; burst?: boolean; hits?: number; hitGapMs?: number; burnMs?: number; summon?: boolean; marks?: string[] }

interface Theme { main: number; glow: number; dark: number; spark: number }
const THEMES: Record<string, Theme> = {
  eclipse: { main: 0xa24bff, glow: 0xffd978, dark: 0x1a0830, spark: 0xe9c6ff },
  moonbeam: { main: 0x4fd8ff, glow: 0xffffff, dark: 0x06243a, spark: 0xbff4ff },
  trident: { main: 0xffc83a, glow: 0xfff3b0, dark: 0x2a1a04, spark: 0xffe27a },   // ทหารเกล็ดมังกร (บึงบัวมังกรทอง)
  sweep: { main: 0x3fd6a0, glow: 0xd8fff0, dark: 0x05281c, spark: 0x9bf5d2 },
  // ท้าวยักษ์ทองพิทักษ์พฤกษ์ (ต้นไม้ทองคำ)
  smash: { main: 0xffb52e, glow: 0xfff0b8, dark: 0x2e1a02, spark: 0xffd76a },
  spin: { main: 0xf2d04a, glow: 0xfffbe0, dark: 0x2a2204, spark: 0xd9ff8a },
  roots: { main: 0x9a6a2a, glow: 0xffd25a, dark: 0x1e1206, spark: 0xc7ff7a },
  rain: { main: 0xffd23a, glow: 0xffffff, dark: 0x2a2204, spark: 0xfff2a0 },
  leap: { main: 0xfff0a0, glow: 0xffffff, dark: 0x2e2408, spark: 0xffe27a },
  spore: { main: 0xc58bff, glow: 0xf2e0ff, dark: 0x1c0a2c, spark: 0xffd76a },
  // ทศกัณฐ์ราชันเพลิง + มอนลานเพลิงเรือทอง
  slash: { main: 0xff5a1f, glow: 0xffe0a0, dark: 0x2e0802, spark: 0xffb347 },
  flurry: { main: 0xffb52e, glow: 0xfff0b8, dark: 0x2e1402, spark: 0xffd76a },
  disc: { main: 0xffd23a, glow: 0xffffff, dark: 0x2e1a02, spark: 0xffe27a },
  summon: { main: 0xff3b1f, glow: 0xffc07a, dark: 0x2a0402, spark: 0xff8a3a },
  oarsweep: { main: 0xe0a640, glow: 0xfff0c0, dark: 0x2a1804, spark: 0xffd76a },
  slam: { main: 0xff6a2a, glow: 0xffd0a0, dark: 0x2a0a02, spark: 0xffa040 },
  // รามสูรเทพอสูรอัสนี + มอนพายุฟ้าม่วง
  cleave: { main: 0x7fd4ff, glow: 0xe6f6ff, dark: 0x0e0830, spark: 0xb48cff },
  throw: { main: 0x8fd8ff, glow: 0xffffff, dark: 0x100a34, spark: 0xc9a8ff },
  chain: { main: 0x9a7bff, glow: 0xe8e0ff, dark: 0x120a36, spark: 0x7fe0ff },
  chain_hit: { main: 0x9a7bff, glow: 0xe8e0ff, dark: 0x120a36, spark: 0x7fe0ff },
  prison_boom: { main: 0x7fe0ff, glow: 0xffffff, dark: 0x0c0a30, spark: 0xb48cff },
  rage_bolt: { main: 0x8fd8ff, glow: 0xffffff, dark: 0x100a34, spark: 0xc9a8ff },
  elec_ground: { main: 0x7fd4ff, glow: 0xe6f6ff, dark: 0x0e0830, spark: 0xb48cff },
  // พระราหูอสุราผลึก + มอนผลึกอสุรา (ม่วงคราส / แดงเลือด)
  rahu_claw: { main: 0xb04cff, glow: 0xf0d8ff, dark: 0x1a0630, spark: 0xff5ad0 },
  crystal_rain: { main: 0xc070ff, glow: 0xffffff, dark: 0x1c0836, spark: 0xe8b0ff },
  eclipse_vortex: { main: 0x8a3cff, glow: 0xe0c8ff, dark: 0x0c0220, spark: 0xff3a6a },
  devour: { main: 0x6a2cc8, glow: 0xfff2c0, dark: 0x05010c, spark: 0xffe08a },
  // พระพายเทพวายุ + มอนซากประตูลม (ลมเขียวหยก)
  wind_spear: { main: 0x5fe8c0, glow: 0xffffff, dark: 0x06261e, spark: 0xc8fff0 },
  wind_gale: { main: 0x6ff0d0, glow: 0xf0fffa, dark: 0x062a22, spark: 0xb0ffe8 },
  wind_vortex: { main: 0x3fd8b0, glow: 0xe0fff6, dark: 0x041c16, spark: 0x9effd8 },
  wheel_spin: { main: 0xffd060, glow: 0xfff6d0, dark: 0x2a1c04, spark: 0x9effd8 },
  // นางพญาหิมวันต์ + มอนเกาะน้ำแข็ง (ฟ้าน้ำแข็ง)
  hail_bolt: { main: 0xbfeaff, glow: 0xffffff, dark: 0x0a2236, spark: 0xd8f6ff },
  gold_bolt: { main: 0xffc640, glow: 0xfff3c0, dark: 0x2a1a02, spark: 0xffe08a },
  frost_slash: { main: 0x9fe4ff, glow: 0xffffff, dark: 0x082238, spark: 0xd8f6ff },
  frost_wave: { main: 0x7fd0ff, glow: 0xf0fbff, dark: 0x061c30, spark: 0xbfeaff },
  frost_floor: { main: 0xa8e8ff, glow: 0xffffff, dark: 0x0a2840, spark: 0xd8f6ff },
  frost_statue: { main: 0x8fdcff, glow: 0xffffff, dark: 0x0a2236, spark: 0xbfeaff },
  // พญานาคราชเจ็ดเศียร + มอนภูผาน้ำตกทอง (ทอง/พิษ)
  naga_tail: { main: 0xffc640, glow: 0xfff3c0, dark: 0x2a1a02, spark: 0xffe08a },
  naga_venom: { main: 0x7dff6a, glow: 0xeaffe0, dark: 0x0a2a06, spark: 0xb8ff9a },
  naga_flood: { main: 0xffc640, glow: 0xfff3c0, dark: 0x2a1a02, spark: 0xffe08a },
  naga_bind: { main: 0xffd060, glow: 0xffffff, dark: 0x2a1a02, spark: 0xffe08a },
};
const ADD = Phaser.BlendModes.ADD;

export function playBossSkillFx(scene: Phaser.Scene, m: BossSkillMsg, bossX: number, bossY: number, shake: (ms: number) => void): void {
  const th = THEMES[m.skill] ?? THEMES.eclipse;
  if (m.len) { playLineFx(scene, m, th, shake); return; }
  if (m.burst) { playBurstFx(scene, m, th); return; }
  if (m.cone) { playConeFx(scene, m, th, shake); return; }
  if (m.areas) { playAreasFx(scene, m, th, shake); return; }
  const cx = m.x * TILE + TILE / 2, cy = m.y * TILE + TILE / 2;
  const half = (m.radius + 0.5) * TILE;
  const D = 5;   // ใต้ตัวละคร/มอน (พื้น)
  const floor = scene.add.graphics().setDepth(D);
  const glowL = scene.add.graphics().setDepth(D + 1).setBlendMode(ADD);
  const t0 = scene.time.now;
  const rune = (g: Phaser.GameObjects.Graphics, r: number, rot: number, n: number, col: number, a: number) => {
    g.lineStyle(2, col, a);
    for (let i = 0; i < n; i++) {
      const ang = rot + (i / n) * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang);
      g.beginPath(); g.moveTo(cx + ca * (r - 7), cy + sa * (r - 7)); g.lineTo(cx + ca * (r + 7), cy + sa * (r + 7)); g.strokePath();
      if (i % 2 === 0) g.strokeCircle(cx + ca * (r + 12), cy + sa * (r + 12), 3);
    }
  };
  const moon = (g: Phaser.GameObjects.Graphics, r: number, rot: number, col: number, a: number) => {   // จันทร์เสี้ยวหมุนกลางวง
    g.fillStyle(col, a).beginPath();
    g.arc(cx, cy, r, rot + 0.6, rot + Math.PI * 2 - 0.6, false);
    g.arc(cx + Math.cos(rot) * r * 0.45, cy + Math.sin(rot) * r * 0.45, r * 0.82, rot + Math.PI * 2 - 0.9, rot + 0.9, true);
    g.closePath().fillPath();
  };
  const tick = () => {
    const k = Phaser.Math.Clamp((scene.time.now - t0) / m.windupMs, 0, 1);   // 0 → 1 ถึงจังหวะระเบิด
    const pulse = 0.5 + 0.5 * Math.sin((scene.time.now - t0) / (140 - 70 * k));   // กะพริบถี่ขึ้นเรื่อย ๆ
    floor.clear(); glowL.clear();
    // พื้นวงเตือน: สีเข้มโปร่ง + ไล่แดงขึ้นตอนใกล้ระเบิด
    floor.fillStyle(th.dark, 0.34 + 0.12 * k).fillRect(cx - half, cy - half, half * 2, half * 2);
    floor.fillStyle(0xff2a2a, (0.06 + 0.2 * k) * (0.5 + pulse * 0.5)).fillRect(cx - half, cy - half, half * 2, half * 2);
    // เส้นปิดวงหดเข้า = เวลาที่เหลือ
    const shrink = half * (1 - k);
    floor.lineStyle(3, 0xff5a3a, 0.9).strokeRect(cx - half, cy - half, half * 2, half * 2);
    glowL.lineStyle(2, th.glow, 0.5 + 0.4 * pulse).strokeRect(cx - shrink, cy - shrink, shrink * 2, shrink * 2);
    // มุมกรอบ
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      glowL.lineStyle(4, th.main, 0.9).beginPath().moveTo(cx + sx * half, cy + sy * (half - 14)).lineTo(cx + sx * half, cy + sy * half).lineTo(cx + sx * (half - 14), cy + sy * half).strokePath();
    }
    // วงอักขระ 2 ชั้นหมุนสวนทาง + จันทร์เสี้ยว/ลำแสงกลางวง
    const t = (scene.time.now - t0) / 1000;
    const R = half * 0.86;
    glowL.lineStyle(2, th.main, 0.55).strokeCircle(cx, cy, R).strokeCircle(cx, cy, R * 0.66);
    rune(glowL, R, t * 0.8, 24, th.glow, 0.75);
    rune(glowL, R * 0.66, -t * 1.3, 16, th.main, 0.8);
    if (m.skill === "eclipse") { moon(glowL, R * 0.42, t * 1.6, th.glow, 0.35 + 0.45 * k); glowL.fillStyle(th.main, 0.15 + 0.25 * k).fillCircle(cx, cy, R * 0.26); }
    else {
      for (let i = 0; i < 8; i++) { const a = t * 0.9 + (i / 8) * Math.PI * 2, L = R * (0.35 + 0.5 * k); glowL.lineStyle(3, th.glow, 0.35 + 0.4 * pulse).beginPath().moveTo(cx, cy).lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L).strokePath(); }
      glowL.fillStyle(th.glow, 0.15 + 0.3 * k).fillCircle(cx, cy, R * 0.22);
    }
    // แสงไหลเข้าหาบอส (จุดเล็ก ๆ วิ่งจากขอบวงเข้าหาศูนย์กลาง)
    for (let i = 0; i < 14; i++) {
      const ph = ((t * 0.9 + i / 14) % 1), a = i * 2.399 + t * 0.4, rr = R * (1 - ph);
      glowL.fillStyle(th.spark, 0.2 + 0.7 * ph).fillCircle(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.5 + 2.2 * ph);
    }
  };
  const loop = scene.time.addEvent({ delay: 33, loop: true, callback: tick });
  tick();

  scene.time.delayedCall(m.windupMs, () => {
    loop.remove();
    floor.destroy(); glowL.destroy();
    const burst = scene.add.graphics().setDepth(D + 2).setBlendMode(ADD);
    const rings = scene.add.graphics().setDepth(D + 2).setBlendMode(ADD);
    // แสงวาบทั้งวง
    burst.fillStyle(th.glow, 0.7).fillRect(cx - half, cy - half, half * 2, half * 2);
    scene.tweens.add({ targets: burst, alpha: 0, duration: 420, ease: "Cubic.easeOut", onComplete: () => burst.destroy() });
    // คลื่นกระแทก 3 ชั้น (หน่วงกัน)
    const wave = { v: 0 };
    scene.tweens.add({
      targets: wave, v: 1, duration: 650, ease: "Cubic.easeOut",
      onUpdate: () => {
        rings.clear();
        for (let i = 0; i < 3; i++) {
          const p = Phaser.Math.Clamp(wave.v * 1.4 - i * 0.18, 0, 1);
          if (p <= 0) continue;
          rings.lineStyle(6 - i * 1.5, i === 0 ? th.glow : th.main, (1 - p) * 0.95).strokeCircle(cx, cy, p * half * 1.25);
        }
      },
      onComplete: () => rings.destroy(),
    });
    // เศษประกาย/เถ้าพุ่งออกจากศูนย์กลาง
    for (let i = 0; i < 38; i++) {
      const a = Math.random() * Math.PI * 2, d = half * (0.55 + Math.random() * 0.75), big = Math.random() < 0.3;
      const s = scene.add.rectangle(cx, cy, big ? 6 : 3, big ? 6 : 3, Math.random() < 0.5 ? th.spark : th.main).setDepth(D + 3).setBlendMode(ADD).setRotation(Math.random() * 3);
      scene.tweens.add({ targets: s, x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.8 - 10, alpha: 0, rotation: s.rotation + 4, duration: 450 + Math.random() * 450, ease: "Cubic.easeOut", onComplete: () => s.destroy() });
    }
    shake(Math.min(600, m.animMs - m.windupMs + 250));
  });

  // ก่อนร่าย: ออร่าที่ตัวบอส (วงแสงรอบเท้าบวมขึ้น)
  const aura = scene.add.ellipse(bossX, bossY, 40, 16, th.main, 0.5).setDepth(D + 1).setBlendMode(ADD);
  scene.tweens.add({ targets: aura, scaleX: 5, scaleY: 5, alpha: 0, duration: Math.min(900, m.windupMs), ease: "Cubic.easeOut", repeat: Math.floor(m.windupMs / 900), onComplete: () => aura.destroy() });
  scene.time.delayedCall(m.windupMs + 100, () => { if (aura.active) aura.destroy(); });
}

/** สกิลแทงเป็นเส้น (m.len ช่องจากบอสไปทาง dx,dy): ช่องเตือนแดงกะพริบถี่ขึ้น แล้วลำแสงพุ่งตามเส้นตอนเกิดผล */
function playLineFx(scene: Phaser.Scene, m: BossSkillMsg, th: Theme, shake: (ms: number) => void): void {
  const D = 5, t0 = scene.time.now;
  const cells = mobSkillLine(m.x, m.y, m.dx ?? 0, m.dy ?? 1, m.len ?? 1).map((c) => ({ x: c.x * TILE, y: c.y * TILE }));   // ช่องเดียวกับที่ server ตัดสิน
  const sx = (m.x + 0.5) * TILE, sy = (m.y + 0.5) * TILE, last = cells[cells.length - 1], ex = last.x + TILE / 2, ey = last.y + TILE / 2;
  const g = scene.add.graphics().setDepth(D);
  const tick = () => {
    const k = Phaser.Math.Clamp((scene.time.now - t0) / m.windupMs, 0, 1), pulse = 0.5 + 0.5 * Math.sin((scene.time.now - t0) / (140 - 70 * k));
    g.clear();
    for (const c of cells) {
      g.fillStyle(th.dark, 0.34 + 0.12 * k).fillRect(c.x, c.y, TILE, TILE);
      g.fillStyle(0xff2a2a, (0.08 + 0.25 * k) * (0.5 + pulse * 0.5)).fillRect(c.x, c.y, TILE, TILE);
      g.lineStyle(2, 0xff5a3a, 0.9).strokeRect(c.x + 1, c.y + 1, TILE - 2, TILE - 2);
    }
    g.lineStyle(4, th.main, 0.8).beginPath().moveTo(sx, sy).lineTo(sx + (ex - sx) * k, sy + (ey - sy) * k).strokePath();   // แถบทองวิ่งตามเส้น = เวลาที่เหลือ
  };
  const loop = scene.time.addEvent({ delay: 33, loop: true, callback: tick });
  tick();
  scene.time.delayedCall(m.windupMs, () => {
    loop.remove(); g.destroy();
    const b = scene.add.graphics().setDepth(D + 2).setBlendMode(ADD);
    for (const c of cells) b.fillStyle(th.glow, 0.75).fillRect(c.x, c.y, TILE, TILE);
    b.lineStyle(8, th.main, 0.9).beginPath().moveTo(sx, sy).lineTo(ex, ey).strokePath();
    scene.tweens.add({ targets: b, alpha: 0, duration: 450, ease: "Cubic.easeOut", onComplete: () => b.destroy() });
    shake(Math.min(400, m.animMs - m.windupMs + 200));
  });
}

/** วงเตือนสี่เหลี่ยมหลายวง (each/rand/far): กะพริบถี่ขึ้นจนถึงจังหวะ แล้ววาบทีละวง · พื้นที่ตรงกับที่ server ตัดสิน (ระยะแบบสี่เหลี่ยม) */
function playAreasFx(scene: Phaser.Scene, m: BossSkillMsg, th: Theme, shake: (ms: number) => void): void {
  const D = 5, t0 = scene.time.now, areas = m.areas ?? [];
  const g = scene.add.graphics().setDepth(D);
  const tick = () => {
    const k = Phaser.Math.Clamp((scene.time.now - t0) / Math.max(1, m.windupMs), 0, 1), pulse = 0.5 + 0.5 * Math.sin((scene.time.now - t0) / (140 - 70 * k));
    g.clear();
    for (const a of areas) {
      const x = (a.x - a.r) * TILE, y = (a.y - a.r) * TILE, w = (a.r * 2 + 1) * TILE, sh = w * (1 - k);
      g.fillStyle(th.dark, 0.3 + 0.12 * k).fillRect(x, y, w, w);
      g.fillStyle(0xff2a2a, (0.06 + 0.22 * k) * (0.5 + pulse * 0.5)).fillRect(x, y, w, w);
      g.lineStyle(3, 0xff5a3a, 0.9).strokeRect(x, y, w, w);
      g.lineStyle(2, th.glow, 0.5 + 0.4 * pulse).strokeRect(x + (w - sh) / 2, y + (w - sh) / 2, sh, sh);
    }
  };
  const loop = scene.time.addEvent({ delay: 33, loop: true, callback: tick });
  tick();
  scene.time.delayedCall(m.windupMs, () => {
    loop.remove(); g.destroy();
    const b = scene.add.graphics().setDepth(D + 2).setBlendMode(ADD);
    for (const a of areas) {
      const x = (a.x - a.r) * TILE, y = (a.y - a.r) * TILE, w = (a.r * 2 + 1) * TILE;
      b.fillStyle(th.glow, 0.22).fillRect(x, y, w, w);   // วาบจาง ๆ (ภาพจริงจาก bossSkillFxImg ทับ)
      b.lineStyle(5, th.main, 0.9).strokeCircle(x + w / 2, y + w / 2, w * 0.45);
    }
    scene.tweens.add({ targets: b, alpha: 0, duration: 450, ease: "Cubic.easeOut", onComplete: () => b.destroy() });
    shake(Math.min(400, m.animMs - m.windupMs + 200));
  });
}

/** วงเตือนกรวย (ทุบไปทางเป้า): รัศมี (range + 0.5) ช่อง · องศาเปิดตาม server */
function playConeFx(scene: Phaser.Scene, m: BossSkillMsg, th: Theme, shake: (ms: number) => void): void {
  const c = m.cone!, D = 5, t0 = scene.time.now;
  const cx = m.x * TILE + TILE / 2, cy = m.y * TILE + TILE / 2, R = (c.range + 0.5) * TILE;
  const dir = Math.atan2(c.dy || (c.dx ? 0 : 1), c.dx), half = ((c.angle / 2) * Math.PI) / 180;
  const sector = (g: Phaser.GameObjects.Graphics, r: number) => { g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, dir - half, dir + half, false); g.closePath(); };
  const g = scene.add.graphics().setDepth(D);
  const tick = () => {
    const k = Phaser.Math.Clamp((scene.time.now - t0) / Math.max(1, m.windupMs), 0, 1), pulse = 0.5 + 0.5 * Math.sin((scene.time.now - t0) / (140 - 70 * k));
    g.clear();
    g.fillStyle(th.dark, 0.3 + 0.12 * k); sector(g, R); g.fillPath();
    g.fillStyle(0xff2a2a, (0.08 + 0.25 * k) * (0.5 + pulse * 0.5)); sector(g, R * k); g.fillPath();
    g.lineStyle(3, 0xff5a3a, 0.9); sector(g, R); g.strokePath();
  };
  const loop = scene.time.addEvent({ delay: 33, loop: true, callback: tick });
  tick();
  scene.time.delayedCall(m.windupMs, () => {
    loop.remove(); g.destroy();
    const b = scene.add.graphics().setDepth(D + 2).setBlendMode(ADD);
    b.fillStyle(th.glow, 0.25); sector(b, R); b.fillPath();   // วาบจาง ๆ (ภาพพัดทองจาก bossSkillFxImg ทับ)
    scene.tweens.add({ targets: b, alpha: 0, duration: 450, ease: "Cubic.easeOut", onComplete: () => b.destroy() });
    shake(Math.min(400, m.animMs - m.windupMs + 200));
  });
}

/** ระเบิดทันที (ภูตเห็ดตาย): ฟุ้งเป็นวงตามรัศมีจริง ไม่สั่นจอ */
function playBurstFx(scene: Phaser.Scene, m: BossSkillMsg, th: Theme): void {
  const cx = m.x * TILE + TILE / 2, cy = m.y * TILE + TILE / 2, half = (m.radius + 0.5) * TILE;
  const b = scene.add.graphics().setDepth(7).setBlendMode(ADD);
  b.fillStyle(th.main, 0.35).fillRect(cx - half, cy - half, half * 2, half * 2);
  scene.tweens.add({ targets: b, alpha: 0, duration: 500, ease: "Cubic.easeOut", onComplete: () => b.destroy() });
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2, d = half * (0.4 + Math.random() * 0.8);
    const p = scene.add.circle(cx, cy, 2 + Math.random() * 3, Math.random() < 0.5 ? th.main : th.spark, 0.9).setDepth(8).setBlendMode(ADD);
    scene.tweens.add({ targets: p, x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.8 - 8, alpha: 0, duration: 500 + Math.random() * 400, ease: "Cubic.easeOut", onComplete: () => p.destroy() });
  }
}
