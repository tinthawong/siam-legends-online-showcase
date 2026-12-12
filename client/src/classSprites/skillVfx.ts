// เอฟเฟกต์ท่าสกิลนักมวยที่วาดตัวละครเอง (หมัดยักษ์/เข่าลอย) — Canvas 2D 192x112 ต่อการใช้ 1 ครั้ง: ชั้นหลัง (เอฟเฟกต์หลังตัว + ตัวละครจากแผ่นท่า skill-poses.png) + ชั้นหน้า (เอฟเฟกต์ทับตัว)
//   ไม่ตัดสินอะไร (server เป็นผู้คิดดาเมจ/จังหวะ) · ถูกขัด/สลบ/ออกแมพ = เลิกทันที คืน body · ใช้ได้กับ view ที่มีสไปรต์อาชีพ muay เท่านั้น
//   ออกแบบหันขวา · ทิศซ้ายกลับภาพทั้งก้อน · โหลดแผ่นท่าแบบ lazy ตอนสร้าง (ยังไม่พร้อม = ไม่เล่น ใช้ท่าเดิม)
import { MOBILE, heatDraw, lowDraw, lowFpsOn } from "../ui/mobileHeat";
import { BANG_KEY, BORAN_KEY, ROYAL_KEY, baseClassKey } from "./costume";
import Phaser from "phaser";
import type { ClassActor } from "./actor";
import { lookOfVariant, recolorSheetCanvas } from "./variant";
import { DUR, MUAY_POSE_IDX, MuaySkillVfx } from "./vfx/muaySkill";
import { MuayNewSkillVfx } from "./vfx/muayNewSkill";
import { DUR as HDUR, HERMIT_POSE_IDX, HermitSkillVfx } from "./vfx/hermitSkill";
import { SHAMAN_DUR, SHAMAN_HP, SHAMAN_POSE_IDX, loadAssets as loadShamanAssets, makeShamanLoop, makeShamanVfx, warmShamanLoop, type ShamanLoopFx } from "./vfx/shamanSkill";
import { SHAMAN_SKILL_FX } from "../../../shared/shamanFx";
import { GUN_POSE_IDX } from "./vfx/gunSkill";
import { DUR as GDUR, GunV1SkillVfx } from "./vfx/gunV1Skill";   // ชุดเอฟเฟกต์ปืนใหม่ (ผู้ใช้สั่งเปลี่ยนสกิล 1-3): ยิงรัว / ยิงทะลวงเกราะ / กระสุนแตกกระจาย
import { DualNewSkillVfx } from "./vfx/dualNewSkill";
import { DUR as DDUR, DUAL_POSE_IDX, DualSkillVfx } from "./vfx/dualSkill";
import { DUR as D2DUR, DualV2SkillVfx } from "./vfx/dualV2Skill";
import { DUR as M2DUR, MuayChiV3, MuayTigerV3, MuayV2CVfx, MuayV3Vfx, V2C_ROWS, V3_ROWS, chiV3Dur, tigerV3Dur, v3Dur, type V2CGhost } from "./vfx/muayV2C";   // มวย V2 ชุด C (ผู้ใช้สั่ง 2026-10-20 แทนชุดฟ้าผ่าพสุธาเดิม)
import { DUR as G2DUR, GunV2ThunderVfx } from "./vfx/gunV2Skill";
import { HERMIT_F_ALIAS, dualCell, dualKeyCell, hasDualPose } from "./vfx/femaleSkill";
import { F_DATA } from "./vfx/femaleSkillData";
import { archDur, makeArchFx } from "./vfx/archFx";   // ฤๅษีสายจอมเวท/มนตร์ดำ (เอฟเฟกต์ที่ผู้ใช้ส่งมา · shared/pathFxConfig.ts)
import { FX_SKILLS, FX_SPEED, SHAMAN_DARK_FX, classFxKind, fxMs, fxReachModule } from "../../../shared/pathFxConfig";
import { SPIRIT_TIMING } from "../../../shared/effectConfig";
import { MONK_SHEET_ROW, monkFrame, monkHand, monkScript } from "./vfx/monkPoses";
import { BangPoser } from "./vfx/bangPoses";
import { RoyalPoser } from "./vfx/royalPoses";
import { BORAN_SHEET_ROWS, BoranPoser, boranCell } from "./vfx/boranPoses";
import { DUR as H2DUR, HERMIT2_POSE_IDX, HermitV2ThunderVfx } from "./vfx/hermitV2Skill";   // ฤๅษี V2: วิญญาณพงไพรพุ่งล่า / รากพงไพรกลืนพสุธา / พายุป่าหมื่นใบ (+ ลมปราณพงไพร = บัฟ)   // นักปืน V2 (ปืนเอก): ห่ากระสุนฟ้าถล่ม / กระสุนทะลวงพสุธา / ล็อกเป้าสังหาร (+ เพลิงพิโรธ = บัฟ)   // นักมวย V2 (มวยเอก): เข่าเหินทะลุฟ้า / ศอกคู่ผ่าภูผา / หมัดสุริยันทลายโลก (+ ร่างอสุราแดง = บัฟ)   // นักดาบคู่ V2: ฟันฟ้าแยกเมฆ / พายุเพลิงน้ำแข็ง / อสุรานฤมิต (+ ดาบวิญญาณคู่ = บัฟ)

/** สกินอาวุธ (ร้านทอง): ตอนท่าสกิลวาดตัวละครเอง (body ซ่อน) ให้เอฟเฟกต์ที่อาวุธวาดต่อบนผืนผ้าใบเดียวกัน
 *  GameScene ตั้ง globalThis.__wskinCharHook (โมดูลนี้ห้าม import จาก main chunk) · ctx = ผืนผ้าใบที่เพิ่งวาดตัวละคร · (x, y) = มุมซ้ายบนของช่องตัวละคร · frame = ภาพช่องนั้น */
export interface WskinMaskSrc { url: string; sx: number; sy: number; size: number }
export type WskinCharHook = (id: string, ctx: CanvasRenderingContext2D, frame: HTMLCanvasElement, x: number, y: number, mask: WskinMaskSrc, dtSec: number) => void;
/** แผ่นภาพ → มาสก์อาวุธของแผ่นนั้น (tools/make_weapon_masks.py) */
const wmaskUrl = (sheet: string) => sheet.replace(/\.png$/, "-wmask.png");

/** สกิลที่เรียน → ชนิดเอฟเฟกต์ท่า */
export const SKILL_VFX = { muay_v1_a1: "rapid", muay_v1_a2: "moon", muay_v1_a3: "knee", hermit_v1_a1: "heal", hermit_v1_a2: "orb", hermit_v1_a3: "smite",
  gunner_v1_a1: "g_rapid", gunner_v1_a2: "g_snipe", gunner_v1_a3: "g_barrage",   // ยิงสามนัด=ห่ากระสุน · กระสุนทะลวง=เจาะเกราะ · พายุกระสุน=กระสุนเพลิงถล่ม
  ...Object.fromEntries(Object.entries(SHAMAN_SKILL_FX).map(([id, k]) => [id, `s2_${k}`])),   // หมอผี: s2_<เอฟเฟกต์> (vfx/shamanSkill.ts)
  shaman_v1_a3: "s3_dark_spirit", shaman_v2_a3: "s3_dark_curse",   // หมอผี: วิญญาณหิวกระหาย / คำสาปทุกข์ทรมาน = เอฟเฟกต์สายมนตร์ดำ ท่าจากแถบท่าหมอผี (2026-10-29)
  hermit_v2_a1: "h2_orb", hermit_v2_a2: "h2_aura", hermit_v2_a3: "h2_storm",   // สกิล 2 = ฮีลวงรอบตัว ใช้เอฟเฟกต์ลมปราณพงไพร (aura) เล่นครั้งเดียว 3 คลื่นที่พื้น
  gun_v2_a1: "g2_rain", gun_v2_a2: "g2_lance", gun_v2_a3: "g2_lock",
  muay_v2_a1: "m2_knee", muay_v2_a2: "m2_elbow", muay_v2_a3: "m2_sun",
  dual_v2_a1: "d2_sky", dual_v2_a2: "d2_rush", dual_v2_a3: "d2_nova",   // V2: ดาเมจลงตามเฟรม (shared/effectConfig.ts SKILL_SEQ)
  mage_arch_a1: "h2_arch_orb", mage_arch_a2: "h2_arch_wrath", mage_arch_a3: "h2_arch_blade", mage_arch_u1: "h2_arch_thunder", mage_arch_t1: "h2_arch_seal", mage_arch_t2: "h2_arch_circle", mage_dark_a1: "h2_dark_fog", mage_dark_a2: "h2_dark_curse", mage_dark_a3: "h2_dark_spirit", mage_dark_u1: "h2_dark_ritual", mage_dark_t1: "h2_dark_devour", mage_dark_t2: "h2_dark_bind",   // ฤๅษีสายจอมเวท/มนตร์ดำ (ท่าตัวละคร + เอฟเฟกต์ ตรงเฟรมกับดาเมจ server)
mage_elem_a1: "h2_elem_flame", mage_elem_a2: "h2_elem_tide", mage_elem_a3: "h2_elem_gale", mage_elem_u1: "h2_elem_primal", mage_elem_t1: "h2_elem_chill", mage_elem_t2: "h2_elem_lumin",
  twin_raja_a1: "d2_asura_split", twin_raja_a2: "d2_asura_rake", twin_raja_a3: "d2_asura_possess", twin_raja_u1: "d2_asura_wash", twin_raja_t1: "d2_asura_whirl", twin_raja_t2: "d2_asura_ground", twin_garuda_a1: "d2_garuda_spin", twin_garuda_a2: "d2_garuda_storm", twin_garuda_a3: "d2_garuda_tornado", twin_garuda_u1: "d2_garuda_gale", twin_garuda_t1: "d2_garuda_cut", twin_garuda_t2: "d2_garuda_gust", twin_naga_a1: "d2_naga_venom", twin_naga_a2: "d2_naga_bleed", twin_naga_a3: "d2_naga_shadow", twin_naga_u1: "d2_naga_octa", twin_naga_t1: "d2_naga_slow", twin_naga_t2: "d2_naga_pin", gun_hawk_a1: "d2_hawk_pierce", gun_hawk_a2: "d2_hawk_armor", gun_hawk_a3: "d2_hawk_head", gun_hawk_u1: "d2_hawk_last", gun_hawk_t1: "d2_hawk_rapid", gun_hawk_t2: "d2_hawk_fork", gun_bull_a1: "d2_bull_barrage", gun_bull_a2: "d2_bull_gatling", gun_bull_a3: "d2_bull_napalm", gun_bull_u1: "d2_bull_quake", gun_bull_t1: "d2_bull_bullshot", gun_bull_t2: "d2_bull_shock", gun_cobra_a1: "d2_cobra_mine", gun_cobra_a2: "d2_cobra_smoke", gun_cobra_a3: "d2_cobra_snare", gun_cobra_u1: "d2_cobra_chain", gun_cobra_t1: "d2_cobra_venom", gun_cobra_t2: "d2_cobra_c_fog", muay_tiger_a1: "d2_tiger_v3claw", muay_tiger_a2: "d2_tiger_v3leap", muay_tiger_a3: "d2_tiger_v3knee", muay_tiger_u1: "d2_tiger_v3swarm", muay_tiger_t1: "d2_tiger_v3pounce", muay_tiger_t2: "d2_tiger_v3roar", muay_chi_a1: "d2_chi_v3palm", muay_chi_a2: "d2_chi_v3wave", muay_chi_a3: "d2_chi_v3bind", muay_chi_u1: "d2_chi_v3great", muay_chi_t1: "d2_chi_v3heal", muay_chi_t2: "d2_chi_v3seal", muay_kacha_a1: "d2_kacha_v3rush", muay_kacha_a2: "d2_kacha_v3tusk", muay_kacha_a3: "d2_kacha_v3stomp", muay_kacha_u1: "d2_kacha_v3crush", muay_kacha_t1: "d2_kacha_v3sweep", muay_kacha_t2: "d2_kacha_v3quake",   // ดาบคู่ สายดาบราชสีห์ (อสุรา)
  dual_v1_a1: "d_whirl", dual_v1_a2: "d_flurry", dual_v1_a3: "d_shadow",   // ฟันพายุ=หมุน · จักรผันดาบ=คลื่นฟัน · แทงเงา=เงา
} as const;   // หมัดตรง(เอฟเฟกต์หมัดรัว) · หมัดยักษ์ · เข่าลอยทะลวง · รัศมีรักษา(น้ำทิพย์ชโลม)
export const isSkillVfx = (id: string): boolean => Object.prototype.hasOwnProperty.call(SKILL_VFX, id);
/** ms จากกดถึงจังหวะกระแทก (server ใช้ค่าเดียวกันใน shared/effectConfig.ts SKILL_WINDUP_MS) */
export const IMPACT_MS = { rapid: 1500, giant: 1140, moon: 1700, knee: 550, heal: 1150, orb: 2130, smite: 1550, g_rapid: 520, g_snipe: 330, g_barrage: 250, h2_orb: 470, h2_aura: 800, h2_root: 460, h2_storm: 411, g2_rain: 430, g2_lance: 140, g2_lock: 580, m2_knee: 340, m2_elbow: 380, m2_sun: 500, d2_sky: 860, d2_rush: 340, d2_nova: 760, d_whirl: 1700, d_flurry: 1000, d_shadow: 1000 , h2_arch_orb: fxMs(1.4), h2_arch_wrath: fxMs(0.78), h2_arch_blade: fxMs(1.3), h2_arch_thunder: fxMs(1.72), h2_arch_seal: fxMs(0.36), h2_arch_circle: fxMs(0.95), h2_dark_fog: fxMs(1), h2_dark_curse: fxMs(0.95), h2_dark_spirit: fxMs(1.45), s3_dark_spirit: fxMs(1.55), s3_dark_curse: fxMs(1.45), h2_dark_ritual: fxMs(2.02), h2_dark_devour: fxMs(0.7), h2_dark_bind: fxMs(1.1) , h2_elem_flame: fxMs(1.2), h2_elem_tide: fxMs(1.3), h2_elem_gale: fxMs(0.7), h2_elem_primal: fxMs(2.54), h2_elem_chill: fxMs(1.1), h2_elem_lumin: fxMs(1.05), d2_asura_split: fxMs(0.3), d2_asura_rake: fxMs(0.28), d2_asura_possess: fxMs(0.24), d2_asura_wash: fxMs(0.5), d2_asura_whirl: fxMs(0.15), d2_asura_ground: fxMs(1.05), d2_garuda_spin: fxMs(0.2), d2_garuda_storm: fxMs(0.2), d2_garuda_tornado: fxMs(0.55), d2_garuda_gale: fxMs(0.7), d2_garuda_cut: fxMs(0.1), d2_garuda_gust: fxMs(0.18), d2_naga_venom: fxMs(0.19), d2_naga_bleed: fxMs(0.18), d2_naga_shadow: fxMs(0.5), d2_naga_octa: fxMs(1.0), d2_naga_slow: fxMs(0.15), d2_naga_pin: fxMs(0.7), d2_hawk_pierce: fxMs(0.15), d2_hawk_armor: fxMs(0.18), d2_hawk_head: fxMs(0.19), d2_hawk_last: fxMs(0.26), d2_hawk_rapid: fxMs(0.11), d2_hawk_fork: fxMs(0.2), d2_bull_barrage: fxMs(0.38), d2_bull_gatling: fxMs(0.12), d2_bull_napalm: fxMs(0.45), d2_bull_quake: fxMs(0.55), d2_bull_bullshot: fxMs(0.11), d2_bull_shock: fxMs(0.26), d2_cobra_mine: fxMs(0.8), d2_cobra_smoke: fxMs(0.42), d2_cobra_snare: fxMs(0.35), d2_cobra_chain: fxMs(0.95), d2_cobra_venom: fxMs(0.16), d2_cobra_c_fog: fxMs(0.48), d2_tiger_tclaw: fxMs(3 / 16), d2_tiger_tleap: fxMs(4 / 14 + 0.04), d2_tiger_tknee: fxMs(4 / 14 + 0.12), d2_tiger_tmyriad: fxMs(3 / 11 + 0.55), d2_tiger_trend: fxMs(4 / 16 + 0.04), d2_tiger_troar: fxMs(4 / 10 + 0.12), d2_chi_cpalm: fxMs(3 / 14 + 0.22), d2_chi_cwave: fxMs(3 / 12 + 0.05), d2_chi_cbind: fxMs(4 / 12 + 0.05), d2_chi_cgreat: fxMs(5 / 9 + 0.56), d2_chi_cdrain: fxMs(3 / 12 + 0.04), d2_chi_cpress: fxMs(4 / 11 + 0.3), d2_kacha_kslam: fxMs(7 / 12), d2_kacha_ktusk: fxMs(4 / 12 + 0.11), d2_kacha_kstomp: fxMs(4 / 10 + 0.51), d2_kacha_kworld: fxMs(6 / 12 + 0.38), d2_kacha_ksweep: fxMs(5 / 14 + 0.18), d2_kacha_krocks: fxMs(3 / 10 + 0.6), d2_kacha_v3rush: 130, d2_kacha_v3tusk: 140, d2_kacha_v3stomp: 200, d2_kacha_v3crush: 140, d2_kacha_v3sweep: 140, d2_kacha_v3quake: 200, d2_tiger_v3claw: 140, d2_tiger_v3leap: 340, d2_tiger_v3knee: 150, d2_tiger_v3swarm: 140, d2_tiger_v3pounce: 640, d2_tiger_v3roar: 340, d2_chi_v3palm: 140, d2_chi_v3wave: 340, d2_chi_v3bind: 140, d2_chi_v3great: 360, d2_chi_v3heal: 500, d2_chi_v3seal: 200 } as const;

