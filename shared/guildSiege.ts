// ศึกชิงเมือง (สงครามกิลด์ 10 ต่อ 10 · guild_siege_pack 2026-12-07): กติกาล้วน ไม่มี I/O · ใช้ร่วม server (ตัดสิน) / client (แสดง) / เทสต์
// ค่าจาก shared/data/guildSiegeRules.json (แพ็ก) + ตำแหน่งวัตถุ shared/data/guildSiegeObjects.json (tools/assemble_guild_siege.py)
// การตัดสินใจของผู้ใช้ 2026-12-07:
//   · รอบคัดเลือกเสาร์ = สายแข่งแพ้คัดออก กิลด์ต่อกิลด์ 10 ต่อ 10 แบบศึกจริง (สุ่มฝ่ายบุก/ป้องกัน) ทุกคู่ในรอบเล่นพร้อมกันคนละห้อง
//   · รับสูงสุด 8 กิลด์ (3 รอบ 20:00 / 20:25 / 20:50 ไม่ชนบอสโลก 21:00) ลงเกิน 8 = คัด 8 กิลด์ที่ตัวแทนเลเวลเฉลี่ยสูงสุด
//   · สัปดาห์แรกไม่มีเจ้าเมือง: ฝ่ายป้องกัน = ทหารยาม NPC 10 ตัว ค่าพลังเท่ามอน Lv250
//   · ร้านเหรียญศึก: ขายเฉพาะของที่มี (ยาใหญ่ หินตีบวก ฉายาขุนศึก สาส์นอวยพรกิลด์) · ปีกศึก/ช้างศึก/ถุงอัญมณี = เร็ว ๆ นี้
// ดาเมจใส่สิ่งก่อสร้าง: ค่าเลือดในแพ็ก (ประตู 400K/600K ศิลา 1.5M) ต่ำมากเทียบดาเมจจริง (ผู้เล่นท็อปตีบอสโลก ~8M/วิ)
//   จึงบีบดาเมจต่อครั้งด้วยเส้นโค้งแบบ PK (gsStructDmg): ตีธรรมดา ≤ 300 · สกิล ≤ 700 · คนอ่อนได้ราว 1/6 ของคนท็อป
//   ทีมเต็ม 10 คนตีประตูนอก (ไม่มีคนกัน) ราว 2 นาที · ทั้งศึกราว 10 นาที = ต้องร่วมมือ ไม่ใช่คนเดียวตีจบ
import RULES from "./data/guildSiegeRules.json";
import OBJ from "./data/guildSiegeObjects.json";
import { pkCurve } from "./channelConfig";

export const GS_RULES = RULES;
export const GS_OBJ = OBJ;
export const GS_MAP = RULES.map.id;   // "guildwar-1"
export const GS_MAP_NAME = RULES.map.name;
export const isGsMap = (id: string | null | undefined): boolean => id === GS_MAP;
export type GsSide = "red" | "blue";
export const gsOther = (s: GsSide): GsSide => (s === "red" ? "blue" : "red");

// ---------- เวลา (เวลาไทย · สัปดาห์เริ่มจันทร์ 00:00) ----------
const TH = 7 * 3_600_000, DAY = 86_400_000, MIN = 60_000;
/** วันเปิดระบบ: จันทร์ 7 ธ.ค. 2569 00:00 (ข่าว "ลงชื่อวันนี้ 7 ธ.ค. ถึงศุกร์ 11 ธ.ค.") · ก่อนนี้ปิดทุกอย่าง */
export const GS_OPEN_AT = Date.UTC(2026, 11, 7) - TH;
export const gsDay = (now: number): number => Math.floor((now + TH) / DAY);
/** ลำดับสัปดาห์ (จันทร์ 00:00 ไทย) · วัน 0 = พฤหัส 1970-01-01 → +3 ให้จันทร์เป็นต้นสัปดาห์ */
export const gsWeek = (now: number): number => Math.floor((gsDay(now) + 3) / 7);
/** วันในสัปดาห์ 0 = จันทร์ … 6 = อาทิตย์ */
export const gsDow = (now: number): number => (gsDay(now) + 3) % 7;
export const gsWeekStart = (week: number): number => (week * 7 - 3) * DAY - TH;
const at = (week: number, dow: number, hh: number, mm = 0): number => gsWeekStart(week) + dow * DAY + hh * 3_600_000 + mm * MIN;

