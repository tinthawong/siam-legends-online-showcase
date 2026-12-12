// บอทฟาร์มของ "ผู้ชำนาญ MMORPG" (ขั้น B1: ฝั่ง client อย่างเดียว) — ตาราง เลเวล → โซนฟาร์ม · ค่าจำกัด · ข้อความ · การประเมินความเสี่ยงจากข้อมูลมอนจริง
// ไม่มี DOM/network: มีเทสต์ tools/test_veteran_bot.ts · ค่าคงที่ทุกตัวที่นี่แก้ได้ (ผู้ใช้ตรวจตารางแล้วปรับ) · ตัวควบคุมอยู่ veteranBotCore.ts
import { MOBS, derive, expToNext, type MobDef } from "../../../shared/game";
import { MISS_LEVEL_GAP, MOB_ASPD_MS, MOB_RESPAWN_MS } from "../../../shared/constants";

/** ถึงเลเวลนี้แล้วบอทหยุดเอง (ผู้ใช้สั่ง: ฟาร์มถึง Lv.10) */
export const TARGET_LEVEL = 10;

/** ค่าจำกัด/จังหวะ (ms ถ้าไม่ระบุ) */
export const LIMITS = {
  MAX_RUN_MS: 60 * 60_000,       // เวลาสูงสุดต่อรอบ 60 นาที
  MAP_GRACE_MS: 30_000,          // ไม่อยู่ในแมพเป้าหมายนานเกินนี้ = หยุด
  TRAVEL_MAX_MS: 90_000,         // เดินไปโซนนานเกินนี้ = หยุด (ติด/เดินไม่ถึง)
  CMD_GAP_MS: 900,               // ส่งคำสั่งเดินซ้ำห่างกันอย่างน้อย
  AUTO_ACK_MS: 2500,             // ส่ง auto on แล้วรอยืนยันจาก server ก่อนส่งซ้ำ/ตัดสินว่าถูกปิด
  AUTO_RETRY: 2,                 // ส่ง auto on ซ้ำได้กี่ครั้งก่อนหยุด
  NO_PROGRESS_MS: 90_000,        // ฟาร์มอยู่แต่ EXP ไม่ขยับนานเกินนี้ → เดินกลับกลางโซน
  NO_PROGRESS_MAX: 3,            // เดินกลับกลางโซนแล้วยังไม่ขยับกี่ครั้งจึงหยุด
  ZONE_NEAR: 1,                  // อยู่ห่างขอบโซนไม่เกินกี่ช่องถือว่า "ถึงโซน"
  TICK_MS: 500,                  // จังหวะตัดสินใจของบอท
  POTION_PCT: 50,                // ตั้งกินยาอัตโนมัติเมื่อเลือดต่ำกว่านี้ % (ใช้ข้อความ bot เดิม เฉพาะตอนผู้เล่นปิดไว้เอง)
  POTION_LOW: 5,                 // ยาในกระเป๋าน้อยกว่านี้ = ซื้อเพิ่ม (ข้อความ buy เดิม)
  POTION_BUY: 10,                // ซื้อครั้งละกี่ขวด
  POTION_BUY_GAP_MS: 4000,       // ซื้อซ้ำห่างกันอย่างน้อย
} as const;
export const POTION_ITEM = "potion_red";   // ยาแดง (แม่ค้ายาขาย · เดิม "herb_potion" ไม่มีในเกม ซื้อไม่ได้เลย · ตรวจบั๊ก 2026-11-15)

export interface FarmStep {
  fromLevel: number; map: string; mob: string;
  /** จุดยืนฟาร์ม (ช่อง) ในโซนของมอน — ไม่ใส่ = กลางโซน · เลือกจากการวิเคราะห์ tools/analyze_veteran_bot_spots.ts: ห่างโซนมอนอันตรายเกินรัศมี auto 12 ช่อง */
  spot?: { x: number; y: number };
}
/**
 * ตาราง เลเวล → โซนฟาร์ม (ผู้ใช้ตรวจ/แก้ได้) · เลือกด้วยข้อมูลมอนจริง: ไม่เอาบอส · ไม่เสี่ยงเกิน RISK_CAP ต่อการฆ่า 1 ตัว (ค่าพลังเริ่มต้น 5 ทุกค่า ไม่ใส่อุปกรณ์) · เอา EXP ต่อวินาทีสูงสุด
 * เทสต์ (tools/test_veteran_bot.ts) คำนวณจาก monsters.json/สูตรจริงแล้วเทียบกับตารางนี้ ถ้าข้อมูลมอนเปลี่ยนเทสต์จะเตือน
 * ปูนา (Lv.1) ไม่ถูกเลือก: EXP 4 ต่อตัว ต้องฆ่า ~30 ตัวกว่าจะขึ้น Lv.3 (กบบัวให้ 91) ขณะเสียเลือดต่อตัวพอ ๆ กัน
 */
export const FARM_TABLE: readonly FarmStep[] = [
  { fromLevel: 1, map: "ban-pak-ao", mob: "lotus_frog" },   // กบบัว Lv.3 — Lv.1–2
  // ตั๊กแตนเดียว Lv.5 — Lv.3–9 · ไม่ยืนกลางโซน (37,6): ห่างโซนปลาตีน Lv.8 แค่ 12 ช่อง = ขอบรัศมี auto ของ server · ยืน (34,5) แทน ห่าง 14 ช่อง
  { fromLevel: 3, map: "ban-pak-ao", mob: "grasshopper", spot: { x: 34, y: 5 } },
];
export const RISK_CAP = 0.38;   // เสียเลือดเฉลี่ยต่อการฆ่า 1 ตัวไม่เกิน 38% ของเลือดสูงสุด (เดิม 55% — หลัง monster-tuning ตั๊กแตนเสี่ยง 0.50 ที่ Lv.1 / 0.40 ที่ Lv.2) (มียากินอัตโนมัติช่วยต่อ)

