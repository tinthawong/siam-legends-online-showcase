// ปีกกาชาชุด v2 8 แบบ (shared/wingGacha.ts kind v2_* · แพ็ก art/gacha/wing_v2 · ผู้ใช้สั่ง 2026-11-01) บนตัวละครในเกม
//   ตามแพ็ก (source/fx_wing_body.js WFX.draw): ปีกนิ่ง ไม่กระพือ + เรืองแสงรอบขอบเต้นเป็นจังหวะ + แถบแสงวิ่งกวาดผ่านปีก + อนุภาคตามธีมพุ่งจาก "ขอบปีกจริง" + ดาวกะพริบบนขอบ
//   ตำแหน่ง: จุดกลางปีก = ส่วนบนของลำตัว 36% + 6 px · ความสูงปีก = 1.75 × ความสูงตัวละคร (สูตรเดียวกับปีกกาชาเดิม gachaWings.ts)
//   หันข้าง: บีบแนวนอน |cos θ| (แพ็กยังไม่มีภาพมุมข้าง/หลัง) · หันขึ้น (เหนือ) = ปีกอยู่หน้าตัว
//   ให้เบาเมื่อคนเยอะ: แถบแสง/เรืองขอบใช้ภาพร่วมกันต่อแบบปีก (วาดใหม่ครั้งเดียวต่อเฟรม ไม่ใช้ shader) · อนุภาคของคนอื่น 30% · โหมดประหยัด = ไม่มีแถบแสง/อนุภาค
// ไฟล์: sprites/wings/v2/<kind>.png (ภาพ 2 เท่า สูง 154 · tools/import_wing_gacha_v2.py)
import Phaser from "phaser";

/** ความกว้างภาพ 1 เท่า (sprites/wings/gacha/<kind>.png สูง 77) ใช้ในหน้าโปรไฟล์ */
export const V2_WING_W1: Readonly<Record<string, number>> = { v2_thunder: 90, v2_golden: 89, v2_phoenix: 87, v2_crystal: 90, v2_peacock: 88, v2_wave: 90, v2_jade: 85, v2_leaf: 90, v2_rebirth: 162, v2_loyleaf: 92, v2_loylantern: 85, v2_loyriver: 88, v2_loymoon: 88 };   // v2_rebirth = ปีกจุติ (รางวัลจุติครั้งที่ 5 · shared/rebirthConfig.ts)
export const isV2WingKind = (k: string | null | undefined): boolean => !!k && k in V2_WING_W1;
const TEX_H = 154, H1 = 77;   // ภาพ 2 เท่า / ความสูงปีกในเกม (1.75 × ตัวละคร 44 px)
/** สีต่อแบบ [หลัก, รอง, เข้ม] และอัตราอนุภาค (ต่อวินาทีต่อข้าง) ตามแพ็ก */
const C: Record<string, string[]> = { loyleaf: ["#7ad84a", "#ffd86a", "#2a7a2a"], loylantern: ["#ff8a2a", "#ffe08a", "#c0401a"], loyriver: ["#3ad0ff", "#e8f8ff", "#1a6ad0"], loymoon: ["#ffcf3a", "#fff6d0", "#c09020"], rebirth: ["#ff7a9a", "#ffe08a", "#c0203a"], thunder: ["#6ad8ff", "#ffffff", "#2a7aff"], jade: ["#3fd0a0", "#ffd86a", "#0a6a5a"], crystal: ["#bfe6ff", "#ffffff", "#8a9aff"], leaf: ["#6ad04a", "#ffd86a", "#2a7a2a"], golden: ["#ffd24a", "#fff3c8", "#d8322a"], phoenix: ["#ff6a1a", "#ffd24a", "#3a0a0a"], peacock: ["#3ad87a", "#5ab8ff", "#ffd86a"], wave: ["#4aa8ff", "#e8f6ff", "#1a5ad8"] };
const RATE: Record<string, number> = { loyleaf: 12, loylantern: 22, loyriver: 24, loymoon: 18, rebirth: 24, thunder: 26, golden: 22, phoenix: 40, crystal: 16, peacock: 18, wave: 24, jade: 16, leaf: 12 };
const DIR_ANG: Record<string, number> = { south: 0, "south-east": 45, east: 90, "north-east": 135, north: 180, "north-west": 225, west: 270, "south-west": 315 };
const fxId = (kind: string) => kind.slice(3);
/** ปีกลอยกระทง (shared/loyEvent.ts · ภาพนิ่งจากแพ็ก 05_loy_krathong_event): ใช้ลายอนุภาคของปีกชุด v2 ที่ใกล้เคียง (ใบไม้ · ประกายทอง · หยดน้ำ · ดาว) */
const PSTYLE: Record<string, string> = { loyleaf: "leaf", loylantern: "golden", loyriver: "wave", loymoon: "crystal" };
const texKey = (k: string) => `v2wing_${k}`;
const hexN = (h: string) => parseInt(h.slice(1), 16);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function ensureV2Wing(scene: Phaser.Scene, kind: string, done: () => void) {
  const k = texKey(kind);
  if (scene.textures.exists(k)) { done(); return; }
  scene.load.once(`filecomplete-image-${k}`, () => { scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.LINEAR); done(); });   // ภาพวาด (ไม่ใช่พิกเซลอาร์ต): ย่อแบบเรียบ
  scene.load.image(k, `sprites/wings/v2/${kind}.png`);
  if (!scene.load.isLoading()) scene.load.start();
}

