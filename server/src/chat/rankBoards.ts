// อันดับผู้เล่น 5 แท็บ (เลเวล / พลังรบ / หอคอย / ความนิยม / กิลด์) + หัวใจ + รางวัลรายสัปดาห์ · ดีไซน์ผู้ใช้
// คลาสล้วน (ไม่แตะ DurableObject โดยตรง) ChatHub ส่ง deps เข้ามา: อ่าน D1, อันดับหอคอย (storage), เพื่อน, เก็บ state, ส่งจดหมายรางวัล
// ภาพรวมอันดับ (snapshot) สร้างใหม่ทุก RANK_CACHE_MS (6 ชั่วโมง) · ทุกคนใช้ชุดเดียวกัน · ตัวกรอง (อาชีพ/เพื่อน/กิลด์/ค้นหา) กรองจากภาพรวมตอนตอบ ไม่ยิง D1 เพิ่ม
// ลูกศรขึ้น/ลง = เทียบกับอันดับเมื่อรอบก่อน (เก็บทุก ~24 ชม.) · หัวใจเก็บใน storage (ไม่แตะตารางเดิม · ไม่ต้อง migration)
import { NAME_RE } from "../../../shared/constants";
import { expToNext } from "../../../shared/game";
import { isClassId } from "../../../shared/classConfig";
import { guildNeed } from "../../../shared/guild2";
import { GUILD_MAX_MEMBERS } from "../../../shared/guildConfig";
import { PROFILE_NAME_MAX, RANK_BOARDS, RANK_CACHE_MS, RANK_TOP_N, type ProfileErrorCode, type RankBoard } from "../../../shared/profileConfig";
import { HEART_MIN_LEVEL, HEART_PER_TARGET_WEEKLY, RANK_BOARD_NAME, RANK_POOL, RANK_POWER_POOL, RANK_SEARCH_MAX, periodResetAt, rankMonth, rankWeek, rewardOf, weekResetAt } from "../../../shared/rankConfig";
import { TOWER_FLOORS, TOWER_WEEKLY_TOP_REWARD } from "../../../shared/tower";
import { ITEMS } from "../../../shared/items";
import type { ChatServerMsg, RankGuildRow, RankMe, RankRow } from "../../../shared/protocol";
import type { ProfileDb } from "./profileRank";

// ---------------- หัวใจ ----------------
export interface HeartRec { t: number; w: number; wk: number; pw: number; m: number; mk: number; pm: number }
export interface HeartState { recs: Record<string, HeartRec>; sent: Record<string, { wk: number; to: string[] }>; settledWeek?: number }   // sent = ใครส่งให้ใครแล้วในสัปดาห์ wk
const n0 = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

