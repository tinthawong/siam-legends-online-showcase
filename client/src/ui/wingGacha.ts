// @ts-nocheck — พอร์ตจากต้นแบบ JS ของผู้ใช้ (art/gacha/wing/source · ~400 บรรทัด canvas/อนิเมชัน) ให้ตรงต้นแบบที่สุด จึงไม่ใส่ชนิดทีละตัว
// หน้ากาชาปีก (ผู้ใช้สั่ง 2026-10-21 · แพ็ก v2 wing_ui13 2026-11-01): หน้าตา/อนิเมชัน/คัทซีน/ลองใส่/ประกาศ ตามต้นแบบ · ต่างจากต้นแบบ:
//   - ปีกชุด v2 8 แบบอยู่ในกาชา · ปีกชุดแรก = ลิมิเต็ด แสดงในคลังส่วน "ปีกลิมิเต็ด" เฉพาะใบที่มีหรือมีชิ้นส่วนค้าง (ประกอบได้ ใส่ได้ ลองใส่ได้)
//   - คัทซีนทุกระดับ (ชั้นเอฟเฟกต์ใหญ่ GRAND + ฉากหลังประจำปีก BACK) · ปีก v2 บนตัวละครใช้ WFX (ปีกนิ่ง เรืองขอบ แถบแสง อนุภาคจากขอบปีก)
//   - สุ่ม/หักทอง/ประกอบปีก ทำที่ server เท่านั้น (wg_pull / wg_assemble → wg_result) · หน้านี้แค่แสดงผล
//   - ปีกที่ได้เข้ากระเป๋าแท็บมอล กด ใส่/ถอด ได้ (ปุ่ม "สวม/ถอด" ในคลังปีกส่งคำสั่ง use ไอเทมเดียวกัน)
//   - CSS/HTML สร้างจากต้นแบบโดย tools/import_wing_gacha.py (client/src/ui/wingGachaMarkup.ts · ครอบด้วย #wgx)
import { WG_CSS, WG_HTML } from "./wingGachaMarkup";
import { GACHA_WINGS, WG_POOL, wgHpPctOfTier, wgBonusText, WG_BIA_ENABLED, WG_BIA_LUCKY, WG_BIA_PITY, WG_BIA_PRICE, WG_BIA_RATES, WG_PITY, WG_PRICE_1, WG_PRICE_10, WG_REFUND, WG_TIERS } from "../../../shared/wingGacha";

const P = "/ui/gacha/wing/";
export interface WingGachaDeps { send: (m: unknown) => void; toast: (t: string) => void; useItem: (item: string) => void; wornWing: () => string | null; myName: () => string }

