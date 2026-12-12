// หน้ากิจกรรมฮาโลวีน (ภาพรวม · กาชา · ร้านแลก) ตามแพ็กผู้ใช้ siam_halloween_pack_v2 (halloween_event.html · source/ev2.html + ev2.js)
// CSS/ภาพ: tools/import_hw_event_ui.py → hwEvent.css (#hwev + คำนำหน้า he-) + client/public/ui/halloween/ev/
// ตัวเลขจริงจาก server (hw_ev / hw_pulled / hw_ok / hw_err) · server สุ่ม/หักแต้ม/ให้ของเอง ที่นี่แค่แสดงผลและส่งคำขอ
// ลองใส่ (แพ็ก v3): สกินอาวุธบนตัวละครตัวอย่าง 8 แบบ + เลขดาเมจ / ปีก 4 มุม — ภาพและโค้ดเอฟเฟกต์ของแพ็ก (ui/halloween/ev/tryon/ · โหลดตอนกดลองใส่ครั้งแรก)
import "./hwEvent.css";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";
import { CANDIES } from "../../../shared/halloween";
import { HW_BUY_GOLD, HW_BUY_PTS, HW_MILES, HW_MISSIONS, HW_PRIZES, HW_PULL10_PTS, HW_PULL_PTS, HW_RARITY_TH, HW_RATES, HW_WINGS, HW_WSKINS, hwPrize, type HwPrize, type HwView } from "../../../shared/halloweenGacha";

type EvMsg = Extract<ServerMsg, { t: "hw_ev" | "hw_pulled" | "hw_ok" | "hw_err" }>;
const U = "/ui/halloween/ev/";
const fmt = (n: number) => n.toLocaleString("en-US");
/** ภาพตัวอย่างในแพ็ก (กรอบชื่อ/ปีกเต็ม) ตามชนิดในเกม */
const NP_PIC: Record<string, string> = { hw_wisp: "wisp", hw_pumpkin: "pumpkin", hw_tree: "takhian", hw_skull: "skull" };
const WING_PIC: Record<string, string> = { hw_pumpkin: "pumpkin", hw_batcandy: "bat", hw_ghost: "ghost", hw_skull: "skull" };
const kindOf = (p: HwPrize) => p.id.slice(2);
const pic = (p: HwPrize): string =>
  p.cat === "np" ? `${U}nps_${NP_PIC[kindOf(p)]}.png` : p.cat === "wing" ? `${U}wings_${WING_PIC[kindOf(p)]}.png` : p.cat === "wskin" ? `${U}wpn_${kindOf(p)}.png` : p.item ? `/sprites/items/${p.icon}-64.png` : `${U}ic_coinm.png`;
/** แคนดี้ 5 ระดับ: คำอธิบายแมพตามแพ็ก */
const TIER_MAPS = ["บ้านปากอ่าว · ทุ่งนา · ป่าชายเลน", "ป่าพรุ · เขาหินปูน · ป่าดิบชื้น", "ทุ่งดินแดง · เมืองโบราณ · ดอยหมอก", "แม่น้ำนาคา · ป่าหิมพานต์ · ภูผายักษ์", "เขาราหู"];
const MS_IC: Record<string, string> = { sw: "ic_swords", cal: "ic_calendar", bolt: "ic_bolt" };
const EGG_N = 10;

