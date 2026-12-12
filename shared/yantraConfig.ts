// ระบบลงยันต์ที่ช่างตีบวก (แพ็ก blacksmith_pack 2 · 2026-11-09) · ฟังก์ชันล้วน ไม่มี I/O · server ตัดสิน client ใช้แสดงผล
// อาวุธ/ชุด 1 ชิ้นลงได้ 1 ยันต์ (ชุดสุ่มจากตารางป้องกัน YAN_ARMOR_IDS) · ผ้ายันต์ 1 ผืน + 30,000 เบี้ยต่อครั้ง · สุ่มจากตาราง YANS (57 แบบ ย้ายมาจาก design-reference.html ครบทุกแถว)
// เก็บในค่าสุ่มของชิ้น roll.y = { i: id, v: ค่าที่สุ่มได้ } (ติดชิ้นไปทุกที่ เหมือนปลุกเสก)
// มีผลทุกที่รวมช่อง PK · ใน PK ผลแรงลดครึ่ง (YAN_PK_STRONG_MUL · ผู้ใช้เลือก 2026-11-09)

export const YAN_ENABLED = true;
/** ไอเทมผ้ายันต์ */
export const YAN_ITEM = "pha_yant";
/** เบี้ยต่อการลงยันต์ 1 ครั้ง */
export const YAN_COST = 30_000;
/** การันตี: สุ่มครบ N ครั้งโดยไม่ได้ล้ำค่า/ตำนาน ครั้งที่ N สุ่มเฉพาะล้ำค่า/ตำนาน (นับต่อบัญชี) */
export const YAN_PITY = 150;
/** ร้านช่างตีบวก: ผืนแรก 800,000 เบี้ย · ผืนถัดไปแพงขึ้น 25% (ปัดหลักหมื่น) · 20 ผืนต่อวันต่อบัญชี รีเซ็ตเที่ยงคืน */
export const YAN_SHOP = { first: 800_000, step: 1.25, round: 10_000, maxPerDay: 20 } as const;
/** ราคาผืนที่ (n+1) ของวัน (n = ซื้อไปแล้ววันนี้) */
export const yanShopPrice = (n: number): number => Math.round((YAN_SHOP.first * Math.pow(YAN_SHOP.step, Math.max(0, n))) / YAN_SHOP.round) * YAN_SHOP.round;
/** ราคารวมถ้าซื้อเพิ่ม k ผืน (ซื้อไปแล้ว n ผืนวันนี้) */
export const yanShopTotal = (n: number, k: number): number => { let t = 0; for (let i = 0; i < k; i++) t += yanShopPrice(n + i); return t; };
/** แหล่งผ้ายันต์ (ค่าทั้งหมดตามสเปก) */
export const YAN_SOURCES = {
  /** มอนทั่วไป: 0.05% + 0.01% ทุก 10 เลเวลของมอน */
  mobPct: 0.05, mobPctPer10Lv: 0.01,   // ผู้ใช้สั่ง 2026-11-10 "ยากขึ้นมาก ๆ": ลด 10 เท่า (เดิม 0.5 + 0.1 · มอน Lv200 จาก 2.5% เหลือ 0.25%)
  /** บอสดรอปแน่นอน 1–3 ผืน */
  boss: [1, 3] as const,
  /** ภารกิจรายวันทำครบ */
  daily: 3,
  /** ดันเจี้ยน (เสือ / หอคอย) เคลียร์ครั้งแรกของวัน · ชั้นสูงได้มากขึ้น (+1 ต่อระดับที่สูงขึ้น) */
  dungeonFirst: 5,
} as const;
/** ตัวคูณผลแรงในช่อง PK (มหาอุด ไม่รับดาเมจ · คงกระพัน ฟื้นตอนตาย · หนามทุเรียน สะท้อน · ราหู ตีซ้ำ) */
export const YAN_PK_STRONG_MUL = 0.5;

