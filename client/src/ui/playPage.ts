// หน้าเข้าเล่น / หน้าบัญชี (แพ็ก play_pack ของผู้ใช้ 2026-11-01 · แบบ design-reference.html) แทนหน้าล็อบบี้เดิมใน #login
// ระบบล็อกอินใช้ของเดิมทั้งหมด (main.ts bindForms): ช่อง/ปุ่ม id เดิม email · password · login-form · btn-signin · btn-signup · btn-google · btn-guest · login-msg
// โหมดบัญชี (ล็อกอินอยู่): รูปโปรไฟล์ (/api/avatar) · ปุ่มเริ่มเกม · ผูก Google · ตั้งอีเมล/รหัสผ่าน (ระบบเดิมของเกมใช้อีเมล) · ออกจากระบบ
// หน้าโหลดเกม (หลังกดเริ่มเกม): main.ts ส่งความคืบหน้าจริง (เชื่อมต่อ → โหลดแผนที่ → โหลดตัวละคร → พร้อม)
import "./playPage.css";
import release from "../../../shared/data/release.json";

type Lang = "th" | "en";
const T: Record<Lang, Record<string, string>> = {
  th: {
    back: "❮ กลับหน้าแรก", tag: "ตำนานแห่งแผ่นดินทอง · MMORPG ธีมไทย", online: "คนออนไลน์", and: "ดาวน์โหลดแอป Android", win: "ดาวน์โหลดสำหรับ PC",
    acc: "บัญชีของคุณ", srv: "เซิร์ฟเวอร์", guest: "ผู้เล่น Guest", gl: "บัญชี Google", acct: "บัญชีผู้ใช้", start: "เริ่มเกม",
    linkh: "ผูกบัญชี Google (ข้อมูล Guest อยู่ครบ)", gbtn: "ดำเนินการต่อด้วย Google",
    note: "บัญชี Guest ผูกกับเบราว์เซอร์นี้เท่านั้น ถ้าล้างข้อมูลเบราว์เซอร์จะหาย ตั้งอีเมลและรหัสผ่าน หรือผูก Google ไว้ จะได้เล่นต่อได้ทุกเครื่อง",
    setpw: "ตั้งอีเมล / รหัสผ่าน", out: "ออกจากระบบ", f1: "ข้อกำหนดการใช้งาน", f2: "นโยบายเติมเงิน", f3: "ความเป็นส่วนตัว", f4: "กติกาเกม", ver: "เวอร์ชัน",
    avdel: "ลบรูป", avok: "เปลี่ยนรูปโปรไฟล์แล้ว", avdelok: "ลบรูปโปรไฟล์แล้ว", avbad: "ใช้ได้เฉพาะไฟล์ PNG, JPG, WEBP", avbig: "ไฟล์ใหญ่เกิน 5 MB",
    avfail: "อัปโหลดรูปไม่สำเร็จ", avenc: "เบราว์เซอร์นี้แปลงรูปไม่ได้ ลองใช้ Chrome", avtitle: "เปลี่ยนรูปโปรไฟล์",
    lh: "เข้าสู่ระบบ", email: "อีเมล", pass: "รหัสผ่าน", login: "เข้าสู่ระบบ", signup: "ยังไม่มีบัญชี? สมัครด้วยอีเมล", or: "หรือ", guestplay: "เล่นแบบ Guest",
    pass2: "ยืนยันรหัสผ่าน", save: "บันทึก", cancel: "ยกเลิก", setpwh: "ตั้งอีเมลและรหัสผ่าน",
    setpwp: "ตั้งไว้แล้วเข้าเล่นจากเครื่องไหนก็ได้ ข้อมูล Guest ย้ายมาครบ (ระบบจะส่งลิงก์ยืนยันไปที่อีเมล)",
    e1: "รูปแบบอีเมลไม่ถูกต้อง", e2: "รหัสผ่านอย่างน้อย 6 ตัว", e3: "รหัสผ่านไม่ตรงกัน", saving: "กำลังบันทึก...",
    saved: "บันทึกแล้ว กดลิงก์ยืนยันในอีเมล แล้วเข้าสู่ระบบด้วยอีเมลนี้จากเครื่องอื่นได้",
    outh: "ออกจากระบบ", outp: "ออกจากระบบตอนนี้ไหม", outg: "บัญชี Guest ยังไม่ได้ผูก Google หรือตั้งรหัสผ่าน ถ้าออกตอนนี้อาจเข้าบัญชีนี้ไม่ได้อีก",
    ld1: "กำลังเชื่อมต่อเซิร์ฟเวอร์...", ld2: "กำลังโหลดแผนที่...", ld3: "กำลังโหลดตัวละคร...", ld4: "พร้อมแล้ว เข้าสู่แผ่นดินทอง!", tiph: "ทิป",
  },
  en: {
    back: "❮ Back to home", tag: "Legends of the Golden Land · Thai fantasy MMORPG", online: "online", and: "Get the Android app", win: "Download for PC",
    acc: "Your Account", srv: "Server", guest: "Guest", gl: "Google account", acct: "Account", start: "Start Game",
    linkh: "Link Google (keeps your Guest data)", gbtn: "Continue with Google",
    note: "Guest accounts are tied to this browser. Set an email and password or link Google so you don't lose it.",
    setpw: "Set email / password", out: "Log Out", f1: "Terms of Service", f2: "Top-up Policy", f3: "Privacy Policy", f4: "Game Rules", ver: "Version",
    avdel: "Remove", avok: "Profile picture updated", avdelok: "Profile picture removed", avbad: "PNG, JPG or WEBP only", avbig: "File is larger than 5 MB",
    avfail: "Upload failed", avenc: "This browser cannot convert images. Try Chrome.", avtitle: "Change profile picture",
    lh: "Log In", email: "Email", pass: "Password", login: "Log In", signup: "No account? Sign up with email", or: "or", guestplay: "Play as Guest",
    pass2: "Confirm password", save: "Save", cancel: "Cancel", setpwh: "Set email and password",
    setpwp: "Log in from any device. Your Guest data is kept. A confirmation link will be sent to your email.",
    e1: "Invalid email address", e2: "Password at least 6 characters", e3: "Passwords do not match", saving: "Saving...",
    saved: "Saved. Open the confirmation link in your email, then log in with it on any device.",
    outh: "Log Out", outp: "Log out now?", outg: "This Guest account has no Google link or password. If you log out you may not get it back.",
    ld1: "Connecting to server...", ld2: "Loading map...", ld3: "Loading character...", ld4: "Ready. Welcome to the Golden Land!", tiph: "Tip",
  },
};
const TIPS: Record<Lang, string[]> = {
  th: ["ของที่มอนทิ้งหายเองใน 20 วินาที รีบเก็บ", "เปิดบอทกินยาในหน้าตั้งค่า เลือดต่ำเมื่อไรกินยาให้เอง", "ไม่ได้สู้ 5 วินาที เลือดจะค่อย ๆ ฟื้นเอง",
    "กด M เปิดแผนที่โลก ดูว่าตอนนี้อยู่ที่ไหน", "มอนหลายชนิดสู้กลับทันทีที่ถูกตี ดูเลือดก่อนไล่ตี", "ผูก Google หรือตั้งอีเมลไว้ ตัวละคร Guest จะไม่หายเมื่อเปลี่ยนเครื่อง"],
  en: ["Monster drops vanish after 20 seconds. Pick them up fast", "Turn on the potion bot in Settings to drink potions when HP is low", "Stay out of combat for 5 seconds and HP regenerates",
    "Press M to open the world map", "Many monsters fight back when hit. Check your HP first", "Link Google or set an email so your Guest character is safe on any device"],
};
/** ชื่อเซิร์ฟเวอร์ที่แสดงบนหัวกล่องบัญชี (เกมมีโลกเดียว แบ่งช่องในเกม) */
export const PLAY_SERVER_NAME = "สยาม 1";
const AVATAR_SIZE = 256, AVATAR_SRC_MAX = 5 * 1024 * 1024;

