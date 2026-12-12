// ระบบดวล 1v1 (สนามดวล · duel_1v1_pack ผู้ใช้ส่ง 2026-12-03) — กติกาทั้งหมดอ่านจาก shared/data/duelRules.json (แหล่งเดียว)
// ชื่อในโค้ด rd* / ข้อความ rd_* (กันชนกับระบบดวลเก่า server/src/duel.ts ที่ปิดอยู่ · ข้อความ duel_*)
// server ตัดสินทุกอย่าง (เลือด เวลา ยก แต้ม) · ไฟล์นี้เป็นฟังก์ชันล้วน ใช้ร่วม client/server/เทสต์
import RULES from "./data/duelRules.json";

export const RD_RULES = RULES;
export const RD_MAPS: readonly string[] = RULES.maps.map((m) => m.id);
export const isDuelMap = (id: string | null | undefined): boolean => !!id && RD_MAPS.includes(id);
export const RD_ROUND_MS = RULES.match.roundSec * 1000;
export const RD_COUNT_MS = RULES.match.countdownSec * 1000;
export const RD_POTIONS = RULES.match.potionsPerRound;
export const RD_POTION_CD_MS = RULES.match.potionCooldownMs;
export const RD_WIN_ROUNDS = 2;                 // best_of_3 = ชนะ 2 ยกก่อน
export const RD_MAX_ROUNDS = 5;                 // ยกเสมอไม่นับแต้มยก · กันวนไม่จบ: ครบ 5 ยกแล้วยังไม่มีใครชนะ 2 = ตัดสินจากยกที่ชนะ (เท่ากัน = เสมอทั้งแมตช์)
export const RD_DISCONNECT_MS = 30_000;
export const RD_JOIN_WAIT_MS = 30_000;          // รอทั้งคู่เข้าห้องก่อนเริ่มยกแรก (ไม่มา = แพ้แบบหลุด)
export const RD_VS_MS = 3_500;                  // หน้า VS นับ 3 2 1 แล้ววาปเข้าแมพ
export const RD_ROUND_GAP_MS = 3_000;           // ป้ายจบยก → ยกถัดไป
export const RD_KO_SLOW_MS = 1_500;             // K.O. ภาพช้า 1.5 วิ (ฝั่ง client) ก่อนสรุปยก
export const RD_END_BACK_MS = 4_000;            // จบแมตช์ → วาปกลับจุดเดิม
export const RD_INVITE_MS = 15_000;             // คำท้านับถอยหลัง 15 วิ
export const RD_RANKED_PER_DAY = RULES.rankedPerDay;
export const RD_LEADER_N = RULES.leaderboard.show;

const TH = 7 * 3600_000, DAY = 86_400_000;
/** วันไทย (เลขวัน) */
export const rdDay = (now: number): number => Math.floor((now + TH) / DAY);
const hm = (s: string) => { const [h, m] = s.split(":").map(Number); return (h * 60 + (m || 0)) * 60_000; };
const [OPEN_S, OPEN_E] = RULES.open.daily.split("-").map(hm);
/** ช่วงเปิดจัดอันดับวันนี้ (เวลาไทย 18:00-23:00) */
export function rdWindow(now: number): { openAt: number; closeAt: number } {
  const d0 = rdDay(now) * DAY - TH;
  return { openAt: d0 + OPEN_S, closeAt: d0 + OPEN_E };
}
/** เปิดหาคู่จัดอันดับอยู่ไหม · นอกเวลายังท้าเพื่อนได้ แต่ไม่คิดแต้ม */
export const rdOpen = (now: number): boolean => { if (now < RD_SEASON_START) return false; const w = rdWindow(now); return now >= w.openAt && now < w.closeAt; };   // ก่อนฤดูกาลแรกเริ่ม = ยังไม่คิดแต้ม

// ---------- แรงก์ / แต้ม ----------
export interface RdRank { id: number; name: string; min: number; icon: string; frame: string; chest: string }
export const RD_RANKS: readonly RdRank[] = RULES.ranks;
export const rankOfPoints = (pts: number): RdRank => [...RD_RANKS].reverse().find((r) => pts >= r.min) ?? RD_RANKS[0];
export const rankById = (id: number): RdRank => RD_RANKS.find((r) => r.id === id) ?? RD_RANKS[0];
/** แต้มถึงแรงก์ถัดไป (null = แรงก์สูงสุด) */
export const nextRank = (tier: number): RdRank | null => RD_RANKS.find((r) => r.id === tier + 1) ?? null;

