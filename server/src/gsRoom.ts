// สนามศึกชิงเมือง (ห้องแยก "guildwar-1^<inst>" ต่อ 1 แมตช์) · ตรรกะแมตช์ล้วน ๆ (ช่วงเวลา/ตัวสำรอง/สถิติ/รายงาน/ผล/ส่งกลับ)
// กติกาวัตถุ (ประตู/ป้อม/ศิลา/เวลาเกิด) อยู่ใน GsSim (shared/guildSiege.ts) · MapRoom ต่อกับผู้เล่น/มอนจริงผ่าน GsHost
// ช่วง: wait (รอเริ่ม startAt · ตีกันไม่ได้) → fight (20 นาที) → done (หน้าผล 15 วิ แล้วส่งกลับจุดเดิม)
import {
  GS_END_BACK_MS, GS_FORT, GS_FORTS, GS_MIN_START, GS_OBJ, GS_SUB_AFTER_MS, GsSim, gsMvpScore, gsOther, gsStructDmg, gsTimeUpWinner,
  type GsEvent, type GsFortKey, type GsPass, type GsPerks, type GsPlayerStat, type GsResult, type GsResultRow, type GsRoomState, type GsSide,
} from "../../shared/guildSiege";
import type { ServerMsg } from "../../shared/protocol";

export type GsStructKey = "outer" | "inner" | "stone";
/** รหัสมอนของสิ่งก่อสร้างในห้องศึก (client คลิกภาพใหญ่ = เล็งรหัสนี้ · ชนิดมอน gs_gate_outer / gs_gate_inner / gs_stone) */
export const GS_STRUCT_ID: Record<GsStructKey, string> = { outer: "gs_outer", inner: "gs_inner", stone: "gs_stone" };
/** ระยะที่ทหารยามเห็นฝ่ายบุกแล้วเริ่มไล่ (ช่อง) */
export const GS_GUARD_AGGRO = 8;
/** ช่องทางของ ChatHub ที่ห้องศึกเรียก (ChatHub ทำ · เรียกผ่าน stub แบบไม่ผูกชนิด) */
export interface GsHubApi {
  gsResult(r: GsResultReq): Promise<GsHubResult>;
  gsPerks(uid: string): Promise<GsPerks | null>;
  gsTax(uid: string, spent: number): Promise<unknown>;
  /** ห้องยังทำงานอยู่ (ทุก ~10 วิ ช่วงรอ/ต่อสู้) · present = คนในสนามแต่ละฝ่าย */
  gsAlive(inst: string, present: { red: number; blue: number }, info: GsAliveInfo): Promise<void>;
}
export type GsSpawnAt = "camp" | GsFortKey;
/** หน่วยในสนาม (ผู้เล่น/ทหารยาม) ที่ห้องแมพรายงานให้ · x,y = ช่อง */
export interface GsUnit { id: string; uid?: string; side: GsSide; x: number; y: number; dead: boolean }
/** ผลที่ ChatHub ตอบกลับ (เหรียญที่ให้จริงต่อ uid · MVP) · null = บันทึกไม่ได้ */
/** winner/reason = ที่ ChatHub บันทึกจริง (อาจทับผลของห้อง เช่น "rebuilt" / "late") · ไม่มี = ใช้ของห้อง */
export type GsHubResult = { coins: Record<string, number>; mvp: string | null; winner?: GsSide; reason?: string } | null;
export interface GsAliveInfo { roomAt: number; phase: "wait" | "fight" | "done" }
/** rebuilt = ห้องสร้างใหม่หลังเวลาเริ่ม (เซิร์ฟรีสตาร์ตกลางแมตช์ · GsSim เริ่มใหม่เลือดเต็ม) · endAt = เวลาจบจริงของแมตช์ (ms) · roomAt = เวลาสร้างห้อง (ms) */
export interface GsResultReq { inst: string; matchId: string; mode: "qual" | "siege"; winner: GsSide; reason: "stone" | "time" | "forfeit"; stats: GsPlayerStat[]; rebuilt: boolean; endAt: number; roomAt: number }
export interface GsHost {
  now(): number;
  /** ผู้เล่นของ uid ที่อยู่ในห้องตอนนี้ */
  here(uid: string): boolean;
  /** ผู้เล่น + ทหารยามทุกตัวในห้อง */
  units(): GsUnit[];
  send(uid: string, m: ServerMsg): void;
  broadcast(m: ServerMsg): void;
  /** ส่งผลให้ ChatHub (เหรียญ/MVP/เจ้าเมือง) · null = ChatHub ตอบว่าไม่รู้จักแมตช์ · ติดต่อไม่ได้ = throw */
  result(r: GsResultReq): Promise<GsHubResult>;
  /** แจ้ง ChatHub ว่าห้องยังทำงานอยู่ (ไม่รอผล) */
  alive(present: Record<GsSide, number>, info: GsAliveInfo): void;
  /** จบแมตช์: ส่งกลับจุดเดิมก่อนเข้าศึก */
  sendBack(uid: string): void;
  /** ฟื้นผู้เล่นที่ตายแล้ว ณ จุดเกิดที่เลือก (ค่ายฝ่ายตัวเอง/ป้อม) */
  respawn(uid: string, at: GsSpawnAt): void;
  /** ปืนใหญ่ป้อมยิงโดนหน่วย id (ดาเมจ 5% เลือดสูงสุด · ห้องแมพลงดาเมจเอง) */
  cannon(unitId: string, fort: GsFortKey, side: GsSide): void;
  /** เหตุการณ์วัตถุ (ประตูพัง = เอาสิ่งก่อสร้างออก/ปลดช่องที่บล็อก ฯลฯ) */
  onEvent(ev: GsEvent): void;
}
type Phase = "wait" | "fight" | "done";
interface Row { uid: string; name: string; side: GsSide; kills: number; deaths: number; struct: number; caps: number; presentMs: number; idleMaxMs: number; inAt: number | null; actAt: number }

