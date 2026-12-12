// เอฟเฟกต์พิกเซลอาร์ตของสกิลสายฤาษี (client/src/vfx/*.js) ↔ จังหวะดาเมจฝั่ง server: ค่าที่ทั้งสองฝั่งต้องตรงกัน (tools/test_arch_vfx.mjs ตรวจกับตัวโมดูลจริง)
// scale = ขยายภาพเอฟเฟกต์ทั้งก้อนจาก 1 หน่วย = 1 พิกเซล (ผู้ใช้ต้องการให้ใหญ่อลังการ) · ระยะ/ตำแหน่งเป้าหารด้วย scale ก่อนส่งให้โมดูลเสมอ
/** เล่นเอฟเฟกต์เร็วขึ้นกี่เท่าของที่ออกแบบไว้ (ผู้ใช้: สกิลออกช้าไปนิด) · เวลาจริงของทุกจังหวะ = เวลาในโมดูล ÷ FX_SPEED */
export const FX_SPEED = 1.3;
/** วินาทีในโมดูล → ms จริง */
export const fxMs = (moduleSec: number): number => Math.round((moduleSec * 1000) / FX_SPEED);
/** ความเร็วเล่นของท่า: คชสาร/พยัคฆ์/ลมปราณ V3 (kind ขึ้นต้น v3) เล่นเท่าความเร็วใน HTML (ผู้ใช้สั่ง 2026-10-20 "เร็วไป") · สายอื่น FX_SPEED */
export const fxSpeedOf = (d: { kind: string } | undefined): number => (d?.kind.startsWith("v3") ? 1 : FX_SPEED);
/** วินาทีในโมดูลคชสาร V3 → ms จริง (ความเร็ว 1 เท่า) */
export const v3Ms = (moduleSec: number): number => Math.round(moduleSec * 1000);
export type FxMod = "arch" | "dark" | "elem" | "asura" | "garuda" | "naga" | "hawk" | "bull" | "cobra" | "tiger" | "chi" | "kacha";
/** pad = ขอบเพิ่มของผืนผ้าใบ (หน่วยโมดูล) ซ้าย/บน: โมดูลดาบคู่อสุราออกแบบจุดเท้าที่ (112,116) ไม่ใช่ (72,88) แบบโมดูลฤๅษี */
export interface FxSkill { mod: FxMod; kind: string; scale: number; buff?: boolean; pad?: { l: number; t: number } }
/** ชื่อชนิดเอฟเฟกต์ในระบบสไปรต์อาชีพ (classSprites/skillVfx.ts) */
export const classFxKind = (mod: FxMod, kind: string): string => `${mod === "asura" || mod === "garuda" || mod === "naga" || mod === "hawk" || mod === "bull" || mod === "cobra" || mod === "tiger" || mod === "chi" || mod === "kacha" ? "d2" : "h2"}_${mod}_${kind}`;
const ASURA_PAD = { l: 40, t: 28 };
/** นักมวยพยัคฆ์: จุดเท้า (144,116) — ขอบซ้ายกว้างกว่า เพราะสกิลวงรอบตัวโดนศัตรูด้านหลังได้ถึง 4 ช่อง */
const TIGER_PAD = { l: 72, t: 28 };
export const FX_SKILLS: Record<string, FxSkill> = {
  mage_arch_a1: { mod: "arch", kind: "orb", scale: 2 }, mage_arch_a2: { mod: "arch", kind: "wrath", scale: 2 }, mage_arch_a3: { mod: "arch", kind: "blade", scale: 2 },
  mage_arch_u1: { mod: "arch", kind: "thunder", scale: 2.4 }, mage_arch_t1: { mod: "arch", kind: "seal", scale: 2 }, mage_arch_t2: { mod: "arch", kind: "circle", scale: 1.7 },
  mage_arch_b1: { mod: "arch", kind: "focus", scale: 1.8, buff: true },
  mage_dark_a1: { mod: "dark", kind: "fog", scale: 1.25 }, mage_dark_a2: { mod: "dark", kind: "curse", scale: 2 }, mage_dark_a3: { mod: "dark", kind: "spirit", scale: 2 },
  mage_dark_u1: { mod: "dark", kind: "ritual", scale: 2.2 }, mage_dark_t1: { mod: "dark", kind: "devour", scale: 2 }, mage_dark_t2: { mod: "dark", kind: "bind", scale: 1.6 },
  mage_dark_b1: { mod: "dark", kind: "forbid", scale: 1.8, buff: true },
  mage_elem_a1: { mod: "elem", kind: "flame", scale: 2 }, mage_elem_a2: { mod: "elem", kind: "tide", scale: 2 }, mage_elem_a3: { mod: "elem", kind: "gale", scale: 1.6 },
  mage_elem_u1: { mod: "elem", kind: "primal", scale: 1.8 }, mage_elem_t1: { mod: "elem", kind: "chill", scale: 1.65 }, mage_elem_t2: { mod: "elem", kind: "lumin", scale: 2 },
  mage_elem_b1: { mod: "elem", kind: "attune", scale: 1.8, buff: true },
  // ดาบคู่ สายดาบราชสีห์ (อสุรา): เอฟเฟกต์ DualAsuraVfx ใช้ท่าดาบคู่ DW_* ของสไปรต์อาชีพ twinblade
  twin_raja_a1: { mod: "asura", kind: "split", scale: 1.6, pad: ASURA_PAD }, twin_raja_a2: { mod: "asura", kind: "rake", scale: 1.6, pad: ASURA_PAD }, twin_raja_a3: { mod: "asura", kind: "possess", scale: 1.3, pad: ASURA_PAD },
  twin_raja_u1: { mod: "asura", kind: "wash", scale: 1.7, pad: ASURA_PAD }, twin_raja_t1: { mod: "asura", kind: "whirl", scale: 1.3, pad: ASURA_PAD }, twin_raja_t2: { mod: "asura", kind: "ground", scale: 1.2, pad: ASURA_PAD },
  twin_raja_b1: { mod: "asura", kind: "fury", scale: 1.5, buff: true, pad: ASURA_PAD },
  // ดาบคู่ สายดาบครุฑ: DualGarudaVfx
  twin_garuda_a1: { mod: "garuda", kind: "spin", scale: 1.2, pad: ASURA_PAD }, twin_garuda_a2: { mod: "garuda", kind: "storm", scale: 1.5, pad: ASURA_PAD }, twin_garuda_a3: { mod: "garuda", kind: "tornado", scale: 1.6, pad: ASURA_PAD },
  twin_garuda_u1: { mod: "garuda", kind: "gale", scale: 1.3, pad: ASURA_PAD }, twin_garuda_t1: { mod: "garuda", kind: "cut", scale: 1.5, pad: ASURA_PAD }, twin_garuda_t2: { mod: "garuda", kind: "gust", scale: 1.3, pad: ASURA_PAD },
  twin_garuda_b1: { mod: "garuda", kind: "spirit", scale: 1.5, buff: true, pad: ASURA_PAD },
  // ดาบคู่ สายดาบนาคา: DualNagaVfx
  twin_naga_a1: { mod: "naga", kind: "venom", scale: 1.5, pad: ASURA_PAD }, twin_naga_a2: { mod: "naga", kind: "bleed", scale: 1.6, pad: ASURA_PAD }, twin_naga_a3: { mod: "naga", kind: "shadow", scale: 1.4, pad: ASURA_PAD },
  twin_naga_u1: { mod: "naga", kind: "octa", scale: 1.3, pad: ASURA_PAD }, twin_naga_t1: { mod: "naga", kind: "slow", scale: 1.2, pad: ASURA_PAD }, twin_naga_t2: { mod: "naga", kind: "pin", scale: 1.2, pad: ASURA_PAD },
  twin_naga_b1: { mod: "naga", kind: "veil", scale: 1.5, buff: true, pad: ASURA_PAD },
  // นักปืน สายพรานเหยี่ยวฟ้า: GunHawkVfx (ท่าปืนยาว · จุดเท้า (112,116) เหมือนโมดูลดาบคู่) · ปืนทุกท่า scale 1: ขยายแล้วจุดปลายกระบอกเลื่อนออกจากปืนจริง (ตัวละครไม่ขยาย)
  gun_hawk_a1: { mod: "hawk", kind: "pierce", scale: 1, pad: ASURA_PAD }, gun_hawk_a2: { mod: "hawk", kind: "armor", scale: 1, pad: ASURA_PAD }, gun_hawk_a3: { mod: "hawk", kind: "head", scale: 1, pad: ASURA_PAD },
  gun_hawk_u1: { mod: "hawk", kind: "last", scale: 1, pad: ASURA_PAD }, gun_hawk_t1: { mod: "hawk", kind: "rapid", scale: 1, pad: ASURA_PAD }, gun_hawk_t2: { mod: "hawk", kind: "fork", scale: 1, pad: ASURA_PAD },
  gun_hawk_b1: { mod: "hawk", kind: "focus", scale: 1.5, buff: true, pad: ASURA_PAD },
  // นักปืน สายกระทิง: GunBullVfx · scale 1 เสมอ (รัศมีระเบิดในโมดูลเป็นพิกเซลโลก 96 = 3 ช่อง / 160 = 5 ช่อง ตรงกับ radius ของสกิล)
  gun_bull_a1: { mod: "bull", kind: "barrage", scale: 1, pad: ASURA_PAD }, gun_bull_a2: { mod: "bull", kind: "gatling", scale: 1, pad: ASURA_PAD }, gun_bull_a3: { mod: "bull", kind: "napalm", scale: 1, pad: ASURA_PAD },
  gun_bull_u1: { mod: "bull", kind: "quake", scale: 1, pad: ASURA_PAD }, gun_bull_t1: { mod: "bull", kind: "bullshot", scale: 1, pad: ASURA_PAD }, gun_bull_t2: { mod: "bull", kind: "shock", scale: 1, pad: ASURA_PAD },
  gun_bull_b1: { mod: "bull", kind: "turret", scale: 1.3, buff: true, pad: ASURA_PAD },
  // นักปืน สายงู: GunCobraVfx · scale 1 (รัศมีวงในโมดูล = พิกเซลโลก)
  gun_cobra_a1: { mod: "cobra", kind: "mine", scale: 1, pad: ASURA_PAD }, gun_cobra_a2: { mod: "cobra", kind: "smoke", scale: 1, pad: ASURA_PAD }, gun_cobra_a3: { mod: "cobra", kind: "snare", scale: 1, pad: ASURA_PAD },
  gun_cobra_u1: { mod: "cobra", kind: "chain", scale: 1, pad: ASURA_PAD }, gun_cobra_t1: { mod: "cobra", kind: "venom", scale: 1, pad: ASURA_PAD }, gun_cobra_t2: { mod: "cobra", kind: "c_fog", scale: 1, pad: ASURA_PAD },
  gun_cobra_b1: { mod: "cobra", kind: "support", scale: 1.3, buff: true, pad: ASURA_PAD },
  // นักมวย สายพยัคฆ์: MuayTigerVfx (client/src/vfx/muayTigerVfx.js) · ท่าตัวละครจากแผ่น sprites/class/muay/tiger-poses.png · scale ท่าปกติ 1.5 · ไม้ตาย 1.7 · บัฟ 1.3 (ผู้ใช้ขอให้ใหญ่ขึ้น 2026-10-17)
  //   V3 (ผู้ใช้สั่ง 2026-10-20): kind v3* = MuayTigerV3Vfx (client/src/vfx/muayTigerV3Vfx.js · แผ่นท่า kacha3-poses.png · จุดเท้า (72,88) · scale 1 · ความเร็ว 1 เท่า)
  muay_tiger_a1: { mod: "tiger", kind: "v3claw", scale: 1 }, muay_tiger_a2: { mod: "tiger", kind: "v3leap", scale: 1 }, muay_tiger_a3: { mod: "tiger", kind: "v3knee", scale: 1 },
  muay_tiger_u1: { mod: "tiger", kind: "v3swarm", scale: 1 }, muay_tiger_t1: { mod: "tiger", kind: "v3pounce", scale: 1 }, muay_tiger_t2: { mod: "tiger", kind: "v3roar", scale: 1 },
  muay_tiger_b1: { mod: "tiger", kind: "v3aura", scale: 1, buff: true },
  // นักมวย สายลมปราณ: MuayChiVfx (client/src/vfx/muayChiVfx.js) · ท่าตัวละครจากแผ่น sprites/class/muay/chi-poses.png · จุดเท้าเดียวกับพยัคฆ์
  //   V3 (ผู้ใช้สั่ง 2026-10-20): kind v3* = MuayChiV3Vfx (client/src/vfx/muayChiV3Vfx.js · แผ่นท่า kacha3-poses.png · scale 1 · ความเร็ว 1 เท่า)
  muay_chi_a1: { mod: "chi", kind: "v3palm", scale: 1 }, muay_chi_a2: { mod: "chi", kind: "v3wave", scale: 1 }, muay_chi_a3: { mod: "chi", kind: "v3bind", scale: 1 },
  muay_chi_u1: { mod: "chi", kind: "v3great", scale: 1 }, muay_chi_t1: { mod: "chi", kind: "v3heal", scale: 1 }, muay_chi_t2: { mod: "chi", kind: "v3seal", scale: 1 },
  muay_chi_b1: { mod: "chi", kind: "v3focus", scale: 1, buff: true },
  // นักมวย สายคชสาร: MuayKachaVfx (client/src/vfx/muayKachaVfx.js) · ท่าตัวละครจากแผ่น sprites/class/muay/kacha-poses.png · จุดเท้าเดียวกับพยัคฆ์
  //   V3 (ผู้ใช้สั่ง 2026-10-20): kind ขึ้นต้น v3 = MuayV3KachaVfx (client/src/vfx/muayV3KachaVfx.js · แผ่นท่า kacha3-poses.png · จุดเท้า (72,88) ไม่มี pad · scale 1) · t2 = ศิลาถล่ม (quake · รุ่น (1))
  muay_kacha_a1: { mod: "kacha", kind: "v3rush", scale: 1 }, muay_kacha_a2: { mod: "kacha", kind: "v3tusk", scale: 1 }, muay_kacha_a3: { mod: "kacha", kind: "v3stomp", scale: 1 },
  muay_kacha_u1: { mod: "kacha", kind: "v3crush", scale: 1 }, muay_kacha_t1: { mod: "kacha", kind: "v3sweep", scale: 1 }, muay_kacha_t2: { mod: "kacha", kind: "v3quake", scale: 1 },
  muay_kacha_b1: { mod: "kacha", kind: "v3armor", scale: 1, buff: true },
};
/** ระยะ x ของเป้าที่โมดูลรับได้ (หน่วยโมดูล) = 7 ช่อง ÷ scale */
export const FX_REACH_PX = 7 * 32 + 8;
export const fxReachModule = (scale: number): number => Math.ceil(FX_REACH_PX / scale);
/** พิธีสังเวยวิญญาณ: เวลาคลื่นถึงแต่ละตัวขึ้นกับระยะ (ใกล้ตัว = เร็ว) · ระยะอ้างอิงของคลื่นเป็นพิกเซลโลก = scale × (reach โมดูล + 10) */
export const RITUAL_REACH_WORLD_PX = FX_SKILLS.mage_dark_u1.scale * (fxReachModule(FX_SKILLS.mage_dark_u1.scale) + 10);

