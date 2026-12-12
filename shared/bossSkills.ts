// สกิลบอสถ้ำกระจกมายา (9 ท่า 3 ร่าง) — ตารางอยู่ที่ shared/data/bossSkills.json (ค่าชั่วคราว แก้ได้โดยไม่แตะลอจิก)
// ไฟล์นี้: ชนิดข้อมูล + แผนการร่าย (planBossCast: ล็อกเป้า/จุดสุ่มด้วย rng ที่ server ให้) + ตัดสินโดน (inBossShape)
// server เป็นผู้ตัดสิน: ส่งแผนทั้งก้อนให้ client (boss_skill_start) client วาดตามรูปทรง/เวลาในแผนเท่านั้น ไม่คำนวณเอง
// ระนาบ: เหมือนดีโม boss_skill_fx_demo.html — รูปทรงอยู่ในระนาบพื้นแบน วาดบนจอบีบแกน y ด้วย PY (0.62) ตัดสินโดนใช้ (y − cy) ÷ PY
import DATA from "./data/bossSkills.json";
import TIGER from "./data/bossSkills_tiger.json";   // เจ้าพยัคฆ์ยันต์ทอง (ดันเจี้ยนหินสี 4 ระดับ)
import WBD from "./data/bossSkills_wb.json";        // บอสโลก 3 ตัว (shared/worldBoss.ts · สเปก art/worldboss/skills_pack)
import PUROI from "./data/bossSkills_puroi.json";   // ปู่ร้อยพระ (ตำหนักปู่ร้อยพระ 4 ระดับ · แพ็ก art/dungeon/puroi/pack)
import CHAL from "./data/bossSkills_chalawan.json"; // พญาชาละวัน (ชาละวันเกล็ดเพชร 4 ระดับ · แพ็ก art/dungeon/chalawan/pack)
import MAKA from "./data/bossSkills_makara.json";   // พญามกรบัว (สระอโนดาตต้องสาป 4 ระดับ · แพ็ก pack-20261117/02_dungeon_anodat)

export type BossElement = "fire" | "water" | "wind" | "earth" | "light" | "dark";

/** py = อัตราบีบแกน y ของระนาบ (ไม่ใส่ = BOSS_PY · บอสโลกใช้ 0.82 ตามสเปก) */
export type BossShape =
  | { k: "c"; x: number; y: number; r: number; py?: number }                                  // วงกลม (วงรีบนจอ)
  | { k: "r"; x: number; y: number; len: number; w: number; ang: number; py?: number }       // แถบหมุนมุม ang (เรเดียน ในระนาบ)
  | { k: "a"; sx: number; sy: number; sr: number; py?: number }                              // ทั้งฉากยกเว้นวงปลอดภัย (sx,sy,sr)
  | { k: "s"; x: number; y: number; r: number; a: number; w: number; py?: number }           // พัด: กึ่งกลางมุม a กว้าง w (เรเดียน ในระนาบ)
  | { k: "d"; x: number; y: number; r0: number; r1: number; py?: number }                    // วงแหวน r0–r1 (ข้างในปลอดภัย)
  | { k: "m"; safes: { x: number; y: number; r: number }[]; py?: number }                    // ทั้งลานยกเว้นวงปลอดภัยหลายวง
  | { k: "g"; x: number; y: number; r0: number; r1: number; ga: number; gw: number; py?: number; gs?: number[]; fl?: boolean };   // gs = หลายช่องว่าง (มุมกลางแต่ละช่อง · ชาละวันเกล็ดเพชรระเบิด 3 ช่องตรงกับภาพ) · fl = ภาพกลับซ้ายขวา   // วงแหวน r0–r1 มีช่องว่างปลอดภัยที่มุม ga กว้าง gw เรเดียน (ปู่ร้อยพระ สร้อยพระคลั่ง)

/** รูปทรง 1 อันในแผน: showAt = เริ่มโชว์วงเตือน (ms จาก startAt) · hits = จังหวะตัดสิน */
/** fx = ผลพิเศษเมื่อโดน (ปู่ร้อยพระ: bleed/burn/slow30/slow40/silence/stun1/healcut/knock) · col = สีพระ (ภาพเท่านั้น) */
export interface BossShapePlan { shape: BossShape; showAt: number; hits: { at: number; pct: number }[]; fx?: string; col?: string }
/** เหตุการณ์ที่ server ทำตามเวลาในแผน (ปู่ร้อยพระ): jump = ย้ายบอส · zone = วงยันต์ค้าง · shield = พระคุ้มกาย · summon = ผีพราย · heal = ฮีลบอส · invuln = อมตะ · rage = เข้าเฟสคลั่ง */
export interface BossAct { at: number; k: "jump" | "zone" | "shield" | "summon" | "heal" | "invuln" | "rage" | "dash" | "pull" | "armor" | "fear" | "stunSelf"; x?: number; y?: number; r?: number; ms?: number; tick?: number; pct?: number; n?: number; red?: number; pts?: { x: number; y: number }[]; fx?: string }
export interface BossCastPlan {
  skill: string;
  shapes: BossShapePlan[];
  /** ms จาก startAt ถึงจบท่า (บอสคืนท่ายืน) */
  durMs: number;
  /** ข้อมูลประกอบเอฟเฟกต์ (ไม่ใช่การตัดสิน): spike = มุม/จุดเริ่ม · rain = วงปลอดภัย · nova = ต้องใช้ดาเมจกี่แต้มตัดชาร์จ */
  extra: { ang?: number; bx?: number; by?: number; safe?: { x: number; y: number; r: number }; cutNeed?: number; stunMs?: number; fromElement?: BossElement; toElement?: BossElement;
    /** บอสโลก: once = ผู้เล่นโดนได้ครั้งเดียวต่อท่า (ท่ากวาด/หลายเส้น) · w = เวลาร่าย (ms หลังคูณความเร็ว) · speed = ตัวคูณเวลา (บ้าคลั่ง 0.72)
     *  safes = วงปลอดภัย · shield = โล่ (เริ่มที่ w) · a0/span/aw = ท่ากวาด · len = ระยะพุ่ง */
    once?: boolean; w?: number; speed?: number; safes?: { x: number; y: number; r: number }[]; shield?: { pct: number; ms: number; heal: number };
    a0?: number; span?: number; aw?: number; len?: number;
    /** ปู่ร้อยพระ: เหตุการณ์ตามเวลา · ผลักกี่ช่อง/ตัวคูณชนกำแพง · ฮีลขัดได้ด้วยมึน */
    acts?: BossAct[]; knock?: number; wallMul?: number; stunCut?: boolean;
    /** ชาละวัน: ดำโคลน = ซ่อนบอสช่วง [hideAt, showAt] ms แล้วโผล่ที่ (ex,ey) · พุ่งชาร์จ = ปลายทาง (ex,ey) ชนกำแพงไหม */
    hideAt?: number; showAt?: number; ex?: number; ey?: number; wall?: boolean;
    /** พญามกรบัว: วังน้ำวน (ดูดเข้าจุด x,y ในรัศมี r นอกใจกลาง r0 ช่วงเวลา from–to ทีละ stepMs) · คำสาป (id ผู้เล่นที่โดนสาป ระเบิดที่ at รัศมี r ตามตำแหน่งตอนนั้น)
     *  สระท่วมลาน (ใบบัวปลอดภัย จุดละไม่เกิน cap คน · โดนที่ at) · บัวบานกลืนแสง (ดูดทุก tickMs ช่วง from–to) · ตะครุบ (จุดลงแต่ละครั้ง) */
    pull?: { x: number; y: number; r: number; r0: number; from: number; to: number; stepMs: number };
    curse?: { ids: string[]; at: number; r: number; pct: number; fx?: string };
    tide?: { pads: { x: number; y: number; r: number }[]; cap: number; at: number; pct: number };
    drain?: { from: number; to: number; tickMs: number; pct: number };
    lands?: { x: number; y: number; at: number }[] };
}

export interface BossSkillDef {
  id: string; form: number; th: string; en: string; el: string; cd: number; dmgPct: number; hits: number; dur: number; desc: string; srv: string;
  spec: Record<string, number | string | number[]> & { kind: string; windupMs: number };
}
export interface BossFormDef { hp: number; skills: string[] }
export interface BossConfig {
  /** ชื่อชุด (mirror / tiger_easy …) · dmgMul = ตัวคูณดาเมจสกิลของระดับนี้ (ไม่ใส่ = 1) */
  key?: string; dmgMul?: number;
  /** บอสโลก: เฟสตามเลือดที่เหลือ (% เช่น [70,40,10] = เฟส 1–4 · เฟส 3 ปลดท่าไม้ตาย · เฟส 4 บ้าคลั่ง) · gapRange = ช่องว่างระหว่างท่าสุ่ม (ms) · enrageMul = ตัวคูณเวลาร่ายตอนบ้าคลั่ง */
  phasePct?: number[]; gapRange?: [number, number]; enrageGapRange?: [number, number]; enrageMul?: number;
  mob: string; planeY: number; firstCastMs: number; gapMs: number; transformMs: number; aggroTiles: number;
  elementOrder: BossElement[]; arena: { x0: number; y0: number; x1: number; y1: number }; bossOffsetY: number;
  forms: BossFormDef[]; skills: BossSkillDef[];
}

