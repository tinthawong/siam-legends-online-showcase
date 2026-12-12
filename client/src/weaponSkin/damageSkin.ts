// เลขดาเมจชุดสกินอาวุธ (พอร์ตจาก DamageSkinFx ในดีไซน์ผู้ใช้ mall_gun.html) — ฟอนต์พิกเซล 5×7 ตัวหนา ไล่สี 3 แถบ + ขอบ + เงา · อนุภาคตามธีม
// ความหมายคงเดิม: คริ = ใหญ่ + เด้ง + รัศมี · ฮีล/พลาด ไม่ใช้สกิน (ใช้เลขเดิมของเกม) — ผู้เรียกส่งเฉพาะตีโดน/คริ
// ขนาด: 1 พิกเซลฟอนต์ = 1 พิกเซลโลก (อัตราเดียวกับตัวละคร) · ทุกอย่างเป็นภาพ ไม่ตัดสินอะไร
import Phaser from "phaser";

type RGB = readonly [number, number, number];
/** bub = ตัวอ้วนเด้ง (ดีไซน์ bub_rainbow): หลักคู่/คี่สูงต่ำสลับ · สีต่อหลักจาก dg วนไป · ไฮไลต์ขาวมุมบนซ้าย (ใช้ทั้งเลขปกติและคริ) */
/** rb = ไล่สีรุ้ง 7 แถบตามแถวพิกเซล (ดีไซน์ rainbow_holo · ทั้งเลขปกติและคริ) */
type GlyphPal = { top: RGB; bot: RGB; out: RGB; bub?: boolean; dg?: readonly RGB[]; rb?: boolean; o2?: RGB };   // o2 = ขอบชั้นนอกอีกวง (อัสนีบาต: ขอบทองตอนคริ)
/** critFx = ลายหลังเลขคริ (แทนรัศมี 10 แฉก): claw = รอยเล็บสิงห์ 3 เส้นเฉียง
 *  thunder = อัสนีบาตจ้าวหอคอย (tower_top1_thunder_skin_pack 2026-11-27 · DamageSkinFx cs:"thunder"): ฟ้าผ่ากลางเลข 3 สาย · จอวาบ · วงคลื่นไฟฟ้า 2 วง · ไฟฟ้าวิ่งรอบเลข · ประกาย 12 แฉก · เลขสั่นและอยู่นานขึ้น
 *  wave = คลื่นมหานที (แพ็ก update_20261203 skin_wave_reward DamageSkinFx cs:"wave"): เลขไถลเข้าบนยอดคลื่น · คลื่นยักษ์ม้วนหลังเลข · เสาน้ำพุ่ง · เกลียวน้ำ/วงระลอก/ฝนละออง · อยู่ 1.75 วิ (drawWaveBack / drawWaveFront)
 *  ลอยกระทง (engine.js แพ็ก 2026-11-17 _critBack): fullmoon = จันทร์เต็มดวงหลังเลข · lantern = โคมลอยพุ่งเหนือเลข · marigold = ดาวเรืองบานรอบเลข · ripple = ระลอกน้ำใต้เลข · krathong = กระทงจุดเทียนรองใต้เลข */
