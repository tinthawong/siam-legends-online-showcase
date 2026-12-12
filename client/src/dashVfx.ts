// DashVFX — เอฟเฟกต์พุ่ง (เงาตามหลัง + ฝุ่น + เส้นความเร็ว) แปลงจาก Canvas 2D ต้นฉบับ (dash-vfx.js) เป็น Phaser โดยคงพฤติกรรมเดิม
// พิกัดทุกตัวเป็นพิกัดโลก · ตำแหน่ง (x,y) = กึ่งกลางเซลล์ 64×64 ของตัวละคร

import Phaser from "phaser";
import { DASH_CELL, DASH_COLS, DASH_FEET } from "../../shared/dash";

const DEFAULTS = {
  ghostEvery: 55,    // ms ต่อการปล่อยเงา 1 ตัว
  ghostLife: 220,    // ms ที่เงาจางหาย
  ghostAlpha: 0.6,
  dustColors: ["#e8dcc0", "#cbb994", "#a8956f"],
  lineAlpha: 0.85,
};

interface Ghost { x: number; y: number; frame: number; t: number; img: Phaser.GameObjects.Image }
interface Dust { x: number; y: number; vx: number; vy: number; size: number; t: number; life: number; color: number }
interface Line { x: number; y: number; dx: number; dy: number; len: number; t: number; life: number }

const hex = (s: string) => Phaser.Display.Color.HexStringToColor(s).color;

/** รูปทรงของชีต: ชีตแดชเดิม 64×64 × 9 คอลัมน์ · สไปรต์รายอาชีพส่งของตัวเอง (ช่อง 64/68, 11 คอลัมน์, flip = ท่า east ที่ใช้พุ่งไปทางซ้าย) */
export interface DashGeom { cell: number; cols: number; feet: number; flip?: boolean }
const DEFAULT_GEOM: DashGeom = { cell: DASH_CELL, cols: DASH_COLS, feet: DASH_FEET };

/** texture ย้อมสีทั้งชีต (สร้างครั้งเดียวต่อสี) ไว้วาดเงา — เฟรมชื่อ "0".."35" (แถว×คอลัมน์+คอลัมน์) */
function tintedSheet(scene: Phaser.Scene, sheetKey: string, color: string, geom: DashGeom): string {
  const key = `${sheetKey}_tint_${color}`;
  if (scene.textures.exists(key)) return key;
  const img = scene.textures.get(sheetKey).getSourceImage() as HTMLImageElement;
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  const tex = scene.textures.addCanvas(key, c)!;
  const rows = Math.floor(img.height / geom.cell);
  for (let r = 0; r < rows; r++) for (let col = 0; col < geom.cols; col++) tex.add(String(r * geom.cols + col), 0, col * geom.cell, r * geom.cell, geom.cell, geom.cell);
  return key;
}

export class DashVfx {
  private ghosts: Ghost[] = [];
  private dust: Dust[] = [];
  private lines: Line[] = [];
  private active = false;
  private ghostTimer = 0;
  private lineTimer = 0;
  private last: { x: number; y: number; frame: number } | null = null;
  private dir = { x: 1, y: 0 };
  private readonly tex: string;
  private readonly behind: Phaser.GameObjects.Container;
  private readonly dustG: Phaser.GameObjects.Graphics;
  private readonly front: Phaser.GameObjects.Graphics;
  private readonly dustCols: number[] = DEFAULTS.dustColors.map(hex);
  private lineCol = 0xffffff;
  private depth = 0;

  private readonly geom: DashGeom;

  constructor(private scene: Phaser.Scene, sheetKey: string, color: string, geom: DashGeom = DEFAULT_GEOM) {
    this.geom = geom;
    this.tex = tintedSheet(scene, sheetKey, color, geom);
    this.dustG = scene.add.graphics();
    this.behind = scene.add.container(0, 0, [this.dustG]);
    this.front = scene.add.graphics();
  }

  /** ยังมีอะไรให้วาด/อัปเดตอยู่ไหม (หยุดแล้ว เงา/ฝุ่น/เส้นยังจางไม่หมด) */
  get alive() { return this.active || this.ghosts.length > 0 || this.dust.length > 0 || this.lines.length > 0; }

  start(x: number, y: number, dx: number, dy: number) {
    const len = Math.hypot(dx, dy) || 1;
    this.dir = { x: dx / len, y: dy / len };
    this.active = true;
    this.ghostTimer = 0;
    this.lineTimer = 0;
    this.burst(x, y + this.geom.feet, 10, 1.0);
  }

