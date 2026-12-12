// เอฟเฟกต์ตอนร่ายสกิลสายอาชีพ (โค้ดล้วน ยังไม่มีภาพ) · เล่นเมื่อ server ส่ง cast ของสกิลสาย (mage_arch_* / mage_dark_* / mage_elem_*)
// ดาเมจ/ตัวเลขมาจากข้อความ hit ตามปกติ ที่นี่วาดแค่ภาพ: ลูกเวทพุ่งไปเป้า → ระเบิด/วงเวท · ลำแสง · วงที่พื้น · วงรอบตัว
import Phaser from "phaser";

const TILE = 32;
type V = { c: { x: number; y: number }; lift: number; topY: number };
type Look = { core: number; glow: number; dark?: boolean };
type Spec = { how: "bolt" | "burst" | "beam" | "zone" | "ring" | "impact" | "quake"; r?: number; big?: boolean };

// สีตามสาย/ธาตุ: จอมเวท = ม่วงทอง · มนตร์ดำ = ม่วงเข้ม-เขียวพิษ · ผู้ควบคุมธาตุ = ตามธาตุของท่า
const LOOK: Record<string, Look> = {
  arch: { core: 0xfff0b8, glow: 0xb48cff },
  dark: { core: 0xd58cff, glow: 0x5a1a8c, dark: true },
  fire: { core: 0xffe08a, glow: 0xff5a1a },
  water: { core: 0xc8f2ff, glow: 0x2a8cff },
  wind: { core: 0xe8ffe8, glow: 0x6fe0a0 },
  earth: { core: 0xf0d8a0, glow: 0x9a6a2a },
  light: { core: 0xffffff, glow: 0xffe27a },
  kacha: { core: 0xffe6a0, glow: 0xc8841e },   // นักมวยคชสาร: ทองแดง-ดิน
  tiger: { core: 0xfff0c8, glow: 0xff7a1a },   // พยัคฆ์: ส้มแดง
  chi: { core: 0xe0fff4, glow: 0x2ad8b0 },     // ลมปราณ: เขียวมรกต-ฟ้า
  raja: { core: 0xffd0a0, glow: 0xd8281e },    // ดาบราชสีห์: แดงเลือด-ทอง
  garuda: { core: 0xeaffff, glow: 0x4ad8ff },  // ดาบครุฑ: ฟ้าลม
  hawk: { core: 0xfff4c8, glow: 0x3a8cff },    // พรานเหยี่ยวฟ้า: ฟ้า-ขาว
  bull: { core: 0xffe0a0, glow: 0xff6a1a, dark: true },   // กระทิงคลั่ง: ส้มไฟ-ควัน
  cobra: { core: 0xe0ffc0, glow: 0x3ab04a, dark: true },  // จงอางซ่อน: เขียวพิษ
  naga: { core: 0xd8ffc8, glow: 0x6a2ad8, dark: true },   // ดาบนาคา: ม่วงพิษ-เขียว
};
const ELEM: Record<string, string> = { mage_elem_a1: "fire", mage_elem_a2: "water", mage_elem_a3: "wind", mage_elem_u1: "earth", mage_elem_t1: "water", mage_elem_t2: "light" };