/** ของร่วมต่อแบบปีก: ภาพเรือง (สร้างครั้งเดียว) · ภาพแถบแสงกวาด (วาดใหม่ครั้งเดียวต่อเฟรม ใช้ร่วมทุกคน) · จุดขอบปีก */
interface Shared { glow: string; sweep: string; last: number; edges: [number, number][]; w: number; h: number }
const SH = new Map<string, Shared>();
function shared(scene: Phaser.Scene, kind: string): Shared {
  const hit = SH.get(kind);
  if (hit && scene.textures.exists(hit.glow) && scene.textures.exists(hit.sweep)) return hit;
  const src = scene.textures.get(texKey(kind)).getSourceImage() as HTMLImageElement, w = src.width, h = src.height, c0 = C[fxId(kind)]?.[0] ?? "#ffd24a";
  // เรืองรอบขอบ (แพ็ก: สำเนาเบลอสว่าง + shadowBlur สีหลัก) · ภาพนิ่ง ส่วน "เต้น" = ปรับความโปร่งตอนวาด
  const pad = 28, gk = `v2glow_${kind}`;
  if (!scene.textures.exists(gk)) {
    const gt = scene.textures.createCanvas(gk, w + pad * 2, h + pad * 2)!, g = gt.getContext();
    g.shadowColor = c0; g.shadowBlur = 22; g.shadowOffsetX = 4000;
    for (let i = 0; i < 2; i++) g.drawImage(src, pad - 4000, pad);
    g.shadowColor = "transparent"; g.shadowBlur = 0; g.shadowOffsetX = 0;
    if ("filter" in g) { g.filter = "blur(10px) brightness(1.3)"; g.globalAlpha = 0.7; g.drawImage(src, pad, pad); g.filter = "none"; g.globalAlpha = 1; }
    gt.refresh(); gt.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
  const sk = `v2sweep_${kind}`;
  if (!scene.textures.exists(sk)) scene.textures.createCanvas(sk, w, h)!.setFilter(Phaser.Textures.FilterMode.LINEAR);
  // จุดขอบปีกจริง (แพ็ก edges(): ทึบ > 140 และมีช่องโปร่งห่าง 4 px) · หน่วย = พิกเซลปีกสูง 77 เทียบกึ่งกลางภาพ
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const x = cv.getContext("2d", { willReadFrequently: true })!; x.drawImage(src, 0, 0);
  const d = x.getImageData(0, 0, w, h).data, A = (X: number, Y: number) => (X < 0 || Y < 0 || X >= w || Y >= h ? 0 : d[(Y * w + X) * 4 + 3]), edges: [number, number][] = [], s = H1 / h;
  for (let Y = 0; Y < h; Y += 3) for (let X = 0; X < w; X += 3) if (A(X, Y) > 140 && (A(X - 4, Y) < 40 || A(X + 4, Y) < 40 || A(X, Y - 4) < 40 || A(X, Y + 4) < 40)) edges.push([(X - w / 2) * s, (Y - h / 2) * s]);
  const r: Shared = { glow: gk, sweep: sk, last: -1, edges, w, h };
  SH.set(kind, r);
  return r;
}
/** แถบแสงวิ่งกวาดผ่านปีก (แต่ละข้างเหลื่อมกัน) + สีหลักเต้นทับเบา ๆ · นกยูง = เปลี่ยนเฉดสี */
function drawSweep(scene: Phaser.Scene, kind: string, r: Shared, timeMs: number) {
  if (r.last === timeMs) return;
  r.last = timeMs;
  const t = timeMs / 1000, k = fxId(kind), tex = scene.textures.get(r.sweep) as Phaser.Textures.CanvasTexture, g = tex.getContext();
  const src = scene.textures.get(texKey(kind)).getSourceImage() as HTMLImageElement, { w, h } = r, hw = w / 2, pulse = 0.5 + 0.5 * Math.sin(t * 3);
  g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, w, h);
  if (k === "peacock" && "filter" in g) g.filter = `hue-rotate(${Math.sin(t * 1.5) * 35}deg) saturate(1.3)`;
  g.drawImage(src, 0, 0);
  if ("filter" in g) g.filter = "none";
  g.globalCompositeOperation = "source-atop";
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? 0 : hw, band = ((t * 0.55 + (side < 0 ? 0 : 0.15)) % 1.6 - 0.3) * h;
    const gr = g.createLinearGradient(x0, band - h * 0.24, x0 + hw * 0.4, band + h * 0.24);
    gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,240,.6)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(x0, 0, hw, h);
  }
  g.fillStyle = C[k]?.[0] ?? "#fff"; g.globalAlpha = 0.04 + pulse * 0.08; g.fillRect(0, 0, w, h);
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  tex.refresh();
}