/** สมุดบันทึกหัวใจ: ยอดรวม/สัปดาห์/เดือน (+ยอดรอบก่อนไว้คิดรางวัล) และใครส่งให้ใครสัปดาห์นี้แล้ว */
export class HeartLedger {
  state: HeartState = { recs: {}, sent: {} };
  importState(raw: unknown) {
    const o = raw as Partial<HeartState> | undefined;
    if (!o || typeof o !== "object") return;
    for (const [id, r] of Object.entries(o.recs ?? {})) if (r && typeof r === "object") this.state.recs[id] = { t: n0(r.t), w: n0(r.w), wk: n0(r.wk), pw: n0(r.pw), m: n0(r.m), mk: n0(r.mk), pm: n0(r.pm) };
    for (const [id, s] of Object.entries(o.sent ?? {})) if (s && typeof s === "object" && Array.isArray(s.to)) {
      const old = s as { wk?: unknown; day?: unknown };   // ข้อมูลเดิมเก็บเป็นวัน (day) = แปลงเป็นสัปดาห์ของวันนั้น
      this.state.sent[id] = { wk: old.wk !== undefined ? n0(old.wk) : Math.floor((n0(old.day) + 3) / 7), to: s.to.filter((x) => typeof x === "string").slice(0, 400) };
    }
    if (typeof o.settledWeek === "number") this.state.settledWeek = o.settledWeek;
  }
  exportState(now: number): HeartState {
    const wk = rankWeek(now);
    for (const [id, s] of Object.entries(this.state.sent)) if (s.wk !== wk) delete this.state.sent[id];
    return this.state;
  }
  private roll(r: HeartRec, now: number) {
    const wk = rankWeek(now), mk = rankMonth(now);
    if (r.wk !== wk) { r.pw = r.wk === wk - 1 ? r.w : 0; r.w = 0; r.wk = wk; }
    if (r.mk !== mk) { r.pm = r.mk === mk - 1 ? r.m : 0; r.m = 0; r.mk = mk; }
  }
  /** period: 0 = สัปดาห์นี้ · 1 = เดือนนี้ · 2 = ตลอดกาล */
  count(id: string, period: number, now: number): number {
    const r = this.state.recs[id];
    if (!r) return 0;
    return period === 2 ? r.t : period === 0 ? (r.wk === rankWeek(now) ? r.w : 0) : (r.mk === rankMonth(now) ? r.m : 0);
  }
  /** ยอดของสัปดาห์ที่จบแล้ว (week key = ended) — ใช้คิดรางวัล */
  weekOf(id: string, ended: number): number {
    const r = this.state.recs[id];
    return !r ? 0 : r.wk === ended ? r.w : r.wk === ended + 1 ? r.pw : 0;
  }
  ids(): string[] { return Object.keys(this.state.recs); }
  /** สัปดาห์นี้ from ส่งหัวใจให้ to ครบโควตาแล้วหรือยัง (ปุ่ม "ถูกใจแล้ว" ในหน้าโปรไฟล์) */
  sentThisWeek(from: string, to: string, now: number): boolean {
    const s = this.state.sent[from];
    return !!s && s.wk === rankWeek(now) && s.to.filter((x) => x === to).length >= HEART_PER_TARGET_WEEKLY;
  }
  send(from: string, to: string, now: number): "ok" | "SELF" | "DONE" {
    if (from === to) return "SELF";
    const wk = rankWeek(now);
    let s = this.state.sent[from];
    if (!s || s.wk !== wk) s = this.state.sent[from] = { wk, to: [] };
    if (s.to.filter((x) => x === to).length >= HEART_PER_TARGET_WEEKLY) return "DONE";
    s.to.push(to);
    const r = (this.state.recs[to] ??= { t: 0, w: 0, wk: rankWeek(now), pw: 0, m: 0, mk: rankMonth(now), pm: 0 });
    this.roll(r, now);
    r.t++; r.w++; r.m++;
    return "ok";
  }
}

// ---------------- อันดับ ----------------
export interface RewardMail { userId: string; money: number; item: string | null; qty: number; note: string }
export interface TowerEntry { userId: string; name: string; cls: string | null; level: number; best: number; ms: number; at: number }
export interface RankDeps {
  now(): number;
  db: ProfileDb;
  isFriend(a: string, b: string): boolean;
  /** อันดับหอคอยของสัปดาห์ wk (ไม่ส่ง = สัปดาห์นี้) เรียงแล้ว */
  tower(wk?: number): TowerEntry[];
  /** ค่าพลังรบของผู้เล่น (null = คำนวณไม่ได้) */
  power(uid: string, level: number): Promise<number | null>;
  /** ค่าพลังรบหลายคนเป็นก้อน (ไม่ส่ง = เรียก power ทีละคน) */
  powers?(who: { id: string; level: number }[]): Promise<Map<string, number>>;
  save(key: "rankHearts" | "rankBase", value: unknown): void;
  mail(rows: RewardMail[]): Promise<void>;
}
type RankResult = { ok: false; code: ProfileErrorCode } | { ok: true; msg: ChatServerMsg };
const fail = (code: ProfileErrorCode): RankResult => ({ ok: false, code });