const CXM = 72;
/**
 * เวลา (ms จริง) ที่เอฟเฟกต์ธาตุโดนเป้าแต่ละตัว — ต้องตรงกับโมดูล hermitElemArchVfx.js (tools/test_arch_vfx.ts ตรวจ)
 *  gale = สว่านลมพุ่งทะลุเป็นเส้น ถึงตัวไกลทีหลัง · primal = คลื่นดินถล่มแผ่จากจุดกลางหน้าตัว (ตัวใกล้จุดกลางโดนก่อน)
 *  xpWorld/xtWorld = ระยะแนวหน้าผู้ร่าย (พิกเซลโลก) ของเป้าหลัก/เป้านั้น · scale = ขนาดภาพของท่า
 */
export function elemHitMs(kind: "gale" | "primal", scale: number, xpWorld: number, xtWorld: number): number {
  const reach = fxReachModule(scale), mx = (xw: number) => Math.max(14, Math.min(reach, xw / scale)), xp = mx(xpWorld), xt = mx(xtWorld);
  if (kind === "gale") {
    const hx = CXM - 34 + 64, gL = Math.min(reach + 30, Math.max(CXM + xp - hx + 40, reach));   // จุดปล่อยสว่าน hx = มือท่า THRUST · ความยาวสว่าน gL
    return fxMs(0.7 + Math.max(0, Math.min(1, (CXM + xt - hx) / gL)) * 0.5);
  }
  const spd = (reach + 70) / 0.75;   // ความเร็วคลื่นดิน (หน่วยโมดูล/วิ) จากจุดกลาง X0 = CX + 40
  return fxMs(2.5 + Math.abs(xt - 40) / spd + 0.04);
}