// ประกายไฟปีกฟีนิกซ์: ภาพสำเร็จรูป 8 ขนาด (วงแดงจาง/ส้ม/แกนเหลือง ผสมแบบบวก) วาดผ่าน Blitter แทน fillCircle 3 วงต่ออนุภาค
//   (Phaser สร้างวงกลมใหม่ ~101 จุด + Earcut ทุกเฟรม · ปีกเรา ~60 อนุภาค = 180 วง/เฟรม · ตรวจ FPS ตก 2026-11-15)
const EMBER_KEY = "v2w_ember", EMBER_R = [3, 5, 7, 9, 12, 15, 19, 24];
function ensureEmber(scene: Phaser.Scene) {
  if (scene.textures.exists(EMBER_KEY)) return;
  const W = EMBER_R.reduce((a, R) => a + 2 * R + 2, 0), H = 2 * EMBER_R[EMBER_R.length - 1] + 2;
  const tex = scene.textures.createCanvas(EMBER_KEY, W, H)!, g = tex.getContext();
  g.globalCompositeOperation = "lighter";
  let x = 0;
  EMBER_R.forEach((R, i) => {
    const cx = x + R + 1, cy = R + 1;
    for (const [rr, col] of [[R, "rgba(200,20,0,0.25)"], [R * 0.55, "rgba(255,140,30,0.6)"], [R * 0.25, "rgba(255,240,180,1)"]] as const) { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, Math.max(0.5, rr), 0, Math.PI * 2); g.fill(); }
    tex.add(i, 0, x, 0, 2 * R + 2, 2 * R + 2);
    x += 2 * R + 2;
  });
  tex.refresh();
}
const emberFrame = (R: number): number => { let b = 0; for (let i = 1; i < EMBER_R.length; i++) if (Math.abs(EMBER_R[i] - R) < Math.abs(EMBER_R[b] - R)) b = i; return b; };

interface Pt { x: number; y: number; vx: number; vy: number; l: number; m: number; s: number; c: number; rot: number; g: number; hue: number }
type V2 = Phaser.Types.Math.Vector2Like;

