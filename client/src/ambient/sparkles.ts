// ประกายจุดเล็กกระพริบบนพื้นหญ้า (แมพมีชีวิต · ภาพตัวอย่างผู้ใช้ 2026-11-21) · ค่าตั้ง SparkleCfg ใน config.ts · จุดจาก AmbData.ground
// พูล Image byLevel(count) ชิ้น · แต่ละชิ้นสุ่มจุดในกรอบกล้อง (+ขอบ) แล้วติดค้างสว่างพร้อมระยิบ จางออก จบแล้วย้ายไปจุดใหม่ (ช่วงดับสั้น = เห็นพร้อมกันเยอะแบบภาพตัวอย่าง)
// คุมด้วยตัวนับเวลาเองใน update (ไม่สร้าง tween ต่อครั้ง · ไม่จองหน่วยความจำต่อเฟรม) · จุดแบ่งช่องตาราง 256px ไว้ตอนสร้าง หาจุดในจอเร็ว
import Phaser from "phaser";
import { AMB_DEPTH, byLevel } from "./types";
import type { AmbCtx, AmbLayer } from "./types";
import { AMB_TEX } from "./textures";

const CELL = 256;
/** ขอบเผื่อรอบกรอบกล้อง (px) */
const MARGIN = 40;
/** ขนาด texture ประกาย (textures.ts) */
const TEX_PX = 16;
/** ความกว้างแฉกประกาย = ขนาดจุด × ค่านี้ (แกนกลางเล็กเท่า cfg.size แฉกยื่นออก) */
const STAR_SPAN = 3;
const TAU = Math.PI * 2;