export type CritFx = "thunder" | "wave" | "claw" | "fullmoon" | "lantern" | "marigold" | "ripple" | "krathong";
export interface Skin { top: RGB; bot: RGB; out: RGB; ck: RGB; cb: RGB; co: RGB; sp: string | null; pal?: [RGB, RGB, RGB, RGB]; bub?: boolean; dg?: readonly RGB[]; rb?: boolean; critFx?: CritFx; o2?: RGB }
const RB7: readonly RGB[] = [[255, 70, 70], [255, 150, 50], [255, 225, 70], [90, 220, 110], [70, 170, 255], [110, 100, 255], [200, 100, 240]];
const F = (rows: string[]) => rows.join("");
const G: Record<string, string> = {
  "0": F(["01110", "10001", "10011", "10101", "11001", "10001", "01110"]), "1": F(["00100", "01100", "00100", "00100", "00100", "00100", "01110"]),
  "2": F(["01110", "10001", "00001", "00010", "00100", "01000", "11111"]), "3": F(["11110", "00001", "00001", "01110", "00001", "00001", "11110"]),
  "4": F(["00010", "00110", "01010", "10010", "11111", "00010", "00010"]), "5": F(["11111", "10000", "11110", "00001", "00001", "10001", "01110"]),
  "6": F(["00110", "01000", "10000", "11110", "10001", "10001", "01110"]), "7": F(["11111", "00001", "00010", "00100", "01000", "01000", "01000"]),
  "8": F(["01110", "10001", "10001", "01110", "10001", "10001", "01110"]), "9": F(["01110", "10001", "10001", "01111", "00001", "00010", "01100"]),
  ",": F(["00000", "00000", "00000", "00000", "00100", "00100", "01000"]),
};
export const DAMAGE_SKINS: Record<string, Skin> = {
  lacquer: { top: [255, 238, 170], bot: [236, 170, 50], out: [120, 24, 28], ck: [255, 250, 210], cb: [255, 200, 60], co: [140, 20, 24], sp: "gold", pal: [[255, 244, 190], [255, 196, 64], [226, 90, 36], [150, 24, 28]] },
  naga: { top: [200, 255, 215], bot: [40, 190, 120], out: [10, 70, 60], ck: [235, 255, 200], cb: [90, 230, 140], co: [8, 60, 60], sp: "wisp", pal: [[220, 255, 200], [110, 240, 160], [30, 170, 110], [12, 90, 70]] },
  moon: { top: [255, 255, 255], bot: [170, 195, 245], out: [50, 64, 150], ck: [255, 255, 255], cb: [200, 220, 255], co: [40, 50, 130], sp: "star", pal: [[255, 255, 255], [200, 222, 255], [130, 160, 235], [70, 90, 180]] },
  fire: { top: [255, 240, 150], bot: [240, 90, 25], out: [110, 20, 12], ck: [255, 255, 200], cb: [255, 150, 40], co: [130, 20, 10], sp: "ember", pal: [[255, 250, 200], [255, 190, 50], [235, 90, 25], [120, 20, 15]] },
  water: { top: [225, 248, 255], bot: [60, 150, 235], out: [20, 60, 150], ck: [240, 252, 255], cb: [110, 200, 255], co: [15, 50, 140], sp: "drop", pal: [[235, 250, 255], [140, 220, 255], [60, 150, 235], [25, 70, 170]] },
  wind: { top: [240, 255, 248], bot: [110, 215, 185], out: [40, 110, 100], ck: [255, 255, 255], cb: [170, 245, 220], co: [30, 95, 90], sp: "streak", pal: [[255, 255, 255], [205, 250, 235], [140, 225, 200], [80, 170, 150]] },
  earth: { top: [250, 225, 160], bot: [170, 115, 50], out: [70, 44, 22], ck: [255, 240, 185], cb: [220, 160, 70], co: [80, 48, 20], sp: "rock", pal: [[250, 225, 160], [210, 150, 70], [150, 100, 45], [80, 52, 28]] },
  light: { top: [255, 255, 245], bot: [255, 215, 100], out: [150, 100, 30], ck: [255, 255, 255], cb: [255, 235, 140], co: [150, 100, 20], sp: "star", pal: [[255, 255, 245], [255, 245, 190], [255, 215, 110], [230, 170, 60]] },
  dark: { top: [225, 180, 255], bot: [120, 55, 190], out: [30, 12, 60], ck: [240, 210, 255], cb: [160, 90, 230], co: [28, 10, 55], sp: "smoke", pal: [[210, 150, 255], [140, 70, 200], [80, 35, 140], [35, 15, 70]] },
  enh: { top: [255, 250, 215], bot: [245, 180, 55], out: [130, 80, 20], ck: [255, 255, 235], cb: [255, 225, 110], co: [140, 85, 15], sp: "gold", pal: [[255, 255, 235], [255, 230, 120], [245, 175, 55], [165, 105, 30]] },
  // รุ้งอ้วนสดใส (bub_rainbow_damage.js ของผู้ใช้): หลักละสี แดง ส้ม เหลือง เขียว ฟ้า ม่วง ชมพู
  rainbow: { bub: true, dg: [[255, 95, 120], [255, 160, 60], [255, 215, 60], [110, 215, 100], [70, 190, 240], [150, 120, 255], [230, 110, 220]], top: [255, 255, 255], bot: [255, 200, 80], out: [95, 45, 45], ck: [255, 255, 255], cb: [255, 200, 80], co: [95, 45, 45], sp: "star", pal: [[255, 255, 255], [255, 235, 150], [255, 170, 70], [220, 110, 90]] },
  // โฮโลแกรมรุ้ง (rainbow_holo_damage.js ของผู้ใช้): ไล่รุ้ง 7 แถบตามแถว ขอบน้ำเงินเข้ม ประกายดาวฟ้า/ม่วง
  holo: { rb: true, top: [255, 255, 255], bot: [255, 255, 255], out: [30, 40, 100], ck: [255, 255, 255], cb: [200, 240, 255], co: [50, 40, 120], sp: "star", pal: [[255, 255, 255], [200, 240, 255], [190, 170, 255], [255, 200, 240]] },
  // เลือดหยด (blood_drip_damage.js ของผู้ใช้): ชมพูอ่อน→แดงเลือด ขอบแดงเข้ม หยดเลือดย้อยจากตัวเลข
  blood: { top: [255, 170, 150], bot: [196, 18, 36], out: [58, 4, 14], ck: [255, 228, 218], cb: [240, 48, 52], co: [82, 4, 14], sp: "drip", pal: [[255, 160, 140], [222, 34, 46], [150, 12, 30], [72, 6, 18]] },
  // ขนมหวาน (candy_damage.js ของผู้ใช้ · cute_candy): ขาว→ชมพูลูกอม ขอบชมพูเข้ม คอนเฟตติพาสเทลโปรย
  candy: { top: [255, 255, 255], bot: [255, 172, 202], out: [200, 100, 150], ck: [255, 255, 255], cb: [255, 200, 222], co: [200, 100, 150], sp: "confetti", pal: [[255, 255, 255], [255, 202, 222], [192, 237, 212], [212, 197, 252]] },
  // สิงห์ทองคำ (lion_gold_weapon_costumes.html ของผู้ใช้ 2026-10-26 · รางวัลอันดับ 1 หอคอยรายสัปดาห์): ครีม→ทอง ขอบน้ำตาลทอง · คริ = รอยเล็บสิงห์
  lion_gold: { top: [255, 246, 196], bot: [236, 168, 36], out: [112, 62, 8], ck: [255, 255, 232], cb: [255, 208, 72], co: [130, 70, 10], sp: "gold", pal: [[255, 246, 196], [255, 208, 84], [226, 140, 30], [130, 70, 10]], critFx: "claw" },
  // อัสนีบาตจ้าวหอคอย (tower_top1_thunder_skin_pack · รางวัลอันดับ 1 หอคอยรายสัปดาห์แทนสิงห์ทองคำ): ปกติขาว→ฟ้า ขอบน้ำเงินเข้ม · คริขอบทอง (o2) + ฟ้าผ่า
  tw_thunder: { top: [255, 255, 255], bot: [120, 210, 255], out: [20, 30, 110], ck: [255, 255, 255], cb: [120, 215, 255], co: [8, 18, 80], o2: [255, 236, 90], sp: "streak", critFx: "thunder", pal: [[255, 255, 255], [190, 240, 255], [90, 170, 255], [40, 60, 160]] },
  // คลื่นมหานที (แพ็ก update_20261203 skin_wave_reward · รางวัล Siam Pass ฤดู 2 พรีเมียมขั้น 20): ขาว→ฟ้า ขอบน้ำเงินเข้ม · คริขอบทอง (o2) + คลื่นยักษ์
  tw_wave: { top: [255, 255, 255], bot: [80, 190, 255], out: [10, 40, 120], ck: [255, 255, 255], cb: [80, 215, 255], co: [6, 28, 96], o2: [255, 226, 110], sp: "drop", critFx: "wave", pal: [[255, 255, 255], [170, 235, 255], [70, 160, 240], [20, 60, 150]] },
  // ฮาโลวีน (weapon_costume_fx.html ของผู้ใช้ · ได้จากกาชาฮาโลวีน): ค่าตามดีไซน์
  hw_pumpkin: { top: [255, 236, 150], bot: [240, 110, 20], out: [78, 24, 70], ck: [255, 255, 205], cb: [255, 160, 40], co: [100, 20, 80], sp: "ember", pal: [[255, 240, 170], [255, 160, 40], [200, 60, 20], [90, 20, 60]] },
  hw_wisp: { top: [225, 255, 235], bot: [70, 200, 150], out: [14, 70, 80], ck: [245, 255, 250], cb: [130, 245, 170], co: [12, 64, 76], sp: "wisp", pal: [[235, 255, 240], [130, 245, 170], [50, 170, 130], [20, 80, 80]] },
  hw_candy: { top: [255, 246, 230], bot: [255, 150, 40], out: [92, 36, 130], ck: [255, 255, 255], cb: [200, 110, 255], co: [80, 30, 120], sp: "candy", pal: [[255, 255, 240], [255, 170, 60], [170, 90, 230], [90, 40, 130]] },
  hw_bone: { top: [250, 245, 255], bot: [150, 95, 215], out: [28, 12, 56], ck: [255, 255, 255], cb: [215, 175, 255], co: [34, 14, 66], sp: "smoke", pal: [[250, 245, 255], [205, 170, 250], [130, 80, 200], [52, 26, 92]] },
  // ลอยกระทง (engine.js แพ็ก 2026-11-17 · ได้จากกิจกรรมลอยกระทง): ค่าตามดีไซน์ · critFx ตาม event_data weaponSkins.names
  loy_lantern: { top: [255, 244, 190], bot: [240, 120, 30], out: [100, 26, 12], ck: [255, 255, 215], cb: [255, 176, 56], co: [126, 30, 12], sp: "lant", pal: [[255, 246, 200], [255, 180, 60], [230, 96, 30], [120, 30, 14]], critFx: "lantern" },
  loy_river: { top: [235, 250, 255], bot: [70, 160, 240], out: [16, 50, 130], ck: [255, 255, 255], cb: [140, 215, 255], co: [14, 46, 120], sp: "drop", pal: [[245, 252, 255], [160, 226, 255], [70, 150, 230], [24, 60, 150]], critFx: "ripple" },
  loy_leaf: { top: [235, 255, 190], bot: [70, 170, 60], out: [22, 70, 26], ck: [255, 250, 200], cb: [255, 196, 60], co: [30, 84, 30], sp: "mari", pal: [[230, 255, 190], [120, 210, 80], [50, 150, 50], [20, 80, 30]], critFx: "krathong" },
  loy_moon: { top: [255, 255, 245], bot: [240, 206, 120], out: [90, 70, 40], ck: [255, 255, 255], cb: [255, 236, 170], co: [80, 62, 34], sp: "star", pal: [[255, 255, 240], [255, 236, 170], [220, 190, 110], [140, 110, 60]], critFx: "fullmoon" },
  loy_candle: { top: [255, 246, 200], bot: [255, 150, 30], out: [110, 40, 14], ck: [255, 255, 220], cb: [255, 200, 70], co: [130, 50, 14], sp: "mari", pal: [[255, 248, 210], [255, 196, 70], [236, 120, 30], [130, 60, 20]], critFx: "marigold" },
};
/** สีลูกอมฮาโลวีน (ส้ม ม่วง เขียว ครีม) · เม็ดละสีตาม ph */
const HW_CANDY: readonly RGB[] = [[255, 150, 40], [170, 90, 230], [120, 225, 80], [255, 245, 225]];
/** สีคอนเฟตติพาสเทล (ชมพู มิ้นต์ เหลือง ม่วง ฟ้า) · เม็ดละสีตาม ph */
export const CONFETTI: readonly RGB[] = [[255, 182, 200], [190, 235, 210], [255, 236, 170], [210, 195, 250], [170, 220, 250]];
/** สีที่ใช้วาดเลข: คริใช้ ck/cb/co (สกินตัวอ้วน/รุ้งยังคงสีเดิมของสกิน) */
export const skinGlyphPal = (s: Skin, crit: boolean): GlyphPal => (crit ? { top: s.ck, bot: s.cb, out: s.co, bub: s.bub, dg: s.dg, rb: s.rb, o2: s.o2 } : s);   // o2 = ขอบทองชั้นนอก (ดีไซน์ใช้ทั้งเลขปกติและคริ)
const hex = (c: RGB) => (c[0] << 16) | (c[1] << 8) | c[2];

