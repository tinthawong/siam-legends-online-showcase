// ความสำเร็จ + ฉายา ฝั่ง server (shared/achievements.ts) — แยกจาก MapRoom ให้ MapRoom แค่เรียก hook บรรทัดเดียวตามจุดเหตุการณ์
// • ตัวนับ: MapRoom เรียก add()/hook ตอนเกิดเหตุการณ์ · ตัว "ถึงค่า": poll() อ่านสถานะปัจจุบันทุก LOCAL_MS (+ ตอนเข้าเกม)
// • ค่าจากฐานข้อมูล/ChatHub (เพื่อน หัวใจ ขายของในตลาด ทองที่ใช้): อ่านตอนเข้าเกมและทุก REMOTE_MS · ตารางไม่มี = ข้ามเงียบ ๆ
// • ฉายา CBT: บัญชีอยู่ในตาราง cbt_players (migration 0053 · ผู้ใช้เติมจากข้อมูล CBT ก่อนล้างฐาน) หรือสร้างตัวละครก่อนปิด CBT (CBT_END_MS)
import { rebirthOf } from "../../shared/rebirthConfig";
import { GS_TITLE } from "../../shared/guildSiege";
import {
  rbTitleId, loyTitleId,
  ACH_BY_ID, ACH_CBT_ID, ACH_FAST_MS, ARMOR_SET_SLOTS, BOSS_CARD_IDS, CARD_EQ_SLOTS, DG_ANNOUNCE_IDS, achAdd, dgHellMetric, achEquip, isUnlocked, achEvaluate, achMax, achWire, emptyAch, equippedTitle,
  type AchMetric, type AchState,
} from "../../shared/achievements";
import { CARD_BY_ID, CARD_SLOT_EQUIP, cardDefOf } from "../../shared/cardConfig";
import { EQUIP } from "../../shared/equipment";
import { LEARNABLE } from "../../shared/skillData";
import type { QuestLog } from "../../shared/quests";
import type { ServerMsg } from "../../shared/protocol";
import type { PDb } from "./premiumStore";

/** ปิด CBT (โหมดปิดปรับปรุง) 2026-11-01 00:06 น. เวลาไทย — ตัวละครที่สร้างก่อนนี้ = เล่นช่วง CBT */
export const CBT_END_MS = Date.UTC(2026, 9, 31, 17, 6);
/** แจกฉายา CBT อัตโนมัติ (false = ปิด) */
export const ACH_CBT_GRANT_ENABLED = true;
const LOCAL_MS = 3000, REMOTE_MS = 5 * 60_000, EQUIP_GAP_MS = 300;

/** ส่วนของ Player ที่ระบบนี้ใช้ (MapRoom.Player ตรงตามโครงสร้าง) */
export interface AchPlayer {
  id: string; userId: string; name: string; level: number; money: number;
  quests: QuestLog;
  items: { item: string; enhance: number; slot: string | null; element?: string | null; cards?: (string | null)[] | null }[];
  cls?: string | null;
  skl?: { levels: Record<string, number> };
}
export interface AchHost {
  send(p: AchPlayer, msg: ServerMsg): void;
  broadcast(msg: ServerMsg): void;
  /** ยังอยู่ในห้องนี้ไหม (async กลับมาแล้วผู้เล่นออก/วาป = ไม่เขียน) */
  here(p: AchPlayer): boolean;
  db(): PDb | undefined;
  ownerKey(p: AchPlayer): Promise<string>;
  hearts?(userId: string): Promise<number>;
  /** ประกาศทั้งเซิร์ฟ (ฉายาดันเจี้ยนระดับ 3 / ฉายาพิเศษ) */
  announce?(text: string): void;
}
interface Rt { localAt: number; remoteAt: number; equipAt: number; diedAt: number; cbtChecked: boolean }

export class AchEngine {
  private rt = new WeakMap<AchPlayer, Rt>();
  constructor(private host: AchHost) {}

