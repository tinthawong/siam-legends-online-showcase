// ศึกชิงเมือง ฝั่ง ChatHub (ศูนย์กลางเดียวทั้งเซิร์ฟ): ลงชื่อตัวแทน · ตารางเวลา · สายแข่งรอบคัดเลือก · ศึกวันอาทิตย์ · สิทธิ์เข้าห้อง · ผล/เหรียญ/เจ้าเมือง · ร้าน · กล่องคลังเมือง · ภาษี
// กติกาล้วนอยู่ใน shared/guildSiege.ts · สนามจริงอยู่ใน MapRoom (ห้องแยก "guildwar-1^<inst>") · ที่เก็บ server/src/gsStore.ts
// แมตช์ที่สร้างแล้วเก็บใน gs_week (ไม่ใช่แค่หน่วยความจำแบบดวล) ChatHub รีสตาร์ตกลางศึกแล้วยังรับผล/ให้สิทธิ์เข้าห้องต่อได้
// ห้องศึกส่งสัญญาณชีพ (gsAlive) ทุก ~10 วิ: มีสัญญาณ = ห้องยังทำงาน ห้ามตัดสินแทนห้อง · ห้องส่งผลซ้ำจนได้คำตอบ (result คืนผลเดิมเสมอ)
import {
  GS_BLESS, GS_CHEST, GS_CHEST_MIN_MEMBER_DAYS, GS_COIN, GS_MATCH_MS, GS_OPEN_AT, GS_PULL_MS, GS_ROSTER_ERR_TEXT, GS_BUY_ERR_TEXT, GS_SHOP, GS_TAX_PCT, GS_MAP,
  gsAvgLevel, gsBracketResult, gsCheckRoster, gsCoinCapped, gsCoinEligible, gsCoinOf, gsDay, gsMakeBracket, gsMvpScore, gsPlanBuy, gsRegOpen, gsRoundMatches, gsSchedule, gsWeek,
  type GsBracket, type GsEntry, type GsLobby, type GsMemberInfo, type GsMyMatch, type GsPass, type GsPerks, type GsPerson, type GsPlayerStat, type GsSide,
} from "../../../shared/guildSiege";
import { GUILD_DONATE_PER_POINT } from "../../../shared/guild2";
import { gsNewPState, type GsAState, type GsCity, type GsMatchRec, type GsMember, type GsStmt, type GsStore, type GsTeam, type GsWeekState } from "../gsStore";

export interface GsHubDeps {
  now(): number;
  store: GsStore;
  online(uid: string): { name: string; level: number; cls: string | null; room: string | null } | null;
  send(uid: string, m: unknown): void;
  /** ห้องของผู้เล่นตรวจว่าพร้อมเข้าสนามไหม (MapRoom.gsCheck) → null = พร้อม / ข้อความเหตุผล */
  check(uid: string, room: string): Promise<string | null>;
  /** ห้องของผู้เล่น: จำจุดเดิม (quests.gsBack) แล้ววาปเข้าห้องศึก (MapRoom.gsPull) · false = ดึงไม่ได้ */
  pull(uid: string, room: string, pass: GsPass): Promise<boolean>;
  /** สิทธิ์/บัฟจากศึกของผู้เล่นเปลี่ยน → ห้องโหลด gsPerks ใหม่ (MapRoom.gsRefresh) */
  refresh(uid: string, room: string): Promise<void>;
  rng?: () => number;
}
/** endAt = เวลาจบจริงของสนาม (ms) ใช้คิดเวลาแมตช์ตอนตรวจสิทธิ์เหรียญ · roomAt = เวลาสร้างห้องนี้ (ฮับตัดสินเองว่าสนามถูกสร้างใหม่ไหม) · rebuilt = ค่าจากห้อง (รับไว้เข้ากันได้ ไม่ใช้) */
export type GsResultIn = { inst: string; matchId: string; mode: "qual" | "siege"; winner: GsSide; reason: "stone" | "time" | "forfeit"; stats: GsPlayerStat[]; rebuilt?: boolean; endAt?: number; roomAt?: number };
/** winner/reason = ผลที่ฮับบันทึกจริง (อาจต่างจากที่ห้องส่ง เช่น rebuilt) ห้องแสดงตามนี้ */
export type GsResultOut = { coins: Record<string, number>; mvp: string | null; winner: GsSide; reason: string };
export type GsAliveInfo = { roomAt?: number; phase?: "wait" | "fight" | "done" };

const MIN = 60_000, DAY = 86_400_000;
export const GS_GUARD_NAME = "ทหารยามเมือง";
export const GS_TICK_MS = 5000;
/** เลยเวลาเริ่มแล้วไม่เคยได้สัญญาณชีพจากห้องเลย = ห้องไม่ถูกสร้าง (ไม่มีใครเข้า) → ตัดสินเอง: ฝ่ายป้องกันชนะ ไม่มีเหรียญ */
export const GS_NOSHOW_MS = 90_000;
/** เลยเวลาแมตช์ + 5 นาที และไม่มีสัญญาณชีพ ≥ 3 นาที (ห้องล้ม) → ตัดสินเองแบบไม่มีเหรียญ */
export const GS_STALE_MS = 5 * MIN;
/** สัญญาณชีพภายใน 60 วิ = ห้องยังทำงาน · เงียบ ≥ 3 นาที = ถือว่าห้องหาย */
export const GS_BEAT_OK_MS = 60_000, GS_BEAT_LOST_MS = 3 * MIN;
/** เริ่มช้าได้ไม่เกิน: รอบคัดเลือก 15 นาที · ศึกอาทิตย์ 30 นาที (เกินแล้ว: คัดเลือก = เลเวลเฉลี่ยตัวแทนสูงกว่าผ่าน · ศึก = งดศึก) */
export const GS_QUAL_LATE_MS = 15 * MIN, GS_SIEGE_LATE_MS = 30 * MIN;
/** ไม่เกินนี้หลังกดเปิดล็อบบี้ (gs_get) = ได้รับล็อบบี้ใหม่เมื่อมีอะไรเปลี่ยน */
const WATCH_MS = 15 * MIN;
const PUSH_DEBOUNCE_MS = 1000;
const PERK_TTL_MS = 10 * MIN;
const MAX_IDS = 16;

const sideOf = (m: GsMatchRec, uid: string): GsSide | null =>
  m.red.main.includes(uid) || m.red.subs.includes(uid) ? "red" : m.blue.main.includes(uid) || m.blue.subs.includes(uid) ? "blue" : null;
