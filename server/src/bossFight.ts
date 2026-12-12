// ตัวควบคุมการต่อสู้ของบอสถ้ำกระจกมายา (1 ตัวต่อบอส 1 ตัว) — server ตัดสินทั้งหมด (shared/bossSkills.ts)
// หน้าที่: ตัวจัดตารางสกิลตามร่าง (คูลดาวน์/ไม่ร่ายซ้อน/เว้นช่วง) · ล็อกเป้า+จุดสุ่มด้วย seed แล้ว broadcast boss_skill_start
//         ตัดสินโดนที่เวลาที่แผนกำหนดด้วยตำแหน่งผู้เล่นฝั่ง server · เกจตัดชาร์จระเบิดแกนรุ้ง · เปลี่ยนธาตุ · เปลี่ยนร่าง (เลือดเต็มของร่างใหม่)
// ขับด้วยลูป tick ของห้อง (MapRoom.tick) ด้วยเวลา server — ไม่มี setTimeout ยาว: ห้องที่ hibernate/ถูกสร้างใหม่ = เริ่มสถานะสู้ใหม่ได้ปลอดภัย
import { TILE } from "../../shared/constants";
import { BOSS_CFG, BOSS_SKILL, type BossAct, type BossConfig, type ChalawanData, bossFormSkills, inBossShape, isChalawanCfg, isPuroiCfg, mulberry32, nextElement, phaseAtOf, planBossCast, puroiTierOf, rageSpeedOf, type BossCastPlan, type BossElement, type PuroiTier } from "../../shared/bossSkills";
import type { ServerMsg } from "../../shared/protocol";

/** ผู้เล่นที่ "โดนสกิลได้" ตอนนี้ (host กรองคนตาย/กำลังวาป/ช่วงป้องกันหลังฟื้นออกแล้ว) · px = พิกัดโลก · cls = อาชีพ · skillAt = ใช้สกิลล่าสุดเมื่อไร (ชาละวันเล็งฮีลเลอร์/คนใช้สกิล) */
export interface BossTarget { id: string; px: number; py: number; hp: number; maxHp: number; cls?: string | null; skillAt?: number }
export interface BossBody { id: string; x: number; y: number; hp: number; maxHp: number }
export interface BossHost {
  broadcast(msg: ServerMsg): void;
  /** ผู้เล่นที่ยังโดนได้ */
  targets(): BossTarget[];
  /** ทำดาเมจผู้เล่น (host หัก HP / สลบ / ส่ง stats) — คืนเลือดหลังโดน */
  hurt(id: string, dmg: number, cause: string, now: number): number;
  setBossHp(hp: number, maxHp: number): void;
  /** ตัวคูณเลือดร่างถัดไป (ดันเจี้ยนโซโล่ = DUNGEON_SOLO_HP_MUL) · ไม่ส่ง = 1 */
  hpMul?(): number;
  /** บอสโลก: ผู้เล่นที่บอสเล็ง (ดาเมจสูงสุด) · ช่องเดินได้ไหม (วางวงปลอดภัย/จุดสุ่ม) */
  aggro?(): string | null;
  walk?(x: number, y: number): boolean;
  /** บอสได้เลือดคืนเท่านี้ (โล่ดูด/ฮีล · expiry = ฮีลตอนโล่ครบเวลา) · บอสโลกส่งต่อให้ตัวรวมเลือดกลาง */
  restored?(amount: number, expiry?: boolean): void;
  // ---- ปู่ร้อยพระ (cfg.mode "puroi") ----
  /** ใส่ผลพิเศษให้ผู้เล่น (bleed/burn/slow30/slow40/silence/stun1/healcut) */
  status?(id: string, fx: string, now: number): void;
  /** ผลักผู้เล่นออกจาก (fx,fy) กี่ช่อง · คืน true = ชนกำแพงก่อนครบ */
  knock?(id: string, fx: number, fy: number, tiles: number, now: number): boolean;
  /** ย้ายบอสไปพิกัดโลก (px) ใช้เวลา ms (กระโดดทุบ) */
  moveBoss?(x: number, y: number, ms: number, now: number): void;
  /** เรียกลูกน้องที่จุด px: ghost = ผีพราย (อยู่ lifeMs) · amulet = พระคุ้มกาย (เลือด hp) · คืน id มอน */
  spawnMinions?(kind: "ghost" | "amulet" | "croc", pts: { x: number; y: number }[], o: { hp?: number; lifeMs?: number }, now: number): string[];
  /** ลูกน้องในรายการที่ยังมีชีวิต */
  minionsAlive?(ids: string[]): number;
  killMinions?(ids: string[]): void;
  /** ระดับง่ายตายที่เลือด deathPct%: ให้ห้องฆ่าบอสจริง (เครดิต/แจกรางวัลตามปกติ) */
  killBoss?(now: number): void;
  // ---- พญาชาละวัน (cfg.mode "chalawan") ----
  /** เดินไล่แบบมอน: ตั้งเส้นทางบนกริดของบอส (หดขอบ 1 ช่อง) ไปหาช่อง (tx,ty) ช่องละ msPerTile · คืน false = ไปไม่ได้/ถึงแล้ว */
  walkTo?(tx: number, ty: number, msPerTile: number, now: number): boolean;
  /** หยุดเดิน (ก่อนร่ายท่า) */
  stopBoss?(now: number): void;
  /** ช่อง (px) ที่ตัวบอสยืนได้ (ลานหดขอบ 1 ช่อง) */
  bossWalk?(x: number, y: number): boolean;
  /** ดึงผู้เล่นเข้าหาจุด (x,y) ไม่เกิน tiles ช่อง (ม้วนมรณะ) */
  pull?(id: string, x: number, y: number, tiles: number, now: number): void;
  /** พญามกรบัว วังน้ำวน: ขยับผู้เล่น 1 ช่องเข้าหาจุด (x,y) ถ้าช่องนั้นเดินได้ (ไม่ข้ามกำแพง · ไม่ยกเลิกทางที่กำลังเดิน) */
  drag?(id: string, x: number, y: number, now: number): void;
}

/** สถานะเฉพาะปู่ร้อยพระ */
interface PuroiSt {
  tier: PuroiTier; phase: number; laughed: boolean; rage: boolean; invulnUntil: number; lastHp: number;
  amulets: string[]; reduce: number; ghosts: string[];
  zones: { x: number; y: number; r: number; until: number; next: number; tick: number; pct: number; fx?: string; skill: string }[];
  same: string; sameN: number; dead: boolean;
  /** ท่าที่ต้องต่อทันทีหลังท่านี้ (กระโดดทุบลงแล้วฟาดไม้เท้า) · "" = ไม่มี */
  follow: string;
  /** ชาละวัน: เกราะเกล็ดเพชร (ถึงเวลา · ลด% · สะท้อน%) · ท่าที่เลือกแล้วกำลังเดินไปหาเป้า · เวลาคำนวณเส้นทางรอบถัดไป */
  armorUntil: number; armorRed: number; reflect: number;
  want: { id: string; tid: string; since: number } | null; nextPathAt: number;
}

