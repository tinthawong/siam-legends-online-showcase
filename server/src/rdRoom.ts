// สนามดวล 1v1 (ห้องแยก "<duel-N>^<inst>" ต่อ 1 แมตช์) — ตรรกะยก/เวลา/ผลล้วน ๆ · MapRoom ต่อกับผู้เล่นจริงผ่าน RdHost
// best of 3 · ยกละ 90 วิ · นับ 3 วิก่อนเริ่มทุกยก (ตีกันไม่ได้) · เลือดหมด = แพ้ยก (K.O.) · หมดเวลา = เลือด % มากกว่าชนะ เท่ากัน = เสมอ (ไม่นับ)
// ต้นยก: ฟื้น + เลือด/SP เต็ม + ล้างบัฟ/ดีบัฟ + กลับจุดเกิด red/blue · ยาใช้ได้ยกละ 5 ขวด · หลุดเกม 30 วิแล้วไม่กลับ = แพ้แมตช์
import {
  RD_COUNT_MS, RD_DISCONNECT_MS, RD_END_BACK_MS, RD_JOIN_WAIT_MS, RD_KO_SLOW_MS, RD_POTIONS, RD_ROUND_GAP_MS, RD_ROUND_MS, rdMatchOver, rdTimeUpWinner,
} from "../../shared/duelRanked";
import type { RdMatch, RdStats, ServerMsg } from "../../shared/protocol";

export type RdSideId = "red" | "blue";
export interface RdFighter { id: string; userId: string; name: string; hp: number; maxHp: number; dead: boolean }
export interface RdResultRow { d: { points: number; tokens: number; tierBefore: number; tierAfter: number; streak: number }; s: { points: number; tokens: number } }
export interface RdHost {
  now(): number;
  /** ผู้เล่นของ uid ที่อยู่ในห้องตอนนี้ */
  fighter(uid: string): RdFighter | undefined;
  send(f: RdFighter, m: ServerMsg): void;
  /** ต้นยก: ฟื้น/เลือด SP เต็ม/ล้างบัฟ/เก็บผีที่เรียก/หยุดเป้าหมาย แล้ววางที่จุดเกิดฝั่งนั้น */
  roundReset(f: RdFighter, side: RdSideId): void;
  /** ส่งผลให้ ChatHub บันทึกแต้ม (null = ไม่มีสิทธิ์ตัดสิน เช่น ChatHub รีสตาร์ต) */
  result(winnerUid: string | null, score: string, reason: string, stats: Record<string, RdStats>): Promise<Record<string, RdResultRow> | null>;
  /** ไม่มีใครมาเลย = ปลดสิทธิ์ห้อง */
  cancel(): void;
  /** จบแมตช์: ส่งกลับจุดเดิมก่อนเข้าดวล */
  sendBack(f: RdFighter): void;
}
type Phase = "wait" | "count" | "fight" | "gap" | "done";

export class RdRoom {
  ph: Phase = "wait";
  round = 0;
  wins = { red: 0, blue: 0 };
  endsAt = 0;
  private openedAt: number;
  private disc = new Map<string, number>();
  private pots = new Map<string, number>();
  readonly stats: Record<string, RdStats>;
  private sentSig = "";
  private sentAt = 0;
  private backAt = 0;
  private sentBack = new Set<string>();
  private finishing = false;
  winner: RdSideId | null = null;
  reason = "";

