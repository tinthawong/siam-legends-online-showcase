// เอฟเฟกต์สกิลบอสพญาชาละวัน (15 ท่า 3 เฟส · แพ็ก art/dungeon/chalawan/pack) — ภาพ = sprites/fx/chalawan/<ชื่อ>.webp (ตัดพื้นแล้ว ย่อตอนแสดง)
// วงเตือน/จังหวะ/ใครโดน มาจากแผนของ server (shared/bossSkills.ts planChalawanCast) · ท่าบอส = แถวใน sheet chalawan_boss (spec.anim)
// การวาง (สเปกแพ็ก เหมือนปู่ร้อยพระ): เอฟเฟกต์พื้นอยู่ใต้ตัวละครระดับเท้า บีบแบน · ไม่มีเงาวงรีใต้บอส/ลูกจระเข้ · จอสั่น ประกาย ตัวเลขดาเมจเด้ง (engine)
// ระหว่างร่าย: ประกายสีประจำท่าดูดเข้าตัวบอส + วงเรืองที่เท้า · ตอนโดน: วงกระแทกบีบแบน แสงวาบ ประกายขาว · particle จุดกลมเรืองแสง (engine จำกัดจำนวนเอง)
import Phaser from "phaser";
import { BOSS_SKILL, type BossShape, type BossShapePlan } from "../../../shared/bossSkills";
import { TAU, hsl, rnd, type BossFxEngine } from "./engine";
import { q } from "./quality";
import type { SkillEnv } from "./skills";

const FX_NAMES = ["beam", "bite", "bring", "crater", "dbite", "dome", "pool", "rage", "roarw", "shard", "spit", "sumc", "sweep", "trail", "vort", "warn2", "water_0", "water_1", "water_2", "water_3"];
const KEY = (n: string) => `chfx_${n}`;
const TELE_RED: [number, number, number] = [2, 92, 55];
const TELE_GREEN: [number, number, number] = [140, 80, 48];
const TELE_GOLD: [number, number, number] = [44, 100, 55];
const TELE_CYAN: [number, number, number] = [188, 90, 55];
const GROUND_DEPTH = 5.6;
const live = new Set<Phaser.GameObjects.GameObject>();

/** โหลดภาพเอฟเฟกต์ชาละวัน (เรียกตอนเข้าลาน / ร่ายครั้งแรก · ยังโหลดไม่เสร็จ = ข้ามภาพนั้น วงเตือนยังขึ้น) */
export function ensureChalawanFx(scene: Phaser.Scene) {
  const L = scene.load;
  let need = false;
  for (const n of FX_NAMES) if (!scene.textures.exists(KEY(n))) { L.image(KEY(n), `sprites/fx/chalawan/${n}.webp`); need = true; }
  if (need && !L.isLoading()) L.start();
}
export function clearChalawanFx() { for (const o of live) o.destroy(); live.clear(); }