interface Cast { skill: string; startAt: number; seed: number; plan: BossCastPlan; judged: Set<string>; endAt: number; gauge: number; lastHp: number; lastCutSent: number; shiftDone: boolean; hitOnce: Set<string>; actsDone?: Set<number> }
/** โล่ของบอส (บอสโลก ม่านน้ำเจ็ดเศียร): ดูดดาเมจจนหมด · ครบเวลาไม่แตก = บอสฟื้นเลือด heal % */
interface Shield { hp: number; max: number; until: number; heal: number; lastHp: number; sentAt: number; sentHp: number }

/** ปัดจำนวนเต็ม % ของ HP สูงสุดผู้เล่น (สุ่ม ±10% เหมือนดีโม) */
export const bossHitDamage = (maxHp: number, pct: number, rnd: () => number = Math.random): number => Math.max(1, Math.round(maxHp * (pct / 100) * (0.9 + rnd() * 0.2)));

export class BossFight {
  form = 0;
  element: BossElement;
  private engaged = false;
  private cast: Cast | null = null;
  private nextCastAt = 0;
  private stunUntil = 0;
  private transformUntil = 0;
  private lastSkill = "";
  private cds: Record<string, number> = {};
  private seedN = 0;
  /** บอสโลก (cfg.phasePct): เฟสล่าสุด 1–4 · โล่ที่กางอยู่ */
  private phase = 1;
  private shield: Shield | null = null;

  /** ปู่ร้อยพระ: null = บอสแบบอื่น */
  private pr: PuroiSt | null = null;

  /** cfg = ชุดบอส (shared/bossSkills.ts BOSS_CFGS · ไม่ใส่ = บอสมายา) */
  constructor(private host: BossHost, private bossName: string, private cfg: BossConfig = BOSS_CFG) { this.element = cfg.elementOrder[0]; this.pr = this.newPr(); }
  private newPr(): PuroiSt | null {
    return isPuroiCfg(this.cfg) ? { tier: puroiTierOf(this.cfg), phase: 1, laughed: false, rage: false, invulnUntil: 0, lastHp: -1, amulets: [], reduce: 0, ghosts: [], zones: [], same: "", sameN: 0, dead: false, follow: "",
      armorUntil: 0, armorRed: 0, reflect: 0, want: null, nextPathAt: 0 } : null;
  }
  /** พญาชาละวันไหม (เดินไล่แบบมอน) */
  private get ch(): ChalawanData | null { return isChalawanCfg(this.cfg) ? (this.cfg as ChalawanData) : null; }
  /** เกราะเกล็ดเพชรสะท้อนดาเมจระยะประชิดกี่ % ตอนนี้ (0 = ไม่มี) · เพดานต่อครั้ง = % เลือดสูงสุดผู้เล่น (MapRoom ใช้) */
  reflectPct(now: number): number { const p = this.pr; return p && now < p.armorUntil ? p.reflect : 0; }
  reflectCapPct(): number { return this.ch?.armorReflectCapPct ?? 0; }
  /** สัดส่วนดาเมจที่บอสรับจริงตอนนี้ (อมตะ/ซ่อน 0 · พระคุ้มกาย/เกราะเกล็ดเพชร ลดแล้ว · โล่บอสโลก 0) · MapRoom ใช้คิดดูดเลือดตามจริง (ผู้ใช้สั่ง 2026-11-14) */
  takenMul(now: number): number {
    if (this.shield) return 0;
    const p = this.pr;
    if (!p) return 1;
    if (now < p.invulnUntil || this.hiddenNow(now)) return 0;
    if (this.shieldUp()) return Math.max(0, 1 - p.reduce / 100);
    if (now < p.armorUntil) return Math.max(0, 1 - p.armorRed / 100);
    return 1;
  }
  /** ช่วงซ่อนตัว (ดำโคลน): MapRoom ไม่ให้ตีบอส/เล็งบอส */
  hiddenNow(now: number): boolean { const c = this.cast; if (!c || c.plan.extra.hideAt === undefined) return false; const el = now - c.startAt; return el >= c.plan.extra.hideAt && el < (c.plan.extra.showAt ?? 0); }
  /** ปู่ร้อยพระ: ระดับนี้มีเฟส 3 ไหม (ง่ายไม่มี = ตายที่ deathPct) */
  private hasPhase3(): boolean { return !!this.pr && !this.pr.tier.deathPct; }
  /** พระคุ้มกายยังเหลือ (บอสรับดาเมจลด) */
  private shieldUp(): boolean { const p = this.pr; return !!p && p.amulets.length > 0 && (this.host.minionsAlive?.(p.amulets) ?? 0) > 0; }
  /** สกิลมึนโดนบอส (MapRoom เรียกตอนใส่ stun ให้บอสที่ต้านมึน): ขัดท่าที่ขัดได้ (ร่ายคาถาฮีล) */
  interrupt(boss: BossBody, now: number): boolean {
    const c = this.cast;
    if (!c || !c.plan.extra.stunCut) return false;
    const stun = c.plan.extra.stunMs ?? 1500;
    this.host.broadcast({ t: "boss_skill_cancel", boss: boss.id, skill: c.skill, reason: "cut", stunMs: stun });
    this.cast = null; this.stunUntil = now + stun; this.nextCastAt = this.stunUntil + this.cfg.gapMs;
    return true;
  }

  get busy(): boolean { return !!this.cast; }
  get stunned(): boolean { return this.stunUntil > 0; }

  /** สถานะปัจจุบันสำหรับผู้เล่นที่เพิ่งเข้าห้อง */
  snapshot(boss: BossBody, now: number): ServerMsg[] {
    const out: ServerMsg[] = [{ t: "boss_element", boss: boss.id, element: this.element, at: now }];
    if (this.form > 0) out.push({ t: "boss_form", boss: boss.id, form: this.form, hp: boss.hp, maxHp: boss.maxHp, at: now, transformMs: 0 });
    if (this.shield) out.push({ t: "boss_shield", boss: boss.id, hp: this.shield.hp, max: this.shield.max, until: this.shield.until, state: "up" });
    if (this.pr?.rage) out.push({ t: "boss_form", boss: boss.id, form: 1, hp: boss.hp, maxHp: boss.maxHp, at: now, transformMs: 0 });   // ปู่ร้อยพระเฟสคลั่ง: คนที่เพิ่งเข้าเห็นออร่า
    return out;
  }

