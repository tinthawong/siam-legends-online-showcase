// หน้า preview เอฟเฟกต์สกิลบอส (dev เท่านั้น: รัน vite แล้วเปิด /boss-fx-preview.html) — ไม่ต้องมี server
// ใช้โมดูลจริง (playBossSkill/onBossHit/…) เหมือนที่ GameScene เรียก · "server จำลอง" อยู่ในไฟล์นี้:
//   สร้าง boss_skill_start ด้วย planBossCast จริงของ shared/ + ตัดสินโดนด้วย inBossShape ตอนถึงจังหวะ hits[].at แล้วส่ง boss_skill_hit
// ปุ่ม: เล่นทีละท่า / วนอัตโนมัติ / สโลว์ / วงเตือน / คุณภาพต่ำ / ตัดชาร์จ (ระเบิดแกนรุ้ง) / ธาตุ / เปลี่ยนร่าง · แตะพื้นเพื่อเดินหลบ
// ?bossfx=debug = แสดง FPS + จำนวนอนุภาค · ?m=1 ไม่มีผล (ใช้ได้ทุกขนาดจอ)
import Phaser from "phaser";
import { BOSS_CFG, BOSS_PY, BOSS_SKILL, inBossShape, mulberry32, planBossCast, type BossElement } from "../../../shared/bossSkills";
import type { BossSkillCancelMsg, BossSkillHitMsg, BossSkillStartMsg } from "./types";
import { BOSS_FORMS, bossForm } from "./bossForms";
import { bossFxOf, onBossCancel, onBossCut, onBossElement, onBossForm, onBossHit, playBossSkill, resetBossFx, bossFxLow, setBossFxLow } from "./index";
import type { BossActor, BossFxCtx } from "./types";

const FONT = 'Kanit, "Noto Sans Thai", system-ui, sans-serif';
const BOSS_ID = "boss", ME = "me";
const ELEMENTS = BOSS_CFG.elementOrder;
const A = BOSS_CFG.arena;
const CX = (A.x0 + A.x1) / 2;

interface SheetMeta { frameWidth: number; frameHeight: number; anchor: { x: number; y: number }; animations: Record<string, { frames: string[]; frameMs: number; loop: boolean; frameWidth?: number; frameHeight?: number; anchor?: { x: number; y: number } }> }

/** บอสจำลอง: สไปรต์จริง 3 ร่างจาก client/public/sprites/monsters/mirror_boss* */
class PBoss implements BossActor {
  readonly container: Phaser.GameObjects.Container;
  readonly sprite: Phaser.GameObjects.Sprite;
  form = 0; dead = false;
  private bob: Phaser.Tweens.Tween;
  constructor(private scene: Phaser.Scene, private origin: Map<string, [number, number]>, x: number, y: number) {
    const m = scene.cache.json.get(`sheet_${bossForm(0).sheet}`) as SheetMeta;
    this.sprite = scene.add.sprite(0, 8, `${bossForm(0).sheet}_walk_0`).setOrigin(m.anchor.x / m.frameWidth, m.anchor.y / m.frameHeight);
    const shadow = scene.add.ellipse(0, 7, 90, 26, 0x000000, 0.4);
    this.container = scene.add.container(x, y, [shadow, this.sprite]).setDepth(y);
    this.bob = scene.tweens.add({ targets: this.sprite, y: 7, yoyo: true, repeat: -1, duration: 520, ease: "Sine.easeInOut", paused: true });
    this.idle();
  }
  get x() { return this.container.x; }
  get y() { return this.container.y; }
  get height() { return this.sprite.frame.height * this.baseScale; }
  get baseScale() { return bossForm(this.form).scale; }
  private get sheet() { return bossForm(this.form).sheet; }
  private origin2(anim: string) { const o = this.origin.get(`${this.sheet}_${anim}`); if (o) this.sprite.setOrigin(o[0], o[1]); }
  idle() {
    if (this.dead) return;
    if (this.scene.anims.exists(`${this.sheet}_idle`)) { this.bob.pause(); this.sprite.y = 8; this.origin2("idle"); this.sprite.play(`${this.sheet}_idle`, true); }
    else { this.sprite.stop(); this.origin2("walk"); this.sprite.setTexture(`${this.sheet}_walk_0`); this.bob.resume(); }
  }
  setForm(i: number) { this.form = i; this.dead = false; this.sprite.setScale(this.baseScale); this.idle(); }
  attackFrames() { return this.scene.anims.get(`${this.sheet}_${bossForm(this.form).attackAnim}`)?.frames.length ?? 0; }
  impactFrame() { return bossForm(this.form).impactFrame; }
  setAttackFrame(i: number) {
    if (this.dead) return;
    const a = bossForm(this.form).attackAnim;
    this.bob.pause(); this.sprite.y = 8; this.sprite.stop(); this.origin2(a);
    this.sprite.setTexture(`${this.sheet}_${a}_${i}`);
  }
  endAttack() { this.idle(); }
  hit() {
    if (this.dead || !this.scene.anims.exists(`${this.sheet}_hit`)) return;
    this.bob.pause(); this.sprite.y = 8; this.origin2("hit");
    this.sprite.play(`${this.sheet}_hit`).once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => this.idle());
  }
  die() { this.dead = true; this.bob.pause(); this.sprite.y = 8; this.origin2("death"); this.sprite.play(`${this.sheet}_death`); }
}

