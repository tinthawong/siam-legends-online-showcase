// ปีก Siam Pass บนตัวละครในเกม (kind spw_<สี> · shared/spassWing.ts · แพ็ก siam_pass_wing_v2 ผู้ใช้สั่ง 2026-11-03)
//   ปีกนิ่ง + เอฟเฟกต์บนตัวปีก (spassWingFx.ts) · ตำแหน่ง/ขนาด/หันทิศเหมือนปีกกาชา v2 (v2Wings.ts): กึ่งกลางระดับอก สูง 1.75 × ตัวละคร (77 px)
//   หันข้าง = บีบแนวนอน |cos θ| (ทิศตะวันตกกลับด้านเหมือนตัวละคร: ปีกสมมาตรจึงได้ภาพเดียวกัน) · หันหน้าเข้ากล้อง = ปีกหลังตัว · หันหลัง (เหนือ/ตอ.น./ตต.น.) = ปีกทับตัว
//   ให้เบาเมื่อคนเยอะ: ภาพเอฟเฟกต์ 1 ชุดต่อสี วาดใหม่ไม่เกิน ~30 ครั้ง/วินาที ใช้ร่วมทุกคนที่ใส่สีนั้น (ไม่มีอนุภาค ไม่ใช้ shader) · โหมดประหยัด = ภาพปีกเฉย ๆ
// ไฟล์: sprites/wings/spass/<สี>.webp (สูง 154 = 2 เท่า · tools/import_spass_wing.py)
import Phaser from "phaser";
import { spwColorOf, type SpwColor } from "../../shared/spassWing";
import { SpwPainter } from "./spassWingFx";

const TEX_H = 154, H1 = 77, FRAME_MS = 33;
const DIR_ANG: Record<string, number> = { south: 0, "south-east": 45, east: 90, "north-east": 135, north: 180, "north-west": 225, west: 270, "south-west": 315 };
const texKey = (c: SpwColor) => `spwing_${c}`;

export function ensureSpWing(scene: Phaser.Scene, kind: string, done: () => void) {
  const c = spwColorOf(kind);
  if (!c) return;
  const k = texKey(c);
  if (scene.textures.exists(k)) { done(); return; }
  scene.load.once(`filecomplete-image-${k}`, () => { scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.LINEAR); done(); });   // ภาพวาด (ไม่ใช่พิกเซลอาร์ต): ย่อแบบเรียบ
  scene.load.image(k, `sprites/wings/spass/${c}.webp`);
  if (!scene.load.isLoading()) scene.load.start();
}

/** ของร่วมต่อสี: ตัววาดเอฟเฟกต์ + texture 3 ชั้น (main วาดใหม่ตามเวลา · halo/aura ภาพนิ่ง) */
interface Shared { p: SpwPainter; main: Phaser.Textures.CanvasTexture; halo: string; aura: string; last: number }
const SH = new Map<SpwColor, Shared>();
function shared(scene: Phaser.Scene, c: SpwColor): Shared {
  const hit = SH.get(c), mk = `spw_main_${c}`, hk = `spw_halo_${c}`, ak = `spw_aura_${c}`;
  if (hit && scene.textures.exists(mk) && scene.textures.exists(hk) && scene.textures.exists(ak)) return hit;
  const src = scene.textures.get(texKey(c)).getSourceImage() as HTMLImageElement;
  const p = new SpwPainter(src, c);
  for (const k of [mk, hk, ak]) if (scene.textures.exists(k)) scene.textures.remove(k);
  const main = scene.textures.addCanvas(mk, p.main)!;
  scene.textures.addCanvas(hk, p.halo)!.setFilter(Phaser.Textures.FilterMode.LINEAR);
  scene.textures.addCanvas(ak, p.aura)!.setFilter(Phaser.Textures.FilterMode.LINEAR);
  main.setFilter(Phaser.Textures.FilterMode.LINEAR);
  const r: Shared = { p, main, halo: hk, aura: ak, last: -1 };
  SH.set(c, r);
  return r;
}

export class SpWings {
  private halo: Phaser.GameObjects.Image | null = null;
  private img: Phaser.GameObjects.Image;
  private aura: Phaser.GameObjects.Image | null = null;
  private front = false;
  private sh: Shared | null = null;
  /** fx = เอฟเฟกต์ (ปิดในโหมดประหยัด) */
  constructor(scene: Phaser.Scene, private inner: Phaser.GameObjects.Container, body: Phaser.GameObjects.Sprite, kind: string, fx = true) {
    const c = spwColorOf(kind) ?? "red";
    if (fx) {
      const sh = (this.sh = shared(scene, c));
      this.halo = scene.add.image(0, body.y, sh.halo);
      this.img = scene.add.image(0, body.y, `spw_main_${c}`);
      this.aura = scene.add.image(0, body.y, sh.aura).setBlendMode(Phaser.BlendModes.ADD);
    } else this.img = scene.add.image(0, body.y, texKey(c));
    this.place(body, false);
  }
  private place(body: Phaser.GameObjects.Sprite, front: boolean) {
    const seq = [this.halo, this.img, this.aura].filter(Boolean) as Phaser.GameObjects.GameObject[];
    for (const o of seq) this.inner.remove(o);
    if (front) for (const o of seq) this.inner.add(o);
    else { let at = Math.max(0, this.inner.getIndex(body)); for (const o of seq) this.inner.addAt(o, at++); }
    this.front = front;
  }
  update(timeMs: number, dir: string, body: Phaser.GameObjects.Sprite, show: boolean) {
    for (const o of [this.halo, this.img, this.aura]) o?.setVisible(show);
    if (!show) return;
    const th = (DIR_ANG[dir] ?? 0) * Math.PI / 180, sx = Math.max(0.2, Math.abs(Math.cos(th)));
    const bs = Math.abs(body.scaleY) || 1, dh = body.displayHeight, top = body.y - dh * body.originY + dh * 0.1, h = dh * 0.83;
    const wh = H1 * bs, cx = body.x - Math.sin(th) * 7.8 * bs, cy = top + h * 0.36 + 6.2 * bs;
    const front = Math.cos(th) < -0.2;
    if (front !== this.front) this.place(body, front);
    const sc = wh / TEX_H;
    for (const o of [this.halo, this.img, this.aura]) o?.setPosition(cx, cy).setScale(sc * sx, sc);
    const sh = this.sh;
    if (!sh) return;
    const t = timeMs / 1000;
    this.halo!.setAlpha(SpwPainter.glowAlpha(t));
    this.aura!.setAlpha(SpwPainter.auraAlpha(t));
    const q = Math.floor(timeMs / FRAME_MS);   // วาดใหม่ไม่เกิน ~30 ครั้ง/วิ ต่อสี (ใช้ร่วมทุกคน)
    if (sh.last !== q) { sh.last = q; if (sh.p.render((q * FRAME_MS) / 1000)) sh.main.refresh(); }
  }
  destroy() { this.halo?.destroy(); this.img.destroy(); this.aura?.destroy(); }
}
