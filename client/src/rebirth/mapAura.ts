// ออร่าดอกบัวจุติที่เท้าตัวละครในแมพ (แพ็ก rebirth_ui v2 · ImgAura ตัวเดียวกับหน้าจุติ) — ทุกคนเห็น · ปิดได้ในตั้งค่า (ของตัวเอง/ของคนอื่น)
// วาดลง canvas 2 แผ่นต่อคน (หลังตัว = มันดาลา/มงกุฎกลีบครึ่งหลัง · หน้าตัว = กลีบหน้า/ละออง) แล้วเป็นภาพใน container ของตัวละคร
// เบาเครื่อง: วาดใหม่ไม่เกิน 30 ครั้ง/วิ · เฉพาะตัวที่อยู่บนจอ · ละอองของคนอื่นน้อยลง · โหมดประหยัด = ใช้แบบโค้ดล้วนที่ละอองน้อย
import Phaser from "phaser";
import { ImgAura, LotusAura, type Aura } from "./lotusAura";

const W = 150, H = 150, FX = 75, FY = 112, RES = 2;   // หน่วย = พิกเซลโลก · จุดเท้าในแผ่น (FX, FY) · วาดละเอียด 2 เท่า
let seq = 0;

/** ตั้งค่าในเครื่อง: ปิดออร่าของตัวเอง/ของคนอื่น */
export const rbAuraOff = (self: boolean): boolean => { try { return localStorage.getItem(self ? "rbAuraSelfOff" : "rbAuraOthersOff") === "1"; } catch { return false; } };
export function setRbAuraOff(self: boolean, on: boolean) { try { if (on) localStorage.setItem(self ? "rbAuraSelfOff" : "rbAuraOthersOff", "1"); else localStorage.removeItem(self ? "rbAuraSelfOff" : "rbAuraOthersOff"); } catch { /* ไม่มี storage */ } }

export class RebirthMapAura {
  private kb: string; private kf: string;
  private tb: Phaser.Textures.CanvasTexture; private tf: Phaser.Textures.CanvasTexture;
  private ib: Phaser.GameObjects.Image; private if_: Phaser.GameObjects.Image;
  private aura: Aura; private last = 0; private t0 = performance.now();
  constructor(private scene: Phaser.Scene, private inner: Phaser.GameObjects.Container, body: Phaser.GameObjects.Sprite, public tier: number, private self: boolean, lite: boolean) {
    const id = ++seq;
    this.kb = `rba_b${id}`; this.kf = `rba_f${id}`;
    this.tb = scene.textures.createCanvas(this.kb, W * RES, H * RES)!;
    this.tf = scene.textures.createCanvas(this.kf, W * RES, H * RES)!;
    this.ib = scene.add.image(0, 0, this.kb).setScale(1 / RES).setOrigin(FX / W, FY / H);
    this.if_ = scene.add.image(0, 0, this.kf).setScale(1 / RES).setOrigin(FX / W, FY / H);
    this.aura = lite ? (LotusAura.create(self ? 120 : 40) as unknown as Aura) : ImgAura.create(undefined, { haloDy: 66, moteMul: self ? 1 : 0.35, maxMotes: self ? 200 : 60 });
    const at = Math.max(0, inner.getIndex(body));
    const sh = inner.getByName("shadow");
    inner.addAt(this.ib, sh ? inner.getIndex(sh) + 1 : at);   // เหนือเงา ใต้ตัวละคร
    inner.addAt(this.if_, inner.getIndex(body) + 1);
  }
  update(timeMs: number, body: Phaser.GameObjects.Sprite, show: boolean) {
    const vis = show && !rbAuraOff(this.self);
    this.ib.setVisible(vis); this.if_.setVisible(vis);
    if (!vis || timeMs - this.last < 33) return;
    this.last = timeMs;
    const dh = body.displayHeight || 48, feet = body.y - dh * body.originY + dh * 0.94, k = (dh * 0.8) / 74;
    this.ib.setPosition(body.x, feet); this.if_.setPosition(body.x, feet);
    const t = (performance.now() - this.t0) / 1000;
    for (const [tex, front] of [[this.tb, false], [this.tf, true]] as const) {
      const g = tex.getContext();
      g.setTransform(RES, 0, 0, RES, 0, 0); g.clearRect(0, 0, W, H);
      if (front) { this.aura.front(g, FX, FY, this.tier, t, k); this.aura.motes(g, this.tier); }
      else this.aura.back(g, FX, FY, this.tier, t, k);
      tex.refresh();
    }
  }
  destroy() {
    this.ib.destroy(); this.if_.destroy();
    if (this.scene.textures.exists(this.kb)) this.scene.textures.remove(this.kb);
    if (this.scene.textures.exists(this.kf)) this.scene.textures.remove(this.kf);
    void this.inner;
  }
}
