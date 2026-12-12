// ตัวเลขดาเมจ/คริติคอลตามดีไซน์ผู้ใช้ (crit_fx.html · 2026-10-16): 8 ชนิด · ดาวระเบิดหลายแฉก + แสงพาด + รัศมี + ประกายไฟ + จอสั่น/แฟลช
// ตัวเลขใช้ฟอนต์ Lilita One เอียง −8° ขอบ 2 ชั้น (แผ่นตัวอักษรสำเร็จรูปต่อชนิด วาดครั้งเดียว) · ดาว/แสงพาด/รัศมีเป็นพื้นผิวแคนวาสที่แคชไว้ตามชนิด+ความกว้าง
// ตัวเลือกกำหนดค่า (ขนาดฟอนต์ สี เวลา จำนวนแฉก) แก้ที่ตาราง TY ที่เดียว (ตรงกับตาราง TY ในไฟล์ดีไซน์)
import Phaser from "phaser";
import { critShakeOn } from "../critShake";
import { lowGfx } from "./liteMode";
import { textRes } from "./textCrisp";

import { NUM_KINDS, TY, damageKind, MEGA_CRIT_MIN, type NumKind, type Stops } from "./damageFxConfig";
export { NUM_KINDS, TY, damageKind, MEGA_CRIT_MIN };
export type { NumKind };

const CRIT_SHAKE = false;
/** แสงวาบเต็มจอตอนคริ: ปิด (ผู้ใช้สั่ง 2026-10-23 "ติดคริแล้วจอกระพริบวิปวับ") */
const CRIT_FLASH = false;
const FONT = '"Lilita One", "Titan One", "Arial Black", sans-serif';
/** ตัวอักษรที่แต่ละชนิดต้องใช้จริง (แผ่นเล็กลง: เดิมวาดครบ 16 ตัวทุกชนิด) */
const charsOf = (k: NumKind): string => (k === "miss" ? "MIS" : k === "heal" ? "0123456789+" : "0123456789");
const ATLAS_RES_MAX = 2;   // ความละเอียดแผ่นตัวอักษรสูงสุด (เดิมถึง 4 → แผ่นกว้าง 6,000px ราว 60MB รวม → มือถือแครช)
const SKEW = Math.tan((-8 * Math.PI) / 180);

// ---------- แผ่นตัวอักษรต่อชนิด ----------
interface Atlas { key: string; res: number; adv: Record<string, number>; pad: number; h: number }
const atlases = new Map<string, Atlas>();
/** ฟอนต์ตัวเลขโหลดแล้วหรือยัง (ยังไม่โหลด = สั่งโหลดแล้วใช้ตัวเลขแบบเดิมไปก่อน · ห้ามวาดแผ่นตัวอักษรด้วยฟอนต์สำรองเพราะแผ่นถูกแคชถาวร) */
let fontOk = false;
function fontReady(): boolean {
  if (fontOk) return true;
  try {
    if (!document.fonts) { fontOk = true; return true; }
    if (document.fonts.check(`44px "Lilita One"`, "0123456789")) { fontOk = true; return true; }
    void document.fonts.load(`44px "Lilita One"`, "0123456789").then(() => { fontOk = document.fonts.check(`44px "Lilita One"`, "0123456789"); });
  } catch { /* ไม่มี document.fonts: ถือว่าพร้อม */ fontOk = true; return true; }
  return false;
}
try { void document.fonts?.load(`44px "Lilita One"`, "0123456789"); } catch { /* ข้าม */ }   // เริ่มโหลดฟอนต์ตั้งแต่ import (ก่อนเลขตัวแรกขึ้น)

