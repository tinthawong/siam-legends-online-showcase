// ออร่าม่วงค้างติดตัว (คอสตูม · ภาพล้วน) — ใช้ PurpleAuraVfx 'aura' (loop) ของผู้ใช้ใน purpleAuraVfx.ts (พาเลตต์ม่วง)
// ใช้กับ shared/costumeConfig.ts (hasPurpleAura) · ไม่ผูกกับอาชีพ: วาดตัวละครจริง (body) ลงผืน 68×68 ให้เอฟเฟกต์ใช้เป็นขอบเรือง
import Phaser from "phaser";

const W = 144, H = 112, FX = 72, FY = 88;    // ผืนผ้าใบ · จุดเท้า (72,88) ตามที่ PurpleAuraVfx กำหนด
const CELL = 68, FOOT = 55;                  // ผืนตัวละคร 68×68 เท้าบรรทัด 55
let seq = 0;

export class CostumeAura {
  private fx: any = null;
  private sc = document.createElement("canvas");
  private back!: Phaser.GameObjects.Image;
  private front!: Phaser.GameObjects.Image;
  private backTex!: Phaser.Textures.CanvasTexture;
  private frontTex!: Phaser.Textures.CanvasTexture;
  private last = -1;
  private gone = false;

  constructor(private scene: Phaser.Scene, private inner: Phaser.GameObjects.Container, body: Phaser.GameObjects.Sprite) {
    this.sc.width = this.sc.height = CELL;
    const n = ++seq;
    this.backTex = scene.textures.createCanvas(`aura_${n}b`, W, H)!;
    this.frontTex = scene.textures.createCanvas(`aura_${n}f`, W, H)!;
    this.back = scene.add.image(0, 0, this.backTex.key).setOrigin(FX / W, FY / H).setVisible(false);
    this.front = scene.add.image(0, 0, this.frontTex.key).setOrigin(FX / W, FY / H).setVisible(false);
    inner.addAt(this.back, Math.max(0, inner.getIndex(body)));
    inner.add(this.front);
    import("./purpleAuraVfx").then((m: any) => {   // โหลดเอฟเฟกต์ตอนมีคนใส่เท่านั้น
      if (this.gone) return;
      this.fx = new m.PurpleAuraVfx("aura", 7, { loop: true, tilePx: 32, w: W, h: H });
      this.fx.start();
    }).catch(() => {});
  }

  private drawAt = -1e9; private carry = 0;
  update(timeMs: number, body: Phaser.GameObjects.Sprite, show: boolean) {
    const dt = this.last < 0 ? 0 : Math.min(0.05, (timeMs - this.last) / 1000);
    this.last = timeMs;
    this.back.setVisible(show && !!this.fx); this.front.setVisible(show && !!this.fx);
    if (!show || !this.fx) return;
    { const s0 = body.flipX ? -1 : 1; for (const im of [this.back, this.front]) im.setPosition(body.x, body.y).setScale(s0, 1); }   // ตำแหน่งตามตัวทุกเฟรม
    if (timeMs - this.drawAt < 33) { this.carry += dt; return; }   // วาด 30 ครั้ง/วิ (เดิมทุกเฟรม · ตรวจ FPS ตก 2026-11-15) · เวลาที่ข้ามสะสมไว้ให้ท่าเดินเท่าเดิม
    this.drawAt = timeMs;
    const f = body.frame, img = body.texture.getSourceImage() as CanvasImageSource;
    const sx = this.sc.getContext("2d")!;
    sx.clearRect(0, 0, CELL, CELL);
    sx.save();
    if (body.flipX) { sx.translate(CELL, 0); sx.scale(-1, 1); }
    sx.drawImage(img, f.cutX, f.cutY, f.cutWidth, f.cutHeight, Math.round(CELL / 2 - f.cutWidth / 2), Math.round(FOOT - body.originY * f.cutHeight), f.cutWidth, f.cutHeight);
    sx.restore();
    this.fx.update(Math.min(0.1, dt + this.carry), this.sc); this.carry = 0;
    const bc = this.backTex.getContext(), fc = this.frontTex.getContext();
    bc.imageSmoothingEnabled = false; bc.clearRect(0, 0, W, H); fc.clearRect(0, 0, W, H);
    bc.save(); bc.translate(0, 0); this.fx.drawBack(bc, this.sc); bc.restore();
    fc.save(); fc.translate(0, 0); this.fx.draw(fc, this.sc); fc.restore();
    this.backTex.refresh(); this.frontTex.refresh();
    const sxn = body.flipX ? -1 : 1;
    for (const im of [this.back, this.front]) im.setPosition(body.x, body.y).setScale(sxn, 1);
  }

  destroy() {
    this.gone = true;
    for (const o of [this.back, this.front]) o.destroy();
    this.scene.textures.remove(this.backTex.key); this.scene.textures.remove(this.frontTex.key);
    void this.inner;
  }
}