interface P { id: string; name: string; level: number; exp: number; lat: number; cls: string | null; g: string; h: string; e: string; gid: string | null; guild: string | null; power: number | null; ttl?: number | null; rb: number }
/** v = ค่าหลัก · t = ตัวตัดสินเมื่อค่าเท่ากัน (มากกว่า = ดีกว่า) · o = ตัวตัดสินถัดไป (น้อยกว่า = ดีกว่า เช่นเวลาที่ถึงเลเวล) */
interface Ent { id: string; v: number; t: number; o?: number; at?: number; ms?: number }
interface GRow { id: string; name: string; emblem: number; level: number; members: number; leader: string; leaderId: string; points: number }
interface Snap { at: number; players: Map<string, P>; lists: { level: Ent[]; power: Ent[]; tower: Ent[]; rebirth: Ent[] }; guilds: GRow[] }
type Ranks = Record<string, Record<string, number>>;
interface Base { at: number; cur: Ranks; prev: Ranks | null }
const DAY = 86_400_000;
const COLS = `c.user_id AS id, c.name AS name, c.level AS level, c.exp AS exp, c.level_at AS lat, c."class" AS cls, c.gender AS g, c.hair AS h, c.eyes AS e, CASE WHEN json_valid(c.quests) THEN json_extract(c.quests, '$.ach.eq') END AS ttl, CASE WHEN json_valid(c.quests) THEN json_extract(c.quests, '$.rb') END AS rb`;   // rb = จุติแล้วกี่ครั้ง (แท็บจุติ)   // ttl = ฉายาที่ใส่ (หน้าอันดับแสดงป้ายฉายา · แพ็ก dungeon_titles)
type PRow = { id: string; name: string; level: number; exp: number; lat?: number | null; cls: string | null; g: string; h: string; e: string; gid?: string | null; guild?: string | null; ttl?: number | null; rb?: number | null };

export class RankEngine {
  readonly ledger = new HeartLedger();
  private snap: Snap | null = null;
  private building: Promise<Snap> | null = null;
  private base: Base | null = null;
  private extra = new Map<string, { at: number; p: P }>();
  private settling = false;
  private countCache = new Map<string, number>();
  constructor(private deps: RankDeps) {}

  importBase(raw: unknown) {
    const o = raw as Base | undefined;
    if (o && typeof o === "object" && typeof o.at === "number" && o.cur && typeof o.cur === "object") this.base = { at: o.at, cur: o.cur, prev: o.prev && typeof o.prev === "object" ? o.prev : null };
  }

  // ---------- ภาพรวม ----------
  private cmp = (snap: { players: Map<string, P> }, extra?: P) => {
    const nm = (id: string) => snap.players.get(id)?.name ?? (extra && extra.id === id ? extra.name : "");
    return (a: Ent, b: Ent): number => b.v - a.v || b.t - a.t || (a.o ?? 0) - (b.o ?? 0) || nm(a.id).localeCompare(nm(b.id));
  };

  private async rows(sql: string, ...bind: unknown[]): Promise<PRow[]> {
    try { return (await this.deps.db.prepare(sql).bind(...bind).all<PRow>()).results; } catch { return []; }
  }
  private async loadPlayers(sqlJoin: string, tail: string, ...bind: unknown[]): Promise<PRow[]> {
    const withGuild = `SELECT ${COLS}, m.guild_id AS gid, gd.name AS guild FROM characters c LEFT JOIN guild_members m ON m.user_id = c.user_id LEFT JOIN guilds gd ON gd.id = m.guild_id ${sqlJoin} ${tail}`;
    try { return (await this.deps.db.prepare(withGuild).bind(...bind).all<PRow>()).results; } catch { /* ตารางกิลด์ยังไม่มี = ไม่ join */ }
    return this.rows(`SELECT ${COLS}, NULL AS gid, NULL AS guild FROM characters c ${sqlJoin} ${tail}`, ...bind);
  }
  private toP(r: PRow, power: number | null = null): P { return { id: r.id, name: r.name, level: r.level, exp: r.exp, lat: r.lat ?? 0, cls: r.cls, g: r.g, h: r.h, e: r.e, gid: r.gid ?? null, guild: r.guild ?? null, power, ttl: Number.isInteger(r.ttl) ? r.ttl : null , rb: Math.max(0, Math.min(5, Math.floor(Number(r.rb ?? 0)) || 0)) }; }

