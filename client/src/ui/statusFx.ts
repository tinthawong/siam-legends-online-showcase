// แสดงสถานะบัฟ/ดีบัฟบนตัวละคร/มอน + กล่องนับถอยหลังของตัวเอง + ป้ายชื่อสกิลที่ใช้ + วงที่พื้น (ขั้น B2) — "แสดงผล" อย่างเดียว ไม่คำนวณผล/เวลาเอง (server ตัดสิน)
// รับข้อความ fx / cast ตาม shared/protocol.ts (+ fx ใน EntityState ตอน welcome/spawn) · ไม่สร้างภาพใหม่: วาดด้วย Graphics/Text ในโค้ด
// โหลดด้วย dynamic import หลัง ?status=1 เท่านั้น (ดู main.ts) — main chunk ไม่มีไฟล์นี้ (มีเทสต์ bundle)
import Phaser from "phaser";
import { TILE } from "../../../shared/constants";
import type { ServerMsg } from "../../../shared/protocol";
import { crisp } from "./textCrisp";
import { StatusBook, labelOf, type Chip } from "./statusUiModel";
import { createStatusHud, type StatusHud } from "./statusHud";
import { cleanPerks } from "../../../shared/perkModel";
export { setBuffIconResolver } from "./statusHud";
import { loadStatusIcons, statusIconReady } from "./statusIcons";
import { FX as EFX } from "./elementVfxTheme";

export interface StatusView { id: string; kind: string; c: Phaser.GameObjects.Container; lift: number; topY: number; body: Phaser.GameObjects.Sprite }
export interface StatusHost {
  scene: Phaser.Scene;
  view(id: string): StatusView | undefined;
  me(): string;
  font: string;
  floatText(x: number, y: number, text: string, color: string, ms: number): void;
  /** ลูกออร่าธาตุเหนือหัว (มี = วงดีบัฟขึ้นแถวถัดไปด้านบน) */
  auraShown?(id: string): number;
}
export interface StatusFxApi { onMsg(m: ServerMsg): void; update(): void; destroy(): void; book: StatusBook; hud: StatusHud }

const ROW_H = 28;                       // ระยะห่างแถวชิป (ชิปสูง ROW_H−2 · ใส่ไอคอนดีบัฟ 24 px ได้) · ขยายจาก 20 (ผู้ใช้แจ้ง 2026-10-29 "ดีบัฟไม่เห็นขึ้นเลยรูป")
const MAX_CHIPS = 3;                    // ชิปเหนือหัวสูงสุดต่อตัว (เกินแสดง +N)
const COLOR = { buff: 0x6fd88a, debuff: 0xff8a7a, ink: 0x1e0e06, text: "#fff4d8", zone: 0xb8e6ff };
/** มอน: ดีบัฟแบบเดียวกับออร่าธาตุ (ผู้ใช้สั่ง 2026-10-29 "ให้ขึ้นดีบัฟเหมือนธาตุ") — ไอคอนกลมในวง + วงแหวนสีนับถอยหลัง เหนือหัว · สีวงต่อชนิด */
const RING_COL: Record<string, number> = { poison: 0x5fe35a, slow: 0x4fb8ff, stun: 0xffd34a, armor_break: 0xff7a3a };
const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Row { id: string; root: Phaser.GameObjects.Container; stars: Phaser.GameObjects.Graphics; chips: Map<string, { box: Phaser.GameObjects.Container; bg: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text; icon: Phaser.GameObjects.Image | null; shown: string }>; more: Phaser.GameObjects.Text | null }