  constructor(readonly m: RdMatch, private h: RdHost) {
    this.openedAt = h.now();
    this.stats = { [m.red.uid]: { dmg: 0, crits: 0, pots: 0 }, [m.blue.uid]: { dmg: 0, crits: 0, pots: 0 } };
  }
  sideOf(uid: string): RdSideId | null { return uid === this.m.red.uid ? "red" : uid === this.m.blue.uid ? "blue" : null; }
  private uidOf(s: RdSideId) { return s === "red" ? this.m.red.uid : this.m.blue.uid; }
  private f(s: RdSideId) { return this.h.fighter(this.uidOf(s)); }
  /** สองคนนี้ตีกันได้ตอนนี้ไหม (ช่วงต่อสู้เท่านั้น · เฉพาะคู่ดวล) */
  canHit(a: string, b: string): boolean {
    if (this.ph !== "fight") return false;
    const sa = this.sideOf(a), sb = this.sideOf(b);
    return !!sa && !!sb && sa !== sb;
  }
  /** ใช้ยาได้ไหม (ช่วงนับถอยหลัง/ต่อสู้ · เหลือในยกนี้) */
  potionOk(uid: string): boolean { return (this.ph === "fight" || this.ph === "count") && (this.pots.get(uid) ?? 0) > 0; }
  potionUsed(uid: string) { this.pots.set(uid, Math.max(0, (this.pots.get(uid) ?? 0) - 1)); const s = this.stats[uid]; if (s) s.pots++; this.push(true); }
  onHit(uid: string, dmg: number, crit: boolean) { const s = this.stats[uid]; if (!s || dmg <= 0) return; s.dmg += dmg; if (crit) s.crits++; }
  get busy(): boolean { return this.ph !== "done"; }
  /** ล้มในยกนี้ (บันทึกตอนโดนตีล้ม ไม่พึ่งการเช็ก dead ใน tick เพราะหลุดแล้วตัวถูกฟื้นทันที) */
  private koSet = new Set<string>();
  ko(uid: string) { if (this.ph === "fight") this.koSet.add(uid); }

  /** ผู้เล่นเข้าห้อง (ครั้งแรก/กลับมาหลังหลุด) */
  joined(uid: string) {
    this.disc.delete(uid);
    const f = this.h.fighter(uid);
    if (f) { this.sentSig = ""; this.push(true); }
    if (this.ph === "done" && f && this.backAt && this.h.now() >= this.backAt) this.back(f);
  }
  left(uid: string) { if (this.ph !== "done") this.disc.set(uid, this.h.now()); }

  tick() {
    const now = this.h.now();
    if (this.ph === "done") {
      if (this.backAt && now >= this.backAt) for (const s of ["red", "blue"] as const) { const f = this.f(s); if (f) this.back(f); }
      return;
    }
    const r = this.f("red"), b = this.f("blue");
    // หลุดเกิน 30 วิ = แพ้แมตช์ (ทั้งคู่หลุด = คนที่หลุดก่อนแพ้)
    if (this.ph !== "wait") {
      const late = (["red", "blue"] as const).filter((s) => !this.f(s) && now - (this.disc.get(this.uidOf(s)) ?? now) >= RD_DISCONNECT_MS);
      if (late.length) { const loser = late.length === 2 ? (this.disc.get(this.m.red.uid)! <= this.disc.get(this.m.blue.uid)! ? "red" : "blue") : late[0]; void this.finish(loser === "red" ? "blue" : "red", "อีกฝ่ายหลุดเกม"); return; }
    }
    if (this.ph === "wait") {
      if (r && b) { this.startRound(1); return; }
      if (now - this.openedAt >= RD_JOIN_WAIT_MS) {
        if (!r && !b) { this.ph = "done"; this.reason = "ไม่มีใครเข้าสนาม"; this.h.cancel(); return; }
        void this.finish(r ? "red" : "blue", "อีกฝ่ายไม่เข้าสนาม"); return;
      }
    } else if (this.ph === "count") {
      if (now >= this.endsAt) { this.ph = "fight"; this.endsAt = now + RD_ROUND_MS; this.banner("start"); }
    } else if (this.ph === "fight") {
      const rd = (!!r && r.dead) || this.koSet.has(this.m.red.uid), bd = (!!b && b.dead) || this.koSet.has(this.m.blue.uid);
      if (rd || bd) {
        const w: RdSideId | null = rd && bd ? null : rd ? "blue" : "red";
        if (w) this.wins[w]++;
        this.banner("ko", w ?? undefined);
        this.ph = "gap"; this.endsAt = now + RD_KO_SLOW_MS + RD_ROUND_GAP_MS;
      } else if (now >= this.endsAt) {
        const pct = (f: RdFighter | undefined) => (f ? f.hp / Math.max(1, f.maxHp) : 0);
        const w = rdTimeUpWinner(pct(r), pct(b));
        if (w) this.wins[w]++;
        this.banner(w ? "timeup" : "draw", w ?? undefined);
        this.ph = "gap"; this.endsAt = now + RD_ROUND_GAP_MS;
      }
    } else if (this.ph === "gap") {
      if (now >= this.endsAt) {
        const over = rdMatchOver(this.wins, this.round);
        if (over) { void this.finish(over === "draw" ? null : over, "จบการแข่งขัน"); return; }
        this.startRound(this.round + 1);
      }
    }
    this.push(false);
  }

