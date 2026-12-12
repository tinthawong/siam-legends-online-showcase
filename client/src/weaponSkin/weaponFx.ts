// เอฟเฟกต์สกินอาวุธ (พอร์ตจาก WeaponCostumeFx v2 ในดีไซน์ผู้ใช้ mall_gun.html) — วาดพิกเซลด้วยโค้ดล้วน ไม่มีภาพ
// ใช้ "มาสก์อาวุธ" (tools/make_weapon_masks.py → <แผ่น>-wmask.png) เป็นรูปทรงของอาวุธในเฟรมนั้น: ออร่ารอบอาวุธ · แถบแสงกวาด · ลวดลาย · สีทาบ · อนุภาคลอยออกจากขอบอาวุธ
// วาดลงผืนผ้าใบของตัวเอง (กว้าง/สูง = เฟรม + ขอบ PAD ทุกด้าน) ขนาดจริง 1:1 แล้วให้ Phaser วางทับตัวละคร
// ธีม: คีย์เดียวกับดีไซน์ (lacquer naga moon fire water wind earth light dark enh) + rainbow (= bub_rainbow ใน bub_rainbow_full_demo.html) · ร้านทองขายตอนนี้ light / dark / rainbow / holo (= rainbow_holo) / blood (blood_drip_full_demo.html) / candy (= cute_candy) (shared/mallConfig.ts WEAPON_SKINS)
// ธีมสิงห์ทองคำ lion_gold (lion_gold_weapon_costumes.html ของผู้ใช้ 2026-10-26) — รางวัลอันดับ 1 หอคอยเคลียร์ไวสุดรายสัปดาห์: อาวุธย้อมทองตามความสว่าง (ramp) · ออร่าทองหนา · แถบแสงคู่ · วงคลื่นทอง (pulse) · ประกายแฉก/ลำแสงพุ่ง/ดาววนรอบอาวุธ
// ธีมฮาโลวีน hw_pumpkin / hw_wisp / hw_candy / hw_bone (weapon_costume_fx.html แพ็กฮาโลวีนของผู้ใช้) — ได้จากกาชาฮาโลวีนเท่านั้น ไม่ขายในร้านทอง
// ธีมอัสนีบาตจ้าวหอคอย tw_thunder (tower_top1_thunder_skin_pack 2026-11-27) — รางวัลอันดับ 1 หอคอยรายสัปดาห์แทนสิงห์ทองคำ: สายฟ้าไต่ขอบอาวุธ (arc) · อนุภาคสายฟ้าซิกแซก (bolt) · ฟ้าผ่าลงอาวุธทุก 1.1 วิ · คริ = crit() วาบขาว + วงแสง + ฟ้าผ่า 3 สาย
// ธีมคลื่นมหานที tw_wave (แพ็ก update_20261203 skin_wave_reward WeaponCostumeFx.js · รางวัล Siam Pass ฤดู 2 พรีเมียมขั้น 20): ลายคลื่นไหลบนอาวุธ (tide) · คลื่นเกลียว 2 เส้นพันตามแกนยาวอาวุธ · ละอองปลายอาวุธ · อนุภาคหยดน้ำ/ฟองอากาศ/ฟองคลื่น · คริ = วาบฟ้า + วงแสง + ประกายทองวิ่งตามคลื่น
// ธีมลอยกระทง loy_lantern / loy_river / loy_leaf / loy_moon / loy_candle (pack-20261117 05_loy_krathong_event engine.js) — ได้จากกิจกรรมลอยกระทงเท่านั้น ไม่ขายในร้านทอง

