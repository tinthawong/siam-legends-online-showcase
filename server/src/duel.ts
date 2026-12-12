// เอนจินดวล PVP 1 ต่อ 1 (คลาสล้วน · MapRoom ต่อกับผู้เล่นจริงผ่าน DuelActor) — กติกาที่ shared/pvpConfig.ts · เอกสาร docs/pvp.md
// ไม่แตะเลือด/EXP/ของจริง: ใช้ "เลือดดวล" ในเอนจินเอง · ผู้ส่งคำสั่งคือผู้เล่นของ socket เสมอ · ระยะ/คูลดาวน์/สถานะตรวจที่ server ทุกครั้ง
import {
  DUEL_CHALLENGE_RANGE, DUEL_COUNTDOWN_MS, DUEL_INVITE_TTL_MS, DUEL_LEAVE_RANGE, DUEL_MAX_MS, DUEL_MELEE_RANGE, DUEL_RANGED_RANGE, DUEL_RATE,
  ELO_START, PVP_ENABLED, PVP_MIN_LEVEL, eloUpdate, type DuelEndReason, type DuelErrorCode, type DuelResult,
} from "../../shared/pvpConfig";
import { physicalAttack, PVP_MIN_HIT_PCT } from "../../shared/game";
import type { ServerMsg } from "../../shared/protocol";

export interface DuelCombat { maxHp: number; atk: number; hit: number; crit: number; flee: number; defPct: number; defBonus: number; perfectDodge?: number; aspdMs: number; ranged: boolean; noMiss?: boolean }   // noMiss = สายเวทตีโดน 100%
export interface DuelActor { id: string; userId: string; name: string; level: number; x: number; y: number; dead: boolean; busy?: boolean }
export interface PvpStore {
  rating(userId: string): Promise<number | null>;
  /** บันทึกผล + คะแนนใหม่ของทั้งคู่ (ไม่มีตาราง = ไม่ทำอะไร) */
  record(a: { userId: string; rating: number; result: DuelResult }, b: { userId: string; rating: number; result: DuelResult }, now: number): Promise<void>;
}
export interface DuelDeps {
  now(): number;
  byId(id: string): DuelActor | undefined;
  byName(name: string): DuelActor | undefined;
  busy?(a: DuelActor): boolean;
  combat(a: DuelActor): DuelCombat;
  send(id: string, msg: ServerMsg): void;
  store?: PvpStore;
  rng?: () => number;
}
interface Duel { id: number; ua: string; ub: string; a: string; b: string; phase: "invite" | "countdown" | "fight"; created: number; fightAt: number; endAt: number; hp: Record<string, number>; max: Record<string, number>; next: Record<string, number>; ended: boolean }
const isDuelOver = (d: Duel) => d.ended;

export class DuelEngine {
  private duels = new Map<number, Duel>();
  private byActor = new Map<string, Duel>();
  private rate = new Map<string, number[]>();
  private seq = 0;
  constructor(private deps: DuelDeps, private opts: { enabled?: boolean } = {}) {}
  isEnabled() { return this.opts.enabled ?? PVP_ENABLED; }
  activeCount() { return this.duels.size; }
  inDuel(id: string) { return this.byActor.has(id); }
  /** อีกฝ่ายของผู้เล่นนี้ในดวลที่กำลังสู้อยู่ (ไว้ให้ระบบอื่นรู้ เช่นแสดงชื่อ) */
  opponentOf(id: string): string | null { const d = this.byActor.get(id); return d && d.phase !== "invite" ? (d.a === id ? d.b : d.a) : null; }

  private err(id: string, code: DuelErrorCode): DuelErrorCode { this.deps.send(id, { t: "duel_error", code }); return code; }
  private limited(id: string): boolean {
    const now = this.deps.now(), hist = (this.rate.get(id) ?? []).filter((t) => now - t < DUEL_RATE.windowMs);
    if (hist.length >= DUEL_RATE.max) { this.rate.set(id, hist); return true; }
    hist.push(now); this.rate.set(id, hist); return false;
  }
  private isBusy(a: DuelActor) { return this.deps.busy ? this.deps.busy(a) : !!a.busy; }
  private dist(a: DuelActor, b: DuelActor) { return Math.hypot(a.x - b.x, a.y - b.y); }

