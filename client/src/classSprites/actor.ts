// ClassActor — ตัวละครผู้เล่นที่ใช้สไปรต์รายอาชีพ: คุม body (Phaser.Sprite) ตัวเดียว เล่นท่ายืน/เดิน/ตี(คอมโบ)/สกิล/โดนตี/ก้มเก็บ
// ทุกอย่างเป็นภาพ — ไม่ตัดสินดาเมจ/เป้า/ระยะ (server ตัดสิน) · GameScene เรียกเมื่อได้ข้อความ hit / skill_hit / move จาก server (ผู้เล่นอื่นก็ใช้ทางเดียวกัน)
// ห้าม import จาก main chunk นอกจาก shared/ และ Phaser · main chunk ใช้ import type เท่านั้น
import Phaser from "phaser";
import type { ClassKey as ClassId } from "./types";
import { markEnd, newCombo, pickCombo, resetCombo, type ComboCfg } from "./combo";
import { firstEventFrame, frameStartMs, pickAnim, resolveSkill, sideOfDir, type PickedAnim } from "./poses";
import type { ClassAnimsFile, ClassCfg, Side } from "./types";

/** variant = รหัสสีผม/ตาที่ผู้เล่นเลือก ("" = ภาพต้นฉบับ ผมดำ/ตาเทา) — แต่ละ variant มี texture + animation ของตัวเอง (animation ผูกกับ texture)
 *  ต้องตรงกับ buffVfx.ts sheetKey */
export const sheetKey = (cls: ClassId, variant = "") => `clssheet_${cls}${variant ? `_${variant}` : ""}`;
export const animKey = (cls: ClassId, anim: string, dir: string, variant = "") => `cls_${cls}${variant ? `_${variant}` : ""}_${anim}_${dir}`;

/** สร้าง Phaser animation ของทุกท่า/ทิศของอาชีพนี้ (ครั้งเดียวต่อฉาก · ต้องมี texture แผ่นแล้ว) */
export function ensureAnims(scene: Phaser.Scene, file: ClassAnimsFile, cls: ClassId, variant = ""): void {
  const cfg = file.classes[cls];
  if (!cfg) return;
  for (const [anim, dirs] of Object.entries(cfg.anims))
    for (const [dir, leaf] of Object.entries(dirs)) {
      const key = animKey(cls, anim, dir, variant);
      if (scene.anims.exists(key)) continue;
      const frames = Array.from({ length: leaf.frames }, (_, i) => ({ key: sheetKey(cls, variant), frame: leaf.row * cfg.columns + i, duration: leaf.holds[String(i + 1)] ?? 0 }));
      scene.anims.create({ key, frames, frameRate: 1000 / leaf.frameMs, repeat: leaf.loop ? -1 : 0 });
    }
}

type Kind = "free" | "attack" | "skill" | "hurt" | "pickup" | "dash";

export interface AttackReq {
  targetId: string;
  dir: () => string;      // ทิศที่หันไปหาเป้า ณ ตอนเริ่มท่า (ท่าที่รอคิวคำนวณใหม่ตอนเริ่ม)
  dist: () => number;     // ระยะถึงเป้า (ช่อง)
}
interface Pending { fn: () => void; timer: Phaser.Time.TimerEvent }

export class ClassActor {
  side: Side = "right";
  readonly combo = newCombo();
  readonly cfg: ClassCfg;
  private readonly comboCfg: ComboCfg;
  private kind: Kind = "free";
  private curKey = "";                 // ท่าที่เล่นอยู่ตอนว่าง (กันตั้งซ้ำทุกเฟรม)
  private token = 0;                   // เปลี่ยนทุกครั้งที่เริ่ม/ยกเลิกท่า — กัน callback ของท่าเก่า
  private doneKey: string | null = null;
  private doneFn: (() => void) | null = null;
  private pend: Pending[] = [];
  private custom = false;              // อยู่ในท่าสกิลที่เอฟเฟกต์วาดเอง (beginCustom) — ท่าตีที่มาระหว่างนี้ไม่เข้าคิว ผลเกิดทันที
  private queued: { req: AttackReq; onImpact: () => void } | null = null;

