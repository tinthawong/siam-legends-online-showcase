// ตัวควบคุมบอสพญามกรบัว (สระอโนดาตต้องสาป · แพ็ก pack-20261117/02_dungeon_anodat) — server ตัดสินทั้งหมด
// ใช้ช่องทางเดียวกับบอสดันอื่น (BossFight): MapRoom เรียก tick/onZero/reset/snapshot/takenMul ตามเดิม · ข้อความ boss_skill_start/hit/cancel/form/cut เดิม
// กติกา: เลือดก้อนเดียว 2 ร่าง (ถึง 30% ครั้งเดียว = คำรามคืนร่าง อมตะ 3 วิ ฟื้น 5% ผลักทุกคน → ร่าง 2 แรงขึ้น 20% คูลดาวน์ลด 25% เร็วขึ้น 15%)
//   ท่าประชิดเล็งคนใกล้สุด · ท่าไกลเล็งคนไกลสุด · ท่าเดิมไม่เกิน 2 ครั้งติด · ร่าง 2 สระท่วมลานตามรอบ (ง่ายไม่มี) · คลั่งที่ 8 นาที (นรก 6) ดาเมจ ×5 · ไม่มีลูกน้อง
//   กลไกพิเศษ: วังน้ำวนดูดเข้าด้วยแรงคงที่ (ทีละช่องตามรอบ ไม่ข้ามกำแพง) · คำสาประเบิดตามตำแหน่งตอนระเบิด ยืนทับกันคูณจำนวนคน · ใบบัวจุดละไม่เกิน 2 คน · บัวบานดูดเลือดหยุดได้ด้วยดาเมจ 3%
import { TILE } from "../../shared/constants";
import { BOSS_SKILL, type BossCastPlan, type BossConfig, type MakaraData, type MakaraTier, inBossShape, isMakaraCfg, makaraTierOf, mulberry32, planBossCast } from "../../shared/bossSkills";
import { BossFight, bossHitDamage, type BossBody, type BossHost, type BossTarget } from "./bossFight";

interface MkCast { skill: string; startAt: number; seed: number; plan: BossCastPlan; judged: Set<string>; acts: Set<number>; special: Set<string>; endAt: number; nextPull: number; drainN: number; gauge: number; lastCutSent: number }

/** ระยะในระนาบพื้น (แกน y หาร py) */
const pd = (ax: number, ay: number, bx: number, by: number, py: number) => Math.hypot(ax - bx, (ay - by) / py);

export class MakaraFight extends BossFight {
  private readonly mkc: MakaraData;
  private readonly tier: MakaraTier;
  private mc: MkCast | null = null;
  private engagedAt = 0;
  private enraged = false;
  private warned = false;
  private transformed = false;
  private invulnUntil = 0;
  private lastHp = -1;
  private dead = false;
  private nextAt = 0;
  private nextTideAt = 0;
  private nextPathAt = 0;
  private recent: string[] = [];
  private cdUntil: Record<string, number> = {};
  private seeds = 0;

  constructor(private readonly mh: BossHost, private readonly nm: string, cfg: BossConfig) {
    super(mh, nm, cfg);
    this.mkc = cfg as MakaraData;
    this.tier = makaraTierOf(cfg);
  }

