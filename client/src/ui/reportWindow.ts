// หน้าต่างแจ้งปัญหา / แจ้งบัค (ผู้ใช้สั่ง 2026-11-01 · แพ็ก report_ui · ภาพ /ui/report/) · ปุ่ม "แจ้งปัญหา" ในเมนูเหรียญ
// แสดงข้อความ + ปุ่มไป Discord ของเกม · Esc = ปิด · Enter = ไป Discord · คลาสขึ้นต้น rpw- (กันชน CSS ของเกม)
const A = "/ui/report/";
const CSS = `
#rpw-ov{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;background:rgba(10,3,3,.6);padding:16px;font-family:"Sarabun",system-ui,sans-serif;color:#3b1f14}
#rpw-ov[hidden]{display:none}
#rpw-ov,#rpw-ov *{box-sizing:border-box}
.rpw-dlg{position:relative;width:min(670px,100%);border-style:solid;border-width:34px 28px 30px;border-image:url(${A}ui_dlg.webp) 265 205 230 205 fill / 34px 28px 30px;filter:drop-shadow(0 16px 28px rgba(0,0,0,.6));animation:rpw-pop .3s cubic-bezier(.2,1.4,.4,1)}
@keyframes rpw-pop{from{transform:scale(.9);opacity:0}}
.rpw-in{margin:-16px -10px -12px}
.rpw-hd{position:relative;display:flex;align-items:center;gap:16px;padding:12px 18px;border-radius:8px;background:linear-gradient(180deg,#a8261c,#6e1009);box-shadow:inset 0 0 0 2px #e8b84a,inset 0 0 0 4px #5a0c06,0 3px 0 #5a0c06}
.rpw-hd::after{content:"";position:absolute;inset:0;border-radius:8px;background:url(${A}kranok_cream_tile.jpg) 0 0/220px;opacity:.08;pointer-events:none}
.rpw-hd img{width:76px;height:76px;flex:none;filter:drop-shadow(0 3px 3px rgba(0,0,0,.45))}
.rpw-hd h2{margin:0;font-size:26px;font-weight:800;color:#fbe6a0;text-shadow:0 2px 0 #3a0a0c,0 0 12px rgba(255,190,80,.45)}
.rpw-bd{padding:16px 10px 4px}
.rpw-lead{margin:0;font-size:19px;font-weight:600;line-height:1.6}
.rpw-room{display:inline-flex;align-items:center;gap:4px;padding:0 12px;border-radius:999px;background:#5865f2;color:#fff;font-weight:800;white-space:nowrap;box-shadow:0 2px 0 #3640a8;font-size:17px}
.rpw-room b{opacity:.7}
.rpw-help{margin:12px 0 0;font-size:14px;color:#6a4630;line-height:1.6}
.rpw-div{height:18px;margin:12px 0 10px;background:url(${A}ui_divider.webp) center/contain no-repeat}
.rpw-ft{display:grid;grid-template-columns:minmax(0,.62fr) minmax(0,1fr);gap:14px}
.rpw-bt{height:58px;border:0;background:none;cursor:pointer;display:flex;align-items:center;justify-content:center;font:inherit;font-size:20px;font-weight:800;border-style:solid;border-width:0 34px;padding:0 2px 2px;white-space:nowrap}
.rpw-no{border-image:url(${A}ui_btn_no.webp) 0 120 fill / 0 34px;color:#ffe2b0;text-shadow:0 2px 0 #3a0a0c}
.rpw-go{border-image:url(${A}ui_btn_ok.webp) 0 120 fill / 0 34px;color:#5a1606;text-shadow:0 1px 0 rgba(255,245,200,.7)}
.rpw-bt:active{transform:translateY(2px)}
.rpw-bt:hover{filter:brightness(1.08)}
@media(max-width:520px){.rpw-hd img{width:56px;height:56px}.rpw-hd h2{font-size:21px}.rpw-lead{font-size:16.5px}.rpw-room{font-size:15px}.rpw-bt{height:50px;font-size:17px;border-width:0 26px;border-image-width:0 26px}.rpw-ft{grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:8px}}
@media(max-height:430px){#rpw-ov{overflow:auto;align-items:start}.rpw-hd{padding:6px 14px}.rpw-hd img{width:48px;height:48px}.rpw-hd h2{font-size:21px}.rpw-bd{padding:8px 8px 2px}.rpw-lead{font-size:16px;line-height:1.5}.rpw-room{font-size:14px}.rpw-help{margin-top:6px;font-size:13px}.rpw-div{margin:6px 0}.rpw-bt{height:46px;font-size:17px}}   /* มือถือแนวนอน (จอเตี้ย) */
`;

let ov: HTMLDivElement | null = null;
let url = "";

function build(): HTMLDivElement {
  const st = document.createElement("style");
  st.textContent = CSS;
  document.head.appendChild(st);
  const el = document.createElement("div");
  el.id = "rpw-ov";
  el.hidden = true;
  el.innerHTML = `<div class="rpw-dlg" role="dialog" aria-labelledby="rpw-t"><div class="rpw-in">
<div class="rpw-hd"><img src="${A}icon_report.webp" alt=""><h2 id="rpw-t">แจ้งปัญหา / แจ้งบัค</h2></div>
<div class="rpw-bd">
<p class="rpw-lead">เจอบัค เล่นไม่ได้ หรือมีปัญหาอะไร แจ้งทีมงานได้ที่ Discord ห้อง <span class="rpw-room"><b>#</b>แจ้งบัค-แจ้งปัญหา</span></p>
<p class="rpw-help">ช่วยบอก: เกิดอะไรขึ้น · ที่แมพไหน / Channel ไหน · ใช้คอมหรือมือถือ · แนบรูปหน้าจอได้ยิ่งดี</p>
<div class="rpw-div"></div>
<div class="rpw-ft"><button type="button" class="rpw-bt rpw-no" data-act="no">ปิด</button><button type="button" class="rpw-bt rpw-go" data-act="go">ไปแจ้งที่ Discord</button></div>
</div></div></div>`;
  el.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const act = t.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (act === "go") go();
    else if (act === "no" || t === el) close();   // กดพื้นนอกหน้าต่าง = ปิด
  });
  // คีย์ลัด: Esc ปิด · Enter ไป Discord · กันไม่ให้คีย์ไหลไปเกมขณะเปิด
  window.addEventListener("keydown", (e) => {
    if (!el || el.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "Enter") { e.preventDefault(); go(); }
    e.stopPropagation();
  }, true);
  document.body.appendChild(el);
  return el;
}

function go() { window.open(url, "_blank", "noopener"); close(); }
function close() { if (ov) ov.hidden = true; }

/** เปิดหน้าต่างแจ้งปัญหา (discordUrl = ลิงก์ Discord ของเกม) */
export function openReport(discordUrl: string) {
  url = discordUrl;
  ov ??= build();
  ov.hidden = false;
}
