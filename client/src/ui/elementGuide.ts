// หน้าธาตุ (ผู้ใช้สั่ง 2026-10-23 · ตามแพ็ก elements_pack: 3 แท็บ ธาตุ / แพ้ชนะ / คอมโบ) · เปิดจากปุ่ม "ธาตุ" ในเมนูเพิ่มเติม → เหตุการณ์ open-element-guide
// แสดงอย่างเดียว · ตัวเลขทุกตัวอ่านจาก shared/elementConfig.ts (ตาราง/คอมโบ/บอส) และ MOBS (จำนวนมอน/บอสโลกต่อธาตุ) — ไม่ใช้ค่าที่พิมพ์ไว้ในเดโม
// คลาสทั้งหมดขึ้นต้น eg- กันชน CSS ของเกม · กรอบ/ปุ่มปิดชุดเดียวกับบอสโลก (ไฟล์เหมือนกัน) · ลูกแก้วธาตุ /ui/element/orb_<ธาตุ>.webp
import { BURN_MS, BURN_PCT, COMBO_MUL, COMBO_OF, CRYSTALLIZE_CD_MS, CRYSTALLIZE_RADIUS, CRYSTALLIZE_SHIELD_MS, CRYSTALLIZE_SHIELD_PCT, type ComboKind, ECLIPSE_BLAST_RADIUS, ELEMENTS, type Element, FREEZE_COOLDOWN_MS, FREEZE_MAGIC_BONUS, FREEZE_MS, LAVA_ATK_DEBUFF, LEADER, MATCHUP, MUL_MAX, MUL_MIN, WILDFIRE_RADIUS, AURA_MS, MAX_AURAS } from "../../../shared/elementConfig";
import { ELEMENT_NAME } from "../../../shared/elementScroll";
import { MOBS } from "../../../shared/game";
import { WB_MOBS } from "../../../shared/worldBoss";

const P = "/ui/worldboss/pack/";
const img = (el: Element) => `/ui/element/orb_${el}.webp`;
const EN: Record<Element, string> = { fire: "Fire", water: "Water", wind: "Wind", earth: "Earth", light: "Light", dark: "Dark" };
const COL: Record<Element, string> = { fire: "#ff4a2a", water: "#3b9cff", wind: "#3fd16a", earth: "#ff9a1a", light: "#f5c542", dark: "#b050ff" };
const fmt = (n: number) => n.toLocaleString("en-US");
const sec = (ms: number) => `${+(ms / 1000).toFixed(1)} วิ`;
const pct = (x: number) => `${+(x * 100).toFixed(1)}%`;
const x = (v: number) => `×${+v.toFixed(2)}`;
const M = (a: Element | "none", b: Element | "none") => (a === "none" || b === "none" ? 1 : Math.min(MUL_MAX, Math.max(MUL_MIN, MATCHUP[a][b])));
const BEAT: Partial<Record<Element, Element>> = Object.fromEntries(ELEMENTS.flatMap((a) => ELEMENTS.filter((b) => a !== b && MATCHUP[a][b] > 1 && MATCHUP[a][b] < MUL_MAX).map((b) => [a, b])));

