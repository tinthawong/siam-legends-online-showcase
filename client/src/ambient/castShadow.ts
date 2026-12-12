// เงาทอดยาวรูปทรงของ (แมพมีชีวิต · ค่าตั้ง CastShadowCfg ใน config.ts)
// ตัวช่วย Canvas2D ล้วน ไม่มี GameObject · เรียกครั้งเดียวตอนเข้าแมพเพื่ออบเงาลง canvas พื้น (ต่อเฟรม = 0)
// วิธี: วาดเฟรมของลง canvas ร่างเล็ก (ใช้ซ้ำ โตตามที่ต้องใช้) → ระบายทึบเป็นเงา (source-in) → เฉือน (shear) ลงพื้น
//
// คณิตการแปลง (y ของ canvas โตลงล่าง):
//   ในภาพร่าง (หลังคูณ scale และกลับด้านแล้ว) จุด (px, py) · จุดฐาน = (ax, ay)
//   ห่างจากฐานแนวนอน u = px - ax · สูงจากฐาน h = ay - py (เหนือฐาน = บวก)
//   ปลายทาง X = baseX + u + h·dx = px + py·(-dx) + (baseX - ax + ay·dx)
//           Y = baseY + h·dy     = px·0 + py·(-dy) + (baseY + ay·dy)
//   = transform(a=1, b=0, c=-dx, d=-dy, e=baseX - ax + ay·dx, f=baseY + ay·dy)
//   ตรวจ: จุดฐาน (ax, ay) → (baseX, baseY) · ยอดสูง h → (baseX + h·dx, baseY + h·dy) ตรงตาม CastShadowCfg
//   d = -dy ทำให้ภาพกลับหัวพับลงพื้น (ยอดไปทางทิศเงา) ซึ่งถูกต้อง · ใช้ g.transform (ต่อจากของเดิม) จึงเคารพ transform ที่ผู้เรียกตั้งไว้
//   กลับด้าน (flip): กลับในภาพร่างเลย แล้ว ax = (w - anchor.x)·scale
//   ขอบนุ่ม (blur > 0): ภาพร่างย่อ k เท่า (q = p·k) แล้วขยายกลับตอนเฉือน = a,c,d หารด้วย k · การเกลี่ยตอนขยายให้ขอบนุ่ม ~1–2 px (ไม่ใช้ ctx.filter)
//   ของสูงเกิน maxLen: บีบ dx, dy ตามสัดส่วน (เงายาวเท่า maxLen แต่ยังรูปทรงเดิม)
import type { CastShadowCfg } from "./config";

/** ขนาดภาพร่างสูงสุด (กันของใหญ่ผิดปกติกินหน่วยความจำ · ของจริงใหญ่สุด ~400px) */
const MAX_SCRATCH = 1024;
let scratch: HTMLCanvasElement | null = null;
let sctx: CanvasRenderingContext2D | null = null;
let releaseQueued = false;

/** คืนหน่วยความจำภาพร่าง (ใช้แค่ตอนอบเงาเข้าแมพ) · เรียกซ้ำได้ · ตั้งคิวคืนเองอัตโนมัติหลังลูปอบเงาจบ */
export function releaseCastShadowScratch(): void {
  releaseQueued = false;
  if (scratch) { scratch.width = 0; scratch.height = 0; }
  scratch = null; sctx = null;
}

/** canvas ร่างใช้ซ้ำ · โตเท่าที่ต้องใช้ระหว่างอบ แล้วคืนทิ้งหลังลูปจบ (setTimeout 0 = หลังงานซิงก์ของ drawMap) */
function scratchOf(w: number, h: number): CanvasRenderingContext2D | null {
  if (!scratch) {
    scratch = document.createElement("canvas");
    scratch.width = 1; scratch.height = 1;
    sctx = scratch.getContext("2d");
  }
  if (!releaseQueued) { releaseQueued = true; setTimeout(releaseCastShadowScratch, 0); }
  if (!sctx) return null;
  if (scratch.width < w || scratch.height < h) {
    // ตั้งขนาด = ล้างภาพ + รีเซ็ตสถานะ ctx
    scratch.width = Math.max(scratch.width, w);
    scratch.height = Math.max(scratch.height, h);
  }
  return sctx;
}

/** ของชนิดนี้ไม่ทำเงาทอด (อยู่ใน skip หรือขึ้นต้นด้วยรายการใน skip) */
export function castShadowSkip(kind: string, cfg: CastShadowCfg): boolean {
  for (const s of cfg.skip) if (s && (kind === s || kind.startsWith(s))) return true;
  return false;
}

/** วาดเงาทอดของของ 1 ชิ้นลง g · src+frame = ภาพของ (เช่นเฟรมใน atlas) · anchor = จุดฐานในพิกัดเฟรม (ตรงกับโลก baseX, baseY) */
export function drawCastShadow(
  g: CanvasRenderingContext2D,
  src: CanvasImageSource,
  frame: { x: number; y: number; w: number; h: number },
  anchor: { x: number; y: number },
  baseX: number,
  baseY: number,
  scale: number,
  flip: boolean,
  cfg: CastShadowCfg,
): void {
  if (!(frame.w > 0 && frame.h > 0 && scale > 0) || cfg.alpha <= 0) return;
  const dw = frame.w * scale, dh = frame.h * scale;
  if (dw > MAX_SCRATCH || dh > MAX_SCRATCH) return;
  // ย่อภาพร่าง k เท่าเพื่อขอบนุ่ม (blur 1 = ครึ่ง · 2 = หนึ่งในสาม)
  const k = cfg.blur > 0 ? 1 / (1 + cfg.blur) : 1;
  const qw = dw * k, qh = dh * k;
  const sw = Math.ceil(qw), sh = Math.ceil(qh);
  if (sw < 1 || sh < 1) return;
  const s = scratchOf(sw, sh);
  if (!s || !scratch) return;

  // 1) วาดเฟรมลงภาพร่าง (กลับด้านถ้า flip)
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalCompositeOperation = "source-over";
  s.globalAlpha = 1;
  s.imageSmoothingEnabled = true;
  s.clearRect(0, 0, sw, sh);
  if (flip) s.setTransform(-1, 0, 0, 1, qw, 0);
  s.drawImage(src, frame.x, frame.y, frame.w, frame.h, 0, 0, qw, qh);
  s.setTransform(1, 0, 0, 1, 0, 0);
  // 2) ระบายทึบเป็นเงา (คงรูปตามความโปร่งของภาพ)
  s.globalCompositeOperation = "source-in";
  s.fillStyle = cfg.color;
  s.fillRect(0, 0, sw, sh);
  s.globalCompositeOperation = "source-over";

  // 3) เฉือนลงพื้น (คณิตดูหัวไฟล์)
  const ax = (flip ? frame.w - anchor.x : anchor.x) * scale;
  const ay = anchor.y * scale;
  const lim = cfg.maxLen && ay > cfg.maxLen ? cfg.maxLen / ay : 1;
  const dx = cfg.dx * lim, dy = cfg.dy * lim;
  g.save();
  try {
    g.globalAlpha = cfg.alpha;
    g.globalCompositeOperation = "source-over";
    g.imageSmoothingEnabled = true;
    g.transform(1 / k, 0, -dx / k, -dy / k, baseX - ax + ay * dx, baseY + ay * dy);
    g.drawImage(scratch, 0, 0, sw, sh, 0, 0, sw, sh);
  } finally {
    g.restore();
  }
}
