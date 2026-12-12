// ปีกนิ่ง ไม่กระพือ · เอฟเฟกต์อยู่บนตัวปีกเท่านั้น (ไม่มีอนุภาค/หมอก/สายฟ้า/วงยันต์):
//   1 แสงวิ่งผ่านปีก (source-atop) · 2 เรืองสีประจำปีก (เงาเบลอ เต้นตามจังหวะ) · 3 แสงหักเห 14 แถบ โปร่ง 16%
//   4 ออร่ารอบปีก 2 ชั้น (×1.10 เบลอ 20 / ×1.04 เบลอ 9 · ADD) + แสงไล่ขึ้นในตัวปีก 22% + แสงกลมที่อัญมณีบ่า · 5 ดาววิบวับบนขอบปีก 10 จุดต่อข้าง
// ใช้ร่วม: ในเกม (spassWings.ts: 1 ชุดต่อสี วาดใหม่ครั้งเดียวต่อเฟรม ทุกคนที่ใส่สีเดียวกันใช้ภาพเดียวกัน) และหน้าลองใส่ (ui/spassWingTry.ts)
// หน่วยในแพ็ก: ปีกสูง 232 px · ที่นี่ S = ความสูงภาพ / 232
import { SPW_COLOR_INFO, type SpwColor } from "../../shared/spassWing";

const hx = (c: string, a: number) => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const hasFilter = (g: CanvasRenderingContext2D) => "filter" in g && typeof g.filter === "string";
/** กึ่งกลางอัญมณีบ่าปีกในภาพครึ่งซ้าย (สัดส่วน · แพ็ก layFront (sd<0?.8:.2)*iw, .4*ih) */
const GEM_X = 0.8, GEM_Y = 0.4;

function star(g: CanvasRenderingContext2D, x: number, y: number, s: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 8; i++) { const rr = i % 2 ? s * 0.35 : s * 1.6, a = r + (i * Math.PI) / 4; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}

export interface SpwLayers {
  /** เรืองรอบปีก (ภาพนิ่ง · วาดก่อนปีก แบบปกติ · ความโปร่งเต้นด้วย glowAlpha) */
  halo: HTMLCanvasElement;
  /** ปีก + แสงวิ่ง/หักเห/ไล่ขึ้น/อัญมณี/ดาว (วาดใหม่ทุกครั้งที่เรียก render) */
  main: HTMLCanvasElement;
  /** ออร่ารอบปีก (ภาพนิ่ง · วาดทับปีกแบบ ADD · ความโปร่งเต้นด้วย auraAlpha) */
  aura: HTMLCanvasElement;
}

export class SpwPainter implements SpwLayers {
  readonly halo: HTMLCanvasElement;
  readonly main: HTMLCanvasElement;
  readonly aura: HTMLCanvasElement;
  /** ขอบเผื่อรอบภาพปีก (px) ของ main / halo+aura · ภาพทั้ง 3 วางกึ่งกลางที่จุดเดียวกัน */
  readonly padMain: number; readonly padAura: number;
  readonly w: number; readonly h: number;
  /** ปิดแสงหักเห (ข้อ 3) เมื่อเครื่องช้า (แพ็ก: FPS ตกให้ตัดข้อนี้ก่อน) */
  refraction = true;
  private rise: HTMLCanvasElement;
  private edges: [number, number][][] = [[], []];
  private c0: string; private c1: string;
  private lastT = NaN;

  constructor(readonly img: CanvasImageSource & { width: number; height: number }, color: SpwColor) {
    const { main, light } = SPW_COLOR_INFO[color];
    this.c0 = main; this.c1 = light;
    const w = (this.w = img.width), h = (this.h = img.height), S = h / 232;
    this.padMain = Math.ceil(18 * S);
    this.padAura = Math.ceil(h * 0.06 + 44 * S);
    this.main = canvas(w + this.padMain * 2, h + this.padMain * 2);
    this.rise = canvas(w, h);
    this.halo = canvas(w + this.padAura * 2, h + this.padAura * 2);
    this.aura = canvas(w + this.padAura * 2, h + this.padAura * 2);
    this.buildStatic(S);
    this.buildEdges();
  }