/** สถานะผู้เล่นในระบบดวล (เก็บใน D1 ตาราง duel_ranked) */
export interface RdState {
  points: number; tier: number; prot: number;   // tier = แรงก์ที่แสดง · prot = แพ้ติดกันตอนแต้มต่ำกว่าเกณฑ์แรงก์ (ครบ 2 = ตกแรงก์)
  streak: number; bestStreak: number; wins: number; losses: number; draws: number;
  season: number; seasonBest: number;           // แรงก์สูงสุดในฤดูกาลนี้ (รางวัลฤดูกาลคิดจากค่านี้)
  day: number; dayRanked: number; dayTokens: number; tokens: number;
  last: string[];                               // คู่ล่าสุด (user id) ไม่จับซ้ำติดกัน
  prevSeason?: number; prevBest?: number;       // ฤดูกาลที่จบล่าสุด + แรงก์สูงสุดของฤดูนั้น (ไว้แจกรางวัลฤดูกาล)
}
export const rdNewState = (season: number, day: number): RdState => {
  const p = RULES.points.start;
  return { points: p, tier: rankOfPoints(p).id, prot: 0, streak: 0, bestStreak: 0, wins: 0, losses: 0, draws: 0, season, seasonBest: rankOfPoints(p).id, day, dayRanked: 0, dayTokens: 0, tokens: 0, last: [] };
};

// ---------- ฤดูกาล ----------
/** ฤดูกาลแรกเริ่ม 3 ธ.ค. 2569 18:00 เวลาไทย (ผู้ใช้สั่ง 2026-12-03 "เปิดคิดแต้มคืนนี้" · เดิม 4 ธ.ค. 00:00) · ยาว 30 วันต่อฤดูกาล */
export const RD_SEASON_START = Date.UTC(2026, 11, 3, 18 - 7);
export const RD_SEASON_MS = RULES.season.lengthDays * DAY;
export const rdSeason = (now: number): number => Math.max(1, Math.floor((now - RD_SEASON_START) / RD_SEASON_MS) + 1);
export const rdSeasonEnd = (season: number): number => RD_SEASON_START + season * RD_SEASON_MS;
/** แต้มต้นฤดูกาลใหม่: 1000 + (แต้มเดิม - 1000) / 2 ไม่ต่ำกว่า 1000 */
export const rdSeasonResetPoints = (pts: number): number => Math.max(RULES.points.start, Math.round(RULES.points.start + (pts - RULES.points.start) / 2));

/** ปรับสถานะให้เป็นวัน/ฤดูกาลปัจจุบัน (เรียกก่อนอ่านทุกครั้ง · ฟังก์ชันล้วน คืนสำเนาใหม่) */
export function rdRoll(s: RdState, now: number): RdState {
  const day = rdDay(now), season = rdSeason(now);
  const num = (v: unknown, d: number): number => (typeof v === "number" && Number.isFinite(v) ? v : d);   // ข้อมูลเก่า/เสียใน DB: ชนิดผิด = ค่าเริ่มต้น
  const P = Math.max(RULES.points.floor, num(s.points, RULES.points.start));
  const o: RdState = {
    points: P, tier: num(s.tier, rankOfPoints(P).id), prot: num(s.prot, 0),
    streak: num(s.streak, 0), bestStreak: num(s.bestStreak, 0), wins: num(s.wins, 0), losses: num(s.losses, 0), draws: num(s.draws, 0),
    season: num(s.season, season), seasonBest: num(s.seasonBest, rankOfPoints(P).id),
    day: num(s.day, day), dayRanked: num(s.dayRanked, 0), dayTokens: num(s.dayTokens, 0), tokens: num(s.tokens, 0),
    last: Array.isArray(s.last) ? s.last.filter((x): x is string => typeof x === "string") : [],
    ...(Number.isFinite(s.prevSeason) ? { prevSeason: s.prevSeason, prevBest: num(s.prevBest, 0) } : {}),
  };
  if (o.day !== day) { o.day = day; o.dayRanked = 0; o.dayTokens = 0; }
  if (o.season < season) {   // ข้ามหลายฤดูกาล = ลดแต้มทุกฤดูที่ข้าม · เก็บแรงก์สูงสุดของฤดูที่จบไว้แจกรางวัล
    o.prevSeason = o.season; o.prevBest = o.seasonBest;
    for (let i = o.season; i < season && o.points > RULES.points.start; i++) o.points = rdSeasonResetPoints(o.points);
    o.season = season; o.points = Math.max(RULES.points.start, o.points); o.tier = rankOfPoints(o.points).id; o.prot = 0; o.seasonBest = o.tier;
  } else if (o.season > season) o.season = season;
  return o;
}

export type RdOutcome = "win" | "lose" | "draw";
export interface RdDelta { points: number; tokens: number; tierBefore: number; tierAfter: number; streak: number }
/**
 * ผลแมตช์ต่อผู้เล่น 1 คน · ranked = คิดแต้มแรงก์ (เวลาเปิด + ยังไม่ครบ 10 แมตช์/วัน)
 * แต้ม: ชนะ +25 (ชนะติดกันตั้งแต่ครั้งที่ 3 +5 ต่อครั้ง สูงสุด +15) · แพ้ −15 ไม่ต่ำกว่า 0 · เสมอ 0
 * แรงก์: ขึ้นทันทีเมื่อแต้มถึงเกณฑ์ · ตกเมื่อแต้มต่ำกว่าเกณฑ์แล้วแพ้อีก 2 ครั้งติด
 * เหรียญดวล: ชนะ 30 แพ้ 10 (เสมอนับเหมือนแพ้) ไม่เกิน 300/วัน · ได้เฉพาะแมตช์จัดอันดับ
 */