interface Cb { kind: ComboKind; pairs: [Element, Element][]; n: string; en: string; d: string; bd: string }
const CB_TXT: Record<ComboKind, { n: string; en: string; d: () => string; bd: () => string }> = {
  vaporize: { n: "ระเหย", en: "Vaporize", d: () => `ฮิตนั้น ${x(COMBO_MUL.vaporize)}`, bd: () => `บอส ${x(LEADER.comboMul.vaporize ?? COMBO_MUL.vaporize)}` },
  freeze: { n: "แช่แข็ง", en: "Freeze", d: () => `มอนขยับ ตี และร่ายไม่ได้ ${sec(FREEZE_MS)} · รับดาเมจเวท +${pct(FREEZE_MAGIC_BONUS)} · ติดซ้ำได้ทุก ${sec(FREEZE_COOLDOWN_MS)}`, bd: () => (LEADER.canFreeze ? "บอสโดนแช่ได้" : "บอสไม่โดนแช่") },
  wildfire: { n: "ไฟลามทุ่ง", en: "Wildfire", d: () => `ไหม้ ${sec(BURN_MS)} (กินเลือด ${pct(BURN_PCT)} ต่อวิ) และไฟลามไปมอนทุกตัวในรัศมี ${WILDFIRE_RADIUS} ช่อง`, bd: () => `บอสไหม้เบาลง ${Math.round(1 / LEADER.burnDamageMul)} เท่า · บอสโลกไม่โดน` },
  lava: { n: "ลาวา", en: "Lava", d: () => `ไหม้ ${sec(BURN_MS)} + พลังโจมตีมอน −${pct(LAVA_ATK_DEBUFF)}`, bd: () => "เหมือนกัน · บอสโลกไม่โดนไหม้" },
  crystallize: { n: "ผลึกศิลา", en: "Crystallize", d: () => `ตัวเองและเพื่อนปาร์ตี้ในรัศมี ${CRYSTALLIZE_RADIUS} ช่อง ได้โล่ ${pct(CRYSTALLIZE_SHIELD_PCT)} ของเลือดสูงสุด ${sec(CRYSTALLIZE_SHIELD_MS)} ดูดซับดาเมจจากมอน (ไม่กันดาเมจ PK) · จุดได้ทุก ${sec(CRYSTALLIZE_CD_MS)}`, bd: () => "เหมือนกัน" },
  eclipse: { n: "สุริยุปราคา", en: "Eclipse", d: () => `ฮิตนั้น ${x(COMBO_MUL.eclipse)} + ระเบิดใส่มอนตัวอื่นในรัศมี ${ECLIPSE_BLAST_RADIUS} ช่อง`, bd: () => `บอส ${x(LEADER.comboMul.eclipse ?? COMBO_MUL.eclipse)}` },
};
const CB: Cb[] = (() => {
  const by = new Map<ComboKind, [Element, Element][]>();
  for (const [k, kind] of Object.entries(COMBO_OF)) { const [a, b] = k.split("+") as [Element, Element]; by.set(kind, [...(by.get(kind) ?? []), [a, b]]); }
  return (["vaporize", "freeze", "wildfire", "lava", "crystallize", "eclipse"] as ComboKind[]).filter((k) => by.has(k)).map((k) => ({ kind: k, pairs: by.get(k)!, n: CB_TXT[k].n, en: CB_TXT[k].en, d: CB_TXT[k].d(), bd: CB_TXT[k].bd() }));
})();
const comboOf = (h: Element | "none", a: Element | "none"): Cb | null => (h === "none" || a === "none" || h === a ? null : CB.find((c) => c.pairs.some(([p, q]) => (p === h && q === a) || (p === a && q === h))) ?? null);
/** จำนวนมอนต่อธาตุ (ไม่นับหุ่นซ้อม/บอสโลก) + ชื่อบอสโลกธาตุนั้น */
const mobInfo = (el: Element) => {
  const all = Object.entries(MOBS).filter(([id, m]) => m.element === el && !m.dummy && !id.startsWith("gs_"));   // gs_ = ศึกชิงเมือง (ทหารยาม/ประตู)
  return { mobs: all.filter(([id]) => !WB_MOBS.includes(id)).length, boss: all.filter(([id]) => WB_MOBS.includes(id)).map(([, m]) => m.name.replace(/\s*\(.*\)$/, "")).join(", ") };
};