  private r(p: AchPlayer): Rt { let x = this.rt.get(p); if (!x) this.rt.set(p, (x = { localAt: 0, remoteAt: 0, equipAt: 0, diedAt: 0, cbtChecked: false })); return x; }
  state(p: AchPlayer): AchState { return (p.quests.ach ??= emptyAch()); }
  /** ฉายาที่ใส่ (EntityState.ttl) */
  titleOf(p: AchPlayer): number | undefined { return equippedTitle(p.quests.ach); }

  /** ปลดรายการที่ถึงเป้า → แจ้ง client (ach_state + fresh) */
  private settle(p: AchPlayer, now: number, force = false): number[] {
    const fresh = achEvaluate(this.state(p), now);
    if (fresh.length || force) this.host.send(p, { t: "ach_state", s: achWire(p.quests.ach), ...(fresh.length ? { fresh } : {}) });
    for (const id of fresh) if (DG_ANNOUNCE_IDS.has(id)) this.host.announce?.(`👑 ${p.name} ได้รับฉายา「${ACH_BY_ID.get(id)?.title ?? ""}」!`);   // ฉายาดันเจี้ยนระดับ 3 / ฉายาพิเศษ: ประกาศทั้งเซิร์ฟ (แพ็ก dungeon_titles)
    return fresh;
  }
  add(p: AchPlayer, m: AchMetric, n = 1, now = Date.now()): void { achAdd(this.state(p), m, n); this.settle(p, now); }
  private max(p: AchPlayer, m: AchMetric, v: number): boolean { return achMax(this.state(p), m, v); }