/** ระยะเวลาเล่นท่า (วินาทีในโมดูล) ต่อชนิดเอฟเฟกต์ — ใช้กันตีปกติแทรกระหว่างที่ตัวละครกำลังทำท่าสกิล (ตรงกับ DURATION ของโมดูล · tools/test_arch_vfx.ts ตรวจ) */
export const FX_DUR: Record<string, number> = { spirit2: 4.3, curse2: 7.9, devour2: 3.6, ritual2: 5.0,   /* มนตร์ดำชุดใหม่ของหมอผี (shaman_dark_v2_pack) */ v3palm: 1.5, v3wave: 1.4, v3bind: 1.5, v3great: 1.7, v3heal: 2.3, v3seal: 1.5, v3claw: 1.5, v3leap: 1.5, v3knee: 1.8, v3pounce: 1.7, v3swarm: 2.4, v3roar: 1.9, v3rush: 1.45, v3tusk: 1.25, v3sweep: 1.35, v3stomp: 1.5, v3quake: 1.9, v3crush: 2.2, orb: 2.4, wrath: 2.4, blade: 3.0, thunder: 3.6, seal: 2.0, circle: 2.8, fog: 3.2, curse: 2.8, spirit: 3.7, ritual: 4.2, devour: 2.8, bind: 3.1, flame: 2.7, tide: 2.9, gale: 2.6, primal: 4.7, chill: 2.8, lumin: 2.7, split: 1.4, rake: 1.8, possess: 1.5, wash: 3.0, whirl: 1.6, ground: 2.0, spin: 1.3, storm: 1.7, tornado: 2.6, g_gale: 3.4, cut: 1.0, gust: 1.9, venom: 1.3, bleed: 2.0, shadow: 1.5, octa: 3.3, slow: 1.4, pin: 2.1, pierce: 1.3, armor: 1.5, head: 1.8, last: 2.8, rapid: 1.1, fork: 1.9, barrage: 1.8, gatling: 1.9, napalm: 2.7, quake: 3.4, bullshot: 1.1, shock: 1.8, mine: 2.0, smoke: 2.2, snare: 2.0, chain: 3.4, c_venom: 1.3, c_fog: 2.7, tclaw: 0.95, tleap: 1.25, tknee: 1.35, tmyriad: 2.9, trend: 1.0, troar: 1.45, tfrenzy: 1.6, cpalm: 1.1, cwave: 1.35, cbind: 2.65, cgreat: 2.6, cdrain: 1.6, cpress: 1.75, cfocus: 1.3, kslam: 1.5, ktusk: 1.3, kstomp: 2.0, kworld: 2.6, ksweep: 1.35, krocks: 2.65, kwrath: 1.4 };
/** ms จริงที่ตัวละครใช้ท่าสกิลนี้ (บัฟ/ไม่ใช่สกิลเอฟเฟกต์ = 0) */
/** ระยะเวลาท่า (วินาทีโมดูล) ของสกิล · วายุสังหารหมื่นดาบ (ครุฑ) ชื่อซ้ำกับ gale ของธาตุ จึงใช้คีย์ g_gale */
export const fxDurOf = (d: FxSkill): number => FX_DUR[d.mod === "garuda" && d.kind === "gale" ? "g_gale" : d.mod === "cobra" && d.kind === "venom" ? "c_venom" : d.kind] ?? 0;
/** หมอผี: สกิลที่ใช้เอฟเฟกต์สายมนตร์ดำของฤๅษี (ผู้ใช้สั่ง 2026-10-29 · แยกจาก FX_SKILLS เพราะ FX_SKILLS = สกิลสาย) · ท่าตัวละครวาดจากแถบท่าหมอผี (ชื่อท่า 16 ท่าเดียวกัน) */
export const SHAMAN_DARK_FX: Readonly<Record<string, FxSkill>> = {
  shaman_v1_a3: { mod: "dark", kind: "spirit2", scale: 2 },   // วิญญาณหิวกระหาย (แทนฝูงผีพราย) · ชุดใหม่ shaman_dark_v2_pack
  shaman_v2_a3: { mod: "dark", kind: "curse2", scale: 2 },    // คำสาปทุกข์ทรมาน (แทนพิธีเรียกปอบ) · ชุดใหม่ shaman_dark_v2_pack
};
export const fxCastMs = (skillId: string): number => { const d = FX_SKILLS[skillId] ?? SHAMAN_DARK_FX[skillId]; return d && !d.buff ? Math.round((fxDurOf(d) * 1000) / fxSpeedOf(d)) : 0; };
/** นักปืน: ยิง/โยนเสร็จก็เดินต่อได้ (ผู้ใช้สั่ง 2026-10-17) · เวลาในโมดูล (วินาที) ที่นัดสุดท้ายออกจากปากกระบอก/ของหลุดมือ · เอฟเฟกต์ที่เหลือเล่นต่อที่จุดเดิม (skillVfx ปล่อยภาพไว้ในโลก) */
const GUN_FIRE_END: Record<string, number> = { pierce: 0.15, armor: 0.18, head: 0.19, last: 0.26, rapid: 0.5, fork: 0.12, barrage: 0.1, gatling: 0.75, napalm: 0.1, quake: 0.1, bullshot: 0.11, shock: 0.08, mine: 0.1, smoke: 0.1, snare: 0.1, chain: 0.1, venom: 0.16, c_fog: 0.1 };
export const isGunFx = (d: FxSkill | undefined): boolean => !!d && (d.mod === "hawk" || d.mod === "bull" || d.mod === "cobra");
/** ms จริงที่ห้ามเดิน/แดชหลังใช้สกิล · ปืน = ถึงจังหวะยิงออก (+100 ms ให้เห็นท่ายิง · อย่างน้อย 250) · อื่น ๆ = ทั้งท่า (fxCastMs) */
export const fxMoveLockMs = (skillId: string): number => { const d = FX_SKILLS[skillId]; if (!d || d.buff) return 0; return isGunFx(d) ? Math.max(250, fxMs(GUN_FIRE_END[d.kind] ?? 0.2) + 100) : fxCastMs(skillId); };