const FORT_NAME: Record<GsFortKey, string> = { top: "ป้อมบน", bottom: "ป้อมล่าง" };
const CELL = 32;
const STATE_GAP_MS = 250, STATE_EVERY_MS = 1000, DOTS_EVERY_MS = 1000, GATE_FX_GAP_MS = 250;
/** ห้องสร้างใหม่ (เช่นเซิร์ฟรีสตาร์ต) หลังเวลาเริ่ม: รอคนกลับเข้าก่อนตัดสินแพ้สละสิทธิ์ */
const FORFEIT_GRACE_MS = 60_000;
const ALIVE_EVERY_MS = 10_000;
/** ส่งผลให้ ChatHub: รอแต่ละครั้งไม่เกิน 10 วิ · ติดต่อไม่ได้ = ลองใหม่ห่างขึ้นเรื่อย ๆ 5 วิ → สูงสุด 60 วิ ไม่เลิก (ระหว่าง process ยังอยู่)
 *  ChatHub ตอบ null (ไม่รู้จักแมตช์) ติดกัน 5 ครั้ง = เลิก */
const RESULT_TIMEOUT_MS = 10_000, RESULT_RETRY_MS = 5_000, RESULT_RETRY_MAX_MS = 60_000, RESULT_NULL_MAX = 5;
/** ตัวสำรองเข้าแล้วไม่มีช่องว่าง/ตัวจริงที่ถูกแทนแล้ว: ส่งกลับพร้อมข้อความนี้ (ไม่ปฏิเสธการเชื่อมต่อ กัน client ต่อใหม่วนซ้ำ) */
export const GS_NO_SLOT = "ยังไม่มีช่องว่าง ตัวจริงอยู่ครบ";
export const GS_REPLACED = "ตัวสำรองลงแทนแล้ว";
export const GS_OVER = "ศึกจบแล้ว";

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((ok, bad) => {
    const t = setTimeout(() => bad(new Error("timeout")), ms);
    p.then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); bad(e); });
  });
}
/** ผลตอนเข้าห้อง: back = ส่งกลับพร้อมข้อความ · dead = ยังตายอยู่ (ออกแล้วกลับเข้าก่อนครบเวลาเกิด) */
export interface GsJoin { back?: string; dead?: { at: number; choices: GsSpawnAt[] } }

export class GsRoom {
  ph: Phase = "wait";
  readonly sim: GsSim;
  winner: GsSide | null = null;
  reason: "stone" | "time" | "forfeit" | "" = "";
  kills: Record<GsSide, number> = { red: 0, blue: 0 };
  pdmg: Record<GsSide, number> = { red: 0, blue: 0 };
  innerDownAt: number | null = null;
  backAt = 0;
  private rows = new Map<string, Row>();
  /** ตัวจริงที่ออกจากสนาม uid → เวลาออก (ยังไม่เคยเข้า = นับจากเวลาเริ่ม) */
  private outAt = new Map<string, number>();
  /** ตัวจริงที่ถูกตัวสำรองแทนแล้ว uid ตัวจริง → uid ตัวสำรอง */
  private replaced = new Map<string, string>();
  private subIn = new Set<string>();
  /** เข้าห้องแล้วแต่กำลังถูกส่งกลับ (ไม่มีช่อง/ถูกแทนแล้ว) */
  private bounced = new Set<string>();
  private dead = new Map<string, { at: number; pick: GsSpawnAt | null }>();
  private sentBack = new Set<string>();
  private finishing = false;
  private lastTick: number;
  private stateSig = ""; private stateAt = 0; private dotsAt = 0;
  private gateFxAt: Record<"outer" | "inner", number> = { outer: 0, inner: 0 };
  private cannonAt: Record<GsFortKey, number> = { top: 0, bottom: 0 };
  private result: GsResult | null = null;
  private coins: Record<string, number> = {};
  private mvp: string | null = null;
  /** เวลาตรวจแพ้สละสิทธิ์ (null = ตรวจแล้ว) */
  private forfeitAt: number | null;
  private aliveAt = 0;
  /** ผลที่ยังส่ง ChatHub ไม่สำเร็จ: ลองใหม่ใน tick จนสำเร็จ (gap = ระยะรอครั้งถัดไป) */
  private pend: { req: GsResultReq; nextAt: number; gap: number; flying: boolean; nulls: number } | null = null;
  /** เวลาสร้างห้อง */
  readonly roomAt: number;
  /** ตัวจริงที่เคยเข้าสนามแล้ว (ยังไม่เคยเข้า = ตัวสำรองแทนได้ทันที) */
  private everIn = new Set<string>();
  /** ห้องสร้างหลังเวลาเริ่ม (เซิร์ฟรีสตาร์ตกลางแมตช์) */
  readonly rebuilt: boolean;

