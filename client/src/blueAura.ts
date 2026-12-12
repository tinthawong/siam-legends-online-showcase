// (รองรับ 3 แบบตามปีกที่สวม: crystal = รูนฟ้า+ขอบเรืองฟ้า · angel = วงแหวนทองเหนือหัว · phoenix = ไฟลุกรอบตัว+ขอบเรืองส้ม)
// ออร่าฟ้ารูนมนตร์ + ขอบเรืองฟ้ารอบตัว (ซื้อพร้อมปีกคริสตัลจันทราในร้านทอง · ภาพล้วน) — พอร์ตจาก art/costume/wings/aura_blue.js ของผู้ใช้
// ผืนผ้าใบ 144×112, สไปรต์ 68px วางที่ (38,33), เท้า y=88, กลางตัว (72,60) · ชั้นหลัง (วงเวทหลังตัว + ขอบเรือง) วาดใต้ตัวละคร, ชั้นหน้า (วงเวทด้านหน้า + ประกายลอย) วาดทับตัว
// ใช้ shared/mallConfig.ts WING_CRYSTAL_PRODUCT (server ส่ง wing ให้ทุกคนที่เห็น) · interface เดียวกับ CostumeAura (update/destroy)
import Phaser from "phaser";

const W = 144, H = 128, FX = 72, FY = 88, CELL = 68, FOOT = 55;
const CXs = 72, FYs = 88;
let seq = 0;
export type AuraKind = "crystal" | "angel" | "phoenix";

function haloGold(c: CanvasRenderingContext2D, t: number, layer: "back" | "front") {
  const back = layer === "back", ang = t * 1.6;
  ell(c, CXs, 38, 12, 3.4, 44, "#ffe08a", (i, _a, s) => { if ((s < 0) !== back) return null; return ((i + Math.floor(t * 12)) % 3) ? { a: 0.95, col: "#fff2b0" } : { a: 0.6, col: "#ffd860" }; });
  for (let k = 0; k < 3; k++) {
    const a = ang + k * 2.0944, s = Math.sin(a); if ((s < 0) !== back) continue;
    const x = CXs + Math.cos(a) * 12, y = 38 + s * 3.4;
    glow(c, x, y, 6, "255,230,140", 0.35); px(c, x, y - 1, "#fff"); px(c, x - 1, y, "#ffe08a"); px(c, x + 1, y, "#ffe08a"); px(c, x, y, "#fff"); px(c, x, y + 1, "#ffe08a");
  }
  if (back) glow(c, CXs, 38, 16, "255,225,140", 0.16 + 0.05 * Math.sin(t * 3));
}

type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number; ph: number };
const FCOL = ["#fffadc", "#ffd860", "#ff9a2e", "#e0481c", "#7a2414"];
/** ขอบลำตัวโดยประมาณ (วงรี) ใช้เป็นจุดปล่อยประกายไฟ ในพิกัดสไปรต์ 68px */
const BODY_EDGE: [number, number][] = Array.from({ length: 40 }, (_v, i) => { const a = i / 40 * 6.2832; return [34 + Math.cos(a) * 9, 38 + Math.sin(a) * 17] as [number, number]; });
function fireUpd(S: { p: Spark[]; acc: number }, dt: number) {
  S.acc += dt * 260;
  while (S.acc >= 1) { S.acc--; const e = BODY_EDGE[(Math.random() * BODY_EDGE.length) | 0]; S.p.push({ x: 38 + e[0], y: 33 + e[1], vx: (Math.random() - 0.5) * 6, vy: -(14 + Math.random() * 26), age: 0, life: 0.45 + Math.random() * 0.5, ph: Math.random() * 6 }); }
  for (const p of S.p) { p.age += dt; p.x += p.vx * dt + Math.sin(p.age * 14 + p.ph) * 0.25; p.y += p.vy * dt; }
  S.p = S.p.filter((p) => p.age < p.life);
  if (S.p.length > 400) S.p.length = 400;
}
function fireDraw(c: CanvasRenderingContext2D, S: { p: Spark[] }, t: number, layer: "back" | "front") {
  const back = layer === "back";
  if (back) glow(c, CXs, FYs - 24, 30, "255,120,30", 0.16 + 0.05 * Math.sin(t * 9));
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * 6.2832 + t * 0.3, s = Math.sin(a); if ((s < 0) !== back) continue;
    const x = CXs + Math.cos(a) * 25, y = FYs + s * 6.5, hgt = 4 + Math.round(5 * (0.5 + 0.5 * Math.sin(t * 9 + i * 2.1)) * (0.6 + 0.4 * hash(i)));
    for (let h = 0; h < hgt; h++) {
      const u = h / hgt, col = FCOL[u < 0.25 ? 0 : u < 0.5 ? 1 : u < 0.8 ? 2 : 3], dx = Math.round(Math.sin(t * 10 + i + h * 0.6) * 0.8 * u);
      px(c, x + dx, y - h, col, 1 - u * 0.3); if (u < 0.5) { px(c, x + dx - 1, y - h, FCOL[2], 0.8); px(c, x + dx + 1, y - h, FCOL[2], 0.8); }
    }
  }
  if (!back) for (const p of S.p) {
    const u = p.age / p.life, col = FCOL[u < 0.18 ? 0 : u < 0.4 ? 1 : u < 0.7 ? 2 : u < 0.9 ? 3 : 4], al = 1 - u * u;
    px(c, p.x, p.y, col, al); px(c, p.x + 1, p.y, col, al * 0.9); px(c, p.x, p.y + 1, col, al * 0.8);
    if (u < 0.5) { px(c, p.x - 1, p.y, FCOL[2], al * 0.7); px(c, p.x, p.y - 1, FCOL[1], al * 0.7); }
  }
}

