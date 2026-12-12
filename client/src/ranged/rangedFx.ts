// กระสุน/ลำแสงของสายปืน/ฤๅษี — ภาพล้วนฝั่ง client: วิ่งจากตัวผู้ยิงไปหาเป้าด้วยความเร็วคงที่ แล้วเรียก onArrive (ตัวเลขดาเมจขึ้นตรงนั้น)
// server ตัดสินดาเมจ/เวลาไปแล้ว (ข้อความ hit / skill_hit เดิม) ที่นี่แค่เลื่อน "ภาพ" ให้ดาเมจขึ้นเมื่อกระสุนถึง · ผู้เล่นอื่นเห็นเหมือนกันเพราะใช้ข้อความ broadcast ชุดเดียวกัน
// โหลดด้วย dynamic import หลัง ?ranged=1 เท่านั้น
import Phaser from "phaser";
import type { ClassId } from "../../../shared/classConfig";
import { TILE } from "../../../shared/constants";
import { SHAMAN_BOLT_PX_PER_SEC, SHAMAN_HAND, flightMs, isShot, shotStyleOf } from "./rangedModel";

/** ส่วนของ View ใน GameScene ที่กระสุนต้องใช้ */
export interface ShotView { c: { x: number; y: number }; lift: number; topY: number; clsWant: string | null; body?: Phaser.GameObjects.Sprite; dir?: string }
export interface ShotOpts { big?: boolean }
/** ชื่อวัตถุกระสุนในฉาก (ใช้ค้นหาในเทสต์ · เป็นข้อความเฉพาะของ chunk นี้ เทสต์ bundle ใช้ยืนยันว่า main ไม่มีโค้ดกระสุน) */
/** ชุดหญิง "<id>_f" ใช้กติกากระสุนเดียวกับชาย */
const baseOf = (c: string | null): ClassId | null => (c === "mage_monk" ? "mage" : c === "gun_royal" ? "gun" : c === "muay_boran" ? "muay" : c === "twinblade_garuda" || c === "twinblade_bangrachan" ? "twinblade" : c ? (c.endsWith("_f") ? c.slice(0, -2) : c) : null) as ClassId | null;   // mage_monk = ฤๅษีใส่ชุดพระ · gun_royal = นักปืนใส่พระนเรศวร · twinblade_* = ดาบคู่ใส่ชุด (classSprites/costume.ts)
export const RANGED_FX_TAG = "rng_projectile_fx";
export interface ShotLog { t: number; ms: number; cls: string }

export interface RangedFx {
  /** ms ที่กระสุนจะบินจากผู้ยิงถึงเป้า ณ ตอนนี้ · 0 = ไม่ใช่การยิงไกล (ประชิด/อาชีพประชิด) */
  flightMs(src: ShotView, dst: ShotView): number;
  /** ปล่อยกระสุน · คืน true = ปล่อยแล้ว และจะเรียก onArrive ตอนถึงเป้า · false = ไม่ใช่การยิงไกล (ผู้เรียกทำผลทันทีเอง) */
  shoot(src: ShotView, dst: ShotView, opts: ShotOpts, onArrive: () => void): boolean;
  readonly log: ShotLog[];
}

const ADD = Phaser.BlendModes.ADD;
const cellOf = (v: ShotView) => ({ x: Math.floor(v.c.x / TILE), y: Math.floor(v.c.y / TILE) });
/** อกของตัว: จุดปล่อย/จุดถึง (ใช้สูตรเดียวกับเอฟเฟกต์เดิม: เท้า − lift + topY/2) */
const chest = (v: ShotView) => ({ x: v.c.x, y: v.c.y - v.lift + v.topY / 2 });

