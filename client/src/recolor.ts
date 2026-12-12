// เปลี่ยนสีผมและสีตาของ sprite ตัว base โดยคงแสงเงาเดิม
import { eyeRampOf, hairRampOf, type Look, type RGB } from "../../shared/appearance";

function hsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

/** ขอบบน/ล่างของตัวละครในภาพ (รองรับทั้งกรอบ 48 และ 64 และท่าที่ตัวขยับขึ้นลง) */
function spriteBounds(d: ImageData): { top: number; bottom: number } {
  const { width: W, height: H, data } = d;
  let top = -1, bottom = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (data[(y * W + x) * 4 + 3]) { if (top < 0) top = y; bottom = y; break; }
  return { top: Math.max(0, top), bottom: Math.max(0, bottom) };
}

/** ใบหน้า (พิกเซลผิวช่วงหัว): ขอบซ้าย/ขวา/คาง · หันหลัง = ไม่เจอ */
function faceBox(d: ImageData, spriteTop: number): { minX: number; maxX: number; chin: number } | null {
  const { width: W, height: H, data } = d;
  let minX = W, maxX = -1, chin = -1;
  for (let y = spriteTop + 8; y <= spriteTop + 26 && y < H; y++) for (let x = 0; x < W; x++) {
    const k = (y * W + x) * 4;
    if (!data[k + 3] || !(data[k] > data[k + 1] && data[k + 1] > data[k + 2])) continue;
    const [, sat, l] = hsl(data[k], data[k + 1], data[k + 2]);
    if (sat > 0.2 && l > 0.45) { if (x < minX) minX = x; if (x > maxX) maxX = x; chin = y; }
  }
  return chin >= 0 && maxX > minX ? { minX, maxX, chin } : null;
}

const spriteTop0 = (d: ImageData): number => spriteBounds(d).top;

const FEMALE_HAIR_PALETTE: readonly (readonly [number, number, number])[] = [
  [46, 45, 53], [47, 47, 53], [48, 47, 54], [51, 50, 57], [54, 53, 57], [51, 52, 55],   // เทา-น้ำเงินกลาง
  [16, 16, 36], [17, 17, 35], [18, 18, 36], [19, 18, 37], [10, 10, 23],                 // น้ำเงินเข้ม (เงา)
  [24, 23, 46], [28, 28, 43], [31, 31, 44], [33, 33, 54],                                // น้ำเงินม่วงกลาง
  [92, 91, 104], [70, 69, 82], [99, 103, 117],                                                           // ไฮไลต์
];
const isFemaleHairRgb = (r: number, g: number, b: number): boolean => {
  for (const p of FEMALE_HAIR_PALETTE) { const dr = r - p[0], dg = g - p[1], db = b - p[2]; if (dr * dr + dg * dg + db * db <= 40) return true; }
  return false;
};

/** ผม = ก้อนสีเข้มโทนน้ำเงินเทาขนาดใหญ่ที่เริ่มจากบนหัว ตัดที่แนวเอว
 *  ตัว base 48px: หัวแถว 2, เท้าแถว 45 → ผมต้องเริ่มก่อนแถว 14 (หัว+12), เอวที่แถว 34 (เท้า−11) */
