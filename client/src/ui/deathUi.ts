// หน้าต่างสลบ: เลือก "กลับเมือง" (ฟรี) หรือ "คืนชีพ" ที่เดิม (จ่ายเบี้ย) — ตรรกะแสดงผลล้วน ราคา/เบี้ยพอตัดสินที่ server จริง
import { REVIVE_ERROR_TH, type ReviveErrorCode } from "../../../shared/deathConfig";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";

export interface ReviveButtonView { label: string; sub: string; disabled: boolean }

/** ปุ่มคืนชีพ: ฟรี / จ่าย N เบี้ย / เบี้ยไม่พอ (กดไม่ได้ บอกว่าต้องใช้เท่าไหร่ และมีอยู่เท่าไหร่) */
export function reviveButtonView(cost: number, money: number, vipFree?: number): ReviveButtonView {
  const fmt = (n: number) => n.toLocaleString("en-US");
  if (cost <= 0 && vipFree !== undefined && vipFree > 0) return { label: "คืนชีพที่นี่", sub: `ฟรี (VIP เหลือ ${vipFree} ครั้งวันนี้) · ฟื้นทันทีที่เดิม`, disabled: false };
  if (cost <= 0) return { label: "คืนชีพที่นี่", sub: "ฟรี · ฟื้นทันทีที่เดิม", disabled: false };
  if (money < cost) return { label: "คืนชีพที่นี่", sub: `ต้องใช้ ${fmt(cost)} เบี้ย (มี ${fmt(money)}) · เบี้ยไม่พอ`, disabled: true };
  return { label: "คืนชีพที่นี่", sub: `${fmt(cost)} เบี้ย · ฟื้นทันทีที่เดิม`, disabled: false };
}

/** วินาทีที่เหลือก่อนกลับเมืองให้เอง (ขั้นต่ำ 0) */
export const autoLeftSec = (deadlineMs: number, nowMs: number): number => Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));

export const reviveErrorText = (code: ReviveErrorCode): string => REVIVE_ERROR_TH[code] ?? "คืนชีพไม่สำเร็จ";

export const newReviveReqId = (): string => `rv${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const R = "#ko.dk-ov";
/** หน้าต่างหมดสติตามต้นแบบ siam_death.html (2026-10-19) · ขอบเขต #ko.dk-ov คลาส dk- · เก็บพื้นมืดจาง ๆ (ตัวละครสลบ กดอย่างอื่นไม่ได้) */
const DK_CSS = `
${R}{--cream:#f9eed1;--card:#fff8e6;--ink:#3a1d12;--ink2:#7a5a40;--tan2:#b8935a;--rd:#7d1812;--rd2:#a5271f;--gold:#e8b84a;--gold2:#ffd97a;--goldd:#a67a22;color-scheme:light;
 --fh:Pridi,"Noto Serif Thai",Georgia,serif;--fb:Sarabun,"Noto Sans Thai",Tahoma,sans-serif;
 position:fixed;inset:0;z-index:var(--z-popup,10);display:grid;place-items:center;padding:8px max(8px,env(safe-area-inset-left,0px));background:rgba(20,4,4,.5);color:var(--ink);font:15px/1.45 var(--fb);text-align:left;animation:ko-in 400ms ease-out}
