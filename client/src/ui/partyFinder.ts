// หน้าต่าง "ค้นหาปาร์ตี้" (ต้นแบบ siam_party_finder.html ของผู้ใช้ 2026-10-19) — แทนแผงปาร์ตี้เดิม (partyPanel.ts) · API เดียวกันให้ partyUi ใช้
// ค้นหาชื่อหัวหน้า + เชิญตามชื่อ · ลงประกาศปาร์ตี้ของฉัน · ทุกช่อง/ช่องนี้ · กรองแมพ · รายการจัดกลุ่มตามแมพของหัวหน้า
// ปุ่มต่อแถว: เข้าร่วม (รับอัตโนมัติ) / ขอเข้า (หัวหน้ากดรับ) / ส่งคำขอแล้ว / เต็ม / Lv ไม่ถึง · เลเวลห่างหัวหน้าเกิน 10 = เข้าได้แต่ "แชร์ EXP ไม่ได้"
// ล่าง: แบ่งของเท่ากัน (สุ่มของดรอปให้สมาชิก) · รับอัตโนมัติ · ช่วงเลเวลที่รับ · สร้าง/ยุบ/ออกจากปาร์ตี้ · หัวหน้าเห็นคำขอเข้า (รับ/ปฏิเสธ) และเตะสมาชิกได้
// server ตัดสินทุกอย่าง — ที่นี่ส่งแค่ความตั้งใจ (party_create / party_settings / party_open / party_join / party_req_accept / party_invite …)
import type { ChatClientMsg, PartyListItem, PartyView } from "../../../shared/protocol";
import { PARTY_EXP_LEVEL_GAP, PARTY_MAX, type PartySettings } from "../../../shared/chatConfig";
import { parseRoom } from "../../../shared/channelConfig";
import { CLASS_NAME } from "../../../shared/classNames";
import { getCurrentChannel } from "../channel";
import type { SelfVitals } from "./partyModel";

export interface PartyFinderDeps {
  myId: string;
  myName: string;
  send(m: ChatClientMsg): boolean;
  toast(text: string): void;
  getParty(): PartyView | null;
  getSelf(): SelfVitals | null;
  mapNameOf(id: string | null): string;
  onOpenChange?(open: boolean): void;
}

const CLS_COLOR: Record<string, string> = { muay: "#d8483a", gun: "#3fae5a", mage: "#d8c89a", twinblade: "#4a7be0" };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const LS = "partyFinderPrefs";