  constructor(readonly pass: GsPass, private h: GsHost) {
    this.sim = new GsSim(pass.startAt);
    const now = h.now();
    this.lastTick = now;
    this.forfeitAt = Math.max(pass.startAt, now + FORFEIT_GRACE_MS);
    this.rebuilt = now > pass.startAt;
    this.roomAt = now;
  }
  get inst(): string { return this.pass.inst; }
  /** ห้องยังต้องทำงาน (ระหว่างแมตช์ · หน้าผลก่อนส่งกลับ · ยังบันทึกผลไม่สำเร็จ) */
  get busy(): boolean { return this.ph !== "done" || this.h.now() < this.backAt || this.finishing || !!this.pend; }
  /** ผลยังบันทึกไม่สำเร็จ (กำลังลองใหม่) */
  get pending(): boolean { return !!this.pend; }
  get fighting(): boolean { return this.ph === "fight"; }
  /** ฝ่ายของผู้เล่นในสนาม (คนที่กำลังถูกส่งกลับเพราะไม่มีช่อง = ไม่มีฝ่าย · ไม่นับ/ตีไม่ได้) */
  sideOf(uid: string): GsSide | null { return this.bounced.has(uid) ? null : this.rosterSide(uid); }
  private rosterSide(uid: string): GsSide | null {
    for (const s of ["red", "blue"] as const) { const t = this.pass[s]; if (t.main.includes(uid) || t.subs.includes(uid)) return s; }
    return null;
  }
  private isMain(uid: string): boolean { const s = this.rosterSide(uid); return !!s && this.pass[s].main.includes(uid); }
  private name(uid: string): string { return this.rows.get(uid)?.name ?? "?"; }

  /** เชื่อมต่อได้ไหม (null = ได้) · ปฏิเสธเฉพาะคนที่ไม่อยู่ในรายชื่อ · ตัวสำรองที่ยังไม่มีช่อง/ตัวจริงที่ถูกแทน = รับเข้าแล้ว joined() สั่งส่งกลับ */
  admit(uid: string): string | null {
    return this.rosterSide(uid) ? null : "ไม่ได้อยู่ในรายชื่อศึกนี้";
  }
  /** ตัวจริงไม่อยู่ตั้งแต่เมื่อไร (ยังไม่เคยเข้า = นับจากเวลาเริ่มศึก) */
  private absentSince(main: string): number { return this.outAt.get(main) ?? this.pass.startAt; }
  /** ตัวจริงคนแรกที่ตัวสำรองแทนได้ (ยังไม่ถูกแทน · ไม่อยู่ในห้อง · ยังไม่เคยเข้า = แทนได้ทันที / เข้าแล้วออก = ต้องหายครบ 60 วิ) */
  private freeMain(side: GsSide): string | undefined {
    const now = this.h.now();
    const ok = (m: string) => !this.replaced.has(m) && !this.h.here(m);
    return this.pass[side].main.find((m) => ok(m) && !this.everIn.has(m))
      ?? this.pass[side].main.find((m) => ok(m) && this.everIn.has(m) && now - this.absentSince(m) >= GS_SUB_AFTER_MS);
  }

