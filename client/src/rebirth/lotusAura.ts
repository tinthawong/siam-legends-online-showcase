// @ts-nocheck — พอร์ตจากโค้ดต้นแบบในแพ็ก (art/rebirth_ui/aura_reference.js + imgaura_reference.js) ให้ตรงต้นแบบมากที่สุด จึงไม่ใส่ชนิดข้อมูล
// ออร่าดอกบัวจุติ (แพ็ก rebirth_ui v2):
//   LotusAura = วาดด้วยโค้ดล้วน (ตัวสำรอง/เครื่องช้า) · ImgAura = ใช้ภาพ VFX (/ui/rebirth/vfx) ย้อมสีตามระดับ แล้วให้โค้ดขยับ (ตัวหลัก)
//   ใช้: A.back(ctx, cx, cy, tier, t, k) → วาดตัวละคร → A.front(ctx, cx, cy, tier, t, k) → A.motes(ctx, tier)
//   tier = 0..4 (จุติครั้งที่ 1..5) · -1 = ยังไม่จุติ (ทองจาง) · k = สเกล (1 = ตัวละครสูงราว 74 หน่วย) · cx, cy = จุดเท้า

export const LotusAura = (() => {
  const COL = ["#7dff6a", "#7cc8ff", "#c58bff", "#ffb24a", "#ff5a4a"], GOLD0 = "#ffe6a0";
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const up = (c, n) => c.map((v) => Math.min(255, v + n));
  const rs = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const TAU = Math.PI * 2;
  function petal(g, len, wid) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(wid * 0.95, -len * 0.2, wid * 0.85, -len * 0.7, 0, -len); g.bezierCurveTo(-wid * 0.85, -len * 0.7, -wid * 0.95, -len * 0.2, 0, 0); g.closePath(); }
  const dn = (c, f) => c.map((v) => v * f);
  function fancyPetal(g, len, wid, c, a, rim) {
    petal(g, len, wid); const gr = g.createLinearGradient(0, 0, 0, -len); gr.addColorStop(0, rs(dn(c, 0.62), a)); gr.addColorStop(0.45, rs(c, a)); gr.addColorStop(0.85, rs(up(c, 110), a)); gr.addColorStop(1, `rgba(255,250,236,${a})`); g.fillStyle = gr; g.fill();
    g.save(); g.translate(0, -len * 0.1); petal(g, len * 0.74, wid * 0.46); const h = g.createLinearGradient(0, 0, 0, -len * 0.74); h.addColorStop(0, "rgba(255,255,255,0)"); h.addColorStop(0.65, `rgba(255,255,255,${0.28 * a})`); h.addColorStop(1, `rgba(255,255,255,${0.08 * a})`); g.fillStyle = h; g.fill(); g.restore();
    petal(g, len, wid); g.lineWidth = rim; g.strokeStyle = `rgba(255,212,104,${0.95 * a})`; g.stroke();
    g.lineWidth = rim * 0.5; g.strokeStyle = `rgba(255,255,255,${0.6 * a})`; g.beginPath(); g.moveTo(0, -len * 0.12); g.quadraticCurveTo(wid * 0.08, -len * 0.5, 0, -len * 0.85); g.stroke();
  }
  function star(g, px, py, s, a, c) { g.save(); g.globalAlpha = a; g.translate(px, py); const r = g.createRadialGradient(0, 0, 0, 0, 0, s); r.addColorStop(0, "#fff"); r.addColorStop(0.3, c); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(0, 0, s, 0); g.quadraticCurveTo(0, 0, 0, s); g.quadraticCurveTo(0, 0, -s, 0); g.quadraticCurveTo(0, 0, 0, -s); g.fill(); g.restore(); }
  const mC = new Map();
  function mandala(lv, col) {
    const key = "m" + lv + col; if (mC.has(key)) return mC.get(key); const S = 512, o = document.createElement("canvas"); o.width = o.height = S; const g = o.getContext("2d"); g.translate(S / 2, S / 2); const c = rgb(col), gold = "rgba(255,220,128,.96)";
    const bd = g.createRadialGradient(0, 0, 0, 0, 0, 246); bd.addColorStop(0, rs(c, 0.42)); bd.addColorStop(0.75, rs(c, 0.14)); bd.addColorStop(1, rs(c, 0)); g.fillStyle = bd; g.beginPath(); g.arc(0, 0, 246, 0, TAU); g.fill();
    const sc = 24 + lv * 4, rr = 226, sr = (rr * Math.PI) / sc * 0.98; for (let i = 0; i < sc; i++) { g.save(); g.rotate((i / sc) * TAU); g.beginPath(); g.arc(0, -rr, sr, Math.PI, TAU); g.closePath(); const sg = g.createRadialGradient(0, -rr, 0, 0, -rr, sr); sg.addColorStop(0, rs(up(c, 140), 0.9)); sg.addColorStop(1, rs(c, 0.35)); g.fillStyle = sg; g.fill(); g.lineWidth = 1.6; g.strokeStyle = gold; g.stroke(); g.restore(); }
    g.lineWidth = 3.2; g.strokeStyle = gold; g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.stroke(); g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, rr - 12, 0, TAU); g.stroke();
    if (lv >= 2) { const n = 40 + lv * 8; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, d = rr - 6; g.fillStyle = i % 4 ? rs(up(c, 90), 0.95) : "#fff4c4"; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, i % 4 ? 1.8 : 3.2, 0, TAU); g.fill(); } }
    if (lv >= 4) { for (let i = 0; i < 16; i++) { g.save(); g.rotate((i / 16) * TAU); const fg = g.createLinearGradient(0, -rr - sr, 0, -254); fg.addColorStop(0, "rgba(255,230,150,.95)"); fg.addColorStop(1, rs(up(c, 60), 0.0)); g.fillStyle = fg; g.beginPath(); g.moveTo(-7, -rr - sr + 2); g.quadraticCurveTo(-2, -244, 0, -255); g.quadraticCurveTo(2, -244, 7, -rr - sr + 2); g.closePath(); g.fill(); g.restore(); } }
    if (lv >= 2) { g.lineWidth = 1.2; g.strokeStyle = "rgba(255,226,140,.8)"; g.beginPath(); g.arc(0, 0, 205, 0, TAU); g.stroke(); for (let i = 0; i < 24; i++) { g.save(); g.rotate((i / 24) * TAU); g.fillStyle = i % 2 ? gold : rs(up(c, 120), 0.95); g.beginPath(); g.moveTo(0, -212); g.lineTo(4, -205); g.lineTo(0, -198); g.lineTo(-4, -205); g.closePath(); g.fill(); g.restore(); } }
    [[8 + lv * 2, 190, 58, 0.62], [8 + lv, 140, 52, 0.86], [8, 92, 42, 1]].forEach(([n, len, wid, a], li) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(((i + (li % 2) * 0.5) / n) * TAU); fancyPetal(g, len, wid, c, a, 2.2); g.restore(); } });
    for (let i = 0; i < 36; i++) { g.save(); g.rotate((i / 36) * TAU); g.strokeStyle = "rgba(255,226,120,.95)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -38); g.lineTo(0, -56); g.stroke(); g.fillStyle = "#fff3b0"; g.beginPath(); g.arc(0, -57, 2.4, 0, TAU); g.fill(); g.restore(); }
    const pod = g.createRadialGradient(-8, -8, 4, 0, 0, 40); pod.addColorStop(0, "#fffbe0"); pod.addColorStop(0.5, "#f2d35a"); pod.addColorStop(1, "#a8781a"); g.fillStyle = pod; g.beginPath(); g.arc(0, 0, 38, 0, TAU); g.fill(); g.lineWidth = 2; g.strokeStyle = "rgba(255,236,170,.95)"; g.stroke();
    const seeds = [[0, 0]].concat([...Array(7)].map((_, i) => [Math.cos((i / 7) * TAU) * 20, Math.sin((i / 7) * TAU) * 20]));
    g.fillStyle = "rgba(120,70,10,.75)"; seeds.forEach(([px, py]) => { g.beginPath(); g.arc(px, py, 4.2, 0, TAU); g.fill(); });
    g.fillStyle = "rgba(255,250,220,.9)"; seeds.forEach(([px, py]) => { g.beginPath(); g.arc(px - 1.2, py - 1.2, 1.3, 0, TAU); g.fill(); });
    mC.set(key, o); return o;
  }
  function runeRing(lv, col) {
    const key = "r" + lv + col; if (mC.has(key)) return mC.get(key); const S = 512, o = document.createElement("canvas"); o.width = o.height = S; const g = o.getContext("2d"); g.translate(S / 2, S / 2); const c = rgb(col);
    g.strokeStyle = "rgba(255,224,140,.85)"; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 246, 0, TAU); g.stroke(); g.lineWidth = 0.9; g.setLineDash([6, 8]); g.beginPath(); g.arc(0, 0, 236, 0, TAU); g.stroke(); g.setLineDash([]);
    const n = 8 + (lv - 3) * 4; for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * TAU); g.translate(0, -241); for (let k = -1; k <= 1; k++) { g.save(); g.rotate(k * 0.55); fancyPetal(g, 15, 7, c, 0.95, 1); g.restore(); } g.fillStyle = "#fff3c0"; g.beginPath(); g.arc(0, 2, 2.2, 0, TAU); g.fill(); g.restore(); }
    mC.set(key, o); return o;
  }
  function create(maxMotes = 260) {
    const motes = [];
    function cfg(tier, k) { const lv = tier + 1, col = tier >= 0 ? COL[tier] : GOLD0; return { lv, col, c: rgb(col), R: (30 + lv * 4) * k, SQ: 0.42 }; }
    function flat(g, cx, cy, SQ, fn) { g.save(); g.translate(cx, cy); g.scale(1, SQ); fn(); g.restore(); }
    function streaks(g, cx, cy, o, time, front, k) {
      if (o.lv < 2) return; const n = o.lv * 3; g.save(); g.globalCompositeOperation = "lighter";
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + i * 0.7, s = Math.sin(a); if ((s > 0) !== front) continue; const p = (time * 0.45 + i * 0.37) % 1, px = cx + Math.cos(a) * o.R * 0.8, py = cy + s * o.R * 0.8 * o.SQ, h = (14 + o.lv * 5) * k * (0.4 + p), al = Math.sin(p * Math.PI) * 0.55;
        const lg = g.createLinearGradient(px, py - h - p * 12 * k, px, py - p * 12 * k); lg.addColorStop(0, rs(o.c, 0)); lg.addColorStop(0.7, rs(up(o.c, 40), al * 0.7)); lg.addColorStop(1, rs(up(o.c, 120), al * 0.8)); g.strokeStyle = lg; g.lineWidth = 1.3 * k; g.beginPath(); g.moveTo(px, py - p * 12 * k); g.lineTo(px, py - h - p * 12 * k); g.stroke(); }
      g.restore();
    }
    function crown(g, cx, cy, o, time, front, k) {
      const n = 9 + o.lv, open = 0.55 + 0.14 * Math.sin(time * 1.6), hh = (8 + o.lv * 1.15) * k, rr = o.R * 0.5;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + time * 0.15, s = Math.sin(a); if ((s > 0) !== front) continue; const d = 0.72 + (0.28 * (s + 1)) / 2; g.save(); g.translate(cx + Math.cos(a) * rr, cy + s * rr * o.SQ); g.rotate(Math.cos(a) * open); fancyPetal(g, hh * d, hh * 0.6 * d, o.c, o.lv ? 0.95 : 0.6, 0.8 * k); g.restore(); }
      if (o.lv >= 3) { const m = 5, r2 = o.R * 0.25, h2 = hh * 0.7; for (let i = 0; i < m; i++) { const a = (i / m) * TAU - time * 0.2, s = Math.sin(a); if ((s > 0) !== front) continue; g.save(); g.translate(cx + Math.cos(a) * r2, cy + s * r2 * o.SQ); g.rotate(Math.cos(a) * (open + 0.15)); fancyPetal(g, h2, h2 * 0.46, up(o.c, 40), 0.95, 0.7 * k); g.restore(); } }
    }
    function orbit(g, cx, cy, o, time, front, k) {
      if (o.lv < 3) return; const m = o.lv * 2, oy = cy - 22 * k, orr = o.R * 0.98;
      g.save(); g.globalCompositeOperation = "lighter"; g.strokeStyle = rs(o.c, 0.35); g.lineWidth = 0.9 * k; g.beginPath(); g.ellipse(cx, oy, orr, orr * 0.3, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
      for (let i = 0; i < m; i++) { const a = (i / m) * TAU - time * 0.7; const s = Math.sin(a); if ((s > 0) !== front) continue; g.strokeStyle = rs(up(o.c, 60), 0.45); g.lineWidth = 2 * k; g.beginPath(); g.ellipse(cx, oy, orr, orr * 0.3, 0, a, a + 0.5); g.stroke(); }
      g.restore();
      for (let i = 0; i < m; i++) { const a = (i / m) * TAU - time * 0.7, s = Math.sin(a); if ((s > 0) !== front) continue; const d = 0.62 + (0.38 * (s + 1)) / 2; g.save(); g.translate(cx + Math.cos(a) * orr, oy + s * orr * 0.3 + Math.sin(time * 2 + i) * 2 * k); g.rotate(a * 2 + time); g.globalAlpha = 0.9 * d; fancyPetal(g, 8 * k * d, 3.8 * k * d, o.c, 1, 0.6 * k); g.restore(); }
    }
    function back(g, cx, cy, tier, time, k = 1, op = {}) {
      const o = cfg(tier, k), { R, SQ, c } = o; g.save();
      g.globalCompositeOperation = "lighter"; flat(g, cx, cy, SQ, () => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, R * 1.75); gr.addColorStop(0, rs(c, 0.3)); gr.addColorStop(0.45, rs(c, 0.12)); gr.addColorStop(1, rs(c, 0)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R * 1.75, 0, TAU); g.fill(); });
      g.globalCompositeOperation = "source-over"; flat(g, cx, cy, SQ, () => { const db = g.createRadialGradient(0, 0, 0, 0, 0, R * 1.15); db.addColorStop(0, "rgba(22,5,12,.55)"); db.addColorStop(0.8, "rgba(22,5,12,.4)"); db.addColorStop(1, "rgba(22,5,12,0)"); g.fillStyle = db; g.beginPath(); g.arc(0, 0, R * 1.15, 0, TAU); g.fill(); });
      const m = mandala(o.lv, o.col), mr = R * (1 + 0.02 * Math.sin(time * 2));
      flat(g, cx, cy, SQ, () => { g.rotate(time * 0.22); g.globalAlpha = o.lv ? 1 : 0.55; g.drawImage(m, -mr, -mr, mr * 2, mr * 2); g.globalCompositeOperation = "lighter"; g.globalAlpha = Math.max(0, (o.lv ? 0.12 : 0.06) + 0.1 * Math.sin(time * 3)); g.drawImage(m, -mr, -mr, mr * 2, mr * 2);
        g.rotate(time * 1.1); const sw = g.createLinearGradient(-mr, 0, mr, 0); sw.addColorStop(0.42, "rgba(255,255,255,0)"); sw.addColorStop(0.5, "rgba(255,255,255,.4)"); sw.addColorStop(0.58, "rgba(255,255,255,0)"); g.globalAlpha = 1; g.fillStyle = sw; g.beginPath(); g.arc(0, 0, mr * 0.95, 0, TAU); g.fill(); });
      if (o.lv >= 3) { const rr = R * 1.22; flat(g, cx, cy, SQ, () => { g.rotate(-time * 0.35); g.globalAlpha = 0.9; g.drawImage(runeRing(o.lv, o.col), -rr, -rr, rr * 2, rr * 2); }); }
      g.globalCompositeOperation = "lighter"; for (let j = 0; j < 2; j++) { const p = (time * 0.5 + j * 0.5) % 1; g.strokeStyle = rs(up(c, 40), (1 - p) * 0.8); g.lineWidth = (1.8 * (1 - p) + 0.3) * k; g.beginPath(); g.ellipse(cx, cy, R * (0.55 + p * 0.85), R * (0.55 + p * 0.85) * SQ, 0, 0, TAU); g.stroke(); }
      g.globalCompositeOperation = "source-over"; if (!op.noStreak) streaks(g, cx, cy, o, time, false, k); if (!op.noOrbit) orbit(g, cx, cy, o, time, false, k); if (!op.noCrown) crown(g, cx, cy, o, time, false, k); g.restore();
    }
    function front(g, cx, cy, tier, time, k = 1, op = {}) {
      const o = cfg(tier, k), { R, SQ, c } = o; g.save(); if (!op.noCrown) crown(g, cx, cy, o, time, true, k); if (!op.noOrbit) orbit(g, cx, cy, o, time, true, k); if (!op.noStreak) streaks(g, cx, cy, o, time, true, k);
      const rate = (0.12 + o.lv * 0.07) * (op.moteMul ?? 1); if (Math.random() < rate) motes.push({ img: null, x: cx + (Math.random() - 0.5) * R * 1.6, y: cy + (Math.random() - 0.5) * R * SQ, vy: -(0.18 + Math.random() * 0.38) * k, l: 1, s: (1 + Math.random() * 1.6) * k, t: o.lv >= 4 && Math.random() < 0.18 ? 2 : Math.random() < 0.35 ? 1 : 0, ph: Math.random() * 6, r: Math.random() * 6, k });
      { const m = motes[motes.length - 1]; if (m && m.img === null && m.born !== 1) { m.born = 1; if (m.t === 2 && op.petalPick) m.img = op.petalPick(); else if (m.t === 1 && op.sparkPick) m.img = op.sparkPick("star"); else if (m.t === 0 && op.sparkPick && Math.random() < 0.35) { m.img = op.sparkPick("orb"); m.t = 4; } } }
      if (op.sparkPick && o.lv >= 3 && Math.random() < 0.012 * o.lv * (op.moteMul ?? 1)) { const a = Math.random() * TAU; motes.push({ x: cx + Math.cos(a) * R * 0.55, y: cy - (10 + Math.random() * 50) * k, vy: -0.05 * k, l: 1, s: k, t: 3, ph: Math.random() * 6, r: Math.random() * 6, k, img: op.sparkPick("flare"), born: 1 }); }
      if (o.lv === 5) { g.globalCompositeOperation = "lighter"; const g2 = g.createLinearGradient(cx, cy - 100 * k, cx, cy); g2.addColorStop(0, rs(c, 0)); g2.addColorStop(1, rs(c, 0.24 + 0.08 * Math.sin(time * 4))); g.fillStyle = g2; g.beginPath(); g.ellipse(cx, cy - 48 * k, R * 0.42, 52 * k, 0, 0, TAU); g.fill();
        if (!op.noHalo) { const hy = cy - 94 * k; g.strokeStyle = `rgba(255,230,150,${0.75 + 0.2 * Math.sin(time * 3)})`; g.lineWidth = 1.4 * k; g.beginPath(); g.ellipse(cx, hy, 14 * k, 4.2 * k, 0, 0, TAU); g.stroke(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + time; star(g, cx + Math.cos(a) * 14 * k, hy + Math.sin(a) * 4.2 * k, 3 * k, 0.9, o.col); } } }
      g.restore();
    }
    function drawMotes(g, tier) {
      const col = tier >= 0 ? COL[tier] : GOLD0, c = rgb(col); g.save();
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i]; m.y += m.vy; m.x += Math.sin((m.y * 0.12) / m.k + m.ph) * 0.2 * m.k; m.l -= 0.012; m.r += 0.03; if (m.l <= 0) { motes.splice(i, 1); continue; }
        if (m.t === 2) { g.globalCompositeOperation = "source-over"; g.save(); g.translate(m.x, m.y); g.rotate(m.r); g.globalAlpha = m.l; if (m.img) { const im = m.img, s = 9 * m.k; g.drawImage(im, -s / 2, -s / 2, s, (s * im.height) / im.width); } else fancyPetal(g, 6 * m.k, 3 * m.k, c, 1, 0.5 * m.k); g.restore(); }
        else if (m.img) { g.globalCompositeOperation = "lighter"; const tw = m.t === 1 ? 0.55 + 0.45 * Math.sin(m.ph * 3 + m.y * 0.3) : 1, sz = (m.t === 3 ? 26 : m.t === 4 ? 9 : 8) * m.k * (m.t === 3 ? Math.sin(m.l * Math.PI) : 0.5 + 0.5 * m.l); if (m.t === 3) m.l -= 0.012; g.save(); g.translate(m.x, m.y); if (m.t === 3) g.rotate(m.r * 0.3); g.globalAlpha = m.l * tw; g.drawImage(m.img, -sz / 2, -sz / 2, sz, (sz * m.img.height) / m.img.width); g.restore(); }
        else { g.globalCompositeOperation = "lighter"; if (m.t === 1) star(g, m.x, m.y, 4 * m.l * m.k + m.k, m.l * (0.6 + 0.4 * Math.sin(m.ph + m.y)), col); else { const gr = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.s * 3); gr.addColorStop(0, `rgba(255,255,240,${m.l * 0.55})`); gr.addColorStop(0.4, rs(c, m.l * 0.4)); gr.addColorStop(1, rs(c, 0)); g.fillStyle = gr; g.fillRect(m.x - m.s * 3, m.y - m.s * 3, m.s * 6, m.s * 6); } }
      }
      g.restore(); g.globalAlpha = 1; if (motes.length > maxMotes) motes.splice(0, motes.length - maxMotes);
    }
    /** เลื่อนละอองทั้งหมด (ตัวละครเดินในแมพ: ละอองที่ปล่อยไปแล้วลอยอยู่กับที่ในโลก) */
    function shift(dx, dy) { for (const m of motes) { m.x += dx; m.y += dy; } }
    return { back, front, motes: drawMotes, shift };
  }
  return { create, fancyPetal, petal, star, mandala, COL, rgb, up, rs };
})();

