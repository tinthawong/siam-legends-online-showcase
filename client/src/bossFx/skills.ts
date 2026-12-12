// 9 ท่าสกิลบอสถ้ำกระจกมายา — เอฟเฟกต์ตามดีโม boss_skill_fx_demo.html (RUN.quake … RUN.nova)
// ภาพล้วน: วงเตือน/จังหวะมาจากแผนของ server (plan.shapes) · ใครโดนจริงมาจาก boss_skill_hit
// เวลาในไฟล์นี้เป็น "วินาทีของท่า" นับจาก startAt (server) — S.at() ข้ามจังหวะที่ผ่านไปแล้วตอนข้อความมาถึงช้า
import Phaser from "phaser";
import { BOSS_CFG, BOSS_PY as PY, BOSS_SKILL, type BossCastPlan, type BossShape, type BossShapePlan } from "../../../shared/bossSkills";
import { C, Cast, TAU, clamp, eo, hsl, pick, rnd, stripPts, type BossFxEngine, type Pal } from "./engine";
import { q } from "./quality";
import type { BossActor, BossSkillStartMsg } from "./types";

export const ELN = ["ไฟ", "น้ำ", "ลม", "ดิน", "แสง", "มืด"];
export const ELH = [12, 205, 150, 32, 52, 280];
export const ELKEY = ["fire", "water", "wind", "earth", "light", "dark"];
export const elementHue = (e: string) => ELH[Math.max(0, ELKEY.indexOf(e))];

export const FIRE: Pal = { h: () => rnd(8, 48), fl: 0xff8a2a, ring: [[44, 100, 75], [18, 100, 55]] };
export const PRISM: Pal = { h: () => rnd(0, 360), fl: 0xd8c2ff, ring: [[300, 100, 78], [190, 100, 66]] };

export interface SkillEnv {
  E: BossFxEngine; cast: Cast; msg: BossSkillStartMsg; plan: BossCastPlan; actor: BossActor | null;
  /** สุ่มด้วย seed ที่ server ส่ง (ทุกเครื่องเห็นเหมือนกัน) */
  rnd: (a: number, b: number) => number;
  /** วินาทีของท่า ณ ตอนข้อความมาถึง (ชดเชย latency) */
  elapsed: number;
  /** เท้าบอส (จุดกระแทก/ต้นรอยแยก) · อก · เหนือหัว (พิกัดโลก) */
  G: { x: number; y: number }; chest: { x: number; y: number }; head: { x: number; y: number }; H: number;
  /** เวลาที่ท่าถึงจังหวะแรก (วินาที) */
  hit0: number;
  hue: number;
  /** ทำที่เวลา sec ของท่า (ผ่านไปเกิน 0.15 วิแล้ว = ข้าม) */
  at(sec: number, fn: () => void): void;
  /** ท่าตีของบอส (ยืดเฟรมก่อนโดนให้พอดีเวลาเตือน) */
  atk(res: number, o?: { hits?: number[]; hold?: number; loop?: number }): void;
  /** วงเตือนของรูปทรงที่ i ตามแผน (res = วินาทีที่แถบเติมเต็ม ไม่ใส่ = ถึงจังหวะโดนแรกของรูปทรงนั้น) */
  tele(i: number, col: [number, number, number], res?: number): void;
  /** ตำแหน่งผู้เล่นตอนนี้ (พิกัดโลก · พญามกรบัว คำสาปตามตัว) */
  pos?(id: string): { x: number; y: number } | null;
}

const sec = (ms: number) => ms / 1000;
const shapeOf = <K extends BossShape["k"]>(p: BossShapePlan, k: K) => p.shape as Extract<BossShape, { k: K }>;
const hitSec = (p: BossShapePlan, j = 0) => sec(p.hits[j]?.at ?? 0);