  /** ภาพนิ่ง: เงาเรืองสีหลัก (ข้อ 2 · เบลอกลาง 12-22) และออร่า 2 ชั้น (ข้อ 4) */
  private buildStatic(S: number) {
    const { img, w, h, padAura: P } = this;
    const g = this.halo.getContext("2d")!;
    g.shadowColor = this.c0; g.shadowBlur = 17 * S; g.shadowOffsetX = 8000;
    g.drawImage(img, P - 8000, P); g.drawImage(img, P - 8000, P);
    g.shadowColor = "transparent"; g.shadowBlur = 0; g.shadowOffsetX = 0;
    const a = this.aura.getContext("2d")!, cx = P + w / 2, cy = P + h / 2, filt = hasFilter(a);
    for (const [sc, bl, al] of [[1.1, 20, 0.32], [1.04, 9, 0.22]] as const) {
      const ww = w * sc, hh = h * sc;
      a.globalAlpha = al;
      if (filt) { a.filter = `blur(${bl * S}px) saturate(1.6) brightness(.9)`; a.drawImage(img, cx - ww / 2, cy - hh / 2, ww, hh); a.filter = "none"; }
      else { a.shadowColor = this.c0; a.shadowBlur = bl * S; a.shadowOffsetX = 8000; a.drawImage(img, cx - ww / 2 - 8000, cy - hh / 2, ww, hh); a.shadowColor = "transparent"; a.shadowBlur = 0; a.shadowOffsetX = 0; }   // เบราว์เซอร์ไม่มี filter: เงาเบลอสีหลักแทน
    }
    a.globalAlpha = 1;
  }

  /** จุดขอบปีกจริงต่อข้าง (แพ็ก edges(): ทึบ > 140 และมีช่องโปร่งห่าง 4 px · สเกลตามขนาดภาพ) */
  private buildEdges() {
    const { w, h } = this, c = canvas(w, h), x = c.getContext("2d", { willReadFrequently: true })!;
    x.drawImage(this.img, 0, 0);
    const d = x.getImageData(0, 0, w, h).data, k = h / 366, st = Math.max(1, Math.round(3 * k)), nb = Math.max(1, Math.round(4 * k));
    const A = (X: number, Y: number) => (X < 0 || Y < 0 || X >= w || Y >= h ? 0 : d[(Y * w + X) * 4 + 3]);
    for (let Y = 0; Y < h; Y += st) for (let X = 0; X < w; X += st) if (A(X, Y) > 140 && (A(X - nb, Y) < 40 || A(X + nb, Y) < 40 || A(X, Y - nb) < 40 || A(X, Y + nb) < 40)) this.edges[X < w / 2 ? 0 : 1].push([X, Y]);
  }