  // ---------- ช่องทางเดียวกับ BossFight ----------
  override get busy(): boolean { return !!this.mc; }
  override get stunned(): boolean { return false; }
  override reflectPct(): number { return 0; }
  override reflectCapPct(): number { return 0; }
  override hiddenNow(): boolean { return false; }
  override interrupt(): boolean { return false; }
  override syncHp(): void { /* ไม่ใช้ (บอสห้องเดียว) */ }
  /** อมตะตอนคำรามคืนร่าง = ไม่รับดาเมจ */
  override takenMul(now: number): number { return now < this.invulnUntil ? 0 : 1; }
  /** ร่าง 2 แล้ว: คนเข้าทีหลังเห็นภาพร่าง 2 */
  override snapshot(boss: BossBody, now: number) {
    return [{ t: "boss_element" as const, boss: boss.id, element: this.element, at: now }, ...(this.form > 0 ? [{ t: "boss_form" as const, boss: boss.id, form: this.form, hp: boss.hp, maxHp: boss.maxHp, at: now, transformMs: 0 }] : [])];
  }
  override reset(boss: BossBody | null, _now: number, announce = true) {
    if (this.mc && announce && boss) this.mh.broadcast({ t: "boss_skill_cancel", boss: boss.id, skill: this.mc.skill, reason: "reset", stunMs: 0 });
    this.mc = null; this.form = 0; this.engagedAt = 0; this.enraged = false; this.warned = false; this.transformed = false;
    this.invulnUntil = 0; this.lastHp = -1; this.dead = false; this.nextAt = 0; this.nextTideAt = 0; this.recent = []; this.cdUntil = {};
  }
  /** เลือดถึง 0: อมตะอยู่ = คืนเลือด · ยังไม่เปลี่ยนร่าง = หยุดที่ 30% (ดาเมจก้อนเดียวข้ามร่างไม่ได้) · ร่าง 2 = ตายจริง */
  override onZero(boss: BossBody, now: number): boolean {
    if (this.dead) return false;
    if (now < this.invulnUntil) { boss.hp = Math.max(1, this.lastHp > 0 ? this.lastHp : boss.maxHp); this.mh.setBossHp(boss.hp, boss.maxHp); return true; }
    if (!this.transformed) { boss.hp = Math.max(1, Math.floor((boss.maxHp * this.mkc.formAtPct) / 100)); this.lastHp = boss.hp; this.mh.setBossHp(boss.hp, boss.maxHp); return true; }
    this.dead = true;
    if (this.mc) { this.mh.broadcast({ t: "boss_skill_cancel", boss: boss.id, skill: this.mc.skill, reason: "reset", stunMs: 0 }); this.mc = null; }
    return false;
  }

  /** เวลาที่บอสคลั่ง (ms ของ server · 0 = ยังไม่เริ่มสู้) */
  enrageAt(): number { return this.engagedAt ? this.engagedAt + this.tier.enrageSec * 1000 : 0; }
  isEnraged(): boolean { return this.enraged; }

  override tick(boss: BossBody, now: number) {
    if (this.dead) return;
    const targets = this.mh.targets();
    if (!this.engagedAt) {
      if (!targets.length) return;
      this.engagedAt = now; this.nextAt = now + this.mkc.firstCastMs; this.lastHp = boss.hp;
      this.mh.broadcast({ t: "boss_element", boss: boss.id, element: this.element, at: now });
    }
    // เลือดที่ลดตั้งแต่ tick ก่อน: อมตะ = คืน · บัวบานกลืนแสง = นับเกจหยุด
    if (this.lastHp < 0) this.lastHp = boss.hp;
    const drop = this.lastHp - boss.hp;
    if (drop > 0) {
      if (now < this.invulnUntil) { boss.hp = Math.min(boss.maxHp, boss.hp + drop); this.mh.setBossHp(boss.hp, boss.maxHp); }
      else if (this.mc?.plan.extra.drain && now - this.mc.startAt >= this.mc.plan.extra.drain.from) this.mc.gauge += drop;
    }
    this.lastHp = boss.hp;
    // คลั่ง
    const enr = this.enrageAt();
    if (!this.warned && now >= enr - 60_000) { this.warned = true; this.mh.broadcast({ t: "notice", text: `${this.nm}จะคลั่งในอีก 1 นาที (ดาเมจ ×${this.mkc.enrageMul})` }); }
    if (!this.enraged && now >= enr) { this.enraged = true; this.mh.broadcast({ t: "notice", text: `${this.nm}คลั่งแล้ว! ดาเมจ ×${this.mkc.enrageMul}` }); }
    // เปลี่ยนร่างที่ 30% ครั้งเดียว
    if (!this.transformed && boss.hp <= (boss.maxHp * this.mkc.formAtPct) / 100) { this.transform(boss, targets, now); return; }
    if (!targets.length) {   // ทุกคนสลบ/ออก: หยุดร่าย รอ
      if (this.mc) { this.mh.broadcast({ t: "boss_skill_cancel", boss: boss.id, skill: this.mc.skill, reason: "reset", stunMs: 0 }); this.mc = null; }
      this.nextAt = Math.max(this.nextAt, now + this.mkc.firstCastMs);
      return;
    }
    if (this.mc) { this.step(boss, targets, now); return; }
    if (now < this.nextAt) return;
    if (this.form > 0 && this.tier.tideMs > 0 && now >= this.nextTideAt) { this.nextTideAt = now + this.tier.tideMs; this.mkCast(boss, "mk_tide", targets, now); return; }
    const id = this.pick(boss, targets, now);
    if (!id) { this.follow(boss, targets, now); return; }
    this.mkCast(boss, id, targets, now);
  }

