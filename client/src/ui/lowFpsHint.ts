// หน้าต่างเตือน FPS ต่ำ (ผู้ใช้สั่ง 2026-10-30 · แพ็กสำเร็จรูป fps_warning_pack: client/public/ui/fps-warning/ · ต้นฉบับ art/ui/fps_warning/ ห้ามแก้ข้อความ/รูป)
// เปิดเมื่อ: FPS เฉลี่ยเคลื่อนที่ < LOW_FPS ต่อเนื่อง LOW_SECS วิ · ไม่เปิดตอนโหลดแมพ / มีหน้าต่างอื่นเปิด / สู้บอส / ตั้งครบทุกข้อแล้ว
// สูงสุด 1 ครั้งต่อ GAP_MS · "ไม่ต้องเตือนอีกวันนี้" = ไม่เปิดจนข้ามวัน (เวลาไทย) · เกมเดินต่อ (หน้าต่างกันคลิกทะลุเท่านั้น)
import { fps30On, gfxLowOn, hideOthersFxOn, liteOn, setFps30, setGfxLow, setHideOthersFx } from "./liteMode";
import { idleFpsOn } from "./mobileHeat";
import { anyWindowOpen } from "./theme/uiKit";

export const LOW_FPS = 35, LOW_SECS = 5, GAP_MS = 10 * 60_000, CROWD = 15;
const MUTE_KEY = "fpsWarnMute", BASE = "/ui/fps-warning/";
interface Warn { open(): void; close(): void; el: HTMLElement }
interface Deps { fps: () => number; bossBusy: () => boolean; others: () => number }
let ema = 0, low = 0, lastOpen = -Infinity, warn: Warn | null = null, loading: Promise<void> | null = null;

const thaiDay = (t = Date.now()) => new Date(t + 7 * 3600_000).toISOString().slice(0, 10);
const muted = (): boolean => { try { return localStorage.getItem(MUTE_KEY) === thaiDay(); } catch { return false; } };
const done = () => ({ lowQuality: liteOn() || gfxLowOn(), cap30: liteOn() || fps30On(), hideOthers: hideOthersFxOn() });

function load(deps: Deps): Promise<void> {
  return (loading ??= new Promise<void>((ok, bad) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = `${BASE}fps-warning.css`; document.head.appendChild(css);
    const js = document.createElement("script"); js.src = `${BASE}fps-warning.js`;
    js.onload = () => {
      const g = (window as unknown as { FpsWarning?: { create(o: unknown): Warn } }).FpsWarning;
      if (!g) { bad(new Error("FpsWarning")); return; }
      warn = g.create({
        getFps: deps.fps,
        crowded: () => deps.others() >= CROWD,
        already: done,
        onApply: (c: { lowQuality: boolean; cap30: boolean; hideOthers: boolean }) => {   // ข้อที่ไม่ได้ติ๊ก = ไม่แตะค่าเดิมของผู้เล่น
          if (c.lowQuality) setGfxLow(true);
          if (c.cap30) setFps30(true);
          if (c.hideOthers) setHideOthersFx(true);
        },
        onMuteToday: () => { try { localStorage.setItem(MUTE_KEY, thaiDay()); } catch { /* ไม่มีที่เก็บ */ } },
      });
      ok();
    };
    js.onerror = () => bad(new Error("load fps-warning.js"));
    document.head.appendChild(js);
  }));
}

/** เรียกทุก 1 วินาทีจากตัวนับ FPS (main.ts) หลังเกมเริ่ม */
export function lowFpsTick(fps: number, deps: Deps): void {
  ema = ema ? ema * 0.6 + fps * 0.4 : fps;   // ค่าเฉลี่ยเคลื่อนที่ (ไม่ใช่ค่าวินาทีเดียว)
  const loadingScreen = !!document.getElementById("loading")?.getClientRects().length;
  const openNow = !!warn && !warn.el.hidden;
  if (document.hidden || idleFpsOn() || loadingScreen || openNow) { low = 0; return; }
  low = ema < LOW_FPS ? low + 1 : 0;
  if (low < LOW_SECS) return;
  const d = done();
  if ((d.lowQuality && d.cap30 && d.hideOthers) || muted() || Date.now() - lastOpen < GAP_MS) return;
  if (anyWindowOpen() || deps.bossBusy()) return;   // รอให้ปิดหน้าต่าง/สู้บอสจบก่อน (นับต่อ ไม่รีเซ็ต)
  low = 0; lastOpen = Date.now();
  void load(deps).then(() => warn?.open()).catch(() => { /* โหลดไม่ได้ = ไม่เตือน */ });
}