/** ฟันกวาดสองสาย (asura whirl): เวลา ms จริงที่รอบที่ 1 / 2 โดนเป้าที่อยู่ห่างแนวหน้า xWorld พิกเซลโลก (ติดลบ = ด้านหลังตัว) · สูตรเดียวกับ _uWhirl ในโมดูล (tools/test_arch_vfx.ts ตรวจ) */
export function asuraSweepMs(scale: number, xWorld: number): [number, number] {
  const u = Math.max(-1, Math.min(1, Math.round(xWorld / scale) / 64)), q = Math.acos(-u) / (2 * Math.PI);
  return [fxMs(0.05 + 0.5 * q), fxMs(0.6 + 0.5 * q)];
}

/** ฟันหมุนวาย (garuda spin): เวลา ms จริงที่ทั้ง 2 ทีโดนเป้าห่างแนวตัว xWorld พิกเซลโลก (ใกล้ตัว = เร็ว) · สูตรเดียวกับ _uSpin ในโมดูล */
export function garudaSpinMs(scale: number, xWorld: number): [number, number] {
  const tt = 0.05 + 0.18 * (Math.abs(Math.round(xWorld / scale)) / 78);
  return [fxMs(tt), fxMs(tt + 0.2)];
}

/** ปาดเงาชะลอ (naga slow): เวลา ms จริงที่ใบมีดปาดผ่านเป้าห่างแนวตัว xWorld พิกเซลโลก · สูตรเดียวกับ _uSlow ในโมดูล */
export function nagaSlowMs(scale: number, xWorld: number): number {
  const u = Math.max(-1, Math.min(1, Math.round(xWorld / scale) / 74));
  return fxMs(0.03 + 0.32 * (Math.acos(-u) / (2 * Math.PI)));
}