export type YanTier = "n" | "g" | "r" | "e" | "l";
export type YanCat = "atk" | "crit" | "def" | "heal" | "elem" | "stat" | "spd" | "hunt" | "skill" | "farm";
export interface YanDef { id: string; name: string; t: YanTier; c: YanCat; fx: string; a: number; b: number; low: boolean }
export const YAN_TIER: Readonly<Record<YanTier, { name: string; color: string; pct: number }>> = {
  n: { name: "ธรรมดา", color: "#d9d2c4", pct: 72 }, g: { name: "ดี", color: "#7fe39a", pct: 21 }, r: { name: "หายาก", color: "#6fb4ff", pct: 5.5 },
  e: { name: "ล้ำค่า", color: "#c58cff", pct: 1.3 }, l: { name: "ตำนาน", color: "#ffad4a", pct: 0.2 },
};
export const YAN_TIERS: readonly YanTier[] = ["n", "g", "r", "e", "l"];
export const YAN_CAT: Readonly<Record<YanCat, string>> = { atk: "โจมตี", crit: "คริ", def: "ป้องกัน", heal: "ฟื้นฟู", elem: "ธาตุ", stat: "ติดสถานะ", spd: "ความเร็ว", hunt: "บอส/มอน", skill: "สกิล", farm: "ฟาร์ม" };

