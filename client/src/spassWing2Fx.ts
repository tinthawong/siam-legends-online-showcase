// เอฟเฟกต์ปีกสายน้ำ (Siam Pass ฤดู 2 · แพ็ก siam_pass_s2_river wings/wing_fx_s2_reference.js wgBuild / wgFrame) วาดด้วย canvas 2D
// ปีกนิ่ง ไม่กระพือ · ภาพปีก = ซ้าย+ขวาประกอบแล้ว (tools/import_spass_s2.py · สองข้างซ้อนกันกลางหลัง 6%)
//   1 ออร่ารอบปีก 2 ชั้น (ภาพปีก ×1.10 เบลอ 20 สีหลัก / ×1.04 เบลอ 9 สีสว่าง · ADD) เต้นช้า ๆ
//   2 ปีกเรืองแสง (เงาเบลอ 12-22) + แสงหักเห 14 แถบ + แสงไล่ขึ้น + แถบแสงขาววิ่งผ่าน + แสงกลมที่บ่าปีก
//   3 ประกายดาวบนขอบปีก 10 จุดต่อข้าง
//   4 น้ำ: หยดน้ำจากขอบล่าง · ฟองอากาศลอยขึ้น · วงคลื่นที่พื้นใต้เท้า 3 วง (Sw2Sim + วาดแยก)
//   5 ปล่อยพลังน้ำทุก 4.2 วิ: วงคลื่นจากระดับไหล่ 2 ชั้น · ปีกสว่างวาบ · อนุภาคเพิ่ม · ละอองแตก 28 เม็ด
// หน่วยในแพ็ก: ปีกสูง ≈ 200 px · ที่นี่ S = ความสูงภาพ / 200 · ใช้ร่วม: ในเกม (spassWings2.ts) หน้าลองใส่ (ui/spassTry.ts) โปรไฟล์ (ui/profileWindow.ts)
import { SW2_COLOR_INFO, type Sw2Color } from "../../shared/spassWing";

const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const hasFilter = (g: CanvasRenderingContext2D) => "filter" in g && typeof g.filter === "string";
/** จังหวะปล่อยพลังน้ำ (วินาที) และเวลาจางของแสงวาบ */
export const SW2_PULSE_S = 4.2, SW2_PULSE_FADE = 1.1;
/** ความแรงแสงวาบ ณ เวลา t (1 = เพิ่งปล่อย · 0 = ไม่มี) */
export const sw2PulseAt = (t: number): number => { const ph = ((t % SW2_PULSE_S) + SW2_PULSE_S) % SW2_PULSE_S; return ph < SW2_PULSE_FADE ? 1 - ph / SW2_PULSE_FADE : 0; };
/** จุดบ่าปีก (สัดส่วนจากบนของภาพปีก · แพ็ก: จุดต่อด้านในราว 59%) */
export const SW2_SHOULDER_Y = 0.59;

export class Sw2Painter {
  readonly w: number; readonly h: number;
  /** ขอบเผื่อรอบภาพปีกของ main / ออร่า (px) · วางกึ่งกลางที่จุดเดียวกับภาพปีก */
  readonly padMain: number; readonly padAura: number;
  readonly main: HTMLCanvasElement;
  readonly aura1: HTMLCanvasElement; readonly aura2: HTMLCanvasElement;
  /** จุดขอบปีก [x, y] ต่อข้าง (0 ซ้าย 1 ขวา) · low = ขอบล่าง (ที่หยดน้ำหยด) */
  readonly edges: [number, number][][] = [[], []];
  readonly low: [number, number][][] = [[], []];
  readonly c: readonly [string, string, string];
  private lay: HTMLCanvasElement;
  private lastKey = "";
  private readonly S: number;

  constructor(readonly img: CanvasImageSource & { width: number; height: number }, color: Sw2Color, readonly pulse = true) {
    this.c = SW2_COLOR_INFO[color].c;
    const w = (this.w = img.width), h = (this.h = img.height), S = (this.S = h / 200);
    this.padMain = Math.ceil(30 * S);
    this.padAura = Math.ceil(h * 0.06 + 60 * S);
    this.main = canvas(w + this.padMain * 2, h + this.padMain * 2);
    this.lay = canvas(w, h);
    this.aura1 = this.mkAura(this.c[0], 20 * S, 1.1);
    this.aura2 = this.mkAura(this.c[1], 9 * S, 1.04);
    this.buildEdges();
  }