interface ImgOpt { ground?: boolean; py?: number; add?: boolean; rot?: number; s0?: number; s1?: number; alpha?: number; keep?: boolean; depth?: number; flipX?: boolean; sy?: number }
function img(E: BossFxEngine, n: string, x: number, y: number, w: number, dur: number, o: ImgOpt = {}): Phaser.GameObjects.Image | null {
  const scene = E.scene, key = KEY(n);
  if (!scene.textures.exists(key)) return null;
  const im = scene.add.image(x, y, key);
  const base = w / Math.max(1, im.width), sy = o.sy ?? (o.ground ? (o.py ?? 0.62) * (im.width / Math.max(1, im.height)) : 1), s0 = o.s0 ?? 1, s1 = o.s1 ?? s0, al = o.alpha ?? 1;
  im.setScale(base * s0, base * s0 * sy).setRotation(o.rot ?? 0).setAlpha(0).setFlipX(!!o.flipX)
    .setDepth(o.depth ?? (o.ground ? GROUND_DEPTH : y + 40)).setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
  const ms = dur * 1000;
  live.add(im); im.once(Phaser.GameObjects.Events.DESTROY, () => live.delete(im));
  scene.tweens.add({ targets: im, alpha: al, duration: Math.min(140, ms * 0.15) });
  if (s1 !== s0) scene.tweens.add({ targets: im, scaleX: base * s1, scaleY: base * s1 * sy, duration: ms, ease: "Cubic.Out" });
  if (!o.keep) scene.tweens.add({ targets: im, alpha: 0, delay: ms * 0.7, duration: ms * 0.3, onComplete: () => im.destroy() });
  return im;
}
const sec = (ms: number) => ms / 1000;
const hitSec = (p: BossShapePlan | undefined, j = 0) => sec(p?.hits[j]?.at ?? 0);
const shapeOf = <K extends BossShape["k"]>(p: BossShapePlan, k: K) => p.shape as Extract<BossShape, { k: K }>;
const scrAng = (a: number, py: number) => Math.atan2(Math.sin(a) * py, Math.cos(a));
const pose = (S: SkillEnv, anim: string) => S.actor?.setAttackAnim?.(anim);
function sparks(E: BossFxEngine, x: number, y: number, n: number, h: number, sp = 260, l = 78) {
  for (let i = 0; i < q(n, Math.ceil(n / 3)); i++) { const a = rnd(0, TAU), v = rnd(sp * 0.25, sp); E.P({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 60, g: 380, life: rnd(0.35, 0.8), s: rnd(2, 4), h: h + rnd(-12, 12), sa: 100, l: rnd(l - 10, l + 8) }); }
}
/** ละอองน้ำกระเด็น (มีแรงโน้มถ่วง) */
function spray(E: BossFxEngine, x: number, y: number, n: number, sp = 220, h = 195) {
  for (let i = 0; i < q(n, Math.ceil(n / 3)); i++) { const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), v = rnd(sp * 0.3, sp); E.P({ x: x + rnd(-14, 14), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 520, life: rnd(0.4, 0.8), s: rnd(2, 4.5), h: h + rnd(-10, 10), sa: 80, l: rnd(72, 88) }); }
}
/** เศษโคลนกระเด็น (ไม่เรืองแสง · แรงโน้มถ่วง) */
function mud(E: BossFxEngine, x: number, y: number, n: number, sp = 260) {
  for (let i = 0; i < q(n, Math.ceil(n / 3)); i++) { const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), v = rnd(sp * 0.35, sp); E.P({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 640, life: rnd(0.5, 0.9), s: rnd(3, 6), h: 30, sa: 35, l: rnd(18, 30), add: false }); }
}
/** ระหว่างร่าย: วงเรืองที่เท้า + ประกายสีประจำท่าดูดเข้าตัว · ตอนปล่อย ประกายระเบิดออก */
function charge(S: SkillEnv, h: number, hue: number) {
  const { E, G, chest } = S, dur = Math.max(0.3, h);
  E.fx("underAdd", dur, (g, o) => { const p = Math.min(1, o.t / dur); g.lineStyle(5, hsl(hue, 95, 62), 0.25 + 0.45 * p).strokeEllipse(G.x, G.y, 150 + 40 * p, (150 + 40 * p) * 0.62); });
  for (let i = 0; i < q(16, 6); i++) S.at(Math.max(0, h - dur) + (dur * i) / 16, () => { const a = rnd(0, TAU), r = rnd(110, 180); E.P({ x: chest.x + Math.cos(a) * r, y: chest.y + Math.sin(a) * r * 0.7, vx: -Math.cos(a) * r * 2.2, vy: -Math.sin(a) * r * 1.5, life: 0.42, s: rnd(2, 4), h: hue + rnd(-10, 10), sa: 100, l: 75 }); });
}
/** ตอนโดน: วงกระแทกบีบแบน 2 ชั้น + แสงวาบ + ประกายขาว */
function impact(E: BossFxEngine, x: number, y: number, r: number, hue: number, shake = 10) {
  E.ring(x, y, r, 0.45, (p) => [hsl(hue, 90, 70), Math.max(0, 1 - p) * 0.9], 6);
  E.ring(x, y, r * 0.6, 0.35, (p) => [0xffffff, Math.max(0, 1 - p) * 0.8], 4);
  E.shake(shake); sparks(E, x, y - 10, 14, 0, 240, 92);
}
/** น้ำกระเซ็น 4 เฟรม (water_0–3) */
function splash(E: BossFxEngine, S: SkillEnv, t: number, x: number, y: number, w: number) {
  for (let f = 0; f < 4; f++) S.at(t + f * 0.07, () => img(E, `water_${f}`, x, y - w * 0.22, w, 0.16, { depth: y + 60 }));
}