export const GS_MATCH_MS = RULES.schedule.matchSec * 1000;   // 20 นาที
export const GS_SIZE = RULES.teams.size, GS_SUBS = RULES.teams.subs, GS_MIN_LEVEL = RULES.teams.minLevel;
export const GS_MIN_START = RULES.rules.roster.minToStart;   // 5
export const GS_MAX_GUILDS = 8;
export const GS_ROUND_GAP_MS = 25 * MIN;   // รอบคัดเลือก 20:00 / 20:25 / 20:50
export const GS_PULL_MS = 60_000;          // ดึงตัวแทนเข้าสนามก่อนเริ่ม 1 นาที (เตรียมตัว/รอคนครบ)
export const GS_SUB_AFTER_MS = 60_000;     // ตัวจริงไม่อยู่ในสนามเกิน 60 วิ = ตัวสำรองเข้าแทนได้
export const GS_END_BACK_MS = 15_000;      // จบศึก → แสดงผล 15 วิ แล้ววาปกลับ

export interface GsSchedule { week: number; regFrom: number; regTo: number; qual: number[]; siege: number }
export function gsSchedule(week: number): GsSchedule {
  const q0 = at(week, 5, 20);
  return { week, regFrom: at(week, 0, 0), regTo: at(week, 5, 0), qual: [q0, q0 + GS_ROUND_GAP_MS, q0 + 2 * GS_ROUND_GAP_MS], siege: at(week, 6, 20) };
}
/** ลงชื่อ/แก้รายชื่อได้: จันทร์ 00:00 ถึงศุกร์ 23:59 (ก่อนวันเปิดระบบ = ไม่ได้) */
export const gsRegOpen = (now: number): boolean => { if (now < GS_OPEN_AT) return false; const s = gsSchedule(gsWeek(now)); return now >= s.regFrom && now < s.regTo; };
/** สนามเปิดอยู่ไหม (ช่วงเวลาที่มีแมตช์ได้) */
export const gsRoundCount = (n: number): number => (n <= 1 ? 0 : Math.ceil(Math.log2(Math.min(GS_MAX_GUILDS, n))));

// ---------- สายแข่ง ----------
export interface GsEntry { gid: string; name: string; avg: number }
export interface GsBracketMatch { id: string; round: number; slot: number; a: string | null; b: string | null; winner: string | null; inst?: string; red?: string; blue?: string; reason?: string }
export interface GsBracket { week: number; seeds: GsEntry[]; size: number; matches: GsBracketMatch[]; champion: string | null; cut: GsEntry[] }
const SEED_ORDER: Record<number, number[]> = { 2: [0, 1], 4: [0, 3, 1, 2], 8: [0, 7, 3, 4, 1, 6, 2, 5] };
/** คัด ≤ 8 กิลด์ตามเลเวลเฉลี่ยตัวแทน (มาก → น้อย · เท่ากันเรียงชื่อ) แล้ววางสาย 1v8 4v5 2v7 3v6 · ที่ว่าง = บาย (ผ่านเลย) */
export function gsMakeBracket(week: number, entries: readonly GsEntry[]): GsBracket {
  const sorted = [...entries].sort((x, y) => y.avg - x.avg || x.name.localeCompare(y.name) || x.gid.localeCompare(y.gid));
  const seeds = sorted.slice(0, GS_MAX_GUILDS), cut = sorted.slice(GS_MAX_GUILDS);
  const b: GsBracket = { week, seeds, size: 0, matches: [], champion: null, cut };
  if (seeds.length === 0) return b;
  if (seeds.length === 1) { b.size = 1; b.champion = seeds[0].gid; return b; }
  const size = seeds.length <= 2 ? 2 : seeds.length <= 4 ? 4 : 8;
  b.size = size;
  const order = SEED_ORDER[size].map((i) => seeds[i]?.gid ?? null);
  const rounds = Math.log2(size);
  for (let r = 1; r <= rounds; r++) {
    const n = size >> r;
    for (let s = 0; s < n; s++) b.matches.push({ id: `${week}-${r}-${s}`, round: r, slot: s, a: r === 1 ? order[2 * s] : null, b: r === 1 ? order[2 * s + 1] : null, winner: null });
  }
  gsSettleByes(b);
  return b;
}
/** คู่ที่มีฝ่ายเดียว (บาย) ผ่านทันที และดันผู้ชนะขึ้นรอบถัดไป */
export function gsSettleByes(b: GsBracket): void {
  for (let guard = 0; guard < 16; guard++) {
    let changed = false;
    // ดันผู้ชนะขึ้นรอบถัดไปก่อน แล้วค่อยตัดสินบาย (กันบายทั้งที่อีกฝั่งเพิ่งชนะแต่ยังไม่ขึ้นมา)
    for (const m of b.matches) {
      if (!m.winner || m.round === Math.log2(b.size)) continue;
      const nx = b.matches.find((x) => x.round === m.round + 1 && x.slot === m.slot >> 1);
      if (!nx) continue;
      const k = m.slot % 2 === 0 ? "a" : "b";
      if (nx[k] !== m.winner) { nx[k] = m.winner; changed = true; }
    }
    for (const m of b.matches) {
      if (m.winner) continue;
      const feeding = m.round > 1 ? b.matches.filter((x) => x.round === m.round - 1 && (x.slot >> 1) === m.slot) : [];
      const settled = m.round === 1 || feeding.every((x) => !!x.winner || (!x.a && !x.b));
      if (!settled) continue;
      if (m.a && !m.b) { m.winner = m.a; m.reason = "bye"; changed = true; }
      else if (!m.a && m.b) { m.winner = m.b; m.reason = "bye"; changed = true; }
    }
    const last = b.matches.find((x) => x.round === Math.log2(b.size));
    if (last?.winner && b.champion !== last.winner) { b.champion = last.winner; changed = true; }
    if (!changed) break;
  }
}
/** บันทึกผลคู่ (ผู้ชนะต้องเป็น a หรือ b) */
export function gsBracketResult(b: GsBracket, id: string, winner: string, reason: string): boolean {
  const m = b.matches.find((x) => x.id === id);
  if (!m || m.winner || (winner !== m.a && winner !== m.b)) return false;
  m.winner = winner; m.reason = reason;
  gsSettleByes(b);
  return true;
}
/** คู่ที่ต้องเล่นในรอบ r (มีทั้ง a และ b ยังไม่มีผล) */
export const gsRoundMatches = (b: GsBracket, r: number): GsBracketMatch[] => b.matches.filter((m) => m.round === r && m.a && m.b && !m.winner);

