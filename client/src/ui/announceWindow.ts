// หน้าต่าง "ประกาศข่าวสาร" (แพ็กดีไซน์ announce_ui · ผู้ใช้สั่ง 2026-11-03 แทนหน้าประกาศเดิมใน letterWindows.ts)
// เด้งทุกครั้งที่เข้าเกม (เว้นติ๊ก "ไม่แสดงอีกวันนี้" · หมดตอนเที่ยงคืนเวลาไทย) · เปิดเองได้จากปุ่ม "ประกาศ" ในเมนู (เหตุการณ์ open-notice)
// ข้อมูล: shared/data/announcements.json → /announce/news.json (โหลดตอนเปิดเกม · ทีมงานแก้ได้ไม่ต้องอัปเดตตัวเกม) · ตรรกะ ui/announceModel.ts
// อ่านแล้ว / ไม่แสดงอีกวันนี้ เก็บใน localStorage แยกตามบัญชี · คลาสขึ้นต้น an- (กันชน CSS ของเกม) · ภาพ client/public/ui/announce/
// ความสูงจากจอเกมจริง (ui/fitWindow.ts) ไม่ใช้ 100vh/100dvh
import BUNDLED from "../../../shared/data/announcements.json";
import { FANPAGE_URL } from "../../../shared/constants";
import { ANN_TABS, FB_EVENT, bannerUrl, bodyHtml, catOf, esc, firstPick, goOk, inTab, parseNotices, shouldAutoPop, tabCounts, tagText, thaiDay, unreadIds, visibleNotices, type Notice } from "./announceModel";
import { annFeatureOn } from "./announceFeatures";
import { fitWindow, gameAreaH } from "./fitWindow";