/** กระสุนแฉกทะลวง (hawk fork): เวลา ms จริงที่กระสุนแฉกพุ่งผ่านเป้าห่างแนวตัว xWorld พิกเซลโลก · สูตรเดียวกับ _uFork ในโมดูล (ปากกระบอก (135) → ขอบผืนผ้าใบ) */
export function hawkForkMs(scale: number, xWorld: number): number {
  const mx = 135, ex = scale > 1 ? 112 + fxReachModule(scale) + 68 : 112 + 7 * 32 + 16 + 8;   // ขอบผืนผ้าใบ + 8 (skillVfx: S>1 กว้าง CX+reach+60 · S=1 กว้าง CX+224+16)
  const q = Math.max(0, Math.min(1, (112 + Math.round(xWorld / scale) - mx) / (ex - mx)));
  return fxMs(0.1 + 0.5 * q);
}

/** ปืนกลสาดหนัก (bull gatling): เวลา ms จริงที่กระสุนถึงเป้าห่างแนวตัว xWorld พิกเซลโลก · rank = ลำดับจากใกล้ไปไกล (0 = ตัวแรก) · สูตรเดียวกับ _uGatling ในโมดูล */
export function bullGatlingMs(scale: number, xWorld: number, rank: number): number {
  return fxMs(0.12 + Math.round(xWorld / scale) / 700 + rank * 0.045);
}

