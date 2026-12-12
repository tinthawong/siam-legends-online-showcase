// หน้าเก็บหลักฐานบนมือถือจริงโดยไม่ต้องใช้ DevTools: /texprobe.html
// ตรวจสิ่งที่ต้องสงสัยกรณีตัวละครสีเพี้ยน/เป็นขยะ:
//  ก) canvas อ่านพิกเซลกลับตรงไหม (alpha / เบราว์เซอร์สุ่มค่า)  ข) ภาพต้นฉบับถอดรหัส 2 ทางตรงกันไหม
//  ค) texture ที่ recolorSprite สร้างแล้วขึ้นจอ (GPU) ตรงกับพิกเซลบน canvas (CPU) ไหม
//  ง) ยังตรงอยู่ไหมเมื่อมี texture จำนวนมากแบบผู้เล่นหลายคน / สร้างระหว่างที่ฉากกำลังวาด
// ไม่แตะโค้ดเกม ใช้ recolorSprite ตัวจริง ผลพิมพ์เป็นข้อความในหน้า
import Phaser from "phaser";
import { HAIR_COLORS, EYE_COLORS, type Gender, type Look } from "../../../shared/appearance";
import { recolorSprite } from "../recolor";

const DIRS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
const CELL = 52;
const ROWS = 14;
const $ = (id: string) => document.getElementById(id)!;
const lines: string[] = [];
const say = (s: string) => { lines.push(s); $("report").textContent = lines.join("\n"); };
let failures = 0;
const check = (ok: boolean, name: string, info = "") => { if (!ok) failures++; say(`${ok ? "ผ่าน" : "ไม่ผ่าน"}  ${name}${info ? "  " + info : ""}`); };

function canvasReadback() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 8;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  const probe = (r: number, gg: number, b: number, a: number) => { g.clearRect(0, 0, 8, 8); g.fillStyle = `rgba(${r},${gg},${b},${a})`; g.fillRect(0, 0, 8, 8); return Array.from(g.getImageData(3, 3, 1, 1).data); };
  const o1 = probe(10, 20, 30, 1), o2 = probe(10, 20, 30, 1), o3 = probe(10, 20, 30, 1);
  check(o1.join() === "10,20,30,255" && o2.join() === o1.join() && o3.join() === o1.join(), "ก1 พิกเซลทึบอ่านกลับตรงเป๊ะและไม่สุ่ม (กัน anti-fingerprint)", `ได้ ${o1.join(",")}`);
  const h = probe(200, 100, 50, 0.5);
  check(Math.abs(h[3] - 128) <= 2 && Math.abs(h[0] - 200) <= 4 && Math.abs(h[1] - 100) <= 4 && Math.abs(h[2] - 50) <= 4, "ก2 พิกเซลโปร่งครึ่งหนึ่ง (premultiplied) อ่านกลับใกล้ค่าเดิม", `ได้ ${h.join(",")} ต้องการ ~200,100,50,128`);
  const src = new Uint8ClampedArray([12, 200, 99, 255, 255, 0, 0, 255]);
  g.clearRect(0, 0, 8, 8); g.putImageData(new ImageData(src, 2, 1), 0, 0);
  const rt = Array.from(g.getImageData(0, 0, 2, 1).data);
  check(rt.join() === Array.from(src).join(), "ก3 putImageData → getImageData ได้ค่าเดิม (ช่องสี RGBA ไม่สลับ)", `ได้ ${rt.join(",")}`);
}

