// ระบบเช้า-ค่ำ (ไฟล์ผู้ใช้ day_phaser.js · 2026-10-19): 1 วันในเกม = 10 นาทีจริง · สีทับฉากแบบ MULTIPLY ไล่ตามชั่วโมง · กลางคืนมีแสงไฟส้ม (ตะเกียงในแมพ + รอบตัวเรา)
// ต่างจากไฟล์ต้นฉบับ: เวลาคิดจากนาฬิกาจริง (ทุกคนเห็นชั่วโมงเดียวกัน ไม่ต้องให้ server ส่ง) · แผ่นสีครอบทั้งแมพในพิกัดโลก (กล้องซูมแล้วยังครอบเต็ม)
// · อยู่ใต้ชั้นป้ายชื่อ/แถบเลือด/เลขดาเมจ (depth 90000 ขึ้นไป) จึงไม่มืดตาม · ห้องหอคอย/ดันเจี้ยน (ในร่ม) ไม่ใช้
import Phaser from "phaser";

/** สวิตช์: ปิดไว้ก่อน (ผู้ใช้สั่ง 2026-10-19) · true = เปิดสีเช้า-ค่ำ + แสงไฟ + ป้ายเวลา */
export const DAY_NIGHT_ENABLED = false;
export const DAY_MS = 10 * 60 * 1000;   // 1 วันในเกม = 10 นาทีจริง
const KEYS: [number, [number, number, number]][] = [[0, [42, 52, 112]], [4.5, [48, 60, 125]], [5.8, [200, 140, 160]], [7, [255, 224, 184]], [9, [255, 255, 255]], [16, [255, 255, 255]], [17.6, [255, 208, 154]], [19, [168, 96, 140]], [20.5, [58, 62, 128]], [24, [42, 52, 112]]];   // [ชั่วโมง, สี]
const DEPTH = 89990;   // เหนือทุกอย่างในโลก (เรียงตาม y) · ใต้ชั้นป้ายชื่อ/แถบ HP (90000+)

export function dayTint(h: number): [number, number, number] {
  for (let i = 1; i < KEYS.length; i++) {
    const a = KEYS[i - 1], b = KEYS[i];
    if (h <= b[0]) { const t = (h - a[0]) / (b[0] - a[0]); return a[1].map((v, j) => Math.round(v + (b[1][j] - v) * t)) as [number, number, number]; }
  }
  return KEYS[0][1];
}
/** ชั่วโมงในเกมตอนนี้ (0–24) จากนาฬิกาจริง · เริ่มรอบที่ 6 โมงเช้า */
export const gameHour = (now = Date.now()): number => { const o = (globalThis as { __dnHour?: number }).__dnHour; return typeof o === "number" ? o : ((now % DAY_MS) / DAY_MS * 24 + 6) % 24; };   // __dnHour = ตั้งชั่วโมงเอง (ทดสอบ)

export interface DayNight { update(myX: number | null, myY: number | null): void; destroy(): void }