  /** ออร่า: ภาพปีกขยาย sc เท่า เบลอ blur แล้วเติมสีทั้งก้อน (แพ็ก mk()) */
  private mkAura(col: string, blur: number, sc: number): HTMLCanvasElement {
    const { img, w, h, padAura: P } = this, cv = canvas(w + P * 2, h + P * 2), g = cv.getContext("2d")!;
    const ww = w * sc, hh = h * sc, x = P + (w - ww) / 2, y = P + (h - hh) / 2;
    if (hasFilter(g)) { g.filter = `blur(${blur}px)`; g.drawImage(img, x, y, ww, hh); g.filter = "none"; }
    else { g.shadowColor = col; g.shadowBlur = blur; g.shadowOffsetX = 8000; g.drawImage(img, x - 8000, y, ww, hh); g.shadowColor = "transparent"; }   // ไม่มี filter: เงาเบลอแทน
    g.globalCompositeOperation = "source-in"; g.fillStyle = col; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = "source-over";
    return cv;
  }

  /** จุดขอบ (ทึบ > 140 และมีช่องโปร่งห่าง ~5 px) · ขอบล่าง = ใต้จุดโปร่งและอยู่ครึ่งล่าง (แพ็ก ed()) */
  private buildEdges() {
    const { w, h } = this, c = canvas(w, h), x = c.getContext("2d", { willReadFrequently: true })!;
    x.drawImage(this.img, 0, 0);
    const d = x.getImageData(0, 0, w, h).data, k = h / 460, st = Math.max(1, Math.round(4 * k)), nb = Math.max(1, Math.round(5 * k)), dn = Math.max(1, Math.round(6 * k));
    const A = (X: number, Y: number) => (X < 0 || Y < 0 || X >= w || Y >= h ? 0 : d[(Y * w + X) * 4 + 3]);
    for (let Y = 0; Y < h; Y += st) for (let X = 0; X < w; X += st) {
      if (A(X, Y) > 140 && (A(X - nb, Y) < 40 || A(X + nb, Y) < 40 || A(X, Y - nb) < 40 || A(X, Y + nb) < 40)) {
        const side = X < w / 2 ? 0 : 1;
        this.edges[side].push([X, Y]);
        if (A(X, Y + dn) < 40 && Y > h * 0.45) this.low[side].push([X, Y]);
      }
    }
  }

  /** ความโปร่งออร่าชั้น 1 / 2 ณ เวลา t (pl = แสงวาบ) */
  auraAlpha(t: number, pl: number): [number, number] {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.2), boost = 1 + pl * 1.2;
    return [Math.min(1, (0.26 + 0.14 * pulse) * boost), Math.min(1, (0.18 + 0.12 * pulse) * boost)];
  }
  /** แสงวาบที่ใช้จริง (painter แบบไม่มีปล่อยพลัง = 0) */
  pl(t: number): number { return this.pulse ? sw2PulseAt(t) : 0; }

  /** วาด main ใหม่ ณ เวลา t (วินาที · ปัดเป็นเฟรม 1/30) · คืน false ถ้าเฟรมเดิม */
  render(t: number): boolean {
    const key = (Math.round(t * 30) / 30).toFixed(3);
    if (key === this.lastKey) return false;
    this.lastKey = key;
    const { img, w, h, padMain: P, c, S } = this, pl = this.pl(t), pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    // ชั้นปีก + แสงภายใน (source-atop = อยู่ในรูปปีก)
    const q = this.lay.getContext("2d")!;
    q.globalCompositeOperation = "source-over"; q.globalAlpha = 1; q.clearRect(0, 0, w, h); q.drawImage(img, 0, 0);
    q.globalCompositeOperation = "source-atop";
    q.globalAlpha = 0.16;
    for (let s = 0; s < 14; s++) { const sy = (s * h) / 14, sh = h / 14 + 1, dx = Math.sin(t * 1.6 + s * 0.7) * 4 * S; q.drawImage(img, 0, sy, w, sh, dx, sy, w, sh); }   // แสงหักเห 14 แถบ
    q.globalAlpha = 0.22;
    const gy = ((t * 0.35) % 1) * h * 1.6 - h * 0.3, gr = q.createLinearGradient(0, gy + h * 0.3, 0, gy - h * 0.3);
    gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.5, c[1]); gr.addColorStop(1, "rgba(0,0,0,0)");
    q.fillStyle = gr; q.fillRect(0, 0, w, h);   // แสงไล่ขึ้น
    const sy2 = ((t * 0.45) % 1) * h * 1.8 - h * 0.4, sg = q.createLinearGradient(0, sy2 - 40 * S, 0, sy2 + 40 * S);
    sg.addColorStop(0, "rgba(255,255,255,0)"); sg.addColorStop(0.5, "rgba(255,255,255,.9)"); sg.addColorStop(1, "rgba(255,255,255,0)");
    q.globalAlpha = 0.55 + pl * 0.4; q.fillStyle = sg; q.fillRect(0, 0, w, h);   // แถบแสงขาววิ่งผ่าน
    if (pl > 0) { q.globalAlpha = pl * 0.5; q.fillStyle = c[1]; q.fillRect(0, 0, w, h); }   // ปีกสว่างวาบตอนปล่อยพลัง
    q.globalCompositeOperation = "source-over"; q.globalAlpha = 1;
    // main: ปีกเรืองแสง + แสงบ่า + ประกายดาว
    const g = this.main.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    g.clearRect(0, 0, this.main.width, this.main.height);
    g.save(); g.shadowColor = c[0]; g.shadowBlur = (12 + 10 * pulse + pl * 20) * S; g.drawImage(this.lay, P, P); g.restore();
    g.globalCompositeOperation = "lighter";
    for (const side of [-1, 1]) {
      const gx = P + w / 2 + side * w * 0.1, gyy = P + h * SW2_SHOULDER_Y, rr = (26 + pl * 30) * S, rg = g.createRadialGradient(gx, gyy, 0, gx, gyy, rr);
      rg.addColorStop(0, `rgba(255,255,255,${0.55 + 0.25 * pulse})`); rg.addColorStop(0.4, c[0]); rg.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = 0.6; g.fillStyle = rg; g.fillRect(gx - rr, gyy - rr, rr * 2, rr * 2);
    }
    for (const E of this.edges) {
      if (!E.length) continue;
      for (let k = 0; k < 10; k++) {
        const p = E[(k * 97 + Math.floor(t * 1.3 + k) * 31) % E.length], tw = Math.max(0, Math.sin(t * 5 + k * 1.7));
        if (tw < 0.3) continue;
        const px = P + p[0], py = P + p[1], r = (2 + tw * 5) * S;
        g.globalAlpha = tw; g.fillStyle = "#fff"; g.fillRect(px - r, py - 0.8 * S, 2 * r, 1.6 * S); g.fillRect(px - 0.8 * S, py - r, 1.6 * S, 2 * r);
        g.fillStyle = c[1]; g.beginPath(); g.arc(px, py, 1.8 * S, 0, 7); g.fill();
      }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    return true;
  }
}

