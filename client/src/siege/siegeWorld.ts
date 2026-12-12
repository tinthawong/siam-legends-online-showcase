// ศึกชิงเมือง (guild_siege_pack 2026-12-07): วัตถุในสนาม guildwar-1 ฝั่งภาพ (โหลดแบบ lazy เฉพาะแมพนี้ · GameScene สร้าง/ทำลาย)
// ประตูนอก/ใน (gate_0 → gate_1 ≤ 50% → gate_2 พัง) · ป้อม 2 ป้อม (วง + ธง ตามฝ่ายที่ยึด · ขาว = กำลังถูกแย่ง/ไม่มีเจ้าของ) · ปืนใหญ่ · ศิลาเมือง + โล่
// ภาพวาดขนาดจริง (scale 1 เหมือน map builder) จุดยึดกลางฐานตาม GS_OBJ.img · เรียงความลึกกับตัวละครตามฐาน y (วงยึดเป็นพื้น = ใต้ตัวละคร)
// สิ่งก่อสร้างเป็นมอนพิเศษ (MOBS[type].structure): GameScene ไม่วาดตัว/เงา/ชื่อ ภาพสิ่งก่อสร้างในไฟล์นี้รับการกดแทน (data mobId เหมือนตัวมอน)
// เอฟเฟกต์ศึก (shared/data/guildSiegeFx.json): แผ่นเฟรมแถวเดียว ui/siege/fx/<kind>.webp เล่นตาม fps ไม่วน · shield_up ค้างเฟรม loop_frame จนโล่แตก
import Phaser from "phaser";
import { GS_OBJ, gsGateStage, type GsFxKind, type GsFortKey, type GsRoomState, type GsSide } from "../../../shared/guildSiege";
import FX_JSON from "../../../shared/data/guildSiegeFx.json";

export type GsStructKind = "outer" | "inner" | "stone";
type GateKey = "outer" | "inner";
interface FxDef { anchor: number[]; scale: number; fps: number; frames: number; frame_w: number; frame_h: number; loop_frame?: number }
const FX = FX_JSON as Record<GsFxKind, FxDef>;
const FX_KINDS = Object.keys(FX) as GsFxKind[];
const OBJ_NAMES = ["gate_0", "gate_1", "gate_2", "ring_red", "ring_blue", "ring_white", "flag_red", "flag_blue", "flag_white", "cannon", "citystone", "citystone_shield"] as const;
const IMG = GS_OBJ.img as Record<string, { w: number; h: number; ax: number; ay: number }>;

const objKey = (n: string) => `gs_obj_${n}`;
const fxKey = (k: GsFxKind) => `gs_fx_${k}`;
const FX_DEPTH = 89000;          // เหนือตัวละคร/วัตถุ ใต้แถบเลือด (90000) และเลขดาเมจ (100000)
const RING_DEPTH = -1;           // วงยึดเป็นลายพื้น: เหนือพื้น/เงา ใต้ตัวละคร
const GATE_HIT_DY = 60;          // gate_hit: จุดยึดประตูยกขึ้น 60px
const GATE_HIT_GAP_MS = 250;     // gate_hit: ไม่เกิน 1 ครั้งต่อ 0.25 วิ ต่อประตู
const SHIELD_DY = -260;          // shield_up / shield_break: ฐานโดมเอฟเฟกต์ให้โดมคลุมโดมแดงกลางศิลา (สเปก +40 = ขอบล่างภาพศิลา 726px ดูหลุด · ตรวจภาพประกอบแล้ว 2026-12-07)
const COLLAPSE_SWAP_FRAME = 3;   // gate_collapse: เปลี่ยนเป็น gate_2 ที่เฟรม 3
const COLLAPSE_WAIT_MS = 700;    // เลือดประตูเป็น 0 แต่ยังไม่ได้เอฟเฟกต์พัง: รอสักครู่ก่อนเปลี่ยนภาพเอง
const BAR_SHOW_MS = 3000;        // แถบเลือดเหนือสิ่งก่อสร้าง: แสดงตอนเป็นเป้าหรือโดนตีภายใน 3 วิ
const STRUCT_NAME: Record<GsStructKind, string> = { outer: "ประตูชั้นนอก", inner: "ประตูชั้นใน", stone: "ศิลาเมือง" };