  /** towerWeek = สัปดาห์ของแท็บหอคอย (ไม่ส่ง = สัปดาห์นี้ · ตอนแจกรางวัล = สัปดาห์ที่จบ) */
  private async build(towerWeek?: number): Promise<Snap> {
    const now = this.deps.now();
    const players = new Map<string, P>();
    for (const r of await this.loadPlayers("", "ORDER BY c.level DESC, c.exp DESC, c.level_at, c.name LIMIT ?", RANK_POOL)) players.set(r.id, this.toP(r));
    const tower = this.deps.tower(towerWeek);
    // คนที่ติดอันดับหอคอย/หัวใจแต่เลเวลไม่ถึงกลุ่มแรก: โหลดเพิ่มเป็นก้อน
    const need = [...new Set([...tower.map((t) => t.userId), ...this.ledger.ids()])].filter((id) => !players.has(id));
    for (let i = 0; i < need.length; i += 80) {
      const chunk = need.slice(i, i + 80);
      for (const r of await this.loadPlayers(`WHERE c.user_id IN (${chunk.map(() => "?").join(",")})`, "", ...chunk)) players.set(r.id, this.toP(r));
    }
    // พลังรบ: อ่านอุปกรณ์ทีละคน → คำนวณเฉพาะกลุ่มแรก (เลเวลสูงสุด + ติดหอคอย)
    const cand = [...players.values()].sort((a, b) => b.level - a.level || b.exp - a.exp).slice(0, RANK_POWER_POOL);
    for (const t of tower.slice().sort((a, b) => b.best - a.best).slice(0, 50)) { const p = players.get(t.userId); if (p && !cand.includes(p)) cand.push(p); }
    if (this.deps.powers) { const pw = await this.deps.powers(cand.map((p) => ({ id: p.id, level: p.level }))).catch(() => new Map<string, number>()); for (const p of cand) p.power = pw.get(p.id) ?? null; }
    else for (let i = 0; i < cand.length; i += 10) await Promise.all(cand.slice(i, i + 10).map(async (p) => { p.power = await this.deps.power(p.id, p.level); }));
    const cmp = this.cmp({ players });
    const level = [...players.values()].map((p): Ent => ({ id: p.id, v: p.level, t: p.exp, o: p.lat })).sort(cmp);   // เลเวล/EXP เท่ากัน = ถึงเลเวลนี้ก่อนอยู่บน (level_at)
    const power = [...players.values()].filter((p) => p.power !== null).map((p): Ent => ({ id: p.id, v: p.power!, t: p.level })).sort(cmp);
    const tw = tower.filter((t) => players.has(t.userId)).map((t): Ent => ({ id: t.userId, v: t.best, t: -t.ms, at: t.at, ms: t.ms })).sort(cmp);   // ชั้นมากก่อน · ชั้นเท่ากัน = เร็วกว่าก่อน
    // กิลด์: จัดอันดับด้วยแต้มสะสม (เลเวลกิลด์ที่ผ่านมาแล้ว + EXP ปัจจุบัน) · หัวกิลด์ = ตัวละครที่ guilds.leader ชี้
    let guilds: GRow[] = [];
    try {
      const gr = (await this.deps.db.prepare("SELECT g.id AS id, g.name AS name, g.emblem AS emblem, g.level AS level, g.exp AS exp, g.leader AS leaderId, c.name AS leader, (SELECT COUNT(*) FROM guild_members m WHERE m.guild_id = g.id) AS mem FROM guilds g LEFT JOIN characters c ON c.user_id = g.leader ORDER BY g.level DESC, g.exp DESC, g.name LIMIT ?").bind(RANK_TOP_N).all<{ id: string; name: string; emblem: number; level: number; exp: number; leaderId: string; leader: string | null; mem: number }>()).results;
      guilds = gr.map((g) => { let pts = g.exp | 0; for (let l = 1; l < g.level; l++) pts += guildNeed(l); return { id: g.id, name: g.name, emblem: g.emblem | 0, level: g.level, members: g.mem, leader: g.leader ?? "—", leaderId: g.leaderId, points: pts }; }).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
    } catch { guilds = []; }
    const rebirth = [...players.values()].filter((p) => p.rb > 0).map((p): Ent => ({ id: p.id, v: p.rb, t: p.level, o: -p.exp })).sort(cmp);   // จุติมากก่อน · เท่ากัน = เลเวล/EXP มากก่อน
    const snap: Snap = { at: now, players, lists: { level, power, tower: tw, rebirth }, guilds };
    this.rollBase(snap, now);
    return snap;
  }