const RAW: [string, string, YanTier, YanCat, string, number, number, number?][] = [
  ["ha", "ยันต์ห้าแถว", "n", "atk", "ATK +{v}%", 2, 4],
  ["tri", "ยันต์ตรีสิงห์", "n", "atk", "MATK +{v}%", 2, 4],
  ["ta", "ยันต์ดวงตาพระ", "n", "atk", "HIT +{v}", 5, 12],
  ["mue", "ยันต์มือเสือ", "n", "crit", "คริติคอล +{v}%", 1, 3],
  ["pad", "ยันต์แปดทิศ", "n", "def", "หลบหลีก +{v}%", 2, 4],
  ["kraw", "ยันต์เกราะเพชร", "n", "def", "DEF +{v}%", 3, 5],
  ["takrut", "ยันต์ตะกรุดโทน", "n", "def", "HP สูงสุด +{v}%", 3, 5],
  ["jai", "ยันต์ใจเพชร", "n", "def", "ต้านการติดสถานะ +{v}%", 3, 6],
  ["mon", "ยันต์น้ำมนต์", "n", "heal", "ฟื้น HP {v} ต่อวินาที", 5, 15],
  ["lom", "ยันต์พระพายพัด", "n", "spd", "ความเร็วโจมตี +{v}%", 2, 4],
  ["kao", "ยันต์ก้าวย่าง", "n", "spd", "ความเร็วเดิน +{v}%", 3, 6],
  ["jit", "ยันต์กระแสจิต", "n", "skill", "MP สูงสุด +{v}%", 3, 6],
  ["fai", "ยันต์ไฟลุก", "n", "elem", "ดาเมจธาตุไฟ +{v}%", 3, 5],
  ["nam", "ยันต์สายน้ำ", "n", "elem", "ดาเมจธาตุน้ำ +{v}%", 3, 5],
  ["metta", "ยันต์เมตตา", "n", "farm", "EXP ที่ได้ +{v}%", 2, 5],
  ["thung", "ยันต์ถุงเงิน", "n", "farm", "เบี้ยที่ได้ +{v}%", 3, 6],
  ["krod", "ยันต์ลมกรด", "g", "elem", "ดาเมจธาตุลม +{v}%", 4, 7],
  ["thorani", "ยันต์ธรณี", "g", "elem", "ดาเมจธาตุดิน +{v}%", 4, 7],
  ["suriya", "ยันต์สุริยะ", "g", "elem", "ดาเมจธาตุแสง +{v}%", 4, 7],
  ["ratri", "ยันต์ราตรี", "g", "elem", "ดาเมจธาตุมืด +{v}%", 4, 7],
  ["chan", "ยันต์จันทร์เพ็ญ", "g", "heal", "ดูดเลือด {v}% ของดาเมจที่ทำ", 2, 4],
  ["thepnom", "ยันต์เทพพนม", "g", "heal", "ฮีลและยาที่ได้รับ +{v}%", 6, 12],
  ["sing", "ยันต์หัวใจสิงห์", "g", "crit", "ดาเมจคริติคอล +{v}%", 6, 12],
  ["tlu", "ยันต์ทะลวงเกราะ", "g", "atk", "เจาะเกราะ {v}% (ไม่สน DEF)", 4, 8],
  ["pran", "ยันต์พรานป่า", "g", "hunt", "ดาเมจกับมอนทั่วไป +{v}%", 5, 9],
  ["samathi", "ยันต์สมาธิ", "g", "skill", "คูลดาวน์สกิล -{v}%", 3, 6],
  ["prayat", "ยันต์ประหยัดมนต์", "g", "skill", "สกิลใช้ MP ลดลง {v}%", 5, 10],
  ["chok", "ยันต์โชคลาภ", "g", "farm", "โอกาสดรอปของ +{v}%", 3, 6],
  ["nam2", "ยันต์หนามทุเรียน", "g", "def", "สะท้อนดาเมจ {v}% กลับใส่ผู้โจมตี", 4, 8],
  ["krawtong", "ยันต์เกราะทอง", "g", "def", "ลดดาเมจที่ได้รับ {v}%", 2, 4],
  ["suea", "ยันต์เสือเผ่น", "r", "crit", "ติดคริมีโอกาส 15% ได้ความเร็วโจมตี +{v}% นาน 3 วิ", 10, 20],
  ["hanu", "ยันต์หนุมานเชิญธง", "r", "atk", "โจมตีมีโอกาส 8% ได้ ATK +{v}% นาน 5 วิ", 10, 16],
  ["phayak", "ยันต์พยัคฆ์คลั่ง", "r", "atk", "HP ต่ำกว่า 40% ได้ ATK +{v}%", 12, 20],
  ["nak", "ยันต์นาคราช", "r", "stat", "โจมตีมีโอกาส 10% ติดพิษ {v}% ของ ATK ต่อวิ นาน 4 วิ", 2, 4],
  ["akkhani", "ยันต์อัคนีกาฬ", "r", "stat", "โจมตีมีโอกาส 10% ติดไฟ {v}% ของ ATK ต่อวิ นาน 3 วิ", 3, 5],
  ["himma", "ยันต์หิมพานต์", "r", "stat", "โจมตีมีโอกาส {v}% ทำให้ศัตรูช้าลง 30% นาน 2 วิ", 6, 10],
  ["fafad", "ยันต์สายฟ้าฟาด", "r", "stat", "โจมตีมีโอกาส {v}% เรียกสายฟ้าฟาดเพิ่ม 60% ของ ATK", 5, 9],
  ["luang", "ยันต์ลวงตา", "r", "def", "ถูกโจมตีมีโอกาส {v}% หลบได้แน่นอน", 4, 7],
  ["kot", "ยันต์คชสาร", "r", "def", "HP ต่ำกว่า 30% ได้ DEF +{v}%", 15, 25],
  ["lao", "ยันต์ล่าเหยื่อ", "r", "hunt", "ศัตรู HP ต่ำกว่า 30% ทำดาเมจ +{v}%", 10, 18],
  ["kanes", "ยันต์พระพิฆเนศ", "r", "skill", "ใช้สกิลมีโอกาส {v}% ไม่เสีย MP", 8, 14],
  ["kwang", "ยันต์กวางทอง", "r", "spd", "หลบหลีกสำเร็จ ได้ความเร็วเดิน +{v}% นาน 3 วิ", 20, 35],
  ["winyan", "ยันต์ดูดวิญญาณ", "r", "heal", "ฆ่ามอนได้ ฟื้น HP {v}%", 3, 6],
  ["kaoyod", "ยันต์เก้ายอด", "e", "atk", "ค่าพื้นฐานทั้งชิ้น +{v}%", 5, 8],
  ["krut", "ยันต์พญาครุฑ", "e", "hunt", "ดาเมจกับบอส +{v}%", 10, 16],
  ["rahu", "ยันต์ราหูอมจันทร์", "e", "atk", "โจมตีมีโอกาส {v}% ตีซ้ำทันที 1 ครั้ง (ดาเมจ 80%)", 5, 8],
  ["tosakan", "ยันต์ทศกัณฐ์", "e", "atk", "ทุกการโจมตีครั้งที่ 10 ดาเมจ +{v}%", 150, 250],
  ["mahametta", "ยันต์มหาเมตตา", "e", "farm", "EXP และเบี้ยที่ได้ +{v}%", 8, 14],
  ["5phra", "ยันต์พระเจ้าห้าพระองค์", "e", "heal", "ทุก 10 วิ ฟื้น HP {v}%", 4, 7],
  ["hong", "ยันต์หงส์ทอง", "e", "skill", "คูลดาวน์สกิล -{v}%", 7, 11],
  ["thorani2", "ยันต์แม่ธรณีบีบมวยผม", "e", "def", "ล้างสถานะผิดปกติเองอัตโนมัติ ทุก {v} วิ", 12, 20, 1],
  ["mahaud", "ยันต์มหาอุด", "l", "def", "ถูกโจมตีมีโอกาส {v}% ไม่รับดาเมจ 1.5 วิ · คูลดาวน์ 10 วิ", 4, 6],
  ["wes", "ยันต์ท้าวเวสสุวรรณ", "l", "atk", "โจมตีมีโอกาส 10% ระเบิดพลังรอบตัว {v}% ของ ATK · คูลดาวน์ 6 วิ", 130, 180],
  ["narai", "ยันต์นารายณ์ทรงครุฑ", "l", "hunt", "ดาเมจกับบอส +{v}% และเจาะเกราะ 10%", 18, 25],
  ["kong", "ยันต์คงกระพันชาตรี", "l", "def", "ตายแล้วฟื้นทันทีพร้อม HP {v}% · คูลดาวน์ 5 นาที", 20, 40],
  ["phirun", "ยันต์พระพิรุณ", "l", "elem", "ดาเมจทุกธาตุ +{v}%", 10, 15],
  ["phosop", "ยันต์พระแม่โพสพ", "l", "farm", "โอกาสดรอปของ +{v}% และมีโอกาส 3% ดรอปเป็น 2 เท่า", 12, 20],
];
export const YANS: readonly YanDef[] = RAW.map(([id, name, t, c, fx, a, b, low]) => ({ id, name, t, c, fx, a, b, low: !!low }));
export const YAN_BY_ID: ReadonlyMap<string, YanDef> = new Map(YANS.map((y) => [y.id, y]));
/** ยันต์ดาเมจธาตุ → ธาตุ (all = ทุกธาตุ) */
export const YAN_ELEM: Readonly<Record<string, "fire" | "water" | "wind" | "earth" | "light" | "dark" | "all">> = { fai: "fire", nam: "water", krod: "wind", thorani: "earth", suriya: "light", ratri: "dark", phirun: "all" };
/** ยันต์ฝั่งป้องกันของชุด (ผู้ใช้สั่ง 2026-11-12: ตารางแยกจากอาวุธ ใช้ 17 แบบเดิมฝั่งป้องกัน/ฟื้นฟู/เดิน) · อาวุธยังสุ่มได้ครบ 57 แบบ */
export const YAN_ARMOR_IDS: readonly string[] = ["pad", "kraw", "takrut", "jai", "mon", "kao", "jit", "thepnom", "nam2", "krawtong", "luang", "kot", "kwang", "5phra", "thorani2", "mahaud", "kong"];
/** ช่องที่ลงยันต์ได้: อาวุธ (ตาราง w) · เกราะ หมวก ผ้าคลุม รองเท้า (ตาราง a) · เครื่องประดับไม่ได้ */
export type YanKind = "w" | "a";
const YAN_SLOT_KIND: Readonly<Record<string, YanKind>> = { weapon: "w", armor: "a", head_top: "a", garment: "a", shoes: "a" };
export const yanKindOf = (slot: string | undefined): YanKind | null => (slot ? YAN_SLOT_KIND[slot] ?? null : null);
export const YAN_POOL: Readonly<Record<YanKind, readonly YanDef[]>> = { w: YANS, a: YANS.filter((y) => YAN_ARMOR_IDS.includes(y.id)) };
/** โอกาสต่อแบบ (%) = โอกาสระดับ ÷ จำนวนแบบในระดับ (ของตารางนั้น) */
export const yanPct = (y: YanDef, kind: YanKind = "w"): number => YAN_TIER[y.t].pct / YAN_POOL[kind].filter((z) => z.t === y.t).length;
/** ยันต์หลายชิ้นที่สวม: ชนิดเดียวกันนับชิ้นที่ค่าดีสุด ต่างชนิดได้ผลครบ (ผู้ใช้เลือก 2026-11-12) */
export function yanMerge(list: readonly (YanRoll | null | undefined)[]): YanRoll[] {
  const best = new Map<string, YanRoll>();
  for (const r of list) {
    const y = yanOf(r); if (!y) continue;
    const d = YAN_BY_ID.get(y.i)!, o = best.get(y.i);
    if (!o || (d.low ? y.v < o.v : y.v > o.v)) best.set(y.i, y);
  }
  return [...best.values()];
}
export const isTopTier = (t: YanTier): boolean => t === "e" || t === "l";

