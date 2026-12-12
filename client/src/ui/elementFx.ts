// ธาตุช่วง S2 ฝั่งหน้าจอ (รอบ 1): ออร่าเหนือหัวมอน · ป้ายชื่อคอมโบ · สถานะบนมอน (แช่แข็ง/ไหม้/ลาวา) แบบทินต์ + ป้ายเวลา
// รับข้อความ aura/combo/status/shield จาก server ตามชื่อ field ใน shared/protocol.ts (ไม่เปลี่ยนโปรโตคอล) · หน้าจอ "แสดงผล" อย่างเดียว ไม่คำนวณดาเมจ/คอมโบ/เวลาเอง
// เวลา: server ส่ง "เหลืออีกกี่ ms ณ ตอนส่ง" → เก็บเวลาหมดอายุ = เวลาที่รับ + remainMs แล้วนับถอยหลังจากค่านั้น (ไม่ใช้นาฬิกา server/epoch)
// ทุกชิ้นอยู่ใน container เดียวต่อมอน วางที่เท้ามอนแล้วย่อ 1/zoom ทุกเฟรม → ขนาดบนจอคงที่ทุกซูม · ใช้ลูกแก้วธาตุจาก element_icons เท่านั้น ไม่มีภาพที่วาดใหม่
import Phaser from "phaser";
import { crisp } from "./textCrisp";
import { AURA_MS, FREEZE_MAGIC_BONUS, LAVA_ATK_DEBUFF } from "../../../shared/elementConfig";
import { spawnElementDamage, type DmgStyle } from "./damageNumbers";
import { loadStatusIcons, statusIconReady } from "./statusIcons";
import { FX, VFX, asVfxElement, comboName, gemTextureKey, pickGemSize, type VfxElement } from "./elementVfxTheme";

export interface FxView { id: string; kind: string; c: Phaser.GameObjects.Container; lift: number; topY: number; body: Phaser.GameObjects.Sprite; }
export interface FxHost {
  scene: Phaser.Scene;
  view(id: string): FxView | undefined;
  me(): string;
  font: string;
}
type AuraMsg = { t: "aura"; id: string; auras: { element: unknown; remainMs: number; refreshed?: boolean }[] };
type ComboMsg = { t: "combo"; id: string; kind: string; a: unknown; b: unknown; mul?: number; magicBonus?: number; by: string };
type StatusMsg = { t: "status"; id: string; kind: "frozen" | "burn" | "lava"; remainMs: number };
type StatusKind = StatusMsg["kind"];

interface AuraRec { el: VfxElement; until: number; box: Phaser.GameObjects.Container; ring: Phaser.GameObjects.Graphics; gem: Phaser.GameObjects.Image; frac: number; born: number }
interface Chip { kind: StatusKind; box: Phaser.GameObjects.Container; bg: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text; icon: Phaser.GameObjects.Image | null; shown: string }
interface Rec {
  id: string; root: Phaser.GameObjects.Container; auraBox: Phaser.GameObjects.Container; chipBox: Phaser.GameObjects.Container;
  auras: AuraRec[]; more: Phaser.GameObjects.Container | null; moreN: number; dirty: boolean;
  until: Partial<Record<StatusKind, number>>; chips: Chip[]; banner: Phaser.GameObjects.Container | null; tinted: "" | "frozen" | "burn"; cm: Phaser.FX.ColorMatrix | null;
}

/** เมทริกซ์ผสมสี: เอาความสว่างของภาพเดิม × สีที่ต้องการ ผสม k ส่วน (ตัวมอนอมฟ้า/ส้ม ยังเห็นลายพิกเซลเดิม ไม่มืดเหมือนทินต์คูณ) */
const tintMatrix = (color: number, k: number, gain = 1.45, lift = 0.32): number[] => {
  const c = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  const t = c.map((v) => (v / 255) * gain * k), off = c.map((v) => v * k * lift);   // off = ยกสีขึ้นให้ออกไปทางสีน้ำแข็ง/ไฟ ไม่ทึบมืด (ค่า 0–255)
  return [(1 - k) + t[0] * 0.3, t[0] * 0.59, t[0] * 0.11, 0, off[0],   t[1] * 0.3, (1 - k) + t[1] * 0.59, t[1] * 0.11, 0, off[1],   t[2] * 0.3, t[2] * 0.59, (1 - k) + t[2] * 0.11, 0, off[2],   0, 0, 0, 1, 0];
};
const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** มอนที่ย้อมสีด้วย ColorMatrix (shader ต่อตัว) พร้อมกันได้ไม่เกินนี้ · เกิน = ทินต์ธรรมดา (คนเยอะตีธาตุพร้อมกัน FPS ไม่ตก · 2026-11-01) */
const CM_MAX = 6;