  /** เข้าเกม/วาป: อ่านค่าปัจจุบัน (ผู้เล่นเก่าได้ทันที) · ส่งสถานะ · อ่านค่าจากฐาน + ตรวจ CBT */
  welcome(p: AchPlayer, now = Date.now()): void {
    this.local(p);
    this.r(p).localAt = now; this.r(p).remoteAt = now;
    this.settle(p, now, true);
    void this.remote(p);
    void this.cbt(p);
  }
  /** ทุก tick (จำกัดความถี่ในตัว) */
  poll(p: AchPlayer, now: number): void {
    const rt = this.r(p);
    if (now - rt.localAt >= LOCAL_MS) { rt.localAt = now; if (this.local(p)) this.settle(p, now); }
    if (now - rt.remoteAt >= REMOTE_MS) { rt.remoteAt = now; void this.remote(p); }
  }
  /** ค่าแบบ "ถึงค่า" จากสถานะในหน่วยความจำ · คืน true = มีค่าเพิ่ม */
  local(p: AchPlayer): boolean {
    const s = this.state(p);
    let up = false;
    const mx = (m: AchMetric, v: number) => { if (this.max(p, m, v)) up = true; };
    mx("lv", p.level);
    mx("rb", rebirthOf(p.quests));   // ฉายาจุติ
    mx("money", p.money);
    mx("tower", p.quests.tower?.best ?? 0);
    let w = 0;
    const el = new Set(s.el ?? []);
    for (const i of p.items) if (EQUIP[i.item]?.slot === "weapon") { w = Math.max(w, i.enhance | 0); if (i.element) el.add(i.element); }
    mx("enh_w", w);
    if (el.size > (s.el?.length ?? 0)) s.el = [...el];
    mx("elems", el.size);
    const worn = new Map(p.items.filter((i) => i.slot).map((i) => [i.slot as string, i]));
    mx("enh_set", ARMOR_SET_SLOTS.every((k) => worn.has(k)) ? Math.min(...ARMOR_SET_SLOTS.map((k) => worn.get(k)!.enhance | 0)) : 0);
    mx("card_eq", CARD_EQ_SLOTS.filter((k) => { const c = worn.get(k)?.cards?.[0]; const d = cardDefOf(c); return !!d && CARD_SLOT_EQUIP[d.slot].includes(k); }).length);
    const seen = (p.quests.cardSeen ?? []).filter((c) => CARD_BY_ID.has(c));
    mx("cards", seen.length);
    mx("card_boss", seen.filter((c) => BOSS_CARD_IDS.includes(c)).length);
    mx("cls", p.cls ? 1 : 0);
    const lv = p.skl?.levels;
    mx("skill_max", lv && LEARNABLE.some((d) => d.maxLevel > 0 && (lv[d.id] ?? 0) >= d.maxLevel) ? 1 : 0);
    return up;
  }
  /** ค่าจากฐาน/ChatHub (ไม่มีตาราง/ล้ม = ข้าม) */
  async remote(p: AchPlayer): Promise<void> {
    const db = this.host.db();
    const vals: [AchMetric, number][] = [];
    const q = async (m: AchMetric, f: () => Promise<number | null | undefined>) => { try { const v = await f(); if (typeof v === "number" && Number.isFinite(v)) vals.push([m, v]); } catch { /* ไม่มีตาราง/ไม่ตอบ */ } };
    await Promise.all([
      db && q("friends", async () => (await db.prepare("SELECT COUNT(*) AS c FROM friendships WHERE status = 'accepted' AND (a_id = ? OR b_id = ?)").bind(p.userId, p.userId).first<{ c: number }>())?.c),
      db && q("mkt_sold", async () => (await db.prepare("SELECT COUNT(*) AS c FROM market_sales WHERE seller_id = ?").bind(p.userId).first<{ c: number }>())?.c),
      db && q("gold_spent", async () => (await db.prepare("SELECT COALESCE(SUM(gold), 0) AS g FROM mall_log WHERE user_id = ?").bind(await this.host.ownerKey(p)).first<{ g: number }>())?.g),
      this.host.hearts && q("hearts", () => this.host.hearts!(p.userId)),
    ]);
    if (!this.host.here(p)) return;
    let up = false;
    for (const [m, v] of vals) if (this.max(p, m, v)) up = true;
    if (up) this.settle(p, Date.now());
  }
  /** ฉายา CBT: บัญชีใน cbt_players หรือตัวละครสร้างก่อนปิด CBT · ได้แล้วไม่ตรวจซ้ำ */
  async cbt(p: AchPlayer): Promise<boolean> {
    const rt = this.r(p);
    if (!ACH_CBT_GRANT_ENABLED || rt.cbtChecked || this.state(p).u[String(ACH_CBT_ID)] !== undefined) return false;
    rt.cbtChecked = true;
    const db = this.host.db();
    if (!db) return false;
    let yes = false;
    try { yes = !!(await db.prepare("SELECT 1 AS x FROM cbt_players WHERE user_id = ?").bind(p.userId).first()); } catch { /* ยังไม่มีตาราง */ }
    if (!yes) try { const c = await db.prepare("SELECT created_at FROM characters WHERE user_id = ?").bind(p.userId).first<{ created_at: number }>(); yes = !!c && Number(c.created_at) > 0 && Number(c.created_at) < CBT_END_MS; } catch { /* ignore */ }
    if (!yes || !this.host.here(p)) return false;
    this.grant(p, ACH_CBT_ID, Date.now());
    return true;
  }
  /** ปลดรายการพิเศษ (ไม่ใช่ progress) */
  grant(p: AchPlayer, id: number, now: number): void {
    const s = this.state(p);
    if (s.u[String(id)] !== undefined || !ACH_BY_ID.has(id)) return;
    s.u[String(id)] = Math.max(1, Math.floor(now / 1000));
    s.m.cbt = id === ACH_CBT_ID ? 1 : s.m.cbt;
    this.host.send(p, { t: "ach_state", s: achWire(s), fresh: [id] });
  }

  // ---------- คำสั่งจาก client ----------
  open(p: AchPlayer, now = Date.now()): void { this.local(p); this.settle(p, now, true); }
  equip(p: AchPlayer, raw: unknown, now = Date.now()): void {
    const rt = this.r(p);
    if (now - rt.equipAt < EQUIP_GAP_MS) return;
    rt.equipAt = now;
    const id = raw === null ? null : Number.isInteger(raw) ? (raw as number) : undefined;
    if (id === undefined) return;
    const before = this.titleOf(p);
    const code = achEquip(this.state(p), id);
    if (code) { this.host.send(p, { t: "notice", text: code === "LOCKED" ? "ยังไม่ได้ปลดฉายานี้" : "ไม่พบฉายานี้" }); return; }
    const after = this.titleOf(p);
    this.host.send(p, { t: "ach_state", s: achWire(p.quests.ach) });
    if (after !== before) this.host.broadcast({ t: "title", id: p.id, title: after ?? null });
  }