  // ---------------- ท้า / ตอบ ----------------
  request(id: string, name: unknown): DuelErrorCode | null {
    if (!this.isEnabled()) return this.err(id, "DISABLED");
    const me = this.deps.byId(id); if (!me) return null;
    if (me.dead) return this.err(id, "DEAD");
    if (typeof name !== "string" || !name.trim() || name.length > 32) return this.err(id, "BAD_REQUEST");
    if (this.limited(id)) return this.err(id, "RATE_LIMITED");
    const you = this.deps.byName(name.trim());
    if (!you || you.dead || this.isBusy(you)) return this.err(id, "NOT_FOUND");
    if (you.id === me.id) return this.err(id, "SELF");
    if (me.level < PVP_MIN_LEVEL || you.level < PVP_MIN_LEVEL) return this.err(id, "LEVEL");
    if (this.byActor.has(me.id)) return this.err(id, "BUSY_ME");
    if (this.byActor.has(you.id)) return this.err(id, "BUSY_THEM");
    if (this.dist(me, you) > DUEL_CHALLENGE_RANGE) return this.err(id, "TOO_FAR");
    const now = this.deps.now();
    const d: Duel = { id: ++this.seq, ua: me.userId, ub: you.userId, a: me.id, b: you.id, phase: "invite", created: now, fightAt: 0, endAt: 0, hp: {}, max: {}, next: {}, ended: false };
    this.duels.set(d.id, d); this.byActor.set(me.id, d); this.byActor.set(you.id, d);
    this.deps.send(you.id, { t: "duel_invite", from: me.name, ttlMs: DUEL_INVITE_TTL_MS });
    return null;
  }

  respond(id: string, accept: unknown): DuelErrorCode | null {
    if (!this.isEnabled()) return this.err(id, "DISABLED");
    const d = this.byActor.get(id);
    if (!d || d.phase !== "invite" || d.b !== id) return this.err(id, "NO_DUEL");   // ตอบได้เฉพาะผู้ถูกท้า
    if (accept !== true) { this.finish(d, null, "declined"); return null; }
    const A = this.deps.byId(d.a), B = this.deps.byId(d.b);
    if (!A || !B || A.dead || B.dead || this.isBusy(A) || this.isBusy(B)) { this.finish(d, null, "left"); return null; }
    if (this.dist(A, B) > DUEL_CHALLENGE_RANGE) { this.finish(d, null, "far"); return null; }
    const now = this.deps.now();
    for (const x of [A, B]) { const c = this.deps.combat(x); d.max[x.id] = d.hp[x.id] = Math.max(1, c.maxHp); d.next[x.id] = 0; }
    d.phase = "countdown"; d.fightAt = now + DUEL_COUNTDOWN_MS; d.endAt = d.fightAt + DUEL_MAX_MS;
    this.push(d);
    return null;
  }

  // ---------------- ตี / ยอมแพ้ ----------------
  attack(id: string): DuelErrorCode | null {
    if (!this.isEnabled()) return this.err(id, "DISABLED");
    const d = this.byActor.get(id);
    if (!d || d.phase === "invite") return this.err(id, "NO_DUEL");
    const now = this.deps.now();
    if (d.phase === "countdown") { if (now < d.fightAt) return this.err(id, "NOT_STARTED"); d.phase = "fight"; }
    const A = this.deps.byId(id), foeId = d.a === id ? d.b : d.a, B = this.deps.byId(foeId);
    if (!A || !B) { this.finish(d, id === d.a ? d.b : d.a, "left"); return null; }
    if (A.dead) return this.err(id, "DEAD");
    const ca = this.deps.combat(A), cb = this.deps.combat(B);
    if (this.dist(A, B) > (ca.ranged ? DUEL_RANGED_RANGE : DUEL_MELEE_RANGE) + 0.5) return this.err(id, "OUT_OF_RANGE");
    if (now < (d.next[id] ?? 0)) return this.err(id, "COOLDOWN");
    d.next[id] = now + Math.max(300, ca.aspdMs);
    const r = physicalAttack({ atk: ca.atk, hit: ca.hit, crit: ca.crit, noMiss: ca.noMiss, minHit: PVP_MIN_HIT_PCT }, { flee: cb.flee, defPct: cb.defPct, defBonus: cb.defBonus, perfectDodge: cb.perfectDodge }, this.deps.rng);
    d.hp[foeId] = Math.max(0, d.hp[foeId] - r.dmg);
    for (const x of [id, foeId]) this.deps.send(x, { t: "duel_hit", byMe: x === id, dmg: r.dmg, crit: r.crit, miss: r.miss, myHp: d.hp[x], oppHp: d.hp[x === id ? foeId : id] });
    if (d.hp[foeId] <= 0) this.finish(d, id, "ko");
    return null;
  }

