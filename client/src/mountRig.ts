// สัตว์ขี่ในเกม (ผู้ใช้สั่ง 2026-11-01 · แพ็ก mount_ui + riders_sit_all): ควาย (ชีตชุดอาน) + ผู้ขี่ท่านั่งเฟรมแรก วางแทนตัวละครใน v.inner
// ตำแหน่งผู้ขี่ = สูตรเดียวกับ design-reference.html (loop): จุดนั่งจาก mount.json seats + _sit_seat_offset + _rider_seat_adjust ("<ผู้ขี่>|<ทิศ>") + _idle_bob · สเกล 1 (ในเกม)
// 8 ทิศ: W/SW/NW = กลับด้านภาพ E/SE/NE ทั้งควายและผู้ขี่ · ภาพ/ข้อมูลโหลดเมื่อมีคนขี่ครั้งแรกเท่านั้น
// เต่ายักษ์ศึก (แพ็ก turtle_mount): skin "turtle" · ชีต sprites/mount/turtle/ · วางผู้ขี่แบบเดียวกับไก่ · ค่าปรับรายตัว key "tur:<ผู้ขี่>|<ทิศ>" (ยังไม่มี = 0) · ไม่มีชั้นหัวทับ (วาด เงา → เต่า → ผู้ขี่)
// ปลาอานนท์ (แพ็ก anon_mount 2026-12-03): skin "anon" · ชีต sprites/mount/anon/ (ภาพเกมย่อเรียบไว้ที่ 2 เท่าของขนาดจริง วาดย่อ setScale + ตัวกรอง LINEAR) · เซลล์ต้นฉบับ 176 x scale 0.65
//   วางผู้ขี่แบบลิง (x จาก seats.idle_<ทิศ>[0] y จากท่าปัจจุบัน คูณ scale) + _rider_seat_adjust ของปลา · ไม่มีชั้นหัวทับ · ไม่ใช้ค่าเลื่อนทิศ S +4 ของควาย · วาด เงาวงรี → ปลา (ลอยเหนือพื้น ANON_LIFT) → ผู้ขี่
// ไก่ชนยักษ์ (แพ็ก rooster_mount): skin "rooster" · ชีต sprites/mount/rooster/ · x จุดนั่งจาก seats.idle_<ทิศ>[0] y จากท่าปัจจุบัน + _rider_seat_adjust ของไก่ (ไม่ใช้ _sit_seat_offset/_idle_bob) · วาด ไก่ → ผู้ขี่ → หัวไก่ (front)
import Phaser from "phaser";
import type { Look } from "../../shared/appearance";
import { recolorCellData } from "./recolor";
import type { ClassId } from "../../shared/classConfig";
import { ANON_LIFT, ANON_SHADOW_RX, ANON_SKIN, ELEPHANT_SKIN, MONKEY_SKIN, ROOSTER_SKIN, TURTLE_SKIN } from "../../shared/mountConfig";

interface MountData {
  cell: number; columns: number; feetY: number;
  rows: Record<"walk" | "idle", Record<string, number>>;
  frames: Record<string, number>;
  seats: Record<string, [number, number][]>;
}
interface RiderDef { w: number; cut: number[]; ax: number[] }
interface RidersData { [k: string]: unknown; _sit_seat_offset: Record<string, [number, number]>; _rider_seat_adjust: Record<string, [number, number]>; _idle_bob: Record<string, number[]> }
interface RoosterData extends MountData { headOverlay?: { dirs: string[] }; _rider_seat_adjust: Record<string, [number, number] | string>; /** ขนาดเซลล์ในภาพเกม (ไม่ใส่ = cell) */ tex?: number; /** พิกเซลโลกต่อพิกเซลเซลล์ต้นฉบับ (ไม่ใส่ = 1) */ scale?: number }

