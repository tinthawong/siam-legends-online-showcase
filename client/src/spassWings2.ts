// ปีกสายน้ำ (Siam Pass ฤดู 2 · kind sw2_<สี> · shared/spassWing.ts SW2_*) บนตัวละครในเกม
//   ขนาด/ตำแหน่งตามแพ็ก siam_pass_s2_river: สูง 1.5 เท่าตัวละคร (66 px · ฤดู 1 = 77 px) ขอบบนสูงเท่าปีกฤดู 1 · จุดต่อปีก (59% จากบน) ระดับไหล่-อก
//   หันข้าง = บีบแนวนอน |cos θ| · หันหน้าเข้ากล้อง = ปีกหลังตัว · หันหลัง = ปีกทับตัว · ปีกนิ่ง ไม่กระพือ
//   เอฟเฟกต์ spassWing2Fx.ts: ภาพปีก+ออร่า 1 ชุดต่อสี ใช้ร่วมทุกคน (วาดใหม่ไม่เกิน ~30 ครั้ง/วิ) · น้ำ (หยด/ฟอง/วงคลื่น/ปล่อยพลัง) ต่อคน
//   คนเยอะ (ผู้เล่นในจอเกิน SW2_CROWD คน): ปีกของคนอื่นไม่มีน้ำและไม่ปล่อยพลัง (ข้อ 4-5) · โหมดประหยัด (ตั้งค่า) = ภาพปีกเฉย ๆ ทุกคน
// ไฟล์: sprites/wings/spass2/<สี>.webp (สูง 132 = 2 เท่า · tools/import_spass_s2.py)
import Phaser from "phaser";
import { sw2ColorOf, type Sw2Color } from "../../shared/spassWing";
import { Sw2Painter, Sw2Sim, SW2_SHOULDER_Y } from "./spassWing2Fx";

const TEX_H = 132, H2 = 66, H1 = 77, FRAME_MS = 33;
/** ผู้เล่นในแมพเกินนี้ = ปีกของคนอื่นตัดน้ำ/ปล่อยพลัง */
export const SW2_CROWD = 10;
const DIR_ANG: Record<string, number> = { south: 0, "south-east": 45, east: 90, "north-east": 135, north: 180, "north-west": 225, west: 270, "south-west": 315 };
const texKey = (c: Sw2Color) => `sw2wing_${c}`;
const hexNum = (c: string) => parseInt(c.slice(1), 16);

export function ensureSw2Wing(scene: Phaser.Scene, kind: string, done: () => void) {
  const c = sw2ColorOf(kind);
  if (!c) return;
  const k = texKey(c);
  if (scene.textures.exists(k)) { done(); return; }
  scene.load.once(`filecomplete-image-${k}`, () => { scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.LINEAR); done(); });
  scene.load.image(k, `sprites/wings/spass2/${c}.webp`);
  if (!scene.load.isLoading()) scene.load.start();
}

/** ของร่วมต่อสี × แบบ (pulse = มีปล่อยพลัง) */
interface Shared { p: Sw2Painter; main: Phaser.Textures.CanvasTexture; mk: string; a1: string; a2: string; last: number }
const SH = new Map<string, Shared>();
function shared(scene: Phaser.Scene, c: Sw2Color, pulse: boolean): Shared {
  const id = `${c}_${pulse ? 1 : 0}`, hit = SH.get(id), mk = `sw2_main_${id}`, a1 = `sw2_a1_${id}`, a2 = `sw2_a2_${id}`;
  if (hit && scene.textures.exists(mk) && scene.textures.exists(a1) && scene.textures.exists(a2)) return hit;
  const src = scene.textures.get(texKey(c)).getSourceImage() as HTMLImageElement;
  const p = new Sw2Painter(src, c, pulse);
  for (const k of [mk, a1, a2]) if (scene.textures.exists(k)) scene.textures.remove(k);
  const main = scene.textures.addCanvas(mk, p.main)!;
  main.setFilter(Phaser.Textures.FilterMode.LINEAR);
  scene.textures.addCanvas(a1, p.aura1)!.setFilter(Phaser.Textures.FilterMode.LINEAR);
  scene.textures.addCanvas(a2, p.aura2)!.setFilter(Phaser.Textures.FilterMode.LINEAR);
  const r: Shared = { p, main, mk, a1, a2, last: -1 };
  SH.set(id, r);
  return r;
}