// รูปแบบการวาดต่อท่า (รัศมีเป็นช่อง ตรงกับ radius ในข้อมูลสกิล)
const SPEC: Record<string, Spec> = {
  mage_arch_a1: { how: "bolt" }, mage_arch_a2: { how: "bolt" }, mage_arch_a3: { how: "bolt", big: true },
  mage_arch_u1: { how: "burst", r: 2, big: true }, mage_arch_t1: { how: "bolt" }, mage_arch_t2: { how: "burst", r: 3 },
  mage_dark_a1: { how: "zone", r: 3 }, mage_dark_a2: { how: "burst", r: 3 }, mage_dark_a3: { how: "burst", r: 4, big: true },
  mage_dark_u1: { how: "ring", r: 5, big: true }, mage_dark_t1: { how: "bolt" }, mage_dark_t2: { how: "burst", r: 3 },
  mage_elem_a1: { how: "bolt" }, mage_elem_a2: { how: "burst", r: 3 }, mage_elem_a3: { how: "beam" },
  mage_elem_u1: { how: "burst", r: 5, big: true }, mage_elem_t1: { how: "burst", r: 3 }, mage_elem_t2: { how: "bolt", big: true },
  muay_kacha_a1: { how: "impact" }, muay_kacha_a2: { how: "impact" }, muay_kacha_a3: { how: "impact", r: 2, big: true }, muay_kacha_u1: { how: "quake", r: 3, big: true },
  muay_kacha_t1: { how: "ring", r: 2 }, muay_kacha_t2: { how: "quake", r: 3 },
  muay_tiger_a1: { how: "ring", r: 2 }, muay_tiger_a2: { how: "beam" }, muay_tiger_a3: { how: "ring", r: 3, big: true }, muay_tiger_u1: { how: "ring", r: 4, big: true },
  muay_tiger_t1: { how: "impact" }, muay_tiger_t2: { how: "ring", r: 3 },
  muay_chi_a1: { how: "impact" }, muay_chi_a2: { how: "ring", r: 3 }, muay_chi_a3: { how: "impact" }, muay_chi_u1: { how: "quake", r: 4, big: true },
  muay_chi_t1: { how: "impact" }, muay_chi_t2: { how: "quake", r: 3 },
  twin_raja_a1: { how: "impact" }, twin_raja_a2: { how: "impact" }, twin_raja_a3: { how: "impact", r: 2, big: true }, twin_raja_u1: { how: "quake", r: 3, big: true },
  twin_raja_t1: { how: "ring", r: 2 }, twin_raja_t2: { how: "quake", r: 3 },
  twin_garuda_a1: { how: "ring", r: 2 }, twin_garuda_a2: { how: "burst", r: 3 }, twin_garuda_a3: { how: "zone", r: 3 }, twin_garuda_u1: { how: "ring", r: 4, big: true },
  twin_garuda_t1: { how: "beam" }, twin_garuda_t2: { how: "ring", r: 3 },
  twin_naga_a1: { how: "impact" }, twin_naga_a2: { how: "impact" }, twin_naga_a3: { how: "impact", big: true }, twin_naga_u1: { how: "ring", r: 4, big: true },
  twin_naga_t1: { how: "ring", r: 2 }, twin_naga_t2: { how: "quake", r: 3 },
  gun_hawk_a1: { how: "bolt" }, gun_hawk_a2: { how: "bolt" }, gun_hawk_a3: { how: "bolt", big: true }, gun_hawk_u1: { how: "bolt", big: true },
  gun_hawk_t1: { how: "bolt" }, gun_hawk_t2: { how: "beam" },
  gun_bull_a1: { how: "burst", r: 3 }, gun_bull_a2: { how: "beam" }, gun_bull_a3: { how: "zone", r: 3 }, gun_bull_u1: { how: "burst", r: 5, big: true },
  gun_bull_t1: { how: "bolt" }, gun_bull_t2: { how: "burst", r: 3 },
  gun_cobra_a1: { how: "burst", r: 3 }, gun_cobra_a2: { how: "burst", r: 3 }, gun_cobra_a3: { how: "burst", r: 3 }, gun_cobra_u1: { how: "burst", r: 5, big: true },
  gun_cobra_t1: { how: "bolt" }, gun_cobra_t2: { how: "zone", r: 3 },
};

export const isPathSkill = (id: string): boolean => id in SPEC;

export interface PathCast { src: string; skill: string; dst?: string; at?: { x: number; y: number }; zone?: { x: number; y: number; r: number; ms: number } }