export interface SkillView { id: string; cls: ClassActor | null; body: Phaser.GameObjects.Sprite; inner: Phaser.GameObjects.Container; c: Phaser.GameObjects.Container; dead: boolean }

const H = 112, FX = 72, FY = 88;   // ผืนผ้าใบ: สูง 112 · จุดเท้าตัวละคร (72, 88) · กว้างตามระยะจริง (ดู play) — v3 แก้ระยะจำกัด ไม่ใช้ผืน 192 อีกแล้ว
const GROUND_SPLIT_X = 98;   // เลือกจุดลง: x ในผืนผ้าใบที่แบ่งเอฟเฟกต์ฝั่งตัวละคร (ซ้าย) / ฝั่งปลายทาง (ขวา)   // ผืนผ้าใบ + จุดเท้า (ตรงกับค่าในไฟล์เอฟเฟกต์)
/** ต่ออาชีพ: แผ่นท่า (แถบเฟรมเรียงแนวนอน) · ขนาดเซลล์ · ตำแหน่งตัวบนผืนผ้าใบ · แผนที่ชื่อท่า→เฟรม */
/** ปืนหญิง: ชื่อท่าแบบแถบปืนชาย (ที่เอฟเฟกต์ปืนชุดสาย hawk/bull/cobra เรียก) → เฟรมในแผ่นท่าปืนหญิง · ยิงระดับเอว 4–8 · ประทับบ่า 17–21 · ชูปืน 52–54 */
const GUNF_POSE = { IDLE: 0, G_A: 4, G_A2: 5, G_B: 6, G_C: 7, G_D: 8, SN_L: 17, SN_A: 18, SN_R: 19, SN_E: 21, BR_L: 52, BR_A: 52, BR_A2: 53, BR_E: 54 };
/** ปลายกระบอกของท่าข้างบน (พิกเซลในเซลล์ 68 · วัดจากภาพ: ขวาสุดของปืน / บนสุดตอนชูปืน) — ส่งให้โมดูลแทนตาราง MZP ของปืนชาย */
const GUNF_MZP = { IDLE: [50, 27], G_A: [55, 37], G_A2: [55, 37], G_B: [55, 37], G_C: [55, 38], G_D: [57, 39], SN_L: [56, 34], SN_A: [56, 41], SN_R: [57, 42], SN_E: [56, 37], BR_L: [30, 12], BR_A: [30, 12], BR_A2: [32, 13], BR_E: [52, 29] };
const CLASSES = {
  muay: { cls: "muay", key: "muay_skill_poses", url: "sprites/class/muay/skill-poses.png", cell: 64, sy: 35, idx: MUAY_POSE_IDX as Record<string, number> },
  muayT: { cls: "muay", key: "muayT_skill_poses", url: "sprites/class/muay/tiger-poses.png", cell: 64, sy: 35, idx: {} as Record<string, number> },   // นักมวยสายพยัคฆ์: แผ่นหลายแถว (แถวละท่า · tools/build_tiger_poses.py) โมดูลบอกแถว/เฟรมเอง (fx.poseRC)
  muayC: { cls: "muay", key: "muayC_skill_poses", url: "sprites/class/muay/chi-poses.png", cell: 64, sy: 35, idx: {} as Record<string, number> },   // นักมวยสายลมปราณ: แผ่นหลายแถวแบบเดียวกับพยัคฆ์ (tools/build_tiger_poses.py chi)
  muayK: { cls: "muay", key: "muayK_skill_poses", url: "sprites/class/muay/kacha-poses.png", cell: 64, sy: 35, idx: {} as Record<string, number> },   // นักมวยสายคชสาร: แผ่นหลายแถวแบบเดียวกับพยัคฆ์ (tools/build_tiger_poses.py kacha)
  muayV: { cls: "muay", key: "muayV_skill_poses", url: "sprites/class/muay/v2c-poses.png", cell: 64, sy: 35, idx: {} as Record<string, number> },
  muayK3: { cls: "muay", key: "muayK3_skill_poses", url: "sprites/class/muay/kacha3-poses.png", cell: 64, sy: 35, idx: {} as Record<string, number> },   // มวยคชสาร V3 (tools/build_tiger_poses.py v3)   // นักมวยสายคชสาร: แผ่นหลายแถวแบบเดียวกับพยัคฆ์ (tools/build_tiger_poses.py kacha)
  gun: { cls: "gun", key: "gun_skill_poses", url: "sprites/class/gun/skill-poses.png", cell: 68, sy: 33, idx: GUN_POSE_IDX as Record<string, number> },
  dual: { cls: "twinblade", key: "dual_skill_poses", url: "sprites/class/dual/skill-poses.png", cell: 64, sy: 35, idx: DUAL_POSE_IDX as Record<string, number> },
  hermit2: { cls: "mage", key: "hermit2_skill_poses", url: "sprites/class/hermit/skill-poses-v2.png", cell: 68, sy: 33, idx: HERMIT2_POSE_IDX as Record<string, number> },   // แถบท่า 16 เฟรมของชุด V2
  hermit: { cls: "mage", key: "hermit_skill_poses", url: "sprites/class/hermit/skill-poses.png", cell: 68, sy: 33, idx: HERMIT_POSE_IDX as Record<string, number> },
  shaman: { cls: "shaman", key: "shaman_skill_poses", url: "sprites/class/shaman/skill-poses.png", cell: 64, sy: 35, idx: SHAMAN_POSE_IDX },   // หมอผี: แถบท่า 16 ท่า (shaman_strip.png)
  shamanF: { cls: "shaman_f", key: "shaman_skill_poses", url: "sprites/class/shaman/skill-poses.png", cell: 64, sy: 35, idx: SHAMAN_POSE_IDX, female: true },   // หมอผีหญิง = แผ่นเดียวกับชาย (ผู้ใช้สั่ง 2026-10-28)
  // ตัวละครหญิง: แผ่นท่าจากแพ็กสกิลหญิง (tools/build_female_skill_poses.py) · ฤๅษี V1/V2 ใช้แถบเดียวกัน · ดาบคู่เป็นตารางหลายแถว (dualCell)
  muayF: { cls: "muay_f", key: "muayF_skill_poses", url: "sprites/class/muay_f/skill-poses.png", cell: 64, sy: 35, idx: F_DATA.muay.idx as Record<string, number>, female: true },
  gunF: { cls: "gun_f", key: "gunF_skill_poses", url: "sprites/class/gun_f/skill-poses.png", cell: 68, sy: 33, idx: { ...F_DATA.gun.idx, ...GUNF_POSE } as Record<string, number>, female: true },
  dualF: { cls: "twinblade_f", key: "dualF_skill_poses", url: "sprites/class/dual_f/skill-poses.png", cell: 64, sy: 35, idx: {} as Record<string, number>, female: true },
  hermitF: { cls: "mage_f", key: "hermitF_skill_poses", url: "sprites/class/hermit_f/skill-poses.png", cell: 68, sy: 33, idx: { ...Object.fromEntries(Object.entries(HERMIT_F_ALIAS).map(([k, v]) => [k, (F_DATA.hermit.idx as Record<string, number>)[v] ?? 0])), ...F_DATA.hermit.idx } as Record<string, number>, female: true },   // + ชื่อท่าชายของโมดูลสาย (HERMIT_F_ALIAS)
  // นักมวยหญิง 3 สาย: แพ็กมีแต่แผ่นชาย → ท่าหญิงที่ใกล้เคียง เรียงแถว/เฟรมกระแทกเดียวกับแผ่นชาย (tools/build_tiger_poses.py · build_female)
  muayTF: { cls: "muay_f", key: "muayTF_skill_poses", url: "sprites/class/muay_f/tiger-poses.png", cell: 64, sy: 35, idx: {} as Record<string, number>, female: true },
  muayCF: { cls: "muay_f", key: "muayCF_skill_poses", url: "sprites/class/muay_f/chi-poses.png", cell: 64, sy: 35, idx: {} as Record<string, number>, female: true },
  muayKF: { cls: "muay_f", key: "muayKF_skill_poses", url: "sprites/class/muay_f/kacha-poses.png", cell: 64, sy: 35, idx: {} as Record<string, number>, female: true },
  muayK3F: { cls: "muay_f", key: "muayK3F_skill_poses", url: "sprites/class/muay_f/kacha3-poses.png", cell: 64, sy: 35, idx: {} as Record<string, number>, female: true },
  muayVF: { cls: "muay_f", key: "muayVF_skill_poses", url: "sprites/class/muay_f/v2c-poses.png", cell: 64, sy: 35, idx: {} as Record<string, number>, female: true },   // มวย V2 ชุด C หญิง (fmap ใน tools/build_tiger_poses.py v2c)
} as const;
/** ชุดท่าของตัวหญิงที่ใช้แทนชุดชาย (ฤๅษี V1/V2 ใช้แถบเดียว) */
const F_OF = { shaman: "shamanF", shamanF: "shamanF", muay: "muayF", muayT: "muayTF", muayC: "muayCF", muayK: "muayKF", muayV: "muayVF", muayK3: "muayK3F", gun: "gunF", dual: "dualF", hermit: "hermitF", hermit2: "hermitF", muayF: "muayF", gunF: "gunF", dualF: "dualF", hermitF: "hermitF", muayTF: "muayTF", muayCF: "muayCF", muayKF: "muayKF", muayVF: "muayVF", muayK3F: "muayK3F" } as const;
/** เอฟเฟกต์ชั้น 1 ของมวย/ดาบคู่ที่แพ็กสกิลหญิงไม่มีท่า → ท่าสกิลในแผ่นอาชีพหญิง (anim) */
const F_FALLBACK: Record<string, string> = { rapid: "skill_a1", giant: "skill_a2", moon: "skill_a2", knee: "skill_a3", d_whirl: "skill_a2", d_flurry: "skill_a1", d_shadow: "skill_a3" };
const isFem = (c: string | undefined | null): boolean => !!c && c.endsWith("_f");
const KIND: Record<string, { c: "muay" | "muayT" | "muayC" | "muayK" | "muayK3" | "muayV" | "gun" | "dual" | "hermit" | "hermit2" | "shaman"; make: (seed: number, opts: Record<string, unknown>) => any; dur: number; busy?: number }> = {   // busy = วินาทีจริงที่ตัวละครทำท่า (ที่เหลือเอฟเฟกต์ค้างในโลกต่อเอง · ไม่ใส่ = ทั้งเอฟเฟกต์)
  ...Object.fromEntries(Object.values(SHAMAN_SKILL_FX).map((k) => [`s2_${k}`, { c: "shaman" as const, make: (s: number, o: Record<string, unknown>) => makeShamanVfx(k, s, o), dur: SHAMAN_DUR[k] ?? 3 }])),   // หมอผี
  s3_dark_spirit: { c: "shaman", make: (s, o) => makeArchFx("dark", "spirit2", s, o), dur: archDur("dark", "spirit2") },   // หมอผี วิญญาณหิวกระหาย (shaman_dark_v2_pack)
  s3_dark_curse: { c: "shaman", make: (s, o) => makeArchFx("dark", "curse2", s, o), dur: archDur("dark", "curse2"), busy: 1.2 },   // ร่ายจบ ~1.2 วิ แล้วดวงตาสาปค้างที่เป้าต่อเอง (หมอผีเดิน/ตีต่อได้ · ผู้ใช้สั่งให้ค้างนานขึ้น 2026-10-29)   // หมอผี คำสาปทุกข์ทรมาน (shaman_dark_v2_pack)
  rapid: { c: "muay", make: (s, o) => new MuaySkillVfx("rapid", s, o), dur: DUR.rapid },
  giant: { c: "muay", make: (s, o) => new MuaySkillVfx("giant", s, o), dur: DUR.giant },
  moon: { c: "muay", make: (s, o) => new MuayNewSkillVfx("moon", s, o), dur: 2.7 },   // จันทร์เสี้ยวเพลิง (v4) · เวลาจริงขึ้นกับระยะ ใช้ fx.duration ของ instance
  knee: { c: "muay", make: (s, o) => new MuaySkillVfx("knee", s, o), dur: DUR.knee },
  heal: { c: "hermit", make: (s, o) => new HermitSkillVfx("heal", s, o), dur: HDUR.heal },
  orb: { c: "hermit", make: (s, o) => new HermitSkillVfx("orb", s, o), dur: HDUR.orb },
  smite: { c: "hermit", make: (s, o) => new HermitSkillVfx("smite", s, o), dur: HDUR.smite },
  g_rapid: { c: "gun", make: (s, o) => new GunV1SkillVfx("rapid", s, o), dur: GDUR.rapid },
  g_snipe: { c: "gun", make: (s, o) => new GunV1SkillVfx("pierce", s, o), dur: GDUR.pierce },
  g_barrage: { c: "gun", make: (s, o) => new GunV1SkillVfx("scatter", s, o), dur: GDUR.scatter },
  d_whirl: { c: "dual", make: (s, o) => new DualSkillVfx("whirl", s, o), dur: DDUR.whirl },
  d_flurry: { c: "dual", make: (s, o) => new DualNewSkillVfx("flurry", s, o), dur: 1.5 },   // ฟันรัวพันดาบ (v6): 14 ฮิตรัว + ฟินิชเชอร์ · เวลาจริงใช้ fx.duration
  d_shadow: { c: "dual", make: (s, o) => new DualSkillVfx("shadow", s, o), dur: DDUR.shadow },
  h2_orb: { c: "hermit2", make: (s, o) => new HermitV2ThunderVfx("orb", s, o), dur: H2DUR.orb },
  h2_aura: { c: "hermit2", make: (s, o) => new HermitV2ThunderVfx("aura", s, { ...o, loop: false }), dur: H2DUR.aura },
  h2_root: { c: "hermit2", make: (s, o) => new HermitV2ThunderVfx("root", s, o), dur: H2DUR.root },
  h2_storm: { c: "hermit2", make: (s, o) => new HermitV2ThunderVfx("storm", s, o), dur: H2DUR.storm },
  g2_rain: { c: "gun", make: (s, o) => new GunV2ThunderVfx("rain", s, o), dur: G2DUR.rain },
  g2_lance: { c: "gun", make: (s, o) => new GunV2ThunderVfx("lance", s, o), dur: G2DUR.lance },
  g2_lock: { c: "gun", make: (s, o) => new GunV2ThunderVfx("lock", s, o), dur: G2DUR.lock },
  m2_knee: { c: "muayV", make: (s, o) => new MuayV2CVfx("knee", s, o), dur: M2DUR.knee },
  m2_elbow: { c: "muayV", make: (s, o) => new MuayV2CVfx("elbow", s, o), dur: M2DUR.elbow },
  m2_sun: { c: "muayV", make: (s, o) => new MuayV2CVfx("sun", s, o), dur: M2DUR.sun },
  h2_arch_orb: { c: "hermit2", make: (s, o) => makeArchFx("arch", "orb", s, o), dur: archDur("arch", "orb") },
  h2_arch_wrath: { c: "hermit2", make: (s, o) => makeArchFx("arch", "wrath", s, o), dur: archDur("arch", "wrath") },
  h2_arch_blade: { c: "hermit2", make: (s, o) => makeArchFx("arch", "blade", s, o), dur: archDur("arch", "blade") },
  h2_arch_thunder: { c: "hermit2", make: (s, o) => makeArchFx("arch", "thunder", s, o), dur: archDur("arch", "thunder") },
  h2_arch_seal: { c: "hermit2", make: (s, o) => makeArchFx("arch", "seal", s, o), dur: archDur("arch", "seal") },
  h2_arch_circle: { c: "hermit2", make: (s, o) => makeArchFx("arch", "circle", s, o), dur: archDur("arch", "circle") },
  h2_dark_fog: { c: "hermit2", make: (s, o) => makeArchFx("dark", "fog", s, o), dur: archDur("dark", "fog") },
  h2_dark_curse: { c: "hermit2", make: (s, o) => makeArchFx("dark", "curse", s, o), dur: archDur("dark", "curse") },
  h2_dark_spirit: { c: "hermit2", make: (s, o) => makeArchFx("dark", "spirit", s, o), dur: archDur("dark", "spirit") },
  h2_dark_ritual: { c: "hermit2", make: (s, o) => makeArchFx("dark", "ritual", s, o), dur: archDur("dark", "ritual") },
  h2_dark_devour: { c: "hermit2", make: (s, o) => makeArchFx("dark", "devour", s, o), dur: archDur("dark", "devour") },
  h2_dark_bind: { c: "hermit2", make: (s, o) => makeArchFx("dark", "bind", s, o), dur: archDur("dark", "bind") },
  h2_elem_flame: { c: "hermit2", make: (s, o) => makeArchFx("elem", "flame", s, o), dur: archDur("elem", "flame") },
  h2_elem_tide: { c: "hermit2", make: (s, o) => makeArchFx("elem", "tide", s, o), dur: archDur("elem", "tide") },
  h2_elem_gale: { c: "hermit2", make: (s, o) => makeArchFx("elem", "gale", s, o), dur: archDur("elem", "gale") },
  h2_elem_primal: { c: "hermit2", make: (s, o) => makeArchFx("elem", "primal", s, o), dur: archDur("elem", "primal") },
  h2_elem_chill: { c: "hermit2", make: (s, o) => makeArchFx("elem", "chill", s, o), dur: archDur("elem", "chill") },
  h2_elem_lumin: { c: "hermit2", make: (s, o) => makeArchFx("elem", "lumin", s, o), dur: archDur("elem", "lumin") },
  d2_asura_split: { c: "dual", make: (s, o) => makeArchFx("asura", "split", s, o), dur: archDur("asura", "split") },
  d2_asura_rake: { c: "dual", make: (s, o) => makeArchFx("asura", "rake", s, o), dur: archDur("asura", "rake") },
  d2_asura_possess: { c: "dual", make: (s, o) => makeArchFx("asura", "possess", s, o), dur: archDur("asura", "possess") },
  d2_asura_wash: { c: "dual", make: (s, o) => makeArchFx("asura", "wash", s, o), dur: archDur("asura", "wash") },
  d2_asura_whirl: { c: "dual", make: (s, o) => makeArchFx("asura", "whirl", s, o), dur: archDur("asura", "whirl") },
  d2_asura_ground: { c: "dual", make: (s, o) => makeArchFx("asura", "ground", s, o), dur: archDur("asura", "ground") },
  d2_garuda_spin: { c: "dual", make: (s, o) => makeArchFx("garuda", "spin", s, o), dur: archDur("garuda", "spin") },
  d2_garuda_storm: { c: "dual", make: (s, o) => makeArchFx("garuda", "storm", s, o), dur: archDur("garuda", "storm") },
  d2_garuda_tornado: { c: "dual", make: (s, o) => makeArchFx("garuda", "tornado", s, o), dur: archDur("garuda", "tornado") },
  d2_garuda_gale: { c: "dual", make: (s, o) => makeArchFx("garuda", "gale", s, o), dur: archDur("garuda", "gale") },
  d2_garuda_cut: { c: "dual", make: (s, o) => makeArchFx("garuda", "cut", s, o), dur: archDur("garuda", "cut") },
  d2_garuda_gust: { c: "dual", make: (s, o) => makeArchFx("garuda", "gust", s, o), dur: archDur("garuda", "gust") },
  d2_naga_venom: { c: "dual", make: (s, o) => makeArchFx("naga", "venom", s, o), dur: archDur("naga", "venom") },
  d2_naga_bleed: { c: "dual", make: (s, o) => makeArchFx("naga", "bleed", s, o), dur: archDur("naga", "bleed") },
  d2_naga_shadow: { c: "dual", make: (s, o) => makeArchFx("naga", "shadow", s, o), dur: archDur("naga", "shadow") },
  d2_naga_octa: { c: "dual", make: (s, o) => makeArchFx("naga", "octa", s, o), dur: archDur("naga", "octa") },
  d2_naga_slow: { c: "dual", make: (s, o) => makeArchFx("naga", "slow", s, o), dur: archDur("naga", "slow") },
  d2_naga_pin: { c: "dual", make: (s, o) => makeArchFx("naga", "pin", s, o), dur: archDur("naga", "pin") },
  d2_hawk_pierce: { c: "gun", make: (s, o) => makeArchFx("hawk", "pierce", s, o), dur: archDur("hawk", "pierce") },
  d2_hawk_armor: { c: "gun", make: (s, o) => makeArchFx("hawk", "armor", s, o), dur: archDur("hawk", "armor") },
  d2_hawk_head: { c: "gun", make: (s, o) => makeArchFx("hawk", "head", s, o), dur: archDur("hawk", "head") },
  d2_hawk_last: { c: "gun", make: (s, o) => makeArchFx("hawk", "last", s, o), dur: archDur("hawk", "last") },
  d2_hawk_rapid: { c: "gun", make: (s, o) => makeArchFx("hawk", "rapid", s, o), dur: archDur("hawk", "rapid") },
  d2_hawk_fork: { c: "gun", make: (s, o) => makeArchFx("hawk", "fork", s, o), dur: archDur("hawk", "fork") },
  d2_bull_barrage: { c: "gun", make: (s, o) => makeArchFx("bull", "barrage", s, o), dur: archDur("bull", "barrage") },
  d2_bull_gatling: { c: "gun", make: (s, o) => makeArchFx("bull", "gatling", s, o), dur: archDur("bull", "gatling") },
  d2_bull_napalm: { c: "gun", make: (s, o) => makeArchFx("bull", "napalm", s, o), dur: archDur("bull", "napalm") },
  d2_bull_quake: { c: "gun", make: (s, o) => makeArchFx("bull", "quake", s, o), dur: archDur("bull", "quake") },
  d2_bull_bullshot: { c: "gun", make: (s, o) => makeArchFx("bull", "bullshot", s, o), dur: archDur("bull", "bullshot") },
  d2_bull_shock: { c: "gun", make: (s, o) => makeArchFx("bull", "shock", s, o), dur: archDur("bull", "shock") },
  d2_cobra_mine: { c: "gun", make: (s, o) => makeArchFx("cobra", "mine", s, o), dur: archDur("cobra", "mine") },
  d2_cobra_smoke: { c: "gun", make: (s, o) => makeArchFx("cobra", "smoke", s, o), dur: archDur("cobra", "smoke") },
  d2_cobra_snare: { c: "gun", make: (s, o) => makeArchFx("cobra", "snare", s, o), dur: archDur("cobra", "snare") },
  d2_cobra_chain: { c: "gun", make: (s, o) => makeArchFx("cobra", "chain", s, o), dur: archDur("cobra", "chain") },
  d2_cobra_venom: { c: "gun", make: (s, o) => makeArchFx("cobra", "venom", s, o), dur: archDur("cobra", "venom") },
  d2_cobra_c_fog: { c: "gun", make: (s, o) => makeArchFx("cobra", "c_fog", s, o), dur: archDur("cobra", "c_fog") },
  d2_tiger_tclaw: { c: "muayT", make: (s, o) => makeArchFx("tiger", "tclaw", s, o), dur: archDur("tiger", "tclaw") },
  d2_tiger_tleap: { c: "muayT", make: (s, o) => makeArchFx("tiger", "tleap", s, o), dur: archDur("tiger", "tleap") },
  d2_tiger_tknee: { c: "muayT", make: (s, o) => makeArchFx("tiger", "tknee", s, o), dur: archDur("tiger", "tknee") },
  d2_tiger_tmyriad: { c: "muayT", make: (s, o) => makeArchFx("tiger", "tmyriad", s, o), dur: archDur("tiger", "tmyriad") },
  d2_tiger_trend: { c: "muayT", make: (s, o) => makeArchFx("tiger", "trend", s, o), dur: archDur("tiger", "trend") },
  d2_tiger_troar: { c: "muayT", make: (s, o) => makeArchFx("tiger", "troar", s, o), dur: archDur("tiger", "troar") },
  d2_chi_cpalm: { c: "muayC", make: (s, o) => makeArchFx("chi", "cpalm", s, o), dur: archDur("chi", "cpalm") },
  d2_chi_cwave: { c: "muayC", make: (s, o) => makeArchFx("chi", "cwave", s, o), dur: archDur("chi", "cwave") },
  d2_chi_cbind: { c: "muayC", make: (s, o) => makeArchFx("chi", "cbind", s, o), dur: archDur("chi", "cbind") },
  d2_chi_cgreat: { c: "muayC", make: (s, o) => makeArchFx("chi", "cgreat", s, o), dur: archDur("chi", "cgreat") },
  d2_chi_cdrain: { c: "muayC", make: (s, o) => makeArchFx("chi", "cdrain", s, o), dur: archDur("chi", "cdrain") },
  d2_chi_cpress: { c: "muayC", make: (s, o) => makeArchFx("chi", "cpress", s, o), dur: archDur("chi", "cpress") },
  d2_kacha_kslam: { c: "muayK", make: (s, o) => makeArchFx("kacha", "kslam", s, o), dur: archDur("kacha", "kslam") },
  d2_kacha_ktusk: { c: "muayK", make: (s, o) => makeArchFx("kacha", "ktusk", s, o), dur: archDur("kacha", "ktusk") },
  d2_kacha_kstomp: { c: "muayK", make: (s, o) => makeArchFx("kacha", "kstomp", s, o), dur: archDur("kacha", "kstomp") },
  d2_kacha_kworld: { c: "muayK", make: (s, o) => makeArchFx("kacha", "kworld", s, o), dur: archDur("kacha", "kworld") },
  d2_kacha_ksweep: { c: "muayK", make: (s, o) => makeArchFx("kacha", "ksweep", s, o), dur: archDur("kacha", "ksweep") },
  d2_kacha_krocks: { c: "muayK", make: (s, o) => makeArchFx("kacha", "krocks", s, o), dur: archDur("kacha", "krocks") },
  // มวยคชสาร V3 (ผู้ใช้สั่ง 2026-10-20): โมดูล MuayV3KachaVfx เล่นความเร็ว 1 เท่าตาม HTML (ผู้ใช้: สายอื่นเร็ว 1.3 เท่า ท่านี้เร็วไป) · ท่าตัวละครจากแผ่น kacha3-poses.png
  d2_kacha_v3rush: { c: "muayK3", make: (s, o) => new MuayV3Vfx("rush", s, o, 1), dur: v3Dur("rush") },
  d2_kacha_v3tusk: { c: "muayK3", make: (s, o) => new MuayV3Vfx("tusk", s, o, 1), dur: v3Dur("tusk") },
  d2_kacha_v3stomp: { c: "muayK3", make: (s, o) => new MuayV3Vfx("stomp", s, o, 1), dur: v3Dur("stomp") },
  d2_kacha_v3crush: { c: "muayK3", make: (s, o) => new MuayV3Vfx("crush", s, o, 1), dur: v3Dur("crush") },
  d2_kacha_v3sweep: { c: "muayK3", make: (s, o) => new MuayV3Vfx("sweep", s, o, 1), dur: v3Dur("sweep") },
  // มวยพยัคฆ์ V3 (ผู้ใช้สั่ง 2026-10-20): MuayTigerV3Vfx ความเร็ว 1 เท่าตาม HTML · แผ่นท่าเดียวกับคชสาร V3
  d2_tiger_v3claw: { c: "muayK3", make: (s, o) => new MuayTigerV3("claw", s, o, 1), dur: tigerV3Dur("claw") },
  d2_tiger_v3leap: { c: "muayK3", make: (s, o) => new MuayTigerV3("leap", s, o, 1), dur: tigerV3Dur("leap") },
  d2_tiger_v3knee: { c: "muayK3", make: (s, o) => new MuayTigerV3("knee", s, o, 1), dur: tigerV3Dur("knee") },
  d2_tiger_v3swarm: { c: "muayK3", make: (s, o) => new MuayTigerV3("swarm", s, o, 1), dur: tigerV3Dur("swarm") },
  d2_tiger_v3pounce: { c: "muayK3", make: (s, o) => new MuayTigerV3("pounce", s, o, 1), dur: tigerV3Dur("pounce") },
  d2_tiger_v3roar: { c: "muayK3", make: (s, o) => new MuayTigerV3("roar", s, o, 1), dur: tigerV3Dur("roar") },
  // มวยลมปราณ V3 (ผู้ใช้สั่ง 2026-10-20): MuayChiV3Vfx ความเร็ว 1 เท่าตาม HTML
  d2_chi_v3palm: { c: "muayK3", make: (s, o) => new MuayChiV3("palm", s, o, 1), dur: chiV3Dur("palm") },
  d2_chi_v3wave: { c: "muayK3", make: (s, o) => new MuayChiV3("wave", s, o, 1), dur: chiV3Dur("wave") },
  d2_chi_v3bind: { c: "muayK3", make: (s, o) => new MuayChiV3("bind", s, o, 1), dur: chiV3Dur("bind") },
  d2_chi_v3great: { c: "muayK3", make: (s, o) => new MuayChiV3("great", s, o, 1), dur: chiV3Dur("great") },
  d2_chi_v3heal: { c: "muayK3", make: (s, o) => new MuayChiV3("heal", s, o, 1), dur: chiV3Dur("heal") },
  d2_chi_v3seal: { c: "muayK3", make: (s, o) => new MuayChiV3("seal", s, o, 1), dur: chiV3Dur("seal") },
  d2_kacha_v3quake: { c: "muayK3", make: (s, o) => new MuayV3Vfx("quake", s, o, 1), dur: v3Dur("quake") },
  d2_sky: { c: "dual", make: (s, o) => new DualV2SkillVfx("sky", s, o), dur: D2DUR.sky },
  d2_rush: { c: "dual", make: (s, o) => new DualV2SkillVfx("rush", s, o), dur: D2DUR.rush },
  d2_nova: { c: "dual", make: (s, o) => new DualV2SkillVfx("nova", s, o), dur: D2DUR.nova },
};