type Skill = (S: SkillEnv) => void;
export const CHALAWAN_SKILLS: Record<string, Skill> = {
  /** งับ: กรวยหน้า · แสงฟ้าวาบ + ละอองน้ำ */
  ch_bite(S) {
    const { E } = S, sh = S.plan.shapes[0], s = shapeOf(sh, "s"), h = hitSec(sh), PY = s.py ?? 0.62;
    pose(S, "bite"); S.atk(h); S.tele(0, TELE_RED); charge(S, h, 195);
    S.at(h, () => {
      const cx = s.x + Math.cos(s.a) * s.r * 0.6, cy = s.y + Math.sin(s.a) * s.r * 0.6 * PY;
      img(E, "bite", cx, cy - 30, s.r * 1.3, 0.35, { add: true, rot: scrAng(s.a, PY) * 0.3, s0: 0.85, s1: 1.1, flipX: Math.cos(s.a) < 0 });
      E.flash(0.14, 0xa0e8ff); impact(E, cx, cy, 70, 195, 8); spray(E, cx, cy, 16);
    });
  },
  /** งับคู่: 3 ครั้ง สลับซ้ายขวา · ครั้งสุดท้ายใหญ่สุด */
  ch_dbite(S) {
    const { E } = S, n = S.plan.shapes.length, h0 = hitSec(S.plan.shapes[0]);
    pose(S, "dbite"); S.atk(h0, { hits: S.plan.shapes.slice(1).map((x) => hitSec(x)) }); charge(S, h0, 0);
    S.plan.shapes.forEach((sh, i) => {
      const s = shapeOf(sh, "s"), h = hitSec(sh), PY = s.py ?? 0.62;
      S.tele(i, TELE_RED);
      S.at(h, () => {
        const off = (i % 2 ? 1 : -1) * 0.35, a = s.a + (i === n - 1 ? 0 : off), cx = s.x + Math.cos(a) * s.r * 0.6, cy = s.y + Math.sin(a) * s.r * 0.6 * PY;
        img(E, "dbite", cx, cy - 30, s.r * (i === n - 1 ? 1.5 : 1.2), 0.32, { add: true, flipX: i % 2 === 1, s0: 0.85, s1: 1.1 });
        E.flash(0.12, 0xa0e8ff); impact(E, cx, cy, i === n - 1 ? 90 : 60, 195, i === n - 1 ? 11 : 6); spray(E, cx, cy, 10);
      });
    });
  },
  /** สะบัดหาง: วงเขียวรอบตัว → ภาพสะบัดหางครอบบอส + หยดน้ำพุ่งตามแนวโค้ง */
  ch_sweep(S) {
    const { E } = S, sh = S.plan.shapes[0], c = shapeOf(sh, "c"), h = hitSec(sh), PY = c.py ?? 0.62;
    pose(S, "sweep"); S.atk(h); S.tele(0, TELE_GREEN); charge(S, h, 140);
    S.at(h - 0.08, () => img(E, "sweep", c.x, c.y - 20, c.r * 2.2, 0.5, { add: true, s0: 0.8, s1: 1.05 }));
    S.at(h, () => {
      for (let i = 0; i < q(30, 10); i++) { const a = rnd(0, TAU), v = rnd(220, 420); E.P({ x: c.x + Math.cos(a) * c.r * 0.6, y: c.y + Math.sin(a) * c.r * 0.6 * PY - 20, vx: -Math.sin(a) * v, vy: Math.cos(a) * v * PY - 80, g: 480, life: rnd(0.4, 0.8), s: rnd(2, 4), h: 190, sa: 80, l: 80 }); }
      E.ring(c.x, c.y, c.r, 0.45, (p) => [hsl(150, 80, 65), Math.max(0, 1 - p) * 0.8], 6); E.shake(9);
    });
  },
  /** ฟาดหางลงพื้น: วงแดงที่เป้า → หลุมกระแทกบีบแบน วงกระแทก 2 ชั้น เศษโคลน จอวาบ */
  ch_slam(S) {
    const { E } = S, sh = S.plan.shapes[0], c = shapeOf(sh, "c"), h = hitSec(sh);
    pose(S, "slam"); S.atk(h); S.tele(0, TELE_RED); charge(S, h, 25);
    img(E, "warn2", c.x, c.y, c.r * 2, h + 0.1, { ground: true, py: c.py, add: true, alpha: 0.7 });
    S.at(h, () => {
      img(E, "crater", c.x, c.y, c.r * 2.4, 1.2, { ground: true, py: c.py });
      E.impact(c.x, c.y, c.r, { h: () => rnd(25, 45), fl: 0xffe0a0, ring: [[35, 90, 60], [20, 80, 45]] }, { sh: 18 });
      E.flash(0.3, 0xffe8c0); E.hitstop(0.05); mud(E, c.x, c.y, 26); E.dust(c.x, c.y, q(20, 8), c.r);
    });
  },
  /** พ่นน้ำบึง: เส้นเขียว → ลำน้ำยืดตามความยาว · ประกายตามแนวลำ + ระเบิดที่ปลาย */
  ch_spit(S) { beam(S, "spit", TELE_GREEN, 190, 0x9ff0ff); },
  /** มงกุฎสาปแสง: เส้นทอง → ลำแสงทอง ใบ้ */
  ch_curse(S) { beam(S, "beam", TELE_GOLD, 45, 0xfff0a0); },
  /** พุ่งชาร์จ: เส้นแดง → บอสพุ่ง (server ย้ายตัว) ทิ้งรอย · ฝุ่นโคลนตามทาง · ชนแล้วน้ำกระเซ็น · ชนขอบจอสั่นแรง */
  ch_charge(S) {
    const { E } = S, sh = S.plan.shapes[0], r = shapeOf(sh, "r"), PY = r.py ?? 0.62, w = sec(S.plan.extra.w ?? 800), hit = hitSec(sh);
    const ex = S.plan.extra, dashS = Math.max(0.1, (S.plan.extra.acts?.find((a) => a.k === "dash")?.ms ?? 380) / 1000);
    pose(S, "charge"); S.atk(hit); S.tele(0, TELE_RED); charge(S, w, 10);
    const dx = Math.cos(r.ang), dy = Math.sin(r.ang) * PY, x0 = r.x - dx * r.len / 2, y0 = r.y - dy * r.len / 2, x1 = ex.ex ?? r.x + dx * r.len / 2, y1 = ex.ey ?? r.y + dy * r.len / 2;
    S.at(w, () => {
      const im = img(E, "trail", (x0 + x1) / 2, (y0 + y1) / 2, Math.max(80, r.len), dashS + 0.5, { ground: true, py: 1, sy: (r.w * 1.4) / Math.max(80, r.len) * 3, rot: scrAng(r.ang, PY), add: true, s0: 0.3, s1: 1 });
      void im;
      E.fx("none", dashS, null, (_o, _dt, p) => { if (Math.random() < 0.6) mud(E, x0 + (x1 - x0) * p, y0 + (y1 - y0) * p, 2, 140); });
    });
    S.at(w + dashS, () => { splash(E, S, w + dashS, x1, y1, 220); E.shake(ex.wall ? 22 : 12); if (ex.wall) { E.flash(0.25, 0xffffff); E.hitstop(0.06); } spray(E, x1, y1, 20, 300); });
  },
  /** ดำโคลนโผล่งับ: จมลงโคลน (บอสหาย) → วงฟองใต้เป้า → โผล่งับ น้ำกระเซ็น */
  ch_dive(S) {
    const { E } = S, sh = S.plan.shapes[0], c = shapeOf(sh, "c"), ex = S.plan.extra, hide = sec(ex.hideAt ?? 400), show = sec(ex.showAt ?? 1600);
    pose(S, "dive"); S.atk(hide); S.tele(0, TELE_CYAN);
    splash(E, S, Math.max(0, hide - 0.15), S.G.x, S.G.y, 240);
    S.at(hide, () => { const a = S.actor; if (a?.sprite.active) a.sprite.setAlpha(0); });
    S.at(Math.max(hide, show - 1.2), () => {
      img(E, "pool", c.x, c.y, c.r * 2.2, show - Math.max(hide, show - 1.2) + 0.2, { ground: true, py: c.py, add: true, s0: 0.6, s1: 1 });
      E.fx("underAdd", Math.max(0.2, show - Math.max(hide, show - 1.2)), () => { if (Math.random() < 0.5) E.P({ x: c.x + rnd(-c.r * 0.6, c.r * 0.6), y: c.y + rnd(-c.r * 0.3, c.r * 0.3), vx: 0, vy: rnd(-40, -15), life: rnd(0.4, 0.8), s: rnd(3, 6), h: 190, sa: 60, l: 85 }); });
    });
    S.at(show, () => {
      const a = S.actor; if (a?.sprite.active) { a.sprite.setAlpha(1); a.setAttackAnim?.("emerge"); }
      splash(E, S, show, c.x, c.y, 260); impact(E, c.x, c.y, c.r, 190, 14); E.flash(0.18, 0xa0e8ff); spray(E, c.x, c.y, 26, 340);
    });
  },
  /** ม้วนมรณะ: วงหมุน → ภาพวังวนบีบแบนหมุน + ประกายหมุนดูดเข้า · จอสั่นเบาทุกครั้งที่โดน */
  ch_roll(S) {
    const { E } = S, sh = S.plan.shapes[0], c = shapeOf(sh, "c"), w = sec(S.plan.extra.w ?? 800), last = hitSec(sh, sh.hits.length - 1);
    pose(S, "roll"); S.atk(hitSec(sh), { loop: Math.max(0, last - hitSec(sh)) }); S.tele(0, TELE_CYAN); charge(S, w, 190);
    S.at(w, () => {
      const im = img(E, "vort", c.x, c.y, c.r * 2.1, last - w + 0.4, { ground: true, py: 0.46, add: true, s0: 0.5, s1: 1 });
      if (im) E.scene.tweens.add({ targets: im, angle: 540, duration: (last - w + 0.4) * 1000 });
      E.fx("overAdd", last - w, (_g, o) => { if (Math.random() < 0.8) { const a = o.t * 9 + rnd(0, TAU), R = c.r * rnd(0.5, 1); E.P({ x: c.x + Math.cos(a) * R, y: c.y + Math.sin(a) * R * 0.46 - 20, vx: -Math.cos(a) * R * 1.6 - Math.sin(a) * 120, vy: (-Math.sin(a) * R * 1.6 + Math.cos(a) * 120) * 0.46, life: 0.5, s: rnd(2, 3.5), h: 185, sa: 90, l: 80 }); } });
    });
    sh.hits.forEach((_hh, j) => S.at(hitSec(sh, j), () => E.shake(5)));
  },
  /** เรียกลูกจระเข้: ระลอกน้ำ (sumc) ที่จุดเกิด + ประกายทองเขียวลอยขึ้น (มอนจาก server) */
  ch_summon(S) {
    const { E } = S, h = sec(S.plan.extra.w ?? 1000);
    pose(S, "summon"); S.atk(h); charge(S, h, 90);
    S.plan.shapes.forEach((sh, i) => {
      const c = shapeOf(sh, "c");
      S.tele(i, TELE_GREEN, h);
      img(E, "sumc", c.x, c.y, 120, h + 0.4, { ground: true, add: true, s0: 0.5, s1: 1 });
      S.at(h, () => { for (let k = 0; k < q(14, 5); k++) E.P({ x: c.x + rnd(-30, 30), y: c.y + rnd(-8, 8), vx: rnd(-15, 15), vy: rnd(-140, -60), life: rnd(0.6, 1.0), s: rnd(2, 4), h: k % 2 ? 50 : 120, sa: 95, l: 70 }); splash(E, S, h, c.x, c.y, 120); });
    });
  },
  /** เกราะเกล็ดเพชร: เกล็ดพุ่งเข้าหาตัว จอวาบฟ้า → โดมค้างตามตัวบอส 6 วิ ประกายรอบโดม */
  ch_armor(S) {
    const { E, chest } = S, h = sec(S.plan.extra.w ?? 600), act = S.plan.extra.acts?.find((a) => a.k === "armor"), dur = sec(act?.ms ?? 6000);
    pose(S, "armor"); S.atk(h); charge(S, h, 190);
    for (let i = 0; i < q(16, 6); i++) S.at(h * (i / 16), () => { const a = rnd(0, TAU), r = rnd(160, 240); E.P({ x: chest.x + Math.cos(a) * r, y: chest.y + Math.sin(a) * r * 0.7, vx: -Math.cos(a) * r * 2.5, vy: -Math.sin(a) * r * 1.8, life: 0.4, s: rnd(3, 5), type: "s", rot: rnd(0, TAU), vr: rnd(-8, 8), h: 185, sa: 80, l: 85 }); });
    S.at(h, () => {
      E.flash(0.22, 0xa8f0ff);
      const a = S.actor, im = a ? img(E, "dome", a.x, a.y - 40, 300, dur, { add: true, alpha: 0.75, depth: a.y + 60 }) : null;
      if (im && a) { const scene = E.scene, upd = () => { if (!im.active) { scene.events.off("update", upd); return; } im.setPosition(a.x, a.y - 40).setDepth(a.y + 60); if (Math.random() < 0.15) E.P({ x: a.x + rnd(-130, 130), y: a.y - 40 + rnd(-80, 60), vx: 0, vy: rnd(-30, -5), life: 0.5, s: rnd(2, 3), h: 190, sa: 80, l: 90 }); }; scene.events.on("update", upd); }
    });
  },
  /** คำรามคลั่ง (เข้าเฟส 3): จอแดง จอสั่นแรง คลื่นคำรามขยาย วงประกายกระจาย → ออร่าคลั่งเลือดค้าง */
  ch_roar(S) {
    const { E, G, chest } = S, inv = S.plan.extra.acts?.find((a) => a.k === "invuln"), ms = inv?.ms ?? 2000;
    pose(S, "roar"); S.atk(sec(S.plan.extra.w ?? 500));
    S.at(0.4, () => {
      E.flash(0.4, 0xff5040); E.shake(22);
      img(E, "roarw", G.x, G.y - 20, 900, 1.0, { add: true, s0: 0.2, s1: 1.2 });
      sparks(E, chest.x, chest.y, 40, 10, 520);
    });
    S.at(sec(ms), () => chalawanRageAura(E, S.actor, S.msg.boss));
  },
  /** เกล็ดเพชรระเบิด: เกล็ดเรืองแสง → วงแหวนเกล็ดขยาย 3 ชั้น (นรก 4) ช่องหลบตรงกับภาพ */
  ch_burst(S) {
    const { E, chest } = S, n = S.plan.shapes.length, h0 = hitSec(S.plan.shapes[0]);
    pose(S, "burst"); S.atk(h0, { hold: Math.max(0, hitSec(S.plan.shapes[n - 1]) - h0) }); charge(S, h0, 185);
    S.at(Math.max(0, h0 - 0.8), () => E.fx("overAdd", 0.8, (g, o) => { const pul = 0.5 + 0.5 * Math.sin(o.t * 14); g.fillStyle(hsl(185, 95, 70), 0.15 + 0.2 * pul).fillEllipse(chest.x, chest.y, 200, 150); }));
    S.plan.shapes.forEach((sh, i) => {
      const g0 = shapeOf(sh, "g"), h = hitSec(sh);
      S.tele(i, TELE_CYAN);
      S.at(h - 0.12, () => img(E, "bring", g0.x, g0.y - 6, g0.r1 * 2, 0.5, { add: true, flipX: !!g0.fl, sy: 1, s0: Math.max(0.25, g0.r0 / g0.r1), s1: 1 }));
      S.at(h, () => { E.shake(11); for (let k = 0; k < q(18, 6); k++) { const a = rnd(0, TAU); E.P({ x: g0.x + Math.cos(a) * g0.r1, y: g0.y + Math.sin(a) * g0.r1 * 0.62 - 10, vx: Math.cos(a) * 160, vy: Math.sin(a) * 100 - 50, g: 300, life: 0.6, s: rnd(3, 5), type: "s", rot: rnd(0, TAU), vr: rnd(-8, 8), h: 185, sa: 80, l: 85 }); } });
    });
  },
};