// ---------- รายชื่อตัวแทน ----------
export interface GsMemberInfo { uid: string; name: string; level: number }
export type GsRosterErr = "SIZE" | "SUBS" | "DUP" | "NOT_MEMBER" | "LEVEL";
/** ตัวจริง 1..10 คน (ต้องมีอย่างน้อย 5 ตอนเริ่ม แต่ลงชื่อน้อยกว่า 10 ได้) · สำรอง ≤ 2 · ห้ามซ้ำ · ต้องเป็นสมาชิก · Lv100+ */
export function gsCheckRoster(main: readonly string[], subs: readonly string[], members: ReadonlyMap<string, GsMemberInfo>): GsRosterErr | null {
  if (main.length < 1 || main.length > GS_SIZE) return "SIZE";
  if (subs.length > GS_SUBS) return "SUBS";
  const all = [...main, ...subs];
  if (new Set(all).size !== all.length) return "DUP";
  for (const u of all) { const m = members.get(u); if (!m) return "NOT_MEMBER"; if (m.level < GS_MIN_LEVEL) return "LEVEL"; }
  return null;
}
export const GS_ROSTER_ERR_TEXT: Record<GsRosterErr, string> = {
  SIZE: `ตัวจริง 1 ถึง ${GS_SIZE} คน`, SUBS: `ตัวสำรองไม่เกิน ${GS_SUBS} คน`, DUP: "เลือกคนซ้ำ", NOT_MEMBER: "มีคนที่ไม่ได้อยู่ในกิลด์แล้ว", LEVEL: `ตัวแทนต้องเลเวล ${GS_MIN_LEVEL} ขึ้นไป`,
};
export const gsAvgLevel = (ids: readonly string[], members: ReadonlyMap<string, GsMemberInfo>): number => {
  const ls = ids.map((u) => members.get(u)?.level ?? 0);
  return ls.length ? Math.round((ls.reduce((a, b) => a + b, 0) / ls.length) * 10) / 10 : 0;
};