  constructor(
    readonly scene: Phaser.Scene,
    readonly body: Phaser.GameObjects.Sprite,
    readonly file: ClassAnimsFile,
    readonly cls: ClassId,
    private onFree: () => void,
    readonly variant = "",
  ) {
    this.cfg = file.classes[cls]!;
    this.comboCfg = { combos: this.cfg.combos, rules: this.cfg.comboRules, melee: this.cfg.melee, windowMs: file.timing.comboWindowMs };
    body.setTexture(sheetKey(cls, variant), 0).setOrigin(0.5, this.cfg.foot / this.cfg.cell);
  }

  /** ยอดหัวเหนือเท้า (ใช้วางป้ายชื่อ/แถบ HP ให้ตรงกับตัวละครอาชีพ) */
  get topY(): number { return 8 - (this.cfg.foot - this.cfg.head); }
  /** เฟรมท่ายืนของทิศนี้ ณ เวลา ms (ตัวอย่างปีกในร้านทอง · ไม่แตะ body) · foot = แถวเท้าในเฟรม */
  idleFrame(dir: string, ms: number): { key: string; frame: number; flip: boolean; foot: number; dur: number } | null { return this.poseFrame("idle", dir, ms); }
  /** เหมือน idleFrame แต่เลือกท่าได้ (idle / walk / combo1 ...) · วนตามเวลา · dur = ความยาวท่า 1 รอบ (ms) · ใช้ในหน้าลองใส่สกินอาวุธ (ui/waveSkinTry.ts) */
  poseFrame(anim: string, dir: string, ms: number): { key: string; frame: number; flip: boolean; foot: number; dur: number } | null {
    const p = pickAnim(this.cfg, anim, dir, sideOfDir(dir, this.side));
    if (!p) return null;
    const i = Math.floor(Math.max(0, ms) / p.leaf.frameMs) % p.leaf.frames;
    return { key: sheetKey(this.cls, this.variant), frame: p.leaf.row * this.cfg.columns + i, flip: p.flip, foot: this.cfg.foot, dur: p.leaf.frames * p.leaf.frameMs };
  }
  get busy(): boolean { return this.kind !== "free"; }
  get acting(): boolean { return this.kind === "attack" || this.kind === "skill" || this.kind === "pickup"; }

  // ---------- ท่ายืน/เดิน (ตอนว่าง) ----------

  /** เรียกทุกครั้งที่ทิศ/สถานะเดินเปลี่ยน (GameScene.updatePose) · ท่าครั้งเดียวที่กำลังเล่นอยู่ไม่ถูกขัด */
  refresh(walking: boolean, dir: string, dead: boolean): void {
    this.side = sideOfDir(dir, this.side);
    if (this.kind !== "free") return;
    const p = pickAnim(this.cfg, walking && !dead ? "walk" : "idle", dir, this.side);
    if (!p) return;
    const key = `${dead ? "dead:" : ""}${animKey(this.cls, p.anim, p.dir, this.variant)}${p.flip ? ":f" : ""}`;
    if (key === this.curKey) return;
    this.curKey = key;
    this.body.setFlipX(p.flip);
    if (dead) this.body.stop().setFrame(p.leaf.row * this.cfg.columns);   // สลบ = ภาพนิ่งเฟรมแรกของท่ายืน
    else this.body.play(animKey(this.cls, p.anim, p.dir, this.variant));
  }

  // ---------- ตีปกติ (คอมโบ) ----------