const CSS = `
#pf{position:fixed;inset:0;z-index:8800;display:grid;place-items:center;background:#0007;padding:12px;font:15px/1.5 Sarabun,Tahoma,sans-serif;color:#3a1d12}
#pf[hidden]{display:none!important}
#pf *{box-sizing:border-box}#pf .pf-ic{width:16px;height:16px;flex:none;vertical-align:-3px}#pf .pf-search .pf-ic{color:#7a5a40;width:17px;height:17px}#pf .pf-ic.pf-big{width:22px;height:22px;color:#a5271f}#pf .pf-ic.pf-gold{color:#b07a1a;width:15px;height:15px}#pf .pf-act .pf-ic{width:13px;height:13px;margin-right:3px}#pf .pf-mem span{display:flex;align-items:center;gap:5px}#pf input,#pf select,#pf button{width:auto;min-width:0;margin:0;box-shadow:none;letter-spacing:normal;text-transform:none}#pf label{margin:0}#pf button,#pf input,#pf select{font:inherit;color:inherit}
#pf .pf-modal{position:relative;--bw:72px;width:min(760px,100%);border:var(--bw) solid transparent;filter:drop-shadow(0 10px 22px #0008);display:flex;flex-direction:column;max-height:calc(100dvh - 24px);min-height:0}
#pf .pf-modal::after{content:"";position:absolute;inset:calc(-1*var(--bw));border:var(--bw) solid transparent;border-image:url(/ui/party-finder/frame.webp) 144 / var(--bw) round;pointer-events:none;z-index:5}
#pf .pf-in{position:relative;margin:calc(var(--bw)*-.5);border-radius:12px;background:linear-gradient(#f9eed1b8,#f9eed1b8),#f9eed1 url(/ui/party-finder/paper.webp) 0 0/360px 360px;overflow:hidden;flex:1;min-height:0;display:flex;flex-direction:column}
#pf header{position:relative;flex:none;text-align:center;padding:20px 52px 2px}
#pf .pf-ribbon{display:grid;place-items:center;width:min(340px,86%);aspect-ratio:900/190;margin:0 auto;background:url(/ui/party-finder/ribbon.webp) center/100% 100% no-repeat;font:700 21px Pridi,Sarabun,serif;color:#fff3d0;text-shadow:0 2px 0 #4a0d09,0 0 10px #000}
#pf .pf-sub{margin:0;color:#7a5a40;font-size:12.5px}#pf .pf-sub b{color:#7d1812}
#pf .pf-x{z-index:6;position:absolute;right:calc(var(--bw)*.1);top:calc(var(--bw)*.08);width:40px;height:40px;border:0;padding:0;background:url(/ui/party-finder/close.webp) center/contain no-repeat;cursor:pointer;image-rendering:pixelated}
#pf .pf-body{position:relative;flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:0 16px 8px;scrollbar-color:#b08a55 #e6d2a2}
#pf .pf-ctl{margin:0 -16px;padding:6px 16px;border-bottom:1px solid #c9a96a}
#pf .pf-r1{display:flex;gap:8px}
#pf .pf-search{flex:1;min-width:0;display:flex;align-items:center;gap:7px;padding:0 10px;height:34px;border-radius:9px;background:#fff8e6;border:1px solid #b8935a}
#pf .pf-search input{flex:1;min-width:0;width:auto;height:auto;padding:0;background:none;border:0;outline:0;font-size:14px;color:#3a1d12}
#pf .pf-btn{cursor:pointer;white-space:nowrap;border-radius:9px;padding:0 14px;min-height:34px;font:700 14px Pridi,Sarabun,serif;border:2px solid #e8b84a;color:#fff3d0;display:inline-flex;align-items:center;justify-content:center;gap:6px}
#pf .pf-pri{background:linear-gradient(#d23a2f,#8a1912);box-shadow:0 2px 0 #3a0d09}
#pf .pf-sec{background:linear-gradient(#fff6dc,#f0d995);color:#6b2a14;border-color:#a67a22;box-shadow:0 2px 0 #a67a2299}
#pf .pf-btn.mini{min-height:26px;padding:0 9px;font-size:12.5px;border-radius:7px;box-shadow:none}
#pf .pf-r2{display:flex;gap:6px 8px;align-items:center;margin-top:6px;flex-wrap:wrap}
#pf .pf-chk{display:inline-flex;gap:6px;align-items:center;cursor:pointer;font-size:13.5px;user-select:none;min-height:26px}
#pf .pf-chk input{appearance:none;width:18px;height:18px;border-radius:5px;border:2px solid #b8935a;background:#fff8e6;display:grid;place-items:center;margin:0;cursor:pointer;flex:none}
#pf .pf-chk input:checked{background:linear-gradient(#e8b84a,#a67a22);border-color:#ffd97a}
#pf .pf-chk input:checked::after{content:"";width:5px;height:9px;border:solid #3a1405;border-width:0 2.5px 2.5px 0;transform:rotate(45deg) translate(-1px,-1px)}
#pf .pf-chk input:disabled{opacity:.5;cursor:not-allowed}
#pf .pf-sp{flex:1}
#pf .pf-seg{display:inline-flex;border-radius:999px;border:1px solid #b8935a;background:#e3cd9a;padding:2px}
#pf .pf-seg button{white-space:nowrap;border:0;background:none;border-radius:999px;padding:1px 11px;min-height:24px;cursor:pointer;font-size:13px;color:#6b4a2c}
#pf .pf-seg button.on{background:linear-gradient(#a5271f,#7d1812);color:#fff;box-shadow:0 0 0 1px #e8b84a inset}
#pf .pf-sel{appearance:none;height:30px;padding:0 28px 0 10px;border-radius:8px;border:1px solid #b8935a;background:#fff8e6 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23a67a22' stroke-width='2'/%3E%3C/svg%3E") no-repeat right 10px center;cursor:pointer;max-width:100%;font-size:13.5px}
#pf .pf-lh{display:flex;align-items:center;gap:8px;margin:6px 0;padding:4px 10px;border-radius:9px;border:1px solid #b8935a;background:linear-gradient(180deg,#f8edd0,#ecd9a8)}
#pf .pf-lh .pf-t{font:600 14px Pridi,Sarabun,serif;color:#7d1812;line-height:1.2}#pf .pf-lh .pf-t small{display:block;font:400 11px Sarabun;color:#7a5a40}
#pf .pf-cnt{min-width:28px;height:22px;border-radius:999px;background:#fff8e6;border:1px solid #b8935a;display:grid;place-items:center;font:700 12px Pridi,Sarabun,serif;color:#7d1812;padding:0 8px}
#pf .pf-legend{display:none;margin:0 0 6px;padding:8px 12px;border:1px dashed #b8935a;border-radius:10px;background:#fff3d0;font-size:13px;color:#7a5a40;gap:6px 16px;flex-wrap:wrap}#pf .pf-legend.on{display:flex}#pf .pf-legend b{color:#7d1812}
#pf .pf-grp{margin-bottom:6px;border:1px solid #b8935a;border-radius:9px;overflow:hidden;background:#f6ead0}
#pf .pf-gh{display:flex;align-items:center;gap:8px;padding:4px 10px;background:linear-gradient(90deg,#d8bd86,#e6cf9c);font:600 14px Pridi,Sarabun,serif;color:#4a1a0c;border-bottom:1px solid #a67a22}#pf .pf-gh small{margin-left:auto;font:400 12.5px Sarabun;color:#6b4a2c}
#pf .pf-row{display:grid;grid-template-columns:38px minmax(0,1.4fr) 84px minmax(0,1.3fr) 104px;gap:8px;align-items:center;padding:4px 8px;border-top:1px solid #dcc79a}
#pf .pf-row:first-of-type{border-top:0}
#pf .pf-av{width:34px;height:34px;border-radius:7px;border:2px solid var(--c);background:linear-gradient(160deg,color-mix(in srgb,var(--c) 70%,#000),#1a0807);display:grid;place-items:center;font:700 16px Pridi,Sarabun,serif;color:#fff3d0;text-shadow:0 2px 0 #0008}
#pf .pf-nm{min-width:0;line-height:1.2}#pf .pf-nm b{display:block;font-size:14.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#pf .pf-lv{display:inline-block;font:700 11.5px Pridi,Sarabun,serif;color:#3a1405;background:linear-gradient(90deg,#ffd97a,#e8b84a);border:1px solid #a67a22;border-radius:6px;padding:0 6px;margin-right:5px}
#pf .pf-lv.low{background:#ecc9bd;color:#8a2a1a;border-color:#c98a7a}
#pf .pf-nm small{color:#7a5a40;font-size:11.5px}#pf .pf-far{color:#b3321f;font-weight:600}
#pf .pf-mem{font:700 13px Pridi,Sarabun,serif;display:flex;flex-direction:column;gap:2px}
#pf .pf-pips{display:flex;gap:2px}#pf .pf-pips i{flex:1;height:4px;border-radius:2px;background:#d9c394}#pf .pf-pips i.f{background:linear-gradient(90deg,#f0b84a,#d98a1c)}#pf .pf-pips.full i.f{background:#d84a3a}
#pf .pf-loc{display:flex;align-items:center;gap:6px;font-size:12.5px;color:#6b4a2c;min-width:0}#pf .pf-loc i{width:9px;height:9px;border-radius:50%;background:#46c06c;box-shadow:0 0 6px #46c06c99;flex:none}#pf .pf-loc span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#pf .pf-act{min-height:28px;width:100%;border-radius:7px;font:700 13px Pridi,Sarabun,serif;cursor:pointer;border:2px solid;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center}
#pf .pf-act.join{background:linear-gradient(#37ad5c,#1f7a3d);border-color:#7fe0a0;color:#fff;box-shadow:0 2px 0 #0f3d1e}
#pf .pf-act.apply{background:linear-gradient(#fff6dc,#f0d48a);border-color:#a67a22;color:#6b2a14;box-shadow:0 2px 0 #a67a22aa}
#pf .pf-act.sent{background:#e6dcc0;border-color:#c9b88a;color:#8a7a5a;cursor:default}
#pf .pf-act.lock,#pf .pf-act.full{background:#e4d7b8;border-color:#cbb98c;color:#9a8a6a;cursor:not-allowed}
#pf .pf-empty{text-align:center;padding:30px 10px;color:#7a5a40}#pf .pf-empty b{display:block;font:600 17px Pridi,Sarabun,serif;color:#7d1812;margin-bottom:4px}
#pf .pf-mine{margin:6px 0;border:1px solid #a67a22;border-radius:9px;background:#fff3d0;padding:6px 10px}
#pf .pf-mine h4{margin:0 0 4px;font:600 14px Pridi,Sarabun,serif;color:#7d1812}
#pf .pf-mrow{display:flex;align-items:center;gap:8px;padding:3px 0;border-top:1px dashed #dcc79a;font-size:13.5px}#pf .pf-mrow:first-of-type{border-top:0}
#pf .pf-mrow .pf-n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#pf .pf-mrow small{color:#7a5a40}
#pf .pf-foot{position:relative;flex:none;border-top:1px solid #b8935a;background:linear-gradient(180deg,#ecd9a8,#e3cd9a);display:flex;gap:4px 10px;align-items:center;flex-wrap:wrap;padding:6px calc(var(--bw)*.45) calc(var(--bw)*.3)}
#pf .pf-num{height:28px;width:54px;border-radius:7px;border:1px solid #b8935a;background:#fff8e6;text-align:center;font-size:13px}
#pf .pf-lvr{display:inline-flex;align-items:center;gap:4px;font-size:13px;color:#6b4a2c}
#pf .pf-mst{margin-left:auto;display:flex;align-items:center;gap:8px;font-size:12.5px;color:#6b4a2c;white-space:nowrap}#pf .pf-mst b{font:700 14px Pridi,Sarabun,serif;color:#7d1812}
@media(max-width:700px){
 #pf .pf-modal{--bw:48px}#pf header{padding:16px 46px 4px}#pf .pf-ribbon{font-size:16px;width:92%}
 #pf .pf-row{grid-template-columns:38px minmax(0,1fr) 96px;grid-template-areas:"av nm act" "av loc act";row-gap:0}
 #pf .pf-row .pf-av{grid-area:av}#pf .pf-row .pf-nm{grid-area:nm}#pf .pf-row .pf-mem{display:none}#pf .pf-row .pf-loc{grid-area:loc}#pf .pf-row .pf-act{grid-area:act}
 #pf .pf-r2 .pf-chk{width:100%}#pf .pf-r2 .pf-sp{display:none}#pf .pf-seg{flex:1}#pf .pf-seg button{flex:1}#pf .pf-sel{flex:1;min-width:0}
 #pf .pf-r1 .pf-btn{width:38px;padding:0;font-size:0;gap:0}#pf .pf-r1 .pf-btn .pf-ic{width:20px;height:20px}#pf .pf-lh .pf-big{display:none}#pf .pf-lh .pf-btn .pf-ic{display:none}
 #pf .pf-foot{display:grid;grid-template-columns:1fr 1fr}#pf .pf-foot .pf-mst{grid-column:1/-1;margin:0}#pf .pf-num{width:100%}#pf .pf-lh .pf-t small{display:none}
}
@media(max-height:520px){#pf .pf-modal{--bw:36px;max-height:calc(100dvh - 8px)}#pf header{padding:6px 40px 0}#pf .pf-ribbon{width:min(170px,46%);font-size:13px}#pf .pf-sub{display:none}#pf .pf-x{width:28px;height:28px}#pf .pf-row{padding:3px 8px}}
`;

