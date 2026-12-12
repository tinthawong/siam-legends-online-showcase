// @ts-nocheck — พอร์ตจากต้นแบบในแพ็ก (art/rebirth_ui/cutscene_reference.js · คัทซีนจุติ v3) ให้ตรงต้นแบบ จึงไม่ใส่ชนิดข้อมูลส่วนวาด
// canvas เต็มจอ (รองรับ devicePixelRatio) ยาว ~9 วิ · ปุ่มข้ามโผล่ที่ 1 วิ · ข้อความป้ายเป็น DOM (Sarabun) ทับบน canvas
// ลำดับ: 0.3 พื้นหลัง → 0.6 มันดาลา → 1.0 ตัวละคร → 1.2 เสาแสง → 1.5 วงยันต์พื้น → 1.9 ดอกบัวบาน + พลังงานดูดเข้า → 2.85 ระเบิด → 3.5 ป้ายจุติครั้งที่ N → 4.0 ป้ายฉายา → 4.5 เลขเลเวลตันวิ่ง
// มือถือ/เครื่องช้า: วัด fps แล้วลดจำนวนอนุภาค
import { LotusAura } from "./lotusAura";
import { REBIRTH_TIERS, levelCapOf } from "../../../shared/rebirthConfig";
import type { IdleFrames } from "./charIdle";

const A = "/ui/rebirth/cs";
const HEX = ["#7dff6a", "#7cc8ff", "#c58bff", "#ffb24a", "#ff5a4a"];
const CSS = `
.rbcs{position:fixed;inset:0;z-index:9500;background:#000;font-family:Sarabun,"Noto Sans Thai",sans-serif;overflow:hidden;-webkit-tap-highlight-color:transparent}
.rbcs canvas{position:absolute;inset:0;display:block}
.rbcs .head{position:absolute;left:50%;top:9%;width:min(560px,82vw);transform:translateX(-50%) scale(.6);opacity:0;transition:opacity .5s,transform .6s cubic-bezier(.2,1.4,.4,1);pointer-events:none}
.rbcs .head img{width:100%;display:block}
.rbcs .head b{position:absolute;left:18%;right:18%;top:52%;transform:translateY(-50%);text-align:center;font-size:clamp(20px,4.6vw,40px);font-weight:800;letter-spacing:.5em;color:#fff;filter:blur(8px);transition:letter-spacing 1s ease-out,filter .8s;white-space:nowrap;
  background:linear-gradient(100deg,#fff3c0 0%,#ffd060 35%,#fffbe8 50%,#ffc040 65%,#fff3c0 100%);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;text-shadow:none}
.rbcs.s1 .head{opacity:1;transform:translateX(-50%) scale(1)}
.rbcs.s1 .head b{letter-spacing:.06em;filter:none;animation:rbcs-shine 2.4s linear 1s infinite}
.rbcs .plate{position:absolute;left:50%;bottom:13%;width:min(400px,70vw);transform:translateX(-50%) translateY(20px);opacity:0;transition:opacity .5s,transform .6s;pointer-events:none}
.rbcs .plate img{width:100%;display:block}
.rbcs .plate b{position:absolute;text-align:center;font-weight:800;white-space:nowrap;color:#fff6dc;filter:blur(6px);letter-spacing:.4em;transition:letter-spacing .9s,filter .7s;transform:translateY(-50%);text-shadow:-1px 0 #2a1204,1px 0 #2a1204,0 -1px #2a1204,0 1px #2a1204,0 2px 4px rgba(0,0,0,.6)}
.rbcs.s2 .plate{opacity:1;transform:translateX(-50%)}
.rbcs.s2 .plate b{filter:none;letter-spacing:.02em}
.rbcs .cap{position:absolute;left:0;right:0;bottom:6%;text-align:center;color:#fff3d6;font-size:clamp(13px,2.2vw,17px);font-weight:700;text-shadow:0 2px 4px #000;opacity:0;transition:opacity .5s}
.rbcs .cap em{font-style:normal;color:#ffd860;font-size:1.25em}
.rbcs.s3 .cap{opacity:1}
.rbcs .skip{position:absolute;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));padding:8px 16px;border-radius:999px;border:1.5px solid rgba(255,255,255,.5);background:rgba(0,0,0,.45);color:#fff;font:700 14px Sarabun,sans-serif;cursor:pointer;opacity:0;transition:opacity .4s;pointer-events:none}
.rbcs.sk .skip{opacity:1;pointer-events:auto}
@keyframes rbcs-shine{to{background-position:-250% 0}}
`;
const BOX = [{ cy: 0.53, x: [0.097, 0.903] }, { cy: 0.572, x: [0.099, 0.9] }, { cy: 0.567, x: [0.1, 0.898] }, { cy: 0.544, x: [0.099, 0.901] }, { cy: 0.615, x: [0.198, 0.801] }];

