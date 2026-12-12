// เอฟเฟกต์สกิลบอสโลก 3 ตัว (14 ท่า) — ตามสเปก art/worldboss/skills_pack (boss_skills_full_pack ของผู้ใช้ 2026-10-23)
// ภาพ FX = sprites/fx/wb/<ชื่อ>.webp (แปลงจาก fx/*.png ของแพ็ก) · ขนาด/เวลา/ตำแหน่งตามฟิลด์ fx ในสเปก · ภาพพื้นบีบแนวตั้ง 0.82
// วงเตือน/จังหวะ/ใครโดน มาจากแผนของ server (shared/bossSkills.ts planWbCast) · ท่าบอส = แถว r1..r6 ของสไปรต์ (spec.anim)
import Phaser from "phaser";
import { BOSS_SKILL, cfgOfSkill, type BossShape, type BossShapePlan } from "../../../shared/bossSkills";
import { TAU, hsl, rnd, type BossFxEngine } from "./engine";
import { q } from "./quality";
import type { SkillEnv } from "./skills";

const FX_NAMES = [
  "erw_01_wind_slash", "erw_02_tornado", "erw_03_bolt", "erw_04_strike_burst", "erw_05_ground_ring", "erw_06_ground_crack", "erw_07_dash_trail", "erw_08_dust_puff", "erw_09_trumpet_rings", "erw_10_safe_rune", "erw_11_scorch", "erw_12_sparks",
  "nag_01_tail_sweep", "nag_02_water_jet", "nag_03_splash", "nag_04_ripples", "nag_05_tidal_wave", "nag_06_bubble_shield", "nag_07_lotus_safe", "nag_08_petal_swirl", "nag_09_droplets", "nag_10_puddle", "nag_11_fang_strike", "nag_12_heal_sparkle",
  "tsk_01_slash_big", "tsk_02_slash_small", "tsk_03_arrow", "tsk_04_sword_fall", "tsk_05_axe_fall", "tsk_06_discus_fall", "tsk_07_fire_pillar", "tsk_08_ground_ring", "tsk_09_ground_crack", "tsk_10_scorch", "tsk_11_roar_rings", "tsk_12_embers_smoke",
];
const KEY = (n: string) => `wbfx_${n}`;
/** ภาพที่สเปกกำหนดให้ผสมแสง (blend additive) · ชิ้นอื่นวาดปกติ (ADD ทุกชิ้นสว่างจ้าเกินบนพื้นสว่าง) */
const ADD_OK = new Set(["erw_05_ground_ring", "erw_09_trumpet_rings", "nag_04_ripples", "tsk_08_ground_ring", "tsk_11_roar_rings"]);
const GROUND_SQ = 0.82;   // ภาพพื้น: บีบแนวตั้งตามมุมกล้อง (สเปก)
const TELE: [number, number, number] = [2, 92, 55];        // วงเตือนแดง
const BOLT_TELE: [number, number, number] = [275, 90, 72];  // วงสายฟ้าเล็ก (ม่วง)

/** โหลดภาพ FX บอสโลก (เรียกตอนบอสเริ่มสู้/ร่ายครั้งแรก · ยังโหลดไม่เสร็จ = ข้ามภาพนั้น วงเตือนยังขึ้น) */
export function ensureWbFx(scene: Phaser.Scene) {
  const L = scene.load;
  let need = false;
  for (const n of FX_NAMES) if (!scene.textures.exists(KEY(n))) { L.image(KEY(n), `sprites/fx/wb/${n}.webp`); need = true; }
  if (need && !L.isLoading()) L.start();
}

