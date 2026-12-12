// token สำหรับต่อเกมใหม่/วาป/เรียก API ระหว่างเล่น (ผู้เล่นแจ้ง 2026-11-05: เปิดบอท 4 แท็บข้ามคืน หลุด "หลุดการเชื่อมต่อ…" ซ้ำ ๆ แล้วเด้งไปหน้าล็อกอิน)
// สาเหตุฝั่ง client:
//  (1) supabase-js หยุดต่ออายุ token เองเมื่อแท็บถูกซ่อน (_onVisibilityChanged → _stopAutoRefresh) → แท็บบอทที่ซ่อนอยู่ token หมดอายุทุกชั่วโมง
//      วาป/ต่อใหม่แต่ละครั้งต้องต่ออายุทันทีให้ทันใน 4 วิ · ไม่ทัน/ล้ม = เดิมใช้ token ตอนเริ่มเกม (หมดอายุแน่นอนถ้าเล่นเกิน 1 ชม.) → /ws ตอบ 401 → ต่อไม่ติด 5 ครั้ง → หน้าต่างหลุด
//  (2) ต่ออายุล้มครั้งเดียว supabase-js จำผลล้มไว้ 60 วิ (REFRESH_FAILURE_COOLDOWN_MS) — การต่อใหม่ 5 ครั้งเดิมจบใน ~12 วิ จึงล้มครบทุกครั้ง (แก้ใน warpFlow.dropDelayMs)
// วิธีแก้: ระหว่างแท็บซ่อน ต่ออายุล่วงหน้าเองทุกนาทีเมื่อเหลือไม่ถึง REFRESH_AHEAD_MS (ตัวจับเวลา Web Worker ไม่ถูกหน่วง) · token ล่าสุดที่เคยเห็นของบัญชีนี้ใช้แทน token ตอนเริ่มเกม
// · session ในเครื่องเป็นของบัญชีอื่น (ล็อกอินบัญชีอื่นในแท็บอื่นของเบราว์เซอร์เดียวกัน) = ไม่ใช้ (กันแท็บนี้ต่อเข้าเป็นตัวละครของอีกบัญชี แล้วเตะอีกแท็บออก)
import type { Session, SupabaseClient } from "@supabase/supabase-js";

/** เหลืออายุไม่ถึงเท่านี้ = ต่ออายุล่วงหน้า (supabase-js เองต่อเมื่อเหลือ 90 วิ และเฉพาะแท็บที่เห็นอยู่) */
export const REFRESH_AHEAD_MS = 10 * 60_000;
/** ตรวจ/ต่ออายุระหว่างแท็บซ่อนทุกเท่านี้ */
export const KEEP_FRESH_EVERY_MS = 60_000;

/** token นี้ควรต่ออายุล่วงหน้าแล้วหรือยัง (expires_at เป็นวินาที) */
export function needsRefresh(expiresAtSec: number | undefined | null, now: number): boolean {
  return typeof expiresAtSec === "number" && Number.isFinite(expiresAtSec) && expiresAtSec * 1000 - now < REFRESH_AHEAD_MS;
}
/** ยังใช้ได้อยู่ไหม (เผื่อเวลาเดินทาง 30 วิ) */
export function stillValid(expiresAtSec: number | undefined | null, now: number): boolean {
  return typeof expiresAtSec !== "number" || !Number.isFinite(expiresAtSec) || expiresAtSec * 1000 - now > 30_000;
}

type AuthLike = Pick<SupabaseClient["auth"], "getSession" | "refreshSession" | "onAuthStateChange">;

export interface TokenSource {
  /** token ที่ดีที่สุดตอนนี้: session ปัจจุบัน (ต่ออายุให้ถ้าหมด) · ไม่ได้ = ลองต่ออายุอีกครั้ง · ยังไม่ได้ = token ล่าสุดที่เคยเห็นของบัญชีนี้ */
  token(): Promise<string>;
  /** ต่ออายุล่วงหน้าถ้าใกล้หมด (เรียกเป็นระยะระหว่างแท็บซ่อน) */
  keepFresh(): Promise<void>;
  latest(): string;
}

export function createTokenSource(auth: AuthLike, initial: Session, timeoutMs: number, now: () => number = Date.now): TokenSource {
  const uid = initial.user?.id;
  let latest = initial.access_token;
  const mine = (s: Session | null | undefined): s is Session => !!s && !!s.access_token && s.user?.id === uid;
  const take = (s: Session | null | undefined) => { if (mine(s)) latest = s.access_token; return mine(s) ? s : null; };
  try { auth.onAuthStateChange((_e, s) => { take(s); }); } catch { /* ข้าม */ }
  const within = <T>(p: Promise<T>): Promise<T | null> => Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), timeoutMs))]);
  let busy: Promise<void> | null = null;
  return {
    latest: () => latest,
    async token() {
      const raw = await within(auth.getSession().then((r) => r.data.session));
      const s = take(raw);
      if (s && stillValid(s.expires_at, now())) return s.access_token;
      if (raw && !s) return latest;   // session ในเครื่องเป็นของบัญชีอื่น: ไม่ไปต่ออายุของเขา
      const r = take(await within(auth.refreshSession().then((x) => x.data.session)));
      return r ? r.access_token : latest;
    },
    keepFresh() {
      busy ??= (async () => {
        try {
          const s = take(await within(auth.getSession().then((r) => r.data.session)));
          if (s && needsRefresh(s.expires_at, now())) take(await within(auth.refreshSession().then((x) => x.data.session)));
        } finally { busy = null; }
      })();
      return busy;
    },
  };
}