  /** ผู้เล่นเข้าห้องสำเร็จ (ครั้งแรก/กลับมาหลังหลุด) · ตัวสำรองบันทึกการแทนตรงนี้ (เข้าได้จริงแล้วเท่านั้น)
   *  คืน back = ห้องแมพต้องส่งกลับพร้อมข้อความ · dead = ยังตายอยู่ ห้องแมพทำให้ตายอีกครั้ง (ส่ง gs_dead แล้ว) */
  joined(uid: string, name: string): GsJoin {
    this.bounced.delete(uid);
    const side = this.rosterSide(uid); if (!side) return {};
    const now = this.h.now();
    if (this.ph === "done") {   // จบแล้ว: เข้าใหม่ = ดูหน้าผล (ถ้ามี) แล้วส่งกลับทันที (ในห้องศึกวาปเองไม่ได้)
      this.bounced.add(uid);
      this.dead.delete(uid);
      if (this.result) this.h.send(uid, { t: "gs_result", r: { ...this.result, me: side, coins: this.coins[uid] ?? 0 } });
      return { back: GS_OVER };
    }
    if (this.isMain(uid)) {
      const sub = this.replaced.get(uid);
      if (sub) {   // ตัวสำรองแทนตอนตัวจริงยังโหลดอยู่: ย้ายการแทนไปตัวจริงคนอื่นที่ยังไม่เคยเข้า (ไม่มี = ส่งกลับ)
        const other = this.pass[side].main.find((m) => m !== uid && !this.everIn.has(m) && !this.h.here(m) && !this.replaced.has(m));
        if (!other) { this.bounced.add(uid); return { back: GS_REPLACED }; }
        this.replaced.delete(uid); this.replaced.set(other, sub);
      }
      this.everIn.add(uid);
    } else if (!this.subIn.has(uid)) {
      const free = this.freeMain(side);
      if (!free) { this.bounced.add(uid); return { back: GS_NO_SLOT }; }
      this.replaced.set(free, uid); this.subIn.add(uid);
    }
    let r = this.rows.get(uid);
    if (!r) { r = { uid, name, side, kills: 0, deaths: 0, struct: 0, caps: 0, presentMs: 0, idleMaxMs: 0, inAt: null, actAt: now }; this.rows.set(uid, r); }
    r.name = name; r.inAt = now; r.actAt = now;
    this.outAt.delete(uid);
    this.stateSig = "";
    this.pushState(true, uid);
    // ออกตอนตายแล้วกลับเข้าก่อนครบเวลาเกิด = ยังตายอยู่ (กันออก-เข้าเพื่อเกิดทันที)
    const d = this.dead.get(uid);
    if (d && now < d.at) {
      d.pick = null;
      const choices = this.sim.spawnChoices(side);
      this.h.send(uid, { t: "gs_dead", at: d.at, choices });
      return { dead: { at: d.at, choices } };
    }
    this.dead.delete(uid);
    return {};
  }
  /** ออกจากห้อง · สถานะตายเก็บไว้ (เวลาเกิดเดิม) */
  left(uid: string) {
    this.sentBack.delete(uid);   // เข้าใหม่ภายหลังต้องส่งกลับได้อีก
    if (this.bounced.delete(uid)) return;   // คนที่ถูกส่งกลับ (ไม่มีช่อง/จบแล้ว): ไม่เคยลงสนามรอบนี้
    const r = this.rows.get(uid), now = this.h.now();
    if (r) { this.account(r, now); r.inAt = null; }
    if (this.ph !== "done") this.outAt.set(uid, now);
  }
  /** ขยับ/ตี/ใช้สกิล = ไม่ได้ยืนนิ่ง */
  active(uid: string) {
    const r = this.rows.get(uid); if (!r) return;
    const now = this.h.now();
    this.account(r, now);
    r.actAt = now;
  }
  /** เก็บเวลาอยู่ในสนาม + ยืนนิ่งนานสุด (นับเฉพาะช่วงเวลาแมตช์ startAt..endAt) จนถึง now */
  private account(r: Row, now: number) {
    if (r.inAt == null) return;
    const lo = this.sim.startAt, to = Math.min(now, this.sim.endAt), from = Math.max(r.inAt, lo);
    if (to > from) r.presentMs += to - from;
    r.inAt = now;
    const idle = to - Math.max(r.actAt, lo);
    if (idle > r.idleMaxMs) r.idleMaxMs = idle;
  }

