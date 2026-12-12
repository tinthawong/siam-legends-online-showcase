// แกนกติกาแชท (คลาสล้วน ไม่แตะ Cloudflare — ChatHub เอาไปต่อกับ socket/D1) ทุกกฎตัดสินที่นี่ ห้ามเชื่อ client
// ลำดับตรวจ: ยืนยันตัวตน → ช่อง → เลเวล → จำกัดแชท → ความยาว → normalize → คูลดาวน์ → อัตรารวม → ซ้ำ → ลิงก์ → คำหยาบ → ไอเทม → ส่งต่อ (ข้ามผู้บล็อก)
import {
  BADWORD_MODE, BLOCK_LIMIT, CHANNEL_ENABLED, CHANNEL_RULES, DUP_WINDOW_MS, FILTER_STRIKES, GLOBAL_RATE, MASK, MAX_ITEM_TOKENS, MAX_TEXT_LEN,
  PARTY_ENABLED, RAW_GUARD_LEN, REPORT_CONTEXT_LINES, REPORT_DUP_MS, REPORT_LIMIT, REPORT_REASONS, RING_SIZE, WHISPER_DEFAULT,
  type Channel, type ChatErrorCode, type ReportReason, type WhisperFrom,
} from "../../../shared/chatConfig";
import { GUILD_ENABLED } from "../../../shared/guildConfig";
import { ambientByName } from "../../../shared/ambientBots";
import type { ChatLine, ItemSnap } from "../../../shared/protocol";
import { BadWordFilter, hasExternalContact, itemTokenIndexes, mentionNames, normalize, stripItemTokens } from "./text";

export interface PlayerInfo { userId: string; name: string; level: number; map: string | null; cls?: string; vip?: boolean; }   // cls = อาชีพ (ส่งเมื่อสวิตช์อาชีพเปิดเท่านั้น · รายชื่อเพื่อนใช้แสดงอาชีพ)
export type { ItemSnap, ChatLine };
export type SubmitResult =
  | { ok: false; code: ChatErrorCode; extra?: Record<string, unknown> }
  | { ok: true; line: ChatLine; deliver: string[] };
export interface ReportRecord {
  reporter: string; reported: string; channel: Channel; reason: ReportReason; msgId: string;
  context: { id: string; from: string; name: string; text: string; at: number }[];
}

export interface ChatDeps {
  now(): number;
  player(userId: string): PlayerInfo | undefined;          // ผู้เล่นออนไลน์ (เลเวล/แมพจาก MapRoom)
  byName(name: string): PlayerInfo | undefined;            // หาจากชื่อ (ไม่สนตัวพิมพ์)
  online(): PlayerInfo[];
  isFriend(a: string, b: string): boolean;                 // ยังไม่มีระบบเพื่อน → false
  partyId?(userId: string): string | null;                 // รหัสปาตี้ปัจจุบัน (ใช้แยก ring buffer ต่อปาตี้ ไม่ให้บริบทรายงานปนข้ามปาตี้)
  membersOf(ch: "party" | "guild", userId: string): string[] | null;   // ยังไม่มีปาร์ตี้/กิลด์ → null
  verifyItems(userId: string, ids: string[]): Promise<ItemSnap[] | null>;   // null = มีรหัสที่ผู้ส่งไม่ได้ครอบครอง
  onSanction(userId: string, until: number, reason: string, by: string): void;   // ChatHub เขียน D1 + ส่ง MUTED_UNTIL
}
export interface EngineOptions { badWords: string[]; allow?: string[]; }

type Mute = { until: number; reason: string };

export class ChatEngine {
  private seq = 0;
  private filter: BadWordFilter;
  private lastCh = new Map<string, number>();            // `${uid}|${ch}` → เวลาส่งล่าสุด
  private recent = new Map<string, number[]>();           // uid → เวลาที่ผ่านด่านอัตรารวม
  private dups = new Map<string, Map<string, number>>();  // uid → (ข้อความ normalize → เวลา)
  private strikes = new Map<string, number[]>();          // uid → เวลาที่ถูกกรองคำหยาบ
  private mutes = new Map<string, Mute>();
  private blocks = new Map<string, Set<string>>();        // uid → บัญชีที่เขาบล็อก
  private whisper = new Map<string, WhisperFrom>();
  private rings = new Map<string, ChatLine[]>();
  private byId = new Map<string, { line: ChatLine; ring: string }>();
  private reports = new Map<string, number[]>();          // ผู้รายงาน → เวลารายงาน
  private reportPairs = new Map<string, number>();        // `${reporter}|${reported}` → เวลา