/** ลำ (พ่นน้ำ/ลำแสง): เส้นเตือน → ภาพลำยืดตามความยาว หัวพุ่งไปทางเป้า · ประกายตามแนว + ระเบิดที่ปลาย */
function beam(S: SkillEnv, n: string, tele: [number, number, number], hue: number, fl: number) {
  const { E } = S, sh = S.plan.shapes[0], r = shapeOf(sh, "r"), h = hitSec(sh), PY = r.py ?? 0.62;
  pose(S, S.plan.skill === "ch_curse" ? "curse" : "spit"); S.atk(h); S.tele(0, tele); charge(S, h, hue);
  const dx = Math.cos(r.ang), dy = Math.sin(r.ang) * PY, x0 = r.x - dx * r.len / 2, y0 = r.y - dy * r.len / 2, x1 = r.x + dx * r.len / 2, y1 = r.y + dy * r.len / 2;
  S.at(h - 0.1, () => img(E, n, r.x, r.y - 40, r.len, 0.45, { add: true, rot: scrAng(r.ang, PY), sy: Math.max(0.4, (r.w * 2.4) / Math.max(1, r.len) * 3.3), s0: 0.6, s1: 1 }));
  S.at(h, () => {
    for (let i = 0; i < q(24, 8); i++) { const t = Math.random(); E.P({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t - 40, vx: rnd(-40, 40), vy: rnd(-60, 10), life: rnd(0.3, 0.6), s: rnd(2, 4), h: hue + rnd(-10, 10), sa: 95, l: 78 }); }
    E.coreFlash(x1, y1 - 40, 90, 0.3, fl); sparks(E, x1, y1 - 30, 18, hue, 260); E.shake(6);
  });
}