  // ---------- AI ----------
  private feet(boss: BossBody) { return { x: boss.x * TILE + TILE / 2, y: boss.y * TILE + TILE / 2 + this.mkc.bossOffsetY }; }
  private dist(boss: BossBody, p: BossTarget): number { const f = this.feet(boss); return pd(p.px, p.py, f.x, f.y, this.mkc.planeY); }
  private nearest(boss: BossBody, ts: BossTarget[]): BossTarget { return ts.reduce((a, p) => (this.dist(boss, p) < this.dist(boss, a) ? p : a), ts[0]); }
  private farthest(boss: BossBody, ts: BossTarget[]): BossTarget { return ts.reduce((a, p) => (this.dist(boss, p) > this.dist(boss, a) ? p : a), ts[0]); }
  /** เลือกท่า: ท่าของร่างนี้ที่พ้นคูลดาวน์ · ท่าเดิมไม่เกิน 2 ครั้งติด · ท่าประชิดต้องมีคนอยู่ในระยะ (ไม่ฟาดลม) · สุ่มตามน้ำหนัก */
  private pick(boss: BossBody, ts: BossTarget[], now: number): string | null {
    const near = this.dist(boss, this.nearest(boss, ts)), pool: { id: string; w: number }[] = [];
    const two = this.recent.length >= 2 && this.recent[this.recent.length - 1] === this.recent[this.recent.length - 2] ? this.recent[this.recent.length - 1] : "";
    for (const id of this.mkc.forms[Math.min(this.form, this.mkc.forms.length - 1)].skills) {
      const sp = BOSS_SKILL[id]?.spec as Record<string, unknown> | undefined;
      if (!sp || id === two || now < (this.cdUntil[id] ?? 0)) continue;
      const w = Number(sp.weight ?? 1);
      if (!(w > 0)) continue;
      if (sp.melee && near > Number(sp.radius ?? 200) * 0.95) continue;
      pool.push({ id, w });
    }
    if (!pool.length) return null;
    let r = Math.random() * pool.reduce((a, s) => a + s.w, 0);
    for (const s of pool) { r -= s.w; if (r <= 0) return s.id; }
    return pool[pool.length - 1].id;
  }
  /** ว่าง: เดินช้าตามแทงค์ (คนที่บอสเล็ง · ไม่มี = ใกล้สุด) เมื่อห่างเกิน followTiles ช่อง · ยังไม่มีท่าเดิน (client ใช้ท่ายืนเลื่อนตัว) */
  private follow(boss: BossBody, ts: BossTarget[], now: number) {
    const agId = this.mh.aggro?.() ?? null, tank = ts.find((p) => p.id === agId) ?? this.nearest(boss, ts);
    if (this.dist(boss, tank) > this.mkc.followTiles * TILE) {
      if (now >= this.nextPathAt) { this.nextPathAt = now + 300; this.mh.walkTo?.(Math.floor(tank.px / TILE), Math.floor(tank.py / TILE), this.mkc.walkMsPerTile[Math.min(1, this.form)], now); }
    } else this.mh.stopBoss?.(now);
    this.nextAt = now + 200;
  }

  /** เริ่มท่า id (ล็อกเป้า/จุดสุ่มด้วย seed แล้วส่งแผนให้ทุกคน) */
  private mkCast(boss: BossBody, id: string, ts: BossTarget[], now: number) {
    const sk = BOSS_SKILL[id];
    if (!sk || !ts.length) { this.nextAt = now + 200; return; }
    this.mh.stopBoss?.(now);
    const bx = boss.x * TILE + TILE / 2, by = boss.y * TILE + TILE / 2, near = this.nearest(boss, ts), far = this.farthest(boss, ts);
    const seed = ((Date.now() ^ (++this.seeds * 2654435761)) >>> 0) || 1;
    const plan = planBossCast(id, {
      bx, by, tx: near.px, ty: near.py, rnd: mulberry32(seed), element: this.element, others: ts.map((p) => ({ x: p.px, y: p.py })), ids: ts.map((p) => p.id),
      near: { x: near.px, y: near.py }, far: { x: far.px, y: far.py }, walk: this.mh.walk ? (x, y) => this.mh.walk!(x, y) : undefined,
      bossWalk: this.mh.bossWalk ? (x, y) => this.mh.bossWalk!(x, y) : undefined, speed: this.form > 0 ? this.mkc.form2.speed : 1, bossMaxHp: boss.maxHp, form: this.form,
    }, this.mkc);
    if (sk.cd < 900) this.cdUntil[id] = now + sk.cd * 1000 * (this.form > 0 ? this.mkc.form2.cdMul : 1);
    this.recent.push(id); if (this.recent.length > 4) this.recent.shift();
    this.mc = { skill: id, startAt: now, seed, plan, judged: new Set(), acts: new Set(), special: new Set(), endAt: now + plan.durMs, nextPull: 0, drainN: 0, gauge: 0, lastCutSent: 0 };
    this.mh.broadcast({ t: "boss_skill_start", boss: boss.id, skill: id, name: sk.th, startAt: now, srvNow: now, seed, plan, element: this.element, form: this.form });
  }