/** แผ่นภาพตัวเลขหนึ่งชุด (แคชเป็น texture ต่อข้อความ+สี) */
let glyphSeq = 0;
/** วาดตัวเลขลง canvas ใหม่ (ไม่ใช้ Phaser · ใช้ร่วมกับตัวอย่างสกินอาวุธในร้านทอง ui/wingPreview.ts) */
export function renderSkinGlyphs(text: string, pal: GlyphPal): HTMLCanvasElement {
  const GW = 6, GH = 7, adv = GW + 1, PADG = 3, BU = !!pal.bub && !!pal.dg?.length;
  const w0 = [...text].reduce((s, ch) => s + (ch === "," ? 4 : adv), 0) + PADG * 2 + 3, h0 = GH + PADG * 2 + (BU ? 3 : 0);
  const m = new Uint8Array(w0 * h0), rm = new Int8Array(w0 * h0), dm = new Int8Array(w0 * h0); let x = PADG, di = 0;   // rm = แถวในฟอนต์ · dm = ลำดับหลัก (ตัวอ้วน)
  for (const ch of text) {
    const g = G[ch] ?? G["0"], dy = BU ? (di % 2 ? 2 : 1) : 0;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r * 5 + c] === "1") { const X = x + c, Y = PADG + r + dy; for (const i of [Y * w0 + X, Y * w0 + X + 1]) { m[i] = 1; rm[i] = r; dm[i] = di; } }
    x += ch === "," ? 4 : adv; di++;
  }
  const at = (X: number, Y: number) => (X >= 0 && Y >= 0 && X < w0 && Y < h0 ? m[Y * w0 + X] : 0);
  const near = (X: number, Y: number, d = 1) => { for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (at(X + dx, Y + dy)) return true; return false; };
  const cv = document.createElement("canvas"); cv.width = w0; cv.height = h0;
  const q = cv.getContext("2d")!;
  const px = (X: number, Y: number, c: RGB, a = 1) => { q.globalAlpha = a; q.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; q.fillRect(X, Y, 1, 1); };
  const lerp = (A: RGB, B: RGB, t: number): RGB => [0, 1, 2].map((k) => Math.round(A[k] + (B[k] - A[k]) * t)) as unknown as RGB;
  const shade = (c: RGB, f: number): RGB => c.map((v) => Math.max(0, Math.min(255, Math.round(v * f)))) as unknown as RGB;
  for (let Y = 0; Y < h0; Y++) for (let X = 0; X < w0; X++) if (!at(X, Y) && near(X - 1, Y - 1)) px(X, Y, [0, 0, 0], 0.38);   // เงา
  if (pal.o2) for (let Y = 0; Y < h0; Y++) for (let X = 0; X < w0; X++) if (!at(X, Y) && !near(X, Y) && near(X, Y, 2)) px(X, Y, pal.o2);   // ขอบชั้นนอก (o2)
  for (let Y = 0; Y < h0; Y++) for (let X = 0; X < w0; X++) if (!at(X, Y) && near(X, Y)) px(X, Y, pal.out);                   // ขอบ
  for (let Y = 0; Y < h0; Y++) for (let X = 0; X < w0; X++) {
    if (!at(X, Y)) continue;
    let c: RGB;
    if (BU) { const bc = pal.dg![dm[Y * w0 + X] % pal.dg!.length], rr = rm[Y * w0 + X]; c = rr < 2 ? lerp(bc, [255, 255, 255], 0.42) : rr < 5 ? bc : shade(bc, 0.8); }   // บนสว่าง กลางสีหลัก ล่างเข้ม
    else if (pal.rb) c = RB7[Math.max(0, Math.min(6, Y - PADG))];
    else c = lerp(pal.top, pal.bot, Math.min(1, ((Y - PADG) / (GH - 1)) * 1.15));
    if (!at(X, Y - 1)) c = shade(c, 1.22); else if (!at(X, Y + 1)) c = shade(c, 0.72); else if (!at(X - 1, Y)) c = shade(c, 1.1); else if (!at(X + 1, Y)) c = shade(c, 0.86);
    px(X, Y, c);
  }
  if (BU) for (let Y = 0; Y < h0; Y++) for (let X = 0; X < w0; X++) if (at(X, Y) && !at(X - 1, Y) && rm[Y * w0 + X] === 1) px(X, Y, [255, 255, 255], 0.7);   // ไฮไลต์
  q.globalAlpha = 1;
  return cv;
}
/** ภาพตัวเลขหนึ่งชุด: texture ใช้ครั้งเดียว ผู้เรียกต้องลบเมื่อเลขหายไป (ตัวเลขดาเมจไม่ซ้ำกัน แคชไว้จะสะสม texture ไม่มีที่สิ้นสุด) */
function glyphKey(scene: Phaser.Scene, text: string, pal: GlyphPal):{ key: string; w: number; h: number } | null {
  const key = `wsk_dmg|${++glyphSeq}`;
  const cv = renderSkinGlyphs(text, pal);
  const tex = scene.textures.createCanvas(key, cv.width, cv.height);
  if (!tex) return null;
  tex.getContext().drawImage(cv, 0, 0);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return { key, w: cv.width, h: cv.height };
}

/** วาดสี่เหลี่ยม 1 ชิ้น (หน่วย = พิกเซลฟอนต์) · ใช้ได้ทั้ง Phaser.Graphics และ canvas 2D (ตัวอย่างสกินในหน้ากิจกรรม ui/loyWskinPreview.ts) */
export type SkinRect = (x: number, y: number, w: number, h: number, c: RGB, a: number) => void;
/** อนุภาคของเลขดาเมจ: ox/oy = จุดเกิดเทียบกลางเลข · x/y = ระยะที่ลอยไปแล้ว */
export interface SkinPart { ox: number; oy: number; x: number; y: number; vx: number; vy: number; age: number; life: number; ph: number }
export const fmtDamage = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
/** สร้างอนุภาค 1 เม็ดรอบเลขขนาด gw×gh (ตามชนิด sp ของสกิน) */
export function newSkinPart(s: Skin, gw: number, gh: number): SkinPart {
  const p: SkinPart = { ox: (Math.random() - 0.5) * gw * 1.1, oy: (Math.random() - 0.5) * gh, x: 0, y: 0, vx: (Math.random() - 0.5) * 8, vy: -(6 + Math.random() * 12), age: -Math.random() * 0.25, life: 0.6 + Math.random() * 0.6, ph: Math.random() * 6 };
  if (s.sp === "drop" || s.sp === "rock") p.vy = -(4 + Math.random() * 8);
  if (s.sp === "streak") { p.vx = (Math.random() < 0.5 ? -1 : 1) * (25 + Math.random() * 25); p.vy = (Math.random() - 0.5) * 4; }
  if (s.sp === "smoke") p.vy = -(2 + Math.random() * 5);
  if (s.sp === "drip") { p.oy = gh * 0.3; p.ox = (Math.random() - 0.5) * gw * 0.9; p.vx = 0; p.vy = 0.5 + Math.random() * 3; p.life = 0.5 + Math.random() * 0.6; }   // ย้อยลงจากใต้ตัวเลข
  if (s.sp === "confetti") { p.vy = 2 + Math.random() * 5; p.oy = -gh * 0.3; p.life = 0.8 + Math.random() * 0.6; }   // โปรยลงจากเหนือตัวเลข
  return p;
}
/** เดินอนุภาค 1 เม็ด dt วินาที แล้ววาดเทียบกลางเลข (cx, cy) · a = ความทึบของเลข */
export function stepSkinPart(rect: SkinRect, s: Skin, p: SkinPart, dt: number, cx: number, cy: number, a: number): void {
  p.age += dt; if (p.age < 0 || p.age >= p.life) return;
  const E = s.pal ?? [[255, 255, 255], [255, 255, 255], [200, 200, 200], [120, 120, 120]];
  const gg = s.sp === "drop" ? 22 : s.sp === "rock" ? 46 : s.sp === "drip" ? 70 : 0; p.vy += gg * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  if (s.sp === "wisp" || s.sp === "ember" || s.sp === "gold" || s.sp === "confetti") p.x += Math.sin(p.age * 8 + p.ph) * 8 * dt;
  const fr = p.age / p.life, pa = Math.min(1, (1 - fr) * 2) * Math.max(0, a), ci = Math.min(3, Math.floor(fr * 4));
  const X = Math.round(cx + p.ox + p.x), Y = Math.round(cy + p.oy + p.y);
  const c = s.sp === "confetti" ? CONFETTI[Math.floor((p.ph / 6) * 5) % 5] : s.sp === "candy" ? HW_CANDY[Math.floor(p.ph) % 4] : E[ci], al = s.sp === "smoke" ? pa * 0.6 : pa;
  const r = (x: number, y: number, w: number, h: number, cc: RGB = c) => rect(x, y, w, h, cc, al);
  if (s.sp === "star") { r(X, Y, 1, 1); if (Math.sin(p.age * 14 + p.ph) > 0.3) { r(X - 1, Y, 1, 1); r(X + 1, Y, 1, 1); r(X, Y - 1, 1, 1); r(X, Y + 1, 1, 1); } }
  else if (s.sp === "drop") r(X, Y, 1, 2);
  else if (s.sp === "confetti") r(X, Y, 2, 1);
  else if (s.sp === "candy") { r(X, Y, 2, 1); r(X - 1, Y - 1, 1, 1); r(X + 2, Y + 1, 1, 1); }   // ลูกอม + ปลายกระดาษห่อ
  else if (s.sp === "drip") r(X, Y, 1, Math.round(1 + Math.min(3, p.vy * 0.05)));   // ยิ่งเร็วยิ่งยืด
  else if (s.sp === "streak") r(X, Y, 3, 1);
  else if (s.sp === "rock" || s.sp === "smoke") r(X, Y, 2, 2);
  else if (s.sp === "lant") { r(X - 1, Y, 3, 3); r(X, Y + 1, 1, 2, [255, 255, 220]); }   // โคมลอยจิ๋ว + ไส้เรือง
  else if (s.sp === "mari") { r(X - 1, Y, 3, 1, [255, 180, 40]); r(X, Y - 1, 1, 3, [255, 180, 40]); r(X, Y, 1, 1, [255, 232, 120]); }   // ดาวเรืองจิ๋ว
  else r(X, Y, 1, 1);
}
const LANT_BIG = ["..ooo..", ".ommmo.", "ommymmo", "omyyymo", "ommymmo", ".ommmo.", "..ooo..", "...f..."], LANT_SM = [".o.", "omo", "oyo", ".f."];
const KRATHONG = ["....f....", "....w....", "..mmwmm..", ".lmmmmml.", "lllllllll", ".lllllll.", "..ooooo.."];
const MOON_RIM: RGB = [232, 200, 120], MOON_CR: RGB = [226, 204, 150], MOON_IN: RGB = [255, 250, 224], MOON_MID: RGB = [252, 236, 186];
/**
 * ลายหลังเลขคริตาม critFx (claw/ลอยกระทง) · ไม่มี critFx = รัศมี 10 แฉก + เส้นแวบ (เดิม)
 * (px, py) = กลางเลข · gw/gh = ขนาดภาพเลข (พิกเซลฟอนต์) · sc = สเกลเด้งตอนนี้ · k = ขนาด 1 "พิกเซล" ของลาย (ในเกม = sc) · a = ความทึบของเลข · rays = ค่าสุ่มต่อเลข (มุมแฉก)
 */