export const BOSS_CFG = DATA as unknown as BossConfig;   // บอสถ้ำกระจกมายา (ค่าเริ่มต้นของทุกฟังก์ชัน)
export const BOSS_PY = BOSS_CFG.planeY;
type TigerData = BossConfig & { tiers: Record<string, { level: number; hp: number; dmgMul: number }> };
const TG = TIGER as unknown as TigerData;
/** ถ้ำกระจกมายา 4 ระดับ (แพ็กดีไซน์หน้าต่างดันเจี้ยน 2026-11-03 · เลเวลเข้า 30/80/130/180): ระดับนรก = บอสเดิม (mirror_boss Lv.200 · เลือด/ดาเมจเดิม)
 *  ระดับอื่น = ชุดสกิลเดียวกัน เลือดทุกร่าง × hpMul (เทียบสัดส่วนเลือดบอสเสือที่เลเวลเดียวกันกับระดับนรก) · dmgMul ตามแบบเสือ */
export const MIRROR_TIERS: Readonly<Record<"easy" | "normal" | "hard", { level: number; hpMul: number; dmgMul: number }>> = {
  easy: { level: 30, hpMul: 0.0211, dmgMul: 0.55 },
  normal: { level: 80, hpMul: 0.165, dmgMul: 0.75 },
  hard: { level: 130, hpMul: 0.494, dmgMul: 0.9 },
};
const roundHp = (n: number) => Math.max(10_000, Math.round(n / 10_000) * 10_000);
/** ชุดบอสทั้งหมด: mirror + เสือ 4 ระดับ (สกิลเดียวกัน ต่างกันที่เลือด/ตัวคูณดาเมจ) */
export const BOSS_CFGS: Record<string, BossConfig> = {
  mirror: { ...BOSS_CFG, key: "mirror" },
  ...Object.fromEntries(Object.entries(MIRROR_TIERS).map(([k, t]) => [`mirror_${k}`, { ...BOSS_CFG, key: `mirror_${k}`, mob: `mirror_boss_${k}`, dmgMul: t.dmgMul, forms: BOSS_CFG.forms.map((f) => ({ ...f, hp: roundHp(f.hp * t.hpMul) })) } as BossConfig])),
  ...Object.fromEntries(Object.entries(TG.tiers).map(([k, t]) => [`tiger_${k}`, { ...TG, key: `tiger_${k}`, mob: `tiger_boss_${k}`, dmgMul: t.dmgMul, forms: TG.forms.map((f) => ({ ...f, hp: t.hp })) } as BossConfig])),
};
export const TIGER_TIERS = TG.tiers;
/** ปู่ร้อยพระ 4 ระดับ (shared/data/bossSkills_puroi.json): เลือด/ตัวคูณดาเมจ/คูลดาวน์/วงเตือนสั้นลง/จำนวนผีพราย/รอบปาพระ · deathPct = ระดับง่ายตายที่เลือดเหลือเท่านี้ (ไม่มีเฟส 3) */
export interface PuroiTier { level: number; hp: number; dmgMul: number; deathPct?: number; cdMul: number; teleCutMs: number; ghosts: number; throwWaves: number;
  /** ชาละวัน: ตัวคูณความเร็วเดิน (ยาก 1.2 นรก 1.35) · จำนวนวงเกล็ดเพชรระเบิด (นรก 4) · ghosts = จำนวนลูกจระเข้ */
  walkMul?: number; rings?: number }
type PuroiData = BossConfig & { mode: "puroi"; phaseAt: number[]; rageSpeed: number; tiers: Record<string, PuroiTier> };
const PR = PUROI as unknown as PuroiData;
export const PUROI_TIERS = PR.tiers;
export const PUROI_PHASE_AT = PR.phaseAt;
export const PUROI_RAGE_SPEED = PR.rageSpeed;
Object.assign(BOSS_CFGS, Object.fromEntries(Object.entries(PR.tiers).map(([k, t]) => [`puroi_${k}`, { ...PR, key: `puroi_${k}`, mob: `puroi_boss_${k}`, dmgMul: t.dmgMul, forms: PR.forms.map((f) => ({ ...f, hp: t.hp })) } as BossConfig])));
/** พญาชาละวัน 4 ระดับ (shared/data/bossSkills_chalawan.json): ระบบเฟส/อมตะ/ลูกน้องเดียวกับปู่ร้อยพระ + เดินไล่แบบมอน (mode "chalawan") */
export type ChalawanData = BossConfig & { mode: "chalawan"; phaseAt: number[]; rageSpeed: number; phase3Skill: string; walkMsPerTile: number; frenzyWalkMul: number; frenzyDmgMul: number; frenzyLifesteal: number;
  chaseGiveUpMs: number; followTankTiles: number; armorReflectCapPct: number; tiers: Record<string, PuroiTier> };
const CH = CHAL as unknown as ChalawanData;
export const CHALAWAN_TIERS = CH.tiers;
export const CHALAWAN_CFG = CH;
Object.assign(BOSS_CFGS, Object.fromEntries(Object.entries(CH.tiers).map(([k, t]) => [`chalawan_${k}`, { ...CH, key: `chalawan_${k}`, mob: `chalawan_boss_${k}`, dmgMul: t.dmgMul, forms: CH.forms.map((f) => ({ ...f, hp: t.hp })) } as BossConfig])));
/** พญามกรบัว 4 ระดับ (shared/data/bossSkills_makara.json · server/src/makaraFight.ts): เลือดก้อนเดียว 2 ร่าง (ร่าง 2 ที่ formAtPct%) · forms = ชุดท่าของแต่ละร่าง (hp ร่าง 2 = 0 ไม่ใช้) */
export interface MakaraTier { level: number; hp: number; dmgMul: number; tideMs: number; pods: number; bloomPct: number; enrageSec: number }
export type MakaraData = BossConfig & { mode: "makara"; gapMs2: number; center: { x: number; y: number }; formAtPct: number; form2: { dmgMul: number; cdMul: number; speed: number };
  roar: { invulnMs: number; healPct: number; knockTiles: number }; enrageMul: number; walkMsPerTile: [number, number]; followTiles: number; tideFirstMs: number; tiers: Record<string, MakaraTier> };
const MK = MAKA as unknown as MakaraData;
export const MAKARA_TIERS = MK.tiers;
export const MAKARA_CFG = MK;
Object.assign(BOSS_CFGS, Object.fromEntries(Object.entries(MK.tiers).map(([k, t]) => [`makara_${k}`, { ...MK, key: `makara_${k}`, mob: `makara_boss_${k}`, dmgMul: t.dmgMul, forms: MK.forms.map((f, i) => ({ ...f, hp: i ? 0 : t.hp })) } as BossConfig])));
export const isMakaraCfg = (cfg: BossConfig | undefined): boolean => (cfg as { mode?: string } | undefined)?.mode === "makara";
export const makaraTierOf = (cfg: BossConfig): MakaraTier => MK.tiers[String(cfg.key ?? "").replace(/^makara_/, "")] ?? MK.tiers.normal;
/** ชุดบอสนี้ใช้ระบบเฟสแบบปู่ร้อยพระไหม (ปู่ร้อยพระ + ชาละวัน) · ชาละวันไหม · ระดับของชุด (key <บอส>_<ระดับ>) */
export const isPuroiCfg = (cfg: BossConfig | undefined): boolean => { const m = (cfg as { mode?: string } | undefined)?.mode; return m === "puroi" || m === "chalawan"; };
export const isChalawanCfg = (cfg: BossConfig | undefined): boolean => (cfg as { mode?: string } | undefined)?.mode === "chalawan";
export const puroiTierOf = (cfg: BossConfig): PuroiTier => {
  const tiers = (cfg as { tiers?: Record<string, PuroiTier> }).tiers ?? PR.tiers;
  return tiers[String(cfg.key ?? "").replace(/^[a-z]+_/, "")] ?? tiers.normal ?? PR.tiers.normal;
};
/** เฟส 60/30 · ท่าเข้าเฟส 3 · ความเร็วเฟสคลั่ง ของชุดบอส (ปู่ร้อยพระ/ชาละวัน) */
export const phaseAtOf = (cfg: BossConfig): number[] => (cfg as { phaseAt?: number[] }).phaseAt ?? PUROI_PHASE_AT;
export const rageSpeedOf = (cfg: BossConfig): number => (cfg as { rageSpeed?: number }).rageSpeed ?? PUROI_RAGE_SPEED;
type WbData = Omit<BossConfig, "mob" | "forms" | "skills" | "elementOrder"> & { bosses: Record<string, { mob: string; element: BossElement; skills: BossSkillDef[] }> };
const WBX = WBD as unknown as WbData;
/** บอสโลก: ชุดละตัว (key wb_erw / wb_nag / wb_tsk) · ร่างเดียว เฟสตามเลือด (phasePct) */
export const WB_BOSS_CFGS: Record<string, BossConfig> = Object.fromEntries(Object.entries(WBX.bosses).map(([k, b]) => {
  const { bosses: _b, ...base } = WBX;
  return [`wb_${k}`, { ...base, key: `wb_${k}`, mob: b.mob, elementOrder: [b.element], forms: [{ hp: 0, skills: b.skills.map((x) => x.id) }], skills: b.skills } as BossConfig];
}));
Object.assign(BOSS_CFGS, WB_BOSS_CFGS);
/** ชุดบอสโลกของมอนนี้ (ไม่ใช่บอสโลก = undefined) */
export const wbBossCfg = (mobType: string | null | undefined): BossConfig | undefined => Object.values(WB_BOSS_CFGS).find((c) => c.mob === mobType);
/** ชนิดมอน → ชุดบอส (ไม่อยู่ในรายการ = mirror) */
export const bossCfgFor = (mobType: string | null | undefined): BossConfig => Object.values(BOSS_CFGS).find((c) => c.mob === mobType) ?? BOSS_CFG;
export const BOSS_SKILL: Record<string, BossSkillDef> = Object.fromEntries([...BOSS_CFG.skills, ...TG.skills, ...PR.skills, ...CH.skills, ...MK.skills, ...Object.values(WB_BOSS_CFGS).flatMap((c) => c.skills)].map((s) => [s.id, s]));
/** ชุดบอสที่เป็นเจ้าของสกิล (ใช้ arena/bossOffsetY ของชุดนั้น) */
export const cfgOfSkill = (id: string): BossConfig => Object.values(WB_BOSS_CFGS).find((c) => c.skills.some((x) => x.id === id)) ?? (TG.skills.some((x) => x.id === id) ? BOSS_CFGS.tiger_easy : PR.skills.some((x) => x.id === id) ? BOSS_CFGS.puroi_normal : CH.skills.some((x) => x.id === id) ? BOSS_CFGS.chalawan_normal : MK.skills.some((x) => x.id === id) ? BOSS_CFGS.makara_normal : BOSS_CFG);

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** ระยะในระนาบพื้น (แกน y ถูกหารด้วย PY) */
const planeDist = (ax: number, ay: number, bx: number, by: number, PY = BOSS_PY) => Math.hypot(ax - bx, (ay - by) / PY);