type Skill = (S: SkillEnv) => void;
export const SKILLS: Record<string, Skill> = {
  /** ทุบพื้น: ค้อนเงื้อ → รอยแยกไฟวิ่งไปหาเป้า → ระเบิดเสาไฟ */
  quake(S) {
    const { E } = S, sh = S.plan.shapes[0], t = shapeOf(sh, "c"), h = hitSec(sh);
    S.atk(h); S.tele(0, [18, 95, 52]);
    E.tw("sy", 1.1, 0.65); E.tw("rot", -0.04, 0.65);
    S.at(h - 0.3, () => E.fissure(S.G.x, S.G.y, t.x, t.y, 0.3));
    S.at(h - 0.18, () => { E.tw("sy", 0.86, 0.08); E.tw("rot", 0.03, 0.08); E.later(0.1, () => { E.tw("sy", 1, 0.35); E.tw("rot", 0, 0.35); }); });
    S.at(h, () => E.impact(t.x, t.y, t.r, FIRE));
  },

  /** พายุค้อนหมุน: วงรอบตัวบอส โดน 2 จังหวะ (เริ่มหมุน / จบหมุน) */
  whirl(S) {
    const { E } = S, sh = S.plan.shapes[0], s = shapeOf(sh, "c"), h0 = hitSec(sh, 0), h1 = hitSec(sh, 1), T = h1 - h0, R = s.r, gx = s.x, gy = s.y;
    S.atk(h0, { loop: T }); S.tele(0, [22, 95, 52]);
    E.tw("sy", 0.94, 0.5);
    S.at(h0 - 0.3, () => { for (let i = 0; i < q(30, 12); i++) E.P({ x: gx + rnd(-R, R), y: gy + rnd(-30, 30), vx: rnd(-30, 30), vy: -rnd(20, 80), life: rnd(0.6, 1), s: rnd(2, 3), h: rnd(20, 45), drag: 0.5 }); });
    S.at(h0, () => {
      E.tw("sy", 1, 0.2);
      const a0 = rnd(0, TAU);
      // ตัวบอสหมุนเป็นแผ่นบาง (เฉพาะตอนไม่มีเฟรมท่าตีจริง)
      E.fx("none", T + 0.4, null, (o) => {
        if (!E.realAttack()) { E.bs.sx = o.t > T ? 1 : 0.45 + 0.55 * Math.abs(Math.cos(o.t * 11)); E.bs.rot = o.t > T ? 0 : Math.sin(o.t * 22) * 0.05; }
        if (o.t <= T) E.shake(5);
      });
      E.fx("overAdd", T, (g, o, p) => {
        const e = eo(Math.min(1, p)), sp = TAU * 2.3, r = R * 0.86;
        for (let k = 0; k < 3; k++) {
          const a = a0 + e * sp + k * TAU / 3;
          for (let j = 0; j < 11; j++) {
            const aa = a - j * 0.1, fa = (1 - j / 11) * (1 - Math.pow(p, 3));
            g.lineStyle((30 - j * 2.3) * (1 - p * 0.4), hsl(20 + j * 2.5, 100, j < 2 ? 88 : 56), 0.8 * fa);
            g.beginPath();
            for (let m = 0; m <= 2; m++) { const an = aa - 0.14 + 0.14 * m / 2; const px = gx + Math.cos(an) * r, py = gy + Math.sin(an) * r * PY; if (m) g.lineTo(px, py); else g.moveTo(px, py); }
            g.strokePath();
          }
          if (Math.random() < 0.9) for (let s = 0; s < q(2, 1); s++) E.P({ x: gx + Math.cos(a) * r, y: gy + Math.sin(a) * r * PY, vx: Math.cos(a + 1.6) * rnd(60, 200), vy: Math.sin(a + 1.6) * rnd(30, 120) - 60, g: 300, life: rnd(0.3, 0.6), s: rnd(2, 4), h: rnd(18, 48) });
        }
        if (Math.random() < 0.5) E.dust(gx, gy, 1, R);
        void o;
      });
      E.ring(gx, gy, R * 1.15, 0.5, C(30, 100, 70), 9);
      S.at(h1, () => { E.ring(gx, gy, R * 1.4, 0.5, C(44, 100, 78), 10); E.flash(0.25, 0xff9a3c); E.shake(12); });
    });
  },

  /** เศษหินร่วง: วงเตือนสุ่ม 7 จุด (จุดแรกใต้ผู้เล่น) หินไฟตกทีละก้อน */
  rock(S) {
    const { E } = S;
    S.atk(0.85);
    E.tw("sy", 1.07, 0.5); S.at(0.7, () => E.tw("sy", 1, 0.3));
    S.plan.shapes.forEach((sh, i) => {
      const c = shapeOf(sh, "c"), h = hitSec(sh), T = 0.35;
      S.tele(i, [24, 95, 52]);
      S.at(h - T, () => {
        E.fx("over", T, (g, o, p) => {
          const e = p * p, ry = c.y - (1 - e) * 560, sc = 0.5 + e * 0.5, rot = o.t * 9;
          g.fillStyle(0x000000, 0.33).fillEllipse(c.x, c.y, c.r * e, c.r * e * PY);   // เงาบนพื้นโตขึ้นตามหินใกล้ตก
          const poly = [[-30, -8], [-14, -30], [14, -26], [32, -2], [18, 26], [-18, 24]].map(([x, y]) => new Phaser.Math.Vector2(c.x + (x * Math.cos(rot) - y * Math.sin(rot)) * sc, ry + (x * Math.sin(rot) + y * Math.cos(rot)) * sc));
          g.fillStyle(0x4a4038, 1).fillPoints(poly, true);
          g.lineStyle(3, 0x1a1410, 1).strokePoints(poly, true);
          g.lineStyle(2.5, 0xff9a3c, 1).lineBetween(poly[1].x, poly[1].y, poly[2].x, poly[2].y);
        }, undefined).drawAdd = (g, o) => {   // หางไฟ (ไล่เฉดส้ม→โปร่ง) ชั้น ADD
          const ry = c.y - (1 - (o.t / T) ** 2) * 560;
          g.fillGradientStyle(0xffaa3c, 0xffaa3c, 0xff6414, 0xff6414, 0, 0, 0.9, 0.9);
          g.fillRect(c.x - 14, ry - 150, 28, 150);
        };
      });
      S.at(h, () => E.minImpact(c.x, c.y, c.r, FIRE));
    });
  },

  /** กรงเล็บฉีกปริซึม: ริ้วเฉียง 3 เส้น ลงห่างกัน 0.14 วิ */
  rake(S) {
    const { E } = S, shs = S.plan.shapes, h0 = hitSec(shs[0]);
    S.atk(h0, { hits: shs.slice(1).map((s) => hitSec(s)) });
    E.tw("ox", -24, 0.5); E.tw("rot", -0.05, 0.5);
    S.at(0.6, () => { E.tw("ox", 22, 0.1); E.tw("rot", 0.05, 0.1); E.later(0.6, () => { E.tw("ox", 0, 0.4); E.tw("rot", 0, 0.4); }); });
    shs.forEach((sh, k) => {
      const r = shapeOf(sh, "r");
      S.tele(k, [300, 85, 58]);
      S.at(hitSec(sh), () => slash(E, r.x, r.y, r.len, r.ang));
    });
  },

  /** คริสตัลพุ่งทะลุ: แนวผลึกพุ่งจากเท้าบอสไปหาผู้เล่น สีตามธาตุ */
  spike(S) {
    const { E } = S, sh = S.plan.shapes[0], r = shapeOf(sh, "r"), h = hitSec(sh), hue = S.hue;
    const sp = BOSS_SKILL.spike.spec, n = (sp.crystals as number) || 11, gap = sec((sp.crystalStaggerMs as number) || 50);
    const ang = S.plan.extra.ang ?? r.ang, bx = S.plan.extra.bx ?? S.G.x, y0 = S.plan.extra.by ?? S.G.y, len = r.len;
    S.atk(h); S.tele(0, [hue, 90, 55]);
    E.tw("sy", 1.08, 0.7);
    S.at(h - 0.2, () => { E.tw("sy", 0.92, 0.1); E.later(0.12, () => E.tw("sy", 1, 0.3)); });
    for (let i = 0; i < n; i++) {
      const dist = 90 + i * (len - 110) / Math.max(1, n - 1), x = bx + Math.cos(ang) * dist, y = y0 + Math.sin(ang) * dist * PY;
      const cw = S.rnd(40, 58), ch = S.rnd(120, 200) * (1 + i * 0.02);
      S.at(h + i * gap, () => {
        E.shake(4); E.shardBurst(x, y, q(8, 4), () => hue + rnd(-12, 12), 0.7); E.ring(x, y, 52, 0.35, C(hue, 100, 70), 5); E.coreFlash(x, y, 50, 0.2);
        if (i % 3 === 0) E.flash(0.12, hsl(hue, 100, 70));
        E.crystalPop(x, y, cw, ch, hue, 0.95);
        E.later(0.78, () => E.shardBurst(x, y - ch * 0.4, q(10, 5), () => hue + rnd(-14, 14), 0.8));
      });
    }
  },

  /** ปริซึมเปลี่ยนธาตุ: ลูกแก้ว 6 สีโคจรเข้าตัวบอสแล้วระเบิด + ป้ายประกาศ */
  shift(S) {
    const { E } = S, T = sec(BOSS_SKILL.shift.spec.windupMs), cx = S.chest.x, cy = S.chest.y;
    const fromI = Math.max(0, ELKEY.indexOf(S.plan.extra.fromElement ?? S.msg.element)), toI = Math.max(0, ELKEY.indexOf(S.plan.extra.toElement ?? ELKEY[(fromI + 1) % 6]));
    S.atk(T);
    E.bs.aura = hsl(ELH[fromI], 100, 60);
    E.fx("none", T, null, (_o, _dt, p) => { E.bs.auraA = 0.18 + 0.28 * p; }, Math.max(0, S.elapsed));
    E.tw("sy", 1.05, T);
    E.fx("overAdd", T, (g, o, p) => {
      const R = Math.max(14, 200 * (1 - eo(p))), sp = 3 + p * 10;
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + o.t * sp, x = cx + Math.cos(a) * R * 1.2, y = cy + Math.sin(a) * R * 0.5 - p * 18, hh = ELH[i];
        E.glow(x, y, 70, 70, hsl(hh, 100, 62), 0.9); E.glow(x, y, 24, 24, 0xffffff, 1);
        if (!q(false, E.parts.length % 2 === 0)) E.P({ x, y, vx: rnd(-20, 20), vy: rnd(-20, 20), life: 0.5, s: rnd(3, 6), ds: -5, h: hh, sa: 100, l: 65 });
      }
      const cr = 20 + 50 * p;
      E.glow(cx, cy, cr * 4, cr * 4, 0xffffff, 0.5 + 0.4 * p); E.glow(cx, cy, cr * 1.6, cr * 1.6, 0xffffff, 1);
    }, undefined, Math.max(0, S.elapsed));
    S.at(T, () => {
      E.elHue = ELH[toI];
      E.bs.aura = hsl(ELH[toI], 100, 60); E.bs.auraA = 0.7; E.twAura(0, 2.2);
      E.flash(0.55, hsl(ELH[toI], 100, 75)); E.shake(10); E.hitstop(0.05); E.speedlines(hsl(ELH[toI], 100, 75), 0.4);
      for (let i = 0; i < 6; i++) E.ring(S.G.x, S.G.y, 300 + i * 55, 0.9, C(ELH[(toI + i) % 6], 100, 66), 10 - i, i * 0.07);
      E.coreFlash(S.G.x, S.G.y, 200, 0.4);
      for (let i = 0; i < q(90, 40); i++) { const a = rnd(0, TAU), s = rnd(120, 420); E.P({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, drag: 1.4, life: rnd(0.6, 1.1), s: rnd(3, 7), h: ELH[(i + toI) % 6], sa: 100, l: 66 }); }
      E.ui.showBanner("ธาตุเปลี่ยน", `${ELN[fromI]} → ${ELN[toI]}`, "#" + hsl(ELH[toI], 100, 62).toString(16).padStart(6, "0"));
    });
  },

  /** สองกรงเล็บกระแทก: วงเตือนสองจุด (ลงห่าง 0.2 วิ) ผลึกรุ้งผุดรอบจุด */
  twin(S) {
    const { E } = S, shs = S.plan.shapes, h0 = hitSec(shs[0]), h1 = hitSec(shs[1]);
    S.atk(h0, { hits: [h1] });
    E.tw("sy", 1.12, 0.8);
    shs.forEach((sh, i) => {
      const c = shapeOf(sh, "c"), r = c.r;
      S.tele(i, [290, 90, 60]);
      S.at(hitSec(sh), () => {
        E.impact(c.x, c.y, r, PRISM, { hs: 0.09, sh: 24, cn: 16, deb: 40 });
        for (let k = 0; k < 8; k++) {
          const a = k / 8 * TAU + S.rnd(-0.2, 0.2);
          E.crystalPop(c.x + Math.cos(a) * r * 0.78, c.y + Math.sin(a) * r * 0.78 * PY, S.rnd(22, 32), S.rnd(70, 110), (k * 45) % 360, 0.7);
        }
      });
    });
    S.at(h0 + 0.02, () => { E.tw("sy", 0.84, 0.08); E.later(0.1, () => E.tw("sy", 1, 0.5)); });
    S.at(h1, () => { E.tw("sy", 0.88, 0.08); E.later(0.1, () => E.tw("sy", 1, 0.4)); });
  },

  /** ฝนคริสตัล: ทั้งฉากเป็นเขตอันตราย เหลือวงปลอดภัยเขียว ฝนลง 3 จังหวะ */
  rain(S) {
    const { E } = S, sh = S.plan.shapes[0], safe = S.plan.extra.safe ?? { x: shapeOf(sh, "a").sx, y: shapeOf(sh, "a").sy, r: shapeOf(sh, "a").sr };
    const T0 = sec(BOSS_SKILL.rain.spec.windupMs), last = hitSec(sh, Math.max(0, sh.hits.length - 1)), T1 = last - T0;
    S.atk(T0, { hold: T1 }); S.tele(0, [0, 90, 55], T0);
    E.safeZone(safe, T0 + T1 + 0.2, Math.max(0, S.elapsed));
    E.tw("sy", 1.07, 1.0); S.at(T0 + T1 + 0.1, () => E.tw("sy", 1, 0.3));
    // ผลึกพุ่งขึ้นเหนือไหล่บอส + หมอกม่วงทั้งจอค่อย ๆ เข้ม
    E.fx("overAdd", T0, (g, _o, p) => {
      for (let k = 0; k < q(3, 1); k++) {
        const hx = S.G.x + (Math.random() < 0.5 ? -1 : 1) * S.H * 0.3;
        E.P({ x: hx + rnd(-18, 18), y: S.G.y - S.H * 0.85 + rnd(-20, 20), vx: rnd(-30, 30), vy: -rnd(160, 380), g: -100, life: rnd(0.5, 0.9), s: rnd(3, 6), h: rnd(0, 360), sa: 100, l: 68 });
      }
      const v = E.scene.cameras.main.worldView;
      g.fillStyle(0xbe96ff, 0.12 * p).fillRect(v.x, v.y, v.width, v.height);
    }, undefined, Math.max(0, S.elapsed));
    S.at(T0 - 0.1, () => { E.flash(0.3, 0xd8c2ff); E.shake(6); });
    // ฝนตก: spawn ตามเวลา (ไม่ผูกเฟรมเรต) · ตกในวงปลอดภัย = หยุดเหนือพื้น + วงน้ำเขียว
    interface Drop { x: number; y: number; vx: number; vy: number; tx: number; ty: number; h: number; inside: boolean }
    const drops: Drop[] = [], bounds = BOSS_CFG.arena;
    let acc = 0;
    E.fx("overAdd", T0 + T1, (g, o) => {
      const dt = E.dt;
      if (o.t > T0 && o.t < T0 + T1 - 0.35) {
        acc += q(5, 2) * dt * 60;
        while (acc >= 1) {
          acc -= 1;
          const tx = rnd(bounds.x0 - 40, bounds.x1 + 40), ty = rnd(bounds.y0 - 30, bounds.y1 + 30), fall = 520;
          drops.push({ x: tx - 0.16 * fall, y: ty - fall, vx: 0.16 * 900, vy: 900, tx, ty, h: rnd(0, 360), inside: Math.hypot(tx - safe.x, (ty - safe.y) / PY) < safe.r * 1.02 });
        }
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]; d.x += d.vx * dt; d.y += d.vy * dt;
        const stop = d.inside ? d.ty - 70 : d.ty;
        if (d.y >= stop) {
          if (d.inside) {
            if (Math.random() < 0.5) { const sx = d.tx, sy = d.ty - 70; E.fx("overAdd", 0.25, (gg, _q, pp) => { gg.lineStyle(3, 0x8cffb4, 1 - pp); const rr = 10 + pp * 26; gg.strokeEllipse(sx, sy, rr * 2, rr, 24); }); }
          } else {
            E.shardBurst(d.tx, d.ty, q(3, 1), () => d.h, 0.35);
            E.P({ x: d.tx, y: d.ty, vy: -rnd(60, 160), life: 0.4, s: 10, ds: -18, h: d.h, sa: 100, l: 70 });
            if (Math.random() < 0.25) E.ring(d.tx, d.ty, 36, 0.3, C(d.h, 100, 70), 4);
          }
          drops.splice(i, 1); continue;
        }
        g.lineStyle(3.5, hsl(d.h, 100, 70), 0.85).lineBetween(d.x, d.y, d.x - d.vx * 0.05, d.y - d.vy * 0.05);
        g.fillStyle(hsl(d.h, 100, 86), 1).fillCircle(d.x, d.y, 3.2);
      }
    }, undefined, Math.max(0, S.elapsed));
  },

  /** ระเบิดแกนรุ้ง: ชาร์จที่อก (จอมืด บอสสั่น) แล้วระเบิดคลื่นรุ้งทั้งฉาก — ตัดชาร์จได้ (boss_skill_cancel "cut") */
  nova(S) {
    const { E } = S, sh = S.plan.shapes[0], s = shapeOf(sh, "c"), T = hitSec(sh), gx = s.x, gy = s.y, cx = S.chest.x, cy = S.chest.y;
    S.atk(T); S.tele(0, [285, 90, 60]);
    E.ui.setGauge(0, S.plan.extra.cutNeed ?? 1);
    E.fx("over", T, null, (o, _dt, p) => {   // ตัวจับพลังงานเข้าอก: อนุภาคไหลเข้า + มืดจอ + บอสสั่น
      E.setDark(0.5 * p); E.bs.jit = E.realAttack() ? 0 : p * 3.2;
      void o;
    }, Math.max(0, S.elapsed)).end = () => { E.setDark(0); E.bs.jit = 0; };
    E.fx("overAdd", T, (g, o, p) => {
      const rr = 14 + 54 * p;
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU + o.t * (1.5 + p * 4);
        g.lineStyle(3 + 5 * p, hsl(i * 30, 100, 65), 0.28 + 0.25 * p);
        g.lineBetween(cx + Math.cos(a) * rr * 0.5, cy + Math.sin(a) * rr * 0.5, cx + Math.cos(a) * (rr + 60 + 120 * p), cy + Math.sin(a) * (rr + 60 + 120 * p));
      }
      E.glow(cx, cy, rr * 4, rr * 4, 0xa064ff, 0.8); E.glow(cx, cy, rr * 2.4, rr * 2.4, hsl((o.t * 160) % 360, 100, 70), 0.9); E.glow(cx, cy, rr * 1.2, rr * 1.2, 0xffffff, 1);
      g.lineStyle(5, 0xffffff, 0.9).beginPath();
      for (let i = 0; i <= 28; i++) { const a = -Math.PI / 2 + TAU * p * i / 28; const px = cx + Math.cos(a) * (rr + 14), py = cy + Math.sin(a) * (rr + 14); if (i) g.lineTo(px, py); else g.moveTo(px, py); }
      g.strokePath();
      // อนุภาคไหลเข้าหาแกน (ตามเวลา ไม่ผูกเฟรมเรต)
      const n = q(7, 3) * E.dt * 60;
      for (let k = 0; k < n; k += 1) if (k + Math.random() < n) {
        const a = rnd(0, TAU), d = rnd(180, 440), x = cx + Math.cos(a) * d * 1.2, y = cy + Math.sin(a) * d * 0.6, sp = rnd(260, 520);
        E.P({ x, y, vx: (cx - x) / d * sp, vy: (cy - y) / d * sp, life: d / sp * 0.9, s: rnd(2, 5), h: rnd(0, 360), sa: 100, l: 70 });
      }
      if (o.t > 0.4 && Math.floor(o.t * 2) !== Math.floor((o.t - E.dt) * 2)) E.ring(cx, cy + 60, 140, 0.6, C(280, 100, 75), 4);
    }, undefined, Math.max(0, S.elapsed));
    E.tw("sy", 1.06, T);
    S.at(T, () => {
      E.ui.hideGauge(); E.setDark(0); E.bs.jit = 0;
      E.tw("sy", 0.84, 0.08); E.later(0.1, () => E.tw("sy", 1, 0.5));
      E.hitstop(0.12); E.shake(32); E.flash(1, 0xffffff); E.speedlines(0xffffff, 0.5); E.coreFlash(gx, gy, 420, 0.6);
      for (let i = 0; i < 6; i++) E.ring(gx, gy, 380 + i * 45, 1.0, C(i * 60, 100, 66), 14 - i * 1.5, i * 0.05);
      E.later(0.35, () => E.ring(gx, gy, 520, 0.9, C(300, 100, 80), 8)); E.later(0.7, () => E.ring(gx, gy, 600, 0.9, C(190, 100, 80), 6));
      const a0 = rnd(0, TAU);
      E.fx("overAdd", 1.1, (g, _o, p) => {
        const L = 640 * eo(Math.min(1, p * 2.2));
        for (let k = 0; k < 12; k++) {
          const a = a0 + k * TAU / 12 + p * 2.2, ex = gx + Math.cos(a) * L, ey = gy + Math.sin(a) * L * PY;
          g.lineStyle(34 * (1 - p) + 5, hsl(k * 30, 100, 62), (1 - p) * 0.85).lineBetween(gx, gy, ex, ey);
          g.lineStyle(10 * (1 - p) + 1, 0xffffff, (1 - p) * 0.8).lineBetween(gx, gy, ex, ey);
        }
      });
      E.cracks(gx, gy, 520, PRISM, q(30, 16)); E.crater(gx, gy, 200); E.shardBurst(cx, cy, q(90, 40), () => rnd(0, 360), 1.5);
      E.dust(gx, gy, q(28, 10), 300); E.embers(gx, gy, q(60, 20), PRISM);
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * TAU, dx = gx + Math.cos(a) * 170, dy = gy + Math.sin(a) * 170 * PY, hh = k * 30;
        E.crystalPop(dx, dy, 34, 100, hh, 0.9);
        E.later(0.8, () => E.shardBurst(dx, dy - 40, q(6, 3), () => hh, 0.8));
      }
    });
  },
};