export interface SiegeHost {
  targetId(): string | null;
  /** แท็บซ่อน/พักจอ: ข้ามเอฟเฟกต์ */
  quiet(): boolean;
}

interface GateObj { img: Phaser.GameObjects.Image; stage: 0 | 1 | 2; hp: number; max: number; collapsing: boolean; waitUntil: number; lastHitFx: number; seenAlive: boolean }
interface FortObj { ring: Phaser.GameObjects.Image; flag: Phaser.GameObjects.Image; cannon: Phaser.GameObjects.Image; shown: GsSide | null; holdUntil: number }
interface Bind { id: string; kind: GsStructKind; hp: number; max: number; lastHit: number }

export class SiegeWorld {
  private built = false;
  private dead = false;
  private st: GsRoomState | null = null;
  private gates: Partial<Record<GateKey, GateObj>> = {};
  private forts: Partial<Record<GsFortKey, FortObj>> = {};
  private stone: Phaser.GameObjects.Image | null = null;
  private shieldImg: Phaser.GameObjects.Image | null = null;
  private shieldAnim: Phaser.GameObjects.Sprite | null = null;
  private shieldOn = false;
  private stoneHp = { hp: 1, max: 1, shield: 0, shieldMax: 1 };
  private binds = new Map<string, Bind>();          // mob id → สิ่งก่อสร้าง
  private bar: Phaser.GameObjects.Graphics | null = null;
  private barText: Phaser.GameObjects.Text | null = null;
  private barKey = "";
  private serverGateHitAt = 0;                      // เคยได้ gs_fx gate_hit จาก server ล่าสุดเมื่อไร (มี = ไม่ยิงเอฟเฟกต์โดนตีเองจากข้อความ hit)

  constructor(private scene: Phaser.Scene, private host: SiegeHost, q: string) {
    const ld = scene.load;
    let need = 0;
    for (const n of OBJ_NAMES) if (!scene.textures.exists(objKey(n))) { ld.image(objKey(n), `ui/siege/obj/${n}.webp${q}`); need++; }
    for (const k of FX_KINDS) if (!scene.textures.exists(fxKey(k))) { const f = FX[k]; ld.spritesheet(fxKey(k), `ui/siege/fx/${k}.webp${q}`, { frameWidth: f.frame_w, frameHeight: f.frame_h, endFrame: f.frames - 1 }); need++; }
    if (!need) { this.build(); return; }
    ld.once(Phaser.Loader.Events.COMPLETE, () => { if (!this.dead && scene.sys.isActive()) this.build(); });
    if (!ld.isLoading()) ld.start();
  }

  // ---------- สร้างวัตถุ ----------
  private has(n: string): boolean { return this.scene.textures.exists(objKey(n)); }
  /** ภาพวัตถุขนาดจริง จุดยึดกลางฐานตาม GS_OBJ.img */
  private place(n: string, x: number, y: number, depth: number): Phaser.GameObjects.Image {
    const im = this.scene.add.image(x, y, this.has(n) ? objKey(n) : "__MISSING");
    this.setImg(im, n);
    if (!this.has(n)) im.setVisible(false);
    return im.setDepth(depth);
  }
  private setImg(im: Phaser.GameObjects.Image, n: string) {
    if (!this.has(n)) return;
    const m = IMG[n];
    im.setTexture(objKey(n));
    if (m) im.setOrigin(m.ax / m.w, m.ay / m.h); else im.setOrigin(0.5, 1);
    im.setVisible(true);
  }