const BASE = "/sprites/mount/", ROO = "/sprites/mount/rooster/", TUR = "/sprites/mount/turtle/", ELE = "/sprites/mount/elephant/", MON = "/sprites/mount/monkey/", ANO = "/sprites/mount/anon/";
const FACE_OF: Record<string, string> = { south: "S", "south-east": "SE", east: "E", "north-east": "NE", north: "N", "north-west": "NW", west: "W", "south-west": "SW" };
const D8: Record<string, { dir: string; flip: boolean }> = { S: { dir: "S", flip: false }, SE: { dir: "SE", flip: false }, E: { dir: "E", flip: false }, NE: { dir: "NE", flip: false }, N: { dir: "N", flip: false }, SW: { dir: "SE", flip: true }, W: { dir: "E", flip: true }, NW: { dir: "NE", flip: true } };
const DI: Record<string, number> = { S: 0, SE: 1, E: 2, NE: 3, N: 4 };
const IDLE_FPS = 6, WALK_FPS = 10;   // เท่าหน้าตัวอย่าง

/** ชีตท่านั่งที่มี (riders_sit_all) · อาชีพ/เพศที่ยังไม่มีชีต = ตัวละครพื้นฐานเพศเดียวกัน */
export function riderKeyOf(cls: ClassId | null | undefined, look: Look | null | undefined): string {
  const f = look?.gender === "female";
  switch (cls) {
    case "muay": return f ? "muay_f" : "muay_m2";
    case "gun": return f ? "gun_f" : "gun_m";
    case "mage": return f ? "hermit_f" : "";   // "" = ยังไม่มีชีตท่านั่ง: ตัวละครจริงยืนบนหลังควาย (ผู้ใช้แจ้ง 2026-11-01 หมอผีหญิงกลายเป็นตัวพื้นฐาน)
    case "twinblade": return f ? "dual_f" : "";
    case "shaman": return f ? "" : "shaman_m";
    default: return f ? "base_f" : "base_m";
  }
}

let dataP: Promise<{ m: MountData; r: RidersData } | null> | null = null;
const loadData = () => (dataP ??= Promise.all([fetch(`${BASE}mount.json`).then((r) => r.json()), fetch(`${BASE}riders/riders_sit.json`).then((r) => r.json())])
  .then(([m, r]) => ({ m: m as MountData, r: r as RidersData })).catch(() => { dataP = null; return null; }));
/** ไก่ชนยักษ์ (แพ็ก rooster_mount 2026-11-01): ชีต 112×112 9 คอลัมน์ + ชั้นหัวไก่ + ค่าปรับผู้ขี่ของไก่เอง (_rider_seat_adjust ใน rooster_mount.json) */
let rooP: Promise<RoosterData | null> | null = null;
const loadRooster = () => (rooP ??= fetch(`${ROO}rooster_mount.json`).then((r) => r.json() as Promise<RoosterData>).catch(() => { rooP = null; return null; }));
/** เต่ายักษ์ศึก (แพ็ก turtle_mount 2026-11-01): ชีต 112×112 9 คอลัมน์ (idle แถว 1-5 · walk แถว 6-10) · เท้า y 92 */
let turP: Promise<RoosterData | null> | null = null;
const loadTurtle = () => (turP ??= fetch(`${TUR}turtle_mount.json`).then((r) => r.json() as Promise<RoosterData>).catch(() => { turP = null; return null; }));
/** ช้างเผือกน้อย (แพ็ก elephant_mount 2026-11-02): ชีต 104×104 9 คอลัมน์ + ชั้นหัวช้าง · เท้า y 87 · ค่าปรับผู้ขี่ key <rider>|<ทิศ> แบบไก่ */
let eleP: Promise<RoosterData | null> | null = null;
const loadElephant = () => (eleP ??= fetch(`${ELE}elephant_mount.json`).then((r) => r.json() as Promise<RoosterData>).catch(() => { eleP = null; return null; }));
/** ลิงศึก (แพ็ก monkey_mount 2026-11-02): ชีต 108×108 9 คอลัมน์ + ชั้นหัวลิง · เท้า y 90 */
let monP: Promise<RoosterData | null> | null = null;
const loadMonkey = () => (monP ??= fetch(`${MON}monkey_mount.json`).then((r) => r.json() as Promise<RoosterData>).catch(() => { monP = null; return null; }));
/** ปลาอานนท์ (แพ็ก anon_mount 2026-12-03): cell 176 · tex 229 · scale 0.65 · เท้า y 150 (ข้อมูลจาก tools/import_anon_mount.py) */
let anoP: Promise<RoosterData | null> | null = null;
const loadAnon = () => (anoP ??= fetch(`${ANO}anon_mount.json`).then((r) => r.json() as Promise<RoosterData>).catch(() => { anoP = null; return null; }));