  private heartList(period: number, snap: { players: Map<string, P> }, now: number): Ent[] {
    const out: Ent[] = [];
    for (const id of this.ledger.ids()) { const p = snap.players.get(id); const c = this.ledger.count(id, period, now); if (p && c > 0) out.push({ id, v: c, t: p.level }); }
    return out.sort(this.cmp(snap));
  }
  private entries(board: Exclude<RankBoard, "guild">, period: number, snap: Snap, now: number): Ent[] {
    return board === "heart" ? this.heartList(period, snap, now) : snap.lists[board];
  }
  private ranksOf(snap: Snap, now: number): Ranks {
    const toMap = (l: Ent[]) => Object.fromEntries(l.slice(0, 150).map((e, i) => [e.id, i + 1]));
    return {
      level: toMap(snap.lists.level), power: toMap(snap.lists.power), tower: toMap(snap.lists.tower), rebirth: toMap(snap.lists.rebirth),
      heart0: toMap(this.heartList(0, snap, now)), heart1: toMap(this.heartList(1, snap, now)), heart2: toMap(this.heartList(2, snap, now)),
      guild: Object.fromEntries(snap.guilds.slice(0, 150).map((g, i) => [g.id, i + 1])),
    };
  }
  /** อันดับเมื่อรอบก่อน (ไว้คิดลูกศร): เก็บภาพทุก ~24 ชม. · เทียบกับภาพก่อนหน้านั้น */
  private rollBase(snap: Snap, now: number) {
    const ranks = this.ranksOf(snap, now);
    if (!this.base) this.base = { at: now, cur: ranks, prev: null };
    else if (now - this.base.at >= DAY) this.base = { at: now, prev: this.base.cur, cur: ranks };
    else return;
    this.deps.save("rankBase", this.base);
  }

  async snapshot(force = false): Promise<Snap> {
    const now = this.deps.now();
    if (!force && this.snap && now - this.snap.at < RANK_CACHE_MS) return this.snap;
    if (!this.building) this.building = this.build().then((s) => { this.snap = s; return s; }).finally(() => { this.building = null; });
    return this.building;
  }
  /** ผู้เล่นที่ขออยู่ (อาจไม่อยู่ในกลุ่มแรกของภาพรวม → โหลดเดี่ยวแล้วแคชไว้) */
  private async player(uid: string, snap: Snap): Promise<P | null> {
    const hit = snap.players.get(uid);
    if (hit) return hit;
    const now = this.deps.now(), c = this.extra.get(uid);
    if (c && now - c.at < RANK_CACHE_MS) return c.p;
    const r = (await this.loadPlayers("WHERE c.user_id = ?", "", uid))[0];
    if (!r) return null;
    const p = this.toP(r, await this.deps.power(uid, r.level));
    this.extra.set(uid, { at: now, p });
    if (this.extra.size > 500) this.extra.clear();
    return p;
  }
  private myEntry(board: Exclude<RankBoard, "guild">, period: number, me: P, now: number): Ent | null {
    if (board === "level") return { id: me.id, v: me.level, t: me.exp };
    if (board === "power") return me.power === null ? null : { id: me.id, v: me.power, t: me.level };
    if (board === "rebirth") return me.rb > 0 ? { id: me.id, v: me.rb, t: me.level, o: -me.exp } : null;
    if (board === "tower") { const t = this.deps.tower().find((x) => x.userId === me.id); return t ? { id: me.id, v: t.best, t: -t.ms, at: t.at, ms: t.ms } : null; }
    return { id: me.id, v: this.ledger.count(me.id, period, now), t: me.level };
  }