const SVG_GUEST = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="20" cy="16" r="8" fill="none" stroke="#3b1f14" stroke-width="3.5"/><path d="M5 42c1-9 7-14 15-14s14 5 15 14z" fill="none" stroke="#3b1f14" stroke-width="3.5" stroke-linejoin="round"/><text x="34" y="22" font-size="20" font-weight="800" fill="#c9382c" font-family="Sarabun,sans-serif">?</text></svg>`;
const SVG_USER = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="16" r="8" fill="none" stroke="#3b1f14" stroke-width="3.5"/><path d="M9 42c1-9 7-14 15-14s14 5 15 14z" fill="none" stroke="#3b1f14" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
const SVG_CAM = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff3c8" d="M9.2 4.5h5.6l1.4 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2.8z"/><circle cx="12" cy="13" r="3.6" fill="#8f1a10"/><circle cx="12" cy="13" r="2" fill="#fff3c8"/></svg>`;
const SVG_PLAY = `<span class="pl-pi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="#ffe9b0"/></svg></span>`;
const SVG_G = `<span class="pl-gi"><svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.7 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.2-8.5 2.2-6.2 0-11.5-4.2-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg></span>`;

export interface PlayUser { id: string; anonymous: boolean; email?: string | null; name?: string | null; google: boolean }
export interface PlayHooks {
  start(): void;
  linkGoogle(): void;
  /** ตั้งอีเมล+รหัสผ่านให้ Guest (ระบบเดิม updateUser) · คืนข้อความผิดพลาดภาษาไทย หรือ null = สำเร็จ */
  setPassword(email: string, password: string): Promise<string | null>;
  logout(): Promise<void>;
  token(): Promise<string | null>;
  toast(text: string): void;
}
export interface PlayLoader { open(step?: 1 | 2): void; progress(p: number): void; done(): void; close(): void; readonly active: boolean }
export interface PlayPage { showLogin(): void; showAccount(user: PlayUser, hooks: PlayHooks): void; setDisabled(on: boolean): void; loader: PlayLoader }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** เปิดจากแอป (Android TWA / ตัวติดตั้ง PC / หน้าจอโฮม): ไม่มีหน้าแรกให้กลับ */
const inApp = () => { try { return /^android-app:/.test(document.referrer) || matchMedia("(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)").matches || window.locationbar?.visible === false; } catch { return false; } };