${R}[hidden]{display:none}
${R} *{box-sizing:border-box}
${R} button{margin:0;width:auto;max-width:none;height:auto;text-shadow:none;letter-spacing:normal;text-transform:none;-webkit-text-stroke:0;-webkit-tap-highlight-color:transparent;font-family:var(--fb)}
${R} button{font:inherit;color:inherit}
${R} .dk-stage{max-width:900px;margin:0 auto;position:relative}
${R} .dk-modal{--bw:72px;position:relative;border:var(--bw) solid transparent;filter:drop-shadow(0 10px 22px #0005);display:flex;flex-direction:column;height:min(640px,calc(100dvh - 84px));min-height:0}
${R} .dk-modal::after{content:"";position:absolute;inset:calc(-1*var(--bw));border:var(--bw) solid transparent;border-image:url(/ui/questbook2/frame.webp) 144 / var(--bw) round;pointer-events:none;z-index:5}
${R} .dk-in{position:relative;margin:calc(var(--bw)*-.5);border-radius:6px;background:var(--cream);overflow:hidden;flex:1;min-height:0;display:flex;flex-direction:column}
${R} .dk-hd{position:relative;flex:none;display:flex;align-items:center;gap:10px;padding:8px calc(var(--bw)*.62) 8px calc(var(--bw)*.62);min-height:56px;background:linear-gradient(180deg,#9a1c15,#7a130e);border-bottom:2px solid #5a0c08;box-shadow:inset 0 -2px 0 #c0392b55}
${R} .dk-ttl{font:700 26px/1 Pridi,serif;color:#fff3d0;text-shadow:0 2px 0 #4a0d09;white-space:nowrap}
${R} .dk-cur{margin-left:auto;display:flex;gap:8px;margin-right:46px}
${R} .dk-pill{display:inline-flex;align-items:center;gap:7px;padding:3px 16px 3px 10px;min-height:32px;border-radius:999px;background:#7a130e;border:2px solid #d8a14a;font:700 16px Pridi,serif;color:#fff3d0;font-variant-numeric:tabular-nums;box-shadow:inset 0 2px 4px #0006}
${R} .dk-pill svg,${R} .dk-pill .dk-ic{width:24px;height:24px;object-fit:contain;flex:none}
${R} .dk-x{z-index:6;position:absolute;right:calc(var(--bw)*.1);top:calc(var(--bw)*.08);width:40px;height:40px;border:0;padding:0;background:url(/ui/questbook2/close.webp) center/contain no-repeat;cursor:pointer;image-rendering:pixelated;filter:drop-shadow(0 3px 4px #0009);transition:transform .15s,filter .15s}
${R} .dk-x:hover{transform:scale(1.08) rotate(6deg);filter:brightness(1.15) drop-shadow(0 3px 4px #0009)}
@keyframes dkPulse{50%{transform:scale(1.25)}}
@keyframes dkGlow{50%{box-shadow:0 0 10px #ffd97a}}
${R} .dk-btn{cursor:pointer;white-space:nowrap;border-radius:9px;padding:0 18px;min-height:36px;font:700 14.5px Pridi,serif;border:2px solid var(--goldd);display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:.15s;background:linear-gradient(#fff6dc,#f0d48a);color:#6b2a14;box-shadow:0 2px 0 #a67a22aa}
${R} .dk-btn:hover{filter:brightness(1.06)}
${R} .dk-btn:active{transform:translateY(2px);box-shadow:none}
${R} .dk-btn.dk-pri{margin-left:auto;min-width:170px;min-height:40px;font-size:16px;border-color:var(--gold2);background:linear-gradient(#d23a2f,#8a1912);color:#fff3d0;box-shadow:0 3px 0 #3a0d09,0 0 14px #e8b84a55}
${R} .dk-btn[disabled]{cursor:not-allowed;filter:none;background:#e4d7b8;border-color:#cbb98c;color:#9a8a6a;box-shadow:none;transform:none}
${R} .dk-btn svg{width:16px;height:16px}
${R} button{font-family:var(--fb)}
${R} .dk-stage{max-width:460px}
${R} .dk-modal{height:auto;max-height:calc(100dvh - 40px)}
${R} .dk-x{display:none}
${R} .dk-in{overflow-y:auto}
${R} .dk-hd{flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:14px 16px 20px;gap:2px;background:radial-gradient(120% 140% at 50% 0,#c0332a,#7a130e 70%)}
${R} .dk-hd::after{content:"";position:absolute;left:0;right:0;top:100%;height:14px;z-index:2;background:radial-gradient(circle at 50% 0,#a5271f 0 9px,transparent 9.5px) 0 0/28px 14px repeat-x}
${R} .dk-sk{width:44px;height:44px}
${R} .dk-ttl{font:800 30px/1.2 var(--fh);color:#fff3d0;text-shadow:0 2px 0 #3a0d09}
${R} .dk-sub{font:600 14px var(--fb);color:#ffd97a}
${R} .dk-bd{padding:26px 18px 16px;display:flex;flex-direction:column;gap:12px;background:linear-gradient(#f9eed1d8,#f9eed1d8),var(--cream) url(/ui/questbook2/paper.webp) 0 0/360px 360px}
${R} .dk-why{border:2px dashed #b8935a;border-radius:12px;background:#fff8e6;text-align:center;padding:8px 12px}
${R} .dk-why small{display:block;font:600 12.5px var(--fb);color:var(--ink2)}
${R} .dk-why b{font:800 19px/1.4 var(--fh);color:var(--rd)}
${R} .dk-opt{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-height:64px;border-radius:14px;cursor:pointer;text-align:center;padding:8px 14px}
${R} .dk-opt b{font:800 19px/1.3 var(--fh)}
${R} .dk-opt span{font:600 13px var(--fb)}
${R} .dk-o1{border:2px solid #ffd97a;background:linear-gradient(#d23a2f,#8a1912);color:#fff3d0;box-shadow:0 3px 0 #3a0d09,0 5px 12px #0004;animation:dkGlow 2.4s infinite}
${R} .dk-o1 span{color:#ffe9a8}
${R} .dk-o1:hover{filter:brightness(1.1)}
${R} .dk-o2{border:2px solid #b8935a;background:linear-gradient(#fff6dc,#f0d995);color:#6b2a14;box-shadow:0 3px 0 #a67a22}
${R} .dk-o2 span{color:var(--ink2)}
${R} .dk-o2 em{font-style:normal;color:#a5271f;font-weight:800}
${R} .dk-o2[disabled]{filter:grayscale(.55) opacity(.7);cursor:not-allowed;box-shadow:none}
${R} .dk-cd{text-align:center;font:600 13.5px var(--fb);color:var(--ink2)}
${R} .dk-cd b{font:800 16px var(--fh);color:var(--rd)}
${R} .dk-pb{height:8px;border-radius:99px;background:#e0cd9c;overflow:hidden;border:1px solid #b8935a}
${R} .dk-pb i{display:block;height:100%;background:linear-gradient(90deg,#c0332a,#ffb23a);transition:width 1s linear}
@media(max-height:520px){
${R} .dk-modal{--bw:36px}
${R} .dk-hd{padding:6px 10px 14px;flex-direction:row;gap:10px}
${R} .dk-sk{width:26px;height:26px}
${R} .dk-ttl{font-size:19px}
${R} .dk-sub{font-size:12px}
${R} .dk-hd>div:last-child{text-align:left}
${R} .dk-stage{max-width:620px}
${R} .dk-bd{padding:16px 12px 8px;display:grid;grid-template-columns:1fr 1fr;gap:8px}
${R} .dk-why{grid-column:1/-1;padding:3px 8px}
${R} .dk-why b{font-size:15px;display:inline}
${R} .dk-why small{display:inline;margin-right:6px}
${R} .dk-opt{min-height:46px;padding:4px 8px}
${R} .dk-opt b{font-size:15px}
${R} .dk-opt span{font-size:11.5px}
${R} .dk-cd{grid-column:1/-1;font-size:12px}
${R} .dk-pb{display:none}
}
${R} .dk-stage{width:min(460px,100%);margin:0}
${R} .dk-opt{width:100%}
${R} .dk-opt span[hidden]{display:none}
${R} .dk-msg{margin:0;text-align:center;font:700 13px var(--fb);color:#b0281e}
@media(max-height:520px){${R} .dk-stage{width:min(620px,100%)} ${R} .dk-msg{grid-column:1/-1}}
@media(prefers-reduced-motion:reduce){${R},${R} .dk-o1{animation:none}}
`;

export interface DeathWindowDeps { send(m: ClientMsg): void; money(): number; enabled: boolean; now?: () => number }

/**
 * หน้าต่างสลบ (#ko ใน index.html): ปุ่ม "กลับเมือง" (ฟรี) + ปุ่ม "คืนชีพที่นี่" (เมื่อ server ส่ง revive_offer และเปิดหน้าต่างใหม่)
 * ปิดเองไม่ได้ — ปิดเมื่อ respawn / เข้าแมพใหม่ เท่านั้น · server ตัดสินราคา/เบี้ยพอ/หักเบี้ยทั้งหมด ที่นี่แค่แสดงผลและส่งความตั้งใจ
 */
export function bindDeathWindow(d: DeathWindowDeps) {
  const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  if (!document.getElementById("dk-css")) { const s = document.createElement("style"); s.id = "dk-css"; s.textContent = DK_CSS; document.head.appendChild(s); }
  const ko = el("ko"), town = el<HTMLButtonElement>("ko-town"), revive = el<HTMLButtonElement>("ko-revive"), msg = el("ko-msg"), timer = el("ko-timer"), pb = el("ko-pb");
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const now = d.now ?? (() => Date.now());
  let offer: { cost: number; deadline: number; total: number; vipFree?: number; pkTown?: boolean; noRev?: string } | null = null, tick = 0, req: string | null = null;
  const stop = () => { clearInterval(tick); tick = 0; offer = null; req = null; revive.hidden = true; el("ko-town-sub").hidden = true; msg.hidden = true; timer.hidden = true; if (pb) pb.hidden = true; };
  const paint = () => {
    if (!offer) return;
    const v = offer.noRev ? { label: "คืนชีพที่นี่", sub: offer.noRev, disabled: true } : offer.pkTown ? { label: "คืนชีพที่นี่", sub: "ตายจาก PK ครบ 3 ครั้ง · ต้องกลับเมือง", disabled: true } : reviveButtonView(offer.cost, d.money(), offer.vipFree);   // ตายจาก PK ครบ 3 ครั้ง (2026-10-31)
    el("ko-revive-label").textContent = v.label; el("ko-revive-sub").innerHTML = esc(v.sub).replace("เบี้ยไม่พอ", "<em>เบี้ยไม่พอ</em>");
    revive.disabled = v.disabled || req !== null;
    const left = autoLeftSec(offer.deadline, now());
    timer.innerHTML = `ไม่เลือกภายใน <b>${left}</b> วิ จะกลับเมืองให้อัตโนมัติ`;
    const bar = pb?.querySelector<HTMLElement>("i"); if (bar) bar.style.width = `${Math.max(0, Math.min(100, ((offer.deadline - now()) / offer.total) * 100))}%`;
  };
  town.onclick = () => { town.disabled = true; revive.disabled = true; d.send({ t: "revive" }); };
  revive.onclick = () => {
    if (!offer || req) return;
    req = newReviveReqId(); msg.hidden = true; revive.disabled = true; town.disabled = true;   // กดซ้ำ = ไม่ส่งซ้ำ (รอผลก่อน) · ปิดปุ่มกลับเมืองจนได้ผล (กันเสียเบี้ยแล้วถูกส่งกลับเมือง · ตรวจบั๊ก 2026-11-15)
    d.send({ t: "revive_paid", reqId: req });
  };
  return {
    knockedOut(cause: string) { stop(); el("ko-cause").textContent = cause; ko.hidden = false; town.disabled = false; town.focus(); },
    hide() { ko.hidden = true; stop(); },
    onMsg(m: Extract<ServerMsg, { t: "revive_offer" | "revive_ok" | "revive_error" }>) {
      if (!d.enabled) return;
      if (m.t === "revive_offer") {
        stop(); offer = { cost: m.cost, deadline: now() + m.autoMs, total: Math.max(1, m.autoMs), vipFree: m.vipFree, pkTown: !!m.pkTown, noRev: m.noRev };   // noRev = สระอโนดาต ฟื้นที่เดิมไม่ได้
        el("ko-town-sub").hidden = false; revive.hidden = false; timer.hidden = false; if (pb) pb.hidden = false;
        paint(); tick = window.setInterval(paint, 500);
      } else if (m.t === "revive_error") { req = null; town.disabled = false; msg.textContent = reviveErrorText(m.code); msg.hidden = false; paint(); }
      else { req = null; msg.hidden = true; }   // revive_ok: respawn มาถึงแล้วหน้าต่างปิดเอง
    },
  };
}
