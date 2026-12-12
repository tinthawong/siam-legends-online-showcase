// ชั้นน้ำ (แมพมีชีวิต): ประกายระยิบผิวน้ำ · ละอองหมอกน้ำตก + ฝอยน้ำกระเซ็นที่ฐาน · ฟองกระพริบบนแก่งน้ำ
// ใช้ AmbData (glints/falls/foam) ที่สร้างล่วงหน้า · พูล Image สร้างครั้งเดียว ไม่สร้าง/ทำลายต่อเฟรม · ไม่มี tween/timer (นับเวลาเองใน update)
// ทำงานเฉพาะในกรอบกล้อง (+ขอบ) · ข้อมูลว่าง = ไม่ทำอะไร
import type Phaser from "phaser";
import { AMB_DEPTH, byLevel } from "./types";
import type { AmbCtx, AmbLayer } from "./types";
import { AMB_TEX } from "./textures";

/** ขนาดช่องกริดสำหรับเลือกจุดประกายในจอ */
const CELL = 256;
/** ขอบเผื่อรอบจอ (px) */
const GLINT_PAD = 40;
const FALL_PAD = 120;
const FOAM_PAD = 40;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function createWater(ctx: AmbCtx): AmbLayer | null {
  const cfg = ctx.cfg.water;
  const data = ctx.data;
  if (!cfg || !data) return null;
  const { scene, level } = ctx;
  const glintPts = data.glints ?? [];
  const falls = data.falls ?? [];
  const foams = data.foam ?? [];
  if (!glintPts.length && !falls.length && !foams.length) return null;

  const BLEND_ADD = 1; // Phaser.BlendModes.ADD (ไม่ import ค่ารันไทม์ของ Phaser)
  const all: Phaser.GameObjects.Image[] = [];
  const mk = (key: string, add: boolean, tint: number, depth: number) => {
    const im = scene.add.image(0, 0, key).setVisible(false).setDepth(depth).setTint(tint);
    if (add) im.setBlendMode(BLEND_ADD);
    all.push(im);
    return im;
  };

  // ---------- (ก) ประกายผิวน้ำ ----------
  const cols = Math.max(1, Math.ceil(ctx.W / CELL));
  const rows = Math.max(1, Math.ceil(ctx.H / CELL));
  const buckets: number[][] = [];
  for (let i = 0; i < cols * rows; i++) buckets.push([]);
  for (let i = 0; i < glintPts.length; i++) {
    const p = glintPts[i];
    const cx = Math.min(cols - 1, Math.max(0, Math.floor(p[0] / CELL)));
    const cy = Math.min(rows - 1, Math.max(0, Math.floor(p[1] / CELL)));
    buckets[cy * cols + cx].push(i);
  }
  const nG = glintPts.length ? byLevel(cfg.glints, level) : 0;
  const gImg: Phaser.GameObjects.Image[] = [];
  const gT = new Float32Array(nG), gDur = new Float32Array(nG), gX = new Float32Array(nG), gY = new Float32Array(nG), gDrift = new Float32Array(nG);
  for (let i = 0; i < nG; i++) {
    // 1 ใน 4 เป็นประกายดาวระยิบ (แบบภาพตัวอย่าง) ที่เหลือเป็นเส้นแสงสั้น
    gImg.push(mk(i % 4 === 0 ? AMB_TEX.star : AMB_TEX.glint, true, cfg.glintColor, AMB_DEPTH.glint));
    gT[i] = -rnd(0, 1400); // เริ่มไม่พร้อมกัน (ติดลบ = รอ)
    gDur[i] = 1;
  }
  /** สุ่มจุดประกายที่อยู่ในจอ (+ขอบ) · -1 = หาไม่เจอ */
  const pickGlint = (v: Phaser.Geom.Rectangle): number => {
    const x0 = v.x - GLINT_PAD, y0 = v.y - GLINT_PAD, x1 = v.right + GLINT_PAD, y1 = v.bottom + GLINT_PAD;
    const cx0 = Math.max(0, Math.floor(x0 / CELL)), cx1 = Math.min(cols - 1, Math.floor(x1 / CELL));
    const cy0 = Math.max(0, Math.floor(y0 / CELL)), cy1 = Math.min(rows - 1, Math.floor(y1 / CELL));
    if (cx1 < cx0 || cy1 < cy0) return -1;
    for (let k = 0; k < 8; k++) {
      const cx = cx0 + Math.floor(Math.random() * (cx1 - cx0 + 1));
      const cy = cy0 + Math.floor(Math.random() * (cy1 - cy0 + 1));
      const b = buckets[cy * cols + cx];
      if (!b.length) continue;
      const pi = b[Math.floor(Math.random() * b.length)];
      const p = glintPts[pi];
      if (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1) return pi;
    }
    return -1;
  };
  const updGlints = (dt: number, v: Phaser.Geom.Rectangle) => {
    for (let i = 0; i < nG; i++) {
      const im = gImg[i];
      const was = gT[i];
      gT[i] += dt;
      if (gT[i] < 0) continue; // ยังรอ
      if (was < 0) {
        // ถึงเวลาเกิด: หาจุดในจอ
        const pi = pickGlint(v);
        if (pi < 0) { gT[i] = -rnd(250, 600); im.setVisible(false); continue; }
        gX[i] = glintPts[pi][0]; gY[i] = glintPts[pi][1];
        gDur[i] = rnd(450, 1000); gDrift[i] = rnd(2, 6); gT[i] = 0;
        if (i % 4 === 0) { const sc = rnd(0.5, 0.8); im.setScale(sc).setAngle(rnd(0, 45)); }
        else im.setScale(rnd(1.3, 2.4), rnd(1.0, 1.5));
        im.setAlpha(0).setVisible(true);
      }
      const k = gT[i] / gDur[i];
      if (k >= 1) { im.setVisible(false); gT[i] = -rnd(80, 700); continue; }
      im.setPosition(gX[i] + gDrift[i] * k, gY[i]).setAlpha(0.9 * Math.sin(Math.PI * k));
    }
  };

  // ---------- (ข) ละอองหมอกน้ำตก + ฝอยกระเซ็น ----------
  // หมอกเกิดใต้/ข้างจุดกระเซ็น (เหนือแอ่งน้ำสีเข้ม) ไม่ใช่บนฟองขาว (ขาวบนขาว = มองไม่เห็น) · ลอยออกข้างมากกว่าขึ้น
  const visFalls: number[] = []; // ใช้ซ้ำทุกเฟรม (ไม่สร้าง array ใหม่)
  let fallRR = 0;
  const nM = falls.length ? byLevel(cfg.mist, level) : 0;
  const mImg: Phaser.GameObjects.Image[] = [];
  const mT = new Float32Array(nM), mDur = new Float32Array(nM), mX = new Float32Array(nM), mY = new Float32Array(nM);
  const mVx = new Float32Array(nM), mVy = new Float32Array(nM), mS0 = new Float32Array(nM), mA = new Float32Array(nM), mRot = new Float32Array(nM);
  for (let i = 0; i < nM; i++) {
    mImg.push(mk(AMB_TEX.mist, false, cfg.mistColor, AMB_DEPTH.mist));
    mT[i] = -rnd(0, 2500);
    mDur[i] = 1;
  }
  // ฝอยน้ำกระเซ็น: จุดขาว (ADD) พุ่งออกจากจุดกระเซ็นเป็นวิถีโค้ง ตกลงน้ำสีฟ้าใน ~0.6 วิ (หยดในสายน้ำตกขาวมองไม่เห็น)
  // ลดการเคลื่อนไหว = ไม่มี (ขยับเร็ว)
  const nD = falls.length && !ctx.reduceMotion ? byLevel<number>([5, 14], level) : 0;
  const dImg: Phaser.GameObjects.Image[] = [];
  const dX0 = new Float32Array(nD), dY0 = new Float32Array(nD), dVx = new Float32Array(nD), dV0 = new Float32Array(nD), dG = new Float32Array(nD);
  const dT = new Float32Array(nD), dLife = new Float32Array(nD), dA = new Float32Array(nD), dWait = new Float32Array(nD);
  for (let i = 0; i < nD; i++) {
    dImg.push(mk(AMB_TEX.dot, true, 0xffffff, AMB_DEPTH.glint + 0.01));
    dWait[i] = rnd(0, 900);
    dLife[i] = -1; // -1 = ไม่ได้ใช้งาน
  }
  const nextFall = (): number => {
    if (!visFalls.length) return -1;
    fallRR = (fallRR + 1) % visFalls.length;
    return visFalls[fallRR];
  };
  const updFalls = (dt: number, v: Phaser.Geom.Rectangle) => {
    visFalls.length = 0;
    for (let i = 0; i < falls.length; i++) {
      const f = falls[i];
      if (f.x + f.w + FALL_PAD < v.x || f.x - FALL_PAD > v.right || f.y + f.h + FALL_PAD < v.y || f.y - FALL_PAD > v.bottom) continue;
      visFalls.push(i);
    }
    const sec = dt / 1000;
    // หมอก: ลอยขึ้น ขยายตัว จางหาย
    for (let i = 0; i < nM; i++) {
      const im = mImg[i];
      const was = mT[i];
      mT[i] += dt;
      if (mT[i] < 0) continue;
      if (was < 0) {
        const fi = nextFall();
        if (fi < 0) { mT[i] = -rnd(300, 800); im.setVisible(false); continue; }
        const f = falls[fi];
        const side = Math.random() - 0.5;
        mX[i] = f.splash[0] + side * f.w * 1.6;
        mY[i] = f.splash[1] + rnd(6, 40);
        mVx[i] = (side < 0 ? -1 : 1) * rnd(4, 14); mVy[i] = -rnd(4, 12);
        mDur[i] = rnd(1500, 3000); mA[i] = rnd(0.28, 0.45);
        mS0[i] = rnd(0.8, 1.4) * 1.3 * Math.max(0.6, Math.min(1.6, f.w / 110));
        mRot[i] = rnd(-0.3, 0.3);
        mT[i] = 0;
        im.setRotation(Math.random() * Math.PI * 2).setAlpha(0).setVisible(true);
      }
      const k = mT[i] / mDur[i];
      if (k >= 1) { im.setVisible(false); mT[i] = -rnd(50, 600); continue; }
      mX[i] += mVx[i] * sec; mY[i] += mVy[i] * sec;
      // เข้าเร็ว (20%) ออกช้า
      const env = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
      im.setPosition(mX[i], mY[i]).setScale(mS0[i] * (1 + 0.7 * k)).setAlpha(mA[i] * env).setRotation(im.rotation + mRot[i] * sec);
    }
    // ฝอยกระเซ็น: วิถีโค้ง y = y0 - v0·t + g·t²/2 · สูงสุด h px ในเวลา T: g = 8h/T² · v0 = 4h/T
    for (let i = 0; i < nD; i++) {
      const im = dImg[i];
      if (dLife[i] < 0) {
        dWait[i] -= dt;
        if (dWait[i] > 0) continue;
        const fi = nextFall();
        if (fi < 0) { dWait[i] = rnd(300, 800); continue; }
        const f = falls[fi];
        const T = rnd(0.45, 0.7), h = rnd(18, 40);
        dX0[i] = f.splash[0] + (Math.random() - 0.5) * f.w * 0.5;
        dY0[i] = f.splash[1] + rnd(-4, 6);
        dVx[i] = (Math.random() < 0.5 ? -1 : 1) * rnd(30, 60) / T;
        dG[i] = (8 * h) / (T * T); dV0[i] = (4 * h) / T;
        dT[i] = 0; dLife[i] = T; dA[i] = rnd(0.6, 0.85);
        im.setScale(rnd(0.25, 0.42)).setAlpha(0).setVisible(true);
      }
      dT[i] += sec;
      const tt = dT[i], k = tt / dLife[i];
      if (k >= 1) { im.setVisible(false); dLife[i] = -1; dWait[i] = rnd(0, 500); continue; }
      const env = Math.min(1, k / 0.1, (1 - k) / 0.25);
      im.setPosition(dX0[i] + dVx[i] * tt, dY0[i] - dV0[i] * tt + 0.5 * dG[i] * tt * tt).setAlpha(dA[i] * Math.max(0, env));
    }
  };

  // ---------- (ค) ฟองกระพริบบนแก่งน้ำ ----------
  const visFoam: number[] = [];
  const nF = foams.length ? byLevel<number>([6, 16], level) : 0;
  const fImg: Phaser.GameObjects.Image[] = [];
  const fT = new Float32Array(nF), fDur = new Float32Array(nF), fA = new Float32Array(nF), fS = new Float32Array(nF);
  for (let i = 0; i < nF; i++) {
    fImg.push(mk(i % 3 === 0 ? AMB_TEX.star : AMB_TEX.dot, true, 0xffffff, AMB_DEPTH.glint + 0.02));
    fT[i] = -rnd(0, 1500);
    fDur[i] = 1;
  }
  const updFoam = (dt: number, v: Phaser.Geom.Rectangle) => {
    visFoam.length = 0;
    for (let i = 0; i < foams.length; i++) {
      const r = foams[i];
      if (r[0] + r[2] + FOAM_PAD < v.x || r[0] - FOAM_PAD > v.right || r[1] + r[3] + FOAM_PAD < v.y || r[1] - FOAM_PAD > v.bottom) continue;
      visFoam.push(i);
    }
    for (let i = 0; i < nF; i++) {
      const im = fImg[i];
      const was = fT[i];
      fT[i] += dt;
      if (fT[i] < 0) continue;
      if (was < 0) {
        if (!visFoam.length) { fT[i] = -rnd(300, 800); im.setVisible(false); continue; }
        const r = foams[visFoam[Math.floor(Math.random() * visFoam.length)]];
        im.setPosition(r[0] + Math.random() * r[2], r[1] + Math.random() * r[3]);
        fDur[i] = rnd(800, 1600); fA[i] = rnd(0.3, 0.55); fS[i] = rnd(0.3, 0.7);
        fT[i] = 0;
        im.setAlpha(0).setVisible(true);
      }
      const k = fT[i] / fDur[i];
      if (k >= 1) { im.setVisible(false); fT[i] = -rnd(100, 900); continue; }
      const s = Math.sin(Math.PI * k);
      im.setAlpha(fA[i] * s).setScale(fS[i] * (0.7 + 0.3 * s));
    }
  };

  let dead = false;
  return {
    update(_time, dt, view) {
      if (dead) return;
      if (nG) updGlints(dt, view);
      if (nM || nD) updFalls(dt, view);
      if (nF) updFoam(dt, view);
    },
    destroy() {
      if (dead) return;
      dead = true;
      for (const im of all) im.destroy();
      all.length = 0; gImg.length = 0; mImg.length = 0; dImg.length = 0; fImg.length = 0;
      visFalls.length = 0; visFoam.length = 0;
    },
  };
}