/** ชนิดสัตว์ขี่จาก skin ที่ server ส่ง (EntityState.mount / ข้อความ mount): "rooster" = ไก่ · อื่น ๆ = ชุดอานควาย */
export type MountKind = "buffalo" | "rooster" | "turtle" | "elephant" | "monkey" | "anon";
export const mountKindOf = (skin: string): MountKind => (skin === ROOSTER_SKIN ? "rooster" : skin === TURTLE_SKIN ? "turtle" : skin === ELEPHANT_SKIN ? "elephant" : skin === MONKEY_SKIN ? "monkey" : skin === ANON_SKIN ? "anon" : "buffalo");

const bufKey = (skin: string) => `mount_buf_${skin}`;
const ROO_TEX = "mount_rooster", ROO_HEAD = "mount_rooster_head", TUR_TEX = "mount_turtle", ELE_TEX = "mount_elephant", ELE_HEAD = "mount_elephant_head", MON_TEX = "mount_monkey", MON_HEAD = "mount_monkey_head", ANO_TEX = "mount_anon";
const riderTex = (key: string) => `mount_rider_${key}`;
/** ชีตผู้ขี่ทุกตัว 11 คอลัมน์ (riders_sit_all) · แถว 0-4 = ท่านั่ง S SE E NE N */
const RIDER_COLS = 11;

/** โหลดชีตสัตว์ขี่ (ควายสีนี้ หรือไก่+หัวไก่) + ชีตผู้ขี่ (ครั้งเดียวต่อเกม) แล้วเรียก done */
function ensureTex(scene: Phaser.Scene, kind: MountKind, d: { m: MountData; r: RidersData }, skin: string, rider: string, done: () => void) {
  const need: [string, string, number][] = [];
  if (kind === "rooster") {
    if (!scene.textures.exists(ROO_TEX)) need.push([ROO_TEX, `${ROO}rooster.png`, d.m.cell]);
    if (!scene.textures.exists(ROO_HEAD)) need.push([ROO_HEAD, `${ROO}rooster_head_over.png`, d.m.cell]);
  } else if (kind === "turtle") {
    if (!scene.textures.exists(TUR_TEX)) need.push([TUR_TEX, `${TUR}turtle.png`, d.m.cell]);
  } else if (kind === "elephant") {
    if (!scene.textures.exists(ELE_TEX)) need.push([ELE_TEX, `${ELE}elephant.png`, d.m.cell]);
    if (!scene.textures.exists(ELE_HEAD)) need.push([ELE_HEAD, `${ELE}elephant_head_over.png`, d.m.cell]);
  } else if (kind === "monkey") {
    if (!scene.textures.exists(MON_TEX)) need.push([MON_TEX, `${MON}monkey.png`, d.m.cell]);
    if (!scene.textures.exists(MON_HEAD)) need.push([MON_HEAD, `${MON}monkey_head_over.png`, d.m.cell]);
  } else if (kind === "anon") {
    if (!scene.textures.exists(ANO_TEX)) need.push([ANO_TEX, `${ANO}anon.webp`, (d.m as RoosterData).tex ?? d.m.cell]);
  } else if (!scene.textures.exists(bufKey(skin))) need.push([bufKey(skin), `${BASE}buffalo_${skin}.png`, d.m.cell]);
  const rd = d.r[rider] as RiderDef | undefined;
  if (rd && !scene.textures.exists(riderTex(rider))) need.push([riderTex(rider), `${BASE}riders/${rider}.png`, rd.w]);
  if (!need.length) { done(); return; }
  let left = need.length;
  const fin = () => { if (--left <= 0) done(); };
  for (const [k, url, w] of need) {
    scene.load.spritesheet(k, url, { frameWidth: w, frameHeight: w });
    scene.load.once(`filecomplete-spritesheet-${k}`, fin);
    scene.load.once(`loaderror`, (f: { key?: string }) => { if (f?.key === k) fin(); });
  }
  scene.load.start();
}