  /** สั่งรีเซ็ตทั้งหมด (บอสตาย/เกิดใหม่/ห้องว่าง) */
  reset(boss: BossBody | null, now: number, announce = true) {
    if (this.cast && announce && boss) this.host.broadcast({ t: "boss_skill_cancel", boss: boss.id, skill: this.cast.skill, reason: "reset", stunMs: 0 });
    this.cast = null; this.engaged = false; this.form = 0; this.element = this.cfg.elementOrder[0];
    this.nextCastAt = 0; this.stunUntil = 0; this.transformUntil = 0; this.lastSkill = ""; this.cds = {};
    if (this.shield && announce && boss) this.host.broadcast({ t: "boss_shield", boss: boss.id, hp: 0, max: this.shield.max, until: now, state: "end" });
    this.phase = 1; this.shield = null;
    if (this.pr) { this.host.killMinions?.([...this.pr.amulets, ...this.pr.ghosts]); this.pr = this.newPr(); }
    void now;
  }

  /** เลือดบอสถึง 0: มีร่างถัดไป = เปลี่ยนร่าง (เลือดเต็มของร่างใหม่ — true) · ร่างสุดท้าย = ตายจริง (false) */
  onZero(boss: BossBody, now: number): boolean {
    const pr = this.pr;
    if (pr && !pr.dead) {   // ปู่ร้อยพระ: กันดาเมจก้อนเดียวข้ามกติกา (อมตะตอนหัวเราะ / พระคุ้มกาย / ข้ามเฟส 3)
      const prev = pr.lastHp > 0 ? pr.lastHp : boss.maxHp;
      let hp = 0;
      if (now < pr.invulnUntil || this.hiddenNow(now)) hp = prev;
      else if (this.shieldUp()) hp = Math.round(prev * (pr.reduce / 100));
      else if (now < pr.armorUntil) hp = Math.round(prev * (pr.armorRed / 100));   // ชาละวัน เกราะเกล็ดเพชร   // ดาเมจถึงตายลด reduce% → เหลือเลือดส่วนที่ลด
      if (!hp && this.hasPhase3() && !pr.laughed) hp = Math.max(1, Math.floor((boss.maxHp * (phaseAtOf(this.cfg)[1] ?? 30)) / 100));   // ยังไม่เข้าเฟส 3: หยุดที่ 30% แล้วหัวเราะ
      if (hp > 0) { boss.hp = Math.max(1, hp); pr.lastHp = boss.hp; this.host.setBossHp(boss.hp, boss.maxHp); return true; }
      pr.dead = true;
    }
    if (this.form >= this.cfg.forms.length - 1) return false;
    this.form += 1;
    const hp = Math.max(1, Math.round(this.cfg.forms[this.form].hp * (this.host.hpMul?.() ?? 1)));
    if (this.cast) { this.host.broadcast({ t: "boss_skill_cancel", boss: boss.id, skill: this.cast.skill, reason: "form", stunMs: 0 }); this.cast = null; }
    this.host.setBossHp(hp, hp);
    boss.hp = hp; boss.maxHp = hp;
    this.transformUntil = now + this.cfg.transformMs;
    this.stunUntil = 0;
    this.nextCastAt = this.transformUntil + this.cfg.gapMs;
    this.host.broadcast({ t: "boss_form", boss: boss.id, form: this.form, hp, maxHp: hp, at: now, transformMs: this.cfg.transformMs });
    return true;
  }

  tick(boss: BossBody, now: number) {
    const targets = this.host.targets();
    if (!this.engaged) {
      const near = targets.some((p) => Math.hypot(p.px - (boss.x * TILE + TILE / 2), p.py - (boss.y * TILE + TILE / 2)) <= this.cfg.aggroTiles * TILE);
      if (!near && boss.hp >= boss.maxHp) return;
      this.engaged = true;
      this.nextCastAt = now + this.cfg.firstCastMs;
      this.host.broadcast({ t: "boss_element", boss: boss.id, element: this.element, at: now });
    }
    if (!targets.length) {   // ทุกคนตาย/ออกห้อง: หยุดร่าย รอคนใหม่ (ไม่ล้างร่าง/เลือด)
      if (this.cast) { this.host.broadcast({ t: "boss_skill_cancel", boss: boss.id, skill: this.cast.skill, reason: "reset", stunMs: 0 }); this.cast = null; }
      this.nextCastAt = Math.max(this.nextCastAt, now + this.cfg.firstCastMs);
      return;
    }
    if (this.shield) this.stepShield(boss, now);
    if (this.pr && this.stepPuroi(boss, targets, now)) return;
    if (this.cfg.phasePct) {   // บอสโลก: เข้าเฟส 3 = ร่ายท่าไม้ตายทันทีหลังท่าที่ค้างอยู่
      const ph = this.phaseOf(boss);
      if (ph >= 3 && this.phase < 3) this.nextCastAt = Math.min(this.nextCastAt, now);
      this.phase = ph;
    }
    if (this.stunUntil) { if (now < this.stunUntil) return; this.stunUntil = 0; }
    if (now < this.transformUntil) return;
    if (this.cast) { this.stepCast(boss, targets, now); return; }
    if (now >= this.nextCastAt) this.startCast(boss, targets, now);
  }

  /** เฟสตามเลือดที่เหลือ (cfg.phasePct เช่น [70,40,10]: เกิน 70% = 1 … ไม่เกิน 10% = 4 บ้าคลั่ง) */
  private phaseOf(boss: BossBody): number {
    const pct = boss.maxHp > 0 ? (boss.hp / boss.maxHp) * 100 : 100;
    return 1 + (this.cfg.phasePct ?? []).filter((t) => pct <= t).length;
  }
  /** ช่องว่างก่อนท่าถัดไป (บอสโลก: สุ่มในช่วง · บ้าคลั่งถี่ขึ้น) */
  private gap(): number {
    const r = this.phase >= 4 ? this.cfg.enrageGapRange : this.cfg.gapRange;
    return r ? r[0] + Math.random() * (r[1] - r[0]) : this.cfg.gapMs;
  }

