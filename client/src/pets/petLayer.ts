// สัตว์เลี้ยง: ภาพตามเจ้าของ (client เท่านั้น — server แค่บอกว่าใครมีตัวไหนชื่ออะไร + เก็บของให้) · ภาพ sprites/pets/<sprite>/sheet.png
// แผ่นแบบอื่นต่อตัว (pets.json idleRows/walkRows · ปลาตะเพียนทอง 88×88 9 คอลัมน์ 5 ทิศ ย่อ 0.45 ลอย 12 px): petSheetOf
import Phaser from "phaser";
import { petFrameOf, petSheetOf, type PetSheetDir } from "../../../shared/petConfig";
import type { WorldLabel, WorldLabels } from "../ui/worldLabels";

export const PET_DIRS = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"] as const;
type PetDir = (typeof PET_DIRS)[number];
const COLS = 11;   // ขนาดเฟรมต่อสัตว์: petFrameOf (ลิง 48 · ตัวอื่น 44)
const COUNT = (row: number) => (row === 1 || row === 9 ? 9 : 11);
const FOLLOW_BEHIND = 26;      // ห่างด้านหลังเจ้าของ (px)
const SPEED = 130;             // ความเร็วเดิน (px/วิ) เร็วกว่าคนเดินเล็กน้อยจะได้ตามทัน
const SNAP_DIST = 360;         // ไกลเกินนี้ (วาป/เดินไกลมาก) = ย้ายตามทันที
const STOP_DIST = 5;           // ใกล้เป้าเท่านี้ = หยุด
const FETCH_SPEED = 320;       // วิ่งไปเก็บของ (px/วิ) เป็นเส้นตรง ทะลุน้ำ/หน้าผา/กำแพง/ต้นไม้ (ผู้ใช้สั่ง 2026-10-18)
const FETCH_MAX_MS = 2500;     // วิ่งนานเกินนี้ = ถือว่าถึงแล้ว (ของไม่ค้างบนจอ)
const REST_SEARCH = 3;         // ตอนว่าง จุดพักอยู่บนน้ำ/ที่เดินไม่ได้ = หาช่องเดินได้ใกล้สุดภายในกี่ช่อง
const TILE_PX = 32;
interface Fetch { x: number; y: number; at: number; done: () => void }
/** แผ่นภาพแบบ 5 ทิศ (ปลาตะเพียนทอง): ทิศตะวันตกใช้ภาพทิศตะวันออกกลับด้าน */
const DIR5: Record<string, [PetSheetDir, boolean]> = {
  south: ["S", false], "south-east": ["SE", false], east: ["E", false], "north-east": ["NE", false], north: ["N", false],
  "south-west": ["SE", true], west: ["E", true], "north-west": ["NE", true],
};
/** แผ่น 5 ทิศ: ใต้ตัวปลาอยู่ที่ 85% ของเฟรม (วัดจากแผ่น 88×88: ขอบล่างภาพทุกท่า 73–76) */
const CUSTOM_FOOT = 75 / 88;

export interface PetOwner { x: number; y: number; dir: string; moving: boolean }
interface PetView { owner: string; pet: string; sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Ellipse; lbl: WorldLabel | null; name: string; dir: PetDir; moving: boolean; mine: boolean; fetch: Fetch[] }

const DIR_UNIT: Record<string, [number, number]> = {
  east: [1, 0], "south-east": [0.707, 0.707], south: [0, 1], "south-west": [-0.707, 0.707],
  west: [-1, 0], "north-west": [-0.707, -0.707], north: [0, -1], "north-east": [0.707, -0.707],
};
const dirOf = (dx: number, dy: number): PetDir => {
  const a = Math.atan2(dy, dx), idx = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;   // 0=east,1=south-east,2=south ...
  return (["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"] as const)[idx];
};

export class PetLayer {
  private pets = new Map<string, PetView>();
  private showOthers = true;
  private animsFor = new Set<string>();
  private wanted = new Map<string, { sprite: string; name: string; at: { x: number; y: number } | undefined; mine: boolean }>();   // ที่ต้องการให้มี (รอโหลดภาพ/ลองวางใหม่)
  private loading = new Set<string>();
  /** walkable(ช่อง x, ช่อง y) = เดินได้ไหม · ใช้เลือกจุดพักตอนว่างให้อยู่บนพื้นดิน (ไม่ยืนแช่น้ำ) */
  constructor(private scene: Phaser.Scene, private labels: WorldLabels, private walkable?: (tx: number, ty: number) => boolean) {}