async function decodePaths(img: HTMLImageElement, url: string) {
  const a = document.createElement("canvas"); a.width = img.width; a.height = img.height;
  const ga = a.getContext("2d", { willReadFrequently: true })!; ga.drawImage(img, 0, 0);
  const da = ga.getImageData(0, 0, a.width, a.height).data;
  const bmp = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const b = document.createElement("canvas"); b.width = img.width; b.height = img.height;
  const gb = b.getContext("2d", { willReadFrequently: true })!; gb.drawImage(bmp, 0, 0);
  const db = gb.getImageData(0, 0, b.width, b.height).data;
  let bad = 0;
  for (let i = 0; i < da.length; i += 4) if (da[i + 3] === 255 && db[i + 3] === 255 && (Math.abs(da[i] - db[i]) > 2 || Math.abs(da[i + 1] - db[i + 1]) > 2 || Math.abs(da[i + 2] - db[i + 2]) > 2)) bad++;
  return bad;
}

class ProbeScene extends Phaser.Scene {
  looks: Look[] = [];
  expected = new Map<string, HTMLCanvasElement>();   // key ของ texture → canvas ที่ใส่เข้า texture (ค่าฝั่ง CPU)
  placed: { key: string; x: number; y: number }[] = [];
  constructor() { super("probe"); }
  preload() { for (const g of ["male", "female"] as Gender[]) for (const d of DIRS) this.load.image(`base_${g}_${d}`, `sprites/base-${g}/${d}.png`); }
  create() { this.run().catch((e) => { failures++; say("!! ข้อผิดพลาด: " + String(e && (e as Error).stack || e)); this.finish(); }); }
  async run() {
    this.cameras.main.setBackgroundColor("rgb(255,0,255)");
    const hairs = Object.keys(HAIR_COLORS), eyes = Object.keys(EYE_COLORS);
    for (const g of ["male", "female"] as Gender[]) for (let i = 0; i < 6; i++) this.looks.push({ gender: g, hair: hairs[i % hairs.length], eyes: eyes[(i * 5 + (g === "male" ? 0 : 2)) % eyes.length] });
    const base = this.textures.get("base_male_south").getSourceImage() as HTMLImageElement;
    say(`ข1 ภาพต้นฉบับ: ${base.width}×${base.height} complete=${base.complete}`);
    check((await decodePaths(base, "sprites/base-male/south.png")) === 0, "ข2 ภาพต้นฉบับถอดรหัส 2 ทาง (drawImage / createImageBitmap ไม่ premultiply) พิกเซลทึบตรงกัน");
    const gl = (this.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
    if (!gl) { say("ไม่มี WebGL (ใช้ Canvas) → ข้อ ค/ง ข้าม"); this.finish(); return; }
    this.game.canvas.addEventListener("webglcontextlost", () => { say("!! WebGL context lost"); failures++; });
    this.game.canvas.addEventListener("webglcontextrestored", () => say("!! WebGL context restored"));
    // ค) สร้าง texture แล้วสร้างสไปรต์ทันทีในจังหวะเดียวกัน (เหมือนผู้เล่นเข้าจอ)
    this.looks.forEach((look, row) => this.addLook(look, row));
    await this.frame(2);
    this.compare("ค1 สร้าง texture แล้ววาดทันที (12 รูปลักษณ์ x 8 ทิศ)");
    // ง1) texture เพิ่มอีก 3000 ภาพ (ประมาณผู้เล่นหลายคนที่รูปลักษณ์ต่างกัน) แล้ววัดของเดิมอีกรอบ
    const keys = [...this.expected.keys()];
    const t0 = performance.now();
    for (let i = 0; i < 3000; i++) {
      const src = this.expected.get(keys[i % keys.length])!;
      const c = document.createElement("canvas"); c.width = src.width; c.height = src.height; c.getContext("2d")!.drawImage(src, 0, 0);
      this.textures.addImage(`extra_${i}`, c as unknown as HTMLImageElement);
    }
    say(`    สร้าง texture เพิ่ม 3000 ภาพ ใช้เวลา ${Math.round(performance.now() - t0)} ms`);
    for (let i = 0; i < 3000; i += 7) this.add.image(-100, -100, `extra_${i}`);   // บังคับอัปโหลดขึ้น GPU (อยู่นอกจอ)
    await this.frame(2);
    this.compare("ง1 หลังมี texture เพิ่ม 3000 ภาพ ภาพเดิมยังตรง");
    // ง2) สร้างรูปลักษณ์ใหม่ระหว่างที่ฉากกำลังวาด (ทีละทิศต่อเฟรม)
    for (const look of [{ gender: "male", hair: "silver", eyes: "violet" }, { gender: "female", hair: "blonde", eyes: "gold" }] as Look[]) {
      this.looks.push(look);
      const row = this.looks.length - 1;
      for (let d = 0; d < 8; d++) { this.addLook(look, row, d); await this.frame(1); }
    }
    await this.frame(2);
    this.compare("ง2 สร้างรูปลักษณ์ใหม่ระหว่างฉากกำลังวาด");
    this.finish();
  }
  frame(n: number) {
    return new Promise<void>((res) => {
      let k = 0;
      const h = () => { if (++k >= n) { this.game.events.off(Phaser.Core.Events.POST_RENDER, h); res(); } };
      this.game.events.on(Phaser.Core.Events.POST_RENDER, h);
    });
  }
  addLook(look: Look, row: number, only?: number) {
    DIRS.forEach((d, col) => {
      if (only !== undefined && col !== only) return;
      const key = `look_${row}_${d}`;
      const src = this.textures.get(`base_${look.gender}_${d}`).getSourceImage() as HTMLImageElement;
      const cv = recolorSprite(src, look);
      this.textures.addImage(key, cv as unknown as HTMLImageElement);
      this.expected.set(key, cv);
      const x = col * CELL + 2, y = row * CELL + 2;
      this.add.image(x, y, key).setOrigin(0, 0);
      this.placed.push({ key, x, y });
    });
  }
  /** อ่านพิกเซลจาก GPU (gl.readPixels) เทียบกับ canvas ของทุกภาพ: นับพิกเซลทึบที่สีไม่ตรง */
  compare(name: string) {
    const gl = (this.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    const buf = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    const scale = W / this.scale.width;
    let imgs = 0, badImgs = 0, badPx = 0, totalPx = 0;
    const worst: string[] = [];
    for (const p of this.placed) {
      const cv = this.expected.get(p.key)!, d = cv.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, cv.width, cv.height).data;
      let bad = 0, tot = 0;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
        const o = (y * cv.width + x) * 4;
        if (d[o + 3] !== 255) continue;
        const gx = Math.round((p.x + x) * scale), gy = H - 1 - Math.round((p.y + y) * scale), q = (gy * W + gx) * 4;
        tot++;
        if (Math.abs(buf[q] - d[o]) > 3 || Math.abs(buf[q + 1] - d[o + 1]) > 3 || Math.abs(buf[q + 2] - d[o + 2]) > 3) bad++;
      }
      imgs++; totalPx += tot; badPx += bad;
      if (tot && bad / tot > 0.05) { badImgs++; if (worst.length < 6) worst.push(`${p.key}:${bad}/${tot}`); }
    }
    check(badImgs === 0, name, `ภาพที่ไม่ตรง ${badImgs}/${imgs} · พิกเซลไม่ตรง ${badPx}/${totalPx}${worst.length ? " · ตัวอย่าง " + worst.join(" ") : ""}`);
  }
  finish() {
    const v = $("verdict");
    v.textContent = failures ? `ผล: พบความผิดปกติ ${failures} ข้อ (ดูบรรทัด "ไม่ผ่าน")` : "ผล: ผ่านทุกข้อ (เครื่องนี้ texture ตัวละครปกติ)";
    v.className = failures ? "bad" : "ok";
    (window as unknown as { __probeDone: number }).__probeDone = failures;
  }
}

