// ปีกฮาโลวีน 4 แบบบนตัวละคร — ภาพและเอฟเฟกต์ชุดเดียวกับหน้าลองใส่ (แพ็ก v3 · ui/hwEvent.ts wloop · ผู้ใช้สั่ง 2026-10-25 "อยากให้เหมือนกัน")
//   ภาพ: sprites/wings/hw/<kind>-<มุม>.png (tools/extract_hw_wings.py ลบตัวละครที่ติดมาในแพ็ก) เฟรม 104×80 · มุม 0 หน้า / 1 เฉียง / 2 ข้าง / 4 หลัง · 143 ms/เฟรม
//   หันซ้าย = กลับภาพมุมขวา · หันขึ้น (เหนือ/เฉียงเหนือ) = มุมหลัง ปีกอยู่หน้าตัว
//   วางที่เท้า: ในภาพแพ็ก เท้าตัวละครอยู่ที่ (52, 68) ของเฟรม · ขนาดพิกเซลเท่าสไปรต์อาชีพ (แพ็กใช้สไปรต์เกม)
//   เอฟเฟกต์ (ปิดในโหมดประหยัด): เรืองขอบปีกเต้นตามจังหวะ (shadowBlur ในแพ็ก) · แสงสีหลัง 2 วง · ประกาย 8 แฉกลอยขึ้นจากเนื้อปีก
import Phaser from "phaser";

const FW = 104, FH = 80, FOOT_X = 52, FOOT_Y = 68, FRAME_MS = 143;
const FRAMES: Record<string, number> = { "0": 9, "1": 11, "2": 11, "4": 11 };
const VIEW: Record<string, [string, boolean]> = {   // ทิศ → [มุม, กลับซ้ายขวา]
  south: ["0", false], "south-east": ["1", false], east: ["2", false], "north-east": ["4", false],
  north: ["4", false], "north-west": ["4", true], west: ["2", true], "south-west": ["1", true],
};
/** สีต่อแบบ (WCOL ในแพ็ก): [แสงหลัก, แสงรอง, ประกาย, ประกาย] */
const COL: Record<string, string[]> = {
  hw_pumpkin: ["#ff9a1a", "#ffd23a", "#fff3d0", "#ff5a1a"], hw_batcandy: ["#e04ad8", "#8a4ae8", "#ffd0f4", "#ff7ae0"],
  hw_ghost: ["#7af0c8", "#9ad8ff", "#f0c8ff", "#ffffff"], hw_skull: ["#ff3a9a", "#1ec8b0", "#fff3e0", "#ffd0e8"],
};
export const isHwWingKind = (k: string | null | undefined): boolean => !!k && k in COL;
const texKey = (kind: string, v: string) => `hwwing_${kind}_${v}`;

export function ensureHwWing(scene: Phaser.Scene, kind: string, done: () => void) {
  const views = Object.keys(FRAMES), need = views.filter((v) => !scene.textures.exists(texKey(kind, v)));
  if (!need.length) { done(); return; }
  let left = need.length;
  for (const v of need) {
    scene.load.once(`filecomplete-spritesheet-${texKey(kind, v)}`, () => { if (--left === 0) done(); });
    scene.load.spritesheet(texKey(kind, v), `sprites/wings/hw/${kind}-${v}.png`, { frameWidth: FW, frameHeight: FH });
  }
  if (!scene.load.isLoading()) scene.load.start();
}

function glowTex(scene: Phaser.Scene, color: string): string {
  const k = `hwglow_${color}`;
  if (scene.textures.exists(k)) return k;
  const c = scene.textures.createCanvas(k, 128, 128)!, g = c.getContext(), q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  q.addColorStop(0, color); q.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = q; g.fillRect(0, 0, 128, 128); c.refresh();
  return k;
}
/** จุดเกิดประกาย = เนื้อปีกทึบเฟรมแรกของมุมนั้น (เว้นกลางตัว ตามแพ็ก) · ตำแหน่งเทียบเท้า */
const masks = new Map<string, [number, number][]>();
function maskOf(scene: Phaser.Scene, kind: string, v: string): [number, number][] {
  const k = texKey(kind, v), hit = masks.get(k); if (hit) return hit;
  const src = scene.textures.get(k).getSourceImage() as HTMLImageElement;
  const c = document.createElement("canvas"); c.width = FW; c.height = FH;
  const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(src, 0, 0, FW, FH, 0, 0, FW, FH);
  const d = x.getImageData(0, 0, FW, FH).data, pts: [number, number][] = [];
  for (let y = 0; y < 70; y++) for (let X = 0; X < FW; X++) if (d[(y * FW + X) * 4 + 3] > 200 && Math.abs(X - FOOT_X) > 16) pts.push([X - FOOT_X, y - FOOT_Y]);
  masks.set(k, pts);
  return pts;
}
interface Spark { x: number; y: number; vx: number; vy: number; l: number; d: number; s: number; c: number }