const hash = (a: number, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
function px(c: CanvasRenderingContext2D, x: number, y: number, col: string, a = 1) { c.globalAlpha = Math.max(0, Math.min(1, a)); c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), 1, 1); c.globalAlpha = 1; }
function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
type Pt = { col?: string; a: number } | null;
function ell(c: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, n: number, col: string, fn: (i: number, a: number, s: number) => Pt) {
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832, s = Math.sin(a); const r = fn(i, a, s); if (r) px(c, cx + Math.cos(a) * rx, cy + s * ry, r.col || col, r.a); }
}
function runes(c: CanvasRenderingContext2D, t: number, layer: "back" | "front") {
  const back = layer === "back";
  ell(c, CXs, FYs, 22, 6, 52, "#8fe8ff", (i, _a, s) => { if ((s < 0) !== back) return null; const on = ((i + Math.floor(t * 10)) % 6) < 4; return on ? { a: 0.9, col: i % 10 < 5 ? "#8fe8ff" : "#ffe08a" } : null; });
  ell(c, CXs, FYs, 13, 4, 30, "#ffe08a", (i, _a, s) => { if ((s < 0) !== back) return null; const on = ((i - Math.floor(t * 14)) % 4 + 4) % 4 < 2; return on ? { a: 0.85 } : null; });
  const ang = t * 1.6;
  ell(c, CXs, 38, 12, 3.4, 44, "#ffe08a", (i, _a, s) => { if ((s < 0) !== back) return null; return ((i + Math.floor(t * 12)) % 3) ? { a: 0.95, col: "#fff2b0" } : { a: 0.5, col: "#8fe8ff" }; });
  for (let k = 0; k < 3; k++) {
    const a = ang + k * 2.0944, s = Math.sin(a); if ((s < 0) !== back) continue;
    const x = CXs + Math.cos(a) * 12, y = 38 + s * 3.4;
    glow(c, x, y, 6, "255,230,140", 0.35); px(c, x, y - 1, "#fff"); px(c, x - 1, y, "#ffe08a"); px(c, x + 1, y, "#ffe08a"); px(c, x, y, "#fff"); px(c, x, y + 1, "#ffe08a");
  }
  if (!back) for (let k = 0; k < 6; k++) {
    const u = ((t * 0.5 + k / 6) % 1), x = CXs + (hash(k, 3) - 0.5) * 40, y = FYs - u * 50, a = Math.sin(u * 3.14);
    px(c, x, y, "#8fe8ff", a); px(c, x - 1, y, "#8fe8ff", a * 0.7); px(c, x + 1, y, "#8fe8ff", a * 0.7); px(c, x, y - 1, "#8fe8ff", a * 0.7); px(c, x, y + 1, "#8fe8ff", a * 0.7);
  }
}

/** ผืนผ้าใบออร่า W×H จุดเท้า (FX,FY) · ภาพตัวละคร CELL×CELL เท้าแถว FOOT วางที่ (38,33) — ใช้ร่วมกับตัวอย่างปีกในร้านทอง (ui/wingPreview.ts) */
export const AURA_GEOM = { W, H, FX, FY, CELL, FOOT } as const;

/** วาดออร่า 2 ชั้นลงผ้าใบ (ไม่ใช้ Phaser) · sc = ภาพตัวละคร CELL×CELL (กลับภาพแล้วถ้าต้อง) ใช้ทำขอบเรือง */
export class AuraPainter {
  private tint = document.createElement("canvas");
  private fire = { p: [] as Spark[], acc: 0 };
  private lastT = -1;

  constructor(private kind: AuraKind) { this.tint.width = this.tint.height = CELL; }