interface ImgOpt { ground?: boolean; add?: boolean; bottom?: boolean; rot?: number; s0?: number; s1?: number; alpha?: number; flipY?: boolean; to?: { x: number; y: number }; spin?: number }
/** วางภาพ FX กว้าง w px อยู่ dur วินาที (จางเข้า/ออก · ขยาย s0→s1 · เลื่อนไป to) */
function img(E: BossFxEngine, n: string, x: number, y: number, w: number, dur: number, o: ImgOpt = {}): Phaser.GameObjects.Image | null {
  const scene = E.scene, key = KEY(n);
  if (!scene.textures.exists(key)) return null;
  const im = scene.add.image(x, y, key).setOrigin(0.5, o.bottom ? 1 : 0.5);
  const base = w / Math.max(1, im.width), sy = o.ground ? GROUND_SQ : 1, s0 = o.s0 ?? 1, s1 = o.s1 ?? s0, al = o.alpha ?? 1;
  im.setScale(base * s0, base * s0 * sy * (o.flipY ? -1 : 1)).setRotation(o.rot ?? 0).setAlpha(0)
    .setDepth(o.ground ? 5.6 : 95000).setBlendMode(o.add && ADD_OK.has(n) ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
  const ms = dur * 1000;
  scene.tweens.add({ targets: im, alpha: al, duration: Math.min(90, ms * 0.15) });
  scene.tweens.add({ targets: im, scaleX: base * s1, scaleY: base * s1 * sy * (o.flipY ? -1 : 1), duration: ms, ease: "Cubic.Out" });
  if (o.to) scene.tweens.add({ targets: im, x: o.to.x, y: o.to.y, duration: ms, ease: "Sine.Out" });
  if (o.spin) scene.tweens.add({ targets: im, rotation: (o.rot ?? 0) + o.spin, duration: ms });
  scene.tweens.add({ targets: im, alpha: 0, delay: ms * 0.62, duration: ms * 0.38, onComplete: () => im.destroy() });
  return im;
}

const sec = (ms: number) => ms / 1000;
const hitSec = (p: BossShapePlan | undefined, j = 0) => sec(p?.hits[j]?.at ?? 0);
const shapeOf = <K extends BossShape["k"]>(p: BossShapePlan, k: K) => p.shape as Extract<BossShape, { k: K }>;
/** มุมบนจอของทิศในระนาบ (หมุนภาพ) */
const scrAng = (a: number, py: number) => Math.atan2(Math.sin(a) * py, Math.cos(a));
const pose = (S: SkillEnv, anim: string) => S.actor?.setAttackAnim?.(anim);
function sparks(E: BossFxEngine, x: number, y: number, n: number, h: number, sp = 260) {
  for (let i = 0; i < q(n, Math.ceil(n / 3)); i++) { const a = rnd(0, TAU), v = rnd(sp * 0.25, sp); E.P({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 60, g: 380, life: rnd(0.35, 0.8), s: rnd(2, 4), h: h + rnd(-12, 12), sa: 100, l: rnd(62, 82) }); }
}
/** จุดสุ่มในลาน (ตกแต่งเท่านั้น · seed เดียวกันทุกเครื่อง) */
const randIn = (S: SkillEnv) => { const A = cfgOfSkill(S.msg.skill).arena; return { x: S.rnd(A.x0 + 60, A.x1 - 60), y: S.rnd(A.y0 + 60, A.y1 - 60) }; };

type Skill = (S: SkillEnv) => void;
export const WB_SKILLS: Record<string, Skill> = {
  // ---------- คชาสามเศียรสายฟ้า ----------
  erw1(S) {   // สามงวงฟาดพายุ: พัดเตือน → กวาดหมุน 200° รอยลมม่วงขาว 8 ชิ้น
    const { E, plan } = S, x = plan.extra, W = sec(x.w ?? 1300), k = x.speed ?? 1, PY = shapeOf(plan.shapes[0], "s").py ?? 0.82, sh0 = shapeOf(plan.shapes[0], "s");
    pose(S, "r2"); S.atk(W); S.tele(0, TELE);
    const a0 = x.a0 ?? 0, aw = x.aw ?? 1.2, span = x.span ?? 3.5, dur = 1.4 * k, ease = (p: number) => p * p * (3 - 2 * p);
    S.at(W, () => {
      E.shake(8);
      E.fx("underAdd", dur, (g, o) => { const a = a0 + aw / 2 + span * ease(Math.min(1, o.t / dur)), pts: Phaser.Math.Vector2[] = [new Phaser.Math.Vector2(sh0.x, sh0.y)];
        for (let i = 0; i <= 12; i++) { const b = a - aw / 2 + (aw * i) / 12; pts.push(new Phaser.Math.Vector2(sh0.x + Math.cos(b) * sh0.r, sh0.y + Math.sin(b) * sh0.r * PY)); }
        g.fillStyle(hsl(270, 90, 70), 0.28 * (1 - Math.max(0, o.t / dur - 0.8) * 5)).fillPoints(pts, true); });
    });
    for (let i = 0; i < 8; i++) S.at(W + i * 0.175 * k, () => {
      const a = a0 + aw / 2 + span * ease(Math.min(1, i / 8)), px = sh0.x + Math.cos(a) * 250, py = sh0.y + Math.sin(a) * 250 * PY;
      img(E, "erw_01_wind_slash", px, py - 30, 608, 0.42, { rot: scrAng(a, PY) + Math.PI / 2, add: true, s0: 0.9, s1: 1.1 });
      sparks(E, px, py, 6, 270);
    });
  },
  erw2(S) {   // ย่ำฟ้าสะท้านดิน: วงใหญ่ใต้บอส → สายฟ้า 5 วง
    const { E, plan } = S, W = hitSec(plan.shapes[0]), c = shapeOf(plan.shapes[0], "c");
    pose(S, "r4"); S.atk(W); S.tele(0, TELE);
    for (let i = 1; i < plan.shapes.length; i++) S.tele(i, BOLT_TELE);
    S.at(W, () => {
      E.shake(18); E.flash(0.4, 0xd8b8ff);
      img(E, "erw_05_ground_ring", c.x, c.y, 864, 0.7, { ground: true, add: true, s0: 0.3, s1: 1.1 });
      img(E, "erw_06_ground_crack", c.x, c.y, 736, 1.3, { ground: true });
      img(E, "erw_04_strike_burst", c.x, c.y, 608, 0.52, { bottom: true, add: true });
      sparks(E, c.x, c.y - 30, 30, 270, 340);
    });
    for (let i = 1; i < plan.shapes.length; i++) {
      const sh = plan.shapes[i], z = shapeOf(sh, "c");
      S.at(hitSec(sh), () => {
        E.shake(6);
        img(E, "erw_03_bolt", z.x, z.y, 304, 0.6, { bottom: true, add: true });
        img(E, "erw_04_strike_burst", z.x, z.y, 320, 0.5, { bottom: true, add: true });
        img(E, "erw_11_scorch", z.x, z.y, 208, 3.5, { ground: true, alpha: 0.85 });
      });
    }
  },
  erw3(S) {   // พุ่งชนสามงา: เส้นกว้างไปหาเป้า → รอยพุ่งสายฟ้า + ฝุ่น
    const { E, plan } = S, W = sec(plan.extra.w ?? 1600), H = hitSec(plan.shapes[0]), r = shapeOf(plan.shapes[0], "r"), PY = r.py ?? 0.82, a = plan.extra.ang ?? 0, len = plan.extra.len ?? 620;
    const g0 = { x: plan.extra.bx ?? r.x, y: plan.extra.by ?? r.y }, end = { x: g0.x + Math.cos(a) * len, y: g0.y + Math.sin(a) * len * PY };
    pose(S, "r5"); S.atk(H); S.tele(0, TELE, H);
    S.at(W, () => img(E, "erw_07_dash_trail", r.x, r.y - 20, 992 * (len / 620), 0.6, { rot: scrAng(a, PY), add: true }));
    S.at(H, () => {
      E.shake(20); E.flash(0.3, 0xe0c8ff);
      img(E, "erw_08_dust_puff", end.x, end.y, 480, 0.7, { s0: 0.6, s1: 1.2 });
      img(E, "erw_04_strike_burst", end.x, end.y, 416, 0.5, { bottom: true, add: true });
      sparks(E, end.x, end.y - 20, 24, 270, 360);
    });
  },
  erw4(S) { wbUlt(S, "erw"); },   // คชสารก้องฟ้า

  // ---------- พญานาคเจ็ดเศียร ----------
  nag1(S) {   // หางนาคกวาดบึง: วงแหวนรอบตัว (ชิดตัวปลอดภัย)
    const { E, plan } = S, W = hitSec(plan.shapes[0]), d = shapeOf(plan.shapes[0], "d"), PY = d.py ?? 0.82;
    pose(S, "r2"); S.atk(W); S.tele(0, TELE);
    S.at(W, () => {
      E.shake(14); E.flash(0.2, 0x9ff0ff);
      img(E, "nag_04_ripples", d.x, d.y, 1440, 0.9, { ground: true, add: true, s0: 0.3, s1: 1.1 });
      img(E, "nag_03_splash", d.x, d.y, 800, 0.5, { bottom: true });
      for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6, x = d.x + Math.cos(a) * 300, y = d.y + Math.sin(a) * 300 * PY; img(E, "nag_05_tidal_wave", x, y, 416, 0.7, { rot: scrAng(a, PY) }); }
    });
  },
  nag2(S) {   // เขี้ยวนาคพุ่งแทง: เส้นแคบไปหาเป้า
    const { E, plan } = S, W = hitSec(plan.shapes[0]), r = shapeOf(plan.shapes[0], "r"), PY = r.py ?? 0.82, a = plan.extra.ang ?? 0, len = plan.extra.len ?? 560;
    const g0 = { x: plan.extra.bx ?? r.x, y: plan.extra.by ?? r.y }, end = { x: g0.x + Math.cos(a) * len, y: g0.y + Math.sin(a) * len * PY };
    pose(S, "r4"); S.atk(W); S.tele(0, TELE);
    S.at(W, () => { E.shake(12); img(E, "nag_11_fang_strike", r.x, r.y - 20, 896 * (len / 560), 0.42, { rot: scrAng(a, PY), add: true }); sparks(E, end.x, end.y, 18, 185); });
    S.at(W + 0.15, () => img(E, "nag_03_splash", end.x, end.y, 384, 0.5, { bottom: true }));
  },
  nag3(S) {   // น้ำพุ่งเจ็ดสาย: 7 สายแผ่เป็นพัด แล้วกวาด
    const { E, plan } = S, W = sec(plan.extra.w ?? 1500), k = plan.extra.speed ?? 1, PY = 0.82, n = 7;
    pose(S, "r6"); S.atk(W);
    for (let i = 0; i < n; i++) S.tele(i, TELE, W);
    S.at(W, () => {
      E.shake(8);
      const dur = 1.1 * k, sway = (20 * Math.PI) / 180, rs = plan.shapes.slice(0, n).map((p) => shapeOf(p, "r"));
      for (const r0 of rs) {
        const g0 = { x: (plan.extra.bx ?? r0.x), y: (plan.extra.by ?? r0.y) - 40 };
        const im = img(E, "nag_02_water_jet", r0.x, r0.y, 864, dur, { add: true });
        if (!im) continue;
        E.scene.tweens.addCounter({ from: -0.5, to: 0.5, duration: dur * 1000, onUpdate: (tw) => {
          const a = r0.ang + (tw.getValue() ?? 0) * sway, m = r0.len / 2;
          im.setPosition(g0.x + Math.cos(a) * m, g0.y + Math.sin(a) * m * PY).setRotation(scrAng(a, PY));
        } });
      }
    });
  },
  nag4(S) {   // ม่านน้ำเจ็ดเศียร: กางโล่ (ตัวโล่ค้าง = boss_shield)
    const { E, plan } = S, W = sec(plan.extra.w ?? 1800), gx = plan.extra.bx ?? S.G.x, gy = plan.extra.by ?? S.G.y;
    pose(S, "r3"); S.atk(W);
    S.at(0.2, () => img(E, "nag_12_heal_sparkle", gx, gy - S.H * 0.9, 352, 1.3, { add: true }));
    S.at(W, () => { E.flash(0.2, 0x9ff0ff); img(E, "nag_06_bubble_shield", gx, gy - 70, 576, 0.6, { s0: 0.2, s1: 1, add: true }); });
  },
  nag5(S) { wbUlt(S, "nag"); },   // คลื่นนาคาคำราม

  // ---------- ราชาอสูรสิบกร ----------
  tsk1(S) {   // สิบกรฟาดลงกา: พัดหน้าบอส
    const { E, plan } = S, W = hitSec(plan.shapes[0]), s = shapeOf(plan.shapes[0], "s"), PY = s.py ?? 0.82, ra = scrAng(s.a, PY);
    pose(S, "r1"); S.atk(W); S.tele(0, TELE);
    const p1 = { x: s.x + Math.cos(s.a) * 200, y: s.y + Math.sin(s.a) * 200 * PY }, p2 = { x: s.x + Math.cos(s.a) * 260, y: s.y + Math.sin(s.a) * 260 * PY };
    S.at(W, () => { E.shake(10); E.flash(0.25, 0xffc080); img(E, "tsk_01_slash_big", p1.x, p1.y - 30, 704, 0.54, { rot: ra, add: true, s0: 0.6, s1: 1.12 }); sparks(E, p1.x, p1.y, 26, 30, 320); });
    S.at(W + 0.11, () => img(E, "tsk_02_slash_small", p2.x, p2.y - 30, 528, 0.46, { rot: ra, add: true, flipY: true, s0: 0.6, s1: 1.1 }));
  },
  tsk4(S) {   // ศรสิบทิศ: 12 เส้นรอบตัว ลูกศรไฟพุ่งตามเส้น
    const { E, plan } = S, W = hitSec(plan.shapes[0]);
    pose(S, "r4"); S.atk(W);
    plan.shapes.forEach((_p, i) => S.tele(i, TELE));
    S.at(W, () => {
      E.shake(7);
      for (const p of plan.shapes) {
        const r = shapeOf(p, "r"), PY = r.py ?? 0.82, half = r.len / 2, o = { x: r.x - Math.cos(r.ang) * half, y: r.y - Math.sin(r.ang) * half * PY }, e = { x: r.x + Math.cos(r.ang) * half, y: r.y + Math.sin(r.ang) * half * PY };
        img(E, "tsk_03_arrow", o.x, o.y, 240, 0.52, { rot: scrAng(r.ang, PY), add: true, to: e });
        S.at(W + 0.48, () => sparks(E, e.x, e.y, 6, 25, 160));
      }
    });
  },
  tsk3(S) {   // คทาทลายพสุธา: วงใต้บอส → วงแหวนลูกสอง
    const { E, plan } = S, W = hitSec(plan.shapes[0]), c = shapeOf(plan.shapes[0], "c"), d = shapeOf(plan.shapes[1], "d"), W2 = hitSec(plan.shapes[1]);
    pose(S, "r3"); S.atk(W); S.tele(0, TELE); S.tele(1, TELE);
    S.at(W, () => {
      E.shake(20); E.flash(0.35, 0xffb070);
      img(E, "tsk_09_ground_crack", c.x, c.y, 832, 1.4, { ground: true, s0: 0.6, s1: 1.05 });
      img(E, "tsk_10_scorch", c.x, c.y, 704, 5.2, { ground: true, alpha: 0.9 });
      img(E, "tsk_08_ground_ring", c.x, c.y, 832, 0.56, { ground: true, add: true, s0: 0.3, s1: 1.25 });
      img(E, "tsk_11_roar_rings", c.x, c.y, 1024, 0.7, { ground: true, add: true, s0: 0.3, s1: 1.3 });
      sparks(E, c.x, c.y - 20, 40, 25, 380);
    });
    S.at(W2, () => { E.shake(14); img(E, "tsk_08_ground_ring", d.x, d.y, 1408, 0.6, { ground: true, add: true, s0: 0.55, s1: 1.3 }); });
  },
  tsk2(S) {   // ศาสตราลอยฟ้า: วงเตือนทีละวง → ดาบ/ขวาน/จักรตก → เสาไฟ
    const { E, plan } = S, W = sec(plan.extra.w ?? 1800), F = hitSec(plan.shapes[0]);
    pose(S, "r2"); S.atk(W);
    plan.shapes.forEach((_p, i) => S.tele(i, TELE));
    const wpn = ["tsk_04_sword_fall", "tsk_05_axe_fall", "tsk_06_discus_fall"];
    plan.shapes.forEach((p, i) => {
      const c = shapeOf(p, "c");
      S.at(W, () => img(E, wpn[i % 3], c.x, c.y - 320, 240, F - W + 0.12, { bottom: true, to: { x: c.x, y: c.y } }));
      S.at(F, () => { E.shake(7); img(E, "tsk_07_fire_pillar", c.x, c.y, 304, 0.7, { bottom: true, add: true }); img(E, "tsk_10_scorch", c.x, c.y, 240, 3.5, { ground: true, alpha: 0.85 }); });
    });
  },
  tsk5(S) { wbUlt(S, "tsk"); },   // สิบหน้าคำราม
};