interface Run {
  kind: string; c: keyof typeof CLASSES; fx: any; alive: () => boolean; left: boolean;
  /** ชุดพระ (ฤๅษีใส่สกินชุด): สคริปต์ท่าจาก monk_skin_demo_pack (vfx/monkPoses.ts) · null = ท่าฤๅษีเดิม */
  monk?: string | null;
  /** คอสตูมนายจันทร์ (ดาบคู่ใส่ชุด): ท่าจากแผ่นคอสตูมตาม vfx/bangPoses.ts · null = ท่าดาบคู่เดิม */
  bang?: BangPoser | null;
  /** คอสตูมพระนเรศวร (นักปืนใส่ชุด): ท่าจากแผ่นคอสตูมตาม vfx/royalPoses.ts · null = ท่านักปืนเดิม */
  royal?: RoyalPoser | null;
  /** คอสตูมนักมวยโบราณ: สกินแถบท่านิ่ง = BoranPoser · สกินแผ่นท่าหลายแถว (V2/V3) = ตารางแถวต้นแบบ (boranRows) · ทั้งคู่วาดจากแผ่นคอสตูม */
  boran?: BoranPoser | null;
  boranRows?: readonly [number, number][] | null;
  /** โฮสต์เลื่อนการวาดเอฟเฟกต์ลงกี่ px (ขอบบนเพิ่มของโมดูลที่ไม่รู้จัก pad) */
  tp?: number;
  tl?: number;
  /** ระยะพุ่งล่าสุดของตัวละคร (px ผืนผ้าใบ) · จบท่าแจ้ง GameScene (skill-vfx-end) ให้วางตัวจริงที่จุดลง (SKILL_BLINK) */
  lastOff?: number;
  /** สกิลพุ่ง: ตัวจริงย้ายไปจุดลงแล้ว (px โลก) → ตรึงผืนผ้าใบไว้ที่เดิม (−x) · แถวใหม่ไล่ตามระยะพุ่ง (dash = ระยะพุ่งที่ท่าใช้ px ผืนผ้าใบ) */
  land?: { x: number; y: number; dash: number };
  sc: HTMLCanvasElement; sctx: CanvasRenderingContext2D;
  back: Phaser.GameObjects.Image; front: Phaser.GameObjects.Image;
  backTex: Phaser.Textures.CanvasTexture; frontTex: Phaser.Textures.CanvasTexture;
  host: Phaser.GameObjects.Container; cw: number;
  S: number; hh: number; pl?: number; pt?: number; chr?: Phaser.GameObjects.Image; chrTex?: Phaser.Textures.CanvasTexture; dy?: number; hitT?: number;   // ท่าขยาย: ตัวละครแยกชั้นของตัวเอง · เอฟเฟกต์เลื่อนไปแถวเป้าแบบนุ่มนวลทั้งก้อน (ไม่ตัดครึ่ง) ตามเวลา   // ขยายภาพเอฟเฟกต์ S เท่า (ฤๅษีสายจอมเวท/มนตร์ดำ = ใหญ่อลังการ · อื่น ๆ = 1) · hh = ความสูงผืนผ้าใบจริง
  fb?: string;   // ตัวหญิงชั้น 1: ชื่อท่าสกิลในแผ่นอาชีพที่ใช้แทนแถบท่า
  glow?: Phaser.GameObjects.Image; glow2?: Phaser.GameObjects.Image; glowTex?: Phaser.Textures.CanvasTexture;   // ชั้นแสง (ADD): ส่วนที่โมดูลวาดด้วย 'lighter' (ไฟ/แสง/ประกาย) — วาดลงผืนโปร่งใสแล้วจางเป็นสีหม่น จึงแยกมาบวกแสงกับฉากจริงแบบในเดโม
  free?: boolean;   // นักปืน: ผู้ร่ายเดินออกไปแล้ว — ภาพเอฟเฟกต์ค้างอยู่ที่จุดยิงในโลก เล่นต่อจนจบ ตัวละครกลับไปเดินตามปกติ
  mine?: boolean;   // ท่าของผู้เล่นเครื่องนี้ (ไม่นับในเพดานเอฟเฟกต์ของคนอื่น)
  own2?: boolean;   // ท่า V2 ของเราเอง: แสงวาบ/ฟ้ามืด/ขาวดำเต็มจอเฉพาะจอผู้ร่าย (ของเพื่อนไม่ทำให้จอเราวาบ)
  shift?: { x: number; y: number }; back2?: Phaser.GameObjects.Image; front2?: Phaser.GameObjects.Image;
}

