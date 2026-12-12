// Backend จริงด้วย Web Audio (ใช้ได้บน iOS Safari ผ่าน webkitAudioContext)
// AudioContext สร้างตอนผู้ใช้แตะครั้งแรกเท่านั้น (ก่อนหน้านั้นเบราว์เซอร์จะเตือนใน console) · โหลดไฟล์ด้วย fetch + decodeAudioData
import type { Backend, BgmVoice, Bus, Voice } from "./manager";

type Ctor = typeof AudioContext;
const ctor = (): Ctor | undefined => (window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor }).AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;

export class WebAudioBackend implements Backend {
  private ctx: AudioContext | null = null;
  private buses: Record<Bus, GainNode> | null = null;
  private pending: Partial<Record<Bus, number>> = {};
  private waiters: Array<() => void> = [];

  setBus(bus: Bus, v: number): void {
    this.pending[bus] = v;
    if (this.buses) this.buses[bus].gain.setTargetAtTime(v, this.ctx!.currentTime, 0.02);
  }

  async unlock(): Promise<boolean> {
    try {
      if (!this.ctx) {
        const C = ctor();
        if (!C) return false;
        const ctx = new C();
        const master = ctx.createGain(), sfx = ctx.createGain(), bgm = ctx.createGain();
        sfx.connect(master); bgm.connect(master); master.connect(ctx.destination);
        this.ctx = ctx; this.buses = { master, sfx, bgm };
        for (const [k, v] of Object.entries(this.pending)) this.buses[k as Bus].gain.value = v as number;
        for (const w of this.waiters.splice(0)) w();
      }
      await this.ctx.resume();
      // iOS: ต้องมีเสียงจริง 1 ครั้งในท่าทางของผู้ใช้ถึงจะปลดล็อกถาวร (เล่นบัฟเฟอร์เงียบ)
      const s = this.ctx.createBufferSource();
      s.buffer = this.ctx.createBuffer(1, 1, 22050); s.connect(this.ctx.destination); s.start(0);
      return this.ctx.state === "running";
    } catch { return false; }
  }

  suspend(): void { void this.ctx?.suspend().catch(() => undefined); }
  resume(): void { void this.ctx?.resume().catch(() => undefined); }

  private ready(): Promise<AudioContext> {
    return this.ctx ? Promise.resolve(this.ctx) : new Promise((r) => this.waiters.push(() => r(this.ctx!)));
  }

  async load(urls: string[]): Promise<unknown | null> {
    const ctx = await this.ready();
    for (const url of urls) {
      try {
        const res = await fetch(url);
        // dev server / Pages อาจตอบ index.html (200) แทน 404 → ถอดรหัสไม่ได้ = ถือว่าไม่มีไฟล์
        if (!res.ok || /text\/html/i.test(res.headers.get("content-type") ?? "")) continue;
        const data = await res.arrayBuffer();
        return await new Promise<AudioBuffer>((ok, bad) => { const p = ctx.decodeAudioData(data, ok, bad); p?.catch?.(bad); });
      } catch { /* ไฟล์ไม่มี/ถอดรหัสไม่ได้ → ลอง URL ถัดไปเงียบ ๆ */ }
    }
    return null;
  }

  playSfx(buf: unknown, gain: number, rate: number, onEnd: () => void, offset?: number): Voice {
    const ctx = this.ctx!, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf as AudioBuffer; src.playbackRate.value = rate; g.gain.value = gain;
    src.connect(g); g.connect(this.buses!.sfx);
    src.onended = () => { try { src.disconnect(); g.disconnect(); } catch { /* ignore */ } onEnd(); };
    src.start(0, offset && offset > 0 ? Math.min(offset, Math.max(0, (buf as AudioBuffer).duration - 0.01)) : 0);
    return { stop: () => { try { src.stop(); } catch { /* ended already */ } } };
  }

  playBgm(buf: unknown, gain: number, onEnd?: () => void): BgmVoice {
    const ctx = this.ctx!, src = ctx.createBufferSource(), g = ctx.createGain();
    let stopped = false;
    src.buffer = buf as AudioBuffer; src.loop = !onEnd; g.gain.value = gain;   // มี onEnd = เล่นรอบเดียวแล้วเรียกต่อ (เพลงถัดไป) · ไม่มี = วนซ้ำ
    src.connect(g); g.connect(this.buses!.bgm);
    if (onEnd) src.onended = () => { if (!stopped) onEnd(); };
    src.start(0);
    return {
      fade: (to, sec) => { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(to, t + sec); },
      stop: () => { stopped = true; try { src.stop(); src.disconnect(); g.disconnect(); } catch { /* ignore */ } },
    };
  }
}