export function hairMask(d: ImageData, eyes: Set<number>, torsoGuard = false, female = false): Set<number> {
  const { width: W, height: H, data } = d;
  const { top: spriteTop, bottom } = spriteBounds(d);
  // ตัวหญิง (สไปรต์อาชีพ): ผมยาวกว่า/ถูกผ้าคาดหัวแบ่งเป็นหลายก้อน → เริ่มนับก้อนผมได้ลึกกว่า · ตัดที่สะโพก · ก้อนผอมยาวเฉียง (ปืนยาว/ไม้เท้า) ไม่ใช่ผม
  const hairStart = spriteTop + (female ? 27 : 12), waist = bottom - (female ? 4 : 11);
  const ok = (i: number) => {
    if (data[i * 4 + 3] === 0 || eyes.has(i)) return false; // ตาไม่นับเป็นผม แม้จะอยู่ติดคิ้ว
    if (female) {   // ตัวหญิง: เทียบชุดสีผมตรง ๆ (ไม่เดาจากโทนสี) + ไฮไลต์เทากลางบริเวณหัว (ที่ชุดสีไม่ครอบคลุม)
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
      if (isFemaleHairRgb(r, g, b)) return true;
      const lum = (r + g + b) / 3;
      return ((i / W) | 0) < spriteTop + 24 && Math.max(r, g, b) - Math.min(r, g, b) <= 26 && b >= r - 3 && lum >= 60 && lum <= 150;
    }
    const [h, s, l] = hsl(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    if (l < 0.05 || l > 0.55) return false; // เส้นขอบดำสนิท / สีสว่าง
    return (h >= 200 && h <= 310) || s < 0.1;
  };
  const face = female ? faceBox(d, spriteTop) : null;
  const seen = new Uint8Array(W * H);
  const mask = new Set<number>();
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || !ok(start)) continue;
    const comp: number[] = [];
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      comp.push(i);
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const n = ny * W + nx;
          if (!seen[n] && ok(n)) { seen[n] = 1; stack.push(n); }
        }
    }
    const top = Math.min(...comp.map((i) => (i / W) | 0));
    if (female) {
      let x0 = W, x1 = 0, y1 = 0;
      for (const i of comp) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y > y1) y1 = y; }
      const bw = x1 - x0 + 1, bh = y1 - top + 1;
      const nearHead = !!face && x0 >= face.minX - 14 && x1 <= face.maxX + 14 && y1 <= face.chin + 16;   // ช่อผมเส้นบางข้างหน้า (หนา 2–3 พิกเซล) อยู่ใกล้หัว · ปืนยาว/ไม้เท้าเฉียงยาวไม่ใช่
      const thin = comp.length / Math.max(bw, bh) < 4.5;   // บาง (ช่อผม/เส้นอาวุธ)
      const gunLike = !!face && top > face.chin + 2;   // เริ่มต่ำกว่าคาง = ลำปืน/ไม้เท้าพาดอก ไม่ใช่ช่อผม (ช่อผมเริ่มที่ระดับหัว)
      if (bh > 48 || (thin && (!nearHead || gunLike))) continue;   // บางต้องอยู่ใกล้หัว (ช่อผม/แถบผมเหนือผ้าคาด)
    }
    if (comp.length >= 12 && top < hairStart) for (const i of comp) if (((i / W) | 0) < waist) mask.add(i);
  }
  if (female && mask.size && !torsoGuard) {   // เส้นผมที่ลงสีดำสนิท (เท่าเส้นขอบ): ก้อนดำ "หนา" (มีเพื่อนบ้านดำ/ผมรอบตัวอย่างน้อย 6 จาก 8 ไม่ติดช่องโปร่งใส) ในช่วงหัว = เนื้อผม · เส้นขอบบาง 1 พิกเซลไม่เข้าเงื่อนไข
    const black = (i: number) => data[i * 4 + 3] > 0 && data[i * 4] <= 6 && data[i * 4 + 1] <= 6 && data[i * 4 + 2] <= 6;
    const limit = spriteTop + 32;
    const thick = new Set<number>();
    for (let i = 0; i < W * H; i++) {
      const y = (i / W) | 0, x = i % W;
      if (y >= limit || y < 1 || x < 1 || x >= W - 1 || mask.has(i) || eyes.has(i) || !black(i)) continue;
      let like = 0, clear = false;
      for (let dy = -1; dy <= 1 && !clear; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const n = i + dy * W + dx;
        if (!data[n * 4 + 3]) { clear = true; break; }
        if (mask.has(n) || black(n)) like++;
      }
      if (!clear && like >= 6) thick.add(i);
    }
    const seenT = new Set<number>();
    for (const start of thick) {
      if (seenT.has(start)) continue;
      const comp: number[] = [], st = [start]; seenT.add(start);
      while (st.length) {
        const i = st.pop()!; comp.push(i);
        const x = i % W;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          if (x + dx < 0 || x + dx >= W) continue;
          const n = i + dy * W + dx;
          if (thick.has(n) && !seenT.has(n)) { seenT.add(n); st.push(n); }
        }
      }
      if (comp.length >= 8) for (const i of comp) mask.add(i);
    }
  }
  if (torsoGuard) {   // ชุดสีเข้มติดผม (ดาบคู่หญิง: เสื้อดำโทนเดียวกับผม): ใต้คางผมเอาเฉพาะเส้นผมด้านนอกหน้า ไม่แตะกลางลำตัว (ชุด)
    const fb = faceBox(d, spriteTop);
    if (fb) {
      const cx = (fb.minX + fb.maxX) / 2, keep = (fb.maxX - fb.minX) / 2 + 2, chin = fb.chin;
      for (const i of [...mask]) if (((i / W) | 0) > chin + 1 && Math.abs((i % W) + 0.5 - cx - 0.5) < keep) mask.delete(i);
    }
  }
  return mask;
}

