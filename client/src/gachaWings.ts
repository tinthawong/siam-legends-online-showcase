// ปีกกาชา 8 แบบ (shared/wingGacha.ts) บนตัวละคร — วาดแบบเดียวกับต้นแบบ art/gacha/wing (drawCharDir):
//   แถบภาพ 8 เฟรม = ปีกหันหน้ากระพือ (130 ms/เฟรม) · หมุนตามทิศด้วยการบีบแนวนอน |cos θ| · หันขึ้น (เหนือ) = ปีกอยู่หน้าตัว นอกนั้นอยู่หลังตัว
//   ตำแหน่ง: กึ่งกลางแนวนอนของตัว · ปีกต่ำกว่าขอบบนของตัว 36% ของความสูงตัว (ตามต้นแบบ)
// ไฟล์: sprites/wings/gacha/<kind>.png (tools/import_wing_gacha.py) · โหลดเมื่อมีคนสวมเท่านั้น
import Phaser from "phaser";
import { V2_WING_W1, isV2WingKind } from "./v2Wings";

/** ความสูงเฟรมของแต่ละแบบ (กว้าง 78 px ทุกแบบ = 624/8) */
const FH: Record<string, number> = { flame: 81, garuda: 76, hamsa: 75, kinnari: 75, kranok: 79, lotus: 74, naga: 78, night: 73, wb_erw: 78, wb_nag: 78, wb_tsk: 78, hw_pumpkin: 78, hw_batcandy: 78, hw_ghost: 78, hw_skull: 78 };   // wb_* = ปีกบอสโลก (tools/import_wb_wings.py) · hw_* = ปีกฮาโลวีน (tools/import_halloween_assets.py)
export const GACHA_WING_KINDS = Object.keys(FH);
export const isGachaWingKind = (k: string | null | undefined): boolean => !!k && (k in FH || isV2WingKind(k));   // v2_* = ปีกกาชาชุด v2 (ในเกมวาดด้วย v2Wings.ts · ที่นี่ใช้แค่หน้าโปรไฟล์)
const FW = 78, FRAMES = 8, FRAME_MS = 130;
/** ค่าภาพปีกกาชาสำหรับวาดด้วย canvas (หน้าโปรไฟล์) — ชุดเดียวกับในเกม */
export const gachaWingSheet = (kind: string) => isV2WingKind(kind)
  ? { url: `sprites/wings/gacha/${kind}.png`, fw: V2_WING_W1[kind], fh: 77, frames: 1, frameMs: FRAME_MS }   // ปีก v2: ภาพนิ่งภาพเดียว (ไม่กระพือ)
  : { url: `sprites/wings/gacha/${kind}.png`, fw: FW, fh: FH[kind] ?? 76, frames: FRAMES, frameMs: FRAME_MS };
export const GACHA_DIR_ANG = { south: 0, "south-east": 45, east: 90, "north-east": 135, north: 180, "north-west": 225, west: 270, "south-west": 315 } as Readonly<Record<string, number>>;
const DIR_ANG: Record<string, number> = { south: 0, "south-east": 45, east: 90, "north-east": 135, north: 180, "north-west": 225, west: 270, "south-west": 315 };
const key = (k: string) => `gwing_${k}`;
const queued = new WeakMap<Phaser.Scene, Set<string>>();

export function ensureGachaWing(scene: Phaser.Scene, kind: string, done: () => void) {
  const k = key(kind);
  if (scene.textures.exists(k)) { done(); return; }
  scene.load.once(`filecomplete-spritesheet-${k}`, done);
  let q = queued.get(scene); if (!q) { q = new Set(); queued.set(scene, q); }
  if (!q.has(kind)) { q.add(kind); scene.load.spritesheet(k, `sprites/wings/gacha/${kind}.png`, { frameWidth: FW, frameHeight: FH[kind] ?? 76 }); }
  if (!scene.load.isLoading()) scene.load.start();
}

/** ปีกบอสโลก: แสงเรืองสีประจำบอสรอบปีก แบบหน้าลองใส่ (ui/worldBoss.ts .sl.try drop-shadow) · ผู้ใช้แจ้ง 2026-10-28 ในเกมไม่มีเอฟเฟกต์ */
const WB_GLOW: Record<string, number> = { wb_erw: 0x9ad84a, wb_nag: 0x2fe0c0, wb_tsk: 0xff4a2a };

export class GachaWings {
  private img: Phaser.GameObjects.Image;
  private front = false;
  private glow: Phaser.FX.Glow | null = null;
  constructor(scene: Phaser.Scene, private inner: Phaser.GameObjects.Container, body: Phaser.GameObjects.Sprite, private kind: string, fx = true) {
    this.img = scene.add.image(0, body.y, key(kind), 0).setOrigin(0.5, 0.5);
    inner.addAt(this.img, Math.max(0, inner.getIndex(body)));   // เริ่มที่หลังตัว
    const gc = WB_GLOW[kind];
    if (fx && gc !== undefined && this.img.preFX) { this.img.preFX.padding = 6; this.glow = this.img.preFX.addGlow(gc, 3, 0, false, 0.1, 12); }   // WebGL เท่านั้น (canvas = ไม่มี preFX ข้าม)
  }
  update(timeMs: number, dir: string, body: Phaser.GameObjects.Sprite, show: boolean) {
    this.img.setVisible(show);
    if (!show) return;
    const fh = FH[this.kind] ?? 76;
    this.img.setFrame(Math.floor(timeMs / FRAME_MS) % FRAMES);
    if (this.glow) this.glow.outerStrength = 2.4 + 1.2 * Math.sin(timeMs / 380);   // เรืองเต้นตามจังหวะ
    const th = (DIR_ANG[dir] ?? 0) * Math.PI / 180;
    const sx = Math.max(0.2, Math.abs(Math.cos(th)));
    const dh = body.displayHeight, frameTop = body.y - dh * body.originY, top = frameTop + dh * 0.1, h = dh * 0.83;
    this.img.setScale(sx, 1);
    this.img.x = body.x - Math.sin(th) * FW * 0.1;
    this.img.y = top + h * 0.36 + fh * 0.08;
    const front = Math.cos(th) < -0.2;   // หันขึ้น: ปีกบังตัว (อยู่หน้า)
    if (front !== this.front) {
      this.front = front;
      this.inner.remove(this.img);
      if (front) this.inner.add(this.img); else this.inner.addAt(this.img, Math.max(0, this.inner.getIndex(body)));
    }
  }
  destroy() { this.img.destroy(); }
}