export class ElementFx {
  private cmLive = 0;
  private recs = new Map<string, Rec>();
  private combos = new Map<string, { mul?: number; magicBonus?: number; t: number }>();
  constructor(private h: FxHost) { loadStatusIcons(h.scene); }

  // ---------- รับข้อความ ----------
  aura(m: AuraMsg) {
    const r = this.rec(m.id), now = performance.now();
    const list = (Array.isArray(m.auras) ? m.auras : []).map((a) => ({ el: asVfxElement(a.element), remainMs: Number(a.remainMs), refreshed: !!a.refreshed })).filter((a) => a.el && a.remainMs > 0);
    const keep = new Set<VfxElement>();
    for (const a of list) {
      keep.add(a.el!);
      let ar = r.auras.find((x) => x.el === a.el);
      if (ar) { ar.until = now + a.remainMs; if (a.refreshed) this.ping(ar); }
      else { ar = this.makeAura(a.el!, now + a.remainMs, now); r.auras.push(ar); r.auraBox.add(ar.box); r.dirty = true; }
    }
    for (const x of [...r.auras]) if (!keep.has(x.el)) { x.box.destroy(); r.auras.splice(r.auras.indexOf(x), 1); r.dirty = true; }
    // เรียงตามลำดับที่ server ส่ง (เก่า → ใหม่)
    r.auras.sort((p, q) => list.findIndex((a) => a.el === p.el) - list.findIndex((a) => a.el === q.el));
    r.dirty = true;
  }

  combo(m: ComboMsg) {
    this.combos.set(m.id, { mul: typeof m.mul === "number" ? m.mul : undefined, magicBonus: typeof m.magicBonus === "number" ? m.magicBonus : undefined, t: performance.now() });
    if (m.by !== this.h.me()) return;   // ป้ายชื่อคอมโบแสดงเฉพาะของเรา (ผู้เล่นอื่นเห็นแค่เลข 60% ไม่มีป้าย)
    const name = comboName(m.kind), a = asVfxElement(m.a), b = asVfxElement(m.b);
    if (!name || !a || !b) return;
    if (!this.h.view(m.id)) return;
    this.showBanner(this.rec(m.id), name, a, b, this.lineFor(m));
  }

  status(m: StatusMsg) {
    if (m.kind !== "frozen" && m.kind !== "burn" && m.kind !== "lava") return;
    const r = this.rec(m.id), now = performance.now();
    if (m.remainMs > 0) r.until[m.kind] = now + m.remainMs; else delete r.until[m.kind];
  }

  /** โล่ผลึกศิลาของผู้เล่น (ช่วง S3): รับข้อความไว้ไม่ให้ล้ม ยังไม่แสดงผล (ยังไม่มีปาร์ตี้) */
  shield(_m: { t: "shield"; id: string; remain: number; remainMs: number }) { /* รอบ 2 */ }

  /** เลขดาเมจสไตล์ธาตุ: ลูกที่จุดคอมโบ (comboPoint) = 34px + ตัวคูณ/ป้ายจากข้อความ combo ที่ตามมาใน tick เดียวกัน (รอ 60ms) · ที่เหลือใช้แบบปกติ */
  number(v: FxView, dmg: number, style: DmgStyle, comboPoint?: boolean) {
    const s = this.h.scene;
    if (!comboPoint) { spawnElementDamage(s, v, dmg, style); return; }
    s.time.delayedCall(60, () => {
      if (!v.body.active) return;
      const c = this.takeCombo(v.id);
      spawnElementDamage(s, v, dmg, { ...style, big: true, mulText: c?.mul ? `×${c.mul}` : undefined, tag: c?.magicBonus ? `+${Math.round(c.magicBonus * 100)}% เวท` : undefined });
    });
  }

