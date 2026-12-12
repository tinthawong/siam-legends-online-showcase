// ทุกภาพเป็นสีขาว/เทาบนพื้นโปร่ง แล้วไป setTint ตามแมพ · กรอง LINEAR (เกมตั้ง pixelArt: true = NEAREST เป็นค่าเริ่ม)
// คีย์ขึ้นต้น amb_ (ไม่ชนคำนำหน้าที่ purgeToneTextures ลบตอนเปลี่ยนโทน: prop_ props_atlas_ baked_ tile_ map_ground)
import Phaser from "phaser";

/** คีย์ texture ทั้งหมด (ชั้นอื่นอ้างผ่านค่านี้เท่านั้น) */
export const AMB_TEX = {
  /** แสงกลมนุ่ม ไล่จางจากกลาง 128px (ใช้กับ ADD: แสงโคม คริสตัล หิ่งห้อย) */
  glow: "amb_glow",
  /** จุดกลมนุ่มเล็ก 16px (ละอองแสง ประกายไฟ ฟอง) */
  dot: "amb_dot",
  /** ประกาย 4 แฉก 16px (ประกายพื้น ประกายผิวน้ำ) */
  star: "amb_star",
  /** กลีบดอกไม้รูปหยด 12×16 */
  petal: "amb_petal",
  /** ใบไม้เล็กมีเส้นกลาง 12×18 */
  leaf: "amb_leaf",
  /** ก้อนเงาเมฆ 256×256 ขอบนุ่มมาก รูปไม่กลมเป๊ะ (รวมวงกลมนุ่มหลายวง) */
  cloud: "amb_cloud",
  /** ก้อนหมอก/ละออง 64px นุ่ม */
  mist: "amb_mist",
  /** ประกายผิวน้ำแบบเส้นสั้นแนวนอน 24×6 นุ่ม */
  glint: "amb_glint",
} as const;

type Ctx = CanvasRenderingContext2D;

/** ไล่จางแบบเกาส์ที่ถึง 0 พอดีที่ขอบ (ไม่มีขอบแข็ง) · a = ความทึบกลาง · k = ความชัน */
function softStops(g: CanvasGradient, a: number, k = 3.2, n = 10): void {
  const e = Math.exp(-k);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const f = i === n ? 0 : (Math.exp(-k * t * t) - e) / (1 - e);
    g.addColorStop(t, `rgba(255,255,255,${(a * f).toFixed(4)})`);
  }
}

/** วงกลมนุ่ม 1 วง (ขาว) */
function softBlob(c: Ctx, x: number, y: number, r: number, a: number, k = 3.2): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  softStops(g, a, k);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** ตัดขอบให้จางเป็น 0 ก่อนถึงขอบ canvas (กันเห็นมุมสี่เหลี่ยม) · inner/outer เป็นสัดส่วนของรัศมีครึ่งภาพ */
function edgeMask(c: Ctx, w: number, h: number, inner: number, outer: number): void {
  const r = Math.min(w, h) / 2;
  const g = c.createRadialGradient(w / 2, h / 2, r * inner, w / 2, h / 2, r * outer);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.5, "rgba(0,0,0,0.55)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.globalCompositeOperation = "destination-in";
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "source-over";
}

