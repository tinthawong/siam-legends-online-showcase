// แบนเนอร์ "ติดตั้งเกม" บนหน้าล็อกอิน (เฉพาะ ?pwa=1) · ไม่แตะ HUD ในเกม · ไม่มี service worker
import { ANDROID_TEXT, INAPP_TEXT, IOS_TEXT, installView, isAndroid, isInAppBrowser, isIOS, type InstallView } from "./pwaFlag";

interface PromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }

export function startPwaInstall(host: HTMLElement): void {
  // service worker (ขั้นต่ำ · ไม่แคชไฟล์เกม): Chrome Android ต้องมีถึงจะขึ้น "ติดตั้งแอป" · client/public/sw.js
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  const box = document.createElement("div");
  box.id = "pwa-install";
  box.hidden = true;
  box.innerHTML = `<span class="pwa-text"></span><button type="button" class="pwa-btn" id="btn-pwa-install">ติดตั้งเกม</button><button type="button" class="pwa-x" id="btn-pwa-dismiss" aria-label="ปิด">×</button>`;
  host.appendChild(box);
  const text = box.querySelector<HTMLElement>(".pwa-text")!;
  const btn = box.querySelector<HTMLButtonElement>("#btn-pwa-install")!;
  let deferred: PromptEvent | null = null;
  let dismissed = false;

  const installed = () => matchMedia("(display-mode: fullscreen)").matches || matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  const render = () => {
    const v: InstallView = dismissed ? "hidden" : installView({ installed: installed(), ua: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints, hasPrompt: !!deferred });
    box.hidden = v === "hidden";
    btn.hidden = v !== "prompt";
    text.textContent = v === "inapp" ? INAPP_TEXT : v === "ios" ? IOS_TEXT : v === "android" ? ANDROID_TEXT : "ติดตั้งเกมลงหน้าจอโฮม เล่นเต็มจอ";
  };

  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as PromptEvent; render(); });
  addEventListener("appinstalled", () => { deferred = null; render(); });
  btn.addEventListener("click", async () => {
    if (!deferred) return;
    const p = deferred; deferred = null;
    try { await p.prompt(); await p.userChoice; } catch { /* ผู้ใช้ปิดเอง */ }
    render();
  });
  box.querySelector("#btn-pwa-dismiss")!.addEventListener("click", () => { dismissed = true; render(); });
  render();

  // ปุ่ม "ดาวน์โหลดแอป" Windows / Android / iOS (หน้าล็อกอิน · ผู้ใช้สั่ง 2026-10-25): เครื่องนี้ติดตั้งได้ทันที = เปิดหน้าต่างติดตั้งของเบราว์เซอร์ · ไม่ได้ = วิธีทีละขั้น
  const guide = document.createElement("div");
  guide.id = "pwa-guide"; guide.hidden = true;
  guide.innerHTML = `<div class="pg-box" role="dialog" aria-modal="true"><button type="button" class="pg-x" aria-label="ปิด">×</button><h3></h3><p class="pg-sub"></p><ol></ol><p class="pg-note" hidden></p><button type="button" class="pg-go" hidden>ติดตั้งเลย</button></div>`;
  document.body.appendChild(guide);
  const close = () => { guide.hidden = true; };
  guide.addEventListener("click", (e) => { if (e.target === guide) close(); });
  guide.querySelector(".pg-x")!.addEventListener("click", close);
  const go = guide.querySelector<HTMLButtonElement>(".pg-go")!;
  go.addEventListener("click", async () => { if (guide.dataset.os === "windows") { download(); return; } if (await prompt()) close(); });
  const prompt = async (): Promise<boolean> => {
    if (!deferred) return false;
    const p = deferred; deferred = null;
    let ok = false;
    try { await p.prompt(); ok = (await p.userChoice).outcome === "accepted"; } catch { /* ผู้ใช้ปิดเอง */ }
    render();
    return ok;
  };
  const download = () => { const a = document.createElement("a"); a.href = SETUP_EXE; a.download = "SiamLegendsSetup.exe"; document.body.appendChild(a); a.click(); a.remove(); };
  const here = (): Os => (isIOS(navigator.userAgent, navigator.maxTouchPoints) ? "ios" : isAndroid(navigator.userAgent) ? "android" : "windows");
  const show = (os: Os) => {
    const g = GUIDES[os], ua = navigator.userAgent;
    guide.dataset.os = os;
    guide.querySelector("h3")!.textContent = g.title;
    guide.querySelector(".pg-sub")!.textContent = g.sub;
    guide.querySelector("ol")!.innerHTML = g.steps.map((t) => `<li><span>${t}</span></li>`).join("");
    const note = guide.querySelector<HTMLElement>(".pg-note")!;
    const msg = os === "windows" ? (here() === "windows" ? "" : `ไฟล์นี้ใช้กับคอมพิวเตอร์ Windows · เปิดหน้านี้ (${location.host}) บนคอมแล้วกดปุ่ม Windows`)
      : installed() ? "เครื่องนี้ติดตั้งเกมแล้ว เปิดจากไอคอนบนหน้าจอได้เลย"
      : isInAppBrowser(ua) ? INAPP_TEXT
      : here() !== os ? `เปิดหน้านี้ (${location.host}) บนเครื่อง ${g.device} แล้วทำตามขั้นตอนด้านบน` : "";
    note.textContent = msg; note.hidden = !msg;
    go.hidden = os === "windows" ? false : !(deferred && here() === os && !installed());
    go.textContent = os === "windows" ? "ดาวน์โหลดอีกครั้ง" : "ติดตั้งเลย";
    guide.hidden = false;
  };
  document.querySelectorAll<HTMLButtonElement>(".dl[data-os]").forEach((b) => b.addEventListener("click", async () => {
    const os = b.dataset.os as Os;
    if (os === "windows") { if (!isIOS(navigator.userAgent, navigator.maxTouchPoints) && !isAndroid(navigator.userAgent)) download(); show(os); return; }   // Windows = ไฟล์ติดตั้ง .exe (ผู้ใช้สั่ง 2026-10-25 "กดทีเดียวเป็นไฟล์ exe setup")
    if (deferred && here() === os && !installed() && (await prompt())) return;   // Chrome/Edge: ติดตั้งได้ทันที
    show(os);
  }));
}

