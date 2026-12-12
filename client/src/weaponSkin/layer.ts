// สกินอาวุธบนตัวละครหนึ่งตัว: ภาพเอฟเฟกต์ (WeaponFx) วางทับ body ตรงอาวุธ · ตามเฟรม/ทิศ/กลับด้านของ body ทุกเฟรม
// ตอนท่าสกิลที่วาดตัวละครเอง (body ซ่อน) skillVfx เรียก drawSkill ให้วาดลงผืนผ้าใบของสกินนั้นแทน → เอฟเฟกต์ติดอาวุธตลอดแม้ใช้สกิล
// มาสก์อาวุธ = <แผ่น>-wmask.png (tools/make_weapon_masks.py) ตำแหน่งตรงกับแผ่นต้นฉบับ · ภาพเท่านั้น ไม่ตัดสินอะไร
import Phaser from "phaser";
import { PAD, WeaponFx, prepareFrame, type WFrame } from "./weaponFx";

const masks = new Map<string, HTMLImageElement | null>();   // url → ภาพมาสก์ (null = กำลังโหลด/โหลดไม่ได้)
function maskOf(url: string): HTMLImageElement | null {
  if (masks.has(url)) return masks.get(url) ?? null;
  masks.set(url, null);
  const im = new Image();
  im.onload = () => masks.set(url, im);
  im.src = url;
  return null;
}
/** เฟรมที่เตรียมแล้ว (ธีม + แผ่น + ตำแหน่งช่อง) — ใช้ร่วมกันทุกตัวละคร · null = ช่องนั้นไม่เห็นอาวุธ */
const frames = new Map<string, WFrame | null>();
const scratch = (() => { let a: HTMLCanvasElement | null = null, b: HTMLCanvasElement | null = null; return (w: number, h: number) => { a ??= document.createElement("canvas"); b ??= document.createElement("canvas"); for (const c of [a, b]) { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } c.getContext("2d")!.clearRect(0, 0, w, h); } return [a, b] as const; }; })();
function frameOf(key: string, theme: string, src: CanvasImageSource, sx: number, sy: number, mask: HTMLImageElement, mx: number, my: number, w: number, h: number): WFrame | null {
  const hit = frames.get(key);
  if (hit !== undefined) return hit;
  const [fc, mc] = scratch(w, h);
  fc.getContext("2d")!.drawImage(src, sx, sy, w, h, 0, 0, w, h);
  mc.getContext("2d")!.drawImage(mask, mx, my, w, h, 0, 0, w, h);
  const f = prepareFrame(theme, fc, mc, w, h);
  if (frames.size > 900) frames.clear();
  frames.set(key, f);
  return f;
}

/** ตัวอย่างสกินอาวุธในร้านทอง (ui/wingPreview.ts): เฟรมที่เตรียมแล้วของช่อง (sx,sy) ในแผ่น · null = มาสก์ยังโหลดไม่เสร็จ/ช่องนี้ไม่เห็นอาวุธ */
export function previewWeaponFrame(kind: string, src: CanvasImageSource, sx: number, sy: number, maskUrl: string, w: number, h: number): WFrame | null {
  const mask = maskOf(maskUrl);
  return mask ? frameOf(`${kind}|prev|${maskUrl}|${sx}|${sy}`, kind, src, sx, sy, mask, sx, sy, w, h) : null;
}

/** เหมือน previewWeaponFrame แต่ภาพตัวละครเป็นผ้าใบที่ตัดมาแล้ว (เริ่ม 0,0) · มาสก์อ่านตามพิกัดในแผ่นเต็ม (mx,my) — หน้าโปรไฟล์ */
export function previewWeaponFrameAt(kind: string, src: CanvasImageSource, maskUrl: string, mx: number, my: number, w: number, h: number): WFrame | null {
  const mask = maskOf(maskUrl);
  return mask ? frameOf(`${kind}|pf|${maskUrl}|${mx}|${my}`, kind, src, 0, 0, mask, mx, my, w, h) : null;
}

let seq = 0;
export class WeaponSkinLayer {
  private fx: WeaponFx;
  private img: Phaser.GameObjects.Image | null = null;
  private tex: Phaser.Textures.CanvasTexture | null = null;
  constructor(private scene: Phaser.Scene, private inner: Phaser.GameObjects.Container, readonly kind: string) {
    this.fx = new WeaponFx(kind, 7 + (seq % 5));
  }