/** ตัดสินโดน: จุด (px,py) อยู่ในรูปทรงหรือไม่ (ขอบวง = ไม่โดน เหมือนดีโม ใช้ < ) */
export function inBossShape(s: BossShape, px: number, py: number): boolean {
  const PY = s.py ?? BOSS_PY;
  if (s.k === "c") return planeDist(px, py, s.x, s.y, PY) < s.r;
  if (s.k === "r") {
    const dx = px - s.x, dy = (py - s.y) / PY, c = Math.cos(-s.ang), sn = Math.sin(-s.ang);
    const lx = dx * c - dy * sn, ly = dx * sn + dy * c;
    return Math.abs(lx) < s.len / 2 && Math.abs(ly) < s.w / 2;
  }
  if (s.k === "s") {
    if (planeDist(px, py, s.x, s.y, PY) >= s.r) return false;
    const d = Math.atan2((py - s.y) / PY, px - s.x) - s.a;
    return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < s.w / 2;
  }
  if (s.k === "d") { const d = planeDist(px, py, s.x, s.y, PY); return d > s.r0 && d < s.r1; }
  if (s.k === "m") return !s.safes.some((z) => planeDist(px, py, z.x, z.y, PY) <= z.r);   // นอกวงปลอดภัยทุกวง = โดน
  if (s.k === "g") {   // วงแหวนมีช่องว่าง: อยู่ในแถบ และไม่อยู่ในมุมช่องว่าง
    const d = planeDist(px, py, s.x, s.y, PY);
    if (!(d >= s.r0 && d < s.r1)) return false;
    const a0 = Math.atan2((py - s.y) / PY, px - s.x);
    return (s.gs ?? [s.ga]).every((g) => { const a = a0 - g; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) >= s.gw / 2; });
  }
  return planeDist(px, py, s.sx, s.sy, PY) > s.sr;   // "a" = ทุกที่ที่อยู่นอกวงปลอดภัย
}

/** ธาตุถัดไปตามลำดับ (ปริซึมเปลี่ยนธาตุ) */
export const nextElement = (e: BossElement, cfg: BossConfig = BOSS_CFG): BossElement => {
  const o = cfg.elementOrder;
  return o[(Math.max(0, o.indexOf(e)) + 1) % o.length];
};

export interface PlanCtx {
  /** ตำแหน่งบอส (px กลางช่อง) */
  bx: number; by: number;
  /** เป้าหมายที่ล็อก ณ ขณะเริ่มร่าย (px) */
  tx: number; ty: number;
  /** สุ่ม 0–1 (server ใช้ mulberry32(seed) ที่ส่งให้ client ด้วย) */
  rnd: () => number;
  element: BossElement;
  /** บอสโลก: ตำแหน่งผู้เล่นทุกคนที่โดนได้ (ศาสตราตกใส่) · aggro = ผู้เล่นที่บอสเล็ง (ดาเมจสูงสุด) · walk = ช่องเดินได้ไหม (วางวงปลอดภัย) · speed = ตัวคูณเวลา */
  others?: { x: number; y: number }[]; aggro?: { x: number; y: number } | null; walk?: (x: number, y: number) => boolean; speed?: number;
  /** ปู่ร้อยพระ: ผู้เล่นที่อยู่ไกลบอสสุด · เลือดสูงสุดบอส (เกจขัดฮีล) · ระดับ (ผีพราย/รอบปาพระ/วงเตือนสั้นลง) */
  far?: { x: number; y: number } | null; bossMaxHp?: number; tier?: PuroiTier;
  /** ชาละวัน: เป้าที่ AI เลือกไว้ (เดินเข้าหาแล้ว) · ช่องที่บอสยืนได้ (กริดหดขอบ · พุ่งชาร์จ/จุดโผล่) */
  pick?: { x: number; y: number } | null; bossWalk?: (x: number, y: number) => boolean;
  /** พญามกรบัว: id ผู้เล่นเรียงตาม others (คำสาปเลือกคน) · ใกล้สุด · ร่าง (0/1) */
  ids?: string[]; near?: { x: number; y: number } | null; form?: number;
}