/** ม่านตา = พิกเซลในช่วงหัวที่ไม่ใช่ผิวหรือเส้นขอบ และอยู่ติดกับตาขาว */
export function eyeMask(d: ImageData): Set<number> {
  const { width: W, height: H, data } = d;
  let top = 0;
  outer: for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3]) { top = y; break outer; }
  const px = (i: number) => hsl(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  const opaque = (i: number) => data[i * 4 + 3] > 0;
  const sclera = (i: number) => { const [h, , l] = px(i); return opaque(i) && l > 0.72 && h >= 160 && h <= 240; };
  const lo = top + 10, hi = Math.min(H - 1, top + 20);
  const inBand = (y: number) => y >= lo && y <= hi;
  const iris = (i: number) => {
    if (!opaque(i)) return false;
    const [h, s, l] = px(i);
    if (l < 0.12 || l > 0.68) return false;           // เส้นขอบ/รูม่านตาดำสนิท หรือตาขาว
    return !(s > 0.25 && (h < 40 || h > 340));          // ไม่ใช่ผิว
  };
  // ตาขาวในช่วงหัว
  const whites: [number, number][] = [];
  for (let y = lo; y <= hi; y++) for (let x = 0; x < W; x++) if (sclera(y * W + x)) whites.push([x, y]);
  const nearWhite = (x: number, y: number, r: number) =>
    whites.some(([wx, wy]) => Math.max(Math.abs(wx - x), Math.abs(wy - y)) <= r);

  // เริ่มจากพิกเซลตาที่ติดตาขาว แล้วลามไปพิกเซลตาที่ต่อกัน ภายในระยะ 3 ช่องจากตาขาว
  const mask = new Set<number>();
  const stack: number[] = [];
  for (let y = lo; y <= hi; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (iris(i) && nearWhite(x, y, 1)) { mask.add(i); stack.push(i); }
    }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % W, y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, n = ny * W + nx;
        if (nx < 0 || nx >= W || !inBand(ny) || mask.has(n)) continue;
        if (iris(n) && nearWhite(nx, ny, 3)) { mask.add(n); stack.push(n); }
      }
  }
  return mask;
}

/** มาสก์ที่คิดไว้แล้วของภาพต้นฉบับหนึ่งภาพ: ตำแหน่งพิกเซล + ความสว่างเดิม (ขึ้นกับภาพต้นฉบับเท่านั้น ไม่ขึ้นกับสีที่เลือก) */
interface Mask { idx: Int32Array; l: Float32Array; lo: number; hi: number }
interface Masks { eyes: Mask; hair: Mask }
const maskCache = new WeakMap<object, Masks>();   // ภาพต้นฉบับ (base/walk/punch/…) → มาสก์ (ผู้เล่นหน้าใหม่ที่สีต่างกันใช้ซ้ำ ไม่ต้องหาตา/ผมใหม่)
let maskComputes = 0;
/** จำนวนครั้งที่คิดมาสก์จริง (เทสต์/วัดผลเรียกดู) */
export const recolorStats = () => ({ maskComputes });

function toMask(d: ImageData, set: Set<number>): Mask {
  const idx = Int32Array.from(set), l = new Float32Array(idx.length), data = d.data;
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < idx.length; k++) { const i = idx[k]; l[k] = hsl(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])[2]; if (l[k] < lo) lo = l[k]; if (l[k] > hi) hi = l[k]; }
  return { idx, l, lo, hi };
}

function applyRamp(d: ImageData, m: Mask, [dark, lite]: [RGB, RGB]) {
  if (!m.idx.length) return;
  const data = d.data, span = m.hi - m.lo || 1;
  for (let k = 0; k < m.idx.length; k++) {
    const i = m.idx[k], t = (m.l[k] - m.lo) / span;
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(dark[c] + (lite[c] - dark[c]) * t);
  }
}