export function mountStatusFx(h: StatusHost): StatusFxApi {
  const book = new StatusBook(), hud = createStatusHud(), rows = new Map<string, Row>(), zones = new Set<Phaser.GameObjects.GameObject>();
  const t = () => performance.now();
  loadStatusIcons(h.scene);
  const IC = 24;   // ไอคอนดีบัฟในป้าย (px บนจอ · เดิม 16 เล็กจนมองไม่เห็น)

  const rowOf = (id: string): Row => {
    let r = rows.get(id);
    if (r) return r;
    const root = h.scene.add.container(0, 0).setDepth(100000).setVisible(false);
    const stars = h.scene.add.graphics();
    root.add(stars);
    r = { id, root, stars, chips: new Map(), more: null };
    rows.set(id, r);
    return r;
  };
  const destroyRow = (r: Row) => { r.root.destroy(); rows.delete(r.id); };

  /** มอน: วงดีบัฟเหมือนออร่าธาตุ (ElementFx.makeAura/drawRing) · แถวเดียวกับออร่า ถ้ามีออร่าอยู่ = ขึ้นแถวถัดไปด้านบน */
  const layoutRings = (r: Row, v: StatusView, chips: Chip[], now: number, zoom: number) => {
    const A = EFX.aura, R = A.ring / 2, shown = chips.filter((c) => c.debuff).slice(-A.maxShown);
    for (const [k, c] of [...r.chips]) if (!shown.some((x) => x.k === k)) { c.box.destroy(); r.chips.delete(k); }
    for (const c of shown) {
      let rec = r.chips.get(c.k);
      if (!rec) {
        const bg = h.scene.add.graphics();
        const text = crisp(h.scene.add.text(0, 0, "", { fontFamily: h.font, fontStyle: "600", fontSize: "12px", color: COLOR.text, stroke: "#12070a", strokeThickness: 3 }).setOrigin(0.5), h.scene);
        const box = h.scene.add.container(0, 0, [bg]);
        r.root.add(box);
        rec = { box, bg, text, icon: null, shown: "" };
        r.chips.set(c.k, rec);
        if (!calm()) { box.setScale(0.3).setAlpha(0); h.scene.tweens.add({ targets: box, scale: 1, alpha: 1, duration: A.popMs, ease: "Back.easeOut" }); }
      }
      const ik = statusIconReady(h.scene, c.k);
      if (ik && !rec.icon) { rec.icon = h.scene.add.image(0, 0, ik).setDisplaySize(A.gem, A.gem); rec.box.add(rec.icon); }
      if (!rec.icon && !rec.text.parentContainer) { rec.box.add(rec.text); rec.text.setText(c.label.slice(0, 2)); }   // ไอคอนยังโหลดไม่เสร็จ = อักษรย่อ
      const fr = Math.round(Math.max(0, Math.min(1, c.frac)) * 200) / 200, key = `${fr}`;
      if (key !== rec.shown) {
        rec.shown = key;
        const g = rec.bg.clear();
        g.fillStyle(A.bg, A.bgAlpha).fillCircle(0, 0, R);
        if (fr > 0) g.lineStyle(A.lineW, RING_COL[c.k] ?? COLOR.debuff, 1).beginPath().arc(0, 0, R - A.lineW / 2 - 0.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fr, false).strokePath();
        g.lineStyle(1.5, A.outline, 1).strokeCircle(0, 0, R + 0.75);
      }
    }
    const step = A.ring + A.gap, x0 = -((shown.length - 1) * step) / 2;
    const auras = h.auraShown?.(v.id) ?? 0, rowY = v.topY * zoom - A.rowAboveHead - (auras > 0 ? A.ring + A.gap : 0);
    r.root.setVisible(shown.length > 0).setPosition(v.c.x, v.c.y - v.lift).setScale(1 / zoom);
    shown.forEach((c, i) => r.chips.get(c.k)!.box.setPosition(x0 + i * step, rowY));
    if (r.more) { r.more.destroy(); r.more = null; }
    r.stars.clear();
    if (chips.some((c) => c.k === "stun") && !calm()) {   // มึน: ดาวเล็ก ๆ วนเหนือหัว (เหมือนเดิม)
      r.stars.fillStyle(0xffe27a, 1);
      for (let i = 0; i < 3; i++) { const a = now / 380 + (i * Math.PI * 2) / 3; r.stars.fillCircle(Math.cos(a) * 12, v.topY * zoom + Math.sin(a) * 4, 2.2); }
    }
  };

  /** ชิปเหนือหัว: ตำแหน่งตามตัว คงขนาดบนจอทุกซูม (ย่อ 1/zoom) */
  const layoutRow = (r: Row, v: StatusView, chips: Chip[], now: number, zoom: number) => {
    if (v.kind === "mob") { layoutRings(r, v, chips, now, zoom); return; }
    const shown = chips.slice(0, MAX_CHIPS);
    for (const [k, c] of [...r.chips]) if (!shown.some((x) => x.k === k)) { c.box.destroy(); r.chips.delete(k); }
    for (const c of shown) {
      let rec = r.chips.get(c.k);
      if (!rec) {
        const bg = h.scene.add.graphics();
        const text = crisp(h.scene.add.text(0, 0, "", { fontFamily: h.font, fontStyle: "600", fontSize: "12px", color: COLOR.text }).setOrigin(0.5), h.scene);
        const box = h.scene.add.container(0, 0, [bg, text]);
        r.root.add(box);
        rec = { box, bg, text, icon: null, shown: "" };
        r.chips.set(c.k, rec);
      }
      // มีไอคอน (ดีบัฟ 4 แบบ): ไอคอน + ×ชั้น + วินาที (ไม่มีชื่อ) · ไม่มี/ยังโหลดไม่เสร็จ = ชื่อ + วินาทีแบบเดิม
      const ik = statusIconReady(h.scene, c.k);
      if (ik && !rec.icon) { rec.icon = h.scene.add.image(0, 0, ik).setDisplaySize(IC, IC); rec.box.add(rec.icon); rec.shown = ""; }
      const label = rec.icon ? `${c.n > 1 ? `×${c.n} ` : ""}${c.sec}` : `${c.label}${c.n > 1 ? ` ×${c.n}` : ""} ${c.sec}`;
      if (label !== rec.shown) {
        rec.shown = label; rec.text.setText(label);
        const ic = rec.icon ? IC + 1 : 0, w = rec.text.width + 10 + ic, hh = ROW_H - 2, col = c.debuff ? COLOR.debuff : COLOR.buff;
        rec.bg.clear().fillStyle(COLOR.ink, 0.86).fillRoundedRect(-w / 2, -hh / 2, w, hh, hh / 2).lineStyle(1.5, col, 1).strokeRoundedRect(-w / 2, -hh / 2, w, hh, hh / 2);
        rec.text.setX(ic / 2); rec.icon?.setPosition(-w / 2 + IC / 2, 0);
        rec.box.setData("w", w);
      }
    }
    // ชิปซ้อนเป็นคอลัมน์เหนือแถบ HP (ชิปแรกล่างสุด) · root ย่อ 1/zoom ให้ขนาดบนจอคงที่ทุกซูม
    const head = (v.topY - 8) * zoom - ROW_H / 2;   // ชิดหัวตัวละคร (เดิมลอยสูง topY − 22)
    r.root.setVisible(true).setPosition(v.c.x, v.c.y - v.lift).setScale(1 / zoom);
    shown.forEach((c, i) => r.chips.get(c.k)!.box.setPosition(0, head - i * ROW_H));
    if (chips.length > shown.length) {
      if (!r.more) { r.more = crisp(h.scene.add.text(0, 0, "", { fontFamily: h.font, fontStyle: "600", fontSize: "12px", color: COLOR.text }).setOrigin(0.5), h.scene).setAlpha(0.85); r.root.add(r.more); }
      r.more.setText(`+${chips.length - shown.length}`).setPosition(0, head - shown.length * ROW_H);
    } else if (r.more) { r.more.destroy(); r.more = null; }
    // มึน: ดาวเล็ก ๆ วนเหนือหัว (วาดด้วยโค้ด)
    r.stars.clear();
    if (chips.some((c) => c.k === "stun") && !calm()) {
      r.stars.fillStyle(0xffe27a, 1);
      for (let i = 0; i < 3; i++) {
        const a = now / 380 + (i * Math.PI * 2) / 3;
        r.stars.fillCircle(Math.cos(a) * 12, head + 16 + Math.sin(a) * 4, 2.2);
      }
    }
  };

  const setList = (id: string, list: readonly { k: string; ms: number; n?: number }[] | undefined) => {
    book.set(id, list, t());
    if (!book.has(id)) { const r = rows.get(id); if (r) destroyRow(r); }
  };

  const api: StatusFxApi = {
    book, hud,
    onMsg(m) {
      switch (m.t) {
        case "welcome": book.clear(); for (const e of m.entities) if (e.fx) setList(e.id, e.fx); break;   // เข้าแมพใหม่/วาป: ล้างของเก่าก่อน
        case "spawn": setList(m.e.id, m.e.fx); break;
        case "fx": setList(m.id, m.list); break;
        case "despawn": case "die": setList(m.id, undefined); break;
        case "perks": hud.setPerks(cleanPerks(m.list)); break;   // บัฟกิลด์ · ปีกที่สวม (ป้ายต่อท้ายบัฟสกิล)
        case "cast": {
          const src = h.view(m.src), name = labelOf(m.skill, m.name);
          if (src) h.floatText(src.c.x, src.c.y - src.lift + src.topY - 16, `${name}!`, "#ffd84a", 900);
          if (m.zone) drawZone(m.zone.x, m.zone.y, m.zone.r, m.zone.ms);
          break;
        }
      }
    },
    update() {
      const now = t(), zoom = h.scene.cameras.main.zoom || 1;
      // กล่องบัฟของตัวเอง
      hud.update(book.chips(h.me(), now), now);
      for (const id of book.ids()) {
        if (id === h.me()) continue;   // ตัวเอง: แสดงเป็นวงนาฬิกานับถอยหลังข้างชื่อบนซ้ายแทน (statusHud) ไม่ซ้ำเหนือหัว
        const v = h.view(id);
        if (!v || !v.body.active) { const r = rows.get(id); if (r) r.root.setVisible(false); continue; }
        layoutRow(rowOf(id), v, book.chips(id, now), now, zoom);
      }
      for (const r of [...rows.values()]) if (!book.has(r.id)) destroyRow(r);
    },
    destroy() { for (const r of [...rows.values()]) destroyRow(r); zones.forEach((z) => z.destroy()); zones.clear(); hud.destroy(); },
  };

  /** วงดาเมจที่พื้น (มณฑลแสง): วงโปร่งแสงกระพริบเบา ๆ ตามเวลาที่ server บอก แล้วจางหาย */
  function drawZone(cx: number, cy: number, r: number, ms: number) {
    const x = cx * TILE + TILE / 2, y = cy * TILE + TILE / 2, rad = (r + 0.5) * TILE;
    const g = h.scene.add.graphics().setPosition(x, y).setDepth(2).setBlendMode(Phaser.BlendModes.ADD);
    g.fillStyle(COLOR.zone, 0.16).fillCircle(0, 0, rad).lineStyle(2, COLOR.zone, 0.7).strokeCircle(0, 0, rad);
    zones.add(g);
    h.scene.tweens.add({ targets: g, alpha: { from: 1, to: 0.35 }, duration: 500, yoyo: true, repeat: Math.max(0, Math.floor(ms / 1000) - 1), hold: 0, ease: "Sine.easeInOut" });
    h.scene.time.delayedCall(ms, () => h.scene.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => { zones.delete(g); g.destroy(); } }));
  }
  return api;
}