const KR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'%3E%3Cg fill='none' stroke='%23b5832a' stroke-opacity='.16' stroke-width='1.2'%3E%3Cpath d='M28 6c4 8 4 14 0 22-4-8-4-14 0-22zM28 28c4 8 4 14 0 22-4-8-4-14 0-22zM6 28c8-4 14-4 22 0-8 4-14 4-22 0zM28 28c8-4 14-4 22 0-8 4-14 4-22 0z'/%3E%3C/g%3E%3C/svg%3E")`;
const CSS = `
#egwin{--lac:#7a1420;--gold:#e0b050;--gold2:#ffe9a8;--gold3:#b5832a;--ink:#3a1d12;--ink2:#7a5238;--ui:"Sarabun","Noto Sans Thai",system-ui,sans-serif;--orn:"Pridi","Sarabun",serif;--kr:${KR};
 position:fixed;inset:0;z-index:9000;background:rgba(10,3,5,.62);font:400 14px var(--ui);color:var(--ink);-webkit-font-smoothing:antialiased}
#egwin[hidden]{display:none}
#egwin *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
#egwin button{font:inherit;cursor:pointer;color:inherit}
#egwin p,#egwin h3,#egwin ul{margin:0}
#egwin .eg-win{position:fixed;left:50%;top:50%;translate:-50% -48%;width:min(1000px,calc(100vw - 8px));height:min(680px,calc(100dvh - 8px));--bw:72px;animation:eg-in .45s cubic-bezier(.2,1.2,.4,1) both}
@keyframes eg-in{from{opacity:0;scale:.94}}
@media(max-width:780px){#egwin .eg-win{--bw:56px}}
#egwin .eg-modal{position:absolute;inset:0;border:var(--bw) solid transparent;filter:drop-shadow(0 10px 26px #000a);display:flex;flex-direction:column;min-height:0}
#egwin .eg-modal::after{content:"";position:absolute;inset:calc(-1*var(--bw));border:var(--bw) solid transparent;border-image:url(${P}frame.png) 144 / var(--bw) round;pointer-events:none;z-index:5}
#egwin .eg-mi{position:relative;margin:calc(var(--bw)*-.5);border-radius:6px;background:#f9eed1;overflow:hidden;flex:1;min-height:0;display:flex;flex-direction:column}
#egwin .eg-hd{position:relative;flex:none;display:flex;align-items:center;gap:10px;padding:8px calc(var(--bw)*.62);min-height:56px;background:linear-gradient(180deg,#9a1c15,#7a130e);border-bottom:2px solid #5a0c08;box-shadow:inset 0 -2px 0 #c0392b55}
#egwin .eg-ttl{font:700 26px/1 var(--orn);color:#fff3d0;text-shadow:0 2px 0 #4a0d09;white-space:nowrap;margin-right:auto}
#egwin .eg-ttl small{font:600 11px var(--ui);letter-spacing:.3em;color:#f0c080;margin-left:10px;text-transform:uppercase}
#egwin .eg-x{z-index:6;position:absolute;right:calc(var(--bw)*.1);top:calc(var(--bw)*.08);width:40px;height:40px;border:0;padding:0;background:url(${P}close.png) center/contain no-repeat;filter:drop-shadow(0 3px 4px #0009);transition:transform .15s,filter .15s}
#egwin .eg-x:hover{transform:scale(1.08) rotate(6deg);filter:brightness(1.15) drop-shadow(0 3px 4px #0009)}
#egwin .eg-bd{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:12px;padding:12px calc(var(--bw)*.5) 14px;background:var(--kr),linear-gradient(180deg,#fbf1d6,#f0dfb4);color:var(--ink);scrollbar-width:thin;scrollbar-color:#b5832a #0000}
#egwin .eg-top{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;flex:none}
#egwin .eg-t4{border:2px solid #b5832a;border-radius:12px;padding:6px 2px;min-height:44px;font:800 15px var(--ui);color:var(--ink2);background:linear-gradient(#fffaf0,#f1dfb2);box-shadow:inset 0 -2px 0 #dcc283}
#egwin .eg-t4.on{background:linear-gradient(#c42a3a,#7a1420 70%,#4a0a12);color:#fff3d0;border-color:var(--gold);box-shadow:0 3px 0 #2a0508}
#egwin .eg-sec{display:none;flex-direction:column;gap:12px}#egwin .eg-sec.on{display:flex}
#egwin .eg-tabs{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;flex:none}
#egwin .eg-tb{position:relative;display:grid;justify-items:center;gap:2px;border:2px solid #c9a25a;border-radius:14px;padding:6px 2px 4px;background:linear-gradient(#fffaf0,#f5e6c2);box-shadow:inset 0 -2px 0 #e0c88e;font:800 13px var(--ui);color:var(--ink2);min-height:44px;transition:translate .15s}
#egwin .eg-tb img{width:min(54px,100%);aspect-ratio:1;object-fit:contain;filter:drop-shadow(0 2px 2px #0005)}
#egwin .eg-tb.on{border-color:var(--lac);background:linear-gradient(#fff3cf,#f6d58a);color:var(--lac);box-shadow:0 0 0 2px var(--gold),0 0 14px color-mix(in srgb,var(--ec) 70%,transparent);translate:0 -2px}
#egwin .eg-tb .eg-mk{position:absolute;right:-4px;top:-6px;font:800 10px var(--ui);background:var(--lac);color:var(--gold2);border:1.5px solid var(--gold);border-radius:99px;padding:0 6px}
#egwin .eg-rt2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}
#egwin .eg-pn{position:relative;border:2px solid #c9a25a;border-radius:16px;padding:12px;background:#fff7e0cc;min-width:0}
#egwin .eg-pn h3{font:700 17px var(--orn);color:var(--lac);margin-bottom:8px;display:flex;align-items:center;gap:8px}#egwin .eg-pn h3::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,#b5832a99,transparent)}
#egwin .eg-hero{display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center}
#egwin .eg-big{position:relative;width:clamp(96px,22vw,132px);aspect-ratio:1}
#egwin .eg-big::before{content:"";position:absolute;inset:-18%;border-radius:50%;background:conic-gradient(from 0deg,transparent,color-mix(in srgb,var(--ec) 75%,transparent),transparent 30%,color-mix(in srgb,var(--ec) 55%,transparent) 55%,transparent 80%);filter:blur(7px);animation:eg-spin 7s linear infinite}
@keyframes eg-spin{to{rotate:360deg}}
#egwin .eg-big img{position:relative;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 5px 6px #0006);animation:eg-fl 4s ease-in-out infinite}
@keyframes eg-fl{50%{translate:0 -4px}}
#egwin .eg-nm{font:700 clamp(26px,5vw,34px)/1.05 var(--orn);color:var(--lac)}#egwin .eg-en{font:800 12px var(--ui);letter-spacing:.28em;color:var(--ink2);text-transform:uppercase}
#egwin .eg-lvt{font:800 14px var(--ui);color:var(--ink2);margin-top:4px}#egwin .eg-lvt b{color:var(--lac)}
#egwin .eg-ds{font:600 15px/1.45 var(--ui);color:var(--ink);margin:10px 0 4px}
#egwin .eg-vs{display:grid;gap:6px;margin-top:8px}
#egwin .eg-vs div{display:flex;align-items:center;gap:8px;border-radius:10px;padding:4px 10px;font:800 14px var(--ui);border:1.5px solid}
#egwin .eg-vs img{width:28px;height:28px}#egwin .eg-vs .w{background:#e4f6e0;border-color:#5fa855;color:#245a1c}#egwin .eg-vs .l{background:#fbe1dc;border-color:#d0594a;color:#8a1f14}#egwin .eg-vs .m{background:#efe3ff;border-color:#9a6ad8;color:#4a2a8a}#egwin .eg-vs b{margin-left:auto;font-variant-numeric:tabular-nums}
#egwin .eg-wh{position:relative;width:min(100%,330px);aspect-ratio:1;margin:0 auto}
#egwin .eg-wh svg{position:absolute;inset:0;width:100%;height:100%}
#egwin .eg-nd{position:absolute;width:21%;aspect-ratio:1;translate:-50% -50%;border-radius:50%;padding:0;border:0;background:none;transition:scale .2s}
#egwin .eg-nd img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 3px 3px #0006)}#egwin .eg-nd.sm{width:17%}
#egwin .eg-nd.on{scale:1.22;z-index:2}#egwin .eg-nd.on::after{content:"";position:absolute;inset:-9%;border-radius:50%;border:3px solid var(--lac);box-shadow:0 0 14px var(--ec);animation:eg-pu 1.4s ease-in-out infinite}@keyframes eg-pu{50%{scale:1.1;opacity:.5}}
#egwin .eg-nd.dim{opacity:.55}#egwin .eg-nd.ra{outline:3px solid #3fbf6a;outline-offset:2px}#egwin .eg-nd.rl{outline:3px solid #d0594a;outline-offset:2px}
#egwin .eg-lg{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;font:700 12px var(--ui);color:var(--ink2);margin-top:6px}#egwin .eg-lg i{display:inline-block;width:18px;height:3px;border-radius:2px;vertical-align:middle;margin-right:4px}
#egwin .eg-mx{display:grid;grid-template-columns:34px repeat(6,minmax(0,1fr));gap:3px;align-items:center;font:800 13px var(--ui)}
#egwin .eg-mx img{width:100%;max-width:34px;aspect-ratio:1;object-fit:contain;justify-self:center}
#egwin .eg-mx .eg-c{border-radius:8px;min-height:38px;display:grid;place-items:center;font-variant-numeric:tabular-nums;border:1.5px solid #0002;color:var(--ink);background:#efe5cc;transition:scale .12s}
#egwin .eg-mx .eg-c.w{background:#bfe8b4;color:#1d5a14;border-color:#5fa855}#egwin .eg-mx .eg-c.l{background:#f6c9c1;color:#8a1f14;border-color:#d0594a}#egwin .eg-mx .eg-c.g{background:#ffe08a;color:#6a3a00;border-color:#d8a14a}
#egwin .eg-mx .eg-c.on{outline:3px solid var(--lac);scale:1.1;z-index:1;position:relative}
#egwin .eg-mx .eg-h{text-align:center}
#egwin .eg-dm{display:flex;align-items:center;gap:12px;border-radius:14px;padding:10px 14px;background:#2a0610;border:2px solid var(--gold);color:#fff3d0}
#egwin .eg-dm img{width:40px;height:40px}#egwin .eg-dm .n{font:700 34px/1 var(--orn);font-variant-numeric:tabular-nums;text-shadow:0 0 14px currentColor}#egwin .eg-dm .n i{font-style:normal;font-size:.6em;margin-left:4px}#egwin .eg-dm small{display:block;font:700 13px var(--ui);color:#f6dcb0}
#egwin .eg-nt{display:grid;gap:4px;font:600 13px/1.4 var(--ui);color:var(--ink2);list-style:none;padding:0}#egwin .eg-nt li{padding-left:16px;position:relative}#egwin .eg-nt li::before{content:"◆";position:absolute;left:0;color:var(--gold3);font-size:10px;top:3px}
#egwin .eg-ch{display:flex;flex-wrap:wrap;gap:6px}#egwin .eg-ch button{display:inline-flex;align-items:center;gap:5px;border:2px solid #c9a25a;border-radius:999px;padding:3px 10px 3px 4px;font:800 13px var(--ui);color:var(--ink2);background:#fffaf0;min-height:38px}#egwin .eg-ch button img{width:26px;height:26px}#egwin .eg-ch button.on{background:var(--lac);color:#fff3d0;border-color:var(--gold)}
#egwin .eg-lab{font:800 13px var(--ui);color:var(--ink2);margin-bottom:4px}
#egwin .eg-cb{display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:center;border:2px solid #c9a25a;border-radius:12px;padding:8px 10px;background:#fffaf0cc}
#egwin .eg-cb .ic{display:flex;align-items:center}#egwin .eg-cb .ic img{width:34px;height:34px}#egwin .eg-cb .ic img+img{margin-left:-6px}#egwin .eg-cb b{font:700 17px var(--orn);color:var(--lac)}#egwin .eg-cb p{font:600 13px/1.4 var(--ui);color:var(--ink2)}#egwin .eg-cb p em{font-style:normal;color:#8a3a00;font-weight:800}
#egwin .eg-cb.act{border-color:var(--lac);box-shadow:0 0 0 2px var(--gold),0 0 16px #ffcf6a88}
#egwin .eg-res2{border-radius:12px;padding:8px 12px;font:700 14px/1.45 var(--ui);background:#efe5cc;border:1.5px solid #b5832a;color:var(--ink)}#egwin .eg-res2 b{color:var(--lac)}
@media(max-width:780px){#egwin .eg-rt2{grid-template-columns:minmax(0,1fr)}#egwin .eg-bd{padding-block:10px 12px}#egwin .eg-tb{font-size:12px}}
@media(orientation:landscape) and (max-height:560px){#egwin .eg-win{width:calc(100vw - 8px);height:calc(100dvh - 8px);--bw:40px}#egwin .eg-rt2{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}#egwin .eg-hd{min-height:42px;padding-block:3px}#egwin .eg-ttl{font-size:20px}#egwin .eg-big{width:84px}#egwin .eg-tb img{width:36px}#egwin .eg-tb{padding:3px 2px}#egwin .eg-bd{padding-block:8px}#egwin .eg-nm{font-size:24px}#egwin .eg-wh{width:min(100%,230px)}#egwin .eg-bd .eg-pn{padding:8px}}
@media(max-width:450px){#egwin .eg-hd{gap:6px}#egwin .eg-ttl small{display:none}#egwin .eg-t4{font-size:14px}#egwin .eg-mx{grid-template-columns:26px repeat(6,minmax(0,1fr));gap:2px}#egwin .eg-mx .eg-c{min-height:34px;font-size:11px;padding:0}#egwin .eg-ch button{font-size:12px;padding:2px 8px 2px 3px;min-height:34px}#egwin .eg-ch button img{width:22px;height:22px}}
@media(prefers-reduced-motion:reduce){#egwin *{animation-duration:.01s!important}}
`;