export function createRangedFx(scene: Phaser.Scene): RangedFx {
  const log: ShotLog[] = [];
  // ปลายกระบอกปืนจริง (นักแม่นปืน): หาจากภาพเฟรมที่ตัวละครกำลังแสดงอยู่ ณ ตอนยิง (เฟรมเดียวกับที่กระสุนออก) = พิกเซลขวาสุดของภาพ (ท่าหันขวา · ท่าหันซ้ายคือภาพกลับด้าน) · แคชต่อเฟรม
  const tipCache = new Map<string, { x: number; y: number } | null>();
  const probe = document.createElement("canvas");
  const tipOf = (body: Phaser.GameObjects.Sprite): { x: number; y: number } | null => {
    const f = body.frame, key = `${body.texture.key}:${String(f.name)}`;
    if (tipCache.has(key)) return tipCache.get(key)!;
    let tip: { x: number; y: number } | null = null;
    try {
      const w = f.cutWidth, h = f.cutHeight;
      probe.width = w; probe.height = h;
      const g = probe.getContext("2d", { willReadFrequently: true })!;
      g.clearRect(0, 0, w, h);
      g.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, w, h, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data;
      let maxX = -1;
      for (let x = w - 1; x >= 0 && maxX < 0; x--) for (let y = 0; y < h; y++) if (d[(y * w + x) * 4 + 3] > 40) { maxX = x; break; }
      if (maxX >= 0) {   // ปลายกระบอก = คอลัมน์ขวาสุด · แกน y = ค่าเฉลี่ยของพิกเซลในคอลัมน์ขวาสุด 3 แถว
        let sy = 0, n = 0;
        for (let x = Math.max(0, maxX - 2); x <= maxX; x++) for (let y = 0; y < h; y++) if (d[(y * w + x) * 4 + 3] > 40) { sy += y; n++; }
        tip = { x: maxX + 1, y: n ? sy / n : h / 2 };
      }
    } catch { tip = null; }
    tipCache.set(key, tip);
    return tip;
  };
  /** จุดปลายกระบอกในพิกัดโลก · null = ใช้จุดเดิม (ไม่ใช่นักแม่นปืน/ยิงเฉียงขึ้นลงมาก/ไม่ได้หันไปทางเป้า) */
  const muzzleOf = (src: ShotView, aimX: number, aimY: number): { x: number; y: number } | null => {
    const b = src.body;
    if (!b || baseOf(src.clsWant) !== "gun" || !b.active || !b.frame) return null;   // รวมนักปืนใส่คอสตูม (gun_royal)
    const len = Math.hypot(aimX, aimY) || 1;
    if (Math.abs(aimX / len) < 0.35) return null;   // เป้าอยู่เกือบตรงบน/ล่าง: ปลายกระบอกไม่อยู่ซีกซ้าย/ขวา ใช้จุดเดิม
    if ((aimX > 0) === b.flipX) return null;        // ตัวหันคนละฝั่งกับเป้า (ยังไม่ทันหมุน): ใช้จุดเดิม
    const tip = tipOf(b);
    if (!tip) return null;
    const w = b.frame.cutWidth;
    const lx = (b.flipX ? w - tip.x : tip.x) - b.displayOriginX, ly = tip.y - b.displayOriginY;
    const pt = b.getWorldTransformMatrix().transformPoint(lx, ly);
    return { x: pt.x, y: pt.y };
  };
  const geometry = (src: ShotView, dst: ShotView) => {
    const a = chest(src), b = chest(dst), d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const muzzle = Math.min(12, d / 2);   // ออกหน้าตัวนิดหนึ่ง ไม่เริ่มกลางลำตัว
    const mz = muzzleOf(src, b.x - a.x, b.y - a.y);   // นักแม่นปืน: ออกที่ปลายกระบอกจริงของท่าที่แสดงอยู่
    const from = mz ?? { x: a.x + ((b.x - a.x) / d) * muzzle, y: a.y + ((b.y - a.y) / d) * muzzle };
    return { from, to: b, dist: Math.hypot(b.x - from.x, b.y - from.y) };
  };
  const applies = (src: ShotView, dst: ShotView) => {
    const s = cellOf(src), d = cellOf(dst);
    return isShot(baseOf(src.clsWant), s.x, s.y, d.x, d.y);
  };
  // หมอผี: "ลูกไฟวิญญาณ" แบบ ShamanBolt (shaman_skills_pack/shaman_basic.js) — ออกจากมือ · หางพิกเซลฟ้า + แกนขาวฟ้า + ประกาย · ควันตอนปล่อย · ระเบิดวงตอนถึง
  const radTex = (key: string, r: number, stops: [number, string][]) => {
    if (!scene.textures.exists(key)) {
      const t = scene.textures.createCanvas(key, r * 2, r * 2)!, g = t.context, gr = g.createRadialGradient(r, r, 0, r, r, r);
      for (const [o, c] of stops) gr.addColorStop(o, c);
      g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2); t.refresh();
    }
    return key;
  };
  const shamanBolt = (src: ShotView, dst: ShotView, onArrive: () => void): number => {
    const h = SHAMAN_HAND[src.dir ?? "south"] ?? SHAMAN_HAND.south;
    const from = { x: src.c.x + h[0], y: src.c.y - src.lift + h[1] };
    const to0 = chest(dst), ms = flightMs(Math.hypot(to0.x - from.x, to0.y - from.y), SHAMAN_BOLT_PX_PER_SEC);
    const depth = Math.max(src.c.y, dst.c.y) + 8, ph = Math.random() * 6, t0 = scene.time.now;
    const glow = scene.add.image(from.x, from.y, radTex("sbolt_glow", 9, [[0, "rgba(140,220,255,0.55)"], [1, "rgba(40,120,255,0)"]])).setBlendMode(ADD).setDepth(depth).setName(RANGED_FX_TAG);
    const gfx = scene.add.graphics().setBlendMode(ADD).setDepth(depth).setName(RANGED_FX_TAG);
    const puffKey = radTex("sbolt_puff", 16, [[0, "rgba(200,240,255,1)"], [1, "rgba(60,140,255,0)"]]);
    const puff = scene.add.image(from.x, from.y, puffKey).setBlendMode(ADD).setDepth(depth).setAlpha(0.7).setScale(0.5);
    scene.tweens.add({ targets: puff, scale: 1, alpha: 0, duration: 180, onComplete: () => puff.destroy() });
    const tr: [number, number][] = [];
    const px = (x: number, y: number, w: number, c: number, a: number) => { gfx.fillStyle(c, a); gfx.fillRect(Math.round(x - w / 2), Math.round(y - w / 2), w, w); };
    const step = () => {
      const t = (scene.time.now - t0) / 1000, v = Math.min(1, (t * 1000) / ms), to = chest(dst);
      const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy) || 1, wob = Math.sin(t * 28 + ph) * 2 * (1 - v);   // ส่ายซ้ายขวาเล็กน้อยตั้งฉากกับทาง
      const x = from.x + dx * v - (dy / d) * wob, y = from.y + dy * v + (dx / d) * wob;
      tr.push([x, y]); if (tr.length > 9) tr.shift();
      gfx.clear();
      tr.forEach((p, i) => { const k = (i + 1) / tr.length; px(p[0] + Math.sin(i * 2 + ph), p[1] + Math.cos(i * 3), k > 0.6 ? 3 : 2, k > 0.5 ? 0x5fc8ff : 0x2a6fd8, 0.25 + k * 0.5); });
      px(x, y, 5, 0x4db8ff, 0.95); px(x, y, 3, 0xe9fbff, 1);
      if (((t * 30) | 0) % 2) px(x + Math.cos(t * 20) * 4, y - 4, 2, 0x9fe4ff, 0.8);
      glow.setPosition(x, y);
      if (v >= 1) { scene.events.off("update", step); gfx.destroy(); glow.destroy(); boom(to.x, to.y, depth); onArrive(); }
    };
    scene.events.on("update", step);
    return ms;
  };
  const boom = (x: number, y: number, depth: number) => {
    const img = scene.add.image(x, y, radTex("sbolt_boom", 16, [[0, "rgba(230,250,255,0.8)"], [0.5, "rgba(70,170,255,0.5)"], [1, "rgba(30,80,220,0)"]])).setBlendMode(ADD).setDepth(depth);
    const gfx = scene.add.graphics().setBlendMode(ADD).setDepth(depth), a0 = Math.random() * 6.283, p = { q: 0 };
    scene.tweens.add({
      targets: p, q: 1, duration: 380,
      onUpdate: () => {
        const q = p.q, r = 3 + q * 15;
        img.setScale(0.4 + q).setAlpha(1 - q);
        gfx.clear();
        for (let i = 0; i < 10; i++) {
          const a = i / 10 * 6.283 + a0, w = i % 3 ? 2 : 3;
          gfx.fillStyle(i % 2 ? 0x7fd6ff : 0xd8f6ff, 1 - q);
          gfx.fillRect(Math.round(x + Math.cos(a) * r - w / 2), Math.round(y + Math.sin(a) * r * 0.7 - q * 5 - w / 2), w, w);
        }
      },
      onComplete: () => { img.destroy(); gfx.destroy(); },
    });
  };
  return {
    log,
    flightMs(src, dst) { return applies(src, dst) ? flightMs(geometry(src, dst).dist) : 0; },
    shoot(src, dst, opts, onArrive) {
      const style = shotStyleOf(baseOf(src.clsWant));
      if (!style || !applies(src, dst)) return false;
      if (baseOf(src.clsWant) === "shaman") { log.push({ t: Math.round(performance.now()), ms: shamanBolt(src, dst, onArrive), cls: String(src.clsWant) }); return true; }
      const g = geometry(src, dst);
      const ms = flightMs(g.dist);
      const k = opts.big ? 1.6 : 1;
      const box = scene.add.container(g.from.x, g.from.y).setDepth(Math.max(src.c.y, dst.c.y) + 8).setName(RANGED_FX_TAG);
      const L = 20 * k, r = style.radius * k;
      box.add([
        scene.add.rectangle(-L / 2, 0, L, Math.max(2, r * 0.9), style.tail, 0.55).setBlendMode(ADD),   // หางเรือง
        scene.add.circle(0, 0, r * 2.4, style.glow, 0.35).setBlendMode(ADD),                          // รัศมีเรือง
        scene.add.circle(0, 0, r, style.core, 1).setBlendMode(ADD),                                    // หัว
      ]);
      box.setRotation(Math.atan2(g.to.y - g.from.y, g.to.x - g.from.x));
      log.push({ t: Math.round(performance.now()), ms, cls: String(src.clsWant) });
      const prog = { v: 0 };
      scene.tweens.add({
        targets: prog, v: 1, duration: ms, ease: "Linear",
        // เป้าอาจขยับระหว่างบิน: เล็งจุดปัจจุบันของเป้าทุกเฟรม (ความเร็วคงที่ตามระยะตอนปล่อย)
        onUpdate: () => {
          const t = chest(dst);
          box.setPosition(g.from.x + (t.x - g.from.x) * prog.v, g.from.y + (t.y - g.from.y) * prog.v);
          box.setRotation(Math.atan2(t.y - g.from.y, t.x - g.from.x));
        },
        onComplete: () => { box.destroy(); onArrive(); },
      });
      return true;
    },
  };
}