// ---------- เหรียญศึก ----------
const WC = RULES.rewards.players.warCoin;
export const GS_COIN = { win: WC.win, lose: WC.lose, mvp: WC.mvp, qualWin: WC.qualifyWin, qualLose: WC.qualifyLose, weeklyCap: WC.weeklyCap } as const;
export const GS_MIN_PRESENT_MS = 10 * MIN;
export const GS_AFK_MS = 90_000;
/** อยู่ในสนามพอรับเหรียญไหม: ≥ 10 นาที หรือ ≥ ครึ่งหนึ่งของเวลาแมตช์ถ้าแมตช์จบเร็วกว่านั้น · ยืนนิ่งติดกันเกิน 90 วิ = ไม่ได้ */
export const gsCoinEligible = (presentMs: number, matchMs: number, longestIdleMs: number): boolean =>
  longestIdleMs <= GS_AFK_MS && presentMs >= Math.min(GS_MIN_PRESENT_MS, matchMs * 0.5);
/** เหรียญที่ได้จากแมตช์ (ก่อนเพดานสัปดาห์) */
export const gsCoinOf = (mode: "qual" | "siege", won: boolean, mvp: boolean): number =>
  (mode === "siege" ? (won ? GS_COIN.win : GS_COIN.lose) : won ? GS_COIN.qualWin : GS_COIN.qualLose) + (mvp ? GS_COIN.mvp : 0);
/** บวกเหรียญโดยเคารพเพดานสัปดาห์ (earned = ที่ได้ไปแล้วสัปดาห์นี้) · คืนจำนวนที่บวกจริง */
export const gsCoinCapped = (earned: number, add: number, cap: number = GS_COIN.weeklyCap): number => Math.max(0, Math.min(add, cap - Math.max(0, earned)));

// ---------- เจ้าเมือง ----------
export const GS_OWNER_BUFF = { atkPct: RULES.rewards.owner.guildBuff.atkMatkPct, matkPct: RULES.rewards.owner.guildBuff.atkMatkPct, expPct: RULES.rewards.owner.guildBuff.expPct };
export const GS_TAX_PCT = 2;
export const GS_CHEST_MIN_MEMBER_DAYS = 3;
/** กล่องคลังเมือง (ของจริงในเกม): เบี้ย 50,000 · เหล็กกล้า ×3 (หินตีบวก) · ยาแดงใหญ่ ×10 · เหรียญศึก 5 (ไม่นับเพดานสัปดาห์) */
export const GS_CHEST = { money: 50_000, items: [{ item: "mat_enh_a", count: 3 }, { item: "potion_red_big", count: 10 }], coins: 5 } as const;

// ---------- ร้านเหรียญศึก ----------
export interface GsShopItem { id: string; name: string; price: number; weekly?: number; once?: boolean; give?: { item: string; count: number }[]; kind: "items" | "title" | "bless" | "soon"; icon: string }
/** icon = รหัสไอเทมในเกมที่ใช้เป็นภาพไอคอน (เปลี่ยนเมื่อได้ภาพร้านจริง) */
export const GS_SHOP: readonly GsShopItem[] = [
  { id: "ws_potion", name: "ยาแดงใหญ่ ×20", price: 10, weekly: 5, give: [{ item: "potion_red_big", count: 20 }], kind: "items", icon: "potion_red_big" },
  { id: "ws_stone", name: "หีบหินตีบวก (เหล็กกล้า ×5 แก่นเสริมแกร่ง ×5)", price: 30, weekly: 3, give: [{ item: "mat_enh_a", count: 5 }, { item: "mat_enh_b", count: 5 }], kind: "items", icon: "mat_enh_a" },
  { id: "ws_bless", name: "สาส์นอวยพรกิลด์ (ทั้งกิลด์ EXP +20% 1 ชั่วโมง)", price: 60, weekly: 1, kind: "bless", icon: "ic_warcoin" },
  { id: "ws_title", name: "ฉายา \"ขุนศึก\" ถาวร (ATK/MATK +1%)", price: 300, once: true, kind: "title", icon: "ic_cityowner" },
  { id: "ws_gems", name: "ถุงอัญมณี (เร็ว ๆ นี้)", price: 40, kind: "soon", icon: "ic_warcoin" },
  { id: "ws_wing_token", name: "ปีกศึก (เร็ว ๆ นี้)", price: 600, kind: "soon", icon: "ic_warcoin" },
  { id: "ws_mount_token", name: "ช้างศึก (เร็ว ๆ นี้)", price: 800, kind: "soon", icon: "ic_warcoin" },
];
export const GS_BLESS = { expPct: 20, ms: 3_600_000 } as const;
export const GS_KUNSUEK_BUFF = { atkPct: 1, matkPct: 1 } as const;
export type GsBuyErr = "BAD" | "SOON" | "NO_COIN" | "LIMIT" | "OWNED" | "NO_GUILD";
export function gsPlanBuy(id: string, coins: number, boughtThisWeek: number, ownedOnce: boolean, inGuild: boolean): GsShopItem | GsBuyErr {
  const it = GS_SHOP.find((x) => x.id === id);
  if (!it) return "BAD";
  if (it.kind === "soon") return "SOON";
  if (it.once && ownedOnce) return "OWNED";
  if (it.weekly != null && boughtThisWeek >= it.weekly) return "LIMIT";
  if (it.kind === "bless" && !inGuild) return "NO_GUILD";
  if (coins < it.price) return "NO_COIN";
  return it;
}
export const GS_BUY_ERR_TEXT: Record<GsBuyErr, string> = { BAD: "ไม่มีสินค้านี้", SOON: "ยังไม่เปิดขาย", NO_COIN: "เหรียญศึกไม่พอ", LIMIT: "ซื้อครบจำนวนสัปดาห์นี้แล้ว", OWNED: "มีแล้ว", NO_GUILD: "ต้องอยู่ในกิลด์" };