const rosterOf = (m: GsMatchRec): string[] => [...m.red.main, ...m.red.subs, ...m.blue.main, ...m.blue.subs];
const emptyTeam = (t: GsTeam) => t.main.length + t.subs.length === 0;
const weekOfInst = (inst: string): number | null => { const r = /^w(\d+)x/.exec(inst); return r ? Number(r[1]) : null; };
const manages = (g: { role: string } | null): boolean => !!g && (g.role === "leader" || g.role === "officer");   // canManage (หัวกิลด์/รอง)
const ids = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 64).slice(0, MAX_IDS) : []);
const restore = (ws: GsWeekState, snap: string) => { Object.assign(ws, JSON.parse(snap) as GsWeekState); };

export class GsHub {
  private city: GsCity | null = null;
  private loaded: Promise<void> | null = null;
  private weeks = new Map<number, Promise<GsWeekState>>();
  private assign = new Map<string, string>();   // uid → inst ของแมตช์ที่ยังไม่จบ
  private alive = new Map<string, { at: number; red: number; blue: number; phase?: string }>();   // inst → สัญญาณชีพล่าสุดจากห้อง
  private watchers = new Map<string, number>();
  private perkCache = new Map<string, { p: GsPerks; at: number }>();
  private pushWho: Set<string> | "all" | null = null;
  private pushTimer: ReturnType<typeof setTimeout> | null = null;
  private taxAcc = 0;
  private chain: Promise<unknown> = Promise.resolve();
  private timer: ReturnType<typeof setInterval> | null = null;
  private ticking = false;
  private seq = 0;
  private pulled = new Set<string>();   // inst ที่โปรเซสนี้ดึงตัวแล้ว
  private bootAt: number;
  constructor(private d: GsHubDeps) { this.bootAt = d.now(); }