/** จุดไฟที่วาดอยู่ในภาพ (หน้าต่าง/โคมสีส้มสว่าง) ของภาพหนึ่งเฟรม · พิกัดในเฟรม · เก็บผลต่อเฟรมไว้ใช้ซ้ำ */
const lampCache = new Map<string, { x: number; y: number; n: number }[]>();
function lampsInFrame(f: Phaser.Textures.Frame): { x: number; y: number; n: number }[] {
  const ck = `${f.texture.key}|${f.name}`;
  const hit = lampCache.get(ck); if (hit) return hit;
  const out: { x: number; y: number; n: number }[] = [];
  try {
    const w = f.cutWidth, h = f.cutHeight;
    if (w * h > 600_000 || w < 8 || h < 8) { lampCache.set(ck, out); return out; }
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, w, h, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    // พิกเซลไฟ: ส้ม/เหลืองสว่าง (r สูง g กลาง-สูง b ต่ำ) · จับกลุ่มด้วยตาราง 6×6 แล้วรวมช่องที่ติดกัน
    const C = 6, cw = Math.ceil(w / C), cnt = new Map<number, { sx: number; sy: number; n: number }>();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2], a = d[i + 3];
      if (a > 200 && r > 220 && gg > 135 && gg < 235 && b < 120 && r - b > 125) {
        const k = Math.floor(y / C) * cw + Math.floor(x / C), c = cnt.get(k) ?? { sx: 0, sy: 0, n: 0 };
        c.sx += x; c.sy += y; c.n++; cnt.set(k, c);
      }
    }
    const cells = [...cnt.entries()].filter(([, c]) => c.n >= 3).sort((a, b) => b[1].n - a[1].n);
    const used = new Set<number>();
    for (const [k] of cells) {
      if (used.has(k)) continue;
      let sx = 0, sy = 0, n = 0; const stack = [k];
      while (stack.length) { const q = stack.pop()!; if (used.has(q) || !cnt.has(q)) continue; used.add(q); const c = cnt.get(q)!; if (c.n < 2) continue; sx += c.sx; sy += c.sy; n += c.n; const cx = q % cw; for (const dq of [-1, 1, -cw, cw]) { if ((dq === -1 && cx === 0) || (dq === 1 && cx === cw - 1)) continue; stack.push(q + dq); } }
      if (n >= 4) out.push({ x: sx / n, y: sy / n, n });
      if (out.length >= 6) break;
    }
  } catch { /* อ่านภาพไม่ได้ (cross-origin) = ไม่มีไฟ */ }
  lampCache.set(ck, out);
  return out;
}

export function initDayNight(scene: Phaser.Scene, worldW: number, worldH: number, lamps: readonly { x: number; y: number }[], props: readonly Phaser.GameObjects.Image[] = []): DayNight {
  if (!scene.textures.exists("dn_glow")) {
    const c = scene.textures.createCanvas("dn_glow", 128, 128)!, x = c.getContext(), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,180,74,.8)"); gr.addColorStop(0.4, "rgba(255,154,46,.35)"); gr.addColorStop(1, "rgba(255,154,46,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); c.refresh();
  }
  const pad = 400;
  const ov = scene.add.rectangle(-pad, -pad, worldW + pad * 2, worldH + pad * 2, 0xffffff).setOrigin(0).setDepth(DEPTH).setBlendMode(Phaser.BlendModes.MULTIPLY);
  const glow = (x: number, y: number, r: number) => scene.add.image(x, y, "dn_glow").setDepth(DEPTH + 1).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(r * 2, r * 2).setAlpha(0);
  const lights = lamps.map((l) => glow(l.x, l.y, 110));
  // ไฟหน้าต่าง/โคมที่วาดในภาพบ้าน (ผู้ใช้ขอ 2026-10-19): หาพิกเซลส้มสว่างในภาพ แล้ววางแสงตรงนั้น
  for (const im of props) {
    const f = im.frame; if (!f) continue;
    for (const l of lampsInFrame(f)) {
      const fx = im.flipX ? f.cutWidth - l.x : l.x;
      const wx = im.x + (fx - im.originX * f.cutWidth) * im.scaleX, wy = im.y + (l.y - im.originY * f.cutHeight) * im.scaleY;
      if (lights.length < 160) lights.push(glow(wx, wy, Math.min(70, 30 + Math.sqrt(l.n) * 4) * Math.abs(im.scaleX)));   // เพดานจำนวนแสง
    }
  }
  const me = glow(0, 0, 90);
  let last = "";
  return {
    update(myX, myY) {
      const [r, g, b] = dayTint(gameHour());
      const key = `${r},${g},${b}`;
      const n = Math.max(0, Math.min(1, (205 - (r + g + b) / 3) / 95)), a = Math.min(1, n * 1.4);
      if (key !== last) { last = key; ov.setFillStyle(Phaser.Display.Color.GetColor(r, g, b)); for (const l of lights) l.setAlpha(a); }
      if (myX !== null && myY !== null) me.setPosition(myX, myY - 16).setAlpha(a * 0.7); else me.setAlpha(0);
    },
    destroy() { ov.destroy(); me.destroy(); for (const l of lights) l.destroy(); },
  };
}