/** กระโจนข้ามฟ้า (tiger leap): เวลา ms จริงที่เสือพุ่งผ่านเป้าห่างแนวหน้า xWorld พิกเซลโลก · เสือเริ่มที่เฟรมเกิดผล 4/14 วิ จาก x=8 ถึง 190 ใน 0.42 วิ ความเร็วคงที่ (ใกล้สุดโดนหลังเริ่ม 0.04 วิ) · สูตรเดียวกับ leapHitT ในโมดูล */
export function tigerLeapMs(scale: number, xWorld: number): number {
  const q = Math.max(0, Math.min(1, (xWorld / scale - 8) / (190 - 8)));
  return fxMs(4 / 14 + Math.max(0.04, 0.42 * q));
}

/** คลื่นปราณกระแทกกลับ (chi wave): เวลา ms จริงที่คลื่นถึงเป้าห่างแนวตัว xWorld พิกเซลโลก (หน้า/หลังเท่ากัน) · คลื่นเริ่มที่เฟรมเกิดผล 3/12 วิ วิ่ง 170 หน่วย/วิ (อย่างน้อย 0.05 สูงสุด 0.6 วิ) · สูตรเดียวกับ waveHitD ในโมดูล */
export function chiWaveMs(scale: number, xWorld: number): number {
  return fxMs(3 / 12 + Math.max(0.05, Math.min(0.6, Math.abs(xWorld / scale) / 170)));
}