// ---------- อนุภาคน้ำ (ข้อ 4-5) · พิกัดเป็นสัดส่วนของปีก (0..1 ตามความสูงปีก) วางกึ่งกลางปีก ----------
export interface Sw2Part { k: "drip" | "bub" | "spk" | "spl"; x: number; y: number; vx: number; vy: number; age: number; life: number; r: number }
/** ตัวจำลองอนุภาคน้ำต่อคน (หน่วย: ความสูงปีก = 1 · จุดกำเนิด = กึ่งกลางปีก) · max = จำนวนอนุภาคสูงสุด */
export class Sw2Sim {
  parts: Sw2Part[] = [];
  private acc = 0;
  private lastPl = 0;
  constructor(private max = 90) {}
  step(p: Sw2Painter, dt: number, t: number): void {
    dt = Math.min(0.1, Math.max(0, dt));
    const pl = p.pl(t), H = p.h, W = p.w, U = 1 / 200;   // U = 1 px ของแพ็ก (ปีกสูง ~200)
    const toX = (x: number) => (x - W / 2) / H, toY = (y: number) => (y - H / 2) / H;
    this.acc += (18 + pl * 90) * dt;
    while (this.acc >= 1) {
      this.acc -= 1;
      if (this.parts.length >= this.max) continue;
      const side = Math.random() < 0.5 ? 0 : 1, kind = Math.random(), sg = side ? 1 : -1;
      if (kind < 0.45 && p.low[side].length) { const e = p.low[side][(Math.random() * p.low[side].length) | 0]; this.parts.push({ k: "drip", x: toX(e[0]), y: toY(e[1]), vx: 0, vy: 10 * U, age: 0, life: 1.1, r: 2 * U }); }
      else if (p.edges[side].length) { const e = p.edges[side][(Math.random() * p.edges[side].length) | 0]; this.parts.push({ k: kind < 0.8 ? "bub" : "spk", x: toX(e[0]), y: toY(e[1]), vx: sg * (4 + Math.random() * 14) * U, vy: -(14 + Math.random() * 26) * U, age: 0, life: 1.2 + Math.random() * 1.2, r: (1.5 + Math.random() * 3) * U }); }
    }
    if (pl > 0.95 && this.lastPl <= 0.95) {   // ปล่อยพลัง: ละอองแตก 28 เม็ดจากระดับไหล่
      const sy = SW2_SHOULDER_Y - 0.5;
      for (let i = 0; i < 28; i++) { const a = Math.random() * Math.PI * 2, sp = (110 + Math.random() * 160) * U; this.parts.push({ k: "spl", x: 0, y: sy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7 - 40 * U, age: 0, life: 0.7 + Math.random() * 0.5, r: (2 + Math.random() * 2) * U }); }
    }
    this.lastPl = pl;
    this.parts = this.parts.filter((q) => {
      q.age += dt;
      if (q.k === "drip") q.vy += 260 * U * dt; else if (q.k === "spl") { q.vy += 220 * U * dt; q.vx *= 0.98; } else q.vx *= 0.98;
      q.x += q.vx * dt; q.y += q.vy * dt;
      return q.age < q.life && q.y < 1.4;
    });
  }
}