  // ---------- ตอบคำขอ ----------
  async handle(uid: string, m: { t?: unknown; [k: string]: unknown }): Promise<RankResult> {
    const now = this.deps.now();
    if (m.t === "rank_heart") return this.heart(uid, m.name, now);
    if (m.t !== "rank_get") return fail("BAD_REQUEST");
    if (typeof m.board !== "string" || !(RANK_BOARDS as readonly string[]).includes(m.board)) return fail("BAD_REQUEST");
    const board = m.board as RankBoard;
    const cls = typeof m.cls === "string" && isClassId(m.cls) ? m.cls : null;
    if (m.cls !== undefined && m.cls !== null && !cls) return fail("BAD_REQUEST");
    const period = Number.isInteger(m.period) && (m.period as number) >= 0 && (m.period as number) <= 2 ? (m.period as number) : 0;
    const q = typeof m.q === "string" ? m.q.trim().slice(0, RANK_SEARCH_MAX).toLowerCase() : "";
    await this.settleIfDue();
    const snap = await this.snapshot();
    const me = await this.player(uid, snap);
    const prev = this.base?.prev ?? null;
    const resetAt = board === "heart" ? periodResetAt(period, now) : board === "tower" ? weekResetAt(now) : null;   // หอคอยรีเซ็ตทุกสัปดาห์
    if (board === "guild") return { ok: true, msg: this.guildBoard(uid, me, snap, q, prev, now) };

    const list = this.entries(board, period, snap, now);
    const key = board === "heart" ? `heart${period}` : board;
    const gRank = new Map(list.map((e, i) => [e.id, i + 1]));
    const classList = cls ? list.filter((e) => snap.players.get(e.id)?.cls === cls) : list;
    const delta = (id: string): { delta: number; isNew?: boolean } => {
      const pr = prev?.[key]; const r = gRank.get(id);
      if (!pr || r === undefined) return { delta: 0 };
      return pr[id] === undefined ? { delta: 0, isNew: true } : { delta: pr[id] - r };
    };
    const filtering = !!(m.fr || m.mg || q);
    let ranked = classList.map((e, i) => ({ e, rank: i + 1 }));
    if (filtering) {
      ranked = ranked.filter(({ e }) => {
        const p = snap.players.get(e.id)!;
        if (m.fr && e.id !== uid && !this.deps.isFriend(uid, e.id)) return false;
        if (m.mg && !(me?.gid && p.gid === me.gid)) return false;
        return !q || p.name.toLowerCase().includes(q);
      });
    }
    const rows = ranked.slice(0, RANK_TOP_N).map(({ e, rank }) => this.rowOf(e, rank, uid, snap, board, now, delta(e.id)));

    // ของฉัน (ในรายการที่กรองอาชีพแล้ว)
    let meBlock: RankMe | null = null; let meRow: RankRow | null = null;
    const mine = me && (!cls || me.cls === cls) ? this.myEntry(board, period, me, now) : null;
    if (me && mine && !(board === "tower" && !this.deps.tower().some((t) => t.userId === uid))) {
      const idx = classList.findIndex((e) => e.id === uid);
      const cmp = this.cmp(snap, me);
      const ahead = classList.filter((e) => e.id !== uid && cmp(e, mine) < 0);
      let rank = idx >= 0 ? idx + 1 : ahead.length + 1;
      if (idx < 0 && board === "level") {   // เลเวลต่ำกว่ากลุ่มแรกของภาพรวม: นับจริงจากฐานข้อมูล (1 query)
        const ck = `${uid}|${cls ?? ""}|${snap.at}`;   // นับเต็มตารางครั้งเดียวต่อภาพรวม (6 ชั่วโมง) ต่อคน — ไม่อ่านทั้งตารางซ้ำทุกครั้งที่เปิดหน้า
        let cnt = this.countCache.get(ck);
        if (cnt === undefined) {
          const c = await this.deps.db.prepare(`SELECT COUNT(*) AS n FROM characters WHERE (level > ? OR (level = ? AND exp > ?))${cls ? ' AND "class" = ?' : ""}`).bind(me.level, me.level, me.exp, ...(cls ? [cls] : [])).first<{ n: number }>().catch(() => null);
          if (c) { cnt = c.n; if (this.countCache.size > 500) this.countCache.clear(); this.countCache.set(ck, cnt); }
        }
        if (cnt !== undefined) rank = cnt + 1;
      }
      const nx = rank > 1 ? ahead[ahead.length - 1] : undefined;
      const d = delta(uid);
      const size = classList.length + (idx >= 0 ? 0 : 1);
      meBlock = { rank, value: mine.v, delta: d.delta, isNew: !!d.isNew, topPct: Math.max(1, Math.ceil((rank / Math.max(1, size)) * 100)), pct: nx ? Math.max(6, Math.min(96, Math.round((mine.v / Math.max(1, nx.v)) * 100))) : 100, next: nx ? { rank: rank - 1, diff: Math.max(1, nx.v - mine.v) } : null, name: me.name };
      if (!rows.some((r) => r.mine)) meRow = this.rowOf(mine, rank, uid, snap, board, now, d, me);
    }
    return { ok: true, msg: { t: "rank_list", board, period, cls, rows, me: meBlock, meRow, total: classList.length, at: snap.at, resetAt } };
  }