const HTML = `<div class="he-win"><div class="he-modal"><div class="he-mi">
 <div class="he-hd2"><div class="he-ttl">กิจกรรมฮาโลวีน<small>HALLOWEEN</small></div><div class="he-pls"><div class="he-pill" title="แต้มแคนดี้"><img src="${U}ic_candy.png" alt=""><b id="he-pp">0</b></div><div class="he-pill" title="ทอง"><img src="${U}ic_goldbar.png" alt=""><b id="he-gp">0</b></div><div class="he-pill" title="เหรียญแลก"><img src="${U}ic_coinm.png" alt=""><b id="he-cp">0</b></div></div><button type="button" class="he-xb" aria-label="ปิด"></button></div>
 <div class="he-tabs" id="he-tb"><button type="button" class="he-on" data-p="ov"><img class="he-ti" src="${U}i7_tabcandy.png" alt="">ภาพรวม<i class="he-bdg" id="he-bdg"></i></button><button type="button" data-p="gc"><img class="he-ti" src="${U}i7_tabpot.png" alt="">กาชา</button><button type="button" data-p="sh"><img class="he-ti" src="${U}i7_tabbasket.png" alt="">ร้านแลก</button></div>
 <div class="he-bd">
  <section class="he-pg he-on" id="he-ov">
   <div class="he-ban"><div class="he-bt"><span class="he-eb">HALLOWEEN FESTIVAL</span><h2>เทศกาลผีขนมหวาน</h2><i class="he-orn"></i><p>ล่ามอนเก็บแคนดี้ สุ่มกาชา หรือแลกของในร้านโดยตรง<br>ฟาร์มฟรีก็ได้ครบทุกชิ้น</p><div class="he-cdw"><em>สิ้นสุดใน</em><div class="he-cd" id="he-cd"></div></div></div></div>
   <div class="he-g2">
    <div class="he-card"><h3>แคนดี้ 5 ระดับ</h3><div id="he-tiers"></div></div>
    <div style="display:grid;gap:12px;align-content:start">
     <div class="he-card"><h3>ภารกิจวันนี้</h3><div id="he-ms" style="display:grid;gap:8px"></div></div>
     <div class="he-card he-buy"><h3>ซื้อแต้มด้วยทอง</h3><div class="he-bw"><img class="he-gbag" src="${U}ic_goldbag.png" alt=""><div class="he-bi"><div class="he-bl"><span>ทองคงเหลือ</span><b id="he-gd"></b></div><div class="he-pips"></div><div class="he-bn2" id="he-bn2"></div><button type="button" class="he-btn he-gd" id="he-buy"></button></div></div></div>
    </div>
   </div>
   <div class="he-card"><h3>รางวัลสะสมแคนดี้</h3><div class="he-mlh">สะสมแล้ว <b id="he-mt"></b> แต้ม · รับรางวัลเมื่อสะสมครบ</div><div class="he-mls" id="he-mls"></div></div>
  </section>
  <section class="he-pg" id="he-gc">
   <div class="he-g2">
    <div style="display:grid;gap:10px;align-content:start">
     <div class="he-stage" id="he-stg"><img class="he-egg" id="he-egg" alt=""><img class="he-egg" id="he-egg2" alt="" style="opacity:0"><img class="he-gh" src="${U}ic_ghost.png" alt=""><div class="he-spk" id="he-spk"></div></div>
     <label class="he-skp"><input type="checkbox" id="he-skp"> ข้ามแอนิเมชัน</label><div class="he-sp"><div class="he-pw"><button type="button" class="he-btn" id="he-p1"></button></div><div class="he-pw"><button type="button" class="he-btn he-gd" id="he-p10"><b>สุ่ม 10 ครั้ง</b><small><img class="he-ci" src="${U}ic_candy.png" alt="">${fmt(HW_PULL10_PTS)} แต้ม · ลด 10%</small></button><span class="he-hot"><img src="${U}i7_hotb.png" alt=""><b>HOT</b></span></div></div><div class="he-phint" id="he-ph"></div>
    </div>
    <div style="display:grid;gap:12px;align-content:start">
     <div class="he-card"><h3>อัตราการได้</h3><div class="he-rt" id="he-rt"></div></div>
     <div class="he-card"><h3>ประวัติการสุ่ม</h3><div class="he-hist" id="he-hist"></div></div>
    </div>
   </div>
   <div class="he-h3">ของรางวัล</div><div id="he-pzs" style="display:grid;gap:10px"></div>
  </section>
  <section class="he-pg" id="he-sh">
   <div class="he-card"><h3>ร้านแลกตรง</h3><div style="font:600 13px var(--ui);color:var(--ink2)">แลกกรอบชื่อ 100 เหรียญ · สกินอาวุธ 300 เหรียญ · ปีก 500 เหรียญ (ปีกทุกแบบ HP +4% INT +4%) ไม่ต้องพึ่งดวง · เหรียญแลก <img class="he-shi" src="${U}ic_coinm.png" alt=""><b id="he-sd">0</b> (สุ่มได้จากกาชา)</div></div>
   <div class="he-shop" id="he-shp"></div>
  </section>
 </div>
</div></div></div>
<div class="he-ov" id="he-ovl"><div class="he-res"><img class="he-shine" src="${U}i8_shine.png" alt=""><div class="he-rb"><img src="${U}i8_ribbon.png" alt=""><span>ได้รับรางวัล</span></div><div class="he-rg" id="he-rg"></div><button type="button" class="he-btn" id="he-ok">ตกลง</button></div></div>
<div class="he-ov" id="he-tro"><div class="he-trw"><div class="he-trh"><b id="he-trn"></b><button type="button" id="he-trx" aria-label="ปิด">✕</button></div><canvas id="he-trc" width="320" height="320"></canvas><div class="he-trr"><button type="button" id="he-trl">◀ หมุน</button><button type="button" id="he-trr2">หมุน ▶</button></div><div class="he-trk" id="he-trsk"></div><div class="he-trk" id="he-trch"></div></div></div>
<div class="he-toast" id="he-ts"></div>`;

