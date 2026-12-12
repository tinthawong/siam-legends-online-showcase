// เอฟเฟกต์สกิลบอสปู่ร้อยพระ (12 ท่า 3 เฟส · แพ็ก art/dungeon/puroi/pack) — ภาพ = sprites/fx/puroi/<ชื่อ>.webp (ขนาดเต็มของแพ็ก ย่อตอนแสดง)
// วงเตือน/จังหวะ/ใครโดน มาจากแผนของ server (shared/bossSkills.ts planPuroiCast) · ท่าบอส = แถวใน sheet puroi_boss (spec.anim)
// การวาง (สเปกข้อ 4): เอฟเฟกต์พื้นอยู่ใต้ตัวละคร (depth 5.6) บีบแนวตั้งตามระนาบ (PY) · ภาพเรืองแสงผสม ADD · ของลอยมีเงาวงรีบนพื้น ตัวของสูงจากเงา พระที่ปาวิ่งโค้ง
import Phaser from "phaser";
import { BOSS_SKILL, PUROI_AMULET_COLORS, type BossShape, type BossShapePlan } from "../../../shared/bossSkills";
import { TAU, hsl, rnd, type BossFxEngine } from "./engine";
import { q } from "./quality";
import type { SkillEnv } from "./skills";

const FX_NAMES = [
  ...PUROI_AMULET_COLORS.map((c) => `amulet_${c}`), "heal_aura",
  "holywater_0", "holywater_1", "holywater_2", "holywater_3", "jump_crater", "rage_aura", "rage_ring", "staff_slash", "takrut", "warn_circle", "yantra_circle",
];
const KEY = (n: string) => `prfx_${n}`;
/** สีพระ (hue) ใช้กับวงเตือน/ประกาย */
const HUE: Record<string, number> = { red: 2, orange: 28, yellow: 50, green: 130, cyan: 185, blue: 215, purple: 280, pink: 320 };
const TELE_RED: [number, number, number] = [2, 92, 55];
const TELE_GOLD: [number, number, number] = [42, 100, 55];
const TELE_BLUE: [number, number, number] = [205, 90, 58];
const TELE_PURPLE: [number, number, number] = [282, 85, 60];
const GROUND_DEPTH = 5.6;
/** ภาพที่ยังค้าง (วงยันต์ 6 วิ / ออร่าคลั่ง) ล้างตอนบอสตาย/ออกจากห้อง */
const live = new Set<Phaser.GameObjects.GameObject>();

/** โหลดภาพเอฟเฟกต์ปู่ร้อยพระ (เรียกตอนเข้าลานบอส / ร่ายครั้งแรก · ยังโหลดไม่เสร็จ = ข้ามภาพนั้น วงเตือนยังขึ้น) */
export function ensurePuroiFx(scene: Phaser.Scene) {
  const L = scene.load;
  let need = false;
  for (const n of FX_NAMES) if (!scene.textures.exists(KEY(n))) { L.image(KEY(n), `sprites/fx/puroi/${n}.webp`); need = true; }
  if (need && !L.isLoading()) L.start();
}
export function clearPuroiFx() { for (const o of live) o.destroy(); live.clear(); }

interface ImgOpt { ground?: boolean; py?: number; add?: boolean; rot?: number; s0?: number; s1?: number; alpha?: number; keep?: boolean; depth?: number }
/** ภาพ FX กว้าง w px อยู่ dur วินาที · ground = แปะพื้น (บีบแนวตั้ง py ใต้ตัวละคร) */
function img(E: BossFxEngine, n: string, x: number, y: number, w: number, dur: number, o: ImgOpt = {}): Phaser.GameObjects.Image | null {
  const scene = E.scene, key = KEY(n);
  if (!scene.textures.exists(key)) return null;
  const im = scene.add.image(x, y, key);
  const base = w / Math.max(1, im.width), sy = o.ground ? (o.py ?? 0.62) * (im.width / Math.max(1, im.height)) : 1, s0 = o.s0 ?? 1, s1 = o.s1 ?? s0, al = o.alpha ?? 1;
  im.setScale(base * s0, base * s0 * sy).setRotation(o.rot ?? 0).setAlpha(0)
    .setDepth(o.depth ?? (o.ground ? GROUND_DEPTH : y + 40)).setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
  const ms = dur * 1000;
  live.add(im); im.once(Phaser.GameObjects.Events.DESTROY, () => live.delete(im));
  scene.tweens.add({ targets: im, alpha: al, duration: Math.min(160, ms * 0.15) });
  if (s1 !== s0) scene.tweens.add({ targets: im, scaleX: base * s1, scaleY: base * s1 * sy, duration: ms, ease: "Cubic.Out" });
  if (!o.keep) scene.tweens.add({ targets: im, alpha: 0, delay: ms * 0.7, duration: ms * 0.3, onComplete: () => im.destroy() });
  return im;
}

