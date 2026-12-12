// AudioManager: ตรรกะล้วน (ไม่แตะ Web Audio ตรง ๆ — ผ่าน Backend) เพื่อทดสอบได้ใน node
// ช่องเสียง master/sfx/bgm · เสียงซ้อนจำกัดต่อชนิด · สุ่ม pitch ±5% · เพลงเปลี่ยนด้วย fade 1 วิ · ไฟล์ไม่มี = ข้ามเงียบ ๆ
import { candidateUrls, isBgm, type Manifest } from "./manifest";

export type Bus = "master" | "sfx" | "bgm";
export interface Voice { stop(): void }
export interface BgmVoice { fade(to: number, sec: number): void; stop(): void }
export interface Backend {
  /** เตรียม/ปลุกระบบเสียง (ต้องเรียกในท่าทางของผู้ใช้) คืน true เมื่อพร้อมเล่น */
  unlock(): Promise<boolean>;
  suspend(): void;
  resume(): void;
  /** ลอง URL ตามลำดับจนเจอไฟล์ที่ถอดรหัสได้ · คืน null = ไม่มีสักไฟล์ (ห้าม throw) */
  load(urls: string[]): Promise<unknown | null>;
  /** offset = เริ่มเล่นที่กี่วินาทีของคลิป (เสียงที่ตั้งให้จุดดังสุดตรงเฟรมเอฟเฟกต์) */
  playSfx(buf: unknown, gain: number, rate: number, onEnd: () => void, offset?: number): Voice;
  /** onEnd: ไม่ใส่ = วนซ้ำ · ใส่ = เล่นรอบเดียว จบเองตามธรรมชาติแล้วเรียก onEnd (ไม่เรียกเมื่อ stop() เอง) */
  playBgm(buf: unknown, gain: number, onEnd?: () => void): BgmVoice;
  setBus(bus: Bus, v: number): void;
}
export interface Store { get(): string | null; set(v: string): void }
export interface Timers { setTimeout(fn: () => void, ms: number): unknown }

export interface AudioSettings { master: number; sfx: number; bgm: number; muted: boolean }
export const DEFAULT_SETTINGS: AudioSettings = { master: 0.8, sfx: 0.8, bgm: 0.5, muted: false };
export const PITCH_SPREAD = 0.05;
export const FADE_SEC = 1;

