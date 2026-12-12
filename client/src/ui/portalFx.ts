// ประตูวาป "วงบัวทองบาน" (แพ็ก warp_lotus · ผู้ใช้ส่ง 2026-11-25) ที่ทางออกของแมพทุกจุด · วาดจากชิ้นส่วน 6 ชิ้น (client/public/fx/warp/) ไม่ใช้ภาพเฟรม
//   ring วงทองหมุนตามเข็ม 0.22 rad/วิ · rune วงอักขระหมุนทวน 0.45 · pool แสงวนกลางหมุนทวน 1.4 · ทั้งสามบีบเป็นวงรี (สูง/กว้าง 0.48)
//   กลีบบัว 8 กลีบบนวงรีรัศมี 0.42 ของวง: ว่าง = หุบเป็นดอกตูม · ผู้เล่นเข้าใกล้ 3 ช่อง = บานราบ (ค่อย ๆ เปลี่ยน ~0.5 วิ) · กลีบครึ่งหลังอยู่หลังตัวละคร ครึ่งหน้าอยู่หน้า (ลึกตามแกน y)
//   ลำแสง: จางตอนว่าง สว่างขึ้นตอนเข้าใกล้ สว่างสุดตอนวาป · ละอองกลีบ/จุดแสงลอยขึ้นตลอด
//   สีตามปลายทาง: ทอง (แมพทั่วไป/สวรรค์) · ม่วงแดง (ดันเจี้ยน/หอคอย) · ฟ้า (กลับเมือง) = หมุนสีชิ้นส่วนครั้งเดียวตอนสร้าง (ค่า HUE ตามต้นแบบ) · ยังไม่เปิด = เทาหม่น นิ่ง
//   ไม่ blur ทุกเฟรม: ภาพเรืองแสงใช้ blend ADD ของชิ้นส่วนเดิม · นอกจอ = ไม่อัปเดต · ลดการเคลื่อนไหว (prefers-reduced-motion) = นิ่ง
import Phaser from "phaser";

export type PortalTheme = "heaven" | "dungeon" | "town" | "closed";
export const PORTAL = {
  minRadius: 56,           // รัศมีวง (px โลก) ต่ำสุด
  squash: 0.48,            // สูง/กว้าง ของวงรีบนพื้น
  nearTiles: 3,            // ผู้เล่นเข้าใกล้กี่ช่อง = กลีบบาน
  petals: 8,
  depthGround: 2,          // วงบนพื้น (เหนือพื้นแมพ ใต้ตัวละคร)
  depthBeam: 89990,        // ลำแสง/ละออง: เหนือของตั้ง หาทางเข้าเจอง่าย (เหมือนวงเดิม)
};
/** หมุนสี (องศา) ชิ้นส่วนทอง/ชิ้นส่วนฟ้า + ปรับเพิ่ม ตามต้นแบบ warp_reference.html HUE */
const HUE: Record<PortalTheme, { gold: number; cy: number; sat: number; bri: number }> = {
  heaven: { gold: 0, cy: 0, sat: 1, bri: 1 },
  dungeon: { gold: 255, cy: 85, sat: 1.25, bri: 1 },
  town: { gold: 160, cy: 15, sat: 1, bri: 1.1 },
  closed: { gold: 0, cy: 0, sat: 0.15, bri: 0.7 },
};
const PARTS = ["ring", "rune", "pool", "petal", "beam"] as const;   // sparks.png ในแพ็กไม่ได้ใช้ (ละอองใช้กลีบ + จุดแสงที่วาดเอง)
type Part = (typeof PARTS)[number];
const srcKey = (k: Part) => `warp_${k}`;
const tintKey = (th: PortalTheme, k: Part) => `warp_${th}_${k}`;

/** โหลดชิ้นส่วน (เรียกใน preload ของฉาก) */
export function preloadPortalParts(scene: Phaser.Scene): void {
  for (const k of PARTS) if (!scene.textures.exists(srcKey(k))) scene.load.image(srcKey(k), `/fx/warp/${k}.png`);
}