/** ริ้วฉีกปริซึม 1 เส้น (หัวพุ่งจากปลายหนึ่งไปอีกปลาย หางไล่ตาม สีรุ้งไล่ตลอดเส้น) */
function slash(E: BossFxEngine, cx: number, cy: number, len: number, ang: number) {
  const dx = Math.cos(ang), dy = Math.sin(ang) * PY, x0 = cx - dx * len / 2, y0 = cy - dy * len / 2, x1 = cx + dx * len / 2, y1 = cy + dy * len / 2;
  E.shake(12); E.flash(0.18, 0xe8d0ff); E.hitstop(0.04);
  const PAL = [0xff4d6d, 0xffb347, 0xffe86b, 0x6bff9a, 0x5cc8ff, 0xb07bff];
  const colAt = (u: number) => {
    const f = clamp(u, 0, 1) * 5, i = Math.min(4, Math.floor(f)), t = f - i, a = PAL[i], b = PAL[i + 1];
    const m = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
    return (m(16) << 16) | (m(8) << 8) | m(0);
  };
  E.fx("overAdd", 0.5, (g, o, p) => {
    const gr = Math.min(1, o.t / 0.16), hd = eo(gr), tl = Math.max(0, hd - 0.62), al = p < 0.35 ? 1 : 1 - (p - 0.35) / 0.65;
    const N = 10;
    for (const [w, a] of [[64, 0.55], [30, 0.9]] as const) {
      for (let i = 0; i < N; i++) {
        const u0 = tl + (hd - tl) * i / N, u1 = tl + (hd - tl) * (i + 1) / N;
        g.lineStyle(w, colAt((u0 + u1) / 2), al * a).lineBetween(x0 + (x1 - x0) * u0, y0 + (y1 - y0) * u0, x0 + (x1 - x0) * u1, y0 + (y1 - y0) * u1);
      }
    }
    const bx = x0 + (x1 - x0) * hd, by = y0 + (y1 - y0) * hd, ax = x0 + (x1 - x0) * tl, ay = y0 + (y1 - y0) * tl;
    g.lineStyle(11, 0xffffff, al).lineBetween(ax + (bx - ax) * 0.35, ay + (by - ay) * 0.35, bx, by);
    if (gr < 1) for (let i = 0; i < q(5, 2); i++) E.P({ x: bx + rnd(-20, 20), y: by + rnd(-12, 12), vx: rnd(-160, 160), vy: rnd(-200, 60), g: 500, life: rnd(0.3, 0.7), s: rnd(3, 7), type: "s", rot: rnd(0, TAU), vr: rnd(-12, 12), h: rnd(0, 360), sa: 100, l: 70 });
  });
  E.fx("underAdd", 1.8, (g, _o, p) => {   // รอยค้างบนพื้น
    const al = p > 0.5 ? 1 - (p - 0.5) * 2 : 1;
    g.lineStyle(14, 0xffc8ff, 0.55 * al).lineBetween(x0, y0, x1, y1); g.lineStyle(3, 0xffffff, 0.9 * al).lineBetween(x0, y0, x1, y1);
  });
  for (let i = 0; i < q(10, 4); i++) { const t = rnd(0.2, 0.8); E.P({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, vx: rnd(-60, 60), vy: -rnd(80, 240), g: 300, life: rnd(0.7, 1.4), s: rnd(2, 4), h: rnd(0, 360), sa: 100, l: 72 }); }
}
// ใช้ stripPts ร่วมกับ engine (ไม่ใช้ในไฟล์นี้ แต่ export ไว้ให้ preview ตรวจ)
export { stripPts, pick };