  track(x: number, y: number, frame: number) { this.last = { x, y, frame }; }

  stop(x: number, y: number) {
    this.active = false;
    this.burst(x, y + this.geom.feet, 6, 0.5);
  }

  /** depth = ความลึกของตัวละคร: เงา/ฝุ่นอยู่หลังตัว เส้นความเร็วอยู่หน้าตัว */
  update(dt: number, depth: number = this.depth) {
    this.depth = depth;
    if (this.active && this.last) {
      this.ghostTimer -= dt;
      if (this.ghostTimer <= 0) {
        this.ghostTimer += DEFAULTS.ghostEvery;
        const img = this.scene.add.image(0, 0, this.tex, String(this.last.frame)).setOrigin(0.5).setFlipX(!!this.geom.flip);
        this.behind.addAt(img, 0);
        this.ghosts.push({ x: this.last.x, y: this.last.y, frame: this.last.frame, t: 0, img });
      }
      this.lineTimer -= dt;
      if (this.lineTimer <= 0) {
        this.lineTimer += 45;
        this.spawnLine(this.last.x, this.last.y);
      }
      // ฝุ่นเล็ก ๆ ที่เท้าระหว่างพุ่ง
      if (Math.random() < dt / 40) this.burst(this.last.x, this.last.y + this.geom.feet, 1, 0.4);
    }
    for (const g of this.ghosts) g.t += dt;
    for (const g of this.ghosts) if (g.t >= DEFAULTS.ghostLife) g.img.destroy();
    this.ghosts = this.ghosts.filter((g) => g.t < DEFAULTS.ghostLife);

    for (const p of this.dust) {
      p.t += dt;
      p.x += (p.vx * dt) / 16; p.y += (p.vy * dt) / 16;
      p.vx *= 0.9; p.vy = p.vy * 0.9 - 0.02;
    }
    this.dust = this.dust.filter((p) => p.t < p.life);
    for (const l of this.lines) l.t += dt;
    this.lines = this.lines.filter((l) => l.t < l.life);

    this.draw(depth);
  }

  destroy() {
    for (const g of this.ghosts) g.img.destroy();
    this.ghosts = [];
    this.behind.destroy();
    this.front.destroy();
  }

  private draw(depth: number) {
    this.behind.setDepth(depth - 0.5);
    this.front.setDepth(depth + 0.5);
    for (const g of this.ghosts) {
      const k = 1 - g.t / DEFAULTS.ghostLife;
      g.img.setPosition(Math.round(g.x), Math.round(g.y)).setAlpha(DEFAULTS.ghostAlpha * k * k);
    }
    const d = this.dustG.clear();
    for (const p of this.dust) {
      const k = 1 - p.t / p.life;
      const s = Math.max(1, Math.round(p.size * (0.5 + k * 0.5)));
      d.fillStyle(p.color, Math.min(1, k * 1.5));
      d.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
    }
    // เส้นความเร็ว: พิกเซลทีละจุดให้คมแบบพิกเซลอาร์ต
    const f = this.front.clear();
    for (const l of this.lines) {
      const k = 1 - l.t / l.life;
      f.fillStyle(this.lineCol, DEFAULTS.lineAlpha * k);
      const n = Math.round(l.len * k);
      for (let i = 0; i < n; i++) f.fillRect(Math.round(l.x - l.dx * i), Math.round(l.y - l.dy * i), 1, 1);
    }
  }

  private burst(x: number, y: number, count: number, power: number) {
    const d = this.dir;
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 1.6;
      // ฝุ่นพุ่งสวนทิศทางการพุ่ง
      const bx = -d.x + -d.y * spread, by = -d.y * 0.6 + d.x * spread * 0.4;
      const sp = (0.6 + Math.random() * 1.4) * power;
      this.dust.push({
        x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 2,
        vx: bx * sp, vy: by * sp - Math.random() * 0.5 * power,
        size: 2 + Math.random() * 2, t: 0, life: 260 + Math.random() * 220,
        color: this.dustCols[(Math.random() * this.dustCols.length) | 0],
      });
    }
  }

  private spawnLine(x: number, y: number) {
    const d = this.dir;
    const px = -d.y, py = d.x; // ตั้งฉากกับทิศพุ่ง
    const off = (Math.random() - 0.5) * 36;
    this.lines.push({ x: x + px * off - d.x * 6, y: y - 4 + py * off * 0.8 - d.y * 6, dx: d.x, dy: d.y, len: 8 + Math.random() * 10, t: 0, life: 160 });
  }
}