  // ---------- เหตุการณ์ (MapRoom เรียก) ----------
  /** จุติสำเร็จ: ปลดฉายาจุติครั้งนั้นแล้วใส่ให้เลย (เปลี่ยนเองได้ทีหลัง) */
  rebirth(p: AchPlayer, rb: number, now = Date.now()): void {
    this.max(p, "rb", rb);
    this.settle(p, now);
    const before = this.titleOf(p);
    if (!achEquip(this.state(p), rbTitleId(rb))) {
      const after = this.titleOf(p);
      this.host.send(p, { t: "ach_state", s: achWire(p.quests.ach) });
      if (after !== before) this.host.broadcast({ t: "title", id: p.id, title: after ?? null });
    }
  }
  /** ฉายาลอยกระทง (รับจากหน้ากิจกรรม): ปลดแล้วใส่ให้เลย */
  loyTitle(p: AchPlayer, n: 1 | 2 | 3, now = Date.now()): void {
    this.max(p, `loy${n}` as AchMetric, 1);
    this.settle(p, now);
    const before = this.titleOf(p);
    if (!achEquip(this.state(p), loyTitleId(n))) {
      const after = this.titleOf(p);
      this.host.send(p, { t: "ach_state", s: achWire(p.quests.ach) });
      if (after !== before) this.host.broadcast({ t: "title", id: p.id, title: after ?? null });
    }
  }
  /** ฉายา Siam Pass (ไอเทมรางวัลพาส กดใช้ในกระเป๋า): ปลดแล้วใส่ให้เลย · คืน false = มีฉายานี้อยู่แล้ว (ไม่ต้องหักไอเทม) */
  passTitle(p: AchPlayer, metric: AchMetric, id: number, now = Date.now()): boolean {
    if (isUnlocked(this.state(p), id)) return false;
    this.max(p, metric, 1);
    this.settle(p, now);
    const before = this.titleOf(p);
    if (!achEquip(this.state(p), id)) {
      const after = this.titleOf(p);
      this.host.send(p, { t: "ach_state", s: achWire(p.quests.ach) });
      if (after !== before) this.host.broadcast({ t: "title", id: p.id, title: after ?? null });
    }
    return true;
  }
  /** ฉายาศึกชิงเมือง ตามสิทธิ์จาก ChatHub (gsPerks): ผู้พิชิตเมือง/ขุนศึก = ปลดถาวร · เจ้าเมือง = ปลดเมื่อครองเมือง ถอดคืน (ปลด + เลิกใส่) เมื่อเสียเมือง */
  gsTitles(p: AchPlayer, perks: { conqueror: boolean; lord: boolean; kunsuek: boolean }, now = Date.now()): void {
    const s = this.state(p);
    const want: [boolean, AchMetric, number][] = [[perks.conqueror, "gs_conq", GS_TITLE.conqueror], [perks.lord, "gs_lord", GS_TITLE.lord], [perks.kunsuek, "gs_kun", GS_TITLE.kunsuek]];
    let grant = false;
    for (const [on, m, id] of want) if (on && !isUnlocked(s, id)) { this.max(p, m, 1); grant = true; }
    const before = this.titleOf(p);
    let revoked = false;
    if (!perks.lord && (isUnlocked(s, GS_TITLE.lord) || s.m.gs_lord)) {
      delete s.u[String(GS_TITLE.lord)]; delete s.m.gs_lord;
      if (s.eq === GS_TITLE.lord) delete s.eq;
      revoked = true;
    }
    if (grant) this.settle(p, now);
    else if (revoked) this.host.send(p, { t: "ach_state", s: achWire(s) });
    const after = this.titleOf(p);
    if (after !== before) this.host.broadcast({ t: "title", id: p.id, title: after ?? null });
  }
  /** มอนตาย: ผู้ได้แบ่ง EXP นับ "ล้มมอน" · เสือสมิงนับทั้งผู้ได้แบ่งและผู้ร่วมตี */
  kill(sharers: AchPlayer[], hitters: AchPlayer[], type: string, now = Date.now()): void {
    for (const q of sharers) achAdd(this.state(q), "kill", 1);
    if (type === "were_tiger") for (const q of new Set([...sharers, ...hitters])) achAdd(this.state(q), "k_were_tiger", 1);
    for (const q of new Set([...sharers, ...hitters])) this.settle(q, now);
  }
  died(p: AchPlayer, now = Date.now()): void { this.r(p).diedAt = now; }
  /** เคลียร์ดันเจี้ยน: ทุกคนในห้องตอนบอสตาย · startAt = เวลาที่บอสเริ่มสู้ · solo = ห้องมีคนเดียว */
  dungeonWin(players: AchPlayer[], dg: string | undefined, tier: string | undefined, startAt: number, solo: boolean, now = Date.now()): void {
    for (const q of players) {
      const s = this.state(q);
      if (dg === "tiger") { achAdd(s, "tiger_win"); if (solo) achAdd(s, "tiger_solo"); }
      if (dg === "mirror") { achAdd(s, "mirror_win"); if (startAt > 0 && now - startAt <= ACH_FAST_MS) achAdd(s, "mirror_fast"); }
      const hm = tier === "hell" ? dgHellMetric(dg) : null;   // ฉายาบอสดันเจี้ยน: นับรอบเคลียร์ระดับนรก
      if (hm) achAdd(s, hm);
      if ((tier === "hard" || tier === "hell") && startAt > 0 && !(this.r(q).diedAt >= startAt)) achAdd(s, "hard_nodeath");
      this.settle(q, now);
    }
  }
  /** บอสโลกจบแบบปราบสำเร็จ: ผู้ผ่านเกณฑ์ร่วมรบ · อันดับ 1 */
  worldBoss(p: AchPlayer, rank: number, joined: boolean, now = Date.now()): void {
    if (!joined) return;
    const s = this.state(p);
    achAdd(s, "wb_win");
    if (rank === 1) achAdd(s, "wb_top");
    this.settle(p, now);
  }
  /** ตีบวก 1 ครั้ง: ไม่สำเร็จ = นับ "แตก" + ตัดสตรีค · สำเร็จโดยไม่ใช้ยันต์ = สตรีค +1 · ใช้ยันต์ = ตัดสตรีค */
  enhance(p: AchPlayer, success: boolean, usedCharm: boolean, now = Date.now()): void {
    const s = this.state(p);
    if (!success) { achAdd(s, "enh_fail"); s.es = 0; }
    else if (usedCharm) s.es = 0;
    else { s.es = (s.es ?? 0) + 1; achMax(s, "enh_streak", s.es); }
    if (!s.es) delete s.es;
    this.local(p);
    this.settle(p, now);
  }
  element(p: AchPlayer, el: string | null | undefined, now = Date.now()): void {
    const s = this.state(p);
    if (el && !(s.el ?? []).includes(el)) s.el = [...(s.el ?? []), el];
    achMax(s, "elems", s.el?.length ?? 0);
    this.settle(p, now);
  }
  redUp(p: AchPlayer, now = Date.now()): void { this.add(p, "red_up", 1, now); }
  /** ล้มผู้เล่น (ช่อง PK / แมพนัว): คนล้มนับชนะ + สตรีค · คนถูกล้มตัดสตรีค */
  pvpKill(killer: AchPlayer, victim: AchPlayer, now = Date.now()): void {
    const v = this.state(victim); delete v.ps;
    const s = this.state(killer);
    achAdd(s, "pvp_win");
    s.ps = (s.ps ?? 0) + 1; achMax(s, "pvp_streak", s.ps);
    this.settle(killer, now);
  }
  arenaTop(p: AchPlayer, now = Date.now()): void { this.add(p, "arena_top", 1, now); }
  party(p: AchPlayer, now = Date.now()): void { this.add(p, "party", 1, now); }
  guild(p: AchPlayer, now = Date.now()): void { this.add(p, "guild", 1, now); }
}
