// ---- ส่วนที่ 2: พิธีสังเวย · เวทกลืนกิน · ตรึงวิญญาณ · พิธีกรรมต้องห้าม (ใช้ helper จาก v2_a: ประกาศซ้ำในสโคปนี้เพื่อให้ไฟล์แยกกันได้)
(function (root) {
  const V = root.HermitDarkArchVfx; if (!V || !V.register || !V.X) return;
  const { clamp, lerp, eo, ei, rng, CX, SY, FY, fs } = V.H, TAU = 6.2831853, { fade, rgb, ell, bmp, zap, circ, bigSkull, smallSkull, wraith, HAND, LOCK, SHIELD } = V.X;
  function flame(f, ctx, x, y, t, a, sc, pal) { sc = sc || 1; pal = pal == null ? 0 : pal; for (let k = 0; k < 5; k++) { const hh = (3 + k * 2) * sc, j = Math.sin(t * 14 + k * 1.3 + x) * 0.8 * sc; for (let yy = 0; yy < hh; yy++) { const q = yy / hh; f._px(ctx, x + j * q, y - yy - k * sc, k > 2 ? 1 : pal, Math.min(5, Math.round(q * 4)), a * (1 - q * 0.4)); } } }
  const SPRok = k => { if (k === 'pillar') return false; const S = root.__SPR && root.__SPR[k]; return !!(S && S.complete && S.naturalWidth); };
  function drawSpr(ctx, k, fi, x, y, al, sz, anchor) { const S = root.__SPR[k], W = S.fw * sz, H = S.fh * sz; ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = Math.max(0, Math.min(1, al)); ctx.drawImage(S, fi * S.fw, 0, S.fw, S.fh, Math.round(x - W / 2), Math.round(anchor === 'b' ? y - H : y - H / 2), Math.round(W), Math.round(H)); ctx.restore(); }
  function chainL(f, ctx, x0, y0, x1, y1, sag, a, pal) { const n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3)); for (let k = 0; k <= n; k++) { const u = k / n, x = lerp(x0, x1, u), y = lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag; f._px(ctx, x, y, pal, k % 2 ? 0 : 2, a); if (k % 2 === 0) f._px(ctx, x, y + 1, pal, 3, a * 0.8); } }

  // =================================================================== 4 พิธีสังเวยวิญญาณ (ใหม่ · ไม้ตาย)
  V.register('ritual2', {
    name: 'พิธีสังเวยวิญญาณ ✦ใหม่', dur: 5.0, tint: '150,255,150',
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 1.6) return 'RAISE'; if (t < 2.2) return 'RAISE2'; if (t < 2.6) return 'THRUST'; if (t < 3.2) return 'THRUST2'; return 'IDLE'; },
    offset(t, o) { if (t < 2.2) o.y = -Math.round(Math.abs(Math.sin(t * 3)) * 1.3); else if (t < 2.6) o.x = Math.round(2 * Math.min(1, (t - 2.2) / 0.08)); },
    init() { const s = this.s; s.Rm = Math.max(120, this.reach + 10); s.pl = []; for (let i = 0; i < 6; i++) s.pl.push({ a: i / 6 * TAU + 0.52, t0: 0.5 + i * 0.1 }); s.sk = -9; },
    update(dt, d, t) {
      const R = this.r, s = this.s, [hx, hy] = this.hand(), T = this._T().slice(0, 10), Rm = s.Rm;
      if (t > 0.1 && t < 1.2) { const k = clamp((t - 0.1) / 1.1); this.rate('cg', 50 + 160 * k, d, () => { const an = R() * TAU, rr = 40 + R() * 40; this.parts.push({ x: CX + Math.cos(an) * rr * 1.5, y: FY - 4 + Math.sin(an) * rr * 0.36, vx: -Math.cos(an) * rr * 4, vy: -(20 + R() * 30), g: 0, age: 0, life: 0.5, k: 's', r: 1, pal: R() < 0.5 ? 0 : 2 }); }); }
      if (this.once('c1', 0.15)) { this.ring(CX, FY - 2, 3, 112, 0.28, 0.9, 3, 0); this.ring(CX, FY - 2, 3, 78, 0.28, 0.9, 2, 1); }
      s.pl.forEach((p, i) => { if (this.once('pl' + i, p.t0)) { const x = CX + Math.cos(p.a) * 82, y = FY - 2 + Math.sin(p.a) * 82 * 0.27; this._flash(0.3, 0, 2); this.burst(x, y, 12, 60, 1.5, 3.4, 20, 0.5, 9); this.ring(x, y, 2, 20, 0.3, 0.4, 2, 0); } });
      if (t > 0.9 && t < 3.9) { this.rate('so', 34, d, () => { const an = R() * TAU, rr = 20 + R() * 78; this.parts.push({ x: CX + Math.cos(an) * rr * 1.2, y: FY - 3 + Math.sin(an) * rr * 0.27, vx: Math.cos(an + 1.57) * 22, vy: -(30 + R() * 40), g: -4, age: 0, life: 1.2 + R() * 0.8, k: 'g', pal: R() < 0.6 ? 2 : 0, ph: R() * 6 }); });
        this.rate('sk', 7, d, () => { const an = R() * TAU, rr = 20 + R() * 78; this.skulls(CX + Math.cos(an) * rr * 1.2, FY - 4 + Math.sin(an) * rr * 0.27, 1, 12, R() < 0.5 ? 2 : 0); }); }
      if (this.once('moon', 1.55)) { this._flash(0.6, 0, 5); this.ring(CX, 30, 4, 64, 1, 0.7, 3, 0); this.ring(CX, 30, 4, 90, 1, 0.8, 2, 2); }
      if (this.once('rel', 2.3)) { s.wv = t; this._flash(1.2, 0.1, 10); this.ring(CX, FY - 2, 4, Rm * 1.1, 0.27, 0.8, 4, 0); this.ring(CX, FY - 2, 4, Rm * 0.8, 0.27, 0.8, 3, 2); this.burst(CX, FY - 6, 80, 200, 2, 6, 40, 0.9, 9); this.debris && this.debris(CX, 12, 140); }
      T.forEach((o, i) => { const dist = Math.abs(o.x - CX); if (dist > Rm) return; const tt = 2.4 + 0.5 * dist / Rm; if (this.once('wh' + i, tt)) { s['er' + i] = t; this._hit(i, o.x, o.y, 0.2); this._poison(o.x, o.y, true); this._flash(0.4, 0.05, 5); this.skulls(o.x, o.y - 6, 4, 50, 2); this.ring(o.x, FY - 2, 3, 34, 0.3, 0.6, 3, 0); } if (s['er' + i] && t - s['er' + i] < 1.4) this.rate('ec' + i, 40, d, () => this.puff(o.x + (R() - .5) * 8, FY - 2 - R() * 4, (R() - .5) * 10, -(60 + R() * 80), 1.6 + R() * 2, 0.8, -10, 'f', R() < 0.6 ? 0 : 2)); });
      T.forEach((o, i) => { [3.0, 3.35].forEach((tt, k) => { if (this.once('xt' + i + '_' + k, tt + i * 0.02) && Math.abs(o.x - CX) <= Rm) { this._hit(i, o.x, o.y, 0.35); this.sparks(o.x, o.y - 8, 12, 110, 20, 0); this.parts.push({ x: o.x, y: o.y, vx: 0, vy: 0, g: 0, age: 0, life: 0.22, k: 'p', pal: 0, r: 7 }); } }); });
      if (this.once('shat', 3.85)) { s.sk = t; this._flash(1.1, 0.07, 9); this.burst(CX, 30, 70, 130, 2, 6, 10, 1.0, 9); this.sparks(CX, 30, 40, 170, 10, 2); this.ring(CX, 30, 4, 120, 1, 0.6, 3, 2); this._heal(0.5); for (let k = 0; k < 24; k++) this.parts.push({ x: CX + (R() - .5) * 120, y: 20 + R() * 20, vx: (R() - .5) * 10, vy: 20 + R() * 40, g: 30, age: 0, life: 1.1, k: 'g', pal: R() < 0.5 ? 2 : 0, ph: R() * 6 }); }
    },
    drawBack(ctx, sp, t) { const s = this.s, a = fade(this), g = clamp((t - 0.1) / 0.5) * clamp((4.4 - t) / 0.6) * a;
      this._dark(ctx, 0.78 * clamp((t - 0.1) / 0.6) * clamp((4.2 - t) / 0.6), '10,4,26');
      if (g > 0.02) { const wob = 1 + 0.02 * Math.sin(t * 3); circ(this, ctx, CX, FY - 2, 114 * wob, 31 * wob, 0.95 * g, t * 0.35, 0, 2, 26); circ(this, ctx, CX, FY - 2, 80, 22, 0.9 * g, -t * 0.55, 1, 0, 18); circ(this, ctx, CX, FY - 2, 46, 12.5, 0.9 * g, t * 0.9, 0, 2, 12); this._star(ctx, CX, FY - 2, 96, 0.27, t * 0.25, 0, 0.85 * g); }
      s.pl.forEach(p => { const q = eo(clamp((t - p.t0) / 0.5)) * clamp((4.2 - t) / 0.5) * a; if (q <= 0 || SPRok('pillar')) return; const x = CX + Math.cos(p.a) * 82, y = FY - 2 + Math.sin(p.a) * 82 * 0.27, h = 34 * q;
        ctx.fillStyle = rgb(26, 30, 40, 0.95 * q); ctx.fillRect(Math.round(x - 3), Math.round(y - h), 7, Math.round(h)); ctx.fillStyle = rgb(60, 72, 70, 0.95 * q); ctx.fillRect(Math.round(x - 3), Math.round(y - h), 2, Math.round(h)); ctx.fillStyle = rgb(26, 30, 40, 0.95 * q); ctx.fillRect(Math.round(x - 5), Math.round(y - 3), 11, 3);
        for (let k = 0; k < 4; k++) this._px(ctx, x, y - 6 - k * 7, 0, 0 + (k & 1), q * (0.6 + 0.4 * Math.sin(t * 5 + k))); }); },
    draw(ctx, sp, t) { const s = this.s, a = fade(this), q = clamp((t - 0.5) / 0.6) * clamp((4.0 - t) / 0.4) * a;
      s.pl.forEach(p => { const k = eo(clamp((t - p.t0) / 0.5)) * clamp((4.2 - t) / 0.5) * a; if (k <= 0) return; if (SPRok('pillar')) { const px = CX + Math.cos(p.a) * 82, py = FY - 2 + Math.sin(p.a) * 82 * 0.27; drawSpr(ctx, 'pillar', k < 0.4 ? 0 : k < 0.8 ? 1 : 2, px, py + 3, Math.min(1, k * 1.6), 1, 'b'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, px, py - 40 * k, 14, 0.3 * k, 0); ctx.restore(); return; } const x = CX + Math.cos(p.a) * 82, y = FY - 2 + Math.sin(p.a) * 82 * 0.27 - 34 * k; flame(this, ctx, x, y, t, k, 1.3, 0); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y - 4, 14, 0.4 * k, 0); ctx.restore(); });
      const mo = clamp((t - 1.5) / 0.6) * clamp((3.9 - t) / 0.4) * a; if (mo > 0.02) { const open = clamp((t - 1.9) / 1.0), jaw = Math.round(1 + 10 * open + Math.sin(t * 6) * 0.6), cy = 30 + Math.sin(t * 1.3) * 1.5 + (1 - eo(clamp((t - 1.5) / 0.7))) * 16;
        if (SPRok('skull')) { const rr = clamp((t - 1.9) / 0.5), fi = rr < 0.05 ? (t < 1.8 ? 0 : 1) : (Math.floor(t * 5) % 2 ? 3 : 2); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, CX, cy + 4, 40, 0.25 * mo * (0.4 + rr), 0); ctx.restore(); drawSpr(ctx, 'skull', fi, CX, cy + 5, mo, 1, 'c'); } else bigSkull(this, ctx, CX, cy, 4.2, mo * 0.9, jaw, 3, 0, 0.45 + 0.55 * clamp((t - 2.0) / 0.4)); circ(this, ctx, CX, cy, 46, 46, mo * 0.8, t * 0.5, 0, 2, 20);
        if (t > 2.3 && t < 3.6) { for (let k = 0; k < 3; k++) { const R = rng(Math.floor(t * 14) * 5 + k * 13), x1 = CX + (R() - .5) * 130; zap(this, ctx, CX + (k - 1) * 12, cy + 18, x1, FY - 6, 0, 0.9 * mo, Math.floor(t * 14) * 3 + k, 6); } } }
      if (s.wv) { const wq = clamp((t - s.wv) / 0.65), r = eo(wq) * s.Rm, al = (1 - wq) * 0.95; if (al > 0.02) for (let i = 0; i < 80; i++) { const an = i / 80 * TAU, c = Math.cos(an) * r, y = FY - 2 + Math.sin(an) * r * 0.27; if (Math.abs(c) > 200) continue; flame(this, ctx, CX + c, y, t + i, al, 1.1, 0); } }
      this._T().slice(0, 10).forEach((o, i) => { const e = s['er' + i]; if (!e) return; const k = clamp((t - e) / 0.25) * clamp((1.4 - (t - e)) / 0.6); if (k <= 0) return; const h = FY - 4; const g = ctx.createLinearGradient(0, 0, 0, FY); g.addColorStop(0, 'rgba(190,255,190,0)'); g.addColorStop(0.5, rgb(120, 255, 150, 0.35 * k)); g.addColorStop(1, rgb(240, 255, 235, 0.85 * k)); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(o.x - 7 * k, 0, 14 * k, FY); ctx.restore(); });
    }
  });

  // =================================================================== 5 เวทกลืนกิน (ใหม่)
  function maw(f, ctx, x, y, open, a, t) { // ปากยักษ์ใต้ดิน: ขากรรไกรบน-ล่าง + เขี้ยว
    const W2 = 40, gap = open * 22; ctx.save();
    ell(ctx, x, y + 4, W2 + 4, 12, rgb(10, 2, 18, 0.95 * a)); ell(ctx, x, y, W2 - 6, Math.max(1, gap * 0.7), rgb(70, 8, 40, 0.9 * a));
    ctx.restore();
    const up = y - gap - 3, dn = y + gap * 0.3 + 4;
    ell(ctx, x, up - 6, W2, 9, rgb(30, 10, 50, 0.98 * a)); ell(ctx, x, up - 8, W2 - 4, 6, fs(1, 3, a * 0.9)); ell(ctx, x, dn + 4, W2, 7, rgb(30, 10, 50, 0.98 * a));
    for (let k = 0; k < 9; k++) { const fx = x - W2 + 6 + k * ((W2 * 2 - 12) / 8), L = 6 + (k % 2) * 3 + Math.sin(k * 2) * 1.5; for (let u = 0; u < L; u++) { const w = Math.max(0, 2 - u * 0.3); f._px(ctx, fx, up + u, 2, 0 + (u > L * 0.6 ? 1 : 0), a); if (w > 1) f._px(ctx, fx + 1, up + u, 2, 2, a * 0.9); } for (let u = 0; u < L - 1; u++) { f._px(ctx, fx + 2, dn - u, 2, u > L * 0.6 ? 0 : 1, a * 0.95); } } }
  V.register('devour2', {
    name: 'เวทกลืนกิน ✦ใหม่', dur: 3.6, tint: '170,255,160',
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 2.3) return (Math.floor(t * 5) % 2 ? 'POINT2' : 'POINT'); return 'IDLE'; },
    offset(t, o) { },
    init() { this.s.rb = []; this.s.bt = [1.25, 1.75, 2.25, 2.7]; },
    update(dt, d, t) {
      const R = this.r, s = this.s, [hx, hy] = this.hand(), TX = this.TX, TY = this.TY;
      if (t > 0.1 && t < 0.6) this.rate('cg', 60, d, () => { const an = R() * TAU, rr = 10 + R() * 14; this.parts.push({ x: hx + Math.cos(an) * rr, y: hy + Math.sin(an) * rr, vx: -Math.cos(an) * rr * 6, vy: -Math.sin(an) * rr * 6, g: 0, age: 0, life: 0.16, k: 's', r: 1, pal: R() < 0.5 ? 0 : 1 }); });
      if (this.once('op', 0.6)) { this._flash(0.7, 0.04, 5); this.ring(TX, FY - 2, 3, 74, 0.3, 0.6, 3, 1); this.ring(TX, FY - 2, 3, 48, 0.3, 0.7, 2, 0); }
      if (t > 0.6 && t < 2.9) { this.rate('in', 110, d, () => { const an = R() * TAU, rr = 40 + R() * 40; const x = TX + Math.cos(an) * rr, y = FY - 4 + Math.sin(an) * rr * 0.3; this.parts.push({ x, y, vx: (TX - x) * 3.2 + Math.cos(an + 1.57) * 40, vy: (FY - 6 - y) * 3.2, g: 0, age: 0, life: 0.3, k: 's', r: 1, pal: R() < 0.5 ? 0 : 1 }); }); }
      s.bt.forEach((tt, k) => { if (this.once('b' + k, tt)) { s.cl = t; const sp = k === 3; this._flash(sp ? 0.9 : 0.5, 0.05, sp ? 8 : 4); this.ring(TX, TY - 10, 3, sp ? 70 : 44, 0.8, 0.45, 3, 4); this.burst(TX, TY - 8, sp ? 40 : 22, 120, 2, 5, 14, 0.6, 4); this.drops(TX, TY - 8, 14, 4); this._T().forEach((o, i) => { if (Math.abs(o.x - TX) < 36) { this._hit(k, o.x, o.y, 0.25); this._poison(o.x, o.y, false); } }); for (let n = 0; n < 6; n++) s.rb.push({ t0: t + n * 0.04, j: R() }); } });
      s.rb = s.rb.filter(o => t - o.t0 < 0.8);
      if (this.once('heal', 2.7)) { this._heal(0.6); this._flash(0.5, 0.03, 3); this.ring(CX, SY + 36, 3, 36, 1, 0.55, 2, 0); this.pluses(CX, SY + 30, 10); }
      if (this.once('col', 3.0)) { this.burst(TX, FY - 6, 30, 90, 2, 5, 20, 0.7, 9); this.ring(TX, FY - 2, 3, 80, 0.3, 0.5, 2, 1); }
    },
    drawBack(ctx, sp, t) { const TX = this.TX, a = fade(this); this._dark(ctx, 0.38 * clamp((t - 0.1) / 0.4) * clamp((3.0 - t) / 0.5), '8,16,10');
      const g = clamp((t - 0.55) / 0.35) * clamp((3.2 - t) / 0.4) * a; if (g > 0.02) { circ(this, ctx, TX, FY - 2, 78 * g, 21 * g, g * 0.95, -t * 0.9, 1, 0, 14);
        for (let arm = 0; arm < 4; arm++) for (let u = 0; u < 46; u++) { const q = u / 46, an = arm * 1.5708 + t * 3 - q * 6, rr = (1 - q) * 70 * g + 2; this._px(ctx, TX + Math.cos(an) * rr, FY - 3 + Math.sin(an) * rr * 0.27, q < 0.5 ? 0 : 1, 1 + Math.round((1 - q) * 3), g * (0.4 + 0.6 * q)); }
        ell(ctx, TX, FY - 2, 22 * g, 6 * g, rgb(4, 0, 10, 0.95 * g)); ell(ctx, TX, FY - 2, 14 * g, 3.5 * g, rgb(0, 0, 0, 1 * g)); } },
    draw(ctx, sp, t) { const s = this.s, TX = this.TX, TY = this.TY, a = fade(this);
      if (t > 0.1 && t < 0.62) { const [hx, hy] = this.hand(), k = clamp((t - 0.1) / 0.5); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, hx, hy, 8 + 10 * k, 0.5 * k, 0); ctx.restore(); this._disc(ctx, hx, hy, 2 + 3 * k, 0.3, 1, 0); }
      const mo = clamp((t - 0.85) / 0.4) * clamp((3.1 - t) / 0.4) * a; if (mo > 0.02) { let open = 0.9; s.bt.forEach(tt => { const dtt = t - tt; if (dtt > -0.14 && dtt < 0.14) open = Math.min(open, Math.abs(dtt) / 0.14 * 0.9); }); if (SPRok('maw')) { const fi = open < 0.12 ? 0 : open < 0.5 ? 1 : (Math.floor(t * 6) % 2 ? 3 : 2); drawSpr(ctx, 'maw', fi, TX, FY + 5 + (1 - eo(clamp((t - 0.85) / 0.4))) * 26, Math.min(1, mo * 1.5), 1, 'b'); } else maw(this, ctx, TX, FY - 14 + (1 - eo(clamp((t - 0.85) / 0.4))) * 20, open, mo, t); }
      for (const o of s.rb) { const age = t - o.t0; if (age < 0) continue; const q = clamp(age / 0.75), e = q * q * (3 - 2 * q), cx = CX + 4, cy = SY + 36, x = lerp(TX, cx, e) + Math.sin(q * 9 + o.j * 6) * 3, y = lerp(TY - 6, cy, e) - Math.sin(q * Math.PI) * (16 + o.j * 10), pal = o.j < 0.5 ? 4 : 0; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y, 6, 0.55, pal); ctx.restore(); this._disc(ctx, x, y, 1.9, 0.3, 1, pal); this._px(ctx, x, y, pal, 0, 1); }
      if (t > 2.7 && t < 3.4) { const q = (t - 2.7) / 0.7; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, CX, SY + 34, 28, 0.45 * (1 - q), 0); ctx.restore(); } }
  });

  // =================================================================== 6 ตรึงวิญญาณ (ใหม่)
  V.register('bind2', {
    name: 'ตรึงวิญญาณ ✦ใหม่', dur: 3.8, tint: '190,200,255',
    pose(t) { if (t < 0.12) return 'LOW'; if (t < 0.6) return 'CAST'; if (t < 1.8) return 'RAISE2'; if (t < 2.3) return 'THROW'; return 'IDLE'; },
    offset(t, o) { if (t < 2.3) o.y = Math.round(Math.sin(t * 3) * 0.8); },
    init() { const s = this.s, R = this.r; s.hd = []; for (let i = 0; i < 9; i++) s.hd.push({ a: R() * TAU, r: 14 + R() * 38, t0: 0.9 + R() * 0.7 }); s.cl = -9; },
    update(dt, d, t) {
      const R = this.r, s = this.s, x = this.TX, y = FY - 2;
      if (this.once('c0', 0.15)) { this._flash(0.4, 0, 3); this.ring(x, y, 3, 78, 0.28, 0.6, 3, 1); this.ring(x, y, 3, 52, 0.28, 0.7, 2, 2); }
      for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + 0.2, px = x + Math.cos(an) * 56, py = y + Math.sin(an) * 56 * 0.3; if (this.once('pl' + i, 0.4 + i * 0.08)) { this.burst(px, py, 8, 50, 1.4, 3, 18, 0.45, 2); this.ring(px, py, 2, 16, 0.3, 0.35, 2, 2); } }
      if (t > 0.5 && t < 2.6) this.rate('sh', 50, d, () => { const an = R() * TAU; this.puff(x + Math.cos(an) * 56, y + Math.sin(an) * 17 - R() * 40, 0, -(10 + R() * 14), 1 + R() * 1.4, 0.6, 0, 'f', R() < 0.7 ? 2 : 1); });
      if (this.once('close', 1.85)) { s.cl = t; this._flash(1.1, 0.1, 9); this.ring(x, y, 4, 96, 0.3, 0.5, 3, 2); this.ring(x, y, 4, 64, 0.3, 0.6, 2, 1); this.ring(x, FY - 54, 3, 34, 1, 0.5, 2, 2); this.burst(x, FY - 30, 56, 120, 2, 5, 40, 0.9, 9); this.sparks(x, FY - 30, 28, 160, 30, 2); this.skulls(x, FY - 24, 8, 50, 2); this._crack(x, 1, 50, 2, t, 51); this._crack(x, -1, 50, 1, t, 52); this._T().forEach((o, i) => { if (Math.abs(o.x - x) < 64) { this._hit(i, o.x, o.y, 0.3); this._poison(o.x, o.y, true); } }); }
      if (this.once('shat', 3.2)) { this._flash(0.8, 0.05, 6); this.burst(x, FY - 30, 50, 130, 2, 5, 20, 0.9, 2); this.sparks(x, FY - 40, 30, 150, 10, 2); this.ring(x, FY - 40, 3, 60, 1, 0.5, 2, 2); }
    },
    drawBack(ctx, sp, t) { const x = this.TX, a = fade(this), g = clamp((t - 0.1) / 0.3) * clamp((3.4 - t) / 0.4) * a; this._dark(ctx, 0.3 * clamp((t - 0.1) / 0.4) * clamp((3.3 - t) / 0.5), '10,14,30');
      if (g > 0.02) { circ(this, ctx, x, FY - 2, 66 * g, 18 * g, 0.95 * g, t * 0.5, 2, 1, 14); circ(this, ctx, x, FY - 2, 38 * g, 10 * g, 0.9 * g, -t * 0.9, 1, 2, 8); this._star(ctx, x, FY - 2, 52, 0.28, t * 0.3, 2, 0.8 * g); } },
    draw(ctx, sp, t) { const s = this.s, x = this.TX, a = fade(this), cq = clamp((t - 1.2) / 0.65), cl = s.cl > 0 ? clamp(1 - (t - 3.2) / 0.25) : 1, K = [];
      for (const h of s.hd) { const q = eo(clamp((t - h.t0) / 0.4)) * clamp((3.2 - t) / 0.3) * a; if (q <= 0) continue; const hx = x + Math.cos(h.a) * h.r, hy = FY - 2 + Math.sin(h.a) * h.r * 0.3; bmp(ctx, HAND, hx, hy - 4 * q, 1.1, (c) => c === 'w' ? fs(2, 1, 0.9 * q) : fs(2, 3, 0.9 * q)); }
      for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + 0.2, rr = 56 * (1 - 0.8 * eo(cq)), bx = x + Math.cos(an) * 56, by = FY - 2 + Math.sin(an) * 56 * 0.3, h0 = 34 * eo(clamp((t - (0.4 + i * 0.08)) / 0.5)) * clamp((3.2 - t) / 0.3) * a; if (h0 <= 0) continue; const tx = x + Math.cos(an) * rr, ty = by - h0 - 18 * eo(cq) * 0.0 - (cq > 0 ? 8 * eo(cq) : 0), lean = (x - bx) * 0.8 * eo(cq); const topx = bx + lean, topy = by - h0 - 6 * eo(cq); K.push([topx, topy]);
        for (let u = 0; u < h0; u++) { const px = lerp(bx, topx, u / h0); this._px(ctx, px, by - u, 2, u < h0 * 0.4 ? 3 : 2, 0.9 * a); this._px(ctx, px + 1, by - u, 1, 4, 0.7 * a); } ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, topx, topy, 9, 0.35 * a, 2); ctx.restore(); smallSkull(this, ctx, topx, topy - 3, 1.2, 0.95 * a * clamp((t - 0.7 - i * 0.06) / 0.2), Math.round(1 + Math.sin(t * 8 + i)), 2, 2); }
      for (let i = 0; i < K.length; i++) { const A = K[i], B = K[(i + 1) % K.length]; chainL(this, ctx, A[0], A[1] + 2, B[0], B[1] + 2, 3 + 3 * (1 - cq), 0.9 * a * cl, 2); if (cq > 0.1) { chainL(this, ctx, A[0], A[1] + 2, x, FY - 40, 6 * (1 - cq), 0.85 * a * cl, 1); } }
      if (cq > 0.3 && s.cl > 0) { const k = clamp((t - s.cl) / 0.3) * cl; bmp(ctx, LOCK, x, FY - 52, 3, (c) => c === 'g' ? fs(2, 0, k) : c === 'G' ? fs(2, 2, k) : c === 'y' ? fs(1, 1, k) : c === 'K' ? rgb(10, 0, 20, k) : null); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, FY - 52, 26, 0.4 * k, 2); ctx.restore(); circ(this, ctx, x, FY - 52, 24 * k, 24 * k, 0.85 * k, t * 1.2, 2, 1, 12);
        const ik = clamp((t - s.cl - 0.15) / 0.3) * cl; bmp(ctx, SHIELD, x + 22, FY - 20, 1.6, (c) => c === 's' ? fs(2, 3, ik) : c === 'B' ? fs(2, 4, ik) : c === 'c' ? fs(4, 1, ik) : null); } }
  });

  // =================================================================== 7 พิธีกรรมต้องห้าม (บัฟ · ใหม่)
  V.register('forbid2', {
    name: 'พิธีกรรมต้องห้าม (บัฟ) ✦ใหม่', dur: 3.0, tint: '200,130,255', loop: true,
    pose(t) { if (t < 0.35) return 'RAISE2'; return 'IDLE'; },
    offset(t, o) { o.y = Math.round(Math.sin(t * 3) * 0.8); },
    init() { this.s.q = 0; },
    update(dt, d, t) { const R = this.r, s = this.s, q = clamp(t / 0.5) * fade(this); s.q = q;
      this.aura(d, 170 * q, this.offset.x, this.offset.y, 48, 8);
      this.rate('rs', 56 * q, d, () => { const an = R() * TAU, rr = 14 + R() * 18; this.puff(CX + Math.cos(an) * rr, FY - 2 + Math.sin(an) * rr * 0.3, 0, -(30 + R() * 46), 1.2 + R() * 1.4, 0.8 + R() * 0.5, -6, 'f', R() < 0.5 ? 0 : 1); });
      this.rate('sg', 9 * q, d, () => { const an = R() * TAU, rr = 10 + R() * 24; this.parts.push({ x: CX + Math.cos(an) * rr, y: FY - 3, vx: (R() - .5) * 6, vy: -(40 + R() * 40), g: -4, age: 0, life: 1.2, k: 'g', pal: R() < 0.5 ? 1 : 2, ph: R() * 6 }); });
      const cyc = Math.floor(t / 1.0); if (cyc >= 0 && this.once('pl' + cyc, cyc + 0.01) && q > 0.4) { this.ring(CX, FY - 2, 4, 64, 0.28, 0.75, 3, 4); this.ring(CX, FY - 2, 2, 44, 0.28, 0.6, 2, 1); this.ring(CX, SY + 30, 3, 32, 1, 0.5, 2, 4); this._flash(0.25, 0, 2); this.drops(CX, SY + 36, 14, 4); this.burst(CX, SY + 30, 12, 50, 1.5, 3.5, 20, 0.6, 4); } },
    drawBack(ctx, sp, t) { const q = this.s.q; this._dark(ctx, 0.3 * q, '16,6,30');
      if (q > 0.02) { const r = 40 + Math.sin(t * 2) * 1.5; circ(this, ctx, CX, FY - 2, r * q, r * 0.28 * q, q * 0.95, t * 0.6, 1, 4, 16); circ(this, ctx, CX, FY - 2, 24 * q, 7 * q, q * 0.9, -t * 1.1, 4, 1, 8); this._star(ctx, CX, FY - 2, 32 * q, 0.28, -t * 0.4, 1, 0.8 * q);
        const pu = (t % 1.0); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, CX, FY - 2, 38, 0.22 * q * (1 - pu), 1); ctx.restore(); } },
    draw(ctx, sp, t) { const q = this.s.q; if (q <= 0.02) return;
      for (let k = 0; k < 5; k++) { const an = t * 1.6 + k / 5 * TAU, x = CX + Math.cos(an) * 24, y = FY - 28 + Math.sin(an) * 6 - Math.sin(t * 2 + k) * 3, front = Math.sin(an) > -0.2; for (let n = 1; n <= 5; n++) { const a2 = an - n * 0.16; this._px(ctx, CX + Math.cos(a2) * 24, FY - 28 + Math.sin(a2) * 6 - Math.sin(t * 2 + k) * 3, 1, 2, q * 0.5 * (1 - n / 6)); } if (front || true) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y, 7, 0.3 * q, 0); ctx.restore(); smallSkull(this, ctx, x, y, 1, q * 0.95, 1, 2, 0); } }
      for (let k = 0; k < 3; k++) { const an = -t * 1.1 + k / 3 * TAU, x = CX + Math.cos(an) * 32, y = FY - 40 + Math.sin(an) * 8; const tail = []; for (let n = 1; n <= 8; n++) { const a2 = an + n * 0.15; tail.push([CX + Math.cos(a2) * 32, FY - 40 + Math.sin(a2) * 8]); } wraith(this, ctx, x, y, -Math.sin(an), Math.cos(an), 0.9, q * 0.8, 1, 1, 2, tail); }
      for (let k = -1; k <= 1; k++) flame(this, ctx, CX + k * 11, FY - 1, t + k, q * 0.8, 1, k ? 1 : 0); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