type RGB = readonly [number, number, number];
interface Theme {
  name: string; glow: [RGB, RGB]; sweep: [RGB, RGB]; spark: RGB; ember: [RGB, RGB, RGB, RGB];
  rate: number; kinds: [string, number][]; tint?: [number, number, number, number]; pat?: "scale" | "wave" | "stone" | "rainbow" | "holo" | "vein" | "stripe" | "leafv" | "brocade" | "arc" | "tide"; patc?: RGB; flick?: number; per: number;
  rb?: 1;     // ออร่าเปลี่ยนสีวนตามเวลา + อนุภาคสีรุ้งต่อเม็ด
  beat?: 1;   // ออร่า/สีทาบเต้นตุบ ๆ เป็นจังหวะหัวใจ (แทน flick)
  gold?: 1;   // ออร่าทองชั้นนอก 3 วง + แถบแสงกวาดเส้นที่สอง
  pulse?: 1;  // วงคลื่นแสงขยายออกจากกลางอาวุธ 2 วง
  ramp?: RGB[];   // ย้อมอาวุธเป็นสีไล่ตามความสว่างเดิม (มืด→สว่าง)
  cflash?: RGB; cring?: RGB;   // ตอนคริ (crit()): สีวาบทับอาวุธ · สีวงแสงรอบอาวุธ
}
const RB7: readonly RGB[] = [[255, 70, 70], [255, 150, 50], [255, 225, 70], [90, 220, 110], [70, 170, 255], [110, 100, 255], [200, 100, 240]];
const hsv = (h: number, sa: number, v: number): RGB => {
  h = ((((h % 360) + 360) % 360) / 60); const i = Math.floor(h), f = h - i, p = v * (1 - sa), q = v * (1 - sa * f), t = v * (1 - sa * (1 - f));
  const m = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6];
  return [Math.round(m[0] * 255), Math.round(m[1] * 255), Math.round(m[2] * 255)];
};
export const WEAPON_THEMES: Record<string, Theme> = {
  lacquer: { name: "ลงรักปิดทอง", glow: [[255, 196, 64], [200, 32, 36]], sweep: [[255, 236, 160], [255, 255, 240]], spark: [255, 226, 120], ember: [[255, 244, 190], [255, 196, 64], [226, 90, 36], [150, 24, 28]], rate: 26, kinds: [["ember", 0.7], ["gold", 0.3]], tint: [255, 200, 80, 0.1], per: 2.2 },
  naga: { name: "นาคราชมรกต", glow: [[60, 230, 150], [18, 110, 86]], sweep: [[150, 255, 200], [235, 255, 240]], spark: [170, 255, 120], ember: [[220, 255, 200], [110, 240, 160], [30, 170, 110], [12, 90, 70]], rate: 22, kinds: [["wisp", 0.75], ["flake", 0.25]], pat: "scale", patc: [40, 200, 130], per: 2.8 },
  moon: { name: "จันทราเงิน", glow: [[190, 214, 255], [70, 96, 190]], sweep: [[225, 236, 255], [255, 255, 255]], spark: [235, 244, 255], ember: [[255, 255, 255], [200, 222, 255], [130, 160, 235], [70, 90, 180]], rate: 18, kinds: [["star", 0.78], ["cres", 0.22]], tint: [220, 232, 255, 0.14], per: 2.2 },
  fire: { name: "ธาตุไฟ", glow: [[255, 150, 40], [210, 40, 20]], sweep: [[255, 210, 120], [255, 250, 220]], spark: [255, 210, 90], ember: [[255, 250, 200], [255, 190, 50], [235, 90, 25], [120, 20, 15]], rate: 34, kinds: [["ember", 0.85], ["gold", 0.15]], tint: [255, 120, 30, 0.14], flick: 1, per: 1.8 },
  water: { name: "ธาตุน้ำ", glow: [[90, 200, 255], [30, 90, 200]], sweep: [[190, 240, 255], [255, 255, 255]], spark: [200, 245, 255], ember: [[235, 250, 255], [140, 220, 255], [60, 150, 235], [25, 70, 170]], rate: 24, kinds: [["drop", 0.55], ["wisp", 0.45]], pat: "wave", patc: [110, 210, 255], per: 2.4 },
  wind: { name: "ธาตุลม", glow: [[170, 255, 220], [70, 170, 150]], sweep: [[225, 255, 240], [255, 255, 255]], spark: [230, 255, 245], ember: [[255, 255, 255], [205, 250, 235], [140, 225, 200], [80, 170, 150]], rate: 30, kinds: [["streak", 0.8], ["wisp", 0.2]], per: 1.5 },
  earth: { name: "ธาตุดิน", glow: [[230, 170, 70], [120, 80, 30]], sweep: [[250, 215, 140], [255, 245, 205]], spark: [255, 205, 100], ember: [[250, 225, 160], [210, 150, 70], [150, 100, 45], [80, 52, 28]], rate: 20, kinds: [["rock", 0.8], ["gold", 0.2]], pat: "stone", patc: [160, 110, 50], per: 3 },
  light: { name: "ธาตุแสง", glow: [[255, 250, 200], [255, 210, 90]], sweep: [[255, 255, 235], [255, 255, 255]], spark: [255, 248, 200], ember: [[255, 255, 245], [255, 245, 190], [255, 215, 110], [230, 170, 60]], rate: 22, kinds: [["star", 0.55], ["gold", 0.45]], tint: [255, 245, 190, 0.18], per: 1.7 },
  dark: { name: "ธาตุมืด", glow: [[170, 90, 230], [50, 20, 90]], sweep: [[200, 140, 255], [240, 215, 255]], spark: [200, 130, 255], ember: [[210, 150, 255], [140, 70, 200], [80, 35, 140], [35, 15, 70]], rate: 22, kinds: [["smoke", 0.75], ["wisp", 0.25]], tint: [90, 30, 140, 0.22], per: 2.6 },
  enh: { name: "ระดับตีบวก (ทอง-ขาว)", glow: [[255, 232, 140], [255, 170, 40]], sweep: [[255, 245, 190], [255, 255, 250]], spark: [255, 235, 130], ember: [[255, 255, 235], [255, 230, 120], [245, 175, 55], [165, 105, 30]], rate: 26, kinds: [["gold", 0.6], ["star", 0.4]], tint: [255, 225, 120, 0.12], per: 2.2 },
  rainbow: { name: "รุ้งอ้วนสดใส", glow: [[255, 150, 210], [90, 70, 210]], rb: 1, sweep: [[255, 255, 255], [255, 255, 255]], spark: [255, 255, 255], ember: [[255, 255, 255], [255, 230, 120], [120, 230, 255], [255, 140, 220]], rate: 36, kinds: [["rbow", 0.58], ["star", 0.32], ["gold", 0.1]], pat: "rainbow", per: 2.4 },
  holo: { name: "โฮโลแกรมรุ้ง", glow: [[200, 240, 255], [140, 110, 255]], rb: 1, sweep: [[255, 255, 255], [255, 255, 255]], spark: [255, 255, 255], ember: [[255, 255, 255], [255, 230, 120], [120, 230, 255], [255, 140, 220]], rate: 26, kinds: [["star", 0.5], ["rbow", 0.35], ["wisp", 0.15]], pat: "holo", per: 3 },
  blood: { name: "เลือดหยด", glow: [[236, 40, 52], [104, 8, 24]], sweep: [[255, 120, 112], [255, 226, 216]], spark: [255, 96, 88], ember: [[255, 160, 140], [222, 34, 46], [150, 12, 30], [72, 6, 18]], rate: 30, kinds: [["drip", 0.62], ["splat", 0.14], ["smoke", 0.16], ["ember", 0.12]], pat: "vein", patc: [210, 22, 42], tint: [150, 8, 22, 0.2], beat: 1, per: 3.2 },
  candy: { name: "ขนมหวาน", glow: [[255, 212, 232], [192, 237, 217]], sweep: [[255, 240, 247], [255, 255, 255]], spark: [255, 235, 245], ember: [[255, 255, 255], [255, 202, 222], [192, 237, 212], [212, 197, 252]], rate: 26, kinds: [["confetti", 0.8], ["star", 0.2]], tint: [255, 225, 235, 0.1], per: 3.4 },
  // ฮาโลวีน (weapon_costume_fx.html): ค่าตามดีไซน์ทุกตัว · อนุภาค pump = ฟักทองจิ๋ว · bat = ค้างคาวกระพือปีก · ghost = ผีผ้าห่มลอย · skullp = หัวกะโหลก · candy = ลูกอมห่อกระดาษ
  hw_pumpkin: { name: "ฟักทองไฟผี", glow: [[255, 150, 30], [120, 40, 150]], sweep: [[255, 222, 130], [255, 255, 232]], spark: [255, 200, 80], ember: [[255, 240, 170], [255, 160, 40], [200, 60, 20], [90, 20, 60]], rate: 30, kinds: [["ember", 0.42], ["pump", 0.2], ["wisp", 0.2], ["bat", 0.18]], pat: "stripe", patc: [255, 120, 20], tint: [255, 110, 20, 0.14], flick: 1, per: 2.2 },
  hw_wisp: { name: "ไฟกระสือ", glow: [[140, 255, 175], [40, 120, 100]], sweep: [[200, 255, 220], [245, 255, 250]], spark: [190, 255, 200], ember: [[235, 255, 240], [130, 245, 170], [50, 170, 130], [20, 80, 80]], rate: 28, kinds: [["wisp", 0.45], ["ghost", 0.2], ["flake", 0.15], ["star", 0.2]], pat: "wave", patc: [150, 255, 190], tint: [90, 255, 150, 0.16], per: 2.6 },
  hw_candy: { name: "ลูกอมสาปแช่ง", glow: [[255, 170, 60], [150, 70, 220]], sweep: [[255, 255, 255], [255, 255, 255]], spark: [255, 230, 150], ember: [[255, 255, 240], [255, 170, 60], [170, 90, 230], [90, 40, 130]], rate: 34, kinds: [["candy", 0.55], ["star", 0.3], ["drop", 0.15]], pat: "stripe", patc: [255, 250, 235], per: 2.0 },
  lion_gold: { name: "สิงห์ทองคำ", glow: [[255, 208, 84], [170, 100, 16]], sweep: [[255, 240, 170], [255, 255, 240]], spark: [255, 230, 130], ember: [[255, 246, 196], [255, 208, 84], [226, 140, 30], [130, 70, 10]], rate: 60, kinds: [["gold", 0.28], ["star", 0.14], ["flare", 0.2], ["beam", 0.16], ["orbit", 0.22]], gold: 1, pulse: 1, ramp: [[70, 38, 6], [170, 104, 16], [255, 206, 70], [255, 240, 170], [255, 255, 240]], patc: [255, 214, 96], tint: [255, 200, 70, 0.16], per: 1.7 },
  // ลอยกระทง (engine.js แพ็ก 2026-11-17): ค่าตามดีไซน์ทุกตัว · อนุภาค lant = โคมลอยจิ๋ว · ripple = ระลอกน้ำใต้อาวุธ · leaf = ใบตองร่วง · mari = ดอกดาวเรือง
  loy_lantern: { name: "โคมลอยเพลิงทอง", glow: [[255, 186, 80], [214, 72, 24]], sweep: [[255, 226, 150], [255, 252, 230]], spark: [255, 214, 120], ember: [[255, 246, 200], [255, 180, 60], [230, 96, 30], [120, 30, 14]], rate: 42, kinds: [["ember", 0.42], ["lant", 0.33], ["gold", 0.25]], tint: [255, 150, 50, 0.14], flick: 1, per: 2.0 },
  loy_river: { name: "สายน้ำจันทรา", glow: [[140, 220, 255], [40, 90, 190]], sweep: [[210, 240, 255], [255, 255, 255]], spark: [220, 248, 255], ember: [[245, 252, 255], [160, 226, 255], [70, 150, 230], [24, 60, 150]], rate: 32, kinds: [["drop", 0.3], ["ripple", 0.35], ["star", 0.35]], pat: "wave", patc: [150, 225, 255], tint: [120, 190, 255, 0.12], per: 2.6 },
  loy_leaf: { name: "ใบตองกระทง", glow: [[150, 230, 90], [40, 120, 40]], sweep: [[230, 255, 170], [255, 255, 235]], spark: [255, 220, 110], ember: [[230, 255, 190], [120, 210, 80], [50, 150, 50], [20, 80, 30]], rate: 30, kinds: [["leaf", 0.45], ["mari", 0.35], ["gold", 0.2]], pat: "leafv", patc: [205, 245, 120], tint: [110, 200, 70, 0.1], per: 2.6 },
  loy_moon: { name: "จันทร์เพ็ญเดือนสิบสอง", glow: [[255, 240, 190], [200, 160, 80]], sweep: [[255, 250, 220], [255, 255, 255]], spark: [255, 248, 210], ember: [[255, 255, 240], [255, 236, 170], [220, 190, 110], [140, 110, 60]], rate: 36, kinds: [["star", 0.45], ["orbit", 0.25], ["gold", 0.3]], gold: 1, pulse: 1, ramp: [[60, 50, 34], [150, 130, 84], [240, 222, 164], [255, 248, 216], [255, 255, 250]], tint: [255, 240, 190, 0.14], per: 2.0 },
  loy_candle: { name: "ประทีปดาวเรือง", glow: [[255, 200, 70], [220, 110, 20]], sweep: [[255, 236, 160], [255, 255, 235]], spark: [255, 220, 110], ember: [[255, 248, 210], [255, 196, 70], [236, 120, 30], [130, 60, 20]], rate: 36, kinds: [["mari", 0.4], ["ember", 0.28], ["smoke", 0.14], ["flare", 0.18]], pat: "brocade", patc: [255, 190, 60], tint: [255, 170, 50, 0.12], flick: 1, per: 2.2 },
  tw_wave: { name: "คลื่นมหานที", glow: [[110, 220, 255], [20, 70, 170]], sweep: [[200, 245, 255], [255, 255, 255]], spark: [230, 250, 255], ember: [[255, 255, 255], [170, 235, 255], [70, 160, 240], [20, 60, 150]], rate: 28, kinds: [["drop", 0.38], ["bubble", 0.37], ["foam", 0.25]], pat: "tide", patc: [150, 230, 255], tint: [60, 160, 255, 0.1], per: 2.4, cflash: [235, 250, 255], cring: [90, 200, 255] },
  tw_thunder: { name: "อัสนีบาตจ้าวหอคอย", glow: [[150, 230, 255], [40, 60, 170]], sweep: [[220, 250, 255], [255, 255, 255]], spark: [255, 250, 170], ember: [[255, 255, 255], [190, 240, 255], [90, 170, 255], [40, 60, 160]], rate: 22, kinds: [["bolt", 0.55], ["star", 0.2], ["gold", 0.25]], pat: "arc", patc: [230, 250, 255], tint: [120, 200, 255, 0.1], flick: 1, per: 1.4, cflash: [255, 255, 255], cring: [255, 240, 120] },
  hw_bone: { name: "จันทน์ผีหลอก", glow: [[205, 150, 255], [40, 20, 74]], sweep: [[232, 212, 255], [255, 255, 255]], spark: [225, 200, 255], ember: [[250, 245, 255], [205, 170, 250], [130, 80, 200], [52, 26, 92]], rate: 26, kinds: [["skullp", 0.18], ["smoke", 0.34], ["bat", 0.2], ["ghost", 0.18], ["wisp", 0.1]], tint: [60, 20, 100, 0.24], beat: 1, per: 3.2 },
};
/** สีลูกอมฮาโลวีน (ส้ม ม่วง เขียว ครีม) · เม็ดละสีตาม ph */
const HW_CANDY: readonly RGB[] = [[255, 150, 40], [170, 90, 230], [120, 225, 80], [255, 245, 225]];
/** ค้างคาว 2 ท่า (ปีกขึ้น/ลง) 5×3 */
const BAT: readonly (readonly [number, number][])[] = [[[0, 0], [4, 0], [0, 1], [1, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2]], [[1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [3, 1], [4, 1], [0, 2], [4, 2]]];
const GHOST: readonly [number, number][] = [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2], [0, 3], [2, 3]];
/** ดอกดาวเรือง: ขอบกลีบ · กลีบมุม · เกสร */
const MARI: readonly RGB[] = [[255, 190, 40], [255, 140, 20], [255, 226, 110]];
const BUBBLE2: readonly [number, number][] = [[-1, -2], [0, -2], [1, -2], [-2, -1], [2, -1], [-2, 0], [2, 0], [-2, 1], [2, 1], [-1, 2], [0, 2], [1, 2]];   // วงแหวนฟองใหญ่ (tw_wave)
const CONFETTI: readonly RGB[] = [[255, 182, 200], [190, 235, 210], [255, 236, 170], [210, 195, 250], [170, 220, 250]];   // พาสเทล ชมพู มิ้นต์ เหลือง ม่วง ฟ้า
const rgb = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;
function mb(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const PAD = 14;
/** ข้อมูลเฟรมที่เตรียมแล้ว (แคชต่อเฟรม+ธีม): อาวุธล้วน · รูปทรงอาวุธ · จุดทั้งหมด/ขอบ · drips = ขอบที่ใต้ลงไปว่าง (จุดที่หยดย้อยได้) · รูปทรงย้อมสีออร่า 2 ชั้น */
export interface WFrame { w: number; h: number; src: HTMLCanvasElement; sil: HTMLCanvasElement; all: [number, number][]; edge: [number, number][]; drips: [number, number][]; g1: HTMLCanvasElement; g2: HTMLCanvasElement; cx: number; cy: number; gw?: HTMLCanvasElement; gr?: HTMLCanvasElement; eset?: Set<number>; ax?: WAxis }   // gw/gr = รูปทรงย้อมสีวาบ/วงแสงตอนคริ · eset = ดัชนีจุดขอบ (สายฟ้าไต่ขอบ)   // cx/cy = กลางอาวุธ (พิกัดเฟรม)

/** แกนยาวของอาวุธ (ธีม tide): กลาง (cx,cy) · ทิศแกน (ux,uy) · ตั้งฉาก (nx,ny) · ช่วงตามแกน lo..hi */
export interface WAxis { cx: number; cy: number; ux: number; uy: number; nx: number; ny: number; lo: number; hi: number }
/** หาแกนยาวของจุดทั้งหมด (moment ลำดับสอง) · ใช้ร่วมกับไอคอนรางวัล */
export function weaponAxis(all: readonly [number, number][]): WAxis | undefined {
  if (!all.length) return undefined;
  let mx = 0, my = 0; for (const [x, y] of all) { mx += x; my += y; } mx /= all.length; my /= all.length;
  let sxx = 0, syy = 0, sxy = 0; for (const [x, y] of all) { const dx = x - mx, dy = y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const an = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(an), uy = Math.sin(an);
  let lo = 1e9, hi = -1e9; for (const [x, y] of all) { const pr = (x - mx) * ux + (y - my) * uy; if (pr < lo) lo = pr; if (pr > hi) hi = pr; }
  return { cx: mx, cy: my, ux, uy, nx: -uy, ny: ux, lo, hi };
}
const cv = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
/**
 * เตรียมเฟรม: frame = ภาพตัวละครทั้งเฟรม · mask = มาสก์อาวุธช่องเดียวกัน (ขาวทึบ = อาวุธ)
 * คืน null = เฟรมนี้ไม่เห็นอาวุธ (ไม่วาดเอฟเฟกต์ที่ตัว แต่อนุภาคที่ลอยอยู่ยังเล่นต่อ)
 */
export function prepareFrame(theme: string, frame: CanvasImageSource, mask: CanvasImageSource, w: number, h: number): WFrame | null {
  const th = WEAPON_THEMES[theme] ?? WEAPON_THEMES.light;
  const sil = cv(w, h), sx = sil.getContext("2d", { willReadFrequently: true })!;
  sx.drawImage(mask, 0, 0);
  const d = sx.getImageData(0, 0, w, h).data;
  const m = new Uint8Array(w * h), all: [number, number][] = [], edge: [number, number][] = [];
  for (let i = 0; i < w * h; i++) m[i] = d[i * 4 + 3] > 110 ? 1 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!m[y * w + x]) continue;
    all.push([x, y]);
    if (!x || !y || x === w - 1 || y === h - 1 || !m[y * w + x - 1] || !m[y * w + x + 1] || !m[(y - 1) * w + x] || !m[(y + 1) * w + x]) edge.push([x, y]);
  }
  if (!all.length) return null;
  const src = cv(w, h), q = src.getContext("2d")!;   // อาวุธล้วน (ตัดตามมาสก์) — วาดทับตัวจริงเฉพาะอาวุธ ไม่ทับร่าง/สีโดนตีของตัว
  q.drawImage(frame, 0, 0); q.globalCompositeOperation = "destination-in"; q.drawImage(sil, 0, 0); q.globalCompositeOperation = "source-over";
  const tint = (c: RGB) => { const t = cv(w, h), x = t.getContext("2d")!; x.drawImage(sil, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = rgb(c); x.fillRect(0, 0, w, h); return t; };
  const drips = edge.filter(([x, y]) => y + 1 < h && !m[(y + 1) * w + x]);
  if (th.ramp) {   // ย้อมอาวุธตามความสว่าง (ทองคำ): มืด→สว่างไล่ตาม ramp · แคชต่อเฟรม+ธีมอยู่แล้ว (layer.ts frameOf)
    const id = q.getImageData(0, 0, w, h), dd = id.data, RP = th.ramp;
    for (const [x, y] of all) { const i = (y * w + x) * 4, l = (dd[i] * 0.3 + dd[i + 1] * 0.59 + dd[i + 2] * 0.11) / 255, fq = Math.min(0.999, Math.max(0, (l - 0.12) / 0.78)) * (RP.length - 1), j = Math.floor(fq), u = fq - j, c0 = RP[j], c1 = RP[j + 1]; dd[i] = c0[0] + (c1[0] - c0[0]) * u; dd[i + 1] = c0[1] + (c1[1] - c0[1]) * u; dd[i + 2] = c0[2] + (c1[2] - c0[2]) * u; dd[i + 3] = 255; }
    q.putImageData(id, 0, 0);
  }
  const cx = all.reduce((a, b) => a + b[0], 0) / all.length, cy = all.reduce((a, b) => a + b[1], 0) / all.length;
  const fr: WFrame = { w, h, src, sil, all, edge, drips, g1: tint(th.glow[0]), g2: tint(th.glow[1]), cx, cy };
  if (th.cflash) { fr.gw = tint(th.cflash); fr.gr = tint(th.cring ?? th.glow[0]); }
  if (th.pat === "arc") fr.eset = new Set(edge.map(([x, y]) => y * w + x));
  if (th.pat === "tide") fr.ax = weaponAxis(all);
  return fr;
}

/** hang = drip: ค้างที่ขอบอาวุธ (ค่อย ๆ ป่อง) กี่วินาทีก่อนร่วง */
interface Part { k: string; x: number; y: number; vx: number; vy: number; age: number; life: number; ph: number; h: [number, number][]; hang?: number; R?: number; zz?: [number, number][]; sz?: number }   // sz = ขนาดฟองอากาศ (bubble 1/2)   // R = รัศมีวง (orbit) · zz = ก้าวซิกแซกของสายฟ้า (bolt)

export class WeaponFx {
  readonly th: Theme;
  private r: () => number;
  private t = 0; private acc = 0; private tw = 0;
  private parts: Part[] = [];
  private f: WFrame | null = null;
  private L: HTMLCanvasElement; private Lx: CanvasRenderingContext2D;
  private O: HTMLCanvasElement; private Ox: CanvasRenderingContext2D;
  private rbG: [HTMLCanvasElement, HTMLCanvasElement] | null = null;   // ธีม rb: รูปทรงอาวุธย้อมสีออร่าใหม่ทุกเฟรม (ของตัวเอง ไม่แตะ WFrame ที่ใช้ร่วม)
  flipDir = 1;
  private cp = 0;   // เวลาที่เหลือของแสงคริ (crit(): 0.6 วิ)
  constructor(readonly theme: string, seed = 7, private intensity = 1) {
    this.th = WEAPON_THEMES[theme] ?? WEAPON_THEMES.light;
    this.r = mb(seed);
    this.L = cv(2, 2); this.Lx = this.L.getContext("2d")!;
    this.O = cv(2, 2); this.Ox = this.O.getContext("2d")!;
  }
  /** ขนาดผืนผ้าใบที่วาด (เฟรม + PAD ทุกด้าน) */
  get width() { return this.L.width; }
  get height() { return this.L.height; }
  get canvas() { return this.L; }
  setFrame(f: WFrame | null): void {
    this.f = f;
    if (f && (this.L.width !== f.w + 2 * PAD || this.L.height !== f.h + 2 * PAD)) {
      this.L.width = f.w + 2 * PAD; this.L.height = f.h + 2 * PAD; this.Lx.imageSmoothingEnabled = false;
      this.O.width = f.w; this.O.height = f.h;
      this.parts = [];
    }
  }
  private kind(): string { let x = this.r(); for (const [k, p] of this.th.kinds) { if ((x -= p) <= 0) return k; } return this.th.kinds[0][0]; }
  private spawn(): void {
    const f = this.f; if (!f) return;
    const r = this.r, k = this.kind(), pool = f.edge.length ? f.edge : f.all, e = pool[(r() * pool.length) | 0];
    const p: Part = { k, x: e[0] + PAD, y: e[1] + PAD, vx: (r() - 0.5) * 6, vy: -(8 + r() * 12), age: 0, life: 0.8 + r() * 0.8, ph: r() * 6, h: [] };
    if (k === "star" || k === "cres") { p.vy = -2 - r() * 5; p.vx = (r() - 0.5) * 5; p.life = 1.2 + r() * 1.2; }
    else if (k === "wisp") { p.vy = -(7 + r() * 9); p.vx = (r() - 0.5) * 4; p.life = 0.9 + r() * 0.9; }
    else if (k === "flake") { p.vy = 5 + r() * 8; p.vx = (r() - 0.5) * 4; }
    else if (k === "drop") { p.vy = -(3 + r() * 6); p.vx = (r() - 0.5) * 6; p.life = 0.9 + r() * 0.7; }
    else if (k === "streak") { p.vx = this.flipDir * (30 + r() * 30); p.vy = (r() - 0.5) * 5; p.life = 0.35 + r() * 0.3; }
    else if (k === "rock") { p.vy = -(10 + r() * 16); p.vx = (r() - 0.5) * 14; p.life = 0.8 + r() * 0.5; }
    else if (k === "smoke") { p.vy = -(3 + r() * 6); p.vx = (r() - 0.5) * 4; p.life = 1 + r() * 0.9; }
    else if (k === "drip") { const d = f.drips.length ? f.drips[(r() * f.drips.length) | 0] : e; p.x = d[0] + PAD; p.y = d[1] + PAD + 1; p.vx = 0; p.vy = 0; p.hang = 0.5 + r() * 0.9; p.life = p.hang + 0.95; }
    else if (k === "splat") { p.vx = (r() < 0.5 ? -1 : 1) * (8 + r() * 18); p.vy = -(6 + r() * 12); p.life = 0.45 + r() * 0.3; }
    else if (k === "confetti") { p.vx = (r() - 0.5) * 5; p.vy = 3 + r() * 5; p.life = 1.4 + r() * 0.9; }
    else if (k === "bat") { p.vx = (r() < 0.5 ? -1 : 1) * (6 + r() * 10); p.vy = -(6 + r() * 8); p.life = 1.3 + r() * 0.7; }
    else if (k === "ghost") { p.vy = -(4 + r() * 6); p.vx = (r() - 0.5) * 4; p.life = 1.1 + r() * 0.8; }
    else if (k === "pump" || k === "skullp") { p.vy = -(6 + r() * 8); p.vx = (r() - 0.5) * 7; p.life = 0.9 + r() * 0.6; }
    else if (k === "candy") { p.vy = -(8 + r() * 12); p.vx = (r() - 0.5) * 9; p.life = 0.9 + r() * 0.7; }
    else if (k === "flare") { const a = f.all[(r() * f.all.length) | 0]; p.x = a[0] + PAD; p.y = a[1] + PAD; p.vx = 0; p.vy = 0; p.life = 0.4 + r() * 0.35; }   // ประกายแฉกบนตัวอาวุธ
    else if (k === "beam") { p.vx = 0; p.vy = -(26 + r() * 16); p.life = 0.45 + r() * 0.3; }   // ลำแสงพุ่งขึ้น
    else if (k === "orbit") { p.R = 9 + r() * 9; p.vx = 0; p.vy = 0; p.life = 1.2 + r() * 1.1; }   // ดาววนรอบกลางอาวุธ
    else if (k === "lant") { p.vy = -(5 + r() * 5); p.vx = (r() - 0.5) * 3; p.life = 1.6 + r() * 1.0; }   // โคมลอยขึ้นช้า ๆ
    else if (k === "ripple") { const d = f.drips.length ? f.drips[(r() * f.drips.length) | 0] : e; p.x = d[0] + PAD; p.y = d[1] + PAD + 2; p.vx = 0; p.vy = 0; p.life = 0.8 + r() * 0.4; }   // ระลอกน้ำใต้ขอบล่างอาวุธ
    else if (k === "leaf") { p.vx = (r() - 0.5) * 6; p.vy = 3 + r() * 5; p.life = 1.3 + r() * 0.9; }   // ใบตองร่วง
    else if (k === "mari") { p.vx = (r() - 0.5) * 7; p.vy = -(4 + r() * 6); p.life = 1.1 + r() * 0.8; }
    else if (k === "bubble") { p.vy = -(4 + r() * 6); p.vx = (r() - 0.5) * 3; p.life = 1 + r() * 0.8; p.sz = r() < 0.35 ? 2 : 1; }   // ฟองอากาศลอยขึ้นส่าย
    else if (k === "foam") { p.vx = (r() < 0.5 ? -1 : 1) * (6 + r() * 10); p.vy = -(2 + r() * 4); p.life = 0.45 + r() * 0.3; }   // ฟองคลื่นสาดออกข้าง
    else if (k === "bolt") { const an = r() * Math.PI * 2; p.vx = Math.cos(an) * 8; p.vy = Math.sin(an) * 8; p.life = 0.18 + r() * 0.16; p.zz = [0, 1, 2, 3, 4, 5].map(() => [r() < 0.5 ? -1 : 1, r() < 0.5 ? -1 : 1] as [number, number]); }   // สายฟ้าจิ๋วซิกแซก อายุสั้น
    this.parts.push(p);
  }
  /** ตีคริ: วาบขาวทับอาวุธ + วงแสงขยาย + ฟ้าผ่าลง 3 สาย (ธีม arc) + อนุภาคแตกกระจาย 34 เม็ด · ไม่มีเฟรมอาวุธ = ไม่ทำ */
  crit(): void {
    const f = this.f; if (!f || this.parts.length > 160) return;   // ผู้สวมอยู่นอกจอ (update ไม่เดิน) = ไม่สะสมอนุภาคไม่สิ้นสุด
    this.cp = 0.6; const r = this.r, ks = this.th.kinds;
    for (let i = 0; i < 34; i++) {
      const e = f.all[(r() * f.all.length) | 0], an = r() * Math.PI * 2, sp = 18 + r() * 30;
      let k = ks[(r() * ks.length) | 0][0]; if (k === "orbit" || k === "drip" || k === "ripple" || k === "flare") k = "gold";
      this.parts.push({ k, x: e[0] + PAD, y: e[1] + PAD, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - 6, age: 0, life: 0.45 + r() * 0.5, ph: r() * 6, h: [], zz: [0, 1, 2, 3].map(() => [r() < 0.5 ? -1 : 1, r() < 0.5 ? -1 : 1] as [number, number]) });
    }
  }
  update(dt: number): void {
    dt = Math.min(dt, 0.05); this.t += dt; this.cp = Math.max(0, this.cp - dt);
    const f = this.f;
    if (f) {
      const sz = Math.max(0.6, Math.min(1.6, f.all.length / 220));
      this.acc += this.th.rate * this.intensity * dt * sz; while (this.acc >= 1) { this.acc -= 1; this.spawn(); }
      this.tw += dt * 3.2 * this.intensity; while (this.tw >= 1) { this.tw -= 1; const a = f.all[(this.r() * f.all.length) | 0]; this.parts.push({ k: "tw", x: a[0] + PAD, y: a[1] + PAD, vx: 0, vy: 0, age: 0, life: 0.5 + this.r() * 0.3, ph: 0, h: [] }); }
    }
    for (const p of this.parts) {
      p.age += dt;
      if (p.k === "bubble") { p.x += Math.sin(p.age * 7 + p.ph) * 6 * dt + p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "wisp") { p.h.push([p.x, p.y]); if (p.h.length > 3) p.h.shift(); p.x += Math.sin(p.age * 6 + p.ph) * 10 * dt + p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "streak") { p.h.push([p.x, p.y]); if (p.h.length > 4) p.h.shift(); p.x += p.vx * dt; p.y += p.vy * dt + Math.sin(p.age * 14 + p.ph) * 8 * dt; }
      else if (p.k === "star" || p.k === "cres") { p.x += Math.sin(p.age * 2 + p.ph) * 3 * dt + p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "drop") { p.vy += 22 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "rock") { p.vy += 46 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "smoke") { p.x += Math.sin(p.age * 3 + p.ph) * 5 * dt + p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "drip") { if (p.age > (p.hang ?? 0)) { p.vy += 95 * dt; p.y += p.vy * dt; } }
      else if (p.k === "splat") { p.vy += 70 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "confetti") { p.x += Math.sin(p.age * 3 + p.ph) * 6 * dt + p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "bat") { p.x += p.vx * dt; p.y += p.vy * dt + Math.sin(p.age * 9 + p.ph) * 10 * dt; }
      else if (p.k === "ghost") { p.x += Math.sin(p.age * 4 + p.ph) * 7 * dt + p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "pump" || p.k === "skullp" || p.k === "candy") { p.vy += 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "flare" || p.k === "ripple") { /* อยู่กับที่ */ }
      else if (p.k === "lant") { p.x += Math.sin(p.age * 2 + p.ph) * 4 * dt + p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "leaf") { p.x += Math.sin(p.age * 3 + p.ph) * 10 * dt + p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "mari") { p.vy += 12 * dt; p.x += Math.sin(p.age * 4 + p.ph) * 5 * dt + p.vx * dt; p.y += p.vy * dt; }
      else if (p.k === "orbit") { if (f) { p.x = PAD + f.cx + Math.cos(p.age * 4 + p.ph) * (p.R ?? 9); p.y = PAD + f.cy + Math.sin(p.age * 4 + p.ph) * (p.R ?? 9) * 0.6; } }
      else { p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === "ember" || p.k === "gold" || p.k === "rbow") p.vx += Math.sin(p.age * 9 + p.ph) * 10 * dt; }
    }
    this.parts = this.parts.filter((p) => p.age < p.life);
    if (this.parts.length > 160) this.parts.splice(0, this.parts.length - 160);
  }
  private px(x: number, y: number, c: RGB, a = 1, w = 1, h = 1): void { const q = this.Lx; q.globalAlpha = Math.max(0, Math.min(1, a)); q.fillStyle = rgb(c); q.fillRect(Math.round(x), Math.round(y), w, h); }
  private band(q: CanvasRenderingContext2D, h: number, s: number, bw: number, col: RGB, a: number): void { q.globalAlpha = a; q.fillStyle = rgb(col); for (let y = 0; y < h; y++) q.fillRect(Math.round(s - y * 0.7 - bw / 2), y, bw, 1); q.globalAlpha = 1; }
  /** ธีม rb: ออร่า 2 ชั้นสีตามเวลา (หมุนวงล้อสี) */
  private rbGlow(f: WFrame): [HTMLCanvasElement, HTMLCanvasElement] {
    if (!this.rbG || this.rbG[0].width !== f.w || this.rbG[0].height !== f.h) this.rbG = [cv(f.w, f.h), cv(f.w, f.h)];
    const hu = (this.t * 70) % 360;
    this.rbG.forEach((c, i) => { const x = c.getContext("2d")!; x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, f.w, f.h); x.drawImage(f.sil, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = rgb(i ? hsv(hu + 50, 0.9, 0.85) : hsv(hu, 0.45, 1)); x.fillRect(0, 0, f.w, f.h); x.globalCompositeOperation = "source-over"; });
    return this.rbG;
  }
  /** ธีม rb: สีอนุภาค 4 ระดับ ตามเฉดของเม็ดนั้น (เปลี่ยนไปตามเวลา) */
  private rbE(p: Part): [RGB, RGB, RGB, RGB] { const h = p.ph * 57 + this.t * 90; return [hsv(h, 0.3, 1), hsv(h, 0.85, 1), hsv(h, 1, 0.75), hsv(h, 1, 0.45)]; }
  /** วาดเฟรมปัจจุบันลงผืนผ้าใบของตัวเอง (this.canvas) · ไม่มีเฟรมอาวุธ = วาดเฉพาะอนุภาคที่เหลือ */
  render(): void {
    const th = this.th, q = this.Lx, t = this.t, f = this.f;
    q.globalAlpha = 1; q.clearRect(0, 0, this.L.width, this.L.height);
    const fl = th.beat ? 0.74 + 0.34 * Math.pow(Math.max(0, Math.sin(t * 4.2)), 10) + 0.2 * Math.pow(Math.max(0, Math.sin(t * 4.2 - 0.9)), 10)
      : th.flick ? 0.8 + 0.2 * Math.sin(t * 17) + 0.1 * Math.sin(t * 29) : 1;
    if (f) {
      const pul = Math.min(1, (0.55 + 0.25 * Math.sin(t * 3.2) * this.intensity) * fl);
      const [g1, g2] = th.rb ? this.rbGlow(f) : [f.g1, f.g2];
      q.globalAlpha = Math.min(1, pul * 0.5); for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2]]) q.drawImage(g2, PAD + dx, PAD + dy);
      q.globalAlpha = Math.min(1, pul); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) q.drawImage(g1, PAD + dx, PAD + dy);
      if (th.gold) { const ex = pul * (0.55 + 0.25 * Math.sin(t * 5)); for (const R3 of [3, 4, 5]) { q.globalAlpha = Math.min(1, ex * (R3 === 3 ? 0.55 : R3 === 4 ? 0.34 : 0.2)); for (const [dx, dy] of [[-R3, 0], [R3, 0], [0, -R3], [0, R3], [-R3, -R3], [R3, R3], [-R3, R3], [R3, -R3], [-R3, -1], [R3, 1], [-1, -R3], [1, R3]]) q.drawImage(R3 === 3 ? g1 : g2, PAD + dx, PAD + dy); } }   // ออร่าทองชั้นนอก
      q.globalAlpha = 1;
      if (this.cp > 0 && f.gr) { const a = this.cp / 0.6, rr = Math.round(2 + (1 - a) * 4); q.globalAlpha = a * 0.85; for (let k = 0; k < 12; k++) { const an = (k * Math.PI) / 6; q.drawImage(f.gr, PAD + Math.round(Math.cos(an) * rr), PAD + Math.round(Math.sin(an) * rr)); } q.globalAlpha = a; for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [-1, 1], [1, -1]]) q.drawImage(g1, PAD + dx, PAD + dy); q.globalAlpha = 1; }   // วงแสงคริขยายออก
      q.drawImage(f.src, PAD, PAD);
      if (this.cp > 0.25 && f.gw) { q.globalAlpha = Math.min(1, (this.cp - 0.25) / 0.35) * 0.85; q.drawImage(f.gw, PAD, PAD); q.globalAlpha = 1; }   // วาบขาวทับอาวุธ
      const o = this.Ox; o.clearRect(0, 0, f.w, f.h);
      if (th.pat === "scale" && th.patc) { const sc = Math.floor(t * 3); o.fillStyle = rgb(th.patc); o.globalAlpha = 0.42; for (const [x, y] of f.all) { const xx = x + ((y >> 1) & 1) * 2 + sc; if (y % 2 === 0 && ((xx % 4) + 4) % 4 === 0) o.fillRect(x, y, 1, 1); } o.globalAlpha = 1; }
      else if (th.pat === "wave" && th.patc) { o.fillStyle = rgb(th.patc); o.globalAlpha = 0.45; const sc = t * 7; for (const [x, y] of f.all) if (Math.sin((x + y * 0.6) * 0.9 - sc) > 0.72) o.fillRect(x, y, 1, 1); o.globalAlpha = 1; }
      else if (th.pat === "stone" && th.patc) { o.fillStyle = rgb(th.patc); o.globalAlpha = 0.4; for (const [x, y] of f.all) if ((x * 7 + y * 13) % 11 === 0) o.fillRect(x, y, 1, 1); o.globalAlpha = 1; }
      else if (th.pat === "rainbow") {   // แถบรุ้ง 7 สีกวาดเฉียงผ่านอาวุธ
        const pp = th.per || 2.6, L2 = f.w + f.h * 0.7 + 14, s2 = ((t % pp) / pp) * L2 - 8;
        for (const [x, y] of f.all) { const d = x + y * 0.7 - s2; if (Math.abs(d) < 10) { o.globalAlpha = Math.min(1, (1 - Math.abs(d) / 13) * 1.1) * 0.78; o.fillStyle = rgb(RB7[Math.max(0, Math.min(6, Math.floor(((d + 10) / 20) * 7)))]); o.fillRect(x, y, 1, 1); } }
        o.globalAlpha = 1;
      }
      else if (th.pat === "holo") { o.globalAlpha = 0.42; for (const [x, y] of f.all) { o.fillStyle = rgb(hsv(x * 6 + y * 4 + t * 90, 0.7, 1)); o.fillRect(x, y, 1, 1); } o.globalAlpha = 1; }   // สีรุ้งไหลทั่วอาวุธ
      else if (th.pat === "vein" && th.patc) {   // เส้นเลือดเต้นไล่ลงตามแนวตั้ง + จุดคราบเลือดเข้ม
        o.fillStyle = rgb(th.patc); const ph = t * 2.6;
        for (const [x, y] of f.all) { const v = Math.sin(x * 0.55 + y * 0.9 + Math.sin(y * 0.45 + x * 0.2) * 2.2); if (v > 0.86) { o.globalAlpha = Math.min(1, 0.75 * (0.5 + 0.5 * Math.sin(ph - y * 0.28))); o.fillRect(x, y, 1, 1); } }
        o.fillStyle = rgb([84, 6, 16]); o.globalAlpha = 0.6;
        for (const [x, y] of f.all) if ((x * 17 + y * 29) % 23 === 0 || (x * 5 + y * 11) % 31 === 0) o.fillRect(x, y, 1, 2 + (x % 3));
        o.globalAlpha = 1;
      }
      else if (th.pat === "stripe" && th.patc) { o.fillStyle = rgb(th.patc); o.globalAlpha = 0.5; const sc = Math.floor(t * 6); for (const [x, y] of f.all) if ((((x + y + sc) % 9) + 9) % 9 < 3) o.fillRect(x, y, 1, 1); o.globalAlpha = 1; }   // ลายทางเฉียงไหล (ฟักทอง/ลูกอม)
      else if (th.pat === "brocade" && th.patc) {   // ลายไหมยกดอกตาข่ายเฉียง (ประทีปดาวเรือง): เส้นตาข่ายเต้นเป็นคลื่น + จุดกลางช่องสีแถบแสง
        const pc = rgb(th.patc), cc = rgb(th.sweep[0]);
        for (const [x, y] of f.all) { const d1 = (x + y) % 6 === 0, d2 = (((x - y) % 6) + 6) % 6 === 0; if (d1 || d2) { o.globalAlpha = 0.34 + 0.34 * Math.sin(t * 3 - (x + y) * 0.4); o.fillStyle = pc; o.fillRect(x, y, 1, 1); } else if ((x + y) % 6 === 3 && (((x - y) % 6) + 6) % 6 === 3) { o.globalAlpha = 0.7; o.fillStyle = cc; o.fillRect(x, y, 1, 1); } }
        o.globalAlpha = 1;
      }
      else if (th.pat === "tide" && th.patc) {   // คลื่นไหลเฉียงบนตัวอาวุธ: สันขาว → น้ำฟ้า → ร่องน้ำเงินเข้ม
        const sc = t * 9, pc = rgb(th.patc);
        for (const [x, y] of f.all) { const ph = (((x * 0.55 - y * 0.85 + sc) % 7) + 7) % 7; if (ph < 1.1) { o.globalAlpha = 0.75; o.fillStyle = "rgb(255,255,255)"; o.fillRect(x, y, 1, 1); } else if (ph < 2.8) { o.globalAlpha = 0.42; o.fillStyle = pc; o.fillRect(x, y, 1, 1); } else if (ph > 5.6) { o.globalAlpha = 0.3; o.fillStyle = "rgb(20,70,170)"; o.fillRect(x, y, 1, 1); } }
        o.globalAlpha = 1;
      }
      else if (th.pat === "leafv" && th.patc) { o.fillStyle = rgb(th.patc); o.globalAlpha = 0.45; const sc = Math.floor(t * 4); for (const [x, y] of f.all) if ((((x * 2 - y + sc) % 6) + 6) % 6 === 0) o.fillRect(x, y, 1, 1); o.globalAlpha = 1; }   // เส้นใบตองเฉียงไหล
      const per = th.per || 2.2, Lw = f.w + f.h * 0.7 + 14, s = ((t % per) / per) * Lw - 6;
      this.band(o, f.h, s, 5, th.sweep[0], 0.55); this.band(o, f.h, s, 2, th.sweep[1], 0.85);
      if (th.gold) { const s2 = (((t + per * 0.5) % per) / per) * Lw - 6; this.band(o, f.h, s2, 4, th.sweep[0], 0.5); this.band(o, f.h, s2, 1, [255, 255, 255], 0.9); }   // แถบแสงเส้นที่สอง (ครึ่งรอบหลัง)
      if (th.tint) { o.globalAlpha = Math.max(0, (th.tint[3] + 0.08 * Math.sin(t * 2.3)) * fl); o.fillStyle = `rgb(${th.tint[0]},${th.tint[1]},${th.tint[2]})`; o.fillRect(0, 0, f.w, f.h); o.globalAlpha = 1; }
      o.globalCompositeOperation = "destination-in"; o.drawImage(f.sil, 0, 0); o.globalCompositeOperation = "source-over";
      q.drawImage(this.O, PAD, PAD);
      if (th.pat === "arc" && f.edge.length && f.eset) this.arcs(f);
      if (th.pat === "tide" && f.ax) this.tide(f.ax);
    }
    for (const p of this.parts) {
      const E = th.rb ? this.rbE(p) : th.ember;
      const fr = p.age / p.life, fade = Math.min(1, (1 - fr) * 2), ci = Math.min(3, Math.floor(fr * 4));
      if (p.k === "ember" || p.k === "gold") { this.px(p.x, p.y, p.k === "gold" ? th.spark : E[ci], fade); if (p.k === "gold" && fr < 0.6 && Math.sin(p.age * 30) > 0) this.px(p.x, p.y - 1, [255, 255, 230], fade * 0.7); }
      else if (p.k === "wisp") { p.h.forEach((hp, i) => this.px(hp[0], hp[1], E[Math.min(3, ci + 1)], fade * (0.3 + 0.2 * i))); this.px(p.x, p.y, E[ci], fade); }
      else if (p.k === "rbow") { this.px(p.x, p.y, E[1], fade); if (p.ph > 3) this.px(p.x + 1, p.y, E[2], fade * 0.8); if (fr < 0.55 && Math.sin(p.age * 26 + p.ph) > 0) this.px(p.x, p.y - 1, E[0], fade * 0.85); }
      else if (p.k === "drip") {   // ค้างที่ขอบแล้วป่องขึ้นเรื่อย ๆ → ร่วงเป็นสายยืดตามความเร็ว
        const da = Math.min(1, (1 - fr) * 3.2), hang = p.hang ?? 0;
        if (p.age <= hang) {
          const g = Math.min(1, p.age / hang); this.px(p.x, p.y, E[1], da); if (g > 0.25) this.px(p.x, p.y + 1, E[1], da);
          if (g > 0.6) { this.px(p.x, p.y + 2, E[1], da); this.px(p.x - 1, p.y + 2, E[2], da * 0.8); this.px(p.x + 1, p.y + 2, E[2], da * 0.8); }
          if (g > 0.85) { this.px(p.x, p.y + 3, E[2], da); this.px(p.x, p.y + 2, E[0], da * 0.8); }
        } else {
          const L = Math.min(5, 2 + Math.floor(p.vy * 0.06));
          for (let i = 0; i < L; i++) this.px(p.x, p.y + i, i === L - 1 ? E[1] : E[2], da * (i === L - 1 ? 1 : 0.75));
          this.px(p.x, p.y + L - 1, E[1], da); this.px(p.x, p.y + L - 2, E[0], da * 0.7); this.px(p.x - 1, p.y + L - 1, E[2], da * 0.6); this.px(p.x + 1, p.y + L - 1, E[2], da * 0.6);
        }
      }
      else if (p.k === "confetti") { const hz = Math.sin(p.age * 5 + p.ph) > 0; this.px(p.x, p.y, CONFETTI[Math.floor((p.ph / 6) * 5) % 5], fade, hz ? 2 : 1, hz ? 1 : 2); }   // พลิกแนวนอน/ตั้งเหมือนกระดาษหมุน
      else if (p.k === "bat") { const B = BAT[Math.floor(p.age * 9) % 2]; for (const [dx, dy] of B) this.px(p.x + dx - 2, p.y + dy - 1, E[1], fade * 0.95); this.px(p.x, p.y, E[0], fade); }
      else if (p.k === "ghost") { const bob = Math.sin(p.age * 6 + p.ph) > 0 ? 0 : 1; for (const [dx, dy] of GHOST) this.px(p.x + dx - 2, p.y + dy - 2 + bob, E[0], fade * 0.9); this.px(p.x - 1, p.y - 1 + bob, E[3], fade); this.px(p.x, p.y - 1 + bob, E[3], fade); }   // ตา 2 จุด
      else if (p.k === "pump") { this.px(p.x, p.y - 1, [90, 200, 80], fade); for (const [dx, dy, c] of [[-1, 0, 1], [0, 0, 0], [1, 0, 1], [-1, 1, 2], [0, 1, 2], [1, 1, 2]]) this.px(p.x + dx, p.y + dy, E[c], fade); if (Math.sin(p.age * 20 + p.ph) > 0) this.px(p.x, p.y + 1, [255, 230, 120], fade * 0.9); }   // ขั้วเขียว + ไฟในฟักทองกะพริบ
      else if (p.k === "skullp") { for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [0, 1]]) this.px(p.x + dx, p.y + dy, E[0], fade); this.px(p.x - 1, p.y, E[3], fade); this.px(p.x + 1, p.y, E[3], fade); }
      else if (p.k === "candy") { const i = Math.floor(p.ph), c = HW_CANDY[i % 4], c2 = HW_CANDY[(i + 1) % 4], sp = Math.sin(p.age * 18 + p.ph) > 0; this.px(p.x, p.y, c, fade, 2, 1); this.px(p.x - 1, p.y - (sp ? 1 : 0), c2, fade); this.px(p.x + 2, p.y - (sp ? 0 : 1), c2, fade); this.px(p.x, p.y + 1, [255, 255, 255], fade * 0.45); }   // ลูกอม + ปลายกระดาษห่อบิดสลับ
      else if (p.k === "lant") {   // โคมลอย: ฝาเข้ม + ตัวโคม 3×3 (ไส้กลางเรืองกะพริบ) + ไฟใต้โคม
        const fl2 = 0.75 + 0.25 * Math.sin(p.age * 16 + p.ph);
        for (const dx of [-1, 0, 1]) this.px(p.x + dx, p.y - 1, E[2], fade);
        for (let yy = 0; yy < 3; yy++) { this.px(p.x - 1, p.y + yy, E[1], fade); this.px(p.x, p.y + yy, yy === 2 ? [255, 255, 220] : E[0], fade * fl2); this.px(p.x + 1, p.y + yy, E[1], fade); }
        this.px(p.x, p.y + 3, [255, 240, 170], fade * fl2);
      }
      else if (p.k === "ripple") { const R = 1 + fr * 7, a3 = (1 - fr) * 0.9, n3 = Math.max(6, Math.round(R * 5)); for (let i = 0; i < n3; i++) { const an = (i / n3) * Math.PI * 2; this.px(p.x + Math.cos(an) * R, p.y + Math.sin(an) * R * 0.35, fr < 0.4 ? E[0] : E[1], a3); } }   // วงรีขยายออก
      else if (p.k === "leaf") { const h2 = Math.sin(p.age * 5 + p.ph) > 0; this.px(p.x, p.y, E[1], fade, h2 ? 3 : 2, h2 ? 1 : 2); this.px(p.x + (h2 ? 1 : 0), p.y, E[0], fade * 0.8); this.px(p.x + (h2 ? 2 : 1), p.y + (h2 ? 0 : 1), E[2], fade * 0.9); }   // พลิกแนวนอน/เฉียงตอนร่วง
      else if (p.k === "mari") { this.px(p.x, p.y, MARI[2], fade); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this.px(p.x + dx, p.y + dy, MARI[0], fade); for (const [dx, dy] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) this.px(p.x + dx, p.y + dy, MARI[1], fade * 0.75); }
      else if (p.k === "splat") { this.px(p.x, p.y, E[1], fade, 2, 1); this.px(p.x - Math.sign(p.vx), p.y + 1, E[2], fade * 0.7); }
      else if (p.k === "bubble") {   // ฟองเล็ก = กากบาท 4 จุด + ไฮไลต์ · ฟองใหญ่ = วงแหวน 12 จุด + ไฮไลต์
        const a = fade * 0.9;
        if ((p.sz ?? 1) === 1) { this.px(p.x, p.y - 1, E[1], a); this.px(p.x - 1, p.y, E[1], a); this.px(p.x + 1, p.y, E[1], a); this.px(p.x, p.y + 1, E[2], a); this.px(p.x - 1, p.y - 1, [255, 255, 255], a * 0.8); }
        else { for (const [dx, dy] of BUBBLE2) this.px(p.x + dx, p.y + dy, dy > 0 ? E[2] : E[1], a); this.px(p.x - 1, p.y - 1, [255, 255, 255], a); }
      }
      else if (p.k === "foam") { this.px(p.x, p.y, [255, 255, 255], fade, 2, 1); this.px(p.x + (p.vx > 0 ? -1 : 2), p.y, E[1], fade * 0.7); }
      else if (p.k === "flake") { this.px(p.x, p.y, E[1], fade); this.px(p.x + 1, p.y, E[2], fade * 0.7); }
      else if (p.k === "drop") { this.px(p.x, p.y, E[1], fade); this.px(p.x, p.y + 1, E[2], fade); this.px(p.x, p.y - 1, E[0], fade * 0.7); }
      else if (p.k === "streak") { const sg = p.vx > 0 ? -1 : 1; p.h.forEach((hp, i) => this.px(hp[0], hp[1], E[1], fade * (0.25 + 0.18 * i))); this.px(p.x, p.y, E[0], fade); this.px(p.x + sg, p.y, E[1], fade * 0.8); }
      else if (p.k === "rock") { this.px(p.x, p.y, E[Math.min(3, 1 + Math.floor(fr * 3))], fade, 2, 2); this.px(p.x, p.y, E[0], fade * 0.7); }
      else if (p.k === "smoke") { const sz = fr < 0.4 ? 2 : 3; this.px(p.x, p.y, E[Math.min(3, 1 + Math.floor(fr * 3))], fade * 0.6, sz, sz); }
      else if (p.k === "star" || p.k === "cres") {
        const tw = 0.6 + 0.4 * Math.sin(p.age * 10 + p.ph);
        if (p.k === "star") { this.px(p.x, p.y, E[0], fade * tw); if (tw > 0.85) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this.px(p.x + dx, p.y + dy, E[1], fade * 0.7); }
        else { for (const [dx, dy] of [[0, -1], [-1, 0], [-1, 1], [0, 2]]) this.px(p.x + dx, p.y + dy, E[1], fade * 0.9); this.px(p.x, p.y + 1, E[0], fade * 0.6); }
      } else if (p.k === "flare") {   // ประกายแฉก 4+4 ทิศ ยืดแล้วหด
        const sz = Math.sin(Math.PI * fr), L1 = 1 + Math.round(6 * sz), L2 = Math.round(3 * sz);
        this.px(p.x, p.y, [255, 255, 255], 1);
        for (let i = 1; i <= L1; i++) { const al = (1 - i / (L1 + 1)) * sz + 0.15, c = i < 3 ? E[0] : E[1]; this.px(p.x + i, p.y, c, al); this.px(p.x - i, p.y, c, al); this.px(p.x, p.y + i, c, al); this.px(p.x, p.y - i, c, al); }
        for (let i = 1; i <= L2; i++) { this.px(p.x + i, p.y + i, E[1], 0.7 * sz); this.px(p.x - i, p.y - i, E[1], 0.7 * sz); this.px(p.x + i, p.y - i, E[1], 0.7 * sz); this.px(p.x - i, p.y + i, E[1], 0.7 * sz); }
      } else if (p.k === "beam") { for (let i = 0; i < 9; i++) this.px(p.x, p.y + i, E[Math.min(3, i >> 1)], fade * (1 - i / 10)); }
      else if (p.k === "orbit") { const tw3 = 0.6 + 0.4 * Math.sin(p.age * 14 + p.ph), oa = Math.min(1, fr * 6, (1 - fr) * 3) * tw3; this.px(p.x, p.y, [255, 255, 255], oa); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this.px(p.x + dx, p.y + dy, E[1], oa * 0.8); }
      else if (p.k === "bolt" && p.zz) { let x = p.x, y = p.y; this.px(x, y, [255, 255, 255], fade); for (const [dx, dy] of p.zz) { x += dx; y += dy; this.px(x, y, E[1], fade); this.px(x + 1, y, [70, 150, 255], fade * 0.35); this.px(x - 1, y, [70, 150, 255], fade * 0.35); } this.px(x, y, th.spark, fade); }
      else if (p.k === "tw") {
        const a = Math.sin(Math.PI * fr), c = th.spark;
        this.px(p.x, p.y, [255, 255, 255], a);
        if (a > 0.35) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this.px(p.x + dx, p.y + dy, c, a);
        if (a > 0.85) for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) this.px(p.x + dx, p.y + dy, c, 0.6);
      }
    }
    if (th.pulse && f) for (let rr = 0; rr < 2; rr++) {   // วงคลื่นทองขยายออกจากกลางอาวุธ
      const ph2 = ((t + rr * 0.6) % 1.2) / 1.2, R2 = 3 + ph2 * 24, n2 = Math.round(R2 * 5);
      for (let i = 0; i < n2; i++) { const an = (i / n2) * Math.PI * 2; this.px(PAD + f.cx + Math.cos(an) * R2 * 1.2, PAD + f.cy + Math.sin(an) * R2 * 0.7, rr ? th.sweep[0] : [255, 255, 255], (1 - ph2) * 0.7); }
    }
    q.globalAlpha = 1;
  }
  /** ธีม tide (คลื่นมหานที): คลื่นเกลียว 2 เส้นพันรอบแกนยาวอาวุธ (ด้านหน้าขาว/ฟ้า ด้านหลังน้ำเงินจาง) · ละอองพุ่งที่ปลายอาวุธทุก 1/0.7 วิ · ตอนคริ คลื่นกว้างขึ้น + ประกายทอง 10 จุดวิ่งตามคลื่น */
  private tide(A: WAxis): void {
    const t = this.t, crit = this.cp > 0 ? this.cp / 0.6 : 0, rad = 3.2 + 2.5 * crit, L = A.hi - A.lo;
    for (let i = 0; i < 2; i++) for (let u = A.lo - 1; u <= A.hi + 1; u += 0.5) {
      const ph = u * 0.42 - t * 6 + i * Math.PI, off = Math.sin(ph) * rad, dep = Math.cos(ph), x = PAD + A.cx + A.ux * u + A.nx * off, y = PAD + A.cy + A.uy * u + A.ny * off, fe = Math.min(1, (u - A.lo + 1) / 4, (A.hi + 1 - u) / 4);
      if (dep > 0) this.px(x, y, dep > 0.6 ? [255, 255, 255] : [170, 235, 255], 0.95 * fe); else this.px(x, y, [40, 120, 225], 0.35 * fe);
    }
    const tip = (t * 0.7) % 1;
    if (tip < 0.3) { const u = A.hi + 1, x = PAD + A.cx + A.ux * u, y = PAD + A.cy + A.uy * u, k = tip / 0.3, a0 = Math.atan2(A.uy, A.ux); for (let j = 0; j < 7; j++) { const an = a0 + (j - 3) * 0.35, d = 2 + k * 7; this.px(x + Math.cos(an) * d, y + Math.sin(an) * d - k * 2, j % 2 ? [170, 235, 255] : [255, 255, 255], 1 - k); } }
    if (crit > 0) for (let j = 0; j < 10; j++) { const g = (j * 0.618 + t * 0.9) % 1, u = A.lo + g * L, w = Math.sin(g * 20 + t * 9) * rad * 1.6; this.px(PAD + A.cx + A.ux * u + A.nx * w, PAD + A.cy + A.uy * u + A.ny * w, [255, 236, 140], crit); }
  }
  /** ธีม arc (อัสนีบาต): สายฟ้าไต่ตามขอบอาวุธ 6 เส้น เปลี่ยนรูปทุก 1/18 วิ · ฟ้าผ่าลงอาวุธทุก 1.1 วิ · ตอนคริฟ้าผ่า 3 สาย */
  private arcs(f: WFrame): void {
    const th = this.th, t = this.t, w = f.w, eset = f.eset!, patc = th.patc ?? [230, 250, 255];
    const gp = (x: number, y: number, c: RGB, al: number) => { this.px(x, y, c, al); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this.px(x + dx, y + dy, [70, 150, 255], al * 0.35); };
    const ar = mb(Math.floor(t * 18) * 7919 + 3);
    for (let a = 0; a < 6; a++) {
      let [x, y] = f.edge[(ar() * f.edge.length) | 0]; const seen = new Set<number>();
      for (let st = 0; st < 14; st++) {
        const jx = ar() < 0.35 ? (ar() < 0.5 ? -1 : 1) : 0, jy = ar() < 0.35 ? (ar() < 0.5 ? -1 : 1) : 0;
        gp(x + PAD + jx, y + PAD + jy, st % 3 === 0 ? [255, 255, 255] : patc, 0.95);
        if (ar() < 0.12) { let bx = x + PAD, by = y + PAD; const dx0 = ar() < 0.5 ? -1 : 1, dy0 = ar() < 0.5 ? -1 : 1; for (let k = 0; k < 3; k++) { bx += dx0; by += ar() < 0.6 ? dy0 : 0; this.px(bx, by, [160, 220, 255], 0.8 - k * 0.2); } }   // กิ่งแตก
        seen.add(y * w + x);
        let nx: [number, number] | null = null;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1], [2, 0], [0, 2], [-2, 0], [0, -2]]) { const k2 = (y + dy) * w + (x + dx); if (eset.has(k2) && !seen.has(k2) && ar() < 0.8) { nx = [x + dx, y + dy]; break; } }
        if (!nx) break; [x, y] = nx;
      }
    }
    const strike = (sd: number, al: number) => {   // ฟ้าผ่าจากขอบบนผืนผ้าใบลงจุดขอบอาวุธ
      const sr = mb(sd), [tx, ty] = f.edge[(sr() * f.edge.length) | 0]; let x = tx + PAD + (sr() - 0.5) * 8, y = 0; const X1 = tx + PAD, Y1 = ty + PAD;
      while (y < Y1) { const ny = Math.min(Y1, y + 2 + sr() * 3), nx = y + 5 >= Y1 ? X1 : x + (sr() - 0.5) * 4, L = Math.max(1, Math.ceil(Math.hypot(nx - x, ny - y))); for (let d = 0; d <= L; d++) gp(Math.round(x + ((nx - x) * d) / L), Math.round(y + ((ny - y) * d) / L), [255, 255, 255], al); x = nx; y = ny; }
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [-1, -1], [1, -1]]) this.px(X1 + dx, Y1 + dy, [255, 240, 140], al * 0.9);
    };
    const ph = t % 1.1; if (ph < 0.14) strike(Math.floor(t / 1.1) * 31 + 5, 1 - ph / 0.14);
    if (this.cp > 0.3) for (let i = 0; i < 3; i++) strike(Math.floor(t * 25) * 17 + i * 101, Math.min(1, (this.cp - 0.3) / 0.3));
  }
}