export function mountPlayPage(host: HTMLElement): PlayPage {
  let L: Lang = "th";
  try { if (localStorage.getItem("pl-lang") === "en") L = "en"; } catch { /* ข้าม */ }
  const t = (k: string) => T[L][k] ?? T.th[k] ?? k;
  host.classList.add("pl-host");
  host.innerHTML = `<div class="pl-root"><div class="pl-scene">
  <div class="pl-dust"></div>
  <a class="pl-back" href="/" data-t="back"${inApp() ? " hidden" : ""}></a>
  <div class="pl-lang" role="group" aria-label="ภาษา / Language"><button type="button" data-l="th">ไทย</button><button type="button" data-l="en">EN</button></div>
  <div class="pl-left">
   <img class="pl-logo" src="/ui/logo.webp" alt="Siam Legends Online">
   <p class="pl-tag" data-t="tag"></p>
   <span class="pl-online" hidden><i></i><span><b id="pl-on">-</b> <span data-t="online"></span></span></span>
   <div class="pl-dls">
    <a class="pl-dl and" href="/download/SiamLegends.apk" download><img src="/ui/landing/icon_android_dark.png" alt=""><span><b data-t="and"></b><small>APK · v1.0.0 · 1.0 MB</small></span></a>
    <a class="pl-dl win" href="/download/SiamLegendsSetup.exe" download><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path fill="#fff" d="M3 5.5l7-1v7H3zm8-1.2L21 3v8.5H11zM3 12.5h7v7l-7-1zm8 0h10V21l-10-1.4z"/></svg><span><b data-t="win"></b><small>Windows · .exe · 231 KB</small></span></a>
   </div>
  </div>
  <section class="pl-panel" aria-labelledby="pl-pt">
   <div class="pl-ph"><h1 id="pl-pt" data-t="acc"></h1><span class="pl-srv"><span data-t="srv"></span>: ${esc(PLAY_SERVER_NAME)}</span></div>
   <div class="pl-pb">
    <div class="pl-acct" id="pl-acct" hidden>
     <div class="pl-who">
      <div class="pl-avw"><button type="button" class="pl-ava" id="pl-ava" data-ta="avtitle"><span class="pl-def" id="pl-def"></span><img id="pl-avimg" alt="" hidden><span class="pl-cam">${SVG_CAM}</span></button>
       <input type="file" id="pl-avf" accept="image/png,image/jpeg,image/webp" hidden><button type="button" class="pl-avdel" id="pl-avdel" data-t="avdel" hidden></button></div>
      <div><h2 id="pl-nm"></h2><span class="pl-badge" id="pl-bd"></span><div class="pl-uid" id="pl-uid"></div></div>
     </div>
     <button type="button" class="pl-start" id="pl-go">${SVG_PLAY}<b data-t="start"></b></button>
     <div class="pl-box" id="pl-link">
      <h3 data-t="linkh"></h3>
      <button type="button" class="pl-gbtn" id="pl-gl">${SVG_G}<span data-t="gbtn"></span></button>
      <p class="pl-note" data-t="note"></p>
     </div>
     <div class="pl-row2" id="pl-row"><button type="button" class="pl-sbtn acc" id="pl-setpw" data-t="setpw"></button><button type="button" class="pl-sbtn out" id="pl-out" data-t="out"></button></div>
    </div>
    <div class="pl-login" id="pl-login">
     <h2 class="pl-lh" data-t="lh"></h2>
     <form id="login-form" class="pl-lf" novalidate>
      <label><span data-t="email"></span><input id="email" type="email" autocomplete="email" inputmode="email" required></label>
      <label><span data-t="pass"></span><input id="password" type="password" autocomplete="current-password" minlength="6" required></label>
      <button class="pl-sbtn acc" type="submit" id="btn-signin" data-t="login"></button>
      <button class="pl-signup" type="button" id="btn-signup" data-t="signup"></button>
     </form>
     <div class="pl-or"><span data-t="or"></span></div>
     <button class="pl-gbtn" id="btn-google" type="button">${SVG_G}<span data-t="gbtn"></span></button>
     <button class="pl-start sm" id="btn-guest" type="button">${SVG_PLAY}<b data-t="guestplay"></b></button>
    </div>
    <p class="pl-msg" id="login-msg" role="status"></p>
    <nav class="pl-foot"><a href="/terms.html" target="_blank" rel="noopener" data-t="f1"></a><a href="/refund.html" target="_blank" rel="noopener" data-t="f2"></a><a href="/privacy.html" target="_blank" rel="noopener" data-t="f3"></a><a href="/wiki/start.html" target="_blank" rel="noopener" data-t="f4"></a></nav>
    <div class="pl-ver"><span data-t="ver"></span> ${esc(String((release as { id?: string }).id ?? ""))}</div>
   </div>
  </section>
 </div></div>`;
  const root = host.querySelector<HTMLElement>(".pl-root")!;
  const $ = <E extends HTMLElement = HTMLElement>(id: string) => host.querySelector<E>(`#${id}`)!;

  // หน้าต่างในหน้า + หน้าโหลด (อยู่ใน body: หน้าโหลดต้องอยู่ต่อหลังซ่อน #login)
  const md = document.createElement("div"); md.className = "pl-md"; md.hidden = true;
  md.innerHTML = `<div class="pl-mbox" role="dialog" aria-modal="true" aria-labelledby="pl-mt"><div class="pl-mh"><h3 id="pl-mt"></h3><button type="button" class="pl-mx" aria-label="ปิด">✕</button></div><div class="pl-mb"></div></div>`;
  const ld = document.createElement("div"); ld.className = "pl-ld"; ld.hidden = true;
  ld.innerHTML = `<img class="pl-llogo" src="/ui/logo.webp" alt=""><div class="pl-lbot"><p class="pl-lt"></p><div class="pl-lbar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i><span>0%</span></div><p class="pl-tip"><b></b> <span></span></p></div>`;
  document.body.append(md, ld);
  const mb = md.querySelector<HTMLElement>(".pl-mb")!, mt = md.querySelector<HTMLElement>("#pl-mt")!;
  const closeM = () => { md.hidden = true; };
  md.querySelector<HTMLButtonElement>(".pl-mx")!.onclick = closeM;
  md.addEventListener("pointerdown", (e) => { if (e.target === md) closeM(); });
  md.addEventListener("keydown", (e) => e.stopPropagation());   // คีย์ลัดเกมไม่ทำงานตอนพิมพ์
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !md.hidden) closeM(); });
  const openM = (title: string, html: string) => { mt.textContent = title; mb.innerHTML = html; md.hidden = false; mb.querySelector<HTMLElement>("input, button")?.focus(); };

  let user: PlayUser | null = null;
  let hooks: PlayHooks | null = null;
  let ldStep = "ld1", tipI = Math.floor(Math.random() * TIPS.th.length);
  const apply = () => {
    host.querySelectorAll<HTMLElement>("[data-t]").forEach((e) => { e.textContent = t(e.dataset.t!); });
    host.querySelectorAll<HTMLElement>("[data-ta]").forEach((e) => { e.title = t(e.dataset.ta!); e.setAttribute("aria-label", t(e.dataset.ta!)); });
    host.querySelectorAll<HTMLButtonElement>(".pl-lang button").forEach((b) => b.classList.toggle("on", b.dataset.l === L));
    if (user) renderUser();
    ld.querySelector(".pl-lt")!.textContent = t(ldStep);
    ld.querySelector(".pl-tip b")!.textContent = t("tiph");
    ld.querySelector(".pl-tip span")!.textContent = TIPS[L][tipI];
  };
  host.querySelectorAll<HTMLButtonElement>(".pl-lang button").forEach((b) => b.onclick = () => {
    L = b.dataset.l as Lang;
    try { localStorage.setItem("pl-lang", L); } catch { /* ข้าม */ }
    apply();
  });

  // แอนิเมชันเปิดหน้า: รอโลโก้+พื้นหลังโหลดเสร็จก่อน (ไม่เกิน 2 วิ) · ฝุ่นทองลอย
  const ready = () => requestAnimationFrame(() => root.classList.add("ready"));
  const logo = host.querySelector<HTMLImageElement>(".pl-logo")!;
  const bg = new Image(); bg.src = "/ui/play/play_bg.jpg";
  void Promise.all([logo.decode?.().catch(() => undefined), bg.decode?.().catch(() => undefined)]).then(ready);
  setTimeout(ready, 2000);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const dust = host.querySelector<HTMLElement>(".pl-dust")!;
    for (let i = 0; i < 22; i++) {
      const e = document.createElement("i"), s = 2 + Math.random() * 4;
      e.style.cssText = `left:${Math.random() * 100}%;width:${s}px;height:${s}px;animation-duration:${9 + Math.random() * 10}s;animation-delay:${-Math.random() * 15}s`;
      dust.appendChild(e);
    }
  }

  // จำนวนคนออนไลน์จริง (/api/online แคช 15 วิ) · ขอใหม่ทุก 30 วิเฉพาะตอนหน้านี้แสดงอยู่
  const onEl = $("pl-on");
  const pollOnline = () => {
    if (host.hidden || document.hidden) return;
    fetch("/api/online").then((r) => r.ok ? r.json() : null).then((d: { online?: number } | null) => { if (typeof d?.online === "number") { onEl.textContent = d.online.toLocaleString("th-TH"); onEl.closest<HTMLElement>(".pl-online")!.hidden = false; } }).catch(() => undefined);
  };
  setInterval(pollOnline, 30_000);
  document.addEventListener("visibilitychange", pollOnline);

  // ---------- โหมดบัญชี ----------
  const avBtn = $<HTMLButtonElement>("pl-ava"), avImg = $<HTMLImageElement>("pl-avimg"), avDel = $<HTMLButtonElement>("pl-avdel"), avDef = $("pl-def"), avFile = $<HTMLInputElement>("pl-avf");
  const setAv = (src: string | null) => {
    if (src) { avImg.src = src; avImg.hidden = false; avDef.hidden = true; avDel.hidden = false; }
    else { avImg.hidden = true; avImg.removeAttribute("src"); avDef.hidden = false; avDel.hidden = true; }
  };
  const loadAvatar = () => {
    if (!user) return;
    const id = user.id;
    const im = new Image();
    im.onload = () => { if (user?.id === id) setAv(im.src); };
    im.onerror = () => { if (user?.id === id) setAv(null); };
    im.src = `/api/avatar/${encodeURIComponent(id)}?t=${Date.now()}`;
  };
  function renderUser() {
    if (!user) return;
    const u = user;
    $("pl-nm").textContent = u.anonymous ? `Guest-${u.id.replace(/-/g, "").slice(0, 6).toUpperCase()}` : (u.name || u.email || "Player");
    const bd = $("pl-bd");
    bd.className = `pl-badge ${u.anonymous ? "guest" : "g"}`;
    bd.textContent = t(u.anonymous ? "guest" : u.google ? "gl" : "acct");
    $("pl-uid").textContent = `UID: ${u.id}`;
    avDef.innerHTML = u.anonymous ? SVG_GUEST : SVG_USER;
    $("pl-link").hidden = !u.anonymous;
    $("pl-setpw").hidden = !u.anonymous;
    $("pl-row").classList.toggle("one", !u.anonymous);
  }
  const toast = (s: string) => hooks?.toast(s);
  /** ตัดสี่เหลี่ยมจัตุรัสกลางภาพ ย่อ 256×256 เข้ารหัส WebP (canvas = ไม่มี EXIF) แล้วส่ง server ตรวจซ้ำ */
  const upload = async (f: File | undefined) => {
    if (!f || !hooks || avBtn.classList.contains("busy")) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { toast(t("avbad")); return; }
    if (f.size > AVATAR_SRC_MAX) { toast(t("avbig")); return; }
    avBtn.classList.add("busy");
    try {
      const url = URL.createObjectURL(f);
      const im = new Image();
      try { im.src = url; await im.decode(); } finally { URL.revokeObjectURL(url); }
      const c = document.createElement("canvas"); c.width = c.height = AVATAR_SIZE;
      const k = Math.min(im.naturalWidth, im.naturalHeight), x = c.getContext("2d")!;
      x.fillStyle = "#f8eed6"; x.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
      x.drawImage(im, (im.naturalWidth - k) / 2, (im.naturalHeight - k) / 2, k, k, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.86));
      if (!blob || blob.type !== "image/webp") { toast(t("avenc")); return; }
      const tok = await hooks.token();
      const r = await fetch("/api/avatar", { method: "POST", headers: { Authorization: `Bearer ${tok ?? ""}`, "Content-Type": "image/webp" }, body: blob });
      const body = await r.json().catch(() => ({})) as { error?: string };
      if (!r.ok) { toast(body.error ?? t("avfail")); return; }
      setAv(c.toDataURL("image/webp", 0.86));
      toast(t("avok"));
    } catch { toast(t("avfail")); } finally { avBtn.classList.remove("busy"); }
  };
  avBtn.onclick = () => avFile.click();
  avFile.onchange = () => { void upload(avFile.files?.[0]); avFile.value = ""; };
  avDel.onclick = async () => {
    if (!hooks) return;
    const tok = await hooks.token();
    const r = await fetch("/api/avatar", { method: "DELETE", headers: { Authorization: `Bearer ${tok ?? ""}` } }).catch(() => null);
    const body = await r?.json().catch(() => ({})) as { error?: string } | undefined;
    if (!r?.ok) { toast(body?.error ?? t("avfail")); return; }
    setAv(null); toast(t("avdelok"));
  };
  for (const ev of ["dragenter", "dragover"]) avBtn.addEventListener(ev, (e) => { e.preventDefault(); avBtn.classList.add("drag"); });
  for (const ev of ["dragleave", "drop"]) avBtn.addEventListener(ev, (e) => { e.preventDefault(); avBtn.classList.remove("drag"); });
  avBtn.addEventListener("drop", (e) => { void upload((e as DragEvent).dataTransfer?.files[0]); });

  $<HTMLButtonElement>("pl-go").onclick = () => hooks?.start();
  $<HTMLButtonElement>("pl-gl").onclick = () => hooks?.linkGoogle();
  $<HTMLButtonElement>("pl-setpw").onclick = () => {
    openM(t("setpwh"), `<p>${esc(t("setpwp"))}</p><label>${esc(t("email"))}<input id="pl-su" type="email" inputmode="email" autocomplete="email"></label><label>${esc(t("pass"))}<input id="pl-sp" type="password" autocomplete="new-password"></label><label>${esc(t("pass2"))}<input id="pl-sp2" type="password" autocomplete="new-password"></label><p class="pl-err" id="pl-se" hidden></p><div class="pl-row2"><button class="pl-sbtn out" id="pl-sc" type="button">${esc(t("cancel"))}</button><button class="pl-sbtn acc" id="pl-ss" type="button">${esc(t("save"))}</button></div>`);
    const q = <E extends HTMLElement>(id: string) => mb.querySelector<E>(`#${id}`)!;
    const se = q("pl-se"), ss = q<HTMLButtonElement>("pl-ss");
    const msg = (m: string, ok = false) => { se.textContent = m; se.className = ok ? "pl-ok" : "pl-err"; se.hidden = false; };
    q<HTMLButtonElement>("pl-sc").onclick = closeM;
    mb.addEventListener("keydown", (e) => { if (e.key === "Enter") ss.click(); });
    ss.onclick = async () => {
      const em = q<HTMLInputElement>("pl-su").value.trim(), p = q<HTMLInputElement>("pl-sp").value, p2 = q<HTMLInputElement>("pl-sp2").value;
      if (!/^\S+@\S+\.\S+$/.test(em)) return msg(t("e1"));
      if (p.length < 6) return msg(t("e2"));
      if (p !== p2) return msg(t("e3"));
      ss.disabled = true; msg(t("saving"), true);
      try {
        const err = await hooks!.setPassword(em, p);
        if (err) msg(err); else { msg(t("saved"), true); q<HTMLInputElement>("pl-sp").value = ""; q<HTMLInputElement>("pl-sp2").value = ""; }
      } finally { ss.disabled = false; }
    };
  };
  $<HTMLButtonElement>("pl-out").onclick = () => {
    const risky = !!user?.anonymous;
    openM(t("outh"), `<p>${esc(t("outp"))}</p>${risky ? `<p class="pl-err">${esc(t("outg"))}</p>` : ""}<div class="pl-row2"><button class="pl-sbtn acc" id="pl-oc" type="button">${esc(t("cancel"))}</button><button class="pl-sbtn out" id="pl-oo" type="button">${esc(t("outh"))}</button></div>`);
    mb.querySelector<HTMLButtonElement>("#pl-oc")!.onclick = closeM;
    mb.querySelector<HTMLButtonElement>("#pl-oo")!.onclick = async () => { closeM(); await hooks?.logout(); };
  };

  // ---------- หน้าโหลดเกม ----------
  const lbar = ld.querySelector<HTMLElement>(".pl-lbar")!, lfill = lbar.querySelector("i")!, lpct = lbar.querySelector("span")!, tipEl = ld.querySelector<HTMLElement>(".pl-tip span")!;
  let tipTimer = 0, outTimer = 0, shown = 0;
  const setStep = (k: string) => { ldStep = k; ld.querySelector(".pl-lt")!.textContent = t(k); };
  const setPct = (p: number) => {
    const v = Math.max(shown, Math.round(Math.max(0, Math.min(1, p)) * 100));   // หลอดไม่ถอยหลัง
    shown = v; lfill.style.width = `${v}%`; lpct.textContent = `${v}%`; lbar.setAttribute("aria-valuenow", String(v));
  };
  const nextTip = () => {
    tipEl.style.opacity = "0";
    setTimeout(() => { tipI = (tipI + 1) % TIPS[L].length; tipEl.textContent = TIPS[L][tipI]; tipEl.style.opacity = "1"; }, 300);
    tipTimer = window.setTimeout(nextTip, 2000 + Math.random() * 1000);
  };
  const loader: PlayLoader = {
    get active() { return !ld.hidden && !ld.classList.contains("out"); },
    open(step = 1) {
      clearTimeout(outTimer); ld.classList.remove("out");
      if (ld.hidden) { shown = 0; setPct(0); tipEl.textContent = TIPS[L][tipI]; clearTimeout(tipTimer); tipTimer = window.setTimeout(nextTip, 2500); }
      ld.hidden = false;
      setStep(step === 1 ? "ld1" : "ld2");
      setPct(step === 1 ? 0.04 : 0.12);
    },
    progress(p) {   // ความคืบหน้าโหลดแผนที่จริง (0–1) → หลอด 12–96%
      if (ld.hidden) return;
      setStep(p < 0.75 ? "ld2" : "ld3");
      setPct(0.12 + 0.84 * p);
    },
    done() {
      if (ld.hidden) return;
      setStep("ld4"); setPct(1);
      clearTimeout(outTimer);
      outTimer = window.setTimeout(() => { ld.classList.add("out"); outTimer = window.setTimeout(() => loader.close(), 500); }, 700);
    },
    close() { clearTimeout(outTimer); clearTimeout(tipTimer); ld.hidden = true; ld.classList.remove("out"); },
  };

  apply();
  return {
    showLogin() { user = null; hooks = null; $("pl-acct").hidden = true; $("pl-login").hidden = false; setAv(null); setTimeout(pollOnline); },
    showAccount(u, h) {
      const changed = user?.id !== u.id;
      user = u; hooks = h;
      $("pl-login").hidden = true; $("pl-acct").hidden = false;
      renderUser();
      if (changed) loadAvatar();
      setTimeout(pollOnline);   // main.ts แสดงหน้า (#login) ต่อจากนี้
    },
    setDisabled(on) {
      host.querySelectorAll<HTMLButtonElement | HTMLInputElement>(".pl-pb button, .pl-pb input").forEach((b) => { b.disabled = on; });
    },
    loader,
  };
}