  constructor(private deps: ChatDeps, opts: EngineOptions) { this.filter = new BadWordFilter(opts.badWords, opts.allow ?? []); }

  // ---------------- สถานะต่อบัญชี (ChatHub โหลดจาก D1 ตอนต่อ) ----------------
  setBlocks(uid: string, ids: string[]) { this.blocks.set(uid, new Set(ids)); }
  blocksOf(uid: string): string[] { return [...(this.blocks.get(uid) ?? [])]; }
  addBlock(uid: string, target: string): "ok" | "limit" | "self" {
    if (uid === target) return "self";
    const s = this.blocks.get(uid) ?? new Set<string>(); this.blocks.set(uid, s);
    if (!s.has(target) && s.size >= BLOCK_LIMIT) return "limit";
    s.add(target); return "ok";
  }
  removeBlock(uid: string, target: string) { this.blocks.get(uid)?.delete(target); }
  isBlocked(recipient: string, sender: string) { return !!this.blocks.get(recipient)?.has(sender); }
  setWhisper(uid: string, mode: WhisperFrom) { this.whisper.set(uid, mode); }
  whisperOf(uid: string): WhisperFrom { return this.whisper.get(uid) ?? WHISPER_DEFAULT; }
  setMute(uid: string, until: number, reason: string) { this.mutes.set(uid, { until, reason }); }
  clearMute(uid: string) { this.mutes.delete(uid); }
  muteOf(uid: string): Mute | null {
    const m = this.mutes.get(uid);
    if (!m) return null;
    if (m.until <= this.deps.now()) { this.mutes.delete(uid); return null; }   // หมดอายุเอง ไม่ต้องรีสตาร์ท
    return m;
  }