/** ยันต์บนชิ้น (roll.y) */
export interface YanRoll { i: string; v: number }
export const yanOf = (y: unknown): YanRoll | null => {
  if (!y || typeof y !== "object") return null;
  const r = y as { i?: unknown; v?: unknown }, d = typeof r.i === "string" ? YAN_BY_ID.get(r.i) : undefined;
  if (!d || typeof r.v !== "number" || !Number.isFinite(r.v)) return null;
  return { i: d.id, v: Math.max(Math.min(d.a, d.b), Math.min(Math.max(d.a, d.b), Math.round(r.v))) };
};
/** ค่าในช่วง a~b แบบค่าต่ำออกบ่อย: v = a + round((b-a) × r³) · low (ค่ายิ่งต่ำยิ่งดี) = กลับด้าน */
export function rollYanValue(d: YanDef, rng: () => number = Math.random): number {
  const k = Math.round((d.b - d.a) * Math.pow(rng(), 3));
  return d.low ? d.b - k : d.a + k;
}
/** ความดีของค่า 0..1 (low กลับด้าน) */
export const yanQuality = (d: YanDef, v: number): number => (d.b === d.a ? 1 : d.low ? (d.b - v) / (d.b - d.a) : (v - d.a) / (d.b - d.a));
export const yanQualityName = (d: YanDef, v: number): string => { const f = yanQuality(d, v); return f >= 0.999 ? "สูงสุด" : f >= 0.66 ? "ดีมาก" : f >= 0.33 ? "ดี" : "ธรรมดา"; };
export const yanText = (d: YanDef, v: number): string => d.fx.replace("{v}", String(v));