export class V2Wings {
  private img: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image;
  private gfx: Phaser.GameObjects.Graphics | null = null;
  private emb: Phaser.GameObjects.Blitter | null = null; private bobs: Phaser.GameObjects.Bob[] = [];
  private front = false; private last = 0; private P: Pt[] = [];
  private k: string; private col: number[]; private sh: Shared; private mult: number;
  /** fx = เอฟเฟกต์ (ปิดในโหมดประหยัด) · rich = ปีกของเรา (อนุภาคเต็ม) ปีกคนอื่นอนุภาค 30% */
  constructor(private scene: Phaser.Scene, private inner: Phaser.GameObjects.Container, body: Phaser.GameObjects.Sprite, private kind: string, private fx = true, rich = true) {
    this.k = fxId(kind); this.col = (C[this.k] ?? C.golden).map(hexN); this.mult = rich ? 1 : 0.3;
    this.sh = shared(scene, kind);
    this.glow = scene.add.image(0, body.y, this.sh.glow).setBlendMode(Phaser.BlendModes.ADD);
    this.img = scene.add.image(0, body.y, fx ? this.sh.sweep : texKey(kind));
    if (fx) this.gfx = scene.add.graphics().setBlendMode((PSTYLE[this.k] ?? this.k) === "leaf" ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD);   // ใบโพธิ์ผสมปกติ (แพ็ก source-over)
    if (fx && this.k === "phoenix") { ensureEmber(scene); this.emb = scene.add.blitter(0, 0, EMBER_KEY).setBlendMode(Phaser.BlendModes.ADD); }
    this.place(body, false);
  }
  private place(body: Phaser.GameObjects.Sprite, front: boolean) {
    const seq = [this.glow, this.img, this.emb, this.gfx].filter(Boolean) as Phaser.GameObjects.GameObject[];
    for (const o of seq) this.inner.remove(o);
    if (front) for (const o of seq) this.inner.add(o);
    else { let at = Math.max(0, this.inner.getIndex(body)); for (const o of seq) this.inner.addAt(o, at++); }
    this.front = front;
  }
  update(timeMs: number, dir: string, body: Phaser.GameObjects.Sprite, show: boolean) {
    for (const o of [this.img, this.glow, this.gfx, this.emb]) o?.setVisible(show);
    const dt = Math.min(0.05, Math.max(0, (timeMs - (this.last || timeMs)) / 1000)); this.last = timeMs;
    if (!show) { this.P.length = 0; this.gfx?.clear(); return; }
    const t = timeMs / 1000, th = (DIR_ANG[dir] ?? 0) * Math.PI / 180, sx = Math.max(0.2, Math.abs(Math.cos(th)));
    const bs = Math.abs(body.scaleY) || 1, dh = body.displayHeight, top = body.y - dh * body.originY + dh * 0.1, h = dh * 0.83;
    const wh = H1 * bs, s1 = wh / H1, cx = body.x - Math.sin(th) * 7.8 * bs, cy = top + h * 0.36 + 6.2 * bs;
    const front = Math.cos(th) < -0.2;
    if (front !== this.front) this.place(body, front);
    const pulse = 0.5 + 0.5 * Math.sin(t * 3), sc = wh / TEX_H;
    this.img.setPosition(cx, cy).setScale(sc * sx, sc);
    this.glow.setPosition(cx, cy).setScale(sc * sx, sc).setAlpha(0.35 + 0.45 * pulse);
    if (!this.fx || !this.gfx) return;
    drawSweep(this.scene, this.kind, this.sh, timeMs);
    this.particles(dt, t, cx, cy, s1, sx);
  }
  /** อนุภาคตามธีม (แพ็ก WFX.fx) · หน่วยแพ็ก u = ความสูงปีก/232 */
  private particles(dt: number, t: number, cx: number, cy: number, s1: number, sx: number) {
    const k = PSTYLE[this.k] ?? this.k, e = this.sh.edges, P = this.P, u = (H1 * s1) / 232, g = this.gfx!, col = this.col;
    const ep = (p: [number, number]): [number, number] => [cx + p[0] * s1 * sx, cy + p[1] * s1];
    if (e.length) {
      let n = (RATE[k] ?? 16) * dt * 2 * this.mult;   // 2 ข้าง
      while (n > 0) {
        if (Math.random() < n) {
          const p = e[(Math.random() * e.length) | 0], [x, y] = ep(p), o = p[0] < 0 ? -1 : 1;
          const q: Pt = { x, y, vx: 0, vy: 0, l: 0, m: 1, s: 4, c: (Math.random() * 3) | 0, rot: rnd(0, 6.3), g: 0, hue: 0 };
          if (k === "phoenix") { q.vx = o * rnd(5, 30); q.vy = rnd(-110, -50); q.m = rnd(0.5, 1); q.s = rnd(5, 11); }
          else if (k === "thunder") { q.vx = o * rnd(20, 70); q.vy = rnd(-40, 40); q.m = rnd(0.2, 0.4); q.s = rnd(2, 3); }
          else if (k === "golden") { q.vx = o * rnd(5, 25); q.vy = rnd(-30, 10); q.m = rnd(0.6, 1.2); q.s = rnd(3, 6); }
          else if (k === "crystal") { q.vx = o * rnd(10, 40); q.vy = rnd(-20, 20); q.m = rnd(0.6, 1.1); q.s = rnd(4, 8); }
          else if (k === "wave") { q.vx = o * rnd(20, 60); q.vy = rnd(-80, -20); q.g = 220; q.m = rnd(0.6, 1); q.s = rnd(2, 4); }
          else if (k === "leaf") { q.vx = o * rnd(10, 40); q.vy = rnd(10, 40); q.m = rnd(1.2, 2); q.s = rnd(5, 8); }
          else if (k === "peacock") { q.vx = o * rnd(10, 40); q.vy = rnd(-40, -10); q.m = rnd(0.8, 1.4); q.s = rnd(3, 6); q.hue = rnd(0, 360); }
          else { q.vx = o * rnd(5, 25); q.vy = rnd(-40, -15); q.m = rnd(0.8, 1.4); q.s = rnd(5, 8); }
          q.vx *= u; q.vy *= u; q.s *= u; q.g *= u;
          P.push(q);
        }
        n -= 1;
      }
    }
    g.clear();
    for (const q of P) { q.l += dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.g) q.vy += q.g * dt; q.rot += dt * 3; }
    this.P = P.filter((q) => q.l < q.m).slice(-160);
    let nb = 0;
    for (const q of this.P) {
      const a = Math.max(0, 1 - q.l / q.m), c = col[q.c];
      if (k === "phoenix" && this.emb) {
        const r = q.s * (1 - (q.l / q.m) * 0.5), fi = emberFrame(r * 2), R = EMBER_R[fi];
        let b = this.bobs[nb];
        if (!b) { b = this.emb.create(0, 0, fi); this.bobs.push(b); }
        b.reset(q.x - R - 1, q.y - R - 1, fi); b.setAlpha(a); b.setVisible(true); nb++;
        continue;
      }
      if (k === "phoenix") { const r = q.s * (1 - (q.l / q.m) * 0.5); g.fillStyle(0xc81400, 0.25 * a); g.fillCircle(q.x, q.y, r * 2); g.fillStyle(0xff8c1e, 0.6 * a); g.fillCircle(q.x, q.y, r * 1.1); g.fillStyle(0xfff0b4, a); g.fillCircle(q.x, q.y, r * 0.5); }
      else if (k === "thunder") { g.lineStyle(Math.max(0.6, q.s), c, a); g.lineBetween(q.x, q.y, q.x - q.vx * 0.08 + rnd(-6, 6) * u, q.y - q.vy * 0.08 + rnd(-6, 6) * u); }
      else if (k === "golden" || k === "crystal") { g.fillStyle(c, a); g.fillPoints(star(q.x, q.y, q.s * a, q.rot), true); }
      else if (k === "leaf") { g.fillStyle(c, a); g.fillPoints(oval(q.x, q.y, q.s, q.s * 0.45, q.rot), true); }
      else if (k === "peacock") { g.fillStyle(Phaser.Display.Color.HSVToRGB(((q.hue + t * 120) % 360) / 360, 0.7, 1).color as number, a); g.fillCircle(q.x, q.y, q.s * a); }
      else if (k === "wave") { g.fillStyle(c, a); g.fillPoints(oval(q.x, q.y, q.s, q.s * 1.5, Math.atan2(q.vy, q.vx)), true); }
      else { g.lineStyle(Math.max(0.6, 1.5 * u), c, a); g.strokePoints(lens(q.x, q.y, q.s, q.rot * 0.3), true); }   // หยก: ลายกนกลอย
    }
    for (let i = nb; i < this.bobs.length; i++) this.bobs[i].setVisible(false);
    if (!e.length) return;
    const L = e.length, half = (j: number) => e[j % L];
    if (k === "thunder") {   // สายฟ้าวิ่งไต่ขอบปีก
      for (let j = 0; j < 6; j++) {
        if (Math.random() < 1 - 0.55 * this.mult) continue;
        const i0 = (Math.random() * L) | 0, [x0, y0] = ep(e[i0]), [x1, y1] = ep(e[Math.min(L - 1, i0 + ((Math.random() * 40) | 0) + 10)]), pts = bolt(x0, y0, x1, y1, 3);
        g.lineStyle(6 * u, 0x4ab8ff, 0.35); g.strokePoints(pts); g.lineStyle(Math.max(0.7, 2 * u), 0xe8f8ff, 1); g.strokePoints(pts);
      }
    }
    if (k === "phoenix") {   // เปลวไฟลุกจากปลายขน
      const nf = this.mult < 1 ? 4 : 12;
      for (let j = 0; j < nf; j++) {
        const [x, y] = ep(half((j * 97 + Math.floor(t * 6)) * 13)), hh = (30 + 18 * Math.sin(t * 9 + j)) * u, sw = Math.sin(t * 12 + j) * 6 * u;
        g.fillStyle(0xff2800, 0.35); g.fillTriangle(x - 7 * u, y, x + sw, y - hh, x + 7 * u, y);
        g.fillStyle(0xffc850, 0.6); g.fillTriangle(x - 4 * u, y, x + sw * 0.6, y - hh * 0.6, x + 4 * u, y);
      }
    }
    const nt = this.mult < 1 ? 3 : 8;   // ดาวกะพริบบนขอบปีก
    for (let j = 0; j < nt; j++) {
      const [x, y] = ep(half((j * 131 + Math.floor(t * 4) * 7) * 17)), tw = Math.max(0, Math.sin(t * 6 + j * 1.7));
      if (tw > 0.05) { g.fillStyle(0xffffff, tw); g.fillPoints(star(x, y, (4 + tw * 5) * u, t), true); }
    }
  }
  destroy() { this.img.destroy(); this.glow.destroy(); this.gfx?.destroy(); this.emb?.destroy(); }
}