/** เล่นคัทซีนจุติครั้งที่ n · resolve เมื่อจบ/กดข้าม */
export function playRebirthCutscene(n: number, idle: IdleFrames | null): Promise<void> {
  return new Promise((resolve) => {
    if (!document.getElementById("rbcs-css")) { const st = document.createElement("style"); st.id = "rbcs-css"; st.textContent = CSS; document.head.appendChild(st); }
    const t = REBIRTH_TIERS[n - 1]; if (!t) { resolve(); return; }
    const col = HEX[n - 1], b = BOX[n - 1], capTo = levelCapOf(n), capFrom = levelCapOf(n - 1);
    const c = document.createElement("div"); c.className = "rbcs"; c.setAttribute("role", "dialog"); c.setAttribute("aria-label", `จุติครั้งที่ ${n}`);
    const pw = (b.x[1] - b.x[0]) * 100;
    c.innerHTML = `<canvas></canvas><div class="head"><img src="${A}/cs_title.webp" alt=""><b>จุติครั้งที่ ${n}</b></div>
      <div class="plate"><img src="/ui/titles/rebirth_${n}-l.webp" alt=""><b style="left:${(b.x[0] * 100).toFixed(1)}%;width:${pw.toFixed(1)}%;top:${(b.cy * 100).toFixed(1)}%;font-size:clamp(14px,${Math.min(3.6, 26 / Math.max(4, t.title.length)).toFixed(2)}vw,28px)">${t.title}</b></div>
      <div class="cap">เลเวลตันใหม่ <em class="capn">${capFrom}</em> · แต้มสเตตัส +10 · ทุกสเตตัส +1</div><button class="skip">กดเพื่อไปต่อ</button>`;
    document.body.appendChild(c);
    const cv = c.querySelector("canvas"), x = cv.getContext("2d");
    let W, H, D = Math.min(2, devicePixelRatio || 1), S;
    const size = () => { W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D; cv.style.width = W + "px"; cv.style.height = H + "px"; S = Math.min(W, H); };
    size(); addEventListener("resize", size);
    const rgb = [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16)), RGBA = (a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
    const PC = rgb;
    function drawLotus(px, base, sz, o, tt, layer) {
      const Ls = [[12, 196, 1, 0.2, PC], [9, 146, 0.86, 0.22, LotusAura.up(rgb, 35)], [5, 78, 0.62, 0.25, LotusAura.up(rgb, 75)]], [cnt, spr, ln, wd, cc] = Ls[layer], sp = ((spr * o + (layer === 2 ? 8 : 16)) * Math.PI) / 180;
      x.save(); x.translate(px, base + (layer === 2 ? sz * 0.05 : 0));
      for (let i = 0; i < cnt; i++) { const u = cnt === 1 ? 0 : i / (cnt - 1) - 0.5, a = u * sp, sw = Math.sin(tt * 1.4 + i) * 0.03 * o, fo = 1 - 0.28 * Math.abs(u) * 2; x.save(); x.rotate(a + sw); x.scale(0.9 + 0.1 * fo, fo); LotusAura.fancyPetal(x, sz * ln * (0.45 + 0.55 * Math.max(0.15, o)), sz * wd * (0.7 + 0.3 * o), cc, 1, Math.max(1, sz * 0.01)); x.restore(); }
      if (layer === 1 && o > 0.25) { x.globalCompositeOperation = "lighter"; const g = x.createRadialGradient(0, -sz * 0.2, 0, 0, -sz * 0.2, sz * 0.45); g.addColorStop(0, `rgba(255,250,220,${0.8 * o})`); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(-sz * 0.5, -sz * 0.7, sz, sz * 0.7); x.globalCompositeOperation = "source-over"; }
      x.restore();
    }
    const L = (s) => { const i = new Image(); i.src = s; return i; };
    const I = { bg: L(`${A}/cs_bg.webp`), yan: L(`${A}/cs_yantra.webp`), gnd: L(`${A}/cs_ground.webp`), wl: L(`${A}/cs_wings_light.webp`), pt: [0, 1, 2, 3, 4, 5].map((i) => L(`${A}/cs_pt_${i}.webp`)) };
    const tintC = new Map();
    function tint(img, a = 0.65) {
      if (!img.complete || !img.naturalWidth) return img; const k = img.src + a; if (tintC.has(k)) return tintC.get(k);
      const o = document.createElement("canvas"); o.width = img.naturalWidth; o.height = img.naturalHeight; const g = o.getContext("2d"); g.drawImage(img, 0, 0); g.globalCompositeOperation = "color"; g.globalAlpha = a; g.fillStyle = col; g.fillRect(0, 0, o.width, o.height); g.globalAlpha = 1; g.globalCompositeOperation = "destination-in"; g.drawImage(img, 0, 0); tintC.set(k, o); return o;
    }
    const ease = (v) => 1 - Math.pow(1 - Math.max(0, Math.min(1, v)), 3), cl = (v) => Math.max(0, Math.min(1, v)), eb = (v) => { v = cl(v); const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(v - 1, 3) + c1 * Math.pow(v - 1, 2); };
    let low = false;   // เครื่องช้า = ลดอนุภาค
    const dust = [...Array(120)].map(() => ({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 2.2, s: 0.02 + Math.random() * 0.06, p: Math.random() * 6 }));
    const petals = [...Array(26)].map(() => ({ x: Math.random(), y: 1 + Math.random(), s: 0.04 + Math.random() * 0.06, r: Math.random() * 6, vr: (Math.random() - 0.5) * 2, z: 0.4 + Math.random() * 0.8, i: (Math.random() * 6) | 0, w: Math.random() * 6 }));
    let sparks = [], conv = [], burst = [], shake = 0, flashed = false, frames = 0, fpsAt = 0;
    const t0 = performance.now();
    function glow(px, py, r, a) { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.25, RGBA(a * 0.8)); g.addColorStop(1, RGBA(0)); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
    function draw() {
      if (!c.isConnected) return; const T = (performance.now() - t0) / 1000; requestAnimationFrame(draw);
      frames++; if (!fpsAt && T > 1.5) { fpsAt = T; if (frames / T < 32) low = true; }
      x.setTransform(D, 0, 0, D, 0, 0); x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
      const sx = shake ? (Math.random() - 0.5) * shake : 0, sy = shake ? (Math.random() - 0.5) * shake : 0; shake *= 0.9; if (shake < 0.3) shake = 0; x.translate(sx, sy);
      const cx = W / 2, cy = H * 0.5;
      const ba = ease((T - 0.3) / 1.4); if (ba > 0 && I.bg.complete) { const z = 1.18 - 0.18 * ba, iw = I.bg.width, ih = I.bg.height, k = Math.max(W / iw, H / ih) * z; x.globalAlpha = ba * 0.5; x.drawImage(I.bg, cx - (iw * k) / 2, H / 2 - (ih * k) / 2, iw * k, ih * k); x.globalAlpha = 1; }
      const vg = x.createRadialGradient(cx, cy, S * 0.2, cx, cy, Math.max(W, H) * 0.75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.9)"); x.fillStyle = vg; x.fillRect(-20, -20, W + 40, H + 40);
      { const zb = T < 2.85 ? 1.24 - 0.22 * ease(T / 2.85) : 1.02 - 0.02 * ease((T - 2.85) / 2), z = zb + (T > 2.85 ? 0.11 * Math.exp(-(T - 2.85) * 5) : 0); x.translate(cx, cy + S * 0.04); x.scale(z, z); x.translate(-cx, -cy - S * 0.04); }
      x.globalCompositeOperation = "lighter";
      if (T < 1.4) { const a = Math.sin(cl(T / 1.4) * Math.PI); glow(cx, cy, S * (0.05 + 0.25 * cl(T / 1.2)), a * 0.9); }
      const ra = cl((T - 0.6) / 1) * 0.35 + (T > 2.85 ? cl(1 - (T - 2.85) / 3) * 0.65 : 0);
      if (ra > 0) { x.save(); x.translate(cx, cy); x.rotate(T * 0.12); const N = low ? 14 : 24, R = Math.max(W, H); for (let i = 0; i < N; i++) { x.rotate((Math.PI * 2) / N); const w = 0.012 + 0.012 * Math.sin(i * 3.1 + T * 1.7); const g = x.createLinearGradient(0, 0, R, 0); g.addColorStop(0, `rgba(255,250,230,${ra * 0.55})`); g.addColorStop(0.2, RGBA(ra * 0.3)); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.lineTo(R, -R * w); x.lineTo(R, R * w); x.closePath(); x.fill(); } x.restore(); }
      const ma = ease((T - 0.6) / 1); if (ma > 0) { x.save(); x.translate(cx, cy); x.rotate(T * 0.2); const m = tint(I.yan, 0.85), ms = S * 0.92 * (0.85 + 0.15 * ma); x.globalAlpha = ma * 0.32; if (m.width) x.drawImage(m, -ms / 2, -ms / 2, ms, (ms * m.height) / m.width); x.restore();
        for (let r = 0; r < 3; r++) { const rr = S * (0.5 + r * 0.09) * (0.9 + 0.1 * ma), nn = (low ? 20 : 36) + r * 12; x.save(); x.translate(cx, cy); x.rotate((r % 2 ? -1 : 1) * T * (0.15 + r * 0.05)); for (let i = 0; i < nn; i++) { const a = (i / nn) * Math.PI * 2, px = Math.cos(a) * rr, py = Math.sin(a) * rr; x.globalAlpha = ma * (0.25 + 0.25 * Math.sin(T * 3 + i)); x.fillStyle = i % 3 ? RGBA(1) : "#fff6d0"; x.beginPath(); x.arc(px, py, i % 6 ? 1.4 : 3, 0, 7); x.fill(); }
          x.globalAlpha = ma * 0.35; x.strokeStyle = RGBA(1); x.lineWidth = 1; x.beginPath(); x.arc(0, 0, rr, 0, 7); x.stroke(); x.restore(); } x.globalAlpha = 1; }
      const ga = ease((T - 1.5) / 1); if (ga > 0) { const g = tint(I.gnd, 0.8), gw = S * 0.95 * (0.4 + 0.6 * ga), gy = cy + S * 0.2; x.globalAlpha = ga * (0.45 + 0.15 * Math.sin(T * 4)); if (g.width) x.drawImage(g, cx - gw / 2, gy - (gw * g.height) / g.width / 2, gw, (gw * g.height) / g.width);
        for (let k = 0; k < 3; k++) { const p = ((T - 1.5) * 0.5 + k / 3) % 1; x.globalAlpha = ga * (1 - p) * 0.6; x.strokeStyle = RGBA(1); x.lineWidth = 3 * (1 - p) + 0.5; x.beginPath(); x.ellipse(cx, gy, S * 0.1 + p * S * 0.55, (S * 0.1 + p * S * 0.55) * 0.32, 0, 0, 7); x.stroke(); } x.globalAlpha = 1; }
      const pa = cl((T - 1.2) / 0.35), pf = T > 2.85 ? Math.max(0.35, 1 - (T - 2.85) / 2) : 1; if (pa > 0) { const bw = S * (0.07 + 0.015 * Math.sin(T * 17)) * pf, bot = (cy + S * 0.05) * pa;
        let g = x.createLinearGradient(cx - bw * 2, 0, cx + bw * 2, 0); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.3, RGBA(0.45 * pf)); g.addColorStop(0.5, `rgba(255,255,240,${0.95 * pf})`); g.addColorStop(0.7, RGBA(0.45 * pf)); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(cx - bw * 2, 0, bw * 4, bot);
        g = x.createLinearGradient(cx - bw * 5, 0, cx + bw * 5, 0); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.5, RGBA(0.18 * pf)); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(cx - bw * 5, 0, bw * 10, bot);
        for (let s = 0; s < 2; s++) { x.beginPath(); for (let yy = 0; yy < bot; yy += 6) { const ph = yy * 0.025 - T * 6 + s * Math.PI, px = cx + Math.sin(ph) * bw * 2.6; yy === 0 ? x.moveTo(px, yy) : x.lineTo(px, yy); } x.strokeStyle = `rgba(255,240,190,${0.5 * pf})`; x.lineWidth = 2; x.stroke(); }
        glow(cx, bot, S * 0.22 * pf, 0.6 * pf); }
      if (T > 1.8 && T < 2.85 && Math.random() < 0.9) for (let i = 0; i < (low ? 2 : 4); i++) { const a = Math.random() * 7, d = S * (0.5 + Math.random() * 0.4); conv.push({ a, d, v: 0.0 }); }
      conv = conv.filter((p) => { p.v += 0.0016; p.d -= p.v * S * 0.6; p.a += 0.04; if (p.d < 10) return false; const px = cx + Math.cos(p.a) * p.d, py = cy + Math.sin(p.a) * p.d * 0.8, px2 = cx + Math.cos(p.a - 0.06) * (p.d + p.v * S * 4), py2 = cy + Math.sin(p.a - 0.06) * (p.d + p.v * S * 4) * 0.8; x.strokeStyle = RGBA(0.8); x.lineWidth = 2; x.beginPath(); x.moveTo(px2, py2); x.lineTo(px, py); x.stroke(); return true; });
      if (T > 2.85 && !flashed) { flashed = true; shake = 22; for (let i = 0; i < (low ? 80 : 160); i++) { const a = Math.random() * 7, v = S * (0.004 + Math.random() * 0.016); sparks.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, w: 1 + Math.random() * 2.5 }); } for (let i = 0; i < (low ? 30 : 54); i++) { const a = Math.random() * 7, v = S * (0.004 + Math.random() * 0.012); burst.push({ x: cx, y: cy + S * 0.08, vx: Math.cos(a) * v, vy: Math.sin(a) * v - S * 0.004, r: Math.random() * 7, vr: (Math.random() - 0.5) * 0.3, s: S * (0.025 + Math.random() * 0.03), l: 1 }); } }
      for (let k = 0; k < 3; k++) { const p = cl((T - 2.85 - k * 0.22) / 1.3); if (p > 0 && p < 1) { const r = S * 0.08 + p * Math.max(W, H) * 0.8; x.globalAlpha = (1 - p) * 0.9; x.lineWidth = S * 0.05 * (1 - p) + 2; const g = x.createRadialGradient(cx, cy, Math.max(0, r - x.lineWidth), cx, cy, r + x.lineWidth); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.5, k ? RGBA(1) : "#fff"); g.addColorStop(1, "rgba(0,0,0,0)"); x.strokeStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.globalAlpha = 1; } }
      const wa = eb((T - 2.9) / 0.9); if (wa > 0) { const w = tint(I.wl, 0.7); if (w.width) { const ww = S * 0.95 * (1 + 0.025 * Math.sin(T * 3)), wh = (ww * w.height) / w.width; x.save(); x.translate(cx, cy - S * 0.02); x.scale(Math.max(0.05, wa), 1 + 0.03 * Math.sin(T * 3)); x.globalCompositeOperation = "source-over"; x.globalAlpha = Math.min(1, wa) * 0.92; x.drawImage(w, -ww / 2, -wh / 2, ww, wh); x.globalCompositeOperation = "lighter"; x.globalAlpha = Math.min(1, wa) * 0.18; x.drawImage(w, -ww / 2, -wh / 2, ww, wh); x.restore(); x.globalAlpha = 1; x.globalCompositeOperation = "lighter"; } }
      const lo = T < 1.9 ? -1 : T < 2.85 ? ease((T - 1.9) / 0.95) : 1, lb = cy + S * 0.19, lsz = S * 0.2 * (T > 2.85 ? 1 + 0.05 * Math.sin(T * 4) : 1);
      if (lo >= 0) { x.globalCompositeOperation = "lighter"; glow(cx, lb - lsz * 0.35, lsz * 1.4, 0.25 + 0.35 * lo); x.globalCompositeOperation = "source-over"; drawLotus(cx, lb, lsz, lo, T, 0); drawLotus(cx, lb, lsz, lo, T, 1); }
      const ca = ease((T - 1) / 1.2); if (ca > 0) { x.globalCompositeOperation = "source-over"; const cw = S * 0.3, yy = cy + S * 0.06 - cw * 0.8 + (1 - ca) * S * 0.25 + Math.sin(T * 2) * 4 * ca; x.imageSmoothingEnabled = false; x.globalAlpha = ca;
        if (idle?.frames.length) { const f = idle.frames[Math.floor((T * 1000) / idle.ms) % idle.frames.length], sc = cw / f.width; x.save(); if (idle.flip) { x.translate(cx, 0); x.scale(-1, 1); x.translate(-cx, 0); } x.drawImage(f, cx - cw / 2, yy, cw, f.height * sc); x.restore(); }
        x.imageSmoothingEnabled = true; x.globalCompositeOperation = "lighter"; glow(cx, yy + cw * 0.55, cw * 0.7, ca * 0.3); x.globalAlpha = 1; }
      if (lo >= 0) { x.globalCompositeOperation = "source-over"; drawLotus(cx, lb, lsz, lo, T, 2); }
      x.globalCompositeOperation = "lighter";
      sparks = sparks.filter((p) => { p.x += p.vx; p.y += p.vy; p.vy += S * 0.00008; p.vx *= 0.985; p.vy *= 0.985; p.l -= 0.012; if (p.l <= 0) return false; x.strokeStyle = p.l > 0.6 ? `rgba(255,250,220,${p.l})` : RGBA(p.l); x.lineWidth = p.w; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 5, p.y - p.vy * 5); x.stroke(); return true; });
      x.globalCompositeOperation = "source-over"; burst = burst.filter((p) => { p.x += p.vx; p.y += p.vy; p.vy += S * 0.00006; p.vx *= 0.975; p.vy *= 0.975; p.r += p.vr; p.l -= 0.006; if (p.l <= 0) return false; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.scale(1, 0.6 + 0.4 * Math.sin(p.r * 2)); x.globalAlpha = Math.min(1, p.l * 1.5); LotusAura.fancyPetal(x, p.s, p.s * 0.5, PC, 1, 1.2); x.restore(); return true; }); x.globalAlpha = 1;
      x.globalCompositeOperation = "lighter"; (low ? dust.slice(0, 50) : dust).forEach((d) => { d.y -= d.s * 0.004; if (d.y < -0.05) d.y = 1.05; const a = (0.3 + 0.3 * Math.sin(T * 2 + d.p)) * cl(T / 1.5); glow(d.x * W + Math.sin(T + d.p) * 8, d.y * H, d.r * 5, a * 0.6); });
      x.globalCompositeOperation = "source-over"; petals.forEach((p) => { p.y -= p.s * 0.006; if (p.y < -0.1) { p.y = 1.1; p.x = Math.random(); } p.r += p.vr * 0.01; const im = I.pt[p.i]; if (!im.complete || !im.width) return; const s = S * 0.035 * p.z; x.save(); x.translate(p.x * W + Math.sin(T * 0.8 + p.w) * 30, p.y * H); x.rotate(p.r); x.globalAlpha = cl(T / 1) * 0.85; x.drawImage(im, -s / 2, -s / 2, s, (s * im.height) / im.width); x.restore(); }); x.globalAlpha = 1;
      if (T > 2.85 && T < 3.8) { const a = 1 - (T - 2.85) / 0.95; x.globalCompositeOperation = "lighter"; x.fillStyle = `rgba(255,255,255,${a * a})`; x.fillRect(-30, -30, W + 60, H + 60); }
    }
    requestAnimationFrame(draw);
    const timers = [
      setTimeout(() => c.classList.add("sk"), 1000),
      setTimeout(() => c.classList.add("s1"), 3500),
      setTimeout(() => c.classList.add("s2"), 4000),
      setTimeout(() => { c.classList.add("s3"); const e = c.querySelector(".capn"); if (!e) return; const q = performance.now(); const tick = () => { const k = Math.min(1, (performance.now() - q) / 900); e.textContent = String(Math.round(capFrom + (capTo - capFrom) * k)); if (k < 1 && c.isConnected) requestAnimationFrame(tick); }; tick(); }, 4500),
    ];
    let done = false;
    const end = () => { if (done) return; done = true; timers.forEach(clearTimeout); clearTimeout(auto); removeEventListener("resize", size); c.remove(); resolve(); };
    c.querySelector(".skip").addEventListener("click", end);
    const auto = setTimeout(end, 9000);
  });
}