const HTML = `<div class="eg-win" role="dialog" aria-label="ธาตุ"><div class="eg-modal"><div class="eg-mi">
 <div class="eg-hd"><div class="eg-ttl">ธาตุ<small>ELEMENTS</small></div></div>
 <div class="eg-bd">
  <div class="eg-top"></div>
  <div class="eg-sec" data-s="0"><div class="eg-tabs"></div><div class="eg-rt2"><div class="eg-pn"><h3>วงจรธาตุ</h3><div class="eg-wh"></div><div class="eg-lg"><span><i style="background:#3fbf6a"></i>ชนะ ${x(MATCHUP.fire.earth)}</span><span><i style="background:#9a6ad8"></i>แสง⇄มืด ${x(MATCHUP.light.dark)}</span></div></div><div class="eg-pn eg-dt"></div></div></div>
  <div class="eg-sec" data-s="1"><div class="eg-pn"><h3>ตารางแพ้ชนะ <small style="font:700 12px var(--ui);color:var(--ink2)">แตะช่องเพื่อดูตัวอย่าง</small></h3><div class="eg-mx"></div></div><div class="eg-dm eg-dm1"></div><div class="eg-pn"><h3>กฎที่ควรรู้</h3><ul class="eg-nt">
   <li>วงชนะ: ไฟ › ดิน › ลม › น้ำ › ไฟ</li><li>แสงกับมืดชนะกันเอง ${x(MATCHUP.light.dark)} ส่วนธาตุพื้นฐานตีแสงหรือมืด ${x(MATCHUP.fire.light)}</li><li>ตัวคูณรวมถูกบีบไว้ในช่วง ${MUL_MIN}–${MUL_MAX}</li>
   <li>ธาตุที่ใช้: ธาตุของสกิลก่อน ถ้าไม่มีใช้ธาตุอาวุธ ถ้าไม่มีทั้งคู่คือไร้ธาตุ (ดาเมจปกติ)</li><li>PvP / ดวล / ช่อง PK ไม่ใช้ระบบธาตุ · ชุดเกราะยังไม่มีธาตุ</li></ul></div></div>
  <div class="eg-sec" data-s="2"><div class="eg-pn"><h3>ลองตีดู</h3><div class="eg-lab">ธาตุที่ตี</div><div class="eg-ch" data-k="hit"></div><div class="eg-lab" style="margin-top:8px">ออร่าล่าสุดบนมอน</div><div class="eg-ch" data-k="aur"></div><div class="eg-lab" style="margin-top:8px">ธาตุของมอน</div><div class="eg-ch" data-k="mob"></div><div class="eg-lab" style="margin-top:8px">ชนิดมอน</div><div class="eg-ch" data-k="kind"></div><div class="eg-dm eg-dm2" style="margin-top:10px"></div><div class="eg-res2" style="margin-top:8px"></div></div>
   <div class="eg-pn"><h3>ออร่า</h3><ul class="eg-nt"><li>ตีด้วยธาตุไหน มอนติดออร่าธาตุนั้น ${sec(AURA_MS)} ตีซ้ำต่อเวลา</li><li>มอนมีได้หลายออร่า ธาตุละ 1 สูงสุด ${MAX_AURAS}</li><li>ไร้ธาตุไม่ติดออร่า ดาเมจไหม้และแรงระเบิดก็ไม่ทิ้งออร่า</li><li>ธาตุเดียวกันไม่เกิดคอมโบ ถ้ามีหลายออร่า จับคู่กับออร่าที่ติดล่าสุด</li></ul></div>
   <div class="eg-pn"><h3>คอมโบทั้งหมด</h3><div style="display:grid;gap:8px" class="eg-cbl"></div></div></div>
 </div>
</div></div><button type="button" class="eg-x" aria-label="ปิด"></button></div>`;