function atlasFor(scene: Phaser.Scene, kind: NumKind): Atlas | null {
  if (!fontReady()) return null;
  const T = TY[kind], res = Math.min(ATLAS_RES_MAX, textRes(scene)), key = `dfx|${kind}|${res}`, CHARS = charsOf(kind);
  const hit = atlases.get(key);
  if (hit && scene.textures.exists(hit.key)) return hit;
  try {
    const pad = Math.ceil(T.fs * 0.18 + T.fs * 0.12 + 3), h = Math.ceil(T.fs * 1.2) + pad * 2;   // ขอบ 0.18fs + เงา + เผื่อเอียง
    const meas = document.createElement("canvas").getContext("2d");
    if (!meas) return null;
    meas.font = `400 ${T.fs}px ${FONT}`;
    const adv: Record<string, number> = {}; let total = 0;
    for (const ch of CHARS) { adv[ch] = Math.ceil(meas.measureText(ch).width) + 1; total += adv[ch] + pad * 2; }
    const tex = scene.textures.createCanvas(key, Math.ceil(total * res), Math.ceil(h * res));
    if (!tex) return null;
    const ctx = tex.getContext();
    ctx.scale(res, res);
    ctx.font = `400 ${T.fs}px ${FONT}`; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.textAlign = "left";
    let x = 0;
    for (const ch of CHARS) {
      const cx = x + pad, cy = h / 2;
      ctx.save();
      ctx.transform(1, 0, SKEW, 1, -SKEW * cy, 0);   // เอียง −8° รอบกึ่งกลางแนวตั้งของตัวอักษร
      ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowOffsetY = 3 * res; ctx.shadowBlur = 2 * res;
      ctx.lineWidth = T.fs * 0.36; ctx.strokeStyle = T.so; ctx.strokeText(ch, cx, cy);
      ctx.shadowColor = "transparent"; ctx.shadowOffsetY = 0; ctx.shadowBlur = 0;
      if (T.si) { ctx.lineWidth = T.fs * 0.17; ctx.strokeStyle = T.si; ctx.strokeText(ch, cx, cy); }
      const g = ctx.createLinearGradient(0, cy - T.fs * 0.55, 0, cy + T.fs * 0.55);
      for (const [o, c] of T.fill) g.addColorStop(o, c);
      ctx.fillStyle = g; ctx.fillText(ch, cx, cy);
      ctx.restore();
      tex.add(ch, 0, Math.floor(x * res), 0, Math.ceil((adv[ch] + pad * 2) * res), Math.ceil(h * res));
      x += adv[ch] + pad * 2;
    }
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    const a: Atlas = { key, res, adv, pad, h };
    atlases.set(key, a);
    return a;
  } catch { return null; }
}

// ---------- พื้นผิวดาว/แสงพาด/รัศมี/ประกาย (แคช) ----------
function seeded(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function starPts(n: number, rx: number, ry: number, inner: number, jit: number, seed: number): [number, number][] {
  const r = seeded(seed), p: [number, number][] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i * Math.PI) / n + (r() - 0.5) * 0.1 - Math.PI / 2;
    const k = i % 2 === 0 ? 1 + (r() - 0.5) * jit : inner * (1 + (r() - 0.5) * 0.25);
    p.push([Math.cos(a) * k * rx, Math.sin(a) * k * ry]);
  }
  return p;
}
const dpr = () => Math.min(3, window.devicePixelRatio || 1);
const canvasTex = (scene: Phaser.Scene, key: string, w: number, h: number): Phaser.Textures.CanvasTexture | null => {
  if (scene.textures.exists(key)) return null;
  return scene.textures.createCanvas(key, Math.max(2, Math.ceil(w)), Math.max(2, Math.ceil(h)));
};
const addStops = (g: CanvasGradient, st: Stops) => { for (const [o, c] of st) g.addColorStop(o, c); };