class Prev extends Phaser.Scene {
  boss!: PBoss;
  me = { x: CX, y: A.y1 - 110, tx: CX, ty: A.y1 - 110, hp: 100 };
  private meG!: Phaser.GameObjects.Container;
  private origin = new Map<string, [number, number]>();
  ctx!: BossFxCtx;
  element: BossElement = "fire";
  auto = false; private autoIdx = 0; private autoAt = 0;
  private timers: number[] = [];
  gauge = 0; private novaOn = false;
  cutNeed = 8000;

  preload() {
    for (const f of BOSS_FORMS) {
      const key = `sheet_${f.sheet}`, dir = `sprites/monsters/${f.sheet}`;
      this.load.once(`filecomplete-json-${key}`, (_k: string, _t: string, data: SheetMeta) => {
        for (const a of Object.values(data.animations)) for (const fr of a.frames) this.load.image(`${f.sheet}_${fr.replace(/\.png$/, "")}`, `${dir}/${fr}`);
      });
      this.load.json(key, `${dir}/sheet.json`);
    }
  }

  create() {
    for (const f of BOSS_FORMS) {
      const d = this.cache.json.get(`sheet_${f.sheet}`) as SheetMeta;
      for (const [name, a] of Object.entries(d.animations)) {
        const key = `${f.sheet}_${name}`;
        this.anims.create({ key, frames: a.frames.map((fr) => ({ key: `${f.sheet}_${fr.replace(/\.png$/, "")}` })), frameRate: 1000 / a.frameMs, repeat: a.loop ? -1 : 0 });
        const an = a.anchor ?? d.anchor; this.origin.set(key, [an.x / (a.frameWidth ?? d.frameWidth), an.y / (a.frameHeight ?? d.frameHeight)]);
      }
    }
    // พื้นถ้ำ: พื้นเข้ม + เส้นตารางบีบ PY (ให้เห็นระนาบ) + ขอบสนาม
    const floor = this.add.graphics().setDepth(0);
    floor.fillStyle(0x15171c, 1).fillRect(A.x0 - 600, A.y0 - 400, A.x1 - A.x0 + 1200, A.y1 - A.y0 + 800);
    floor.fillStyle(0x23262e, 1).fillRect(A.x0, A.y0, A.x1 - A.x0, A.y1 - A.y0);
    floor.lineStyle(1, 0x2f333c, 1);
    for (let x = A.x0; x <= A.x1; x += 64) floor.lineBetween(x, A.y0, x, A.y1);
    for (let y = A.y0; y <= A.y1; y += 64 * BOSS_PY) floor.lineBetween(A.x0, y, A.x1, y);
    floor.lineStyle(3, 0x4a4f5c, 1).strokeRect(A.x0, A.y0, A.x1 - A.x0, A.y1 - A.y0);

    this.boss = new PBoss(this, this.origin, CX, A.y0 + 200);
    // ผู้เล่นจำลอง
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.5).fillEllipse(0, 6, 30, 12);
    g.fillStyle(0x3d6fd1, 1).fillRoundedRect(-9, -26, 18, 26, 6); g.fillStyle(0xf1c9a0, 1).fillCircle(0, -33, 9); g.fillStyle(0xe0a93e, 1).fillRect(-9, -14, 18, 4);
    this.meG = this.add.container(this.me.x, this.me.y, [g]);

    this.ctx = {
      actor: (id) => (id === BOSS_ID ? this.boss : null),
      isMe: (id) => id === ME,
      floatText: (x, y, t, c, ms) => this.floatText(x, y, t, c, ms),
      playerPos: () => ({ x: this.me.x, y: this.me.y }),
      hurt: (m) => { this.me.hp = m.hp; this.floatText(this.me.x, this.me.y - 50, `-${m.dmg.toLocaleString("en-US")}`, "#ff6b5c", 1100); },
      setForm: (m) => { this.boss.setForm(m.form); },
    };
    bossFxOf(this);   // สร้าง engine ล่วงหน้า (ให้ตัวนับ debug ขึ้นตั้งแต่แรก)