// ---------- ฉายา (ความสำเร็จ id 1500+ · 1400+ = ฉายา Siam Pass รายฤดูกาล เช่น 1402 เจ้ามหานที ห้ามใช้) ----------
export const GS_TITLE_BASE = 1500;
export const GS_TITLE = { conqueror: 1501, lord: 1502, kunsuek: 1503 } as const;

// ---------- วัตถุในศึก ----------
const O = RULES.objects;
export const GS_GATE = {
  outer: { hp: O.outer_gate.hp, repair: O.outer_gate.repairPerSec, delayMs: O.outer_gate.repairDelaySec * 1000 },
  inner: { hp: O.inner_gate.hp, repair: O.inner_gate.repairPerSec, delayMs: O.inner_gate.repairDelaySec * 1000 },
} as const;
export const GS_STONE = { hp: O.city_stone.hp, shieldEveryMs: O.city_stone.shield.everySec * 1000, shieldAbsorb: O.city_stone.shield.absorb } as const;
export const GS_FORT = { captureMs: O.forts.captureSec * 1000, ringCells: O.forts.ringRadiusCells, cannonMs: O.forts.cannon.intervalSec * 1000, cannonCells: O.forts.cannon.rangeCells, cannonPct: 5 } as const;
export type GsFortKey = "top" | "bottom";
export const GS_FORTS: readonly GsFortKey[] = ["top", "bottom"];
/** ทางลับรอบคูน้ำ (GS_OBJ.slow = ช่อง) เดินช้าลง 30% */
export const GS_SLOW_PCT = 30;
export const GS_SLOW_CELLS: ReadonlySet<string> = new Set((OBJ as unknown as { slow: number[][] }).slow.map(([x, y]) => `${x},${y}`));
export const GS_RESPAWN_MS = RULES.rules.respawnSec * 1000, GS_RESPAWN_ADD_MS = RULES.rules.respawnAddPer5Min * 1000;
/** ดาเมจใส่สิ่งก่อสร้าง: raw = ดาเมจที่จะทำใส่มอน DEF 0 · โค้งแบบ PK ใช้เลือดอ้างอิง 40,000 แล้วคูณ 0.05 → ตีธรรมดา ≤ 300 สกิล ≤ 700 */
export const GS_STRUCT_REF_HP = 40_000, GS_STRUCT_MUL = 0.05;
export const gsStructDmg = (raw: number, skill: boolean): number => (raw > 0 ? Math.max(1, Math.round(pkCurve(raw, GS_STRUCT_REF_HP, skill) * GS_STRUCT_MUL)) : 0);
/** ภาพประตูตามเลือด: 0 = ≥50% · 1 = <50% · 2 = พัง */
export const gsGateStage = (hp: number, max: number): 0 | 1 | 2 => (hp <= 0 ? 2 : hp / max < 0.5 ? 1 : 0);
/** ทหารยาม NPC (สัปดาห์แรก / ฝ่ายป้องกันไม่มีเจ้าเมือง) */
export const GS_GUARD = { count: 10, mob: "gs_guard" } as const;