  /** ผู้เล่นสองคนตีกันได้ไหม (ช่วงต่อสู้ · คนละฝ่าย) */
  canHit(a: string, b: string): boolean {
    if (this.ph !== "fight") return false;
    const sa = this.sideOf(a), sb = this.sideOf(b);
    return !!sa && !!sb && sa !== sb;
  }
  /** ตีสิ่งก่อสร้างได้ไหม (ฝ่ายบุก · ช่วงต่อสู้ · ปลดล็อกแล้ว) */
  canHitStruct(uid: string, k: GsStructKey): boolean {
    const s = this.sideOf(uid);
    return this.ph === "fight" && !!s && this.sim.canHit(k, s);
  }
  /** ดาเมจใส่สิ่งก่อสร้าง: raw = ดาเมจปกติใส่เป้า DEF 0 → บีบ (gsStructDmg) → GsSim · คืนดาเมจที่เข้าจริง */
  hitStruct(uid: string, k: GsStructKey, raw: number, skill: boolean): number {
    const side = this.sideOf(uid), now = this.h.now();
    if (!side || !this.canHitStruct(uid, k)) return 0;
    const { dealt, ev } = this.sim.hit(k, side, gsStructDmg(raw, skill), now);
    const r = this.rows.get(uid); if (r) r.struct += dealt;
    if (dealt > 0 && k !== "stone" && now - this.gateFxAt[k] >= GATE_FX_GAP_MS) {
      this.gateFxAt[k] = now;
      const g = GS_OBJ.gates[k];
      this.h.broadcast({ t: "gs_fx", k: "gate_hit", x: g.x, y: g.y - 60, g: k });
    }
    this.events(ev, now);
    this.pushState(false);
    return dealt;
  }
  structHp(k: GsStructKey): number { return Math.max(0, Math.ceil(k === "stone" ? this.sim.stone.hp : this.sim.gates[k].hp)); }
  /** ดาเมจที่ผู้เล่นทำใส่ผู้เล่นฝ่ายตรงข้าม (ตัดสินเสมอตอนหมดเวลารอบคัดเลือก) */
  playerDmg(uid: string, dmg: number) { const s = this.sideOf(uid); if (s && dmg > 0 && this.ph === "fight") this.pdmg[s] += dmg; }
  /** ฝ่ายป้องกันเสียป้อมทั้ง 2: ลดดาเมจที่ได้รับ 10% */
  takenMul(side: GsSide | null): number { return side === "blue" && this.ph === "fight" && this.sim.defenderComeback() ? 0.9 : 1; }

  /** มีคนล้ม: killer = uid ผู้เล่น / null (ทหารยาม/ปืนใหญ่) · victim = uid ผู้เล่น / null (ทหารยาม) */
  kill(killerUid: string | null, killerSide: GsSide | null, victimUid: string | null, victimSide: GsSide, killerName: string, victimName: string) {
    if (this.ph !== "fight") return;
    const ks = killerSide ?? gsOther(victimSide);
    if (ks !== victimSide) this.kills[ks]++;
    if (killerUid) { const r = this.rows.get(killerUid); if (r) r.kills++; }
    if (victimUid) { const r = this.rows.get(victimUid); if (r) r.deaths++; }
    this.feed(`${killerName} ล้ม ${victimName}`, ks);
    this.pushState(false);
  }
  /** ผู้เล่นตาย: เริ่มนับเวลาเกิด แล้วส่ง gs_dead (เลือกจุดเกิด) */
  died(uid: string): { at: number; choices: GsSpawnAt[] } | null {
    if (this.ph !== "fight") return null;   // จบแล้ว/ยังไม่เริ่ม: ไม่นับ (ห้องแมพฟื้นเอง)
    const side = this.sideOf(uid); if (!side) return null;
    const now = this.h.now();
    const at = now + this.sim.respawnMs(side, now, this.innerDownAt), choices = this.sim.spawnChoices(side);
    this.dead.set(uid, { at, pick: null });
    this.h.send(uid, { t: "gs_dead", at, choices });
    return { at, choices };
  }
  isDead(uid: string): boolean { return this.dead.has(uid); }
  /** client เลือกจุดเกิด (ระหว่างนับถอยหลัง) · ครบเวลาแล้ว = เกิดทันที */
  spawnReq(uid: string, at: unknown) {
    const d = this.dead.get(uid); if (!d) return;
    if (at !== "camp" && at !== "top" && at !== "bottom") return;
    d.pick = at;
    if (this.h.now() >= d.at) this.revive(uid);
  }
  private revive(uid: string) {
    const d = this.dead.get(uid), side = this.sideOf(uid); if (!d || !side) return;
    this.dead.delete(uid);
    const at = d.pick && this.sim.spawnChoices(side).includes(d.pick) ? d.pick : "camp";   // ป้อมเสียไประหว่างรอ = ค่าย
    this.h.respawn(uid, at);
  }

