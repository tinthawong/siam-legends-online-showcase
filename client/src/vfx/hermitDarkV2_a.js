// HermitDarkV2 — สายมนต์ดำ ชุดใหม่ (สวย/อลังการกว่าเดิม · ธีมเดิม: เขียวพิษ-ม่วงเข้ม-วิญญาณฟ้า-เลือด) · ลงทะเบียนผ่าน HermitDarkArchVfx.register (คีย์ fog2 curse2 spirit2 ritual2 devour2 bind2 forbid2)
(function (root) {
  const V = root.HermitDarkArchVfx; if (!V || !V.register) return;
  const { clamp, lerp, eo, ei, rng, CX, SY, FY, fs } = V.H, TAU = 6.2831853;
  const fade = f => f.stopAt !== null ? clamp(1 - (f.t - f.stopAt) / 0.4) : 1;
  const rgb = (r, g, b, a) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
  const GLY = [["01110", "10001", "00100", "10101", "01110"], ["11110", "00001", "01110", "10000", "01111"], ["00100", "11111", "00100", "01110", "10101"], ["10001", "11111", "00100", "11111", "10001"], ["01110", "10101", "11111", "00100", "01010"], ["11011", "00100", "11111", "10101", "01110"], ["10101", "01110", "11111", "01110", "10101"]];
  const SK15 = ['....XXXXXXX....', '..XXXXXXXXXXX..', '.XXXXXXXXXXXXX.', 'XXXXXXXXXXXXXXX', 'XXXXXXXXXXXXXXX', 'XXOOOOXXXOOOOXX', 'XOOOOOOXOOOOOOX', 'XOOOOOOXOOOOOOX', 'XXOOOOXXXOOOOXX', '.XXXXXXNXXXXXX.', '..XXXXXXXXXXX..', '...XTXTXTXTX...', '...XTXTXTXTX...'];
  const SK7 = ['.XXXXX.', 'XXXXXXX', 'XOOXOOX', 'XOOXOOX', 'XXXNXXX', '.XTXTX.', '..X.X..'];
  const HAND = ['..w.w.w..', '.ww.ww.w.', '.wwwwwww.', '.wwwwwww.', '..wwwww..', '...www...', '...www...', '...bbb...', '...bbb...'];
  const LOCK = ['..ggg..', '.g...g.', '.g...g.', 'GGGGGGG', 'gyyyyyg', 'gyyKyyg', 'gyyKyyg', 'gyyyyyg', 'GGGGGGG'];
  const SHIELD = ['sssssssss', 'sBBBsBBBs', 'sBBBBBBBs', 'sBBBcBBBs', 'sBBcBBBBs', '.sBBcBBs.', '..sBcBs..', '...sBs...', '....s....'];
  function ell(ctx, cx, cy, rx, ry, col) { ry = Math.max(1, ry); ctx.fillStyle = col; for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) { const w = rx * Math.sqrt(Math.max(0, 1 - (dy / ry) * (dy / ry))); if (w < 0.5) continue; ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), Math.max(1, Math.round(w * 2)), 1); } }
  function bmp(ctx, B, x, y, sc, colfn) { const w = B[0].length, h = B.length; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const ch = B[j][i]; if (ch === '.') continue; const c = colfn(ch, i, j); if (!c) continue; ctx.fillStyle = c; ctx.fillRect(Math.round(x - w * sc / 2 + i * sc), Math.round(y - h * sc / 2 + j * sc), Math.ceil(sc), Math.ceil(sc)); } }
  function zap(f, ctx, x0, y0, x1, y1, pi, a, seed, amp) { amp = amp || 4; const n = Math.max(3, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5)), R = rng(seed); let px = x0, py = y0; for (let k = 1; k <= n; k++) { const u = k / n, nx = lerp(x0, x1, u) + (k < n ? (R() - .5) * amp * 2 : 0), ny = lerp(y0, y1, u) + (k < n ? (R() - .5) * amp * 2 : 0); f._line(ctx, px, py, nx, ny, pi, 2, a * 0.7); f._line(ctx, px, py + 1, nx, ny + 1, pi, 0, a); px = nx; py = ny; } }
  // วงอาคมพิกเซล (วงนอก+วงใน+ดาว+อักขระ)
  function circ(f, ctx, cx, cy, rx, ry, a, spin, pi, pi2, ticks) { ticks = ticks || 12; const sq = ry / rx;
    for (let i = 0; i < ticks * 5; i++) { if (i % 5 === 4) continue; const an = i / (ticks * 5) * TAU + spin; f._px(ctx, cx + Math.cos(an) * rx, cy + Math.sin(an) * ry, pi, i % 10 < 5 ? 1 : 2, a); }
    for (let i = 0; i < ticks * 3; i++) { const an = i / (ticks * 3) * TAU - spin * 0.6; f._px(ctx, cx + Math.cos(an) * (rx - 4), cy + Math.sin(an) * (rx - 4) * sq, pi, 3, a * 0.7); }
    for (let k = 0; k < 2; k++) { const off = k * 1.0472; for (let i = 0; i < 3; i++) { const a0 = -spin * 1.3 + off + i * 2.0944, a1 = a0 + 2.0944, rr = rx * 0.78; f._line(ctx, cx + Math.cos(a0) * rr, cy + Math.sin(a0) * rr * sq, cx + Math.cos(a1) * rr, cy + Math.sin(a1) * rr * sq, pi, k ? 3 : 2, a * 0.85); } }
    if (rx > 14) { const n = Math.max(6, Math.round(ticks * 0.8)); for (let i = 0; i < n; i++) { const an = i / n * TAU + spin * 0.5, gx = Math.round(cx + Math.cos(an) * (rx - 7)), gy = Math.round(cy + Math.sin(an) * (rx - 7) * sq), G = GLY[i % GLY.length]; for (let j = 0; j < 5; j++) for (let k = 0; k < 5; k++) if (G[j][k] === '1') f._px(ctx, gx + k - 2, gy + j - 2, pi2 == null ? pi : pi2, 1, a * 0.9); } }
    for (let i = 0; i < ticks; i++) { const an = i / ticks * TAU + spin, c = Math.cos(an), s = Math.sin(an) * sq; f._line(ctx, cx + c * (rx - 2), cy + s * (rx - 2), cx + c * (rx + 3), cy + s * (rx + 3), pi2 == null ? pi : pi2, 0, a * 0.9); } }
  // กะโหลกยักษ์ (15x13) · jaw = ระยะอ้าปาก (px) · eye = ความสว่างตา
  function bigSkull(f, ctx, x, y, sc, a, jaw, pal, epal, eye) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; f._glow(ctx, x, y, 11 * sc, 0.32 * a, epal); ctx.restore();
    for (let j = 0; j < 13; j++) for (let i = 0; i < 15; i++) { const ch = SK15[j][i]; if (ch === '.') continue; const dy = j >= 11 ? jaw : 0; let c;
      if (ch === 'X') c = fs(pal, 1 + Math.min(3, (j / 3.2) | 0), a); else if (ch === 'T') c = fs(pal, 0, a); else if (ch === 'N') c = rgb(8, 4, 16, a); else c = fs(epal, eye > 0.6 ? 0 : 1, a * (0.55 + 0.45 * eye));
      ctx.fillStyle = c; ctx.fillRect(Math.round(x - 7.5 * sc + i * sc), Math.round(y - 6.5 * sc + j * sc + dy), Math.ceil(sc), Math.ceil(sc)); } }
  function smallSkull(f, ctx, x, y, sc, a, jaw, pal, epal) { for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { const ch = SK7[j][i]; if (ch === '.') continue; const dy = j >= 5 ? jaw : 0; ctx.fillStyle = ch === 'X' ? fs(pal, 1 + (j > 3 ? 1 : 0), a) : ch === 'T' ? fs(pal, 0, a) : ch === 'N' ? rgb(6, 4, 14, a) : fs(epal, 0, a); ctx.fillRect(Math.round(x - 3.5 * sc + i * sc), Math.round(y - 3.5 * sc + j * sc + dy), Math.ceil(sc), Math.ceil(sc)); } }
  function eye(f, ctx, x, y, w, h, open, a, t, pal) { // ดวงตาคำสาป
    open = clamp(open); if (open < 0.03) return; const hh = h * open;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; f._glow(ctx, x, y, w * 1.5, 0.5 * a, pal); ctx.restore();
    ell(ctx, x, y, w, hh, rgb(18, 4, 30, a)); ell(ctx, x, y, w - 1, Math.max(1, hh - 1), rgb(240, 225, 255, a * 0.95)); ell(ctx, x, y, w * 0.55, hh * 0.9, fs(pal, 2, a)); ell(ctx, x, y, w * 0.38, hh * 0.78, fs(pal, 1, a)); ell(ctx, x, y, w * 0.14, hh * 0.78, rgb(10, 0, 18, a));
    for (let k = 0; k < 8; k++) { const an = k / 8 * TAU + 0.3, r0 = w * 0.62; for (let u = 0; u < 6; u++) { const rr = r0 + u * 1.2; const px = x + Math.cos(an) * rr, py = y + Math.sin(an) * rr * (hh / w) * 0.9; f._px(ctx, px, py, 4, u < 3 ? 2 : 3, a * 0.6 * (1 - u / 7)); } } }
  function wraith(f, ctx, x, y, dx, dy, sc, a, jaw, pal, epal, tail) { // วิญญาณหิวโซ: หัวกะโหลก + ผ้าคลุมพลิ้ว + มือผอม
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; f._glow(ctx, x, y, 11 * sc, 0.5 * a, epal); f._glow(ctx, x, y, 6 * sc, 0.5 * a, 2); ctx.restore();
    for (let k = tail.length - 1; k >= 0; k--) { const p = tail[k], q = k / tail.length, r = Math.max(0.7, (4.2 - q * 3.4) * sc); f._disc(ctx, p[0], p[1] + k * 0.35, r, 0.35 + q * 0.5, a * (1 - q) * 0.85, pal); if (k % 3 === 0) f._px(ctx, p[0] + Math.sin(k + f.t * 9) * r, p[1] + k * 0.35, epal, 0, a * (1 - q)); }
    const an = Math.atan2(dy, dx || 0.001); for (let s2 = -1; s2 <= 1; s2 += 2) { const ax = x + Math.cos(an + s2 * 2.2) * 5 * sc, ay = y + 3 * sc + Math.sin(an + s2 * 2.2) * 3 * sc; f._line(ctx, x, y + 2 * sc, ax, ay, pal, 1, a * 0.8); for (let g = 0; g < 3; g++) f._px(ctx, ax + (g - 1) * 1.2, ay + 1.2 + (g & 1), epal, 0, a * 0.9); }
    smallSkull(f, ctx, x, y - 1 * sc, sc, a, jaw, pal, epal); }

  // =================================================================== 1 หมอกพิษมรณะ (ใหม่)
  V.register('fog2', {
    name: 'หมอกพิษมรณะ ✦ใหม่', dur: 3.9, tint: '120,235,120',
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 0.55) return 'LOW'; if (t < 0.95) return 'CAST'; if (t < 1.4) return 'CAST2'; return 'IDLE'; },
    offset(t, o) { if (t > 0.55 && t < 0.95) o.x = -Math.round(2 * Math.sin(Math.PI * clamp((t - 0.55) / 0.4))); },
    init() { const s = this.s, R = this.r; s.pz = []; for (let i = 0; i < 10; i++) s.pz.push({ x: (R() - .5) * 150, w: 6 + R() * 9, ph: R() * 6 }); s.sc = -9; s.tick = [1.15, 1.6, 2.05, 2.5]; },
    update(dt, d, t) {
      const R = this.r, s = this.s, [hx, hy] = this.hand(), TX = this.TX, a = fade(this);
      if (t > 0.1 && t < 0.58) { const k = (t - 0.1) / 0.48; this.rate('cg', 60 + 140 * k, d, () => { const an = R() * TAU, rr = 12 + R() * 16; this.parts.push({ x: hx + Math.cos(an) * rr, y: hy + Math.sin(an) * rr, vx: -Math.cos(an) * rr * 6, vy: -Math.sin(an) * rr * 6, g: 0, age: 0, life: 0.17, k: 's', r: 1, pal: R() < 0.5 ? 0 : 1 }); }); }
      if (this.once('c0', 0.12)) { this.ring(CX, FY - 2, 3, 34, 0.3, 0.6, 2, 0); }
      if (t > 0.58 && t < 1.05) { const q = (t - 0.58) / 0.47; this.rate('fx', 100, d, () => { const x = lerp(hx, TX - 22, R() * q); this.fog(x + (R() - .5) * 8, lerp(hy, FY - 8, R() * q) + (R() - .5) * 8, 8 + R() * 9, 4 + R() * 5, 0.9, R() < 0.3 ? 0 : 3, 70 + R() * 30); }); this.rate('fs', 50, d, () => this.parts.push({ x: hx + R() * (TX - hx) * q, y: lerp(hy, FY - 8, R() * q) + (R() - .5) * 10, vx: 50 + R() * 40, vy: (R() - .5) * 20, g: 0, age: 0, life: 0.3, k: 's', r: 1, pal: R() < 0.5 ? 0 : 1 })); }
      if (this.once('open', 1.0)) { this._flash(0.9, 0.06, 7); this.ring(TX, FY - 2, 3, 92, 0.3, 0.6, 3, 0); this.ring(TX, FY - 2, 3, 66, 0.3, 0.7, 2, 1); this.ring(TX, FY - 2, 3, 42, 0.3, 0.8, 2, 2); this.burst(TX, FY - 6, 46, 130, 2, 6, 12, 0.7, 9); for (let k = 0; k < 14; k++) this.fog(TX + (R() - .5) * 40, FY - 4 - R() * 8, 14 + R() * 12, 6 + R() * 6, 1.6, R() < 0.3 ? 0 : 3, (R() - .5) * 90); }
      if (t > 1.0 && t < 3.2) { this.rate('fa', 52, d, () => this.fog(TX + (R() - .5) * 170, FY - 3 - R() * 17, 16 + R() * 21, 5 + R() * 9, 1.3 + R() * 0.8, R() < 0.2 ? 1 : (R() < 0.3 ? 0 : 3), (R() - .5) * 14));
        this.rate('bb', 36, d, () => this.puff(TX + (R() - .5) * 160, FY - 3 - R() * 8, (R() - .5) * 8, -(12 + R() * 24), 1 + R() * 1.6, 0.9, -4, 'f', R() < 0.5 ? 0 : 1));
        this.rate('wk', 10, d, () => { const an = R() * TAU; this.parts.push({ x: TX + Math.cos(an) * 70, y: FY - 8 + Math.sin(an) * 12, vx: -Math.sin(an) * 20, vy: -(14 + R() * 14), g: 0, age: 0, life: 1.1, k: 'k', pal: R() < 0.5 ? 2 : 0, ph: R() * 6 }); }); }
      this._T().forEach((o, i) => { if (Math.abs(o.x - TX) > 90) return; s.tick.forEach((tt, k) => { if (this.once('tk' + i + '_' + k, tt + i * 0.03)) { this._poison(o.x, o.y, k === 3); this._hit(k, o.x, o.y, 0.25); this.parts.push({ x: o.x, y: o.y, vx: 0, vy: 0, g: 0, age: 0, life: 0.25, k: 'p', pal: 0, r: 7 }); this.drops(o.x, o.y - 6, 6, 0); } }); });
      s.tick.forEach((tt, k) => { if (this.once('sc' + k, tt)) { s.sc = t; this.ring(TX, FY - 56, 4, 62, 0.8, 0.5, 2, 0); this._flash(0.3, 0, 3); } });
      if (this.once('end', 3.3)) { this.burst(TX, FY - 24, 36, 70, 2, 5, 30, 0.9, 9); this.skulls(TX, FY - 40, 8, 40, 2); }
    },
    drawBack(ctx, sp, t) { const s = this.s, TX = this.TX, a = fade(this), g = clamp((t - 0.95) / 0.3) * clamp((3.6 - t) / 0.5) * a;
      this._dark(ctx, 0.34 * clamp((t - 0.1) / 0.4) * clamp((3.4 - t) / 0.5), '6,22,10');
      if (g > 0.02) { circ(this, ctx, TX, FY - 2, 90 * g, 24 * g, g * 0.95, t * 0.5, 0, 2, 18); circ(this, ctx, TX, FY - 2, 56 * g, 15 * g, g * 0.85, -t * 0.8, 1, 0, 12);
        for (const p of s.pz) { const w = p.w * g * (0.85 + 0.15 * Math.sin(t * 3 + p.ph)); ell(ctx, TX + p.x, FY - 1, w, w * 0.26, rgb(18, 70, 24, 0.7 * g)); ell(ctx, TX + p.x, FY - 1, w * 0.7, w * 0.18, fs(0, 3, 0.8 * g)); if (Math.sin(t * 6 + p.ph) > 0.8) this._px(ctx, TX + p.x + Math.sin(p.ph) * w * 0.4, FY - 2, 0, 0, g); } } },
    draw(ctx, sp, t) { const s = this.s, TX = this.TX, a = fade(this), al = clamp((t - 1.0) / 0.5) * clamp((3.5 - t) / 0.5) * a;
      if (al > 0.02) { const sc = Math.max(0, 1 - (t - s.sc) * 6), jaw = Math.round(2 + 9 * sc + Math.sin(t * 5) * 0.8), cy = FY - 62 + Math.sin(t * 1.6) * 2;
        bigSkull(this, ctx, TX, cy + (1 - eo(clamp((t - 1.0) / 0.6))) * 14, 2.4, al * 0.95, jaw, 3, 0, 0.5 + 0.5 * sc);
        for (let k = 0; k < 3; k++) { const x = TX + (k - 1) * 22, h = 14 + 6 * Math.sin(t * 7 + k); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, FY - 8, 14, 0.18 * al, 0); ctx.restore(); }
        if (sc > 0.15) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, TX, cy + 4, 34, 0.5 * sc * al, 0); ctx.restore(); } }
      for (let k = 0; k < 3; k++) { const R = rng(Math.floor(t * 16) * 7 + k * 31); if (R() < 0.55 && t > 1.2 && t < 3.3) { const x0 = TX + (R() - .5) * 120, y0 = FY - 40 - R() * 14; zap(this, ctx, x0, y0, x0 + (R() - .5) * 26, FY - 3, 0, 0.9 * al, Math.floor(t * 16) + k, 4); } } }
  });

  // =================================================================== 2 คำสาปทุกข์ทรมาน (ใหม่)
  // ปรับในเกม (ผู้ใช้สั่ง 2026-10-29 "ระยะเวลาการอยู่ของสกิลน้อยมาก"): ดวงตาสาปค้างนานขึ้น 3.0 → 7.2 วิ (เวลาโมดูล) ผ่าลงทุก 0.55 วิ 11 จังหวะ (เดิม 3) · server: SKILL_HIT_PLAN.shaman_v2_a3 ต้องตรงกับ CURSE_TICKS
  const CURSE_END = 7.2, CURSE_TICKS = Array.from({ length: 11 }, (_, k) => 1.45 + k * 0.55);
  V.register('curse2', {
    name: 'คำสาปทุกข์ทรมาน ✦ใหม่', dur: CURSE_END + 0.7, tint: '190,120,255',
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 0.75) return 'POINT'; if (t < 1.15) return 'POINT2'; return 'IDLE'; },
    offset(t, o) { if (t > 0.6 && t < 0.9) o.x = -Math.round(2 * Math.sin(Math.PI * clamp((t - 0.6) / 0.3))); },
    init() { const s = this.s, R = this.r; s.th = []; for (let i = 0; i < 11; i++) s.th.push({ a: i / 11 * TAU + R() * 0.4, r: 10 + R() * 22, t0: 1.05 + R() * 0.45, h: 34 + R() * 26, ph: R() * 6 }); s.zt = -9; },
    update(dt, d, t) {
      const R = this.r, s = this.s, [hx, hy] = this.hand(), TX = this.TX, TY = this.TY;
      if (t > 0.1 && t < 0.62) { const k = (t - 0.1) / 0.52; this.rate('cg', 50 + 150 * k, d, () => { const an = R() * TAU, rr = 12 + R() * 18; this.parts.push({ x: hx + Math.cos(an) * rr, y: hy + Math.sin(an) * rr, vx: -Math.cos(an) * rr * 5.5, vy: -Math.sin(an) * rr * 5.5, g: 0, age: 0, life: 0.18, k: 's', r: 1, pal: R() < 0.6 ? 1 : 2 }); }); }
      if (this.once('go', 0.62)) { s.o0 = [hx, hy]; this._flash(0.4, 0.02, 3); this.ring(hx, hy, 2, 26, 0.9, 0.3, 2, 1); this.burst(hx, hy, 14, 90, 1.5, 3.4, 4, 0.4, 1); }
      if (t > 0.62 && t < 1.0) { const q = (t - 0.62) / 0.38, o = s.o0, x = lerp(o[0], TX, q), y = lerp(o[1], TY - 20, q) - Math.sin(q * Math.PI) * 10; s.op = [x, y]; this.rate('tr', 150, d, () => this.parts.push({ x: x + (R() - .5) * 3, y: y + (R() - .5) * 3, vx: (R() - .5) * 20, vy: (R() - .5) * 20, g: 0, age: 0, life: 0.3, k: 's', r: 1, pal: R() < 0.5 ? 1 : 2 })); }
      if (this.once('hit', 1.0)) { s.op = null; this._flash(1, 0.07, 8); this.ring(TX, FY - 2, 3, 92, 0.3, 0.55, 3, 1); this.ring(TX, FY - 2, 3, 62, 0.3, 0.7, 2, 4); this.ring(TX, TY - 20, 3, 44, 1, 0.5, 2, 1); this.burst(TX, TY - 18, 40, 120, 2, 5, 14, 0.7, 1); this.sparks(TX, TY - 16, 22, 150, 20, 2); this.glyphs(TX, FY - 10, 12, 60, 1); }
      if (t > 1.05 && t < CURSE_END) { this.rate('dr', 22, d, () => this.parts.push({ x: TX + (R() - .5) * 20, y: TY - 46, vx: 0, vy: 0, g: 140, age: 0, life: 0.7, k: 'b', pal: R() < 0.5 ? 4 : 0 }));
        this.rate('sk', 5, d, () => this.skulls(TX + (R() - .5) * 40, FY - 8, 1, 14, R() < 0.5 ? 1 : 2)); this.rate('sp', 18, d, () => { const an = R() * TAU; this.puff(TX + Math.cos(an) * 34, FY - 3, 0, -(24 + R() * 30), 1.2 + R() * 1.4, 0.7, -6, 'f', R() < 0.6 ? 1 : 0); }); }
      this._T().forEach((o, i) => { if (Math.abs(o.x - TX) > 70) return; CURSE_TICKS.forEach((tt, k) => { if (this.once('tk' + i + '_' + k, tt + i * 0.03)) { this._hit(k, o.x, o.y, 0.35); this._poison(o.x, o.y, false); this.parts.push({ x: o.x, y: o.y, vx: 0, vy: 0, g: 0, age: 0, life: 0.25, k: 'p', pal: 1, r: 7 }); this.skulls(o.x, o.y - 8, 2, 30, 1); } }); });
      CURSE_TICKS.forEach((tt, k) => { if (this.once('ez' + k, tt)) { s.zt = t; this._flash(0.35, 0, 4); this.ring(TX, TY - 50, 3, 50, 0.8, 0.45, 2, 1); } });
      if (this.once('brk', CURSE_END)) { this._flash(0.9, 0.05, 6); this.burst(TX, TY - 50, 44, 130, 2, 5, 10, 0.8, 1); this.sparks(TX, TY - 50, 30, 150, 10, 4); this.ring(TX, TY - 50, 3, 70, 0.8, 0.5, 3, 4); }
    },
    drawBack(ctx, sp, t) { const TX = this.TX, s = this.s, a = fade(this), g = clamp((t - 0.98) / 0.3) * clamp((CURSE_END + 0.3 - t) / 0.4) * a;
      this._dark(ctx, 0.42 * clamp((t - 0.1) / 0.4) * clamp((3.2 - t) / 0.5), '18,6,36');
      if (g > 0.02) { circ(this, ctx, TX, FY - 2, 80 * g, 22 * g, g * 0.95, t * 0.4, 1, 2, 16);
        for (let k = 0; k < 8; k++) { const an = k / 8 * TAU + t * 0.5, c = Math.cos(an), sn = Math.sin(an) * 0.28; for (let u = 4; u < 40; u++) { const w = Math.sin(u / 40 * Math.PI) * 5 * g; this._px(ctx, TX + c * u * 1.6 + Math.cos(an + 1.57) * w * 0.4, FY - 2 + sn * u * 1.6, 1, u < 14 ? 3 : (u < 28 ? 2 : 4), g * 0.7 * (1 - u / 44)); } } } },
    draw(ctx, sp, t) { const s = this.s, TX = this.TX, TY = this.TY, a = fade(this), g = clamp((t - 1.0) / 0.35) * clamp((CURSE_END + 0.3 - t) / 0.4) * a;
      if (s.op) { const [x, y] = s.op; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y, 14, 0.7, 1); ctx.restore(); this._disc(ctx, x, y, 4.5, 0.4, 1, 1); eye(this, ctx, x, y, 4, 2.4, 1, 1, t, 1); }
      else if (t > 0.1 && t < 0.62) { const [hx, hy] = this.hand(), k = clamp((t - 0.1) / 0.52); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, hx, hy, 8 + 8 * k, 0.5 * k, 1); ctx.restore(); this._disc(ctx, hx, hy, 2 + 3 * k, 0.3, 1, 1); }
      if (g > 0.02) { // หนามเงามืดพันขึ้นหาดวงตา
        for (const h of s.th) { const gr = eo(clamp((t - h.t0) / 0.55)) * g; if (gr <= 0) continue; const L = h.h * gr; for (let u = 0; u < L; u++) { const q = u / h.h, x = TX + Math.cos(h.a + q * 5 + t * 0.6) * h.r * (1 - q * 0.6), y = FY - 2 - u * 1.0; this._px(ctx, x, y, 1, q < 0.4 ? 4 : 3, g * 0.95); this._px(ctx, x + 1, y, 4, 3, g * 0.6); if (u % 9 === 4) { this._px(ctx, x + 2, y - 1, 0, 1, g); this._px(ctx, x - 2, y - 1, 0, 1, g); } } }
        const zc = Math.max(0, 1 - (t - s.zt) * 5), ey = TY - 44 + Math.sin(t * 1.4) * 2, op = eo(clamp((t - 1.1) / 0.5));
        const SP = root.__EYE_SPR; if (SP && SP.complete && SP.naturalWidth) { const fi = op < 0.3 ? 0 : op < 0.75 ? 1 : (zc > 0.1 || Math.floor(t * 4) % 2 ? 3 : 2), sz = 1.15 + 0.2 * zc, W2 = SP.fw * sz, H2 = SP.fh * sz, k = Math.min(1, 0.25 + op); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, TX, ey, 30, 0.35 * g * k, 1); ctx.restore(); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = g * k; ctx.drawImage(SP, fi * SP.fw, 0, SP.fw, SP.fh, Math.round(TX - W2 / 2), Math.round(ey - H2 / 2), Math.round(W2), Math.round(H2)); ctx.restore(); } else eye(this, ctx, TX, ey, 17 + 3 * zc, 8.5 + 2 * zc, op, g, t, 1);
        for (let k = 0; k < 6; k++) { const an = k / 6 * TAU + t * 1.2, x = TX + Math.cos(an) * 24, y = ey + Math.sin(an) * 7; this._px(ctx, x, y, 2, 0, g); this._px(ctx, x + 1, y, 1, 1, g * 0.8); }
        if (zc > 0.1) { zap(this, ctx, TX, ey + 6, TX + (Math.sin(t * 40)) * 5, TY - 8, 4, zc * g, Math.floor(t * 30), 4); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, TX, TY - 10, 18, 0.45 * zc, 4); ctx.restore(); } } }
  });

  // =================================================================== 3 วิญญาณหิวกระหาย (ใหม่)
  const SPN = 6;
  function spSpec(f, i) { const T = f._T(), tg = T[i % T.length], an = i / SPN * TAU + 0.5; return { tg, an, t0: 0.55 + i * 0.1, L: 1.55 + i * 0.1, hx: CX + 16 + Math.cos(an) * 30, hy: FY - 44 + Math.sin(an) * 14 }; }
  function spPos(f, i, t) { const s = spSpec(f, i), c0 = [CX + 16, FY - 8], R = 0.00;
    if (t < s.t0) return c0;
    const rise = clamp((t - s.t0) / 0.5), hov = [s.hx + Math.sin(t * 3 + i) * 3, s.hy + Math.sin(t * 2.4 + i * 1.7) * 3];
    if (t < s.L - 0.4) return [lerp(c0[0], hov[0], eo(rise)), lerp(c0[1], hov[1], eo(rise))];
    if (t < s.L) { const q = clamp((t - (s.L - 0.4)) / 0.4), e = q * q * (3 - 2 * q); return [lerp(hov[0], s.tg.x, e) + Math.sin(q * 9 + i) * 3 * (1 - q), lerp(hov[1], s.tg.y - 4, e) - Math.sin(q * Math.PI) * (16 + i * 2)]; }
    if (t < s.L + 0.35) return [s.tg.x + Math.sin(t * 60 + i) * 1.5, s.tg.y - 4 + Math.cos(t * 55 + i) * 1.5];
    const q = clamp((t - s.L - 0.35) / 0.75), e = q * q * (3 - 2 * q), ex = CX + 4 + Math.cos(t * 3 + i * 1.05) * 20, ey = SY + 30 + Math.sin(t * 3 + i * 1.05) * 8; return [lerp(s.tg.x, ex, e), lerp(s.tg.y - 4, ey, e) - Math.sin(q * Math.PI) * 18]; }
  V.register('spirit2', {
    name: 'วิญญาณหิวกระหาย ✦ใหม่', dur: 4.3, tint: '170,255,235',
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 1.0) return 'RAISE'; if (t < 1.2) return 'THROW'; if (t < 1.7) return 'THROW2'; if (t < 3.4) return 'RAISE2'; return 'IDLE'; },
    offset(t, o) { if (t > 1.0 && t < 1.35) o.x = -Math.round(2 * Math.sin(Math.PI * clamp((t - 1.0) / 0.35))); },
    init() { this.s.bl = []; },
    update(dt, d, t) {
      const R = this.r, s = this.s, [hx, hy] = this.hand();
      if (t > 0.1 && t < 1.0) this.rate('cg', 40 + 80 * clamp((t - 0.1) / 0.8), d, () => { const an = R() * TAU, rr = 20 + R() * 16; this.parts.push({ x: CX + 16 + Math.cos(an) * rr * 1.3, y: FY - 18 + Math.sin(an) * rr * 0.6, vx: -Math.cos(an) * rr * 5, vy: -Math.sin(an) * rr * 2.4, g: 0, age: 0, life: 0.2, k: 's', r: 1, pal: R() < 0.5 ? 2 : 1 }); });
      if (this.once('circ', 0.35)) { this._flash(0.6, 0, 4); this.ring(CX + 16, FY - 2, 3, 70, 0.3, 0.55, 3, 2); this.ring(CX + 16, FY - 2, 3, 48, 0.3, 0.65, 2, 1); this.burst(CX + 16, FY - 6, 26, 70, 2, 4, 24, 0.6, 2); }
      for (let i = 0; i < SPN; i++) { const sp = spSpec(this, i);
        if (this.once('rs' + i, sp.t0)) { this.burst(CX + 16, FY - 6, 8, 40, 1.5, 3, 24, 0.45, 2); this.skulls(CX + 16, FY - 10, 1, 12, 2); }
        if (t > sp.L - 0.4 && t < sp.L) { const p = spPos(this, i, t); this.rate('st' + i, 70, d, () => this.puff(p[0] + (R() - .5) * 2, p[1] + (R() - .5) * 2, (R() - .5) * 8, (R() - .5) * 8, 1.3 + R() * 1.4, 0.4, 0, 'f', R() < 0.7 ? 2 : 0)); }
        if (this.once('bt' + i, sp.L)) { const o = sp.tg; this._poison(o.x, o.y, false); this._hit(i, o.x, o.y, 1 / SPN); this.sparks(o.x, o.y, 12, 120, 14, 4); this.parts.push({ x: o.x, y: o.y, vx: 0, vy: 0, g: 0, age: 0, life: 0.25, k: 'p', pal: 4, r: 6 }); this._flash(0.3, 0.025, 2); this.drops(o.x, o.y - 4, 8, 4); for (let k = 0; k < 7; k++) s.bl.push({ t0: t + k * 0.03, i, j: R() }); }
        if (t > sp.L && t < sp.L + 0.9) this.rate('bm' + i, 26, d, () => this.parts.push({ x: sp.tg.x + (R() - .5) * 8, y: sp.tg.y - 4 + (R() - .5) * 8, vx: (R() - .5) * 14, vy: -(8 + R() * 14), g: 0, age: 0, life: 0.4, k: 'b', pal: 4 })); }
      s.bl = s.bl.filter(o => t - o.t0 < 0.8);
      if (this.once('fin', 3.35)) { this._flash(0.9, 0.04, 5); this._heal(0.6); this.ring(CX, FY - 2, 3, 64, 0.3, 0.5, 3, 0); this.ring(CX, SY + 34, 3, 34, 1, 0.6, 2, 2); this.burst(CX, SY + 30, 40, 110, 2, 5, 50, 0.9, 9); this.pluses(CX, SY + 30, 12); this.glyphs(CX, SY + 30, 10, 60, 0); }
    },
    drawBack(ctx, sp, t) { this._dark(ctx, 0.36 * clamp((t - 0.1) / 0.4) * clamp((3.6 - t) / 0.4), '6,16,24'); const q = clamp((t - 0.3) / 0.25) * clamp((3.0 - t) / 0.5); if (q > 0) { const x = CX + 16; circ(this, ctx, x, FY - 2, 58, 15, 0.95 * q, t * 1.2, 2, 1, 14); circ(this, ctx, x, FY - 2, 38, 10, 0.9 * q, -t * 1.6, 1, 2, 10); circ(this, ctx, x, FY - 2, 20, 5, 0.9 * q, t * 2.2, 2, 0, 6); } },
    draw(ctx, sp, t) { const s = this.s, a = fade(this);
      for (let i = 0; i < SPN; i++) { const sp2 = spSpec(this, i); if (t < sp2.t0) continue; const tail = []; for (let k = 1; k <= 12; k++) tail.push(spPos(this, i, Math.max(sp2.t0, t - k * 0.028))); const p = spPos(this, i, t), q = Math.max(sp2.t0, t - 0.03), pp = spPos(this, i, q); const bite = t > sp2.L && t < sp2.L + 0.4, fin = clamp((4.0 - t) / 0.3);
        const jaw = bite ? 3 : (t > sp2.L - 0.4 && t < sp2.L ? 2 : Math.round(1 + Math.sin(t * 6 + i))); wraith(this, ctx, p[0], p[1], p[0] - pp[0], p[1] - pp[1], 1.25, clamp((t - sp2.t0) / 0.15) * fin * a, jaw, 2, 2, tail); }
      for (const o of s.bl) { const age = t - o.t0; if (age < 0) continue; const q = clamp(age / 0.75), e = q * q * (3 - 2 * q), sp2 = spSpec(this, o.i), cx = CX + 4, cy = SY + 36, x = lerp(sp2.tg.x, cx, e) + Math.sin(q * 9 + o.j * 6) * 3, y = lerp(sp2.tg.y, cy, e) - Math.sin(q * Math.PI) * (18 + o.j * 8); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y, 6, 0.55, 4); ctx.restore(); this._disc(ctx, x, y, 1.9, 0.3, 1, 4); this._px(ctx, x, y, 4, 0, 1); }
      if (t > 3.35 && t < 4.0) { const q = (t - 3.35) / 0.65; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, CX, SY + 34, 28, 0.45 * (1 - q), 2); ctx.restore(); } }
  });
  V.X = { fade, rgb, ell, bmp, zap, circ, bigSkull, smallSkull, wraith, HAND, LOCK, SHIELD };
})(typeof window !== 'undefined' ? window : globalThis);