  /** ความโปร่งของเรือง/ออร่า ณ เวลา t (วินาที) */
  static glowAlpha(t: number) { return 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t * 3)); }
  static auraAlpha(t: number) { return 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.2)); }

  /** วาดภาพ main ใหม่ ณ เวลา t (วินาที) · คืน false ถ้าเวลาเดิม (ไม่ต้องอัปโหลดภาพใหม่) */
  render(t: number): boolean {
    if (t === this.lastT) return false;
    this.lastT = t;
    const { img, w, h, padMain: P, c0, c1 } = this, S = h / 232, hw = w / 2;
    const g = this.main.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    g.clearRect(0, 0, this.main.width, this.main.height);
    g.translate(P, P);
    g.drawImage(img, 0, 0);
    // 1) แสงวิ่งผ่านปีก (บนลงล่างวนช้า ๆ แต่ละข้างเหลื่อมกัน) + สีหลักเต้นทับเบา ๆ · เฉพาะพิกเซลปีก
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    g.globalCompositeOperation = "source-atop";
    for (const side of [0, 1]) {
      const x0 = side ? hw : 0, band = (((t * 0.55 + (side ? 0.15 : 0)) % 1.6) - 0.3) * h;
      const gr = g.createLinearGradient(x0, band - 90 * S, x0 + hw * 0.4, band + 90 * S);
      gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,240,.35)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.fillRect(x0, 0, hw, h);
    }
    g.fillStyle = c0; g.globalAlpha = 0.04 + pulse * 0.08; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
    // 3) แสงหักเห: ปีกซ้ำ 14 แถบแนวนอน เลื่อนตาม sin เวลา โปร่ง 16% (อยู่ในรูปปีก)
    if (this.refraction) {
      const N = 14, sh = img.height / N, filt = hasFilter(g);
      g.globalAlpha = 0.16; if (filt) g.filter = "brightness(1.3)";
      for (let i = 0; i < N; i++) { const dx = Math.sin(t * 4 + i * 0.9) * 4 * S; g.drawImage(img, 0, i * sh, img.width, sh + 1, dx, (i * h) / N, w, h / N + 1); }
      if (filt) g.filter = "none";
      g.globalAlpha = 1;
    }
    // 4b) แสงไล่ขึ้นในตัวปีก (gradient สีสว่างเลื่อนจากล่างขึ้นบน · source-in · 22% ADD)
    const r = this.rise.getContext("2d")!;
    r.globalCompositeOperation = "source-over"; r.clearRect(0, 0, w, h); r.drawImage(img, 0, 0); r.globalCompositeOperation = "source-in";
    const off = (t * 0.35) % 1, lg = r.createLinearGradient(0, h, 0, 0);
    for (let k = 0; k <= 4; k++) lg.addColorStop((k / 4 + off) % 1, k % 2 ? hx(c1, 0.55) : hx(c0, 0.05));
    r.fillStyle = lg; r.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.22; g.drawImage(this.rise, 0, 0); g.globalAlpha = 1;
    // 4c) แสงกลมนุ่มที่อัญมณีบ่าปีก
    for (const gx of [GEM_X * hw, w - GEM_X * hw]) {
      const gy = GEM_Y * h, rr = 40 * S, rg = g.createRadialGradient(gx, gy, 0, gx, gy, rr);
      rg.addColorStop(0, hx(c1, 0.7)); rg.addColorStop(0.35, hx(c0, 0.3)); rg.addColorStop(1, hx(c0, 0));
      g.fillStyle = rg; g.fillRect(gx - rr, gy - rr, rr * 2, rr * 2);
    }
    // 5) ดาววิบวับบนขอบปีก 10 จุดต่อข้าง
    g.fillStyle = "#ffffff";
    for (const e of this.edges) {
      if (!e.length) continue;
      for (let j = 0; j < 10; j++) {
        const p = e[((j * 131 + Math.floor(t * 5) * 7) * 17) % e.length], tw = Math.max(0, Math.sin(t * 7 + j * 1.7));
        if (tw < 0.05) continue;
        g.globalAlpha = tw; star(g, p[0], p[1], (4 + tw * 6) * S, t);
      }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.setTransform(1, 0, 0, 1, 0, 0);
    return true;
  }
}

/** วาดปีก (3 ชั้น) ลง canvas อื่น: กึ่งกลาง (cx, cy) สูง hh px บีบแนวนอน sx (หันข้าง) · fx = false วาดแค่ภาพปีกเฉย ๆ */
export function drawSpwOn(g: CanvasRenderingContext2D, p: SpwPainter, t: number, cx: number, cy: number, hh: number, sx: number, fx = true) {
  const k = hh / p.h, put = (c: HTMLCanvasElement, pad: number) => { const ww = (p.w + pad * 2) * k, hhh = (p.h + pad * 2) * k; g.drawImage(c, cx - (ww * sx) / 2, cy - hhh / 2, ww * sx, hhh); };
  const prevA = g.globalAlpha, prevOp = g.globalCompositeOperation;
  if (fx) { p.render(t); g.globalAlpha = prevA * SpwPainter.glowAlpha(t); put(p.halo, p.padAura); g.globalAlpha = prevA; put(p.main, p.padMain); g.globalCompositeOperation = "lighter"; g.globalAlpha = prevA * SpwPainter.auraAlpha(t); put(p.aura, p.padAura); }
  else { const ww = p.w * k; g.drawImage(p.img, cx - (ww * sx) / 2, cy - hh / 2, ww * sx, hh); }
  g.globalAlpha = prevA; g.globalCompositeOperation = prevOp;
}