  tick() {
    const now = this.h.now(), dt = Math.max(0, Math.min(1000, now - this.lastTick));
    this.lastTick = now;
    if ((this.ph !== "done" || this.pend) && now - this.aliveAt >= ALIVE_EVERY_MS) { this.aliveAt = now; this.h.alive(this.present(), { roomAt: this.roomAt, phase: this.ph }); }   // ผลยังค้าง = ยังแจ้งต่อ (ChatHub ไม่ตัดสินแทน)
    if (this.ph === "done") {
      this.retryResult(now);
      if (this.backAt && now >= this.backAt) for (const u of this.h.units()) if (u.uid) this.back(u.uid);
      return;
    }
    if (this.ph === "wait") {
      if (now >= this.pass.startAt) this.start(now);
      else { this.pushState(false); this.pushDots(now); }
    }
    if (this.forfeitAt != null && now >= this.forfeitAt && this.ph === "fight") { this.forfeitAt = null; this.forfeitCheck(); }
    if ((this.ph as Phase) !== "fight") return;   // แพ้สละสิทธิ์ = จบแล้ว
    for (const r of this.rows.values()) if (r.inAt != null) this.account(r, now);
    // ป้อม: นับคนในวง (รัศมี ringCells ช่องจากกลางวง · ทหารยามนับด้วย)
    const units = this.h.units();
    const inRing: Record<GsFortKey, { red: number; blue: number }> = { top: { red: 0, blue: 0 }, bottom: { red: 0, blue: 0 } };
    for (const f of GS_FORTS) {
      const c = GS_OBJ.forts[f].center, cx = c.x / CELL, cy = c.y / CELL;
      for (const u of units) if (!u.dead && Math.hypot(u.x + 0.5 - cx, u.y + 0.5 - cy) <= GS_FORT.ringCells) inRing[f][u.side]++;
    }
    const prevOwn = { top: this.sim.forts.top.own, bottom: this.sim.forts.bottom.own };
    const ev = this.sim.tick(now, dt, inRing);
    for (const e of ev) if (e.k === "fort" && e.side !== prevOwn[e.f]) {   // ยึดป้อม: นับให้ทุกคนฝ่ายนั้นที่ยืนในวง
      const c = GS_OBJ.forts[e.f].center, cx = c.x / CELL, cy = c.y / CELL;
      for (const u of units) if (u.uid && !u.dead && u.side === e.side && Math.hypot(u.x + 0.5 - cx, u.y + 0.5 - cy) <= GS_FORT.ringCells) { const r = this.rows.get(u.uid); if (r) r.caps++; }
    }
    this.events(ev, now);
    if (this.ph !== "fight") return;
    // ปืนใหญ่: ป้อมที่มีเจ้าของยิงศัตรูใกล้สุดในระยะทุก cannonMs
    for (const f of GS_FORTS) {
      const own = this.sim.forts[f].own;
      if (!own || now - this.cannonAt[f] < GS_FORT.cannonMs) continue;
      const c = GS_OBJ.forts[f].cannon, cx = c.x / CELL, cy = c.y / CELL;
      let best: GsUnit | null = null, bd = Infinity;
      for (const u of units) {
        if (u.dead || u.side === own) continue;
        const d = Math.hypot(u.x + 0.5 - cx, u.y + 0.5 - cy);
        if (d <= GS_FORT.cannonCells && d < bd) { bd = d; best = u; }
      }
      if (!best) continue;
      this.cannonAt[f] = now;
      this.h.broadcast({ t: "gs_fx", k: "cannon_blast", x: best.x * CELL + CELL / 2, y: best.y * CELL + CELL / 2 });
      this.h.cannon(best.id, f, own);
    }
    // เกิดใหม่ครบเวลา (ไม่เลือก = ค่าย)
    for (const [uid, d] of [...this.dead]) if (now >= d.at) this.revive(uid);
    if (now >= this.sim.endAt) { this.end(gsTimeUpWinner(this.pass.mode, this.sim, this.kills, this.pdmg), "time"); return; }
    this.pushState(false);
    this.pushDots(now);
  }

  /** ถึงเวลาเริ่ม: เข้าช่วงต่อสู้ · ตรวจแพ้สละสิทธิ์ที่ forfeitAt (= startAt ปกติ · ห้องสร้างใหม่หลังเริ่ม = รอ 60 วิ ให้คนกลับเข้า) */
  private start(now: number) {
    this.ph = "fight";
    if (this.forfeitAt != null && now >= this.forfeitAt) { this.forfeitAt = null; if (!this.forfeitCheck()) return; }
    this.feed("เริ่มศึก!");
    this.pushState(true);
  }
  /** ฝ่ายที่มีคนในสนามไม่ถึง 5 แพ้ทันที (ไม่ถึงทั้งคู่ = ฝ่ายป้องกันชนะ) · ทหารยามนับเป็นฝ่ายป้องกัน · false = จบแมตช์แล้ว */
  private forfeitCheck(): boolean {
    const n = this.present();
    const r = n.red >= GS_MIN_START, b = n.blue >= GS_MIN_START;
    if (r && b) return true;
    this.end(!r ? "blue" : "red", "forfeit");
    return false;
  }
  present(): Record<GsSide, number> {
    const n = { red: 0, blue: 0 };
    for (const u of this.h.units()) if (u.uid ? this.sideOf(u.uid) === u.side : this.pass.guards) n[u.side]++;
    return n;
  }