const sec = (ms: number) => ms / 1000;
const hitSec = (p: BossShapePlan | undefined, j = 0) => sec(p?.hits[j]?.at ?? 0);
const shapeOf = <K extends BossShape["k"]>(p: BossShapePlan, k: K) => p.shape as Extract<BossShape, { k: K }>;
const scrAng = (a: number, py: number) => Math.atan2(Math.sin(a) * py, Math.cos(a));
const pose = (S: SkillEnv, anim: string) => S.actor?.setAttackAnim?.(anim);
function sparks(E: BossFxEngine, x: number, y: number, n: number, h: number, sp = 260) {
  for (let i = 0; i < q(n, Math.ceil(n / 3)); i++) { const a = rnd(0, TAU), v = rnd(sp * 0.25, sp); E.P({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 60, g: 380, life: rnd(0.35, 0.8), s: rnd(2, 4), h: h + rnd(-12, 12), sa: 100, l: rnd(62, 82) }); }
}
/** ตอนร่าย (สเปกข้อ 5): วงยันต์เล็กใต้เท้า + บอสเรืองสีประจำท่า + ประกายลอยเข้าตัว · ตอนปล่อยประกายระเบิดออก */
function charge(S: SkillEnv, h: number, hue: number) {
  const { E, G, chest } = S, dur = Math.max(0.3, h);
  img(E, "yantra_circle", G.x, G.y, 150, dur + 0.2, { ground: true, add: true, s0: 0.6, s1: 1, alpha: 0.85 });
  E.fx("overAdd", dur, (g, o) => { const p = Math.min(1, o.t / dur); g.fillStyle(hsl(hue, 95, 62), 0.18 + 0.22 * p).fillEllipse(chest.x, chest.y, 150, 190); });
  for (let i = 0; i < q(14, 5); i++) S.at(Math.max(0, h - dur) + (dur * i) / 14, () => { const a = rnd(0, TAU), r = rnd(90, 150); E.P({ x: chest.x + Math.cos(a) * r, y: chest.y + Math.sin(a) * r * 0.7, vx: -Math.cos(a) * r * 2.2, vy: -Math.sin(a) * r * 1.5, life: 0.42, s: rnd(2, 4), h: hue + rnd(-10, 10), sa: 100, l: 75 }); });
  S.at(h, () => sparks(E, chest.x, chest.y, 26, hue, 340));
}
/** ของลอยจาก (x0,y0) ไป (x1,y1) โค้งสูง arc px · เงาวงรีบนพื้นวิ่งตาม · หางประกาย */
function flyer(E: BossFxEngine, n: string, x0: number, y0: number, x1: number, y1: number, dur: number, w: number, arc: number, hue: number, rot = false) {
  const scene = E.scene, key = KEY(n);
  const im = scene.textures.exists(key) ? scene.add.image(x0, y0, key).setScale(w / Math.max(1, scene.textures.get(key).getSourceImage().width)).setDepth(95000) : null;
  if (im) { live.add(im); im.once(Phaser.GameObjects.Events.DESTROY, () => live.delete(im)); }
  E.fx("under", dur, (g, o) => {
    const p = Math.min(1, o.t / dur), x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p, h = Math.sin(p * Math.PI) * arc + 40 * (1 - p);
    g.fillStyle(0x000000, 0.32).fillEllipse(x, y, w * 0.9, w * 0.32);
    if (im) { im.setPosition(x, y - h); if (rot) im.setRotation(o.t * 14); }
    if (Math.random() < 0.7) E.P({ x, y: y - h, vx: rnd(-30, 30), vy: rnd(-30, 10), life: 0.35, s: rnd(2, 3.5), h: hue + rnd(-8, 8), sa: 100, l: 72 });
  }, undefined);
  E.later(dur, () => im?.destroy());
}