export class MountRig {
  readonly root: Phaser.GameObjects.Container;
  /** ชั้นหัวไก่ (ทับผู้ขี่ · ทิศ S/SE/E และ SW/W ที่กลับด้าน) · แยก container ให้ GameScene วางไว้หน้าตัวละครจริงได้ (ตัวที่ไม่มีชีตท่านั่ง) */
  readonly front: Phaser.GameObjects.Container;
  readonly kind: MountKind;
  private buf: Phaser.GameObjects.Sprite | null = null;
  private rider: Phaser.GameObjects.Sprite | null = null;
  private head: Phaser.GameObjects.Sprite | null = null;
  private shadow: Phaser.GameObjects.Ellipse | null = null;   // ปลาอานนท์: เงาวงรีของตัวเอง (ปลาลอย)
  private d: { m: MountData & { tex?: number; scale?: number }; r: RidersData; adj: Record<string, [number, number] | string>; headDirs: Set<string> } | null = null;
  private t = 0;
  private dead = false;
  /** ขอบบนของสัตว์ขี่+ผู้ขี่ (แทน topY ของตัวละครตอนขี่) */
  topY = -60;

  /** จุดสะโพกผู้ขี่ (พิกัดใน inner) · GameScene ย้ายตัวละครที่ซ่อนไว้มาตรงนี้ให้ปีก/ออร่ายึดตาม */
  seat = { x: 0, y: 0 };

  constructor(private scene: Phaser.Scene, parent: Phaser.GameObjects.Container, private skin: string, private riderKey: string, private look: Look | null = null) {
    this.kind = mountKindOf(skin);
    this.root = scene.add.container(0, 0);
    this.front = scene.add.container(0, 0);
    parent.add(this.root);
    parent.add(this.front);
    const roo = this.kind !== "buffalo";
    void Promise.all([loadData(), this.kind === "rooster" ? loadRooster() : this.kind === "turtle" ? loadTurtle() : this.kind === "elephant" ? loadElephant() : this.kind === "monkey" ? loadMonkey() : this.kind === "anon" ? loadAnon() : Promise.resolve(null)]).then(([d, rj]) => {
      if (!d || this.dead || (roo && !rj)) return;
      // ไก่/เต่า: ข้อมูลชีต/จุดนั่ง/ค่าปรับผู้ขี่ของตัวเอง (ไม่ใช้ _sit_seat_offset/_idle_bob/ค่าปรับของควาย) · ข้อมูลผู้ขี่ (w/cut/ax) ใช้ riders_sit.json ร่วมกัน · เต่าไม่มีชั้นหัว
      this.d = rj ? { m: rj, r: d.r, adj: rj._rider_seat_adjust ?? {}, headDirs: this.kind === "turtle" || this.kind === "anon" ? new Set() : new Set(rj.headOverlay?.dirs ?? ["S", "SE", "E", "SW", "W"]) }
        : { m: d.m, r: d.r, adj: d.r._rider_seat_adjust, headDirs: new Set() };
      this.build();
    });
  }
  get ready(): boolean { return !!(this.buf && this.d); }
  /** มีชีตท่านั่งของอาชีพ/เพศนี้ไหม (ไม่มี = ตัวละครจริงยืนบนหลังสัตว์ขี่) */
  get hasRider(): boolean { return !!this.riderKey; }