  private events(ev: GsEvent[], now: number) {
    for (const e of ev) {
      if (e.k === "gate_down") {
        if (e.g === "inner") this.innerDownAt = now;
        const g = GS_OBJ.gates[e.g];
        this.h.broadcast({ t: "gs_fx", k: "gate_collapse", x: g.x, y: g.y, g: e.g });
        this.feed(e.g === "outer" ? "ประตูนอกพัง!" : "ประตูในพัง!", e.by);
      } else if (e.k === "fort") {
        const c = GS_OBJ.forts[e.f].center;
        this.h.broadcast({ t: "gs_fx", k: e.side === "red" ? "capture_red" : "capture_blue", x: c.x, y: c.y });
        this.feed(`${this.pass[e.side].name} ยึด${FORT_NAME[e.f]}แล้ว`, e.side);
      } else if (e.k === "shield_up") this.h.broadcast({ t: "gs_fx", k: "shield_up", x: GS_OBJ.stone.x, y: GS_OBJ.stone.y + 40 });
      else if (e.k === "shield_break") { this.h.broadcast({ t: "gs_fx", k: "shield_break", x: GS_OBJ.stone.x, y: GS_OBJ.stone.y + 40 }); this.feed("โล่ศิลาเมืองแตก!", "red"); }
      else if (e.k === "stone_pct") this.feed(`ศิลาเมืองเหลือ ${e.pct}%`, "red");
      else if (e.k === "time_left") this.feed(`เหลือเวลา ${e.min} นาที`);
      this.h.onEvent(e);
      if (e.k === "stone_down") { this.feed("ศิลาเมืองแตก!", "red"); this.end("red", "stone"); }
    }
    if (ev.length) this.pushState(true);
  }
  private feed(text: string, side?: GsSide) { this.h.broadcast({ t: "gs_feed", text, ...(side ? { side } : {}) }); }

  state(me: GsSide | null): GsRoomState {
    const now = this.h.now();
    return {
      inst: this.pass.inst, mode: this.pass.mode, phase: this.ph, startAt: this.sim.startAt, endAt: this.sim.endAt, now,
      names: { red: this.pass.red.name, blue: this.pass.blue.name }, me, obj: this.sim.view(), kills: { ...this.kills }, present: this.present(), guards: this.pass.guards,
    };
  }
  /** สถานะสนาม: เปลี่ยนแล้วส่งไม่ถี่กว่า 250 ms · ไม่เปลี่ยนก็ส่งทุก 1 วิ (เวลา) · only = ส่งคนเดียว */
  pushState(force: boolean, only?: string) {
    const now = this.h.now(), base = this.state(null);
    if (only) { this.h.send(only, { t: "gs_state", s: { ...base, me: this.sideOf(only) } }); return; }
    const sig = JSON.stringify([base.phase, base.obj, base.kills, base.present]);
    const changed = sig !== this.stateSig;
    if (!(force && changed) && !(changed && now - this.stateAt >= STATE_GAP_MS) && now - this.stateAt < STATE_EVERY_MS) return;
    this.stateSig = sig; this.stateAt = now;
    for (const u of this.h.units()) if (u.uid) this.h.send(u.uid, { t: "gs_state", s: { ...base, me: this.sideOf(u.uid) } });
  }
  private pushDots(now: number) {
    if (now - this.dotsAt < DOTS_EVERY_MS) return;
    this.dotsAt = now;
    const d = this.h.units().filter((u) => !u.dead).map((u): [number, number, 0 | 1] => [u.x, u.y, u.side === "red" ? 0 : 1]);
    this.h.broadcast({ t: "gs_dots", d });
  }