export function mountWingGacha(deps: WingGachaDeps) {
  if (!document.getElementById("dg-font")) { const l = document.createElement("link"); l.id = "dg-font"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Pridi:wght@500;600;700&family=Sarabun:wght@400;500;600;700;800&display=swap"; document.head.appendChild(l); }
  const st = document.createElement("style");
  st.textContent = WG_CSS + `#wgx{position:fixed;inset:0;z-index:1950;background:none!important;color:#f6e7c8;font-family:"Sarabun","Noto Sans Thai",system-ui,sans-serif;overflow:hidden}#wgx[hidden]{display:none}#wgx .bg{background:#000a!important;filter:none!important}#wgx .bg::before,#wgx .bg::after{display:none}#wgx .win.hide{display:block}`;
  st.textContent += "#wgx .mode{display:flex;gap:4px;padding:3px;border-radius:999px;background:#3a0810;border:1.5px solid #b5832a;box-shadow:inset 0 2px 4px #0008;flex:none;margin:0 auto}#wgx .mode button{font:700 15px Pridi,serif;cursor:pointer;padding:3px 16px;min-height:30px;border-radius:999px;border:0;background:transparent;color:#f0d9a8;white-space:nowrap}#wgx .mode button.on{background:linear-gradient(#c0332a,#8a1912);color:#fff;box-shadow:0 2px 0 #3a0d09,0 0 0 1.5px #ffd97a}@media (max-width:760px){#wgx .mode button{padding:3px 11px;font-size:14px}#wgx .hd2{flex-wrap:wrap}#wgx .hd2 .mode{order:3}}";
  document.head.appendChild(st);
  const root = document.createElement("div"); root.id = "wgx"; root.hidden = true; root.innerHTML = WG_HTML; document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  // สุ่มด้วยเบี้ย (ผู้ใช้สั่ง 2026-10-22 · ต้นแบบ wing_ui18.html): ปุ่มสลับโหมด + ช่องเบี้ย + หมายเหตุ ใส่ลงหน้าเดิม
  if (WG_BIA_ENABLED) $(".hd2 .ttl").insertAdjacentHTML("afterend", '<div class="mode" id="mode"><button class="on" data-m="gold">สุ่มด้วยทอง</button><button data-m="bia">สุ่มด้วยเบี้ย</button></div>');
  if (WG_BIA_ENABLED) $("#gchip").insertAdjacentHTML("beforebegin", '<span class="pill" id="bchip"><img src="/ui/shop/cowrie.png" alt="" style="width:1.35em;height:1.35em;vertical-align:-.35em"> <b id="bia">0</b></span>');
  $(".machine .btns").insertAdjacentHTML("afterend", '<div class="mnote" id="mnote" style="text-align:center;font-size:12.5px;color:#f0d9a8;min-height:1em;margin:4px 0"></div>');
  let MODE = "gold";
  const fmB = (n) => (n >= 1e6 ? `${(+(n / 1e6).toFixed(2)).toLocaleString("th-TH")}M` : n.toLocaleString("th-TH"));
  const BI = '<img src="/ui/shop/cowrie.png" alt="" style="width:1.2em;height:1.2em;vertical-align:-.3em">';

  // ---------- ข้อมูลปีก/ระดับ (shared/wingGacha.ts) ----------
  const TIER = {}; for (const t of [5, 4, 3]) { const d = WG_TIERS[String(t)]; TIER[t] = { n: d.name, c: d.color, rate: d.ratePercent, q: d.fragmentsPerDrop, need: d.fragmentsToAssemble }; }
  const LUCKY = {}; for (const t of [5, 4, 3]) LUCKY[t] = WG_TIERS[String(t)].luckyFullWingChance;
  const META = {}, W = {}, ORDER = [], LIM = [];   // ORDER = ปีกในกาชาตอนนี้ (v2) · LIM = ปีกลิมิเต็ด (ชุดแรก)
  for (const w of GACHA_WINGS) { const id = "wing-" + w.kind, v2 = w.kind.startsWith("v2_"); (w.limited ? LIM : ORDER).push(id); META[id] = { th: w.th, en: w.en, t: w.tier, c: w.color, kind: w.kind, item: w.item, lim: w.limited, fx: v2 ? w.kind.slice(3) : null }; const o = { img: new Image(), si: new Image() }; o.img.src = `${P}wing-${w.kind}.webp`; if (!v2) o.si.src = `/sprites/wings/gacha/${w.kind}.png`; o.full = o.img.src; W[id] = o; }
  /** ปีกลิมิเต็ดที่แสดง: มีแล้ว หรือมีชิ้นส่วนค้าง (ประกอบได้) */
  const limShown = () => LIM.filter((id) => S.owned[id] || (S.frag[id] || 0) > 0);
  const byTier = (a, b) => META[b].t - META[a].t;
  /** รายการในหน้าลองใส่: ปีกในกาชา + ปีกลิมิเต็ดที่มีแล้ว */
  const scOrder = () => [...ORDER.slice().sort(byTier), ...LIM.filter((id) => S.owned[id]).sort(byTier)];
  const CH = new Image(); CH.src = P + "class_sheet.png";
  const POOL = { 5: [], 4: [], 3: [] }; WG_POOL.forEach((w) => POOL[w.tier].push("wing-" + w.kind));
  const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
  const PRICE = WG_PRICE_1, PITY = WG_PITY;

  // ---------- สถานะ (มาจาก server) ----------
  let S = { gold: 0, money: 0, owned: {}, frag: {}, pity: 0, pityB: 0, hist: [], pulls: 0, cut: true, ready: false };
  try { S.cut = localStorage.getItem("wgCut") !== "0"; } catch { /* ไม่มี storage */ }
  let busy = false;
  const toast = (m) => deps.toast(m);
  const applyState = (m) => {
    S.gold = m.gold; S.pity = m.state.pity; S.pityB = m.state.pityB ?? 0; S.pulls = m.state.pulls; if (typeof m.money === "number") S.money = m.money;
    S.owned = {}; for (const k of m.owned) S.owned["wing-" + k] = 1;
    S.frag = {}; for (const [k, v] of Object.entries(m.state.frags)) S.frag["wing-" + k] = v;
    S.hist = m.state.hist.map((h) => ({ id: h.kind ? "wing-" + h.kind : null, t: h.tier, q: h.frags, lucky: h.full, refund: h.refund }));
  };
  // คำขอที่รอผลจาก server (reqId → resolve)
  const waiting = new Map();
  const ask = (msg) => new Promise((res) => { const reqId = `wg${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`; waiting.set(reqId, res); deps.send({ ...msg, reqId }); setTimeout(() => { if (waiting.has(reqId)) { waiting.delete(reqId); res({ t: "wg_err", code: "TIMEOUT", text: "เซิร์ฟเวอร์ไม่ตอบ ลองใหม่อีกครั้ง" }); } }, 15000); });

  const statCh = (t: number) => `<span class="sb">${wgBonusText(t)}</span>`;   // ตามระดับ ฟ้า 3/3 · ม่วง 5/5 · ส้ม 10/10 (HP/ATK/MATK %)   // ปีกกาชา HP +5% อย่างเดียว (ผู้ใช้สั่ง 2026-11-01)
  /* ---------- UI render ---------- */
  function renderAll() {
    $("#gold").textContent = S.gold.toLocaleString("th-TH"); $("#shards").textContent = [...ORDER, ...LIM].reduce((a, id) => a + (S.frag[id] || 0), 0).toLocaleString("th-TH");
    if (WG_BIA_ENABLED) $("#bia").textContent = fmB(S.money);
    const bia = MODE === "bia", pv = bia ? S.pityB : S.pity, PV = bia ? WG_BIA_PITY : PITY, left = PV - pv; $("#pbar").style.width = Math.min(100, pv / PV * 100) + "%";
    $("#ptxt").textContent = `สุ่ม${bia ? "ด้วยเบี้ย" : ""}มาแล้ว ${pv} ครั้งโดยไม่ได้ชิ้นส่วน${bia ? "มหากาพย์" : "ตำนาน"} · อีก ${left} ครั้งการันตี`;
    const have = bia ? S.money : S.gold, c1 = bia ? WG_BIA_PRICE : PRICE, c10 = bia ? WG_BIA_PRICE * 10 : WG_PRICE_10;
    $("#p1").disabled = busy || !S.ready || have < c1; $("#p10").disabled = busy || !S.ready || have < c10;
    const own = ORDER.filter((id) => S.owned[id]).length; $("#ch").textContent = `คลังปีกของฉัน ${own}/${ORDER.length}`;
    $("#exh").textContent = "ชิ้นส่วนครบแล้วกด “ประกอบปีก” · ปีกที่ได้อยู่ในกระเป๋าแท็บมอล · ต้องใช้: หายาก " + TIER[3].need + " · มหากาพย์ " + TIER[4].need + " · ตำนาน " + TIER[5].need;
    const worn = deps.wornWing();
    const c = $("#coll"); c.innerHTML = "";
    const lims = limShown();
    [...ORDER.slice().sort(byTier), ...(lims.length ? ["#lim", ...lims.sort(byTier)] : [])].forEach((id) => {
      if (id === "#lim") { c.insertAdjacentHTML("beforeend", '<div class="lim"><h4>ปีกลิมิเต็ด (กาชาปีกชุดแรก)</h4><p>เลิกสุ่มแล้ว ปีกที่มีอยู่ยังสวมใส่ได้ ชิ้นส่วนที่เหลือยังประกอบได้</p></div>'); return; }
      const m = META[id], has = S.owned[id], T = TIER[m.t], fr = S.frag[id] || 0, pr = Math.min(1, fr / T.need), ready = !has && fr >= T.need;
      const d = document.createElement("div"); d.className = "cc t" + m.t + (has ? " own" : "") + (ready ? " ready" : "");   // t3/t4/t5 = กรอบตามระดับ (ตำนานทองวิบวับ) d.style.setProperty("--cl", T.c);
      d.innerHTML = `<div class="ci"><img src="${W[id].full}" alt="" ${has ? "" : `style="filter:brightness(${(0.12 + pr * 0.5).toFixed(2)}) saturate(${pr.toFixed(2)}) opacity(${(0.4 + pr * 0.5).toFixed(2)})"`}><b>${has || fr ? m.th : "???"}</b>${has ? `<small>${m.en}</small>` : `<div class="fbar"><i style="width:${pr * 100}%"></i></div><small>ชิ้นส่วน ${fr}/${T.need}</small>`}<span class="st">${"★".repeat(m.t)} ${T.n}</span>${m.lim ? '<span class="ltag">ลิมิเต็ด</span>' : ""}${statCh(m.t)}<button class="cut" data-sc="${id}">✦ ลองใส่</button>${has ? `<button class="cut" data-wear="${id}">${worn === m.kind ? "✓ ถอด" : "สวมใส่"}</button><button class="cut" data-cut="${id}">▶ ดูคัทซีน</button>` : ready ? `<button class="craft" data-craft="${id}">✦ ประกอบปีก</button>` : ""}</div>`;
      c.appendChild(d);
    });
    c.querySelectorAll("[data-sc]").forEach((b) => (b.onclick = () => openSC(b.dataset.sc)));
    c.querySelectorAll("[data-craft]").forEach((b) => (b.onclick = () => craft(b.dataset.craft)));
    c.querySelectorAll("[data-wear]").forEach((b) => (b.onclick = () => { deps.useItem(META[b.dataset.wear].item); setTimeout(renderAll, 600); }));
    c.querySelectorAll("[data-cut]").forEach((b) => (b.onclick = async () => { if (busy) return; busy = true; const id = b.dataset.cut; await playCutscene({ id, t: META[id].t }); busy = false; renderAll(); }));
    $("#hist").innerHTML = S.hist.length ? S.hist.slice(0, 30).map((h) => h.id ? `<span class="hc" style="--cl:${TIER[h.t].c}">${META[h.id].th} ${"★".repeat(h.t)}${h.lucky ? " · ดวงดี ได้ปีกเลย ✦" : ` · +${h.q} ชิ้น`}</span>` : `<span class="hc" style="--cl:${TIER[h.t].c}">ครบระดับ ${TIER[h.t].n} · คืน ${h.refund} ทอง</span>`).join("") : '<span class="hint">ยังไม่เคยสุ่ม</span>';
  }
  $("#rates").innerHTML = "<tr><th>ระดับ</th><th>โอกาส</th><th>ชิ้นส่วนที่ได้ / ต้องใช้</th></tr>" + [5, 4, 3].map((t) => { const T = TIER[t], avg = (T.q[0] + T.q[1]) / 2, pulls = Math.round(T.need / (T.rate / 100 * avg / POOL[t].length)); return `<tr><td class="tg t${t}">${"★".repeat(t)} ${T.n}</td><td>${T.rate}%</td><td>${POOL[t].map((id) => META[id].th).join(" · ")}<br><span class="hint">ได้ครั้งละ ${T.q[0]}–${T.q[1]} ชิ้น · ต้องใช้ ${T.need} ชิ้น<br><b class="lk">ดวงดีได้ปีกเต็มใบทันที ${(T.rate * LUCKY[t]).toFixed(2)}% ต่อครั้ง</b><br>เฉลี่ยราว ${pulls} ครั้ง (~<i class="gi"></i> ${(pulls * PRICE).toLocaleString("th-TH")}) ต่อ 1 ปีก</span></td></tr>`; }).join("");
  { const r = root.querySelector(".rules"); if (r) {   // กติกาเขียนให้ชัด: การันตี = ชิ้นส่วน ไม่ใช่ปีกเต็มใบ (ผู้เล่นเข้าใจผิด · ผู้ใช้สั่ง 2026-11-02)
    const T = (t: 3 | 4 | 5) => WG_TIERS[String(t) as "3" | "4" | "5"], fr = (t: 3 | 4 | 5) => `${T(t).fragmentsPerDrop[0]}–${T(t).fragmentsPerDrop[1]}`, pct = (n: number) => `${+(n * 100).toFixed(2)}%`;
    r.innerHTML = `
<li>สุ่ม 1 ครั้ง = <i class="gi"></i> ${WG_PRICE_1} · สุ่ม 10 ครั้ง = <i class="gi"></i> ${WG_PRICE_10}</li>
<li><b>สุ่มได้ "ชิ้นส่วนปีก" ไม่ใช่ปีกทั้งใบ</b> เก็บชิ้นส่วนของปีกเดียวกันให้ครบ แล้วกด "ประกอบปีก" ในคลัง จึงได้ปีก</li>
<li>ชิ้นส่วนที่ต้องใช้ต่อ 1 ปีก: <b>ตำนาน ${T(5).fragmentsToAssemble} ชิ้น · มหากาพย์ ${T(4).fragmentsToAssemble} ชิ้น · หายาก ${T(3).fragmentsToAssemble} ชิ้น</b> (สุ่มได้ครั้งละ ตำนาน ${fr(5)} · มหากาพย์ ${fr(4)} · หายาก ${fr(3)} ชิ้น)</li>
<li>โอกาสต่อครั้ง: ตำนาน ${T(5).ratePercent}% · มหากาพย์ ${T(4).ratePercent}% · หายาก ${T(3).ratePercent}% · ดวงดีได้ปีกเต็มใบทันที (ตำนาน ${pct(T(5).luckyFullWingChance)} · มหากาพย์ ${pct(T(4).luckyFullWingChance)} · หายาก ${pct(T(3).luckyFullWingChance)} ของครั้งที่ออกระดับนั้น)</li>
<li><b>การันตี ${PITY} ครั้ง = ได้ชิ้นส่วนตำนาน ${fr(5)} ชิ้น ไม่ใช่ปีกตำนานทั้งใบ</b> (ต้องสะสมให้ครบ ${T(5).fragmentsToAssemble} ชิ้นก่อน) · ได้ชิ้นส่วนตำนานแล้วนับใหม่</li>
<li>สุ่ม 10 ครั้ง ถ้าไม่ได้มหากาพย์ขึ้นไปเลย ครั้งสุดท้ายจะได้ชิ้นส่วนมหากาพย์</li>
<li>ปีกเมื่อสวมใส่: <b>HP และ ATK/MATK ตำนาน +${wgHpPctOfTier(5)}% · มหากาพย์ +${wgHpPctOfTier(4)}% · หายาก +${wgHpPctOfTier(3)}%</b> · ปีกที่ได้เข้ากระเป๋าแท็บมอล กดใส่/ถอดได้</li>
<li>ปีกที่ประกอบแล้วหรือชิ้นส่วนครบแล้วจะไม่ดรอปซ้ำ · ระดับที่สุ่มออกมีชิ้นส่วนครบแล้ว (และระดับต่ำกว่าก็ครบ) <b>คืน ${WG_REFUND} ทองอัตโนมัติ</b> · กดประกอบปีกที่ชิ้นส่วนครบได้เลย</li>`; } }
  { const p1 = $("#p1 small"), p10 = $("#p10 small"); if (p1) p1.innerHTML = `<i class="gi"></i> ${WG_PRICE_1}`; if (p10) p10.innerHTML = `<i class="gi"></i> ${WG_PRICE_10} · การันตีชิ้นส่วนมหากาพย์ขึ้นไป`; }

  /* ---------- orb canvas ---------- */
  const ORBI = new Image(); let ORBOK = false; ORBI.onload = () => (ORBOK = true); ORBI.src = P + "orb_strip.webp"; const ORBW = 274, ORBH = 330;
  const FIC = ["orb_rare_a", "orb_rare_b", "orb_epic_a", "orb_epic_b", "orb_legend_a", "orb_legend_b"].map((n) => `${P}${n}.png`);
  const icoOf = (t, id) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return FIC[t === 3 ? h % 2 : t === 4 ? 2 + h % 2 : 4 + h % 2]; };
  const CIRI = new Image(); let CIROK = false; CIRI.onload = () => (CIROK = true); CIRI.src = P + "circle_strip.webp"; const CIRW = 260, CIRH = 200;
  const BSTI = new Image(); let BSTOK = false; BSTI.onload = () => (BSTOK = true); BSTI.src = P + "burst_strip.webp"; const BSTW = 300, BSTH = 300; let T00 = performance.now(); const SB = [];
  const spr = (c, img, fw, fh, f, x, y, w, h, al) => { c.globalAlpha = al; c.drawImage(img, f * fw, 0, fw, fh, x, y, w, h); };
  const xf = (c, img, fw, fh, f, x, y, w, h, al, wrap, base) => { const i = Math.floor(f), a = f - i; const i0 = wrap ? i % wrap : i, i1 = wrap ? (i + 1) % wrap : i + 1; spr(c, img, fw, fh, (base || 0) + i0, x, y, w, h, al); if (a > 0.001) spr(c, img, fw, fh, (base || 0) + i1, x, y, w, h, al * a); c.globalAlpha = 1; };
  const orb = $("#orb"), oc = orb.getContext("2d"); const O = { mode: "idle", p: 0, col: "#ffb938", t0: 0 };
  function drawOrb(t) {
    const c = oc; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 420, 420);
    const p = O.p, col = O.col, sh = Math.sin(t / 18) * p * 5, cx = 210 + sh, cy = 190 + Math.cos(t / 23) * p * 3;
    const g0 = c.createRadialGradient(cx, cy, 10, cx, cy, 200); g0.addColorStop(0, hexA(col, 0.35 + p * 0.3)); g0.addColorStop(1, hexA(col, 0)); c.fillStyle = g0; c.fillRect(0, 0, 420, 420);
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.28 + t / (2600 - p * 1800), L = 170 + p * 50 + Math.sin(t / 300 + i) * 10, gg = c.createLinearGradient(cx, cy, cx + Math.cos(a) * L, cy + Math.sin(a) * L); gg.addColorStop(0, hexA(col, 0)); gg.addColorStop(0.6, hexA(col, 0.16 + p * 0.2)); gg.addColorStop(1, hexA(col, 0)); c.strokeStyle = gg; c.lineWidth = 5 + p * 4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L); c.stroke(); }
    c.globalCompositeOperation = "source-over";
    if (CIROK) { const lt = performance.now() - T00, ww = 340, hh = ww * CIRH / CIRW, X0 = 210 - ww / 2, Y0 = 338 - hh / 2, al = Math.min(1, 0.5 + lt / 900);
      if (lt < 900) xf(c, CIRI, CIRW, CIRH, Math.min(3.999, lt / 900 * 4), X0, Y0, ww, hh, al, 0, 0);
      else if (O.mode === "charge") xf(c, CIRI, CIRW, CIRH, 0.5 - 0.5 * Math.cos(t / 110 * Math.PI), X0, Y0, ww, hh, 1, 0, 6);
      else xf(c, CIRI, CIRW, CIRH, 0.5 - 0.5 * Math.cos(t / 320 * Math.PI), X0, Y0, ww, hh, 1, 0, 4); c.globalAlpha = 1; }
    if (ORBOK) { const hh = 330, ww = hh * ORBW / ORBH, x0 = cx - ww / 2, y0 = 386 - hh + Math.sin(t / 700) * (O.mode === "charge" ? 1 : 3); c.imageSmoothingEnabled = true;
      const idle = O.mode !== "charge", ph = (t / 190) % 6, f = idle ? (ph < 3 ? ph : 6 - ph) : Math.min(14.999, 3 + p * 12);
      xf(c, ORBI, ORBW, ORBH, f, x0, y0, ww, hh, 1, 0, 0);
      c.globalCompositeOperation = "lighter";
      if (!idle && p > 0.3) xf(c, ORBI, ORBW, ORBH, f, x0, y0, ww, hh, p * 0.25, 0, 0);
      c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; }
  }

  /* ---------- pixel char preview ---------- */
  const bbc = {}; const bbr = {}; const tmp = document.createElement("canvas"); tmp.width = tmp.height = 64; const tc = tmp.getContext("2d", { willReadFrequently: true });
  function bbox(f) { if (bbc[f]) return bbc[f]; tc.clearRect(0, 0, 64, 64); tc.drawImage(CH, f * 64, 0, 64, 64, 0, 0, 64, 64); const d = tc.getImageData(0, 0, 64, 64).data; let x0 = 64, y0 = 64, x1 = 0, y1 = 0; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (d[(y * 64 + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return (bbc[f] = [x0, y0, x1 + 1, y1 + 1]); }
  function bboxR(f, row) { const k = row + "," + f; if (bbr[k]) return bbr[k]; tc.clearRect(0, 0, 64, 64); tc.drawImage(CH, f * 64, row * 64, 64, 64, 0, 0, 64, 64); const d = tc.getImageData(0, 0, 64, 64).data; let x0 = 64, y0 = 64, x1 = 0, y1 = 0; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (d[(y * 64 + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return (bbr[k] = [x0, y0, x1 + 1, y1 + 1]); }
  const DROW = [0, 1, 2, 3, 4, 3, 2, 1];
  /* ===== WFX: เอฟเฟกต์บนตัวปีกชุด v2 (ปีกนิ่ง ไม่กระพือ) · พอร์ตจาก art/gacha/wing_v2/source/fx_wing_body.js · META[id].fx = ชื่อเอฟเฟกต์ ===== */
  const WFX = (() => {
    const C = { thunder: ["#6ad8ff", "#ffffff", "#2a7aff"], jade: ["#3fd0a0", "#ffd86a", "#0a6a5a"], crystal: ["#bfe6ff", "#ffffff", "#8a9aff"], leaf: ["#6ad04a", "#ffd86a", "#2a7a2a"], golden: ["#ffd24a", "#fff3c8", "#d8322a"], phoenix: ["#ff6a1a", "#ffd24a", "#3a0a0a"], peacock: ["#3ad87a", "#5ab8ff", "#ffd86a"], wave: ["#4aa8ff", "#e8f6ff", "#1a5ad8"] };
    const RATE = { thunder: 26, golden: 22, phoenix: 40, crystal: 16, peacock: 18, wave: 24, jade: 16, leaf: 12 };
    const cache = {};
    function edges(c) { const g = c.getContext("2d", { willReadFrequently: true }), W_ = c.width, H_ = c.height, d = g.getImageData(0, 0, W_, H_).data, pts = []; const A = (x, y) => (x < 0 || y < 0 || x >= W_ || y >= H_ ? 0 : d[(y * W_ + x) * 4 + 3]);
      for (let y = 0; y < H_; y += 3) for (let x = 0; x < W_; x += 3) { if (A(x, y) > 140 && (A(x - 4, y) < 40 || A(x + 4, y) < 40 || A(x, y - 4) < 40 || A(x, y + 4) < 40)) pts.push([x, y]); } return pts; }
    function prep(id) { if (cache[id]) return cache[id]; const w = W[id]; if (!w || !w.img.naturalWidth) return null; const im = w.img, iw = im.naturalWidth, ih = im.naturalHeight, hw = Math.floor(iw / 2);
      const mk = (x0, ww) => { const c = document.createElement("canvas"); c.width = ww; c.height = ih; c.getContext("2d", { willReadFrequently: true }).drawImage(im, x0, 0, ww, ih, 0, 0, ww, ih); return c; }, oc = (c) => { const o = document.createElement("canvas"); o.width = c.width; o.height = c.height; return o; };
      const L = mk(0, hw), R = mk(hw, iw - hw); return (cache[id] = { L, R, eL: edges(L), eR: edges(R), cL: oc(L), cR: oc(R) }); }
    function wpt(tr, px, py) { return [tr.ox + (tr.side < 0 ? -tr.ww + px * tr.ww / tr.iw : px * tr.ww / tr.iw) * tr.sx, tr.oy - tr.h * 0.5 + py * tr.h / tr.ih]; }
    function boltW(x0, y0, x1, y1, d) { if (!d) return [[x0, y0], [x1, y1]]; const L = Math.hypot(x1 - x0, y1 - y0) * 0.25, mx = (x0 + x1) / 2 + rnd(-1, 1) * L, my = (y0 + y1) / 2 + rnd(-1, 1) * L; return boltW(x0, y0, mx, my, d - 1).concat(boltW(mx, my, x1, y1, d - 1).slice(1)); }
    function star(X, x, y, s, r) { X.save(); X.translate(x, y); X.rotate(r); X.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? s * 0.35 : s * 1.6, a = i * Math.PI / 4; X.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } X.closePath(); X.fill(); X.restore(); }
    const has = (id) => !!id && !!META[id]?.fx;
    /* X=context, t=วินาที, (cx,cy)=จุดกึ่งกลางปีก, h=ความสูงปีก, sxs=บีบแนวนอน(หมุนตัว), st={P:[],lt:0} */
    function draw(X, id, t, cx, cy, h, sxs, st, layer = "all") { t = Math.max(0, t); const wi = prep(id); if (!wi) return; X.save(); X.imageSmoothingEnabled = true; const k = META[id].fx, c = C[k] || C.golden, u = h / 232;
      if (layer !== "fx") { const pulse = 0.5 + 0.5 * Math.sin(t * 3), hue = k === "peacock" ? `hue-rotate(${Math.sin(t * 1.5) * 35}deg) saturate(1.3)` : "none"; st.WT = [];
        for (const side of [-1, 1]) { const im = side < 0 ? wi.L : wi.R, oc = side < 0 ? wi.cL : wi.cR, ww = im.width * h / im.height;
          const g = oc.getContext("2d"); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, oc.width, oc.height); g.drawImage(im, 0, 0); g.globalCompositeOperation = "source-atop";
          const band = ((t * 0.55 + (side < 0 ? 0 : 0.15)) % 1.6 - 0.3) * oc.height, gr = g.createLinearGradient(0, band - oc.height * 0.24, oc.width * 0.4, band + oc.height * 0.24); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,240,.6)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, oc.width, oc.height);
          g.fillStyle = c[0]; g.globalAlpha = 0.04 + pulse * 0.08; g.fillRect(0, 0, oc.width, oc.height); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
          const tr = { side, ox: cx + side * h * 0.013 * sxs, oy: cy, sx: sxs, ww, h, iw: im.width, ih: im.height }; st.WT.push({ tr, e: side < 0 ? wi.eL : wi.eR });
          X.save(); X.translate(tr.ox, tr.oy); X.scale(sxs, 1); X.globalCompositeOperation = "lighter"; X.globalAlpha = 0.3 + pulse * 0.3; X.filter = `blur(${(10 + pulse * 8) * u}px) brightness(1.3) ${hue}`; X.drawImage(oc, side < 0 ? -ww * 1.04 : 0, -h * 0.52, ww * 1.04, h * 1.04); X.restore();
          X.save(); X.translate(tr.ox, tr.oy); X.scale(sxs, 1); X.globalAlpha = 1; X.filter = hue; X.shadowColor = c[0]; X.shadowBlur = (18 + pulse * 16) * u; X.drawImage(oc, side < 0 ? -ww : 0, -h * 0.5, ww, h); X.restore(); }
        X.filter = "none"; X.shadowBlur = 0; X.globalAlpha = 1; X.globalCompositeOperation = "source-over"; }
      if (layer !== "wing") fxp(X, k, c, t, u, st); X.restore(); }
    function fxp(X, k, c, t, u, st) { const dt = Math.max(0, Math.min(0.05, t - (st.lt || t))); st.lt = t; st.P = st.P || []; const WT = st.WT || [], P = st.P, rate = RATE[k] || 16;
      for (const { tr, e } of WT) { if (!e.length) continue; let n = rate * dt * 2 * 0.5; while (n > 0) { if (Math.random() < n) { const p = e[(Math.random() * e.length) | 0], [x, y] = wpt(tr, p[0], p[1]), o = tr.side;
        const q = { x, y, l: 0, c: c[(Math.random() * c.length) | 0], k, rot: rnd(0, 6.3) };
        if (k === "phoenix") { q.vx = o * rnd(5, 30); q.vy = rnd(-110, -50); q.m = rnd(0.5, 1); q.s = rnd(5, 11); }
        else if (k === "thunder") { q.vx = o * rnd(20, 70); q.vy = rnd(-40, 40); q.m = rnd(0.2, 0.4); q.s = rnd(2, 3); }
        else if (k === "golden") { q.vx = o * rnd(5, 25); q.vy = rnd(-30, 10); q.m = rnd(0.6, 1.2); q.s = rnd(3, 6); }
        else if (k === "crystal") { q.vx = o * rnd(10, 40); q.vy = rnd(-20, 20); q.m = rnd(0.6, 1.1); q.s = rnd(4, 8); }
        else if (k === "wave") { q.vx = o * rnd(20, 60); q.vy = rnd(-80, -20); q.g = 220; q.m = rnd(0.6, 1); q.s = rnd(2, 4); }
        else if (k === "leaf") { q.vx = o * rnd(10, 40); q.vy = rnd(10, 40); q.m = rnd(1.2, 2); q.s = rnd(5, 8); }
        else if (k === "peacock") { q.vx = o * rnd(10, 40); q.vy = rnd(-40, -10); q.m = rnd(0.8, 1.4); q.s = rnd(3, 6); q.hue = rnd(0, 360); }
        else { q.vx = o * rnd(5, 25); q.vy = rnd(-40, -15); q.m = rnd(0.8, 1.4); q.s = rnd(5, 8); }
        q.vx *= u; q.vy *= u; q.s *= u; if (q.g) q.g *= u; P.push(q); } n -= 1; } }
      X.save(); X.globalCompositeOperation = "lighter";
      for (const q of P) { q.l += dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.g) q.vy += q.g * dt; q.rot += dt * 3; const a = Math.max(0, 1 - q.l / q.m); X.globalAlpha = a; X.fillStyle = q.c; X.strokeStyle = q.c;
        if (q.k === "phoenix") { const r = q.s * (1 - q.l / q.m * 0.5), gr = X.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 2); gr.addColorStop(0, "rgba(255,240,180,1)"); gr.addColorStop(0.4, "rgba(255,140,30,.8)"); gr.addColorStop(1, "rgba(200,20,0,0)"); X.fillStyle = gr; X.fillRect(q.x - r * 2, q.y - r * 2, r * 4, r * 4); }
        else if (q.k === "thunder") { X.lineWidth = q.s; X.beginPath(); X.moveTo(q.x, q.y); X.lineTo(q.x - q.vx * 0.08 + rnd(-6, 6) * u, q.y - q.vy * 0.08 + rnd(-6, 6) * u); X.stroke(); }
        else if (q.k === "golden" || q.k === "crystal") { star(X, q.x, q.y, q.s * a, q.rot); }
        else if (q.k === "leaf") { X.globalCompositeOperation = "source-over"; X.save(); X.translate(q.x, q.y); X.rotate(q.rot); X.beginPath(); X.ellipse(0, 0, q.s, q.s * 0.45, 0, 0, 7); X.fill(); X.restore(); X.globalCompositeOperation = "lighter"; }
        else if (q.k === "peacock") { X.fillStyle = `hsl(${(q.hue + t * 120) % 360},90%,65%)`; X.beginPath(); X.arc(q.x, q.y, q.s * a, 0, 7); X.fill(); }
        else if (q.k === "wave") { X.beginPath(); X.ellipse(q.x, q.y, q.s, q.s * 1.5, Math.atan2(q.vy, q.vx), 0, 7); X.fill(); }
        else { X.save(); X.translate(q.x, q.y); X.rotate(q.rot * 0.3); X.lineWidth = 1.5 * u; X.beginPath(); X.moveTo(0, -q.s); X.quadraticCurveTo(q.s, 0, 0, q.s); X.quadraticCurveTo(-q.s, 0, 0, -q.s); X.stroke(); X.restore(); } }
      st.P = P.filter((q) => q.l < q.m).slice(-700);
      if (k === "thunder") { for (const { tr, e } of WT) { if (!e.length) continue; for (let j = 0; j < 3; j++) { if (Math.random() < 0.45) continue; const i0 = (Math.random() * e.length) | 0, p0 = e[i0], p1 = e[Math.min(e.length - 1, i0 + ((Math.random() * 40) | 0) + 10)], [x0, y0] = wpt(tr, p0[0], p0[1]), [x1, y1] = wpt(tr, p1[0], p1[1]), pts = boltW(x0, y0, x1, y1, 4);
        for (const [lw, al, cc] of [[6, 0.35, "#4ab8ff"], [2, 1, "#e8f8ff"]]) { X.globalAlpha = al; X.strokeStyle = cc; X.lineWidth = lw * u; X.beginPath(); pts.forEach((p, i) => (i ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1]))); X.stroke(); } } } }
      if (k === "phoenix") { for (const { tr, e } of WT) { if (!e.length) continue; for (let j = 0; j < 6; j++) { const p = e[((j * 97 + Math.floor(t * 6)) * 13) % e.length], [x, y] = wpt(tr, p[0], p[1]), hh = (30 + 18 * Math.sin(t * 9 + j)) * u, gr = X.createLinearGradient(0, y, 0, y - hh); gr.addColorStop(0, "rgba(255,200,80,.8)"); gr.addColorStop(1, "rgba(255,40,0,0)"); X.globalAlpha = 1; X.fillStyle = gr; X.beginPath(); X.moveTo(x - 7 * u, y); X.quadraticCurveTo(x + (-9 + Math.sin(t * 12 + j) * 6) * u, y - hh * 0.5, x, y - hh); X.quadraticCurveTo(x + (9 + Math.sin(t * 10 + j) * 6) * u, y - hh * 0.5, x + 7 * u, y); X.fill(); } } }
      for (const { tr, e } of WT) { if (!e.length) continue; for (let j = 0; j < 4; j++) { const p = e[((j * 131 + Math.floor(t * 4) * 7) * 17) % e.length], [x, y] = wpt(tr, p[0], p[1]), tw = Math.max(0, Math.sin(t * 6 + j * 1.7)); X.globalAlpha = tw; X.fillStyle = "#ffffff"; star(X, x, y, (4 + tw * 5) * u, t); } }
      X.restore(); }
    return { draw, has, prep };
  })();
  let CHA = {}; const NST = new WeakMap();
  /** ภาพตัวละคร + ปีก v2 ตอนเปิดได้ปีก (ผืนผ้าใบ 384) */
  function drawCharN(ctx, id, t) { const st = NST.get(ctx) || { P: [] }; NST.set(ctx, st); const f = Math.floor(t / 160) % 9, bb = bbox(f), h = bb[3] - bb[1], s = 3, ox = 48, oy = 40, W_ = ctx.canvas.width;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W_, W_); WFX.draw(ctx, id, t / 1000, ox + 48 * s, oy + (28 + bb[1] + h * 0.36 + 6) * s, h * 1.75 * s, 1, st); ctx.imageSmoothingEnabled = false; ctx.drawImage(CH, f * 64, 0, 64, 64, ox + 16 * s, oy + 28 * s, 64 * s, 64 * s); }
  function drawCharDir(ctx, id, t, ang) {
    const w = W[id], nw = WFX.has(id); if (!CH.naturalWidth || (!nw && !w.si.naturalWidth)) return;
    if (nw) {   // ปีก v2: วาดเฉพาะตัวละคร ปีกวาดด้วย WFX ในผืนผ้าใบหน้าลองใส่ (scDraw) · ตามต้นแบบ drawCharDir
      const dir = ((Math.round(ang / 45) % 8) + 8) % 8, row = DROW[dir], mir = dir > 4, f = dir === 0 ? Math.floor(t / 160) % 9 : 0, bb = bboxR(f, row), h = bb[3] - bb[1], th = ang * Math.PI / 180;
      const fw = 78, fh = 78, cy = bb[1] + Math.round(h * 0.36), px = 32 - Math.floor(fw / 2), py = cy - Math.round(fh * 0.42);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 96, 96); ctx.save(); ctx.translate(16, 28); ctx.imageSmoothingEnabled = false;
      if (mir) { ctx.translate(64, 0); ctx.scale(-1, 1); } ctx.drawImage(CH, f * 64, row * 64, 64, 64, 0, 0, 64, 64); ctx.restore();
      CHA = { x: 16 + px + fw / 2 - Math.sin(th) * fw * 0.1, y: 28 + py + fh / 2, bh: h, sx: Math.max(0.2, Math.abs(Math.cos(th))), front: Math.cos(th) < -0.2, nw: true };
      return;
    }
    CHA = { nw: false };
    const dir = ((Math.round(ang / 45) % 8) + 8) % 8, row = DROW[dir], mir = dir > 4, f = dir === 0 ? Math.floor(t / 160) % 9 : 0, fxk = Math.floor(t / 130) % 8, bb = bboxR(f, row), h = bb[3] - bb[1];
    const fw = w.si.naturalWidth / 8, fh = w.si.naturalHeight, cy = bb[1] + Math.round(h * 0.36), px = 32 - Math.floor(fw / 2), py = cy - Math.round(fh * 0.42);
    const th = ang * Math.PI / 180, sx = Math.max(0.2, Math.abs(Math.cos(th))), front = Math.cos(th) < -0.2;
    const wing = () => { ctx.save(); ctx.translate(px + fw / 2 - Math.sin(th) * fw * 0.1, py + fh / 2); ctx.scale(sx, 1); ctx.drawImage(w.si, fxk * fw, 0, fw, fh, -fw / 2, -fh / 2, fw, fh); ctx.restore(); };
    const ch = () => { ctx.save(); if (mir) { ctx.translate(64, 0); ctx.scale(-1, 1); } ctx.drawImage(CH, f * 64, row * 64, 64, 64, 0, 0, 64, 64); ctx.restore(); };
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 96, 96); ctx.save(); ctx.translate(16, 28); ctx.imageSmoothingEnabled = false;
    if (front) { ch(); wing(); } else { wing(); ch(); } ctx.restore();
  }
  function drawChar(ctx, id, t) {
    if (WFX.has(id)) return drawCharN(ctx, id, t);
    const w = W[id]; if (!CH.naturalWidth || !w.si.naturalWidth) return; const f = Math.floor(t / 160) % 9, fxk = Math.floor(t / 130) % 8, bb = bbox(f), h = bb[3] - bb[1];
    const fw = w.si.naturalWidth / 8, fh = w.si.naturalHeight, cy = bb[1] + Math.round(h * 0.36), px = 32 - Math.floor(fw / 2), py = cy - Math.round(fh * 0.42);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 96, 96); ctx.save(); ctx.translate(16, 28); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(w.si, fxk * fw, 0, fw, fh, px, py, fw, fh); ctx.drawImage(CH, f * 64, 0, 64, 64, 0, 0, 64, 64); ctx.restore();
  }

  /* ---------- fragment tiles ---------- */
  const GX = 6, GY = 4, NT = GX * GY, ORD = {}, SILH = {};
  function tileOrder(id) { if (ORD[id]) return ORD[id]; let s = 0; for (const ch of id) s = (s * 31 + ch.charCodeAt(0)) >>> 0; const sc = silh(id), sx = sc.getContext("2d"), tw = sc.width / GX, th = sc.height / GY; const a = [...Array(NT).keys()].filter((k) => { const d = sx.getImageData((k % GX) * tw, ((k / GX) | 0) * th, tw, th).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n > tw * th * 0.04; }); for (let i = a.length - 1; i > 0; i--) { s = (s * 1664525 + 1013904223) >>> 0; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return (ORD[id] = a); }
  function silh(id) { if (SILH[id]) return SILH[id]; const im = W[id].img, c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = "#3a2230"; x.fillRect(0, 0, c.width, c.height); return (SILH[id] = c); }
  const tilesFor = (n, need, L) => (n >= need ? L : Math.max(n > 0 ? 1 : 0, Math.floor(n / need * L)));
  function drawFrag(ctx, id, b, a, need, t) {
    const im = W[id].img, w = im.naturalWidth, h = im.naturalHeight; if (!w) return; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); ctx.globalAlpha = 1;
    ctx.drawImage(silh(id), 0, 0);
    const ord = tileOrder(id), tb = tilesFor(b, need, ord.length), ta = tilesFor(a, need, ord.length), tw = w / GX, th = h / GY, nn = Math.max(1, ta - tb);
    for (let i = 0; i < ta; i++) { const k = ord[i], gx = k % GX, gy = (k / GX) | 0; let al = 1, fl = 0;
      if (i >= tb) { const st2 = 350 + (i - tb) * Math.min(240, 1000 / nn), q = (t - st2) / 520; if (q < 0) continue; al = Math.min(1, q * 3); fl = Math.max(0, 1 - q); }
      ctx.save(); ctx.beginPath(); ctx.rect(gx * tw, gy * th, tw, th); ctx.clip(); ctx.globalAlpha = al; ctx.drawImage(im, 0, 0);
      if (fl > 0) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = fl * 0.9; ctx.drawImage(im, 0, 0); ctx.fillStyle = "#fff"; ctx.globalAlpha = fl * 0.35; ctx.fillRect(gx * tw, gy * th, tw, th); }
      ctx.restore(); }
    ctx.strokeStyle = "rgba(255,220,140,.14)"; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 1; x < GX; x++) { ctx.moveTo(x * tw, 0); ctx.lineTo(x * tw, h); } for (let y = 1; y < GY; y++) { ctx.moveTo(0, y * th); ctx.lineTo(w, y * th); } ctx.stroke();
  }

  /* ---------- reveal fx canvas ---------- */
  const ov = $("#ov"), fx = $("#fx"), fc = fx.getContext("2d"); let parts = [], rings = [], ovOn = false, rvc = null;
  function fitFx() { const r = ov.getBoundingClientRect(); fx.width = Math.max(300, r.width) * 1.5; fx.height = Math.max(300, r.height) * 1.5; }
  function burstFx(col, n, cx, cy) { if (n >= 40 && BSTOK) { const gold = col === "#ffcf3a" || col === "#fff3b0", pur = col === "#b45aff"; SB.push({ t: 0, L: gold ? 1.1 : 0.9, cx, cy, row: gold ? 1 : 0, hue: pur ? 70 : 0, sc: (n >= 200 ? 2.2 : n >= 100 ? 1.7 : 1.3) * Math.min(fx.width, fx.height) / 700 }); }
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(120, 640); parts.push({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.8 - 60, t: 0, L: rnd(0.9, 2.4), c: Math.random() < 0.35 ? "#ffffff" : col, sz: rnd(2, 6), k: Math.random() < 0.3 ? "x" : "o" }); }
    rings.push({ t: 0, L: 1.1, c: col, cx, cy, max: Math.min(fx.width, fx.height) * 0.5 }); rings.push({ t: -0.15, L: 1.5, c: "#ffffff", cx, cy, max: Math.min(fx.width, fx.height) * 0.7 }); }
  function fxFrame(dt) {
    fc.setTransform(1, 0, 0, 1, 0, 0); fc.clearRect(0, 0, fx.width, fx.height); fc.globalCompositeOperation = "lighter";
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt / 1000; if (p.t > p.L) { parts.splice(i, 1); continue; } const s = dt / 1000, f = Math.exp(-1.4 * s); p.vx *= f; p.vy = p.vy * f + 80 * s; p.x += p.vx * s; p.y += p.vy * s;
      const u = p.t / p.L, a = Math.sin(Math.PI * u), R = p.sz * (p.k === "x" ? 4 : 3); const g = fc.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 2); g.addColorStop(0, hexA(p.c, a)); g.addColorStop(1, hexA(p.c, 0)); fc.fillStyle = g; fc.beginPath(); fc.arc(p.x, p.y, R * 2, 0, 6.3); fc.fill(); }
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t += dt / 1000; if (r.t < 0) continue; if (r.t > r.L) { rings.splice(i, 1); continue; } const u = r.t / r.L, e = 1 - Math.pow(1 - u, 3); fc.strokeStyle = hexA(r.c, (1 - u) * 0.8); fc.lineWidth = 22 * (1 - u) + 2; fc.beginPath(); fc.arc(r.cx, r.cy, r.max * e, 0, 6.3); fc.stroke(); }
    fc.globalCompositeOperation = "lighter";
    for (let i = SB.length - 1; i >= 0; i--) { const s = SB[i]; s.t += dt / 1000; if (s.t > s.L) { SB.splice(i, 1); continue; } const u = s.t / s.L, e = 1 - Math.pow(1 - Math.min(1, u * 1.15), 2), ff = Math.min(2.999, e * 3), k = 0.8 + 0.45 * e, w = BSTW * s.sc * k, h = BSTH * s.sc * k, al = Math.min(1, (1 - u) * 2.4); fc.save(); if (s.hue) fc.filter = "hue-rotate(" + s.hue + "deg)"; xf(fc, BSTI, BSTW, BSTH, ff, s.cx - w / 2, s.cy - h / 2, w, h, al, 0, s.row * 4); fc.restore(); }
    fc.globalCompositeOperation = "source-over";
  }

  /* ---------- cinematic cutscene (epic / legendary) ---------- */
  const cso = $("#cso"), cs = $("#cs"), cg = cs.getContext("2d");
  const E = { out: (t) => 1 - Math.pow(1 - t, 3), back: (t) => { const c1 = 1.6, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }, sm: (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); }, cl: (a, b, t) => Math.max(0, Math.min(1, (t - a) / (b - a))) };
  const sil = document.createElement("canvas"); sil.width = sil.height = 64; const sgc = sil.getContext("2d");
  const TL = {
    5: { bars: [0, 700], rise: [700, 2000], strikes: [1150, 1750, 2350], unfurl: [2350, 3700], charge: [3000, 3700], flash: 3700, title: 4200, end: 7000, cap: "✦ ตำนานปรากฏ ✦" },
    4: { bars: [0, 500], rise: [500, 1500], strikes: [1550], unfurl: [1750, 2750], charge: [2300, 2750], flash: 2750, title: 3150, end: 4900, cap: "✦ มหากาพย์ ✦" },
    3: { bars: [0, 500], rise: [500, 1500], strikes: [1550], unfurl: [1750, 2750], charge: [2300, 2750], flash: 2750, title: 3150, end: 4900, cap: "✦ หายาก ✦" } };
  function bolt(x0, y0, x1, y1, d) { if (d === 0) return [[x0, y0], [x1, y1]]; const mx = (x0 + x1) / 2 + rnd(-1, 1) * Math.hypot(x1 - x0, y1 - y0) * 0.18, my = (y0 + y1) / 2 + rnd(-1, 1) * Math.hypot(x1 - x0, y1 - y0) * 0.06; const a = bolt(x0, y0, mx, my, d - 1), b = bolt(mx, my, x1, y1, d - 1); return a.concat(b.slice(1)); }
  const BACK = {
    "wing-garuda": (g, t, cx, cy, u, k) => { g.save(); g.translate(cx, cy); g.rotate(t / 7000); for (let i = 0; i < 30; i++) { g.rotate(Math.PI * 2 / 30); const L = (230 + 16 * Math.sin(t / 300 + i)) * u, r0 = 150 * u, gr = g.createLinearGradient(0, -r0, 0, -L); gr.addColorStop(0, `rgba(255,200,60,${0.55 * k})`); gr.addColorStop(1, "rgba(255,140,30,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(-9 * u, -r0); g.lineTo(0, -L); g.lineTo(9 * u, -r0); g.fill(); } g.restore(); g.strokeStyle = `rgba(255,213,74,${0.5 * k})`; g.lineWidth = 3 * u; g.beginPath(); g.arc(cx, cy, 150 * u, 0, 6.3); g.stroke(); },
    "wing-kranok": (g, t, cx, cy, u, k) => { g.save(); g.translate(cx, cy); g.rotate(t / 6000); for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); const gr = g.createLinearGradient(0, -130 * u, 0, -215 * u); gr.addColorStop(0, `rgba(255,205,90,${0.6 * k})`); gr.addColorStop(1, "rgba(255,205,90,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -128 * u); g.quadraticCurveTo(30 * u, -170 * u, 0, -220 * u); g.quadraticCurveTo(-30 * u, -170 * u, 0, -128 * u); g.fill(); } g.rotate(-t / 3500); for (let i = 0; i < 28; i++) { g.rotate(Math.PI / 14); g.fillStyle = `rgba(255,233,160,${0.6 * k})`; g.beginPath(); g.arc(0, -236 * u, 3 * u, 0, 6.3); g.fill(); } g.restore(); g.strokeStyle = `rgba(255,207,90,${0.5 * k})`; g.lineWidth = 2.4 * u; [120, 246].forEach((r) => { g.beginPath(); g.arc(cx, cy, r * u, 0, 6.3); g.stroke(); }); },
    "wing-naga": (g, t, cx, cy, u, k) => { for (let i = 0; i < 4; i++) { const q = (t / 1600 + i / 4) % 1; g.strokeStyle = `rgba(52,230,180,${(1 - q) * 0.5 * k})`; g.lineWidth = 4 * u; g.beginPath(); g.ellipse(cx, cy + 120 * u, (60 + q * 320) * u, (16 + q * 70) * u, 0, 0, 6.3); g.stroke(); } },
    "wing-kinnari": (g, t, cx, cy, u, k) => { ["#ff5a5a", "#ff9a3c", "#ffe14a", "#5af078", "#46d6ff", "#6a78ff", "#c46aff"].forEach((c, i) => { g.strokeStyle = hexA(c, (0.28 + 0.1 * Math.sin(t / 500 + i)) * k); g.lineWidth = 10 * u; g.beginPath(); g.arc(cx, cy + 130 * u, (290 + i * 11) * u, Math.PI * 1.07, Math.PI * 1.93); g.stroke(); }); },
    "wing-flame": (g, t, cx, cy, u, k) => { for (let i = 0; i < 30; i++) { const a = i / 30 * 6.28 + t / 700, x = cx + Math.cos(a) * 220 * u, y = cy + 130 * u + Math.sin(a) * 46 * u, fl = 0.5 + 0.5 * Math.sin(t / 90 + i * 1.7), gr = g.createRadialGradient(x, y, 0, x, y, 34 * u); gr.addColorStop(0, `rgba(255,${(150 + fl * 80) | 0},40,${0.6 * k})`); gr.addColorStop(1, "rgba(255,90,20,0)"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 34 * u, 0, 6.3); g.fill(); } },
  };
  /** ชั้นเอฟเฟกต์ใหญ่ร่วมทุกปีก v2 (art/gacha/wing_v2/source/fx_grand_layer.js) */
  function GRAND(g, t, cx, cy, u, k, c1, c2, c3) {
    g.save(); g.translate(cx, cy); g.rotate(t / 9000); for (let i = 0; i < 36; i++) { g.rotate(Math.PI / 18); const L = ((i % 2 ? 420 : 300) + 40 * Math.sin(t / 320 + i)) * u, gr = g.createLinearGradient(0, -60 * u, 0, -L); gr.addColorStop(0, hexA(c1, 0.42 * k)); gr.addColorStop(1, hexA(c1, 0)); g.fillStyle = gr; g.beginPath(); g.moveTo(-(i % 2 ? 6 : 10) * u, -60 * u); g.lineTo(0, -L); g.lineTo((i % 2 ? 6 : 10) * u, -60 * u); g.fill(); } g.restore();
    const R = 300 * u; g.save(); g.translate(cx, cy);
    for (let L = 0; L < 3; L++) { g.save(); g.rotate(t / (5000 + L * 1800) * (L % 2 ? -1 : 1)); const r = R * (1 - L * 0.18); g.strokeStyle = hexA(L === 1 ? c2 : c1, (0.75 - L * 0.15) * k); g.lineWidth = (L ? 2 : 3.5) * u; g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.stroke(); g.setLineDash([10 * u, 8 * u]); g.beginPath(); g.arc(0, 0, r - 14 * u, 0, 6.3); g.stroke(); g.setLineDash([]);
      const n = L ? 12 : 24; for (let i = 0; i < n; i++) { g.rotate(Math.PI * 2 / n); g.fillStyle = hexA(c2, 0.85 * k); g.beginPath(); g.moveTo(0, -r - 8 * u); g.lineTo(5 * u, -r); g.lineTo(0, -r + 8 * u); g.lineTo(-5 * u, -r); g.fill(); }
      if (L === 1) { g.strokeStyle = hexA(c3, 0.6 * k); g.lineWidth = 2 * u; for (let s = 0; s < 2; s++) { g.beginPath(); for (let i = 0; i <= 3; i++) { const a = i / 3 * 6.283 + s * Math.PI / 3 - Math.PI / 2; i ? g.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86) : g.moveTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); } g.stroke(); } }
      g.restore(); }
    const p = (t % 1300) / 1300; for (let i = 0; i < 2; i++) { const q = (p + i * 0.5) % 1; g.strokeStyle = hexA(c2, (1 - q) * 0.8 * k); g.lineWidth = (6 - q * 4) * u; g.beginPath(); g.arc(0, 0, R * (0.3 + q * 1.4), 0, 6.3); g.stroke(); }
    g.restore();
    g.save(); g.translate(cx, cy + 170 * u); g.scale(1, 0.28); g.rotate(-t / 3000); g.strokeStyle = hexA(c1, 0.8 * k); g.lineWidth = 5 * u; g.beginPath(); g.arc(0, 0, 330 * u, 0, 6.3); g.stroke(); g.lineWidth = 2.5 * u; g.beginPath(); g.arc(0, 0, 290 * u, 0, 6.3); g.stroke(); for (let i = 0; i < 20; i++) { g.rotate(Math.PI / 10); g.fillStyle = hexA(c2, 0.9 * k); g.fillRect(296 * u, -6 * u, 26 * u, 12 * u); } g.restore();
    const cgr = g.createRadialGradient(cx, cy, 0, cx, cy, 170 * u); cgr.addColorStop(0, hexA("#ffffff", 0.5 * k)); cgr.addColorStop(0.3, hexA(c1, 0.45 * k)); cgr.addColorStop(1, hexA(c1, 0)); g.fillStyle = cgr; g.fillRect(cx - 170 * u, cy - 170 * u, 340 * u, 340 * u);
    for (let i = 0; i < 40; i++) { const q = ((t / 2000) + i / 40) % 1, a = i * 2.4, x = cx + Math.cos(a) * (380 * u) * (1 - q), y = cy + Math.sin(a) * (240 * u) * (1 - q); g.fillStyle = hexA(i % 2 ? c1 : c2, q * 0.9 * k); g.beginPath(); g.arc(x, y, (1.5 + q * 2.5) * u, 0, 6.3); g.fill(); }
  }
  /** ฉากหลังคัทซีนประจำปีก v2 (art/gacha/wing_v2/source/fx_wing_backgrounds.js) */
  const BACK2 = {
    thunder: (g, t, cx, cy, u, k) => { GRAND(g, t, cx, cy, u, k, "#6ad8ff", "#ffffff", "#2a6aff");
      const n = Math.floor(t / 90); for (let j = 0; j < 6; j++) { const sd = (n * 7 + j * 13) % 97; if (sd % 3) continue; const x = cx + ((sd * 37) % 600 - 300) * u, pts = bolt(x + ((sd * 11) % 80 - 40) * u, cy - 520 * u, x, cy + 170 * u, 6); g.save(); g.shadowColor = "#8ae4ff"; g.shadowBlur = 30 * u; for (const [lw, a] of [[9, 0.25], [4, 0.6], [1.6, 1]]) { g.strokeStyle = `rgba(${lw > 5 ? 120 : 220},${lw > 5 ? 200 : 245},255,${a * k})`; g.lineWidth = lw * u; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } g.restore(); const fl = g.createRadialGradient(x, cy + 170 * u, 0, x, cy + 170 * u, 90 * u); fl.addColorStop(0, `rgba(200,240,255,${0.7 * k})`); fl.addColorStop(1, "rgba(80,160,255,0)"); g.fillStyle = fl; g.fillRect(x - 90 * u, cy + 80 * u, 180 * u, 180 * u); }
      for (let i = 0; i < 10; i++) { if ((n + i) % 2) continue; const a1 = i / 10 * 6.28 + t / 1500, a2 = a1 + 0.7, R = 300 * u, p = bolt(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R * 0.42, cx + Math.cos(a2) * R, cy + Math.sin(a2) * R * 0.42, 3); g.strokeStyle = `rgba(180,235,255,${0.8 * k})`; g.lineWidth = 2 * u; g.beginPath(); p.forEach((q, i2) => (i2 ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); } },
    golden: (g, t, cx, cy, u, k) => { GRAND(g, t, cx, cy, u, k, "#ffd24a", "#fff3c8", "#ff5a3a");
      for (let i = 0; i < 70; i++) { const q = ((t / 2600) + i / 70) % 1, x = cx + (((i * 97) % 700) - 350) * u + Math.sin(q * 8 + i) * 14 * u, y = cy - 480 * u + q * 720 * u, s = (4 + i % 4 * 2) * u; g.save(); g.translate(x, y); g.rotate(q * 12 + i); g.fillStyle = `rgba(255,${210 + (i % 3) * 15},${80 + (i % 4) * 30},${(1 - q) * 0.95 * k})`; g.beginPath(); for (let j = 0; j < 8; j++) { const rr = j % 2 ? s * 0.35 : s * 1.8, a = j * Math.PI / 4; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.fill(); g.restore(); }
      g.save(); g.translate(cx, cy); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28 + t / 1900, x = Math.cos(a) * 330 * u, y = Math.sin(a) * 120 * u, sc = 0.7 + 0.3 * Math.sin(a); g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = `rgba(255,60,50,${0.9 * k})`; g.shadowColor = "#ff4030"; g.shadowBlur = 20 * u; g.fillRect(-9 * u * sc, -9 * u * sc, 18 * u * sc, 18 * u * sc); g.fillStyle = `rgba(255,220,200,${0.9 * k})`; g.fillRect(-3 * u * sc, -7 * u * sc, 4 * u * sc, 4 * u * sc); g.restore(); } g.restore(); g.shadowBlur = 0; },
    phoenix: (g, t, cx, cy, u, k) => { GRAND(g, t, cx, cy, u, k, "#ff6a1a", "#ffd24a", "#ff2a10");
      for (let s = 0; s < 2; s++) for (let i = 0; i < 60; i++) { const q = ((t / 1500) + i / 60) % 1, a = i * 0.9 + q * 9 * (s ? 1 : -1), r = (60 + q * 300) * u, x = cx + Math.cos(a) * r, y = cy + 190 * u - q * 600 * u + Math.sin(a) * r * 0.25, rad = (34 - q * 24) * u, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(255,${(230 - q * 150) | 0},${(120 - q * 100) | 0},${(1 - q) * 0.9 * k})`); gr.addColorStop(0.5, `rgba(255,${(120 - q * 80) | 0},20,${(1 - q) * 0.5 * k})`); gr.addColorStop(1, "rgba(120,0,0,0)"); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 6; i++) { const x = cx + Math.cos(i / 6 * 6.28 + t / 2000) * 320 * u, y = cy + 170 * u + Math.sin(i / 6 * 6.28 + t / 2000) * 60 * u, h = (200 + 60 * Math.sin(t / 180 + i)) * u, gr = g.createLinearGradient(0, y, 0, y - h); gr.addColorStop(0, `rgba(255,200,80,${0.75 * k})`); gr.addColorStop(0.6, `rgba(255,80,20,${0.4 * k})`); gr.addColorStop(1, "rgba(255,40,0,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(x - 22 * u, y); g.quadraticCurveTo(x - 30 * u + Math.sin(t / 120 + i) * 12 * u, y - h * 0.5, x, y - h); g.quadraticCurveTo(x + 30 * u + Math.sin(t / 140 + i) * 12 * u, y - h * 0.5, x + 22 * u, y); g.fill(); } },
    crystal: (g, t, cx, cy, u, k) => { GRAND(g, t, cx, cy, u, k, "#bfe6ff", "#ffffff", "#8a9aff");
      const L = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28 + t / 2200, z = Math.sin(a); L.push({ x: cx + Math.cos(a) * 360 * u, y: cy + 20 * u + z * 130 * u - Math.sin(i * 1.7 + t / 700) * 30 * u, z, i }); } L.sort((a, b) => a.z - b.z).forEach((p) => { const s = (14 + 8 * (p.z + 1)) * u; g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(t / 800 + p.i) * 0.4); g.globalAlpha = (0.45 + 0.4 * (p.z + 1) / 2) * k; const gr = g.createLinearGradient(0, -s * 2, 0, s * 2); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.5, "#bfe6ff"); gr.addColorStop(1, "#6a7aff"); g.fillStyle = gr; g.shadowColor = "#bfe6ff"; g.shadowBlur = 22 * u; g.beginPath(); g.moveTo(0, -s * 2.2); g.lineTo(s * 0.7, -s * 0.4); g.lineTo(s * 0.5, s * 1.6); g.lineTo(0, s * 2.2); g.lineTo(-s * 0.5, s * 1.6); g.lineTo(-s * 0.7, -s * 0.4); g.closePath(); g.fill(); g.restore(); }); g.globalAlpha = 1; g.shadowBlur = 0;
      for (let i = 0; i < 50; i++) { const q = ((t / 4000) + i / 50) % 1, x = cx + (((i * 131) % 760) - 380) * u + Math.sin(q * 6 + i) * 20 * u, y = cy - 480 * u + q * 720 * u; g.strokeStyle = `rgba(230,245,255,${(1 - q) * 0.8 * k})`; g.lineWidth = 1.4 * u; g.save(); g.translate(x, y); g.rotate(q * 3); for (let j = 0; j < 3; j++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-6 * u, 0); g.lineTo(6 * u, 0); g.stroke(); } g.restore(); } },
    peacock: (g, t, cx, cy, u, k) => { GRAND(g, t, cx, cy, u, k, "#3ad87a", "#5ab8ff", "#ffd86a");
      ["#ff5a5a", "#ffb84a", "#ffe14a", "#5af078", "#46d6ff", "#6a78ff", "#c46aff"].forEach((c, i) => { g.strokeStyle = hexA(c, (0.35 + 0.15 * Math.sin(t / 400 + i)) * k); g.lineWidth = 9 * u; g.beginPath(); g.arc(cx, cy + 60 * u, (320 + i * 12) * u, Math.PI * (1.05 + 0.03 * Math.sin(t / 900)), Math.PI * (1.95 - 0.03 * Math.sin(t / 900))); g.stroke(); });
      for (let i = 0; i < 46; i++) { const ph = i * 2.39, r = (120 + ((t / 30 + i * 40) % 280)) * u, a = ph + t / 900 * (i % 2 ? 1 : -1), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.6, fl = Math.abs(Math.sin(t / 70 + i)), s = (9 + i % 3 * 3) * u; g.save(); g.translate(x, y); g.rotate(a + 1.57); g.scale(fl * 0.9 + 0.1, 1); g.shadowColor = i % 2 ? "#3ad87a" : "#5ab8ff"; g.shadowBlur = 12 * u; g.fillStyle = i % 3 === 0 ? `rgba(255,220,110,${0.9 * k})` : i % 2 ? `rgba(70,230,140,${0.9 * k})` : `rgba(90,180,255,${0.9 * k})`; g.beginPath(); g.ellipse(-s * 0.6, 0, s * 0.75, s * 0.5, -0.5, 0, 6.3); g.ellipse(s * 0.6, 0, s * 0.75, s * 0.5, 0.5, 0, 6.3); g.fill(); g.restore(); } g.shadowBlur = 0; },
    wave: (g, t, cx, cy, u, k) => { GRAND(g, t, cx, cy, u, k, "#4aa8ff", "#e8f6ff", "#1a5ad8");
      for (let r = 0; r < 3; r++) { g.save(); g.translate(cx, cy + 40 * u); g.scale(1, 0.42); g.rotate(t / (900 + r * 300) * (r % 2 ? -1 : 1)); for (let i = 0; i < 3; i++) { g.rotate(Math.PI * 2 / 3); g.strokeStyle = `rgba(${120 + r * 40},${200 + r * 15},255,${0.6 * k})`; g.lineWidth = (16 - r * 4) * u; g.beginPath(); g.arc(0, 0, (250 + r * 70) * u, 0, 1.6); g.stroke(); } g.restore(); }
      for (let i = 0; i < 40; i++) { const q = ((t / 1700) + i / 40) % 1, side = i % 2 ? 1 : -1, x = cx + side * (120 + q * 300) * u, y = cy + 150 * u - Math.sin(q * Math.PI) * 300 * u; g.fillStyle = `rgba(220,245,255,${(1 - q) * 0.9 * k})`; g.beginPath(); g.ellipse(x, y, 4 * u, 7 * u, side * q, 0, 6.3); g.fill(); }
      for (let i = 0; i < 40; i++) { const q = ((t / 2600) + i / 40) % 1, x = cx + Math.sin(i * 3.1 + q * 4) * 330 * u, y = cy + 200 * u - q * 620 * u, r = (4 + i % 5 * 2.5) * u; g.strokeStyle = `rgba(230,250,255,${(1 - q) * 0.85 * k})`; g.lineWidth = 1.6 * u; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke(); g.fillStyle = `rgba(255,255,255,${(1 - q) * 0.7 * k})`; g.fillRect(x - r * 0.4, y - r * 0.5, r * 0.35, r * 0.35); } },
    jade: (g, t, cx, cy, u, k) => { GRAND(g, t, cx, cy, u, k, "#3fd0a0", "#ffd86a", "#0a8a6a");
      g.save(); g.translate(cx, cy); for (let L = 0; L < 2; L++) { g.save(); g.rotate(t / (4000 + L * 2000) * (L ? -1 : 1)); const R = (260 + L * 80) * u; for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.save(); g.translate(0, -R); const s = (14 + L * 4) * u; g.fillStyle = L ? `rgba(255,215,100,${0.8 * k})` : `rgba(70,230,175,${0.85 * k})`; g.shadowColor = L ? "#ffd86a" : "#3fd0a0"; g.shadowBlur = 14 * u; g.beginPath(); g.moveTo(0, -s * 1.4); g.bezierCurveTo(s, -s * 0.4, s * 0.6, s, 0, s * 1.4); g.bezierCurveTo(-s * 0.6, s, -s, -s * 0.4, 0, -s * 1.4); g.fill(); g.restore(); } g.restore(); } g.restore(); g.shadowBlur = 0;
      for (let i = 0; i < 30; i++) { const q = ((t / 2400) + i / 30) % 1, x = cx + (((i * 83) % 640) - 320) * u, y = cy + 180 * u - q * 560 * u, s = (10 + i % 3 * 4) * u; g.save(); g.translate(x, y); g.rotate(Math.sin(t / 500 + i) * 0.6); g.strokeStyle = `rgba(255,220,120,${(1 - q) * 0.85 * k})`; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s, 0, 0, s); g.quadraticCurveTo(-s, 0, 0, -s); g.stroke(); g.restore(); } },
    leaf: (g, t, cx, cy, u, k) => { GRAND(g, t, cx, cy, u, k, "#7ad04a", "#ffd86a", "#2a8a3a");
      for (let i = 0; i < 70; i++) { const q = ((t / 3000) + i / 70) % 1, a = i * 2.4 + q * 7, r = (80 + q * 330) * u, x = cx + Math.cos(a) * r, y = cy + 120 * u - q * 420 * u + Math.sin(a) * r * 0.3, s = (8 + i % 4 * 3) * u; g.save(); g.translate(x, y); g.rotate(a * 2 + q * 6); g.fillStyle = i % 6 ? `rgba(${90 + i % 3 * 30},${200 + i % 2 * 30},70,${(1 - q) * 0.9 * k})` : `rgba(255,215,90,${(1 - q) * 0.95 * k})`; g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.8, 0, 0, s); g.quadraticCurveTo(-s * 0.8, 0, 0, -s); g.fill(); g.restore(); }
      for (let i = 0; i < 24; i++) { const q = ((t / 2000) + i / 24) % 1, x = cx + (((i * 149) % 640) - 320) * u, y = cy - 440 * u + q * 640 * u; const gr = g.createRadialGradient(x, y, 0, x, y, 8 * u); gr.addColorStop(0, `rgba(255,240,150,${(1 - q) * 0.95 * k})`); gr.addColorStop(1, "rgba(255,200,60,0)"); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 5 * u, 8 * u, 0, 0, 6.3); g.fill(); } },
  };
  for (const id of ORDER) if (META[id].fx && BACK2[META[id].fx]) BACK[id] = BACK2[META[id].fx];
  function playCutscene(r) { return new Promise((resolve) => {
    const id = r.id, m = META[id], T = TL[r.t], w = W[id]; if (!T || !w.img.naturalWidth || !CH.naturalWidth) { resolve(); return; }
    const dpr = Math.min(2, devicePixelRatio || 1), W0 = innerWidth, H0 = innerHeight; cs.width = W0 * dpr; cs.height = H0 * dpr;
    const u = Math.min(W0 / 640, H0 / 700), cx = W0 / 2, feetY = H0 * 0.665, s = 5 * u, col = m.c, rc = TIER[r.t].c;
    cso.style.setProperty("--rc", rc); cso.classList.remove("bars"); cso.classList.add("on"); void cso.offsetWidth; cso.classList.add("bars");
    const cap = $("#csCap"), tt = $("#csTt"); cap.classList.remove("on"); tt.classList.remove("on"); cap.textContent = T.cap;
    $("#csNm").textContent = m.th; $("#csEn").textContent = m.en; $("#csSt").innerHTML = Array.from({ length: r.t }, (_, i) => `<i style="animation-delay:${0.05 + i * 0.12}s">★</i>`).join("");
    const bolts = T.strikes.map(() => null), ringsC = [], emb = [], flags = { flash: false, title: false }; let shk = 0, last = performance.now(), t0 = last, done = false, raf = 0;
    const finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); cso.classList.remove("on", "bars"); cap.classList.remove("on"); tt.classList.remove("on"); removeEventListener("keydown", kd); resolve(); };
    const kd = (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") finish(); }; addEventListener("keydown", kd); $("#csSkip").onclick = finish;
    const heroW = Math.min(W0 * 0.88, 780 * u), fwN = w.img.naturalWidth, fhN = w.img.naturalHeight, sc0 = heroW / fwN;
    const rowF = () => Math.floor((performance.now() - t0) / 160) % 9;
    function frame(now) {
      if (done) return; const dt = Math.min(50, now - last); last = now; const t = now - t0;
      if (t >= T.end) { finish(); return; }
      shk = Math.max(0, shk - dt / 70);
      const g = cg; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalCompositeOperation = "source-over"; g.fillStyle = "#030102"; g.fillRect(0, 0, W0, H0);
      g.save(); if (shk > 0) g.translate(rnd(-shk, shk), rnd(-shk, shk));
      const sky = E.sm(T.rise[0], T.flash, t), kk = E.sm(T.unfurl[0], T.flash + 500, t);
      const gy = feetY - 130 * u, sg = g.createRadialGradient(cx, gy, 10, cx, gy, Math.max(W0, H0) * 0.75); sg.addColorStop(0, hexA(col, 0.5 * sky + 0.18 * kk)); sg.addColorStop(0.45, hexA(m.c, 0.12 * sky)); sg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = sg; g.fillRect(-20, -20, W0 + 40, H0 + 40);
      for (let i = 0; i < 5; i++) { const x = ((i * 0.27 + t / 26000) % 1.4 - 0.2) * W0, y = H0 * (0.12 + 0.05 * i), gr = g.createRadialGradient(x, y, 0, x, y, W0 * 0.4); gr.addColorStop(0, `rgba(40,26,44,${0.5 * (1 - sky * 0.6)})`); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W0, H0 * 0.5); }
      g.globalCompositeOperation = "lighter";
      const wyc = feetY - 150 * u; if (BACK[id] && kk > 0) BACK[id](g, t, cx, wyc, u, kk);
      const fg = g.createRadialGradient(cx, feetY, 0, cx, feetY, 230 * u); fg.addColorStop(0, hexA(col, 0.5 * sky)); fg.addColorStop(1, hexA(col, 0)); g.fillStyle = fg; g.save(); g.translate(0, feetY); g.scale(1, 0.25); g.translate(0, -feetY); g.beginPath(); g.arc(cx, feetY, 230 * u, 0, 6.3); g.fill(); g.restore();
      const er = (25 + kk * 130 + (t > T.flash ? 160 : 0)) * dt / 1000; for (let i = 0; i < er; i++) emb.push({ x: rnd(0, W0), y: H0 + 8, vx: rnd(-20, 20) * u, vy: -rnd(60, 300) * u, L: rnd(1.8, 4), t: 0, sz: rnd(1.2, 3.4) * u, c: pick([col, m.c, "#ffffff"]) });
      for (let i = emb.length - 1; i >= 0; i--) { const p = emb[i]; p.t += dt / 1000; if (p.t > p.L) { emb.splice(i, 1); continue; } p.x += p.vx * dt / 1000 + Math.sin(p.t * 3 + i) * 0.4; p.y += p.vy * dt / 1000; const a = Math.sin(Math.PI * p.t / p.L); const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.sz * 3); gr.addColorStop(0, hexA(p.c, a)); gr.addColorStop(1, hexA(p.c, 0)); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.sz * 3, 0, 6.3); g.fill(); }
      g.globalCompositeOperation = "source-over";
      const ue = E.cl(T.unfurl[0], T.unfurl[1], t), eb = E.back(ue), ang = (1 - eb) * 1.25, wsc = sc0 * (0.35 + 0.65 * Math.min(1.08, eb)) * (1 + (t > T.flash ? 0.012 * Math.sin(t / 600) : 0)), wy = feetY - 150 * u + (t > T.flash ? Math.sin(t / 800) * 8 * u : 0);
      if (ue > 0) {
        const drawWings = (alpha, blend) => { g.save(); g.globalAlpha = alpha; if (blend) g.globalCompositeOperation = "lighter";
          g.save(); g.translate(cx - 4 * u, wy); g.rotate(ang); g.scale(wsc, wsc); g.drawImage(w.img, 0, 0, fwN / 2, fhN, -fwN / 2, -fhN * 0.55, fwN / 2, fhN); g.restore();
          g.save(); g.translate(cx + 4 * u, wy); g.rotate(-ang); g.scale(wsc, wsc); g.drawImage(w.img, fwN / 2, 0, fwN / 2, fhN, 0, -fhN * 0.55, fwN / 2, fhN); g.restore(); g.restore(); };
        drawWings(Math.min(1, ue * 1.6), false);
        if ("filter" in g) { g.save(); g.filter = `blur(${10 * u}px)`; drawWings(0.35 * E.sm(0, 1, ue), true); g.restore(); g.filter = "none"; }
      }
      const rk = E.cl(T.rise[0], T.rise[1], t), rOff = (1 - E.out(rk)) * 280 * u, f = rowF(), bb = bbox(f), dx = cx - 32 * s, dy = feetY - bb[3] * s + rOff;
      if (rk > 0) {
        const colA = E.sm(T.strikes[T.strikes.length - 1] - 120, T.flash + 150, t);
        g.imageSmoothingEnabled = false;
        sgc.clearRect(0, 0, 64, 64); sgc.drawImage(CH, f * 64, 0, 64, 64, 0, 0, 64, 64); sgc.globalCompositeOperation = "source-atop"; sgc.fillStyle = "#07030a"; sgc.fillRect(0, 0, 64, 64); sgc.globalCompositeOperation = "source-over";
        g.save(); g.shadowColor = hexA(rc, 0.95); g.shadowBlur = (26 + 20 * Math.sin(t / 120)) * u * (1 - colA * 0.5); g.drawImage(sil, dx, dy, 64 * s, 64 * s); g.restore();
        if (colA > 0) { g.save(); g.globalAlpha = colA; g.drawImage(CH, f * 64, 0, 64, 64, dx, dy, 64 * s, 64 * s); g.restore(); }
      }
      if (t > T.charge[0] && t < T.flash) { const q = E.cl(T.charge[0], T.charge[1], t); g.globalCompositeOperation = "lighter"; [1, 0.7].forEach((o, i) => { g.strokeStyle = hexA(i ? "#ffffff" : rc, 0.8 * q); g.lineWidth = (10 - 8 * q) * u; g.beginPath(); g.arc(cx, wyc, (420 - 340 * q) * u * (i ? 0.85 : 1), 0, 6.3); g.stroke(); }); const cg2 = g.createRadialGradient(cx, wyc, 0, cx, wyc, 120 * u * q); cg2.addColorStop(0, hexA("#ffffff", 0.9 * q)); cg2.addColorStop(1, hexA(rc, 0)); g.fillStyle = cg2; g.beginPath(); g.arc(cx, wyc, 120 * u * q, 0, 6.3); g.fill(); g.globalCompositeOperation = "source-over"; }
      let flashA = 0;
      T.strikes.forEach((ts, i) => { if (t >= ts && !bolts[i]) { const hx0 = cx + rnd(-220, 220) * u, pts = bolt(hx0, -10, cx + rnd(-18, 18) * u, feetY - 110 * u, 6); bolts[i] = { pts, br: [1, 2].map(() => { const k = Math.floor(rnd(8, 30)); const p = pts[k]; return bolt(p[0], p[1], p[0] + rnd(-160, 160) * u, p[1] + rnd(80, 240) * u, 4); }) }; ringsC.push({ t: 0, L: 1, max: 360 * u, c: rc, y: feetY }); shk = Math.max(shk, (i === T.strikes.length - 1 ? 12 : 7) * u); }
        const q = t - ts; if (bolts[i] && q >= 0 && q < 220) { const a = 1 - q / 220; flashA = Math.max(flashA, 0.55 * a); g.globalCompositeOperation = "lighter"; [bolts[i].pts, ...bolts[i].br].forEach((p, pi) => { g.lineJoin = "round"; g.strokeStyle = hexA(rc, a * 0.5); g.lineWidth = (pi ? 6 : 14) * u; g.beginPath(); p.forEach((q2, j) => (j ? g.lineTo(q2[0], q2[1]) : g.moveTo(q2[0], q2[1]))); g.stroke(); g.strokeStyle = hexA("#ffffff", a); g.lineWidth = (pi ? 1.6 : 3.4) * u; g.stroke(); }); g.globalCompositeOperation = "source-over"; } });
      if (t >= T.flash && !flags.flash) { flags.flash = true; shk = 18 * u; ringsC.push({ t: 0, L: 1.3, max: Math.max(W0, H0) * 0.7, c: "#ffffff", y: wyc }, { t: -0.12, L: 1.6, max: Math.max(W0, H0) * 0.95, c: rc, y: wyc }); cap.classList.add("on");
        for (let i = 0; i < (r.t === 5 ? 220 : 130); i++) { const a = rnd(0, 6.28), sp = rnd(200, 900) * u; emb.push({ x: cx, y: wyc, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80 * u, L: rnd(1, 2.6), t: 0, sz: rnd(2, 5.5) * u, c: pick([col, rc, "#ffffff"]) }); } }
      if (t >= T.flash && t < T.flash + 450) flashA = Math.max(flashA, 1 - (t - T.flash) / 450);
      g.globalCompositeOperation = "lighter";
      for (let i = ringsC.length - 1; i >= 0; i--) { const q = ringsC[i]; q.t += dt / 1000; if (q.t < 0) continue; if (q.t > q.L) { ringsC.splice(i, 1); continue; } const v = q.t / q.L, e = 1 - Math.pow(1 - v, 3); g.strokeStyle = hexA(q.c, (1 - v) * 0.85); g.lineWidth = (20 * (1 - v) + 2) * u; g.beginPath(); g.ellipse(cx, q.y, q.max * e, q.max * e * (q.y === feetY ? 0.25 : 1), 0, 0, 6.3); g.stroke(); }
      g.globalCompositeOperation = "source-over"; g.restore();
      if (flashA > 0) { g.fillStyle = `rgba(255,255,255,${Math.min(1, flashA)})`; g.fillRect(0, 0, W0, H0); }
      if (t >= T.title && !flags.title) { flags.title = true; tt.classList.add("on"); }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  }); }

  /* ---------- pull flow (ผลจาก server) ---------- */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitClick = (label, extra) => new Promise((res) => { const b = $("#ovb"); b.innerHTML = "";
    if (extra) { const g = document.createElement("button"); g.className = "ghost"; g.textContent = extra.label; g.onclick = () => { b.innerHTML = ""; res("skip"); }; b.appendChild(g); }
    const n = document.createElement("button"); n.textContent = label; n.onclick = () => { b.innerHTML = ""; res("next"); }; b.appendChild(n); });
  async function charge(best) { O.col = TIER[best].c; O.mode = "charge"; const t0 = performance.now(); while (performance.now() - t0 < 1500) { O.p = Math.min(1, (performance.now() - t0) / 1500); await sleep(16); } }
  async function showOne(r, idx, total) {
    const T = TIER[r.t]; ov.style.setProperty("--rc", T.c); $("#ind").textContent = total > 1 ? `${idx + 1} / ${total}` : "";
    parts = []; rings = []; const cx = fx.width / 2, cy = fx.height * 0.42;
    if (!r.id) { $("#stageBox").innerHTML = `<div class="rv"><div class="rs">ชิ้นส่วนครบแล้ว</div><div class="rn">ระดับนี้สะสมครบแล้ว คืนทองแทน</div><div class="rb dup">คืน <i class="gi"></i> +${r.refund}</div></div>`; rvc = null; burstFx("#ffcf3a", 40, cx, cy); return; }
    const m = META[r.id];
    if (r.craft || r.lucky) {
      $("#stageBox").innerHTML = `<div class="rv"><div class="rs">${"★".repeat(r.t)} ${T.n}</div><img class="wimg" src="${W[r.id].full}" alt=""><div class="rn">${m.th}</div>${WFX.has(r.id) ? '<canvas class="pvc pvn" width="384" height="384"></canvas>' : '<canvas class="pvc" width="96" height="96"></canvas>'}<div class="rb new">${r.lucky ? "✦ ดวงดี! ได้ปีกเต็มใบเลย ✦" : "ประกอบสำเร็จ!"}</div>${statCh(r.t)}<div class="fpt">ปีกอยู่ในกระเป๋าแท็บมอล กดใส่ได้เลย</div></div>`;
      rvc = { id: r.id, ctx: $("#stageBox .pvc").getContext("2d") };
      burstFx(T.c, r.t === 5 ? 260 : r.t === 4 ? 150 : 90, cx, cy); if (r.t === 5) setTimeout(() => burstFx("#fff3b0", 120, cx, cy), 350); return;
    }
    const fi = W[r.id].img;
    $("#stageBox").innerHTML = `<div class="rv"><div class="rs">${"★".repeat(r.t)} ${T.n}</div><canvas class="fgc" width="${fi.naturalWidth}" height="${fi.naturalHeight}"></canvas><img class="fico" src="${icoOf(r.t, r.id)}" alt=""><div class="rn">${m.th}</div><div class="rb new">ชิ้นส่วน +${r.q}</div><div class="fp"><i style="width:${r.b / r.need * 100}%"></i></div><div class="fpt">${r.done ? "ชิ้นส่วนครบแล้ว! ไปกด “ประกอบปีก” ในคลังได้เลย" : `สะสม ${r.a} / ${r.need}`}</div></div>`;
    rvc = { id: r.id, fctx: $("#stageBox .fgc").getContext("2d"), fr: r, t0: performance.now() };
    setTimeout(() => { const p = $("#stageBox .fp i"); if (p) p.style.width = (r.a / r.need * 100) + "%"; }, 400);
    burstFx(T.c, r.t === 5 ? 200 : r.t === 4 ? 110 : 50, cx, cy);
    if (r.done) setTimeout(() => burstFx("#fff3b0", 160, cx, cy), 900);
  }
  const shakeGold = () => { const c = $("#gchip"); c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake"); };
  async function doPull(n) {
    if (busy || !S.ready) return; const bia = MODE === "bia", cost = bia ? WG_BIA_PRICE * n : n === 10 ? WG_PRICE_10 : WG_PRICE_1;
    if (bia ? S.money < cost : S.gold < cost) { if (!bia) shakeGold(); toast(bia ? `เบี้ยไม่พอ ต้องใช้ ${cost.toLocaleString("th-TH")} เบี้ย` : "ทองไม่พอ ต้องใช้ " + cost + " ทอง"); return; }
    busy = true; renderAll();
    const out = await ask({ t: "wg_pull", n, ...(bia ? { cur: "bia" } : {}) });
    if (out.t !== "wg_result") { busy = false; if (out.code === "NOT_ENOUGH_GOLD") shakeGold(); toast(out.text || "สุ่มไม่สำเร็จ"); renderAll(); return; }
    applyState(out); renderAll();
    const res = out.results.map((r) => ({ t: r.tier, id: r.kind ? "wing-" + r.kind : null, q: r.frags, b: r.before, a: r.after, need: r.need, done: r.done, lucky: r.full, refund: r.refund }));
    const bt = Math.max(...res.map((r) => r.t));
    await charge(bt);
    fitFx(); ov.classList.add("on"); ovOn = true; $("#stageBox").innerHTML = ""; $("#ovb").innerHTML = "";
    O.mode = "idle"; O.p = 0; O.col = "#ffb938";
    for (let i = 0; i < res.length; i++) {
      if (S.cut !== false && res[i].lucky && res[i].t >= 3) await playCutscene(res[i]);   // v2: คัทซีนทุกครั้งที่ได้ปีกเต็มใบ ทุกระดับ
      await showOne(res[i], i, res.length);
      const a = await waitClick(i === res.length - 1 ? (n > 1 ? "ดูสรุป" : "ตกลง") : "ถัดไป", n > 1 && i < res.length - 1 ? { label: "ข้ามทั้งหมด" } : null);
      if (a === "skip") break;
    }
    rvc = null; res.forEach((r) => { if (r.lucky && r.id) wAnnounce(r.id, "lucky"); });
    if (n > 1) {
      ov.style.setProperty("--rc", "#ffcf3a"); $("#ind").textContent = "";
      $("#stageBox").innerHTML = `<div class="sum"><h2>ผลการสุ่ม ${n} ครั้ง</h2><div class="sg">${res.map((r, i) => `<div class="sc" style="--cl:${TIER[r.t].c};animation-delay:${i * 60}ms"><div class="ci">${r.lucky ? '<span class="nw">ได้ปีก!</span>' : r.done ? '<span class="nw">ครบ!</span>' : ""}${r.id ? `<img src="${W[r.id].full}" alt=""><b>${META[r.id].th}</b><small>${"★".repeat(r.t)}${r.lucky ? " · ดวงดี ✦" : ` · +${r.q} ชิ้น`}</small>` : `<b>คืน <i class="gi"></i></b><small>+${r.refund}</small>`}</div></div>`).join("")}</div></div>`;
      parts = []; rings = []; burstFx("#ffcf3a", 90, fx.width / 2, fx.height * 0.3);
      await waitClick("ปิด");
    }
    ov.classList.remove("on"); ovOn = false; $("#stageBox").innerHTML = ""; busy = false; renderAll();
  }
  async function craft(id) { const m = META[id]; if (busy || S.owned[id] || (S.frag[id] || 0) < TIER[m.t].need) return; busy = true; renderAll();
    const out = await ask({ t: "wg_assemble", kind: m.kind });
    if (out.t !== "wg_result") { busy = false; toast(out.text || "ประกอบไม่สำเร็จ"); renderAll(); return; }
    applyState(out); renderAll();
    if (S.cut !== false && m.t >= 3) await playCutscene({ id, t: m.t });
    fitFx(); ov.classList.add("on"); ovOn = true; $("#ovb").innerHTML = "";
    await showOne({ id, t: m.t, craft: true }, 0, 1); await waitClick("ตกลง"); wAnnounce(id, "craft");
    rvc = null; ov.classList.remove("on"); ovOn = false; $("#stageBox").innerHTML = ""; busy = false; renderAll(); }
  $("#p1").onclick = () => doPull(1); $("#p10").onclick = () => doPull(10);
  $("#cutopt").checked = S.cut !== false; $("#cutopt").onchange = (e) => { S.cut = e.target.checked; try { localStorage.setItem("wgCut", S.cut ? "1" : "0"); } catch { /* ไม่มี storage */ } };
  const RULES_GOLD = root.querySelector(".rules")?.innerHTML ?? "";
  function applyMode() {
    const bia = MODE === "bia";
    $(".hd2 .ttl").textContent = bia ? "กาชาปีกเบี้ย" : "กาชาปีก";
    $(".pity h3").textContent = "การันตีชิ้นส่วน" + (bia ? "มหากาพย์" : "ตำนาน");
    $("#p1 small").innerHTML = bia ? `${BI} ${fmB(WG_BIA_PRICE)}` : `<i class="gi"></i> ${WG_PRICE_1}`;
    $("#p10 small").innerHTML = bia ? `${BI} ${fmB(WG_BIA_PRICE * 10)}` : `<i class="gi"></i> ${WG_PRICE_10} · การันตีชิ้นส่วนมหากาพย์ขึ้นไป`;
    $("#mnote").textContent = bia ? "สุ่มด้วยเบี้ยได้ปีกถึงระดับมหากาพย์ (ม่วง) เท่านั้น อัตราสุ่มต่ำกว่าการสุ่มด้วยทอง" : "";
    const r = root.querySelector(".rules");
    if (r) r.innerHTML = bia ? `<li>สุ่ม 1 ครั้ง = ${BI} ${fmB(WG_BIA_PRICE)} สุ่ม 10 ครั้ง = ${BI} ${fmB(WG_BIA_PRICE * 10)}</li><li>ได้เฉพาะปีก <b>หายาก</b> (${WG_BIA_RATES["3"]}%) และ <b>มหากาพย์</b> (${WG_BIA_RATES["4"]}%) ไม่มีปีกตำนาน (ตำนานได้จากการสุ่มด้วยทองเท่านั้น)</li><li>โอกาสได้ปีกเต็มใบทันที ${Math.round(WG_BIA_LUCKY["3"] * 100)}% (ต่ำกว่าสุ่มด้วยทอง)</li><li>สุ่มครบ ${WG_BIA_PITY} ครั้งโดยไม่ได้ชิ้นส่วนมหากาพย์ ครั้งที่ ${WG_BIA_PITY} ได้แน่นอน แล้วนับใหม่ (นับแยกจากการสุ่มด้วยทอง)</li><li>ไม่มีการันตีใน 10 ครั้ง · ชิ้นส่วนและคลังปีกใช้ร่วมกับการสุ่มด้วยทอง</li><li>ปีกที่ประกอบแล้วหรือชิ้นส่วนครบแล้วจะไม่ดรอปซ้ำ <b>การสุ่มด้วยเบี้ยไม่มีการคืนเบี้ย</b> ถ้าสะสมหายาก/มหากาพย์ครบทุกใบแล้วจะสุ่มต่อไม่ได้</li>` : RULES_GOLD;
    root.querySelectorAll("#mode button").forEach((x) => x.classList.toggle("on", x.dataset.m === MODE));
    renderAll();
  }
  root.querySelectorAll("#mode button").forEach((b) => (b.onclick = () => { if (busy) return; MODE = b.dataset.m; applyMode(); }));
  $("#topup").onclick = () => { close(); document.dispatchEvent(new CustomEvent("open-topup")); };

  /* ---------- SHOWCASE (ลองใส่) ---------- */
  const SC = { on: false, id: ORDER[0], P: [], R: [], flash: 0, shake: 0, boost: 0, ang: 0, tgt: 0, auto: false, autoT: 0, last: 0, t0: 0 };
  const scEl = $("#sc"), scc = $("#scc"), sx = scc.getContext("2d"), scOc = document.createElement("canvas"); scOc.width = scOc.height = 96; const scOx = scOc.getContext("2d");
  let sW = 0, sH = 0, sD = 1, sLay = { S: 3, cx: 0, gy: 0 };
  function scResize() { sD = Math.min(2, window.devicePixelRatio || 1); sW = scc.clientWidth; sH = scc.clientHeight; scc.width = Math.round(sW * sD); scc.height = Math.round(sH * sD);
    const short = sH < 480, top = short ? 58 : 96, bot = short ? 84 : 158, h = Math.max(120, sH - top - bot);
    const S2 = Math.max(2, Math.min(Math.floor(h / 86), Math.floor(sW * 0.9 / 96), 7)); sLay = { S: S2, cx: sW / 2, gy: top + h - S2 * 2 }; }
  function scCol() { return META[SC.id].c; }
  function scUI(first) { const m = META[SC.id], T = TIER[m.t], own = !!S.owned[SC.id], fr = S.frag[SC.id] || 0;
    scEl.style.setProperty("--cl", m.c);
    $("#scSt").textContent = "★".repeat(m.t) + "  " + T.n; $("#scEn").textContent = m.en;
    const nm = $("#scNm"); nm.textContent = m.th; nm.classList.remove("pop"); void nm.offsetWidth; nm.classList.add("pop");
    $("#scCh").innerHTML = `<span class="scchip">${own ? "✓ มีแล้ว" : "ทดลองสวมใส่ · ยังไม่มี" + (fr ? ` (ชิ้นส่วน ${fr}/${T.need})` : "")}</span>` + statCh(m.t);   // เดิม STAT_CH (เปลี่ยนเป็น statCh(t) แล้วลืมจุดนี้ → หน้าลองสวมจอดำ)
    $("#scList").innerHTML = scOrder().map((id) => `<div class="sc-th ${id === SC.id ? "on" : ""} ${S.owned[id] ? "" : "lk"}" data-id="${id}" style="--c:${META[id].c}"><img src="${W[id].full}" alt="">${S.owned[id] ? "" : "<i>🔒</i>"}</div>`).join("");
    const on = $("#scList .on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest", behavior: first ? "auto" : "smooth" }); }
  function scSet(id, first) { SC.id = id; scUI(first); if (!first) { SC.flash = Math.max(SC.flash, 0.55); scSparks(36, 260, false); } }
  const DN = ["หน้า (ใต้)", "หน้าเฉียงขวา", "ขวา", "หลังเฉียงขวา", "หลัง (เหนือ)", "หลังเฉียงซ้าย", "ซ้าย", "หน้าเฉียงซ้าย"];
  function scRot(d) { SC.tgt += d * 45; const k = ((Math.round(SC.tgt / 45) % 8) + 8) % 8; $("#scDir").textContent = "ทิศ: " + DN[k]; SC.flash = Math.max(SC.flash, 0.15); scSparks(14, 180, false); }
  function scStep(d) { const o = scOrder(), i = o.indexOf(SC.id); scSet(o[(i + d + o.length) % o.length]); }
  function openSC(id) { SC.on = true; scEl.classList.add("on"); scResize(); SC.P = []; SC.R = []; SC.t0 = performance.now(); SC.last = SC.t0; SC.autoT = SC.t0; scSet(id || SC.id, true); requestAnimationFrame(scLoop); }
  function closeSC() { SC.on = false; scEl.classList.remove("on"); }
  function scSparks(n, sp, drag) { const { S: s, cx, gy } = sLay, col = scCol(); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (0.3 + Math.random() * 0.9); SC.P.push({ k: "s", x: cx + (Math.random() - 0.5) * s * 30, y: gy - s * 46 + (Math.random() - 0.5) * s * 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, l: 0.7 + Math.random() * 0.9, L: 1.6, z: 1 + Math.random() * 2.6, c: Math.random() < 0.3 ? "#fff" : col, d: drag ? 1.8 : 0.6 }); } }
  function scBurst() { const { S: s, cx, gy } = sLay, col = scCol(), k = META[SC.id].t - 2; SC.flash = 1; SC.shake = 12 + k * 3; SC.boost = 1;
    scSparks(70 + k * 30, 560, true);
    for (let i = 0; i < 20 + k * 8; i++) { const a = Math.random() * 6.283, v = 90 + Math.random() * 260; SC.P.push({ k: "f", x: cx, y: gy - s * 46, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, l: 1.6 + Math.random() * 1.6, L: 3, z: 6 + Math.random() * 7, c: col, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 8, d: 1.2, ph: Math.random() * 6 }); }
    SC.R.push({ x: cx, y: gy - s * 46, r: 0, v: 820, a: 1, w: 7, g: 0 }, { x: cx, y: gy - s * 46, r: 0, v: 520, a: 1, w: 3, g: 0 }, { x: cx, y: gy, r: 0, v: 640, a: 1, w: 5, g: 1 });
    if (navigator.vibrate) try { navigator.vibrate(30); } catch { /* ไม่รองรับ */ } }
  function scLoop(now) { if (!SC.on) return; const dt = Math.min(0.05, (now - SC.last) / 1000); SC.last = now; scStepSim(dt, now); scDraw(now); requestAnimationFrame(scLoop); }
  function scStepSim(dt, now) { const { S: s, cx, gy } = sLay, m = META[SC.id], k = m.t - 2, col = m.c;
    SC.flash = Math.max(0, SC.flash - dt * 2.2); { const d = SC.tgt - SC.ang; SC.ang += d * Math.min(1, dt * 10); if (Math.abs(d) < 0.3) SC.ang = SC.tgt; } SC.shake *= Math.max(0, 1 - dt * 6); SC.boost = Math.max(0, SC.boost - dt * 0.7);
    if (SC.auto && now - SC.autoT > 4200) { SC.autoT = now; scStep(1); scBurst(); }
    const rate = (n) => { const x = n * dt; return Math.floor(x) + (Math.random() < x % 1 ? 1 : 0); };
    const nw = WFX.has(SC.id);   // ปีก v2 มีอนุภาคจากขอบปีกเอง (WFX) ไม่ต้องมีประกายรอบตัว
    if (!nw) for (let i = rate(26 * k + 10); i > 0; i--) SC.P.push({ k: "s", x: cx + (Math.random() - 0.5) * s * 76, y: gy - s * 50 + (Math.random() - 0.5) * s * 34, vx: (Math.random() - 0.5) * 14, vy: -20 - Math.random() * 50, l: 1.4 + Math.random() * 1.8, L: 3, z: 1 + Math.random() * 2, c: Math.random() < 0.25 ? "#fff" : col, d: 0 });
    if (!nw) for (let i = rate(2 + k * 1.5); i > 0; i--) { const side = Math.random() < 0.5 ? -1 : 1; SC.P.push({ k: "f", x: cx + side * s * (14 + Math.random() * 30), y: gy - s * (40 + Math.random() * 30), vx: side * (6 + Math.random() * 16), vy: 10 + Math.random() * 26, l: 3 + Math.random() * 2, L: 5, z: 5 + Math.random() * 6, c: col, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 2.4, d: 0, ph: Math.random() * 6 }); }
    for (let i = rate(14); i > 0; i--) SC.P.push({ k: "a", x: Math.random() * sW, y: sH + 10, vx: (Math.random() - 0.5) * 12, vy: -30 - Math.random() * 60, l: 5 + Math.random() * 4, L: 8, z: 1 + Math.random() * 1.6, c: col, d: 0 });
    if (SC.P.length > 520) SC.P.splice(0, SC.P.length - 520);
    for (const p of SC.P) { p.l -= dt; if (p.d) { const f = Math.max(0, 1 - p.d * dt); p.vx *= f; p.vy *= f; } p.x += p.vx * dt + (p.k === "f" ? Math.sin(now / 500 + p.ph) * 10 * dt : 0); p.y += p.vy * dt; if (p.k === "f") { p.r += p.vr * dt; p.vy += (p.d ? 30 : 0) * dt; } }
    SC.P = SC.P.filter((p) => p.l > 0 && p.y < sH + 40 && p.y > -40);
    for (const r of SC.R) { r.r += r.v * dt; r.v *= Math.max(0, 1 - dt * 1.4); r.a -= dt * 1.15; } SC.R = SC.R.filter((r) => r.a > 0); }
  function scDraw(now) { const D = sD, { S: s, cx, gy } = sLay, m = META[SC.id], col = m.c, k = m.t - 2, t = now - SC.t0;
    sx.setTransform(D, 0, 0, D, 0, 0); sx.imageSmoothingEnabled = false; sx.globalCompositeOperation = "source-over"; sx.globalAlpha = 1;
    sx.save(); if (SC.shake > 0.2) sx.translate((Math.random() - 0.5) * SC.shake, (Math.random() - 0.5) * SC.shake);
    sx.fillStyle = "#060304"; sx.fillRect(-30, -30, sW + 60, sH + 60);
    let g = sx.createRadialGradient(cx, gy - s * 40, 10, cx, gy - s * 40, Math.max(sW, sH) * 0.8); g.addColorStop(0, hexA(col, 0.42 + SC.boost * 0.25)); g.addColorStop(0.45, hexA(col, 0.13)); g.addColorStop(1, "rgba(6,3,4,1)"); sx.fillStyle = g; sx.fillRect(-30, -30, sW + 60, sH + 60);
    sx.globalCompositeOperation = "lighter";
    if (sx.createConicGradient) { const cg3 = sx.createConicGradient(t / 7000, cx, gy - s * 40), n = 14; for (let i = 0; i < n; i++) { const a = i / n; cg3.addColorStop(a, hexA(col, 0)); cg3.addColorStop(a + 0.012, hexA(col, 0.07 * k + 0.03 + SC.boost * 0.12)); cg3.addColorStop(a + 0.04, hexA(col, 0)); } sx.fillStyle = cg3; sx.fillRect(-30, -30, sW + 60, sH + 60); }
    sx.beginPath(); sx.moveTo(cx - s * 8, 0); sx.lineTo(cx + s * 8, 0); sx.lineTo(cx + s * 38, gy); sx.lineTo(cx - s * 38, gy); sx.closePath();
    const bg = sx.createLinearGradient(0, 0, 0, gy); bg.addColorStop(0, hexA("#ffffff", 0)); bg.addColorStop(0.7, hexA(col, 0.1 + SC.boost * 0.12)); bg.addColorStop(1, hexA(col, 0.26 + SC.boost * 0.2)); sx.fillStyle = bg; sx.fill();
    sx.save(); sx.translate(cx, gy); sx.scale(1, 0.26); const fg = sx.createRadialGradient(0, 0, 0, 0, 0, s * 50); fg.addColorStop(0, hexA(col, 0.6 + SC.boost * 0.3)); fg.addColorStop(0.6, hexA(col, 0.2)); fg.addColorStop(1, hexA(col, 0)); sx.fillStyle = fg; sx.beginPath(); sx.arc(0, 0, s * 50, 0, 6.283); sx.fill(); sx.restore();
    sx.globalCompositeOperation = "source-over";
    sx.save(); sx.translate(cx, gy); sx.fillStyle = "rgba(8,4,6,.78)"; sx.beginPath(); sx.ellipse(0, s * 1.5, s * 36, s * 9.4, 0, 0, 6.283); sx.fill();
    sx.strokeStyle = hexA("#e8b84a", 0.9); sx.lineWidth = Math.max(2, s * 0.6); sx.beginPath(); sx.ellipse(0, 0, s * 36, s * 9.4, 0, 0, 6.283); sx.stroke();
    sx.lineWidth = 1.5; for (let j = 0; j < (k > 1 ? 3 : 2); j++) { const rx = s * (30 - j * 6), ry = rx * 0.26; sx.strokeStyle = hexA(col, 0.9 - j * 0.2); sx.setLineDash([s * 3, s * 2]); sx.lineDashOffset = -t / 45 * (j % 2 ? -1 : 1); sx.beginPath(); sx.ellipse(0, 0, rx, ry, 0, 0, 6.283); sx.stroke(); sx.setLineDash([]);
      const nn = 8 + j * 4; sx.fillStyle = hexA("#fff3d0", 0.95); for (let i = 0; i < nn; i++) { const a = i / nn * 6.283 + t / (2600 + j * 700) * (j % 2 ? -1 : 1), px = Math.cos(a) * rx, py = Math.sin(a) * ry, d = s * (0.9 + (Math.sin(a * 3 + t / 300) + 1) * 0.25); sx.beginPath(); sx.moveTo(px, py - d); sx.lineTo(px + d, py); sx.lineTo(px, py + d); sx.lineTo(px - d, py); sx.closePath(); sx.fill(); } }
    sx.restore();
    scParts(true);
    const bob = Math.sin(t / 650) * s * 1.6, tt = t * (1 + SC.boost * 1.8);
    sx.fillStyle = "rgba(0,0,0,.4)"; sx.beginPath(); sx.ellipse(cx, gy + s, s * 13 * (1 - bob / (s * 40)), s * 3.2, 0, 0, 6.283); sx.fill();
    drawCharDir(scOx, SC.id, tt, SC.ang); const X = cx - 48 * s, Y = gy - 86 * s + bob, wN = CHA.nw, wa = () => { if (wN) WFX.draw(sx, SC.id, tt / 1000, X + CHA.x * s, Y + CHA.y * s, CHA.bh * 1.75 * s, CHA.sx, SC.wst || (SC.wst = { P: [] })); };
    if (wN && !CHA.front) wa();
    sx.save(); sx.globalCompositeOperation = "lighter"; sx.shadowColor = col; sx.shadowBlur = (26 + SC.boost * 70) * D; sx.globalAlpha = 0.5 + SC.boost * 0.45; sx.drawImage(scOc, X, Y, 96 * s, 96 * s); sx.restore();
    sx.drawImage(scOc, X, Y, 96 * s, 96 * s); if (wN && CHA.front) wa();
    scParts(false);
    sx.globalCompositeOperation = "lighter"; for (const r of SC.R) { sx.strokeStyle = hexA(r.g ? col : "#ffffff", Math.max(0, r.a) * 0.9); sx.lineWidth = r.w * r.a + 1; sx.beginPath(); if (r.g) sx.ellipse(r.x, r.y, r.r, r.r * 0.26, 0, 0, 6.283); else sx.arc(r.x, r.y, r.r, 0, 6.283); sx.stroke(); }
    sx.globalCompositeOperation = "source-over";
    sx.restore();
    const vg = sx.createRadialGradient(sW / 2, sH / 2, Math.min(sW, sH) * 0.35, sW / 2, sH / 2, Math.max(sW, sH) * 0.78); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.72)"); sx.fillStyle = vg; sx.fillRect(0, 0, sW, sH);
    if (SC.flash > 0) { sx.fillStyle = hexA("#fff6d8", SC.flash * 0.6); sx.fillRect(0, 0, sW, sH); } }
  function scParts(back) { for (const p of SC.P) { const front = p.k === "f" || (p.k === "s" && p.d > 0); if (back === front) continue; const a = Math.min(1, p.l / (p.L * 0.4));
    if (p.k === "f") { sx.save(); sx.translate(p.x, p.y); sx.rotate(p.r); sx.globalAlpha = a * 0.9; sx.fillStyle = p.c; sx.beginPath(); sx.ellipse(0, 0, p.z * 0.35, p.z, 0, 0, 6.283); sx.fill(); sx.fillStyle = "rgba(255,255,255,.55)"; sx.fillRect(-0.5, -p.z * 0.8, 1, p.z * 1.6); sx.restore(); }
    else { sx.globalCompositeOperation = "lighter"; sx.globalAlpha = a; sx.fillStyle = p.c; sx.beginPath(); sx.arc(p.x, p.y, p.z, 0, 6.283); sx.fill(); sx.globalCompositeOperation = "source-over"; sx.globalAlpha = 1; } } sx.globalAlpha = 1; }
  $("#scopen").onclick = () => openSC(); $("#scx").onclick = closeSC; $("#scL").onclick = () => scRot(-1); $("#scR").onclick = () => scRot(1); $("#scBurst").onclick = scBurst;
  $("#scAuto").onclick = () => { SC.auto = !SC.auto; SC.autoT = performance.now(); $("#scAuto").textContent = "หมุนชมอัตโนมัติ: " + (SC.auto ? "เปิด" : "ปิด"); };
  $("#scList").onclick = (e) => { const b = e.target.closest(".sc-th"); if (b) scSet(b.dataset.id); };
  let scDown = null; scc.addEventListener("pointerdown", (e) => { scDown = { x: e.clientX, y: e.clientY }; });
  scc.addEventListener("pointerup", (e) => { if (!scDown) return; const dx = e.clientX - scDown.x; scDown = null; if (Math.abs(dx) > 50) scStep(dx < 0 ? 1 : -1); else scBurst(); });
  window.addEventListener("resize", () => { if (SC.on) scResize(); if (ovOn) fitFx(); });

  /* ---------- ประกาศ (ของเราเองบนจอ · ทั้งเซิร์ฟใช้ประกาศของ server) ---------- */
  const WQ = []; let wBusy = false;
  function wAnnounce(id, how) { if (META[id].t < 4) return; WQ.push({ id, how, who: deps.myName() }); if (!wBusy) wNext(); }
  function wNext() { const a = WQ.shift(); if (!a) { wBusy = false; return; } wBusy = true;
    const m = META[a.id], T = TIER[m.t], el = document.createElement("div"); el.className = "wa" + (m.t === 5 ? " leg" : ""); el.style.setProperty("--cl", T.c);
    const verb = a.how === "craft" ? "ประกอบปีกสำเร็จ ได้รับ" : a.how === "lucky" ? "ดวงเฮง สุ่มได้ปีกเต็มใบ" : "ได้รับ";
    el.innerHTML = `<span class="wi"><img src="${W[a.id].full}" alt=""></span><span class="tag">ประกาศ</span><span class="tx">ยินดีด้วย <b>${a.who}</b> ${verb} <em>${m.th}</em> <span class="st">${"★".repeat(m.t)}</span> ${m.t === 5 ? "ระดับตำนาน " : ""}จากกาชาปีก!</span>`;
    const box = $("#wa"); box.innerHTML = ""; box.appendChild(el);
    setTimeout(() => { el.classList.add("out"); setTimeout(() => { el.remove(); wNext(); }, 450); }, m.t === 5 ? 7000 : 5000); }

  /* ---------- loop ---------- */
  let last = performance.now(), loopOn = false;
  function loop(now) { if (root.hidden) { loopOn = false; return; } const dt = Math.min(60, now - last); last = now;
    drawOrb(now); if (ovOn) { fxFrame(dt); if (rvc) { if (rvc.ctx) drawChar(rvc.ctx, rvc.id, now); else if (rvc.fctx) drawFrag(rvc.fctx, rvc.id, rvc.fr.b, rvc.fr.a, rvc.fr.need, now - rvc.t0); } }
    requestAnimationFrame(loop); }
  $("#xov").onclick = () => { const b = $("#ovb"); const g = b.querySelector(".ghost") || b.lastElementChild; if (g) g.click(); };
  root.querySelectorAll("#tabs button").forEach((b) => (b.onclick = () => { root.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("on", x === b)); root.querySelectorAll(".tp").forEach((p) => p.classList.toggle("on", p.id === b.dataset.tp)); }));
  const close = () => { if (busy) return; root.hidden = true; closeSC(); };
  $("#xwin").onclick = close;
  root.querySelector(".bg")?.addEventListener("click", close);
  root.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") { if (SC.on) closeSC(); else close(); } });
  document.addEventListener("keydown", (e) => { if (!SC.on || root.hidden) return; if (e.key === "ArrowRight") scStep(1); else if (e.key === "ArrowLeft") scStep(-1); else if (e.key === "a" || e.key === "A") scRot(-1); else if (e.key === "d" || e.key === "D") scRot(1); else if (e.key === " " || e.key === "Enter") { e.preventDefault(); scBurst(); } });

  return {
    open() { root.hidden = false; T00 = performance.now(); renderAll(); deps.send({ t: "wg_open" }); if (!loopOn) { loopOn = true; last = performance.now(); requestAnimationFrame(loop); } },
    isOpen: () => !root.hidden,
    close,
    handle(m) {
      if (m.t === "wg_state") { S.ready = m.ready; if (m.ready) applyState(m); else toast("ระบบกาชายังไม่พร้อม ลองใหม่ภายหลัง"); if (!root.hidden) renderAll(); return; }
      const res = waiting.get(m.reqId); if (res) { waiting.delete(m.reqId); res(m); } else if (m.t === "wg_err" && m.text) toast(m.text);
    },
    /** ใส่/ถอดปีกแล้ว: อัปเดตปุ่มในคลัง */
    refresh() { if (!root.hidden) renderAll(); },
  };
}