/** สีตามธีม: เมทริกซ์ hue-rotate / saturate / brightness แบบเดียวกับ CSS filter คำนวณพิกเซลครั้งเดียว (Safari ไม่รองรับ ctx.filter) */
function tinted(scene: Phaser.Scene, th: PortalTheme, k: Part): string | null {
  const key = tintKey(th, k);
  if (scene.textures.exists(key)) return key;
  if (!scene.textures.exists(srcKey(k))) return null;
  const img = scene.textures.get(srcKey(k)).getSourceImage() as HTMLImageElement;
  const cv = document.createElement("canvas");
  cv.width = img.width; cv.height = img.height;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const H = HUE[th], deg = k === "rune" || k === "pool" ? H.cy : H.gold;
  if (!deg && H.sat === 1 && H.bri === 1) return srcKey(k);   // ทอง = สีเดิม ใช้ภาพต้นฉบับเลย
  {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), S = H.sat;
    const hm = [0.213 + 0.787 * c - 0.213 * s, 0.715 - 0.715 * c - 0.715 * s, 0.072 - 0.072 * c + 0.928 * s,
      0.213 - 0.213 * c + 0.143 * s, 0.715 + 0.285 * c + 0.14 * s, 0.072 - 0.072 * c - 0.283 * s,
      0.213 - 0.213 * c - 0.787 * s, 0.715 - 0.715 * c + 0.715 * s, 0.072 + 0.928 * c + 0.072 * s];
    const sm = [0.213 + 0.787 * S, 0.715 - 0.715 * S, 0.072 - 0.072 * S, 0.213 - 0.213 * S, 0.715 + 0.285 * S, 0.072 - 0.072 * S, 0.213 - 0.213 * S, 0.715 - 0.715 * S, 0.072 + 0.928 * S];
    const d = g.getImageData(0, 0, cv.width, cv.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      if (!p[i + 3]) continue;
      const r = p[i], gg = p[i + 1], b = p[i + 2];
      const r1 = hm[0] * r + hm[1] * gg + hm[2] * b, g1 = hm[3] * r + hm[4] * gg + hm[5] * b, b1 = hm[6] * r + hm[7] * gg + hm[8] * b;
      p[i] = (sm[0] * r1 + sm[1] * g1 + sm[2] * b1) * H.bri; p[i + 1] = (sm[3] * r1 + sm[4] * g1 + sm[5] * b1) * H.bri; p[i + 2] = (sm[6] * r1 + sm[7] * g1 + sm[8] * b1) * H.bri;
    }
    g.putImageData(d, 0, 0);
  }
  scene.textures.addCanvas(key, cv);
  return key;
}

/** สีของธีม (ละออง/แสงวาบ/คลื่น) */
export const PORTAL_COLOR: Record<PortalTheme, { a: number; b: number }> = {
  heaven: { a: 0xffd66e, b: 0x6eebff }, dungeon: { a: 0xff5aaa, b: 0xbe6eff }, town: { a: 0x96dcff, b: 0x78b4ff }, closed: { a: 0x9aa0aa, b: 0x6a7079 },
};

export interface Portal { update(time: number): void; destroy(): void; center: { x: number; y: number }; radius: number; open: boolean; dest: string; theme: PortalTheme; warpFx(): void }