  /** สถิติต่อคน (ทุกคนที่เคยเข้าสนาม) */
  stats(): GsPlayerStat[] {
    return [...this.rows.values()].map((r) => ({ uid: r.uid, name: r.name, side: r.side, kills: r.kills, deaths: r.deaths, struct: Math.round(r.struct), caps: r.caps, presentMs: Math.round(r.presentMs), idleMaxMs: Math.round(r.idleMaxMs) }));
  }
  /** จบแมตช์ (ไม่รอ · error ไม่หลุดเป็น unhandled rejection) */
  private end(w: GsSide, reason: "stone" | "time" | "forfeit") { this.finish(w, reason).catch((e) => console.error("[gs] จบแมตช์ผิดพลาด", String(e))); }
  private async finish(w: GsSide, reason: "stone" | "time" | "forfeit") {
    if (this.finishing || this.ph === "done") return;
    this.finishing = true;
    try {
      const now = this.h.now();
      for (const r of this.rows.values()) if (r.inAt != null) this.account(r, now);
      if (now < this.sim.endAt) this.sim.endAt = Math.max(this.sim.startAt, now);   // จบก่อนเวลา: เวลาแมตช์ = ถึงตอนนี้ (เกณฑ์อยู่ครึ่งเวลา)
      this.ph = "done"; this.winner = w; this.reason = reason;
      for (const uid of [...this.dead.keys()]) { this.dead.delete(uid); this.h.respawn(uid, "camp"); }
      this.pushState(true);
      const req: GsResultReq = { inst: this.pass.inst, matchId: this.pass.matchId, mode: this.pass.mode, winner: w, reason, stats: this.stats(), rebuilt: this.rebuilt, endAt: this.sim.endAt, roomAt: this.roomAt };
      let res: GsHubResult = null, err = false;
      try { res = await withTimeout(Promise.resolve().then(() => this.h.result(req)), RESULT_TIMEOUT_MS); } catch { err = true; }
      // บันทึกไม่สำเร็จ: ขึ้นหน้าผลก่อน (เหรียญ 0) แล้วลองใหม่ใน tick (ดู RESULT_*) · ไม่รั้งผู้เล่น (ส่งกลับตามเวลาเดิม)
      if (!res) {
        const t = this.h.now();
        this.pend = { req, nextAt: t + RESULT_RETRY_MS, gap: RESULT_RETRY_MS, flying: false, nulls: err ? 0 : 1 };
      }
      this.applyResult(req, res);
      this.backAt = this.h.now() + GS_END_BACK_MS;   // นับเวลาส่งกลับหลังขึ้นหน้าผล
      if (this.pend) this.feed("กำลังบันทึกผล");
    } finally {
      this.finishing = false;
    }
  }
  /** สร้างหน้าผล (res null = ยังบันทึกไม่ได้ · เหรียญ 0 · MVP คิดเอง) แล้วส่งให้ทุกคนที่ยังอยู่ในห้อง */
  private applyResult(req: GsResultReq, res: GsHubResult) {
    const stats = req.stats, w = res?.winner === "red" || res?.winner === "blue" ? res.winner : req.winner;   // ผลที่ ChatHub บันทึกจริงมาก่อน
    this.coins = res?.coins ?? {};
    const mvpLocal = stats.filter((s) => s.side === w).sort((a, b) => gsMvpScore(b) - gsMvpScore(a))[0]?.uid ?? null;
    this.mvp = res ? res.mvp : mvpLocal;
    const rows: GsResultRow[] = stats.map((s) => ({ name: s.name, side: s.side, kills: s.kills, deaths: s.deaths, struct: s.struct, coins: this.coins[s.uid] ?? 0, mvp: s.uid === this.mvp }))
      .sort((a, b) => (a.side === b.side ? b.kills - a.kills || b.struct - a.struct : a.side === "red" ? -1 : 1));
    this.result = { inst: this.pass.inst, mode: this.pass.mode, winner: w, reason: (res?.reason || req.reason) as GsResult["reason"], me: null, names: { red: this.pass.red.name, blue: this.pass.blue.name }, rows, coins: 0, city: this.pass.mode === "siege" };
    for (const u of this.h.units()) if (u.uid) { const side = this.sideOf(u.uid); this.h.send(u.uid, { t: "gs_result", r: { ...this.result, me: side, coins: this.coins[u.uid] ?? 0 } }); }
  }
  /** ลองส่งผลให้ ChatHub ใหม่ (ทีละครั้ง) · สำเร็จ = ส่งหน้าผลที่มีเหรียญซ้ำให้คนที่ยังอยู่ */
  private retryResult(now: number) {
    const p = this.pend;
    if (!p || p.flying) return;
    if (now < p.nextAt) return;
    p.flying = true;
    void withTimeout(Promise.resolve().then(() => this.h.result(p.req)), RESULT_TIMEOUT_MS).then((res) => ({ res, err: false }), () => ({ res: null, err: true })).then(({ res, err }) => {
      p.flying = false;
      if (this.pend !== p) return;
      if (!res) {
        p.nulls = err ? 0 : p.nulls + 1;
        if (p.nulls >= RESULT_NULL_MAX) { this.pend = null; console.error(`[gs] ChatHub ไม่รู้จักแมตช์ ${p.req.inst} (ตอบ null ${p.nulls} ครั้ง) เลิกส่งผล`); return; }
        p.gap = Math.min(RESULT_RETRY_MAX_MS, p.gap * 2); p.nextAt = this.h.now() + p.gap; return;
      }
      this.pend = null;
      this.applyResult(p.req, res);
    }).catch((e) => { p.flying = false; console.error("[gs] ส่งผลซ้ำผิดพลาด", String(e)); });
  }
  private back(uid: string) { if (this.sentBack.has(uid)) return; this.sentBack.add(uid); this.h.sendBack(uid); }
  /** ทหารยามเกิดใหม่หลังกี่ ms (เวลาเกิดฝ่ายป้องกัน) */
  guardRespawnMs(): number { return this.sim.respawnMs("blue", this.h.now(), this.innerDownAt); }
}