  /** ขอบเรืองฟ้ารอบสไปรต์ (ภาพตัวละครย้อมสีฟ้า เลื่อน 1px หลายทิศ) */
  private rim(c: CanvasRenderingContext2D, sc: HTMLCanvasElement, t: number, rgb = "rgb(140,230,255)") {
    const tc = this.tint.getContext("2d")!;
    tc.globalCompositeOperation = "source-over"; tc.clearRect(0, 0, CELL, CELL); tc.drawImage(sc, 0, 0);
    tc.globalCompositeOperation = "source-in"; tc.fillStyle = rgb; tc.fillRect(0, 0, CELL, CELL);
    const p = 0.5 + 0.5 * Math.sin(t * 5);
    c.save(); c.globalAlpha = 0.55 + 0.35 * p;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1]]) c.drawImage(this.tint, 38 + dx, 33 + dy);
    c.restore();
  }

  /** bc = ชั้นหลัง (ใต้ตัวละคร) fc = ชั้นหน้า (ทับตัว) ขนาด W×H ล้างแล้ววาดใหม่ · t = วินาที */
  draw(bc: CanvasRenderingContext2D, fc: CanvasRenderingContext2D, sc: HTMLCanvasElement, t: number) {
    bc.imageSmoothingEnabled = false; bc.clearRect(0, 0, W, H); fc.clearRect(0, 0, W, H);
    if (this.kind === "angel") { haloGold(bc, t, "back"); haloGold(fc, t, "front"); }
    else if (this.kind === "phoenix") {
      const dt = this.lastT < 0 ? 0 : Math.min(0.1, Math.max(0, t - this.lastT)); this.lastT = t;
      fireUpd(this.fire, dt);
      fireDraw(bc, this.fire, t, "back"); this.rim(bc, sc, t, "rgb(255,150,50)"); fireDraw(fc, this.fire, t, "front");
    } else { runes(bc, t, "back"); this.rim(bc, sc, t); runes(fc, t, "front"); }
  }
}

export class BlueAura {
  private sc = document.createElement("canvas");
  private painter: AuraPainter;
  private back!: Phaser.GameObjects.Image;
  private front!: Phaser.GameObjects.Image;
  private backTex!: Phaser.Textures.CanvasTexture;
  private frontTex!: Phaser.Textures.CanvasTexture;

  constructor(private scene: Phaser.Scene, inner: Phaser.GameObjects.Container, body: Phaser.GameObjects.Sprite, kind: AuraKind = "crystal") {
    this.sc.width = this.sc.height = CELL;
    this.painter = new AuraPainter(kind);
    const n = ++seq;
    this.backTex = scene.textures.createCanvas(`bluearua_${n}b`, W, H)!;
    this.frontTex = scene.textures.createCanvas(`bluearua_${n}f`, W, H)!;
    this.back = scene.add.image(0, 0, this.backTex.key).setOrigin(FX / W, FY / H).setVisible(false);
    this.front = scene.add.image(0, 0, this.frontTex.key).setOrigin(FX / W, FY / H).setVisible(false);
    inner.addAt(this.back, Math.max(0, inner.getIndex(body)));
    inner.add(this.front);
  }

  private lastDraw = -1e9;
  update(timeMs: number, body: Phaser.GameObjects.Sprite, show: boolean) {
    this.back.setVisible(show); this.front.setVisible(show);
    if (!show) return;
    const sxn0 = body.flipX ? -1 : 1;
    for (const im of [this.back, this.front]) im.setPosition(body.x, body.y).setScale(sxn0, 1);
    if (timeMs - this.lastDraw < 33) return;   // วาดผืนออร่า + อัปโหลดภาพ 30 ครั้ง/วิ (เดิมทุกเฟรม 2 ผืนต่อคน · ตรวจ FPS ตก 2026-11-15) ตำแหน่งยังตามทุกเฟรม
    this.lastDraw = timeMs;
    const t = timeMs / 1000;
    const f = body.frame, img = body.texture.getSourceImage() as CanvasImageSource;
    const sx = this.sc.getContext("2d")!;
    sx.clearRect(0, 0, CELL, CELL);
    sx.save();
    if (body.flipX) { sx.translate(CELL, 0); sx.scale(-1, 1); }
    sx.drawImage(img, f.cutX, f.cutY, f.cutWidth, f.cutHeight, Math.round(CELL / 2 - f.cutWidth / 2), Math.round(FOOT - body.originY * f.cutHeight), f.cutWidth, f.cutHeight);
    sx.restore();
    this.painter.draw(this.backTex.getContext(), this.frontTex.getContext(), this.sc, t);
    this.backTex.refresh(); this.frontTex.refresh();
    const sxn = body.flipX ? -1 : 1;
    for (const im of [this.back, this.front]) im.setPosition(body.x, body.y).setScale(sxn, 1);
  }

  destroy() {
    for (const o of [this.back, this.front]) o.destroy();
    this.scene.textures.remove(this.backTex.key); this.scene.textures.remove(this.frontTex.key);
  }
}
