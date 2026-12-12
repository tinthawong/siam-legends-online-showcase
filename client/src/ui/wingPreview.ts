// ตัวอย่างชุดแต่งในร้านทอง: ตัวละครที่เราเล่นอยู่ (ท่ายืน) หมุนได้ 8 ทิศ (ปุ่มลูกศร / ลากซ้าย-ขวา)
//  - ปีก: ตัวละคร + ปีก + ออร่า · ลำดับชั้น แสงรอบตัว → ปีกหลัง → ออร่าหลัง → ตัวละคร → ปีกหน้า → ออร่าหน้า
//  - สกินอาวุธ: ตัวละคร + เอฟเฟกต์ที่อาวุธ + เลขดาเมจชุดนั้นลอยขึ้นเหนือหัวเป็นระยะ (ทุก 3 ครั้งเป็นคริ)
// วาดด้วย canvas เอง ใช้ภาพ/ตำแหน่ง/สีชุดเดียวกับในเกม (costumeWings.ts · blueAura.ts · weaponSkin/) · ภาพตัวละครจาก GameScene.previewFrame
import { WING_GEOM as G, wingArt } from "../costumeWings";
import { AURA_GEOM as A, AuraPainter, type AuraKind } from "../blueAura";
import { PAD, WeaponFx } from "../weaponSkin/weaponFx";
import { previewWeaponFrame } from "../weaponSkin/layer";
import { DAMAGE_SKINS, fmtDamage, renderSkinGlyphs, skinGlyphPal, drawCritDeco, stepSkinPart, thunderBurst, thunderPose, THUNDER_LIFE, type SkinPart, type SkinRect } from "../weaponSkin/damageSkin";

/** ภาพตัวละคร 1 เฟรม: ตัดจาก img ที่ (sx,sy,sw,sh) · foot = แถวเท้าในเฟรม · flip = กลับซ้าย-ขวา · mask = มาสก์อาวุธ (ไม่มี = ทำตัวอย่างสกินอาวุธไม่ได้) */
export interface CharFrame { img: CanvasImageSource; sx: number; sy: number; sw: number; sh: number; foot: number; flip: boolean; mask: string | null; dur?: number }   // dur = ความยาวท่า 1 รอบ (ms · เฉพาะสไปรต์อาชีพ)
/** pose = ท่าของสไปรต์อาชีพ (idle / walk / combo1 · ไม่ส่ง = ยืน) */
export type CharFrameFn = (dir: string, ms: number, pose?: string) => CharFrame | null;
export type Costume = { type: "wing"; kind: AuraKind } | { type: "wskin"; kind: string };

// หมุนตามเข็มนาฬิกา (มองจากด้านบน) เริ่มหันหน้าเข้ากล้อง
const DIRS = ["south", "south-west", "west", "north-west", "north", "north-east", "east", "south-east"];
const DRAG_PX = 28;              // ลากกี่ px ต่อการหมุน 1 ทิศ
// ขนาดผ้าใบ + จุดเท้า: ปีก = เซลล์ปีกเต็มช่อง (ปลายปีกล่างยาวเลยเท้า) · สกินอาวุธ = รอบตัวละคร (ภาพใหญ่ขึ้น)
const VIEW = { wing: { w: G.CELL_W, h: G.CELL_H, fx: G.FEET_X, fy: G.FEET_Y }, wskin: { w: 104, h: 96, fx: 52, fy: 82 } } as const;
const NUM_EVERY_S = 1.1;         // เลขดาเมจตัวอย่างขึ้นทุกกี่วิ

const sheets = new Map<string, HTMLImageElement>();
function sheet(url: string): HTMLImageElement {
  let im = sheets.get(url);
  if (!im) { im = new Image(); im.src = url; sheets.set(url, im); }
  return im;
}
const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
interface Num { img: HTMLCanvasElement; crit: boolean; age: number; dx: number; th?: boolean; parts?: SkinPart[]; rays?: number }   // th = คริอัสนีบาต (ท่า/ลายของตัวเอง)

export class WingPreview {
  readonly el = document.createElement("div");
  private cv = canvas(VIEW.wing.w, VIEW.wing.h);
  private sc = canvas(A.CELL, A.CELL);
  private bc = canvas(A.W, A.H);
  private fc = canvas(A.W, A.H);
  private costume: Costume | null = null;
  private painter: AuraPainter | null = null;
  private wfx: WeaponFx | null = null;
  private nums: Num[] = [];
  private numAcc = 0;
  private numSeq = 0;
  private dir = 0;
  private raf = 0;
  private last = -1;