  /**
   * มีข้อความ hit จาก server: เล่นท่าถัดไปของคอมโบ · onImpact เรียกตอนถึงเฟรมที่เกิดผล (ดาเมจ/ประกายขึ้นตรงเฟรมนั้น)
   * กำลังเล่นท่าตี/สกิลอยู่ = เก็บเข้า buffer 1 ที่ (เล่นต่อเมื่อท่าจบ) · buffer เต็มแล้ว = onImpact ทันที (ตัวเลขดาเมจไม่หาย)
   */
  attack(req: AttackReq, onImpact: () => void): void {
    if (this.kind === "dash" || this.custom) { onImpact(); return; }   // ระหว่างแดชไม่เล่นท่าตี (ผลยังเกิด)
    if (this.kind === "attack" || this.kind === "skill") {
      if (this.queued) { onImpact(); return; }
      this.queued = { req, onImpact };
      return;
    }
    this.cancelAnim();
    this.beginAttack(req, onImpact);
  }

  private beginAttack(req: AttackReq, onImpact: () => void): void {
    const name = pickCombo(this.comboCfg, this.combo, this.scene.time.now, req.targetId, req.dist());
    const p = pickAnim(this.cfg, name, req.dir(), this.side);
    if (!p) { onImpact(); this.kind = "free"; this.onFree(); return; }
    this.begin("attack", p);
    const ev = firstEventFrame(p.leaf, ["hit", "projectile"]);
    this.later(onImpact, ev ? frameStartMs(p.leaf, ev.frame) : 0);
  }

  // ---------- สกิล ----------

  /**
   * มีข้อความ skill_hit: เล่นท่าสกิลของอาชีพ (มีแค่ทิศขวา กลับภาพตามฝั่งเป้า: dx = เป้า.x − ตัวเรา.x · ตรงบน/ล่างใช้ฝั่งที่หันล่าสุด)
   * คืน ms จากเริ่มท่าถึงเฟรมเกิดผล (~45%) ให้ GameScene เลื่อนเอฟเฟกต์สกิลไปตรงเฟรมนั้น · อาชีพนี้ไม่มีท่าให้สกิลนี้ = null (เล่นเอฟเฟกต์ทันที)
   * สกิลขัดท่าตีที่กำลังเล่น (คอมโบถูกรีเซ็ต)
   */
  skill(skillId: string, dx: number, spray = false): number | null {
    const r = resolveSkill(this.file, this.cfg, skillId);
    if (!r) return null;
    if (dx > 1) this.side = "right"; else if (dx < -1) this.side = "left";
    const p = pickAnim(this.cfg, r.anim, this.side === "right" ? "east" : "west", this.side);
    if (!p) return null;
    this.cancelAnim(true);
    resetCombo(this.combo);
    this.begin("skill", p);
    this.custom = spray;   // ยิงรัวตามเฟรม: hit ที่มาระหว่างท่าไม่เข้าคิวคอมโบ (ดาเมจ/กระสุนออกทันทีทีละนัด)
    const ev = firstEventFrame(p.leaf);
    return ev ? frameStartMs(p.leaf, ev.frame) : 0;
  }

  /**
   * ท่าสกิลที่เอฟเฟกต์วาดตัวละครเอง (skillVfx): ครองสถานะ "skill" นาน ms แล้วคืนว่าง · ถูกขัด (เดิน/ท่าอื่น/สลบ) → ฟังก์ชันที่คืนเป็น false
   * body ถูกหยุดไว้ (skillVfx ซ่อน/วาดเอง)
   */
  beginCustom(ms: number): () => boolean {
    this.cancelAnim(true);
    resetCombo(this.combo);
    this.body.stop();
    this.kind = "skill";
    this.custom = true;
    this.curKey = "";
    const tk = ++this.token;
    this.scene.time.delayedCall(ms, () => { if (tk === this.token) this.finish(); });
    return () => tk === this.token;
  }

  // ---------- โดนตี / ก้มเก็บ / แดช ----------

  /** โดนตี: รีเซ็ตคอมโบ · ท่าโดนตีเล่นเฉพาะตอนไม่ได้เดิน/ตี (ไม่ขัดท่าอื่น เหมือนระบบเดิม) */
  hurt(walking: boolean, dir: string): void {
    resetCombo(this.combo);
    if (walking || (this.kind !== "free" && this.kind !== "hurt")) return;
    const p = pickAnim(this.cfg, "hurt", dir, this.side);
    if (p) this.begin("hurt", p);
  }

