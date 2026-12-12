// ตัวเลขดาเมจแบบพิกเซล (ไฟล์ผู้ใช้ crit_phaser.js · 2026-10-19): ตีปกติ = เลขพิกเซลขาว · คริ = ดาวระเบิดพิกเซล 14 แฉก + เลขทอง
// ใช้กับชนิด "hit" และ "crit" (ชนิดอื่นใช้ damageFx.ts เดิม) · วาดด้วยโค้ดล้วน (ตาราง 5×7) · เก็บภาพต่อค่าไว้ใช้ซ้ำ (ไม่สร้างใหม่ทุกครั้งที่ตี)
// ขนาดบนจอปรับตามจอแบบเดียวกับ damageFx (stageScale) · จอสั่นตามตัวเลือกในตั้งค่า (critShakeOn) · ผู้เล่นอื่น = เงียบ
import Phaser from "phaser";
import { stageScale } from "./damageFx";

const GL: Record<string, string[]> = { "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"], "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"], "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"], "3": ["01110", "10001", "00001", "00110", "00001", "10001", "01110"], "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"], "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"], "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"], "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"], "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"], "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"], ",": ["00000", "00000", "00000", "00000", "00110", "00100", "01000"] };
interface Pal { hi: string; mid: string; lo: string; line: string }
const GOLD: Pal = { hi: "#fff4a8", mid: "#ffd23a", lo: "#f09a1c", line: "#4a1a06" }, WHITE: Pal = { hi: "#ffffff", mid: "#f2f2f2", lo: "#c9c9c9", line: "#161616" };

function pixText(str: string, c: Pal): HTMLCanvasElement {
  const adv = 7, W = str.length * adv - 1 + 2, H = 9, g: number[][] = [];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill(0));
  [...str].forEach((ch, i) => { const r = GL[ch] ?? GL["0"]; for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (r[y][x] === "1") { g[y + 1][1 + i * adv + x] = 1; g[y + 1][1 + i * adv + x + 1] = 1; } });
  const cv = document.createElement("canvas"); cv.width = W + 2; cv.height = H + 3; const t = cv.getContext("2d")!;
  const on = (x: number, y: number) => y >= 0 && y < H && x >= 0 && x < W && g[y][x] === 1;
  for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
    let near = false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (on(x + dx, y + dy)) near = true;
    if (near && !on(x, y)) { t.fillStyle = c.line; t.fillRect(x + 1, y + 1, 1, 1); }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x]) { t.fillStyle = y <= 2 ? c.hi : y <= 5 ? c.mid : c.lo; t.fillRect(x + 1, y + 1, 1, 1); }
  // แถวเงาใต้ขอบ
  const d = t.getImageData(0, 0, cv.width, cv.height), o = t.createImageData(cv.width, cv.height);
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    const i = (y * cv.width + x) * 4;
    if (d.data[i + 3]) { o.data[i] = d.data[i]; o.data[i + 1] = d.data[i + 1]; o.data[i + 2] = d.data[i + 2]; o.data[i + 3] = 255; }
    else if (y > 0 && d.data[((y - 1) * cv.width + x) * 4 + 3] && d.data[((y - 1) * cv.width + x) * 4] < 120) { o.data[i] = 40; o.data[i + 1] = 14; o.data[i + 2] = 4; o.data[i + 3] = 255; }
  }
  t.putImageData(o, 0, 0);
  return cv;
}
function pixBurst(n: number, spikes: number): HTMLCanvasElement {
  const cv = document.createElement("canvas"); cv.width = cv.height = n;
  const layer = (sc: number, col: string, dy: number) => {
    const l = document.createElement("canvas"); l.width = l.height = n; const t = l.getContext("2d")!, c = n / 2; t.beginPath();
    for (let i = 0; i < spikes * 2; i++) { const a = (Math.PI * i) / spikes - Math.PI / 2, r = (i % 2 ? 0.6 : i % 4 === 0 ? 1 : 0.88) * c * 0.96 * sc; const x = c + r * Math.cos(a), y = c + dy + r * Math.sin(a); if (i) t.lineTo(x, y); else t.moveTo(x, y); }
    t.closePath(); t.fillStyle = col; t.fill();
    const d = t.getImageData(0, 0, n, n); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0; t.putImageData(d, 0, 0);
    return l;
  };
  const t = cv.getContext("2d")!;
  t.drawImage(layer(1, "#3a0c04", 2), 0, 0); t.drawImage(layer(1, "#9a1e0c", 0), 0, 0); t.drawImage(layer(0.9, "#e23a22", 0), 0, 0);
  t.drawImage(layer(0.72, "#ff7a2e", 0), 0, 0); t.drawImage(layer(0.48, "#ffb13a", 0), 0, 0);
  return cv;
}
function critCanvas(str: string): HTMLCanvasElement {
  const N = Math.max(40, str.length * 7 + 16), cv = document.createElement("canvas"); cv.width = cv.height = N; const t = cv.getContext("2d")!;
  t.drawImage(pixBurst(N, 14), 0, 0); const tx = pixText(str, GOLD);
  t.drawImage(tx, Math.round((N - tx.width) / 2), Math.round((N - tx.height) / 2) - 1);
  return cv;
}