export function createPartyFinder(d: PartyFinderDeps) {
  if (!document.getElementById("pf-css")) { const st = document.createElement("style"); st.id = "pf-css"; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement("div"); root.id = "pf"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "ค้นหาปาร์ตี้");
  root.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <symbol id="pf-s-search" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></symbol>
    <symbol id="pf-s-userp" viewBox="0 0 24 24"><circle cx="9" cy="8" r="4" fill="currentColor"/><path d="M1.5 20c0-4 3-6.5 7.5-6.5s7.5 2.5 7.5 6.5z" fill="currentColor"/><path d="M19 6v6M16 9h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></symbol>
    <symbol id="pf-s-users" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.6" fill="currentColor"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6z" fill="currentColor"/><circle cx="17" cy="9" r="3" fill="currentColor" opacity=".7"/><path d="M17 14c3 0 5 1.8 5 5.5h-4" fill="currentColor" opacity=".7"/></symbol>
    <symbol id="pf-s-sword" viewBox="0 0 24 24"><path d="M4 20l2-2m0 0l-1-3 9-9V3h4v4l-9 9-3-1-2 2zM14 8l3-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="pf-s-refresh" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="pf-s-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></symbol>
  </defs></svg><div class="pf-modal"><div class="pf-in">
    <header><div class="pf-ribbon">ค้นหาปาร์ตี้</div><div class="pf-sub">เข้าร่วมได้จากทุกช่อง · <b>แชร์ EXP ได้เมื่อเลเวลห่างกันไม่เกิน ${PARTY_EXP_LEVEL_GAP} เลเวล</b></div><button class="pf-x" data-a="close" aria-label="ปิด"></button></header>
    <div class="pf-body">
      <div class="pf-ctl">
        <div class="pf-r1"><label class="pf-search"><svg class="pf-ic"><use href="#pf-s-search"/></svg><input data-k="q" placeholder="พิมพ์ชื่อหัวหน้าปาร์ตี้ / ชื่อผู้เล่นที่จะเชิญ…" autocomplete="off" maxlength="16"></label><button class="pf-btn pf-pri" data-a="invite"><svg class="pf-ic"><use href="#pf-s-userp"/></svg>เชิญ</button></div>
        <div class="pf-r2"><label class="pf-chk"><input type="checkbox" data-k="listme" checked> ลงประกาศปาร์ตี้ของฉัน</label><span class="pf-sp"></span>
          <div class="pf-seg" data-k="chs"><button class="on" data-c="all">ทุกช่อง</button><button data-c="mine">ช่องนี้</button></div><select class="pf-sel" data-k="map" aria-label="แมพ"></select></div>
      </div>
      <div class="pf-mine" data-k="mine" hidden></div>
      <div class="pf-lh"><svg class="pf-ic pf-big"><use href="#pf-s-sword"/></svg><div class="pf-t">ปาร์ตี้ที่เข้าร่วมได้<small>จัดกลุ่มตามแมพของหัวหน้า</small></div><span class="pf-sp"></span>
        <button class="pf-btn pf-sec pf-mini" data-a="desc">คำอธิบาย</button><span class="pf-cnt" data-k="cnt">0</span><button class="pf-btn pf-sec pf-mini" data-a="refresh"><svg class="pf-ic"><use href="#pf-s-refresh"/></svg>รีเฟรช</button></div>
      <div class="pf-legend" data-k="legend"><span><b>เข้าร่วม</b> = เข้าได้ทันที</span><span><b>ขอเข้า</b> = รอหัวหน้ากดรับ</span><span><b>เต็ม</b> = ครบ ${PARTY_MAX} คน</span><span><b>Lv ไม่ถึง</b> = เลเวลไม่อยู่ในช่วงที่หัวหน้าตั้ง</span><span><b>แชร์ EXP ไม่ได้</b> = เลเวลห่างจากหัวหน้าเกิน ${PARTY_EXP_LEVEL_GAP}</span><span><b>แบ่งของเท่ากัน</b> = ของดรอปสุ่มให้สมาชิกที่อยู่ใกล้</span></div>
      <div data-k="list"></div>
      <div class="pf-empty" data-k="empty" hidden><b>ไม่พบปาร์ตี้</b>ลองเปลี่ยนแมพหรือคำค้นหา แล้วกดรีเฟรช</div>
    </div>
    <footer class="pf-foot">
      <label class="pf-chk"><input type="checkbox" data-k="loot" checked> แบ่งของเท่ากัน</label>
      <label class="pf-chk"><input type="checkbox" data-k="auto" checked> รับอัตโนมัติ</label>
      <span class="pf-lvr">Lv. <input class="pf-num" data-k="lmin" inputmode="numeric" placeholder="ต่ำสุด" aria-label="เลเวลต่ำสุด"> – <input class="pf-num" data-k="lmax" inputmode="numeric" placeholder="สูงสุด" aria-label="เลเวลสูงสุด"></span>
      <button class="pf-btn pf-pri" data-a="create">สร้างปาร์ตี้</button>
      <div class="pf-mst"><span data-k="pst">ยังไม่มีปาร์ตี้</span><svg class="pf-ic pf-gold"><use href="#pf-s-users"/></svg><b data-k="pc">0/${PARTY_MAX}</b></div>
    </footer>
  </div></div>`;
  document.body.appendChild(root);
  const $ = <T extends HTMLElement = HTMLElement>(k: string) => root.querySelector<T>(`[data-k="${k}"]`)!;
  const q = $<HTMLInputElement>("q"), listme = $<HTMLInputElement>("listme"), mapSel = $<HTMLSelectElement>("map");
  const loot = $<HTMLInputElement>("loot"), auto = $<HTMLInputElement>("auto"), lmin = $<HTMLInputElement>("lmin"), lmax = $<HTMLInputElement>("lmax");
  const createBtn = root.querySelector<HTMLButtonElement>('[data-a="create"]')!;
  try { const p = JSON.parse(localStorage.getItem(LS) ?? "null"); if (p) { loot.checked = p.loot !== false; auto.checked = p.auto !== false; listme.checked = p.listme !== false; } } catch { /* ไม่มีที่เก็บ */ }
  const savePrefs = () => { try { localStorage.setItem(LS, JSON.stringify({ loot: loot.checked, auto: auto.checked, listme: listme.checked })); } catch { /* ข้าม */ } };

  let items: PartyListItem[] = [], chMode: "all" | "mine" = "all", mapFilter = "", timer = 0, sigLast = "";
  const sentReq = new Map<string, number>();   // party id → เวลาที่ส่งคำขอ (แสดง "ส่งคำขอแล้ว" ทันทีก่อน server ตอบ)
  const myLv = () => d.getSelf()?.level ?? 0;
  const numOf = (i: HTMLInputElement) => { const n = Math.floor(Number(i.value)); return Number.isFinite(n) && n > 0 ? n : 0; };
  const settings = (): Partial<PartySettings> => ({ approve: !auto.checked, lvMin: numOf(lmin), lvMax: numOf(lmax), loot: loot.checked ? "random" : "killer" });
  const send = (m: ChatClientMsg) => { if (!d.send(m)) { d.toast("แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง"); return false; } return true; };
  const isLeader = () => { const p = d.getParty(); return !!p && p.leader === d.myId; };
  const pushSettings = () => { savePrefs(); if (isLeader()) send({ t: "party_settings", settings: settings() }); };
  const askList = () => send({ t: "party_list" });

  function stateOf(it: PartyListItem): [string, string] {
    const party = d.getParty();
    if (party && party.id === it.id) return ["sent", "อยู่ในปาร์ตี้"];
    if (it.size >= it.max) return ["full", "เต็ม"];
    if (!it.canJoin) return ["lock", party ? "มีปาร์ตี้แล้ว" : "Lv ไม่ถึง"];
    if (it.requested || (sentReq.get(it.id) ?? 0) > Date.now() - 60_000) return ["sent", "ส่งคำขอแล้ว"];
    return it.approve ? ["apply", "ขอเข้า"] : ["join", "เข้าร่วม"];
  }
  function rangeText(it: PartyListItem) {
    const { min, max } = it.range;
    return min <= 1 && max >= 9999 ? "ทุกเลเวล" : max >= 9999 ? `Lv.${min} ขึ้นไป` : `Lv.${min}–${max}`;
  }
  function renderMine() {
    const box = $("mine"), party = d.getParty();
    if (!party) { box.hidden = true; box.innerHTML = ""; return; }
    const lead = party.leader === d.myId, reqs = lead ? party.requests ?? [] : [];
    box.hidden = false;
    box.innerHTML = `<h4>ปาร์ตี้ของฉัน (${party.members.length}/${PARTY_MAX})${party.settings ? ` · ${party.settings.approve ? "ต้องขอเข้า" : "รับอัตโนมัติ"} · ${party.settings.loot === "random" ? "แบ่งของเท่ากัน" : "ของเป็นของผู้ฆ่า"}` : ""}</h4>`
      + party.members.map((m) => `<div class="pf-mrow"><span class="pf-n">${m.id === party.leader ? "👑 " : ""}${esc(m.id === d.myId ? "คุณ" : m.name)} <small>Lv.${m.level || "?"}${m.map ? ` · ${esc(d.mapNameOf(m.map))}` : ""}${m.online ? "" : " · ออฟไลน์"}</small></span>${lead && m.id !== d.myId ? `<button class="pf-btn pf-sec pf-mini" data-kick="${esc(m.id)}">เตะ</button>` : ""}</div>`).join("")
      + (reqs.length ? `<h4 style="margin-top:6px">คำขอเข้าปาร์ตี้ (${reqs.length})</h4>` + reqs.map((r) => `<div class="pf-mrow"><span class="pf-n">${esc(r.name)} <small>Lv.${r.level}${Math.abs(r.level - myLv()) > PARTY_EXP_LEVEL_GAP ? ' · <span class="pf-far">แชร์ EXP ไม่ได้</span>' : ""}</small></span><button class="pf-btn pf-pri pf-mini" data-racc="${esc(r.id)}">รับ</button><button class="pf-btn pf-sec pf-mini" data-rdec="${esc(r.id)}">ปฏิเสธ</button></div>`).join("") : "");
  }
  function render(force = false) {
    const party = d.getParty(), lv = myLv(), qs = q.value.trim().toLowerCase(), myCh = getCurrentChannel();
    const sig = JSON.stringify([items, party, lv, qs, chMode, mapFilter, [...sentReq.keys()]]);
    if (!force && sig === sigLast) return;
    sigLast = sig;
    // ตัวเลือกแมพจากรายการจริง
    const maps = [...new Set(items.map((i) => (i.map ? parseRoom(i.map).map : "")).filter(Boolean))];
    const curOpt = mapSel.value;
    mapSel.innerHTML = `<option value="">ทุกแมพ</option>` + maps.map((m) => `<option value="${esc(m)}">${esc(d.mapNameOf(m))}</option>`).join("");
    mapSel.value = maps.includes(curOpt) ? curOpt : ""; mapFilter = mapSel.value;
    const L = items.filter((i) => (chMode === "all" || (i.ch ?? 1) === myCh) && (!mapFilter || (i.map && parseRoom(i.map).map === mapFilter)) && (!qs || i.leaderName.toLowerCase().includes(qs)));
    $("cnt").textContent = String(L.length);
    $("empty").hidden = L.length > 0;
    const groups = new Map<string, PartyListItem[]>();
    for (const it of L) { const k = it.map ? parseRoom(it.map).map : ""; groups.set(k, [...(groups.get(k) ?? []), it]); }
    $("list").innerHTML = [...groups].map(([m, arr]) => `<section class="pf-grp"><div class="pf-gh">${esc(m ? d.mapNameOf(m) : "ไม่ทราบแมพ")}<small>${arr.length} ปาร์ตี้ · ${chMode === "all" ? "ทุกช่อง" : `CH ${myCh}`}</small></div>` + arr.map((it) => {
      const [s, t] = stateOf(it), c = CLS_COLOR[it.cls ?? ""] ?? "#a67a22", letter = it.cls ? (CLASS_NAME as Record<string, string>)[it.cls]?.[0] ?? "?" : "?";
      const far = Math.abs(lv - it.leaderLevel) > PARTY_EXP_LEVEL_GAP, low = lv < it.range.min;
      return `<div class="pf-row"><div class="pf-av" style="--c:${c}">${esc(letter)}</div>
        <div class="pf-nm"><b>${esc(it.leaderName)}</b><span class="pf-lv ${low ? "low" : ""}">Lv.${it.leaderLevel}</span><small>${rangeText(it)}${far ? ' · <span class="pf-far">แชร์ EXP ไม่ได้</span>' : ""}</small></div>
        <div class="pf-mem"><span><svg class="pf-ic pf-gold"><use href="#pf-s-users"/></svg>${it.size}/${it.max}</span><div class="pf-pips ${it.size >= it.max ? "full" : ""}">${Array.from({ length: it.max }, (_, j) => `<i class="${j < it.size ? "f" : ""}"></i>`).join("")}</div></div>
        <div class="pf-loc"><i></i><span>${esc(m ? d.mapNameOf(m) : "")} · CH${it.ch ?? 1}</span></div>
        <button class="pf-act ${s}" data-join="${esc(it.id)}" ${["full", "lock", "sent"].includes(s) ? "disabled" : ""}>${s === "join" ? '<svg class="pf-ic"><use href="#pf-s-plus"/></svg>' : ""}${t}</button></div>`;
    }).join("") + `</section>`).join("");
    // ล่าง
    const lead = isLeader();
    if (party) {
      $("pst").textContent = lead ? "คุณเป็นหัวหน้า" : "อยู่ในปาร์ตี้";
      $("pc").textContent = `${party.members.length}/${PARTY_MAX}`;
      createBtn.textContent = lead && party.members.length <= 1 ? "ยุบปาร์ตี้" : "ออกจากปาร์ตี้"; createBtn.className = "pf-btn pf-sec";
      listme.checked = !!party.open; listme.disabled = !lead;
      if (party.settings && document.activeElement !== lmin && document.activeElement !== lmax) {
        loot.checked = party.settings.loot === "random"; auto.checked = !party.settings.approve;
        lmin.value = party.settings.lvMin ? String(party.settings.lvMin) : ""; lmax.value = party.settings.lvMax ? String(party.settings.lvMax) : "";
      }
      for (const i of [loot, auto, lmin, lmax]) i.disabled = !lead;
    } else {
      $("pst").textContent = "ยังไม่มีปาร์ตี้"; $("pc").textContent = `0/${PARTY_MAX}`;
      createBtn.textContent = "สร้างปาร์ตี้"; createBtn.className = "pf-btn pf-pri";
      for (const i of [loot, auto, lmin, lmax, listme]) i.disabled = false;
    }
    renderMine();
  }

  root.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === root) { close(); return; }
    const a = t.closest<HTMLElement>("[data-a]")?.dataset.a;
    if (a === "close") { close(); return; }
    if (a === "desc") { $("legend").classList.toggle("on"); return; }
    if (a === "refresh") { askList(); d.toast("อัปเดตรายชื่อแล้ว"); return; }
    if (a === "invite") {
      const name = q.value.trim();
      if (!name) { q.focus(); d.toast("พิมพ์ชื่อผู้เล่นที่จะเชิญก่อน"); return; }
      if (send({ t: "party_invite", name })) d.toast(`ส่งคำเชิญถึง ${name} แล้ว`);
      return;
    }
    if (a === "create") {
      const party = d.getParty();
      if (party) send({ t: "party_leave" });
      else { savePrefs(); send({ t: "party_create", settings: settings(), listed: listme.checked }); }
      return;
    }
    const join = t.closest<HTMLElement>("[data-join]")?.dataset.join;
    if (join) { const it = items.find((x) => x.id === join); if (it && send({ t: "party_join", id: join })) { if (it.approve) sentReq.set(join, Date.now()); render(true); } return; }
    const kick = t.closest<HTMLElement>("[data-kick]")?.dataset.kick;
    if (kick) { send({ t: "party_kick", id: kick }); return; }
    const racc = t.closest<HTMLElement>("[data-racc]")?.dataset.racc;
    if (racc) { send({ t: "party_req_accept", id: racc }); return; }
    const rdec = t.closest<HTMLElement>("[data-rdec]")?.dataset.rdec;
    if (rdec) { send({ t: "party_req_decline", id: rdec }); return; }
    const chb = t.closest<HTMLElement>("[data-c]");
    if (chb) { chMode = chb.dataset.c === "mine" ? "mine" : "all"; root.querySelectorAll('[data-k="chs"] button').forEach((b) => b.classList.toggle("on", b === chb)); render(true); }
  });
  q.addEventListener("input", () => render(true));
  mapSel.addEventListener("change", () => { mapFilter = mapSel.value; render(true); });
  for (const i of [loot, auto]) i.addEventListener("change", pushSettings);
  for (const i of [lmin, lmax]) i.addEventListener("change", pushSettings);
  listme.addEventListener("change", () => { savePrefs(); if (isLeader()) send({ t: "party_open", on: listme.checked }); });
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !root.hidden) { e.stopImmediatePropagation(); e.preventDefault(); close(); } };

  function open() {
    if (!root.hidden) return;
    root.hidden = false; d.onOpenChange?.(true); askList(); render(true);
    document.addEventListener("keydown", onKey, true);
    let tick = 0;
    timer = window.setInterval(() => { render(); if (++tick % 5 === 0) askList(); }, 1000);   // รายการรีเฟรชทุก 5 วิ
  }
  function close() {
    if (root.hidden) return;
    root.hidden = true; clearInterval(timer); timer = 0; document.removeEventListener("keydown", onKey, true); d.onOpenChange?.(false);
  }
  return {
    toggle(): boolean { if (root.hidden) open(); else close(); return !root.hidden; },
    isOpen: () => !root.hidden,
    refresh() { if (!root.hidden) render(); },
    setList(list: PartyListItem[]) { items = list; for (const it of list) if (it.requested) sentReq.delete(it.id); if (!root.hidden) render(true); },
    /** server ยืนยันส่งคำขอแล้ว */
    onRequested(id: string, name: string) { sentReq.set(id, Date.now()); d.toast(`ส่งคำขอเข้าปาร์ตี้ของ ${name} แล้ว รอหัวหน้ากดรับ`); if (!root.hidden) render(true); },
    onError() { sentReq.clear(); if (!root.hidden) { askList(); render(true); } },
    destroy() { close(); root.remove(); },
    el: root,
  };
}
export type PartyFinder = ReturnType<typeof createPartyFinder>;
