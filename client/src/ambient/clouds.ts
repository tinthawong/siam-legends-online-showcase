// เงาเมฆก้อนใหญ่ลอยผ่านพื้น (แมพมีชีวิต · ภาพตัวอย่างผู้ใช้ 2026-11-21) · ค่าตั้ง CloudCfg ใน config.ts
// Image ไม่กี่ก้อน (byLevel) ย้อมสีเข้ม alpha ต่ำ ใต้ของแบน/ตัวละคร · เลื่อนตามทิศลม หลุดขอบโลกแล้ววนกลับอีกฝั่ง
// ไม่สร้าง/ทำลายอะไรต่อเฟรม · นอกกรอบกล้อง = ซ่อน (ยังเลื่อนต่อ) · ไม่มี shader ใช้ได้ทั้ง WebGL/Canvas
import Phaser from "phaser";
import { AMB_DEPTH, byLevel } from "./types";
import type { AmbCtx, AmbLayer } from "./types";
import { AMB_TEX, ambCloudTinted } from "./textures";

/** ขนาด texture เมฆ (textures.ts) */
const TEX_PX = 256;

/** สุ่มแบบกำหนดผลได้ (เมฆเริ่มที่เดิมทุกครั้งที่เข้าแมพเดียวกัน) */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hashStr = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

interface Cloud { img: Phaser.GameObjects.Image; x: number; y: number; /** ระยะเผื่อขอบ = ครึ่งเส้นทแยง (หมุนแล้วไม่หลุดกรอบ) */ m: number; /** หมุนช้า ๆ เรเดียน/วินาที */ rs: number }

export function createClouds(ctx: AmbCtx): AmbLayer | null {
  const cfg = ctx.cfg.clouds;
  if (!cfg) return null;
  const { scene, W, H } = ctx;
  // Canvas renderer: setTint ใช้ไม่ได้ → ใช้ภาพเมฆที่ย้อมสีไว้แล้ว · วาดภาพใหญ่ด้วย CPU แพง = จำนวนเท่าระดับต่ำเสมอ
  const isCanvas = scene.sys.game.renderer.type === Phaser.CANVAS;
  const n = isCanvas ? byLevel(cfg.count, "low") : byLevel(cfg.count, ctx.level);
  if (n <= 0) return null;
  const tex = isCanvas ? ambCloudTinted(scene, cfg.tint) : AMB_TEX.cloud;
  // ไม่มีภาพย้อมสี (สร้างไม่ได้) บน Canvas = ไม่มีเมฆ ดีกว่าเมฆขาว
  if (isCanvas && tex === AMB_TEX.cloud) return null;
  const rnd = seeded(hashStr(ctx.mapId) ^ 0x9e3779b9);
  const slow = ctx.reduceMotion ? 0.5 : 1;
  const rad = (cfg.dir * Math.PI) / 180;
  // px ต่อมิลลิวินาที
  const vx = (Math.cos(rad) * cfg.speed * slow) / 1000;
  const vy = (Math.sin(rad) * cfg.speed * slow) / 1000;
  const [sMin, sMax] = cfg.size;

  const clouds: Cloud[] = [];
  for (let i = 0; i < n; i++) {
    const L = sMin + (sMax - sMin) * rnd();
    const ratio = 1 + 0.4 * rnd();
    const sx = L / TEX_PX, sy = L / ratio / TEX_PX;
    // กระจายทั่วแมพ: x แบ่งช่องเท่า ๆ กัน · y ใช้อัตราส่วนทอง (ไม่เรียงเป็นแถว)
    const x = ((i + 0.15 + 0.7 * rnd()) / n) * W;
    const y = (((i * 0.618 + 0.2 * rnd()) % 1) * 0.9 + 0.05) * H;
    const img = scene.add.image(x, y, tex);
    if (!isCanvas) img.setTint(cfg.tint);
    img
      .setAlpha(cfg.alpha * (0.85 + 0.3 * rnd()))
      .setBlendMode(Phaser.BlendModes.NORMAL)
      .setDepth(AMB_DEPTH.cloud)
      .setScale(sx, sy)
      .setRotation(rnd() * Math.PI * 2);
    clouds.push({ img, x, y, m: L * 0.72, rs: (rnd() - 0.5) * 0.004 * slow });
  }

  let dead = false;
  return {
    update(_time, dt, view) {
      if (dead) return;
      const vl = view.x, vt = view.y, vr = view.x + view.width, vb = view.y + view.height;
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        c.x += vx * dt;
        c.y += vy * dt;
        const m = c.m;
        // หลุดขอบโลก (+ขนาดก้อน) = วนไปโผล่อีกฝั่ง ตำแหน่งแกนขวางสุ่มใหม่
        if (vx < 0 && c.x < -m) { c.x = W + m; c.y = -m * 0.5 + Math.random() * (H + m); }
        else if (vx > 0 && c.x > W + m) { c.x = -m; c.y = -m * 0.5 + Math.random() * (H + m); }
        if (vy < 0 && c.y < -m) { c.y = H + m; c.x = -m * 0.5 + Math.random() * (W + m); }
        else if (vy > 0 && c.y > H + m) { c.y = -m; c.x = -m * 0.5 + Math.random() * (W + m); }
        const vis = c.x + m > vl && c.x - m < vr && c.y + m > vt && c.y - m < vb;
        if (vis) {
          c.img.x = c.x; c.img.y = c.y;
          c.img.rotation += c.rs * dt * 0.001;
          if (!c.img.visible) c.img.setVisible(true);
        } else if (c.img.visible) c.img.setVisible(false);
      }
    },
    destroy() {
      if (dead) return;
      dead = true;
      for (const c of clouds) c.img.destroy();
      clouds.length = 0;
    },
  };
}