const U = "/ui/announce/";
const NEWS_URL = "/announce/news.json";
const CSS = `
.an-ov{position:fixed;left:0;top:0;width:100%;z-index:1900;display:grid;place-items:center;background:#000a;font:15px/1.5 Sarabun,var(--font-ui,Sarabun),"Noto Sans Thai",sans-serif;color:#3b1f14;overflow:hidden}
.an-ov[hidden]{display:none}
.an-ov *{box-sizing:border-box}
.an-win{position:relative;width:980px;flex:none;padding-top:34px;display:flex;flex-direction:column;min-width:0;transform-origin:50% 50%}
.an-frame{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;min-width:0;border-style:solid;border-color:transparent;border-width:40px 34px 34px;border-image:url(${U}ui_dlg.webp) 265 205 230 205 fill / 40px 34px 34px stretch;padding:34px 8px 2px;filter:drop-shadow(0 12px 28px #000b)}
.an-rib{position:absolute;z-index:3;left:50%;top:0;translate:-50% 0;width:min(430px,62%);aspect-ratio:1333/331;background:url(${U}ui_ribbon.webp) center/100% 100% no-repeat;display:grid;place-items:center;pointer-events:none;filter:drop-shadow(0 4px 6px #0008)}
.an-rib span{margin-top:-3%;font-weight:800;font-size:clamp(18px,2.6vw,28px);line-height:1;color:#ffe7a6;text-shadow:0 2px 0 #5a0b07,0 0 6px #5a0b07,0 0 2px #3a0604;white-space:nowrap}
.an-x{position:absolute;z-index:4;right:-12px;top:22px;width:48px;height:48px;border:0;padding:0;background:url(${U}btn_close.webp) center/contain no-repeat;cursor:pointer;filter:drop-shadow(0 3px 4px #0009);transition:transform .12s,filter .12s}
.an-x:hover{transform:scale(1.08);filter:drop-shadow(0 3px 4px #0009) brightness(1.18)}
.an-mid{display:grid;grid-template-columns:330px minmax(0,1fr);gap:16px;height:var(--an-mid,480px);min-height:0;min-width:0}
.an-left{display:flex;flex-direction:column;gap:8px;min-height:0;min-width:0}
.an-tabs{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px;padding:8px 6px 0;flex:none}
.an-tab{position:relative;aspect-ratio:520/122;border:0;padding:0;background:url(${U}tab_off.webp) 0 0/100% 100% no-repeat;font:inherit;font-weight:700;font-size:15px;color:#6b3a14;cursor:pointer;display:grid;place-items:center;line-height:1}
.an-tab.on{background-image:url(${U}tab_on.webp);color:#ffe7a6;text-shadow:0 1px 0 #4a0805,0 0 3px #4a0805}
.an-tab i{position:absolute;right:2px;top:-9px;min-width:20px;height:20px;padding:0 5px;border-radius:99px;background:#d8302a;border:1.5px solid #fff3d0;color:#fff;font:700 11.5px/17px Sarabun,sans-serif;font-style:normal;text-shadow:none;box-shadow:0 1px 2px #0006}
.an-list{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:10px 6px 4px 4px;scrollbar-width:thin;scrollbar-color:#c8932f #f1e2bc}
.an-it{position:relative;display:grid;grid-template-columns:62px minmax(0,1fr);gap:10px;align-items:center;width:100%;text-align:left;border:1.5px solid #e2c98f;border-radius:10px;background:#fffaf0d9;padding:8px 10px 8px 8px;margin:0 0 12px;font:inherit;color:#3b1f14;cursor:pointer}
.an-it:hover{border-color:#d8ab52}
.an-it.on{background:linear-gradient(#fff4d2,#f9e3a9);border-color:#c8932f;box-shadow:inset 4px 0 0 #a3231f,0 2px 6px #7a4a1033}
.an-th{width:62px;height:44px;border-radius:6px;border:1.5px solid #c8932f;object-fit:cover;object-position:50% 40%;background:#e9d3a0}
.an-tt{min-width:0}
.an-tt b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-weight:700;font-size:14.5px;line-height:1.35;color:#3b1f14;margin-bottom:4px}
.an-meta{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#7a5a40;white-space:nowrap}
.an-tag{display:inline-grid;place-items:center;height:26px;aspect-ratio:655/273;flex:none;background:url(${U}tag_ev.webp) 0 0/100% 100% no-repeat;color:#fff;font-weight:700;font-size:11.5px;line-height:1;text-shadow:0 1px 1px #000c,0 0 2px #0008;padding-bottom:1px}
.an-tag.up{background-image:url(${U}tag_up.webp)}.an-tag.nt{background-image:url(${U}tag_nt.webp)}
.an-new{position:absolute;right:8px;top:-10px;padding:1px 8px;border-radius:6px;border:1.5px solid #f2c75c;background:linear-gradient(#ec4a3c,#a3231f);color:#fff;font-weight:800;font-size:11px;line-height:1.3;letter-spacing:.5px;box-shadow:0 2px 3px #0005;animation:an-bob 1.6s ease-in-out infinite}
@keyframes an-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
.an-empty{padding:30px 8px;text-align:center;color:#7a5a40;font-weight:600}
.an-right{display:flex;flex-direction:column;min-height:0;min-width:0;border:1.5px solid #e2c98f;border-radius:10px;background:#fffaf0b3;padding:8px 10px 10px}
.an-det{flex:1;min-height:0;display:flex;flex-direction:column;min-width:0;container-type:inline-size}
.an-ban{position:relative;flex:none;aspect-ratio:8/3;width:auto;max-width:100%;align-self:center;height:min(230px,calc(var(--an-mid,480px) * .4));height:min(230px,calc(var(--an-mid,480px) * .4),calc(100cqw * 3 / 8));border:2px solid #8a2a12;border-radius:8px;overflow:hidden;background:#3b1f14;box-shadow:0 2px 6px #0004}
.an-ban img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 40%}
.an-ban .an-tag{position:absolute;left:10px;top:8px;height:36px;font-size:15px}
.an-hd{flex:none;display:flex;align-items:baseline;gap:10px;padding:10px 4px 0}
.an-hd h2{margin:0;flex:1;min-width:0;font-weight:800;font-size:21px;line-height:1.3;color:#6e1009}
.an-hd.nb{flex-direction:column;align-items:stretch;gap:4px;padding-top:4px}.an-hd.nb h2{font-size:22px}
.an-date{flex:none;color:#7a5a40;font-size:13px;font-weight:600}
.an-div{flex:none;height:18px;margin:2px 0 4px;background:url(${U}ui_divider.webp) center/auto 100% no-repeat}
.an-body{flex:1;min-height:40px;overflow-y:auto;padding:0 6px 6px 4px;font-size:15px;line-height:1.65;scrollbar-width:thin;scrollbar-color:#c8932f #f1e2bc;overflow-wrap:anywhere}
.an-body p{margin:0 0 8px}.an-body b{color:#6e1009}
.an-body h3{margin:12px 0 4px;font-weight:800;font-size:16px;color:#a3231f}
.an-body ul{margin:0 0 8px;padding-left:22px}.an-body li{margin:2px 0}.an-body li::marker{color:#a3231f}
.an-tb{border-collapse:collapse;margin:4px 0 10px;width:100%;font-size:14px}
.an-tb td{border:1px solid #e2c98f;padding:4px 10px;background:#fffaf0}.an-tb td:first-child{font-weight:700;color:#6e1009;background:#f8e8c0;white-space:nowrap;width:1%}
.an-rw{display:flex;flex-wrap:wrap;gap:8px 16px;margin:4px 0 10px}
.an-ri{display:flex;align-items:center;gap:7px;font-weight:600;font-size:13.5px}
.an-ric{flex:none;width:42px;height:42px;border-radius:50%;background:radial-gradient(circle at 50% 40%,#fffdf3,#f3dfae);border:2px solid #c8932f;display:grid;place-items:center;box-shadow:0 1px 3px #7a4a1044}
.an-ric img{width:30px;height:30px;object-fit:contain}
.an-cta{flex:none;display:flex;justify-content:flex-end;padding-top:6px}
.an-btn{display:inline-flex;align-items:center;justify-content:center;height:46px;min-width:150px;border-style:solid;border-color:transparent;border-width:0 40px;border-image:url(${U}ui_btn_no.webp) 0 120 fill / 0 40px stretch;background:none;padding:0 4px 2px;font:inherit;font-weight:800;font-size:17px;line-height:1;color:#ffe7a6;text-shadow:0 2px 0 #4a0805;cursor:pointer;white-space:nowrap;transition:filter .12s,transform .12s}
.an-btn.ok{border-image-source:url(${U}ui_btn_ok.webp);color:#5a1406;text-shadow:0 1px 0 #fff3c4}
.an-btn:hover{filter:brightness(1.1)}.an-btn:active{transform:translateY(1px)}
.an-btn.sm{height:38px;min-width:0;border-width:0 32px;padding:0 10px 2px;font-size:15px}
.an-bar{flex:none;display:flex;align-items:center;gap:12px;padding:10px 6px 0;min-width:0}
.an-chk{display:flex;align-items:center;gap:8px;margin-right:auto;cursor:pointer;color:#5a3a20;font-weight:600;font-size:14.5px;user-select:none}
.an-chk input{appearance:none;-webkit-appearance:none;margin:0;width:22px;height:22px;border-radius:5px;border:2px solid #c8932f;background:#fffaf0;display:grid;place-items:center;cursor:pointer}
.an-chk input:checked::after{content:"";width:6px;height:11px;border:solid #a3231f;border-width:0 3px 3px 0;transform:translateY(-1px) rotate(45deg)}
.an-btns{display:flex;gap:12px}
@media (max-width:759px){
 .an-win{width:calc(100vw - 16px);height:var(--an-h,auto);padding-top:26px}
 .an-frame{border-width:34px 26px 28px;border-image-width:34px 26px 28px;padding:20px 0 0}
 .an-rib{width:min(300px,72%)}
 .an-rib span{font-size:20px}
 .an-x{width:40px;height:40px;right:-8px;top:14px}
 .an-mid{display:flex;flex-direction:column;flex:1;height:auto;gap:8px}
 .an-left{flex:none}
 .an-tabs{padding:6px 2px 0;gap:2px 8px}.an-tab{font-size:14px}
 .an-list{flex:none;display:flex;gap:10px;overflow-x:auto;overflow-y:hidden;padding:10px 2px 6px;scroll-snap-type:x proximity}
 .an-it{flex:0 0 min(236px,72%);margin:0;scroll-snap-align:start}
 .an-right{flex:1;min-height:0;padding:8px}
 .an-det{overflow-y:auto;scrollbar-width:thin}
 .an-ban{height:auto;width:100%}
 .an-hd{flex-direction:column;gap:2px}.an-hd h2{font-size:19px}
 .an-body{flex:none;overflow:visible;min-height:0}
 .an-bar{flex-direction:column;align-items:stretch;gap:8px;padding:8px 0 0}
 .an-chk{margin:0}
 .an-btns .an-btn{flex:1;min-width:0}
}
@media (min-width:760px) and (max-height:520px){
 .an-win{padding-top:24px;width:min(1040px,calc(100vw - 16px))}
 .an-frame{border-width:30px 28px 26px;border-image-width:30px 28px 26px;padding:18px 4px 0}
 .an-rib{width:300px}.an-rib span{font-size:19px}
 .an-x{width:40px;height:40px;right:-4px;top:12px}
 .an-mid{grid-template-columns:250px minmax(0,1fr);gap:12px}
 .an-tabs{gap:2px 8px;padding-top:6px}.an-tab{font-size:13px}
 .an-list{padding-top:10px}.an-it{grid-template-columns:52px minmax(0,1fr);padding:6px 8px 6px 6px;margin-bottom:10px}.an-th{width:52px;height:38px}.an-tt b{font-size:13.5px}
 .an-det{overflow-y:auto;scrollbar-width:thin;scrollbar-color:#c8932f #f1e2bc}
 .an-ban{max-width:360px;height:auto;width:100%;align-self:center}
 .an-body{flex:none;overflow:visible;min-height:0}
 .an-hd{padding-top:6px}.an-hd h2{font-size:18px}
 .an-body{font-size:14px;line-height:1.55}
 .an-bar{padding-top:6px}
 .an-btn{height:38px;min-width:120px;border-width:0 32px;font-size:15px}
}
`;
function ensureCss() { if (document.getElementById("an-css")) return; const st = document.createElement("style"); st.id = "an-css"; st.textContent = CSS; document.head.appendChild(st); }

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ไม่มีที่เก็บ */ } },
};