/** สุ่มแบบกำหนดเมล็ด (ภาพเหมือนเดิมทุกครั้ง) */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function mk(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void): void {
  if (scene.textures.exists(key)) return;
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const c = cv.getContext("2d");
  if (!c) return;
  draw(c);
  scene.textures.addCanvas(key, cv)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

/** เมฆย้อมสีไว้ในภาพ สำหรับ Canvas renderer (setTint ใช้ไม่ได้ → เมฆขาวกลายเป็นหมอกสว่าง) · 256px สร้างครั้งเดียวต่อสี · คืนคีย์ */
export function ambCloudTinted(scene: Phaser.Scene, tint: number): string {
  const key = `${AMB_TEX.cloud}_${(tint & 0xffffff).toString(16).padStart(6, "0")}`;
  if (scene.textures.exists(key)) return key;
  if (!scene.textures.exists(AMB_TEX.cloud)) return AMB_TEX.cloud;
  const src = scene.textures.get(AMB_TEX.cloud).getSourceImage() as CanvasImageSource;
  mk(scene, key, 256, 256, (c) => {
    c.drawImage(src, 0, 0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = `#${(tint & 0xffffff).toString(16).padStart(6, "0")}`;
    c.fillRect(0, 0, 256, 256);
    c.globalCompositeOperation = "source-over";
  });
  return scene.textures.exists(key) ? key : AMB_TEX.cloud;
}

/** สร้างทุก texture ถ้ายังไม่มี (เรียกซ้ำได้ · ไม่ลบตอนออกแมพ ใช้ต่อทั้งเกม) */
export function ensureAmbTextures(scene: Phaser.Scene): void {
  // แสงกลม: กลางสว่าง หางยาวนุ่ม (k ต่ำ = หางยาว)
  mk(scene, AMB_TEX.glow, 128, 128, (c) => softBlob(c, 64, 64, 63.5, 1, 2.6));

  // จุดนุ่ม: แกนทึบเล็กน้อยแล้วจาง
  mk(scene, AMB_TEX.dot, 16, 16, (c) => {
    const g = c.createRadialGradient(8, 8, 0, 8, 8, 7.8);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.3, "rgba(255,255,255,0.9)");
    g.addColorStop(0.6, "rgba(255,255,255,0.4)");
    g.addColorStop(0.85, "rgba(255,255,255,0.1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 16, 16);
  });

  // ประกาย 4 แฉก: แฉกบางเรียวไล่จาง + แกนนุ่ม
  mk(scene, AMB_TEX.star, 16, 16, (c) => {
    const g = c.createRadialGradient(8, 8, 0, 8, 8, 8);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.75)");
    g.addColorStop(0.75, "rgba(255,255,255,0.25)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(8, 0.3);
    c.quadraticCurveTo(8.6, 7.4, 15.7, 8);
    c.quadraticCurveTo(8.6, 8.6, 8, 15.7);
    c.quadraticCurveTo(7.4, 8.6, 0.3, 8);
    c.quadraticCurveTo(7.4, 7.4, 8, 0.3);
    c.closePath();
    c.fill();
    softBlob(c, 8, 8, 4, 0.9, 2.4);
  });

  // กลีบรูปหยด: ปลายแหลมบน ก้นมน · ไล่ขาว→เทาอ่อน
  mk(scene, AMB_TEX.petal, 12, 16, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 16);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(214,214,214,1)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(6, 0.6);
    c.quadraticCurveTo(11.4, 6.5, 11.4, 10.4);
    c.arc(6, 10.4, 5.4, 0, Math.PI);
    c.quadraticCurveTo(0.6, 6.5, 6, 0.6);
    c.closePath();
    c.fill();
    // ไฮไลต์นุ่มกลางกลีบ
    softBlob(c, 5, 9, 3.5, 0.35);
  });

  // ใบไม้: แหลมหัวท้าย · ซีกซ้ายสว่างกว่า · เส้นกลางเทา
  mk(scene, AMB_TEX.leaf, 12, 18, (c) => {
    const g = c.createLinearGradient(0, 0, 12, 0);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(205,205,205,1)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(6, 0.5);
    c.quadraticCurveTo(12.2, 7, 6, 17.5);
    c.quadraticCurveTo(-0.2, 7, 6, 0.5);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(140,140,140,0.9)";
    c.lineWidth = 1;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(6, 2);
    c.quadraticCurveTo(6.4, 9, 6, 16.5);
    c.stroke();
  });

  // เงาเมฆ: วงนุ่มหลายวงซ้อน (ทับแบบ source-over alpha ไม่เกิน 1) แล้วตัดขอบให้เป็น 0 ก่อนถึงขอบภาพ
  // แกนทึบแบน + ก้อนย่อยชัน (k สูง) ยื่นออกรอบ ๆ = ขอบเป็นปุ่มปมแบบเงาเมฆในภาพตัวอย่าง
  mk(scene, AMB_TEX.cloud, 256, 256, (c) => {
    const r = rng(0x5c1a7);
    softBlob(c, 128, 128, 84, 0.7, 2.4);
    for (let i = 0; i < 14; i++) {
      const ang = r() * Math.PI * 2;
      const d = 22 + r() * 30;
      const x = 128 + Math.cos(ang) * d * 1.15;   // ยืดแนวนอนเล็กน้อย
      const y = 128 + Math.sin(ang) * d * 0.85;
      const rad = 30 + r() * 28;
      softBlob(c, x, y, Math.min(rad, 124 - Math.hypot(x - 128, y - 128)), 0.45 + r() * 0.2, 3.6);
    }
    edgeMask(c, 256, 256, 0.6, 0.98);
  });

  // หมอก: ก้อนนุ่มไม่กลมเป๊ะ จางมาก
  mk(scene, AMB_TEX.mist, 64, 64, (c) => {
    const r = rng(0x3a11);
    softBlob(c, 32, 32, 26, 0.6, 2.2);
    for (let i = 0; i < 4; i++) {
      const ang = r() * Math.PI * 2;
      const d = 5 + r() * 7;
      softBlob(c, 32 + Math.cos(ang) * d, 32 + Math.sin(ang) * d, 13 + r() * 6, 0.35 + r() * 0.15, 2.4);
    }
    edgeMask(c, 64, 64, 0.4, 0.97);
  });

  // ประกายผิวน้ำ: วงรีนุ่มแนวนอน (ขอบ/มุมเป็น 0)
  mk(scene, AMB_TEX.glint, 24, 6, (c) => {
    c.save();
    c.translate(12, 3);
    c.scale(11.8, 2.9);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    softStops(g, 1, 2.8);
    c.fillStyle = g;
    c.fillRect(-1.1, -1.1, 2.2, 2.2);
    c.restore();
  });
}
