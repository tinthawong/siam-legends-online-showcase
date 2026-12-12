// ชนิดข้อมูลกลางของเอฟเฟกต์สกิลบอส — ตัวบอสจริง (GameScene) กับตัวบอสจำลอง (preview) ทำตาม BossActor เหมือนกัน
import type Phaser from "phaser";
import type { ServerMsg } from "../../../shared/protocol";

export type BossSkillStartMsg = Extract<ServerMsg, { t: "boss_skill_start" }>;
export type BossSkillHitMsg = Extract<ServerMsg, { t: "boss_skill_hit" }>;
export type BossSkillCancelMsg = Extract<ServerMsg, { t: "boss_skill_cancel" }>;
export type BossCutMsg = Extract<ServerMsg, { t: "boss_cut" }>;
export type BossElementMsg = Extract<ServerMsg, { t: "boss_element" }>;
export type BossFormMsg = Extract<ServerMsg, { t: "boss_form" }>;
export type BossShieldMsg = Extract<ServerMsg, { t: "boss_shield" }>;

/** ตัวบอสบนจอ: เอฟเฟกต์อ่านตำแหน่ง/ขนาด และสั่งเฟรมท่าตีผ่านตัวนี้เท่านั้น */
export interface BossActor {
  /** กึ่งกลางช่องของบอส (พิกัดโลก px) — เท้าอยู่ต่ำกว่านี้ ~10 px */
  readonly x: number;
  readonly y: number;
  /** ความสูงภาพบอสที่เห็น (px โลก) ใช้หาอกกับหัว */
  readonly height: number;
  readonly sprite: Phaser.GameObjects.Sprite;
  /** สเกลปกติของภาพ (ร่างใหญ่ขึ้น) — เอฟเฟกต์ยืดหดคูณจากค่านี้ */
  readonly baseScale: number;
  /** จำนวนเฟรมท่าตีของร่างตอนนี้ (0 = ไม่มี → ใช้ภาพนิ่งยืดหดแทน) */
  attackFrames(): number;
  /** เฟรมที่ฟาดโดน (นับจาก 0) */
  impactFrame(): number;
  setAttackFrame(i: number): void;
  /** จบท่าตี → กลับท่ายืน/เดิน */
  endAttack(): void;
  /** เล่นท่าโดนตี (ตัดชาร์จสำเร็จ) */
  hit(): void;
  /** เลือกท่าใน sheet ที่ใช้เป็น "ท่าตี" ของสกิลถัดไป (บอสเสือ: slam/tail/roar/skill) · ไม่มี = ท่าตีปกติ · จบท่า (endAttack) = กลับค่าปกติ */
  setAttackAnim?(anim: string | null): void;
}

/** สิ่งที่ฝั่งเกม (หรือ preview) ต้องให้โมดูลเอฟเฟกต์ */
export interface BossFxCtx {
  actor(bossId: string): BossActor | null;
  isMe(id: string): boolean;
  /** ตัวเลขลอย (พิกัดโลก) */
  floatText(x: number, y: number, text: string, color: string, ms: number): void;
  /** ผู้เล่นโดนสกิลจริง (server ตัดสิน): อัปเดตเลือด + ตัวเลขดาเมจ + ท่าโดนตี */
  hurt(msg: BossSkillHitMsg): void;
  /** บอสเปลี่ยนร่าง: สลับสไปรต์ + แถบ HP (เรียกหลังแฟลชจอ) */
  setForm(msg: BossFormMsg): void;
  /** ผู้เล่นอยู่ตรงไหน (พิกัดโลก) ใช้วางตัวเลข */
  playerPos(id: string): { x: number; y: number } | null;
  /** RTT โดยประมาณ (ms) ถ้ามี — บวกครึ่งหนึ่งเข้าเวลา server (ไม่มี = 0) */
  rttMs?(): number;
}