  /** ปู่ร้อยพระต่อ tick: คืนเลือดส่วนที่ลด (อมตะ/พระคุ้มกาย) · ระดับง่ายตายที่ 30% · เฟส · หัวเราะ · วงยันต์ค้าง · คืน true = จบ tick นี้ */
  private stepPuroi(boss: BossBody, targets: BossTarget[], now: number): boolean {
    const pr = this.pr!;
    if (pr.dead) return true;
    if (pr.lastHp < 0) pr.lastHp = boss.hp;
    const drop = pr.lastHp - boss.hp;
    if (drop > 0) {
      const back = now < pr.invulnUntil || this.hiddenNow(now) ? drop : this.shieldUp() ? Math.round((drop * pr.reduce) / 100) : now < pr.armorUntil ? Math.round((drop * pr.armorRed) / 100) : 0;   // ชาละวัน: ดำโคลนอยู่ = ไม่โดน · เกราะเกล็ดเพชร = ลด armorRed%
      if (back > 0) { boss.hp = Math.min(boss.maxHp, boss.hp + back); this.host.setBossHp(boss.hp, boss.maxHp); }
    }
    if (pr.amulets.length && !this.shieldUp()) pr.amulets = [];   // พระแตกหมด = บอสรับดาเมจเต็ม
    if (pr.ghosts.length && (this.host.minionsAlive?.(pr.ghosts) ?? 0) === 0) pr.ghosts = [];
    pr.lastHp = boss.hp;
    const pct = boss.maxHp > 0 ? (boss.hp / boss.maxHp) * 100 : 100;
    if (pr.tier.deathPct && pct <= pr.tier.deathPct) {   // ระดับง่าย: ไม่มีเฟส 3 ตายที่ 30%
      pr.dead = true;
      if (this.cast) { this.host.broadcast({ t: "boss_skill_cancel", boss: boss.id, skill: this.cast.skill, reason: "reset", stunMs: 0 }); this.cast = null; }
      this.host.killMinions?.([...pr.amulets, ...pr.ghosts]);
      this.host.killBoss?.(now);
      return true;
    }
    pr.phase = Math.max(pr.phase, 1 + phaseAtOf(this.cfg).filter((t) => pct <= t).length);   // เฟสเดินหน้าอย่างเดียว (ฮีลกลับเกิน 60% ไม่ย้อนเฟส)
    if (!this.hasPhase3()) pr.phase = Math.min(pr.phase, 2);
    if (pr.phase >= 3 && !pr.laughed) {   // เข้าเฟส 3: หัวเราะทันที (ครั้งเดียว · ตัดท่าที่ค้าง)
      pr.laughed = true;
      if (this.cast) { this.host.broadcast({ t: "boss_skill_cancel", boss: boss.id, skill: this.cast.skill, reason: "form", stunMs: 0 }); this.cast = null; }
      this.stunUntil = 0;
      if (this.ch) { this.host.stopBoss?.(now); pr.want = null; pr.armorUntil = 0; }   // ชาละวัน: หยุดเดิน · เฟส 3 ไม่มีเกราะ
      this.castSkill(boss, (this.cfg as { phase3Skill?: string }).phase3Skill ?? "pr_laugh", targets, now);
      return true;
    }
    for (const z of pr.zones) {   // วงยันต์ค้าง: ดาเมจทุก tick + ฮีลที่ได้รับลด
      while (now >= z.next && z.next <= z.until) {
        z.next += z.tick;
        for (const p of targets) {
          if (this.pr !== pr) return true;   // บอสตายกลางลูป (สะท้อนดาเมจจากยันต์/การ์ดฆ่าบอส → reset): หยุดทันที ไม่ตีต่อ/ไม่ร่ายท่าใหม่
          if (!inBossShape({ k: "c", x: z.x, y: z.y, r: z.r, py: this.cfg.planeY }, p.px, p.py)) continue;
          const dmg = bossHitDamage(p.maxHp, z.pct * (this.cfg.dmgMul ?? 1));
          const hp = this.host.hurt(p.id, dmg, `${this.bossName} ใช้ ${BOSS_SKILL[z.skill]?.th ?? ""}`, now);
          if (z.fx && hp > 0) this.host.status?.(p.id, z.fx, now);
          this.host.broadcast({ t: "boss_skill_hit", boss: boss.id, skill: z.skill, id: p.id, dmg, hp, shape: 0, at: 0 });
        }
      }
    }
    if (this.pr !== pr) return true;
    pr.zones = pr.zones.filter((z) => now < z.until);
    return false;
  }

  /** ระยะในระนาบพื้นจากเท้าบอสถึงผู้เล่น (px · แกน y หาร planeY เหมือนตัดสินโดน) */
  private pdist(boss: BossBody, p: BossTarget): number {
    const gx = boss.x * TILE + TILE / 2, gy = boss.y * TILE + TILE / 2 + this.cfg.bossOffsetY;
    return Math.hypot(p.px - gx, (p.py - gy) / this.cfg.planeY);
  }
  /** เป้าหลักของบอส: คนทำดาเมจสูงสุด (ความแค้น) · ไม่มี = คนที่ใกล้สุด */
  private engageOf(boss: BossBody, targets: BossTarget[]): BossTarget {
    const agId = this.host.aggro?.() ?? null, ag = targets.find((p) => p.id === agId);
    return ag ?? targets.reduce((a, p) => (this.pdist(boss, p) < this.pdist(boss, a) ? p : a), targets[0]);
  }
  /** ปู่ร้อยพระ: เลือกท่าที่ "ใช้ได้จริงตามระยะ" (ผู้ใช้สั่ง 2026-11-14 ไม่ยืนฟาดลม)
   *  ท่าระยะประชิด (ฟาดไม้เท้า/สาดน้ำมนต์/เป่ามนต์) เฉพาะเป้าหลักอยู่ในระยะกรวย · ท่ารอบตัว (วงยันต์/ปาพระ/สร้อยพระคลั่ง) เฉพาะมีคนอยู่ในรัศมี
   *  เป้าหลักอยู่นอกระยะประชิด = กระโดดทุบเข้าหา (น้ำหนักสูง) แล้วฟาดไม้เท้าต่อทันที (follow) · ตะกรุดพุ่งใส่คนที่อยู่ห่าง
   *  ไม่มีท่าที่ใช้ได้ = null (startCast ให้เดินเข้าหาเป้าแทนยืนนิ่ง) · ตามเดิม: เฟสที่ปลด · ท่าเดิมติดกันไม่เกิน 2 · พระคุ้มกาย/ผีเปรตยังอยู่ = ไม่เรียกซ้ำ */
  private pickPuroi(boss: BossBody, targets: BossTarget[], now: number): string | null {
    const pr = this.pr!;
    const eng = this.engageOf(boss, targets), dEng = this.pdist(boss, eng);
    const dists = targets.map((p) => this.pdist(boss, p)), within = (r: number) => dists.some((d) => d <= r);
    const sp0 = (id: string) => (BOSS_SKILL[id]?.spec ?? {}) as Record<string, number | string>;
    const meleeR = Number(sp0("pr_strike").radius ?? 150) * 0.9;
    if (pr.follow) {   // หลังกระโดดลง: ฟาดไม้เท้าต่อทันทีถ้าเป้าอยู่ในระยะ (ไม่รอคูลดาวน์)
      const f = pr.follow; pr.follow = "";
      if (BOSS_SKILL[f] && dEng <= Number(sp0(f).radius ?? 150) * 0.95) return f;
    }
    const pool: { id: string; w: number }[] = [];
    for (const s of bossFormSkills(this.form, this.cfg)) {
      const sp = s.spec as Record<string, unknown>, from = Number(sp.phaseFrom ?? 1), to = Number(sp.phaseTo ?? 3);
      let w = Number(sp.weight ?? 1);
      if (!(w > 0) || pr.phase < from || pr.phase > to || now < (this.cds[s.id] ?? 0)) continue;
      if (s.id === pr.same && pr.sameN >= 2) continue;
      switch (sp.kind) {
        case "prShield": if (pr.amulets.length) continue; break;
        case "prSummon": if (pr.ghosts.length) continue; break;
        case "prHeal": if (boss.hp >= boss.maxHp) continue; break;
        case "prCone": if (dEng > Number(sp.radius ?? 150) * 0.9) continue; w *= 1.5; break;   // กรวยหน้า: เป้าหลักต้องอยู่ในระยะ
        case "prZone": if (!within(Number(sp.radius ?? 200) * 0.9)) continue; break;           // วงรอบตัว: ต้องมีคนอยู่ในวง
        case "prRage": if (!within(450)) continue; break;
        case "prFan": if (!within(Number(sp.len ?? 560) * 0.85)) continue; break;
        case "prLine": if (!dists.some((d) => d > meleeR)) continue; if (dEng > meleeR) w *= 2; break;   // ตะกรุด: มีคนยืนห่าง
        case "prJump": if (dEng <= meleeR) continue; w = 6; break;                              // เป้าหลักอยู่นอกระยะประชิด = กระโดดเข้าหา
      }
      pool.push({ id: s.id, w });
    }
    if (!pool.length) return null;
    const tot = pool.reduce((a, s) => a + s.w, 0);
    let r = Math.random() * tot;
    for (const s of pool) { r -= s.w; if (r <= 0) return s.id; }
    return pool[pool.length - 1].id;
  }
  /** ไม่มีท่าที่ใช้ได้ตามระยะ: เดินเข้าหาเป้าหลัก 2 ช่อง (ไม่ยืนนิ่ง) · เดินไม่ได้ = รอรอบถัดไป */
  private approach(boss: BossBody, targets: BossTarget[], now: number) {
    const eng = this.engageOf(boss, targets), tx = Math.floor(eng.px / TILE), ty = Math.floor(eng.py / TILE);
    const dx = tx - boss.x, dy = ty - boss.y, n = Math.max(Math.abs(dx), Math.abs(dy));
    if (n > 1 && this.host.moveBoss && this.host.walk) {
      for (const step of [2, 1]) {
        const k = Math.min(step, n - 1), cx = boss.x + Math.round((dx / n) * k), cy = boss.y + Math.round((dy / n) * k);
        if (this.host.walk(cx * TILE + TILE / 2, cy * TILE + TILE / 2)) { this.host.moveBoss(cx * TILE + TILE / 2, cy * TILE + TILE / 2, 450 * k, now); this.nextCastAt = now + 450 * k + 100; return; }
      }
    }
    this.nextCastAt = now + 300;
  }

