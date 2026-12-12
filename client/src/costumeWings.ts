// ปีกคอสตูม 8 ทิศ (ภาพล้วน) 2 แบบ: อสูรราตรี (demon · GM/ผู้ได้รับแจก ตามชื่อใน shared/costumeConfig.ts) และคริสตัลจันทรา (crystal · ซื้อในร้านทอง server ส่ง wing)
// ชีต 12 เฟรม × 16 แถว เซลล์ 160×128 · แถว = ทิศ×2 + ชั้น (0 = วาดก่อนตัวละคร/อยู่หลังตัว, 1 = วาดหลังตัว/อยู่หน้าตัว) · ทิศ S SE E NE N NW W SW
// ไฟล์: sprites/wings/demon.png (art/costume/wings/wings_demon.png) · sprites/wings/crystal.png (art/costume/wings/wings_crystal.png)
// เท้าตัวละครในเซลล์ = (80,95) (ตัวละคร 68px วางที่ (46,40) จุดเท้ากึ่งกลาง (34,55)) · แสงรอบตัววาดด้วยโค้ด (อสูร = แดง 220,50,80 · คริสตัล = ฟ้า 140,200,255)
import Phaser from "phaser";

export type WingKind = "demon" | "crystal" | "angel" | "phoenix";
const KINDS: Record<WingKind, { sheet: string; glow: string; url: string; c0: string; c1: string }> = {
  demon: { sheet: "wing_demon", glow: "wing_demon_glow", url: "sprites/wings/demon.png", c0: "rgba(220,50,80,1)", c1: "rgba(110,25,80,0)" },
  crystal: { sheet: "wing_crystal", glow: "wing_crystal_glow", url: "sprites/wings/crystal.png", c0: "rgba(140,200,255,1)", c1: "rgba(60,100,220,0)" },
  angel: { sheet: "wing_angel", glow: "wing_angel_glow", url: "sprites/wings/angel.png", c0: "rgba(255,225,140,1)", c1: "rgba(255,190,80,0)" },
  phoenix: { sheet: "wing_phoenix", glow: "wing_phoenix_glow", url: "sprites/wings/phoenix.png", c0: "rgba(255,140,50,1)", c1: "rgba(220,60,20,0)" },
};
const queued = new WeakMap<Phaser.Scene, Set<WingKind>>();
const CELL_W = 160, CELL_H = 128, FRAMES = 12;
const FEET_X = 80, FEET_Y = 95;                  // เท้าในเซลล์ (px)
const PERIOD_S = (Math.PI * 2) / 2.2;            // ปีกกระพือครบรอบ ~2.86 วิ
const GLOW_CENTER_UP = 32;                       // กึ่งกลางตัวสูงกว่าเท้า (px)
const DIR_ROW: Record<string, number> = {
  south: 0, "south-east": 1, east: 2, "north-east": 3, north: 4, "north-west": 5, west: 6, "south-west": 7,
};
/** ค่าชุดเดียวกับในเกม สำหรับตัวอย่างปีกในร้านทอง (ui/wingPreview.ts · วาดด้วย canvas ไม่ใช้ Phaser) */
export const WING_GEOM = { CELL_W, CELL_H, FRAMES, FEET_X, FEET_Y, PERIOD_S, GLOW_CENTER_UP, DIR_ROW } as const;
export const wingArt = (kind: WingKind) => ({ url: KINDS[kind].url, c0: KINDS[kind].c0, c1: KINDS[kind].c1 });

/** โหลดชีตปีกตอนมีคนใส่เท่านั้น (400–600 KB — คนอื่นไม่ต้องโหลด) แล้วเรียก done */
export function ensureWingSheet(scene: Phaser.Scene, done: () => void, kind: WingKind = "demon") {
  const k = KINDS[kind];
  if (scene.textures.exists(k.sheet)) { done(); return; }
  scene.load.once(`filecomplete-spritesheet-${k.sheet}`, done);
  let q = queued.get(scene); if (!q) { q = new Set(); queued.set(scene, q); }
  if (!q.has(kind)) {   // สั่งโหลดครั้งเดียวต่อฉากต่อแบบ (แม้ตอนนั้นกำลังโหลดไฟล์อื่นอยู่ก็ต้องลงคิว)
    q.add(kind);
    scene.load.spritesheet(k.sheet, k.url, { frameWidth: CELL_W, frameHeight: CELL_H });
  }
  if (!scene.load.isLoading()) scene.load.start();
}

/** แสงนุ่ม ๆ รอบตัว (สร้างครั้งเดียวต่อแบบ ใช้ร่วม) */
function ensureGlow(scene: Phaser.Scene, kind: WingKind) {
  const k = KINDS[kind];
  if (scene.textures.exists(k.glow)) return;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, k.c0);
  gr.addColorStop(1, k.c1);
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  scene.textures.addImage(k.glow, cv as unknown as HTMLImageElement);
}

export class CostumeWings {
  private glow: Phaser.GameObjects.Image;
  private back: Phaser.GameObjects.Image;
  private front: Phaser.GameObjects.Image;

  /** inner = container ที่มีเงา + body · ปีกหลังแทรกใต้ body, ปีกหน้าต่อท้าย (ต้องรอชีตโหลดเสร็จก่อนสร้าง) */
  constructor(scene: Phaser.Scene, private inner: Phaser.GameObjects.Container, body: Phaser.GameObjects.Sprite, kind: WingKind = "demon") {
    ensureGlow(scene, kind);
    const k = KINDS[kind];
    const fy = body.y;   // เท้า = ตำแหน่ง body (origin อยู่ที่เท้า)
    this.glow = scene.add.image(0, fy - GLOW_CENTER_UP, k.glow).setOrigin(0.5).setDisplaySize(104, 104);
    this.back = scene.add.image(0, fy, k.sheet, 0).setOrigin(FEET_X / CELL_W, FEET_Y / CELL_H);
    this.front = scene.add.image(0, fy, k.sheet, 1).setOrigin(FEET_X / CELL_W, FEET_Y / CELL_H);
    const i = Math.max(0, inner.getIndex(body));
    inner.addAt(this.glow, i);
    inner.addAt(this.back, i + 1);
    inner.add(this.front);
  }

  /** เรียกทุกเฟรม · timeMs = เวลาฉาก · show = false ซ่อน (สลบ/กำลังแดชที่ซ่อนตัวเดิม) */
  update(timeMs: number, dir: string, body: Phaser.GameObjects.Sprite, show: boolean) {
    for (const o of [this.glow, this.back, this.front]) o.setVisible(show);
    if (!show) return;
    const t = timeMs / 1000;
    const f = Math.floor((((t % PERIOD_S) + PERIOD_S) % PERIOD_S) / PERIOD_S * FRAMES);
    const row = (DIR_ROW[dir] ?? 0) * 2;
    this.back.setFrame(row * FRAMES + f);
    this.front.setFrame((row + 1) * FRAMES + f);
    const fy = body.y;
    this.glow.y = fy - GLOW_CENTER_UP;
    this.back.y = this.front.y = fy;
    this.glow.setAlpha(0.2 + 0.08 * (0.5 + 0.5 * Math.sin(t * 2.2)));
  }

  destroy() {
    for (const o of [this.glow, this.back, this.front]) o.destroy();
    void this.inner;
  }
}