/** สร้างแผนการร่าย — จุดสุ่มทั้งหมด (เศษหิน จุดที่สองของสองกรงเล็บ วงปลอดภัย) ตัดสินที่นี่ครั้งเดียว */
export function planBossCast(skillId: string, c: PlanCtx, cfg: BossConfig = cfgOfSkill(skillId)): BossCastPlan {
  const sk = BOSS_SKILL[skillId];
  if (!sk) throw new Error(`ไม่รู้จักสกิลบอส ${skillId}`);
  const sp = sk.spec as Record<string, any>;
  const A = cfg.arena, M = 40;
  const ax = (x: number) => clamp(x, A.x0 + M, A.x1 - M), ay = (y: number) => clamp(y, A.y0 + M, A.y1 - M);
  const r = (a: number, b: number) => a + c.rnd() * (b - a);
  const dur = Math.round(sk.dur * 1000);
  const plan: BossCastPlan = { skill: skillId, shapes: [], durMs: dur, extra: {} };
  const W = sp.windupMs as number;
  const t = { x: ax(c.tx), y: ay(c.ty) };
  switch (sp.kind) {
    case "quake":
      plan.shapes.push({ shape: { k: "c", x: t.x, y: t.y, r: sp.radius }, showAt: 0, hits: [{ at: W, pct: sk.dmgPct }] });
      plan.extra.bx = c.bx; plan.extra.by = c.by;
      break;
    case "whirl":
      plan.shapes.push({ shape: { k: "c", x: c.bx, y: c.by + 8, r: sp.radius }, showAt: 0, hits: (sp.hitsAt as number[]).map((at) => ({ at, pct: sk.dmgPct })) });
      break;
    case "rock": {
      const pts = [{ x: t.x, y: t.y }];   // จุดแรกอยู่ใต้ผู้เล่นเสมอ
      for (let i = 1; i < sp.count; i++) pts.push({ x: clamp(t.x + r(-sp.spreadX, sp.spreadX), A.x0 + 30, A.x1 - 30), y: clamp(t.y + r(-sp.spreadY, sp.spreadY), A.y0 + 30, A.y1 - 30) });
      pts.forEach((q, i) => plan.shapes.push({ shape: { k: "c", x: q.x, y: q.y, r: sp.radius }, showAt: i * sp.staggerMs, hits: [{ at: i * sp.staggerMs + W, pct: sk.dmgPct }] }));
      break;
    }
    case "rake": {
      const ang = sp.angle, per = ang + Math.PI / 2;
      for (let k = 0; k < sp.count; k++) {
        const off = (k - 1) * sp.spacing, d = k * sp.staggerMs;
        plan.shapes.push({ shape: { k: "r", x: t.x + Math.cos(per) * off, y: t.y + Math.sin(per) * off, len: sp.len, w: sp.width, ang }, showAt: d, hits: [{ at: d + W, pct: sk.dmgPct }] });
      }
      break;
    }
    case "spike": {
      const ang = Math.atan2((t.y - c.by) / BOSS_PY, t.x - c.bx), len = sp.len, y0 = c.by + cfg.bossOffsetY;
      plan.shapes.push({ shape: { k: "r", x: c.bx + Math.cos(ang) * len / 2, y: y0 + Math.sin(ang) * (len / 2) * BOSS_PY, len, w: sp.width, ang }, showAt: 0, hits: [{ at: W, pct: sk.dmgPct }] });
      plan.extra.ang = ang; plan.extra.bx = c.bx; plan.extra.by = y0;
      break;
    }
    case "shift":
      plan.extra.fromElement = c.element; plan.extra.toElement = nextElement(c.element, cfg);
      plan.extra.bx = c.bx; plan.extra.by = c.by;
      break;
    case "twin": {
      const p2 = { x: c.bx * 2 - t.x, y: t.y };
      if (planeDist(p2.x, p2.y, t.x, t.y) < sp.minGap) p2.x = t.x + (t.x < c.bx ? sp.altOffset : -sp.altOffset);
      p2.x = ax(p2.x);
      plan.shapes.push({ shape: { k: "c", x: t.x, y: t.y, r: sp.radius }, showAt: 0, hits: [{ at: W, pct: sk.dmgPct }] });
      plan.shapes.push({ shape: { k: "c", x: p2.x, y: p2.y, r: sp.radius }, showAt: 0, hits: [{ at: W + sp.secondDelayMs, pct: sk.dmgPct }] });
      break;
    }
    case "rain": {
      let sx = 0, sy = 0;
      for (let g = 0; g < 30; g++) {
        sx = clamp(t.x + r(-sp.safeSpreadX, sp.safeSpreadX), A.x0 + 60, A.x1 - 60);
        sy = clamp(t.y + r(-sp.safeSpreadY, sp.safeSpreadY), A.y0 + 60, A.y1 - 60);
        if (planeDist(sx, sy, t.x, t.y) >= sp.safeMinDist) break;
      }
      plan.shapes.push({ shape: { k: "a", sx, sy, sr: sp.safeRadius }, showAt: 0, hits: (sp.tickAt as number[]).map((at) => ({ at, pct: sk.dmgPct })) });
      plan.extra.safe = { x: sx, y: sy, r: sp.safeRadius };
      break;
    }
    case "nova":
      plan.shapes.push({ shape: { k: "c", x: c.bx, y: c.by + cfg.bossOffsetY, r: sp.radius }, showAt: 0, hits: [{ at: W, pct: sk.dmgPct }] });
      plan.extra.cutNeed = sp.cutNeed; plan.extra.stunMs = sp.stunMs; plan.extra.bx = c.bx; plan.extra.by = c.by;
      break;
    default:
      if (String(sp.kind).startsWith("wb")) return planWbCast(sk, sp, c, cfg, plan);
      if (String(sp.kind).startsWith("pr")) return planPuroiCast(sk, sp, c, cfg, plan);
      if (String(sp.kind).startsWith("ch")) return planChalawanCast(sk, sp, c, cfg, plan);
      if (String(sp.kind).startsWith("mk")) return planMakaraCast(sk, sp, c, cfg, plan);
      throw new Error(`รูปแบบสกิลบอสไม่รู้จัก ${sp.kind}`);
  }
  return plan;
}

/** แผนท่าบอสโลก (สเปก art/worldboss/skills_pack) — รูปทรงอยู่ในระนาบบีบ cfg.planeY · เวลาทั้งหมดคูณ speed (บ้าคลั่ง) */
function planWbCast(sk: BossSkillDef, sp: Record<string, any>, c: PlanCtx, cfg: BossConfig, plan: BossCastPlan): BossCastPlan {
  const PY = cfg.planeY, A = cfg.arena, k = c.speed ?? 1, T = (ms: number) => Math.round(ms * k);
  const W = T(sp.windupMs), gx = c.bx, gy = c.by + cfg.bossOffsetY, R = (a: number, b: number) => a + c.rnd() * (b - a);
  const deg = (d: number) => (d * Math.PI) / 180;
  const ease = (p: number) => p * p * (3 - 2 * p);
  const angTo = (x: number, y: number) => Math.atan2((y - gy) / PY, x - gx);
  const at = (a: number, d: number, oy = 0) => ({ x: gx + Math.cos(a) * d, y: gy + oy + Math.sin(a) * d * PY });
  const rect = (a: number, len: number, w: number, oy = 0): BossShape => { const m = at(a, len / 2, oy); return { k: "r", x: m.x, y: m.y, len, w, ang: a, py: PY }; };
  const inA = (x: number, y: number, m = 40) => x >= A.x0 + m && x <= A.x1 - m && y >= A.y0 + m && y <= A.y1 - m;
  const randPt = (minR: number, ok: (p: { x: number; y: number }) => boolean = () => true) => {
    let p = { x: gx, y: gy + 200 };
    for (let g = 0; g < 60; g++) {
      const q = { x: R(A.x0 + 40, A.x1 - 40), y: R(A.y0 + 40, A.y1 - 40) };
      if (planeDist(q.x, q.y, gx, gy, PY) < minR || (c.walk && !c.walk(q.x, q.y)) || !ok(q)) continue;
      p = q; break;
    }
    return p;
  };
  const tgt = { x: c.tx, y: c.ty }, ag = c.aggro ?? tgt, pct = sk.dmgPct;
  plan.durMs = T(sk.dur * 1000); plan.extra.w = W; plan.extra.speed = k; plan.extra.bx = gx; plan.extra.by = gy;
  const push = (shape: BossShape, showAt: number, hits: { at: number; pct: number }[]) => { plan.shapes.push({ shape, showAt, hits }); };
  switch (sp.kind) {
    case "wbSweep": {   // พัดกวาดหมุนตามเข็ม: วงเตือน = พัดเริ่ม · โดนเป็นช่วงตลอดการกวาด (คนละครั้ง)
      const w = deg(sp.widthDeg), span = deg(sp.spanDeg), a0 = angTo(tgt.x, tgt.y) - Math.PI * 0.55, n = sp.ticks as number, dur = T(sp.sweepMs);
      for (let i = 0; i < n; i++) { const t = W + Math.round((dur * i) / n); push({ k: "s", x: gx, y: gy, r: sp.radius, a: a0 + w / 2 + span * ease(i / n), w, py: PY }, i ? t : 0, [{ at: t, pct }]); }
      Object.assign(plan.extra, { once: true, a0, span, aw: w });
      break;
    }
    case "wbStomp": {   // วงใหญ่ใต้บอส → วงสายฟ้าเล็กโผล่หลังกระแทก
      push({ k: "c", x: gx, y: gy, r: sp.radius, py: PY }, 0, [{ at: W, pct }]);
      for (let i = 0; i < sp.bolts; i++) { const q = randPt(sp.boltMinDist); push({ k: "c", x: q.x, y: q.y, r: sp.boltRadius, py: PY }, W, [{ at: W + T(sp.boltDelayMs), pct: sp.boltPct }]); }
      break;
    }
    case "wbCharge": case "wbLunge": {   // เส้นพุ่งไปหาผู้เล่นที่บอสเล็ง
      const a = angTo(ag.x, ag.y);
      push(rect(a, sp.len, sp.width), 0, [{ at: W + T(sp.hitDelayMs ?? 0), pct }]);
      Object.assign(plan.extra, { ang: a, len: sp.len });
      break;
    }
    case "wbUlt": {   // ทั้งลาน ยกเว้นวงปลอดภัยสีเขียว
      const safes: { x: number; y: number; r: number }[] = [];
      for (let i = 0; i < sp.safes; i++) { const q = randPt(150, (p) => inA(p.x, p.y, 80) && safes.every((z) => planeDist(z.x, z.y, p.x, p.y, PY) >= sp.safeRadius * 3)); safes.push({ x: q.x, y: q.y, r: sp.safeRadius }); }
      push({ k: "m", safes, py: PY }, 0, [{ at: W, pct }]);
      plan.extra.safes = safes;
      break;
    }
    case "wbDonut":
      push({ k: "d", x: gx, y: gy, r0: sp.r0, r1: sp.r1, py: PY }, 0, [{ at: W, pct }]);
      break;
    case "wbJets": {   // 7 สายแผ่เป็นพัด แล้วกวาด ±swayDeg/2 (เส้นเตือน = สายเริ่ม · โดนเป็นช่วง คนละครั้ง)
      const a0 = angTo(tgt.x, tgt.y), step = deg(sp.fanDeg) / (sp.count - 1), n = sp.ticks as number, dur = T(sp.jetMs);
      const fan = (ofs: number) => Array.from({ length: sp.count as number }, (_v, i) => rect(a0 + (i - (sp.count - 1) / 2) * step + ofs, sp.len, sp.width, sp.originY));
      fan(0).forEach((x) => push(x, 0, []));
      for (let t = 0; t < n; t++) { const ofs = (t / n - 0.5) * deg(sp.swayDeg), at2 = W + Math.round((dur * t) / n); fan(ofs).forEach((x) => push(x, at2, [{ at: at2, pct }])); }
      Object.assign(plan.extra, { once: true, ang: a0 });
      break;
    }
    case "wbShield":
      plan.extra.shield = { pct: sp.shieldPct, ms: sp.shieldMs, heal: sp.healPct };
      break;
    case "wbCone":
      push({ k: "s", x: gx, y: gy, r: sp.radius, a: angTo(tgt.x, tgt.y), w: deg(sp.widthDeg), py: PY }, 0, [{ at: W, pct }]);
      plan.extra.ang = angTo(tgt.x, tgt.y);
      break;
    case "wbArrows": {   // 12 เส้นรอบตัว (มุมเริ่มสุ่ม)
      const a0 = c.rnd() * Math.PI;
      for (let i = 0; i < sp.count; i++) push(rect(a0 + (i * Math.PI * 2) / sp.count, sp.len, sp.width, sp.originY), 0, [{ at: W, pct }]);
      Object.assign(plan.extra, { once: true, ang: a0 });
      break;
    }
    case "wbSlam":   // วงใต้บอส → วงแหวนลูกที่สอง
      push({ k: "c", x: gx, y: gy, r: sp.radius, py: PY }, 0, [{ at: W, pct }]);
      push({ k: "d", x: gx, y: gy, r0: sp.radius, r1: sp.ringR1, py: PY }, W, [{ at: W + T(sp.ringDelayMs), pct: sp.ringPct }]);
      break;
    case "wbRain": {   // ศาสตราตก 10 วง (3 วงแรกใต้ผู้เล่น) โผล่ทีละวง ตกพร้อมกัน
      const players = [...(c.others ?? [])].sort(() => c.rnd() - 0.5);
      for (let i = 0; i < sp.count; i++) {
        const p = i < sp.onPlayers && players[i] ? { x: players[i].x + R(-20, 20), y: players[i].y + R(-20, 20) } : randPt(0);
        push({ k: "c", x: Math.max(A.x0, Math.min(A.x1, p.x)), y: Math.max(A.y0, Math.min(A.y1, p.y)), r: sp.radius, py: PY }, T(i * sp.staggerMs), [{ at: W + T(sp.fallMs), pct }]);
      }
      break;
    }
    default:
      throw new Error(`รูปแบบสกิลบอสไม่รู้จัก ${sp.kind}`);
  }
  return plan;
}