/** ขั้นฟาร์มของเลเวลนี้ (ตัวสุดท้ายที่ fromLevel ≤ level) */
export function stepIndexFor(level: number, table: readonly FarmStep[] = FARM_TABLE): number {
  let idx = 0;
  for (let i = 0; i < table.length; i++) if (level >= table[i].fromLevel) idx = i;
  return idx;
}

export interface Risk { hits: number; killSec: number; dmgTaken: number; riskFrac: number; expPerSec: number }
/** ประเมินการฆ่ามอน 1 ตัวด้วยสูตรจริง (ผู้เล่นค่าพลังเริ่มต้น 5 ไม่ใส่อุปกรณ์ · มอนตีทุก MOB_ASPD_MS ไม่พลาด · เวลา = ตี + เกิดใหม่/เดินประมาณ 3 วิ) */
export function killRisk(level: number, mob: MobDef): Risk {
  const d = derive(level, { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 });
  const noMiss = (mob.level ?? 0) - level < MISS_LEVEL_GAP;
  const hitPct = noMiss ? 100 : Math.min(95, Math.max(5, 80 + d.hit - (mob.flee ?? 0)));
  const perHit = Math.max(1, Math.round(d.atk * (1 - (mob.defPct ?? 0) / 100) - (mob.defBonus ?? 0)));
  const hits = Math.ceil(mob.maxHp / perHit) / (hitPct / 100);
  const killSec = (hits * d.aspdMs) / 1000;
  const dmgTaken = Math.max(1, Math.round((mob.atk ?? 1) - d.defBonus)) * Math.max(1, Math.floor((killSec * 1000) / MOB_ASPD_MS));
  return { hits, killSec, dmgTaken, riskFrac: dmgTaken / d.maxHp, expPerSec: (mob.exp ?? 0) / (killSec + MOB_RESPAWN_MS / 1000 + 0.7) };
}

/** มอนที่เหมาะที่สุดในรายการ ณ เลเวลนี้ (ไม่เอาบอส · เสี่ยงไม่เกิน cap · EXP/วินาทีสูงสุด) — ไว้เทียบกับตาราง */
export function bestMob(level: number, mobIds: readonly string[], cap = RISK_CAP): string | null {
  let best: string | null = null, bestRate = -1;
  for (const id of mobIds) {
    const m = MOBS[id];
    if (!m || m.boss) continue;
    const r = killRisk(level, m);
    if (r.riskFrac <= cap && r.expPerSec > bestRate) { best = id; bestRate = r.expPerSec; }
  }
  return best;
}

/** EXP รวมที่ต้องเก็บจากเลเวล from ถึง to (ใช้ประมาณเวลา/ตรวจแผน) */
export const expBetween = (from: number, to: number): number => { let s = 0; for (let l = from; l < to; l++) s += expToNext(l); return s; };

// ---------- ข้อความ ----------
export const REASON = {
  user: "บอทหยุด: คุณสั่งเอง (เดิน/ตี/กดปุ่ม)",
  dead: "บอทหยุด: ตัวละครสลบ",
  done: `ถึง Lv.${TARGET_LEVEL} แล้ว บอทหยุดฟาร์ม · เล่นต่อได้เลย`,
  menu: "บอทหยุด: เปิดเมนู",
  offMap: "บอทหยุด: ไม่ได้อยู่ในแมพเป้าหมายนานเกินไป",
  noExit: "บอทหยุด: ไม่มีทางออกตรงไปแมพเป้าหมาย",
  noZone: "บอทหยุด: ไม่พบโซนมอนเป้าหมายในแมพนี้",
  travel: "บอทหยุด: เดินไปโซนฟาร์มไม่ถึง",
  walk: "บอทหยุด: เดินไปโซนฟาร์มไม่ได้",
  timeout: "บอทหยุด: ครบเวลาสูงสุด 60 นาที",
  autoOff: "บอทหยุด: auto ถูกปิด (คุณสั่งเอง หรือตัวละครสลบ)",
  autoFail: "บอทหยุด: เปิด auto ไม่สำเร็จ",
  noProgress: "บอทหยุด: ไม่พบมอนให้ตี (EXP ไม่ขยับ)",
  conn: "บอทหยุด: หลุดการเชื่อมต่อ/เปลี่ยนแมพ",
  manual: "บอทหยุด: คุณกดหยุด",
  flagOff: "บอทหยุด: ปิดการใช้งานบอท",
} as const;
export const WARN_TEXT = "อย่าล็อกจอ/สลับแท็บ ไม่งั้นบอทหยุด";
export const TAP_TEXT = "แตะเพื่อหยุด";

export type Phase = "idle" | "travel" | "farm" | "done" | "stopped";
export interface BotView { phase: Phase; level: number; mobName: string; message: string }
/** ข้อความหลักในแถบบอท */
export function barText(v: BotView): string {
  if (v.phase === "travel") return `กำลังพาไปฟาร์ม · ${v.mobName}`;
  if (v.phase === "farm") return `กำลังฟาร์ม ${v.mobName} · Lv.${v.level}→${TARGET_LEVEL}`;
  return v.message;
}