export interface HwEventDeps { send: (m: ClientMsg) => void; soon: () => void }
export interface HwEvent { open: () => void; onMsg: (m: EvMsg) => void; close: () => void }

export function mountHwEvent(d: HwEventDeps): HwEvent {
  if (!document.getElementById("dg-font")) { const l = document.createElement("link"); l.id = "dg-font"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Pridi:wght@500;600;700&family=Sarabun:wght@400;500;600;700;800&display=swap"; document.head.appendChild(l); }
  const root = document.createElement("div");
  root.id = "hwev"; root.hidden = true; root.innerHTML = HTML;
  document.body.appendChild(root);
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>(`#he-${id}`)!;
  let v: HwView | null = null, busy = false, want = false, cdT = 0, eT = 0, spI = 0, spM = 1, eF = 0;
  const hist: { n: string; r: number }[] = [];
  const req = (k: string) => `${k}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  const toast = (t: string) => { const e = $("ts"); e.textContent = t; e.classList.add("he-on"); window.clearTimeout(Number(e.dataset.h)); e.dataset.h = String(window.setTimeout(() => e.classList.remove("he-on"), 1800)); };
  const owned = (p: HwPrize) => !!v?.owned.includes(p.item);
  const card = (p: HwPrize, extra = "", own = false) =>
    `<div class="he-it he-r${p.r}${own ? " he-own" : ""}">${p.cat === "wskin" ? `<span class="he-nw"><img src="${U}i7_newb.png" alt=""><b>NEW</b></span>` : ""}<span class="he-tg he-rar he-r${p.r}">${HW_RARITY_TH[p.r]}</span><div class="he-im"><img src="${pic(p)}" alt=""></div><div>${p.name}</div>${p.cat === "wing" ? `<small class="he-stt">HP +4% · INT +4%</small>` : ""}${p.cat === "wskin" ? `<button type="button" class="he-try" data-t="${kindOf(p)}">ลองใส่</button>` : p.cat === "wing" ? `<button type="button" class="he-try" data-w="${WING_PIC[kindOf(p)]}">ลองใส่</button>` : ""}${extra}</div>`;

  // ---- ภาพรวม ----
  $("tiers").innerHTML = CANDIES.map((c, i) => {
    const hi = CANDIES[i + 1]?.minLv;
    return `<div class="he-tier"><img src="/ui/halloween/candy_t${i + 1}.png" alt=""><div><b>${c.name}</b><small>มอนเลเวล ${c.minLv}${hi ? `–${hi - 1}` : "+"} · ${TIER_MAPS[i]}</small></div><em>${fmt(c.pts)} แต้ม<small>ดรอป ${c.pct}%/ตัว</small></em></div>`;
  }).join("");
  $("rt").innerHTML = HW_RARITY_TH.map((n, i) => `<span class="he-rar he-r${i}">${n}</span><span></span><b>${HW_RATES[i]}%</b>`).join("");
  const tick = () => {
    if (!v?.end) { $("cd").innerHTML = `<span>—</span>`; return; }
    const s = Math.max(0, v.end - Date.now()) / 1000 | 0;
    $("cd").innerHTML = `<span>${s / 86400 | 0}<small>วัน</small></span><span>${(s % 86400) / 3600 | 0}<small>ชั่วโมง</small></span><span>${(s % 3600) / 60 | 0}<small>นาที</small></span>`;
  };
  const ui = () => {
    if (!v) return;
    $("pp").textContent = fmt(v.pts); $("gp").textContent = fmt(v.gold); $("cp").textContent = fmt(v.coins); $("gd").textContent = fmt(v.gold); $("sd").textContent = fmt(v.coins);
    // ภารกิจวันนี้
    $("ms").innerHTML = HW_MISSIONS.map((m) => {
      const s = v!.ms.find((x) => x.id === m.id), cur = s?.cur ?? 0, dn = !!s?.got, cl = !dn && cur >= m.need;
      return `<div class="he-mrow"><div class="he-fr"><img src="${U}${MS_IC[m.icon]}.png" alt=""></div><div class="he-ms"><div class="he-nm"><span>${m.name}</span><em>${fmt(cur)} / ${fmt(m.need)}</em></div><div class="he-bar${dn || cl ? " he-gr" : ""}"><i style="width:${(cur / m.need) * 100}%"></i></div></div><div class="he-st${dn ? " he-ok" : cl ? " he-go" : ""}"${cl ? ` data-ms="${m.id}" role="button"` : ""}>${dn ? "รับแล้ว" : cl ? `รับ +${m.pts} แต้ม` : "กำลังดำเนินการ"}</div></div>`;
    }).join("");
    // ซื้อแต้ม
    $("buy").innerHTML = `<b>ซื้อ ${fmt(HW_BUY_PTS)} แต้ม</b><small>${fmt(HW_BUY_GOLD)} ทอง</small>`;
    $("bn2").textContent = `ซื้อได้ไม่จำกัด · ซื้อแล้ววันนี้ ${v.buys} ครั้ง (${fmt(v.buys * HW_BUY_PTS)} แต้ม)`;
    $<HTMLButtonElement>("buy").disabled = busy || !v.pull || v.gold < HW_BUY_GOLD;
    // รางวัลสะสม
    $("mt").textContent = fmt(v.total);
    const top = HW_MILES[HW_MILES.length - 1].at;
    $("mls").innerHTML = `<div class="he-mbar"><i style="width:${Math.min(100, (v.total / top) * 100)}%"></i></div><div class="he-mrow5">${HW_MILES.map((m) => {
      const cl = v!.mile.includes(m.at), ok = v!.total >= m.at && !cl && v!.shop;
      return `<div class="he-mn${ok ? " he-ok" : ""}${cl ? " he-cl" : ""}" data-m="${m.at}"><div class="he-mi5"><img src="${U}${cl ? "i7_chestopen" : ok ? "i7_chestglow" : "i7_chest"}.png" alt="">${cl ? `<img class="he-stp" src="${U}i7_check.png" alt="">` : !ok ? `<img class="he-stp" src="${U}i7_lock.png" alt="">` : ""}</div><b>${fmt(m.at)}</b><small>${m.label}</small></div>`;
    }).join("")}</div>`;
    const badge = v.ms.filter((s) => !s.got && s.cur >= (HW_MISSIONS.find((m) => m.id === s.id)?.need ?? 1)).length + HW_MILES.filter((m) => v!.total >= m.at && !v!.mile.includes(m.at)).length;
    $("bdg").textContent = badge ? String(badge) : ""; $("bdg").style.display = badge ? "" : "none";
    // กาชา
    $("p1").innerHTML = v.tickets > 0 ? `<b>สุ่ม 1 ครั้ง</b><small><img class="he-ci" src="${U}i7_ticket.png" alt="">ใช้ตั๋ว (มี ${fmt(v.tickets)})</small>` : `<b>สุ่ม 1 ครั้ง</b><small><img class="he-ci" src="${U}ic_candy.png" alt="">${fmt(HW_PULL_PTS)} แต้ม</small>`;
    $<HTMLButtonElement>("p1").disabled = busy || !v.pull || (v.tickets < 1 && v.pts < HW_PULL_PTS);
    $<HTMLButtonElement>("p10").disabled = busy || !v.pull || v.pts < HW_PULL10_PTS;
    $("ph").textContent = !v.pull ? "หมดเวลาสุ่มกาชาแล้ว" : `มีแคนดี้ ${fmt(v.pts)} แต้ม · สุ่มได้อีก ${fmt(Math.floor(Math.max(0, v.pts) / HW_PULL_PTS))} ครั้ง` + (v.pts < HW_PULL_PTS ? " · ซื้อแต้มด้วยทองได้ที่หน้าภาพรวม" : "");
    $("pzs").innerHTML = [3, 2, 1, 0].map((r) => `<div><div class="he-sub"><span class="he-rar he-r${r}">${HW_RARITY_TH[r]}</span> ${HW_RATES[r]}%</div><div class="he-pv">${HW_PRIZES.filter((p) => p.r === r).map((p) => card(p, "", p.r > 0 && owned(p))).join("")}</div></div>`).join("");
    // ร้านแลก
    $("shp").innerHTML = HW_PRIZES.filter((p) => p.price).map((p) => {
      const a = owned(p);
      return card(p, `<button type="button" class="he-btn he-gd" data-b="${p.id}" ${a || busy || !v!.shop || v!.coins < (p.price ?? 0) ? "disabled" : ""}>${a ? "มีแล้ว" : `<img class="he-shi" src="${U}ic_coinm.png" alt="">${fmt(p.price ?? 0)} เหรียญ`}</button>`);
    }).join("") + `<div class="he-it he-r3 he-soon"><span class="he-tg he-rar he-r3">ตำนานสูงสุด</span><div class="he-im"><div class="he-sw" style="background:#2a2030;width:44px">?</div></div><div>เร็วๆ นี้</div></div>`.repeat(3);
    $("hist").innerHTML = hist.length ? hist.map((x) => `<span class="he-hc he-r${x.r}">${x.n}</span>`).join("") : `<small style="color:var(--ink2)">ยังไม่มีการสุ่ม</small>`;
  };

  // ---- ไข่ + ประกาย (ตามแพ็ก) ----
  const SC = ["#fff", "#fff6c8", "#ffd86a", "#ffb6f0", "#d9a8ff"];
  const spark = (cx: number, cy: number, rx: number, ry: number, big: boolean) => {
    const e = document.createElement("i"), a = Math.random() * 6.283, r = Math.sqrt(Math.random()), s = (big ? 14 : 7) + Math.random() * (big ? 22 : 12);
    e.style.cssText = `left:${cx + Math.cos(a) * r * rx}%;top:${cy + Math.sin(a) * r * ry}%;width:${s}px;height:${s}px;background:${SC[(Math.random() * SC.length) | 0]};animation-duration:${(0.7 + Math.random() * 0.8) / spM}s;animation-delay:${Math.random() * 0.1}s`;
    $("spk").appendChild(e); window.setTimeout(() => e.remove(), 1700);
  };
  const gachaOn = () => !root.hidden && $("gc").classList.contains("he-on");
  const sparkIdle = () => { window.clearInterval(spI); spM = 1; spI = window.setInterval(() => { if (document.hidden || !gachaOn()) return; spark(50, 36, 18, 27, true); spark(50, 38, 24, 32, false); if (Math.random() < 0.5) spark(50, 36, 20, 28, true); }, 130); };
  const sparkBurst = () => { window.clearInterval(spI); spM = 1.8; spI = window.setInterval(() => spark(50, 40, 30, 34, Math.random() < 0.5), 55); window.setTimeout(() => { for (let i = 0; i < 28; i++) spark(50, 40, 42, 40, true); }, 620); };
  const setE = (i: number) => { const a = $<HTMLImageElement>("egg"), b = $<HTMLImageElement>("egg2"), fr = eF ? b : a, bk = eF ? a : b; bk.src = `${U}egg_${i}.jpg`; bk.style.opacity = "1"; fr.style.opacity = "0"; eF ^= 1; };
  const eggIdle = () => { sparkIdle(); window.clearInterval(eT); setE(0); };
  const eggPlay = () => { sparkBurst(); window.clearInterval(eT); let f = 1; setE(f); eT = window.setInterval(() => { f++; if (f >= EGG_N) { window.clearInterval(eT); return; } setE(f); }, 110); };
  let eggsLoaded = false;   // ไข่ 10 เฟรม (~2 MB) โหลดตอนเปิดแท็บกาชาครั้งแรก
  const preloadEggs = () => { if (eggsLoaded) return; eggsLoaded = true; for (let i = 0; i < EGG_N; i++) new Image().src = `${U}egg_${i}.jpg`; };

  // ---- สุ่ม ----
  let pullAt = 0;
  const pull = (n: 1 | 10) => {
    if (!v || busy) return;
    const ticket = n === 1 && v.tickets > 0;
    busy = true; ui();
    pullAt = Date.now();
    if (!$<HTMLInputElement>("skp").checked) eggPlay();
    d.send({ t: "hw_pull", reqId: req("hp"), n, ticket });
  };
  const showPulled = (m: Extract<EvMsg, { t: "hw_pulled" }>) => {
    const skip = $<HTMLInputElement>("skp").checked;
    const wait = skip ? 0 : Math.max(0, 1450 - (Date.now() - pullAt));
    window.setTimeout(() => {
      const res = m.results.map((r) => ({ r, p: hwPrize(r.id)! })).filter((x) => x.p);
      hist.unshift(...res.map((x) => ({ n: x.p.name, r: x.p.r }))); hist.length = Math.min(hist.length, 16);
      const coinCard = (c: number, i: number) => `<div class="he-it he-r1" style="animation-delay:${skip ? 0 : i * 0.12}s"><span class="he-tg he-rar he-r1">เหรียญแลก</span><div class="he-im"><img src="${U}ic_${c < 6 ? "coin1" : c < 12 ? "coin2" : c < 25 ? "coin3" : "coin4"}.png" alt=""></div><div style="white-space:nowrap">เหรียญ ×${fmt(c)}</div></div>`;
      const html = res.map(({ r, p }, i) => card(p, r.dup ? `<small style="color:#ffcf6a">ของซ้ำ · เหรียญ ×${fmt(r.coins)}</small>` : "").replace('class="he-it', `style="animation-delay:${skip ? 0 : i * 0.12}s" class="he-it`)).join("") + (m.bonus ? coinCard(m.bonus, res.length) : "");
      root.querySelector(".he-res")!.classList.toggle("he-big", res.some((x) => x.p.r >= 2 && !x.r.dup));
      $("rg").className = "he-rg" + (res.length === 1 ? " he-one" : "");
      $("rg").innerHTML = html;
      $("ovl").classList.add("he-on");
      busy = false; v = m.v; ui();
    }, wait);
  };


  // ---- ลองใส่ (ตามแพ็ก v3 source/ev2.js) ----
  type Fx = { name: string; setSprite(f: CanvasImageSource, m: CanvasImageSource): void; update(dt: number): void; draw(g: CanvasRenderingContext2D, x: number, y: number, s: number, flip: boolean): void };
  type Dm = { setSkin(k: string): void; spawn(v: number, o: { x: number; y: number; crit: boolean }): void; update(dt: number): void; draw(g: CanvasRenderingContext2D, s: number): void };
  type TryLib = { WeaponCostumeFx: new (k: string, o: object) => Fx; DamageSkinFx: new (k: string, o: object) => Dm };
  const T = `${U}tryon/`;
  const SKC: Record<string, string> = { hw_pumpkin: "#ff9a2a", hw_wisp: "#6af0b0", hw_candy: "#c880ff", hw_bone: "#d8c0ff" };
  const WCOL: Record<string, string[]> = { pumpkin: ["#ff9a1a", "#ffd23a", "#fff3d0", "#ff5a1a"], bat: ["#e04ad8", "#8a4ae8", "#ffd0f4", "#ff7ae0"], ghost: ["#7af0c8", "#9ad8ff", "#f0c8ff", "#ffffff"], skull: ["#ff3a9a", "#1ec8b0", "#fff3e0", "#ffd0e8"] };
  const WNAME: Record<string, string> = Object.fromEntries(HW_WINGS.map((w) => [WING_PIC[w.kind], w.name]));
  const ld = (u: string) => new Promise<HTMLImageElement>((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = u; });
  type TryData = { fx: TryLib; meta: { tr: Record<string, { n: string; w: number }>; wg: Record<string, number> } };
  let lib: Promise<TryData> | null = null, libv: TryData | null = null;
  const loadLib = () => (lib ??= Promise.all([
    new Promise<TryLib>((r, j) => { const w = window as unknown as { HwTryFx?: TryLib }; if (w.HwTryFx) { r(w.HwTryFx); return; } const sc = document.createElement("script"); sc.src = `${T}fx.js`; sc.onload = () => (w.HwTryFx ? r(w.HwTryFx) : j(new Error("fx"))); sc.onerror = j; document.head.appendChild(sc); }),
    fetch(`${T}tryon.json`).then((x) => x.json()),
  ]).then(([fx, meta]) => (libv = { fx, meta })));
  const cv = $<HTMLCanvasElement>("trc"), g = cv.getContext("2d")!;
  const cache: Record<string, [HTMLCanvasElement, HTMLCanvasElement][]> = {}, WI: Record<string, HTMLImageElement> = {}, WM: Record<string, [number, number][]> = {};
  let mode: "s" | "w" = "s", ck = "dual_a", tk = "hw_candy", dir = 1, wk = "pumpkin", wv = "0", tOpen = false, raf = 0, last = 0, tmr = 0, nn = 0;
  let fx: Fx | null = null, dm: Dm | null = null, dsk = "", WP: { x: number; y: number; vx: number; vy: number; l: number; d: number; s: number; c: string }[] = [];
  const prep = async (k: string, w: number) => {
    if (cache[k]) return cache[k];
    const [sI, mI] = await Promise.all([ld(`${T}tr_${k}.png`), ld(`${T}tr_${k}_m.png`)]);
    const fr: [HTMLCanvasElement, HTMLCanvasElement][] = [];
    for (let i = 0; i < 8; i++) {
      const f = document.createElement("canvas"); f.width = f.height = w; f.getContext("2d")!.drawImage(sI, i * w, 0, w, w, 0, 0, w, w);
      const q = document.createElement("canvas"); q.width = q.height = w; q.getContext("2d")!.drawImage(mI, i * w, 0, w, w, 0, 0, w, w);
      fr.push([f, q]);
    }
    return (cache[k] = fr);
  };
  const wmask = (k: string): [number, number][] => {
    const i = WI[k]; if (!i) return [];
    const c = document.createElement("canvas"); c.width = 104; c.height = 80; const x = c.getContext("2d")!; x.drawImage(i, 0, 0, 104, 80, 0, 0, 104, 80);
    const d = x.getImageData(0, 0, 104, 80).data, p: [number, number][] = [];
    for (let y = 0; y < 80; y++) for (let X = 0; X < 104; X++) if (d[(y * 104 + X) * 4 + 3] > 200 && Math.abs(X - 52) > 16 && y < 70) p.push([X * 3 + 4, y * 3 + 40]);
    return p;
  };
  const chips = async () => {
    const { meta } = await loadLib();
    if (mode === "w") {
      $("trsk").innerHTML = [["0", "หน้า"], ["1", "เฉียง"], ["2", "ข้าง"], ["4", "หลัง"]].map((v) => `<button type="button" class="${v[0] === wv ? "he-on" : ""}" data-v="${v[0]}">${v[1]}</button>`).join("");
      $("trch").innerHTML = ""; $("trl").parentElement!.style.display = "none";
      $("trn").textContent = `ลองใส่ · ${WNAME[wk] ?? ""} (HP +4% · INT +4%)`;
    } else {
      $("trl").parentElement!.style.display = "";
      $("trsk").innerHTML = HW_WSKINS.map((x) => `<button type="button" class="${x.kind === tk ? "he-on" : ""}" data-k="${x.kind}" style="--c:${SKC[x.kind]}">${x.name.replace("สกินอาวุธ", "")}</button>`).join("");
      $("trch").innerHTML = Object.keys(meta.tr).map((k) => `<button type="button" class="${k === ck ? "he-on" : ""}" data-c="${k}">${meta.tr[k].n}</button>`).join("");
      $("trn").textContent = `ลองใส่ · ${HW_WSKINS.find((x) => x.kind === tk)?.name ?? ""}`;
    }
  };
  const wloop = (n: number, wg: Record<string, number>) => {
    const k = wk + wv, im = WI[k], C = WCOL[wk];
    if (!im) return;
    if (!WM[k]) WM[k] = wmask(k);
    const m = WM[k], pul = Math.sin(n / 380);
    g.clearRect(0, 0, 320, 320); g.imageSmoothingEnabled = false;
    const gl = (x: number, y: number, s: number, c: string, a: number) => { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = a; const q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, c); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); g.restore(); };
    gl(160, 170, 170, C[0], 0.22 + 0.06 * pul); gl(160, 180, 110, C[1], 0.16 + 0.05 * pul);
    if (m.length && Math.random() < 0.6) { const p = m[(Math.random() * m.length) | 0]; WP.push({ x: p[0] + (Math.random() - 0.5) * 8, y: p[1], vx: (Math.random() - 0.5) * 0.4, vy: -(0.3 + Math.random() * 0.6), l: 1, d: 0.012 + Math.random() * 0.01, s: 4 + Math.random() * 5, c: C[(Math.random() * 4) | 0] }); }
    WP = WP.filter((p) => { p.x += p.vx; p.y += p.vy; p.l -= p.d; return p.l > 0; });
    const bob = Math.sin(n / 620) * 3;
    g.save(); g.translate(0, bob); g.shadowColor = C[0]; g.shadowBlur = 9 + 4 * pul; g.drawImage(im, (Math.floor(n / 143) % (wg[k] ?? 1)) * 104, 0, 104, 80, 4, 40, 312, 240); g.restore();
    for (const p of WP) {
      const a = Math.min(1, p.l * 1.6, (1 - p.l) * 8 + 0.2);
      g.save(); g.translate(p.x, p.y + bob); g.globalCompositeOperation = "lighter"; g.globalAlpha = a; g.fillStyle = p.c; g.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? p.s * 0.2 : p.s, t = (i * Math.PI) / 4; g.lineTo(Math.cos(t) * r, Math.sin(t) * r); }
      g.closePath(); g.fill(); g.restore();
    }
  };
  const loop = (n: number) => {
    if (!tOpen) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0, (n - last) / 1000)); last = n;
    if (!libv) return;
    {
      const { fx: L, meta } = libv;
      if (mode === "w") { wloop(n, meta.wg); return; }
      const fr = cache[ck], w = meta.tr[ck]?.w;
      if (!fr || !w) return;
      if (!fx || fx.name !== tk) fx = new L.WeaponCostumeFx(tk, { seed: 7, intensity: 1 });
      if (!dm) { dm = new L.DamageSkinFx(tk, { seed: 3 }); dsk = tk; } else if (dsk !== tk) { dsk = tk; dm.setSkin(tk); }
      const [f, mk] = fr[dir];
      fx.setSprite(f, mk); fx.update(dt);
      const S = Math.floor(320 / (w + 20)), sw = w * S;
      g.clearRect(0, 0, 320, 320); g.imageSmoothingEnabled = false;
      g.drawImage(f, 160 - sw / 2, 170 - sw / 2, sw, sw); fx.draw(g, 160, 170, S, false);
      tmr += dt;
      if (tmr > 1.1) { tmr = 0; nn++; const W = 320 / S; dm.spawn(Math.round(900 + Math.random() * 8000 * (nn % 4 === 0 ? 1.6 : 1)), { x: W * 0.5 + (Math.random() - 0.5) * 6, y: W * 0.3, crit: nn % 4 === 0 }); }
      dm.update(dt); dm.draw(g, S);
    }
  };
  const tryClose = () => { tOpen = false; cancelAnimationFrame(raf); $("tro").classList.remove("he-on"); };
  const tryOpen = async (b: HTMLElement) => {
    $("tro").classList.add("he-on"); tOpen = true; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    try {
      const { meta } = await loadLib();
      if (b.dataset.w) {
        mode = "w"; wk = b.dataset.w; wv = "0"; WP = [];
        await chips();
        await Promise.all(Object.keys(meta.wg).filter((k) => !WI[k]).map((k) => ld(`${T}wg_${k}.png`).then((i) => { WI[k] = i; })));
      } else {
        mode = "s"; tk = b.dataset.t ?? tk; fx = null; dir = 1;
        await chips();
        await prep(ck, meta.tr[ck].w);
      }
    } catch { toast("โหลดหน้าลองใส่ไม่สำเร็จ ลองใหม่อีกครั้ง"); tryClose(); }
  };
  root.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>(".he-try"); if (b) void tryOpen(b); });
  $("trsk").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-k]"); if (b) { tk = b.dataset.k!; fx = null; void chips(); }
    const v = (e.target as HTMLElement).closest<HTMLElement>("[data-v]"); if (v) { wv = v.dataset.v!; WP = []; void chips(); }
  });
  $("trch").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-c]"); if (!b) return; ck = b.dataset.c!; void loadLib().then(({ meta }) => prep(ck, meta.tr[ck].w)); void chips(); });
  $("trl").onclick = () => { dir = (dir + 7) % 8; };
  $("trr2").onclick = () => { dir = (dir + 1) % 8; };
  $("trx").onclick = tryClose;
  $("tro").addEventListener("pointerdown", (e) => { if (e.target === $("tro")) tryClose(); });

  // ---- ปุ่ม ----
  $("tb").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (!b) return;
    root.querySelectorAll("#he-tb button").forEach((x) => x.classList.toggle("he-on", x === b));
    root.querySelectorAll(".he-pg").forEach((p) => p.classList.toggle("he-on", p.id === `he-${b.dataset.p}`));
    root.querySelector<HTMLElement>(".he-bd")!.scrollTop = 0;
    if (b.dataset.p === "gc") preloadEggs();
  });
  $("p1").onclick = () => pull(1);
  $("p10").onclick = () => pull(10);
  $("ok").onclick = () => { $("ovl").classList.remove("he-on"); eggIdle(); };
  $("buy").onclick = () => { if (!v || busy) return; busy = true; ui(); d.send({ t: "hw_buy", reqId: req("hb") }); };
  $("ms").addEventListener("click", (e) => { const s = (e.target as HTMLElement).closest<HTMLElement>("[data-ms]"); if (!s || busy) return; busy = true; d.send({ t: "hw_claim", reqId: req("hm"), ms: s.dataset.ms }); });
  $("mls").addEventListener("click", (e) => { const s = (e.target as HTMLElement).closest<HTMLElement>(".he-mn.he-ok"); if (!s || busy) return; busy = true; d.send({ t: "hw_claim", reqId: req("hl"), mile: Number(s.dataset.m) }); });
  $("shp").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-b]"); if (!b || b.disabled || busy) return; busy = true; ui(); d.send({ t: "hw_shop", reqId: req("hs"), id: b.dataset.b! }); });
  const close = () => { tryClose(); root.hidden = true; window.clearInterval(cdT); window.clearInterval(spI); window.clearInterval(eT); };
  root.querySelector<HTMLButtonElement>(".he-xb")!.onclick = close;
  root.addEventListener("pointerdown", (e) => { if (e.target === root) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !root.hidden) { e.stopPropagation(); if (tOpen) tryClose(); else if ($("ovl").classList.contains("he-on")) $("ok").click(); else close(); } }, true);
  const show = () => {
    root.hidden = false; busy = false; ui(); tick();
    window.clearInterval(cdT); cdT = window.setInterval(tick, 30_000);
    eggIdle();
  };
  return {
    /** ขอข้อมูลจาก server · ถ้าไม่อยู่ในช่วงกิจกรรม = "เร็ว ๆ นี้" */
    open() { want = true; d.send({ t: "hw_open" }); },
    onMsg(m) {
      if (m.t === "hw_ev") {
        v = m.v;
        if (want) { want = false; if (!v.pull && !v.shop) { d.soon(); return; } show(); }
        else if (!root.hidden) ui();
        return;
      }
      if (m.t === "hw_pulled") { showPulled(m); return; }
      busy = false;
      if (m.t === "hw_err") { toast(m.text); window.clearInterval(eT); if (gachaOn()) eggIdle(); ui(); return; }
      v = m.v; ui(); toast(m.text);
    },
    close,
  };
}