  constructor(private frame: CharFrameFn) {
    this.el.className = "ml-wp";
    this.cv.setAttribute("aria-label", "ตัวอย่างบนตัวละครของคุณ ลากซ้าย-ขวาเพื่อหมุน");
    const btn = (cls: string, label: string, txt: string, n: number) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = `pill gold round ${cls}`; b.setAttribute("aria-label", label); b.textContent = txt;
      b.addEventListener("click", () => this.turn(n));
      return b;
    };
    this.el.append(btn("l", "หมุนซ้าย", "‹", -1), this.cv, btn("r", "หมุนขวา", "›", 1));
    let x0: number | null = null;
    this.cv.addEventListener("pointerdown", (e) => { x0 = e.clientX; this.cv.setPointerCapture(e.pointerId); });
    this.cv.addEventListener("pointermove", (e) => {
      if (x0 === null) return;
      const d = e.clientX - x0;
      if (Math.abs(d) >= DRAG_PX) { this.turn(d > 0 ? -1 : 1); x0 = e.clientX; }
    });
    const up = () => { x0 = null; };
    this.cv.addEventListener("pointerup", up);
    this.cv.addEventListener("pointercancel", up);
  }

  /** ทำตัวอย่างชุดนี้ได้ไหม (ยังไม่เข้าเกม/หน้าทดสอบ หรือสกินอาวุธกับตัวที่ไม่มีอาชีพ = ไม่ได้ → ร้านใช้ภาพนิ่งแทน) */
  ready(c: Costume): boolean {
    const f = this.frame("south", 0);
    return !!f && (c.type === "wing" || !!f.mask);
  }

  setCostume(c: Costume) {
    if (this.costume && this.costume.type === c.type && this.costume.kind === c.kind) return;
    this.costume = c;
    this.painter = c.type === "wing" ? new AuraPainter(c.kind) : null;
    this.wfx = c.type === "wskin" ? new WeaponFx(c.kind, 7) : null;
    this.nums = []; this.numAcc = NUM_EVERY_S - 0.3; this.numSeq = 0;
    const v = VIEW[c.type];
    if (this.cv.width !== v.w || this.cv.height !== v.h) { this.cv.width = v.w; this.cv.height = v.h; }
  }

  /** ย้ายตัวอย่างไปไว้ใน host (ร้าน render HTML ใหม่ทุกครั้ง จึงเก็บ element ตัวเดิมไว้ย้าย) แล้วเริ่มวาด */
  mount(host: HTMLElement) {
    host.replaceChildren(this.el);
    if (!this.raf) { this.last = -1; this.raf = requestAnimationFrame(this.loop); }
  }

  private turn(n: number) { this.dir = (this.dir + n + DIRS.length) % DIRS.length; }

  private loop = () => {
    if (!this.el.isConnected) { this.raf = 0; return; }   // ปิดร้าน/เปลี่ยนสินค้า = หยุดวาด
    try { this.draw(performance.now()); } catch (e) { console.error("wingPreview", e); }
    this.raf = requestAnimationFrame(this.loop);
  };

  private draw(now: number) {
    const c = this.cv.getContext("2d")!, cos = this.costume;
    const dt = this.last < 0 ? 0 : Math.min(0.05, (now - this.last) / 1000); this.last = now;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    if (!cos) return;
    const dir = DIRS[this.dir], f = this.frame(dir, now);
    if (cos.type === "wing") this.drawWing(c, cos.kind, dir, f, now / 1000);
    else this.drawWskin(c, cos.kind, f, dt);
  }

  /** ภาพตัวละครกึ่งกลางที่ (x, เท้า y) กลับภาพตาม f.flip */
  private body(c: CanvasRenderingContext2D, f: CharFrame, x: number, y: number) {
    const L = Math.round(x - f.sw / 2), T = Math.round(y - f.foot);
    c.save();
    if (f.flip) { c.translate(L * 2 + f.sw, 0); c.scale(-1, 1); }
    c.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, L, T, f.sw, f.sh);
    c.restore();
  }

  private drawWing(c: CanvasRenderingContext2D, kind: AuraKind, dir: string, f: CharFrame | null, t: number) {
    const painter = this.painter;
    if (!painter) return;
    const { fx, fy } = VIEW.wing;
    // ตัวละครลงผ้าใบ CELL×CELL (กึ่งกลางแนวนอน เท้าแถว FOOT) — ออร่าใช้ทำขอบเรือง
    const s = this.sc.getContext("2d")!;
    s.imageSmoothingEnabled = false;
    s.clearRect(0, 0, A.CELL, A.CELL);
    if (f) this.body(s, f, A.CELL / 2, A.FOOT);
    painter.draw(this.bc.getContext("2d")!, this.fc.getContext("2d")!, this.sc, t);
    // แสงนุ่มรอบตัว (เหมือน CostumeWings: วงกลมไล่สี 104 px กึ่งกลางสูงกว่าเท้า GLOW_CENTER_UP)
    const art = wingArt(kind), gy = fy - G.GLOW_CENTER_UP;
    const gr = c.createRadialGradient(fx, gy, 0, fx, gy, 52);
    gr.addColorStop(0, art.c0); gr.addColorStop(1, art.c1);
    c.globalAlpha = 0.2 + 0.08 * (0.5 + 0.5 * Math.sin(t * 2.2));
    c.fillStyle = gr; c.fillRect(fx - 52, gy - 52, 104, 104);
    c.globalAlpha = 1;
    // ปีก: เฟรมตามเวลา แถว = ทิศ×2 + ชั้น (0 หลังตัว, 1 หน้าตัว)
    const im = sheet(`/${art.url}`), wingOk = im.complete && im.naturalWidth > 0;
    const fi = Math.floor((((t % G.PERIOD_S) + G.PERIOD_S) % G.PERIOD_S) / G.PERIOD_S * G.FRAMES);
    const row = (G.DIR_ROW[dir as keyof typeof G.DIR_ROW] ?? 0) * 2;
    const wing = (r: number) => { if (wingOk) c.drawImage(im, fi * G.CELL_W, r * G.CELL_H, G.CELL_W, G.CELL_H, fx - G.FEET_X, fy - G.FEET_Y, G.CELL_W, G.CELL_H); };
    wing(row);
    c.drawImage(this.bc, fx - A.FX, fy - A.FY);
    c.drawImage(this.sc, fx - A.CELL / 2, fy - A.FOOT);
    wing(row + 1);
    c.drawImage(this.fc, fx - A.FX, fy - A.FY);
  }

  private drawWskin(c: CanvasRenderingContext2D, kind: string, f: CharFrame | null, dt: number) {
    const wfx = this.wfx;
    if (!wfx || !f) return;
    const { fx, fy } = VIEW.wskin;
    this.body(c, f, fx, fy);
    // เอฟเฟกต์ที่อาวุธ (เหมือน WeaponSkinLayer: ผ้าใบ = เฟรม + PAD ทุกด้าน วาดจากเฟรมไม่กลับ แล้วกลับทั้งผืนตามตัว)
    wfx.flipDir = f.flip ? -1 : 1;
    wfx.setFrame(f.mask ? previewWeaponFrame(kind, f.img, f.sx, f.sy, f.mask, f.sw, f.sh) : null);
    wfx.update(dt);
    wfx.render();
    const L = Math.round(fx - f.sw / 2) - PAD, T = Math.round(fy - f.foot) - PAD;
    c.save();
    if (f.flip) { c.translate(L * 2 + wfx.width, 0); c.scale(-1, 1); }
    c.drawImage(wfx.canvas, L, T);
    c.restore();
    this.drawNums(c, kind, fx, fy - 46, dt);
  }

  /** เลขดาเมจตัวอย่าง: ลอยขึ้น + เด้งแล้วหด + จาง (ท่าทางเดียวกับ spawnSkinNumber แบบย่อ ไม่มีอนุภาค) */
  private drawNums(c: CanvasRenderingContext2D, kind: string, x: number, y: number, dt: number) {
    const s = DAMAGE_SKINS[kind];
    if (!s) return;
    this.numAcc += dt;
    if (this.numAcc >= NUM_EVERY_S) {
      this.numAcc = 0;
      const crit = ++this.numSeq % 3 === 0, v = crit ? 3000 + Math.random() * 6000 : 800 + Math.random() * 2400;
      const th = crit && s.critFx === "thunder";
      this.nums.push({ img: renderSkinGlyphs(fmtDamage(v), skinGlyphPal(s, crit)), crit, age: 0, dx: (Math.random() - 0.5) * 16, ...(th ? { th, parts: thunderBurst(), rays: (Math.random() - 0.5) * 10 } : {}) });
      if (crit && this.wfx?.th.cflash) this.wfx.crit();   // คริ = อาวุธวาบ + ฟ้าผ่า (ธีมที่มี cflash · เหมือนในเกม)
    }
    const rect: SkinRect = (rx, ry, rw, rh, col, al) => { c.globalAlpha = Math.max(0, Math.min(1, al)); c.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`; c.fillRect(rx, ry, rw, rh); };
    for (const n of this.nums) {
      n.age += dt;
      if (n.th) {   // คริอัสนีบาต: ท่าเดียวกับในเกม (weaponSkin/damageSkin.ts thunderPose) · ลายฟ้าผ่าหน้าเลข · อนุภาคระเบิด
        if (n.age >= THUNDER_LIFE) continue;
        const P = thunderPose(n.age), sc = 1.4 * P.sc, w = n.img.width * sc, h = n.img.height * sc, cx = x + P.x, cy = y + P.y;
        c.globalAlpha = Math.max(0, P.a);
        c.drawImage(n.img, Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), Math.round(h));
        if (n.age < 0.4 && Math.floor(n.age * 22) % 2) { c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.55 * Math.max(0, P.a); c.drawImage(n.img, Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), Math.round(h)); c.restore(); }
        drawCritDeco(rect, s, n.age, THUNDER_LIFE, cx, cy, n.img.width, n.img.height, sc, 1, P.a, n.rays ?? 0);
        for (const p of n.parts ?? []) stepSkinPart(rect, s, p, dt, cx, cy, P.a);
        continue;
      }
      const life = n.crit ? 1.25 : 0.95, t = n.age / life;
      if (t >= 1) continue;
      const rise = (n.crit ? 14 : 12) * (1 - Math.pow(1 - Math.min(1, t * 1.6), 3));
      const pk = Math.min(1, n.age / (n.crit ? 0.18 : 0.1)), pop = 1 + (n.crit ? 0.4 : 0.2) * Math.pow(1 - pk, 3);
      const sc = (n.crit ? 1.4 : 1) * pop, w = n.img.width * sc, h = n.img.height * sc;
      const shake = n.crit && n.age < 0.25 ? Math.sin(n.age * 70) * 1.2 : 0;
      c.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      if (n.crit && s.critFx === "claw") {   // รอยเล็บสิงห์ 3 เส้นเฉียงหลังตัวเลข (เหมือนในเกม weaponSkin/damageSkin.ts · ดีไซน์ lion_gold)
        const cx = x + n.dx * Math.min(1, t * 2) + shake, cy = y - rise, rv0 = n.age / 0.14, L = n.img.width * 1.2 * sc, an = 0.62, ux = Math.cos(an), uy = Math.sin(an), nx = -uy, ny = ux, st = Math.round(L);
        const col = (q: readonly number[]) => `rgb(${q[0]},${q[1]},${q[2]})`;
        for (let i = 0; i < 3; i++) {
          const rv = Math.max(0, Math.min(1, rv0 - i * 0.22)); if (rv <= 0) continue;
          const off = (i - 1) * 5 * sc, sx0 = cx + nx * off - (ux * L) / 2, sy0 = cy + ny * off - (uy * L) / 2;
          for (let pass = 0; pass < 2; pass++) for (let j = 0; j <= st * rv; j++) {
            const tt = j / st, px = sx0 + ux * L * tt, py = sy0 + uy * L * tt, wd = Math.max(1, Math.round(Math.sin(Math.PI * tt) * 3.2)), e2 = pass ? -1 : 1;
            for (let m = -wd - e2; m <= wd + e2; m++) { c.fillStyle = col(pass === 0 ? s.out : Math.abs(m) <= Math.max(0, wd - 2) ? s.ck : s.cb); c.fillRect(Math.round(px + nx * m * 0.75), Math.round(py + ny * m * 0.75), 1, 1); }
          }
        }
      }
      c.drawImage(n.img, Math.round(x + n.dx * Math.min(1, t * 2) + shake - w / 2), Math.round(y - rise - h / 2), Math.round(w), Math.round(h));
    }
    c.globalAlpha = 1;
    this.nums = this.nums.filter((n) => n.age < (n.th ? THUNDER_LIFE : n.crit ? 1.25 : 0.95));
  }
}