/** ท่าไม้ตาย 3 บอส: ทั้งลานโดน ยกเว้นวงปลอดภัย (ยันต์เขียว / บัวทิพย์) */
function wbUlt(S: SkillEnv, who: "erw" | "nag" | "tsk") {
  const { E, plan } = S, W = hitSec(plan.shapes[0]), safes = plan.extra.safes ?? [], gx = plan.extra.bx ?? S.G.x, gy = plan.extra.by ?? S.G.y, k = plan.extra.speed ?? 1;
  pose(S, BOSS_SKILL[S.msg.skill]?.spec.anim as string ?? "r1"); S.atk(W); S.tele(0, [0, 90, 50]);
  E.ui.showBanner(S.cast.name, "เข้าวงปลอดภัยสีเขียว!", "#ff5a3a");
  E.setDark(0.35);
  for (const z of safes) {
    const im = img(E, who === "nag" ? "nag_07_lotus_safe" : "erw_10_safe_rune", z.x, z.y, (320 * z.r) / (who === "nag" ? 70 : 75), W + 0.2, { ground: who !== "nag", add: who !== "nag", spin: who === "nag" ? 0 : 1.2 });
    if (im && who === "tsk") im.setTint(0xffd9a0);
  }
  if (who === "erw") for (let i = 0; i < 8; i++) S.at((W * i) / 8, () => { const p = randIn(S); E.ring(p.x, p.y, 60, 0.5, (pp) => [hsl(275, 90, 75), Math.max(0, 1 - pp) * 0.8], 4); });
  S.at(W, () => {
    E.setDark(0); E.flash(0.9, who === "nag" ? 0x9ff0ff : who === "erw" ? 0xe0c8ff : 0xffc080); E.shake(30); E.hitstop(0.09);
    if (who === "erw") {
      img(E, "erw_09_trumpet_rings", gx, gy, 1440, 0.9, { ground: true, add: true, s0: 0.2, s1: 1.25 });
      img(E, "erw_05_ground_ring", gx, gy, 1440, 0.8, { ground: true, add: true, s0: 0.3, s1: 1.3 });
      img(E, "erw_11_scorch", gx, gy, 832, 5, { ground: true, alpha: 0.85 });
      for (let i = 0; i < 9; i++) S.at(W + S.rnd(0, 0.6) * k, () => { const p = randIn(S); img(E, "erw_03_bolt", p.x, p.y, 336, 0.6, { bottom: true, add: true }); img(E, "erw_04_strike_burst", p.x, p.y, 384, 0.5, { bottom: true, add: true }); });
    } else if (who === "nag") {
      img(E, "nag_04_ripples", gx, gy, 1440, 0.9, { ground: true, add: true });
      img(E, "nag_10_puddle", gx, gy, 1120, 5, { ground: true, alpha: 0.8 });
      for (let r = 0; r < 3; r++) S.at(W + r * 0.38 * k, () => { for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8, PY = 0.82, x = gx + Math.cos(a) * 80, y = gy + Math.sin(a) * 80 * PY; img(E, "nag_05_tidal_wave", x, y, 368, 1.1, { rot: scrAng(a, PY), to: { x: gx + Math.cos(a) * 800, y: gy + Math.sin(a) * 800 * PY } }); } });
    } else {
      img(E, "tsk_11_roar_rings", gx, gy, 1440, 0.9, { ground: true, add: true, s0: 0.2, s1: 1.2 });
      img(E, "tsk_08_ground_ring", gx, gy, 1440, 0.7, { ground: true, add: true, s0: 0.3, s1: 1.3 });
      for (let i = 0; i < 4; i++) { const p = randIn(S); img(E, "tsk_12_embers_smoke", p.x, p.y, 512, 1.5, {}); }
      for (let i = 0; i < 8; i++) S.at(W + S.rnd(0, 0.5) * k, () => { const p = randIn(S); img(E, "tsk_07_fire_pillar", p.x, p.y, 368, 0.8, { bottom: true, add: true }); });
    }
  });
  S.at(W + 0.6, () => E.ui.hideBanner());
}