  /** ก้มเก็บของ (ทิศที่หันไปหาของ) เล่นเมื่อว่าง/โดนตีอยู่เท่านั้น */
  pickup(dir: string): void {
    if (this.kind !== "free" && this.kind !== "hurt") return;
    const p = pickAnim(this.cfg, "pickup", dir, this.side);
    if (p) this.begin("pickup", p);
  }

  /** เริ่มแดช (GameScene วาดภาพแดชเอง): ขัดท่าที่เล่นอยู่ + รีเซ็ตคอมโบ · ตัวจริงถูกซ่อนไว้ */
  dashBegin(): void {
    this.cancelAnim(true);
    resetCombo(this.combo);
    this.kind = "dash";
  }
  dashEnd(): void { this.kind = "free"; this.curKey = ""; }

  /** ท่าสกิลที่ hit ออกทีละครั้ง (ยิงรัว/หมุนฟัน): เป้าเปลี่ยนฝั่ง → กลับด้านตัวละครหันตาม (ไม่เริ่มท่าใหม่) */
  turnTo(dx: number): void {
    if (!this.custom || this.kind !== "skill" || Math.abs(dx) <= 1) return;
    this.side = dx > 0 ? "right" : "left";
    this.body.setFlipX(dx < 0);
  }

  /** เปลี่ยนเป้า = รีเซ็ตคอมโบ (pickCombo ตรวจเองเมื่อ targetId ต่าง · เรียกตรงนี้เมื่อรู้ล่วงหน้า) */
  resetCombo(): void { resetCombo(this.combo); }

  /** สั่งเดินใหม่ / ถูกขัด: เลิกท่าที่เล่นอยู่ — ผลที่รออยู่เกิดทันที (ดาเมจไม่หาย) */
  interrupt(): void {
    this.cancelAnim(true);
    this.kind = "free";
    this.curKey = "";
    this.onFree();
  }

  destroy(): void { this.cancelAnim(true); this.kind = "free"; }

  // ---------- ภายใน ----------

  private begin(kind: Kind, p: PickedAnim): void {
    this.cancelAnim(false);
    this.kind = kind;
    this.curKey = "";
    const key = animKey(this.cls, p.anim, p.dir, this.variant);
    const tk = ++this.token;
    this.body.setFlipX(p.flip).play(key);
    const ev = `${Phaser.Animations.Events.ANIMATION_COMPLETE_KEY}${key}`;
    const fn = () => { if (tk === this.token) this.finish(); };
    this.doneKey = ev; this.doneFn = fn;
    this.body.once(ev, fn);
  }

  private finish(): void {
    const q = this.queued;
    this.queued = null;
    this.doneKey = null; this.doneFn = null;
    this.custom = false;
    const wasAttack = this.kind === "attack";
    this.kind = "free";
    this.curKey = "";
    if (wasAttack) markEnd(this.combo, this.scene.time.now);
    if (q) { this.beginAttack(q.req, q.onImpact); return; }
    this.onFree();
  }

  /** เลิกท่าที่เล่นอยู่ · flush = ผลที่รออยู่ + คิวเกิดทันที (ไม่ทำให้ดาเมจหาย) */
  private cancelAnim(flush = false): void {
    this.token++;
    this.custom = false;
    if (this.doneKey && this.doneFn) this.body.off(this.doneKey, this.doneFn);
    this.doneKey = null; this.doneFn = null;
    const q = this.queued;
    this.queued = null;
    if (flush) {
      for (const p of this.pend.splice(0)) { p.timer.remove(false); p.fn(); }
      q?.onImpact();
    } else if (q) { this.queued = q; }
  }

  private later(fn: () => void, ms: number): void {
    if (ms <= 0) { fn(); return; }
    const p: Pending = { fn, timer: this.scene.time.delayedCall(ms, () => { this.pend = this.pend.filter((x) => x !== p); fn(); }) };
    this.pend.push(p);
  }
}
