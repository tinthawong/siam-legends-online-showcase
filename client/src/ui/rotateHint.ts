// popup "หมุนเครื่องเป็นแนวนอน" + ป้าย "แตะเพื่อเต็มจอ" (เฉพาะมือถือ · ปิดด้วย ?rotatehint=0) — โหลดด้วย dynamic import จาก main.ts เท่านั้น
// ใช้ตัวตรวจมือถือเดิม (detectDevice) · ไม่แตะ server/โปรโตคอล · ตรรกะตัดสินอยู่ rotateHintModel.ts
import "./rotateHint.css";
import { detectDevice } from "./devicePrefs";
import { isIOS } from "./pwaFlag";
import { TXT, fullscreenSupported, fullscreenTip, hintView, showFullscreenButton, type FsApi, type HintEnv } from "./rotateHintModel";

const KEY_PORTRAIT = "rh-portrait-dismissed", KEY_LAND = "rh-landscape-done";
type Doc = Document & { webkitFullscreenElement?: Element | null };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

const mem = new Set<string>();
const store = {
  get(k: string): boolean { try { return sessionStorage.getItem(k) === "1" || mem.has(k); } catch { return mem.has(k); } },
  set(k: string): void { mem.add(k); try { sessionStorage.setItem(k, "1"); } catch { /* โหมดส่วนตัว: ใช้ในหน่วยความจำ */ } },
};

const SVG_PHONE = `<svg class="rh-ico" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><g class="rh-phone" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="20" y="8" width="24" height="48" rx="4"/><path d="M29 49h6"/></g><path d="M50 14c5 4 7 9 6 15M56 29l-1-6M56 29l-6-2" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/></svg>`;

export interface RotateHintHandle { refresh(): void; destroy(): void }

export function startRotateHint(): RotateHintHandle | null {
  if (detectDevice() !== "mobile") return null;
  const doc = document as Doc;
  const isFull = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
  const standalone = () => matchMedia("(display-mode: fullscreen)").matches || matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  const env = (): HintEnv => ({ mobile: true, portrait: matchMedia("(orientation: portrait)").matches, standalone: standalone(), fullscreen: isFull(), portraitDismissed: store.get(KEY_PORTRAIT), landscapeDone: store.get(KEY_LAND) });
  const ios = isIOS(navigator.userAgent, navigator.maxTouchPoints);

  const pop = document.createElement("div");
  pop.id = "rh-pop"; pop.hidden = true; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-modal", "true"); pop.setAttribute("aria-label", TXT.rotate);
  pop.innerHTML = `<div class="rh-card">${SVG_PHONE}<p class="rh-msg">${TXT.rotate}</p><p class="rh-tip" hidden role="status"></p><button type="button" class="rh-btn rh-primary" id="rh-fs">${TXT.fsBtn}</button><button type="button" class="rh-btn rh-ghost" id="rh-stay">${TXT.stay}</button></div>`;
  const badge = document.createElement("div");
  badge.id = "rh-badge"; badge.hidden = true;
  badge.innerHTML = `<button type="button" class="rh-go" id="rh-go">${TXT.badge}</button><button type="button" class="rh-x" id="rh-x" aria-label="${TXT.close}">×</button>`;
  document.body.append(pop, badge);
  const tip = pop.querySelector<HTMLElement>(".rh-tip")!, fsBtn = pop.querySelector<HTMLButtonElement>("#rh-fs")!, stayBtn = pop.querySelector<HTMLButtonElement>("#rh-stay")!;
  const go = badge.querySelector<HTMLButtonElement>("#rh-go")!, x = badge.querySelector<HTMLButtonElement>("#rh-x")!;
  let tipShown = false;

  const render = () => {
    const e = env(), v = hintView(e);
    pop.hidden = v !== "portrait";
    badge.hidden = v !== "landscape";
    fsBtn.hidden = !showFullscreenButton(e);
    if (v !== "portrait") tip.hidden = true;
    if (v !== "landscape" && tipShown) { tipShown = false; go.textContent = TXT.badge; }
  };

  /** ต้องเรียกจาก user gesture · สำเร็จ → ลองล็อกแนวนอน (ล้มได้ไม่แจ้ง) · ไม่รองรับ/ถูกปฏิเสธ → คำแนะนำแทน (ห้ามกดแล้วเงียบ) */
  const enterFullscreen = (): void => {
    const showTip = () => {
      const t = fullscreenTip(ios);
      tipShown = true; tip.textContent = t; tip.hidden = false; go.textContent = t;
    };
    if (!fullscreenSupported(doc as unknown as FsApi)) { showTip(); return; }
    const el = document.documentElement as FsEl;
    let p: Promise<void> | void;
    try { p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: "hide" }) : el.webkitRequestFullscreen?.(); } catch { showTip(); return; }
    Promise.resolve(p).then(() => {
      /* ไม่ล็อกจอแนวนอนแล้ว (ผู้ใช้แจ้ง 2026-10-22: เข้าเต็มจอแล้วหมุนกลับแนวตั้งไม่ได้ ค้างแนวนอน) · ผู้เล่นหมุนเครื่องเอง */
    }, showTip);
  };

  fsBtn.addEventListener("click", enterFullscreen);
  go.addEventListener("click", () => { if (!tipShown) enterFullscreen(); });
  stayBtn.addEventListener("click", () => { store.set(KEY_PORTRAIT); render(); });
  x.addEventListener("click", () => { store.set(KEY_LAND); render(); });
  const onFull = () => { if (isFull()) store.set(KEY_LAND); render(); };

  const portraitMq = matchMedia("(orientation: portrait)");
  portraitMq.addEventListener?.("change", render);
  addEventListener("resize", render); addEventListener("orientationchange", render);
  doc.addEventListener("fullscreenchange", onFull); doc.addEventListener("webkitfullscreenchange", onFull);
  render();
  return {
    refresh: render,
    destroy() {
      portraitMq.removeEventListener?.("change", render);
      removeEventListener("resize", render); removeEventListener("orientationchange", render);
      doc.removeEventListener("fullscreenchange", onFull); doc.removeEventListener("webkitfullscreenchange", onFull);
      pop.remove(); badge.remove();
    },
  };
}