export function drawCritDeco(rect: SkinRect, s: Skin, age: number, life: number, px: number, py: number, gw: number, gh: number, sc: number, k: number, a: number, rays = 0): void {
  const cf = s.critFx, A0 = Math.max(0, a), T = age / life;
  const dot = (x: number, y: number, c: RGB, al: number) => rect(Math.round(x / k) * k, Math.round(y / k) * k, k, k, c, Math.max(0, Math.min(1, al)) * A0);
  if (cf === "claw") {   // รอยเล็บสิงห์ 3 เส้นเฉียง กรีดทีละเส้น (ขอบเข้ม out · แกนสว่าง ck · ข้าง cb) อยู่ตลอดอายุเลข
    const rv0 = age / 0.14, L = gw * 1.2 * sc, an = 0.62, ux = Math.cos(an), uy = Math.sin(an), nx = -uy, ny = ux, st = Math.round(L);
    for (let i = 0; i < 3; i++) {
      const rv = Math.max(0, Math.min(1, rv0 - i * 0.22)); if (rv <= 0) continue;
      const off = (i - 1) * 5 * sc, sx0 = px + nx * off - (ux * L) / 2, sy0 = py + ny * off - (uy * L) / 2;
      for (let pass = 0; pass < 2; pass++) for (let j = 0; j <= st * rv; j++) {
        const tt = j / st, x = sx0 + ux * L * tt, y = sy0 + uy * L * tt, w = Math.max(1, Math.round(Math.sin(Math.PI * tt) * 3.2)), e2 = pass ? -1 : 1;
        for (let m = -w - e2; m <= w + e2; m++) rect(Math.round(x + nx * m * 0.75), Math.round(y + ny * m * 0.75), 1, 1, pass === 0 ? s.out : Math.abs(m) <= Math.max(0, w - 2) ? s.ck : s.cb, A0);
      }
    }
    return;
  }
  const tw = gw * sc, th = gh * sc;
  if (cf === "thunder") { drawThunderCrit(rect, age, px, py, tw, th, k, A0, rays); return; }
  if (cf === "lantern") {   // โคมใหญ่เหนือเลข + โคมเล็ก 2 ดวงข้าง ๆ ลอยขึ้น · ไฟใต้โคมกะพริบ · วงแสงจาง ๆ รอบโคมใหญ่
    const rise = Math.round(age * 9) * k, fl = Math.sin(age * 30) > -0.3;
    const drawS = (P: string[], cx: number, cy: number) => {
      const hw = (P[0].length - 1) / 2, hh = P.length / 2;
      for (let pass = 0; pass < 2; pass++) for (let yy = 0; yy < P.length; yy++) for (let xx = 0; xx < P[0].length; xx++) {
        const ch = P[yy][xx]; if (ch === "." || (ch === "f" && !fl)) continue;
        const x = cx + (xx - hw) * k, y = cy + (yy - hh) * k;
        if (pass === 0) { for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) dot(x + ox * k, y + oy * k, s.out, 1); }
        else dot(x, y, ch === "m" ? s.cb : ch === "y" ? s.ck : ch === "f" ? [255, 250, 200] : s.co, 1);
      }
    };
    for (let i = 0; i < 14; i++) { const an = (i / 14) * Math.PI * 2 + age * 2, R = 7 * k + Math.sin(age * 8 + i) * k; dot(px + Math.cos(an) * R, py - th / 2 - 7 * k - rise + Math.sin(an) * R, s.ck, 0.35 * (1 - T)); }
    drawS(LANT_BIG, px, py - th / 2 - 7 * k - rise); drawS(LANT_SM, px - tw / 2 - 3 * k, py - th * 0.2 - rise * 1.3); drawS(LANT_SM, px + tw / 2 + 3 * k, py - th * 0.35 - rise * 1.6);
  }
  else if (cf === "ripple") {   // ระลอกน้ำวงรี 3 วงแผ่ออกใต้เลข + ประกายน้ำ 7 จุด
    const by = py + th * 0.85;
    for (let r = 0; r < 3; r++) { const q = age * 1.5 - r * 0.22; if (q < 0 || q > 1) continue; const R = (0.25 + q) * tw * 0.55, n = Math.round((R / k) * 4); for (let i = 0; i < n; i++) { const an = (i / n) * Math.PI * 2; dot(px + Math.cos(an) * R, by + Math.sin(an) * R * 0.26, r % 2 ? s.cb : s.ck, (1 - q) * 0.95); } }
    for (let i = 0; i < 7; i++) { const gx = px + (i - 3) * tw * 0.16 + Math.sin(age * 6 + i) * k; dot(gx, by + (i % 2) * k, s.ck, (1 - T) * 0.8); dot(gx + k, by + (i % 2) * k, s.cb, (1 - T) * 0.6); }
  }
  else if (cf === "krathong") {   // กระทงใบตอง (ดอกดาวเรือง + ธูปเทียน) ลอยโยกใต้เลข + คลื่นน้ำแผ่ 2 ข้าง
    const bob = Math.round(Math.sin(age * 9)) * k, cx0 = px - 4 * k, cy0 = py + th / 2 - k + bob, fl = Math.sin(age * 28) > -0.4;
    const L: RGB = [96, 196, 72], LD: RGB = [40, 120, 40], M: RGB = [255, 170, 40];
    for (let pass = 0; pass < 2; pass++) for (let yy = 0; yy < 7; yy++) for (let xx = 0; xx < 9; xx++) {
      const ch = KRATHONG[yy][xx]; if (ch === "." || (ch === "f" && !fl)) continue;
      const x = cx0 + xx * k, y = cy0 + yy * k;
      if (pass === 0) { for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) dot(x + ox * k, y + oy * k, [20, 60, 24], 1); }
      else dot(x, y, ch === "l" ? (yy > 4 ? LD : L) : ch === "m" ? M : ch === "w" ? [255, 246, 224] : ch === "f" ? [255, 226, 100] : [30, 80, 120], 1);
    }
    for (let i = 0; i < 5; i++) { const R = (5 + i * 2 + age * 10) * k; dot(px - R, cy0 + 7 * k, s.ck, (1 - T) * 0.5); dot(px + R, cy0 + 7 * k, s.ck, (1 - T) * 0.5); }
  }
  else if (cf === "fullmoon") {   // จันทร์เต็มดวงหลังเลข (ขยายตอนเกิด · ขอบทอง · หลุมจุด ๆ) + วงแสงระยิบรอบดวง · วาดเป็นช่วงสีเดียวกันต่อแถว (สี่เหลี่ยมน้อยลงหลายเท่า)
    const R = Math.max(tw * 0.36, th * 0.85) * Math.min(1, 0.4 + age / 0.15), a2 = 0.78 * (1 - T * 0.6) * A0;
    for (let gy = -R; gy <= R; gy += k) {
      let runX = 0, runN = 0, runC: RGB | null = null;
      const flush = () => { if (runC && runN) rect(Math.round((px + runX) / k) * k, Math.round((py + gy) / k) * k, k * runN, k, runC, a2); runN = 0; runC = null; };
      for (let gx = -R; gx <= R; gx += k) {
        const r = Math.hypot(gx, gy) / R;
        if (r > 1) { flush(); continue; }
        const cr = (((Math.round(gx / k) * 7 + Math.round(gy / k) * 13) % 17) + 17) % 17 === 0, c = r > 0.86 ? MOON_RIM : cr ? MOON_CR : r < 0.5 ? MOON_IN : MOON_MID;
        if (c === runC) runN++; else { flush(); runC = c; runX = gx; runN = 1; }
      }
      flush();
    }
    for (let i = 0; i < 24; i++) { const an = (i / 24) * Math.PI * 2, RR = R + 2 * k + Math.sin(age * 10 + i) * k; dot(px + Math.cos(an) * RR, py + Math.sin(an) * RR, s.ck, 0.5 * (1 - T)); }
  }
  else if (cf === "marigold") {   // ดอกดาวเรือง 10 ดอกบานวนรอบเลข + ประกาย 6 จุดหมุนสวนทาง
    const g = Math.min(1, age / 0.22);
    for (let i = 0; i < 10; i++) {
      const an = (i / 10) * Math.PI * 2 + age * 1.5, d = (0.25 + g * 0.85) * tw * 0.55, x2 = px + Math.cos(an) * d, y2 = py + Math.sin(an) * d * 0.62;
      for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) dot(x2 + ox * k, y2 + oy * k, (ox + oy) % 2 ? [255, 214, 90] : [255, 160, 32], 1 - T);
      dot(x2 - k, y2, [150, 60, 10], 0.6 * (1 - T));
    }
    for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2 - age * 3, d = (0.15 + g * 0.4) * tw * 0.4; dot(px + Math.cos(an) * d, py + Math.sin(an) * d * 0.6, s.ck, 0.8 * (1 - T)); }
  }
  else {
    if (age < 0.5) {   // รัศมีพิกเซล 10 แฉก
      const f = age / 0.5, R = 10 + 26 * f;
      for (let kk = 0; kk < 10; kk++) { const an = (kk * Math.PI) / 5 + rays * 0.1, Lr = R * (kk % 2 ? 0.55 : 1); for (let d = 0; d < Lr; d += 1) { const wd = Math.max(1, Math.round((1 - d / Lr) * 1.5)); rect(Math.round(px + Math.cos(an) * d - wd / 2), Math.round(py + Math.sin(an) * d * 0.6 - wd / 2), wd, wd, s.ck, (1 - f) * 0.55); } }
    }
    if (age < 0.22) { const rr = (age / 0.22) * 14; rect(Math.round(px - rr), Math.round(py), Math.round(rr * 2), 1, s.ck, (1 - age / 0.22) * 0.6); }
  }
}