    // มุมมอง: ให้พอดีสนาม (จอเล็ก = ซูมออก)
    const fit = () => { const w = this.scale.width, h = this.scale.height - 120; this.cameras.main.setZoom(Math.min(w / (A.x1 - A.x0 + 120), Math.max(120, h) / (A.y1 - A.y0 + 80), 1.6)); this.cameras.main.centerOn(CX, (A.y0 + A.y1) / 2 + 20); };
    fit(); this.scale.on("resize", fit);
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => { this.me.tx = Phaser.Math.Clamp(p.worldX, A.x0 + 10, A.x1 - 10); this.me.ty = Phaser.Math.Clamp(p.worldY, A.y0 + 10, A.y1 - 10); });
    buildUi(this);
  }

  update(_t: number, dtMs: number) {
    const dt = Math.min(0.05, dtMs / 1000), m = this.me, dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
    if (d > 3) { const s = Math.min(d, 330 * dt); m.x += dx / d * s; m.y += dy / d * s; }
    this.meG.setPosition(m.x, m.y).setDepth(m.y);
    if (this.auto && this.time.now > this.autoAt) {
      const all = Object.keys(BOSS_SKILL), id = all[this.autoIdx++ % all.length];
      this.cast(id);
      this.autoAt = this.time.now + BOSS_SKILL[id].dur * 1000 + 700;
    }
    const info = document.getElementById("info");
    if (info && Math.floor(this.time.now / 250) !== (this as unknown as { _i?: number })._i) { (this as unknown as { _i?: number })._i = Math.floor(this.time.now / 250); info.textContent = `ผู้เล่น HP ${this.me.hp} · ร่าง ${this.boss.form + 1} · ธาตุ ${this.element}${bossFxLow() ? " · คุณภาพต่ำ" : ""} · ${Math.round(this.game.loop.actualFps)} FPS`; }
  }

  floatText(x: number, y: number, text: string, color: string, ms: number) {
    const t = this.add.text(x, y, text, { fontFamily: FONT, fontStyle: "700", fontSize: "22px", color, stroke: "#000", strokeThickness: 4 }).setOrigin(0.5).setDepth(100000);
    this.tweens.add({ targets: t, y: y - 46, alpha: 0, duration: ms, ease: "Cubic.easeOut", onComplete: () => t.destroy() });
  }

  /** server จำลอง: ล็อกเป้าที่ตำแหน่งผู้เล่น ณ ตอนเริ่มร่าย → ส่ง boss_skill_start → ตัดสินโดนตามจังหวะ */
  /** lateMs = จำลองข้อความมาถึงช้า (startAt อยู่ก่อน srvNow) ทดสอบข้ามส่วนที่ผ่านไปแล้ว */
  cast(id: string, lateMs = 0) {
    const def = BOSS_SKILL[id], seed = (Math.random() * 2 ** 31) | 0, now = performance.now();
    const rng = mulberry32(seed ^ 0x9e3779b9);
    const plan = planBossCast(id, { bx: this.boss.x, by: this.boss.y, tx: this.me.x, ty: this.me.y, rnd: rng, element: this.element });
    const msg: BossSkillStartMsg = { t: "boss_skill_start", boss: BOSS_ID, skill: id, name: def.th, startAt: now - lateMs, srvNow: now, seed, plan, element: this.element, form: this.boss.form };
    playBossSkill(this, msg, this.ctx);
    this.novaOn = id === "nova"; this.gauge = 0;
    plan.shapes.forEach((sp, i) => sp.hits.forEach((h) => {
      this.timers.push(window.setTimeout(() => {
        if (this.novaOn && id === "nova" && this.cutDone) return;
        if (!inBossShape(sp.shape, this.me.x, this.me.y)) return;
        const dmg = Math.round(h.pct * 10 * (0.9 + Math.random() * 0.2));
        this.me.hp = Math.max(0, this.me.hp - h.pct);
        const hit: BossSkillHitMsg = { t: "boss_skill_hit", boss: BOSS_ID, skill: id, id: ME, dmg, hp: this.me.hp, shape: i, at: h.at };
        onBossHit(this, hit, this.ctx);
        if (this.me.hp <= 0) { this.floatText(this.me.x, this.me.y - 90, "ล้ม! ฟื้นอัตโนมัติ", "#ffd27a", 1600); window.setTimeout(() => { this.me.hp = 100; }, 1400); }
      }, Math.max(0, h.at - lateMs)));
    }));
    if (id === "shift") this.timers.push(window.setTimeout(() => { const n = ELEMENTS[(ELEMENTS.indexOf(this.element) + 1) % ELEMENTS.length]; this.element = n; onElementMsg(this, n); }, plan.durMs));
    this.cutDone = false;
  }
  cutDone = false;

  /** กดโจมตีแกนอก: เกจเพิ่ม (ครบ = ตัดชาร์จ) */
  hitCore(amount: number) {
    if (!this.novaOn || this.cutDone) return;
    this.gauge = Math.min(this.cutNeed, this.gauge + amount);
    onBossCut(this, { t: "boss_cut", boss: BOSS_ID, gauge: this.gauge, need: this.cutNeed }, this.ctx);
    if (this.gauge >= this.cutNeed) {
      this.cutDone = true;
      const msg: BossSkillCancelMsg = { t: "boss_skill_cancel", boss: BOSS_ID, skill: "nova", reason: "cut", stunMs: 1600 };
      onBossCancel(this, msg, this.ctx);
    }
  }
  reset() { this.timers.forEach(clearTimeout); this.timers = []; resetBossFx(this); onBossCancel(this, { t: "boss_skill_cancel", boss: BOSS_ID, skill: "", reason: "reset", stunMs: 0 }, this.ctx); this.boss.setForm(this.boss.form); this.me.hp = 100; }
  changeForm(i: number) {
    this.timers.forEach(clearTimeout); this.timers = [];
    onBossForm(this, { t: "boss_form", boss: BOSS_ID, form: i, hp: 1_000_000, maxHp: 1_000_000, at: performance.now(), transformMs: BOSS_CFG.transformMs }, this.ctx);
  }
}
function onElementMsg(s: Prev, e: BossElement) { onBossElement(s, { t: "boss_element", boss: BOSS_ID, element: e, at: performance.now() }, s.ctx); }