export function createSparkles(ctx: AmbCtx): AmbLayer | null {
  const cfg = ctx.cfg.sparkles;
  const ground = ctx.data?.ground;
  if (!cfg || !ground || !ground.length) return null;
  const n = byLevel(cfg.count, ctx.level);
  if (n <= 0) return null;
  const { scene, W, H } = ctx;
  const colors = cfg.colors.length ? cfg.colors : [0xffffff];
  const [zMin, zMax] = cfg.size;

  // แบ่งจุดลงช่องตาราง: start[c]..start[c+1] = ช่วงจุดของช่อง c ใน px/py
  const cols = Math.max(1, Math.ceil(W / CELL)), rows = Math.max(1, Math.ceil(H / CELL));
  const nc = cols * rows;
  const start = new Int32Array(nc + 1);
  const cellIdx = new Int32Array(ground.length);
  for (let i = 0; i < ground.length; i++) {
    const cx = Math.min(cols - 1, Math.max(0, Math.floor(ground[i][0] / CELL)));
    const cy = Math.min(rows - 1, Math.max(0, Math.floor(ground[i][1] / CELL)));
    const c = cy * cols + cx;
    cellIdx[i] = c;
    start[c + 1]++;
  }
  for (let c = 0; c < nc; c++) start[c + 1] += start[c];
  const fill = start.slice(0, nc);
  const px = new Float32Array(ground.length), py = new Float32Array(ground.length);
  for (let i = 0; i < ground.length; i++) { const k = fill[cellIdx[i]]++; px[k] = ground[i][0]; py[k] = ground[i][1]; }

  // พูลประกาย · t < 0 = รอ (ซ่อน) · 0..dur = กำลังกระพริบ
  const imgs: Phaser.GameObjects.Image[] = [];
  const t = new Float32Array(n), dur = new Float32Array(n), peak = new Float32Array(n), base = new Float32Array(n), spin = new Float32Array(n), ph = new Float32Array(n);
  const on = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    // NORMAL: จุดขาวบนดินน้ำตาล/หญ้าเข้มเห็นชัดกว่า ADD
    imgs.push(scene.add.image(0, 0, AMB_TEX.star).setBlendMode(Phaser.BlendModes.NORMAL).setDepth(AMB_DEPTH.sparkle).setVisible(false));
    t[i] = -Math.random() * 1200;
  }

  // ช่วงช่องตารางที่ทับกรอบกล้อง (คำนวณครั้งเดียวต่อเฟรม เฉพาะเฟรมที่มีประกายต้องหาจุดใหม่)
  let rangeAt = -1, c0 = 0, c1 = -1, r0 = 0, r1 = -1, total = 0;
  let vl = 0, vt = 0, vr = 0, vb = 0;
  const prepRange = (time: number, view: Phaser.Geom.Rectangle) => {
    if (rangeAt === time) return;
    rangeAt = time;
    vl = view.x - MARGIN; vt = view.y - MARGIN; vr = view.x + view.width + MARGIN; vb = view.y + view.height + MARGIN;
    c0 = Math.max(0, Math.floor(vl / CELL)); c1 = Math.min(cols - 1, Math.floor(vr / CELL));
    r0 = Math.max(0, Math.floor(vt / CELL)); r1 = Math.min(rows - 1, Math.floor(vb / CELL));
    total = 0;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) total += start[r * cols + c + 1] - start[r * cols + c];
  };
  /** สุ่มจุดในกรอบกล้อง · ได้ดัชนีจุด หรือ -1 */
  const pick = (): number => {
    if (total <= 0) return -1;
    for (let a = 0; a < 4; a++) {
      let k = Math.floor(Math.random() * total), idx = -1;
      for (let r = r0; r <= r1 && idx < 0; r++) {
        for (let c = c0; c <= c1; c++) {
          const cell = r * cols + c, cnt = start[cell + 1] - start[cell];
          if (k < cnt) { idx = start[cell] + k; break; }
          k -= cnt;
        }
      }
      // ช่องตารางล้นกรอบได้ ตรวจซ้ำว่าจุดอยู่ในกรอบจริง
      if (idx >= 0 && px[idx] >= vl && px[idx] <= vr && py[idx] >= vt && py[idx] <= vb) return idx;
    }
    return -1;
  };

  let dead = false;
  return {
    update(time, dt, view) {
      if (dead) return;
      for (let i = 0; i < n; i++) {
        const img = imgs[i];
        t[i] += dt;
        if (!on[i]) {
          if (t[i] < 0) continue;
          prepRange(time, view);
          const idx = pick();
          // ไม่มีจุดในจอ = ซ่อนไว้ ลองใหม่อีกสักพัก
          if (idx < 0) { t[i] = -300 - Math.random() * 300; continue; }
          const size = zMin + (zMax - zMin) * Math.random();
          base[i] = (size * STAR_SPAN) / TEX_PX;
          dur[i] = 1400 + Math.random() * 1600;
          peak[i] = 0.85 + Math.random() * 0.15;
          spin[i] = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 12);
          ph[i] = Math.random() * TAU;
          img.setPosition(px[idx], py[idx]).setTint(colors[(Math.random() * colors.length) | 0]).setAngle(Math.random() * 45).setAlpha(0).setScale(0).setVisible(true);
          on[i] = 1;
          t[i] = 0;
          continue;
        }
        const p = t[i] / dur[i];
        if (p >= 1) {
          on[i] = 0;
          img.setVisible(false);
          t[i] = -100 - Math.random() * 400;
          continue;
        }
        // เข้าเร็ว/ออกเร็ว (12%) ช่วงกลางค้างสว่าง + ระยิบ (ไม่ดับ ต่ำสุด 25%) · ขนาดยุบนิดตอนระยิบ
        const fade = p < 0.12 ? p / 0.12 : p > 0.88 ? (1 - p) / 0.12 : 1;
        const tw = 0.5 + 0.5 * Math.cos(TAU * p * 2.5 + ph[i]);
        img.setAlpha(peak[i] * fade * (0.25 + 0.75 * tw));
        img.setScale(base[i] * (0.45 + 0.55 * fade) * (0.75 + 0.25 * tw));
        img.angle += spin[i] * dt * 0.001;
      }
    },
    destroy() {
      if (dead) return;
      dead = true;
      for (const im of imgs) im.destroy();
      imgs.length = 0;
    },
  };
}