  private startRound(n: number) {
    const now = this.h.now();
    this.round = n; this.ph = "count"; this.endsAt = now + RD_COUNT_MS; this.koSet.clear();
    for (const s of ["red", "blue"] as const) { this.pots.set(this.uidOf(s), RD_POTIONS); const f = this.f(s); if (f) this.h.roundReset(f, s); }
    this.banner("round");
    this.push(true);
  }
  private banner(kind: "round" | "start" | "ko" | "timeup" | "draw", winner?: RdSideId) {
    for (const s of ["red", "blue"] as const) { const f = this.f(s); if (f) this.h.send(f, { t: "rd_banner", kind, round: this.round, ...(winner ? { winner } : {}) }); }
  }
  /** สถานะให้ทั้งคู่ (เปลี่ยนเมื่อไหร่ส่งทันที · เลือดเปลี่ยนระหว่างต่อสู้ส่งไม่ถี่กว่า 150 ms) */
  push(force: boolean) {
    const now = this.h.now(), r = this.f("red"), b = this.f("blue");
    const hp = (f: RdFighter | undefined) => (f ? Math.round((Math.max(0, f.hp) / Math.max(1, f.maxHp)) * 1000) : 0);
    const H = { red: hp(r), blue: hp(b) };
    const sig = `${this.ph}|${this.round}|${this.wins.red}|${this.wins.blue}|${this.endsAt}|${H.red}|${H.blue}|${this.pots.get(this.m.red.uid)}|${this.pots.get(this.m.blue.uid)}`;
    if (sig === this.sentSig || (!force && now - this.sentAt < 150)) return;
    this.sentSig = sig; this.sentAt = now;
    for (const s of ["red", "blue"] as const) {
      const f = this.f(s);
      if (f) this.h.send(f, { t: "rd_state", m: this.m, side: s, ph: this.ph, round: this.round, wins: { ...this.wins }, endsAt: this.endsAt, now, hp: H, pots: this.pots.get(f.userId) ?? 0 });
    }
  }
  private async finish(w: RdSideId | null, reason: string) {
    if (this.finishing || this.ph === "done") return;
    this.finishing = true;
    this.ph = "done"; this.winner = w; this.reason = reason;
    this.push(true);
    let res: Record<string, RdResultRow> | null = null;
    try { res = await this.h.result(w ? this.uidOf(w) : null, `${this.wins.red}-${this.wins.blue}`, reason, this.stats); } catch { res = null; }
    this.backAt = this.h.now() + RD_END_BACK_MS;   // นับเวลาส่งกลับหลังได้ผลแล้ว (บันทึกช้า = ยังเห็นหน้าผลดวล)
    for (const s of ["red", "blue"] as const) {
      const f = this.f(s);
      if (!f) continue;
      const row = res?.[f.userId];
      this.h.send(f, { t: "rd_result", m: this.m, side: s, winner: w, reason, wins: { ...this.wins }, stats: this.stats, d: row?.d ?? null, points: row?.s.points ?? 0, tokens: row?.s.tokens ?? 0, backAt: this.backAt });
    }
  }
  private back(f: RdFighter) { if (this.sentBack.has(f.userId)) return; this.sentBack.add(f.userId); this.h.sendBack(f); }
}