  private rowOf(e: Ent, rank: number, uid: string, snap: Snap, board: RankBoard, now: number, d: { delta: number; isNew?: boolean }, fallback?: P): RankRow {
    const p = snap.players.get(e.id) ?? fallback!;
    const row: RankRow = { rank, name: p.name, level: p.level, cls: p.cls, guild: p.guild, value: e.v, delta: d.delta, hr: this.ledger.count(e.id, 2, now), g: p.g, h: p.h, e: p.e, ...(p.ttl != null ? { ttl: p.ttl } : {}) };
    if (d.isNew) row.isNew = true;
    if (board === "level") row.x = Math.min(99.9, Math.floor((p.exp / Math.max(1, expToNext(p.level))) * 1000) / 10);
    if (board === "tower" && e.at) row.at = e.at;
    if (board === "tower" && e.ms !== undefined) row.ms = e.ms;
    if (p.power !== null) row.pw = p.power;
    if (e.id === uid) row.mine = true; else if (this.deps.isFriend(uid, e.id)) row.friend = true;
    return row;
  }

  private guildBoard(uid: string, me: P | null, snap: Snap, q: string, prev: Ranks | null, now: number): ChatServerMsg {
    const gRows = (all: typeof snap.guilds) => all.map((g, i): RankGuildRow => {
      const pr = prev?.guild; const r = i + 1;
      return { rank: r, id: g.id, name: g.name, emblem: g.emblem, level: g.level, members: g.members, cap: GUILD_MAX_MEMBERS, leader: g.leader, points: g.points, delta: pr && pr[g.id] !== undefined ? pr[g.id] - r : 0, ...(pr && pr[g.id] === undefined ? { isNew: true } : {}), ...(me?.gid === g.id ? { mine: true } : {}) };
    });
    const all = gRows(snap.guilds);
    const guilds = q ? all.filter((g) => g.name.toLowerCase().includes(q)) : all;
    const mineG = all.find((g) => g.mine);
    let meBlock: RankMe | null = null;
    if (mineG) {
      const nx = mineG.rank > 1 ? all[mineG.rank - 2] : undefined;
      meBlock = { rank: mineG.rank, value: mineG.points, delta: mineG.delta, isNew: !!mineG.isNew, topPct: Math.max(1, Math.ceil((mineG.rank / Math.max(1, all.length)) * 100)), pct: nx ? Math.max(6, Math.min(96, Math.round((mineG.points / Math.max(1, nx.points)) * 100))) : 100, next: nx ? { rank: mineG.rank - 1, diff: Math.max(1, nx.points - mineG.points) } : null, name: mineG.name };
    }
    void uid; void now;
    return { t: "rank_list", board: "guild", period: 0, cls: null, rows: [], guilds: guilds.slice(0, RANK_TOP_N), me: meBlock, meRow: mineG && !guilds.slice(0, RANK_TOP_N).some((g) => g.mine) ? mineG : null, total: all.length, at: snap.at, resetAt: null };
  }

  // ---------- ส่งหัวใจ ----------
  private async heart(uid: string, nameRaw: unknown, now: number): Promise<RankResult> {
    if (typeof nameRaw !== "string") return fail("BAD_REQUEST");
    const name = nameRaw.trim();
    if (!name || name.length > PROFILE_NAME_MAX || !NAME_RE.test(name)) return fail("BAD_REQUEST");
    const t = (await this.rows(`SELECT c.user_id AS id, c.name AS name, c.level AS level, c.exp AS exp, c."class" AS cls, c.gender AS g, c.hair AS h, c.eyes AS e FROM characters c WHERE c.name = ? COLLATE NOCASE`, name))[0];
    if (!t) return fail("NOT_FOUND");
    if (t.id === uid) return fail("HEART_SELF");
    const me = (await this.rows(`SELECT c.level AS level FROM characters c WHERE c.user_id = ?`, uid))[0];
    if (!me || !(Number(me.level) >= HEART_MIN_LEVEL)) return fail("HEART_LOW_LEVEL");   // นับเฉพาะหัวใจจากตัวละครเลเวล ≥ HEART_MIN_LEVEL (กัน Guest สร้างหลายบัญชีปั๊มรางวัล)
    const r = this.ledger.send(uid, t.id, now);
    if (r === "SELF") return fail("HEART_SELF");
    if (r === "DONE") return fail("HEART_DONE");
    this.deps.save("rankHearts", this.ledger.exportState(now));
    return { ok: true, msg: { t: "rank_heart_ok", name: t.name, hearts: this.ledger.count(t.id, 2, now) } };
  }