export interface NoticeWindow {
  open(): void; close(): void; isOpen(): boolean; unread(): number;
  /** เข้าเกม: เด้งตามกฎ (ไม่ติ๊กไม่แสดงวันนี้) · คืน promise ที่จบเมื่อปิดหน้าต่าง (หรือไม่เด้ง) → หน้าต่างอื่นที่เด้งตอนเข้าเกมรอคิวต่อ */
  autoOpen(): Promise<void>;
}
export interface NoticeDeps { account?: string; onUnread?: (n: number) => void; fetchNews?: boolean; /** ระบบเปิดแล้วหรือยัง (ช่อง need) · ค่าเริ่มต้น = สวิตช์จริง ui/announceFeatures.ts */ feature?: (need: string) => boolean }

export function mountAnnounceWindow(deps: NoticeDeps = {}): NoticeWindow {
  ensureCss();
  const acc = deps.account || "guest";
  const READ_KEY = `annRead2:${acc}`, HIDE_KEY = `annHide2:${acc}`;   // รุ่น 2 (2026-11-03 เปลี่ยนชุดประกาศใหม่ทั้งหมด): เริ่มนับยังไม่อ่านใหม่ทุกคน
  const shown = (l: Notice[] | null) => visibleNotices(l ?? [], deps.feature ?? annFeatureOn);   // ประกาศของระบบที่ยังไม่เปิด (need) ไม่อยู่ในรายการเลย
  let list: Notice[] = shown(parseNotices(BUNDLED));
  const read = new Set<string>((store.get(READ_KEY) ?? "").split(",").filter(Boolean));   // ไม่อ่านค่าจากหน้าประกาศเดิม (noticeRead / annRead)
  let cur: string | null = null, tab = "all";
  let closers: (() => void)[] = [];

  const ov = document.createElement("div");
  ov.className = "an-ov"; ov.hidden = true; ov.style.height = "var(--game-vh, 100%)";
  ov.innerHTML = `<div class="an-win" role="dialog" aria-modal="true" aria-label="ประกาศข่าวสาร">
    <div class="an-rib"><span>ประกาศข่าวสาร</span></div>
    <button type="button" class="an-x" aria-label="ปิด" data-a="close"></button>
    <div class="an-frame">
      <div class="an-mid"><div class="an-left"><div class="an-tabs" role="tablist"></div><div class="an-list"></div></div><div class="an-right"><div class="an-det"></div></div></div>
      <div class="an-bar"><label class="an-chk"><input type="checkbox" data-a="hide"> ไม่แสดงอีกวันนี้</label><span class="an-btns"><button type="button" class="an-btn" data-a="close">ปิด</button><button type="button" class="an-btn ok" data-a="ack">รับทราบ</button></span></div>
    </div></div>`;
  document.body.appendChild(ov);
  const q = <T extends HTMLElement>(s: string) => ov.querySelector<T>(s)!;
  const win = q(".an-win"), mid = q(".an-mid"), tabsEl = q(".an-tabs"), listEl = q(".an-list"), det = q(".an-det"), hideBox = q<HTMLInputElement>("[data-a=hide]");

  // ความสูง: PC ส่วนกลาง = clamp(260, ที่ใช้ได้ - 250, 540) · มือถือแนวตั้ง = เต็มจอเกม - 54 · ล้นจริง (จอเตี้ย) = ลดส่วนกลางจนพอดี
  // PC (แพ็กครั้งที่ 2): ขนาดดีไซน์กว้าง 980 · ย่อทั้งหน้าต่างด้วย scale = min(ขนาด UI ที่ตั้ง --ui-s, กว้างจอ×0.8/980, (สูงจอ-80)/สูงหน้าต่าง)
  //   (จอที่ Windows ขยาย 125% = จอ CSS เล็กลง → หน้าต่างย่อตาม ไม่เต็มจอ · ริบบิ้นห่างขอบบน ≥ 40px)
  const layout = (avail: number) => {
    if (innerWidth < 760) { win.style.setProperty("--an-h", `${Math.max(320, gameAreaH() - 54)}px`); win.style.removeProperty("--an-mid"); win.style.scale = ""; return; }
    win.style.removeProperty("--an-h");
    const short = innerHeight <= 520;
    let m = short ? Math.min(540, Math.max(140, avail - 170)) : Math.min(540, Math.max(260, avail - 250));
    win.style.setProperty("--an-mid", `${m}px`);
    if (!short) {
      if (ov.hidden) return;
      const uiS = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ui-s")) || 1;
      win.style.maxHeight = "none";   // ขนาดดีไซน์ (ก่อน scale) ไม่จำกัดด้วยความสูงจอ · scale ด้านล่างทำให้พอดีจอแทน
      const H = gameAreaH(), sW = Math.min(uiS, (innerWidth * 0.8) / 980);
      const chrome = win.offsetHeight - m;   // offsetHeight = ขนาดก่อน scale · ส่วนนอกช่วงกลาง (ริบบิ้น กรอบ แถบล่าง)
      m = Math.min(540, Math.max(520, Math.floor((H - 80) / sW - chrome)));   // ช่วงกลางสูงเท่าที่จอให้หลังย่อตามความกว้าง · อย่างน้อย 520 (เนื้อหาเห็น 6-7 บรรทัด) จอเตี้ยกว่านั้น = ย่อทั้งหน้าต่างแทน
      win.style.setProperty("--an-mid", `${m}px`);
      win.style.scale = String(Math.min(sW, (H - 80) / (win.offsetHeight || 1)));
      return;
    }
    win.style.scale = "";
    if (ov.hidden) return;
    const over = win.getBoundingClientRect().height - avail;
    if (over > 0) { m = Math.max(140, m - Math.ceil(over)); win.style.setProperty("--an-mid", `${m}px`); }
  };
  fitWindow(win, { margin: 12, onFit: layout });
  const relayout = () => layout(Math.max(160, gameAreaH() - 12));

  const unread = () => unreadIds(list, read).length;
  const save = () => store.set(READ_KEY, [...read].slice(-300).join(","));
  const mark = (id: string) => { if (read.has(id)) return; read.add(id); save(); deps.onUnread?.(unread()); };
  const tagEl = (n: Notice) => `<span class="an-tag ${catOf(n)}">${esc(tagText(n))}</span>`;

  function render() {
    const cnt = tabCounts(list, read);
    tabsEl.innerHTML = ANN_TABS.map(([k, nm]) => `<button type="button" role="tab" class="an-tab ${tab === k ? "on" : ""}" data-k="${k}" aria-selected="${tab === k}">${nm}${cnt[k] ? `<i>${cnt[k]}</i>` : ""}</button>`).join("");
    const L = list.filter((n) => inTab(n, tab));
    listEl.innerHTML = L.length ? L.map((n) => {
      const b = bannerUrl(n.banner);
      return `<button type="button" class="an-it ${n.id === cur ? "on" : ""}" data-id="${esc(n.id)}">${b ? `<img class="an-th" src="${esc(b)}" alt="" loading="lazy">` : `<img class="an-th" src="/ui/mail/scroll.png" alt="" style="object-fit:contain;padding:3px">`}<span class="an-tt"><b>${esc(n.title)}</b><span class="an-meta">${tagEl(n)}${esc(n.date)}</span></span>${n.isNew === 1 ? '<span class="an-new">NEW</span>' : ""}</button>`;
    }).join("") : '<div class="an-empty">ยังไม่มีประกาศในหมวดนี้</div>';
    const n = list.find((x) => x.id === cur);
    const ack = ov.querySelector<HTMLElement>('[data-a="ack"]');
    if (ack) ack.textContent = n && goOk(n) && n.go!.event === FB_EVENT ? n.go!.label : "รับทราบ";   // ประกาศที่ชวนไปเพจ: ปุ่มล่างเป็น "ไปที่เพจ Facebook"
    if (!n) { det.innerHTML = '<div class="an-empty">เลือกประกาศเพื่ออ่าน</div>'; return; }
    const b = bannerUrl(n.banner);
    det.innerHTML = `${b ? `<div class="an-ban"><img src="${esc(b)}" alt="">${tagEl(n)}</div>` : ""}
      ${b ? `<div class="an-hd"><h2>${esc(n.title)}</h2><span class="an-date">${esc(n.date)}${n.ver ? ` · ${esc(n.ver)}` : ""}</span></div>`
        : `<div class="an-hd nb"><h2>${esc(n.title)}</h2><span class="an-meta">${tagEl(n)}<span class="an-date">${esc(n.date)}${n.ver ? ` · ${esc(n.ver)}` : ""}</span></span></div>`}
      <div class="an-div"></div><div class="an-body">${bodyHtml(n.body)}</div>
      ${goOk(n) && n.go!.event !== FB_EVENT ? `<div class="an-cta"><button type="button" class="an-btn ok sm" data-a="go">${esc(n.go!.label)}</button></div>` : ""}`;
  }
  const select = (id: string | null) => { cur = id; if (cur) mark(cur); render(); det.scrollTop = 0; q(".an-body") && (q(".an-body").scrollTop = 0); };

  ov.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const t = el.closest<HTMLElement>(".an-tab");
    if (t) { tab = t.dataset.k ?? "all"; const L = list.filter((n) => inTab(n, tab)); if (!L.some((n) => n.id === cur)) select(firstPick(L, read)); else render(); return; }
    const it = el.closest<HTMLElement>(".an-it"); if (it) { select(it.dataset.id ?? null); return; }
    const a = el.closest<HTMLElement>("[data-a]")?.dataset.a;
    if (a === "close") close();
    else if (a === "ack") { const n = list.find((x) => x.id === cur); for (const x of list) read.add(x.id); save(); deps.onUnread?.(0); close(); if (n && goOk(n) && n.go!.event === FB_EVENT) window.open(FANPAGE_URL, "_blank", "noopener"); }
    else if (a === "go") { const n = list.find((x) => x.id === cur); if (n && goOk(n)) { close(); document.dispatchEvent(new CustomEvent(n.go!.event, n.go!.map ? { detail: { map: n.go!.map } } : n.go!.cat ? { detail: { cat: n.go!.cat } } : n.go!.page ? { detail: { page: n.go!.page } } : undefined)); } }   // go.page = หน้าช่างตีบวก (open-smith)   // go.cat = หมวดร้านทอง (open-mall)
  });
  hideBox.addEventListener("change", () => store.set(HIDE_KEY, hideBox.checked ? thaiDay(Date.now()) : ""));
  ov.addEventListener("pointerdown", (e) => { if (e.target === ov) close(); });
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !ov.hidden) { e.stopPropagation(); close(); } };
  document.addEventListener("keydown", onKey, true);

  const isOpen = () => !ov.hidden;
  function open() {
    tab = "all";
    hideBox.checked = store.get(HIDE_KEY) === thaiDay(Date.now());
    ov.hidden = false;
    select(firstPick(list, read));
    relayout(); requestAnimationFrame(relayout);
  }
  function close() {
    if (ov.hidden) return;
    ov.hidden = true;
    const cs = closers; closers = []; for (const f of cs) f();
  }

  // โหลดประกาศล่าสุดจากเซิร์ฟ (ไฟล์ที่ทีมงานแก้ได้) · ไม่ได้ภายใน 4 วิ = ใช้ชุดที่ติดมากับเกม
  const ready: Promise<void> = deps.fetchNews === false ? Promise.resolve() : (async () => {
    try {
      const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 4000);
      const r = await fetch(`${NEWS_URL}?t=${Math.floor(Date.now() / 60_000)}`, { cache: "no-store", signal: ac.signal });
      clearTimeout(tm);
      if (!r.ok) return;
      const got = parseNotices(await r.json());
      if (got && got.length) { list = shown(got); if (isOpen()) { if (!list.some((n) => n.id === cur)) cur = firstPick(list, read); render(); } }
    } catch { /* ใช้ชุดในเกม */ }
  })();
  void ready.then(() => deps.onUnread?.(unread()));

  return {
    open, close, isOpen, unread,
    async autoOpen() {
      await ready;
      if (isOpen() || !shouldAutoPop(list.length, store.get(HIDE_KEY), Date.now())) return;
      await new Promise<void>((res) => { closers.push(res); open(); });
    },
  };
}