function star(x: number, y: number, s: number, r: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < 8; i++) { const rr = i % 2 ? s * 0.35 : s * 1.6, a = r + (i * Math.PI) / 4; out.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr }); }
  return out;
}
function oval(x: number, y: number, rx: number, ry: number, r: number): V2[] {
  const out: V2[] = [], cr = Math.cos(r), sr = Math.sin(r);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, px = Math.cos(a) * rx, py = Math.sin(a) * ry; out.push({ x: x + px * cr - py * sr, y: y + px * sr + py * cr }); }
  return out;
}
function lens(x: number, y: number, s: number, r: number): V2[] {
  const out: V2[] = [], cr = Math.cos(r), sr = Math.sin(r);
  for (const [px, py] of [[0, -s], [s * 0.42, -s * 0.5], [s * 0.5, 0], [s * 0.42, s * 0.5], [0, s], [-s * 0.42, s * 0.5], [-s * 0.5, 0], [-s * 0.42, -s * 0.5]]) out.push({ x: x + px * cr - py * sr, y: y + px * sr + py * cr });
  return out;
}
function bolt(x0: number, y0: number, x1: number, y1: number, d: number): V2[] {
  if (!d) return [{ x: x0, y: y0 }, { x: x1, y: y1 }];
  const L = Math.hypot(x1 - x0, y1 - y0) * 0.25, mx = (x0 + x1) / 2 + rnd(-1, 1) * L, my = (y0 + y1) / 2 + rnd(-1, 1) * L;
  return bolt(x0, y0, mx, my, d - 1).concat(bolt(mx, my, x1, y1, d - 1).slice(1));
}