export interface GsGate { hp: number; max: number; lastHitAt: number }
export interface GsFort { own: GsSide | null; prog: number; by: GsSide | null }
export interface GsStone { hp: number; max: number; shield: number; nextShieldAt: number }
export type GsEvent =
  | { k: "gate_down"; g: "outer" | "inner"; by: GsSide }
  | { k: "fort"; f: GsFortKey; side: GsSide }
  | { k: "shield_up" } | { k: "shield_break" }
  | { k: "stone_pct"; pct: 50 | 25 | 10 }
  | { k: "stone_down" }
  | { k: "time_left"; min: 5 | 1 };

/** สถานะวัตถุในแมตช์ (pure · ห้องแมพเรียกเมื่อมีคนตี/ทุก tick) */
export class GsSim {
  gates: Record<"outer" | "inner", GsGate>;
  forts: Record<GsFortKey, GsFort>;
  stone: GsStone;
  startAt = 0; endAt = 0;
  private stonePctSent = new Set<number>();
  private timeSent = new Set<number>();
  constructor(start: number) {
    this.gates = { outer: { hp: GS_GATE.outer.hp, max: GS_GATE.outer.hp, lastHitAt: -Infinity }, inner: { hp: GS_GATE.inner.hp, max: GS_GATE.inner.hp, lastHitAt: -Infinity } };
    const own = O.forts.start === "blue" ? "blue" : O.forts.start === "red" ? "red" : null;
    this.forts = { top: { own, prog: 0, by: null }, bottom: { own, prog: 0, by: null } };
    this.stone = { hp: GS_STONE.hp, max: GS_STONE.hp, shield: 0, nextShieldAt: start + GS_STONE.shieldEveryMs };
    this.begin(start);
  }
  begin(now: number): void { this.startAt = now; this.endAt = now + GS_MATCH_MS; this.stone.nextShieldAt = now + GS_STONE.shieldEveryMs; }
  /** ตีได้ไหม: ฝ่ายบุกเท่านั้น · ประตูในหลังประตูนอกพัง · ศิลาหลังประตูในพัง */
  canHit(target: "outer" | "inner" | "stone", side: GsSide): boolean {
    if (side !== "red") return false;
    if (target === "outer") return this.gates.outer.hp > 0;
    if (target === "inner") return this.gates.outer.hp <= 0 && this.gates.inner.hp > 0;
    return this.gates.inner.hp <= 0 && this.stone.hp > 0;
  }
  /** ใส่ดาเมจ (หลังบีบด้วย gsStructDmg แล้ว) · คืนดาเมจที่เข้าจริง (เลือด+โล่) และเหตุการณ์ */
  hit(target: "outer" | "inner" | "stone", side: GsSide, dmg: number, now: number): { dealt: number; ev: GsEvent[] } {
    const ev: GsEvent[] = [];
    if (!this.canHit(target, side) || dmg <= 0) return { dealt: 0, ev };
    if (target !== "stone") {
      const g = this.gates[target], d = Math.min(g.hp, dmg);
      g.hp -= d; g.lastHitAt = now;
      if (g.hp <= 0) ev.push({ k: "gate_down", g: target, by: side });
      return { dealt: d, ev };
    }
    const s = this.stone;
    let left = dmg, dealt = 0;
    if (s.shield > 0) { const a = Math.min(s.shield, left); s.shield -= a; left -= a; dealt += a; if (s.shield <= 0) { ev.push({ k: "shield_break" }); s.nextShieldAt = now + GS_STONE.shieldEveryMs; } }
    if (left > 0) {
      const d = Math.min(s.hp, left); s.hp -= d; dealt += d;
      for (const p of [50, 25, 10] as const) if (s.hp > 0 && s.hp / s.max <= p / 100 && !this.stonePctSent.has(p)) { this.stonePctSent.add(p); ev.push({ k: "stone_pct", pct: p }); }
      if (s.hp <= 0) ev.push({ k: "stone_down" });
    }
    return { dealt, ev };
  }
  /** tick: ซ่อมประตู · โล่ · ยึดป้อม (inRing = จำนวนคนแต่ละฝ่ายในวงป้อม) · เตือนเวลา */
  tick(now: number, dtMs: number, inRing: Record<GsFortKey, { red: number; blue: number }>): GsEvent[] {
    const ev: GsEvent[] = [];
    for (const k of ["outer", "inner"] as const) {
      const g = this.gates[k], cfg = GS_GATE[k];
      if (g.hp > 0 && g.hp < g.max && now - g.lastHitAt >= cfg.delayMs) g.hp = Math.min(g.max, g.hp + (cfg.repair * dtMs) / 1000);
    }
    const s = this.stone;
    if (s.hp > 0 && s.shield <= 0 && now >= s.nextShieldAt) { s.shield = GS_STONE.shieldAbsorb; ev.push({ k: "shield_up" }); s.nextShieldAt = Infinity; }
    for (const f of GS_FORTS) {
      const fo = this.forts[f], r = inRing[f], cap: GsSide | null = r.red > 0 && r.blue === 0 ? "red" : r.blue > 0 && r.red === 0 ? "blue" : null;
      if (!cap || cap === fo.own) { fo.prog = 0; fo.by = null; continue; }
      if (fo.by !== cap) { fo.by = cap; fo.prog = 0; }
      fo.prog += dtMs;
      if (fo.prog >= GS_FORT.captureMs) { fo.own = cap; fo.prog = 0; fo.by = null; ev.push({ k: "fort", f, side: cap }); }
    }
    for (const m of [5, 1] as const) if (!this.timeSent.has(m) && this.endAt - now <= m * MIN && this.endAt - now > 0) { this.timeSent.add(m); ev.push({ k: "time_left", min: m }); }
    return ev;
  }
  /** เวลารอเกิด: 10 วิ +5 วิทุก 5 นาที · ฝ่ายบุกหยุดเพิ่มหลังประตูในพัง (นับถึงตอนประตูพัง) */
  respawnMs(side: GsSide, now: number, innerDownAt: number | null): number {
    const t = side === "red" && innerDownAt != null ? Math.min(now, innerDownAt) : now;
    return GS_RESPAWN_MS + Math.floor(Math.max(0, t - this.startAt) / (5 * MIN)) * GS_RESPAWN_ADD_MS;
  }
  /** ฝ่ายป้องกันเสียป้อมทั้ง 2 = ลดดาเมจที่ได้รับ 10% */
  defenderComeback(): boolean { return this.forts.top.own !== "blue" && this.forts.bottom.own !== "blue"; }
  spawnChoices(side: GsSide): ("camp" | GsFortKey)[] { return ["camp", ...GS_FORTS.filter((f) => this.forts[f].own === side)]; }
  view(): GsObjView {
    return {
      gates: { outer: { hp: Math.ceil(this.gates.outer.hp), max: this.gates.outer.max }, inner: { hp: Math.ceil(this.gates.inner.hp), max: this.gates.inner.max } },
      stone: { hp: Math.ceil(this.stone.hp), max: this.stone.max, shield: Math.ceil(this.stone.shield), shieldMax: GS_STONE.shieldAbsorb, nextShieldAt: Number.isFinite(this.stone.nextShieldAt) ? this.stone.nextShieldAt : 0 },
      forts: { top: { ...this.forts.top, prog: Math.round(this.forts.top.prog) }, bottom: { ...this.forts.bottom, prog: Math.round(this.forts.bottom.prog) } },
    };
  }
}
export interface GsObjView {
  gates: Record<"outer" | "inner", { hp: number; max: number }>;
  stone: { hp: number; max: number; shield: number; shieldMax: number; nextShieldAt: number };
  forts: Record<GsFortKey, GsFort>;
}
/** ตัดสินแมตช์ตอนหมดเวลา: ศึกจริง = ฝ่ายป้องกันชนะเสมอ · รอบคัดเลือก = แต้ม (ฆ่า + ฝ่ายบุกได้ 10 ต่อประตูที่พัง + 10 ถ้าศิลาเหลือ ≤ 50%) มากกว่าชนะ · เท่ากัน = ดาเมจใส่ผู้เล่นรวมมากกว่า · ยังเท่า = ฝ่ายป้องกัน */
export function gsTimeUpWinner(mode: "qual" | "siege", sim: GsSim, kills: Record<GsSide, number>, pdmg: Record<GsSide, number>): GsSide {
  if (mode === "siege") return "blue";
  const red = kills.red + (sim.gates.outer.hp <= 0 ? 10 : 0) + (sim.gates.inner.hp <= 0 ? 10 : 0) + (sim.stone.hp / sim.stone.max <= 0.5 ? 10 : 0), blue = kills.blue;
  if (red !== blue) return red > blue ? "red" : "blue";
  if (pdmg.red !== pdmg.blue) return pdmg.red > pdmg.blue ? "red" : "blue";
  return "blue";
}
/** แต้ม MVP ต่อคน */
export const gsMvpScore = (s: { kills: number; struct: number; caps: number; deaths: number }): number => s.kills * 10 + Math.floor(s.struct / 1000) + s.caps * 20 - s.deaths;