  /** สัตว์ของ owner วิ่งไปเก็บของที่ (x,y) แล้วเรียก done ตอนถึง · ไม่มีสัตว์ในฉาก = เรียก done ทันที */
  fetch(owner: string, x: number, y: number, done: () => void) {
    const p = this.pets.get(owner);
    if (!p || !p.sprite.visible) { done(); return; }
    p.fetch.push({ x, y, at: 0, done });
  }
  /** จุดพักบนพื้นดิน: จุดตามหลังเจ้าของ ถ้าเดินไม่ได้ (น้ำ) หาช่องเดินได้ใกล้จุดนั้นที่สุด */
  private restSpot(tx: number, ty: number, o: PetOwner): [number, number] {
    const w = this.walkable;
    if (!w) return [tx, ty];
    const cx = Math.floor(tx / TILE_PX), cy = Math.floor(ty / TILE_PX);
    if (w(cx, cy)) return [tx, ty];
    let best: [number, number] | null = null, bd = Infinity;
    for (let dy = -REST_SEARCH; dy <= REST_SEARCH; dy++) for (let dx = -REST_SEARCH; dx <= REST_SEARCH; dx++) {
      if (!w(cx + dx, cy + dy)) continue;
      const px = (cx + dx + 0.5) * TILE_PX, py = (cy + dy + 0.5) * TILE_PX, d = Math.hypot(px - tx, py - ty) + Math.hypot(px - o.x, py - o.y) * 0.5;
      if (d < bd) { bd = d; best = [px, py]; }
    }
    return best ?? [o.x, o.y + 4];   // หาไม่เจอ = ยืนที่เท้าเจ้าของ (เจ้าของยืนบนที่เดินได้/สะพานอยู่แล้ว)
  }