  private mountTex(): string { return this.kind === "rooster" ? ROO_TEX : this.kind === "turtle" ? TUR_TEX : this.kind === "elephant" ? ELE_TEX : this.kind === "monkey" ? MON_TEX : this.kind === "anon" ? ANO_TEX : bufKey(this.skin); }
  private build() {
    const d = this.d!;
    ensureTex(this.scene, this.kind, d, this.skin, this.riderKey, () => {
      const tex = this.mountTex();
      if (this.dead || !this.scene.textures.exists(tex)) return;
      if (!this.buf) { this.buf = this.scene.add.sprite(0, 0, tex, 0).setOrigin(0, 0); this.root.addAt(this.buf, 0); }
      else this.buf.setTexture(tex, 0);
      const m = d.m;
      if (m.scale && m.scale !== 1) {   // ปลาอานนท์: ภาพละเอียดกว่าพิกเซลโลก ย่อแบบเรียบ (เกมตั้ง pixelArt = nearest)
        this.scene.textures.get(tex).setFilter(Phaser.Textures.FilterMode.LINEAR);
        this.buf.setScale((m.cell * m.scale) / (m.tex ?? m.cell));
      }
      if (this.kind === "anon" && !this.shadow) { this.shadow = this.scene.add.ellipse(0, 0, 40, 10, 0x000000, 0.3); this.root.addAt(this.shadow, 0); }
      if (!this.rider && this.scene.textures.exists(riderTex(this.riderKey))) { this.rider = this.scene.add.sprite(0, 0, this.riderTexture(), 0); this.root.add(this.rider); }
      const headTex = this.kind === "rooster" ? ROO_HEAD : this.kind === "elephant" ? ELE_HEAD : this.kind === "monkey" ? MON_HEAD : null;   // ชั้นหัวทับผู้ขี่ (ไก่/ช้าง)
      if (headTex && !this.head && this.scene.textures.exists(headTex)) { this.head = this.scene.add.sprite(0, 0, headTex, 0).setOrigin(0, 0).setVisible(false); this.front.add(this.head); }
    });
  }
  /** ชีตผู้ขี่ตามสีผม/สีตาของตัวละคร (ผู้ใช้สั่ง 2026-11-01 "ให้เห็นองค์ประกอบเดิม เช่นสีผม สีตา") · ผมดำตาปกติ = ชีตเดิม · เปลี่ยนสีเฉพาะช่องที่ใช้ (เฟรมแรกของ 5 ทิศ) ครั้งเดียวต่อสี */
  private riderTexture(): string {
    const base = riderTex(this.riderKey), look = this.look;
    if (!look) return base;
    const key = `${base}_${look.hair}_${look.eyes}`;
    if (this.scene.textures.exists(key)) return key;
    const rd = this.d?.r[this.riderKey] as RiderDef | undefined, src = this.scene.textures.get(base).getSourceImage() as HTMLImageElement;
    if (!rd || !src?.width) return base;
    try {
      const cv = document.createElement("canvas"); cv.width = src.width; cv.height = src.height;
      const ctx = cv.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(src, 0, 0);
      for (let row = 0; row < 5; row++) {
        const d = ctx.getImageData(0, row * rd.w, rd.w, rd.w);
        recolorCellData(d, look, true);
        ctx.putImageData(d, 0, row * rd.w);
      }
      this.scene.textures.addSpriteSheet(key, cv as unknown as HTMLImageElement, { frameWidth: rd.w, frameHeight: rd.w });
      return key;
    } catch { return base; }
  }
  /** เปลี่ยนชุดอาน (ชนิดเดียวกันเท่านั้น · เปลี่ยนชนิด = GameScene สร้าง rig ใหม่) */
  setSkin(skin: string) { if (skin === this.skin || mountKindOf(skin) !== this.kind) return; this.skin = skin; if (this.d) this.build(); }
  setRider(key: string) {
    if (key === this.riderKey) return;
    this.riderKey = key; this.rider?.destroy(); this.rider = null;
    if (this.d) this.build();
  }