  // ---------- พญาชาละวัน: เดินไล่แบบมอน (แพ็ก chalawan_boss.json ai/movement/pathing) ----------
  /** ms ต่อช่องตอนนี้ (ระดับ walkMul · คลั่งเลือด ×1.4) */
  private chWalkMs(): number { const c = this.ch!, pr = this.pr!; return Math.max(60, Math.round(c.walkMsPerTile / ((pr.tier.walkMul ?? 1) * (pr.rage ? c.frenzyWalkMul : 1)))); }
  private chRange(id: string): number { return Number((BOSS_SKILL[id]?.spec as Record<string, unknown> | undefined)?.range ?? 0); }
  private nearestOf(boss: BossBody, targets: BossTarget[]): BossTarget { return targets.reduce((a, p) => (this.pdist(boss, p) < this.pdist(boss, a) ? p : a), targets[0]); }
  /** เป้าตามชนิดท่า: far = ไกลสุด · healer = หมอผี (ไม่มี = เลือด % ต่ำสุด) · caster = คนใช้สกิลล่าสุด (15 วิ · ไม่มี = ไกลสุด) · aggro = แทงค์ (ความแค้นสูงสุด) */
  private chTargetFor(boss: BossBody, kind: string, targets: BossTarget[], tank: BossTarget, now: number): BossTarget {
    const far = () => targets.reduce((a, p) => (this.pdist(boss, p) > this.pdist(boss, a) ? p : a), targets[0]);
    if (kind === "far") return far();
    if (kind === "healer") return targets.find((p) => p.cls === "shaman") ?? targets.reduce((a, p) => (p.hp / Math.max(1, p.maxHp) < a.hp / Math.max(1, a.maxHp) ? p : a), targets[0]);
    if (kind === "caster") { const c = targets.filter((p) => (p.skillAt ?? 0) > now - 15_000).sort((a, b) => (b.skillAt ?? 0) - (a.skillAt ?? 0))[0]; return c ?? far(); }
    return tank;
  }
  /** เลือกท่าจาก pool ของเฟส (ห้ามท่าเดิมติดกัน 3 ครั้ง · ท่ารอบตัวต้องมีคนในวง ≥2 คน = โอกาสสูงขึ้น · ท่าไกลต้องมีคนอยู่ไกลจริง)
   *  ท่าประชิด 60% สุ่มเป้าเป็นคนอื่นที่ไม่ใช่แทงค์ (บอสเดินไปหา) · ไม่เหลือท่า = null (เดินตามแทงค์) */
  private pickChal(boss: BossBody, targets: BossTarget[], now: number): { id: string; tgt: BossTarget | null } | null {
    const pr = this.pr!, tank = this.engageOf(boss, targets);
    const dists = targets.map((p) => this.pdist(boss, p)), farD = Math.max(...dists), inR = (r: number) => dists.filter((d) => d <= r).length;
    const pool: { id: string; w: number }[] = [];
    for (const s of bossFormSkills(this.form, this.cfg)) {
      const sp = s.spec as Record<string, unknown>, from = Number(sp.phaseFrom ?? 1), to = Number(sp.phaseTo ?? 3);
      let w = Number(sp.weight ?? 1);
      if (!(w > 0) || pr.phase < from || pr.phase > to || now < (this.cds[s.id] ?? 0)) continue;
      if (s.id === pr.same && pr.sameN >= 2) continue;
      switch (sp.kind) {
        case "chCircle": case "chRoll": { const n = inR(Number(sp.radius ?? 200) * 0.95); if (!n) continue; if (n >= Number(sp.crowd ?? 2)) w *= 3; break; }   // สะบัดหาง/ม้วนมรณะ: ไม่ฟาดลม
        case "chLine": if (sp.minFar && farD < Number(sp.minFar)) continue; break;                                                                        // พ่นน้ำ: มีคนยืนห่าง
        case "chCharge": if (farD < Number(sp.minFar ?? 190)) continue; if (farD > 6 * TILE) w *= 2; break;                                                // พุ่งชาร์จ: ไล่คนไกลเกิน 6 ช่อง
        case "chSummon": if (pr.ghosts.length) continue; break;
        case "chArmor": if (now < pr.armorUntil) continue; break;
      }
      pool.push({ id: s.id, w });
    }
    if (!pool.length) return null;
    const tot = pool.reduce((a, s) => a + s.w, 0);
    let r = Math.random() * tot, id = pool[pool.length - 1].id;
    for (const s of pool) { r -= s.w; if (r <= 0) { id = s.id; break; } }
    const sp = BOSS_SKILL[id].spec as Record<string, unknown>, kind = String(sp.target ?? "self");
    if (kind === "self") return { id, tgt: null };
    let tgt = this.chTargetFor(boss, kind, targets, tank, now);
    const range = this.chRange(id);
    if (kind === "aggro" && range > 0 && range <= 260 && targets.length > 1 && Math.random() < 0.6) { const others = targets.filter((p) => p.id !== tank.id); tgt = others[Math.floor(Math.random() * others.length)] ?? tgt; }
    return { id, tgt };
  }
  /** ว่างไม่มีท่า: เดินตามแทงค์ถ้าห่างเกิน followTankTiles ช่อง */
  private chFollow(boss: BossBody, targets: BossTarget[], now: number) {
    const pr = this.pr!, tank = this.engageOf(boss, targets);
    if (this.pdist(boss, tank) > this.ch!.followTankTiles * TILE) { if (now >= pr.nextPathAt) { pr.nextPathAt = now + 300; this.host.walkTo?.(Math.floor(tank.px / TILE), Math.floor(tank.py / TILE), this.chWalkMs(), now); } }
    else this.host.stopBoss?.(now);
    this.nextCastAt = now + 150;
  }
  /** ชาละวันต่อรอบ: มีท่าที่เลือกไว้ = เดินเข้าหาเป้าจนถึงระยะแล้วใช้ · ไล่เกิน chaseGiveUpMs ไม่ถึง = เปลี่ยนเป้าเป็นคนใกล้สุด · ท่าไม่ต้องเข้าใกล้ = ใช้ทันที */
  private chStart(boss: BossBody, targets: BossTarget[], now: number) {
    const pr = this.pr!, c = this.ch!;
    if (pr.want && (!targets.some((p) => p.id === pr.want!.tid) || now < (this.cds[pr.want.id] ?? 0))) pr.want = null;
    if (!pr.want) {
      const pk = this.pickChal(boss, targets, now);
      if (!pk) { this.chFollow(boss, targets, now); return; }
      const rg = this.chRange(pk.id);
      if (!pk.tgt || rg <= 0 || this.pdist(boss, pk.tgt) <= rg) { this.host.stopBoss?.(now); this.castSkill(boss, pk.id, targets, now, pk.tgt); return; }
      pr.want = { id: pk.id, tid: pk.tgt.id, since: now }; pr.nextPathAt = 0;
    }
    const w = pr.want, t = targets.find((p) => p.id === w.tid)!;
    if (this.pdist(boss, t) <= this.chRange(w.id)) { this.host.stopBoss?.(now); pr.want = null; this.castSkill(boss, w.id, targets, now, t); return; }
    if (now - w.since > c.chaseGiveUpMs) { const n = this.nearestOf(boss, targets); if (n.id !== w.tid) { w.tid = n.id; pr.nextPathAt = 0; } w.since = now; }
    const tt = targets.find((p) => p.id === w.tid)!;
    if (now >= pr.nextPathAt) {
      pr.nextPathAt = now + 300;
      const ok = this.host.walkTo?.(Math.floor(tt.px / TILE), Math.floor(tt.py / TILE), this.chWalkMs(), now);
      if (ok === false) { pr.want = null; this.host.stopBoss?.(now); }   // ไปไม่ถึงเลย (กริดบอส): เลือกท่าใหม่รอบหน้า
    }
    this.nextCastAt = now + 100;
  }