type Skill = (S: SkillEnv) => void;
export const PUROI_SKILLS: Record<string, Skill> = {
  /** ฟาดไม้เท้า: กรวยหน้า 90° · แสงฟาดไม้เท้า */
  pr_strike(S) {
    const { E } = S, sh = S.plan.shapes[0], s = shapeOf(sh, "s"), h = hitSec(sh), PY = s.py ?? 0.62;
    pose(S, "strike"); S.atk(h); S.tele(0, TELE_GOLD);
    S.at(h, () => {
      const cx = s.x + Math.cos(s.a) * s.r * 0.55, cy = s.y + Math.sin(s.a) * s.r * 0.55 * PY;
      img(E, "staff_slash", cx, cy - 40, s.r * 2, 0.45, { add: true, rot: scrAng(s.a, PY), s0: 0.85, s1: 1.1 });
      E.shake(9); E.flash(0.18, 0xffe6a0); sparks(E, cx, cy, 24, 42, 320);
    });
  },
  /** ตะกรุดพุ่ง: เส้นแดง → ตะกรุดพุ่งทะลุตามเส้น */
  pr_takrut(S) {
    const { E } = S, sh = S.plan.shapes[0], r = shapeOf(sh, "r"), h = hitSec(sh), PY = r.py ?? 0.62;
    pose(S, "takrut"); S.atk(h); S.tele(0, TELE_RED); charge(S, h, 0);
    const dx = Math.cos(r.ang), dy = Math.sin(r.ang) * PY, x0 = r.x - dx * r.len / 2, y0 = r.y - dy * r.len / 2, x1 = r.x + dx * r.len / 2, y1 = r.y + dy * r.len / 2;
    S.at(Math.max(0, h - 0.22), () => {
      const im = img(E, "takrut", x0, y0 - 50, 150, 0.5, { rot: scrAng(r.ang, PY), add: false, depth: 95000 });
      if (im) E.scene.tweens.add({ targets: im, x: x1, y: y1 - 50, duration: 420, ease: "Quad.In" });
      E.fx("underAdd", 0.5, (g, o) => { const p = Math.min(1, o.t / 0.42); g.lineStyle(18 * (1 - p * 0.5), 0xff5040, 0.5 * (1 - p)).lineBetween(x0, y0, x0 + (x1 - x0) * p, y0 + (y1 - y0) * p); });
    });
    S.at(h, () => { E.shake(6); for (let i = 0; i < 6; i++) sparks(E, x0 + (x1 - x0) * (i / 5), y0 + (y1 - y0) * (i / 5), 6, 4, 200); });
  },
  /** ปาพระเครื่อง: 8 แนวรอบตัว พระแต่ละสีวิ่งโค้งตามแนว (นรกมี 2 รอบ) */
  pr_throw(S) {
    const { E } = S, n = S.plan.shapes.length, h0 = hitSec(S.plan.shapes[0]);
    pose(S, "throw"); S.atk(h0, { hold: Math.max(0, hitSec(S.plan.shapes[n - 1]) - h0) }); charge(S, h0, 45);
    S.plan.shapes.forEach((sh, i) => {
      const r = shapeOf(sh, "r"), PY = r.py ?? 0.62, h = hitSec(sh), col = sh.col ?? "red", hue = HUE[col] ?? 45;
      S.tele(i, [hue, 90, 58]);
      const dx = Math.cos(r.ang), dy = Math.sin(r.ang) * PY, x0 = r.x - dx * r.len / 2, y0 = r.y - dy * r.len / 2, x1 = r.x + dx * r.len / 2, y1 = r.y + dy * r.len / 2;
      S.at(Math.max(0, h - 0.4), () => flyer(E, `amulet_${col}`, x0, y0, x1, y1, 0.4, 30, 70, hue, true));
      S.at(h, () => sparks(E, x1, y1, 10, hue, 220));
    });
    S.at(h0, () => E.shake(5));
  },
  /** สาดน้ำมนต์: กรวยฟ้า 120° · ภาพน้ำมนต์ 4 เฟรม */
  pr_water(S) {
    const { E } = S, sh = S.plan.shapes[0], s = shapeOf(sh, "s"), h = hitSec(sh), PY = s.py ?? 0.62;
    pose(S, "water"); S.atk(h); S.tele(0, TELE_BLUE); charge(S, h, 205);
    const cx = s.x + Math.cos(s.a) * s.r * 0.5, cy = s.y + Math.sin(s.a) * s.r * 0.5 * PY;
    for (let f = 0; f < 4; f++) S.at(h - 0.12 + f * 0.09, () => img(E, `holywater_${f}`, cx, cy - 30, s.r * 1.5, 0.22, { rot: scrAng(s.a, PY) }));
    S.at(h, () => { for (let i = 0; i < q(30, 10); i++) { const a = s.a + rnd(-s.w / 2, s.w / 2), d = rnd(20, s.r); E.P({ x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d * PY - 20, vx: Math.cos(a) * 60, vy: rnd(-90, -20), g: 300, life: rnd(0.4, 0.8), s: rnd(2, 4), h: 200, sa: 90, l: 75 }); } });
  },
  /** ปักไม้เท้าวงยันต์: วงม่วงขยายออก → วงยันต์ค้างบนพื้นตามเวลาในแผน (ดาเมจทุกวิ) */
  pr_plant(S) {
    const { E } = S, sh = S.plan.shapes[0], c = shapeOf(sh, "c"), act = S.plan.extra.acts?.find((a) => a.k === "zone"), h = sec(act?.at ?? S.plan.extra.w ?? 800);
    pose(S, "plant"); S.atk(h); S.tele(0, TELE_PURPLE); charge(S, h, 280);
    S.at(h, () => {
      const dur = sec(act?.ms ?? 6000), im = img(E, "yantra_circle", c.x, c.y, c.r * 2, dur, { ground: true, py: c.py, add: true, s0: 0.3, s1: 1 });
      if (im) E.scene.tweens.add({ targets: im, angle: 25, duration: dur * 1000 });
      E.shake(10); E.flash(0.2, 0xd0a0ff); sparks(E, c.x, c.y, 30, 280, 300);
    });
  },
  /** กระโดดทุบ: วงแดงที่เป้า → บอสกระโดดลง (server ย้ายตัว) → พื้นแตก */
  pr_jump(S) {
    const { E } = S, sh = S.plan.shapes[0], c = shapeOf(sh, "c"), h = hitSec(sh);
    pose(S, "jump"); S.atk(h); S.tele(0, TELE_RED);
    img(E, "warn_circle", c.x, c.y, c.r * 2, h + 0.1, { ground: true, py: c.py, add: true, alpha: 0.75 });
    S.at(h, () => {
      img(E, "jump_crater", c.x, c.y, c.r * 2.4, 1.3, { ground: true, py: c.py });
      E.impact(c.x, c.y, c.r, { h: () => rnd(270, 300), fl: 0xc890ff, ring: [[285, 90, 72], [270, 90, 55]] }, { sh: 20 });
      E.flash(0.4, 0xe0c0ff); E.hitstop(0.06); E.dust(c.x, c.y, q(28, 10), c.r);
    });
  },
  /** เป่ามนต์: กรวยม่วงแคบ ลมม่วงพัดออก (ภาพด้วยโค้ด · แพ็กยังไม่มีภาพ) */
  pr_blow(S) {
    const { E } = S, sh = S.plan.shapes[0], s = shapeOf(sh, "s"), h = hitSec(sh), PY = s.py ?? 0.62;
    pose(S, "blow"); S.atk(h); S.tele(0, TELE_PURPLE); charge(S, h, 285);
    S.at(h, () => {
      E.fx("overAdd", 0.6, (g, o) => {
        const p = Math.min(1, o.t / 0.5);
        for (let k = 0; k < 5; k++) { const a = s.a + (k - 2) * (s.w / 5), d0 = s.r * (0.15 + 0.85 * p) * (0.75 + 0.06 * k);
          g.lineStyle(14 - k, hsl(285, 90, 70), 0.45 * (1 - p)).lineBetween(s.x + Math.cos(a) * d0 * 0.4, s.y + Math.sin(a) * d0 * 0.4 * PY - 30, s.x + Math.cos(a) * d0, s.y + Math.sin(a) * d0 * PY - 30); }
      });
      for (let i = 0; i < q(26, 9); i++) { const a = s.a + rnd(-s.w / 2, s.w / 2), v = rnd(250, 520); E.P({ x: s.x, y: s.y - 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v * PY, drag: 1.6, life: rnd(0.4, 0.8), s: rnd(3, 6), h: rnd(270, 300), sa: 90, l: 70 }); }
      E.shake(7);
    });
  },
  /** พระคุ้มกาย: บอสเรืองทอง แล้วพระ 6 องค์โผล่รอบตัว (มอนตีแตกได้ · ภาพมอนจาก server) */
  pr_shield(S) {
    const { E, G, chest } = S, h = sec(S.plan.extra.w ?? 600);
    pose(S, "shield"); S.atk(h); charge(S, h, 48);
    S.at(h, () => { E.ring(G.x, G.y, 110, 0.7, (p) => [hsl(48, 100, 70), Math.max(0, 1 - p) * 0.9], 8); E.coreFlash(chest.x, chest.y, 120, 0.35, 0xfff0b0); });
  },
  /** เรียกผีพราย: ควันม่วงที่พื้น 1 วิ แล้วผีโผล่ (มอนจาก server) */
  pr_summon(S) {
    const { E } = S, h = sec(S.plan.extra.w ?? 1000);
    pose(S, "summon"); S.atk(h); charge(S, h, 275);
    S.plan.shapes.forEach((sh, i) => {
      const c = shapeOf(sh, "c");
      S.tele(i, TELE_PURPLE, h);
      S.at(Math.max(0, h - 0.9), () => greySmoke(E, c.x, c.y, 0.9));   // ควันเทาที่พื้นตอนเกิด 0.9 วิ (แพ็ก 3: ภาพควันผีเดิมเอาออก)
    });
  },
  /** ร่ายคาถาฮีล 3 วิ (ขัดได้ · แถบร่าย/เกจจาก engine) · วงฮีลใต้บอส */
  pr_heal(S) {
    const { E, G, chest } = S, h = sec(S.plan.extra.w ?? 3000);
    pose(S, "heal"); S.atk(h);
    img(E, "heal_aura", G.x, G.y, 260, h + 0.3, { ground: true, add: true, s0: 0.7, s1: 1.05, alpha: 0.9 });
    E.fx("overAdd", h, (g, o) => { const pul = 0.5 + 0.5 * Math.sin(o.t * 6); g.fillStyle(hsl(130, 90, 60), 0.12 + 0.12 * pul).fillEllipse(chest.x, chest.y, 170, 210); });
    S.at(h, () => { for (let i = 0; i < q(30, 10); i++) E.P({ x: chest.x + rnd(-60, 60), y: chest.y + rnd(-40, 60), vx: rnd(-20, 20), vy: rnd(-160, -60), life: rnd(0.6, 1.1), s: rnd(3, 5), h: 130, sa: 90, l: 70 }); });
  },
  /** หัวเราะเย้ยหยัน: อมตะ 2 วิ (บอสเรืองขาว) แล้วออร่าคลั่งค้างรอบตัวจนบอสตาย */
  pr_laugh(S) {
    const { E, chest } = S, inv = S.plan.extra.acts?.find((a) => a.k === "invuln"), ms = inv?.ms ?? 2000;
    pose(S, "laugh"); S.atk(sec(S.plan.extra.w ?? 900));
    E.flash(0.35, 0xff6060); E.shake(12);
    E.fx("overAdd", sec(ms), (g, o) => { const pul = 0.5 + 0.5 * Math.sin(o.t * 12); g.lineStyle(6, 0xffffff, 0.35 + 0.35 * pul).strokeEllipse(chest.x, chest.y + 10, 190, 240); });
    S.at(sec(ms), () => puroiRageAura(E, S.actor, S.msg.boss));
  },
  /** สร้อยพระคลั่ง: พระบนอกเรืองแสง → คลื่นวงแหวน 3 ชั้นขยายออก (แต่ละชั้นมีช่องว่าง) */
  pr_rage(S) {
    const { E } = S, n = S.plan.shapes.length, h0 = hitSec(S.plan.shapes[0]);
    pose(S, "rage"); S.atk(h0, { hold: Math.max(0, hitSec(S.plan.shapes[n - 1]) - h0) }); charge(S, h0, 0);
    S.plan.shapes.forEach((sh, i) => {
      const g0 = shapeOf(sh, "g"), h = hitSec(sh);
      S.tele(i, TELE_RED);
      S.at(h, () => { img(E, "rage_ring", g0.x, g0.y, g0.r1 * 2, 0.55, { ground: true, py: g0.py, add: true, s0: Math.max(0.2, g0.r0 / g0.r1), s1: 1 }); E.shake(12); E.flash(0.18, 0xff8060); });
    });
  },
};