/** วาดอนุภาค + วงคลื่นลง canvas: กึ่งกลางปีก (cx, cy) สูง hh px บีบแนวนอน sx · feetY = ระดับเท้า (วงคลื่นพื้น) · back = ชั้นหลังตัว (วงคลื่นพื้น + ละอองตอนหันหน้า) */
export function drawSw2Water(g: CanvasRenderingContext2D, p: Sw2Painter, sim: Sw2Sim, t: number, cx: number, cy: number, hh: number, sx: number, feetY: number | null) {
  const c = p.c, pl = p.pl(t), k = hh / 200, prevA = g.globalAlpha, prevOp = g.globalCompositeOperation;
  g.save();
  if (feetY !== null) {   // วงคลื่นที่พื้น 3 วง
    g.strokeStyle = c[1]; g.lineWidth = Math.max(1, 2 * k);
    for (let i = 0; i < 3; i++) { const ph = (t * 0.5 + i / 3) % 1; g.globalAlpha = prevA * 0.35 * (1 - ph); g.beginPath(); g.ellipse(cx, feetY + 4 * k, (40 + ph * 120) * k, (10 + ph * 28) * k, 0, 0, 7); g.stroke(); }
  }
  g.globalCompositeOperation = "lighter";
  if (pl > 0) {   // วงคลื่นจากระดับไหล่
    const q = 1 - pl, sy = cy + (SW2_SHOULDER_Y - 0.5) * hh;
    for (let j = 0; j < 2; j++) { g.globalAlpha = prevA * pl * (j ? 0.5 : 0.9); g.strokeStyle = j ? c[0] : "#ffffff"; g.lineWidth = Math.max(1, (j ? 10 : 3) * k); g.beginPath(); g.ellipse(cx, sy, (30 + q * 260) * k, (12 + q * 110) * k, 0, 0, 7); g.stroke(); }
  }
  for (const q of sim.parts) {
    const f = q.age / q.life, a = Math.min(1, (1 - f) * 1.6), x = cx + q.x * hh * sx, y = cy + q.y * hh, r = Math.max(0.6, q.r * hh);
    if (q.k === "bub") { g.globalAlpha = prevA * a * 0.8; g.strokeStyle = c[1]; g.lineWidth = Math.max(0.6, 1.2 * k); g.beginPath(); g.arc(x + Math.sin(q.age * 6) * 2 * k, y, r, 0, 7); g.stroke(); g.fillStyle = "#fff"; g.fillRect(x - r * 0.4, y - r * 0.5, 1.5 * k, 1.5 * k); }
    else if (q.k === "drip") { g.globalAlpha = prevA * a; g.fillStyle = c[1]; g.beginPath(); g.ellipse(x, y, 2 * k, 3.5 * k, 0, 0, 7); g.fill(); g.fillStyle = "#fff"; g.fillRect(x - 0.5 * k, y - 2 * k, k, 1.5 * k); }
    else { g.globalAlpha = prevA * a; g.fillStyle = q.k === "spl" ? "#e8faff" : c[1]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  }
  g.restore();
  g.globalAlpha = prevA; g.globalCompositeOperation = prevOp;
}

/** วาดปีก (ออร่า 2 ชั้น + main) ลง canvas อื่น: กึ่งกลาง (cx, cy) สูง hh px บีบแนวนอน sx · fx = false วาดภาพปีกเฉย ๆ */
export function drawSw2On(g: CanvasRenderingContext2D, p: Sw2Painter, t: number, cx: number, cy: number, hh: number, sx: number, fx = true) {
  const k = hh / p.h, prevA = g.globalAlpha, prevOp = g.globalCompositeOperation;
  const put = (c: HTMLCanvasElement, pad: number) => { const ww = (p.w + pad * 2) * k, hhh = (p.h + pad * 2) * k; g.drawImage(c, cx - (ww * sx) / 2, cy - hhh / 2, ww * sx, hhh); };
  if (fx) {
    p.render(t);
    const [a1, a2] = p.auraAlpha(t, p.pl(t));
    g.globalCompositeOperation = "lighter"; g.globalAlpha = prevA * a1; put(p.aura1, p.padAura); g.globalAlpha = prevA * a2; put(p.aura2, p.padAura);
    g.globalCompositeOperation = prevOp; g.globalAlpha = prevA; put(p.main, p.padMain);
  } else { const ww = p.w * k; g.drawImage(p.img, cx - (ww * sx) / 2, cy - hh / 2, ww * sx, hh); }
  g.globalAlpha = prevA; g.globalCompositeOperation = prevOp;
}