/** สุ่มแบบกำหนดเมล็ด (สายฟ้ารูปเดิมในช่วงเวลาสั้น ๆ ไม่สั่นมั่วทุกเฟรม) */
function mb(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** เมล็ดของเลขคริแต่ละตัว (rays = ค่าสุ่มต่อเลข -5..5) */
const seedOf = (rays: number) => (Math.floor((rays + 5) * 99991) | 0) + 7;
/**
 * คริอัสนีบาต (DamageSkinFx _critDeco cs:"thunder"): หน่วย = พิกเซลโลก · k = ขนาด 1 พิกเซลฟอนต์ · (X0, Y0) = กลางเลข · w/h = ขนาดเลขตอนนี้
 * ฟ้าผ่าหลัก 1 สาย (0–0.36 วิ) + ข้างซ้าย/ขวา (0.07–0.38) · วาบขาว (0–0.2) · วงคลื่นฟ้า/ทอง · ไฟฟ้าวิ่งจากขอบเลข · ประกาย 12 แฉก
 */
function drawThunderCrit(rect: SkinRect, A: number, X0: number, Y0: number, w: number, h: number, k: number, a: number, rays: number): void {
  const seed = seedOf(rays);
  const P = (x: number, y: number, c: RGB, al: number, ww = k, hh = k) => rect(Math.round(x), Math.round(y), ww, hh, c, Math.max(0, Math.min(1, al)) * a);
  const line = (x1: number, y1: number, x2: number, y2: number, ww: number, c: RGB, al: number) => { const L = Math.hypot(x2 - x1, y2 - y1), o = Math.floor(ww / 2) * k, st = ww >= 3 ? Math.max(1, Math.floor(ww / 2)) * k : k; for (let d = 0; d < L; d += st) P(x1 + ((x2 - x1) * d) / L - o, y1 + ((y2 - y1) * d) / L - o, c, al, ww * k, ww * k); };
  const bolt = (sd: number, x0: number, y0: number, x1: number, y1: number, sz: number, aa: number) => {
    const rr = mb(sd), pts: [number, number][] = [[x0, y0]], n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / (7 * k)));
    for (let i = 1; i < n; i++) { const f = i / n; pts.push([x0 + (x1 - x0) * f + (rr() - 0.5) * 12 * k * sz, y0 + (y1 - y0) * f + (rr() - 0.5) * 3 * k]); }
    pts.push([x1, y1]);
    const br: [number, number][][] = [];
    for (let i = 1; i < pts.length - 1; i++) if (rr() < 0.45) { let [bx, by] = pts[i]; const dir = rr() < 0.5 ? -1 : 1, seg: [number, number][] = [[bx, by]]; for (let j = 0, m = 3 + ((rr() * 3) | 0); j < m; j++) { bx += dir * (4 + rr() * 7) * k * sz; by += (3 + rr() * 6) * k; seg.push([bx, by]); } br.push(seg); }
    for (const [ww, c, al] of [[Math.round(7 * sz), [60, 140, 255], 0.22], [Math.round(4 * sz), [130, 210, 255], 0.55], [Math.max(1, Math.round(2 * sz)), [255, 255, 255], 1]] as [number, RGB, number][]) {
      for (let i = 1; i < pts.length; i++) line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], ww, c, al * aa);
      for (const seg of br) for (let i = 1; i < seg.length; i++) line(seg[i - 1][0], seg[i - 1][1], seg[i][0], seg[i][1], Math.max(1, ww - 2), c, al * aa * (1 - (i / seg.length) * 0.6));
    }
  };
  const disc = (cx: number, cy: number, R: number, c: RGB, al: number) => { for (let y = -R; y <= R; y += k) { const hw = Math.sqrt(Math.max(0, R * R - y * y)); rect(Math.round(cx - hw), Math.round(cy + y), Math.max(1, Math.round(hw * 2)), k, c, Math.max(0, al) * a); } };
  const top = Y0 - 80 * k;
  if (A < 0.36) { const fl = Math.floor(A * 40) % 3 === 0 ? 0.55 : 1; bolt(seed + Math.floor(A * 22), X0 + (mb(seed)() - 0.5) * w * 0.2, top, X0, Y0 - h * 0.2, 1.25, fl * (1 - A / 0.45)); }
  if (A > 0.07 && A < 0.3) bolt(seed * 7 + Math.floor(A * 25), X0 - w * 0.55, top + 10 * k, X0 - w * 0.42, Y0, 0.8, 1 - (A - 0.07) / 0.23);
  if (A > 0.14 && A < 0.38) bolt(seed * 13 + Math.floor(A * 25), X0 + w * 0.55, top + 6 * k, X0 + w * 0.44, Y0, 0.8, 1 - (A - 0.14) / 0.24);
  if (A < 0.2) disc(X0, Y0, (8 + (40 * A) / 0.2) * k, [255, 255, 255], (1 - A / 0.2) * 0.7);   // จอวาบ
  for (const [t0, col] of [[0.02, [140, 230, 255]], [0.12, [255, 236, 90]]] as [number, RGB][]) if (A > t0 && A < t0 + 0.45) {   // วงคลื่นไฟฟ้า
    const f = (A - t0) / 0.45, R = (10 + 70 * f) * k;
    for (let i = 0; i < 44; i++) { const an = (i / 44) * Math.PI * 2; P(X0 + Math.cos(an) * R, Y0 + h * 0.2 + Math.sin(an) * R * 0.32, col, 1 - f, k * (i % 4 === 0 ? 2 : 1), k); }
  }
  const nA = A < 0.6 ? 5 : 2, rr = mb(seed * 3 + Math.floor(A * 16));   // ไฟฟ้าวิ่งจากขอบเลข
  for (let i = 0; i < nA; i++) {
    const side = (rr() * 4) | 0, u = rr();
    let [x, y] = side === 0 ? [X0 - w / 2 + u * w, Y0 - h / 2] : side === 1 ? [X0 - w / 2 + u * w, Y0 + h / 2] : side === 2 ? [X0 - w / 2, Y0 - h / 2 + u * h] : [X0 + w / 2, Y0 - h / 2 + u * h];
    const dir = rr() * Math.PI * 2;
    for (let st = 0; st < 9; st++) { const nx = x + Math.cos(dir) * 2.4 * k + (rr() - 0.5) * 4 * k, ny = y + Math.sin(dir) * 2.4 * k + (rr() - 0.5) * 4 * k; line(x, y, nx, ny, st < 2 ? 2 : 1, st % 3 === 0 ? [255, 255, 255] : [140, 230, 255], 1 - st / 10); x = nx; y = ny; }
  }
  if (A > 0.04 && A < 0.55) { const f = (A - 0.04) / 0.51; for (let i = 0; i < 12; i++) { const an = (i * Math.PI) / 6 + 0.13, d = (10 + 46 * f) * k; P(X0 + Math.cos(an) * d, Y0 + Math.sin(an) * d * 0.6, i % 2 ? [255, 236, 90] : [255, 255, 255], 1 - f, k * 2, k); } }
}
/** ท่าเลขคริอัสนีบาต: สั่นแรงช่วงแรก (0.35 วิ) แล้วสั่นเบา ๆ · ลอยขึ้นช้า · ใหญ่ขึ้นวูบตอนเกิด · อยู่ 1.5 วิ (ดีไซน์ _pose cs:"thunder") */
export const THUNDER_LIFE = 1.5;
/** คริอัสนีบาตที่วาดเต็มพร้อมกันได้สูงสุด · นับที่กำลังแสดงอยู่ */
export const THUNDER_MAX = 3;
let thunderLive = 0;
export function thunderPose(age: number): { x: number; y: number; sc: number; a: number } {
  const t = age / THUNDER_LIFE, a = t < 0.78 ? 1 : 1 - (t - 0.78) / 0.22, j = age < 0.35 ? 1.6 * (1 - age / 0.35) : 0.25;
  return { x: Math.sin(age * 113) * j, y: -4 - age * 6 + Math.cos(age * 97) * j * 0.5, sc: age < 0.06 ? 1.26 : 1, a };
}
/** อนุภาคระเบิดออกตอนคริอัสนีบาต 18 เม็ด (ดีไซน์ spawn cs) */
export function thunderBurst(): SkinPart[] {
  const out: SkinPart[] = [];
  for (let i = 0; i < 18; i++) { const an = Math.random() * Math.PI * 2, sp = 16 + Math.random() * 24; out.push({ ox: 0, oy: 0, x: 0, y: 0, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp * 0.7 - 4, age: -Math.random() * 0.05, life: 0.5 + Math.random() * 0.5, ph: Math.random() * 6 }); }
  return out;
}