function buildUi(s: Prev) {
  const ctl = document.getElementById("ctl")!;
  const mk = (txt: string, fn: (b: HTMLButtonElement) => void, pressed?: boolean, cls = "") => { const b = document.createElement("button"); b.type = "button"; b.textContent = txt; if (cls) b.className = cls; if (pressed !== undefined) b.setAttribute("aria-pressed", String(pressed)); b.onclick = () => fn(b); return b; };
  const row = (label: string, ...els: HTMLElement[]) => { const r = document.createElement("div"); r.className = "row"; const b = document.createElement("b"); b.className = "lb"; b.textContent = label; r.append(b, ...els); ctl.append(r); return r; };
  const toggle = (b: HTMLButtonElement) => { const v = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(v)); return v; };

  row("ร่าง", ...[0, 1, 2].map((i) => mk(`ร่าง ${i + 1}`, () => s.changeForm(i))), mk("ท่ายืน", () => s.boss.setForm(s.boss.form)), mk("โดนตี", () => s.boss.hit()), mk("ตาย", () => s.boss.die()));
  BOSS_CFG.forms.forEach((f, i) => row(`ร่าง ${i + 1}`, ...f.skills.map((id) => mk(BOSS_SKILL[id].th, () => s.cast(id), undefined, "use"))));
  const sel = document.createElement("select");
  ELEMENTS.forEach((e) => sel.append(Object.assign(document.createElement("option"), { value: e, textContent: e })));
  sel.onchange = () => { s.element = sel.value as BossElement; onElementMsg(s, s.element); };
  row("ตั้งค่า",
    mk("เล่นวนอัตโนมัติ", (b) => { s.auto = toggle(b); }, false),
    mk("สโลว์ 0.3×", (b) => { bossFxOf(s).timeScale = toggle(b) ? 0.3 : 1; }, false),
    mk("แสดงเขตเตือน", (b) => { bossFxOf(s).showTele = toggle(b); }, true),
    mk("คุณภาพต่ำ", (b) => { setBossFxLow(toggle(b)); }, bossFxLow()),
    sel,
    mk("ตีแกนอก +25% (ตัดชาร์จ)", () => s.hitCore(s.cutNeed / 4)),
    mk("ล้างเอฟเฟกต์ (reset)", () => s.reset()),
  );
  // ให้ CDP/ผู้ใช้สั่งจาก console: __bfx.cast("quake")
  (window as unknown as { __bfx: unknown }).__bfx = {
    cast: (id: string, late = 0) => s.cast(id, late), form: (i: number) => s.changeForm(i), hitCore: (n: number) => s.hitCore(n), reset: () => s.reset(),
    movePlayer: (x: number, y: number) => { s.me.tx = x; s.me.ty = y; s.me.x = x; s.me.y = y; },
    stats: () => { const e = bossFxOf(s); return { parts: e.parts.length, fxs: e.fxs.length, fps: s.game.loop.actualFps, hp: s.me.hp, form: s.boss.form }; },
    scene: s,
  };
}

new Phaser.Game({ type: Phaser.AUTO, parent: "game", width: window.innerWidth, height: window.innerHeight, pixelArt: true, backgroundColor: "#0c0e11", scene: [Prev], scale: { mode: Phaser.Scale.RESIZE } });