  start() { this.timer ??= setInterval(() => void this.tick(), GS_TICK_MS); }
  dispose() {
    if (this.timer) clearInterval(this.timer); this.timer = null;
    if (this.pushTimer) clearTimeout(this.pushTimer); this.pushTimer = null;
  }
  /** งานที่แก้สถานะทำทีละงาน (กันซื้อซ้อน/ผลซ้อนระหว่างรอฐานข้อมูล) */
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const p = this.chain.then(fn, fn);
    this.chain = p.catch(() => undefined);
    return p;
  }
  private async ready(): Promise<void> {
    this.loaded ??= this.d.store.city().then((c) => { this.city = c; }, (e) => { this.loaded = null; throw e; });
    await this.loaded;
    await this.wk(gsWeek(this.d.now()));
  }
  private wk(week: number): Promise<GsWeekState> {
    let p = this.weeks.get(week);
    if (!p) {
      p = this.d.store.week(week).then((s) => { for (const m of s.live) if (!m.done) for (const u of rosterOf(m)) this.assign.set(u, m.inst); return s; });
      p.catch(() => this.weeks.delete(week));
      this.weeks.set(week, p);
      for (const k of this.weeks.keys()) if (k < week - 1) this.weeks.delete(k);
    }
    return p;
  }
  private async liveOf(inst: string): Promise<{ ws: GsWeekState; m: GsMatchRec } | null> {
    const w = weekOfInst(inst);
    if (w == null) return null;
    const ws = await this.wk(w), m = ws.live.find((x) => x.inst === inst);
    return m ? { ws, m } : null;
  }
  private passOf(m: GsMatchRec, uid: string): GsPass | null {
    const side = sideOf(m, uid);
    if (!side) return null;
    const t = (x: GsTeam) => ({ gid: x.gid, name: x.name, main: [...x.main], subs: [...x.subs] });
    return { inst: m.inst, mode: m.mode, matchId: m.matchId, startAt: m.startAt, side, gid: m[side].gid ?? "", red: t(m.red), blue: t(m.blue), guards: m.guards };
  }
  private myMatch(m: GsMatchRec, uid: string): GsMyMatch | null {
    const side = sideOf(m, uid);
    if (!side) return null;
    const other = side === "red" ? m.blue : m.red;
    return { inst: m.inst, side, startAt: m.startAt, mode: m.mode, role: m[side].main.includes(uid) ? "main" : "sub", canEnter: !m.done && this.d.now() < m.startAt + GS_MATCH_MS, vs: other.name };
  }

  // ---------- สิทธิ์เข้าห้อง (Worker) / สัญญาณชีพ (ห้องศึก) ----------
  /** สิทธิ์เข้าห้องศึกของผู้เล่น · null = ไม่มีแมตช์ที่ยังไม่จบ (Worker ส่งกลับจุดเดิม) */
  async passFor(uid: string): Promise<GsPass | null> {
    await this.ready();
    const inst = this.assign.get(uid);
    if (!inst) return null;
    const x = await this.liveOf(inst);
    if (!x || x.m.done || this.d.now() > x.m.startAt + GS_MATCH_MS + 60 * MIN) return null;
    return this.passOf(x.m, uid);
  }
  /** ห้องศึกแจ้งทุก ~10 วิ ระหว่างรอ/สู้: ห้องยังอยู่ + จำนวนคนแต่ละฝ่าย */
  async aliveBeat(inst: string, present: { red: number; blue: number }, info?: GsAliveInfo): Promise<void> {
    if (typeof inst !== "string" || weekOfInst(inst) == null) return;
    const phase = info?.phase === "wait" || info?.phase === "fight" || info?.phase === "done" ? info.phase : undefined;
    this.alive.set(inst, { at: this.d.now(), red: Number(present?.red) | 0, blue: Number(present?.blue) | 0, ...(phase ? { phase } : {}) });
    if (this.alive.size > 200) this.alive.delete(this.alive.keys().next().value!);
    const roomAt = Number(info?.roomAt);
    if (!Number.isFinite(roomAt) || roomAt <= 0) return;
    await this.serial(async () => {   // สัญญาณแรกของแมตช์: จำเวลาสร้างห้องครั้งแรก (บันทึกครั้งเดียว)
      await this.ready();
      const x = await this.liveOf(inst);
      if (!x || x.m.done || x.m.roomAt != null) return;
      const snap = JSON.stringify(x.ws);
      x.m.roomAt = roomAt;
      try { await this.d.store.commit([this.d.store.saveWeek(x.m.week, x.ws, this.d.now())]); } catch (e) { restore(x.ws, snap); console.error("[gs] roomAt", String(e)); }
    });
  }

  // ---------- ล็อบบี้ ----------
  /** watch = ผู้เล่นกดเปิดเอง (gs_get) → ได้ล็อบบี้ใหม่อัตโนมัติ WATCH_MS · การส่งซ้ำจาก pushLobbies ไม่ต่ออายุ */
  async lobby(uid: string, watch = false): Promise<GsLobby> {
    await this.ready();
    const now = this.d.now(), week = gsWeek(now), ws = await this.wk(week), st = this.d.store, city = this.city;
    if (watch) this.watchers.set(uid, now);
    const g = await st.guildOf(uid), manage = manages(g);
    const regs = await st.regs(week), members = g ? await st.members(g.gid) : [];
    const mem = new Map(members.map((x) => [x.uid, x]));
    const person = (u: string): GsPerson => { const x = mem.get(u), o = this.d.online(u); return { uid: u, name: x?.name ?? o?.name ?? "?", level: x?.level ?? o?.level ?? 0, ...(x?.cls ? { cls: x.cls } : {}), online: !!o }; };
    const myReg = g ? regs.find((r) => r.gid === g.gid) ?? null : null;
    const names: Record<string, string> = {};
    for (const r of regs) names[r.gid] = r.name;
    for (const s of ws.bracket?.seeds ?? []) names[s.gid] = s.name;
    for (const m of ws.live) for (const t of [m.red, m.blue]) if (t.gid) names[t.gid] = t.name;
    if (city) names[city.gid] = city.name;
    const ck = g?.ck ?? (await st.charKey(uid));
    const ps = ck ? await st.player(ck) : gsNewPState(), acc = await st.account(uid);
    const bless = g ? await st.blessOf(g.gid) : 0;
    const inst = this.assign.get(uid), live = inst ? ws.live.find((m) => m.inst === inst && !m.done) : undefined;
    let siege: GsLobby["siege"] = null;
    if (ws.siege) siege = { red: ws.siege.red, blue: ws.siege.blue, ...(ws.siege.inst ? { inst: ws.siege.inst } : {}), ...(ws.siege.winner ? { winner: ws.siege.winner } : {}), ...(ws.siege.reason ? { reason: ws.siege.reason } : {}), guards: ws.siege.guards };
    else if (ws.bracket?.champion || city) siege = { red: ws.bracket?.champion ?? null, blue: city?.gid ?? null, guards: !city };
    return {
      now, week, sched: gsSchedule(week), open: now >= GS_OPEN_AT, regOpen: gsRegOpen(now),
      owner: city ? { gid: city.gid, name: city.name, leader: await st.leaderName(city.gid), since: city.since } : null,
      my: g ? { gid: g.gid, name: g.gname, manage, isOwner: !!city && city.gid === g.gid } : null,
      reg: myReg ? { main: myReg.main.map(person), subs: myReg.subs.map(person), avg: myReg.avg, at: myReg.at } : null,
      members: manage ? members.map((x) => person(x.uid)) : [],
      entries: regs.filter((r) => r.gid !== city?.gid).map((r) => ({ gid: r.gid, name: r.name, n: r.main.length, avg: r.avg })),
      bracket: ws.bracket, names, siege,
      coins: { bal: ps.coins, earned: ps.week === week ? ps.earned : 0, cap: GS_COIN.weeklyCap },
      shop: GS_SHOP.map((it) => ({ id: it.id, bought: acc.shopWeek === week ? acc.shop[it.id] ?? 0 : 0, owned: acc.once.includes(it.id) })),
      chest: this.chestWhy(g, acc, now),
      my_match: live ? this.myMatch(live, uid) : null,
      bless: bless > now ? bless : 0,
    };
  }
  /** ป้ายเมือง (gs_owner_get): ชื่อกิลด์เจ้าเมืองจากแคชในหน่วยความจำ ไม่สร้างล็อบบี้ */
  async ownerName(): Promise<string | null> { await this.ready(); return this.city?.name ?? null; }
  private chestWhy(g: { gid: string; joinedAt: number } | null, a: GsAState, now: number): { can: boolean; why: string } {
    const city = this.city;
    if (!city) return { can: false, why: "ยังไม่มีเจ้าเมือง" };
    if (!g || g.gid !== city.gid) return { can: false, why: "เฉพาะสมาชิกกิลด์เจ้าเมือง" };
    if (now - g.joinedAt < GS_CHEST_MIN_MEMBER_DAYS * DAY) return { can: false, why: `ต้องอยู่ในกิลด์ครบ ${GS_CHEST_MIN_MEMBER_DAYS} วัน` };
    if (a.chestDay === gsDay(now)) return { can: false, why: "รับแล้ววันนี้" };
    return { can: true, why: "" };
  }
  /** ส่งล็อบบี้ใหม่ให้คนที่เปิดดูอยู่ · รวมหลายเหตุการณ์ใน PUSH_DEBOUNCE_MS เป็นครั้งเดียว · ไม่ต่ออายุการเฝ้าดู */
  private pushLobbies(only?: Iterable<string>) {
    if (this.pushWho !== "all") {
      if (!only) this.pushWho = "all";
      else { this.pushWho ??= new Set(); for (const u of only) this.pushWho.add(u); }
    }
    this.pushTimer ??= setTimeout(() => this.flushLobbies(), PUSH_DEBOUNCE_MS);
  }
  private flushLobbies() {
    const who = this.pushWho, now = this.d.now();
    this.pushWho = null; this.pushTimer = null;
    for (const [u, at] of this.watchers) {
      if (now - at > WATCH_MS || !this.d.online(u)) { this.watchers.delete(u); continue; }
      if (who !== "all" && !who?.has(u)) continue;
      void this.lobby(u).then((l) => this.d.send(u, { t: "gs_lobby", l })).catch(() => undefined);
    }
  }
  private note(uid: string, text: string, ok?: boolean) { this.d.send(uid, { t: "gs_note", text, ...(ok ? { ok: true } : {}) }); }
  left(uid: string) { this.watchers.delete(uid); }

  // ---------- ลงชื่อ ----------
  register(uid: string, mainRaw: unknown, subsRaw: unknown): Promise<string | null> {
    return this.serial(async () => {
      await this.ready();
      const now = this.d.now(), week = gsWeek(now), st = this.d.store;
      if (!gsRegOpen(now)) return "นอกเวลาลงชื่อ (จันทร์ 00:00 ถึงศุกร์ 23:59)";
      const g = await st.guildOf(uid);
      if (!g) return "ต้องอยู่ในกิลด์";
      if (!manages(g)) return "เฉพาะหัวกิลด์/รองหัวกิลด์";
      if ((await this.wk(week)).bracket) return "ปิดรับลงชื่อแล้ว";
      const main = ids(mainRaw), subs = ids(subsRaw);
      const members = await st.members(g.gid), mem = new Map(members.map((x) => [x.uid, x]));
      const info = new Map<string, GsMemberInfo>(members.map((x) => [x.uid, { uid: x.uid, name: x.name, level: x.level }]));
      const e = gsCheckRoster(main, subs, info);
      if (e) return GS_ROSTER_ERR_TEXT[e];
      const all = [...main, ...subs], locks = await st.locks(week, all);
      for (const u of all) {
        const l = locks.get(u), x = mem.get(u)!;
        if (l && l.gid !== g.gid) return `${x.name} ลงชื่อกับกิลด์อื่นแล้วในสัปดาห์นี้`;
        if (l && l.ck !== x.ck) return `${x.name}: บัญชีนี้ลงชื่อด้วยตัวละครอื่นแล้วในสัปดาห์นี้`;
      }
      const stmts: GsStmt[] = [st.saveReg({ week, gid: g.gid, name: g.gname, main, subs, avg: gsAvgLevel(main, info), by: uid, at: now })];
      for (const u of all) if (!locks.has(u)) stmts.push(st.lock(week, u, g.gid, mem.get(u)!.ck, now));
      await st.commit(stmts);
      this.note(uid, this.city?.gid === g.gid ? "ลงชื่อฝ่ายป้องกันเมืองแล้ว" : "ลงชื่อศึกชิงเมืองแล้ว", true);
      this.pushLobbies();
      return null;
    });
  }
  unregister(uid: string): Promise<string | null> {
    return this.serial(async () => {
      await this.ready();
      const now = this.d.now(), week = gsWeek(now), st = this.d.store;
      if (!gsRegOpen(now)) return "นอกเวลาลงชื่อ";
      const g = await st.guildOf(uid);
      if (!manages(g)) return "เฉพาะหัวกิลด์/รองหัวกิลด์";
      await st.commit([st.delReg(week, g!.gid)]);
      this.note(uid, "ถอนชื่อแล้ว", true);
      this.pushLobbies();
      return null;
    });
  }

  // ---------- ตารางเวลา ----------
  /** ทุก GS_TICK_MS: แมตช์ค้าง (สัปดาห์นี้+สัปดาห์ก่อน) · รอบคัดเลือก · ศึกวันอาทิตย์ · แล้วดึงตัวแทนเข้าสนาม (นอกล็อก) */
  async tick(): Promise<void> {
    if (this.ticking) return;
    this.ticking = true;
    let pulls: GsMatchRec[] = [];
    try { pulls = await this.serial(() => this.step()); }
    catch (e) { console.error("[gs] tick", String(e)); }
    finally { this.ticking = false; }
    if (pulls.length) await Promise.all(pulls.map((m) => this.pullMatch(m)));
  }
  private async step(): Promise<GsMatchRec[]> {
    const now = this.d.now();
    if (now < GS_OPEN_AT) return [];
    await this.ready();
    const week = gsWeek(now), s = gsSchedule(week), ws = await this.wk(week), st = this.d.store, out: GsMatchRec[] = [];
    let changed = false;
    // 1) แมตช์ค้าง (รวมสัปดาห์ก่อนหลังจันทร์ 00:00)
    for (const w of week - 1 >= gsWeek(GS_OPEN_AT) ? [week - 1, week] : [week]) if (await this.sweep(await this.wk(w), now)) changed = true;
    // 2) รอบคัดเลือก (สร้างสายแข่งครั้งเดียวตอนรอบแรกถึงเวลา)
    for (let r = 1; r <= s.qual.length; r++) {
      const due = s.qual[r - 1];
      if (now < due - GS_PULL_MS) break;
      if (!ws.bracket) {
        const snap = JSON.stringify(ws);
        try { ws.bracket = await this.build(week); await st.commit([st.saveWeek(week, ws, now)]); } catch (e) { restore(ws, snap); throw e; }
        changed = true;
      }
      const b = ws.bracket!, rounds = b.size > 1 ? Math.log2(b.size) : 0;
      if (r > rounds) {
        if (ws.round < s.qual.length) { const snap = JSON.stringify(ws); ws.round = s.qual.length; try { await st.commit([st.saveWeek(week, ws, now)]); } catch (e) { restore(ws, snap); throw e; } }
        break;
      }
      if (b.matches.some((x) => x.round < r && !x.winner && x.a && x.b)) break;   // รอบก่อนยังไม่จบ
      const todo = gsRoundMatches(b, r).filter((x) => !x.inst);   // คู่ที่ยังไม่ได้สร้าง (รวมคู่ที่ตกหล่นของรอบที่เริ่มไปแล้ว)
      if (!todo.length) {
        if (ws.round < r) { const snap = JSON.stringify(ws); ws.round = r; try { await st.commit([st.saveWeek(week, ws, now)]); } catch (e) { restore(ws, snap); throw e; } }
        continue;
      }
      const snap = JSON.stringify(ws);
      if (now > due + GS_QUAL_LATE_MS) {   // เลยเวลาเริ่มช้าสุด: ตัวแทนเลเวลเฉลี่ยสูงกว่าผ่าน (ไม่เล่น ไม่มีเหรียญ)
        const avg = new Map(b.seeds.map((x) => [x.gid, x.avg]));
        try {
          for (const x of todo) gsBracketResult(b, x.id, (avg.get(x.a!) ?? 0) >= (avg.get(x.b!) ?? 0) ? x.a! : x.b!, "late");
          ws.round = Math.max(ws.round, r);
          await st.commit([st.saveWeek(week, ws, now)]);
        } catch (e) { restore(ws, snap); throw e; }
        console.warn("[gs] รอบคัดเลือกเริ่มช้าเกิน 15 นาที ตัดสินด้วยเลเวลเฉลี่ย", week, r, todo.map((x) => `${x.a}v${x.b}`).join(","));
        for (const x of todo) await this.noteGuilds([x.a!, x.b!], "รอบคัดเลือกเริ่มไม่ทันเวลา ตัดสินด้วยเลเวลเฉลี่ยตัวแทน (ไม่มีเหรียญ)");
        changed = true;
        continue;
      }
      const startAt = now <= due - GS_PULL_MS + 30_000 ? due : now + GS_PULL_MS;   // ช้ากว่ากำหนด (เซิร์ฟเพิ่งเปิด) = ให้เวลาเตรียมตัวเท่าเดิม
      const made: GsMatchRec[] = [];
      try {
        for (const bm of todo) {
          const m = await this.makeMatch(week, "qual", bm.id, bm.a!, bm.b!, startAt, null);
          bm.inst = m.inst; bm.red = m.red.gid ?? undefined; bm.blue = m.blue.gid ?? undefined;
          ws.live.push(m); made.push(m);
        }
        ws.round = Math.max(ws.round, r);
        await st.commit([st.saveWeek(week, ws, now)]);   // ทั้งรอบบันทึกครั้งเดียว
      } catch (e) { restore(ws, snap); throw e; }
      for (const mm of made) {
        for (const u of rosterOf(mm)) this.assign.set(u, mm.inst);
        const m = ws.live.find((x) => x.inst === mm.inst);   // resolve ก่อนหน้าล้ม = ออบเจกต์ใหม่
        if (!m || m.done) continue;
        if (emptyTeam(m.red) || emptyTeam(m.blue)) await this.resolve(ws, m, emptyTeam(m.red) ? "blue" : "red", "forfeit", [], false).catch((e) => console.error("[gs] forfeit", String(e)));   // ล้ม = sweep รอบหน้าทำซ้ำ
        else out.push(m);
      }
      changed = true;
    }
    // 3) ศึกชิงเมือง (อาทิตย์): แชมป์รอบคัดเลือก (แดง) บุกเจ้าเมือง (น้ำเงิน)
    if (!ws.siege && now >= s.siege - GS_PULL_MS && !ws.live.some((m) => m.mode === "qual" && !m.done)) {
      const snap = JSON.stringify(ws), city = this.city;
      let m: GsMatchRec | null = null;
      try {
        if (!ws.bracket) ws.bracket = await this.build(week);
        const champ = ws.bracket.champion;
        if (now > s.siege + GS_SIEGE_LATE_MS) {   // เริ่มช้าเกิน 30 นาที = งดศึกสัปดาห์นี้ เจ้าเมืองเดิมครองต่อ (ไม่มี = ยังไม่มี)
          ws.siege = { none: true, red: champ, blue: city?.gid ?? null, redName: "", blueName: city?.name ?? "", guards: !city, reason: "late" };
          await st.commit([st.saveWeek(week, ws, now), st.ownerLog(week, city, city?.gid ?? null, "late", now)]);
          console.warn("[gs] ศึกชิงเมืองเริ่มช้าเกิน 30 นาที งดศึก", week, champ);
          if (champ) await this.noteGuilds([champ, ...(city ? [city.gid] : [])], "ศึกชิงเมืองสัปดาห์นี้เริ่มไม่ทันเวลา งดศึก เจ้าเมืองเดิมครองต่อ");
        } else if (!champ || champ === city?.gid) {
          ws.siege = { none: true, red: null, blue: city?.gid ?? null, redName: "", blueName: city?.name ?? "", guards: false };
          await st.commit([st.saveWeek(week, ws, now), st.ownerLog(week, city, city?.gid ?? null, "no_siege", now)]);
        } else {
          const startAt = now <= s.siege - GS_PULL_MS + 30_000 ? s.siege : now + GS_PULL_MS;
          m = await this.makeMatch(week, "siege", `${week}-siege`, champ, city?.gid ?? null, startAt, "red");
          ws.siege = { red: m.red.gid, blue: m.blue.gid, redName: m.red.name, blueName: m.blue.name, guards: m.guards, inst: m.inst };
          ws.live.push(m);
          await st.commit([st.saveWeek(week, ws, now)]);
        }
      } catch (e) { restore(ws, snap); throw e; }
      if (m) {
        for (const u of rosterOf(m)) this.assign.set(u, m.inst);
        const redOk = !emptyTeam(m.red), blueOk = m.guards || !emptyTeam(m.blue);
        if (!redOk || !blueOk) await this.resolve(ws, m, redOk ? "red" : "blue", "forfeit", [], false).catch((e) => console.error("[gs] forfeit", String(e)));   // เจ้าเมืองไม่ลงชื่อ = เสียเมือง · ฝ่ายบุกไม่มีใคร = เจ้าเมืองครองต่อ
        else out.push(m);
      }
      changed = true;
    }
    // 4) แมตช์ที่อยู่ช่วงดึงตัวแต่โปรเซสนี้ยังไม่เคยดึง (ฮับรีสตาร์ตระหว่างบันทึกกับดึง): ดึงตัวจริงที่ยังไม่อยู่ในสนาม
    for (const w of [week - 1, week]) {
      const wsx = this.weeks.has(w) ? await this.wk(w) : null;
      for (const m of wsx?.live ?? []) {
        if (m.done || this.pulled.has(m.inst) || now < m.startAt - GS_PULL_MS || now >= m.startAt + GS_MATCH_MS || out.some((x) => x.inst === m.inst)) continue;
        const a = this.alive.get(m.inst);
        if (a?.phase === "done") continue;   // สนามจบแล้ว รอส่งผล: ไม่ดึงใครเข้า
        if (m.roomAt != null && !a && now - this.bootAt < 15_000) continue;   // ห้องเคยมีแล้ว: รอสัญญาณชีพ (บอกช่วงสนาม) ก่อนดึงซ้ำ
        out.push(m);
      }
    }
    if (changed) this.pushLobbies();
    return out;
  }
  /** แมตช์ที่ยังไม่จบของสัปดาห์หนึ่ง: ฝั่งว่าง = ฟาวล์ · ไม่เคยมีสัญญาณชีพ = ไม่มีใครมา · เลยเวลาและห้องเงียบ = ห้องหาย */
  private async sweep(ws: GsWeekState, now: number): Promise<boolean> {
    let changed = false;
    for (const inst of ws.live.map((x) => x.inst)) {
      const m = ws.live.find((x) => x.inst === inst);   // หาใหม่ทุกรอบ: resolve ที่ล้มคืนสถานะด้วยออบเจกต์ใหม่
      if (!m || m.done) continue;
      const redEmpty = emptyTeam(m.red), blueEmpty = !m.guards && emptyTeam(m.blue);
      if (redEmpty || blueEmpty) { await this.resolve(ws, m, redEmpty ? "blue" : "red", "forfeit", [], false); changed = true; continue; }
      const beat = this.alive.get(m.inst)?.at;
      if (beat != null && now - beat < GS_BEAT_OK_MS) continue;   // ห้องยังทำงาน: รอผลจากห้อง
      const quiet = now - (beat ?? this.bootAt);
      const noShow = beat == null && now > m.startAt + GS_NOSHOW_MS && (m.startAt >= this.bootAt + 60_000 || now - this.bootAt >= GS_BEAT_LOST_MS);   // เพิ่งรีสตาร์ต: รอสัญญาณชีพ 3 นาที
      const stale = now > m.startAt + GS_MATCH_MS + GS_STALE_MS && quiet >= GS_BEAT_LOST_MS;
      if (noShow || stale) {
        console.warn("[gs] ตัดสินแมตช์แทนห้อง (ฝ่ายป้องกันชนะ ไม่มีเหรียญ)", m.inst, noShow ? "no_show" : "stale");
        await this.resolve(ws, m, "blue", "forfeit", [], false);
        changed = true;
      }
    }
    return changed;
  }
  private async noteGuilds(gids: string[], text: string) {
    for (const gid of gids) for (const x of await this.d.store.members(gid).catch(() => [] as GsMember[])) if (this.d.online(x.uid)) this.note(x.uid, text);
  }
  /** สายแข่งจากรายชื่อที่ลงไว้ (ไม่รวมเจ้าเมือง) · เลเวลเฉลี่ยจากตัวแทนตัวจริงที่ยังอยู่กิลด์ ณ ตอนสร้าง */
  private async build(week: number): Promise<GsBracket> {
    const entries: GsEntry[] = [];
    for (const r of await this.d.store.regs(week)) {
      if (r.gid === this.city?.gid) continue;
      const t = await this.team(week, r.gid);
      if (!t || !t.team.main.length) continue;
      entries.push({ gid: r.gid, name: t.team.name, avg: gsAvgLevel(t.team.main, t.info) });
    }
    return gsMakeBracket(week, entries);
  }
  /** รายชื่อฝั่งหนึ่ง ณ ตอนสร้างแมตช์: ตัดคนที่ออกจากกิลด์/สลับตัวละครไปแล้ว (ตัวละครต้องตรงกับที่ลงชื่อ) */
  private async team(week: number, gid: string): Promise<{ team: GsTeam; ck: Record<string, string>; info: Map<string, GsMemberInfo> } | null> {
    const st = this.d.store, reg = (await st.regs(week)).find((r) => r.gid === gid);
    const name = (await st.guildName(gid)) ?? reg?.name ?? "?";
    if (!reg) return { team: { gid, name, main: [], subs: [] }, ck: {}, info: new Map() };
    const members = await st.members(gid), mem = new Map<string, GsMember>(members.map((x) => [x.uid, x]));
    const locks = await st.locks(week, [...reg.main, ...reg.subs]);
    const okU = (u: string) => { const x = mem.get(u), l = locks.get(u); return !!x && !!l && l.gid === gid && l.ck === x.ck; };
    const main = reg.main.filter(okU), subs = reg.subs.filter(okU), ck: Record<string, string> = {};
    for (const u of [...main, ...subs]) ck[u] = mem.get(u)!.ck;
    return { team: { gid, name, main, subs }, ck, info: new Map(members.map((x) => [x.uid, { uid: x.uid, name: x.name, level: x.level }])) };
  }
  private async makeMatch(week: number, mode: "qual" | "siege", matchId: string, a: string, b: string | null, startAt: number, aSide: GsSide | null): Promise<GsMatchRec> {
    const rng = this.d.rng ?? Math.random, now = this.d.now();
    const ta = await this.team(week, a), tb = b ? await this.team(week, b) : null;
    const guard: GsTeam = { gid: null, name: GS_GUARD_NAME, main: [], subs: [] };
    const A = ta!.team, B = tb?.team ?? guard;
    const aRed = aSide ? aSide === "red" : rng() < 0.5;
    return {
      inst: `w${week}x${now.toString(36)}${(++this.seq).toString(36)}${Math.floor(rng() * 1e6).toString(36)}`, matchId, mode, week, startAt, created: now,
      red: aRed ? A : B, blue: aRed ? B : A, guards: !tb, ck: { ...ta!.ck, ...(tb?.ck ?? {}) },
    };
  }
  /** ดึงตัวจริงที่ออนไลน์เข้าสนาม + แจ้ง gs_call ทุกคน · ตัวสำรองไม่ถูกดึง (ห้องรับเฉพาะเมื่อมีที่ว่าง) กดเข้าสนามเองได้ */
  /** ตัวจริงที่ออฟไลน์/ดึงไม่ได้ k คน = ดึงตัวสำรองที่ออนไลน์แทนได้ไม่เกิน k คน (ห้องให้เข้าช่องของตัวจริงที่ยังไม่เคยเข้า) · ตัวสำรองที่เหลือได้แค่แจ้ง */
  private async pullMatch(m: GsMatchRec): Promise<void> {
    this.pulled.add(m.inst);
    if (this.pulled.size > 200) this.pulled.delete(this.pulled.keys().next().value!);
    const room = `${GS_MAP}^${m.inst}`;
    const one = async (u: string): Promise<boolean> => {   // true = อยู่ในสนามแล้ว/ดึงสำเร็จ
      const o = this.d.online(u);
      if (!o) return false;
      if (o.room === room) return true;
      const mm = this.myMatch(m, u), pass = this.passOf(m, u);
      if (!mm || !pass) return false;
      this.d.send(u, { t: "gs_call", m: mm });
      const why = await this.pullOne(u, pass).catch(() => "เข้าสนามไม่สำเร็จ");
      if (why) this.note(u, `ยังเข้าสนามไม่ได้: ${why} (กดเข้าสนามได้เมื่อพร้อม)`);
      return !why;
    };
    await Promise.all((["red", "blue"] as const).map(async (side) => {
      const t = m[side];
      let need = (await Promise.all(t.main.map(one))).filter((x) => !x).length;
      for (const u of t.subs) {
        const o = this.d.online(u);
        if (!o || o.room === room) { if (o) need = Math.max(0, need - 1); continue; }
        if (need > 0 && (await one(u))) { need--; continue; }
        const mm = this.myMatch(m, u);
        if (mm) { this.d.send(u, { t: "gs_call", m: mm }); this.note(u, "คุณเป็นตัวสำรอง กดเข้าสนามได้เมื่อตัวจริงขาด"); }
      }
    }));
  }
  private async pullOne(uid: string, pass: GsPass): Promise<string | null> {
    const room = this.d.online(uid)?.room;
    if (!room) return "กำลังเดินทาง ลองใหม่อีกครั้ง";
    if (room === `${GS_MAP}^${pass.inst}`) return "อยู่ในสนามแล้ว";
    if (room.includes("^")) return "ออกจากดันเจี้ยน/หอคอย/สนามอื่นก่อน";
    const why = await this.d.check(uid, room).catch(() => "ไม่พร้อมเข้าสนาม");
    if (why) return why;
    return (await this.d.pull(uid, room, pass).catch(() => false)) ? null : "เข้าสนามไม่สำเร็จ";
  }
  /** gs_enter: ตัวแทน (ตัวจริง/สำรอง) ที่มีแมตช์ค้างอยู่ขอเข้าสนามเอง */
  async enter(uid: string): Promise<string | null> {
    const pass = await this.passFor(uid);
    if (!pass) return "ไม่มีแมตช์ของคุณตอนนี้";
    if (this.d.now() < pass.startAt - GS_PULL_MS) return "ยังไม่ถึงเวลาเข้าสนาม";
    return this.pullOne(uid, pass);
  }

  // ---------- ผลแมตช์ (MapRoom ของห้องศึกเรียก) ----------
  /** เรียกซ้ำด้วย inst เดิม = ได้ผลเดิม ไม่คิดซ้ำ (รวมแมตช์ที่ฮับตัดสินไปแล้ว) · null = ไม่รู้จักแมตช์นี้ */
  result(r: GsResultIn): Promise<GsResultOut | null> {
    return this.serial(async () => {
      await this.ready();
      const x = await this.liveOf(String(r?.inst ?? ""));
      if (!x || x.m.matchId !== r.matchId || x.m.mode !== r.mode) return null;
      if (x.m.done) return { coins: x.m.coins ?? {}, mvp: x.m.mvp ?? null, winner: x.m.winner ?? "blue", reason: x.m.reason ?? "forfeit" };
      const m = x.m, end = Number(r.endAt);
      const endAt = Number.isFinite(end) ? Math.max(m.startAt, Math.min(m.startAt + GS_MATCH_MS, end)) : undefined;
      const roomAt = Number(r.roomAt), rebuilt = m.roomAt != null && Number.isFinite(roomAt) && roomAt - m.roomAt > 5000;   // มีห้องก่อนหน้า (สัญญาณชีพแรก) เก่ากว่าห้องที่ส่งผล > 5 วิ
      if (rebuilt && r.reason !== "stone") {   // สนามสร้างใหม่กลางแมตช์ ผลไม่น่าเชื่อ: คัดเลือก = เลเวลเฉลี่ยสูงกว่าผ่าน · ศึก = เจ้าเมืองไม่เปลี่ยน · ไม่มีเหรียญ
        let w: GsSide = "blue";
        if (m.mode === "qual") {
          const seeds = x.ws.bracket?.seeds ?? [], ai = seeds.findIndex((s) => s.gid === m.red.gid), bi = seeds.findIndex((s) => s.gid === m.blue.gid);
          const av = (i: number) => (i >= 0 ? seeds[i].avg : -1);
          w = av(ai) !== av(bi) ? (av(ai) > av(bi) ? "red" : "blue") : ai >= 0 && (bi < 0 || ai < bi) ? "red" : "blue";
        }
        console.warn("[gs] ผลจากสนามที่สร้างใหม่ ไม่ใช้ผู้ชนะจากห้อง", m.inst, r.winner, "→", w);
        const out = await this.resolve(x.ws, m, w, "rebuilt", [], false);
        await this.noteGuilds([m.red.gid, m.blue.gid].filter((g): g is string => !!g), m.mode === "qual" ? "สนามขัดข้องกลางแมตช์ ตัดสินด้วยเลเวลเฉลี่ยตัวแทน (ไม่มีเหรียญ)" : "สนามขัดข้องกลางศึก เจ้าเมืองไม่เปลี่ยน (ไม่มีเหรียญ)");
        return out;
      }
      const winner: GsSide = r.winner === "red" ? "red" : "blue", reason = r.reason === "stone" || r.reason === "time" ? r.reason : "forfeit";
      return this.resolve(x.ws, m, winner, reason, Array.isArray(r.stats) ? r.stats : [], reason !== "forfeit", endAt);
    });
  }
  /** ตัดสินแมตช์ (ภายในล็อก): เหรียญ/MVP · เดินสายแข่ง · เปลี่ยนเจ้าเมือง · บันทึกรวดเดียว */
  private async resolve(ws: GsWeekState, m: GsMatchRec, winner: GsSide, reason: string, stats: GsPlayerStat[], award: boolean, endAt?: number): Promise<GsResultOut> {
    const now = this.d.now(), st = this.d.store, week = gsWeek(now);
    const snap = JSON.stringify(ws), oldCity = this.city;
    const coins: Record<string, number> = {}, perk = new Set<string>(), stmts: GsStmt[] = [];
    let mvp: string | null = null, newCity: GsCity | null | undefined;
    try {
      if (award) {
        const matchMs = Math.max(1, Math.min(GS_MATCH_MS, (endAt ?? now) - m.startAt)), by = new Map<string, GsPlayerStat>();   // เวลาจบจริงจากห้อง (ผลมาช้าไม่ทำให้เสียสิทธิ์เหรียญ)
        for (const s of stats) if (s && typeof s.uid === "string" && !by.has(s.uid) && sideOf(m, s.uid) === s.side) by.set(s.uid, s);
        const elig = [...by.values()].filter((s) => gsCoinEligible(Number(s.presentMs) || 0, matchMs, Number(s.idleMaxMs) || 0));
        const score = (s: GsPlayerStat) => gsMvpScore({ kills: s.kills | 0, struct: s.struct | 0, caps: s.caps | 0, deaths: s.deaths | 0 });
        const best = [...elig].sort((p, q) => score(q) - score(p) || (q.kills | 0) - (p.kills | 0) || (p.deaths | 0) - (q.deaths | 0) || p.uid.localeCompare(q.uid))[0];
        mvp = best?.uid ?? null;
        for (const s of elig) {
          const ck = m.ck[s.uid] ?? (await st.charKey(s.uid));
          if (!ck) continue;
          const p = await st.player(ck), won = s.side === winner;
          if (p.week !== week) { p.week = week; p.earned = 0; }
          const got = gsCoinCapped(p.earned, gsCoinOf(m.mode, won, s.uid === mvp));
          p.coins += got; p.earned += got; coins[s.uid] = got;
          if (m.mode === "siege" && won && !p.conqueror) { p.conqueror = true; perk.add(s.uid); }   // ชนะศึกชิงเมืองครั้งแรก = ฉายาผู้พิชิตเมือง
          stmts.push(st.savePlayer(ck, p, now));
        }
      }
      m.done = true; m.winner = winner; m.reason = reason; m.coins = coins; m.mvp = mvp; m.endedAt = now;
      stmts.push(st.matchLog(m, now));
      const wgid = m[winner].gid;
      if (m.mode === "qual" && ws.bracket && wgid) gsBracketResult(ws.bracket, m.matchId, wgid, reason);
      if (m.mode === "siege") {
        if (ws.siege) { ws.siege.winner = winner; ws.siege.reason = reason; }
        if (winner === "red" && m.red.gid && m.red.gid !== oldCity?.gid) {
          newCity = { gid: m.red.gid, name: m.red.name, since: now };
          stmts.push(st.saveCity(newCity, now), st.ownerLog(m.week, newCity, oldCity?.gid ?? null, reason === "forfeit" ? "forfeit" : "conquer", now));
        } else stmts.push(st.ownerLog(m.week, oldCity, oldCity?.gid ?? null, reason === "rebuilt" ? "rebuilt" : "defend", now));
      }
      stmts.push(st.saveWeek(m.week, ws, now));
      await st.commit(stmts);
    } catch (e) {   // บันทึกไม่สำเร็จ: คืนสถานะในหน่วยความจำ (ห้องเรียกซ้ำได้)
      restore(ws, snap);
      throw e;
    }
    for (const u of rosterOf(m)) if (this.assign.get(u) === m.inst) this.assign.delete(u);
    this.alive.delete(m.inst);
    if (newCity !== undefined) {
      this.city = newCity;
      for (const gid of [oldCity?.gid, newCity?.gid]) if (gid) for (const x of await st.members(gid).catch(() => [] as GsMember[])) perk.add(x.uid);
    }
    this.refresh(perk);
    this.pushLobbies();
    return { coins, mvp, winner, reason };
  }
  /** สิทธิ์/บัฟของผู้เล่นเปลี่ยน (เจ้าเมือง/ฉายา/สาส์น/ออก-เข้ากิลด์/เปลี่ยนตำแหน่ง): ล้างแคช + ให้ห้องที่อยู่โหลดใหม่ */
  refresh(uids: Iterable<string>) {
    for (const u of uids) {
      this.perkCache.delete(u);
      const room = this.d.online(u)?.room;
      if (room) void this.d.refresh(u, room).catch(() => undefined);
    }
  }
  /** ล้างแคชสิทธิ์อย่างเดียว (สลับตัวละคร: ห้องจะเรียก gsPerks ใหม่ตอนเข้าแมพ) */
  forget(uid: string) { this.perkCache.delete(uid); }

  // ---------- สิทธิ์/บัฟ (MapRoom เรียกตอนเข้าแมพ/เมื่อได้ gsRefresh) ----------
  async perks(uid: string): Promise<GsPerks> {
    const now = this.d.now(), c = this.perkCache.get(uid);
    if (c && now - c.at < PERK_TTL_MS) return { ...c.p, blessUntil: c.p.blessUntil > now ? c.p.blessUntil : 0 };
    await this.ready();
    const st = this.d.store, g = await st.guildOf(uid), city = this.city;
    const owner = !!city && !!g && g.gid === city.gid;
    const ck = g?.ck ?? (await st.charKey(uid)), p = ck ? await st.player(ck) : gsNewPState();
    const bless = g ? await st.blessOf(g.gid) : 0;
    const out: GsPerks = { owner, lord: owner && g!.role === "leader", conqueror: p.conqueror, kunsuek: p.kunsuek, blessUntil: bless > now ? bless : 0 };
    this.perkCache.set(uid, { p: out, at: now });
    if (this.perkCache.size > 5000) this.perkCache.delete(this.perkCache.keys().next().value!);
    return out;
  }

  // ---------- ภาษีร้าน NPC ในเมืองหลัก → แต้มกิลด์เจ้าเมือง ----------
  async tax(_uid: string, spent: number): Promise<void> {
    await this.ready();
    const city = this.city, v = Number(spent);
    if (!city || !Number.isFinite(v) || v <= 0) return;
    this.taxAcc += (Math.min(v, 1e12) * GS_TAX_PCT) / 100;
    const pts = Math.floor(this.taxAcc / GUILD_DONATE_PER_POINT);
    if (pts <= 0) return;
    this.taxAcc -= pts * GUILD_DONATE_PER_POINT;
    try { await this.d.store.commit([this.d.store.addGuildPoints(city.gid, pts)]); }
    catch (e) { this.taxAcc += pts * GUILD_DONATE_PER_POINT; console.error("[gs] tax", String(e)); }
  }

  // ---------- ร้านเหรียญศึก (เหรียญต่อตัวละคร · โควตา/ของครั้งเดียวต่อบัญชี) ----------
  buy(uid: string, id: string): Promise<string | null> {
    return this.serial(async () => {
      await this.ready();
      const st = this.d.store, now = this.d.now(), week = gsWeek(now), g = await st.guildOf(uid);
      const ck = g?.ck ?? (await st.charKey(uid));
      if (!ck) return "ไม่พบตัวละคร";
      const p = await st.player(ck), a = await st.account(uid);
      if (a.shopWeek !== week) { a.shopWeek = week; a.shop = {}; }
      const it = gsPlanBuy(id, p.coins, a.shop[id] ?? 0, a.once.includes(id), !!g);
      if (typeof it === "string") return GS_BUY_ERR_TEXT[it];
      p.coins -= it.price; a.shop[id] = (a.shop[id] ?? 0) + 1;
      if (it.once) a.once.push(id);
      if (it.kind === "title") p.kunsuek = true;
      const stmts = [st.savePlayer(ck, p, now), st.saveAccount(uid, a, now)];
      if (it.kind === "bless") stmts.push(st.setBless(g!.gid, Math.max(now, await st.blessOf(g!.gid)) + GS_BLESS.ms));   // มีผลอยู่แล้ว = ต่อเวลา
      if (it.give?.length) stmts.push(st.mail(uid, { title: `ร้านเหรียญศึก: ${it.name}`, body: "ของที่ซื้อจากร้านเหรียญศึก", items: it.give.map((x) => ({ item: x.item, qty: x.count })) }, now));
      try { await st.commit(stmts); }   // หักเหรียญ + โควตา + จดหมาย ใน batch เดียว: ล้ม = ไม่มีอะไรเปลี่ยน
      catch (e) { console.error("[gs] buy", String(e)); return "ระบบขัดข้อง ยังไม่ได้หักเหรียญ ลองใหม่อีกครั้ง"; }
      this.note(uid, it.give?.length ? `ซื้อ ${it.name} แล้ว ของอยู่ในจดหมาย` : `ซื้อ ${it.name} แล้ว`, true);
      const who = it.kind === "bless" ? (await st.members(g!.gid).catch(() => [] as GsMember[])).map((x) => x.uid) : [uid];
      if (it.kind === "title" || it.kind === "bless") this.refresh(who);
      this.pushLobbies(who);
      return null;
    });
  }

  // ---------- กล่องคลังเมือง (วันละ 1 ต่อบัญชี) ----------
  chest(uid: string): Promise<string | null> {
    return this.serial(async () => {
      await this.ready();
      const st = this.d.store, now = this.d.now(), g = await st.guildOf(uid);
      const ck = g?.ck ?? (await st.charKey(uid));
      if (!ck) return "ไม่พบตัวละคร";
      const a = await st.account(uid), why = this.chestWhy(g, a, now);
      if (!why.can) return why.why;
      const p = await st.player(ck);
      a.chestDay = gsDay(now); p.coins += GS_CHEST.coins;   // เหรียญจากกล่องไม่นับเพดานสัปดาห์
      try {
        await st.commit([st.saveAccount(uid, a, now), st.savePlayer(ck, p, now),
          st.mail(uid, { title: "กล่องคลังเมือง", body: `ของประจำวันของกิลด์เจ้าเมือง (+${GS_CHEST.coins} เหรียญศึก เข้าแล้ว)`, money: GS_CHEST.money, items: GS_CHEST.items.map((x) => ({ item: x.item, qty: x.count })) }, now)]);
      } catch (e) { console.error("[gs] chest", String(e)); return "ระบบขัดข้อง ลองใหม่อีกครั้ง"; }
      this.note(uid, "รับกล่องคลังเมืองแล้ว ของอยู่ในจดหมาย", true);
      this.pushLobbies([uid]);
      return null;
    });
  }
}