const TAB = ["ธาตุ", "แพ้ชนะ", "คอมโบ"];
const POS: Record<Element, [number, number]> = { fire: [50, 12], earth: [88, 50], wind: [50, 88], water: [12, 50], light: [39, 50], dark: [61, 50] };
type Sel = Element | "none";

export function openElementGuide(d: { weaponEl: () => Element | null }): void {
  if (!document.getElementById("eg-css")) { const s = document.createElement("style"); s.id = "eg-css"; s.textContent = CSS; document.head.appendChild(s); }
  if (!document.getElementById("dg-font")) { const l = document.createElement("link"); l.id = "dg-font"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Pridi:wght@500;600;700&family=Sarabun:wght@400;500;600;700;800&display=swap"; document.head.appendChild(l); }
  let ov = document.getElementById("egwin");
  if (ov && !ov.hidden) { ov.hidden = true; return; }   // กดปุ่มซ้ำ = ปิด
  const fresh = !ov;
  if (!ov) { ov = document.createElement("div"); ov.id = "egwin"; ov.innerHTML = HTML; document.body.appendChild(ov); }
  const root = ov, $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!, $$ = (s: string) => Array.from(root.querySelectorAll<HTMLElement>(s));
  const mine = d.weaponEl();
  let tab = 0, sel: Element = mine ?? "fire", cell: [number, number] = [ELEMENTS.indexOf(sel), ELEMENTS.indexOf(BEAT[sel] ?? "earth")];
  let hit: Sel = mine ?? "fire", aur: Sel = "water", mob: Sel = "earth", kind = 0;

  const top = () => { $(".eg-top").innerHTML = TAB.map((t, i) => `<button type="button" class="eg-t4${i === tab ? " on" : ""}" data-i="${i}">${t}</button>`).join(""); $$(".eg-t4").forEach((b) => { b.onclick = () => { tab = +b.dataset.i!; show(); }; }); };
  const show = () => { top(); $$(".eg-sec").forEach((s) => s.classList.toggle("on", s.dataset.s === String(tab))); $(".eg-bd").scrollTop = 0; if (tab === 0) { tabs(); detail(); mark(); } if (tab === 1) matrix(); if (tab === 2) sim(); };
  // แท็บธาตุ: วงจร + ปุ่ม 6 ธาตุ + รายละเอียด
  const wheel = () => {
    let h = '<svg viewBox="0 0 100 100"><defs><marker id="eg-a" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L6 3L0 6z" fill="#3fbf6a"/></marker><marker id="eg-m" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L6 3L0 6z" fill="#9a6ad8"/></marker></defs>';
    for (const [a, b] of Object.entries(BEAT) as [Element, Element][]) {
      const [x1, y1] = POS[a], [x2, y2] = POS[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      h += `<line x1="${x1 + ux * 13}" y1="${y1 + uy * 13}" x2="${x1 + ux * (L - 13)}" y2="${y1 + uy * (L - 13)}" stroke="#3fbf6a" stroke-width="2.2" stroke-linecap="round" marker-end="url(#eg-a)"/>`;
    }
    h += '<line x1="47" y1="50" x2="53" y2="50" stroke="#9a6ad8" stroke-width="2.2" marker-start="url(#eg-m)" marker-end="url(#eg-m)"/></svg>';
    for (const e of ELEMENTS) { const p = POS[e]; h += `<button type="button" class="eg-nd${e === "light" || e === "dark" ? " sm" : ""}" data-id="${e}" style="left:${p[0]}%;top:${p[1]}%;--ec:${COL[e]}" aria-label="${ELEMENT_NAME[e]}"><img src="${img(e)}" alt=""></button>`; }
    $(".eg-wh").innerHTML = h;
    $$(".eg-wh .eg-nd").forEach((b) => { b.onclick = () => { sel = b.dataset.id as Element; tabs(); detail(); mark(); }; });
  };
  const mark = () => $$(".eg-wh .eg-nd").forEach((b) => { const id = b.dataset.id as Element, m = id === sel ? 1 : M(sel, id); b.classList.toggle("on", id === sel); b.classList.toggle("ra", id !== sel && m > 1); b.classList.toggle("rl", id !== sel && m < 1); b.classList.toggle("dim", id !== sel && m === 1); });
  const tabs = () => { $(".eg-tabs").innerHTML = ELEMENTS.map((e) => `<button type="button" class="eg-tb${e === sel ? " on" : ""}" data-id="${e}" style="--ec:${COL[e]}"><img src="${img(e)}" alt="">${ELEMENT_NAME[e]}${e === mine ? '<span class="eg-mk">อาวุธ</span>' : ""}</button>`).join(""); $$(".eg-tabs .eg-tb").forEach((b) => { b.onclick = () => { sel = b.dataset.id as Element; tabs(); detail(); mark(); }; }); };
  const detail = () => {
    const info = mobInfo(sel), w: [Element, number][] = [], g: [Element, number][] = [], l: [Element, number][] = [];
    for (const id of ELEMENTS) { if (id === sel) continue; const m = MATCHUP[sel][id]; if (m >= MUL_MAX) g.push([id, m]); else if (m > 1) w.push([id, m]); else if (m < 1) l.push([id, m]); }
    const row = (c: string, id: Element, m: number) => `<div class="${c}"><img src="${img(id)}" alt="">ตีมอน ${ELEMENT_NAME[id]}<b>${x(m)}</b></div>`;
    const rows = w.map(([i, m]) => row("w", i, m)).join("") + g.map(([i, m]) => row("m", i, m)).join("") + l.map(([i, m]) => row("l", i, m)).join("");
    const cb = CB.filter((c) => c.pairs.some((p) => p.includes(sel))).map((c) => { const pr = c.pairs.find((p) => p.includes(sel))!, o = pr[0] === sel ? pr[1] : pr[0]; return `<div class="eg-ch" style="margin-top:4px"><button type="button" style="cursor:default"><img src="${img(sel)}" alt=""><span>+</span><img src="${img(o)}" alt="">${c.n}</button></div>`; }).join("");
    const dt = $(".eg-dt"); dt.style.setProperty("--ec", COL[sel]);
    dt.innerHTML = `<div class="eg-hero"><div class="eg-big"><img src="${img(sel)}" alt=""></div><div><div class="eg-nm">ธาตุ${ELEMENT_NAME[sel]}</div><div class="eg-en">${EN[sel]}</div><div class="eg-lvt">มอนในเกม <b>${info.mobs}</b> ตัว${info.boss ? `<br>บอสโลก: <b>${info.boss}</b>` : ""}${sel === mine ? "<br>ธาตุอาวุธของคุณ" : ""}</div></div></div>
     <h3 style="margin-top:12px">ตีด้วยธาตุ${ELEMENT_NAME[sel]}</h3><div class="eg-vs">${rows}<div class="m" style="background:#efe5cc;border-color:#b5832a;color:var(--ink2)">ธาตุอื่นที่เหลือ ×1</div></div>
     <h3 style="margin-top:12px">คอมโบที่เกี่ยวข้อง</h3>${cb || '<p class="eg-ds">—</p>'}`;
  };
  // แท็บแพ้ชนะ: ตาราง 6×6 แตะดูตัวอย่างดาเมจฐาน 1,000
  const matrix = () => {
    let h = "<div></div>" + ELEMENTS.map((e) => `<div class="eg-h"><img src="${img(e)}" alt="${ELEMENT_NAME[e]}"></div>`).join("");
    ELEMENTS.forEach((a, i) => { h += `<img src="${img(a)}" alt="${ELEMENT_NAME[a]}">`; ELEMENTS.forEach((b, j) => { const m = MATCHUP[a][b], cl = m >= MUL_MAX ? "g" : m > 1 ? "w" : m < 1 ? "l" : ""; h += `<button type="button" class="eg-c ${cl}${cell[0] === i && cell[1] === j ? " on" : ""}" data-i="${i}" data-j="${j}">${x(m)}</button>`; }); });
    $(".eg-mx").innerHTML = h;
    $$(".eg-mx .eg-c").forEach((b) => { b.onclick = () => { cell = [+b.dataset.i!, +b.dataset.j!]; matrix(); }; });
    const a = ELEMENTS[cell[0]], m = ELEMENTS[cell[1]], v = MATCHUP[a][m], out = Math.round(1000 * M(a, m));
    const dm = $(".eg-dm1"); dm.style.color = COL[a];
    dm.innerHTML = `<img src="${img(a)}" alt=""><div><div class="n">${fmt(out)}<i>${v > 1 ? "▲" : v < 1 ? "▼" : ""}</i></div><small>ธาตุ${ELEMENT_NAME[a]} ตีมอนธาตุ${ELEMENT_NAME[m]} · ดาเมจฐาน 1,000</small></div>`;
  };
  // แท็บคอมโบ: ตัวจำลอง ดาเมจฐาน × แพ้ชนะ × คอมโบ (ปัดครั้งเดียว) · บอส/บอสโลกใช้ตัวคูณบอส
  const chips = (k: string, cur: Sel, fn: (v: Sel) => void, none?: string) => {
    const el = $(`.eg-ch[data-k="${k}"]`);
    el.innerHTML = (none ? `<button type="button" class="${cur === "none" ? "on" : ""}" data-v="none">${none}</button>` : "") + ELEMENTS.map((e) => `<button type="button" class="${cur === e ? "on" : ""}" data-v="${e}"><img src="${img(e)}" alt="">${ELEMENT_NAME[e]}</button>`).join("");
    el.querySelectorAll<HTMLButtonElement>("button").forEach((b) => { b.onclick = () => fn(b.dataset.v as Sel); });
  };
  const sim = () => {
    chips("hit", hit, (v) => { hit = v; sim(); }, "ไร้ธาตุ"); chips("aur", aur, (v) => { aur = v; sim(); }, "ไม่มี"); chips("mob", mob, (v) => { mob = v; sim(); }, "ไร้ธาตุ");
    const kc = $('.eg-ch[data-k="kind"]');
    kc.innerHTML = ["มอนปกติ", "บอส", "บอสโลก"].map((t, i) => `<button type="button" class="${kind === i ? "on" : ""}" data-v="${i}">${t}</button>`).join("");
    kc.querySelectorAll<HTMLButtonElement>("button").forEach((b) => { b.onclick = () => { kind = +b.dataset.v!; sim(); }; });
    const em = M(hit, mob), c = comboOf(hit, aur);
    let cm = 1;
    if (c?.kind === "vaporize") cm = kind ? LEADER.comboMul.vaporize ?? COMBO_MUL.vaporize : COMBO_MUL.vaporize;
    if (c?.kind === "eclipse") cm = kind ? LEADER.comboMul.eclipse ?? COMBO_MUL.eclipse : COMBO_MUL.eclipse;
    const out = Math.round(1000 * em * cm), col = hit === "none" ? "#fff3d0" : COL[hit], ar = em > 1 ? "▲" : em < 1 ? "▼" : "";
    const dm = $(".eg-dm2"); dm.style.color = col;
    dm.innerHTML = `<img src="${img(hit === "none" ? "earth" : hit)}" style="${hit === "none" ? "filter:grayscale(1)" : ""}" alt=""><div><div class="n">${fmt(out)}<i>${ar}</i></div><small>ดาเมจฐาน 1,000 × แพ้ชนะ ${+em.toFixed(2)} × คอมโบ ${+cm.toFixed(2)}</small></div>`;
    let t: string;
    if (hit === "none") t = "ไร้ธาตุ: ดาเมจปกติ ไม่ติดออร่า ไม่เกิดคอมโบ";
    else if (!c) t = aur === "none" || aur === hit ? `ไม่เกิดคอมโบ · ฮิตนี้จะทิ้งออร่า${ELEMENT_NAME[hit]} ${sec(AURA_MS)}` : "คู่ธาตุนี้ไม่มีคอมโบ";
    else if (c.kind === "freeze" && kind && !LEADER.canFreeze) t = `<b>${c.n}</b>: ${c.bd}`;
    else {
      t = `<b>${c.n}</b> (${c.en}): ${c.d}` + (kind ? `<br>บนบอส: ${c.bd}` : "");
      if (kind === 2 && (c.kind === "wildfire" || c.kind === "lava")) t += "<br><b>บอสโลกไม่โดนไหม้</b>";
      if (c.kind === "eclipse") t += `<br>ระเบิดมอนรอบข้าง แรง ≈ ${fmt(Math.round(1000 * em))} (ดาเมจก่อนคูณคอมโบ)`;
    }
    $(".eg-res2").innerHTML = t;
    $(".eg-cbl").innerHTML = CB.map((cc) => `<div class="eg-cb${cc.kind === c?.kind ? " act" : ""}"><div class="ic"><img src="${img(cc.pairs[0][0])}" alt=""><img src="${img(cc.pairs[0][1])}" alt=""></div><div><b>${cc.n}</b> <span style="font:700 11px var(--ui);color:var(--ink2)">${cc.en}</span><p>${cc.d}<br><em>${cc.bd}</em></p></div></div>`).join("")
      + CB.filter((cc) => cc.pairs.length > 1).map((cc) => `<p class="eg-ds" style="font-size:13px;margin:0">${cc.pairs.slice(1).map(([p, q]) => `${ELEMENT_NAME[p]} + ${ELEMENT_NAME[q]}`).join(", ")} ก็เป็น${cc.n}เช่นกัน</p>`).join("");
  };

  if (fresh) {
    root.addEventListener("pointerdown", (e) => { if (e.target === root) root.hidden = true; });
    $(".eg-x").onclick = () => { root.hidden = true; };
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !root.hidden) { e.stopPropagation(); root.hidden = true; } }, true);
  }
  wheel(); show();
  root.hidden = false;
}