function envInfo(game: Phaser.Game) {
  const r = game.renderer as Phaser.Renderer.WebGL.WebGLRenderer, gl = r.gl;
  say(`เบราว์เซอร์: ${navigator.userAgent}`);
  say(`จอ: ${screen.width}x${screen.height} dpr=${devicePixelRatio}`);
  say(`renderer: ${gl ? "WEBGL" : "CANVAS"}`);
  if (gl) {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    say(`GPU: ${ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) + " / " + gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "(เบราว์เซอร์ซ่อน)"}`);
    say(`GL: ${gl.getParameter(gl.VERSION)} · MAX_TEXTURE_SIZE=${gl.getParameter(gl.MAX_TEXTURE_SIZE)} · image units=${gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)} · Phaser maxTextures=${r.maxTextures} · drawingBuffer=${gl.drawingBufferWidth}x${gl.drawingBufferHeight}`);
  }
}

let game: Phaser.Game | null = null;
function run() {
  lines.length = 0; failures = 0;
  $("verdict").textContent = "กำลังตรวจ…"; $("verdict").className = "";
  game?.destroy(true); $("view").innerHTML = "";
  canvasReadback();
  game = new Phaser.Game({ type: Phaser.AUTO, parent: "view", width: 8 * CELL + 4, height: ROWS * CELL + 4, pixelArt: true, backgroundColor: "#ff00ff", render: { preserveDrawingBuffer: true }, scale: { mode: Phaser.Scale.NONE }, scene: [ProbeScene], callbacks: { postBoot: envInfo } });
}