  /** คำรามคืนร่าง: ตัดท่า · ฟื้น 5% · อมตะ 3 วิ · ผลักทุกคน 3 ช่อง · ร่าง 2 (สลับภาพ) · สระท่วมลานรอบแรกหลัง tideFirstMs */
  private transform(boss: BossBody, ts: BossTarget[], now: number) {
    this.transformed = true;
    if (this.mc) { this.mh.broadcast({ t: "boss_skill_cancel", boss: boss.id, skill: this.mc.skill, reason: "form", stunMs: 0 }); this.mc = null; }
    this.mh.stopBoss?.(now);
    const R = this.mkc.roar;
    boss.hp = Math.min(boss.maxHp, boss.hp + Math.round((boss.maxHp * R.healPct) / 100)); this.lastHp = boss.hp; this.mh.setBossHp(boss.hp, boss.maxHp);
    this.invulnUntil = now + R.invulnMs;
    this.form = 1;
    this.mh.broadcast({ t: "boss_form", boss: boss.id, form: 1, hp: boss.hp, maxHp: boss.maxHp, at: now, transformMs: 0 });
    const f = this.feet(boss);
    for (const p of ts) this.mh.knock?.(p.id, f.x, f.y, R.knockTiles, now);
    this.nextTideAt = now + this.mkc.tideFirstMs;
    this.mkCast(boss, "mk_roar", ts, now);
    const rc = this.mc as MkCast | null;
    if (rc) rc.endAt = Math.max(rc.endAt, this.invulnUntil);
  }

  /** ตัวคูณดาเมจตอนนี้: ระดับ × ร่าง 2 (ท่าที่แพ็กให้เป็น % HP ตรงตัวไม่คูณร่าง) × คลั่ง */
  dmgMulOf(skill: string): number {
    const fixed = !!(BOSS_SKILL[skill]?.spec as Record<string, unknown> | undefined)?.fixed;
    return (this.mkc.dmgMul ?? 1) * (this.form > 0 && !fixed ? this.mkc.form2.dmgMul : 1) * (this.enraged ? this.mkc.enrageMul : 1);
  }
  /** ตีผู้เล่น 1 ครั้ง (ดาเมจ % เลือดสูงสุด × ตัวคูณ) + ผลเสริม + ผลัก · คืนเลือดที่เสียจริง */
  private hit(boss: BossBody, c: MkCast, p: BossTarget, pct: number, fx: string | undefined, shape: number, at: number, now: number): number {
    const sk = BOSS_SKILL[c.skill], dmg = bossHitDamage(p.maxHp, pct * this.dmgMulOf(c.skill));
    const before = p.hp, hp = this.mh.hurt(p.id, dmg, `${this.nm} ใช้ ${sk.th}`, now);
    p.hp = hp;
    if (hp > 0 && c.plan.extra.knock && this.mh.knock) this.mh.knock(p.id, c.plan.extra.bx ?? p.px, c.plan.extra.by ?? p.py, c.plan.extra.knock, now);
    if (hp > 0 && fx) for (const f of fx.split("+")) this.mh.status?.(p.id, f, now);
    this.mh.broadcast({ t: "boss_skill_hit", boss: boss.id, skill: c.skill, id: p.id, dmg, hp, shape, at });
    return Math.max(0, before - hp);
  }