/** โล่ม่านน้ำค้างบนตัวบอส (boss_shield) — 1 อันต่อฉาก */
const shields = new WeakMap<Phaser.Scene, { im: Phaser.GameObjects.Image | null; bar: Phaser.GameObjects.Graphics; ev: () => void }>();
export function wbShieldFx(E: BossFxEngine, st: { hp: number; max: number; state: string; heal?: number }, pos: () => { x: number; y: number; h: number } | null, floatText: (x: number, y: number, t: string, c: string, ms: number) => void) {
  const scene = E.scene;
  let o = shields.get(scene);
  const clear = () => { if (!o) return; scene.events.off(Phaser.Scenes.Events.UPDATE, o.ev); o.im?.destroy(); o.bar.destroy(); shields.delete(scene); o = undefined; };
  if (st.state !== "up") {
    const p = pos();
    if (p && st.state === "broken") { E.flash(0.25, 0x9ff0ff); sparks(E, p.x, p.y - 70, 40, 190, 380); floatText(p.x, p.y - p.h - 20, "โล่แตก!", "#9ff0ff", 1600); }
    if (p && st.state === "healed") { img(E, "nag_12_heal_sparkle", p.x, p.y - p.h * 0.8, 352, 1.3, { add: true }); floatText(p.x, p.y - p.h - 20, `ไม่ทำลายโล่ → บอสฟื้น +${(st.heal ?? 0).toLocaleString("en-US")}`, "#9affc8", 2200); }
    clear();
    return;
  }
  if (!o) {
    const im = scene.textures.exists(KEY("nag_06_bubble_shield")) ? scene.add.image(0, 0, KEY("nag_06_bubble_shield")).setAlpha(0.75).setDepth(95000) : null;
    const bar = scene.add.graphics().setDepth(95001);
    const rec = { im, bar, ev: () => {} };
    rec.ev = () => {
      const p = pos(); if (!p) return;
      if (rec.im) { const w = 576; rec.im.setPosition(p.x, p.y - 70).setScale(w / rec.im.width * (1 + Math.sin(scene.time.now / 300) * 0.02)); }
      const cur = shields.get(scene)?.bar; if (!cur) return;
      const f = Math.max(0, (rec as any).hp / Math.max(1, (rec as any).max)), bw = 160, bx = p.x - bw / 2, by = p.y - p.h - 34;
      cur.clear().fillStyle(0x0b2a33, 0.85).fillRect(bx - 2, by - 2, bw + 4, 12).fillStyle(0x6fe8ff, 1).fillRect(bx, by, bw * f, 8);
    };
    scene.events.on(Phaser.Scenes.Events.UPDATE, rec.ev);
    shields.set(scene, rec);
    o = rec;
  }
  (o as any).hp = st.hp; (o as any).max = st.max;
}
export function clearWbShield(E: BossFxEngine) { wbShieldFx(E, { hp: 0, max: 1, state: "end" }, () => null, () => {}); }