  /** เริ่มร่ายท่า id ทันที (ปู่ร้อยพระ/ชาละวัน · คูลดาวน์ × cdMul ของระดับ · เฟสคลั่งเร็วขึ้น) · pick = เป้าที่ชาละวันเดินเข้าหาแล้ว */
  private castSkill(boss: BossBody, id: string, targets: BossTarget[], now: number, pick: BossTarget | null = null) {
    const pr = this.pr!, sk = BOSS_SKILL[id];
    if (!sk || !targets.length) { this.nextCastAt = now + 200; return; }
    const bx = boss.x * TILE + TILE / 2, by = boss.y * TILE + TILE / 2;
    const rnd0 = targets[Math.floor(Math.random() * targets.length)];
    const ag = this.engageOf(boss, targets);   // เป้าหลัก (ความแค้นสูงสุด · ไม่มี = คนใกล้สุด)
    const far = id === "pr_jump" ? ag : targets.reduce((a, p) => (Math.hypot(p.px - bx, p.py - by) > Math.hypot(a.px - bx, a.py - by) ? p : a), targets[0]);   // กระโดดทุบ = เข้าหาเป้าหลัก (ผู้ใช้สั่ง 2026-11-14) · ตะกรุด = คนไกลสุด
    const seed = ((Date.now() ^ (++this.seedN * 2654435761)) >>> 0) || 1;
    const speed = pr.rage ? rageSpeedOf(this.cfg) : 1;
    const plan = planBossCast(id, { bx, by, tx: rnd0.px, ty: rnd0.py, rnd: mulberry32(seed), element: this.element,
      others: targets.map((p) => ({ x: p.px, y: p.py })), aggro: { x: ag.px, y: ag.py }, far: { x: far.px, y: far.py },
      walk: this.host.walk ? (x, y) => this.host.walk!(x, y) : undefined, speed, bossMaxHp: boss.maxHp, tier: pr.tier,
      pick: pick ? { x: pick.px, y: pick.py } : null, bossWalk: this.host.bossWalk ? (x, y) => this.host.bossWalk!(x, y) : undefined }, this.cfg);
    this.cds[id] = now + sk.cd * 1000 * pr.tier.cdMul;
    if (id === pr.same) pr.sameN++; else { pr.same = id; pr.sameN = 1; }
    this.lastSkill = id;
    this.cast = { skill: id, startAt: now, seed, plan, judged: new Set(), endAt: now + plan.durMs, gauge: 0, lastHp: boss.hp, lastCutSent: 0, shiftDone: false, hitOnce: new Set(), actsDone: new Set() };
    this.host.broadcast({ t: "boss_skill_start", boss: boss.id, skill: id, name: sk.th, startAt: now, srvNow: now, seed, plan, element: this.element, form: this.form });
  }