/** ข้อมูลพิกเซลเดิมของภาพต้นฉบับ (อ่านจากภาพครั้งเดียว ไม่ต้อง drawImage + getImageData ซ้ำทุกสีที่เลือก — การอ่านพิกเซลกลับจาก canvas ช้าที่สุดตอนสร้างตัวละครหน้าใหม่) */
const pixelCache = new WeakMap<object, Uint8ClampedArray>();
/** พิกเซลสุดท้ายของ canvas ที่ recolorSprite คืนไป (ให้ skinCanvas สร้างภาพผิวจากข้อมูลนี้โดยไม่ต้องอ่านกลับจาก canvas อีกรอบ — ห้ามแก้ค่า) */
const finalPixels = new WeakMap<object, Uint8ClampedArray>();
export const recolorPixels = (cv: object): Uint8ClampedArray | undefined => finalPixels.get(cv);

/** สร้างภาพใหม่จากภาพ base ตามสีผม/สีตาที่เลือก */
export function recolorSprite(src: CanvasImageSource & { width: number; height: number }, look: Look): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = src.width; cv.height = src.height;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  const hairRamp = hairRampOf(look.hair);
  const eyeRamp = eyeRampOf(look.eyes);
  let px = pixelCache.get(src);
  if (!px) {
    try {
      ctx.drawImage(src, 0, 0);
      px = new Uint8ClampedArray(ctx.getImageData(0, 0, cv.width, cv.height).data);
    } catch { return cv; }   // Safari: ภาพยังไม่พร้อม/อ่านพิกเซลไม่ได้ (InvalidStateError) = คืนภาพเท่าที่วาดได้ ไม่เปลี่ยนสี (เดิมพังทั้งตัวละคร · OBT 2026-11-02)
    pixelCache.set(src, px);
    if (!hairRamp && !eyeRamp) { finalPixels.set(cv, px); return cv; }   // ไม่เปลี่ยนสี: ภาพที่วาดไว้แล้วใช้ได้เลย
  } else if (!hairRamp && !eyeRamp) { ctx.drawImage(src, 0, 0); finalPixels.set(cv, px); return cv; }
  const d = new ImageData(new Uint8ClampedArray(px), cv.width, cv.height);   // สำเนา: ภาพต้นฉบับที่จำไว้ไม่ถูกแก้
  let m = maskCache.get(src);
  if (!m) {   // หาตาก่อน แล้วกันออกจากผม (หาจากภาพต้นฉบับก่อนเปลี่ยนสี) · ผลขึ้นกับภาพต้นฉบับอย่างเดียว จึงเก็บไว้ใช้กับทุกสีที่เลือก
    maskComputes++;
    const eyes = eyeMask(d);
    m = { eyes: toMask(d, eyes), hair: toMask(d, hairMask(d, eyes)) };
    maskCache.set(src, m);
  }
  if (hairRamp) applyRamp(d, m.hair, hairRamp);
  if (eyeRamp) applyRamp(d, m.eyes, eyeRamp);
  ctx.putImageData(d, 0, 0);
  finalPixels.set(cv, d.data);
  return cv;
}

/** เปลี่ยนสีผม/ตาของภาพ 1 ช่อง (ImageData) ในที่เดิม — ใช้กับแผ่นสไปรต์อาชีพที่ตัดเป็นช่อง cell×cell (ไม่มี cache: หาตา→ผมใหม่ทุกช่อง เพราะหัวอยู่คนละตำแหน่งต่อท่า) */
export function recolorCellData(d: ImageData, look: Look, torsoGuard = false): void {
  const hairRamp = hairRampOf(look.hair), eyeRamp = eyeRampOf(look.eyes);
  if (!hairRamp && !eyeRamp) return;
  const eyes = classEyeMask(d, look.gender === "female");
  const hair = hairMask(d, eyes, torsoGuard, look.gender === "female");
  const hm = toMask(d, hair), em = toMask(d, eyes);   // อ่านความสว่างจากพิกเซลเดิมทั้งคู่ก่อนแก้สี
  if (hairRamp) applyRamp(d, hm, hairRamp);
  if (eyeRamp) applyRamp(d, em, eyeRamp);
}

/** ตาของสไปรต์อาชีพ: ตาเล็กมาก (ม่านตาเทา/น้ำเงินเข้ม 1–2 พิกเซลข้างตาขาว) และอาจมีผ้าคาดหัวสีขาวอยู่ใกล้ — eyeMask ของ base หลงไปจับผ้าคาดหัว/จับไม่เจอ
 *  จึงใช้ตำแหน่งแทน: ยอดหัว = แถวบนสุดของผม → ตาอยู่ราว ยอดหัว+13..+19 · เอาเฉพาะพิกเซลเทา/น้ำเงินกลาง ๆ (ไม่ใช่ผิว ไม่ใช่เส้นขอบดำ ไม่ใช่ตาขาว/ผ้าขาว ไม่ใช่ผม) ที่ติดผิว
 *  ท่าหันหลังไม่มีหน้า → ไม่เจอพิกเซลตา = ไม่เปลี่ยนอะไร */