type Os = "windows" | "android" | "ios";
const SETUP_EXE = "/download/SiamLegendsSetup.exe";   // tools/build_win_setup.py
const IC = {
  share: `<span class="pg-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 8l5-5 5 5M5 12v8h14v-8"/></svg></span>`,
  dots: `<span class="pg-ic"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></span>`,
  hdots: `<span class="pg-ic"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></span>`,
  plus: `<span class="pg-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg></span>`,
};
const GUIDES: Record<Os, { title: string; sub: string; device: string; steps: string[] }> = {
  windows: {
    title: "ติดตั้งบน Windows", sub: "กำลังดาวน์โหลด SiamLegendsSetup.exe (ไฟล์เล็ก ~40 KB) · ตัวเกมอยู่บนเว็บ อัปเดตเองทุกครั้งที่เข้าเล่น", device: "คอมพิวเตอร์ Windows",
    steps: [
      `เปิดไฟล์ <b>SiamLegendsSetup.exe</b> ที่ดาวน์โหลด (มุมขวาบนของเบราว์เซอร์ หรือในโฟลเดอร์ Downloads)`,
      `ถ้าขึ้น <b>Windows protected your PC</b> ให้กด <b>More info</b> → <b>Run anyway</b> (ไฟล์ใหม่ที่ยังไม่มีคนโหลดมากจะขึ้นแบบนี้)`,
      `กด <b>ติดตั้ง</b> · ได้ไอคอน Siam Legends Online บนเดสก์ท็อปและเมนูเริ่ม`,
      `ถอนการติดตั้งได้ที่ Settings → Apps (ตัวละครและของยังอยู่ครบบนเซิร์ฟเวอร์)`,
    ],
  },
  android: {
    title: "ติดตั้งบน Android", sub: "ใช้ Google Chrome · ได้ไอคอนบนหน้าจอโฮม เปิดเต็มจอเหมือนแอป", device: "มือถือ Android",
    steps: [
      `เปิด <b>siamlegendsonline.com</b> ด้วย Chrome (ถ้าเปิดจาก Facebook/LINE ให้กด ${IC.dots} → เปิดใน Chrome ก่อน)`,
      `กดเมนู ${IC.dots} มุมขวาบน`,
      `เลือก <b>ติดตั้งแอป</b> หรือ <b>เพิ่มลงในหน้าจอหลัก</b>`,
      `กด <b>ติดตั้ง</b> · ไอคอนเกมจะอยู่บนหน้าจอโฮม`,
    ],
  },
  ios: {
    title: "ติดตั้งบน iPhone / iPad", sub: "ต้องใช้ Safari · ได้ไอคอนบนหน้าจอโฮม เปิดเต็มจอเหมือนแอป", device: "iPhone หรือ iPad",
    steps: [
      `เปิด <b>siamlegendsonline.com</b> ด้วย <b>Safari</b> (ถ้าเปิดจาก Facebook/LINE ให้กดเปิดใน Safari ก่อน)`,
      `กดปุ่มแชร์ ${IC.share} ด้านล่างจอ (iPad: มุมขวาบน)`,
      `เลื่อนลงแล้วเลือก <b>เพิ่มไปยังหน้าจอโฮม</b> ${IC.plus}`,
      `กด <b>เพิ่ม</b> มุมขวาบน · ไอคอนเกมจะอยู่บนหน้าจอโฮม`,
    ],
  },
};