  forfeit(id: string) { const d = this.byActor.get(id); if (d && d.phase !== "invite") this.finish(d, d.a === id ? d.b : d.a, "forfeit"); else if (d) this.finish(d, null, "declined"); }
  /** ผู้เล่นออก/วาป: ดวลที่เริ่มแล้ว = ผู้ออกแพ้ · คำเชิญ = ยกเลิก */
  leave(id: string) { const d = this.byActor.get(id); if (!d) return; if (d.phase === "invite") this.finish(d, null, "left"); else this.finish(d, d.a === id ? d.b : d.a, "left"); }

  /** เรียกเป็นระยะ: คำเชิญหมดอายุ · ดวลหมดเวลา (ใครเลือดเหลือ % มากกว่าชนะ) · ห่าง/สลบ */
  sweep() {
    const now = this.deps.now();
    for (const d of [...this.duels.values()]) {
      if (isDuelOver(d)) continue;
      if (d.phase === "invite") { if (now - d.created >= DUEL_INVITE_TTL_MS) this.finish(d, null, "expired"); continue; }
      const A = this.deps.byId(d.a), B = this.deps.byId(d.b);
      if (!A || !B) { this.finish(d, !A && B ? d.b : !B && A ? d.a : null, "left"); continue; }
      if (A.dead !== B.dead) { this.finish(d, A.dead ? d.b : d.a, "dead"); continue; }
      if (A.dead && B.dead) { this.finish(d, null, "dead"); continue; }
      if (this.dist(A, B) > DUEL_LEAVE_RANGE) { this.finish(d, null, "far"); continue; }
      if (d.phase === "countdown" && now >= d.fightAt) d.phase = "fight";
      if (d.phase === "fight" && now >= d.endAt) {
        const pa = d.hp[d.a] / d.max[d.a], pb = d.hp[d.b] / d.max[d.b];
        this.finish(d, Math.abs(pa - pb) < 1e-9 ? null : pa > pb ? d.a : d.b, "timeout");
      }
    }
  }

  // ---------------- ภายใน ----------------
  private push(d: Duel) {
    const A = this.deps.byId(d.a), B = this.deps.byId(d.b); if (!A || !B) return;
    const now = this.deps.now();
    const view = (me: DuelActor, foe: DuelActor) => ({ t: "duel_state", phase: d.phase === "invite" ? "countdown" : d.phase, opponent: foe.name, myHp: d.hp[me.id], myMax: d.max[me.id], oppHp: d.hp[foe.id], oppMax: d.max[foe.id], startsInMs: Math.max(0, d.fightAt - now), endsInMs: Math.max(0, d.endAt - now) } as const);
    this.deps.send(A.id, view(A, B)); this.deps.send(B.id, view(B, A));
  }
  private finish(d: Duel, winner: string | null, reason: DuelEndReason) {
    if (d.ended) return;
    d.ended = true;
    this.duels.delete(d.id);
    for (const id of [d.a, d.b]) { if (this.byActor.get(id) === d) this.byActor.delete(id); }
    const started = d.phase !== "invite";
    for (const id of [d.a, d.b]) {
      const result: DuelResult = winner === null ? "draw" : winner === id ? "win" : "lose";
      this.deps.send(id, { t: "duel_end", result: started ? result : "draw", reason });
    }
    if (started && reason !== "declined" && reason !== "expired") void this.recordResult(d, winner);
  }
  private async recordResult(d: Duel, winner: string | null) {
    const store = this.deps.store; if (!store) return;
    try {
      const ua = d.ua, ub = d.ub;   // จำรหัสบัญชีไว้ตอนท้า: ฝ่ายที่ออกจากห้องไปแล้ว (แพ้เพราะออก) ก็ยังบันทึกผลได้
      const ra = (await store.rating(ua)) ?? ELO_START, rb = (await store.rating(ub)) ?? ELO_START;
      const score = winner === null ? 0.5 : winner === d.a ? 1 : 0;
      const n = eloUpdate(ra, rb, score);
      await store.record({ userId: ua, rating: n.a, result: score === 1 ? "win" : score === 0 ? "lose" : "draw" }, { userId: ub, rating: n.b, result: score === 0 ? "win" : score === 1 ? "lose" : "draw" }, this.deps.now());
    } catch (e) { console.error("duel record failed", e); }
  }
}