// ---------- ข้อมูลที่ส่งให้ client ----------
export interface GsPerson { uid: string; name: string; level: number; cls?: string; online?: boolean }
export interface GsMyMatch { inst: string; side: GsSide; startAt: number; mode: "qual" | "siege"; role: "main" | "sub"; canEnter: boolean; vs: string }
export interface GsLobby {
  now: number; week: number; sched: GsSchedule; open: boolean; regOpen: boolean;
  owner: { gid: string; name: string; leader: string; since: number } | null;
  my: { gid: string; name: string; manage: boolean; isOwner: boolean } | null;
  reg: { main: GsPerson[]; subs: GsPerson[]; avg: number; at: number } | null;
  members: GsPerson[];                                   // สมาชิกกิลด์ (เฉพาะหัวกิลด์/รองที่จัดรายชื่อได้)
  entries: { gid: string; name: string; n: number; avg: number }[];   // กิลด์ที่ลงชื่อรอบคัดเลือก (ไม่รวมเจ้าเมือง)
  bracket: GsBracket | null;
  names: Record<string, string>;                         // gid → ชื่อกิลด์ (สายแข่ง)
  siege: { red: string | null; blue: string | null; inst?: string; winner?: GsSide; reason?: string; guards: boolean } | null;
  coins: { bal: number; earned: number; cap: number };
  shop: { id: string; bought: number; owned: boolean }[];
  chest: { can: boolean; why: string };
  my_match: GsMyMatch | null;
  bless: number;                                         // สาส์นอวยพรกิลด์มีผลถึงเมื่อไร (ms · 0 = ไม่มี)
}
export interface GsRoomState {
  inst: string; mode: "qual" | "siege"; phase: "wait" | "fight" | "done"; startAt: number; endAt: number; now: number;
  names: Record<GsSide, string>; me: GsSide | null; obj: GsObjView; kills: Record<GsSide, number>; present: Record<GsSide, number>; guards: boolean;
}
export interface GsResultRow { name: string; side: GsSide; kills: number; deaths: number; struct: number; coins: number; mvp: boolean }
/** reason "rebuilt" / "late" = hub ตัดสินแทนห้อง (สนามสร้างใหม่กลางศึก / เริ่มไม่ทันเวลา · server/src/chat/gsHub.ts) */
export interface GsResult { inst: string; mode: "qual" | "siege"; winner: GsSide; reason: "stone" | "time" | "forfeit" | "rebuilt" | "late"; me: GsSide | null; names: Record<GsSide, string>; rows: GsResultRow[]; coins: number; city: boolean }
export type GsFxKind = "gate_hit" | "gate_collapse" | "cannon_blast" | "shield_up" | "shield_break" | "capture_red" | "capture_blue";
/** สิทธิ์เข้าห้องศึก (ChatHub → Worker → MapRoom ผ่าน header X-Siege) */
export interface GsPass {
  inst: string; mode: "qual" | "siege"; matchId: string; startAt: number; side: GsSide; gid: string;
  red: { gid: string | null; name: string; main: string[]; subs: string[] };
  blue: { gid: string | null; name: string; main: string[]; subs: string[] };
  guards: boolean;   // ฝ่ายป้องกัน = ทหารยาม NPC (ไม่มีเจ้าเมือง)
}
/** ผลต่อคนที่ห้องส่งให้ ChatHub ตอนจบ */
export interface GsPlayerStat { uid: string; name: string; side: GsSide; kills: number; deaths: number; struct: number; caps: number; presentMs: number; idleMaxMs: number }
/** สิทธิ์/บัฟจากศึกที่ห้องแมพดึงจาก ChatHub ตอนเข้าแมพ (gsPerks) */
export interface GsPerks { owner: boolean; lord: boolean; conqueror: boolean; kunsuek: boolean; blessUntil: number }
export const GS_NO_PERKS: GsPerks = { owner: false, lord: false, conqueror: false, kunsuek: false, blessUntil: 0 };