  /** เลขลูกที่จุดคอมโบต้องใช้ตัวคูณจากข้อความ combo (มาถึงต่อจาก hit ใน tick เดียวกัน) · ใช้ได้ครั้งเดียวภายใน 1.5 วินาที */
  takeCombo(id: string) {
    const c = this.combos.get(id);
    this.combos.delete(id);
    return c && performance.now() - c.t < 1500 ? c : null;
  }

  drop(id: string) { const r = this.recs.get(id); if (r) this.destroy(r); this.combos.delete(id); }
  /** จำนวนลูกออร่าธาตุที่แสดงเหนือหัวตัวนี้ (ui/statusFx.ts วางวงดีบัฟแถวถัดขึ้นไปไม่ให้ทับ) */
  auraShown(id: string): number { const r = this.recs.get(id); return r ? Math.min(r.auras.length, FX.aura.maxShown) + (r.more ? 1 : 0) : 0; }

  // ---------- ทุกเฟรม ----------
  update(now = performance.now()) {
    const cam = this.h.scene.cameras.main, zoom = cam.zoom || 1, wv = cam.worldView, M = 120;
    for (const r of [...this.recs.values()]) {
      const v = this.h.view(r.id);
      if (!v || !v.body.active) { this.destroy(r); continue; }
      if (v.c.x < wv.x - M || v.c.x > wv.right + M || v.c.y < wv.y - M || v.c.y > wv.bottom + M) {   // นอกจอ: ซ่อน ไม่วาดวง (เดิมวาดวงทุกตัวทั้งแมพทุกเฟรม · ตรวจ FPS ตก 2026-11-15) · ยังนับเวลาหมด
        r.root.setVisible(false);
        for (const a of [...r.auras]) if (a.until <= now) { a.box.destroy(); r.auras.splice(r.auras.indexOf(a), 1); r.dirty = true; }
        for (const k of Object.keys(r.until) as StatusKind[]) if ((r.until[k] ?? 0) <= now) delete r.until[k];
        if (!r.auras.length && !r.chips.length && !r.banner && !Object.keys(r.until).length) this.destroy(r);
        continue;
      }
      r.root.setVisible(true).setPosition(v.c.x, v.c.y - v.lift).setScale(1 / zoom).setDepth(FX.depth);
      const head = v.topY * zoom;
      r.auraBox.y = head - FX.aura.rowAboveHead;
      // ออร่าหมดเวลา (ตามเวลาที่ server ให้) หรือรายการเปลี่ยน → จัดแถวใหม่
      for (const a of [...r.auras]) if (a.until <= now) { a.box.destroy(); r.auras.splice(r.auras.indexOf(a), 1); r.dirty = true; }
      if (r.dirty) this.layoutAuras(r);
      for (const a of r.auras) this.drawRing(a, Math.max(0, Math.min(1, (a.until - now) / AURA_MS)));
      for (const k of Object.keys(r.until) as StatusKind[]) if ((r.until[k] ?? 0) <= now) delete r.until[k];
      this.updateStatus(r, v, now, zoom);
      if (r.banner) r.banner.y = r.banner.getData("y0") + (r.banner.getData("dy") ?? 0) + head;
      if (!r.auras.length && !r.chips.length && !r.banner && !Object.keys(r.until).length) this.destroy(r);
    }
  }

  // ---------- ภายใน ----------
  private rec(id: string): Rec {
    let r = this.recs.get(id);
    if (r) return r;
    const root = this.h.scene.add.container(0, 0).setDepth(FX.depth).setVisible(false);
    const auraBox = this.h.scene.add.container(0, 0), chipBox = this.h.scene.add.container(0, 0);
    root.add([auraBox, chipBox]);
    r = { id, root, auraBox, chipBox, auras: [], more: null, moreN: 0, dirty: false, until: {}, chips: [], banner: null, tinted: "", cm: null };
    this.recs.set(id, r);
    return r;
  }

  private destroy(r: Rec) {
    const v = this.h.view(r.id);
    if (r.cm) this.cmLive--;
    if (v?.body.active) { if (r.cm) v.body.preFX?.remove(r.cm as unknown as Phaser.FX.Controller); else if (r.tinted) v.body.clearTint(); if (r.tinted === "frozen") v.body.anims?.resume(); }
    this.h.scene.tweens.killTweensOf(r.root.list);
    r.root.destroy();
    this.recs.delete(r.id);
  }