/** ออร่าคลั่ง (เฟส 3) ค้างตามตัวบอส · เรียกจากท่าหัวเราะ และจาก boss_form (คนที่เข้าห้องทีหลัง) · ซ้ำไม่ได้ · ล้างตอนบอสตาย (clearPuroiFx) */
export function puroiRageAura(E: BossFxEngine, a: import("./types").BossActor | null, bossId: string) {
  if (!a || [...live].some((o) => o.getData?.("rage") === bossId)) return;
  ensurePuroiFx(E.scene);
  const im = img(E, "rage_aura", a.x, a.y + 10, 240, 9999, { ground: true, add: true, keep: true, alpha: 0.85 });
  if (!im) { E.scene.time.delayedCall(800, () => puroiRageAura(E, a, bossId)); return; }   // ภาพยังโหลดไม่เสร็จ: ลองใหม่
  im.setData("rage", bossId);
  const scene = E.scene, upd = () => { if (!im.active) { scene.events.off("update", upd); return; } im.setPosition(a.x, a.y + 10); };
  scene.events.on("update", upd);
  scene.tweens.add({ targets: im, alpha: 0.55, duration: 700, yoyo: true, repeat: -1 });
}

/** ควันเทาลอยจากพื้น (ผีเปรตเกิด/ตาย) */
function greySmoke(E: BossFxEngine, x: number, y: number, dur: number) {
  for (let i = 0; i < q(22, 8); i++) E.P({ x: x + rnd(-34, 34), y: y + rnd(-10, 10), vx: rnd(-20, 20), vy: rnd(-70, -25), drag: 0.8, life: rnd(dur * 0.6, dur * 1.2), s: rnd(8, 16), ds: 10, h: 220, sa: 6, l: rnd(55, 72), add: false });
}
/** ผีเปรตตาย: พระหลากสีกระเด็น + ควันเทา (แพ็ก dungeon_puroi 3) */
export function puroiPretaDeath(E: BossFxEngine, x: number, y: number) {
  greySmoke(E, x, y, 0.9);
  for (let i = 0; i < q(12, 5); i++) { const col = PUROI_AMULET_COLORS[i % PUROI_AMULET_COLORS.length], a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), v = rnd(140, 280);
    E.P({ x, y: y - 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 520, life: rnd(0.6, 1.0), s: rnd(3, 5), type: "s", rot: rnd(0, TAU), vr: rnd(-8, 8), h: HUE[col] ?? 45, sa: 95, l: 62 }); }
}

/** สกิลของปู่ร้อยพระไหม (ใช้โหลดภาพ) */
export const isPuroiSkill = (id: string): boolean => id.startsWith("pr_") && !!BOSS_SKILL[id];