export class Sw2Wings {
  private a1: Phaser.GameObjects.Image | null = null;
  private a2: Phaser.GameObjects.Image | null = null;
  private img: Phaser.GameObjects.Image;
  private water: Phaser.GameObjects.Graphics | null = null;
  private sim: Sw2Sim | null = null;
  private front = false;
  private sh: Shared | null = null;
  private full = true;
  private crowdAt = -1e9;
  private lastT = -1;
  private readonly c: Sw2Color;
  /** fx = เอฟเฟกต์ (ปิดในโหมดประหยัด) · isMe = ตัวเรา (น้ำเต็มเสมอ) · crowded = ผู้เล่นในแมพเยอะไหม (เช็กวิละครั้ง) */
  constructor(private scene: Phaser.Scene, private inner: Phaser.GameObjects.Container, body: Phaser.GameObjects.Sprite, kind: string, private fx = true, private isMe = false, private crowded: () => boolean = () => false) {
    const c = (this.c = sw2ColorOf(kind) ?? "sapphire");
    if (fx) {
      this.full = isMe || !crowded();
      const sh = (this.sh = shared(scene, c, this.full));
      this.water = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
      this.sim = new Sw2Sim(isMe ? 90 : 30);
      this.a1 = scene.add.image(0, body.y, sh.a1).setBlendMode(Phaser.BlendModes.ADD);
      this.a2 = scene.add.image(0, body.y, sh.a2).setBlendMode(Phaser.BlendModes.ADD);
      this.img = scene.add.image(0, body.y, sh.mk);
    } else this.img = scene.add.image(0, body.y, texKey(c));
    this.place(body, false);
  }
  private seq(): Phaser.GameObjects.GameObject[] { return [this.water, this.a1, this.a2, this.img].filter(Boolean) as Phaser.GameObjects.GameObject[]; }
  private place(body: Phaser.GameObjects.Sprite, front: boolean) {
    const seq = this.seq();
    for (const o of seq) this.inner.remove(o);
    if (front) for (const o of seq) this.inner.add(o);
    else { let at = Math.max(0, this.inner.getIndex(body)); for (const o of seq) this.inner.addAt(o, at++); }
    this.front = front;
  }
  update(timeMs: number, dir: string, body: Phaser.GameObjects.Sprite, show: boolean) {
    for (const o of [this.a1, this.a2, this.img, this.water]) o?.setVisible(show);
    if (!show) return;
    const th = (DIR_ANG[dir] ?? 0) * Math.PI / 180, sx = Math.max(0.2, Math.abs(Math.cos(th)));
    const bs = Math.abs(body.scaleY) || 1, dh = body.displayHeight, top = body.y - dh * body.originY + dh * 0.1, h = dh * 0.83;
    const wh = H2 * bs, cx = body.x - Math.sin(th) * 7.8 * bs, cy = top + h * 0.36 + 6.2 * bs - ((H1 - H2) / 2) * bs;   // ขอบบนปีกเท่าปีกฤดู 1 (spassWings.ts)
    const front = Math.cos(th) < -0.2;
    if (front !== this.front) this.place(body, front);
    let sh = this.sh;
    if (sh && !this.isMe && timeMs - this.crowdAt > 1000) {   // คนเยอะ/น้อยลง: สลับแบบมีน้ำ/ไม่มีน้ำ
      this.crowdAt = timeMs;
      const full = !this.crowded();
      if (full !== this.full) {
        this.full = full; sh = this.sh = shared(this.scene, this.c, full);
        this.a1!.setTexture(sh.a1); this.a2!.setTexture(sh.a2); this.img.setTexture(sh.mk);
        if (!full) { this.sim!.parts = []; this.water!.clear(); }
      }
    }
    if (!sh) { this.img.setPosition(cx, cy).setScale((wh / TEX_H) * sx, wh / TEX_H); return; }
    const t = timeMs / 1000, sc = wh / sh.p.h;
    for (const o of [this.a1!, this.a2!, this.img]) o.setPosition(cx, cy).setScale(sc * sx, sc);
    const pl = sh.p.pl(t), [al1, al2] = sh.p.auraAlpha(t, pl);
    this.a1!.setAlpha(al1); this.a2!.setAlpha(al2);
    const q = Math.floor(timeMs / FRAME_MS);   // วาดใหม่ไม่เกิน ~30 ครั้ง/วิ ต่อสี (ใช้ร่วมทุกคน)
    if (sh.last !== q) { sh.last = q; if (sh.p.render((q * FRAME_MS) / 1000)) sh.main.refresh(); }
    // น้ำ (ข้อ 4-5): ต่อคน · ไม่เต็ม = ไม่วาด
    const g = this.water!;
    g.clear();
    if (!this.full) return;
    const dt = this.lastT < 0 ? 0 : (timeMs - this.lastT) / 1000;
    this.lastT = timeMs;
    this.sim!.step(sh.p, dt, t);
    const k = wh / 200, c = sh.p.c, c0 = hexNum(c[0]), c1 = hexNum(c[1]), feet = top + h;
    for (let i = 0; i < 3; i++) { const ph = (t * 0.5 + i / 3) % 1; g.lineStyle(Math.max(0.6, 2 * k), c1, 0.35 * (1 - ph)); g.strokeEllipse(body.x, feet + 2 * k, (80 + ph * 240) * k, (20 + ph * 56) * k); }
    if (pl > 0) {
      const z = 1 - pl, sy = cy + (SW2_SHOULDER_Y - 0.5) * wh;
      g.lineStyle(Math.max(1, 3 * k), 0xffffff, pl * 0.9); g.strokeEllipse(cx, sy, (60 + z * 520) * k, (24 + z * 220) * k);
      g.lineStyle(Math.max(1, 10 * k), c0, pl * 0.5); g.strokeEllipse(cx, sy, (60 + z * 520) * k, (24 + z * 220) * k);
    }
    for (const p of this.sim!.parts) {
      const f = p.age / p.life, a = Math.min(1, (1 - f) * 1.6), x = cx + p.x * wh * sx, y = cy + p.y * wh, r = Math.max(0.5, p.r * wh);
      if (p.k === "bub") { g.lineStyle(Math.max(0.5, 1.2 * k), c1, a * 0.8); g.strokeCircle(x, y, r); }
      else if (p.k === "drip") { g.fillStyle(c1, a); g.fillEllipse(x, y, 4 * k, 7 * k); }
      else { g.fillStyle(p.k === "spl" ? 0xe8faff : c1, a); g.fillCircle(x, y, r); }
    }
  }
  destroy() { this.a1?.destroy(); this.a2?.destroy(); this.img.destroy(); this.water?.destroy(); }
}