/** สีพระ 8 องค์ (ลำดับรอบตัว) → ผลเมื่อโดน · แดงเผา ฟ้าช้า ม่วงเงียบ (สเปกแพ็ก) สีอื่นดาเมจอย่างเดียว */
export const PUROI_AMULET_COLORS = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"] as const;
const PUROI_COLOR_FX: Readonly<Record<string, string>> = { red: "burn", blue: "slow30", purple: "silence" };
/** ผลพิเศษของท่าปู่ร้อยพระ → สถานะในระบบ (shared/statusModel.ts) · poison power = % เลือดสูงสุดต่อวิ · slow/heal_cut power = % · server ใส่ตอนโดน */
export const PUROI_FX: Readonly<Record<string, { kind: string; ms: number; power: number }>> = {
  bleed: { kind: "poison", ms: 4000, power: 2 }, burn: { kind: "poison", ms: 3000, power: 2 }, slow30: { kind: "slow", ms: 2000, power: 30 }, slow40: { kind: "slow", ms: 3000, power: 40 },
  silence: { kind: "silence", ms: 1500, power: 0 }, stun1: { kind: "stun", ms: 1000, power: 0 }, healcut: { kind: "heal_cut", ms: 1200, power: 50 },
  // ชาละวัน: งับคู่ครั้งสุดท้าย เลือดไหล 3%/วิ 4 วิ · มงกุฎสาปแสง ใบ้ 2 วิ · คำรามคลั่ง กลัว 1 วิ (ระบบสถานะยังไม่มี "กลัว" = ขยับ/ตีไม่ได้เท่ามึน)
  bleed3: { kind: "poison", ms: 4000, power: 3 }, silence2: { kind: "silence", ms: 2000, power: 0 }, fear: { kind: "stun", ms: 1000, power: 0 },
  // พญามกรบัว: ลดป้องกัน 20% 5 วิ · ช้า 50% 3 วิ · ลดฮีล 50% (พ่นน้ำ 3 วิ / คำสาป 6 วิ) · เลือดไหล 1.5%/วิ 5 วิ ซ้อน 3 ชั้น · มึน 1.5 วิ
  defdown: { kind: "armor_break", ms: 5000, power: 20 }, slow50: { kind: "slow", ms: 3000, power: 50 }, healcut3: { kind: "heal_cut", ms: 3000, power: 50 }, healcut6: { kind: "heal_cut", ms: 6000, power: 50 },
  bleed5: { kind: "poison", ms: 5000, power: 1.5 }, stun15: { kind: "stun", ms: 1500, power: 0 },
};