export function playPathFx(scene: Phaser.Scene, view: (id: string) => V | undefined, m: PathCast, reduce = false, shakeScale = 1): void {
  const spec = SPEC[m.skill]; if (!spec) return;
  const s = view(m.src); if (!s) return;
  const look = LOOK[ELEM[m.skill] ?? m.skill.split("_")[1]] ?? LOOK.arch;
  const from = { x: s.c.x, y: s.c.y - s.lift - 14 };
  const d = m.dst ? view(m.dst) : undefined;
  const to = d ? { x: d.c.x, y: d.c.y - d.lift - 10 } : m.at ? { x: (m.at.x + 0.5) * TILE, y: (m.at.y + 0.5) * TILE } : m.zone ? { x: (m.zone.x + 0.5) * TILE, y: (m.zone.y + 0.5) * TILE } : null;
  const depth = (to ? Math.max(s.c.y, to.y) : s.c.y) + 20;
  const add = (g: Phaser.GameObjects.Graphics) => g.setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
  const fade = (g: Phaser.GameObjects.Graphics, ms: number, extra: Phaser.Types.Tweens.TweenBuilderConfig | object = {}) =>
    scene.tweens.add({ targets: g, alpha: 0, duration: ms, ease: "Quad.easeOut", onComplete: () => g.destroy(), ...extra });

  // วงเวทใต้เท้าผู้ร่าย (ทุกท่า): บอกว่ากำลังร่าย
  const cast = add(scene.add.graphics({ x: s.c.x, y: s.c.y - 2 })).setScale(1, 0.5);
  cast.lineStyle(2, look.glow, 0.9).strokeCircle(0, 0, 16).lineStyle(1, look.core, 0.9).strokeCircle(0, 0, 11);
  scene.tweens.add({ targets: cast, scale: { from: 0.4, to: 1.1 }, alpha: { from: 1, to: 0 }, duration: 320, ease: "Cubic.easeOut", onComplete: () => cast.destroy() });
  if (reduce) return;

  const ring = (x: number, y: number, r: number, ms: number, thick = 3) => {
    const g = add(scene.add.graphics({ x, y })).setScale(1, 0.62);
    g.lineStyle(thick + 3, look.glow, 0.45).strokeCircle(0, 0, r).lineStyle(thick, look.core, 0.95).strokeCircle(0, 0, r);
    g.fillStyle(look.glow, look.dark ? 0.28 : 0.16).fillCircle(0, 0, r);
    scene.tweens.add({ targets: g, scale: { from: 0.15, to: 1 }, alpha: { from: 1, to: 0 }, duration: ms, ease: "Cubic.easeOut", onComplete: () => g.destroy() });
  };
  const sparks = (x: number, y: number, n: number, spread: number) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, dist = spread * (0.5 + Math.random() * 0.7);
      const g = add(scene.add.graphics({ x, y })); g.fillStyle(i % 2 ? look.core : look.glow, 1).fillCircle(0, 0, 2 + Math.random() * 2);
      scene.tweens.add({ targets: g, x: x + Math.cos(a) * dist, y: y + Math.sin(a) * dist * 0.7, alpha: 0, duration: 320 + Math.random() * 220, ease: "Quad.easeOut", onComplete: () => g.destroy() });
    }
  };
  const orb = (r: number) => {
    const g = add(scene.add.graphics({ x: from.x, y: from.y }));
    g.fillStyle(look.glow, 0.5).fillCircle(0, 0, r * 1.9).fillStyle(look.core, 1).fillCircle(0, 0, r);
    return g;
  };
  const shake = (ms: number, k: number) => { if (spec.big && shakeScale > 0) scene.cameras.main.shake(ms, k * shakeScale); };

  if (spec.how === "ring") {   // รอบตัว (ไม้ตายมนตร์ดำ): คลื่นพุ่งออกจากตัวผู้ร่ายหลายชั้น
    const r = (spec.r ?? 4) * TILE;
    ring(s.c.x, s.c.y - 4, r, 520, 5); scene.time.delayedCall(120, () => ring(s.c.x, s.c.y - 4, r * 0.7, 460, 3));
    sparks(s.c.x, s.c.y - 10, 18, r * 0.8); shake(220, 0.004);
    return;
  }
  if (!to) return;
  if (spec.how === "beam") {   // ลำแสงตรง (ผู้ควบคุมธาตุสายลม): ยาวเกินเป้าเล็กน้อย
    const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1, ext = Math.min(len + TILE * 3, TILE * 8);
    const ex = from.x + (dx / len) * ext, ey = from.y + (dy / len) * ext;
    const g = add(scene.add.graphics());
    g.lineStyle(14, look.glow, 0.35).lineBetween(from.x, from.y, ex, ey).lineStyle(6, look.core, 0.95).lineBetween(from.x, from.y, ex, ey);
    fade(g, 360, { scaleY: 0.2 });
    sparks(to.x, to.y, 10, 22);
    return;
  }
  if (spec.how === "zone") {   // วงที่พื้นค้างอยู่ตลอดเวลาของวง (มนตร์ดำ ท่า 1)
    const ms = m.zone?.ms ?? 3000, r = (m.zone?.r || spec.r || 3) * TILE;
    const g = add(scene.add.graphics({ x: to.x, y: to.y + 6 })).setScale(1, 0.62);
    g.fillStyle(look.glow, 0.22).fillCircle(0, 0, r).lineStyle(3, look.core, 0.8).strokeCircle(0, 0, r).lineStyle(1.5, look.glow, 0.9).strokeCircle(0, 0, r * 0.62);
    scene.tweens.add({ targets: g, alpha: { from: 0.55, to: 1 }, yoyo: true, repeat: Math.max(1, Math.floor(ms / 500)), duration: 250, onComplete: () => fade(g, 300) });
    ring(to.x, to.y + 6, r, 400, 3);
    return;
  }
  if (spec.how === "impact" || spec.how === "quake") {   // ท่ามวย: ไม่มีลูกเวท · แรงกระแทกที่เป้า (impact = จุดเดียว · quake = วงสะเทือน)
    const big = !!spec.big, r = (spec.r ?? 1) * TILE;
    if (spec.how === "quake") { ring(to.x, to.y + 8, r, 460, 4); scene.time.delayedCall(80, () => ring(to.x, to.y + 8, r * 0.6, 380, 2)); sparks(to.x, to.y, big ? 22 : 14, r * 0.7); }
    else {
      const g = add(scene.add.graphics({ x: to.x, y: to.y }));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; g.lineStyle(3, i % 2 ? look.core : look.glow, 0.95).lineBetween(Math.cos(a) * 6, Math.sin(a) * 6, Math.cos(a) * (big ? 30 : 22), Math.sin(a) * (big ? 30 : 22)); }
      g.fillStyle(look.core, 0.9).fillCircle(0, 0, big ? 10 : 7);
      scene.tweens.add({ targets: g, scale: { from: 0.4, to: 1.3 }, alpha: 0, duration: 260, ease: "Cubic.easeOut", onComplete: () => g.destroy() });
      ring(to.x, to.y + 6, TILE * (big ? 1.6 : 1), 300, 3); sparks(to.x, to.y, big ? 14 : 8, 24);
    }
    shake(big ? 240 : 140, big ? 0.005 : 0.003);
    return;
  }
  // bolt / burst: ลูกเวทพุ่งไปเป้า แล้วระเบิด (burst = วงกว้างตามรัศมี)
  const o = orb(spec.big ? 8 : 6), dist = Math.hypot(to.x - from.x, to.y - from.y), ms = Math.max(120, Math.min(360, dist * 1.4));
  scene.tweens.add({
    targets: o, x: to.x, y: to.y, duration: ms, ease: "Quad.easeIn",
    onUpdate: () => { const t = add(scene.add.graphics({ x: o.x, y: o.y })); t.fillStyle(look.glow, 0.5).fillCircle(0, 0, spec.big ? 6 : 4); fade(t, 220, { scale: 0.2 }); },
    onComplete: () => {
      o.destroy();
      if (spec.how === "burst") { const r = (spec.r ?? 3) * TILE; ring(to.x, to.y + 8, r, 480, 4); scene.time.delayedCall(90, () => ring(to.x, to.y + 8, r * 0.6, 380, 2)); sparks(to.x, to.y, spec.big ? 22 : 14, r * 0.7); shake(200, 0.004); }
      else { ring(to.x, to.y + 6, TILE * (spec.big ? 1.3 : 0.9), 300, 3); sparks(to.x, to.y, spec.big ? 16 : 9, 24); shake(160, 0.003); }
    },
  });
}