  private gemKey(el: VfxElement, px: number) {
    return gemTextureKey(el, pickGemSize(px * (window.devicePixelRatio || 1)));   // container ย่อ 1/zoom → ขนาดบนจอ = px พอดี
  }

  private makeAura(el: VfxElement, until: number, now: number): AuraRec {
    const s = this.h.scene, A = FX.aura;
    const ring = s.add.graphics(), gem = s.add.image(0, 0, this.gemKey(el, A.gem)).setDisplaySize(A.gem, A.gem);
    const box = s.add.container(0, 0, [ring, gem]);
    const a: AuraRec = { el, until, box, ring, gem, frac: -1, born: now };
    if (!calm()) { box.setScale(0.3).setAlpha(0); s.tweens.add({ targets: box, scale: 1, alpha: 1, duration: A.popMs, ease: "Back.easeOut" }); }
    return a;
  }

  private ping(a: AuraRec) {
    if (calm()) return;
    const s = this.h.scene;
    s.tweens.killTweensOf(a.box);
    a.box.setAlpha(1);
    s.tweens.add({ targets: a.box, scale: FX.aura.pingScale, duration: FX.aura.pingMs / 2, yoyo: true, ease: "Sine.easeOut" });
  }

  private drawRing(a: AuraRec, frac: number) {
    if (Math.abs(frac - a.frac) < 0.004) return;
    a.frac = frac;
    const A = FX.aura, R = A.ring / 2, g = a.ring.clear();
    g.fillStyle(A.bg, A.bgAlpha).fillCircle(0, 0, R);
    if (frac > 0) {
      g.lineStyle(A.lineW, Phaser.Display.Color.HexStringToColor(VFX.numColor[a.el]).color, 1);
      g.beginPath().arc(0, 0, R - A.lineW / 2 - 0.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac, false).strokePath();
    }
    g.lineStyle(1.5, A.outline, 1).strokeCircle(0, 0, R + 0.75);
  }

  /** แสดงสูงสุด 3 ลูก (ล่าสุด) ที่เหลือเป็น "+n" ทางซ้าย */
  private layoutAuras(r: Rec) {
    r.dirty = false;
    const A = FX.aura, s = this.h.scene;
    const show = r.auras.slice(-A.maxShown), more = r.auras.length - show.length;
    for (const a of r.auras) a.box.setVisible(show.includes(a));
    if (r.more && r.moreN !== more) { r.more.destroy(); r.more = null; }
    if (more > 0 && !r.more) {
      const bg = s.add.graphics().fillStyle(A.bg, A.bgAlpha + 0.05).fillCircle(0, 0, A.ring / 2).lineStyle(1.5, A.outline, 1).strokeCircle(0, 0, A.ring / 2 + 0.75);
      const t = crisp(s.add.text(0, 0, `+${more}`, { fontFamily: this.h.font, fontStyle: "600", fontSize: `${A.moreFont}px`, color: A.moreColor, stroke: "#12070a", strokeThickness: 2 }).setOrigin(0.5), s);
      r.more = s.add.container(0, 0, [bg, t]); r.moreN = more; r.auraBox.add(r.more);
    }
    const items: Phaser.GameObjects.Container[] = [...(r.more ? [r.more] : []), ...show.map((a) => a.box)];
    const step = A.ring + A.gap, x0 = -((items.length - 1) * step) / 2;
    items.forEach((b, i) => b.x = x0 + i * step);
  }

  private lineFor(m: ComboMsg): string {
    switch (m.kind) {
      case "vaporize": case "eclipse": return m.mul ? `ดาเมจ ×${m.mul}${m.kind === "eclipse" ? " + ระเบิดรอบเป้า" : ""}` : "";
      case "freeze": return `ขยับไม่ได้ · รับเวท +${Math.round((m.magicBonus ?? FREEZE_MAGIC_BONUS) * 100)}%`;
      case "wildfire": return "ไฟลามรอบตัวมอน";
      case "lava": return `ไหม้ · ATK/MATK −${Math.round(LAVA_ATK_DEBUFF * 100)}%`;
      case "crystallize": return "โล่ดูดซับดาเมจ";
      default: return "";
    }
  }