export function classEyeMask(d: ImageData, female = false): Set<number> {
  const { width: W, height: H, data } = d;
  const out = new Set<number>();
  const hair = hairMask(d, new Set<number>());
  let top = H;
  for (const i of hair) top = Math.min(top, Math.floor(i / W));   // ยอดหัว (ไม่ใช้ยอดภาพ: อาวุธ/ไม้เท้าอาจยื่นเหนือหัว)
  if (top >= H) return out;
  const isSkin = (i: number) => { if (!data[i * 4 + 3]) return false; const [, s, l] = hsl(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]); return data[i * 4] > data[i * 4 + 1] && data[i * 4 + 1] > data[i * 4 + 2] && s > 0.25 && l > 0.45; };
  /** ติดหน้า = ผิว หรือ ตาขาว (ขาว/ครีมสว่างความอิ่มตัวต่ำ) */
  const faceCtx = (i: number) => { if (isSkin(i)) return true; if (!data[i * 4 + 3]) return false; const [, st, l] = hsl(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]); return l > 0.74 && st < 0.5; };
  for (let y = top + 13; y <= Math.min(H - 2, top + 19); y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (!data[i * 4 + 3] || hair.has(i) || isSkin(i)) continue;
    const [, sat, l] = hsl(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    if (sat >= 0.4 || l < 0.2 || l > 0.74 || data[i * 4 + 2] < data[i * 4] - 20) continue;   // เทา/น้ำเงินกลาง ๆ เท่านั้น
    if (faceCtx(i - 1) || faceCtx(i + 1) || faceCtx(i - W) || faceCtx(i + W) || faceCtx(i - W - 1) || faceCtx(i - W + 1) || faceCtx(i + W - 1) || faceCtx(i + W + 1)) out.add(i);
  }
  // รูม่านตา/ขนตาสีเข้มที่ติดม่านตา (ไม่ใช่เส้นขอบดำสนิท l<.05 และไม่ใช่ผม) ก็เปลี่ยนสีด้วย ให้เห็นสีตาชัดขึ้น
  for (const i of [...out]) for (const j of [i - 1, i + 1, i - W, i + W]) {
    if (out.has(j) || !data[j * 4 + 3] || hair.has(j) || isSkin(j)) continue;
    const [, , l] = hsl(data[j * 4], data[j * 4 + 1], data[j * 4 + 2]);
    if (l >= 0.05 && l < 0.26 && Math.floor(j / W) >= top + 13 && Math.floor(j / W) <= top + 19) out.add(j);
  }
  { const fb = female ? faceBox(d, spriteTop0(d)) : null; if (female && (!fb || fb.maxX - fb.minX < 7)) out.clear(); }   // ตัวหญิง: หันหลัง/ไม่เห็นหน้า = ไม่มีตา (กันติ่งหู/ต่างหูถูกย้อมเป็นสีตา)
  if (female && out.size) {   // ตัวหญิง: ตัดจุดตาที่หลงอยู่ไกลแถวตา (ติ่งหู/ต่างหู/เงาแก้ม) · เก็บเฉพาะก้อนใกล้ก้อนตาหลัก
    const seenE = new Set<number>(), comps: { px: number[]; cy: number }[] = [];
    for (const start of out) {
      if (seenE.has(start)) continue;
      const px: number[] = [], st = [start]; seenE.add(start);
      while (st.length) {
        const i = st.pop()!; px.push(i); const x = i % W;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if ((!dx && !dy) || x + dx < 0 || x + dx >= W) continue;
          const n = i + dy * W + dx;
          if (out.has(n) && !seenE.has(n)) { seenE.add(n); st.push(n); }
        }
      }
      comps.push({ px, cy: px.reduce((a, p) => a + ((p / W) | 0), 0) / px.length });
    }
    const main = comps.reduce((a, c) => (c.px.length > a.px.length ? c : a), comps[0]);
    if (main.px.length >= 4) for (const c of comps) if (Math.abs(c.cy - main.cy) > 3 || c.px.length < 2) for (const p of c.px) out.delete(p);
  }
  return out;
}