  /** dir = ทิศของ View (south / south-east ...) · walking = กำลังเดิน · feetY = ระดับเท้าในพิกัด inner (ตัวละครยืนที่ y 8) */
  update(dtMs: number, dir: string, walking: boolean, feetY = 8) {
    if (!this.buf || !this.d) return;
    const m = this.d.m, r = this.d.r, W = m.cell, roo = this.kind !== "buffalo", anon = this.kind === "anon", k = m.scale ?? 1;   // ไก่/เต่า · k = ปลาอานนท์ย่อ 0.65
    const face = FACE_OF[dir] ?? "S", { dir: bd, flip } = D8[face], kind = walking ? "walk" : "idle", key = `${kind}_${bd}`, n = m.frames[key] ?? 1;
    this.t += dtMs / 1000 * (walking ? WALK_FPS : IDLE_FPS);
    const f = Math.floor(this.t) % n;
    const mx = (-W * k) / 2, my = feetY - m.feetY * k - (anon ? ANON_LIFT : 0), frame = m.rows[kind][bd] * m.columns + f;
    if (this.shadow) { const sw = ANON_SHADOW_RX[bd] * 2; if (this.shadow.width !== sw) this.shadow.setSize(sw, 10); this.shadow.setPosition(0, feetY); }
    this.buf.setFrame(frame).setFlipX(flip).setPosition(mx, my);
    if (this.head) {
      const on = this.d.headDirs.has(face);
      this.head.setVisible(on);
      if (on) this.head.setFrame(frame).setFlipX(flip).setPosition(mx, my);
    }
    this.front.y = this.root.y;
    this.topY = anon ? my + 24 * k : my + 18;
    const rd = r[this.riderKey] as RiderDef | undefined;
    // ควาย: ถอยไปทางหลัง (_sit_seat_offset) + จังหวะขึ้นลง (_idle_bob) · ไก่ไม่ใช้ทั้งสองอย่าง (แพ็ก rooster_mount)
    const sb = roo ? [0, 0] : r._sit_seat_offset[bd] ?? [0, 0];
    const adv = this.kind === "turtle" ? this.d.adj[`tur:${this.riderKey}|${face}`] : this.d.adj[`${this.riderKey}|${face}`], ad = Array.isArray(adv) ? adv : [0, 0];   // เต่า: key ขึ้นต้น tur:
    const bob = roo ? 0 : (r._idle_bob[key] ?? [])[f] ?? 0;
    const sx = m.seats[`idle_${bd}`][0][0], sy = m.seats[key][f][1] + bob;
    const sxm = flip ? W - sx : sx;
    const seatX = mx + sxm * k + (flip ? -sb[0] : sb[0]) + ad[0], seatY = my + sy * k + sb[1] + ad[1] + (bd === "S" && !anon ? 4 : 0);   // ปลา: ไม่ใช้ค่าเลื่อนทิศ S +4 ของควาย
    if (!rd) { this.seat = { x: seatX, y: seatY }; return; }   // ไม่มีชีตท่านั่ง: บอกแค่จุดนั่ง (GameScene ยกตัวละครจริงขึ้นไปยืนตรงนั้น)
    if (!this.rider) return;
    const di = DI[bd], w = rd.w, ax = rd.ax[di], ct = rd.cut[di];
    const cx = seatX - ((flip ? w - ax : ax) - w / 2), cy = seatY + 1 - (ct - w / 2);
    this.rider.setFrame(di * RIDER_COLS).setFlipX(flip).setPosition(cx, cy);
    this.seat = { x: seatX, y: cy - w / 2 + ct };
    this.topY = Math.min(this.topY, cy - w / 2 + 6);
  }

  destroy() { this.dead = true; this.root.destroy(); this.front.destroy(); }
}