  /** เหตุการณ์ในแผนของปู่ร้อยพระ (ทำครั้งเดียวต่อรายการเมื่อถึงเวลา) */
  private doAct(boss: BossBody, a: BossAct, skill: string, now: number) {
    const pr = this.pr!;
    switch (a.k) {
      case "jump": this.host.moveBoss?.(a.x!, a.y!, a.ms ?? 250, now); break;
      case "dash": this.host.moveBoss?.(a.x!, a.y!, a.ms ?? 380, now); break;   // ชาละวัน พุ่งชาร์จ
      case "stunSelf": this.stunUntil = now + (a.ms ?? 1500); this.host.stopBoss?.(now); break;   // พุ่งชนขอบ: บอสมึน (ช่องให้ตีสวน)
      case "armor": pr.armorUntil = now + (a.ms ?? 6000); pr.armorRed = Math.max(0, Math.min(95, a.red ?? 60)); pr.reflect = Math.max(0, a.pct ?? 0); break;
      case "fear": for (const p of this.host.targets()) this.host.status?.(p.id, "fear", now); break;   // คำรามคลั่ง: ทุกคนกลัว 1 วิ
      case "pull": {   // ม้วนมรณะ: ดึงคนในวงเข้าหาบอส
        const gx = boss.x * TILE + TILE / 2, gy = boss.y * TILE + TILE / 2;
        for (const p of this.host.targets()) if (this.pdist(boss, p) <= (a.r ?? 230)) this.host.pull?.(p.id, gx, gy, a.n ?? 3, now);
        break;
      }
      case "zone": pr.zones.push({ x: a.x!, y: a.y!, r: a.r!, until: now + (a.ms ?? 0), next: now + (a.tick ?? 1000), tick: Math.max(250, a.tick ?? 1000), pct: a.pct ?? 0, fx: a.fx, skill }); break;
      case "shield": {
        const n = a.n ?? 6, R = (a.r ?? 3) * TILE, bx = boss.x * TILE + TILE / 2, by = boss.y * TILE + TILE / 2, pts: { x: number; y: number }[] = [];
        for (let i = 0; i < n; i++) { const an = (i * Math.PI * 2) / n; pts.push({ x: bx + Math.cos(an) * R, y: by + Math.sin(an) * R * this.cfg.planeY }); }
        pr.amulets = this.host.spawnMinions?.("amulet", pts, { hp: Math.max(1, Math.round((boss.maxHp * (a.pct ?? 3)) / 100)) }, now) ?? [];
        pr.reduce = Math.max(0, Math.min(95, a.red ?? 70));
        break;
      }
      case "summon": pr.ghosts = this.host.spawnMinions?.(this.ch ? "croc" : "ghost", a.pts ?? [], { lifeMs: a.ms ?? 15_000 }, now) ?? []; break;   // ชาละวัน = ลูกจระเข้
      case "heal": { if (this.cast?.plan.extra.stunCut) { this.cast.plan.extra.stunCut = false; this.cast.plan.extra.cutNeed = undefined; }   // ฮีลลงแล้ว: ช่วงท้ายท่าขัดไม่ได้ (ไม่ขึ้น "ขัดสำเร็จ" หลังฮีลไปแล้ว)
        const h0 = boss.hp; boss.hp = Math.min(boss.maxHp, boss.hp + Math.round((boss.maxHp * (a.pct ?? 0)) / 100)); pr.lastHp = boss.hp; if (boss.hp !== h0) this.host.setBossHp(boss.hp, boss.maxHp); break; }
      case "invuln": pr.invulnUntil = now + (a.ms ?? 0); break;
      case "rage":
        pr.rage = true;
        this.host.broadcast({ t: "boss_form", boss: boss.id, form: 1, hp: boss.hp, maxHp: boss.maxHp, at: now, transformMs: 0 });   // client: ออร่าคลั่งค้าง (ร่างเดิม)
        break;
    }
  }

  private startCast(boss: BossBody, targets: BossTarget[], now: number) {
    if (this.ch) { this.chStart(boss, targets, now); return; }   // ชาละวัน: เดินไล่แบบมอน
    if (this.pr) { const id = this.pickPuroi(boss, targets, now); if (!id) { this.approach(boss, targets, now); return; } this.castSkill(boss, id, targets, now); return; }
    const ph = this.cfg.phasePct ? this.phaseOf(boss) : 0;
    const ready = bossFormSkills(this.form, this.cfg).filter((s) => now >= (this.cds[s.id] ?? 0) && (!ph || ((s.spec.phaseMin as number | undefined) ?? 1) <= Math.min(ph, 3)));
    if (!ready.length) { this.nextCastAt = now + 200; return; }
    const ult = ph ? ready.find((s) => s.spec.ult) : undefined;   // บอสโลก: ท่าไม้ตายพร้อม = ร่ายก่อน (เข้าเฟส 3 ทันที แล้วทุกคูลดาวน์ 30 วิ)
    const norm = ph ? ready.filter((s) => !s.spec.ult) : ready;
    const pool = norm.length > 1 ? norm.filter((s) => s.id !== this.lastSkill) : norm;   // ไม่ซ้ำท่าเดิมติดกันถ้ามีท่าอื่นพร้อม
    const sk = ult ?? pool[Math.floor(Math.random() * pool.length)];
    if (!sk) { this.nextCastAt = now + 200; return; }
    const tgt = targets[Math.floor(Math.random() * targets.length)];
    const seed = ((Date.now() ^ (++this.seedN * 2654435761)) >>> 0) || 1;
    const rnd = mulberry32(seed);
    const bx = boss.x * TILE + TILE / 2, by = boss.y * TILE + TILE / 2;
    const agId = this.host.aggro?.() ?? null, ag = targets.find((p) => p.id === agId) ?? tgt;
    const plan = planBossCast(sk.id, { bx, by, tx: tgt.px, ty: tgt.py, rnd, element: this.element,
      others: targets.map((p) => ({ x: p.px, y: p.py })), aggro: { x: ag.px, y: ag.py }, walk: this.host.walk ? (x, y) => this.host.walk!(x, y) : undefined,
      speed: ph >= 4 ? this.cfg.enrageMul ?? 1 : 1 }, this.cfg);   // ล็อกเป้า ณ ขณะเริ่มร่าย
    this.cds[sk.id] = now + sk.cd * 1000;
    this.lastSkill = sk.id;
    this.cast = { skill: sk.id, startAt: now, seed, plan, judged: new Set(), endAt: now + plan.durMs, gauge: 0, lastHp: boss.hp, lastCutSent: 0, shiftDone: false, hitOnce: new Set() };
    this.host.broadcast({ t: "boss_skill_start", boss: boss.id, skill: sk.id, name: sk.th, startAt: now, srvNow: now, seed, plan, element: this.element, form: this.form });
  }