  private build() {
    if (this.built || this.dead) return;
    this.built = true;
    const a = this.scene.anims;
    for (const k of FX_KINDS) {
      if (!this.scene.textures.exists(fxKey(k))) continue;
      const f = FX[k];
      if (!a.exists(fxKey(k))) a.create({ key: fxKey(k), frames: a.generateFrameNumbers(fxKey(k), { start: 0, end: f.frames - 1 }), frameRate: f.fps, repeat: 0 });
      if (f.loop_frame != null && !a.exists(`${fxKey(k)}_hold`)) a.create({ key: `${fxKey(k)}_hold`, frames: a.generateFrameNumbers(fxKey(k), { start: 0, end: Math.min(f.loop_frame, f.frames - 1) }), frameRate: f.fps, repeat: 0 });
    }
    for (const g of ["outer", "inner"] as GateKey[]) {
      const o = GS_OBJ.gates[g];
      this.gates[g] = { img: this.place("gate_0", o.x, o.y, o.y), stage: 0, hp: 1, max: 1, collapsing: false, waitUntil: 0, lastHitFx: 0, seenAlive: false };
    }
    for (const f of ["top", "bottom"] as GsFortKey[]) {
      const o = GS_OBJ.forts[f];
      this.forts[f] = {
        ring: this.place("ring_white", o.ring.x, o.ring.y, RING_DEPTH),
        flag: this.place("flag_white", o.flag.x, o.flag.y, o.flag.y),
        cannon: this.place("cannon", o.cannon.x, o.cannon.y, o.cannon.y),
        shown: null, holdUntil: 0,
      };
    }
    const s = GS_OBJ.stone;
    this.stone = this.place("citystone", s.x, s.y, s.y);
    this.shieldImg = this.place("citystone_shield", s.x, s.y, s.y + 0.5).setVisible(false).setAlpha(0.9);
    this.bar = this.scene.add.graphics().setDepth(90001).setVisible(false);
    this.barText = this.scene.add.text(0, 0, "", { fontFamily: 'Sarabun, Kanit, "Noto Sans Thai", sans-serif', fontSize: "28px", fontStyle: "800", color: "#fff3c8", stroke: "#2a1206", strokeThickness: 6 }).setOrigin(0.5, 1).setScale(0.5).setDepth(90001).setVisible(false);
    if (this.st) this.onState(this.st);
    for (const b of this.binds.values()) this.applyBind(b);
    this.syncClickable();
  }

  // ---------- สถานะจาก server ----------
  onState(s: GsRoomState) {
    this.st = s;
    if (!this.built) return;
    const now = this.scene.time.now;
    for (const g of ["outer", "inner"] as GateKey[]) this.setGateHp(g, s.obj.gates[g].hp, s.obj.gates[g].max, now);
    for (const f of ["top", "bottom"] as GsFortKey[]) this.applyFort(f, now);
    const st = s.obj.stone;
    this.stoneHp = { hp: st.hp, max: st.max, shield: st.shield, shieldMax: st.shieldMax || 1 };
    this.setShield(st.shield > 0);
    this.syncClickable();
  }

  private setGateHp(g: GateKey, hp: number, max: number, now: number) {
    const o = this.gates[g];
    if (!o) return;
    o.hp = hp; o.max = max;
    const stage = gsGateStage(hp, max);
    if (stage < 2) o.seenAlive = true;
    if (stage === o.stage) { o.waitUntil = 0; return; }
    if (stage === 2) {
      if (o.collapsing) return;   // กำลังเล่นพัง: เปลี่ยนภาพที่เฟรม 3
      if (o.seenAlive && !this.host.quiet()) { if (!o.waitUntil) o.waitUntil = now + COLLAPSE_WAIT_MS; return; }   // เพิ่งพังต่อหน้า: รอเอฟเฟกต์พังจาก server
    }
    this.setGateStage(g, stage);
  }
  private setGateStage(g: GateKey, stage: 0 | 1 | 2) {
    const o = this.gates[g];
    if (!o || !o.img.active) return;
    o.stage = stage; o.waitUntil = 0;
    this.setImg(o.img, `gate_${stage}`);
    if (stage === 2) o.img.setDepth(GS_OBJ.gates[g].y);
    this.syncClickable();
  }

  private fortSide(f: GsFortKey): GsSide | null {
    const fo = this.st?.obj.forts[f];
    if (!fo || fo.prog > 0 || !fo.own) return null;   // กำลังถูกแย่งยึด/ยังไม่มีเจ้าของ = ขาว
    return fo.own;
  }
  private applyFort(f: GsFortKey, now: number) {
    const o = this.forts[f];
    if (!o || now < o.holdUntil) return;   // กำลังเล่นเอฟเฟกต์ยึด: เปลี่ยนสีหลังเล่นจบ
    const side = this.fortSide(f);
    if (side !== o.shown) this.showFort(f, side);
  }
  private showFort(f: GsFortKey, side: GsSide | null) {
    const o = this.forts[f];
    if (!o || !o.ring.active) return;
    o.shown = side;
    const c = side ?? "white";
    this.setImg(o.ring, `ring_${c}`);
    this.setImg(o.flag, `flag_${c}`);
  }