/** แผนท่าปู่ร้อยพระ: ระยะเป็น px ระนาบพื้น · เวลาคูณ speed (เฟสคลั่ง) แล้วหักวงเตือนสั้นลงตามระดับ · ทุกท่าที่โดนพื้นที่มีวงเตือน (showAt 0) */
function planPuroiCast(sk: BossSkillDef, sp: Record<string, any>, c: PlanCtx, cfg: BossConfig, plan: BossCastPlan): BossCastPlan {
  const PY = cfg.planeY, A = cfg.arena, k = c.speed ?? 1, tier = c.tier ?? puroiTierOf(cfg);
  const T = (ms: number) => Math.round(ms * k);
  const W = Math.max(300, T(sp.windupMs) - (sp.kind === "prHeal" || sp.kind === "prLaugh" ? 0 : tier.teleCutMs));
  const gx = c.bx, gy = c.by + cfg.bossOffsetY, deg = (d: number) => (d * Math.PI) / 180, pct = sk.dmgPct;
  const angTo = (x: number, y: number) => Math.atan2((y - gy) / PY, x - gx);
  const at = (a: number, d: number) => ({ x: gx + Math.cos(a) * d, y: gy + Math.sin(a) * d * PY });
  const rect = (a: number, len: number, w: number): BossShape => { const m = at(a, len / 2); return { k: "r", x: m.x, y: m.y, len, w, ang: a, py: PY }; };
  const inA = (x: number, y: number) => x >= A.x0 && x <= A.x1 && y >= A.y0 && y <= A.y1;
  const tgt = sp.target === "far" ? c.far ?? { x: c.tx, y: c.ty } : sp.target === "aggro" ? c.aggro ?? { x: c.tx, y: c.ty } : { x: c.tx, y: c.ty };
  const acts: BossAct[] = (plan.extra.acts = []);
  plan.durMs = Math.max(W + 300, T(sk.dur * 1000)); plan.extra.w = W; plan.extra.speed = k; plan.extra.bx = gx; plan.extra.by = gy;
  const push = (shape: BossShape, showAt: number, hits: { at: number; pct: number }[], fx?: string, col?: string) => { plan.shapes.push({ shape, showAt, hits, ...(fx ? { fx } : {}), ...(col ? { col } : {}) }); };
  switch (sp.kind) {
    case "prCone": {   // ฟาดไม้เท้า / สาดน้ำมนต์ / เป่ามนต์: กรวยหน้าไปทางเป้า
      const a = angTo(tgt.x, tgt.y);
      push({ k: "s", x: gx, y: gy, r: sp.radius, a, w: deg(sp.widthDeg), py: PY }, 0, [{ at: W, pct }], sp.fx);
      plan.extra.ang = a;
      if (sp.fx === "knock") { plan.extra.knock = sp.knockTiles; plan.extra.wallMul = sp.wallMul; }
      break;
    }
    case "prLine": {   // ตะกรุดพุ่ง: เส้นตรงทะลุไปทางคนที่ไกลสุด
      const a = angTo(tgt.x, tgt.y);
      push(rect(a, sp.len, sp.width), 0, [{ at: W, pct }], sp.fx);
      Object.assign(plan.extra, { ang: a, len: sp.len });
      break;
    }
    case "prFan": {   // ปาพระเครื่อง: 8 แนวรอบตัว (นรก 2 รอบ รอบสองเหลื่อมครึ่งช่อง)
      const a0 = angTo(tgt.x, tgt.y), n = sp.count as number, waves = Math.max(1, tier.throwWaves), gap = T(sp.waveGapMs);
      for (let w = 0; w < waves; w++) for (let i = 0; i < n; i++) {
        const col = PUROI_AMULET_COLORS[i % PUROI_AMULET_COLORS.length], a = a0 + (i * Math.PI * 2) / n + (w % 2 ? Math.PI / n : 0);
        push(rect(a, sp.len, sp.width), w ? W + gap * (w - 1) : 0, [{ at: W + gap * w, pct }], PUROI_COLOR_FX[col], col);
      }
      plan.durMs += gap * (waves - 1);
      plan.extra.ang = a0;
      break;
    }
    case "prZone":   // ปักไม้เท้าวงยันต์: วงรอบตัว ค้าง zoneMs ดาเมจทุก tickMs (server นับเองหลังจบท่า)
      push({ k: "c", x: gx, y: gy, r: sp.radius, py: PY }, 0, []);
      acts.push({ at: W, k: "zone", x: gx, y: gy, r: sp.radius, ms: sp.zoneMs, tick: sp.tickMs, pct, fx: sp.fx });
      break;
    case "prJump": {   // กระโดดทุบ: วงแดงที่เป้า → บอสลงตรงนั้น
      const x = Math.max(A.x0, Math.min(A.x1, tgt.x)), y = Math.max(A.y0, Math.min(A.y1, tgt.y));
      push({ k: "c", x, y, r: sp.radius, py: PY }, 0, [{ at: W, pct }], sp.fx);
      acts.push({ at: W, k: "jump", x, y: y - cfg.bossOffsetY });
      plan.extra.ang = angTo(x, y);
      break;
    }
    case "prShield":
      acts.push({ at: W, k: "shield", n: sp.count, r: sp.ringR, pct: sp.hpPct, red: sp.reducePct });
      break;
    case "prSummon": {   // ควันม่วงก่อน 1 วิ แล้วผีพรายโผล่ (จุดต้องเดินได้)
      const n = Math.max(1, tier.ghosts), pts: { x: number; y: number }[] = [], R = sp.ringR * 32;
      const r0 = c.rnd() * Math.PI * 2;
      for (let i = 0; i < n * 4 && pts.length < n; i++) {
        const p = at(r0 + (i * Math.PI * 2) / n + (i >= n ? (c.rnd() - 0.5) : 0), R * (i >= n ? 0.6 + c.rnd() * 0.6 : 1));
        if (!inA(p.x, p.y) || (c.walk && !c.walk(p.x, p.y))) continue;
        pts.push(p); push({ k: "c", x: p.x, y: p.y, r: sp.smokeR, py: PY }, 0, []);
      }
      acts.push({ at: W, k: "summon", pts, ms: sp.lifeMs });
      break;
    }
    case "prHeal":   // ร่ายฮีล: เกจขัด = ดาเมจ cutPct% ของเลือดบอสระหว่างร่าย · สกิลมึนขัดได้
      plan.extra.cutNeed = Math.max(1, Math.round(((c.bossMaxHp ?? 0) * sp.cutPct) / 100)); plan.extra.stunMs = sp.stunMs; plan.extra.stunCut = true;
      acts.push({ at: W, k: "heal", pct: sp.healPct });
      break;
    case "prLaugh":   // เข้าเฟส 3: อมตะ invulnMs แล้วคลั่ง
      acts.push({ at: 0, k: "invuln", ms: sp.invulnMs });
      acts.push({ at: sp.invulnMs, k: "rage" });
      plan.durMs = Math.max(plan.durMs, sp.invulnMs);
      break;
    case "prRage": {   // คลื่นวงแหวน 3 ชั้นจากตัว แต่ละชั้นมีช่องว่างมุมสุ่ม
      const rings = sp.rings as [number, number][], gap = T(sp.ringGapMs);
      rings.forEach(([r0, r1], i) => {
        const mid = Math.max(40, (r0 + r1) / 2);
        push({ k: "g", x: gx, y: gy, r0, r1, ga: c.rnd() * Math.PI * 2, gw: Math.min(Math.PI, (sp.gapPx as number) / mid), py: PY }, i ? W + gap * (i - 1) : 0, [{ at: W + gap * i, pct }]);
      });
      plan.durMs += gap * (rings.length - 1);
      break;
    }
    default:
      throw new Error(`รูปแบบสกิลบอสไม่รู้จัก ${sp.kind}`);
  }
  return plan;
}

/** แผนท่าพญาชาละวัน: ระยะเป็น px ระนาบพื้น · เวลาคูณ speed (เฟสคลั่ง) แล้วหักวงเตือนสั้นลงตามระดับ (นรก 0.2 วิ) · ทุกท่าที่โดนพื้นที่มีวงเตือน
 *  เป้า = c.pick (คนที่ AI เลือกแล้วเดินเข้าหา) ก่อนเสมอ · ไม่มี = ตาม target ของท่า · จุดที่บอสไปยืน (พุ่งชาร์จ/ดำโคลน) ต้องเป็นช่องที่บอสยืนได้ (c.bossWalk) */