const clamp01 = (v: unknown, d: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
export function parseSettings(s: string | null): AudioSettings {
  let o: Partial<Record<keyof AudioSettings, unknown>> = {};
  try { const j = s ? JSON.parse(s) : null; if (j && typeof j === "object") o = j; } catch { /* ค่าเสีย = ค่าเริ่มต้น */ }
  const d = DEFAULT_SETTINGS;
  return { master: clamp01(o.master, d.master), sfx: clamp01(o.sfx, d.sfx), bgm: clamp01(o.bgm, d.bgm), muted: o.muted === true };
}

/** ที่เก็บค่าใน localStorage (ครอบ try/catch ทุกครั้ง · เข้าไม่ได้ = ทำงานต่อโดยไม่จำค่า) */
export function localStore(key: string): Store {
  return {
    get: () => { try { return localStorage.getItem(key); } catch { return null; } },
    set: (v) => { try { localStorage.setItem(key, v); } catch { /* ignore */ } },
  };
}

export interface ManagerOpts {
  backend: Backend; manifest: Manifest; store?: Store; rng?: () => number; timers?: Timers;
}

export class AudioManager {
  private b: Backend; private m: Manifest; private store?: Store; private rng: () => number; private timers: Timers;
  private s: AudioSettings;
  private unlocked = false; private hidden = false;
  private bufs = new Map<string, unknown | null>();      // null = ไม่มีไฟล์ (จำไว้ ไม่ลองซ้ำ)
  private loading = new Map<string, Promise<unknown | null>>();
  private active = new Map<string, number>();
  private wantBgm: string | null = null; private bgmToken = 0;
  private cur: { name: string; v: BgmVoice } | null = null;
  private listeners = new Set<() => void>();

  constructor(o: ManagerOpts) {
    this.b = o.backend; this.m = o.manifest; this.store = o.store; this.rng = o.rng ?? Math.random;
    this.timers = o.timers ?? { setTimeout: (f, ms) => setTimeout(f, ms) };
    this.s = parseSettings(o.store?.get() ?? null);
    this.applyBuses();
  }

  // ---------- ค่าเสียง ----------
  get settings(): AudioSettings { return { ...this.s }; }
  get isUnlocked(): boolean { return this.unlocked; }
  onChange(cb: () => void): () => void { this.listeners.add(cb); return () => this.listeners.delete(cb); }
  setVolume(bus: Bus, v: number): void { this.s[bus] = clamp01(v, this.s[bus]); this.commit(); }
  setMuted(on: boolean): void { this.s.muted = on; this.commit(); }
  private commit(): void { this.applyBuses(); this.store?.set(JSON.stringify(this.s)); for (const f of this.listeners) f(); }
  private applyBuses(): void {
    this.b.setBus("master", this.s.muted ? 0 : this.s.master);
    this.b.setBus("sfx", this.s.sfx); this.b.setBus("bgm", this.s.bgm);
  }
  /** เสียงเอฟเฟกต์ได้ยินจริงไหม (ปิดเสียง / master หรือ sfx = 0 → ไม่ต้องเล่น) */
  private sfxAudible(): boolean { return !this.s.muted && this.s.master > 0 && this.s.sfx > 0; }

  // ---------- ปลดล็อก / ซ่อนแท็บ ----------
  async unlock(): Promise<boolean> {
    if (this.unlocked) return true;
    let ok = false;
    try { ok = await this.b.unlock(); } catch { ok = false; }
    if (!ok) return false;
    this.unlocked = true;
    if (this.hidden) this.b.suspend();
    void this.preload();
    this.applyBgm();
    return true;
  }
  /** แท็บถูกซ่อน = หยุดเสียงทั้งหมด · กลับมา = ต่อ */
  setHidden(h: boolean): void {
    if (h === this.hidden) return;
    this.hidden = h;
    if (!this.unlocked) return;
    if (h) this.b.suspend(); else this.b.resume();
  }

  // ---------- โหลด ----------
  private load(name: string): Promise<unknown | null> {
    if (this.bufs.has(name)) return Promise.resolve(this.bufs.get(name) ?? null);
    let p = this.loading.get(name);
    if (!p) {
      const e = this.m.events[name];
      p = (e ? this.b.load(candidateUrls(e)) : Promise.resolve(null)).catch(() => null).then((buf) => { this.bufs.set(name, buf); this.loading.delete(name); return buf; });
      this.loading.set(name, p);
    }
    return p;
  }
  /** โหลดเสียงเอฟเฟกต์ทั้งหมดล่วงหน้า (เล็ก) — เพลงไม่โหลดล่วงหน้า */
  async preload(): Promise<void> { await Promise.all(Object.keys(this.m.events).filter((n) => !isBgm(n)).map((n) => this.load(n))); }
  /** มีไฟล์ใช้ได้ไหม (หลังโหลดแล้ว) — ไว้ทดสอบ/แสดงสถานะ */
  has(name: string): boolean { return !!this.bufs.get(name); }

  // ---------- เสียงเอฟเฟกต์ ----------
  /** เล่นเสียง name · คืน true = เริ่มเล่นจริง · ยังไม่ปลดล็อก/ปิดเสียง/ไม่มีไฟล์/ซ้อนเกิน = false (ไม่ error) */
  /** offMs > 0 = ข้ามต้นคลิป offMs และเล่นความเร็วจริง (ไม่สุ่ม pitch) ให้จุดดังสุดตรงเวลาที่ตั้งไว้ */
  play(name: string, offMs = 0): boolean {
    const e = this.m.events[name];
    if (!e || isBgm(name) || !this.unlocked || this.hidden || !this.sfxAudible()) return false;
    const buf = this.bufs.get(name);
    if (buf === undefined) { void this.load(name); return false; }   // ยังไม่โหลด: เริ่มโหลด ครั้งนี้ข้าม
    if (buf === null) return false;
    const n = this.active.get(name) ?? 0;
    if (n >= e.max) return false;
    this.active.set(name, n + 1);
    const rate = offMs > 0 ? 1 : 1 + (this.rng() * 2 - 1) * PITCH_SPREAD;
    let ended = false;
    this.b.playSfx(buf, e.volume, rate, () => { if (ended) return; ended = true; this.active.set(name, Math.max(0, (this.active.get(name) ?? 1) - 1)); }, offMs > 0 ? offMs / 1000 : undefined);
    return true;
  }
  activeCount(name: string): number { return this.active.get(name) ?? 0; }

  // ---------- เพลง ----------
  /** เปลี่ยนเพลง (null / ไม่มีใน manifest / ไม่มีไฟล์ = เงียบ) · เพลงเดิมจางออก 1 วิ เพลงใหม่จางเข้า 1 วิ */
  setBgm(name: string | null): void {
    if (name === this.wantBgm) return;
    this.wantBgm = name;
    this.applyBgm();
  }
  get currentBgm(): string | null { return this.cur?.name ?? null; }
  private applyBgm(): void {
    const want = this.wantBgm;
    if (this.cur && this.cur.name === want) return;
    const token = ++this.bgmToken;
    const old = this.cur; this.cur = null;
    if (old) { old.v.fade(0, FADE_SEC); this.timers.setTimeout(() => old.v.stop(), FADE_SEC * 1000 + 50); }
    if (!want || !this.unlocked || !this.m.events[want]) return;
    void this.load(want).then((buf) => {
      if (token !== this.bgmToken || !buf) return;     // ระหว่างโหลดมีการเปลี่ยนเพลงอีก / ไม่มีไฟล์ = เงียบ
      const next = this.m.events[want].next;
      // มีเพลงถัดไป (next): เล่นรอบเดียวแล้วต่อเพลงนั้น (ถ้าตอนนั้นยังต้องการเพลงนี้อยู่) · ไม่มี = วนซ้ำ
      const v = this.b.playBgm(buf, 0, next && this.m.events[next] ? () => { if (token === this.bgmToken && this.wantBgm === want && this.cur?.name === want) { this.wantBgm = next; this.applyBgm(); } } : undefined);
      v.fade(this.m.events[want].volume, FADE_SEC);
      this.cur = { name: want, v };
    });
  }
}