  // ---------------- ส่งข้อความ ----------------
  async submit(req: { sender: string | null; ch: Channel; text: unknown; to?: unknown; items?: unknown }): Promise<SubmitResult> {
    const fail = (code: ChatErrorCode, extra?: Record<string, unknown>): SubmitResult => ({ ok: false, code, extra });
    const now = this.deps.now();
    // 1) ยืนยันตัวตน (ตัวตนมาจาก session ของ socket ที่ Worker ตรวจ token แล้ว ไม่ใช่จาก client)
    const me = req.sender ? this.deps.player(req.sender) : undefined;
    if (!me) return fail("UNAUTHENTICATED");
    const rule = CHANNEL_RULES[req.ch];
    if (!rule) return fail("BAD_REQUEST");
    if (!rule.send) return fail("CHANNEL_READONLY");
    if (!CHANNEL_ENABLED[req.ch] && !(req.ch === "party" && PARTY_ENABLED) && !(req.ch === "guild" && GUILD_ENABLED)) return fail("CHANNEL_DISABLED");   // ช่องปาตี้เปิดฝั่ง server ด้วย PARTY_ENABLED (CHANNEL_ENABLED.party คุมแค่ UI)
    // 2) เลเวลขั้นต่ำ (ใช้เลเวลจาก MapRoom ฝั่ง server)
    if (me.level < rule.minLevel) return fail("LEVEL_LOCKED", { need: rule.minLevel });
    // 3) ถูกจำกัดแชท
    const mute = this.muteOf(me.userId);
    if (mute) return fail("MUTED_UNTIL", { until: mute.until, reason: mute.reason });
    // 4) ความยาว + 5) normalize (นับความยาวหลัง normalize)
    if (typeof req.text !== "string") return fail("BAD_REQUEST");
    if (req.text.length > RAW_GUARD_LEN) return fail("TOO_LONG", { max: MAX_TEXT_LEN });
    const text = normalize(req.text);
    if (!text) return fail("EMPTY");
    if ([...text].length > MAX_TEXT_LEN) return fail("TOO_LONG", { max: MAX_TEXT_LEN });
    // 6) คูลดาวน์ต่อช่อง + อัตราส่งรวมข้ามช่อง
    const ck = `${me.userId}|${req.ch}`, last = this.lastCh.get(ck) ?? -Infinity;
    if (now - last < rule.cooldownMs) return fail("RATE_LIMITED", { retryAfter: rule.cooldownMs - (now - last) });
    const win = (this.recent.get(me.userId) ?? []).filter((t) => now - t < GLOBAL_RATE.windowMs);
    if (win.length >= GLOBAL_RATE.max) return fail("RATE_LIMITED", { retryAfter: GLOBAL_RATE.windowMs - (now - win[0]) });
    // 7) ข้อความซ้ำ (หลัง normalize) ข้ามช่อง ภายใน 30 วินาที
    const dm = this.dups.get(me.userId) ?? new Map<string, number>();
    for (const [k, t] of dm) if (now - t >= DUP_WINDOW_MS) dm.delete(k);
    const dupKey = text.toLowerCase();
    if (dm.has(dupKey)) return fail("DUPLICATE");
    // ผ่านด่านอัตรา: บันทึกการพยายามส่ง (ข้อความที่ถูกปฏิเสธด้านล่างก็นับ กันไล่เดาคำที่ผ่าน)
    this.lastCh.set(ck, now); win.push(now); this.recent.set(me.userId, win);
    // 8) ลิงก์/ช่องทางติดต่อภายนอก (ยกเว้นโทเค็นไอเทม [#n] ที่ตรวจแล้ว)
    const tokens = itemTokenIndexes(text);
    if (hasExternalContact(stripItemTokens(text))) return fail("LINK_BLOCKED");
    // 9) คำหยาบ
    let out = text;
    const masked = this.filter.mask(text, MASK);
    if (masked !== null) {
      this.noteStrike(me.userId, now);
      if (BADWORD_MODE === "reject") return fail("FILTERED");
      out = masked;
    }
    // 10) ไอเทม: รหัสต้องเป็นของผู้ส่งจริง โทเค็น [#n] ต้องตรงกับรายการที่แนบ
    const ids = Array.isArray(req.items) ? (req.items as unknown[]) : [];
    if (ids.length > MAX_ITEM_TOKENS || tokens.length > MAX_ITEM_TOKENS || ids.some((i) => typeof i !== "string")) return fail("BAD_ITEM");
    let items: ItemSnap[] = [];
    if (tokens.length || ids.length) {
      const ok = tokens.length === ids.length && new Set(tokens).size === tokens.length && tokens.every((t) => t >= 0 && t < ids.length);
      if (!ok) return fail("BAD_ITEM");
      const snap = await this.deps.verifyItems(me.userId, ids as string[]);
      if (!snap || snap.length !== ids.length) return fail("BAD_ITEM");
      items = snap;
    }
    // 11) ผู้รับ
    let to: PlayerInfo | undefined;
    let audience: string[];
    if (req.ch === "whisper") {
      if (typeof req.to !== "string") return fail("BAD_REQUEST");
      to = this.deps.byName(req.to.trim());
      if (!to) return fail(ambientByName(req.to) ? "WHISPER_REFUSED" : "PLAYER_OFFLINE");   // ตัวละครประกอบฉาก: ตอบเหมือนคนปิดรับกระซิบ
      if (to.userId === me.userId) return fail("BAD_REQUEST");
      const mode = this.whisperOf(to.userId);
      const refused = mode === "off" || (mode === "friends" && !this.deps.isFriend(to.userId, me.userId)) || this.isBlocked(to.userId, me.userId);
      if (refused) return fail("WHISPER_REFUSED");   // ข้อความเดียวกันทั้งกรณีปิดรับและบล็อก ไม่บอกว่าถูกบล็อก
      audience = [to.userId];
    } else if (req.ch === "map") {
      if (!me.map) return fail("NOT_IN_MAP");
      audience = this.deps.online().filter((p) => p.map === me.map).map((p) => p.userId);
    } else if (req.ch === "party" || req.ch === "guild") {
      const m = this.deps.membersOf(req.ch, me.userId);
      if (!m) return fail("CHANNEL_DISABLED");
      audience = m;
    } else {
      audience = this.deps.online().map((p) => p.userId);
    }
    // ข้ามผู้ที่บล็อกผู้ส่ง (เงียบ ๆ ผู้ส่งไม่ถูกแจ้ง) · ผู้ส่งเห็นข้อความของตัวเองเสมอ
    const deliver = audience.filter((u) => u !== me.userId && !this.isBlocked(u, me.userId));
    deliver.unshift(me.userId);
    // แท็ก @ชื่อ → รหัสผู้เล่น เฉพาะคนที่ได้รับข้อความจริง (ไม่ข้ามบล็อก)
    const mentions: string[] = [];
    for (const n of mentionNames(out)) {
      const p = this.deps.byName(n);
      if (p && p.userId !== me.userId && deliver.includes(p.userId)) mentions.push(p.userId);
    }
    dm.set(dupKey, now); this.dups.set(me.userId, dm);
    const line: ChatLine = { id: `m${++this.seq}`, ch: req.ch, from: { id: me.userId, name: me.name, ...(me.vip ? { vip: true } : {}) }, text: out, items, mentions, at: now };
    if (to) line.to = { id: to.userId, name: to.name };
    this.remember(line, me);
    return { ok: true, line, deliver };
  }