  private setShield(on: boolean) {
    if (on === this.shieldOn) { this.syncShieldImg(); return; }
    this.shieldOn = on;
    if (!on) { this.shieldAnim?.destroy(); this.shieldAnim = null; }
    this.syncShieldImg();
  }
  private syncShieldImg() { this.shieldImg?.setVisible(this.shieldOn && !this.shieldAnim && this.has("citystone_shield")); }

  // ---------- เอฟเฟกต์ ----------
  onFx(k: GsFxKind, x: number, y: number, g?: GateKey) {
    if (!this.built || this.dead) return;
    const now = this.scene.time.now;
    switch (k) {
      case "gate_hit": {
        this.serverGateHitAt = now;
        this.gateHitFx(g ?? this.nearGate(x), now);
        return;
      }
      case "gate_collapse": {
        const gk = g ?? this.nearGate(x), o = this.gates[gk];
        if (!o) return;
        const p = GS_OBJ.gates[gk];
        if (this.host.quiet()) { this.setGateStage(gk, 2); return; }
        o.collapsing = true;
        const spr = this.play(k, p.x, p.y);
        if (!spr) { o.collapsing = false; this.setGateStage(gk, 2); return; }
        const swap = () => { if (this.dead || !o.img.active || !o.collapsing) return; o.collapsing = false; this.setGateStage(gk, 2); };
        spr.on(Phaser.Animations.Events.ANIMATION_UPDATE, (_a: unknown, fr: Phaser.Animations.AnimationFrame) => { if (Number(fr.textureFrame) >= COLLAPSE_SWAP_FRAME) swap(); });
        spr.once(Phaser.GameObjects.Events.DESTROY, swap);
        return;
      }
      case "cannon_blast": this.play(k, x, y); return;
      case "shield_up": {
        this.shieldOn = true;
        const s = GS_OBJ.stone;
        this.shieldAnim?.destroy(); this.shieldAnim = null;
        if (!this.host.quiet()) {
          const spr = this.play(k, s.x, s.y + SHIELD_DY);
          if (spr) {
            this.shieldAnim = spr;
            spr.once(Phaser.GameObjects.Events.DESTROY, () => { if (this.shieldAnim === spr) { this.shieldAnim = null; this.syncShieldImg(); } });   // เล่นจบ = ภาพโล่นิ่ง citystone_shield คลุมทั้งศิลา (เรียงความลึกกับตัวละคร)
          }
        }
        this.syncShieldImg();
        return;
      }
      case "shield_break": {
        const s = GS_OBJ.stone;
        this.shieldOn = false;
        this.shieldAnim?.destroy(); this.shieldAnim = null;
        this.syncShieldImg();
        this.play(k, s.x, s.y + SHIELD_DY);
        return;
      }
      case "capture_red": case "capture_blue": {
        const f = this.nearFort(x, y), o = this.forts[f];
        const c = GS_OBJ.forts[f].center;
        const spr = this.play(k, c.x, c.y);
        const side: GsSide = k === "capture_red" ? "red" : "blue";
        if (o) {
          if (spr) {
            o.holdUntil = now + (FX[k].frames / FX[k].fps) * 1000;
            spr.once(Phaser.GameObjects.Events.DESTROY, () => { if (this.dead) return; o.holdUntil = 0; this.showFort(f, side); });   // สถานะ server ที่มาทีหลังทับเองถ้าต่างกัน
          } else this.showFort(f, side);
        }
        return;
      }
    }
  }
  private gateHitFx(g: GateKey, now: number) {
    const o = this.gates[g];
    if (!o || o.stage === 2 || now - o.lastHitFx < GATE_HIT_GAP_MS) return;
    o.lastHitFx = now;
    const p = GS_OBJ.gates[g];
    this.play("gate_hit", p.x, p.y - GATE_HIT_DY);
  }
  private nearGate(x: number): GateKey { return Math.abs(x - GS_OBJ.gates.outer.x) <= Math.abs(x - GS_OBJ.gates.inner.x) ? "outer" : "inner"; }
  private nearFort(x: number, y: number): GsFortKey {
    const t = GS_OBJ.forts.top.center, b = GS_OBJ.forts.bottom.center;
    return Math.hypot(x - t.x, y - t.y) <= Math.hypot(x - b.x, y - b.y) ? "top" : "bottom";
  }
  /** เล่นเอฟเฟกต์ 1 รอบ: จุด anchor ของเฟรมตรงกับ (x,y) · hold = ใช้แอนิเมชันที่จบที่ loop_frame แล้วค้าง (ไม่ลบเอง) */
  private play(k: GsFxKind, x: number, y: number, hold = false): Phaser.GameObjects.Sprite | null {
    if (this.host.quiet() || !this.scene.textures.exists(fxKey(k))) return null;
    const f = FX[k];
    const key = hold && this.scene.anims.exists(`${fxKey(k)}_hold`) ? `${fxKey(k)}_hold` : fxKey(k);
    if (!this.scene.anims.exists(key)) return null;
    const spr = this.scene.add.sprite(x, y, fxKey(k), 0).setOrigin(f.anchor[0] / f.frame_w, f.anchor[1] / f.frame_h).setScale(f.scale).setDepth(FX_DEPTH);
    spr.play(key);
    if (!hold) spr.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => spr.destroy());
    return spr;
  }

  // ---------- สิ่งก่อสร้าง = มอน (กดตี/แถบเลือด) ----------
  /** GameScene เห็นมอนสิ่งก่อสร้างตัวใหม่ */
  bind(id: string, kind: GsStructKind, hp: number, max: number) {
    for (const [oid, b] of this.binds) if (b.kind === kind && oid !== id) this.unbind(oid);
    const b: Bind = { id, kind, hp, max, lastHit: 0 };
    this.binds.set(id, b);
    if (this.built) { this.applyBind(b); this.syncClickable(); }
  }
  private applyBind(b: Bind) {
    if (b.kind === "stone") { this.stoneHp.hp = b.hp; this.stoneHp.max = b.max; }
    else this.setGateHp(b.kind, b.hp, b.max, this.scene.time.now);
  }
  /** มอนสิ่งก่อสร้างหาย/ตาย: เลิกรับการกด */
  unbind(id: string) {
    const b = this.binds.get(id);
    if (!b) return;
    this.binds.delete(id);
    const im = this.imgOf(b.kind);
    if (im?.getData("mobId") === id) { im.disableInteractive(); im.setData("mobId", undefined); }
  }
  /** เลือดมอนสิ่งก่อสร้างเปลี่ยน (hit / mob_hp) · hit = โดนตี (แสดงแถบ + เอฟเฟกต์ประตูโดนตีถ้า server ไม่ส่งเอง) */
  structHp(id: string, hp: number, max: number, hit: boolean) {
    const b = this.binds.get(id);
    if (!b) return;
    b.hp = hp; b.max = max;
    const now = this.scene.time.now;
    if (hit) b.lastHit = now;
    if (!this.built) return;
    this.applyBind(b);
    if (hit && b.kind !== "stone" && now - this.serverGateHitAt > 5000) this.gateHitFx(b.kind, now);
  }
  private imgOf(kind: GsStructKind): Phaser.GameObjects.Image | null { return kind === "stone" ? this.stone : this.gates[kind]?.img ?? null; }
  /** ตีได้ไหมตามสถานะล่าสุด (ฝ่ายบุกเท่านั้น · ประตูในหลังประตูนอกพัง · ศิลาหลังประตูในพัง) · ยังไม่มีสถานะ = ให้กดได้ (server ตัดสินเอง) */
  private hittable(kind: GsStructKind): boolean {
    const s = this.st;
    if (!s) return true;
    if (s.me !== "red") return false;
    const o = s.obj;
    if (kind === "outer") return o.gates.outer.hp > 0;
    if (kind === "inner") return o.gates.outer.hp <= 0 && o.gates.inner.hp > 0;
    return o.gates.inner.hp <= 0 && o.stone.hp > 0;
  }
  /** พื้นที่กด = ภาพสิ่งก่อสร้างที่มองเห็น (ทึบ) · เฉพาะตอนเราตีได้ (ฝ่ายป้องกันกดพื้นบนลานศิลาแล้วเดินได้ตามปกติ) */
  private syncClickable() {
    if (!this.built) return;
    const want = new Map<Phaser.GameObjects.Image, string>();
    for (const b of this.binds.values()) {
      const im = this.imgOf(b.kind);
      if (!im || !im.visible || !this.hittable(b.kind) || (b.kind !== "stone" && this.gates[b.kind]?.stage === 2)) continue;
      want.set(im, b.id);
    }
    for (const im of [this.gates.outer?.img, this.gates.inner?.img, this.stone]) {
      if (!im) continue;
      const id = want.get(im);
      if (id) {
        if (!im.input) im.setInteractive({ pixelPerfect: true, alphaTolerance: 60 });
        else if (!im.input.enabled) im.setInteractive();
        im.setData("mobId", id); im.setData("gsStruct", true);
      } else if (im.input?.enabled) { im.disableInteractive(); im.setData("mobId", undefined); }
    }
  }

  // ---------- ทุกเฟรม ----------
  update() {
    if (!this.built || this.dead) return;
    const now = this.scene.time.now;
    for (const g of ["outer", "inner"] as GateKey[]) {
      const o = this.gates[g];
      if (o && o.waitUntil && now >= o.waitUntil && !o.collapsing && gsGateStage(o.hp, o.max) === 2) this.setGateStage(g, 2);
    }
    for (const f of ["top", "bottom"] as GsFortKey[]) { const o = this.forts[f]; if (o && o.holdUntil && now >= o.holdUntil) { o.holdUntil = 0; this.applyFort(f, now); } }
    this.drawBar(now);
  }
  /** แถบเลือดเล็กเหนือสิ่งก่อสร้างที่เป็นเป้าหรือเพิ่งโดนตี (HUD มีแถบใหญ่อยู่แล้ว) */
  private drawBar(now: number) {
    const bar = this.bar, txt = this.barText;
    if (!bar || !txt) return;
    const tid = this.host.targetId();
    let b: Bind | null = tid ? this.binds.get(tid) ?? null : null;
    if (!b) for (const x of this.binds.values()) if (now - x.lastHit < BAR_SHOW_MS && (!b || x.lastHit > b.lastHit)) b = x;
    const im = b ? this.imgOf(b.kind) : null;
    if (!b || !im || b.hp <= 0) { if (this.barKey) { this.barKey = ""; bar.setVisible(false); txt.setVisible(false); } return; }
    const sh = b.kind === "stone" ? this.stoneHp.shield : 0, shMax = this.stoneHp.shieldMax;
    const key = `${b.id}|${b.hp}|${b.max}|${sh}`;
    if (key === this.barKey) return;
    this.barKey = key;
    const m = IMG[b.kind === "stone" ? "citystone" : `gate_${this.gates[b.kind]?.stage ?? 0}`];
    const W = 140, H = 8, x = im.x - W / 2, y = im.y - (m ? m.ay : im.height) + 18;
    bar.clear().setVisible(true);
    bar.fillStyle(0x10192a, 0.9).fillRect(x - 2, y - 2, W + 4, H + 4);
    bar.fillStyle(0x4a1a1a, 1).fillRect(x, y, W, H);
    bar.fillStyle(b.kind === "stone" ? 0xf2c14e : 0xe0383e, 1).fillRect(x, y, W * Math.max(0, Math.min(1, b.hp / Math.max(1, b.max))), H);
    if (sh > 0) bar.fillStyle(0x7fd8ff, 1).fillRect(x, y + H + 3, W * Math.min(1, sh / shMax), 4);
    txt.setText(`${STRUCT_NAME[b.kind]} ${Math.max(0, Math.round((b.hp / Math.max(1, b.max)) * 100))}%`).setPosition(im.x, y - 3).setVisible(true);
  }

  destroy() {
    this.dead = true;
    // วัตถุในฉากถูกลบพร้อมฉากเอง (ฉากใหม่ทุกครั้งที่เปลี่ยนแมพ) · ล้างอ้างอิง
    this.binds.clear();
    this.shieldAnim = null;
  }
}