/** สุ่มยันต์ 1 ครั้ง · pityCount = จำนวนครั้งที่สุ่มแล้วไม่ได้ล้ำค่า/ตำนาน (ก่อนครั้งนี้) → ครั้งที่ YAN_PITY สุ่มเฉพาะล้ำค่า/ตำนาน */
export function rollYan(pityCount: number, rng: () => number = Math.random, kind: YanKind = "w"): { y: YanRoll; pity: number; forced: boolean } {
  const forced = pityCount + 1 >= YAN_PITY;
  const pool = forced ? YAN_POOL[kind].filter((y) => isTopTier(y.t)) : YAN_POOL[kind];
  const tot = pool.reduce((s, y) => s + yanPct(y, kind), 0);
  let r = rng() * tot, pick = pool[pool.length - 1];
  for (const y of pool) { r -= yanPct(y, kind); if (r < 0) { pick = y; break; } }
  return { y: { i: pick.id, v: rollYanValue(pick, rng) }, pity: isTopTier(pick.t) ? 0 : pityCount + 1, forced };
}

export type YanErr = "DISABLED" | "BUSY" | "NO_ITEM" | "NOT_WEAPON" | "NO_CLOTH" | "NO_MONEY" | "NO_PENDING" | "SHOP_LIMIT" | "BAD_N" | "LISTED" | "SAVE_FAILED";
export const YAN_ERR_TH: Record<YanErr, string> = {
  DISABLED: "ระบบลงยันต์ยังไม่เปิด", BUSY: "กำลังทำรายการอยู่ รอสักครู่", NO_ITEM: "ไม่พบอุปกรณ์ชิ้นนี้", NOT_WEAPON: "ลงยันต์ได้เฉพาะอาวุธ ชุดเกราะ หมวก ผ้าคลุม รองเท้า",
  NO_CLOTH: "ผ้ายันต์ไม่พอ", NO_MONEY: "เบี้ยไม่พอ", NO_PENDING: "ไม่มียันต์ใหม่ให้เลือก", SHOP_LIMIT: "ซื้อผ้ายันต์ครบจำนวนของวันนี้แล้ว",
  BAD_N: "จำนวนไม่ถูกต้อง", LISTED: "อุปกรณ์ชิ้นนี้ลงขายอยู่", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
};