function planChalawanCast(sk: BossSkillDef, sp: Record<string, any>, c: PlanCtx, cfg: BossConfig, plan: BossCastPlan): BossCastPlan {
  const PY = cfg.planeY, A = cfg.arena, k = c.speed ?? 1, tier = c.tier ?? puroiTierOf(cfg);
  const T = (ms: number) => Math.round(ms * k);
  const W = Math.max(300, T(sp.windupMs) - (sp.kind === "chRoar" ? 0 : tier.teleCutMs));
  const gx = c.bx, gy = c.by + cfg.bossOffsetY, deg = (d: number) => (d * Math.PI) / 180, pct = sk.dmgPct;
  const angTo = (x: number, y: number) => Math.atan2((y - gy) / PY, x - gx);
  const at = (a: number, d: number) => ({ x: gx + Math.cos(a) * d, y: gy + Math.sin(a) * d * PY });
  const rect = (a: number, len: number, w: number): BossShape => { const m = at(a, len / 2); return { k: "r", x: m.x, y: m.y, len, w, ang: a, py: PY }; };
  const inA = (x: number, y: number) => x >= A.x0 && x <= A.x1 && y >= A.y0 && y <= A.y1;
  const bw = (x: number, y: number) => inA(x, y) && (c.bossWalk ? c.bossWalk(x, y) : c.walk ? c.walk(x, y) : true);
  const def = sp.target === "far" || sp.target === "healer" || sp.target === "caster" ? c.far ?? { x: c.tx, y: c.ty } : sp.target === "aggro" ? c.aggro ?? { x: c.tx, y: c.ty } : { x: c.tx, y: c.ty };
  const tgt = c.pick ?? def;
  const acts: BossAct[] = (plan.extra.acts = []);
  plan.durMs = Math.max(W + 300, T(sk.dur * 1000)); plan.extra.w = W; plan.extra.speed = k; plan.extra.bx = gx; plan.extra.by = gy;
  const push = (shape: BossShape, showAt: number, hits: { at: number; pct: number }[], fx?: string) => { plan.shapes.push({ shape, showAt, hits, ...(fx ? { fx } : {}) }); };
  /** จุดที่บอสยืนได้ใกล้ (x,y) ที่สุด (วนรอบละ 32 px · ไม่เจอ = จุดเดิมของบอส) */
  const snap = (x: number, y: number): { x: number; y: number } => {
    if (bw(x, y)) return { x, y };
    for (let r = 32; r <= 320; r += 32) for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, q = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * PY }; if (bw(q.x, q.y)) return q; }
    return { x: c.bx, y: c.by };
  };
  const hitTimes = (): number[] => (Array.isArray(sp.hitsAt) ? (sp.hitsAt as number[]).map((h, i) => (i ? W + T(h - sp.hitsAt[0]) : W)) : [W]);
  switch (sp.kind) {
    case "chCone": {   // งับ / งับคู่ (3 ครั้ง ครั้งสุดท้ายติดเลือดไหล): กรวยหน้าไปทางเป้า
      const a = angTo(tgt.x, tgt.y), hs = hitTimes();
      hs.forEach((h, i) => push({ k: "s", x: gx, y: gy, r: sp.radius, a, w: deg(sp.widthDeg), py: PY }, i ? hs[i - 1] : 0, [{ at: h, pct }], i === hs.length - 1 ? sp.lastFx ?? sp.fx : sp.fx));
      plan.extra.ang = a; plan.durMs = Math.max(plan.durMs, hs[hs.length - 1] + 350);
      break;
    }
    case "chCircle":   // สะบัดหาง: วงรอบตัว ผลักออก
      push({ k: "c", x: gx, y: gy, r: sp.radius, py: PY }, 0, [{ at: W, pct }], sp.fx);
      if (sp.fx === "knock") plan.extra.knock = sp.knockTiles;
      break;
    case "chSlam": {   // ฟาดหาง: วงแดงที่เป้า (ไม่เกินระยะหางจากตัวบอส)
      const a = angTo(tgt.x, tgt.y), d = Math.min(sp.reach, Math.hypot(tgt.x - gx, (tgt.y - gy) / PY)), q = at(a, d);
      push({ k: "c", x: q.x, y: q.y, r: sp.radius, py: PY }, 0, [{ at: W, pct }], sp.fx);
      plan.extra.ang = a;
      break;
    }
    case "chLine": {   // พ่นน้ำบึง / มงกุฎสาปแสง: เส้นตรงทะลุ
      const a = angTo(tgt.x, tgt.y);
      push(rect(a, sp.len, sp.width), 0, [{ at: W, pct }], sp.fx);
      Object.assign(plan.extra, { ang: a, len: sp.len });
      break;
    }
    case "chCharge": {   // พุ่งชาร์จ: เส้นจากเท้าบอสเลยเป้า over px · หยุดที่จุดสุดท้ายที่บอสยืนได้ · ชนขอบก่อนถึง = บอสมึน
      const a = angTo(tgt.x, tgt.y), full = Math.hypot(tgt.x - gx, (tgt.y - gy) / PY) + (sp.over ?? 40);
      let d = 0;
      for (let s = 8; s <= full; s += 8) { const q = at(a, s); if (!bw(q.x, q.y - cfg.bossOffsetY)) break; d = s; }
      const wall = d < full - 8, end = at(a, d), len = Math.max(40, d), dash = T(sp.dashMs);
      push(rect(a, len, sp.width), 0, [{ at: W + Math.round(dash * 0.6), pct }], sp.fx);
      plan.extra.knock = sp.knockTiles;
      Object.assign(plan.extra, { ang: a, len, ex: end.x, ey: end.y, wall });
      if (d > 0) acts.push({ at: W, k: "dash", x: end.x, y: end.y - cfg.bossOffsetY, ms: dash });
      if (wall) acts.push({ at: W + dash, k: "stunSelf", ms: sp.wallStunMs });
      plan.durMs = Math.max(plan.durMs, W + dash + 300);
      break;
    }
    case "chDive": {   // ดำโคลน: จมลงโคลน → วงฟองใต้เป้า 1.2 วิ → โผล่งับ (บอสย้ายไปจุดนั้น)
      const q = snap(tgt.x, tgt.y - cfg.bossOffsetY), ox = q.x, oy = q.y + cfg.bossOffsetY, sink = T(sp.sinkMs);
      push({ k: "c", x: ox, y: oy, r: sp.radius, py: PY }, Math.max(sink, W - 1200), [{ at: W, pct }], sp.fx);
      acts.push({ at: sink, k: "jump", x: q.x, y: q.y, ms: 0 });
      Object.assign(plan.extra, { hideAt: sink, showAt: W, ex: ox, ey: oy });
      break;
    }
    case "chRoll": {   // ม้วนมรณะ: ดูดเข้าหาบอส แล้วหมุนตี 4 ครั้งในวง
      const hs = hitTimes();
      push({ k: "c", x: gx, y: gy, r: sp.radius, py: PY }, 0, hs.map((h) => ({ at: h, pct })));
      acts.push({ at: W, k: "pull", r: sp.radius, n: sp.pullTiles });
      plan.durMs = Math.max(plan.durMs, hs[hs.length - 1] + 350);
      break;
    }
    case "chSummon": {   // ลูกจระเข้จากขอบบึง (จุดในลาน)
      const n = Math.max(1, tier.ghosts), pts: { x: number; y: number }[] = [], r0 = c.rnd() * Math.PI * 2;
      const cx = (A.x0 + A.x1) / 2, cy = (A.y0 + A.y1) / 2, rx = (A.x1 - A.x0) / 2 - 64, ry = (A.y1 - A.y0) / 2 - 64;
      for (let i = 0; i < n * 4 && pts.length < n; i++) {
        const a = r0 + (i * Math.PI * 2) / n + (i >= n ? c.rnd() - 0.5 : 0), f = i >= n ? 0.7 + c.rnd() * 0.25 : 0.92;
        const p = { x: cx + Math.cos(a) * rx * f, y: cy + Math.sin(a) * ry * f };
        if (!inA(p.x, p.y) || (c.walk && !c.walk(p.x, p.y))) continue;
        pts.push(p); push({ k: "c", x: p.x, y: p.y, r: sp.smokeR, py: PY }, 0, []);
      }
      acts.push({ at: W, k: "summon", pts, ms: sp.lifeMs });
      break;
    }
    case "chArmor":   // เกราะเกล็ดเพชร: ลดดาเมจ red% สะท้อน pct% ระยะประชิด
      acts.push({ at: W, k: "armor", ms: sp.armorMs, red: sp.reducePct, pct: sp.reflectPct });
      break;
    case "chRoar":   // เข้าเฟส 3: อมตะ · ผู้เล่นทั้งหมดกลัว 1 วิ · แล้วคลั่งเลือด
      acts.push({ at: 0, k: "invuln", ms: sp.invulnMs });
      acts.push({ at: sp.fearAt, k: "fear", ms: 1000 });
      acts.push({ at: sp.invulnMs, k: "rage" });
      plan.durMs = Math.max(plan.durMs, sp.invulnMs);
      break;
    case "chBurst": {   // เกล็ดเพชรระเบิด: คลื่นวงแหวน 3 ชั้น (นรก 4) แต่ละชั้นมีช่องว่างมุมสุ่ม
      const rings = (sp.rings as [number, number][]).slice(0, Math.max(1, tier.rings ?? 3)), gap = T(sp.ringGapMs);
      const G = (sp.gapsDeg as number[]).map(deg), gw = deg(sp.gapWidthDeg);   // ช่องว่าง 3 ช่องตรงกับภาพ fx/bring (มุมในระนาบพื้น) · สุ่มกลับซ้ายขวาทีละวง
      rings.forEach(([r0, r1], i) => {
        const fl = c.rnd() < 0.5, gs = G.map((g) => (fl ? Math.PI - g : g));
        push({ k: "g", x: gx, y: gy, r0, r1, ga: gs[0], gw, py: PY, gs, fl }, i ? W + gap * (i - 1) : 0, [{ at: W + gap * i, pct }]);
      });
      plan.durMs += gap * (rings.length - 1);
      break;
    }
    default:
      throw new Error(`รูปแบบสกิลบอสไม่รู้จัก ${sp.kind}`);
  }
  return plan;
}

/** แผนท่าพญามกรบัว (แพ็ก 02_dungeon_anodat skills_reference.js): เวลาคูณ speed (ร่าง 2 เร็วขึ้น 15%) · ทุกท่าที่โดนพื้นที่มีวงเตือนตั้งแต่เริ่ม (showAt 0)
 *  ท่าประชิดเล็งคนใกล้สุด (c.near) · ท่าไกลเล็งคนไกลสุด (c.far) · กลไกพิเศษ (ดูด/สาป/ใบบัว/ดูดเลือด) อยู่ใน extra ให้ server/src/makaraFight.ts ตัดสินเอง */