/** ภาพต่อค่า (key = ชนิด+ตัวเลข) เก็บไว้ใช้ซ้ำ · เกินเพดาน = ลบที่เก่าสุด */
const CACHE_MAX = 160;
const cacheOrder: string[] = [];
function texOf(scene: Phaser.Scene, str: string, crit: boolean): string {
  const key = `pxd_${crit ? "c" : "n"}_${str}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.addCanvas(key, crit ? critCanvas(str) : pixText(str, WHITE));
  tex?.setFilter(Phaser.Textures.FilterMode.NEAREST);
  cacheOrder.push(key);
  while (cacheOrder.length > CACHE_MAX) { const old = cacheOrder.shift()!; if (scene.textures.exists(old)) scene.textures.remove(old); }
  return key;
}
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/** เลขดาเมจพิกเซลที่ตำแหน่งโลก (x, y) · quiet = ไม่สั่นจอ (เลขของคนอื่น) */
export function spawnPixDamage(scene: Phaser.Scene, value: number, crit: boolean, x: number, y: number, o: { quiet?: boolean; onDone?: () => void } = {}): boolean {
  let key: string;
  try { key = texOf(scene, fmt(value), crit); } catch { return false; }
  const cam = scene.cameras.main;
  // ขนาด: ต้นฉบับ ×2 (ปกติ) / ×3 (คริ) บนจอใหญ่ · ย่อตามจอเหมือน damageFx (stageScale 0.28–0.62 → 0.45–1)
  const desk = matchMedia("(pointer: fine) and (min-width: 900px)").matches;   // คอม: ใหญ่ขึ้น 1.6 เท่า (ผู้ใช้สั่ง 2026-10-19) · มือถือคงเดิม
  const k = (stageScale() / 0.62) * (desk ? 1.6 : 1) / (cam.zoom || 1);
  const sc = (crit ? 3 : 2) * k;
  const img = scene.add.image(x, y, key).setDepth(100000);
  img.once(Phaser.GameObjects.Events.DESTROY, () => o.onDone?.());
  if (!crit) {
    img.setScale(sc);
    scene.tweens.add({ targets: img, y: y - 46 * k, alpha: 0, duration: 900, ease: "Cubic.easeOut", onComplete: () => img.destroy() });
    return true;
  }
  img.setScale(sc * 0.2).setAngle(-8);
  scene.tweens.chain({
    targets: img,
    tweens: [
      { scale: sc * 1.45, angle: 3, duration: 150, ease: "Back.easeOut" },
      { scale: sc, angle: 0, duration: 120 },
      { y: y - 70 * k, alpha: 0, delay: 350, duration: 700, ease: "Cubic.easeIn" },
    ],
    onComplete: () => img.destroy(),
  });
  // ไม่สั่นจอตอนคริ (ผู้ใช้สั่ง 2026-10-19 · ทั้งมือถือและคอม)
  return true;
}