// ---------- คริคลื่นมหานที (DamageSkinFx cs:"wave") ----------
/** แสงเรืองแบบบวกสี (additive) วงกลมรัศมี R กลาง (cx, cy) ความสว่างกลาง al · ในเกม = วงกลมซ้อนบน Graphics โหมด ADD · ผ้าใบ = radial gradient + "lighter" */
export type SkinGlow = (cx: number, cy: number, R: number, c: RGB, al: number) => void;
export const WAVE_LIFE = 1.75;
/** คริคลื่นที่วาดเต็มพร้อมกันได้สูงสุด (คลื่นหนึ่งลูกราว 2,000 สี่เหลี่ยมต่อเฟรม · เกิน = ใช้ลายคริปกติ) */
export const WAVE_MAX = 2;
let waveLive = 0;
/** ท่าเลขคริคลื่น: 0.28 วิแรกไถลจากซ้ายล่างขึ้นยอดคลื่น (ขยายขึ้น) แล้วเด้งเบา ๆ ลอยขึ้นช้า · sc = เทียบขนาดคริปกติ (ดีไซน์ 1.9 = 1) */
export function wavePose(age: number): { x: number; y: number; sc: number; a: number } {
  const t = age / WAVE_LIFE, a = t < 0.78 ? 1 : 1 - (t - 0.78) / 0.22;
  if (age < 0.28) { const k = age / 0.28, e = 1 - Math.pow(1 - k, 2); return { x: -18 * (1 - e), y: 6 - 16 * e, sc: (1.2 + 0.8 * e) / 1.9, a }; }
  const b = age - 0.28;
  return { x: 0, y: -10 - Math.abs(Math.sin(b * 12)) * Math.exp(-b * 6) * 5 - b * 3, sc: b < 0.06 ? 2.3 / 1.9 : 1, a };
}
/** อนุภาคหยดน้ำแตกออกตอนคริคลื่น 18 เม็ด (ดีไซน์ spawn cs:"wave": อายุเริ่ม 0.28) */
export function waveBurst(): SkinPart[] {
  const out: SkinPart[] = [];
  for (let i = 0; i < 18; i++) { const an = Math.random() * Math.PI * 2, sp = 16 + Math.random() * 24; out.push({ ox: 0, oy: 0, x: 0, y: 0, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp * 0.7 - 4, age: 0.28 - Math.random() * 0.05, life: 0.5 + Math.random() * 0.5, ph: Math.random() * 6 }); }
  return out;
}
const WHITE: RGB = [255, 255, 255];
/**
 * ลายหลังเลข (ดีไซน์ _critBack cs:"wave"): คลื่นยักษ์ 2 ชั้นม้วนจากซ้ายเข้าหาเลข (0–0.7 วิ) · ยอดคลื่นม้วน · ละอองสาด · ประกายทองในคลื่น · ฟองตามฐาน
 * หน่วย = พิกเซลฟอนต์ (k = 1) · (X0, Y0) = กลางเลข · w/h = ขนาดเลขตอนนี้ · a = ความทึบเลข · seed = ค่าสุ่มต่อเลข (จำนวนเต็ม)
 * ตัวคลื่นวาดเป็นแถบแนวตั้งต่อคอลัมน์ (ชั้นสีเดียวกันรวมเป็นสี่เหลี่ยมเดียว) ไม่ใช่ทีละพิกเซล: สีเหมือนดีไซน์ จำนวนสี่เหลี่ยมน้อยลงราว 8 เท่า
 */