function planMakaraCast(sk: BossSkillDef, sp: Record<string, any>, c: PlanCtx, cfg: BossConfig, plan: BossCastPlan): BossCastPlan {
  const PY = cfg.planeY, k = c.speed ?? 1, T = (ms: number) => Math.round(ms * k), W = T(sp.windupMs), pct = sk.dmgPct, TAU2 = Math.PI * 2;
  const md = cfg as MakaraData, tier = makaraTierOf(cfg), A = cfg.arena;
  const gx = c.bx, gy = c.by + cfg.bossOffsetY, deg = (d: number) => (d * Math.PI) / 180;
  const angTo = (x: number, y: number) => Math.atan2((y - gy) / PY, x - gx);
  const at = (a: number, d: number) => ({ x: gx + Math.cos(a) * d, y: gy + Math.sin(a) * d * PY });
  const rect = (a: number, len: number, w: number): BossShape => { const m = at(a, len / 2); return { k: "r", x: m.x, y: m.y, len, w, ang: a, py: PY }; };
  const near = c.near ?? { x: c.tx, y: c.ty }, far = c.far ?? { x: c.tx, y: c.ty };
  const ok = (x: number, y: number, boss = false) => x >= A.x0 && x <= A.x1 && y >= A.y0 && y <= A.y1 && (boss && c.bossWalk ? c.bossWalk(x, y) : c.walk ? c.walk(x, y) : true);
  /** จุดเดินได้ใกล้ (x,y) ที่สุด (วนรอบละ 32 px) · boss = ช่องที่ตัวบอสยืนได้ */
  const snap = (x: number, y: number, boss = false): { x: number; y: number } => {
    if (ok(x, y, boss)) return { x, y };
    for (let r = 32; r <= 384; r += 32) for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, q = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }; if (ok(q.x, q.y, boss)) return q; }
    return boss ? { x: c.bx, y: c.by } : { x, y };
  };
  const push = (shape: BossShape, showAt: number, hits: { at: number; pct: number }[], fx?: string) => { plan.shapes.push({ shape, showAt, hits, ...(fx ? { fx } : {}) }); };
  plan.durMs = Math.max(W + 300, T(sk.dur * 1000)); plan.extra.w = W; plan.extra.speed = k; plan.extra.bx = gx; plan.extra.by = gy;
  const acts: BossAct[] = (plan.extra.acts = []);
  const end = (ms: number) => { plan.durMs = Math.max(plan.durMs, ms); };
  switch (sp.kind) {
    case "mkCone": {   // ฟาดหาง (พัดหน้า) · ฟาดหางคู่ (พัดหน้า แล้วพัดหลัง backMs)
      const a = angTo(near.x, near.y);
      push({ k: "s", x: gx, y: gy, r: sp.radius, a, w: deg(sp.widthDeg), py: PY }, 0, [{ at: W, pct }], sp.fx);
      if (sp.backMs) { push({ k: "s", x: gx, y: gy, r: sp.radius, a: a + Math.PI, w: deg(sp.widthDeg), py: PY }, 0, [{ at: W + T(sp.backMs), pct }], sp.fx); end(W + T(sp.backMs) + 400); }
      plan.extra.ang = a; plan.extra.knock = sp.knockTiles;
      break;
    }
    case "mkBeam": {   // พ่นธาร: ลำตรงจากเท้าบอสไปทางคนไกลสุด โดน ticks ครั้ง
      const a = angTo(far.x, far.y), hs = Array.from({ length: sp.ticks as number }, (_v, i) => ({ at: W + i * T(sp.tickMs), pct }));
      push(rect(a, sp.len, sp.width), 0, hs, sp.fx);
      Object.assign(plan.extra, { ang: a, len: sp.len });
      end(hs[hs.length - 1].at + 400);
      break;
    }
    case "mkSweep": {   // ธารกวาด: พัดเตือน 90° → ลำน้ำหมุนจากซ้ายไปขวาใน sweepMs ตรวจชนตามมุมปัจจุบัน (ลำละจังหวะ)
      const a = angTo(far.x, far.y), span = deg(sp.spanDeg), a0 = a - span / 2, n = Math.max(2, sp.ticks as number), dur = T(sp.sweepMs);
      push({ k: "s", x: gx, y: gy, r: sp.len, a, w: span, py: PY }, 0, []);
      for (let i = 0; i < n; i++) { const t = W + Math.round((dur * i) / (n - 1)); push(rect(a0 + (span * i) / (n - 1), sp.len, sp.width), t, [{ at: t, pct }], sp.fx); }
      Object.assign(plan.extra, { ang: a, a0, span, len: sp.len, aw: sp.width });
      end(W + dur + 400);
      break;
    }
    case "mkStorm": {   // พายุกลีบบัว: วงรอบตัว โดนทุก tickMs
      const hs = Array.from({ length: sp.ticks as number }, (_v, i) => ({ at: W + i * T(sp.tickMs), pct }));
      push({ k: "c", x: gx, y: gy, r: sp.radius, py: PY }, 0, hs, sp.fx);
      end(hs[hs.length - 1].at + 400);
      break;
    }
    case "mkLeap": {   // ตะครุบ: วงเตือนที่เป้า → บอสกระโดดลง (ตะครุบสองครั้ง = ลงแล้วกระโดดใส่คนที่ไกลจากจุดลงสุดต่อ)
      const n = Math.max(1, sp.count as number), fly = T(sp.flyMs);
      let from = far;
      const lands: { x: number; y: number; at: number }[] = [];
      for (let i = 0; i < n; i++) {
        const q = snap(from.x, from.y - cfg.bossOffsetY, true), lx = q.x, ly = q.y + cfg.bossOffsetY, t = W + i * (T(sp.gapMs) + fly);
        push({ k: "c", x: lx, y: ly, r: sp.radius, py: PY }, i ? lands[i - 1].at : 0, [{ at: t, pct }], sp.fx);
        acts.push({ at: Math.max(0, t - fly), k: "jump", x: q.x, y: q.y, ms: fly });
        lands.push({ x: lx, y: ly, at: t });
        const others = c.others ?? [];
        if (others.length) from = others.reduce((b, p) => (planeDist(p.x, p.y, lx, ly, PY) > planeDist(b.x, b.y, lx, ly, PY) ? p : b), others[0]);
      }
      plan.extra.lands = lands; plan.extra.ang = angTo(lands[0].x, lands[0].y);
      end(lands[lands.length - 1].at + 500);
      break;
    }
    case "mkFire": {   // ลูกไฟบัว: คนไกลสุด + สุ่มอีก 2 คน (คนน้อยกว่า = เท่าที่มี) · ตกทีละลูก
      const rest = (c.others ?? []).filter((p) => p.x !== far.x || p.y !== far.y).map((p) => ({ p, r: c.rnd() })).sort((x, y) => x.r - y.r).map((x) => x.p);
      const tg = [far, ...rest].slice(0, Math.max(1, sp.count as number));
      tg.forEach((t, i) => push({ k: "c", x: t.x, y: t.y, r: sp.radius, py: PY }, 0, [{ at: W + i * T(sp.staggerMs), pct }]));
      plan.extra.ang = angTo(far.x, far.y);
      end(W + tg.length * T(sp.staggerMs) + 400);
      break;
    }
    case "mkWhirl": {   // วังน้ำวน: กลางลาน · ดูดเข้า pullMs · ใจกลางโดนทุก tickMs
      const o = md.center ?? { x: (A.x0 + A.x1) / 2, y: (A.y0 + A.y1) / 2 }, to = W + T(sp.pullMs), hs: { at: number; pct: number }[] = [];
      for (let t = W + T(sp.tickMs); t <= to; t += T(sp.tickMs)) hs.push({ at: t, pct });
      push({ k: "c", x: o.x, y: o.y, r: sp.radius, py: PY }, 0, []);
      push({ k: "c", x: o.x, y: o.y, r: sp.core, py: PY }, 0, hs);
      plan.extra.pull = { x: o.x, y: o.y, r: sp.radius, r0: sp.core, from: W, to, stepMs: sp.stepMs };
      end(to + 400);
      break;
    }
    case "mkCurse": {   // คำสาป: สุ่ม count คน (ไม่ครบ = ทุกคน) ระเบิดตามตำแหน่งตอนระเบิด
      const ids = (c.ids ?? []).map((id) => ({ id, r: c.rnd() })).sort((x, y) => x.r - y.r).slice(0, Math.max(1, sp.count as number)).map((x) => x.id);
      plan.extra.curse = { ids, at: W, r: sp.radius, pct, fx: sp.fx };
      end(W + 500);
      break;
    }
    case "mkTide": {   // สระท่วมลาน: ทั้งลาน ยกเว้นใบบัว 3 จุด (จุดละไม่เกิน cap คน)
      const pads = (sp.pads as [number, number][]).map(([x, y]) => ({ ...snap(x, y), r: sp.padR as number }));
      push({ k: "m", safes: pads, py: PY }, 0, []);
      plan.extra.tide = { pads, cap: sp.cap, at: W, pct };
      end(W + 500);
      break;
    }
    case "mkRings": {   // พายุกลีบบัวเพลิง: วงในก่อน แล้ววงแหวนนอก
      push({ k: "c", x: gx, y: gy, r: sp.inner, py: PY }, 0, [{ at: W, pct }], sp.fx);
      push({ k: "d", x: gx, y: gy, r0: sp.ring[0], r1: sp.ring[1], py: PY }, 0, [{ at: W + T(sp.outerMs), pct }], sp.fx);
      end(W + T(sp.outerMs) + 400);
      break;
    }
    case "mkPods": {   // ฝักบัวระเบิด: รอบลาน ระเบิดเรียงกัน
      const n = Math.max(1, tier.pods), o = md.center ?? { x: gx, y: gy }, r0 = c.rnd() * TAU2;
      for (let i = 0; i < n; i++) {
        const a = r0 + (i / n) * TAU2, q = snap(o.x + Math.cos(a) * sp.ringX, o.y + Math.sin(a) * sp.ringY), d = i * T(sp.staggerMs);
        push({ k: "c", x: q.x, y: q.y, r: sp.radius, py: PY }, d, [{ at: d + W, pct }]);
      }
      end((n - 1) * T(sp.staggerMs) + W + 500);
      break;
    }
    case "mkBloom": {   // บัวบานกลืนแสง: ดูดเลือดทุกคนทุก tickMs · เกจหยุด = ดาเมจ cutPct% เลือดบอส
      const to = W + (sp.ticks as number) * T(sp.tickMs);
      plan.extra.drain = { from: W, to, tickMs: T(sp.tickMs), pct: tier.bloomPct };
      plan.extra.cutNeed = Math.max(1, Math.round(((c.bossMaxHp ?? 0) * sp.cutPct) / 100)); plan.extra.stunMs = sp.stunMs;
      end(to + 200);
      break;
    }
    case "mkRoar":   // คำรามคืนร่าง: server ทำทั้งหมด (อมตะ/ฟื้น/ผลัก/เปลี่ยนร่าง) ที่ W
      break;
    default:
      throw new Error(`รูปแบบสกิลบอสไม่รู้จัก ${sp.kind}`);
  }
  return plan;
}

/** สุ่มแบบกำหนด seed (server กับ client ใช้ seed เดียวกันกับเอฟเฟกต์ตกแต่ง) */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const bossFormSkills = (form: number, cfg: BossConfig = BOSS_CFG): BossSkillDef[] => (cfg.forms[Math.min(form, cfg.forms.length - 1)]?.skills ?? []).map((id) => BOSS_SKILL[id]);