export class HwWings {
  private img: Phaser.GameObjects.Image;
  private glowA: Phaser.GameObjects.Image | null = null; private glowB: Phaser.GameObjects.Image | null = null;
  private gfx: Phaser.GameObjects.Graphics | null = null; private outline: Phaser.FX.Glow | null = null;
  private sparks: Spark[] = []; private last = 0; private front = false; private view = "";
  private colN: number[];
  /** rich = ปีกของเราเอง: เส้นเรืองแสง (preFX shader) + ประกายเต็ม · ปีกคนอื่นไม่มีเส้นเรือง ประกายน้อย (คนเยอะใส่ปีก FPS ตกหนัก · 2026-11-01) */
  private maxSparks: number;
  constructor(private scene: Phaser.Scene, private inner: Phaser.GameObjects.Container, body: Phaser.GameObjects.Sprite, private kind: string, fx: boolean, rich = true) {
    this.maxSparks = rich ? 28 : 6;
    const col = COL[kind];
    this.colN = col.map((h) => Phaser.Display.Color.HexStringToColor(h).color);
    this.img = scene.add.image(0, body.y, texKey(kind, "0"), 0).setOrigin(FOOT_X / FW, FOOT_Y / FH);
    if (fx) {
      this.glowA = scene.add.image(0, 0, glowTex(scene, col[0]));   // แพ็กใช้ "lighter" บนพื้นมืด · พื้นในเกมสว่าง ผสมปกติให้เห็นเป็นออร่าสี
      this.glowB = scene.add.image(0, 0, glowTex(scene, col[1]));
      this.gfx = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
      this.outline = rich ? this.img.preFX?.addGlow(this.colN[0], 3, 0, false, 0.1, 12) ?? null : null;
    }
    this.place(body, false);
  }
  /** ลำดับชั้น: แสง → ปีก → ประกาย · หลังตัว (หันลง/ข้าง) หรือหน้าตัว (หันขึ้น) */
  private place(body: Phaser.GameObjects.Sprite, front: boolean) {
    const seq = [this.glowA, this.glowB, this.img, this.gfx].filter(Boolean) as Phaser.GameObjects.GameObject[];
    for (const o of seq) this.inner.remove(o);
    if (front) for (const o of seq) this.inner.add(o);
    else { let at = Math.max(0, this.inner.getIndex(body)); for (const o of seq) this.inner.addAt(o, at++); }
    this.front = front;
  }
  update(timeMs: number, dir: string, body: Phaser.GameObjects.Sprite, show: boolean) {
    for (const o of [this.img, this.glowA, this.glowB, this.gfx]) o?.setVisible(show);
    const dt = Math.min(0.05, Math.max(0, (timeMs - (this.last || timeMs)) / 1000)); this.last = timeMs;
    if (!show) return;
    const [v, flip] = VIEW[dir] ?? VIEW.south;
    if (v !== this.view) { this.view = v; this.img.setTexture(texKey(this.kind, v)); this.sparks = []; }
    this.img.setFrame(Math.floor(timeMs / FRAME_MS) % FRAMES[v]).setFlipX(flip);
    const front = v === "4";
    if (front !== this.front) this.place(body, front);
    // เท้าของตัวละคร: ขอบบนเฟรม + 53/64 ของความสูง (เท้าสไปรต์อาชีพแถว 53 ในช่อง 64) · ขนาดตามสเกลตัว
    const sc = Math.abs(body.scaleY) || 1, dh = body.displayHeight, top = body.y - dh * body.originY, fy = top + dh * (53 / 64);
    const bob = Math.sin(timeMs / 620) * sc, fx = body.x;
    this.img.setScale(sc).setPosition(fx, fy + bob);
    if (!this.gfx) return;
    const pul = Math.sin(timeMs / 380);
    if (this.outline) this.outline.outerStrength = 3 + 1.3 * pul;
    // แพ็ก: แสงรัศมี 170/110 (ผ้าใบ 3 เท่า) ที่กึ่งกลางปีก (52, 43.3) และ (52, 46.7) ของเฟรม
    this.glowA!.setPosition(fx, fy + (43.3 - FOOT_Y) * sc + bob).setDisplaySize((2 * 170 / 3) * sc, (2 * 170 / 3) * sc).setAlpha(0.22 + 0.06 * pul);
    this.glowB!.setPosition(fx, fy + (46.7 - FOOT_Y) * sc + bob).setDisplaySize((2 * 110 / 3) * sc, (2 * 110 / 3) * sc).setAlpha(0.16 + 0.05 * pul);
    const k = dt * 60, m = maskOf(this.scene, this.kind, v);   // แพ็กคิดต่อเฟรม 60 Hz · หน่วยผ้าใบหาร 3
    if (m.length && this.sparks.length < this.maxSparks && Math.random() < 0.6 * k * (this.maxSparks / 28)) {
      const p = m[(Math.random() * m.length) | 0];
      this.sparks.push({ x: (flip ? -p[0] : p[0]) + (Math.random() - 0.5) * 8 / 3, y: p[1], vx: (Math.random() - 0.5) * 0.4 / 3, vy: -(0.3 + Math.random() * 0.6) / 3, l: 1, d: 0.012 + Math.random() * 0.01, s: (4 + Math.random() * 5) / 3, c: (Math.random() * 4) | 0 });
    }
    const g = this.gfx; g.clear();
    this.sparks = this.sparks.filter((p) => { p.x += p.vx * k; p.y += p.vy * k; p.l -= p.d * k; return p.l > 0; });
    for (const p of this.sparks) {
      g.fillStyle(this.colN[p.c], Math.min(1, p.l * 1.6, (1 - p.l) * 8 + 0.2));
      const pts: Phaser.Types.Math.Vector2Like[] = [];
      for (let i = 0; i < 8; i++) { const r = (i % 2 ? p.s * 0.2 : p.s) * sc, t = (i * Math.PI) / 4; pts.push({ x: fx + p.x * sc + Math.cos(t) * r, y: fy + p.y * sc + bob + Math.sin(t) * r }); }
      g.fillPoints(pts, true);
    }
  }
  destroy() { this.img.destroy(); this.glowA?.destroy(); this.glowB?.destroy(); this.gfx?.destroy(); }
}