export function rdApply(s0: RdState, res: RdOutcome, ranked: boolean, opp: string, now: number): { s: RdState; d: RdDelta } {
  const s = rdRoll(s0, now), P = RULES.points, tierBefore = s.tier;
  let dp = 0, dt = 0;
  if (ranked) {   // ดวลกระชับมิตร (นอกเวลา/ครบโควตา): ไม่แตะสถิติ ชนะติดกัน แต้ม เหรียญ (กันสะสมชนะติดกันกับไอดีรองนอกเวลา)
    if (res === "win") { s.wins++; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak); }
    else if (res === "lose") { s.losses++; s.streak = 0; }
    else { s.draws++; }
    s.last = [opp, ...s.last.filter((x) => x !== opp)].slice(0, RULES.matchmaking.avoidSameOpponentInRow);
    s.dayRanked++;
    if (res === "win") dp = P.win + (s.streak >= P.streakBonus.from ? Math.min(P.streakBonus.max, (s.streak - P.streakBonus.from + 1) * P.streakBonus.add) : 0);
    else if (res === "lose") dp = P.lose;
    const before = s.points;
    s.points = Math.max(P.floor, s.points + dp); dp = s.points - before;
    const natural = rankOfPoints(s.points).id;
    if (natural > s.tier) { s.tier = natural; s.prot = 0; }
    else if (natural < s.tier) {
      if (res === "lose") { s.prot++; if (s.prot > 2) { s.tier = Math.max(natural, s.tier - 1); s.prot = 0; } }   // ลงต่ำกว่าเกณฑ์ (ครั้งแรก prot=1) แล้วแพ้อีก 2 ครั้งติด = ตก 1 แรงก์
      else if (res === "win") s.prot = 1;   // ชนะแต่ยังต่ำกว่าเกณฑ์: นับแพ้ติดกันใหม่ แพ้อีก 2 ครั้งติด = ตก (ไม่ใช่ 3)
    } else s.prot = 0;
    s.seasonBest = Math.max(s.seasonBest, s.tier);
    const tok = res === "win" ? RULES.tokens.win : RULES.tokens.lose;
    dt = Math.max(0, Math.min(tok, RULES.tokens.dailyCap - s.dayTokens));
    s.dayTokens += dt; s.tokens += dt;
  }
  return { s, d: { points: dp, tokens: dt, tierBefore, tierAfter: s.tier, streak: s.streak } };
}

// ---------- จับคู่ ----------
/** ช่วงแต้มที่ยอมรับตามเวลารอ: 100 → 200 → 400 ขยายทุก 15 วิ */
export const rdRange = (waitMs: number): number => {
  const R = RULES.matchmaking.range, i = Math.min(R.length - 1, Math.floor(waitMs / (RULES.matchmaking.widenEverySec * 1000)));
  return R[i];
};
export const RD_QUEUE_TIMEOUT_MS = RULES.matchmaking.timeoutSec * 1000;
export interface RdQueued { uid: string; points: number; since: number; last: readonly string[] }
/** จับคู่คิว: เรียงตามเวลารอ คนที่รอนานสุดได้ก่อน · คู่ต้องอยู่ในช่วงแต้มของทั้งสองฝั่ง และไม่ใช่คู่ล่าสุด 3 คนของกันและกัน */
export function rdPair(q: readonly RdQueued[], now: number): [RdQueued, RdQueued][] {
  const pool = [...q].sort((a, b) => a.since - b.since), used = new Set<string>(), out: [RdQueued, RdQueued][] = [];
  for (const a of pool) {
    if (used.has(a.uid)) continue;
    let best: RdQueued | null = null;
    for (const b of pool) {
      if (b.uid === a.uid || used.has(b.uid)) continue;
      const gap = Math.abs(a.points - b.points);
      if (gap > rdRange(now - a.since) || gap > rdRange(now - b.since)) continue;
      if (a.last.includes(b.uid) || b.last.includes(a.uid)) continue;
      if (!best || gap < Math.abs(a.points - best.points)) best = b;
    }
    if (best) { used.add(a.uid); used.add(best.uid); out.push([a, best]); }
  }
  return out;
}

// ---------- ยก ----------
/** หมดเวลา: ฝ่ายที่เหลือเลือด % มากกว่าชนะยก · เท่ากัน = เสมอ (ไม่นับแต้มยก) */
export const rdTimeUpWinner = (redPct: number, bluePct: number): "red" | "blue" | null => (redPct > bluePct ? "red" : bluePct > redPct ? "blue" : null);
/** จบแมตช์หรือยัง: ชนะ 2 ยก หรือครบยกสูงสุด */
export function rdMatchOver(wins: { red: number; blue: number }, rounds: number): "red" | "blue" | "draw" | null {
  if (wins.red >= RD_WIN_ROUNDS) return "red";
  if (wins.blue >= RD_WIN_ROUNDS) return "blue";
  if (rounds >= RD_MAX_ROUNDS) return wins.red > wins.blue ? "red" : wins.blue > wins.red ? "blue" : "draw";
  return null;
}
export const rdMapName = (id: string): string => RULES.maps.find((m) => m.id === id)?.name ?? id;