/** ออร่าคลั่งเลือด (เฟส 3) ที่เท้าบอส + ถ่านไฟลอยตลอด · เรียกจากคำราม และจาก boss_form (คนที่เข้าห้องทีหลัง) · ซ้ำไม่ได้ · ล้างตอนบอสตาย */
export function chalawanRageAura(E: BossFxEngine, a: import("./types").BossActor | null, bossId: string) {
  if (!a || [...live].some((o) => o.getData?.("rage") === bossId)) return;
  ensureChalawanFx(E.scene);
  const im = img(E, "rage", a.x, a.y + 6, 300, 9999, { ground: true, add: true, keep: true, alpha: 0.85 });
  if (!im) { E.scene.time.delayedCall(800, () => chalawanRageAura(E, a, bossId)); return; }
  im.setData("rage", bossId);
  const scene = E.scene, upd = () => {
    if (!im.active) { scene.events.off("update", upd); return; }
    im.setPosition(a.x, a.y + 6);
    if (Math.random() < 0.35) E.P({ x: a.x + rnd(-110, 110), y: a.y + rnd(-10, 20), vx: rnd(-10, 10), vy: rnd(-90, -40), life: rnd(0.6, 1.1), s: rnd(2, 3.5), h: rnd(5, 30), sa: 100, l: 60 });
  };
  scene.events.on("update", upd);
  scene.tweens.add({ targets: im, alpha: 0.55, duration: 600, yoyo: true, repeat: -1 });
}
/** ลูกจระเข้ตาย: ประกายเกล็ดแตก */
export function chalawanCrocDeath(E: BossFxEngine, x: number, y: number) {
  for (let i = 0; i < q(14, 5); i++) { const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), v = rnd(120, 260); E.P({ x, y: y - 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 520, life: rnd(0.5, 0.9), s: rnd(3, 5), type: "s", rot: rnd(0, TAU), vr: rnd(-8, 8), h: 185, sa: 85, l: 82 }); }
}
export const isChalawanSkill = (id: string): boolean => id.startsWith("ch_") && !!BOSS_SKILL[id];