let seq = 0;

/** แผ่นท่าสกิลของอาชีพ (แถบเฟรม cell×cell) ตามสีผม/ตา — ทำครั้งเดียวต่อแผ่น+สี เก็บเป็น texture ในฉาก */
function poseSheet(scene: Phaser.Scene, C: { key: string; cell: number; female?: boolean }, variant: string): CanvasImageSource {
  const base = scene.textures.get(C.key).getSourceImage() as CanvasImageSource & { width: number; height: number };
  if (!variant) return base;
  const key = `${C.key}_${variant}`;
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, recolorSheetCanvas(base, C.cell, lookOfVariant(variant, C.female ? "female" : "male"), "cls" in C && C.cls === "twinblade_f"));
  return (scene.textures.get(key)?.getSourceImage() as CanvasImageSource | undefined) ?? base;
}

/** เอฟเฟกต์ท่าสกิลเต็มของผู้เล่นอื่นที่เล่นพร้อมกันได้สูงสุด (ปรับได้ที่นี่ · ผู้ใช้แจ้ง ping/แลคหลังเพิ่มสกิลสาย 2026-10-17) */
export const OTHERS_FX_MAX = 1;
/** บัฟค้าง (ออร่า/ผีค้างตัว) ของผู้เล่นอื่นแสดงพร้อมกันได้กี่ตัว · ของตัวเองแสดงเสมอ
 *  (แต่ละตัววาดบน canvas แล้วอัปโหลดขึ้นจอทุก 1–2 เฟรม · คนเยอะในเมือง = FPS ตก · ผู้เล่นแจ้ง 2026-11-09) */
export const OTHERS_AURA_MAX = 3;
/** วาดเอฟเฟกต์ค้างตัว (ออร่าบัฟ/ผีลอย/ยันต์) ใหม่เฟรมนี้ไหม (ตรวจ FPS ตก 2026-11-25: วาด canvas + อัปโหลด texture ทุกเฟรมทุกตัว)
 *  ของเรา = ทุกเฟรม · คนอื่น: นอกจอ (เผื่อขอบ 120px) = ไม่วาด · ในจอ = เว้นเฟรม (ตำแหน่งยังตามตัวทุกเฟรม) */
const fxTmpM = new Phaser.GameObjects.Components.TransformMatrix(), fxTmpP = new Phaser.GameObjects.Components.TransformMatrix();
export function fxRedraw(scene: Phaser.Scene, own: boolean, body: Phaser.GameObjects.Sprite, salt: number): boolean {
  if (own) return true;
  const m = body.getWorldTransformMatrix(fxTmpM, fxTmpP), wv = scene.cameras.main.worldView;   // ใช้เมทริกซ์ชั่วคราวซ้ำ (ไม่สร้างขยะทุกเฟรม)
  if (m.tx < wv.x - 120 || m.tx > wv.right + 120 || m.ty < wv.y - 120 || m.ty > wv.bottom + 160) return false;
  if (MOBILE || lowFpsOn()) return true;   // heatDraw เว้นเฟรมให้แล้ว: เว้นซ้อนอีกชั้น = จังหวะชนกันจนไม่วาดเลย (ตรวจบัค 2026-11-25)
  return ((scene.game.loop.frame + salt) & 1) === 0;
}
/** id นี้เป็นตัวละครของเราไหม (GameScene.me) */
export const isOwnId = (scene: Phaser.Scene, id: string): boolean => (scene as unknown as { me?: string | null }).me === id;