  private noteStrike(uid: string, now: number) {
    const s = (this.strikes.get(uid) ?? []).filter((t) => now - t < FILTER_STRIKES.windowMs); s.push(now); this.strikes.set(uid, s);
    if (s.length >= FILTER_STRIKES.count) {
      this.strikes.delete(uid);
      const until = now + FILTER_STRIKES.muteMs;
      this.setMute(uid, until, "ใช้คำหยาบซ้ำ");
      this.deps.onSanction(uid, until, "ใช้คำหยาบซ้ำ", "auto");
    }
  }

  // ---------------- ประวัติ (ring buffer ในหน่วยความจำเท่านั้น ไม่ลงฐานข้อมูล) ----------------
  private ringKey(line: ChatLine, me: PlayerInfo): string {
    if (line.ch === "map") return `map:${me.map ?? ""}`;
    if (line.ch === "party") return `party:${this.deps.partyId?.(line.from.id) ?? ""}`;
    if (line.ch === "whisper") return `whisper:${[line.from.id, line.to?.id ?? ""].sort().join("|")}`;
    return line.ch;
  }
  private remember(line: ChatLine, me: PlayerInfo) {
    const size = RING_SIZE[line.ch];
    if (!size) return;
    const key = this.ringKey(line, me);
    const r = this.rings.get(key) ?? [];
    r.push(line); this.rings.set(key, r);
    this.byId.set(line.id, { line, ring: key });
    while (r.length > size) { const d = r.shift()!; this.byId.delete(d.id); }
  }
  /** ใครอ่านข้อความนี้ได้ (ใช้ตรวจสิทธิ์รายงาน) */
  private canSee(uid: string, e: { line: ChatLine; ring: string }): boolean {
    const l = e.line;
    if (l.from.id === uid) return true;
    if (this.isBlocked(uid, l.from.id)) return false;
    if (l.ch === "whisper") return l.to?.id === uid;
    if (l.ch === "map") return this.deps.player(uid)?.map === e.ring.slice(4);
    if (l.ch === "party" || l.ch === "guild") return (this.deps.membersOf(l.ch, uid) ?? []).includes(l.from.id);
    return true;
  }
  history(ch: Channel, uid: string, n: number): ChatLine[] {
    return (this.rings.get(ch) ?? []).filter((l) => !this.isBlocked(uid, l.from.id)).slice(-n);
  }

  // ---------------- รายงาน (บริบทมาจาก ring buffer ของ server เท่านั้น ไม่รับจาก client) ----------------
  report(reporter: string, msgId: unknown, reason: unknown): { ok: false; code: ChatErrorCode } | { ok: true; record: ReportRecord } {
    const now = this.deps.now();
    if (typeof msgId !== "string" || !REPORT_REASONS.includes(reason as ReportReason)) return { ok: false, code: "BAD_REQUEST" };
    const e = this.byId.get(msgId);
    if (!e || !this.canSee(reporter, e) || e.line.from.id === reporter) return { ok: false, code: "NOT_FOUND" };
    const hist = (this.reports.get(reporter) ?? []).filter((t) => now - t < REPORT_LIMIT.windowMs);
    if (hist.length >= REPORT_LIMIT.count) return { ok: false, code: "REPORT_LIMIT" };
    const pk = `${reporter}|${e.line.from.id}`;
    if (now - (this.reportPairs.get(pk) ?? -Infinity) < REPORT_DUP_MS) return { ok: false, code: "REPORT_DUPLICATE" };
    hist.push(now); this.reports.set(reporter, hist); this.reportPairs.set(pk, now);
    const ring = this.rings.get(e.ring) ?? [];
    const at = ring.indexOf(e.line);
    const context = ring.slice(Math.max(0, at - REPORT_CONTEXT_LINES + 1), at + 1)
      .map((l) => ({ id: l.id, from: l.from.id, name: l.from.name, text: l.text, at: l.at }));
    return { ok: true, record: { reporter, reported: e.line.from.id, channel: e.line.ch, reason: reason as ReportReason, context, msgId } };
  }
}