/** cx,cy = กลางทางออก (px โลก) · w = ความกว้างทางออก · open = ปลายทางมีแมพ · me = ตำแหน่งตัวเรา (กลีบบานเมื่อใกล้) */
export function createPortal(scene: Phaser.Scene, cx0: number, cy0: number, w: number, open: boolean, bounds: { w: number; h: number } | undefined,
  o: { dest: string; theme: PortalTheme; me: () => { x: number; y: number } | null; tile: number }): Portal {
  const P = PORTAL, th: PortalTheme = open ? o.theme : "closed", C = PORTAL_COLOR[th];
  const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const R = Math.max(P.minRadius, w * 0.75), RY = R * P.squash;
  const cx = bounds ? Math.min(bounds.w - R - 4, Math.max(R + 4, cx0)) : cx0, cy = bounds ? Math.min(bounds.h - RY - 4, Math.max(RY + 4, cy0)) : cy0;
  const objs: Phaser.GameObjects.GameObject[] = [];
  const keep = <T extends Phaser.GameObjects.GameObject>(x: T): T => { objs.push(x); return x; };
  const tk = (k: Part) => tinted(scene, th, k);
  // วงบนพื้น: container บีบแนวตั้ง · ชิ้นข้างในหมุนในระนาบ (ภาพหมุนก่อนบีบ = วงกลมหมุนบนพื้นเอียง)
  const floor = keep(scene.add.container(cx, cy).setDepth(P.depthGround).setScale(1, P.squash));
  const mk = (k: Part, d: number, add: boolean) => { const key = tk(k); if (!key) return null; const im = scene.add.image(0, 0, key); im.setDisplaySize(d, d); if (add) im.setBlendMode(Phaser.BlendModes.ADD); floor.add(im); return im; };
  const pool = mk("pool", R * 1.25, true), rune = mk("rune", R * 1.95, true), ring = mk("ring", R * 2.3, false);
  const ringGlow = mk("ring", R * 2.3, true);
  // ลำแสง
  const beamKey = tk("beam");
  const beam = beamKey ? keep(scene.add.image(cx, cy + RY * 0.25, beamKey).setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setDepth(P.depthBeam)) : null;
  const beamH0 = R * 2.6;
  // กลีบบัว: ความลึกตามแกน y ของฐานกลีบ (หลังวง = หลังตัวละครที่ยืนกลางวง · หน้าวง = หน้าตัวละคร)
  const petalKey = tk("petal");
  const petals = petalKey ? Array.from({ length: P.petals }, () => keep(scene.add.image(cx, cy, petalKey).setOrigin(0.5, 1))) : [];
  // ละอองลอย: พูลคงที่ (ไม่สร้างใหม่ทุกเฟรม)
  type Pt = { im: Phaser.GameObjects.Image; a: number; r: number; y: number; vy: number; va: number; vr: number; l: number; t: number; on: boolean };
  const sparkKey = "warp_dot";
  if (!scene.textures.exists(sparkKey)) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 16;
    const g = cv.getContext("2d")!, gr = g.createRadialGradient(8, 8, 0, 8, 8, 8);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 16, 16); scene.textures.addCanvas(sparkKey, cv);
  }
  const pts: Pt[] = Array.from({ length: open ? 22 : 0 }, (_, i) => {
    const pet = i % 2 === 0 && !!petalKey;
    const im = keep(scene.add.image(cx, cy, pet ? petalKey! : sparkKey).setBlendMode(Phaser.BlendModes.ADD).setDepth(P.depthBeam + 0.1).setVisible(false));
    if (pet) im.setDisplaySize(7, 9); else im.setTint(i % 4 === 1 ? C.a : C.b).setDisplaySize(6, 6);
    return { im, a: 0, r: 0, y: 0, vy: 0, va: 0, vr: 0, l: 1, t: 1, on: false };
  });
  const spawn = (burst: boolean) => {
    const p = pts.find((x) => !x.on); if (!p) return;
    p.on = true; p.t = 0; p.a = Math.random() * 7; p.r = burst ? Math.random() * 12 : R * (0.3 + Math.random() * 0.8); p.y = 0;
    p.vy = burst ? 60 + Math.random() * 160 : 18 + Math.random() * 40; p.va = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.8);
    p.vr = burst ? 120 + Math.random() * 160 : 0; p.l = burst ? 0.8 + Math.random() * 0.6 : 1.6 + Math.random() * 2;
    p.im.setVisible(true);
  };

  let openK = 0, beamK = 0.25, last = 0, warpAt = -1, shown = true;
  const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  const draw = (t: number, dt: number) => {
    const me = o.me(), near = open && !!me && Math.max(Math.abs(me.x - cx), Math.abs(me.y - cy)) <= o.tile * P.nearTiles;
    const warping = warpAt >= 0 && t - warpAt < 1800, wk = warping ? (t - warpAt) / 1000 : 0;
    const tgtOpen = !open ? 0 : warping ? (wk < 0.4 ? 1 : 0) : near ? 1 : 0;
    const tgtBeam = !open ? 0.12 : warping ? (wk < 0.5 ? 1.6 : 0.4) : near ? 0.8 : 0.25;
    if (calm) { openK = tgtOpen; beamK = tgtBeam; } else { openK += (tgtOpen - openK) * Math.min(1, dt * 3.2); beamK += (tgtBeam - beamK) * Math.min(1, dt * 4); }
    const s = t / 1000, spin = calm || !open ? 0 : 1;
    if (pool) { pool.setRotation(-s * 1.4 * spin).setAlpha(0.35 + 0.45 * Math.min(1, beamK)); }
    if (rune) { rune.setRotation(-s * 0.45 * spin).setAlpha(0.7 + 0.3 * Math.min(1, beamK)); }
    if (ring) ring.setRotation(s * 0.22 * spin);
    if (ringGlow) ringGlow.setRotation(s * 0.22 * spin).setAlpha((0.1 + 0.12 * Math.min(1, beamK) + 0.05 * Math.sin(s * 3)) * (open ? 1 : 0.3));
    if (beam) { const bh = beamH0 * (0.7 + 0.3 * Math.min(1, beamK)); beam.setDisplaySize(bh * (beam.width / beam.height), bh).setAlpha(Math.min(0.85, beamK * 0.5) * (0.85 + 0.15 * Math.sin(s * 5))); }
    // กลีบ: ฐานบนวงรีรัศมี 0.42 · หุบ = ชี้ขึ้นเอนเข้ากลาง · บาน = ราบออกตามรัศมี
    const op = ease(Math.max(0, Math.min(1, openK))), rot = s * 0.15 * spin, L = R * (0.36 + 0.3 * op), Wd = R * (0.26 + 0.06 * op);
    petals.forEach((im, i) => {
      const a = (i / P.petals) * Math.PI * 2 + rot, bx = cx + Math.cos(a) * R * 0.42, by = cy + Math.sin(a) * RY * 0.42;
      let dx = Math.cos(a) * op + -Math.cos(a) * 0.22 * (1 - op), dy = Math.sin(a) * 0.5 * op + -1 * (1 - op);
      const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
      im.setPosition(bx, by).setRotation(Math.atan2(dx, -dy)).setDisplaySize(Wd, L).setDepth(by).setAlpha(open ? 0.95 : 0.6);
    });
    // ละออง
    if (open && !calm) {
      if (Math.random() < dt * (6 + beamK * 18)) spawn(false);
      for (const p of pts) {
        if (!p.on) continue;
        p.t += dt; p.y += p.vy * dt; p.a += p.va * dt; p.r += p.vr * dt; p.vr *= 0.96;
        if (p.t >= p.l) { p.on = false; p.im.setVisible(false); continue; }
        const k = p.t / p.l;
        p.im.setPosition(cx + Math.cos(p.a) * p.r, cy + Math.sin(p.a) * p.r * P.squash - p.y).setAlpha(Math.min(1, k * 4) * (1 - k)).setRotation(p.a);
      }
    }
  };
  draw(0, 0);
  const all = () => [...objs];
  return {
    center: { x: cx, y: cy }, radius: R, open, dest: o.dest, theme: th,
    update(time: number) {
      const v = scene.cameras.main.worldView, on = !(cx < v.x - 300 || cx > v.right + 300 || cy < v.y - 400 || cy > v.bottom + 300);
      if (on !== shown) { shown = on; for (const x of all()) (x as unknown as Phaser.GameObjects.Components.Visible).setVisible(on); for (const p of pts) if (!p.on) p.im.setVisible(false); }
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 0; last = time;
      if (!on) return;
      draw(time, dt);
    },
    /** วาปออกทางวงนี้: กลีบหุบ ลำแสงสว่างสุด คลื่นแสงวงรีแผ่ออก ละอองแตกกระจาย (แสงวาบเต็มจอ/ตัวละครลอยขึ้น ทำที่ GameScene) */
    warpFx() {
      if (!open) return;
      warpAt = scene.time.now;
      for (let i = 0; i < 16; i++) spawn(true);
      const wave = scene.add.ellipse(cx, cy, R, RY, 0, 0).setStrokeStyle(4, C.a, 1).setBlendMode(Phaser.BlendModes.ADD).setDepth(P.depthBeam + 0.2);
      scene.tweens.add({ targets: wave, scaleX: 3.4, scaleY: 3.4, alpha: 0, duration: 750, ease: "Cubic.easeOut", onComplete: () => wave.destroy() });
    },
    destroy() { for (const x of objs) x.destroy(); },
  };
}