function burstKey(scene: Phaser.Scene, kind: NumKind, rx: number, ry: number): string {
  const B = TY[kind].bst!, res = Math.min(2, dpr()), key = `dfx|burst|${kind}|${Math.round(rx / 4) * 4}|${res}`;
  const w = rx * 2 * 1.15 * res, h = ry * 2 * 1.15 * res;
  const tex = canvasTex(scene, key, w, h);
  if (!tex) return key;
  const ctx = tex.getContext(); ctx.save(); ctx.translate(w / 2, h / 2); ctx.scale(res, res);
  const fs = TY[kind].fs, draw = (pts: [number, number][], rxx: number, ryy: number, st: Stops, alpha: number, rot: number, edge?: string) => {
    ctx.save(); ctx.globalAlpha = alpha; ctx.rotate((rot * Math.PI) / 180);
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.save();
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rxx); addStops(g, st);   // ไล่สีวงกลม แล้วสเกลแกนตั้งตอนวาดให้เป็นวงรีตามกรอบดาว
    ctx.clip();
    ctx.save(); ctx.scale(1, ryy / rxx); ctx.fillStyle = g; ctx.fillRect(-rxx * 1.3, -rxx * 1.3, rxx * 2.6, rxx * 2.6); ctx.restore();
    ctx.restore();
    if (edge) { ctx.lineJoin = "miter"; ctx.lineWidth = fs * 0.07; ctx.strokeStyle = edge; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke(); }
    ctx.restore();
  };
  draw(starPts(B.n, rx, ry, 0.58, 0.16, 11), rx, ry, B.outer, 1, 0, B.edge);
  draw(starPts(B.n, rx * B.is, ry * B.is, 0.6, 0.12, 16), rx * B.is, ry * B.is, B.inner, 0.82, 7);
  ctx.restore(); tex.refresh(); tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return key;
}
function streakKey(scene: Phaser.Scene, kind: NumKind, Ls: number, th: number): string {
  const res = Math.min(2, dpr()), key = `dfx|streak|${kind}|${Math.round(Ls / 8) * 8}|${res}`;
  const w = Ls * 2 * res, h = th * 2 * 2.2 * res;
  const tex = canvasTex(scene, key, w, h);
  if (!tex) return key;
  const ctx = tex.getContext(); ctx.save(); ctx.translate(w / 2, h / 2); ctx.scale(res, res);
  const path = (k: number) => { ctx.beginPath(); ctx.moveTo(-Ls, 0); ctx.quadraticCurveTo(-Ls * 0.2, -th * k, 0, -th * 0.9 * k); ctx.quadraticCurveTo(Ls * 0.2, -th * k, Ls, 0); ctx.quadraticCurveTo(Ls * 0.2, th * k, 0, th * 0.9 * k); ctx.quadraticCurveTo(-Ls * 0.2, th * k, -Ls, 0); ctx.closePath(); };
  const g = ctx.createLinearGradient(-Ls, 0, Ls, 0); addStops(g, TY[kind].stk!);
  ctx.fillStyle = g; ctx.shadowColor = "rgba(255,230,150,.9)"; ctx.shadowBlur = th * 0.9; path(1); ctx.fill();   // ชั้นเรืองแสง
  ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.save(); ctx.scale(1, 0.5); path(1); ctx.fill(); ctx.restore();   // ชั้นคม
  ctx.restore(); tex.refresh(); tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return key;
}
/** รัศมีคริสุดยอด: พื้นผิวคงที่ 512×512 (เดิมกว้างตามเลข ถึง ~2,000px = 17MB ต่อขนาด) แล้วสเกลให้ยาว len */
const RAYS_PX = 512;
function raysKey(scene: Phaser.Scene): string {
  const key = "dfx|rays|v2";
  const tex = canvasTex(scene, key, RAYS_PX, RAYS_PX);
  if (!tex) return key;
  const ctx = tex.getContext(); ctx.save(); ctx.translate(RAYS_PX / 2, RAYS_PX / 2);
  const L = RAYS_PX / 2;   // 1 หน่วย = ความยาวสูงสุดของรัศมี (สัดส่วนเดิม: ยาว 1.25–1.53 เท่า rx, กว้าง 0.16–0.26 fs)
  for (let i = 0; i < 18; i++) {
    const a = i * 20 + (i % 2 ? 4 : 0), l = L * (0.82 + (i % 3) * 0.09), w = L * (0.06 + (i % 2) * 0.04);
    ctx.save(); ctx.rotate((a * Math.PI) / 180); ctx.globalAlpha = 0.55;
    const g = ctx.createLinearGradient(0, 0, l, 0); g.addColorStop(0, "rgba(255,246,176,.95)"); g.addColorStop(1, "rgba(255,210,58,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -w); ctx.lineTo(l, 0); ctx.lineTo(0, w); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  ctx.restore(); tex.refresh(); tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return key;
}
function sparkKey(scene: Phaser.Scene, color: string): string {
  const key = `dfx|spark|${color}`;
  const tex = canvasTex(scene, key, 24, 56);
  if (!tex) return key;
  const ctx = tex.getContext(); ctx.translate(12, 28); ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(7, 0); ctx.lineTo(0, 26); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
  tex.refresh(); tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return key;
}

// ---------- คีย์เฟรม (เปอร์เซ็นต์ของเวลาทั้งหมด) ----------
type KF = readonly [t: number, ...v: number[]];
function interp(frames: readonly KF[], t: number, ease: (x: number) => number = (x) => x): number[] {
  if (t <= frames[0][0]) return frames[0].slice(1) as number[];
  for (let i = 1; i < frames.length; i++) {
    if (t <= frames[i][0]) {
      const a = frames[i - 1], b = frames[i], k = ease((t - a[0]) / Math.max(1e-6, b[0] - a[0]));
      return (a.slice(1) as number[]).map((v, j) => v + ((b[j + 1] as number) - v) * k);
    }
  }
  return frames[frames.length - 1].slice(1) as number[];
}
// [t, scale, rotDeg, alpha, shiftY(เท่าความสูงป้าย: บวก = ขึ้น)]
const BIG: (mega: boolean) => KF[] = (mega) => [[0, 0.15, -12, 0, 0], [0.11, mega ? 1.55 : 1.38, 3, 1, 0], [0.21, 0.95, -1, 1, 0], [0.29, 1, 0, 1, 0], [0.72, 1, 0, 1, 0.06], [1, 0.92, 0, 0, 0.7]];
const SMALL: KF[] = [[0, 0.4, 0, 0, 0], [0.14, 1.22, 0, 1, 0], [0.26, 1, 0, 1, 0], [0.7, 1, 0, 1, 0.6], [1, 0.9, 0, 0, 1.4]];

const reduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

export interface SpawnOpts {
  /** สเกลเพิ่ม (1 = ขนาดตามหน้าจอ) */ k?: number;
  /** เงียบ: ไม่มีจอสั่น/แฟลช/ประกายไฟ (ตัวเลขของผู้เล่นอื่น) */ quiet?: boolean;
  /** คืนที่เพดานจำนวนเลข (เรียกตอนเลขหาย) */ onDone?: () => void;
  /** เปิดจอสั่น (ค่าเริ่มต้นเปิด) */ shake?: boolean;
}

/** ขนาดสูงสุดต่อ 1 หน่วยฟอนต์ของดีไซน์ (ผู้ใช้ว่า 1.0 ใหญ่ไป → 0.62: คริ 44px เหลือ ~27px บนจอ) */
export const NUM_SCALE_MAX = 0.62;
/** พื้นขนาดบนจอเล็ก/มือถือ (ผู้ใช้ว่าคริบนมือถือยังใหญ่: 0.38 → 0.28 = คริ ~12px) */
export const NUM_SCALE_MIN = 0.28;
/** ขนาดบนจอ (px หน้าจอ) ต่อ 1 หน่วยฟอนต์ของดีไซน์ · เล็กจอ = เล็กลง (ไม่ต่ำกว่า 0.38 → คริ ~17px บนมือถือ · เดิมพื้น 0.5 ทำมือถือใหญ่เกือบเท่าคอม) */
export function stageScale(): number { return Math.max(NUM_SCALE_MIN, Math.min(NUM_SCALE_MAX, Math.min(window.innerWidth / 1400, window.innerHeight / 860) * NUM_SCALE_MAX)); }

/** สร้างเลขดาเมจหนึ่งตัวที่ตำแหน่งโลก (x, y) · คืน false = ใช้แผ่นตัวอักษรไม่ได้ (ผู้เรียกถอยไปใช้ของเดิม) */
export function spawnNumber(scene: Phaser.Scene, kind: NumKind, value: number | string, x: number, y: number, o: SpawnOpts = {}): boolean {
  const T = TY[kind], atlas = atlasFor(scene, kind);
  if (!atlas) return false;
  const str = T.text ?? `${T.prefix ?? ""}${typeof value === "number" ? Math.round(value) : value}`;
  if (![...str].every((c) => charsOf(kind).includes(c))) return false;
  const lite = lowGfx(), big = !!T.bst, quiet = !!o.quiet, cam = scene.cameras.main;
  const D = Math.min(2.5, window.devicePixelRatio || 1);
  const px = (stageScale() * (o.k ?? 1) * D) / (cam.zoom || 1);   // ขนาดโลกต่อ 1px ของดีไซน์ (ชดเชยซูมกล้อง + จอความละเอียดสูง)
  // ความกว้างตัวเลข
  let tw = 0; for (const ch of str) tw += atlas.adv[ch];
  const root = scene.add.container(x, y).setDepth(100000).setAlpha(0);
  const parts: { ray?: Phaser.GameObjects.Image; burst?: Phaser.GameObjects.Image; streak?: Phaser.GameObjects.Image; sparks: { im: Phaser.GameObjects.Image; a: number; r: number; delay: number; dur: number }[] } = { sparks: [] };
  const fs = T.fs;
  let H = fs * 1.9, rx = 0, ry = 0;
  if (big) {
    const B = T.bst!;
    rx = Math.max(tw * 0.86, fs * 2) * B.sc; ry = fs * 1.08 * B.sc * B.sy; H = ry * 2 * 1.55;
    if (B.rays && !lite && !quiet) { parts.ray = scene.add.image(0, 0, raysKey(scene)).setScale(rx * 1.55 / (RAYS_PX / 2)).setAlpha(0); root.add(parts.ray); }
    parts.burst = scene.add.image(0, 0, burstKey(scene, kind, rx, ry)).setScale(1 / Math.min(2, dpr())); root.add(parts.burst);
    if (T.stk && !lite) {
      const Ls = Math.max(rx * 1.95, tw * 1.45), th = fs * 0.36;
      parts.streak = scene.add.image(0, 0, streakKey(scene, kind, Ls, th)).setScale(1 / Math.min(2, dpr())).setAngle(-7); root.add(parts.streak);
    }
  }
  // ตัวเลข (ประกอบจากแผ่นตัวอักษร)
  const box = scene.add.container(0, fs * 0.36);
  let cx = -tw / 2;
  for (const ch of str) { box.add(scene.add.image(cx - atlas.pad, 0, atlas.key, ch).setOrigin(0, 0.5).setScale(1 / atlas.res)); cx += atlas.adv[ch]; }
  root.add(box);
  if (T.spark && !quiet && !lite && big) {
    const r = seeded(Math.random() * 1e9);
    for (let i = 0; i < 12; i++) {
      const im = scene.add.image(0, 0, sparkKey(scene, T.spark)).setAlpha(0).setScale((fs * (0.12 + r() * 0.1)) / 10);
      root.add(im);
      parts.sparks.push({ im, a: r() * Math.PI * 2, r: 0.85 + r() * 0.2, delay: 60 + i * 14, dur: 620 + r() * 320 });
    }
  }
  const frames = big ? BIG(kind === "mega") : SMALL, dur = T.dur, t0 = scene.time.now;
  const apply = (e: number) => {
    const t = Math.min(1, e);
    const [sc, rot, al, shift] = interp(frames, t, (x) => x);
    root.setScale(sc * px).setAngle(rot).setAlpha(al);
    root.y = y - shift * H * px;
    const ms = t * dur;
    if (parts.burst) {
      // เด้งเข้า 260ms แล้วหายใจ (ขยาย 4.5% + เอียง 2.5° วนทุก 520ms)
      let bs: number, br: number;
      if (ms < 260) { const k = ms / 260; bs = k < 0.2 ? 0.2 + (k / 0.2) * 0.92 : 1.12 - ((k - 0.2) / 0.8) * 0.12; br = k < 0.2 ? -16 + (k / 0.2) * 20 : 4 - ((k - 0.2) / 0.8) * 4; }
      else { const ph = ((ms - 280) % 520) / 520, sn = Math.sin(ph * Math.PI); bs = 1 + 0.045 * sn; br = 2.5 * sn; }
      parts.burst.setScale(bs / Math.min(2, dpr())).setAngle(br);
    }
    if (parts.streak) { const [sx, al2] = interp([[0, 0, 1], [0.15, 1.06, 1], [0.6, 1, 1], [1, 1.1, 0]], t); parts.streak.setScale((sx / Math.min(2, dpr())), 1 / Math.min(2, dpr())).setAlpha(al2); }
    if (parts.ray) { const [rs, rr, ra] = interp([[0, 0.5, 0, 0], [0.18, 1, 10, 1], [1, 1.05, 44, 0]], t); parts.ray.setScale((rs * rx * 1.55) / (RAYS_PX / 2)).setAngle(rr).setAlpha(ra); }
    for (const s of parts.sparks) {
      const k = Math.max(0, Math.min(1, (ms - s.delay) / s.dur));
      if (k <= 0 || k >= 1) { s.im.setAlpha(0); continue; }
      const dist = rx * s.r, far = dist + rx * 0.7, yr = ry / rx, kk = 1 - (1 - k) * (1 - k);
      s.im.setPosition(Math.cos(s.a) * (dist + (far - dist) * kk) * 1, (Math.sin(s.a) * (dist + (far - dist) * kk) * yr) + ry * 0.3 * k * k).setAngle((s.a * 180) / Math.PI + 90).setAlpha(k < 0.5 ? 1 : 1 - (k - 0.5) * 2);
    }
  };
  apply(0);
  scene.tweens.addCounter({
    from: 0, to: 1, duration: dur,
    onUpdate: (tw2) => { if (root.active) apply(tw2.getValue() ?? 0); },
    onComplete: () => { root.destroy(); },
  });
  root.once(Phaser.GameObjects.Events.DESTROY, () => { o.onDone?.(); });
  // จอสั่น + แฟลช (เฉพาะชนิดที่กำหนด ของเรา ไม่ลดการเคลื่อนไหว)
  if (!quiet && !reduced() && o.shake !== false) {
    // ปิดจอสั่นตอนคริทุกแบบ (ผู้ใช้สั่ง 2026-10-19)
    if (CRIT_SHAKE && T.shake && critShakeOn()) { const amp = (T.shake * Math.max(0.7, stageScale()) * D); cam.shake(300, Math.min(0.02, amp / ((cam.width || 800) * (cam.zoom || 1)))); }
    if (CRIT_FLASH && T.flash && critShakeOn()) {   // แสงวาบเต็มจอตอนคริ: ปิดได้ด้วยสวิตช์เดียวกับจอสั่น (ผู้ใช้แจ้ง 2026-10-22 ปิดแล้วจอยังกะพริบ)
      const m = /rgba\((\d+),(\d+),(\d+),([\d.]+)\)/.exec(T.flash);
      if (m) {
        const rect = scene.add.rectangle(cam.width / 2, cam.height / 2, cam.width * 3, cam.height * 3, (Number(m[1]) << 16) | (Number(m[2]) << 8) | Number(m[3]), Number(m[4])).setScrollFactor(0).setDepth(100001);
        scene.tweens.add({ targets: rect, alpha: 0, duration: kind === "mega" ? 420 : 260, ease: "Quad.easeOut", onComplete: () => rect.destroy() });
      }
    }
  }
  return true;
}