  // ---------- รางวัลรายสัปดาห์ (จดหมาย) ----------
  /** ถึงรอบใหม่แล้วหรือยังไม่ได้แจกของสัปดาห์ที่จบ (ครั้งแรกที่รันระบบ = แค่จดสัปดาห์ปัจจุบัน ไม่แจกย้อนหลัง) */
  needsSettle(now = this.deps.now()): boolean { return this.ledger.state.settledWeek === undefined || this.ledger.state.settledWeek < rankWeek(now); }
  async settleIfDue(): Promise<number> {
    const now = this.deps.now();
    if (!this.needsSettle(now) || this.settling) return 0;
    this.settling = true;
    try {
      const st = this.ledger.state, w = rankWeek(now);
      if (st.settledWeek === undefined) { st.settledWeek = w; this.deps.save("rankHearts", this.ledger.exportState(now)); return 0; }
      const ended = w - 1;
      st.settledWeek = w;   // จดก่อนแจก = แจกซ้ำไม่ได้ (พังกลางทางเสียรางวัลดีกว่าแจกซ้ำ)
      this.deps.save("rankHearts", this.ledger.exportState(now));
      const snap = await this.build(ended);   // แท็บหอคอย = ผลของสัปดาห์ที่จบ
      const mails: RewardMail[] = [];
      const add = (userId: string, rank: number, board: RankBoard) => {
        const t = rewardOf(rank); if (!t) return;
        mails.push({ userId, money: t.money, item: t.item ?? null, qty: t.qty ?? 0, note: `รางวัลอันดับ${RANK_BOARD_NAME[board]} #${rank}${board === "heart" ? " (สัปดาห์ที่แล้ว)" : board === "guild" ? " (หัวกิลด์รับแทนกิลด์)" : ""}` });
      };
      for (const b of RANK_BOARDS) {
        if (b === "guild") snap.guilds.slice(0, RANK_TOP_N).forEach((g, i) => add(g.leaderId, i + 1, b));
        else if (b === "rebirth") continue;   // แท็บจุติ: ไม่มีรางวัลรายสัปดาห์ (สเปกไม่ได้กำหนด)
        else if (b === "heart") {
          const l = this.ledger.ids().map((id): Ent => ({ id, v: this.ledger.weekOf(id, ended), t: snap.players.get(id)?.level ?? 0 })).filter((e) => e.v > 0 && snap.players.has(e.id)).sort(this.cmp(snap));
          l.slice(0, RANK_TOP_N).forEach((e, i) => add(e.id, i + 1, b));
        } else snap.lists[b].slice(0, RANK_TOP_N).forEach((e, i) => add(e.id, i + 1, b));
      }
      const top = snap.lists.tower[0], lion = TOWER_WEEKLY_TOP_REWARD;   // อันดับ 1 หอคอย (ไต่ครบ 100 ชั้นเร็วสุดของสัปดาห์) = สกินอัสนีบาตจ้าวหอคอย (เดิมสิงห์ทองคำ)
      if (top && top.v >= TOWER_FLOORS && ITEMS[lion.item]) mails.push({ userId: top.id, money: 0, item: lion.item, qty: lion.qty, note: `รางวัลอันดับ 1 หอคอย (ไต่ครบ ${TOWER_FLOORS} ชั้นเร็วสุดของสัปดาห์): ${ITEMS[lion.item].name}` });
      if (mails.length) await this.deps.mail(mails);
      return mails.length;
    } finally { this.settling = false; }
  }
}