  /** โหลดภาพของสัตว์ (เรียกใน preload ของฉาก) */
  static preload(scene: Phaser.Scene, sprite: string) {
    const key = `pet_${sprite}`;
    if (!scene.textures.exists(key)) scene.load.spritesheet(key, `sprites/pets/${sprite}/sheet.png`, { frameWidth: petFrameOf(sprite), frameHeight: petFrameOf(sprite) });
  }
  /** ภาพละเอียดที่ต้องย่อ (scale < 1): ตัวกรองเรียบ (เกมตั้ง pixelArt = nearest ย่อแล้วหยัก) */
  private smooth(sprite: string) {
    if (petSheetOf(sprite).scale !== 1) this.scene.textures.get(`pet_${sprite}`).setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
  private makeAnims(sprite: string) {
    if (this.animsFor.has(sprite)) return;
    this.animsFor.add(sprite);
    const key = `pet_${sprite}`, sh = petSheetOf(sprite), c = sh.custom;
    this.smooth(sprite);
    if (c?.idleRows && c.walkRows) {   // แผ่น 5 ทิศ: anim ตั้งชื่อตามทิศต้นฉบับ (S/SE/E/NE/N) แล้วกลับด้านตอนเล่น
      for (const [kind, rows, fps] of [["walk", c.walkRows, 12], ["idle", c.idleRows, 8]] as const) for (const [d, row] of Object.entries(rows)) {
        const id = `${key}_${kind}_${d}`;
        if (!this.scene.anims.exists(id)) this.scene.anims.create({ key: id, frames: this.scene.anims.generateFrameNumbers(key, { start: row * sh.cols, end: row * sh.cols + sh.idleFrames - 1 }), frameRate: fps, repeat: -1 });
      }
      return;
    }
    PET_DIRS.forEach((d, i) => {
      for (const [kind, base, fps] of [["walk", 1, 12], ["idle", 9, 6]] as const) {
        const row = base + i, n = COUNT(row), id = `${key}_${kind}_${d}`;
        if (this.scene.anims.exists(id)) continue;
        this.scene.anims.create({ key: id, frames: this.scene.anims.generateFrameNumbers(key, { start: row * COLS, end: row * COLS + n - 1 }), frameRate: fps, repeat: -1 });
      }
    });
  }

  setShowOthers(on: boolean) { this.showOthers = on; for (const p of this.pets.values()) this.applyVisible(p); }
  private applyVisible(p: PetView) {
    const v = p.mine || this.showOthers;
    p.sprite.setVisible(v); p.shadow.setVisible(v);
    if (p.lbl) p.lbl.visible = v;
  }

  /** ผู้เล่น owner มี/เลิกมีสัตว์ (pet = รหัสภาพ เช่น "elephant" · null = ลบ) */
  set(owner: string, sprite: string | null, name: string, at: { x: number; y: number } | undefined, mine: boolean) {
    const cur = this.pets.get(owner);
    if (!sprite) { this.remove(owner); return; }
    const key = `pet_${sprite}`;
    if (!this.scene.textures.exists(key)) {   // ภาพยังไม่อยู่ในฉาก (preload ไม่ได้โหลด/ถูกล้าง): โหลดตอนนี้แล้วค่อยวางใหม่ (ไม่เงียบหายไปเฉย ๆ)
      console.warn("[pet] ยังไม่มีภาพ", key, "— โหลดเพิ่ม");
      const retry = () => { if (this.scene.textures.exists(key) && this.wanted.get(owner)?.sprite === sprite) { const w = this.wanted.get(owner)!; this.set(owner, w.sprite, w.name, w.at, w.mine); } };
      this.wanted.set(owner, { sprite, name, at, mine });
      if (!this.loading.has(key)) {
        this.loading.add(key);
        this.scene.load.spritesheet(key, `sprites/pets/${sprite}/sheet.png`, { frameWidth: petFrameOf(sprite), frameHeight: petFrameOf(sprite) });
        this.scene.load.once("complete", () => { this.loading.delete(key); for (const o of [...this.wanted.keys()]) if (!this.pets.has(o)) { const w = this.wanted.get(o)!; if (w.sprite === sprite) this.set(o, w.sprite, w.name, w.at, w.mine); } retry(); });
        this.scene.load.start();
      }
      return;
    }
    this.wanted.set(owner, { sprite, name, at, mine });
    this.makeAnims(sprite);
    if (cur && cur.pet === sprite) {
      if (cur.name !== name) { cur.name = name; this.relabel(cur); }
      return;
    }
    if (cur) this.remove(owner);
    const x = at?.x ?? 0, y = at?.y ?? 0;
    const ps = petSheetOf(sprite);
    const sh = ps.custom ? this.scene.add.ellipse(x, y, 20, 6, 0x000000, 0.24) : this.scene.add.ellipse(x, y, 22, 8, 0x000000, 0.28);   // ตัวลอย: เงาเล็ก/จางกว่า
    const sp = this.scene.add.sprite(x, y, key, 0).setOrigin(0.5, 0.86);
    if (ps.custom) sp.setScale(ps.scale).setOrigin(0.5, (CUSTOM_FOOT * ps.frame + ps.floatPx / ps.scale) / ps.frame);   // ลอยเหนือพื้น floatPx (โลก) · sprite.y ยังเป็นจุดบนพื้น
    const p: PetView = { owner, pet: sprite, sprite: sp, shadow: sh, lbl: null, name, dir: "south", moving: false, mine, fetch: [] };
    this.pets.set(owner, p);
    this.relabel(p);
    sp.play(ps.custom ? `${key}_idle_S` : `${key}_idle_south`);
    this.applyVisible(p);
  }
  private relabel(p: PetView) {
    if (p.lbl) { this.labels.destroy(p.lbl); p.lbl = null; }
    if (p.name) { p.lbl = this.labels.create(p.name, "pet", p.sprite.x, p.sprite.y); this.applyVisible(p); }
  }
  remove(owner: string) {
    this.wanted.delete(owner);
    const p = this.pets.get(owner);
    if (!p) return;
    for (const f of p.fetch) f.done();   // ของที่รอให้สัตว์ไปเก็บ: หายทันที
    p.sprite.destroy(); p.shadow.destroy(); if (p.lbl) this.labels.destroy(p.lbl);
    this.pets.delete(owner);
  }
  clear() { for (const id of [...this.pets.keys()]) this.remove(id); }
  has(owner: string) { return this.pets.has(owner); }
  /** ช่วยไล่ปัญหา: พิมพ์ __petDebug() ในคอนโซลเบราว์เซอร์ (F12) */
  debug() {
    return { textures: [...this.animsFor].map((k) => ({ sprite: k, tex: this.scene.textures.exists(`pet_${k}`) })), wanted: [...this.wanted.entries()], showOthers: this.showOthers,
      pets: [...this.pets.entries()].map(([o, p]) => ({ owner: o, pet: p.pet, x: Math.round(p.sprite.x), y: Math.round(p.sprite.y), visible: p.sprite.visible, anim: p.sprite.anims.currentAnim?.key, mine: p.mine, label: !!p.lbl })) };
  }

  /** ทุกเฟรม: เดินตามเจ้าของ (ถ้าเจ้าของไม่อยู่ในฉาก = ซ่อน) */
  update(dtMs: number, ownerOf: (id: string) => PetOwner | undefined) {
    const dt = Math.min(dtMs, 100) / 1000;
    for (const p of this.pets.values()) {
      const o = ownerOf(p.owner);
      if (!o) { p.sprite.setVisible(false); p.shadow.setVisible(false); if (p.lbl) p.lbl.visible = false; for (const f of p.fetch.splice(0)) f.done(); continue; }
      this.applyVisible(p);
      let moving = false;
      const f = p.fetch[0];
      if (f) {   // วิ่งไปเก็บของ: เส้นตรง ไม่สนพื้น (ทะลุน้ำ/หน้าผา/กำแพง/ต้นไม้)
        const now = this.scene.time.now;
        if (!f.at) f.at = now;
        const fx = f.x - p.sprite.x, fy = f.y - p.sprite.y, fd = Math.hypot(fx, fy);
        if (fd <= STOP_DIST || fd > SNAP_DIST * 3 || now - f.at > FETCH_MAX_MS) { p.fetch.shift(); f.done(); }
        else {
          const step = Math.min(fd, FETCH_SPEED * dt);
          p.sprite.x += (fx / fd) * step; p.sprite.y += (fy / fd) * step; moving = true;
          p.dir = dirOf(fx, fy);
        }
      }
      const u = DIR_UNIT[o.dir] ?? [0, 1];
      const [tx, ty] = this.restSpot(o.x - u[0] * FOLLOW_BEHIND, o.y - u[1] * FOLLOW_BEHIND + 4, o);
      let dx = tx - p.sprite.x, dy = ty - p.sprite.y;
      const dist = Math.hypot(dx, dy);
      if (moving) { /* กำลังวิ่งไปเก็บของ */ }
      else if (dist > SNAP_DIST) { p.sprite.setPosition(tx, ty); dx = dy = 0; }
      else if (dist > STOP_DIST) {
        const step = Math.min(dist, SPEED * dt * (dist > 60 ? 1.6 : 1));
        p.sprite.x += (dx / dist) * step; p.sprite.y += (dy / dist) * step; moving = true;
        p.dir = dirOf(dx, dy);
      } else if (!o.moving) {
        p.dir = dirOf(o.x - p.sprite.x, o.y - p.sprite.y) || p.dir;   // ยืนเฉย ๆ หันหาเจ้าของ
      }
      const [d5, flip] = petSheetOf(p.pet).custom ? DIR5[p.dir] : [p.dir, false];   // แผ่น 5 ทิศ: ตะวันตก = กลับด้าน
      const key = `pet_${p.pet}_${moving ? "walk" : "idle"}_${d5}`;
      if (p.sprite.anims.currentAnim?.key !== key && this.scene.anims.exists(key)) p.sprite.play(key);
      if (p.sprite.flipX !== flip) p.sprite.setFlipX(flip);
      p.moving = moving;
      p.sprite.setDepth(p.sprite.y);
      p.shadow.setPosition(p.sprite.x, p.sprite.y + 2).setDepth(p.sprite.y - 0.5);
      if (p.lbl) { p.lbl.x = p.sprite.x; p.lbl.y = p.sprite.y + 4; }
    }
  }
}