  private showBanner(r: Rec, name: string, a: VfxElement, b: VfxElement, line: string) {
    const s = this.h.scene, B = FX.banner;
    if (r.banner) { s.tweens.killTweensOf(r.banner); r.banner.destroy(); r.banner = null; }
    const t = crisp(s.add.text(0, 0, name, { fontFamily: this.h.font, fontStyle: "700", fontSize: `${B.nameFont}px`, color: B.nameColor, stroke: "#2a0a0a", strokeThickness: 2 }).setOrigin(0.5), s);
    const w = B.padX + B.gemSize + B.gemGap + t.width + B.gemGap + B.gemSize + B.padX - 2, h = B.gemSize + B.padY * 2;
    const g = s.add.graphics();
    g.fillStyle(B.edge, 1).fillRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, (h + 8) / 2);
    g.fillStyle(B.gold, 1).fillRoundedRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, (h + 4) / 2);
    g.fillGradientStyle(B.top, B.top, B.bottom, B.bottom, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    const ga = s.add.image(-w / 2 + B.padX - 4 + B.gemSize / 2, 0, this.gemKey(a, B.gemSize)).setDisplaySize(B.gemSize, B.gemSize);
    const gb = s.add.image(w / 2 - B.padX + 4 - B.gemSize / 2, 0, this.gemKey(b, B.gemSize)).setDisplaySize(B.gemSize, B.gemSize);
    const parts: Phaser.GameObjects.GameObject[] = [g, ga, gb, t];
    if (line) parts.push(crisp(s.add.text(0, h / 2 + 12, line, { fontFamily: this.h.font, fontStyle: "600", fontSize: `${B.lineFont}px`, color: "#ffffff", stroke: "#12070a", strokeThickness: 3 }).setOrigin(0.5), s));
    const box = s.add.container(0, 0, parts).setData("y0", -B.aboveHead).setData("dy", 0);
    r.root.add(box); r.banner = box;
    const done = () => { if (r.banner === box) r.banner = null; box.destroy(); };
    if (calm()) { s.time.delayedCall(B.holdMs + B.inMs, () => { s.tweens.add({ targets: box, alpha: 0, duration: 150, onComplete: done }); }); return; }
    box.setScale(B.popFrom).setAlpha(0);
    s.tweens.chain({
      targets: box,
      tweens: [
        { scale: B.popTo, alpha: 1, duration: B.inMs * 0.6, ease: "Quad.easeOut" },
        { scale: 1, duration: B.inMs * 0.4, ease: "Quad.easeOut" },
        { scale: 1, duration: B.holdMs },
        { alpha: 0, duration: B.outMs, ease: "Sine.easeIn" },
      ],
      onComplete: done,
    });
    // dy เป็นค่าใน data ของ container (tween ตรง ๆ ไม่ได้) → อัปเดตผ่าน onUpdate
    s.tweens.addCounter({ from: 0, to: 1, duration: B.inMs + B.holdMs + B.outMs, onUpdate: (tw) => { if (r.banner === box) { const p = tw.getValue() ?? 0, t0 = (B.inMs + B.holdMs) / (B.inMs + B.holdMs + B.outMs); box.setData("dy", p > t0 ? -B.floatPx * ((p - t0) / (1 - t0)) : 0); } } });
  }

  private updateStatus(r: Rec, v: FxView, now: number, zoom: number) {
    const S = FX.status;
    // ตัวมอนอมฟ้า/อมส้ม: ColorMatrix ผสมสี (WebGL) ให้ "อม" จริง ไม่ใช่คูณสีจนมืด · ไม่มี preFX (Canvas) = ทินต์ธรรมดา · หยุดอนิเมชันตอนแช่แข็ง
    const want: "" | "frozen" | "burn" = r.until.frozen ? "frozen" : r.until.burn ? "burn" : "";
    if (r.tinted !== want) {
      if (r.cm) { v.body.preFX?.remove(r.cm as unknown as Phaser.FX.Controller); r.cm = null; this.cmLive--; }
      else if (r.tinted) v.body.clearTint();
      if (r.tinted === "frozen" && want !== "frozen") v.body.anims?.resume();
      if (want) {
        const col = want === "frozen" ? S.frozenTint : S.burnTint;
        if (v.body.preFX && this.cmLive < CM_MAX) { this.cmLive++; r.cm = v.body.preFX.addColorMatrix(); r.cm.set(want === "frozen" ? tintMatrix(col, 0.8, 1.5, 0.6) : tintMatrix(col, 0.55)); }
      }
      r.tinted = want;
    }
    if (want) {
      if (!r.cm && !v.body.isTinted) v.body.setTint(want === "frozen" ? S.frozenTint : S.burnTint);
      if (want === "frozen" && v.body.anims?.isPlaying) v.body.anims.pause();
    }
    // ป้ายเวลาใต้ชื่อ
    const kinds = (["frozen", "burn", "lava"] as StatusKind[]).filter((k) => r.until[k]);
    for (const c of [...r.chips]) if (!kinds.includes(c.kind)) { c.box.destroy(); r.chips.splice(r.chips.indexOf(c), 1); }
    for (const k of kinds) if (!r.chips.some((c) => c.kind === k)) r.chips.push(this.makeChip(r, k));
    const order = ["frozen", "burn", "lava"];
    r.chips.sort((p, q) => order.indexOf(p.kind) - order.indexOf(q.kind));
    let x = 0;
    const widths = r.chips.map((c) => {
      const rem = (r.until[c.kind] ?? now) - now;
      // ไอคอนดีบัฟ (แทนชื่อ) + เวลา · ยังโหลดไม่เสร็จ = ชื่อแบบเดิม
      const ik = statusIconReady(this.h.scene, c.kind), IC = S.chipH - 2;
      if (ik && !c.icon) { c.icon = this.h.scene.add.image(0, 0, ik).setDisplaySize(IC, IC); c.box.add(c.icon); c.shown = ""; }
      const sec = Math.ceil(rem / 1000), lava = `−${Math.round(LAVA_ATK_DEBUFF * 100)}%`;
      const txt = c.icon ? (c.kind === "frozen" ? (rem / 1000).toFixed(1) : c.kind === "burn" ? `${sec} วิ` : `${lava} ${sec} วิ`)
        : c.kind === "frozen" ? `แช่แข็ง ${(rem / 1000).toFixed(1)}` : c.kind === "burn" ? `ไหม้ ${sec} วิ` : `ATK/MATK ${lava} ${sec} วิ`;
      if (txt !== c.shown) { c.shown = txt; c.text.setText(txt); const ic = c.icon ? IC + 2 : 0, w = c.text.width + S.chipPadX * 2 + ic; c.text.setX(ic / 2); c.icon?.setPosition(-w / 2 + 1 + IC / 2, 0); c.bg.clear().fillStyle(S.chipOutline, 1).fillRoundedRect(-w / 2 - 1.5, -S.chipH / 2 - 1.5, w + 3, S.chipH + 3, S.chipH / 2 + 1.5).fillStyle(S.chipColor[c.kind], 1).fillRoundedRect(-w / 2, -S.chipH / 2, w, S.chipH, S.chipH / 2); c.box.setData("w", w); }
      return c.box.getData("w") as number;
    });
    const total = widths.reduce((a, b) => a + b, 0) + S.chipGap * Math.max(0, widths.length - 1);
    x = -total / 2;
    r.chips.forEach((c, i) => { c.box.x = x + widths[i] / 2; x += widths[i] + S.chipGap; });
    r.chipBox.y = (7 + 18) * zoom + S.belowName;   // ใต้ป้ายชื่อมอน (ป้ายชื่ออยู่ y=7 สูง ~16 ที่ฟอนต์ 12px)
  }

  private makeChip(r: Rec, kind: StatusKind): Chip {
    const s = this.h.scene, S = FX.status;
    const bg = s.add.graphics();
    const text = crisp(s.add.text(0, 0, "", { fontFamily: this.h.font, fontStyle: "600", fontSize: `${S.chipFont}px`, color: "#ffffff" }).setOrigin(0.5), s);
    const box = s.add.container(0, 0, [bg, text]);
    r.chipBox.add(box);
    return { kind, box, bg, text, icon: null, shown: "" };
  }

  /** จำนวนที่ยังมีชีวิตอยู่ (หน้าทดสอบ/วัดต้นทุน) */
  stats() {
    let objs = 0;
    for (const r of this.recs.values()) objs += r.root.list.length + r.auraBox.list.length + r.chipBox.list.length;
    return { mobs: this.recs.size, objects: objs, auras: [...this.recs.values()].reduce((a, r) => a + r.auras.length, 0) };
  }
}