  private stepCast(boss: BossBody, targets: BossTarget[], now: number) {
    const c = this.cast!;
    const sk = BOSS_SKILL[c.skill], spec = sk.spec;
    const el = now - c.startAt;
    // ระเบิดแกนรุ้ง: เกจตัดชาร์จ = ดาเมจสะสมที่บอสโดนระหว่างชาร์จ (วัดจาก HP บอสที่ลดลง ไม่ต้องดักทุกเส้นทางดาเมจ)
    if (c.plan.extra.cutNeed) {
      c.gauge += Math.max(0, c.lastHp - boss.hp); c.lastHp = boss.hp;
      const need = c.plan.extra.cutNeed;
      if (c.gauge >= need) {
        const stun = c.plan.extra.stunMs ?? 1600;
        this.host.broadcast({ t: "boss_skill_cancel", boss: boss.id, skill: c.skill, reason: "cut", stunMs: stun });
        this.cast = null; this.stunUntil = now + stun; this.nextCastAt = this.stunUntil + this.cfg.gapMs;
        return;
      }
      if (now - c.lastCutSent >= 200) { c.lastCutSent = now; this.host.broadcast({ t: "boss_cut", boss: boss.id, gauge: Math.min(c.gauge, need), need }); }
    }
    // จังหวะตัดสินโดน
    c.plan.shapes.forEach((sp, si) => sp.hits.forEach((h, hi) => {
      const key = si + ":" + hi;
      if (this.cast !== c || c.judged.has(key) || el < h.at) return;   // บอสตาย/ท่าถูกยกเลิกกลางลูป (สะท้อนดาเมจ) = ไม่ตัดสินต่อ
      c.judged.add(key);
      for (const p of targets) {
        if (this.cast !== c) return;
        if (!inBossShape(sp.shape, p.px, p.py)) continue;
        if (c.plan.extra.once) { if (c.hitOnce.has(p.id)) continue; c.hitOnce.add(p.id); }   // ท่ากวาด/หลายเส้น: คนละครั้งต่อท่า
        let dmg = bossHitDamage(p.maxHp, h.pct * (this.cfg.dmgMul ?? 1) * (this.ch && this.pr?.rage ? this.ch.frenzyDmgMul : 1));   // ชาละวันคลั่งเลือด ATK +30%
        if (sp.fx === "knock" && this.host.knock) {   // เป่ามนต์: ผลักออกจากบอส · ชนกำแพงก่อนครบ = ดาเมจเพิ่ม
          const wall = this.host.knock(p.id, c.plan.extra.bx ?? p.px, c.plan.extra.by ?? p.py, c.plan.extra.knock ?? 3, now);
          if (wall) dmg = Math.round(dmg * (c.plan.extra.wallMul ?? 1));
        }
        const before = p.hp, hp = this.host.hurt(p.id, dmg, `${this.bossName} ใช้ ${sk.th}`, now), lost = Math.max(0, before - hp);
        p.hp = hp;   // ท่าหลายจังหวะใน tick เดียว: เลือดล่าสุดของเป้า
        if (this.ch && this.pr?.rage && this.ch.frenzyLifesteal > 0 && lost > 0 && boss.hp > 0 && boss.hp < boss.maxHp) {   // คลั่งเลือด: ดูดเลือด 5% ของเลือดที่ผู้เล่นเสียจริง (หลบ/ลดดาเมจแล้ว · เดิมคิดจากดาเมจดิบ)
          const h0 = boss.hp; boss.hp = Math.min(boss.maxHp, boss.hp + Math.max(1, Math.round((lost * this.ch.frenzyLifesteal) / 100))); this.pr.lastHp = boss.hp; if (boss.hp !== h0) this.host.setBossHp(boss.hp, boss.maxHp);
        }
        if (sp.fx && sp.fx !== "knock" && hp > 0) this.host.status?.(p.id, sp.fx, now);
        this.host.broadcast({ t: "boss_skill_hit", boss: boss.id, skill: c.skill, id: p.id, dmg, hp, shape: si, at: h.at });
      }
    }));
    // ปริซึมเปลี่ยนธาตุ: จบท่าแล้วเปลี่ยนธาตุตามลำดับ
    if (spec.kind === "shift" && !c.shiftDone && el >= spec.windupMs) {
      c.shiftDone = true;
      this.element = nextElement(this.element, this.cfg);
      this.host.broadcast({ t: "boss_element", boss: boss.id, element: this.element, at: now });
    }
    // ม่านน้ำ (บอสโลก): กางโล่เมื่อร่ายครบ
    if (spec.kind === "wbShield" && !c.shiftDone && el >= (c.plan.extra.w ?? spec.windupMs)) {
      c.shiftDone = true;
      const sh = c.plan.extra.shield!, max = Math.round((boss.maxHp * sh.pct) / 100);
      this.shield = { hp: max, max, until: now + sh.ms, heal: sh.heal, lastHp: boss.hp, sentAt: now, sentHp: max };
      this.host.broadcast({ t: "boss_shield", boss: boss.id, hp: max, max, until: this.shield.until, state: "up" });
    }
    // ปู่ร้อยพระ: เหตุการณ์ตามเวลาในแผน (กระโดด/วงยันต์/พระคุ้มกาย/ผีพราย/ฮีล/อมตะ/คลั่ง)
    if (this.cast !== c) return;
    if (this.pr && c.plan.extra.acts) c.plan.extra.acts.forEach((a, i) => { if (el >= a.at && !c.actsDone!.has(i)) { c.actsDone!.add(i); this.doAct(boss, a, c.skill, now); } });
    if (this.cast === c && now >= c.endAt) {
      this.cast = null; this.nextCastAt = now + (this.pr ? Math.round(this.cfg.gapMs * (this.pr.rage ? rageSpeedOf(this.cfg) : 1)) : this.gap());
      if (this.pr && c.skill === "pr_jump") { this.pr.follow = "pr_strike"; this.nextCastAt = now + 150; }   // กระโดดลงแล้วฟาดไม้เท้าต่อทันที
    }
  }

  /** เลือดบอสถูกตั้งจากภายนอก (บอสโลก: เลือดรวมทุกช่อง) → ไม่นับส่วนที่ลดเป็นดาเมจที่โล่ต้องดูด */
  syncHp(hp: number) { if (this.shield) this.shield.lastHp = hp; }
  /** โล่: ดาเมจที่บอสโดน (เลือดที่ลดตั้งแต่ tick ก่อน) หักจากโล่แทน แล้วคืนเลือดบอส · แตก = จบ · ครบเวลา = บอสฟื้น heal % */
  private stepShield(boss: BossBody, now: number) {
    const s = this.shield!;
    const drop = s.lastHp - boss.hp;
    if (drop > 0 && boss.hp > 0) {
      const absorb = Math.min(drop, s.hp);
      s.hp -= absorb;
      if (absorb > 0) { const h0 = boss.hp; boss.hp = Math.min(boss.maxHp, boss.hp + absorb); this.host.setBossHp(boss.hp, boss.maxHp); this.host.restored?.(boss.hp - h0); }
    }
    s.lastHp = boss.hp;
    if (s.hp <= 0) {
      this.host.broadcast({ t: "boss_shield", boss: boss.id, hp: 0, max: s.max, until: now, state: "broken" });
      this.shield = null;
      return;
    }
    if (now >= s.until) {
      const heal = Math.round((boss.maxHp * s.heal) / 100);
      const h0 = boss.hp; boss.hp = Math.min(boss.maxHp, boss.hp + heal); this.host.setBossHp(boss.hp, boss.maxHp); this.host.restored?.(boss.hp - h0, true);
      this.host.broadcast({ t: "boss_shield", boss: boss.id, hp: 0, max: s.max, until: now, state: "healed", heal });
      this.shield = null;
      return;
    }
    if (s.hp !== s.sentHp && now - s.sentAt >= 250) { s.sentAt = now; s.sentHp = s.hp; this.host.broadcast({ t: "boss_shield", boss: boss.id, hp: s.hp, max: s.max, until: s.until, state: "up" }); }
  }
}