// ---- ปุ่ม "ทดสอบ preFX": เอฟเฟกต์ของตัวผู้เล่นที่เคยใช้ preFX (addGlow ทองตอนเลเวลอัป, ColorMatrix แดงตอนโดนตี) เทียบกับ tint ธรรมดา โดยอ่านพิกเซลจาก GPU ----
class FxScene extends Phaser.Scene {
  constructor() { super("fx"); }
  preload() { this.load.image("base_male_south", "sprites/base-male/south.png"); }
  async create() {
    try { await this.run(); } catch (e) { failures++; say("!! ข้อผิดพลาด: " + String((e as Error)?.stack ?? e)); }
    const v = $("verdict");
    v.textContent = failures ? `ผล preFX: พบความผิดปกติ ${failures} ข้อ` : "ผล preFX: ผ่านทุกข้อ (GPU เครื่องนี้วาด preFX ถูก)";
    v.className = failures ? "bad" : "ok";
  }
  frame() { return new Promise<void>((res) => this.game.events.once(Phaser.Core.Events.POST_RENDER, () => res())); }
  async run() {
    const gl = (this.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
    if (!gl) { say("ไม่มี WebGL → ข้ามการทดสอบ preFX"); return; }
    this.cameras.main.setBackgroundColor("rgb(255,0,255)");
    const src = this.textures.get("base_male_south").getSourceImage() as HTMLImageElement;
    const cv = recolorSprite(src, { gender: "male", hair: "black", eyes: "grey" });
    this.textures.addImage("probe_me", cv as unknown as HTMLImageElement);
    const W = src.width, H = src.height, K = 0.45, pad = 20, xs = [0, 1, 2, 3].map((i) => pad + i * (W + 2 * pad)), y = pad;
    const mk = (i: number) => this.add.image(xs[i], y, "probe_me").setOrigin(0, 0);
    mk(0);                                                                            // 0 = ปกติ
    const glow = mk(1); glow.preFX?.addGlow(0xffd84a, 3, 0, false, 0.1, 12);         // 1 = addGlow ทอง (ของเดิม)
    const cm = mk(2); cm.preFX?.addColorMatrix().set([1 - K, 0, 0, 0, 255 * K, 0, 1 - K / 2, 0, 0, 0, 0, 0, 1 - K / 2, 0, 0, 0, 0, 0, 1, 0]);   // 2 = ColorMatrix แดง (ของเดิม)
    mk(3).setTint(Phaser.Display.Color.GetColor(255, Math.round(255 * (1 - K / 2)), Math.round(255 * (1 - K / 2))));                              // 3 = tint แดง (ของใหม่)
    await this.frame(); await this.frame();
    const bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight, scale = bw / this.scale.width, buf = new Uint8Array(bw * bh * 4);
    gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    const d = cv.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H).data;
    const px = (i: number, x: number, yy: number) => { const gx = Math.round((xs[i] + x) * scale), gy = bh - 1 - Math.round((y + yy) * scale), q = (gy * bw + gx) * 4; return [buf[q], buf[q + 1], buf[q + 2]]; };
    const test = (i: number, exp: (c: number[]) => number[], tol: number) => {
      let bad = 0, tot = 0, worst = 0;
      for (let yy = 0; yy < H; yy++) for (let x = 0; x < W; x++) {
        const o = (yy * W + x) * 4; if (d[o + 3] !== 255) continue;
        const e = exp([d[o], d[o + 1], d[o + 2]]), g = px(i, x, yy), dif = Math.max(Math.abs(e[0] - g[0]), Math.abs(e[1] - g[1]), Math.abs(e[2] - g[2]));
        tot++; worst = Math.max(worst, dif); if (dif > tol) bad++;
      }
      return { bad, tot, worst };
    };
    const rep = (name: string, r: { bad: number; tot: number; worst: number }) => check(r.bad / r.tot < 0.02, name, `พิกเซลไม่ตรง ${r.bad}/${r.tot} · ต่างสูงสุด ${r.worst}`);
    rep("พ1 สไปรต์ปกติ (ไม่มี FX) ตรงกับ canvas", test(0, (c) => c, 3));
    rep("พ2 ColorMatrix แดง (preFX เดิม) ตรงสูตร R'=(1-k)R+255k, G/B x(1-k/2)", test(2, (c) => [(1 - K) * c[0] + 255 * K, (1 - K / 2) * c[1], (1 - K / 2) * c[2]].map((v) => Math.min(255, Math.round(v))), 8));
    rep("พ3 tint แดง (วิธีใหม่) ตรงสูตร G/B x(1-k/2)", test(3, (c) => [c[0], Math.round(c[1] * (1 - K / 2)), Math.round(c[2] * (1 - K / 2))], 8));
    rep("พ4 addGlow ทอง (preFX เดิม): เนื้อตัวต้องไม่เปลี่ยนสี (เรืองแค่ขอบ)", test(1, (c) => c, 24));
    let gold = 0; for (let yy = -8; yy < H + 8; yy++) for (let x = -8; x < W + 8; x++) { if (x >= 0 && x < W && yy >= 0 && yy < H && d[(yy * W + x) * 4 + 3] === 255) continue; const g = px(1, x, yy); if (g[0] > 200 && g[1] > 140 && g[2] < 150) gold++; }
    say(`    (ข้อมูล) พิกเซลทองรอบตัวของ addGlow: ${gold} จุด (0 = ไม่เห็นออร่าเลย)`);
  }
}
function runFx() {
  lines.length = 0; failures = 0;
  $("verdict").textContent = "กำลังตรวจ preFX…"; $("verdict").className = "";
  game?.destroy(true); $("view").innerHTML = "";
  game = new Phaser.Game({ type: Phaser.AUTO, parent: "view", width: 4 * (48 + 40) + 4, height: 100, pixelArt: true, backgroundColor: "#ff00ff", render: { preserveDrawingBuffer: true }, scale: { mode: Phaser.Scale.NONE }, scene: [FxScene], callbacks: { postBoot: envInfo } });
}
$("fx").addEventListener("click", runFx);
$("rerun").addEventListener("click", run);
$("copy").addEventListener("click", () => {
  void navigator.clipboard?.writeText(lines.join("\n")).then(() => { $("copy").textContent = "คัดลอกแล้ว"; }, () => { $("copy").textContent = "คัดลอกไม่ได้ (แคปจอแทน)"; });
});
run();