/** ภาพ VFX ของออร่าแบบภาพ (โหลดครั้งเดียว ใช้ร่วมทุกตัว) */
export interface AuraVfxUrls { crown: string; petals: string[]; streaks: string[]; sparks: string[]; halo: string }
export const REBIRTH_VFX: AuraVfxUrls = {
  crown: "/ui/rebirth/vfx/crown.webp",
  petals: [0, 1, 2, 3, 4, 5].map((i) => `/ui/rebirth/vfx/petal_${i}.webp`),
  streaks: [0, 1, 2, 3].map((i) => `/ui/rebirth/vfx/streak_${i}.webp`),
  sparks: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `/ui/rebirth/vfx/spark_${i}.webp`),
  halo: "/ui/rebirth/vfx/halo.webp",
};

const imgCache = new Map();
function load(u) { let i = imgCache.get(u); if (!i) { i = new Image(); i.src = u; imgCache.set(u, i); } return i; }
const tintCache = new Map();

/** ImgAura (ตัวหลัก): API เดียวกับ LotusAura · opt.haloDy = ระยะรัศมีเหนือเท้า (ช่องตัวละครหน้าจุติ 66) · opt.moteMul = ตัวคูณจำนวนละออง (คนอื่นในแมพใช้น้อยลง) */
export const ImgAura = (() => {
  const COL = LotusAura.COL, TAU = Math.PI * 2;
  function create(V = REBIRTH_VFX, opt = {}) {
    const HDY = opt.haloDy || 53, MM = opt.moteMul ?? 1;
    const IM = { crown: load(V.crown), petals: V.petals.map(load), streaks: V.streaks.map(load), sparks: (V.sparks || []).map(load), halo: V.halo ? load(V.halo) : null }, base = LotusAura.create(opt.maxMotes ?? 260);
    function tint(img, tier, a = 0.72) {
      if (tier < 0 || !img.complete || !img.naturalWidth) return img; const key = img.src + "|" + tier + "|" + a; if (tintCache.has(key)) return tintCache.get(key);
      const o = document.createElement("canvas"); o.width = img.naturalWidth; o.height = img.naturalHeight; const g = o.getContext("2d"); g.drawImage(img, 0, 0); g.globalCompositeOperation = "color"; g.globalAlpha = a; g.fillStyle = COL[tier]; g.fillRect(0, 0, o.width, o.height);
      g.globalCompositeOperation = "multiply"; g.globalAlpha = 0.25; g.fillRect(0, 0, o.width, o.height); g.globalAlpha = 1; g.globalCompositeOperation = "destination-in"; g.drawImage(img, 0, 0); tintCache.set(key, o); return o;
    }
    const SK = { star: [0, 1, 2, 3, 6], orb: [5], flare: [4, 7] };
    const OP = (tier) => ({ noCrown: true, noOrbit: true, noStreak: true, noHalo: !!IM.halo, moteMul: MM, petalPick: () => tint(IM.petals[(Math.random() * 6) | 0], tier), sparkPick: IM.sparks.length ? (kind) => { const L = SK[kind]; return tint(IM.sparks[L[(Math.random() * L.length) | 0]], tier, 0.6); } : null });
    const sts = [...Array(16)].map((_, i) => ({ a: (i / 16) * TAU + i * 0.9, ph: Math.random(), v: 0.35 + Math.random() * 0.25, im: i % 4 }));
    function crown(g, cx, cy, tier, t, k, front) {
      const lv = tier + 1, R = (30 + lv * 4) * k, im = tint(IM.crown, tier); if (!IM.crown.complete) return;
      const br = Math.sin(t * 1.6), w = R * 2.2 * (1 + 0.03 * br), h = ((w * im.height) / im.width) * (1 + 0.06 * br), cyImg = 0.58, x0 = cx - w / 2, y0 = cy - h * cyImg;
      g.save(); g.beginPath(); if (front) g.rect(x0 - 5, cy, w + 10, h); else g.rect(x0 - 5, y0 - 5, w + 10, h * cyImg + 5); g.clip();
      g.globalCompositeOperation = "source-over"; g.globalAlpha = lv ? 0.95 : 0.5; g.drawImage(im, x0, y0, w, h); g.globalCompositeOperation = "lighter"; g.globalAlpha = (0.12 + 0.12 * Math.max(0, br)) * (lv ? 1 : 0.5); g.drawImage(im, x0, y0, w, h); g.restore();
    }
    function orbit(g, cx, cy, tier, t, k, front) {
      const lv = tier + 1; if (lv < 3) return; const m = lv * 2, oy = cy - 22 * k, R = (30 + lv * 4) * k, orr = R * 0.98;
      for (let i = 0; i < m; i++) { const a = (i / m) * TAU - t * 0.7, s = Math.sin(a); if ((s > 0) !== front) continue; const d = 0.6 + (0.4 * (s + 1)) / 2, im = tint(IM.petals[i % 6], tier), sz = 11 * k * d; g.save(); g.translate(cx + Math.cos(a) * orr, oy + s * orr * 0.3 + Math.sin(t * 2 + i) * 2 * k); g.rotate(a * 2 + t); g.globalAlpha = 0.95 * d; g.drawImage(im, -sz / 2, -sz / 2, sz, (sz * im.height) / im.width); g.restore(); }
    }
    function streaks(g, cx, cy, tier, t, k, front) {
      const lv = tier + 1; if (lv < 2) return; const n = Math.min(16, lv * 3), R = (30 + lv * 4) * k; g.save(); g.globalCompositeOperation = "lighter";
      for (let i = 0; i < n; i++) { const S = sts[i], p = (t * S.v + S.ph) % 1, s = Math.sin(S.a); if ((s > 0) !== front) continue; const im = tint(IM.streaks[S.im], tier, 0.8), h = (26 + lv * 7) * k * (0.55 + 0.45 * p), w = (h * im.width) / im.height, px = cx + Math.cos(S.a) * R * 0.78, py = cy + s * R * 0.78 * 0.42;
        g.globalAlpha = Math.sin(p * Math.PI) * 0.9; g.drawImage(im, px - w / 2, py - h * 0.97 - p * 6 * k, w, h); }
      g.restore();
    }
    function halo(g, cx, cy, tier, t, k, front) {
      if (tier !== 4 || !IM.halo || !IM.halo.complete) return; const im = tint(IM.halo, tier, 0.5), w = 34 * k * (1 + 0.03 * Math.sin(t * 2.2)), h = (w * im.height) / im.width, hy = cy - HDY * k + Math.sin(t * 1.8) * 1.5 * k, x0 = cx - w / 2, y0 = hy - h / 2;
      g.save(); g.beginPath(); if (front) g.rect(x0 - 4, hy, w + 8, h); else g.rect(x0 - 4, y0 - 4, w + 8, h / 2 + 4); g.clip(); g.globalCompositeOperation = "source-over"; g.globalAlpha = 0.9; g.drawImage(im, x0, y0, w, h); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 3); g.drawImage(im, x0, y0, w, h); g.restore();
    }
    return {
      back(g, cx, cy, tier, t, k = 1) { halo(g, cx, cy, tier, t, k, false); base.back(g, cx, cy, tier, t, k, OP(tier)); streaks(g, cx, cy, tier, t, k, false); orbit(g, cx, cy, tier, t, k, false); crown(g, cx, cy, tier, t, k, false); },
      front(g, cx, cy, tier, t, k = 1) { crown(g, cx, cy, tier, t, k, true); orbit(g, cx, cy, tier, t, k, true); streaks(g, cx, cy, tier, t, k, true); base.front(g, cx, cy, tier, t, k, OP(tier)); halo(g, cx, cy, tier, t, k, true); },
      motes(g, tier) { base.motes(g, tier); },
      shift(dx, dy) { base.shift(dx, dy); },
    };
  }
  return { create };
})();

export type Aura = { back(g: CanvasRenderingContext2D, cx: number, cy: number, tier: number, t: number, k?: number): void; front(g: CanvasRenderingContext2D, cx: number, cy: number, tier: number, t: number, k?: number): void; motes(g: CanvasRenderingContext2D, tier: number): void; shift(dx: number, dy: number): void };