export function createSkillVfx(scene: Phaser.Scene, getView: (id: string) => SkillView | undefined) {
  const runs = new Map<string, Run>(); 
  const ready: Record<string, boolean> = {};
  let started = false;
  /** โหลดแผ่นท่าครั้งเดียว (ต้องรอฉากบูตแล้ว: createBuffVfx ถูกเรียกก่อน Phaser.Game เริ่ม จึงทำตอน update แรก) */
  function warm() {
    if (started || !scene.textures) return;
    started = true;
    for (const c of Object.values(CLASSES)) {
      if ("female" in c) continue;   // แผ่นหญิงโหลดเมื่อมีผู้เล่นหญิงใช้สกิลจริง (warmFemale)
      if (scene.textures.exists(c.key)) { ready[c.key] = true; continue; }
      scene.load.once(`filecomplete-image-${c.key}`, () => { ready[c.key] = true; });
      scene.load.image(c.key, c.url);
    }
    loadShamanAssets();   // ภาพประกอบเอฟเฟกต์หมอผี: โหลดพร้อมแผ่นท่า → ร่ายครั้งแรกคิดตำแหน่งแบบเดียวกับ server (มีภาพครบ)
    if (!scene.load.isLoading()) scene.load.start();
  }

  let femStarted = false;
  /** โหลดแผ่นท่าสกิลตัวหญิงครั้งเดียว (เรียกเมื่อมีตัวหญิงที่มีอาชีพในฉาก/ใช้สกิล) */
  function warmFemale() {
    if (femStarted || !scene.textures) return;
    femStarted = true;
    for (const c of Object.values(CLASSES)) {
      if (!("female" in c)) continue;
      if (scene.textures.exists(c.key)) { ready[c.key] = true; continue; }
      scene.load.once(`filecomplete-image-${c.key}`, () => { ready[c.key] = true; });
      scene.load.image(c.key, c.url);
    }
    if (!scene.load.isLoading()) scene.load.start();
  }

  // แสงวาบ/ฟ้ามืดเต็มจอ (v3 hostScreenFx): สี่เหลี่ยมเดียวคลุมมุมมองกล้องทั้งหมด (ไม่ใช่กรอบรอบตัวละคร) ค่าจาก fx.screenFx
  let flashRect: Phaser.GameObjects.Rectangle | null = null, dimRect: Phaser.GameObjects.Rectangle | null = null;
  const rgbInt = (s: string) => { const [r, g, b] = s.split(",").map((x) => Number(x) | 0); return (r << 16) | (g << 8) | b; };
  /** แสงวาบ/ฟ้ามืดเต็มจอ: ปิด (ผู้ใช้สั่ง — เอฟเฟกต์ของเพื่อนในแมพก็ทำให้จอเราวาบ แสบตา) · เอฟเฟกต์ที่ตัวละคร/พื้นยังอยู่ครบ · เปิดกลับได้ที่ค่านี้ */
  const SCREEN_FLASH_ENABLED = false;
  const SKILL_SCREEN_FLASH = false;   // ท่า V2: แสงวาบเต็มจอของผู้ร่าย · ปิด (ผู้ใช้สั่ง 2026-10-19 "ตอนใช้สกิลไม่ต้องมีแสงกระพริบหน้าจอ")
  let grayNow = 0;
  const setGray = (g: number) => { if (Math.abs(g - grayNow) < 0.01 && (g > 0) === (grayNow > 0)) return; grayNow = g; try { scene.game.canvas.style.filter = g > 0.01 ? `grayscale(${g.toFixed(2)})` : ""; } catch { /* ไม่มี canvas = ข้าม */ } };
  function screenOverlay() {
    const anyOwn = [...runs.values()].some((r) => r.own2);
    if (!SCREEN_FLASH_ENABLED && !anyOwn) { flashRect?.setVisible(false); dimRect?.setVisible(false); setGray(0); return; }
    if (!flashRect || !flashRect.scene || !dimRect || !dimRect.scene) {   // เปลี่ยนแมพ = ฉากเริ่มใหม่ วัตถุเดิมถูกทำลาย (scene = undefined) → สร้างใหม่ ไม่งั้นเกิด error ทุกเฟรม (เอฟเฟกต์สกิลหายหลังวาป)
      flashRect = scene.add.rectangle(0, 0, 10, 10, 0xffffff, 0).setOrigin(0).setDepth(89000).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      dimRect = scene.add.rectangle(0, 0, 10, 10, 0x080a1c, 0).setOrigin(0).setDepth(88999).setVisible(false);
    }
    let fl = 0, flC = "255,210,140", dm = 0, dmC = "8,10,28";
    let gr = 0;
    for (const r of runs.values()) {
      const sf = r.fx.screenFx; if (!sf) continue;
      if (r.kind.startsWith("d2_") || r.kind.startsWith("m2_") || r.kind.startsWith("g2_") || r.kind.startsWith("h2_") || r.kind.startsWith("s3_")) {   // V2: ค่าจาก fx.screenFx {flash,tint,desat,dim,skyDim} (เฉพาะจอผู้ร่าย)
        if (!r.own2) continue;
        const f2 = SKILL_SCREEN_FLASH ? 0.6 * sf.flash : 0, d2 = Math.max(sf.dim, sf.skyDim);   // แสงวาบเต็มจอปิด (ผู้ใช้สั่ง 2026-10-19)
        if (f2 > fl) { fl = f2; flC = sf.tint; }
        if (d2 > dm) { dm = d2; dmC = "10,6,30"; }
        gr = Math.max(gr, sf.desat);
        continue;
      }
      if (!SCREEN_FLASH_ENABLED) continue;
      const f = sf.flashMax * sf.flash, d = sf.dimMax * sf.dim;
      if (f > fl) { fl = f; flC = sf.flashRGB; }
      if (d > dm) { dm = d; dmC = sf.dimRGB; }
    }
    setGray(gr);
    const wv = scene.cameras.main.worldView;
    for (const [rect, a, c] of [[flashRect, fl, flC], [dimRect, dm, dmC]] as const) {
      if (!rect) continue;
      if (a <= 0.003) { rect.setVisible(false); continue; }
      rect.setPosition(wv.x, wv.y).setSize(wv.width, wv.height).setFillStyle(rgbInt(c), Math.min(1, a)).setVisible(true);
    }
  }

  function stop(id: string) {
    const r = runs.get(id);
    if (!r) return;
    runs.delete(id);
    r.back.destroy(); r.front.destroy(); r.back2?.destroy(); r.front2?.destroy(); r.chr?.destroy(); r.glow?.destroy(); r.glow2?.destroy();
    scene.textures.remove(r.backTex.key); scene.textures.remove(r.frontTex.key); if (r.chrTex) scene.textures.remove(r.chrTex.key); if (r.glowTex) scene.textures.remove(r.glowTex.key);
    const v = r.free ? undefined : getView(id);   // ปล่อยค้างในโลกแล้ว = ไม่แตะตัวละคร (เดินอยู่/อาจใช้สกิลใหม่แล้ว)
    if (v?.body.active) v.body.setVisible(true);
    if (v?.body.active) scene.events.emit("skill-vfx-end", id, (r.left ? -1 : 1) * (r.lastOff ?? 0) * Math.abs(v.body.scaleX));   // ท่าพุ่ง: ภาพตัวละครจบที่ระยะนี้ (px โลก จากจุดเท้า)
    if (!runs.size) { flashRect?.setVisible(false); dimRect?.setVisible(false); setGray(0); }
  }

  /** นักปืนเดินออกระหว่างท่า: ย้ายภาพเอฟเฟกต์ออกจากตัวละครไปค้างที่ตำแหน่งเดิมในโลก (เล่นต่อจนจบ) · ตัวละครกลับมาเดินตามปกติ · ย้ายไปคีย์ใหม่ ไม่ชนกับสกิลถัดไปของคนเดิม */
  function release(id: string, r: Run, v: SkillView) {
    r.chr?.destroy(); r.chr = undefined;
    let top: Phaser.GameObjects.Container | null = v.inner; while (top?.parentContainer) top = top.parentContainer;
    const d0 = top?.depth ?? 0;
    const imgs: [Phaser.GameObjects.Image | undefined, number][] = [[r.back2, -0.03], [r.back, -0.02], [r.front, 0.01], [r.front2, 0.02], [r.glow, 0.03], [r.glow2, 0.04]];
    for (const [im, dd] of imgs) {
      if (!im) continue;
      const m = im.getWorldTransformMatrix();
      im.parentContainer?.remove(im);
      scene.add.existing(im);
      im.setPosition(m.tx, m.ty).setScale(m.a, m.d).setDepth(d0 + dd);
    }
    r.free = true;
    runs.delete(id); runs.set(`${id}#free${++seq}`, r);
    if (v.body.active) v.body.setVisible(true);
  }

  /** ctx ที่แยกการวาดตามโหมดผสม: 'lighter' → ชั้นแสง (add) · อื่น ๆ → ชั้นปกติ (n) · คำสั่งเส้นทาง/แปลงพิกัด/สถานะไปทั้งสองชั้น */
  const ONLY_N = new Set(["createRadialGradient", "createLinearGradient", "createConicGradient", "createPattern", "createImageData", "getImageData", "measureText", "isPointInPath", "isPointInStroke", "getTransform", "getLineDash", "getContextAttributes"]);
  const DRAW = new Set(["fillRect", "strokeRect", "fill", "stroke", "drawImage", "fillText", "strokeText", "putImageData"]);
  function glowSplit(n: CanvasRenderingContext2D, add: CanvasRenderingContext2D): CanvasRenderingContext2D {
    let op = n.globalCompositeOperation as string; const stack: string[] = [];
    add.globalCompositeOperation = "lighter";
    return new Proxy(n, {
      get(_t, k) {
        if (k === "globalCompositeOperation") return op;
        if (k === "save") return () => { stack.push(op); n.save(); add.save(); };
        if (k === "restore") return () => { op = stack.pop() ?? "source-over"; n.restore(); add.restore(); add.globalCompositeOperation = "lighter"; };
        const v = (n as unknown as Record<string | symbol, unknown>)[k];
        if (typeof v !== "function") return v;
        const name = String(k);
        if (DRAW.has(name)) return (...a: unknown[]) => ((op === "lighter" ? add : n) as unknown as Record<string, (...x: unknown[]) => unknown>)[name](...a);
        if (ONLY_N.has(name)) return (...a: unknown[]) => (v as (...x: unknown[]) => unknown).apply(n, a);
        return (...a: unknown[]) => { (add as unknown as Record<string, (...x: unknown[]) => unknown>)[name](...a); return (v as (...x: unknown[]) => unknown).apply(n, a); };
      },
      set(_t, k, val) {
        if (k === "globalCompositeOperation") { op = val; n.globalCompositeOperation = val === "lighter" ? "source-over" : val; add.globalCompositeOperation = "lighter"; return true; }
        (n as unknown as Record<string | symbol, unknown>)[k] = val; (add as unknown as Record<string | symbol, unknown>)[k] = val; return true;
      },
    });
  }
  const GUN_KIND = /^d2_(hawk|bull|cobra)_/;

  // ดาบวิญญาณคู่ (บัฟค้าง): วาดเฉพาะดาบ 2 เล่มลอยข้างตัวทับตัวละครจริง (ไม่ซ่อนตัว ไม่แทนท่าเดิน) · เริ่มเมื่อมีสถานะบัฟ จบเมื่อสถานะหมด (fx.stop → จางใน 0.4 วิ)
  interface Spirit { tx?: number;   // ผียักษ์: ระยะเป้าล่าสุดที่ตั้งให้โมดูล
 fx: any; own?: boolean; sc: HTMLCanvasElement; back: Phaser.GameObjects.Image; front: Phaser.GameObjects.Image; backTex: Phaser.Textures.CanvasTexture; frontTex: Phaser.Textures.CanvasTexture; host: Phaser.GameObjects.Container; S?: number; sw?: number; sh?: number; pl?: number; pt?: number }
  const spirits = new Map<string, Spirit>();
  const later = new Map<string, Phaser.Time.TimerEvent>();   // ผีเฝ้ากาย: รอภาพตอนร่ายจบก่อนเริ่มภาพค้าง
  const SPIRIT_W = FX + 7 * 32 + 16;
  function spiritDrop(id: string) {
    const s = spirits.get(id);
    if (!s) return;
    spirits.delete(id);
    s.back.destroy(); s.front.destroy();
    scene.textures.remove(s.backTex.key); scene.textures.remove(s.frontTex.key);
  }
  /** บัฟค้าง (ดาบวิญญาณคู่ของดาบคู่ / ร่างอสุราแดงของมวย): skillId = สถานะบัฟที่มีอยู่ · null = หมดบัฟ */
  /** slot = ช่องบัฟค้างแยก (ผียักษ์ดูดเลือด "~y" ค้างพร้อมผีเฝ้ากายได้) · key ใน spirits = id + slot */
  function spirit(id0: string, skillId: string | null, now = false, slot = "") {
    const id = id0 + slot;
    const ex = spirits.get(id);
    if (!skillId) { later.get(id)?.remove(false); later.delete(id); if (ex && ex.fx.stopAt === null) ex.fx.stop(); return; }
    if (ex && ex.fx.active && ex.fx.stopAt === null) return;
    const yak = skillId === "shaman_v3_s1", sham = skillId === "shaman_v1_b1" || yak;   // ผีเฝ้ากาย (หมอผี): กะโหลกวน + ลายอาคม ค้างตลอดบัฟ · ผียักษ์ดูดเลือด (ขั้น 3): ผียักษ์ผุดแล้วลอยติดตัว กัดเป้าตามจังหวะ server (SPIRIT_TIMING)
    if (sham && !yak && !now) {   // เพิ่งร่าย: ภาพตอนร่าย (s2_guard) เล่นอยู่ → เริ่มภาพค้างตอนภาพร่ายเริ่มจาง ไม่ซ้อนกะโหลกสองชุด
      if (later.has(id)) return;
      const r = runs.get(id);
      if (r && r.kind === "s2_guard" && r.fx?.running) { later.set(id, scene.time.delayedCall(Math.max(0, ((SHAMAN_DUR.guard ?? 3.4) - r.fx.t) * 1000 - 450), () => { later.delete(id); spirit(id0, skillId, true, slot); })); return; }
    }
    if (ex) spiritDrop(id);
    const own = isOwnId(scene, id0);
    if (!own) { let n = 0; for (const s of spirits.values()) if (!s.own) n++; if (n >= OTHERS_AURA_MAX) return; }   // ออร่าคนอื่นเต็มแล้ว = ไม่วาด (บัฟยังทำงานปกติ)
    const v = getView(id0);
    const fem = isFem(v?.cls?.cls);
    const arch = FX_SKILLS[skillId], want = arch ? (arch.mod === "asura" || arch.mod === "garuda" || arch.mod === "naga" ? "twinblade" : arch.mod === "hawk" || arch.mod === "bull" || arch.mod === "cobra" ? "gun" : arch.mod === "tiger" || arch.mod === "chi" || arch.mod === "kacha" ? "muay" : "mage") : skillId === "muay_v2_b1" ? "muay" : skillId === "gun_v2_b1" ? "gun" : skillId === "hermit_v2_b1" ? "mage" : sham ? "shaman" : "twinblade";
    if (!v || !v.cls || baseClassKey(v.cls.cls) !== (fem ? `${want}_f` : want) || !v.body.active) return;   // ชุดครุฑ = ดาบคู่
    const spl = arch?.pad?.l ?? 0, spt = arch?.pad?.t ?? 0;
    const o = { loop: true, tilePx: 32, reach: 7 * 32, w: SPIRIT_W + spl, h: H + spt, female: fem };
    const S = arch?.scale ?? 1, SW = Math.ceil((SPIRIT_W + spl) * S), SH = Math.ceil((H + spt) * S);
    const fx = sham ? makeShamanLoop(yak ? "blood_yaksha" : "guard", 5 + (seq++ % 7), o) : arch?.kind === "v3armor" || arch?.kind === "v3aura" || arch?.kind === "v3focus" ? (arch.mod === "tiger" ? new MuayTigerV3("aura", 5 + (seq++ % 7), o, 1) : arch.mod === "chi" ? new MuayChiV3("focus", 5 + (seq++ % 7), o, 1) : new MuayV3Vfx("armor", 5 + (seq++ % 7), o, 1)) : arch ? makeArchFx(arch.mod, arch.kind, 5 + (seq++ % 7), o) : skillId === "muay_v2_b1" ? new MuayV2CVfx("buff", 5 + (seq++ % 7), { ...o, firstTick: (SPIRIT_TIMING.muay_v2_b1?.first ?? 800) / 1000, liveTargets: true }) : skillId === "gun_v2_b1" ? new GunV2ThunderVfx("fury", 5 + (seq++ % 7), o) : skillId === "hermit_v2_b1" ? new HermitV2ThunderVfx("aura", 5 + (seq++ % 7), o) : new DualV2SkillVfx("spirit", 5 + (seq++ % 7), o);
    const sc = document.createElement("canvas"); sc.width = sc.height = want === "gun" || want === "mage" ? 68 : 64;   // เซลล์ปืน/ฤๅษี 68 / อื่น ๆ 64 · มวยหญิงตัดกลางจาก 68 เป็น 64 (updateSpirits)   // เซลล์ปืน/ฤๅษี 68 / อื่น ๆ 64
    const backTex = scene.textures.createCanvas(`spf_${id}_${++seq}b`, SW, SH)!, frontTex = scene.textures.createCanvas(`spf_${id}_${seq}f`, SW, SH)!;
    const back = scene.add.image(0, 0, backTex.key), front = scene.add.image(0, 0, frontTex.key);
    v.inner.addAt(back, v.inner.getIndex(v.body));
    v.inner.add(front);
    fx.start();
    if (sham) warmShamanLoop(fx as ShamanLoopFx, yak ? "blood_yaksha" : "guard");
    spirits.set(id, { fx, own, sc, back, front, backTex, frontTex, host: v.inner, S, sw: SW, sh: SH, pl: spl, pt: spt });
  }
  // ยันต์สะกดผี (หมอผี): ยันต์ 4 แผ่นวน + ออร่าแดงทอง บนตัวผีที่เรียกทุกตน ตลอดบัฟของเจ้าของ · ผีเป็นมอน (ไม่มีสไปรต์อาชีพ) วางที่จุดเท้าของผี
  interface Tal { fx: any; back: Phaser.GameObjects.Image; front: Phaser.GameObjects.Image; backTex: Phaser.Textures.CanvasTexture; frontTex: Phaser.Textures.CanvasTexture; host: Phaser.GameObjects.Container; owner: string }
  const tals = new Map<string, Tal>();
  const talOwners = new Set<string>();
  const TAL_X = FX + 34, TAL_W = TAL_X + 40;   // จุดผีในโมดูล = (FX + 34, FY)
  function talDrop(id: string) {
    const t = tals.get(id);
    if (!t) return;
    tals.delete(id);
    t.back.destroy(); t.front.destroy();
    scene.textures.remove(t.backTex.key); scene.textures.remove(t.frontTex.key);
  }
  let hn = 0;   // ลำดับชิ้น (สลับเฟรมวาดบนมือถือ)
  function updateTals(dt: number) {
    const allies = (scene as unknown as { vfxAllies?: (owner: string) => string[] }).vfxAllies;
    if (allies) for (const o of talOwners) for (const sid of allies.call(scene, o)) {
      if (tals.has(sid)) continue;
      const v = getView(sid);
      if (!v || !v.body?.active || v.dead) continue;
      const fx = makeShamanLoop("talisman", 5 + (seq++ % 7), { w: TAL_W, h: H });
      fx.start(); warmShamanLoop(fx, "talisman");
      const backTex = scene.textures.createCanvas(`stal_${sid}_${++seq}b`, TAL_W, H)!, frontTex = scene.textures.createCanvas(`stal_${sid}_${seq}f`, TAL_W, H)!;
      const back = scene.add.image(0, 0, backTex.key).setOrigin(TAL_X / TAL_W, FY / H), front = scene.add.image(0, 0, frontTex.key).setOrigin(TAL_X / TAL_W, FY / H);
      v.inner.addAt(back, v.inner.getIndex(v.body)); v.inner.add(front);
      tals.set(sid, { fx, back, front, backTex, frontTex, host: v.inner, owner: o });
    }
    for (const [sid, t] of [...tals]) {
      const v = getView(sid);
      if (!v || !v.body.active || v.dead) { talDrop(sid); continue; }
      if (!talOwners.has(t.owner) && t.fx.stopAt === null) t.fx.stop();   // หมดบัฟ: จางใน ~0.4 วิ
      t.fx.update(dt);
      if (!t.fx.active) { talDrop(sid); continue; }
      if (t.host !== v.inner) { t.host = v.inner; v.inner.add(t.front); v.inner.addAt(t.back, v.inner.getIndex(v.body)); }
      if (!heatDraw(++hn) || !fxRedraw(scene, isOwnId(scene, t.owner), v.body, hn)) { for (const im of [t.back, t.front]) im.setPosition(v.body.x, 8); continue; }   // มือถือ: วาดใหม่ทุก 2 เฟรม · คนอื่นนอกจอ/เว้นเฟรม (fxRedraw)
      const bc = t.backTex.getContext(), fc = t.frontTex.getContext();
      bc.imageSmoothingEnabled = false; bc.clearRect(0, 0, TAL_W, H); fc.clearRect(0, 0, TAL_W, H);
      t.fx.drawBack(bc); t.fx.draw(fc);
      t.backTex.refresh(); t.frontTex.refresh();
      for (const im of [t.back, t.front]) im.setPosition(v.body.x, 8);   // จุดเท้าผี (ไม่ขยับตามท่ายืนเด้ง)
    }
  }
  function updateSpirits(dt: number) {
    for (const [id, s] of [...spirits]) {
      const v = getView(id.split("~")[0]);   // key ผียักษ์ = id~y
      if (!v || !v.body.active || v.dead) { spiritDrop(id); continue; }
      const sx = s.sc.getContext("2d")!, f = v.body.frame, img = v.body.texture.getSourceImage() as CanvasImageSource;   // ให้เอฟเฟกต์เห็นตัวละครจริง (ขอบเรืองของร่างอสุราแดง) · กลับเป็นหันขวาเสมอ
      const cs = s.sc.width; sx.clearRect(0, 0, cs, cs); sx.save(); if (v.body.flipX) { sx.translate(cs, 0); sx.scale(-1, 1); }
      if (f.cutWidth !== cs) { const o = Math.round((f.cutWidth - cs) / 2); sx.drawImage(img, f.cutX + o, f.cutY + o, cs, cs, 0, 0, cs, cs); }   // มวยหญิง: เซลล์ 68 → ตัดกลาง 64 ให้เท้าอยู่แถว 53 เหมือนชาย
      else sx.drawImage(img, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, cs, cs);
      sx.restore();
      if (id.endsWith("~y")) {   // ผียักษ์ดูดเลือด: พุ่งกัดมอนที่ใกล้สุดในระยะ (ตัวเดียวกับที่ server เลือกเมื่อไม่มีเป้า · ผู้ใช้แจ้ง "ไม่ไปกัดมอน")
        const near = (scene as unknown as { vfxMobsNear?: (x: number, y: number, r: number) => { x: number; y: number }[] }).vfxMobsNear?.(v.c.x, v.c.y, ((SPIRIT_TIMING.shaman_v3_s1?.range ?? 7) + 0.5) * 32) ?? [];
        const sx = Math.abs(v.body.scaleX) || 1, m0 = near[0];
        const tx = m0 ? Math.max(24, Math.round(Math.abs(m0.x - v.c.x) / sx)) : 44;   // หันตามตัวละคร: วัดระยะแนวนอน (ภาพหันตามเป้าเมื่อหมอผีหัน)
        if (s.tx !== tx) { s.tx = tx; s.fx.setTargets([{ x: tx, y: 16 }]); }
      }
      if (s.fx instanceof MuayV2CVfx) {   // กำปั้นอสุราแดง: พุ่งไปต่อยมอนที่ใกล้สุดในระยะบัฟ (ตัวเดียวกับที่ server เลือกเมื่อไม่มีเป้า) แล้วลอยกลับ
        const near = (scene as unknown as { vfxMobsNear?: (x: number, y: number, r: number) => { x: number; y: number }[] }).vfxMobsNear?.(v.c.x, v.c.y, ((SPIRIT_TIMING.muay_v2_b1?.range ?? 2) + 0.5) * 32) ?? [];
        const sg = v.body.flipX ? -1 : 1, sx = Math.abs(v.body.scaleX) || 1;
        s.fx.setTargets(near.slice(0, 1).map((m) => ({ x: Math.round(((m.x - v.c.x) * sg) / sx), dy: Math.round((m.y - v.c.y) / sx) })));
      }
      s.fx.update(dt, s.sc);
      if (!s.fx.active) { spiritDrop(id); continue; }
      if (s.host !== v.inner) { s.host = v.inner; v.inner.add(s.front); v.inner.addAt(s.back, v.inner.getIndex(v.body)); }
      const SS = s.S ?? 1, SW = s.sw ?? SPIRIT_W, SH = s.sh ?? H;
      if (heatDraw(++hn) && fxRedraw(scene, !!s.own, v.body, hn)) {   // มือถือ: วาดใหม่ทุก 2 เฟรม (ตำแหน่งตามตัวทุกเฟรม) · คนอื่นนอกจอ/เว้นเฟรม (fxRedraw)
      const bc = s.backTex.getContext(), fc = s.frontTex.getContext();
      bc.imageSmoothingEnabled = false; bc.clearRect(0, 0, SW, SH); fc.clearRect(0, 0, SW, SH);
      bc.save(); bc.translate(0, 0); if (SS > 1) bc.scale(SS, SS); s.fx.drawBack(bc, s.sc); bc.restore();
      fc.save(); fc.translate(0, 0); if (SS > 1) fc.scale(SS, SS); s.fx.draw(fc, s.sc); fc.restore();
      s.backTex.refresh(); s.frontTex.refresh();
      }
      const left = v.body.flipX;
      for (const im of [s.back, s.front]) im.setPosition(v.body.x, v.body.y).setOrigin(((FX + (s.pl ?? 0)) * SS) / SW, ((FY + (s.pt ?? 0)) * SS) / SH).setScale(Math.abs(v.body.scaleX) * (left ? -1 : 1), v.body.scaleY);
    }
  }

  return {
    isSkill: isSkillVfx,
    /** เอฟเฟกต์เต็มของผู้เล่นอื่นเล่นครบเพดานแล้ว (ผู้เรียกข้ามเอฟเฟกต์ของคนอื่นที่เกิน ไม่เล่นแบบเบาแทน) */
    othersFull(): boolean { let n = 0; for (const r of runs.values()) if (!r.mine) n++; return n >= OTHERS_FX_MAX; },
    /** เริ่มท่าของ id (dx = เป้า.x − ตัวเรา.x · ตัดสินฝั่งซ้าย/ขวา) · คืน ms ถึงจังหวะกระแทก หรือ null = เล่นไม่ได้ (ใช้ท่าเดิม) */
    spirit,
    warmFemale,
    play(id: string, skillId: string, dx: number, tw?: { x: number; y: number }, ground?: boolean, extra?: { tg?: { x: number; y: number; el?: string }[]; own?: boolean; land?: { x: number; y: number } }): number | null {
      if (!isSkillVfx(skillId)) return null;
      // เพดานเอฟเฟกต์เต็มของผู้เล่นอื่นที่เล่นพร้อมกัน (แต่ละอันวาดผืนผ้าใบใหญ่ 2 ชั้น + อัปโหลดขึ้นการ์ดจอทุกเฟรม)
      // วัดจริง 2026-10-17: นักมวย 10 คนรอบตัวร่ายรัว = 9 fps · เกินเพดาน → null = ผู้เรียกใช้เอฟเฟกต์โค้ดแบบเบา (pathFx) · ของเราเองเต็มเสมอ
      if (!extra?.own) { let n = 0; for (const r of runs.values()) if (!r.mine) n++; if (n >= OTHERS_FX_MAX) return null; }
      const kind = SKILL_VFX[skillId as keyof typeof SKILL_VFX], K = KIND[kind];
      const v = getView(id);
      if (isFem(v?.cls?.cls) && !(K.c in F_OF)) return null;   // อาชีพหญิงที่ยังไม่มีแผ่นท่า → ใช้เอฟเฟกต์โค้ดสำรอง (pathFx.ts)
      const fem = isFem(v?.cls?.cls), ck = fem ? F_OF[K.c as keyof typeof F_OF] : K.c, C = CLASSES[ck];
      if (fem) warmFemale();
      const fb = fem ? F_FALLBACK[kind] : undefined;   // มวย/ดาบคู่ชั้น 1: แพ็กสกิลหญิงไม่มีแถบท่า → วาดท่าจากแผ่นอาชีพหญิงโดยตรง (ท่าสกิลของชีตหญิง) ตามเวลาของเอฟเฟกต์
      if (!ready[C.key]) return null;
      if (!v || !v.cls || baseClassKey(v.cls.cls) !== C.cls || v.dead || !v.body.active) return null;   // ชุดครุฑ = ดาบคู่ (ท่าสกิลวาดจากแผ่นท่าสกิลดาบคู่เดิม)
      stop(id);
      const left = dx < -1 ? true : dx > 1 ? false : v.body.flipX;
      // v3: ส่งตำแหน่งเป้าจริง (targetX = ระยะแนวนอนหน้าตัวละคร) + ระยะที่เอฟเฟกต์วิ่งได้ไกลสุด (reach = ถึงขอบจอด้านที่หัน) + ให้โฮสต์วาดแสงวาบ/ฟ้ามืดเต็มจอเอง
      const dir0 = left ? -1 : 1, wv = scene.cameras.main.worldView;
      const tdist = tw ? Math.abs(tw.x - v.c.x) : 0;
      const edge = dir0 > 0 ? wv.right - v.c.x : v.c.x - wv.x;
      // คลื่นจันทร์เสี้ยววิ่งทะลุเป้าไป "สุดระยะ" และเวลาท่ายาวตามระยะนั้น → จำกัดแค่เลยเป้าไม่มาก (ไม่ใช่สุดจอ ไม่งั้นท่ายาว 5 วิ)
      const v2 = kind.startsWith("d2_") || kind.startsWith("m2_") || kind.startsWith("g2_") || kind.startsWith("h2_") || kind.startsWith("s2_") || kind.startsWith("s3_");   // s2_ = หมอผี (เป้าจริงจาก server · ระยะ 7 ช่อง y 16 ตรงกับ shared/shamanFx.ts)
      const k3 = /^d2_(kacha|tiger|chi)_v3/.test(kind);   // คชสาร V3: ช้างวิญญาณ/เสาแสงเกินผืน 112 ทั้งบนและหลังตัว
      const tp = kind === "m2_sun" || kind === "m2_elbow" ? 40 : k3 ? 88 : 0, tl = k3 ? 64 : 0, pb = k3 ? 56 : 0;   // V3: ขอบล่างเพิ่ม pb (วงพื้นรัศมีใหญ่เลยเท้าลงมา)   // มวย V2 ชุด C: ขอบบนเพิ่ม 40 (ดวงอาทิตย์/แสงสูงเกินผืน 112 → ขอบตัดเป็นเส้นตรง) · โฮสต์เลื่อนการวาดลงเอง
      const FXD = FX_SKILLS[skillId] ?? SHAMAN_DARK_FX[skillId], S = FXD?.scale ?? 1, pl = (FXD?.pad?.l ?? 0) + tl, pt = (FXD?.pad?.t ?? 0) + tp;   // SHAMAN_DARK_FX = หมอผีที่ใช้เอฟเฟกต์มนตร์ดำ   // pl/pt = ขอบเพิ่มซ้าย/บนของผืนผ้าใบ (โมดูลดาบคู่อสุราใช้จุดเท้า (112,116))
        // ขยายเอฟเฟกต์ทั้งก้อนรอบจุดเท้า · ระยะ/ตำแหน่งเป้าที่ส่งให้โมดูลหารด้วย S (โมดูลคิดเป็น 1 หน่วย = 1 พิกเซลก่อนขยาย)
      const reach = S > 1 ? fxReachModule(S) : v2 ? 7 * 32 : kind === "moon" ? Math.round(tdist + 160) : Math.round(Math.max(120, tdist + 80, Math.min(900, edge + 40)));
      const opts: Record<string, unknown> = { reach, hostScreenFx: true, female: fem, ...(ck === "gunF" && GUN_KIND.test(kind) ? { mzp: GUNF_MZP } : {}) };
      if (v2) {   // เป้าจริงในระยะ: x = พิกเซลข้างหน้า(+)/หลัง(−) ตัวละคร · y = ความสูงกลางตัวศัตรู · ตัวแรก = เป้าที่ server เลือก (ลำดับตรงกับ cast.tg)
        const list: { x: number; y: number; el?: string }[] = extra?.tg?.length ? extra.tg : tw ? [tw] : [];
        Object.assign(opts, { tilePx: 32, w: FX + pl + reach + (S > 1 ? 60 : 16), h: H + pt, primaryFirst: true, ...(list.some((t) => t.el) ? { elems: list.map((t) => t.el) } : {}), targets: list.map((t) => ({ x: Math.round(((t.x - v.c.x) * dir0) / S), y: 16 })) });
      }
      if (!v2 && tw && kind !== "heal" && kind !== "d_whirl") opts.targetX = Math.max(24, Math.round(tdist));
      const land = extra?.land ? { ...extra.land, dash: Math.max(0, Math.round((extra.land.x * dir0) / Math.max(0.01, Math.abs(v.body.scaleX)))) } : undefined;
      if (land && land.dash > 0) opts.dashTo = land.dash;
      else if (/^d2_(kacha|tiger|chi)_v3/.test(kind)) opts.dashTo = 0;   // คชสาร V3: ไม่มีจุดลงจาก server (ประชิดอยู่แล้ว/สกิลวงรอบตัว) = ทำท่าที่เดิม ไม่พุ่งแล้วดีดกลับ   // ท่าพุ่งไปเท่าระยะจุดลงจริงพอดี (ตัวจริงย้ายแล้ว จบท่าไม่กระตุก)
      const ghostRows = ck === "muayV" || ck === "muayVF" ? V2C_ROWS : ck === "muayK3" || ck === "muayK3F" ? V3_ROWS : null;
      const boranOn = v.cls.cls === BORAN_KEY;
      if (ghostRows && boranOn) {   // คอสตูมนักมวยโบราณ: ภาพตามหลังจากแผ่นคอสตูม (แถว/เฟรมต้นแบบ → คอสตูม)
        const tex = scene.textures.get(`clssheet_${v.cls.cls}`), rows = BORAN_SHEET_ROWS[ck] ?? [];
        opts.ghost = ((ctx, row, f, x, y, a) => { if (tex?.key === "__MISSING") return; const e = rows.find((q) => q[0] === row); if (!e) return; const [cr, cc] = boranCell(row, e[1], f); ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.drawImage(tex.getSourceImage() as CanvasImageSource, cc * 64, cr * 64, 64, 64, Math.round(x - 32), Math.round(y - (FY - C.sy)) - 1, 64, 64); ctx.restore(); }) as V2CGhost;
      } else if (ghostRows) {   // มวย V2 ชุด C: ภาพตามหลังตอนพุ่ง = ท่าจากแผ่นท่าของตัวละครเอง (สีผม/ตาตาม variant)
        const sheet = poseSheet(scene, C, v.cls.variant ?? "");
        opts.ghost = ((ctx, row, f, x, y, a) => { const r = ghostRows.indexOf(row); if (r < 0) return; ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.drawImage(sheet, f * C.cell, r * C.cell, C.cell, C.cell, Math.round(x - C.cell / 2), Math.round(y - (FY - C.sy)), C.cell, C.cell); ctx.restore(); }) as V2CGhost;
      }
      const fx = K.make(5 + (seq++ % 7), opts);
      const monk = v.cls.cls === "mage_monk" ? monkScript(kind) : null;
      const bang = v.cls.cls === BANG_KEY && K.c === "dual" ? new BangPoser(kind) : null;
      const royal = v.cls.cls === ROYAL_KEY && K.c === "gun" ? new RoyalPoser(kind) : null;   // คอสตูมพระนเรศวร: อนิเมชันจากแผ่นคอสตูมแทนแถบท่านิ่งนักปืน
      const boran = boranOn && K.c === "muay" ? new BoranPoser(kind) : null, boranRows = boranOn ? BORAN_SHEET_ROWS[K.c] ?? null : null;   // คอสตูมนักมวยโบราณ   // คอสตูมนายจันทร์: อนิเมชันจากแผ่นคอสตูมแทนแถบท่านิ่งดาบคู่   // ชุดพระ: ท่าจากแผ่นชุดพระตามไทม์ไลน์ของแพ็ก + จุดปล่อยเอฟเฟกต์ตามมือในเฟรมนั้น
      if (monk) fx.handM = () => { const [row, f] = monkFrame(monk, fx.t); return monkHand(row, f); };
      else if (kind.startsWith("s3_")) fx.handM = () => { const m = SHAMAN_HP[fx.poseKey()] ?? SHAMAN_HP.IDLE; return [m[0] + 2, m[1] + 2]; };   // หมอผี + เอฟเฟกต์มนตร์ดำ: มือจากตารางหมอผี (ช่อง 64 · SY 35) แปลงเป็นพิกัดโมดูลฤๅษี (ช่อง 68 · SY 33)
      const CW = S > 1 ? Math.ceil((FX + pl + reach + 60) * S) : FX + pl + reach + (v2 ? 16 : 8) + (k3 ? 48 : 0), HH = Math.ceil((H + pt + pb) * S);
      const alive = v.cls.beginCustom(Math.round((K.busy ?? (typeof fx.duration === "number" ? fx.duration : K.dur)) * 1000) + 120);   // busy: ท่าร่ายสั้นกว่าเอฟเฟกต์ → หมดท่าแล้ว release() ให้เอฟเฟกต์ค้างในโลก   // เวลาจริงของ instance (v4: ขึ้นกับระยะเป้า)
      const sc = document.createElement("canvas"); sc.width = sc.height = C.cell;
      const sctx = sc.getContext("2d", { willReadFrequently: true })!; sctx.imageSmoothingEnabled = false;
      const backTex = scene.textures.createCanvas(`sfx_${id}_${++seq}b`, CW, HH)!, frontTex = scene.textures.createCanvas(`sfx_${id}_${seq}f`, CW, HH)!;
      const back = scene.add.image(0, 0, backTex.key), front = scene.add.image(0, 0, frontTex.key);
      v.inner.addAt(back, v.inner.getIndex(v.body));
      v.inner.add(front);
      const glowTex = GUN_KIND.test(kind) ? scene.textures.createCanvas(`sfx_${id}_${seq}g`, CW, HH)! : undefined;   // นักปืน: ชั้นแสงบวกสี (ไม่ให้ไฟ/แสงจาง)
      const glow = glowTex ? scene.add.image(0, 0, glowTex.key).setBlendMode(Phaser.BlendModes.ADD) : undefined;
      if (glow) v.inner.add(glow);
      v.body.setVisible(false);
      fx.start();
      // เลือกจุดลง (มณฑลแสง): เอฟเฟกต์ฝั่งปลายทาง (ขวาของ GROUND_SPLIT_X) ยกขึ้น/ลงตามแถวของจุดที่เลือก (แนวนอน targetX จัดการให้แล้ว) ส่วนตัวละคร/ออร่า/วงล้อหลังตัวอยู่ที่เดิม
      let shift: { x: number; y: number } | undefined, back2: Phaser.GameObjects.Image | undefined, front2: Phaser.GameObjects.Image | undefined, glow2: Phaser.GameObjects.Image | undefined;
      // V2 ที่ตัวผู้ร่ายอยู่กับที่: ภาพเอฟเฟกต์ฝั่งเป้า (ขวาของ GROUND_SPLIT_X) ยกขึ้น/ลงตามแถวของเป้าหลักจริง — เอฟเฟกต์วาดเป็นแถวเดียวระดับพื้นตัวผู้ร่าย ถ้าไม่เลื่อน พายุ/ลำแสงจะไปวางที่พื้นแถวเราไม่ตรงตัวศัตรูที่อยู่คนละแถว
      const rowLock = !!tw && !ground && S <= 1 && (kind.startsWith("h2_") || kind.startsWith("s3_") || kind.startsWith("g2_") || kind === "d2_sky");
      if ((ground || rowLock) && tw) {
        shift = { x: 0, y: (tw.y - v.c.y) - v.body.y };
        back2 = scene.add.image(0, 0, backTex.key); front2 = scene.add.image(0, 0, frontTex.key);
        v.inner.addAt(back2, v.inner.getIndex(back));
        v.inner.add(front2);
        if (glowTex) { glow2 = scene.add.image(0, 0, glowTex.key).setBlendMode(Phaser.BlendModes.ADD); v.inner.add(glow2); }
        for (const im of [back, front, glow]) im?.setCrop(0, 0, GROUND_SPLIT_X * S, HH);
        for (const im of [back2, front2, glow2]) im?.setCrop(GROUND_SPLIT_X * S, 0, CW - GROUND_SPLIT_X * S, HH);
      }
      let chr: Phaser.GameObjects.Image | undefined, chrTex: Phaser.Textures.CanvasTexture | undefined;
      // มวย V2 ชุด C ศอก/หมัดสุริยัน: เดิมแบ่งผืนที่ GROUND_SPLIT_X (เป้าเฉียงใกล้ = หมัด/ระเบิดขาดเป็น 2 ท่อนคนละแถว · ผู้ใช้แจ้ง 2026-10-20)
      //   → ตัวละครเป็นภาพแยก แล้วเลื่อนเอฟเฟกต์ทั้งก้อนไปแถวเป้าก่อนจังหวะโดน (แบบเดียวกับท่าขยาย S > 1)
      const sep = S > 1 || kind === "m2_sun" || kind === "m2_elbow" || k3;
      if (sep) {   // ท่าขยาย: วาดตัวละครเป็นภาพแยก (ขนาดจริง) ไม่ให้ติดไปกับเอฟเฟกต์ที่ขยาย/เลื่อน
        chrTex = scene.textures.createCanvas(`sfc_${id}_${seq}c`, C.cell, C.cell)!;
        chr = scene.add.image(0, 0, chrTex.key).setOrigin(0.5, 0);
        v.inner.addAt(chr, v.inner.getIndex(front));
      }
      runs.set(id, { monk, bang, royal, boran, boranRows, tp, tl, land, mine: !!extra?.own, own2: v2 && !!extra?.own, cw: CW, S, hh: HH, pl, pt, chr, chrTex, dy: sep && tw && !(k3 && land && land.dash > 0) ? tw.y - v.c.y : 0, hitT: (IMPACT_MS[kind as keyof typeof IMPACT_MS] ?? 0) / 1000 * (kind.startsWith("m2_") || /^d2_(kacha|tiger|chi)_v3/.test(kind) ? 1 : FX_SPEED), shift, back2, front2, kind, fb, c: ck, fx, alive, left, sc, sctx, back, front, backTex, frontTex, host: v.inner, glow, glow2, glowTex });
      return IMPACT_MS[kind as keyof typeof IMPACT_MS];
    },
    /** ท่าหมัดรัวชิ่ง: ได้ hit ใหม่จาก src ไปหาเป้า (dx = เป้า.x − ตัวเรา.x) → หันหน้าไปทางเป้านั้น */
    face(id: string, dx: number) { const r = runs.get(id); if (r && r.kind === "rapid" && Math.abs(dx) > 1) r.left = dx < 0; },
    update(dtMs: number) {
      warm();
      const dt = Math.min(0.05, dtMs / 1000);
      if (spirits.size) updateSpirits(dt);
      if (tals.size || talOwners.size) updateTals(dt);
      if (!runs.size) return;
      for (const [id, r] of [...runs]) {
        if (r.free) {   // ค้างในโลกแล้ว (ผู้ร่ายเดินไปแล้ว): เล่นเอฟเฟกต์ต่อที่เดิม ไม่วาดตัวละคร ไม่ตามตัว
          r.fx.update(dt, r.sc); r.fx.hs = 0;
          if (!r.fx.active) { stop(id); continue; }
          const bc = r.backTex.getContext(), fc = r.frontTex.getContext();
          bc.clearRect(0, 0, r.cw, r.hh); fc.clearRect(0, 0, r.cw, r.hh);
          bc.save(); bc.translate(r.tl ?? 0, r.tp ?? 0); if (r.S > 1) bc.scale(r.S, r.S); r.fx.drawBack(bc, r.sc); bc.restore();
          if (r.glowTex) { const gc = r.glowTex.getContext(); gc.clearRect(0, 0, r.cw, r.hh); const sp = glowSplit(fc, gc); sp.save(); if (r.S > 1) sp.scale(r.S, r.S); r.fx.draw(sp, r.sc); sp.restore(); r.glowTex.refresh(); }
          else { fc.save(); fc.translate(r.tl ?? 0, r.tp ?? 0); if (r.S > 1) fc.scale(r.S, r.S); r.fx.draw(fc, r.sc); fc.restore(); }
          r.backTex.refresh(); r.frontTex.refresh();
          continue;
        }
        const v = getView(id);
        if (!v || !v.body.active || v.dead) { stop(id); continue; }
        if (!r.alive()) {   // ท่าถูกขัด (เดิน): นักปืนยิงออกไปแล้ว → ปล่อยภาพค้างในโลกเล่นต่อ · อาชีพอื่นจบท่าเหมือนเดิม
          if (r.fx.active) { release(id, r, v); continue; }   // ทุกอาชีพ (เดิมเฉพาะนักปืน): เดินออกกลางท่า → เอฟเฟกต์เล่นต่อที่จุดเดิม ตัวละครเดินปกติ (ผู้ใช้สั่ง 2026-10-17)
          stop(id); continue;
        }
        // ท่าตัวละครตามไทม์ไลน์ (ก่อน update เพื่อให้เฟรมแรกเป็นท่าเริ่ม) แล้วให้เอฟเฟกต์อ่านพิกเซลตัว
        const C = CLASSES[r.c], poses = poseSheet(scene, C, v.cls?.variant ?? "");   // ผู้เล่นเลือกสีผม/ตา: ใช้แผ่นท่าสกิลที่เปลี่ยนสีแล้ว
        let col = 0, prow = 0, pdy = 0, fbPose = false;
        let wm: WskinMaskSrc | null = null;   // มาสก์อาวุธของท่าที่วาด (สกินอาวุธ: เอฟเฟกต์ติดอาวุธแม้ตอนใช้สกิล)
        if (r.fb) fbPose = true;
        else if (r.fx.poseRC) { const rc = r.fx.poseRC() as { row: number; col: number }; col = rc.col; prow = rc.row; }   // แผ่นท่าหลายแถว (นักมวยพยัคฆ์/ลมปราณ/คชสาร): โมดูลบอกแถว/เฟรมตามเวลา
        else if (r.c === "dualF") { const dc = hasDualPose(r.fx.skill) ? dualCell(r.fx.skill, r.fx.t) : dualKeyCell(r.fx.poseKey?.(), r.fx.t); col = dc.col; prow = dc.row; pdy = dc.dy; }   // สายดาบคู่ (อสุรา/ครุฑ/นาคา): แปลงท่าชาย → ท่าหญิง   // ดาบคู่หญิง: ท่า = แถว/เฟรมของตาราง
        else col = C.idx[r.fx.poseKey() ?? Object.keys(C.idx)[0]] ?? 0;   // เข่า: ใช้ท่าการ์ด A ตลอด (เอฟเฟกต์เลื่อนตัวเอง)
        r.sctx.clearRect(0, 0, C.cell, C.cell);
        if (r.monk && v.cls) {   // ชุดพระ: เฟรมจากแผ่นชุดพระ (64 px) วางกลางช่อง 68 แบบแพ็ก · ไม่มีอาวุธ = ไม่มีมาสก์สกินอาวุธ
          const cfg = v.cls.cfg, [row, f] = monkFrame(r.monk, r.fx.t), tex = scene.textures.get(`clssheet_${v.cls.cls}`), o = Math.round((C.cell - cfg.cell) / 2);
          if (tex?.key !== "__MISSING") r.sctx.drawImage(tex.getSourceImage() as CanvasImageSource, f * cfg.cell, (MONK_SHEET_ROW[row] ?? 13) * cfg.cell, cfg.cell, cfg.cell, o, o, cfg.cell, cfg.cell);
        } else if (r.bang && v.cls) {   // คอสตูมนายจันทร์: เฟรมจากแผ่นคอสตูม (ช่อง 64 = ช่องท่าดาบคู่) · แถว -1 = ล่องหน
          const cfg = v.cls.cfg, [row, f, fl] = r.bang.frame(r.fx.poseKey?.(), r.fx.t, dt), tex = scene.textures.get(`clssheet_${v.cls.cls}`), o = Math.round((C.cell - cfg.cell) / 2);
          if (row >= 0 && tex?.key !== "__MISSING") {
            r.sctx.save(); if (fl) { r.sctx.translate(C.cell, 0); r.sctx.scale(-1, 1); }
            r.sctx.drawImage(tex.getSourceImage() as CanvasImageSource, f * cfg.cell, row * cfg.cell, cfg.cell, cfg.cell, o, o, cfg.cell, cfg.cell);
            r.sctx.restore();
            if (!fl && o === 0) wm = { url: wmaskUrl(cfg.sheet), sx: f * cfg.cell, sy: row * cfg.cell, size: C.cell };   // สกินอาวุธติดดาบคอสตูม (มาสก์ sheet-wmask.png · tools/make_weapon_masks.py costumes)
          }
        } else if (r.royal && v.cls) {   // คอสตูมพระนเรศวร: เฟรมจากแผ่นคอสตูม (ช่อง 68 = ช่องท่านักปืน)
          const cfg = v.cls.cfg, [row, f] = r.royal.frame(r.fx.poseKey?.(), r.fx.skill, dt), tex = scene.textures.get(`clssheet_${v.cls.cls}`), o = Math.round((C.cell - cfg.cell) / 2);
          if (tex?.key !== "__MISSING") {
            r.sctx.drawImage(tex.getSourceImage() as CanvasImageSource, f * cfg.cell, row * cfg.cell, cfg.cell, cfg.cell, o, o, cfg.cell, cfg.cell);
            if (o === 0) wm = { url: wmaskUrl(cfg.sheet), sx: f * cfg.cell, sy: row * cfg.cell, size: C.cell };   // สกินอาวุธติดปืนคอสตูม
          }
        } else if ((r.boran || r.boranRows) && v.cls) {   // คอสตูมนักมวยโบราณ: เฟรมจากแผ่นคอสตูม (ช่อง 64 · เท้าต่ำกว่านักมวย 1 px = วาดขึ้น 1 px)
          const cfg = v.cls.cfg, tex = scene.textures.get(`clssheet_${v.cls.cls}`);
          let row: number, f: number;
          if (r.boranRows && r.fx.poseRC) { const rc = r.fx.poseRC() as { row: number; col: number }, e = r.boranRows[rc.row] ?? [22, 7]; [row, f] = boranCell(e[0], e[1], rc.col); }
          else [row, f] = r.boran ? r.boran.frame(r.fx.poseKey?.(), r.fx.skill, dt) : [32, 0];
          if (tex?.key !== "__MISSING") {
            r.sctx.drawImage(tex.getSourceImage() as CanvasImageSource, f * cfg.cell, row * cfg.cell, cfg.cell, cfg.cell, 0, -1, cfg.cell, cfg.cell);
            wm = { url: wmaskUrl(cfg.sheet), sx: f * cfg.cell, sy: row * cfg.cell + 1, size: C.cell };   // สกินอาวุธติดมือพันเชือก (ตัดมาสก์ต่ำลง 1 px = ขยับขึ้นตามภาพที่วาดขึ้น 1 px)
          }
        } else if (fbPose && v.cls) {   // ท่าสกิลจากแผ่นอาชีพหญิง (ทิศ east · เฟรมละ skillFrameMs) หมดท่า = ยืน
          const cfg = v.cls.cfg, sk = cfg.anims[r.fb!]?.east, id = cfg.anims.idle?.east, ms = 75;
          const inAnim = !!sk && r.fx.t * 1000 < sk.frames * ms, leaf = inAnim ? sk : id;
          const fi = inAnim ? Math.min(sk.frames - 1, Math.floor(r.fx.t * 1000 / ms)) : 0;
          const tex = scene.textures.get(`clssheet_${v.cls.cls}${v.cls.variant ? `_${v.cls.variant}` : ""}`);
          if (leaf && tex?.key !== "__MISSING") { const o = Math.round((cfg.cell - C.cell) / 2); r.sctx.drawImage(tex.getSourceImage() as CanvasImageSource, fi * cfg.cell + o, leaf.row * cfg.cell + o, C.cell, C.cell, 0, 0, C.cell, C.cell); wm = { url: wmaskUrl(cfg.sheet), sx: fi * cfg.cell + o, sy: leaf.row * cfg.cell + o, size: C.cell }; }
        } else { r.sctx.drawImage(poses, col * C.cell, prow * C.cell, C.cell, C.cell, 0, 0, C.cell, C.cell); wm = { url: wmaskUrl(C.url), sx: col * C.cell, sy: prow * C.cell, size: C.cell }; }
        const wskin = (globalThis as { __wskinCharHook?: WskinCharHook }).__wskinCharHook;
        r.fx.update(dt, r.sc);
        if (r.fx.active) r.lastOff = r.fx.offset?.x ?? 0;
        r.fx.hs = 0;   // ไม่ใช้ hit-stop ของเอฟเฟกต์: มันหน่วงเวลาของเอฟเฟกต์ทำให้ภาพช้ากว่าดาเมจจาก server สะสมไปเรื่อย ๆ (ตัวเลขดาเมจต้องตรงเฟรมกระแทก)
        if (!r.fx.active) { stop(id); continue; }
        if (r.host !== v.inner) { r.host = v.inner; v.inner.add(r.front); if (r.glow) v.inner.add(r.glow); v.inner.addAt(r.back, v.inner.getIndex(v.body)); }
        v.body.setVisible(false);
        { const rr = r as { nd?: number }; rr.nd = (rr.nd ?? 0) + 1; if (rr.nd > 2 && !lowDraw(rr.nd)) continue; }   // โหมดเฟรมต่ำ: วาดผืนท่าสกิลใหม่ + อัปโหลดเว้นเฟรม (ภาพค้างตำแหน่งเดิมใน container ที่ตามตัวอยู่แล้ว) · 2 เฟรมแรกวาดเสมอ
        const bc = r.backTex.getContext(), fc = r.frontTex.getContext();
        bc.imageSmoothingEnabled = false;
        bc.clearRect(0, 0, r.cw, r.hh); fc.clearRect(0, 0, r.cw, r.hh);
        bc.save(); bc.translate(r.tl ?? 0, r.tp ?? 0); if (r.S > 1) bc.scale(r.S, r.S);   // ขยายเฉพาะเอฟเฟกต์ (ตัวละครวาดหลัง restore ขนาดจริง)
        r.fx.drawBack(bc, r.sc);
        bc.restore();
        const lp = r.land ? (r.land.dash > 0 ? Math.max(0, Math.min(1, Math.abs(r.fx.offset?.x ?? 0) / r.land.dash)) : 1) : 1;
        const lx = r.land?.x ?? 0, ly = (r.land?.y ?? 0) * (1 - lp);   // สกิลพุ่ง: ผืนผ้าใบอยู่ที่เดิมในโลก · แถวเลื่อนตามระยะพุ่ง
        if (r.chr && r.chrTex) {   // ท่าขยาย: ตัวละครอยู่ภาพแยก ขนาดจริง ไม่เลื่อนตามเอฟเฟกต์
          const cc = r.chrTex.getContext(); cc.imageSmoothingEnabled = false; cc.clearRect(0, 0, C.cell, C.cell); cc.globalAlpha = r.fx.spriteAlpha ?? 1; cc.drawImage(r.sc, 0, 0); if (wm) wskin?.(id, cc, r.sc, 0, 0, wm, dt); cc.globalAlpha = 1; r.chrTex.refresh();
          const sgn = r.left ? -1 : 1, bs = Math.abs(v.body.scaleX);
          r.chr.setPosition(v.body.x - lx + sgn * r.fx.offset.x * bs, v.body.y - ly + (C.sy - FY + r.fx.offset.y + pdy) * v.body.scaleY).setScale(bs * sgn, v.body.scaleY);
        } else {
          bc.save();
          bc.globalAlpha = r.fx.spriteAlpha ?? 1;   // ดาบคู่: เงาหายตัว (ตัวโปร่งใส)
          const chx = (FX + (r.pl ?? 0)) * r.S - C.cell / 2 + r.fx.offset.x, chy = (FY + (r.pt ?? 0)) * r.S - (FY - C.sy) + r.fx.offset.y + pdy;
          bc.drawImage(r.sc, chx, chy);   // เท้าอยู่ (FX·S, FY·S) บนผืนผ้าใบที่ขยาย
          if (wm) wskin?.(id, bc, r.sc, chx, chy, wm, dt);
          bc.globalAlpha = 1;
          bc.restore();
        }
        if (r.glowTex) {   // นักปืน: ส่วน 'lighter' ไปชั้นแสง (ADD) ที่เหลือชั้นหน้าปกติ
          const gc = r.glowTex.getContext(); gc.clearRect(0, 0, r.cw, r.hh);
          const sp = glowSplit(fc, gc); sp.save(); if (r.S > 1) sp.scale(r.S, r.S); r.fx.draw(sp, r.sc); sp.restore(); r.glowTex.refresh();
        } else { fc.save(); fc.translate(r.tl ?? 0, r.tp ?? 0); if (r.S > 1) fc.scale(r.S, r.S); r.fx.draw(fc, r.sc); fc.restore(); }
        r.backTex.refresh(); r.frontTex.refresh();
        if (r.back2 && r.front2 && r.shift) for (const im of [r.back2, r.front2, r.glow2]) im?.setPosition(v.body.x - lx + r.shift.x, v.body.y - ly + r.shift.y).setOrigin(((FX + (r.pl ?? 0)) * r.S) / r.cw, ((FY + (r.pt ?? 0)) * r.S) / r.hh).setScale(Math.abs(v.body.scaleX) * (r.left ? -1 : 1), v.body.scaleY);
        const ramp = r.dy && r.hitT ? Math.max(0, Math.min(1, (r.fx.t - r.hitT * 0.45) / (r.hitT * 0.55))) : 0, rdy = (r.dy ?? 0) * ramp * ramp * (3 - 2 * ramp);   // เลื่อนทั้งก้อนไปแถวเป้านุ่ม ๆ ก่อนถึงจังหวะโดน
        for (const im of [r.back, r.front, r.glow]) im?.setPosition(v.body.x - lx, v.body.y - ly + rdy).setOrigin(((FX + (r.pl ?? 0)) * r.S) / r.cw, ((FY + (r.pt ?? 0)) * r.S) / r.hh).setScale(Math.abs(v.body.scaleX) * (r.left ? -1 : 1), v.body.scaleY);
      }
      screenOverlay();
    },
    /**
     * ฝนกระสุน (พายุกระสุน): กระสุน shots นัดตกลงพื้นรอบจุด (x,y) พิกเซลโลก รัศมี radiusPx · นัดแรกถึงพื้นที่ flightMs แล้วเว้น gapMs ทีละนัด (ตรงกับเวลาที่ server ตีมอน)
     * วาดด้วยโค้ดล้วน (เส้นกระสุน + วงกระแทกที่พื้น) · ภาพเท่านั้น ไม่ตัดสินอะไร
     */
    rain(x: number, y: number, shots: number, flightMs: number, gapMs: number, radiusPx: number) {
      for (let i = 0; i < shots; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radiusPx;
        const lx = x + Math.cos(a) * r, ly = y + Math.sin(a) * r * 0.6;
        const g = scene.add.graphics().setDepth(ly + 40);
        const t0 = i * gapMs;
        const drop = { k: 0 };
        scene.time.delayedCall(t0, () => {
          scene.tweens.add({
            targets: drop, k: 1, duration: flightMs, ease: "Quad.easeIn",
            onUpdate: () => { const hy = ly - 150 * (1 - drop.k); g.clear(); g.lineStyle(3, 0xff8a1e, 0.55); g.lineBetween(lx, hy - 26, lx, hy); g.lineStyle(1, 0xfff3b0, 1); g.lineBetween(lx, hy - 18, lx, hy); g.fillStyle(0xffffff, 1); g.fillRect(lx - 1, hy - 3, 3, 5); },
            onComplete: () => {
              g.clear();
              const ring = { k: 0 };
              scene.tweens.add({
                targets: ring, k: 1, duration: 260, ease: "Cubic.easeOut",
                onUpdate: () => { g.clear(); g.lineStyle(3, 0xff7a10, 1 - ring.k); g.strokeEllipse(lx, ly, 10 + ring.k * 42, (10 + ring.k * 42) * 0.55); g.fillStyle(0xffd45a, 0.9 * (1 - ring.k)); g.fillCircle(lx, ly, 5 * (1 - ring.k)); },
                onComplete: () => g.destroy(),
              });
            },
          });
        });
      }
    },
    drop(id: string) { stop(id); spiritDrop(id); spiritDrop(id + "~y"); talDrop(id); talOwners.delete(id); later.get(id)?.remove(false); later.delete(id); },
    clear() { for (const id of [...runs.keys()]) stop(id); for (const id of [...spirits.keys()]) spiritDrop(id); for (const id of [...tals.keys()]) talDrop(id); talOwners.clear(); for (const t of later.values()) t.remove(false); later.clear(); },
    /** ยันต์สะกดผี: เจ้าของ owner มีบัฟอยู่ไหม (ผีของเจ้าของทุกตนแสดงยันต์) */
    summonTalisman(owner: string, on: boolean) { if (on) talOwners.add(owner); else talOwners.delete(owner); },
    get activeIds(): string[] { return [...runs.keys()]; },
  };
}
export type SkillVfx = ReturnType<typeof createSkillVfx>;