export function drawWaveBack(rect: SkinRect, glow: SkinGlow, A: number, X0: number, Y0: number, w: number, h: number, a: number, seed: number): void {
  if (A >= 0.7) return;
  const al = Math.max(0, a), k = Math.min(1, A / 0.28), e = 1 - Math.pow(1 - k, 2), fall = A < 0.28 ? 1 : Math.max(0, 1 - (A - 0.28) / 0.42), base = Y0 + h * 1.25;
  const px = (x: number, y: number, c: RGB, aa: number, ww = 1, hh = 1) => { if (aa > 0.004) rect(Math.round(x), Math.round(y), ww, hh, c, Math.min(1, al * aa)); };
  const wave = (cx: number, H: number, L: number, layer: number) => {
    if (H < 2) return;
    const fa = fall < 1 ? 0.55 + 0.45 * fall : 1;
    for (let dx = -Math.round(H * 0.25); dx < L; dx++) {
      const f = Math.max(0, dx) / L, rip = 1 + 0.06 * Math.sin(dx * 0.33 - A * 26 + layer * 2);
      let prof: number;
      if (dx < 0) { const g = -dx / (H * 0.25); prof = H * (0.66 - 0.5 * g * g); } else prof = H * Math.pow(1 - f, 1.45) * rip * (dx < 6 ? 0.84 + (0.16 * dx) / 6 : 1);
      if (prof < 1) continue;
      const top = base - prof, x = cx - dx, hollow = dx < 0 ? H * 0.34 * (1 + dx / (H * 0.25)) : 0, y0 = Math.round(top + hollow), yb = Math.ceil(base);
      if (layer) {   // ชั้นหลัง: ขอบบน 2 แถวฟ้าอ่อน + ตัวคลื่นน้ำเงินจาง (ความทึบเฉลี่ยของช่วง)
        const fx = 1 - f * 0.5;
        let y = y0;
        for (; y < yb && y - top - hollow < 1.5; y++) px(x, y, [200, 240, 255], (0.42 - 0.25 * ((y - top) / prof)) * fx * fa);
        if (y < yb) { const rm = ((y + yb) / 2 - top) / prof; px(x, y, [70, 150, 230], (0.42 - 0.25 * rm) * fx * fa, 1, yb - y); }
      } else {   // ชั้นหน้า: สันขาว → ฟ้าอ่อน (ลายตาราง) → ฟ้า → น้ำเงิน 3 ระดับตามความลึก
        const fx = 1 - f * 0.42;
        let y = y0;
        for (; y < yb && y - top - hollow < 4; y++) { const d = y - top - hollow, dith = (((x + y) | 0) % 2 + 2) % 2; px(x, y, d < 1 ? WHITE : d < 2.5 ? (dith ? WHITE : [200, 244, 255]) : [140, 220, 255], fx * fa); }
        for (const [r0, r1, c] of [[0, 0.4, [70, 170, 250]], [0.4, 0.72, [36, 112, 222]], [0.72, 9, [18, 64, 170]]] as [number, number, RGB][]) {
          const ys = Math.max(y, Math.ceil(top + r0 * prof)), ye = Math.min(yb, Math.ceil(top + r1 * prof));
          if (ye > ys) { const rm = ((ys + ye) / 2 - top) / prof; px(x, ys, c, (0.96 - 0.62 * rm) * fx * fa, 1, ye - ys); }
        }
        if (dx >= 0 && dx % 3 === 0 && Math.sin(dx * 0.9 + A * 30) > 0.15) px(x, top - 1, WHITE, 0.85 * (1 - f) * fa);   // ฟองบนสันคลื่น
      }
    }
    if (layer) return;
    const r0 = H * 0.3, ccy = base - H + r0;   // ยอดคลื่นม้วน
    for (let an = -Math.PI * 0.95; an < Math.PI * 0.45; an += 0.07) for (let t2 = 0; t2 < 4; t2++) { const rr = r0 - t2; px(cx + Math.cos(an) * rr, ccy + Math.sin(an) * rr, t2 === 0 ? WHITE : t2 < 2 ? [210, 246, 255] : t2 < 3 ? [110, 200, 255] : [40, 120, 225], (an > Math.PI * 0.3 ? 0.7 : 1) * fa); }
    for (let i = 0; i < 18; i++) { const ph = (i * 0.37 + A * 3.2) % 1; px(cx + r0 * 0.85 + ph * 26 + ((i * 13) % 5), ccy - r0 * 0.7 + ph * ph * 34 - ((i * 7) % 7), i % 3 ? [200, 244, 255] : WHITE, (1 - ph) * fa); }   // ละอองสาดจากยอด
    const gr = mb(seed * 5 + Math.floor(A * 14));   // ประกายทองในตัวคลื่น
    for (let i = 0; i < 9; i++) {
      const dx = gr() * L * 0.8, x = cx - dx, top = base - H * Math.pow(1 - dx / L, 1.45), y = top + (2 + (gr() * H * 0.5));
      if (y < base - 2) { px(x, y, [255, 236, 140], 0.95 * fa); if (gr() < 0.5) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px(x + ox, y + oy, [255, 250, 210], 0.6 * fa); }
    }
    for (let dx = 0; dx < L * 0.85; dx += 2) if (Math.sin(dx * 0.7 + A * 18) > 0.25) px(cx - dx, base - 1, WHITE, 0.6 * fa);   // ฟองตามฐาน
  };
  wave(X0 - 112 + 118 * e, 58 * (A < 0.28 ? 0.5 + 0.5 * e : fall), 100, 1);
  const H0 = 84 * (A < 0.28 ? 0.55 + 0.45 * e : fall), cx0 = X0 - 96 + 128 * e;
  wave(cx0, H0, 120, 0);
  if (H0 > 4) glow(cx0, base - H0 * 0.75, H0, [150, 230, 255], 0.5 * al);
}
/** ลายหน้าเลข (ดีไซน์ _critDeco cs:"wave"): เสาน้ำพุ่งใต้เลข · เกลียวน้ำ 3 สาย · วงระลอก 4 วง · ฝนละออง · วาบฟ้า · สาดน้ำ 14 สาย · วงแสง 2 วง · ฟองโคจรรอบเลข */
export function drawWaveFront(rect: SkinRect, glow: SkinGlow, A: number, X0: number, Y0: number, w: number, h: number, a: number, seed: number): void {
  const al = Math.max(0, a);
  const P = (x: number, y: number, c: RGB, aa: number, ww = 1, hh = 1) => { const v = Math.max(0, Math.min(1, aa)) * al; if (v > 0.004) rect(Math.round(x), Math.round(y), ww, hh, c, v); };
  const G0 = Y0 + h * 1.25;
  if (A > 0.24 && A < 1.2) {   // เสาน้ำ: แต่ละแถว = แกนกลาง + ขอบฟ้า + ขอบขาว (ซ้าย/ขวา)
    const k = Math.min(1, (A - 0.24) / 0.16), f = A < 0.6 ? 1 : Math.max(0, 1 - (A - 0.6) / 0.6), Hc = (70 + 16 * Math.sin(A * 20)) * k * f, wc = w * 0.13 * (1 + 0.15 * Math.sin(A * 14));
    for (let y = 0; y < Hc; y++) {
      const g = y / Hc, half = wc * (1 - 0.45 * g) * (1 + 0.12 * Math.sin(y * 0.25 - A * 30)), yy = G0 - y, ga = (1 - g * 0.5) * f;
      if (half < 0.5) continue;
      const i5 = half * 0.5, i8 = half * 0.8;
      P(X0 - i5, yy, g > 0.75 ? [220, 248, 255] : [70, 170, 250], 0.38 * ga, Math.max(1, Math.round(i5 * 2)), 1);
      for (const sg of [-1, 1]) { P(sg < 0 ? X0 - i8 : X0 + i5, yy, [170, 235, 255], 0.38 * ga, Math.max(1, Math.round(i8 - i5)), 1); P(sg < 0 ? X0 - half : X0 + i8, yy, WHITE, 0.85 * ga, Math.max(1, Math.round(half - i8)), 1); }
    }
    glow(X0, G0 - Hc * 0.5, Hc * 0.9 + 20, [120, 220, 255], 0.4 * f * al);
    const rr = mb(seed * 9);
    for (let i = 0; i < 26; i++) { const t0 = rr() * 0.5, life = 0.55 + rr() * 0.4, an = -Math.PI / 2 + (rr() - 0.5) * 1.6, v = 40 + rr() * 70, tt = A - 0.26 - t0; if (tt < 0 || tt > life) continue; P(X0 + Math.cos(an) * v * tt, G0 - Hc + Math.sin(an) * v * tt + 90 * tt * tt, i % 3 ? [200, 244, 255] : WHITE, 1 - tt / life, i % 4 ? 1 : 2, 2); }
  }
  if (A > 0.3 && A < 1.45) {   // เกลียวน้ำ 3 สายหมุนขึ้นรอบเลข
    const f = Math.min(1, (A - 0.3) / 0.15) * (A > 1.15 ? 1 - (A - 1.15) / 0.3 : 1);
    for (let r2 = 0; r2 < 3; r2++) for (let i = 0; i < 30; i++) { const g = i / 30, an = g * Math.PI * 4 + A * (7 + r2) + r2 * 2.1, R = w * (0.42 + 0.16 * r2) * (1 - g * 0.25), front = Math.sin(an) > 0; P(X0 + Math.cos(an) * R, G0 - g * (h * 3.6) + Math.sin(an) * R * 0.18, r2 === 1 ? [255, 226, 110] : front ? WHITE : [90, 190, 255], (front ? 0.95 : 0.4) * f * (1 - g * 0.3), front ? 2 : 1, 1); }
  }
  for (let r2 = 0; r2 < 4; r2++) { const tt = A - (0.28 + r2 * 0.14); if (tt < 0 || tt > 0.8) continue; const g = tt / 0.8, R = 14 + 90 * g; for (let i = 0; i < 60; i++) { const an = (i / 60) * Math.PI * 2; P(X0 + Math.cos(an) * R, G0 + Math.sin(an) * R * 0.24, r2 % 2 ? [255, 226, 110] : [110, 210, 255], (1 - g) * 0.9, i % 5 === 0 ? 2 : 1, 1); } }   // วงระลอกที่ฐาน
  if (A > 0.55 && A < 1.5) { const rr = mb(seed * 21); for (let i = 0; i < 40; i++) { const x = X0 + (rr() - 0.5) * w * 2.2, sp = 70 + rr() * 60, t0 = 0.55 + rr() * 0.4, tt = A - t0; if (tt < 0) continue; const y = Y0 - h * 2.4 + sp * tt; if (y > G0) continue; const tw = Math.sin(A * 30 + i) > 0.3; P(x, y, i % 5 === 0 ? [255, 236, 140] : [200, 244, 255], 0.9 * (1 - Math.max(0, A - 1.2) / 0.3), 1, tw ? 3 : 2); if (tw && i % 5 === 0) { P(x - 1, y + 1, [255, 250, 210], 0.7); P(x + 1, y + 1, [255, 250, 210], 0.7); } } }   // ฝนละออง
  if (A > 0.24 && A < 0.36) glow(X0, Y0, 130, [170, 235, 255], (1 - (A - 0.24) / 0.12) * 0.7 * al);   // วาบฟ้าทั้งจอ
  if (A > 0.24 && A < 0.4) { const R = 10 + (46 * (A - 0.24)) / 0.16, aa = (1 - (A - 0.24) / 0.16) * 0.5; for (let y = -R; y <= R; y++) { const hw = Math.sqrt(Math.max(0, R * R - y * y)); P(X0 - hw, Y0 + y, [220, 248, 255], aa, Math.max(1, Math.round(hw * 2)), 1); } }
  if (A > 0.26 && A < 0.7) { const f = (A - 0.26) / 0.44; for (let k = 0; k < 14; k++) { const an = -Math.PI * (0.12 + (0.76 * k) / 13), sp = 30 + ((k * 29) % 17); P(X0 + Math.cos(an) * sp * f, Y0 + h * 0.4 + Math.sin(an) * sp * f + 48 * f * f, k % 3 ? [170, 235, 255] : WHITE, 1 - f, 1, 2); } }   // สาดน้ำ
  for (const [t0, col] of [[0.28, [120, 220, 255]], [0.38, [255, 226, 110]]] as [number, RGB][]) if (A > t0 && A < t0 + 0.5) { const f = (A - t0) / 0.5, R = 12 + 64 * f; for (let i = 0; i < 44; i++) { const an = (i / 44) * Math.PI * 2; P(X0 + Math.cos(an) * R, Y0 + h * 0.45 + Math.sin(an) * R * 0.28, col, 1 - f, i % 4 === 0 ? 2 : 1, 1); } }
  if (A > 0.3) { const R = w * 0.58; for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2 + A * 3.4, back = Math.sin(an) < 0; P(X0 + Math.cos(an) * R, Y0 + Math.sin(an) * R * 0.3, i % 4 === 0 ? WHITE : [110, 210, 255], back ? 0.35 : 0.9, i % 4 === 0 ? 2 : 1, 1); } }   // ฟองโคจรรอบเลข
}
/** texture วงกลมขาวไล่โปร่ง 64×64 (แสงเรืองคริคลื่นในเกม · สร้างครั้งเดียวต่อฉาก) */
function glowTex(scene: Phaser.Scene): string {
  const k = "wsk_glow";
  if (!scene.textures.exists(k)) {
    const t = scene.textures.createCanvas(k, 64, 64);
    if (t) { const c = t.getContext(), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.5, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); t.refresh(); t.setFilter(Phaser.Textures.FilterMode.LINEAR); }   // นุ่ม ไม่เป็นขั้น (เกมตั้ง pixelArt)
  }
  return k;
}
/** แสงเรืองบนผ้าใบ 2D (ตัวอย่างในหน้าต่าง): radial gradient โหมด lighter */
export const canvasGlow = (c: CanvasRenderingContext2D): SkinGlow => (cx, cy, R, col, al) => {
  if (al <= 0.004 || R < 1) return;
  c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = 1;
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${Math.min(1, al)})`); g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill(); c.restore();
};

/** เลขดาเมจชุดสกินที่ตำแหน่งโลก (x, y) · คืน false = สร้างไม่ได้ (ผู้เรียกถอยไปใช้เลขเดิม) */
export function spawnSkinNumber(scene: Phaser.Scene, skin: string, value: number, x: number, y: number, o: { crit?: boolean; other?: boolean; onDone?: () => void } = {}): boolean {
  const s = DAMAGE_SKINS[skin];
  if (!s) return false;
  const crit = !!o.crit;
  // ขนาดบนจอเท่าเลขเดิม (เลขสไตล์ธาตุ ui/elementVfxTheme.ts: ฟอนต์ 24px · คริ +10 · ของคนอื่น ×0.6 · คงที่ทุกซูม): ตัวเลขสูงราว 0.72 ของฟอนต์ = 7 พิกเซลฟอนต์ของเรา
  const zoom = scene.cameras.main.zoom || 1;
  const base = (((crit ? 34 : 24) * 0.72) / 7 / zoom) * (o.other ? 0.6 : 1);
  const g = glyphKey(scene, fmtDamage(value), skinGlyphPal(s, crit));
  if (!g) return false;
  const thunder = crit && s.critFx === "thunder" && thunderLive < THUNDER_MAX;   // คริอัสนีบาตพร้อมกันเกิน THUNDER_MAX (สกิลหมู่คริหลายเป้า) = ตัวที่เกินใช้ลายคริปกติ (มือถือไม่กระตุก)
  if (thunder) thunderLive++;
  const wave = crit && s.critFx === "wave" && waveLive < WAVE_MAX;   // คริคลื่นมหานที: เกิน WAVE_MAX พร้อมกัน = ใช้ลายคริปกติ
  if (wave) waveLive++;
  const life = thunder ? THUNDER_LIFE : wave ? WAVE_LIFE : crit ? 1.25 : 0.95, sx = (Math.random() - 0.5) * 10;
  const root = scene.add.container(x, y).setDepth(100000).setScale(base);   // หน่วยข้างในทั้งหมด = พิกเซลฟอนต์
  const img = scene.add.image(0, 0, g.key).setOrigin(0.5);
  const fx = scene.add.graphics(), fx2 = thunder || wave ? scene.add.graphics() : null;   // fx2 = ลายคริอัสนีบาตที่อยู่หน้าเลข (สายฟ้าผ่ากลางเลข)
  const glow = thunder ? scene.add.image(0, 0, g.key).setOrigin(0.5).setBlendMode(Phaser.BlendModes.ADD) : null;   // เลขสว่างวาบกะพริบช่วงแรก
  root.add([fx, img]); if (glow) root.add(glow); if (fx2) root.add(fx2);
  const wgl: Phaser.GameObjects.Image[] = [];   // แสงเรืองของคริคลื่น: ภาพวงกลมไล่สีโปร่ง (texture เดียวใช้ร่วม) โหมดบวกสี · ใช้ซ้ำทุกเฟรม
  let wgi = 0;
  const parts: SkinPart[] = [];
  if (s.sp) for (let i = 0, n = crit ? 14 : 6; i < n; i++) parts.push(newSkinPart(s, g.w, g.h));
  if (thunder) parts.push(...thunderBurst());
  if (wave) parts.push(...waveBurst());
  const seed = (Math.random() * 1e6) | 0;
  const wglow: SkinGlow = (gx, gy, R, c, al) => {
    if (al <= 0.004 || R < 1) return;
    let im = wgl[wgi];
    if (!im) { im = scene.add.image(0, 0, glowTex(scene)).setBlendMode(Phaser.BlendModes.ADD); wgl.push(im); root.add(im); }
    wgi++;
    im.setPosition(gx, gy).setDisplaySize(R * 2, R * 2).setTint(hex(c)).setAlpha(Math.min(1, al)).setVisible(true);
  };
  const rect: SkinRect = (rx, ry, rw, rh, c, al) => { fx.fillStyle(hex(c), al); fx.fillRect(rx, ry, rw, rh); };
  const rect2: SkinRect = (rx, ry, rw, rh, c, al) => { fx2!.fillStyle(hex(c), al); fx2!.fillRect(rx, ry, rw, rh); };
  let age = 0, last = scene.time.now;
  const step = () => {
    if (!root.active) return;
    const now = scene.time.now, dt = Math.min(0.05, (now - last) / 1000); last = now; age += dt;
    if (age >= life) { root.destroy(); return; }
    // ท่าทาง (เหมือนดีไซน์): ลอยขึ้นนุ่ม ๆ · เด้งใหญ่แล้วหดเข้าขนาดจริง (คริเด้งแรงกว่า + สั่นช่วงแรก) · 70% หลังค่อย ๆ จาง
    if (thunder) {
      const P = thunderPose(age), sc = 1.3 * P.sc, al = Math.max(0, P.a);
      img.setPosition(Math.round(P.x), Math.round(P.y)).setScale(sc).setAlpha(al);
      glow!.setPosition(Math.round(P.x), Math.round(P.y)).setScale(sc).setAlpha(age < 0.4 && Math.floor(age * 22) % 2 ? 0.55 * al : 0);
      fx.clear(); fx2!.clear();
      drawCritDeco(rect2, s, age, life, P.x, P.y, g.w, g.h, sc, 1, P.a, sx);
      for (const p of parts) stepSkinPart(rect, s, p, dt, P.x, P.y, P.a);
      return;
    }
    if (wave) {
      const P = wavePose(age), sc = 1.3 * P.sc, al = Math.max(0, P.a), W = g.w * sc, H = g.h * sc;
      img.setPosition(Math.round(P.x), Math.round(P.y)).setScale(sc).setAlpha(al);
      fx.clear(); fx2!.clear(); wgi = 0;
      drawWaveBack(rect, wglow, age, P.x, P.y, W, H, P.a, seed);
      drawWaveFront(rect2, wglow, age, P.x, P.y, W, H, P.a, seed);
      for (const p of parts) stepSkinPart(rect, s, p, dt, P.x, P.y, P.a);
      for (let i = wgi; i < wgl.length; i++) wgl[i].setVisible(false);
      return;
    }
    const t = age / life, e = 1 - Math.pow(1 - Math.min(1, t * 1.6), 3), rise = (crit ? 14 : 12) * e;
    const pk = Math.min(1, age / (crit ? 0.18 : 0.1)), sc = 1 + (crit ? 0.4 : 0.2) * (1 - (1 - Math.pow(1 - pk, 3)));
    const a = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    const px = sx * Math.min(1, t * 2) * (crit ? 0.5 : 1) + (crit && age < 0.25 ? Math.sin(age * 70) * 1.2 : 0), py = -rise;
    img.setPosition(Math.round(px), Math.round(py)).setScale(sc).setAlpha(Math.max(0, a));
    fx.clear();
    if (crit) drawCritDeco(rect, s, age, life, px, py, g.w, g.h, sc, sc, a, sx);   // ลายหลังเลขคริ (อยู่ใต้ภาพเลข: fx ถูกเพิ่มก่อน img)
    for (const p of parts) stepSkinPart(rect, s, p, dt, px, py, a);
  };
  step();
  scene.events.on(Phaser.Scenes.Events.UPDATE, step);
  root.once(Phaser.GameObjects.Events.DESTROY, () => { if (thunder) thunderLive--; if (wave) waveLive--; scene.events.off(Phaser.Scenes.Events.UPDATE, step); if (scene.textures.exists(g.key)) scene.textures.remove(g.key); o.onDone?.(); });
  return true;
}