  private step(boss: BossBody, ts: BossTarget[], now: number) {
    const c = this.mc!, el = now - c.startAt, ex = c.plan.extra, PY = this.mkc.planeY;
    // บัวบานกลืนแสง: ดาเมจถึงเกจ = หยุดดูด (บอสชะงัก)
    if (ex.cutNeed && ex.drain) {
      if (c.gauge >= ex.cutNeed) {
        const stun = ex.stunMs ?? 1200;
        this.mh.broadcast({ t: "boss_skill_cancel", boss: boss.id, skill: c.skill, reason: "cut", stunMs: stun });
        this.mc = null; this.nextAt = now + stun + this.mkc.gapMs2;
        return;
      }
      if (el >= ex.drain.from && now - c.lastCutSent >= 200) { c.lastCutSent = now; this.mh.broadcast({ t: "boss_cut", boss: boss.id, gauge: Math.min(c.gauge, ex.cutNeed), need: ex.cutNeed }); }
    }
    // รูปทรงตามแผน (เวลาโดนของแต่ละจังหวะ)
    c.plan.shapes.forEach((sh, si) => sh.hits.forEach((h, hi) => {
      const key = `${si}:${hi}`;
      if (this.mc !== c || c.judged.has(key) || el < h.at) return;
      c.judged.add(key);
      for (const p of ts) { if (this.mc !== c) return; if (p.hp > 0 && inBossShape(sh.shape, p.px, p.py)) this.hit(boss, c, p, h.pct, sh.fx, si, h.at, now); }
    }));
    if (this.mc !== c) return;
    // ตะครุบ: บอสกระโดดไปจุดลง
    ex.acts?.forEach((a, i) => { if (el >= a.at && !c.acts.has(i)) { c.acts.add(i); if (a.k === "jump" && a.x !== undefined && a.y !== undefined) this.mh.moveBoss?.(a.x, a.y, a.ms ?? 400, now); } });
    // วังน้ำวน: ดูดเข้าจุดกลางทีละช่องตามรอบ (แรงคงที่ · ช่องถัดไปเดินไม่ได้ = ไม่ขยับ)
    if (ex.pull && el >= ex.pull.from && el < ex.pull.to && now >= c.nextPull) {
      c.nextPull = now + ex.pull.stepMs;
      const P = ex.pull;
      for (const p of ts) { const d = pd(p.px, p.py, P.x, P.y, PY); if (d > P.r0 && d <= P.r) this.mh.drag?.(p.id, P.x, P.y, now); }
    }
    // คำสาป: ระเบิดรอบคนที่โดนสาป (ตำแหน่งตอนระเบิด) · คนที่อยู่ในวงโดน pct × จำนวนคนในวง
    if (ex.curse && el >= ex.curse.at && !c.special.has("curse")) {
      c.special.add("curse");
      const K = ex.curse;
      for (const id of K.ids) {
        const t = ts.find((p) => p.id === id);
        if (!t) continue;
        const inR = ts.filter((q) => q.hp > 0 && pd(q.px, q.py, t.px, t.py, PY) < K.r);
        for (const q of inR) { if (this.mc !== c) return; this.hit(boss, c, q, K.pct * inR.length, K.fx, 0, K.at, now); }
      }
    }
    // สระท่วมลาน: นอกใบบัว หรือใบบัวที่มีคนเกิน cap (จม) = โดน
    if (ex.tide && el >= ex.tide.at && !c.special.has("tide")) {
      c.special.add("tide");
      const W = ex.tide, on = ts.map((p) => W.pads.findIndex((z) => pd(p.px, p.py, z.x, z.y, PY) <= z.r));
      const cnt = W.pads.map((_z, i) => on.filter((x) => x === i).length);
      ts.forEach((p, i) => { if (this.mc === c && p.hp > 0 && (on[i] < 0 || cnt[on[i]] > W.cap)) this.hit(boss, c, p, W.pct, undefined, 0, W.at, now); });
    }
    // บัวบานกลืนแสง: ดูดเลือดทุกคนทุก tickMs · บอสฟื้นเท่าที่ดูดได้จริง
    if (ex.drain) {
      const D = ex.drain, n = Math.round((D.to - D.from) / Math.max(1, D.tickMs));
      while (this.mc === c && c.drainN < n && el >= D.from + c.drainN * D.tickMs) {
        c.drainN++;
        let got = 0;
        for (const p of ts) if (p.hp > 0) got += this.hit(boss, c, p, D.pct, undefined, 0, D.from + (c.drainN - 1) * D.tickMs, now);
        if (got > 0 && boss.hp > 0) { boss.hp = Math.min(boss.maxHp, boss.hp + got); this.lastHp = boss.hp; this.mh.setBossHp(boss.hp, boss.maxHp); }
      }
    }
    if (this.mc === c && now >= c.endAt) { this.mc = null; this.nextAt = now + (this.form > 0 ? this.mkc.gapMs2 : this.mkc.gapMs); }
  }
}

/** สร้างตัวควบคุมตามชุดบอส (พญามกรบัว = MakaraFight · อื่น ๆ = BossFight เดิม) */
export function newBossFight(host: BossHost, name: string, cfg: BossConfig): BossFight {
  return isMakaraCfg(cfg) ? new MakaraFight(host, name, cfg) : new BossFight(host, name, cfg);
}