  /** ทุกเฟรม: วางเอฟเฟกต์ทับ body · body ซ่อน (ท่าสกิลวาดเอง/แดช) หรือสลบ = ซ่อน (ท่าสกิลวาดผ่าน drawSkill) · maskUrl = null = ไม่มีมาสก์ (ไม่ใช่สไปรต์อาชีพ) */
  update(dtSec: number, body: Phaser.GameObjects.Sprite, maskUrl: string | null, alive: boolean): void {
    const fr = body.frame, mask = maskUrl ? maskOf(maskUrl) : null;
    if (!alive || !body.visible || !body.active || !mask || !fr) { this.img?.setVisible(false); return; }
    // นอกจอ = ไม่วาด/ไม่อัปโหลด texture (ประหยัดเครื่องตอนคนเยอะ)
    const m = body.getWorldTransformMatrix(), view = this.scene.cameras.main.worldView;
    if (m.tx < view.x - 80 || m.tx > view.right + 80 || m.ty < view.y - 80 || m.ty > view.bottom + 120) { this.img?.setVisible(false); return; }
    const w = fr.cutWidth, h = fr.cutHeight;
    const f = frameOf(`${this.kind}|${body.texture.key}|${fr.name}`, this.kind, fr.source.image as CanvasImageSource, fr.cutX, fr.cutY, mask, fr.cutX, fr.cutY, w, h);
    this.fx.flipDir = body.flipX ? -1 : 1;
    this.fx.setFrame(f);
    this.fx.update(dtSec);
    this.fx.render();
    const img = this.blit();
    if (!img) return;
    const W = this.fx.width, H = this.fx.height;
    img.setPosition(body.x, body.y).setOrigin((PAD + body.originX * w) / W, (PAD + body.originY * h) / H)
      .setFlipX(body.flipX).setScale(body.scaleX, body.scaleY).setAlpha(body.alpha).setVisible(true);
    const bi = this.inner.getIndex(body);
    if (bi >= 0 && this.inner.getIndex(img) !== bi + 1) this.inner.moveAbove(img, body);
  }

  /** ท่าสกิลที่วาดตัวละครเอง: วาดเอฟเฟกต์ลงผืนผ้าใบเดียวกับตัวละคร ((x, y) = มุมซ้ายบนของช่อง) */
  drawSkill(ctx: CanvasRenderingContext2D, frame: HTMLCanvasElement, x: number, y: number, m: { url: string; sx: number; sy: number; size: number }, dtSec: number): void {
    const mask = maskOf(m.url);
    if (!mask) return;
    // แคชตามช่องในแผ่น (คนละสีผม/ตาใช้ร่วมกันได้: เปลี่ยนสีแค่ผม/ตา ไม่แตะอาวุธ)
    const f = frameOf(`${this.kind}|skill|${m.url}|${m.sx}|${m.sy}`, this.kind, frame, 0, 0, mask, m.sx, m.sy, m.size, m.size);
    this.fx.flipDir = 1;
    this.fx.setFrame(f);
    this.fx.update(dtSec);
    this.fx.render();
    ctx.drawImage(this.fx.canvas, Math.round(x) - PAD, Math.round(y) - PAD);
  }

  /** คัดลอกผืนผ้าใบของเอฟเฟกต์ขึ้น texture (สร้างใหม่เมื่อขนาดเฟรมเปลี่ยน) */
  private blit(): Phaser.GameObjects.Image | null {
    const W = this.fx.width, H = this.fx.height;
    if (!this.tex || this.tex.width !== W || this.tex.height !== H) {
      const old = this.tex;
      this.tex = this.scene.textures.createCanvas(`wsk_layer_${++seq}`, W, H);
      if (!this.tex) return null;
      if (this.img) this.img.setTexture(this.tex.key);
      else { this.img = this.scene.add.image(0, 0, this.tex.key); this.inner.add(this.img); }
      old?.destroy();
    }
    const c = this.tex.getContext();
    c.clearRect(0, 0, W, H);
    c.drawImage(this.fx.canvas, 0, 0);
    this.tex.refresh();
    return this.img;
  }

  /** ผู้ใส่สกินตีคริ: แสงวาบ/วงแสง/อนุภาคแตกที่อาวุธ (ธีมที่มี cflash เช่นอัสนีบาต) · ธีมอื่นไม่ทำอะไร */
  crit(): void { if (this.fx.th.cflash) this.fx.crit(); }

  destroy(): void {
    this.img?.destroy(); this.img = null;
    this.tex?.destroy(); this.tex = null;
  }
}
