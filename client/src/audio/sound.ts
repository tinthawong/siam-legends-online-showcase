// ระบบเสียงฝั่ง client (เปิดด้วย ?sound=1) — โหลดด้วย dynamic import จาก main.ts เท่านั้น
// จุดต่อกับเกม: Net.tapRecv / Net.tapSend (ข้อความ) + GameScene.onImpact (เฟรมที่ตีโดน) · นอกนั้นฟัง DOM เอง (คลิกปุ่ม / เปิด-ปิดหน้าต่าง)
import type { ChatServerMsg, ClientMsg, ServerMsg } from "../../../shared/protocol";
import { AudioManager, localStore } from "./manager";
import { candidateUrls, parseManifest } from "./manifest";
import { WebAudioBackend } from "./webBackend";
import { mountFab, mountSettingsSection } from "./ui";
import { BGM_LOGIN, SOUND_TRIM, muay3QuietMs, pickVariant, routeChat, routeClient, routeImpact, routeServer, type Cue, type Impact, type RouteState } from "./router";

export interface SoundApi {
  mgr: AudioManager;
  onServer(m: ServerMsg): void;
  onClient(m: ClientMsg): void;
  onChat(m: ChatServerMsg): void;
  impact(i: Impact): void;
  play(name: string): boolean;
  /** ตั้งคลาสผู้เล่น (muay/gunner/hermit/dual) เมื่อฝั่ง client มีระบบคลาส */
  setClass(cls: string | null): void;
}

const CLICKABLE = "button, a[href], [role=button], summary, [data-panel]";
const WINDOWS = ".window, [id$='-panel'], #bag";

export async function startSound(): Promise<SoundApi> {
  const manifest = parseManifest(await fetch("/audio/manifest.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const mgr = new AudioManager({ backend: new WebAudioBackend(), manifest, store: localStore("sl.audio") });
  const st: RouteState = { me: null };
  // เพลงหน้าล็อกอินโหลดล่วงหน้า (แค่ดึงไฟล์เข้าแคชเบราว์เซอร์ ยังไม่ถอดรหัส/เล่น): พอผู้เล่นแตะครั้งแรก เพลงขึ้นทันที ไม่ต้องรอโหลด 1.5 MB บนเน็ตช้า
  { const e = manifest.events[BGM_LOGIN]; const u = e && candidateUrls(e)[0]; if (u) void fetch(u).catch(() => undefined); }
  let cls: string | null = null;
  const myName = (): string | null => document.getElementById("hs-name")?.textContent?.trim() || null;

  const run = (cues: Cue[]) => { for (const c of cues) { if ("play" in c) { const n = c.play, off = c.off ?? SOUND_TRIM[n] ?? 0; if (c.at) window.setTimeout(() => mgr.play(n, off), c.at); else mgr.play(n, off); } else mgr.setBgm(c.bgm); } };

  // ปลดล็อกเสียงเมื่อแตะ/คลิก/กดคีย์ครั้งแรก (autoplay policy · iOS) · ไม่สำเร็จ = ลองใหม่ในท่าทางถัดไป
  const GESTURES = ["pointerup", "touchend", "mousedown", "click", "keydown"];
  const onGesture = () => { void mgr.unlock().then((ok) => { if (ok) for (const g of GESTURES) document.removeEventListener(g, onGesture, true); }); };
  for (const g of GESTURES) document.addEventListener(g, onGesture, true);

  // แท็บถูกซ่อน = หยุดเสียง · กลับมา = ต่อ
  document.addEventListener("visibilitychange", () => mgr.setHidden(document.hidden));
  mgr.setHidden(document.hidden);

  // เสียงคลิก UI (ไม่นับการแตะฉากเกม) + เปิด/ปิดหน้าต่าง
  let lastClick = 0;
  document.addEventListener("click", (e) => {
    const t = e.target as Element | null;
    if (!t?.closest?.(CLICKABLE)) return;
    const now = performance.now(); if (now - lastClick < 60) return; lastClick = now;
    mgr.play("ui_click");
  }, true);
  const lastWin = new Map<string, number>();
  new MutationObserver((list) => {
    for (const r of list) {
      const el = r.target as HTMLElement;
      if (!el.matches?.(WINDOWS)) continue;
      const wasHidden = r.oldValue !== null, nowHidden = el.hidden;
      if (wasHidden === nowHidden) continue;
      const now = performance.now(), key = `${el.id}:${nowHidden}`;
      if (now - (lastWin.get(key) ?? 0) < 100) continue; lastWin.set(key, now);
      mgr.play(nowHidden ? "ui_close" : "ui_open");
    }
  }).observe(document.body, { attributes: true, attributeFilter: ["hidden"], attributeOldValue: true, subtree: true });

  mountSettingsSection(mgr);
  mountFab(mgr);
  mgr.setBgm(BGM_LOGIN);

  let quietUntil = 0;   // เสียงสกิลนักมวย 3 สายกำลังเล่น (router.ts MUAY3_SOUND)
  const api: SoundApi = {
    mgr,
    onServer: (m) => { if (m.t === "cast" && m.src === st.me) { const q = muay3QuietMs(m.skill); if (q) quietUntil = performance.now() + q; } run(routeServer(st, m)); },
    onClient: (m) => run(routeClient(m)),
    onChat: (m) => run(routeChat(myName(), m)),
    impact: (i) => run(routeImpact({ ...i, cls: i.cls ?? cls, ...(i.skill && i.mine && performance.now() < quietUntil ? { critOnly: true } : {}) })),   // นักมวย 3 สาย: ท่ามีเสียงตามเฟรมแล้ว ไม่เล่นเสียงตีปกติซ้อน
    play: (n) => { const v = pickVariant(n); return mgr.play(v, SOUND_TRIM[v] ?? 0); },
    setClass: (c) => { cls = c; },
  };
  (window as unknown as { __sound?: SoundApi }).__sound = api;   // ไว้ทดสอบ/ต่อระบบอื่นภายหลัง (มีเฉพาะเมื่อเปิด ?sound=1)
  return api;
}
