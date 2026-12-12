// @ts-nocheck — สกิลหมอผีขั้น 3 จาก shaman_v3_pack (ผู้ใช้ส่ง 2026-10-29 · ต้นฉบับ art/vfx/shaman/v3/) · ลงทะเบียนเข้า ShamanVfx (shared/shamanVfx.js) ผ่าน ShamanVfx.register
// ใช้ร่วม client (วาด) และ server (shared/shamanFx.ts รันหาเวลาโดน) · แก้จากต้นฉบับแค่หัว/ท้ายไฟล์ (IIFE ใช้ window → โมดูล ESM) ไม่แตะตรรกะภาพ
// สไปรต์ปากผี/กะโหลก/ขบวนผี: root.__SPR (client โหลด shamanV3Sprites ใน classSprites/vfx/shamanSkill.ts) · server ไม่มี = วาดแบบโค้ด (ไม่วาดอยู่แล้ว)
import { ShamanVfx } from "./shamanVfx.js";
const __v3root = Object.assign(Object.create(typeof window !== "undefined" ? window : globalThis), { ShamanVfx });
// ShamanVfx V3 — เอฟเฟกต์สกิลขั้น 3 หมอผี (Lv100) · ลงทะเบียนเข้า ShamanVfx.register()
//   'mahakan'    a1 ไฟผีโพงมหากาฬ     : ลูกไฟผีโพงยักษ์ใส่เป้าเดี่ยว ระเบิดเสาไฟ + หัวกะโหลกไฟ + มึน
//   'soul_chain' a2 โซ่ตรวนวิญญาณ      : ตวัดโซ่ลงพื้น วงอาคมม่วง โซ่ผีพันตัวเป้าสูงสุด 6 ตัว + มือผีฉุด + ตรึง
//   'seven_nail' a3 ตอกตะปูเจ็ดตัว     : ฟ้ามืด ตะปู 7 ดอกลอยเป็นวง ตอกทีละดอก ดอกที่ 7 ยักษ์ + เกราะแตก
//   'kuman_buff' b1 พลังกุมารทอง (บัฟ) : เสาแสงทองลงกุมารทอง รัศมีกนกหมุน ลูกศร ATK/MATK ลอยขึ้น (ค้าง)
//   'blood_yaksha' s1 (ชื่อชั่วคราว) ผียักษ์ดูดเลือด : พิธีเลือด ผียักษ์ผุดจากพื้น พุ่งกัดเป้า ดูดเลือดไหลกลับมาที่เรา (ค้าง)
//   p1 เลี้ยงกุมาร = พาสซีฟ ไม่มีเอฟเฟกต์ภาพ
(function (root) {
  'use strict';
  const V = root.ShamanVfx; if (!V || !V.register) return;
  const U = V.H, clamp = U.clamp, lerp = U.lerp, eo = U.eo, eio = U.eio, eob = U.eob, fs = U.fs, rng = U.rng, CX = U.CX, FY = U.FY, SKULL = U.SKULL, GLY = U.GLY;
  const TAU = 6.2831853;
  const fade = f => f.stopAt !== null ? clamp(1 - (f.t - f.stopAt) / 0.4) : 1;
  const rgb = (r, g, b, a) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
  function bmp(ctx, B, x, y, sc, colfn) { const w = B[0].length, h = B.length; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const ch = B[j][i]; if (ch === '.') continue; const c = colfn(ch, i, j); if (!c) continue; ctx.fillStyle = c; ctx.fillRect(Math.round(x - w * sc / 2 + i * sc), Math.round(y - h * sc / 2 + j * sc), Math.ceil(sc), Math.ceil(sc)); } }
  function ell(ctx, cx, cy, rx, ry, col) { ry = Math.max(1, ry); ctx.fillStyle = col; for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) { const w = rx * Math.sqrt(Math.max(0, 1 - (dy / ry) * (dy / ry))); if (w < 0.5) continue; ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), Math.max(1, Math.round(w * 2)), 1); } }
  function bolt(f, ctx, x0, y0, x1, y1, pi, a, seed, amp) { amp = amp || 4; const n = Math.max(3, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5)); let px = x0, py = y0; const R = rng(seed); for (let k = 1; k <= n; k++) { const q = k / n, nx = lerp(x0, x1, q) + (k < n ? (R() - .5) * amp * 2 : 0), ny = lerp(y0, y1, q) + (k < n ? (R() - .5) * amp * 2 : 0); f._line(ctx, px, py, nx, ny, pi, k % 2 ? 0 : 1, a); px = nx; py = ny; } }
  // วงอาคมพิกเซล (วงนอก+วงใน+ดาว+อักขระ)
  function circ(f, ctx, cx, cy, rx, ry, a, spin, pi, pi2, ticks) { ticks = ticks || 12; const sq = ry / rx;
    for (let i = 0; i < ticks * 5; i++) { if (i % 5 === 4) continue; const an = i / (ticks * 5) * TAU + spin; f._px(ctx, cx + Math.cos(an) * rx, cy + Math.sin(an) * ry, pi, i % 10 < 5 ? 1 : 2, a); }
    for (let i = 0; i < ticks * 3; i++) { const an = i / (ticks * 3) * TAU - spin * 0.6; f._px(ctx, cx + Math.cos(an) * (rx - 4), cy + Math.sin(an) * (rx - 4) * sq, pi, 3, a * 0.7); }
    for (let k = 0; k < 2; k++) { const off = k * 1.0472; for (let i = 0; i < 3; i++) { const a0 = -spin * 1.3 + off + i * 2.0944, a1 = a0 + 2.0944, rr = rx * 0.78; f._line(ctx, cx + Math.cos(a0) * rr, cy + Math.sin(a0) * rr * sq, cx + Math.cos(a1) * rr, cy + Math.sin(a1) * rr * sq, pi, k ? 3 : 2, a * 0.85); } }
    if (rx > 14) { const n = Math.max(6, Math.round(ticks * 0.8)); for (let i = 0; i < n; i++) { const an = i / n * TAU + spin * 0.5, gx = Math.round(cx + Math.cos(an) * (rx - 7)), gy = Math.round(cy + Math.sin(an) * (rx - 7) * sq), G = GLY[i % GLY.length]; for (let j = 0; j < 5; j++) for (let k = 0; k < 5; k++) if (G[j][k] === '1') f._px(ctx, gx + k - 2, gy + j - 2, pi2 == null ? pi : pi2, 1, a * 0.9); } }
    for (let i = 0; i < ticks; i++) { const an = i / ticks * TAU + spin, c = Math.cos(an), sn = Math.sin(an) * sq; f._line(ctx, cx + c * (rx - 2), cy + sn * (rx - 2), cx + c * (rx + 3), cy + sn * (rx + 3), pi2 == null ? pi : pi2, 0, a * 0.9); } }
  // ลูกไฟผีโพง: แกนขาว-เหลือง ปลายเปลวแดง + กะโหลกในไฟ + วิญญาณฟ้าโคจร
  function orb(f, ctx, x, y, r, t, al, vx, vy) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; f._glow(ctx, x, y, r * 3.4, 0.5 * al, 2); f._glow(ctx, x, y, r * 1.9, 0.6 * al, 2); ctx.restore();
    const base = Math.atan2(-(vy || -1), -(vx || 0)), n = 11;
    for (let k = 0; k < n; k++) { const ang = base + (k - (n - 1) / 2) * 0.28 + Math.sin(t * 38 + k * 2.1) * 0.14, L = r * (1.3 + ((k * 7) % 5) * 0.28) + Math.sin(t * 44 + k) * 2; for (let u = r * 0.5; u < L + r * 0.6; u += 1) { const w = (u - r * 0.5) / (L + r * 0.1); f._px(ctx, x + Math.cos(ang) * u, y + Math.sin(ang) * u * 0.95 + Math.sin(u * 0.6 + t * 30 + k) * 0.8, 2, Math.min(5, Math.floor(w * 5.5)), (1 - w) * al); } }
    f._disc(ctx, x, y, r, 0.85, al, 2); f._disc(ctx, x, y, r * 0.74, 0.5, al, 2); f._disc(ctx, x, y, r * 0.46, 0.12, al, 0);
    if (r > 6.5) bmp(ctx, SKULL, x, y + 1, r / 6.5, ch => ch === 'K' ? rgb(70, 10, 6, 0.95 * al) : rgb(255, 238, 190, 0.8 * al));
    for (let k = 0; k < 3; k++) { const a = t * 9 + k * 2.094, wx = x + Math.cos(a) * (r + 7), wy = y + Math.sin(a) * (r * 0.5 + 3); ctx.save(); ctx.globalCompositeOperation = 'lighter'; f._glow(ctx, wx, wy, 6, 0.55 * al, 1); ctx.restore(); f._disc(ctx, wx, wy, 1.7, 0.2, al, 1); } }
  const TINY = ['wwwww', 'wKwKw', 'wwwww', '.wKw.'];
  const HAND = ['..w.w.w..', '.ww.ww.w.', '.wwwwwww.', '.wwwwwww.', '..wwwww..', '...www...', '...www...', '...bbb...', '...bbb...'];
  const LOCK = ['..ggg..', '.g...g.', '.g...g.', 'GGGGGGG', 'gyyyyyg', 'gyyKyyg', 'gyyKyyg', 'gyyyyyg', 'GGGGGGG'];
  const ARROW = ['..a..', '.aaa.', 'aaaaa', '..a..', '..a..', '..a..'];
  const SHIELD = ['sssssssss', 'sBBBsBBBs', 'sBBBBBBBs', 'sBBBcBBBs', 'sBBcBBBBs', '.sBBcBBs.', '..sBcBs..', '...sBs...', '....s....'];

  // =================================================================== a1 ไฟผีโพงมหากาฬ
  V.register('mahakan', {
    name: 'ผีโพงสูบเลือด (V3 a1)', dur: 3.3, tint: '255,170,90', ownDim: true,
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 0.38) return 'RAISE'; if (t < 0.66) return 'RAISE2'; if (t < 0.98) return 'THRUST'; if (t < 1.5) return 'THRUST2'; return 'IDLE'; },
    offset(t, o) { if (t > 0.62 && t < 0.85) o.x = Math.round(2 * Math.sin(Math.PI * clamp((t - 0.62) / 0.23))); },
    init() { const s = this.s, R = this.r; s.cr = 0; s.fire = false; s.fh = []; s.fp = [0, 0]; s.fv = [1, 0]; s.ex = null; s.crk = []; for (let i = 0; i < 14; i++) s.crk.push({ a: i / 14 * TAU + R() * 0.3, l: 12 + R() * 30, w: R() }); },
    update(dt, d, t) {
      const R = this.r, s = this.s, [hx, hy] = this.hand();
      const dimIn = clamp((t - 0.05) / 0.5), dimOut = t > 2.7 ? clamp((t - 2.7) / 0.5) : 0; this.screenFx.dim = 0.38 * dimIn * (1 - dimOut); this.screenFx.skyDim = 0.5 * dimIn * (1 - dimOut);
      if (t > 0.1 && t < 0.66) { const k = clamp((t - 0.1) / 0.56); s.cr = 2 + 9 * eo(k);
        this.rate('cg', 60 + 220 * k, d, () => { const a = R() * TAU, rr = 16 + R() * 26; this.parts.push({ x: hx + Math.cos(a) * rr, y: hy + Math.sin(a) * rr * 0.8, vx: -Math.cos(a) * rr * 4.2, vy: -Math.sin(a) * rr * 3.4, g: -8, age: 0, life: 0.24, k: 'f', r: 1.2 + R() * 2, pal: R() < 0.65 ? 2 : (R() < 0.5 ? 3 : 1) }); });
        this.rate('ce', 30 * k, d, () => this.puff(hx + (R() - .5) * 8, hy - 2, (R() - .5) * 14, -(20 + R() * 30), 1.4 + R() * 1.8, 0.5, -30, 'f', R() < 0.6 ? 2 : 0));
        this.rate('cf', 24 * k, d, () => this.puff(CX + (R() - .5) * 28, FY - 2, (R() - .5) * 6, -(26 + R() * 40), 1.6 + R() * 2, 0.7, -18, 'f', R() < 0.6 ? 2 : 3));
        if (this.once('c1', 0.12)) { this.ring(CX, FY - 1, 3, 38, 0.3, 0.6, 2, 2); this.flare(hx, hy, 16, 0.2, 2); } if (this.once('c2', 0.38)) this.ring(CX, FY - 1, 3, 44, 0.3, 0.5, 2, 3); }
      if (this.once('go', 0.66)) { s.o0 = [hx, hy]; s.fire = true; s.fp = [hx, hy]; s.cr = 0; this._flash(0.6, 0.03, 4); this.ring(hx, hy, 2, 34, 0.8, 0.3, 3, 2); this.burst(hx, hy, 34, 150, 2, 5, 6, 0.5, 2); this.sparks(hx, hy, 18, 160, 20, 2); this.flare(hx, hy, 34, 0.26, 2); }
      if (s.fire && t > 0.66 && t < 1.2) { const q = clamp((t - 0.66) / 0.54), qq = Math.pow(q, 1.15), o = s.o0, tx = this.TX, ty = this.TY, mx = (o[0] + tx) / 2, my = Math.min(o[1], ty) - 22, u = 1 - qq, px = u * u * o[0] + 2 * u * qq * mx + qq * qq * tx, py = u * u * o[1] + 2 * u * qq * my + qq * qq * ty, [lx, ly] = s.fp;
        this.trail(lx, ly, px, py, (x, y) => { if (R() < 0.9) this.puff(x + (R() - .5) * 4, y + (R() - .5) * 4, (R() - .5) * 20, (R() - .5) * 20 + 6, 2 + R() * 3.4, 0.5, -16, 'f', R() < 0.65 ? 2 : 3); if (R() < 0.3) this.parts.push({ x, y, vx: (R() - .5) * 60, vy: (R() - .5) * 60, g: 100, age: 0, life: 0.3 + R() * 0.4, k: 's', r: 1, pal: R() < 0.5 ? 2 : 0 }); if (R() < 0.12) this.parts.push({ x, y, vx: (R() - .5) * 14, vy: -6, g: -4, age: 0, life: 0.9, k: 'm', r: 3 + R() * 3, pal: 5 }); });
        s.fh.push([px, py]); if (s.fh.length > 22) s.fh.shift(); s.fv = [px - lx, py - ly]; s.fp = [px, py];
        this.rate('ash', 110, d, () => this.parts.push({ x: px + (R() - .5) * 14, y: py + (R() - .5) * 18, vx: -(18 + R() * 34), vy: (R() - .35) * 16, g: 14, age: 0, life: 0.8 + R() * 1.0, k: 'a', r: R() < 0.4 ? 2 : 1, sh: 2 + ((R() * 3) | 0), ph: R() * 6, em: R() < 0.45 }));
        this.rate('sk', 7, d, () => this.parts.push({ x: px, y: py, vx: -30 + (R() - .5) * 20, vy: (R() - .5) * 30, g: -8, age: 0, life: 0.7, k: 'k', pal: 2 })); }
      if (this.once('hit', 1.2)) { s.fire = false; s.fh = []; const x = this.TX, y = this.TY; s.ex = { x, y, t0: t }; this._hit(0, x, y, 1);
        this._flash(1, 0.1, 12); this._bigImpact(x, y, 2); this.flare(x, y, 90, 0.5, 2); this.flare(x, y, 56, 0.6, 0); this.flare(x, y - 4, 40, 0.3, 2, false);
        this.ring(x, FY - 1, 3, 110, 0.3, 0.7, 4, 2); this.ring(x, FY - 1, 3, 80, 0.3, 0.6, 3, 0); this.ring(x, FY - 1, 3, 56, 0.3, 0.5, 3, 3); this.ring(x, y, 2, 70, 0.8, 0.5, 3, 2);
        for (let i = 0; i < 150; i++) { const an = R() * TAU, sp = 60 + R() * 170; this.puff(x + Math.cos(an) * 4, y + Math.sin(an) * 3, Math.cos(an) * sp, Math.sin(an) * sp * 0.6 - 12, 2.6 + R() * 4, 0.5 + R() * 0.5, -26, 'f', R() < 0.7 ? 2 : (R() < 0.5 ? 0 : 3)); }
        for (let i = 0; i < 60; i++) this.parts.push({ x: x + (R() - .5) * 60, y: FY - 2, vx: (R() - .5) * 30, vy: -(60 + R() * 130), g: -20, age: 0, life: 1.0 + R() * 0.9, k: 'f', r: 3 + R() * 3, pal: R() < 0.6 ? 2 : 3 });
        this.sparks(x, y, 60, 260, 60, 2); this.sparks(x, y, 30, 200, 40, 0);
        for (let i = 0; i < 8; i++) { const an = -i / 8 * Math.PI - 0.1, sp = 70 + R() * 60; this.parts.push({ x, y, vx: Math.cos(an) * sp * (R() < .5 ? -1 : 1), vy: Math.sin(an) * sp - 30, g: 60, age: 0, life: 1.2, k: 'k', pal: 2 }); } }
      const E = s.ex; if (E) { const tau = t - E.t0;
        if (tau < 0.8) { const rr = 10 + tau / 0.8 * 70; this.rate('exr', 360, d, () => { const an = R() * TAU; this.puff(E.x + Math.cos(an) * rr, FY - 2 + Math.sin(an) * rr * 0.22, Math.cos(an) * 20, -(14 + R() * 50), 2 + R() * 3, 0.5 + R() * 0.4, -30, 'f', R() < 0.7 ? 2 : 3); }); }
        if (tau < 1.5) { const k = 1 - tau / 1.5; this.rate('pl', 120 * k, d, () => this.puff(E.x + (R() - .5) * 16 * k, FY - 2 - R() * 60 * k, (R() - .5) * 20, -(40 + R() * 80), 2 + R() * 3, 0.6, -30, 'f', R() < 0.55 ? 2 : (R() < 0.5 ? 0 : 3))); this.rate('sm', 22 * k, d, () => this.parts.push({ x: E.x + (R() - .5) * 20, y: FY - 30 - R() * 50, vx: (R() - .5) * 14, vy: -(20 + R() * 30), g: -6, age: 0, life: 1.2, k: 'm', r: 3 + R() * 4, pal: 5 })); }
        if (tau > 0.1 && tau < 2.4) this.rate('em', 50 * Math.max(0, 1 - tau / 2.4), d, () => this.parts.push({ x: E.x + (R() - .5) * 70, y: FY - 20 - R() * 50, vx: (R() - .5) * 30, vy: -(8 + R() * 30), g: 16, age: 0, life: 0.9 + R() * 0.9, k: 'a', r: R() < 0.4 ? 2 : 1, sh: 2 + ((R() * 3) | 0), ph: R() * 6, em: true }));
        if (tau > 0.15 && tau < 1.75) this.rate('stn', 14, d, () => { const a = R() * TAU; this.puff(this.TX + Math.cos(a) * 12, this.TY - 20 + Math.sin(a) * 3, 0, -8, 1.1, 0.4, -10, 'f', 2); }); }
    },
    drawBack(ctx) { const t = this.t, s = this.s;
      if (t > 0.1 && t < 0.95) { const q = eo(clamp((t - 0.1) / 0.4)), a = (t > 0.7 ? clamp((0.95 - t) / 0.25) : 1) * q; ctx.save(); circ(this, ctx, CX, FY - 1, 26 * q, 7.6 * q, a, t * 2, 2, 0, 10); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, CX, FY - 2, 30, 0.18 * a, 2); ctx.restore(); }
      const E = s.ex; if (E) { const tau = t - E.t0, a = clamp(1 - (tau - 1.2) / 1.6), g = eo(clamp(tau / 0.2)); if (a > 0) { ctx.save();
        ell(ctx, E.x, FY - 1, 36 * g, 7 * g, rgb(16, 6, 4, 0.62 * a)); ell(ctx, E.x, FY - 1, 22 * g, 4 * g, rgb(40, 10, 4, 0.5 * a));
        for (const c of s.crk) { const L = c.l * g, fl = 0.6 + 0.4 * Math.sin(t * 9 + c.w * 9); this._line(ctx, E.x, FY - 1, E.x + Math.cos(c.a) * L * 1.1, FY - 1 + Math.sin(c.a) * L * 0.24, 2, c.w < 0.5 ? 1 : 2, a * fl); this._px(ctx, E.x + Math.cos(c.a) * L * 1.1, FY - 1 + Math.sin(c.a) * L * 0.24, 0, 0, a * fl); }
        ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, E.x, FY - 2, 46, 0.22 * a * (0.8 + 0.2 * Math.sin(t * 12)), 2);
        if (tau < 1.4) this._glow(ctx, E.x, FY - 40 * Math.min(1, tau * 4), 56, 0.32 * (1 - tau / 1.4), 2); ctx.restore(); } } },
    draw(ctx) { const t = this.t, s = this.s, [hx, hy] = this.hand();
      if (t > 0.1 && t < 0.66) orb(this, ctx, hx, hy, s.cr, t, 0.95 * clamp((t - 0.1) / 0.2), 0, -1);
      if (s.fire) orb(this, ctx, s.fp[0], s.fp[1], 10.5, t, 1, s.fv[0], s.fv[1]);
      const E = s.ex; if (E) { const tau = t - E.t0;
        if (tau < 1.35) { const Hh = 100 * eo(clamp(tau / 0.2)) * (1 - eo(clamp((tau - 0.72) / 0.6))); if (Hh > 1) { const w0 = 17 * (1 - clamp((tau - 0.55) / 0.8) * 0.65);
          for (let y = 0; y < Hh; y++) { const f = y / Hh, hw = Math.max(1, w0 * Math.pow(1 - f, 0.55) + 2 + Math.sin(y * 0.45 - t * 36) * 1.6 + Math.sin(y * 0.17 + t * 21) * 1.2), yy = Math.round(FY - 1 - y), hwi = Math.floor(hw);
            for (let x = -hwi; x <= hwi; x++) { const u = Math.abs(x) / hw, idx = Math.min(5, Math.floor((u * 0.75 + f * 0.6) * 5)); ctx.fillStyle = fs(2, idx, 0.9 * (1 - f * 0.35) * (u > 0.9 ? 0.6 : 1)); ctx.fillRect(Math.round(E.x + x), yy, 1, 1); }
            const cw = Math.floor(hw * 0.42); for (let x = -cw; x <= cw; x++) { ctx.fillStyle = fs(0, Math.min(5, Math.floor((Math.abs(x) / Math.max(1, cw) * 0.6 + f * 0.9) * 3)), 0.85 * (1 - f * 0.6)); ctx.fillRect(Math.round(E.x + x), yy, 1, 1); } }
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, E.x, FY - Hh * 0.45, 34 + Hh * 0.2, 0.4 * (1 - tau / 1.35), 2); ctx.restore(); } }
        if (tau < 0.55) { const a = Math.sin(clamp(tau / 0.55) * Math.PI), sx = E.x, sy = FY - 56 - tau * 26; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, sx, sy, 38, 0.5 * a, 2); ctx.restore();
          bmp(ctx, SKULL, sx, sy, 3.6, ch => ch === 'K' ? rgb(90, 14, 8, a) : rgb(255, 236, 180, 0.88 * a)); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, sx - 7, sy - 3, 6, 0.8 * a, 2); this._glow(ctx, sx + 7, sy - 3, 6, 0.8 * a, 2); ctx.restore(); }
        if (t > E.t0 + 0.15 && t < 2.95) { const a = clamp((t - E.t0 - 0.15) / 0.2) * clamp((2.95 - t) / 0.3); for (let k = 0; k < 4; k++) { const an = t * 5 + k * 1.5708, x = this.TX + Math.cos(an) * 12, y = this.TY - 20 + Math.sin(an) * 3.5; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y, 6, 0.4 * a, 2); ctx.restore(); this._skull(ctx, TINY, x, y, a * (Math.sin(an) > 0 ? 1 : 0.6), 1, Math.sin(t * 20 + k)); } } } }
  });

  // =================================================================== a2 โซ่ตรวนวิญญาณ
  function link(f, ctx, x, y, ang, k, al) { const c = Math.cos(ang), s = Math.sin(ang);
    if (k % 2 === 0) { for (let u = -2; u <= 2; u++) f._px(ctx, x + c * u, y + s * u, 5, Math.abs(u) === 2 ? 2 : 0, al); f._px(ctx, x - s, y + c, 5, 1, al); f._px(ctx, x + s, y - c, 5, 1, al); f._px(ctx, x - s - c * 2, y + c - s * 2, 1, 2, al * 0.7); f._px(ctx, x + s + c * 2, y - c + s * 2, 1, 2, al * 0.7); }
    else { f._px(ctx, x, y, 5, 0, al); f._px(ctx, x + c, y + s, 5, 1, al); f._px(ctx, x - c, y - s, 5, 1, al); f._px(ctx, x + s, y - c, 1, 1, al * 0.8); f._px(ctx, x - s, y + c, 1, 1, al * 0.8); } }
  V.register('soul_chain', {
    name: 'โซ่ตรวนวิญญาณ (V3 a2)', dur: 3.7, tint: '170,150,255', ownDim: true,
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 0.4) return 'RAISE'; if (t < 0.55) return 'RAISE2'; if (t < 1.05) return 'SWING2'; if (t < 1.6) return 'POINT2'; return 'IDLE'; },
    offset(t, o) { if (t > 0.4 && t < 0.62) o.x = Math.round(2 * Math.sin(Math.PI * clamp((t - 0.4) / 0.22))); },
    init() { const s = this.s, T = this._T().slice(0, 6); s.T = T.map((p, i) => ({ px: p.x, py: p.y, i, t0: 0.86 + i * 0.09, ph: i * 1.7, tb: 2.7 + i * 0.05 })); s.o0 = [0, 0]; },
    update(dt, d, t) {
      const R = this.r, s = this.s, [hx, hy] = this.hand(), n = s.T.length;
      const dimIn = clamp((t - 0.1) / 0.5), dimOut = t > 3.0 ? clamp((t - 3.0) / 0.5) : 0; this.screenFx.dim = 0.3 * dimIn * (1 - dimOut); this.screenFx.skyDim = 0.35 * dimIn * (1 - dimOut);
      if (t > 0.1 && t < 0.42) { const k = clamp((t - 0.1) / 0.32); this.rate('cg', 40 + 130 * k, d, () => { const a = R() * TAU, rr = 12 + R() * 16; this.parts.push({ x: hx + Math.cos(a) * rr, y: hy + Math.sin(a) * rr * 0.8, vx: -Math.cos(a) * rr * 4.2, vy: -Math.sin(a) * rr * 3.4, g: 0, age: 0, life: 0.24, k: 'f', r: 1 + R() * 1.6, pal: R() < 0.5 ? 4 : 1 }); }); }
      if (this.once('thr', 0.42)) { s.o0 = [hx, hy]; this._flash(0.35, 0.02, 3); this.ring(hx, hy, 2, 26, 0.8, 0.3, 2, 4); this.burst(hx, hy, 14, 90, 1.5, 3.4, 6, 0.4, 1); this.flare(hx, hy, 22, 0.2, 4); }
      if (t > 0.42 && t < 0.84) { const q = clamp((t - 0.42) / 0.4), P = [this.TX, FY - 2], o = s.o0, mx = (o[0] + P[0]) / 2, my = Math.min(o[1], P[1]) - 34, u = 1 - q, hxp = u * u * o[0] + 2 * u * q * mx + q * q * P[0], hyp = u * u * o[1] + 2 * u * q * my + q * q * P[1]; s.head = [hxp, hyp, q];
        this.rate('hs', 90, d, () => this.puff(hxp + (R() - .5) * 3, hyp + (R() - .5) * 3, (R() - .5) * 14, (R() - .5) * 14, 1.2 + R() * 1.6, 0.35, 0, 'f', R() < 0.5 ? 1 : 4)); } else s.head = null;
      if (this.once('land', 0.84)) { const x = this.TX; this._flash(0.5, 0.04, 6); this.ring(x, FY - 1, 3, 78, 0.22, 0.6, 3, 4); this.ring(x, FY - 1, 3, 56, 0.22, 0.7, 2, 1); this.sparks(x, FY - 2, 24, 150, 30, 1); this.burst(x, FY - 4, 24, 100, 2, 4.5, 14, 0.6, 4); this.flare(x, FY - 4, 30, 0.25, 1); }
      s.T.forEach((g, i) => { const tau = t - g.t0;
        if (this.once('er' + i, g.t0)) { this.ring(g.px, FY - 1, 2, 24, 0.3, 0.5, 2, 1); this.burst(g.px, FY - 6, 16, 80, 1.6, 3.6, 24, 0.55, 1); this.burst(g.px, FY - 6, 10, 60, 1.6, 3.2, 20, 0.5, 4); this.flare(g.px, FY - 10, 20, 0.2, 1); this._flash(0.22, 0.015, 2); }
        if (tau > 0 && tau < 0.55) this.rate('ec' + i, 70, d, () => { const a = R() * TAU, rr = 6 + R() * 8; this.puff(g.px + Math.cos(a) * rr, FY - 2 - R() * 30 * eo(clamp(tau / 0.5)), Math.cos(a) * 12, -(20 + R() * 30), 1.1 + R() * 1.2, 0.4, -10, 'f', R() < 0.5 ? 1 : 4); });
        if (this.once('lk' + i, g.t0 + 0.55)) { this._hit(i, g.px, g.py, 1 / n); this._flash(0.4, i === 0 ? 0.06 : 0.025, i === 0 ? 5 : 2); this.ring(g.px, FY - 1, 3, 30, 0.3, 0.45, 2, 0); this.ring(g.px, FY - 12, 3, 22, 0.8, 0.35, 2, 4); this.sparks(g.px, FY - 16, 22, 130, 24, 1); this.flare(g.px, FY - 18, 26, 0.22, 0); this.burst(g.px, FY - 18, 12, 70, 1.4, 3, 10, 0.5, 4); }
        if (tau > 0.6 && tau < g.tb - g.t0) this.rate('lg' + i, 8, d, () => this.glyphs(g.px + (R() - .5) * 14, FY - 8, 1, 10, 4));
        if (this.once('br' + i, g.tb)) { this.sparks(g.px, FY - 18, 40, 190, 30, 5); this.sparks(g.px, FY - 18, 24, 150, 30, 1); this.ring(g.px, FY - 14, 3, 40, 0.5, 0.45, 2, 1); this.burst(g.px, FY - 18, 22, 110, 1.6, 4, 12, 0.6, 4); this.flare(g.px, FY - 18, 30, 0.2, 1); this._flash(0.3, 0.02, 3); } });
      if (t > 3.0 && t < 3.4) this.rate('fin', 40, d, () => this.puff(this.TX + (R() - .5) * 90, FY - 2, (R() - .5) * 8, -(14 + R() * 20), 1.4, 0.7, -8, 'f', 4));
    },
    drawBack(ctx) { const t = this.t, s = this.s; if (t < 0.84) return; const q = eo(clamp((t - 0.84) / 0.45)), a = (t > 3.0 ? clamp((3.5 - t) / 0.5) : 1) * q;
      ctx.save(); circ(this, ctx, this.TX, FY - 1, 72 * q, 14 * q, a * 0.9, t * 0.8, 4, 1, 16); circ(this, ctx, this.TX, FY - 1, 44 * q, 8.6 * q, a * 0.9, -t * 1.2, 1, 4, 10);
      ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, this.TX, FY - 1, 78, 0.16 * a, 4);
      for (const g of s.T) { if (t < g.t0) continue; const ga = clamp((t - g.t0) / 0.2) * (t > g.tb ? clamp(1 - (t - g.tb) / 0.2) : 1); this._glow(ctx, g.px, FY - 1, 20, 0.34 * ga, 1); this._line(ctx, this.TX, FY - 1, g.px, FY - 1, 4, 2, 0.35 * ga); }
      ctx.restore(); },
    draw(ctx) { const t = this.t, s = this.s; ctx.save();
      if (s.head) { const o = s.o0, h = s.head, N = Math.max(4, Math.floor(Math.hypot(h[0] - o[0], h[1] - o[1]) / 3.2)); const P = [this.TX, FY - 2], mx = (o[0] + P[0]) / 2, my = Math.min(o[1], P[1]) - 34;
        for (let k = 0; k < N; k++) { const u = k / N * h[2], v = 1 - u, x = v * v * o[0] + 2 * v * u * mx + u * u * P[0], y = v * v * o[1] + 2 * v * u * my + u * u * P[1], u2 = (k + 1) / N * h[2], v2 = 1 - u2, x2 = v2 * v2 * o[0] + 2 * v2 * u2 * mx + u2 * u2 * P[0], y2 = v2 * v2 * o[1] + 2 * v2 * u2 * my + u2 * u2 * P[1]; link(this, ctx, x, y, Math.atan2(y2 - y, x2 - x), k, 1); }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, h[0], h[1], 12, 0.5, 1); ctx.restore(); this._skull(ctx, TINY, h[0], h[1], 1, 1.4, Math.sin(t * 30)); }
      s.T.forEach((g, i) => { const tau = t - g.t0; if (tau < 0) return; const al = (t > g.tb ? clamp(1 - (t - g.tb) / 0.14) : 1); if (al <= 0.02) return;
        // ลิงก์โซ่กระโดดจากเป้าก่อนหน้า
        if (i > 0) { const p = s.T[i - 1], jt = tau + 0.12, q = clamp(jt / 0.16), fa = clamp(1 - (jt - 0.16) / 0.22); if (fa > 0 && jt > 0) { const x0 = p.px, y0 = FY - 14, x1 = lerp(p.px, g.px, q), y1 = lerp(y0, FY - 14, q), N = Math.max(2, Math.floor(Math.abs(x1 - x0) / 3.2)); for (let k = 0; k < N; k++) { const u = k / N, x = lerp(x0, x1, u), y = y0 - Math.sin(u * Math.PI) * 7 + Math.sin(u * 14 + t * 30) * 1; link(this, ctx, x, y, 0, k, fa); } } }
        // มือผีฉุดขึ้นจากพื้น
        const hr = eo(clamp(tau / 0.35)), ha = al * 0.9; ctx.save(); ctx.beginPath(); ctx.rect(0, 0, this.W, FY + 2); ctx.clip();
        for (const sx of [-10, 9]) { const hy = FY + 8 - hr * 15 + Math.sin(t * 5 + sx) * 0.8; bmp(ctx, HAND, g.px + sx, hy, 1.15, ch => ch === 'w' ? rgb(205, 255, 238, ha) : rgb(60, 150, 150, ha)); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, g.px + sx, hy, 9, 0.3 * ha, 1); ctx.globalCompositeOperation = 'source-over'; }
        ctx.restore();
        // โซ่พันตัว 3 เส้น
        const grow = eo(clamp(tau / 0.5)), lq = clamp((tau - 0.55) / 0.12), rad = lerp(12.5, 6.5, eo(lq)), Hh = 38, SEG = 44; const segs = Math.round(grow * SEG), shake = tau > 0.55 && tau < 0.7 ? 1 : 0;
        for (let c = 0; c < 3; c++) { const ph = c * 2.0944 + g.ph; for (let k = 0; k <= segs; k++) { const u = k / SEG, an = ph + u * 8.8 + Math.sin(t * 2) * 0.1 * (1 - lq), r = rad * (1 - 0.22 * u), x = g.px + Math.cos(an) * r + shake * (this.r() - .5), y = FY - 2 - u * Hh + Math.sin(an) * r * 0.32, dy = (Math.sin(an) > 0) ? 1 : 0.55; const an2 = ph + (k + 1) / SEG * 8.8 + Math.sin(t * 2) * 0.1 * (1 - lq), r2 = rad * (1 - 0.22 * (k + 1) / SEG), x2 = g.px + Math.cos(an2) * r2, y2 = FY - 2 - (k + 1) / SEG * Hh + Math.sin(an2) * r2 * 0.32; link(this, ctx, x, y, Math.atan2(y2 - y, x2 - x), k + c, al * dy); }
          if (segs > 4) { const u = segs / SEG, an = ph + u * 8.8, r = rad * (1 - 0.22 * u); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, g.px + Math.cos(an) * r, FY - 2 - u * Hh + Math.sin(an) * r * 0.32, 5, 0.4 * al, 1); ctx.restore(); } }
        if (lq > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, g.px, FY - 20, 22, 0.28 * al * (0.8 + 0.2 * Math.sin(t * 9 + i)), 4); ctx.restore();
          const ls = eob(clamp((tau - 0.55) / 0.25)), by = this.TY - 24 + Math.sin(t * 4 + i) * 1; bmp(ctx, LOCK, g.px, by, 1.2 * ls + 0.01, ch => ({ g: rgb(255, 214, 90, al), G: rgb(176, 98, 22, al), y: rgb(238, 164, 36, al), K: rgb(40, 14, 8, al) })[ch]); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, g.px, by, 9, 0.4 * al * ls, 0); ctx.restore(); } });
      ctx.restore(); }
  });

  // =================================================================== a3 ตอกตะปูเจ็ดตัว
  function nail(f, ctx, hx, hy, tx, ty, w, al, heat, paper) { const dx = tx - hx, dy = ty - hy, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, px = -uy, py = ux;
    for (let k = 0; k < L; k++) { const x = hx + ux * k, y = hy + uy * k, tp = k > L * 0.8 ? 1 - (k - L * 0.8) / (L * 0.2) : 1, ww = Math.max(0.6, w * tp);
      for (let j = -Math.floor(ww); j <= Math.floor(ww); j++) { const sh = Math.abs(j) / Math.max(1, ww), pi = heat > 0.4 ? 3 : 5, idx = heat > 0.4 ? (sh < 0.4 ? 0 : (sh < 0.8 ? 1 : 2)) : Math.min(5, 1 + Math.floor(sh * 2.4) + (j > 0 ? 1 : 0)); f._px(ctx, x + px * j, y + py * j, pi, idx, al); } }
    for (let j = -Math.ceil(w) - 1; j <= Math.ceil(w) + 1; j++) { f._px(ctx, hx + px * j, hy + py * j, 5, Math.abs(j) > w ? 3 : 1, al); f._px(ctx, hx + px * j - ux, hy + py * j - uy, 5, 4, al); }
    if (paper && L > 10) { for (let k = Math.floor(L * 0.28); k < Math.floor(L * 0.28) + 4; k++) for (let j = -Math.ceil(w) - 1; j <= Math.ceil(w) + 1; j++) { ctx.fillStyle = (k + j) % 3 === 0 ? rgb(200, 58, 58, al) : rgb(242, 232, 204, al); ctx.fillRect(Math.round(hx + ux * k + px * j), Math.round(hy + uy * k + py * j), 1, 1); } }
    if (heat > 0.2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; f._glow(ctx, tx, ty, 5 + w * 2, 0.5 * heat * al, 3); f._glow(ctx, hx + ux * L * 0.5, hy + uy * L * 0.5, L * 0.35, 0.18 * heat * al, 3); ctx.restore(); } }
  const OFF = [[-4, -12], [5, -6], [-6, -1], [4, 3], [-3, 8], [6, 10]];
  V.register('seven_nail', {
    name: 'ตอกตะปูเจ็ดตัว (V3 a3 ไม้ตาย)', dur: 5.0, tint: '255,120,110', ownDim: true,
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 2.5) return 'RAISE'; if (t < 2.95) return 'RAISE2'; if (t < 3.45) return 'THRUST'; if (t < 4.1) return 'THRUST2'; return 'IDLE'; },
    offset(t, o) { if (t > 3.0 && t < 3.4) o.x = Math.round(3 * Math.sin(Math.PI * clamp((t - 3.0) / 0.4))); else if (t < 2.5) o.y = -Math.round(Math.abs(Math.sin(t * 3)) * 0.8); },
    init() { const s = this.s; s.stuck = []; s.shards = []; s.fin = null; s.lit = 0; s.sh = null; s.dis = false; },
    update(dt, d, t) {
      const R = this.r, s = this.s, [hx, hy] = this.hand(), TX = this.TX, TY = this.TY;
      const dimIn = clamp((t - 0.1) / 0.8), dimOut = t > 4.3 ? clamp((t - 4.3) / 0.7) : 0, boost = t > 2.7 && t < 3.1 ? clamp((t - 2.7) / 0.35) : (t >= 3.1 ? clamp(1 - (t - 3.1) / 0.5) : 0);
      this.screenFx.dim = (0.42 * dimIn + 0.3 * boost) * (1 - dimOut); this.screenFx.skyDim = (0.55 * dimIn + 0.3 * boost) * (1 - dimOut);
      if (t > 0.1 && t < 0.9) { const k = clamp((t - 0.1) / 0.8); this.rate('cg', 40 + 120 * k, d, () => { const a = R() * TAU, rr = 12 + R() * 18; this.parts.push({ x: hx + Math.cos(a) * rr, y: hy + Math.sin(a) * rr * 0.8, vx: -Math.cos(a) * rr * 3.6, vy: -Math.sin(a) * rr * 3, g: -8, age: 0, life: 0.28, k: 'f', r: 1 + R() * 1.6, pal: R() < 0.5 ? 3 : 0 }); });
        this.rate('ms', 30 * k, d, () => this.smoke(TX + (R() - .5) * 70, FY - 1, 1, 3, 6, 14 + R() * 10, 1.2)); this.rate('gl', 7 * k, d, () => this.glyphs(TX + (R() - .5) * 50, FY - 8, 1, 22, 3)); }
      if (this.once('cir', 0.25)) { this.ring(TX, FY - 1, 3, 40, 0.28, 0.6, 2, 3); this.ring(TX, FY - 1, 3, 28, 0.28, 0.8, 2, 0); }
      for (let i = 0; i < 7; i++) if (this.once('nm' + i, 0.35 + i * 0.07)) { const a = i / 7 * TAU + t * 0.9, x = TX + Math.cos(a) * 24, y = FY - 74 + Math.sin(a) * 5; this.burst(x, y, 8, 50, 1.2, 2.6, 4, 0.4, 3); this.flare(x, y, 12, 0.14, 3); }
      // 6 ดอกแรก
      for (let i = 0; i < 6; i++) { const ts = 1.25 + i * 0.22; if (this.once('ns' + i, ts)) { const a = i / 7 * TAU + ts * 0.9 * 0, sx = TX + Math.cos(a + ts * 0.5) * 24, sy = FY - 74 + Math.sin(a + ts * 0.5) * 5; s.stuck.push({ i, sx, sy, tx: TX + OFF[i][0], ty: TY + OFF[i][1], t0: ts, hit: false }); }
        if (this.once('nh' + i, ts + 0.09)) { const px = TX + OFF[i][0], py = TY + OFF[i][1], k = s.stuck.find(n => n.i === i); if (k) k.hit = true; s.lit = i + 1; this._hit(0, px, py, 0.1);
          this._flash(0.5 + i * 0.05, 0.03 + i * 0.006, 3 + i * 1.1); this.sparks(px, py, 22, 150, 24, 3); this.sparks(px, py, 10, 120, 20, 0); this.burst(px, py, 10, 70, 1.4, 3.2, 6, 0.4, 3); this.flare(px, py, 18 + i * 3, 0.18, 3); this.ring(px, py, 2, 22, 0.8, 0.3, 2, 3); this.ring(TX, FY - 1, 3, 30 + i * 4, 0.28, 0.4, 2, 3);
          this.parts.push({ x: px, y: py, vx: 0, vy: -10, g: -5, age: 0, life: 0.5, k: 'g', pal: 3, ph: i }); } }
      // ชาร์จดอกที่ 7
      if (t > 2.5 && t < 3.05) { const k = clamp((t - 2.5) / 0.55); this.rate('chg', 60 + 160 * k, d, () => { const a = R() * TAU, rr = 14 + R() * 24; this.parts.push({ x: TX + Math.cos(a) * rr, y: TY - 46 + Math.sin(a) * rr * 0.9, vx: -Math.cos(a) * rr * 4, vy: -Math.sin(a) * rr * 3.6, g: 0, age: 0, life: 0.26, k: 'f', r: 1.1 + R() * 1.6, pal: R() < 0.5 ? 3 : 0 }); }); this.shAmp = Math.max(this.shAmp, 0.8 + 2.2 * k); }
      if (this.once('slam', 3.05)) s.sl = true;
      if (this.once('fin', 3.13)) { s.fin = t; s.lit = 7; this._hit(0, TX, TY, 0.4); this._flash(1, 0.16, 16); this.flare(TX, TY, 100, 0.55, 3); this.flare(TX, TY, 60, 0.7, 0); this.flare(TX, TY, 44, 0.35, 3, false);
        this.ring(TX, FY - 1, 3, 120, 0.28, 0.75, 4, 3); this.ring(TX, FY - 1, 3, 84, 0.28, 0.6, 3, 0); this.ring(TX, FY - 1, 3, 54, 0.28, 0.5, 3, 3); this.ring(TX, TY, 2, 70, 0.8, 0.5, 3, 3); this.sparks(TX, TY, 70, 280, 50, 3); this.sparks(TX, TY, 40, 210, 40, 0); this.burst(TX, TY, 60, 150, 2.4, 5.5, 14, 0.8, 3);
        for (let i = 0; i < 16; i++) { const a = R() * TAU, sp = 70 + R() * 130; s.shards.push({ x: TX + (R() - .5) * 8, y: TY + (R() - .5) * 12, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - 40, rot: R() * 6, vr: (R() - .5) * 18, w: 2 + ((R() * 3) | 0), h: 2 + ((R() * 3) | 0), age: 0, life: 1.3 }); }
        for (let i = 0; i < 40; i++) this.parts.push({ x: TX + (R() - .5) * 18, y: FY - 2, vx: (R() - .5) * 20, vy: -(70 + R() * 130), g: -10, age: 0, life: 0.8 + R() * 0.8, k: 'f', r: 2 + R() * 3, pal: R() < 0.55 ? 3 : 0 }); }
      if (s.fin !== null && t < s.fin + 0.9) { const tau = t - s.fin; this.rate('fs', 220 * (1 - tau / 0.9), d, () => { const an = R() * TAU, rr = 6 + tau * 90; this.puff(TX + Math.cos(an) * rr, FY - 2 + Math.sin(an) * rr * 0.22, Math.cos(an) * 14, -(14 + R() * 40), 2 + R() * 2.4, 0.5 + R() * 0.3, -26, 'f', R() < 0.6 ? 3 : 2); }); }
      for (const sh of s.shards) { sh.age += d; sh.x += sh.vx * d; sh.y += sh.vy * d; sh.vy += 150 * d; sh.rot += sh.vr * d; if (sh.y > FY - 1) { sh.y = FY - 1; sh.vy *= -0.3; sh.vx *= 0.6; } }
      if (t > 4.15 && !s.dis) { s.dis = true; for (const n of s.stuck) this.burst(n.tx, n.ty - 6, 8, 40, 1.4, 3, 18, 0.7, 3); this.burst(TX, TY - 20, 40, 60, 2, 4.5, 40, 1.0, 3); this.smoke(TX, TY - 20, 14, 5, 12, 26, 1.2); this.ring(TX, FY - 1, 3, 60, 0.28, 0.6, 2, 3); }
    },
    drawBack(ctx) { const t = this.t, s = this.s, TX = this.TX; if (t < 0.25) return; const q = eo(clamp((t - 0.25) / 0.6)), a = (t > 4.3 ? clamp((5.0 - t) / 0.7) : 1) * q;
      ctx.save(); circ(this, ctx, TX, FY - 1, 40 * q, 11 * q, a, t * 0.7, 3, 0, 14);
      // ดาว 7 แฉก {7/3} สว่างทีละเส้นตามตะปู
      const rx = 31, ry = 8.6, pts = []; for (let k = 0; k < 7; k++) { const an = k / 7 * TAU - 1.5708 + t * 0.15; pts.push([TX + Math.cos(an) * rx * q, FY - 1 + Math.sin(an) * ry * q]); }
      for (let k = 0; k < 7; k++) { const p = pts[k], p2 = pts[(k + 3) % 7], lit = k < s.lit, pul = lit ? 0.75 + 0.25 * Math.sin(t * 12 + k) : 0.2; this._line(ctx, p[0], p[1], p2[0], p2[1], 3, lit ? 1 : 3, a * pul); if (lit) this._line(ctx, p[0], p[1] + 1, p2[0], p2[1] + 1, 0, 2, a * pul * 0.5); this._px(ctx, p[0], p[1], lit ? 0 : 3, 0, a); }
      ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, TX, FY - 1, 46, (0.14 + 0.05 * s.lit) * a, 3);
      if (s.fin !== null && t < s.fin + 0.6) { const tau = t - s.fin, fa = 1 - tau / 0.6; this._glow(ctx, TX, FY - 40, 60, 0.45 * fa, 3); ctx.fillStyle = fs(3, 1, 0.55 * fa); const bw = Math.round(8 * (1 - tau / 0.6) + 3); ctx.fillRect(Math.round(TX - bw), 0, bw * 2, FY); ctx.fillStyle = fs(0, 0, 0.7 * fa); ctx.fillRect(Math.round(TX - bw / 2), 0, Math.max(1, Math.round(bw)), FY); }
      ctx.restore(); },
    draw(ctx) { const t = this.t, s = this.s, TX = this.TX, TY = this.TY; ctx.save();
      // ตะปูลอยเป็นวง (ยังไม่ถูกตอก)
      const dis = t > 4.15 ? clamp(1 - (t - 4.15) / 0.2) : 1;
      for (let i = 0; i < 7; i++) { const ap = clamp((t - (0.35 + i * 0.07)) / 0.18); if (ap <= 0) continue; if (i < 6 && t >= 1.25 + i * 0.22) continue; if (i === 6 && t > 2.5) continue;
        const a = i / 7 * TAU + t * 0.5, x = TX + Math.cos(a) * 24, y = FY - 74 + Math.sin(a) * 5 + Math.sin(t * 3 + i) * 1.4, dep = Math.sin(a) > 0 ? 1 : 0.7; nail(this, ctx, x, y - 8, x, y + 8, 1, ap * dep, 0.3 + 0.3 * Math.sin(t * 8 + i), true);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y + 8, 6, 0.35 * ap, 3); ctx.restore(); }
      // ตะปูกำลังพุ่ง/ติดตัวเป้า
      for (const n of s.stuck) { const q = clamp((t - n.t0) / 0.09), x = lerp(n.sx, n.tx, q), y = lerp(n.sy, n.ty, q), L = 12; const dx = n.tx - n.sx, dy = n.ty - n.sy, dl = Math.hypot(dx, dy), ux = dx / dl, uy = dy / dl;
        if (q < 1) { for (let k = 1; k < 7; k++) this._px(ctx, x - ux * k * 3, y - uy * k * 3, 3, Math.min(4, k), 0.7 * (1 - k / 7)); nail(this, ctx, x - ux * L, y - uy * L, x, y, 1.2, 1, 1, true); }
        else { const sink = 0.5, tx = n.tx + ux * 0, ty = n.ty; nail(this, ctx, tx - ux * L * sink * 1.3, ty - uy * L * sink * 1.3, tx + ux * 2, ty + uy * 2, 1.2, dis, clamp(1 - (t - n.t0 - 0.09) / 0.5) + 0.25, true); if (t - n.t0 < 0.6) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, tx, ty, 8, 0.4 * (1 - (t - n.t0) / 0.6) * dis, 3); ctx.restore(); } } }
      // ตะปูยักษ์ดอกที่ 7
      if (t > 2.5 && t < 4.4) { const ch = clamp((t - 2.5) / 0.55), sl = clamp((t - 3.05) / 0.08), tipY = t < 3.05 ? TY - 54 + Math.sin(t * 20) * (1 + ch) : lerp(TY - 54, TY + 4, eo(sl)), len = 70, w = 2.4 + 1.6 * ch, al = (t > 3.9 ? clamp(1 - (t - 3.9) / 0.5) : 1);
        if (t < 3.05) for (let i = 0; i < s.stuck.length; i++) { const n = s.stuck[i], hxn = n.tx - (n.tx - n.sx) * 0.3, hyn = n.ty - 12; if (this.r() < 0.9) bolt(this, ctx, hxn, hyn, TX, tipY - len * 0.5 + 12, R3(i), 0.6 * ch, (Math.floor(t * 28) + i * 17) | 0, 3.2); }
        nail(this, ctx, TX, tipY - len, TX, tipY, w, al, 0.5 + 0.5 * ch, true);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < 4; k++) this._glow(ctx, TX, tipY - k * 16, 10 + 3 * ch, (0.25 + 0.25 * ch) * al, 3); this._glow(ctx, TX, tipY, 14 + 8 * ch, (0.5 + 0.4 * ch) * al, 0); ctx.restore(); }
      // เศษเกราะแตก
      for (const sh of s.shards) { const a = 1 - clamp((sh.age - sh.life * 0.6) / (sh.life * 0.4)); if (a <= 0) continue; ctx.save(); ctx.translate(Math.round(sh.x), Math.round(sh.y)); ctx.rotate(sh.rot); ctx.fillStyle = rgb(200, 212, 226, a); ctx.fillRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h); ctx.fillStyle = rgb(220, 70, 70, a); ctx.fillRect(-sh.w / 2, -sh.h / 2, sh.w, 1); ctx.restore(); }
      // ไอคอนเกราะแตก (ลดเกราะ)
      if (s.fin !== null && t > s.fin + 0.15 && t < 4.75) { const a = clamp((t - s.fin - 0.15) / 0.2) * clamp((4.75 - t) / 0.3), by = TY - 26 - clamp((t - s.fin) / 0.4) * 5 + Math.sin(t * 5) * 0.8; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, TX, by, 11, 0.35 * a, 3); ctx.restore();
        bmp(ctx, SHIELD, TX, by, 1.4, ch => ch === 's' ? rgb(40, 20, 24, a) : (ch === 'c' ? rgb(255, 80, 70, a) : rgb(190, 202, 216, a))); }
      ctx.restore(); }
  });
  function R3(i) { return 3; }


  // =================================================================== a3 ขบวนผีหลายแบบ (แทนตอกตะปู · ไม้ตาย · ชื่อชั่วคราว)
  // ผีเดินขบวนทีละชนิดจากวงพิธีรอบเป้า: ผีพราย ×5 → ผีโพง(ลูกไฟ) ×3 → กระสือ ×2 → ปอบ → วิญญาณอาฆาต(กะโหลกยักษ์) + เกราะแตก
  // สไปรต์: ผีพราย = assets.phrai · ปอบ = assets.popAnim (9×2 เฟรม 64px) · ผีโพง/กระสือ/กะโหลก = โค้ดวาด (placeholder)
  function krasue(f, ctx, x, y, vx, vy, t, al, tail) {
    const dir = vx >= 0 ? 1 : -1;
    // ไส้ลากหลังหัว (ริบบิ้นแดง 3 เส้น)
    for (let r = 0; r < 3; r++) for (let k = 0; k < tail.length; k++) { const p = tail[k], q = k / tail.length, w = Math.sin(t * 16 + k * 0.7 + r * 2.1) * (1.5 + q * 3) * (r - 1 || 0.6), a = al * (1 - q) * 0.9;
      ctx.fillStyle = rgb(r === 1 ? 200 : 150, r === 1 ? 40 : 24, r === 1 ? 60 : 70, a); ctx.fillRect(Math.round(p[0]), Math.round(p[1] + w + 5 + r), 2, 2); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; f._glow(ctx, x, y, 14, 0.42 * al, 3); f._glow(ctx, x, y, 7, 0.3 * al, 0); ctx.restore();
    ell(ctx, x, y, 5, 6, rgb(226, 206, 190, al)); ell(ctx, x - dir, y + 1, 4, 5, rgb(238, 222, 208, al));
    for (let k = 0; k < 6; k++) { ctx.fillStyle = rgb(18, 10, 22, al); ctx.fillRect(Math.round(x - dir * (5 + k * 1.6)), Math.round(y - 5 + k * 1.6 + Math.sin(t * 14 + k) * 1.2), 2, 3); }
    ctx.fillStyle = rgb(18, 10, 22, al); ctx.fillRect(Math.round(x - 5), Math.round(y - 7), 10, 2);
    ctx.fillStyle = rgb(255, 50, 60, al); ctx.fillRect(Math.round(x + dir * 1), Math.round(y - 2), 2, 2); ctx.fillRect(Math.round(x + dir * 4 - 1), Math.round(y - 2), 2, 2);
    ctx.fillStyle = rgb(60, 6, 20, al); ctx.fillRect(Math.round(x + dir * 1), Math.round(y + 2), 4, 2); }
  function gpos(g, t) { const tt = t - g.t0; if (tt < 0) return null; const q = clamp(tt / g.fl), e = q * q * (2 - q), mx = (g.sx + g.tx) / 2 + g.cx, my = Math.min(g.sy, g.ty) - g.h, u = 1 - e;
      let x = u * u * g.sx + 2 * u * e * mx + e * e * g.tx, y = u * u * g.sy + 2 * u * e * my + e * e * g.ty; if (tt > g.fl) { const z = tt - g.fl; x += g.dx * z * (g.type === 'pob' ? 40 : 130); y += Math.sin(z * 9 + g.ph) * 3 - z * 10; } return [x, y]; }
  V.register('ghost_parade', {
    name: 'ขบวนผีหลายแบบ (V3 a3 ไม้ตาย · ชื่อชั่วคราว)', dur: 5.6, tint: '200,150,230', ownDim: true,
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 3.3) return 'RAISE'; if (t < 3.6) return 'RAISE2'; if (t < 4.0) return 'THRUST'; if (t < 4.5) return 'THRUST2'; return 'IDLE'; },
    offset(t, o) { if (t > 3.6 && t < 3.9) o.x = Math.round(2 * Math.sin(Math.PI * clamp((t - 3.6) / 0.3))); else if (t < 3.3) o.y = -Math.round(Math.abs(Math.sin(t * 3)) * 0.8); },
    init() { const s = this.s, R = this.r, TX = this.TX, TY = this.TY; s.G = []; s.shards = []; s.fin = null; s.pop = { on: false };
      const mk = (type, n, t0, gap, fl, pw, col) => { for (let i = 0; i < n; i++) { const side = (s.G.length % 2 && TX <= 120) ? 1 : -1, sx = TX + side * (84 + R() * 12), sy = TY - 8 + (R() - .5) * 54;
        s.G.push({ id: s.G.length, type, t0: t0 + i * gap, fl, pw, sx, sy, tx: TX + (R() - .5) * 14, ty: TY - 4 + (R() - .5) * 14, cx: 0, h: 4 + R() * 12, ph: R() * 6, col, dx: -side }); } };
      mk('phrai', 5, 1.0, 0.16, 0.5, 0.05, 1); mk('phong', 3, 1.95, 0.24, 0.42, 0.08, 2); mk('krasue', 2, 2.6, 0.3, 0.55, 0.08, 3);
      s.G.push({ id: s.G.length, type: 'pob', t0: 3.1, fl: 0.55, pw: 0.2, sx: TX + (TX <= 120 ? 104 : -104), sy: TY - 22, tx: TX + (TX <= 120 ? 18 : -18), ty: TY - 14, cx: 0, h: 6, ph: 0, col: 4, dx: TX <= 120 ? -1 : 1 }); },
    update(dt, d, t) {
      const R = this.r, s = this.s, [hx, hy] = this.hand(), TX = this.TX, TY = this.TY;
      const dimIn = clamp((t - 0.1) / 0.7), dimOut = t > 4.8 ? clamp((t - 4.8) / 0.7) : 0; this.screenFx.dim = 0.45 * dimIn * (1 - dimOut); this.screenFx.skyDim = 0.6 * dimIn * (1 - dimOut);
      if (t > 0.1 && t < 0.9) { const k = clamp((t - 0.1) / 0.8); this.rate('cg', 40 + 120 * k, d, () => { const a = R() * TAU, rr = 12 + R() * 18; this.parts.push({ x: hx + Math.cos(a) * rr, y: hy + Math.sin(a) * rr * 0.8, vx: -Math.cos(a) * rr * 3.6, vy: -Math.sin(a) * rr * 3, g: -8, age: 0, life: 0.28, k: 'f', r: 1 + R() * 1.6, pal: R() < 0.5 ? 4 : 1 }); }); this.rate('ms', 26 * k, d, () => this.smoke(TX + (R() - .5) * 90, FY - 1, 1, 3, 6, 14 + R() * 10, 1.2)); }
      if (this.once('cir', 0.25)) { this._flash(0.4, 0.03, 3); this.ring(TX, FY - 1, 3, 68, 0.27, 0.7, 3, 4); this.ring(TX, FY - 1, 3, 44, 0.27, 0.9, 2, 1); }
      for (const g of s.G) { const P = gpos(g, t); if (!P) continue; const tt = t - g.t0;
        if (tt < g.fl) { if (g.type === 'phong') { if (R() < 0.9) this.puff(P[0], P[1], (R() - .5) * 20, 8 + R() * 14, 2 + R() * 2.6, 0.4, -16, 'f', R() < 0.6 ? 2 : 3); } else if (R() < 0.7) this.puff(P[0], P[1] + 2, (R() - .5) * 14, (R() - .5) * 14, 1.3 + R() * 1.5, 0.4, -6, 'f', g.col); }
        if (this.once('gh' + g.id, g.t0 + g.fl)) { const x = g.tx, y = g.ty; this._hit(0, x, y, g.pw);
          if (g.type === 'phrai') { this._flash(0.3, 0.02, 2.5); this.burst(x, y, 12, 80, 1.4, 3.2, 10, 0.4, 1); this.sparks(x, y, 10, 110, 20, 1); this.flare(x, y, 16, 0.16, 1); this.ring(x, y, 2, 18, 0.8, 0.3, 2, 1); }
          else if (g.type === 'phong') { this._flash(0.5, 0.04, 4.5); this.burst(x, y, 24, 120, 2, 5, 16, 0.6, 2); this.sparks(x, y, 18, 170, 30, 2); this.flare(x, y, 30, 0.2, 2); this.ring(x, FY - 1, 3, 46, 0.28, 0.5, 3, 2); this.ring(x, y, 2, 30, 0.8, 0.4, 2, 0); for (let k = 0; k < 14; k++) this.parts.push({ x: x + (R() - .5) * 20, y: FY - 2, vx: (R() - .5) * 20, vy: -(40 + R() * 80), g: -10, age: 0, life: 0.7 + R() * 0.5, k: 'f', r: 2 + R() * 2.5, pal: R() < 0.6 ? 2 : 3 }); }
          else if (g.type === 'pob') { this._flash(0.9, 0.09, 8); this.flare(x, y, 70, 0.4, 3); this.flare(x, y, 44, 0.3, 0); this.ring(x, FY - 1, 3, 80, 0.28, 0.6, 4, 3); this.ring(x, y, 2, 50, 0.8, 0.5, 3, 4); this.sparks(x, y, 40, 230, 40, 3); this.burst(x, y, 30, 120, 2, 5, 12, 0.7, 4); }
          else { this._flash(0.55, 0.05, 5); this.burst(x, y, 22, 110, 2, 4.6, 12, 0.6, 3); this.sparks(x, y, 16, 150, 26, 3); this.flare(x, y, 26, 0.2, 3); this.ring(x, y, 2, 26, 0.8, 0.4, 2, 3); this.drops && 0; for (let k = 0; k < 10; k++) this.parts.push({ x: x + (R() - .5) * 10, y: y + (R() - .5) * 10, vx: (R() - .5) * 60, vy: -R() * 40, g: 160, age: 0, life: 0.6, k: 's', r: 1, pal: 3 }); } } }
      // ปอบ
      const P0 = 3.0, A0 = 3.4; if (false && this.once('pop', P0)) { s.pop = { on: true, x: Math.max(CX + 26, TX - 34) }; this._flash(0.3, 0.02, 3); this.ring(s.pop.x, FY - 1, 3, 40, 0.28, 0.6, 3, 4); this.burst(s.pop.x, FY - 2, 16, 70, 2, 4.5, 24, 0.7, 4); }
      if (s.pop.on && t > P0 && t < 4.7) this.rate('pm', 40, d, () => this.puff(s.pop.x + (R() - .5) * 26, FY - 2, (R() - .5) * 10, -(14 + R() * 24), 2 + R() * 2.4, 0.7, -10, 'f', R() < 0.5 ? 4 : 5));
      if (false && this.once('popHit', A0 + 0.45)) { this._hit(0, TX, TY, 0.2); this._flash(0.9, 0.09, 8); this.flare(TX, TY, 70, 0.4, 3); this.flare(TX, TY, 44, 0.3, 0); this.ring(TX, FY - 1, 3, 80, 0.28, 0.6, 4, 3); this.ring(TX, TY, 2, 50, 0.8, 0.5, 3, 4); this.sparks(TX, TY, 40, 230, 40, 3); this.burst(TX, TY, 30, 120, 2, 5, 12, 0.7, 4); s.slash = t; }
      // วิญญาณอาฆาต + เกราะแตก
      if (this.once('fin', 4.25)) { s.fin = t; this._hit(0, TX, TY, 0.2); this._flash(1.1, 0.14, 14); this.flare(TX, TY, 100, 0.55, 3); this.flare(TX, TY, 60, 0.7, 0); this.ring(TX, FY - 1, 3, 120, 0.28, 0.75, 4, 3); this.ring(TX, FY - 1, 3, 84, 0.28, 0.6, 3, 4); this.ring(TX, TY, 2, 70, 0.8, 0.5, 3, 3); this.sparks(TX, TY, 60, 260, 50, 3); this.sparks(TX, TY, 30, 200, 40, 1); this.burst(TX, TY, 50, 150, 2.4, 5.5, 14, 0.8, 4); this.skulls(TX, TY - 10, 10, 4, 70);
        for (let i = 0; i < 16; i++) { const a = R() * TAU, sp = 70 + R() * 130; s.shards.push({ x: TX + (R() - .5) * 8, y: TY + (R() - .5) * 12, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - 40, rot: R() * 6, vr: (R() - .5) * 18, w: 2 + ((R() * 3) | 0), h: 2 + ((R() * 3) | 0), age: 0, life: 1.3 }); } }
      if (s.fin !== null && t < s.fin + 0.9) { const tau = t - s.fin; this.rate('fs', 200 * (1 - tau / 0.9), d, () => { const an = R() * TAU, rr = 6 + tau * 90; this.puff(TX + Math.cos(an) * rr, FY - 2 + Math.sin(an) * rr * 0.22, Math.cos(an) * 14, -(14 + R() * 40), 2 + R() * 2.4, 0.5 + R() * 0.3, -26, 'f', R() < 0.5 ? 3 : 4); }); }
      for (const sh of s.shards) { sh.age += d; sh.x += sh.vx * d; sh.y += sh.vy * d; sh.vy += 150 * d; sh.rot += sh.vr * d; if (sh.y > FY - 1) { sh.y = FY - 1; sh.vy *= -0.3; sh.vx *= 0.6; } }
    },
    drawBack(ctx) { const t = this.t, TX = this.TX; if (t < 0.25) return; const q = eo(clamp((t - 0.25) / 0.6)), a = (t > 4.9 ? clamp((5.6 - t) / 0.7) : 1) * q;
      ctx.save(); circ(this, ctx, TX, FY - 1, 66 * q, 18 * q, a, t * 0.6, 4, 1, 18); circ(this, ctx, TX, FY - 1, 42 * q, 11.5 * q, a, -t * 0.9, 3, 4, 12);
      ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, TX, FY - 1, 64, 0.16 * a, 4); ctx.restore();
      const s = this.s; if (s.pop.on) { const k = eo(clamp((t - 3.0) / 0.5)) * (t > 4.3 ? clamp((4.7 - t) / 0.4) : 1); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, s.pop.x, FY - 26, 46, 0.22 * k, 4); ctx.restore(); } },
    draw(ctx) { const t = this.t, s = this.s, TX = this.TX, TY = this.TY, A = this.assets || {};
      // ปอบ (ใช้เฟรม popAnim; ไม่มี → สไปรต์นิ่ง/ข้าม)
      if (s.pop.on) { const k = eo(clamp((t - 3.0) / 0.5)), out = t > 4.3 ? clamp((4.7 - t) / 0.4) : 1, z = 1.55; if (k > 0 && out > 0) { const PA = A.popAnim; ctx.save(); ctx.globalAlpha = Math.min(1, k * 1.5) * out; ctx.imageSmoothingEnabled = false; ctx.translate(Math.round(s.pop.x + (t > 3.8 && t < 4.3 ? -3 : 0)), Math.round(FY + 3 + (1 - k) * 70));
          if (PA) { let r = 0, f = Math.floor(t * 9) % 9; const a0 = 3.4; if (t >= a0 && t < a0 + 0.4) { r = 1; f = Math.min(3, Math.floor((t - a0) / 0.1)); } else if (t >= a0 + 0.4 && t < a0 + 0.6) { r = 1; f = 4 + Math.min(2, Math.floor((t - a0 - 0.4) / 0.07)); } else if (t >= a0 + 0.6) { r = 1; f = t > a0 + 0.8 ? 8 : 7; } ctx.drawImage(PA, f * 64, r * 64, 64, 64, Math.round(-30 * z), Math.round(-53 * z), Math.round(64 * z), Math.round(64 * z)); }
          else if (A.pop) { ctx.drawImage(A.pop, -36, -70, 72, 72); } ctx.restore(); } }
      if (s.slash && t - s.slash < 0.35) { const q = (t - s.slash) / 0.35, a = 1 - q; ctx.save(); for (let k = 0; k < 3; k++) { const x0 = TX - 30 + k * 6, y0 = TY - 34 + k * 3, x1 = x0 + 52 * eo(clamp(q * 2.2)), y1 = y0 + 40 * eo(clamp(q * 2.2)); this._line(ctx, x0, y0, x1, y1, 3, k === 1 ? 0 : 1, a); this._line(ctx, x0, y0 + 1, x1, y1 + 1, 0, 2, a * 0.7); } ctx.restore(); }
      // ผีขบวน
      for (const g of s.G) { const P = gpos(g, t); if (!P) continue; const tt = t - g.t0, al = tt < g.fl ? clamp(tt / 0.12) : clamp(1 - (tt - g.fl - (g.type === 'pob' ? 0.3 : 0)) / 0.3); if (al <= 0.02) continue; const P2 = gpos(g, t + 0.02) || P, vx = P2[0] - P[0], vy = P2[1] - P[1];
        if (g.type === 'phrai') { const S = sprOK('gphrai') ? root.__SPR.gphrai : null; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, P[0], P[1], 14, 0.28 * al, 1); ctx.restore();
          if (S) { const fi = Math.floor(t * 14 + g.ph * 3) % S.n; ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = al; ctx.translate(Math.round(P[0]), Math.round(P[1])); if (vx < 0) ctx.scale(-1, 1); ctx.drawImage(S, fi * S.fw, 0, S.fw, S.fh, -Math.round(S.fw * 0.68), -Math.round(S.fh / 2), S.fw, S.fh); ctx.restore(); }
          else { const I = A.phrai; if (I) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 0.95 * al; ctx.translate(Math.round(P[0]), Math.round(P[1])); if (vx < 0) ctx.scale(-1, 1); ctx.drawImage(I, -17, -17, 34, 34); ctx.restore(); } else this._disc(ctx, P[0], P[1], 4, 0.6, al, 1); } }
        else if (g.type === 'phong') { if (sprOK('gphong')) { const S = root.__SPR.gphong, fi = Math.floor(t * 14 + g.ph * 3) % S.n; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, P[0], P[1], 16, 0.35 * al, 2); ctx.restore(); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = al; ctx.translate(Math.round(P[0]), Math.round(P[1])); if (vx < 0) ctx.scale(-1, 1); ctx.scale(1.0, 1.0); ctx.drawImage(S, fi * S.fw, 0, S.fw, S.fh, -Math.round(S.fw * 0.86), -Math.round(S.fh / 2), S.fw, S.fh); ctx.restore(); } else orb(this, ctx, P[0], P[1], 6.5, t, al, vx, vy); }
        else if (g.type === 'pob') { const S = sprOK('gpob') ? root.__SPR.gpob : null; if (S) { const fi = tt < g.fl ? Math.floor(tt * 14) % 4 : (tt < g.fl + 0.16 ? 5 : (tt < g.fl + 0.3 ? 6 : 7)); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, P[0], P[1], 20, 0.22 * al, 3); ctx.restore(); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = al; ctx.translate(Math.round(P[0]), Math.round(P[1])); if (vx > 0 || (vx === 0 && g.dx > 0)) { } else ctx.scale(-1, 1); ctx.drawImage(S, fi * S.fw, 0, S.fw, S.fh, -Math.round(S.fw * 0.86), -Math.round(S.fh * 0.45), S.fw, S.fh); ctx.restore(); } }
        else if (sprOK('gkra')) { const S = root.__SPR.gkra, fi = Math.floor(t * 14 + g.ph * 3) % S.n; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, P[0], P[1], 18, 0.3 * al, 3); ctx.restore(); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = al; ctx.translate(Math.round(P[0]), Math.round(P[1])); if (vx < 0) ctx.scale(-1, 1); ctx.drawImage(S, fi * S.fw, 0, S.fw, S.fh, -Math.round(S.fw * 0.8), -Math.round(S.fh / 2), S.fw, S.fh); ctx.restore(); }
        else { const tail = []; for (let k = 1; k <= 12; k++) { const Q = gpos(g, t - k * 0.022); if (Q) tail.push(Q); } krasue(this, ctx, P[0], P[1], vx, vy, t, al, tail); } }
      if (sprOK('gskull') && t > 3.9 && t < 4.25) { const S = root.__SPR.gskull, q = clamp((t - 3.9) / 0.35), e = q * q, x = lerp(TX - 95, TX - 4, e), y = lerp(TY - 56, TY - 14, e), fi = Math.floor(t * 16) % 3 + 1; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y, 40, 0.35 * q, 4); ctx.restore(); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = clamp(q * 3); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(1.25, 1.25); ctx.drawImage(S, fi * S.fw, 0, S.fw, S.fh, -Math.round(S.fw * 0.7), -Math.round(S.fh / 2), S.fw, S.fh); ctx.restore(); }
      // วิญญาณอาฆาต
      if (s.fin !== null) { const tau = t - s.fin;
        if (tau < 1.0 && sprOK('gskull')) { const S = root.__SPR.gskull, a = clamp(1 - tau / 0.9), fi = Math.min(S.n - 1, 2 + Math.floor(tau * 8) % 3); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, TX, TY - 14, 46, 0.4 * a, 3); ctx.restore(); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = a; const sc = 1.25 + tau * 0.35, gx = Math.round(TX + 14 + tau * 70), gy = Math.round(TY - 14 - tau * 6); ctx.translate(gx, gy); ctx.scale(sc, sc); ctx.drawImage(S, fi * S.fw, 0, S.fw, S.fh, -Math.round(S.fw * 0.7), -Math.round(S.fh / 2), S.fw, S.fh); ctx.restore(); }
        else if (tau < 1.0) { const a = Math.sin(clamp(tau / 1.0) * Math.PI), sy = TY - 44 - tau * 8, sc = 3.4 + tau * 0.8; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, TX, sy, 52, 0.5 * a, 3); ctx.restore();
          bmp(ctx, SKULL, TX, sy, sc, ch => ch === 'K' ? rgb(70, 8, 16, a) : rgb(240, 226, 255, 0.9 * a)); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, TX - sc * 1.6, sy - 1, 8, 0.9 * a, 3); this._glow(ctx, TX + sc * 1.6, sy - 1, 8, 0.9 * a, 3); ctx.restore(); }
        for (let k = 0; k < 8; k++) { const an = k / 8 * TAU + tau * 3, rr = 14 + tau * 46, x = TX + Math.cos(an) * rr, y = TY - 8 + Math.sin(an) * rr * 0.5 - tau * 14, a = clamp(1 - tau / 1.0); if (a > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y, 6, 0.4 * a, k % 2 ? 1 : 4); ctx.restore(); this._skull(ctx, TINY, x, y, a, 1, Math.sin(t * 20 + k)); } }
        if (t > s.fin + 0.15 && t < 5.3) { const a = clamp((t - s.fin - 0.15) / 0.2) * clamp((5.3 - t) / 0.3), by = TY - 26 - clamp((t - s.fin) / 0.4) * 5 + Math.sin(t * 5) * 0.8; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, TX, by, 11, 0.35 * a, 3); ctx.restore();
          bmp(ctx, SHIELD, TX, by, 1.4, ch => ch === 's' ? rgb(40, 20, 24, a) : (ch === 'c' ? rgb(255, 80, 70, a) : rgb(190, 202, 216, a))); } }
      for (const sh of s.shards) { const a = 1 - clamp((sh.age - sh.life * 0.6) / (sh.life * 0.4)); if (a <= 0) continue; ctx.save(); ctx.translate(Math.round(sh.x), Math.round(sh.y)); ctx.rotate(sh.rot); ctx.fillStyle = rgb(200, 212, 226, a); ctx.fillRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h); ctx.fillStyle = rgb(220, 70, 70, a); ctx.fillRect(-sh.w / 2, -sh.h / 2, 1, sh.h); ctx.restore(); } }
  });

  // =================================================================== b1 พลังกุมารทอง (บัฟ)
  V.register('kuman_buff', {
    name: 'พลังกุมารทอง บัฟ (V3 b1)', dur: 3.0, tint: '255,220,120', loop: true,
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 0.5) return 'RAISE'; if (t < 0.9) return 'RAISE2'; if (t < 1.3) return 'CAST2'; return 'IDLE'; },
    offset(t, o) { o.y = Math.round(Math.sin(t * 3) * 0.5); },
    init() { const s = this.s; kinit(this); s.S = [s.kx, FY]; s.kum.x = s.kx; s.kum.st = 'stand'; s.kum.t0 = -9; s.q = 0; s.ar = []; s.o0 = [0, 0]; s.orb = null; },
    update(dt, d, t) {
      const R = this.r, s = this.s, [hx, hy] = this.hand(), kx = s.S[0], ky = FY - 32, a = fade(this);
      s.q = clamp((t - 0.78) / 0.4) * a; const dimIn = clamp(t / 0.4) * (this.stopAt !== null ? a : 1); this.screenFx.dim = 0.22 * dimIn * (t < 1.4 ? 1 : 0.5); this.screenFx.skyDim = 0.25 * dimIn;
      if (t > 0.1 && t < 0.52) { const k = clamp((t - 0.1) / 0.42); this.rate('cg', 40 + 130 * k, d, () => { const an = R() * TAU, rr = 10 + R() * 16; this.parts.push({ x: hx + Math.cos(an) * rr, y: hy + Math.sin(an) * rr * 0.8, vx: -Math.cos(an) * rr * 4, vy: -Math.sin(an) * rr * 3.2, g: 0, age: 0, life: 0.25, k: 'f', r: 1 + R() * 1.5, pal: R() < 0.7 ? 0 : 2 }); }); s.cr = 2 + 6 * eo(k); }
      if (this.once('go', 0.52)) { s.o0 = [hx, hy]; s.orb = true; this._flash(0.3, 0.02, 2); this.ring(hx, hy, 2, 24, 0.8, 0.3, 2, 0); this.burst(hx, hy, 16, 90, 1.5, 3.4, 6, 0.45, 0); this.flare(hx, hy, 22, 0.2, 0); }
      if (s.orb && t > 0.52 && t < 0.78) { const q = clamp((t - 0.52) / 0.26), o = s.o0, mx = (o[0] + kx) / 2, my = Math.min(o[1], ky) - 18, u = 1 - q, x = u * u * o[0] + 2 * u * q * mx + q * q * kx, y = u * u * o[1] + 2 * u * q * my + q * q * ky; s.op = [x, y]; this.rate('ot', 140, d, () => this.puff(x + (R() - .5) * 3, y + (R() - .5) * 3, (R() - .5) * 14, (R() - .5) * 14, 1.2 + R() * 1.6, 0.35, 0, 'f', R() < 0.7 ? 0 : 2)); }
      if (this.once('imp', 0.78)) { s.orb = false; this._flash(0.7, 0.05, 4); this.flare(kx, ky, 56, 0.4, 0); this.flare(kx, ky, 34, 0.5, 2); this.ring(kx, FY - 1, 3, 54, 0.3, 0.6, 3, 0); this.ring(kx, FY - 1, 3, 36, 0.3, 0.7, 2, 2); this.ring(kx, ky, 3, 40, 0.8, 0.4, 2, 0); this.sparks(kx, ky, 40, 180, 40, 0); this.burst(kx, ky, 40, 120, 2, 4.8, 24, 0.8, 0); for (let i = 0; i < 24; i++) this.parts.push({ x: kx + (R() - .5) * 20, y: FY - 2, vx: (R() - .5) * 20, vy: -(40 + R() * 90), g: -14, age: 0, life: 0.9 + R() * 0.8, k: 'f', r: 1.6 + R() * 2.4, pal: R() < 0.6 ? 0 : 2 }); }
      if (t > 0.78 && t < 1.5) { this.rate('col', 80 * (1 - clamp((t - 0.78) / 0.72)), d, () => this.puff(kx + (R() - .5) * 14, FY - 2 - R() * 60, (R() - .5) * 6, -(30 + R() * 50), 1.4 + R() * 2, 0.5, -20, 'f', R() < 0.6 ? 0 : 2)); }
      const q = s.q; if (q > 0.02) {
        this.rate('lf', 20 * q, d, () => { const an = R() * TAU, rr = 6 + R() * 9; this.puff(kx + Math.cos(an) * rr, FY - 2 + Math.sin(an) * rr * 0.3, 0, -(20 + R() * 26), 1.2 + R() * 1.5, 0.8 + R() * 0.4, -6, 'f', R() < 0.6 ? 0 : 2); });
        this.rate('sp', 7 * q, d, () => this.parts.push({ x: kx + (R() - .5) * 22, y: ky + (R() - .5) * 24, vx: (R() - .5) * 10, vy: -(10 + R() * 16), g: 0, age: 0, life: 0.7, k: 's', r: 1, pal: 0 }));
        const cyc = Math.floor((t - 0.9) / 0.6); if (cyc >= 0 && this.once('ar' + cyc, 0.9 + cyc * 0.6)) s.ar.push({ x: kx + ((cyc % 2) ? 9 : -9) + (R() - .5) * 4, y: FY - 14, t0: t, k: cyc % 2 });
        const c2 = Math.floor((t - 0.78) / 1.2); if (c2 >= 0 && this.once('rp' + c2, 0.78 + c2 * 1.2 + 0.01) && q > 0.4) { this.ring(kx, FY - 1, 4, 34, 0.3, 0.9, 2, 0); this.ring(kx, FY - 1, 3, 24, 0.3, 0.7, 1, 2); } }
      s.ar = s.ar.filter(o => t - o.t0 < 1.3);
      if (hasK(this)) { s.bx0 = s.kx; kupdate(this, d); }
      if (t > FORM_T && this.stopAt === null) this.stop();
    },
    drawBack(ctx) { const t = this.t, s = this.s, kx = s.S[0], q = s.q, a = fade(this); if (t < 0.4) return;
      if (q > 0.02) { ctx.save();
        // ลายกนกบนพื้น
        circ(this, ctx, kx, FY - 1, 24 * q, 6.4 * q, q * 0.9, t * 0.8, 0, 2, 12); circ(this, ctx, kx, FY - 1, 14 * q, 3.8 * q, q * 0.8, -t * 1.4, 2, 0, 8);
        // รัศมีเปลวกนกหลังกุมาร
        const big = hasK(this), cy = FY - (big ? 40 : 27), R0 = big ? 30 : 17, spin = t * 0.6; ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, kx, cy, 30, 0.32 * q, 0);
        for (let k = 0; k < 18; k++) { const an = k / 18 * TAU + spin, L = (k % 2 ? 6 : 11) + Math.sin(t * 5 + k) * 1.2, c = Math.cos(an), sn = Math.sin(an); for (let u = 0; u < L; u++) { const w = u / L; this._px(ctx, kx + c * (R0 + 1 + u), cy + sn * (R0 + 1 + u) * 0.96, 0, Math.min(5, Math.floor(w * 4.5)), (1 - w * 0.7) * q * 0.9); if (k % 2 === 0 && u > 2 && u < L - 2) { this._px(ctx, kx + c * (R0 + 1 + u) - sn, cy + sn * (R0 + 1 + u) * 0.96 + c, 2, 2, (1 - w) * q * 0.7); } } }
        for (let k = 0; k < 64; k++) { const an = k / 64 * TAU; this._px(ctx, kx + Math.cos(an) * R0, cy + Math.sin(an) * R0 * 0.96, 0, k % 4 < 2 ? 1 : 2, q * 0.95); this._px(ctx, kx + Math.cos(an) * (R0 - 3), cy + Math.sin(an) * (R0 - 3) * 0.96, 2, 3, q * 0.6); }
        ctx.restore(); }
      if (t > 0.78 && t < 1.45) { const ba = 1 - clamp((t - 0.78) / 0.67); ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(0, 0, 0, FY); g.addColorStop(0, 'rgba(255,214,90,0)'); g.addColorStop(0.7, rgb(255, 224, 120, 0.5 * ba)); g.addColorStop(1, rgb(255, 250, 200, 0.7 * ba)); ctx.fillStyle = g; const bw = Math.round(11 * (0.5 + ba * 0.5)); ctx.fillRect(Math.round(kx - bw), 0, bw * 2, FY); ctx.restore(); }
      if ((!hasK(this) || t < 0.8) && this.showSummon) this._kumDraw(ctx, s.kum, t); },
    draw(ctx) { const t = this.t, s = this.s, kx = s.S[0], ky = FY - 32, q = s.q; ctx.save(); if (hasK(this)) { kback(this, ctx); kdraw(this, ctx); if (t > 0.9) { const rem = clamp(1 - (t - 0.9) / (FORM_T - 0.9)); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(138, 5, 50, 4); ctx.fillStyle = rgb(255, 214, 90, 0.95); ctx.fillRect(139, 6, Math.round(48 * rem), 2); } }
      if (t > 0.1 && t < 0.52) { const [hx, hy] = this.hand(), k = clamp((t - 0.1) / 0.42); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, hx, hy, 8 + 8 * k, 0.45 * k, 0); ctx.restore(); this._disc(ctx, hx, hy, 2 + 3 * k, 0.3, 1, 0); }
      if (s.orb && s.op) { const [x, y] = s.op; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y, 14, 0.6, 0); ctx.restore(); this._disc(ctx, x, y, 4.5, 0.5, 1, 0); this._disc(ctx, x, y, 2.5, 0.1, 1, 0); }
      if (q > 0.02) { const [hx, hy] = this.hand(), N = 22; // สายพลังจากไม้เท้าถึงกุมาร
        for (let k = 0; k <= N; k++) { const u = k / N, x = lerp(hx, kx, u), y = lerp(hy, ky, u) - Math.sin(u * Math.PI) * 6 + Math.sin(u * 10 - t * 12) * 1.2, bead = ((u * 3 - t * 1.2) % 1 + 1) % 1 < 0.12; this._px(ctx, x, y, 0, bead ? 0 : 3, (bead ? 0.95 : 0.35) * q); }
        for (const o of s.ar) { const age = t - o.t0, al = Math.sin(clamp(age / 1.3) * Math.PI) * q, y = o.y - age * 22; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, o.x, y, 6, 0.3 * al, o.k ? 1 : 0); ctx.restore(); bmp(ctx, ARROW, o.x, y, 1.2, () => o.k ? rgb(120, 235, 215, al) : rgb(255, 222, 110, al)); }
        for (let k = 0; k < 3; k++) { const an = t * 2.2 + k * 2.094, x = kx + Math.cos(an) * 17, y = FY - 14 + Math.sin(an) * 3.5 - Math.abs(Math.sin(t * 3 + k)) * 2, w = Math.max(1, Math.round(3 * Math.abs(Math.cos(t * 8 + k)))), vis = Math.sin(an) > -0.3 ? 1 : 0.5; ctx.fillStyle = rgb(255, 214, 90, q * vis); ctx.fillRect(Math.round(x - w / 2), Math.round(y - 1.5), w, 3); ctx.fillStyle = rgb(255, 250, 200, q * vis); ctx.fillRect(Math.round(x - w / 2), Math.round(y - 1.5), Math.max(1, w - 2), 1); }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, kx, FY - 18, 20, 0.22 * q * (0.8 + 0.2 * Math.sin(t * 5)), 0); ctx.restore(); }
      ctx.restore(); }
  });

  // =================================================================== s1 ผียักษ์ดูดเลือด
  const BONE = ['..w.w.w..', '.ww.www..', '.wwwwwww.', '..wwwww..', '...www...', '...wbw...', '...wbw...', '...bbb...'];
  function yaksha(f, ctx, x, y, t, al, mouth, arm, sc, rise) {
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(sc, sc); ctx.globalAlpha = al; ctx.imageSmoothingEnabled = false;
    const L = 34; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, 8, 2, 0, 8, 34); g.addColorStop(0, 'rgba(255,40,50,0.30)'); g.addColorStop(1, 'rgba(160,10,40,0)'); ctx.fillStyle = g; ctx.fillRect(-36, -28, 72, 72); ctx.restore();
    // ปีกหมอกดำ
    for (let w = -1; w <= 1; w += 2) for (let k = 0; k < 9; k++) { const u = k / 8, bx = -4 - u * 17 * 1, by = 4 - Math.sin(u * 2.4) * 10 + Math.sin(t * 4 + k * 0.7 + w) * 2.5 * (0.4 + u) + (w > 0 ? 3 : 0); const hh = 16 * (1 - u * 0.5); for (let j = 0; j < hh; j++) { const a2 = (1 - u * 0.6) * 0.5 * (1 - j / hh); ctx.fillStyle = rgb(96 + 60 * (1 - j / hh), 14, 52, Math.min(1, a2 * 1.5) * (w > 0 ? 0.75 : 1)); ctx.fillRect(Math.round(bx - u * 2), Math.round(by + j * 1), 2, 1); } }
    // ลำตัว/ผ้าคลุมเรียวลงเป็นหาง
    for (let j = 0; j < L; j++) { const u = j / L, cxo = -u * 5 + Math.sin(t * 3.4 + j * 0.28) * (1 + u * 4), hw = 11 * Math.pow(1 - u, 0.7) + (j < 7 ? 4 : 0) + 2; for (let i = -hw; i <= hw; i++) { const e = Math.abs(i) / hw, r0 = 120 + 95 * (1 - e) * (1 - u) + (i > 0 ? 14 : 0), a2 = (1 - u * 0.6) * 0.96; ctx.fillStyle = e > 0.82 ? rgb(255, 92, 112, a2) : rgb(r0, 22 + 34 * (1 - e) * (1 - u), 46 + 30 * (1 - u), a2); ctx.fillRect(Math.round(cxo + i), 9 + j, 1, 1); } }
    for (let j = 6; j < L; j += 4) { ctx.fillStyle = rgb(255, 70, 80, 0.5 * (1 - j / L)); ctx.fillRect(Math.round(-j * 0.15 + Math.sin(t * 3.4 + j * 0.28) * (1 + j / L * 4)), 9 + j, 1, 1); }
    // แขนเรียว+กรงเล็บ ยื่นไปหน้า (arm 0..1)
    for (let s2 = 0; s2 < 2; s2++) { const sx = 4 + s2 * -2, sy = 11, ex = sx + 6 + arm * (s2 ? 13 : 17), ey = sy + 4 - arm * (s2 ? 6 : 9) + Math.sin(t * 5 + s2) * 1; const dk = s2 ? 0.7 : 1; const n = Math.ceil(Math.hypot(ex - sx, ey - sy)); for (let k = 0; k <= n; k++) { const u = k / n, px = lerp(sx, ex, u), py = lerp(sy, ey, u) + Math.sin(u * 3.14) * 3; ctx.fillStyle = rgb(170 * dk, 180 * dk, 168 * dk, 0.95); ctx.fillRect(Math.round(px), Math.round(py), 1, 2); }
      for (let c = -1; c <= 1; c++) for (let k = 0; k < 5; k++) { ctx.fillStyle = k > 2 ? rgb(255, 250, 230, 1) : rgb(210 * dk, 205 * dk, 190 * dk, 1); ctx.fillRect(Math.round(ex + k * 0.9 + 1), Math.round(ey + c * 2 + k * c * 0.5), 1, 1); } }
    // ผมยาวสยาย
    for (let k = 0; k < 14; k++) { const a0 = 3.14 + (k - 6.5) * 0.12, len = 14 + (k * 5) % 9; for (let u = 4; u < len; u++) { const px = Math.cos(a0) * u + Math.sin(t * 4 + k + u * 0.3) * (u * 0.12), py = Math.sin(a0) * u * 0.8 + u * 0.35; ctx.fillStyle = u > len - 3 ? rgb(60, 14, 44, 0.8) : rgb(18, 6, 22, 0.95); ctx.fillRect(Math.round(px - 1), Math.round(py - 2), 1, 1); } }
    // หัว
    for (let j = -7; j <= 8; j++) for (let i = -6; i <= 6; i++) { const e = (i * i) / 36 + (j * j) / 56; if (e > 1) continue; const sh = Math.round(e * 55) + (j > 3 ? 12 : 0); ctx.fillStyle = rgb(188 - sh, 200 - sh, 186 - sh, 1); ctx.fillRect(i, j - 1, 1, 1); }
    // เขา
    for (let k = 0; k < 6; k++) { ctx.fillStyle = k > 3 ? rgb(255, 240, 200, 1) : rgb(120, 40, 40, 1); ctx.fillRect(-4 - Math.floor(k * 0.3), -9 - k, 2, 1); ctx.fillRect(3 + Math.floor(k * 0.3), -9 - k, 2, 1); }
    // ตาเรืองแดง
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const eg = ctx.createRadialGradient(0, -3, 0, 0, -3, 12); eg.addColorStop(0, 'rgba(255,60,50,0.4)'); eg.addColorStop(1, 'rgba(255,60,50,0)'); ctx.fillStyle = eg; ctx.fillRect(-12, -15, 24, 24); ctx.restore();
    for (const ex of [-3.5, 2.5]) { ctx.fillStyle = rgb(255, 60, 50, 1); ctx.fillRect(Math.round(ex), -4, 3, 2); ctx.fillStyle = rgb(255, 240, 180, 1); ctx.fillRect(Math.round(ex) + 1, -4, 1, 1); ctx.fillStyle = rgb(30, 4, 14, 1); ctx.fillRect(Math.round(ex) - 1, -6, 5, 1); }
    // ปาก + เขี้ยว
    const mh = 2 + Math.round(mouth * 5); ctx.fillStyle = rgb(70, 6, 18, 1); ctx.fillRect(-4, 2, 9, mh); ctx.fillStyle = rgb(190, 20, 40, 1); ctx.fillRect(-3, 2 + mh - 1, 7, 1);
    ctx.fillStyle = rgb(255, 250, 235, 1); for (const fx of [-4, 4]) ctx.fillRect(fx, 2, 1, 3 + Math.round(mouth * 3)); for (let i = -2; i <= 2; i += 2) ctx.fillRect(i, 2, 1, 1);
    ctx.restore(); }
  V.register('blood_yaksha', {
    name: 'เรียกผียักษ์ดูดเลือด (V3 s1)', dur: 4.8, tint: '255,70,80', loop: true, ownDim: true,
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 0.5) return 'LOW'; if (t < 1.3) return 'LOW2'; return 'IDLE'; },
    offset(t, o) { if (t > 0.5 && t < 0.8) o.y = Math.round(1.4 * Math.sin(Math.PI * clamp((t - 0.5) / 0.3))); },
    init() { const s = this.s; s.S = [CX - 38, FY - 1]; s.y = { x: CX - 38, y: FY + 40, mo: 0, arm: 0 }; s.orbs = []; s.hands = []; const R = this.r; for (let i = 0; i < 6; i++) s.hands.push({ a: i / 6 * TAU + 0.4, t0: 0.55 + i * 0.07 }); s.heal = 0; },
    update(dt, d, t) {
      const R = this.r, s = this.s, [hx, hy] = this.hand(), a = fade(this), Sx = s.S[0], HOME = [Sx - 6, FY - 50];
      const rit = clamp((t - 0.1) / 0.5) * (1 - clamp((t - 2.4) / 1.2) * 0.65); this.screenFx.dim = 0.4 * rit * a; this.screenFx.skyDim = 0.45 * rit * a;
      if (t > 0.1 && t < 0.5) { const k = clamp((t - 0.1) / 0.4); this.rate('cg', 40 + 120 * k, d, () => { const an = R() * TAU, rr = 10 + R() * 14; this.parts.push({ x: hx + Math.cos(an) * rr, y: hy + Math.sin(an) * rr * 0.8, vx: -Math.cos(an) * rr * 4, vy: -Math.sin(an) * rr * 3.2, g: 0, age: 0, life: 0.25, k: 'f', r: 1 + R() * 1.5, pal: R() < 0.6 ? 3 : 4 }); }); }
      if (this.once('slam', 0.5)) { this._flash(0.5, 0.05, 5); this.ring(hx, FY - 1, 2, 30, 0.3, 0.4, 2, 3); this.ring(Sx, FY - 1, 3, 54, 0.3, 0.8, 3, 3); this.ring(Sx, FY - 1, 3, 38, 0.3, 0.9, 2, 0); this.sparks(Sx, FY - 2, 30, 150, 36, 3); this.glyphs(Sx, FY - 6, 14, 44, 3); this.skulls(Sx, FY - 8, 4, 3, 36); }
      s.hands.forEach((h, i) => { if (this.once('bh' + i, h.t0)) { const x = Sx + Math.cos(h.a) * 24, y = FY - 1 + Math.sin(h.a) * 5; this.burst(x, y - 3, 10, 50, 1.4, 3, 20, 0.5, 3); this.sparks(x, y, 8, 80, 20, 3); this.ring(x, y, 2, 12, 0.3, 0.3, 1, 3); } });
      if (this.once('chest', 0.5)) { this._flash(0.6, 0.06, 6); this.ring(CX, FY - 30, 2, 36, 0.8, 0.5, 3, 3); this.ring(CX, FY - 30, 2, 22, 0.8, 0.6, 2, 0); this.burst(CX, FY - 30, 22, 90, 1.6, 4, 20, 0.7, 3); this.sparks(CX, FY - 30, 20, 120, 10, 3); }
      if (t > 0.5 && t < 1.9) this.rate('soul', 90, d, () => { const q = clamp((t - 0.5) / 1.3), x0 = CX - 4 + (R() - .5) * 8, y0 = FY - 30 + (R() - .5) * 10, x1 = lerp(CX - 4, HOME[0], eo(q)), y1 = lerp(FY - 30, HOME[1], eo(q)); this.parts.push({ x: x0, y: y0, vx: (x1 - x0) * 3.5 + (R() - .5) * 40, vy: (y1 - y0) * 3.5 + (R() - .5) * 40 - 10, g: 0, age: 0, life: 0.35, k: 's', r: 1, pal: R() < 0.6 ? 3 : 0 }); });
      if (t > 0.5 && t < 1.9) this.rate('bm', 50, d, () => this.smoke(Sx + (R() - .5) * 40, FY - 1, 1, R() < 0.5 ? 3 : 5, 6, 16 + R() * 16, 1.2));
      if (t > 0.9 && t < 1.9) this.shAmp = Math.max(this.shAmp, 1.5);
      if (this.once('roar', 1.8)) { this._flash(1, 0.08, 9); this.ring(Sx, FY - 30, 3, 90, 0.7, 0.6, 3, 3); this.ring(Sx, FY - 30, 3, 60, 0.7, 0.7, 2, 0); this.ring(Sx, FY - 1, 3, 78, 0.3, 0.7, 3, 3); this.flare(Sx, FY - 40, 60, 0.4, 3); this.burst(Sx, FY - 40, 40, 150, 2, 5, 20, 0.8, 3); this.sparks(Sx, FY - 40, 50, 220, 40, 3); this.smoke(Sx, FY - 20, 20, 5, 40, 30, 1.4);
        for (let i = 0; i < 50; i++) this.parts.push({ x: Sx + (R() - .5) * 120, y: -4 - R() * 20, vx: (R() - .5) * 10, vy: 80 + R() * 80, g: 60, age: 0, life: 0.7 + R() * 0.5, k: 's', r: 1, pal: 3 }); }
      // ตำแหน่งผียักษ์: ผุด → ลอยเฝ้า → พุ่งกัด
      const Y = s.y; let tx = HOME[0], ty = HOME[1] + Math.sin(t * 2.4) * 2.2, mo = 0, arm = 0.15 + Math.sin(t * 2) * 0.05, ap = a;
      if (t < 1.8) { const rq = eo(clamp((t - 0.55) / 1.25)); ty = lerp(FY - 30, HOME[1], rq); tx = lerp(CX - 4, HOME[0], rq); mo = t > 1.6 ? 1 : 0; arm = 0.1; ap = clamp((t - 0.55) / 0.35) * a * (0.5 + 0.5 * rq); s.sc = 0.35 + 0.65 * rq; } else s.sc = 1;
      const T0 = 2.4, PER = 2.6, cyc = Math.floor((t - T0) / PER); const D = [this.TX - 20, this.TY - 6];
      if (cyc >= 0) { const tc = t - T0 - cyc * PER;
        if (tc < 0.3) { const q = eio(clamp(tc / 0.3)); tx = lerp(HOME[0], D[0], q); ty = lerp(HOME[1], D[1], q) - Math.sin(q * Math.PI) * 8; mo = clamp((tc - 0.14) / 0.14); arm = 0.2 + 0.8 * q; }
        else if (tc < 0.85) { tx = D[0] + Math.sin(tc * 30) * 0.8; ty = D[1] + Math.sin(tc * 24) * 0.8; mo = 0.3 + 0.4 * Math.abs(Math.sin(tc * 14)); arm = 1; }
        else if (tc < 1.2) { const q = eio(clamp((tc - 0.85) / 0.35)); tx = lerp(D[0], HOME[0], q); ty = lerp(D[1], HOME[1], q); mo = 0; arm = 1 - q * 0.8; }
        const bt = T0 + cyc * PER + 0.3;
        if (this.once('bt' + cyc, bt)) { const e = { skill: 'blood_yaksha', index: 0, x: this.TX - CX, y: FY - this.TY, power: 1, t: this.t, drain: 0.5 }; this.hits.push(e); if (this.onHit) this.onHit(e);
          this._flash(0.5, 0.05, 4); this.flare(this.TX, this.TY, 30, 0.2, 3); this.ring(this.TX, this.TY, 2, 28, 0.8, 0.35, 2, 3); this.sparks(this.TX, this.TY, 30, 150, 30, 3); this.burst(this.TX, this.TY, 22, 90, 1.6, 3.8, 10, 0.6, 3); this.burst(this.TX, this.TY, 10, 60, 1.2, 2.6, 16, 0.6, 4); }
        if (tc > 0.3 && tc < 0.85) { this.rate('dr', 70, d, () => { s.orbs.push({ t0: t, f: [this.TX + (R() - .5) * 6, this.TY + (R() - .5) * 12], j: R() }); }); }
      }
      let yfi = 0, yrow = 0; if (cyc >= 0) { const tc2 = t - T0 - cyc * PER; if (tc2 < 0.3) { yrow = 1; yfi = Math.min(3, Math.floor(tc2 / 0.3 * 4)); } else if (tc2 < 0.85) { yrow = 1; yfi = 4 + Math.min(6, Math.floor((tc2 - 0.3) / 0.55 * 7)); } else yfi = Math.floor(t * 10) % 11; } else yfi = Math.floor(t * 10) % 11;
      Y.row = yrow;
      Y.fi = yfi;
      Y.x = tx; Y.y = ty; Y.mo = mo; Y.arm = arm; Y.al = ap;
      // เม็ดเลือดไหลเป้า → ปากผียักษ์ → ตัวเรา
      const C = [CX, FY - 22]; const _YS = this.assets && (this.assets.yaksha8 || this.assets.yaksha), MXo = _YS ? 24 : 8, MYo = _YS ? -4 : 2;
      for (const o of s.orbs) { const age = t - o.t0; if (age < 0.2) { const q = age / 0.2, mx = Y.x + MXo, my = Y.y + MYo; o.x = lerp(o.f[0], mx, eo(q)); o.y = lerp(o.f[1], my, eo(q)) - Math.sin(q * Math.PI) * 4; o.st = 1; } else if (age < 0.7) { const q = (age - 0.2) / 0.5, x0 = Y.x + MXo, y0 = Y.y + MYo, mx = (x0 + C[0]) / 2, my = Math.min(y0, C[1]) - 16 - o.j * 10, u = 1 - q; o.x = u * u * x0 + 2 * u * q * mx + q * q * C[0]; o.y = u * u * y0 + 2 * u * q * my + q * q * C[1]; o.st = 2; } else { if (!o.done) { o.done = true; if (!s.hl || t - s.hl > 0.5) { s.hl = t; this.ring(CX, FY - 22, 2, 26, 0.9, 0.5, 2, 3); this.ring(CX, FY - 1, 3, 30, 0.3, 0.6, 2, 3); this.flare(CX, FY - 22, 26, 0.25, 3); this.flare(CX, FY - 22, 18, 0.35, 0); for (let k = 0; k < 5; k++) this.glyphs(CX + (R() - .5) * 20, FY - 16 - R() * 10, 1, 10, 3); this.burst(CX, FY - 22, 18, 60, 1.4, 3, 20, 0.7, 3); s.heal = t; } this.burst(C[0], C[1], 2, 30, 1, 2, 10, 0.4, 3); } } if (o.st && R() < 0.5) this.puff(o.x, o.y, (R() - .5) * 8, (R() - .5) * 8, 1 + R() * 1.2, 0.3, 0, 'f', R() < 0.7 ? 3 : 4); }
      s.orbs = s.orbs.filter(o => t - o.t0 < 0.75);
      if (t > 1.8) { this.rate('sw', 26 * a, d, () => this.parts.push({ x: Y.x - 8 + (R() - .5) * 14, y: Y.y - 6 + R() * 24, vx: -(14 + R() * 18), vy: -(6 + R() * 12), g: -2, age: 0, life: 0.8, k: 'm', r: 1.5 + R() * 2, pal: R() < 0.5 ? 3 : 5 })); this.rate('ys', 46 * a, d, () => this.parts.push({ x: Y.x - 4 + (R() - .5) * 18, y: Y.y + 22 + R() * 14, vx: -(6 + R() * 10), vy: (R() - .5) * 10, g: -4, age: 0, life: 0.9, k: 'm', r: 2.5 + R() * 2.5, pal: R() < 0.5 ? 5 : 4 })); this.rate('yb', 5 * a, d, () => this.parts.push({ x: Y.x + (R() - .5) * 14, y: Y.y + 14 + R() * 12, vx: 0, vy: 28 + R() * 20, g: 30, age: 0, life: 0.6, k: 's', r: 1, pal: 3 })); }
    },
    drawBack(ctx) { const t = this.t, s = this.s, Sx = s.S[0], a = fade(this); if (t < 0.45) return; const q = eo(clamp((t - 0.45) / 0.5)) * a * (t > 2.4 ? 0.55 : 1); ctx.save();
      circ(this, ctx, Sx, FY - 1, 30 * q, 8 * q, q, t * 0.6, 3, 0, 14); circ(this, ctx, Sx, FY - 1, 18 * q, 5 * q, q * 0.8, -t * 1.1, 4, 3, 8);
      ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, Sx, FY - 1, 40, 0.2 * q, 3); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, this.W, FY + 2); ctx.clip();
      for (const h of s.hands) { const tau = t - h.t0; if (tau < 0) continue; const x = Sx + Math.cos(h.a) * 24, rise = eo(clamp(tau / 0.3)), al = a * (t > 2.2 ? clamp(1 - (t - 2.2) / 0.5) : 1); if (al <= 0.02) continue; bmp(ctx, BONE, x, FY + 6 - rise * 9 + Math.sin(t * 4 + h.a) * 0.6, 1.1, ch => ch === 'w' ? rgb(230, 220, 196, al) : rgb(130, 110, 90, al)); }
      ctx.restore(); },
    draw(ctx) { const t = this.t, s = this.s, Y = s.y; if (t < 0.55) return; ctx.save();
      { // สายวิญญาณไหลออกจากอกหมอผีไปหาผียักษ์ (ริบบิ้นพลิ้ว 3 เส้น + ประกายสีขาว-แดง)
        const a0 = fade(this), e = (t < 1.8 ? 1 : 0.55 + 0.15 * Math.sin(t * 4)) * a0 * clamp((t - 0.55) / 0.25), cx0 = CX - 2, cy0 = FY - 30, tx0 = Y.x - 4, ty0 = Y.y + 6;
        if (e > 0.02) { ctx.save(); for (let k = 0; k < 3; k++) { const N = 34, ph = k * 2.1, amp = (7 + k * 3) * (t < 1.8 ? 1.3 : 0.8); for (let i = 0; i <= N; i++) { const u = i / N, w = Math.sin(u * Math.PI), x = lerp(cx0, tx0, u) + Math.sin(u * 8 - t * 5 + ph) * amp * w * 0.35, y = lerp(cy0, ty0, u) + Math.sin(u * 6 - t * 4.2 + ph) * amp * w - Math.sin(u * Math.PI) * 6; const al = e * (0.35 + 0.65 * w) * (1 - k * 0.2); ctx.fillStyle = k === 0 ? rgb(255, 90, 110, Math.min(1, al * 1.3)) : rgb(200, 30, 60, Math.min(1, al * 1.1)); ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, k === 0 ? 3 : 2, k === 0 ? 3 : 2); if (k === 0 && i % 3 === 0) { ctx.fillStyle = rgb(255, 235, 235, al * 0.9); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); } if (i % 6 === 2) { ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y, 5, 0.22 * al, 3); ctx.globalCompositeOperation = 'source-over'; } } } ctx.restore(); }
      }
      const YB = this.assets && this.assets.yaksha8, YS = this.assets && this.assets.yaksha;
      if (YB && YB.complete && YB.naturalWidth) { const al = Y.al === undefined ? 1 : Y.al, fw = YB.naturalWidth / 11, H2 = YB.naturalHeight / 2, fi = Y.fi || 0, row = Y.row || 0, bite = row === 1 && fi >= 4 ? 1 : 0;
        const sc = s.sc === undefined ? 1 : s.sc, oc = this._yoc || (this._yoc = document.createElement('canvas')), og = oc.getContext('2d'); oc.width = fw; oc.height = H2; og.imageSmoothingEnabled = false; og.clearRect(0, 0, fw, H2); og.drawImage(YB, fi * fw, row * H2, fw, H2, 0, 0, fw, H2);
        og.globalCompositeOperation = 'destination-in'; const gr = og.createLinearGradient(0, 0, 0, H2); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.5, 'rgba(0,0,0,1)'); gr.addColorStop(0.68, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.86, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); og.fillStyle = gr; og.fillRect(0, 0, fw, H2); og.globalCompositeOperation = 'source-over';
        const W3 = Math.round(fw * sc), H3 = Math.round(H2 * sc), ex = Math.round(Y.x - W3 / 2), ey = Math.round(Y.y + 10 - H3 / 2 + Math.sin(t * 3) * 1.5), fl = 0.92 + 0.06 * Math.sin(t * 7);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, Y.x, Y.y + 4, 40 * sc, 0.3 * al, 3); ctx.restore();
        ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = al * fl; ctx.drawImage(oc, 0, 0, fw, H2, ex, ey, W3, H3);
        og.globalCompositeOperation = 'source-atop'; og.fillStyle = 'rgba(255,40,70,1)'; og.fillRect(0, 0, fw, H2); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * (bite ? 0.25 : 0.1); ctx.drawImage(oc, 0, 0, fw, H2, ex, ey, W3, H3); ctx.restore(); }
      else if (YS && YS.complete && YS.naturalWidth) { const al = Y.al === undefined ? 1 : Y.al, W2 = YS.naturalWidth, H2 = YS.naturalHeight, bite = Y.arm > 0.9 ? 1 : 0, sh = bite ? Math.round(Math.sin(t * 60) * 1) : 0, pul = Math.round(Math.sin(t * 3) * 1);
        ctx.save(); ctx.globalAlpha = al; ctx.imageSmoothingEnabled = false; ctx.drawImage(YS, Math.round(Y.x - W2 / 2 + sh), Math.round(Y.y + 14 - H2 / 2 + pul)); if (bite) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * 0.28; ctx.drawImage(YS, Math.round(Y.x - W2 / 2 + sh), Math.round(Y.y + 14 - H2 / 2 + pul)); } ctx.restore(); }
      else yaksha(this, ctx, Y.x, Y.y, t, Y.al === undefined ? 1 : Y.al, Y.mo, Y.arm, 1, 0);
      ctx.restore();
      // เม็ดเลือด
      for (const o of s.orbs) { if (!o.st) continue; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, o.x, o.y, 6, 0.55, 3); ctx.restore(); this._disc(ctx, o.x, o.y, 1.9, 0.3, 1, 3); this._px(ctx, o.x, o.y, 0, 0, 1); }
      // สายโลหิตเชื่อมผียักษ์-ตัวเรา
      if (t > 1.9) { const a = fade(this), N = 20, YSp = this.assets && (this.assets.yaksha8 || this.assets.yaksha), x0 = Y.x + 6, y0 = Y.y + (YSp ? 4 : 14); for (let k = 0; k <= N; k++) { const u = k / N, x = lerp(x0, CX, u), y = lerp(y0, FY - 22, u) + Math.sin(u * 9 - t * 6) * 2 + Math.sin(u * Math.PI) * 4; this._px(ctx, x, y, 3, 2, 0.25 * a); } }
      if (s.heal && t - s.heal < 0.7) { const q = (t - s.heal) / 0.7; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, CX, FY - 22, 24, 0.4 * (1 - q), 3); ctx.restore(); ctx.fillStyle = rgb(255, 120, 130, 1 - q); const cy = FY - 40 - q * 14; ctx.fillRect(CX - 1, cy - 3, 3, 9); ctx.fillRect(CX - 4, cy, 9, 3); }
    }
  });

  // =================================================================== กุมารทองล่ำ (อัปเกรดจากบัฟกุมารทอง)
  // หมัดสลับ 3 ฮิต · ฮิตที่ 3 ปล่อยคลื่นเต่าทองไกล · ใช้ assets.kmx (Image) + assets.kmxMeta · เอฟเฟกต์วาดด้วยโค้ดทั้งหมด
  // ใช้ได้ 2 ที่: สกิล 'kuman_fist' (เดโมเดี่ยว) และ 'kuman_buff' (บัฟ -> กุมารกลายเป็นตัวล่ำ แล้วต่อยวนเป็นรอบๆ รอบละ 2.7 วิ)
  const KZ = 1, CYC = 2.7, T0 = 1.5, FORM_T = 30; // ร่างล่ำจากบัฟ V3 อยู่ได้ 30 วินาที
  const hasK = f => !!(f.assets && f.assets.kmx && f.assets.kmxMeta);
  function kmxFrame(c) { // เวลาในคอมโบ c (1.0 = เริ่มหมัด 1) -> [row,frame,alpha,clipQ]
    if (c < 0.4) return null;
    if (c < 0.8) return ['idle', 0, 1, eo((c - 0.4) / 0.4)];
    if (c < 1.0) return ['idle', Math.floor(c * 6) % 3, 1, 1];
    if (c < 1.45) return ['h1', Math.min(4, Math.floor((c - 1.0) / 0.45 * 5)), 1, 1];
    if (c < 1.5) return ['idle', 0, 1, 1];
    if (c < 1.95) return ['h2', Math.min(4, Math.floor((c - 1.5) / 0.45 * 5)), 1, 1];
    if (c < 2.05) return ['idle', 0, 1, 1];
    if (c < 2.25) return ['h3', 0, 1, 1]; if (c < 2.42) return ['h3', 1, 1, 1]; if (c < 2.6) return ['h3', 2, 1, 1];
    if (c < 2.7) return ['h3', 3, 1, 1]; if (c < 2.95) return ['h3', 4, 1, 1]; if (c < 3.7) return ['h3', 5, 1, 1];
    if (c < 4.2) return ['idle', Math.floor(c * 6) % 3, 1 - (c - 3.7) / 0.5, 1];
    return null;
  }
  // คอมโบปัจจุบัน {c,off,cyc}: fist = ตามเวลา · buff = วนรอบ CYC เริ่ม T0
  function cmb(f) { if (f.skill === 'kuman_fist') return { c: f.t, off: 0, cyc: 0 }; if (f.t < T0) return null; const cyc = Math.floor((f.t - T0) / CYC), off = T0 - 1.0 + CYC * cyc; return { c: f.t - off, off, cyc }; }
  function kFrame(f) { const t = f.t;
    if (f.skill === 'kuman_fist') return kmxFrame(t);
    if (t < 0.78) return null; if (t < 1.2) return ['idle', 0, 1, eo((t - 0.78) / 0.42)]; if (t < T0) return ['idle', Math.floor(t * 6) % 3, 1, 1];
    const k = cmb(f), F = kmxFrame(k.c); if (!F) return null; return [F[0], F[1], fade(f), F[3]]; }
  function kfist(f) { const A = f.assets, M = A && A.kmxMeta, s = f.s, F = kFrame(f); if (!F || !M) return [s.kx + 20, FY - 24]; const h = M.info[F[0]].hands[F[1]]; return [s.kx + (h[0] - M.cx) * KZ, FY - (M.feet - h[1]) * KZ]; }
  const bLen = f => Math.max(24, CX + f.reach - f.s.bx); // ระยะคลื่น = reach ของเกม (ปลายคลื่นไม่เกิน CX+reach)
  function kinit(f) { const s = f.s; s.kx = Math.max(CX + 42, f.TX - 4); s.bm = 0; s.bx = 0; s.by = 0; }
  // เอฟเฟกต์ฝั่ง update ของคอมโบ (ต่อยสลับ + ชาร์จ + ปล่อยคลื่น + ฮิตเป้า)
  function kupdate(f, d) {
    const k = cmb(f); if (!k) { f.s.bm = 0; return; } const { c, off, cyc } = k, R = f.r, s = f.s, kx = s.kx, [fx, fy] = kfist(f), q = n => n + cyc, ab = x => off + x;
    [[1.27, 0], [1.8, 1]].forEach(([ht, i]) => { if (f.once(q('h' + i), ab(ht))) { const x = f.TX, y = f.TY; f._hit(i, x, y, 0.6); f._flash(0.35, 0.03, 3); f.flare(x, y, 30, 0.2, 0); f.ring(x, y, 2, 24, 0.5, 0.35, 2, 0); f.burst(x, y, 16, 110, 1.4, 3.4, 8, 0.45, i ? 2 : 0); } });
    if (c > 1.2 && c < 1.4 || c > 1.72 && c < 1.9) f.rate(q('gf'), 90, d, () => f.parts.push({ x: fx + (R() - .5) * 4, y: fy + (R() - .5) * 4, vx: (R() - .5) * 40, vy: (R() - .5) * 40, g: 0, age: 0, life: 0.3, k: 's', r: 1, pal: 0 }));
    if (c > 2.05 && c < 2.62) { const u = clamp((c - 2.05) / 0.57); f.rate(q('cg'), 40 + 170 * u, d, () => { const an = R() * TAU, rr = 10 + R() * 22; f.parts.push({ x: fx + Math.cos(an) * rr, y: fy + Math.sin(an) * rr * 0.8, vx: -Math.cos(an) * rr * 4.4, vy: -Math.sin(an) * rr * 3.5, g: 0, age: 0, life: 0.22 + R() * 0.12, k: 's', r: 1, pal: R() < 0.5 ? 0 : 2 }); }); }
    if (f.once(q('rl'), ab(2.62))) { s.bx = fx; s.by = fy; f._flash(0.8, 0.08, 7); f.flare(fx, fy, 46, 0.35, 0); f.flare(fx, fy, 26, 0.45, 2, false); f.ring(fx, fy, 2, 34, 0.9, 0.35, 3, 0); f.burst(fx, fy, 30, 150, 1.5, 4, 4, 0.5, 0); f.ring(kx, FY - 1, 3, 52, 0.3, 0.55, 3, 0); }
    const bt = c - 2.62; s.bm = bt < 0 ? 0 : bt < 0.12 ? bt / 0.12 : bt < 0.78 ? 1 : Math.max(0, 1 - (bt - 0.78) / 0.35);
    if (bt > 0 && s.bm > 0.05) { s.by = fy; f.rate(q('bp'), 120 * s.bm, d, () => { const x = s.bx + 6 + R() * Math.max(10, bLen(f) - 8), y = s.by + (R() - .5) * 18 * s.bm; f.parts.push({ x, y, vx: 40 + R() * 60, vy: (R() - .5) * 24, g: 0, age: 0, life: 0.3 + R() * 0.3, k: 's', r: R() < 0.3 ? 2 : 1, pal: R() < 0.5 ? 0 : 2 }); }); f.rate(q('bq'), 22 * s.bm, d, () => f.puff(s.bx + 8 + R() * Math.max(10, bLen(f) - 12), s.by + (R() - .5) * 16, 20 + R() * 40, (R() - .5) * 14 - 10, 1.4 + R() * 2, 0.5, -10, 'f', R() < 0.6 ? 0 : 2)); }
    f._T().forEach((T, i) => { const tx = T.x, inR = c >= 2.62 && tx >= s.bx - 8 && tx <= s.bx + bLen(f) + 6 && Math.abs(T.y - s.by) <= 18; if (inR && f.once(q('bh' + i), ab(2.74 + Math.max(0, tx - s.bx0) / 260))) { f._hit(2 + i, T.x, T.y, 1.4); f._flash(0.5, 0.05, 4); f.flare(T.x, T.y, 52, 0.4, 0); f.flare(T.x, T.y, 30, 0.5, 2); f.ring(T.x, T.y, 2, 40, 0.5, 0.5, 3, 0); f.ring(T.x, FY - 1, 3, 34, 0.3, 0.6, 2, 2); f.burst(T.x, T.y, 28, 150, 1.6, 4, 10, 0.6, 0); } });
  }
  function kback(f, ctx) { const t = f.t, A = f.assets, M = A.kmxMeta, s = f.s, kx = s.kx, F = kFrame(f); if (!F) return;
    const C = M.cell, W = Math.round(C * KZ), dx = Math.round(kx - M.cx * KZ), dy = Math.round(FY - M.feet * KZ), ri = M.rows.indexOf(F[0]);
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = Math.max(0, F[2]); const bh = Math.round(W * F[3]);
    ctx.globalCompositeOperation = 'lighter'; f._glow(ctx, kx, FY - 38, 40, 0.28 * F[2] * (0.8 + 0.2 * Math.sin(t * 7)), 0); ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(A.kmx, F[1] * C, ri * C + C * (1 - F[3]), C, C * F[3], dx, dy + W - bh, W, bh); ctx.restore(); }
  function kdraw(f, ctx) {
    const k = cmb(f); if (!k) return; const { c } = k, s = f.s, [fx, fy] = kfist(f); ctx.save();
    const glowOn = (c > 1.2 && c < 1.42) ? clamp(1 - Math.abs(c - 1.3) / 0.12) : (c > 1.72 && c < 1.92) ? clamp(1 - Math.abs(c - 1.82) / 0.12) : 0;
    if (glowOn > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; f._glow(ctx, fx, fy, 14, 0.7 * glowOn, 0); f._glow(ctx, fx, fy, 7, 0.9 * glowOn, 2); ctx.restore(); f._disc(ctx, fx, fy, 3, 0.3, glowOn, 0); for (let n = 1; n < 6; n++) f._px(ctx, fx - n * 3, fy + (n % 2 ? 0 : 1), 0, 1 + (n > 3 ? 1 : 0), glowOn * (1 - n / 6)); }
    if (c > 2.05 && c < 2.66) { const u = clamp((c - 2.05) / 0.57); ctx.save(); ctx.globalCompositeOperation = 'lighter'; f._glow(ctx, fx - 2, fy, 8 + 14 * u, 0.5 * u, 0); f._glow(ctx, fx - 2, fy, 5 + 6 * u, 0.7 * u, 2); ctx.restore(); f._disc(ctx, fx - 2, fy, 2 + 5 * u, 0.25, 1, 0); f._disc(ctx, fx - 2, fy, 1 + 3 * u, 0.05, 1, 0); }
    if (s.bm > 0.02) { const m = s.bm, x0 = Math.round(s.bx), y0 = Math.round(s.by), L = Math.round(bLen(f)), th = 28 * m * (1 + 0.08 * Math.sin(f.t * 60));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const lay = [[th * 1.9, 'rgba(255,150,40,0.18)'], [th * 1.45, 'rgba(255,190,60,0.32)'], [th, 'rgba(255,224,110,0.7)'], [th * 0.62, 'rgba(255,244,190,0.9)'], [th * 0.32, 'rgba(255,255,245,1)']];
      const grow = Math.min(L, (c - 2.62) * 520), TP = Math.min(16, grow); for (const [h, col] of lay) { ctx.fillStyle = col; const body = Math.max(0, grow - TP), hh = Math.max(1, Math.round(h)); ctx.fillRect(x0, y0 - Math.floor(hh / 2), body, hh); for (let u = 0; u < TP; u++) { const h2 = Math.max(1, Math.round(h * Math.pow(1 - u / TP, 0.6))); ctx.fillRect(x0 + body + u, y0 - Math.floor(h2 / 2), 1, h2); } }
      for (let x = x0; x < x0 + grow; x += 2) { const o = Math.round(Math.sin(x * 0.5 - f.t * 40) * 1.5 + 1); f._px(ctx, x, y0 - th * 0.5 - o, 0, 1, 0.8 * m); f._px(ctx, x, y0 + th * 0.5 + o, 0, 1, 0.8 * m); }
      for (let n = 0; n < 7; n++) { const px = x0 + ((f.t * 300 + n * 38) % Math.max(40, grow)); ctx.strokeStyle = rgb(255, 244, 190, 0.55 * m); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(px, y0, 3 + 2 * Math.sin(n), th * 0.44, 0, 0, TAU); ctx.stroke(); }
      f._glow(ctx, x0, y0, th * 1.6, 0.5 * m, 0); f._glow(ctx, x0 + 4, y0, th * 1.0, 0.7 * m, 2); const hx2 = x0 + grow - 4; f._glow(ctx, hx2, y0, th * 1.1, 0.55 * m, 0); f._glow(ctx, hx2, y0, th * 0.6, 0.7 * m, 2); ctx.restore(); f._disc(ctx, x0 + 2, y0, th * 0.5, 0.15, m, 0); }
    ctx.restore(); }
  V.kuman = { hasK, kinit, kupdate, kback, kdraw, kFrame };
  V.register('kuman_fist', {
    name: 'กุมารทองล่ำ หมัดสลับ 3 ฮิต + คลื่นเต่าทอง', dur: 4.4, tint: '255,214,110',
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 0.5) return 'RAISE'; if (t < 0.9) return 'RAISE2'; if (t < 2.6) return 'POINT'; if (t < 3.2) return 'POINT2'; return 'IDLE'; },
    offset(t, o) { o.y = Math.round(Math.sin(t * 3) * 0.4); },
    init() { kinit(this); },
    update(dt, d, t) {
      const R = this.r, s = this.s, kx = s.kx, a = fade(this);
      const dimIn = clamp(t / 0.4) * a; this.screenFx.dim = 0.18 * dimIn * (t < 3.6 ? 1 : clamp(1 - (t - 3.6) / 0.6)); this.screenFx.skyDim = 0.2 * dimIn;
      if (t > 0.1 && t < 0.85) { this.rate('rs', 70, d, () => this.puff(kx + (R() - .5) * 22, FY - 2, (R() - .5) * 6, -(30 + R() * 50), 1.4 + R() * 2, 0.6, -20, 'f', R() < 0.6 ? 0 : 2)); }
      if (this.once('sm', 0.4)) { this._flash(0.5, 0.05, 3); this.ring(kx, FY - 1, 3, 46, 0.3, 0.6, 3, 0); this.ring(kx, FY - 1, 3, 30, 0.3, 0.7, 2, 2); this.flare(kx, FY - 20, 44, 0.35, 0); this.burst(kx, FY - 4, 18, 80, 1.5, 3.2, 20, 0.5, 0); }
      s.bx0 = s.kx; kupdate(this, d);
    },
    drawBack(ctx) { const t = this.t, s = this.s, kx = s.kx, a = fade(this);
      if (t > 0.1 && t < 4.2) { const q = Math.min(clamp((t - 0.1) / 0.3), clamp((4.2 - t) / 0.5)) * a; circ(this, ctx, kx, FY - 1, 26 * q, 7 * q, q * 0.9, t * 0.8, 0, 2, 12); circ(this, ctx, kx, FY - 1, 15 * q, 4 * q, q * 0.8, -t * 1.3, 2, 0, 8); }
      if (t > 0.3 && t < 0.95) { const ba = (1 - clamp((t - 0.45) / 0.5)) * clamp((t - 0.3) / 0.12); ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(0, 0, 0, FY); g.addColorStop(0, 'rgba(255,214,90,0)'); g.addColorStop(0.7, rgb(255, 224, 120, 0.5 * ba)); g.addColorStop(1, rgb(255, 244, 200, 0.8 * ba)); ctx.fillStyle = g; ctx.fillRect(kx - 9, 0, 18, FY); ctx.restore(); }
    },
    draw(ctx) { if (hasK(this)) kback(this, ctx); kdraw(this, ctx); }
  });


  // =================================================================== a1 เวทกลืนกิน (พอร์ตจากสายมนต์ดำ · ปากผีกลืนเป้า ดูดเลือดกลับ)
  const sprOK = k => { const S = root.__SPR && root.__SPR[k]; return !!(S && S.complete && S.naturalWidth); };
  function sprDraw(ctx, k, fi, x, y, al) { const S = root.__SPR[k], W = S.fw, H = S.fh; ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = Math.max(0, Math.min(1, al)); ctx.drawImage(S, fi * S.fw, 0, S.fw, S.fh, Math.round(x - W / 2), Math.round(y - H), W, H); ctx.restore(); }
  V.register('devour', {
    name: 'เวทกลืนกิน (V3 a1)', dur: 3.6, tint: '120,255,190', ownDim: true,
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 0.6) return 'RAISE'; if (t < 2.3) return (Math.floor(t * 5) % 2 ? 'POINT2' : 'THRUST2'); return 'IDLE'; },
    offset(t, o) { },
    init() { const s = this.s; s.rb = []; s.bt = [1.25, 1.75, 2.25, 2.7]; s.cl = -9; s.heal = -9; },
    update(dt, d, t) {
      const R = this.r, s = this.s, [hx, hy] = this.hand(), TX = this.TX, TY = this.TY;
      const dimIn = clamp((t - 0.1) / 0.4), dimOut = clamp((3.0 - t) / 0.5); this.screenFx.dim = 0.38 * dimIn * dimOut; this.screenFx.skyDim = 0.3 * dimIn * dimOut;
      if (t > 0.1 && t < 0.6) this.rate('cg', 60, d, () => { const an = R() * TAU, rr = 10 + R() * 14; this.parts.push({ x: hx + Math.cos(an) * rr, y: hy + Math.sin(an) * rr, vx: -Math.cos(an) * rr * 6, vy: -Math.sin(an) * rr * 6, g: 0, age: 0, life: 0.16, k: 's', r: 1, pal: R() < 0.5 ? 1 : 4 }); });
      if (this.once('op', 0.6)) { this._flash(0.7, 0.04, 5); this.ring(TX, FY - 2, 3, 74, 0.3, 0.6, 3, 4); this.ring(TX, FY - 2, 3, 48, 0.3, 0.7, 2, 1); }
      if (t > 0.6 && t < 2.9) this.rate('in', 110, d, () => { const an = R() * TAU, rr = 40 + R() * 40, x = TX + Math.cos(an) * rr, y = FY - 4 + Math.sin(an) * rr * 0.3; this.parts.push({ x, y, vx: (TX - x) * 3.2 + Math.cos(an + 1.57) * 40, vy: (FY - 6 - y) * 3.2, g: 0, age: 0, life: 0.3, k: 's', r: 1, pal: R() < 0.5 ? 1 : 4 }); });
      s.bt.forEach((tt, k) => { if (this.once('b' + k, tt)) { s.cl = t; const sp = k === 3; this._flash(sp ? 0.9 : 0.5, 0.05, sp ? 8 : 4); this.ring(TX, TY - 10, 3, sp ? 70 : 44, 0.8, 0.45, 3, 3); this.burst(TX, TY - 8, sp ? 40 : 22, 120, 2, 5, 14, 0.6, 3);
        this._T().forEach((o, i) => { if (Math.abs(o.x - TX) < 36) { this._hit(i === 0 ? 0 : i, o.x, o.y, 0.25); this.burst(o.x, o.y, sp ? 24 : 10, 80, 1.6, 4, 12, 0.5, 1); this.sparks(o.x, o.y, 8, 100, 20, 1); this.flare(o.x, o.y, sp ? 30 : 16, 0.22, 1, sp); } });
        for (let n = 0; n < 6; n++) s.rb.push({ t0: t + n * 0.04, j: R() }); } });
      s.rb = s.rb.filter(o => t - o.t0 < 0.8);
      if (this.once('heal', 2.7)) { s.heal = t; const e = { skill: this.skill, index: 99, x: 0, y: 0, power: 0, t, drain: 0.25 }; this.hits.push(e); if (this.onHit) this.onHit(e); this._flash(0.5, 0.03, 3); this.ring(CX, FY - 22, 3, 36, 1, 0.55, 2, 3); this.flare(CX, FY - 22, 28, 0.3, 3, false); }
      if (this.once('col', 3.0)) { this.burst(TX, FY - 6, 30, 90, 2, 5, 20, 0.7, 5); this.ring(TX, FY - 2, 3, 80, 0.3, 0.5, 2, 4); }
    },
    drawBack(ctx) { const t = this.t, TX = this.TX, g = clamp((t - 0.55) / 0.35) * clamp((3.2 - t) / 0.4) * fade(this);
      if (g > 0.02) { ctx.save(); circ(this, ctx, TX, FY - 2, 78 * g, 21 * g, g * 0.95, -t * 0.9, 1, 4, 14);
        for (let arm = 0; arm < 4; arm++) for (let u = 0; u < 46; u++) { const q = u / 46, an = arm * 1.5708 + t * 3 - q * 6, rr = (1 - q) * 70 * g + 2; this._px(ctx, TX + Math.cos(an) * rr, FY - 3 + Math.sin(an) * rr * 0.27, q < 0.5 ? 1 : 4, 1 + Math.round((1 - q) * 3), g * (0.4 + 0.6 * q)); }
        ell(ctx, TX, FY - 2, 22 * g, 6 * g, rgb(4, 0, 10, 0.95 * g)); ell(ctx, TX, FY - 2, 14 * g, 3.5 * g, rgb(0, 0, 0, g)); ctx.restore(); } },
    draw(ctx) { const t = this.t, s = this.s, TX = this.TX, TY = this.TY, a = fade(this);
      if (t > 0.1 && t < 0.62) { const [hx, hy] = this.hand(), k = clamp((t - 0.1) / 0.5); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, hx, hy, 8 + 10 * k, 0.5 * k, 1); ctx.restore(); this._disc(ctx, hx, hy, 2 + 3 * k, 0.3, 1, 1); }
      const mo = clamp((t - 0.85) / 0.4) * clamp((3.1 - t) / 0.4) * a;
      if (mo > 0.02) { let open = 0.9; s.bt.forEach(tt => { const dtt = t - tt; if (dtt > -0.14 && dtt < 0.14) open = Math.min(open, Math.abs(dtt) / 0.14 * 0.9); });
        if (sprOK('maw')) { const fi = open < 0.12 ? 0 : open < 0.5 ? 1 : (Math.floor(t * 6) % 2 ? 3 : 2); sprDraw(ctx, 'maw', fi, TX, FY + 5 + (1 - eo(clamp((t - 0.85) / 0.4))) * 26, Math.min(1, mo * 1.5)); }
        else { const cy = FY - 14 + (1 - eo(clamp((t - 0.85) / 0.4))) * 20, jaw = 2 + open * 9; ell(ctx, TX, cy, 18, 5 + jaw * 0.6, rgb(10, 0, 14, mo)); ell(ctx, TX, cy + 1, 12, 2 + jaw * 0.4, rgb(120, 10, 30, mo)); } }
      for (const o of s.rb) { const age = t - o.t0; if (age < 0) continue; const q = clamp(age / 0.75), e = q * q * (3 - 2 * q), cx = CX + 2, cy = FY - 22, x = lerp(TX, cx, e) + Math.sin(q * 9 + o.j * 6) * 3, y = lerp(TY - 6, cy, e) - Math.sin(q * Math.PI) * (16 + o.j * 10), pal = o.j < 0.5 ? 3 : 1; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y, 6, 0.55, pal); ctx.restore(); this._disc(ctx, x, y, 1.9, 0.3, 1, pal); this._px(ctx, x, y, 0, 0, 1); }
      if (t > 2.7 && t < 3.4) { const q = (t - 2.7) / 0.7; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, CX, FY - 22, 28, 0.45 * (1 - q), 1); ctx.restore(); ctx.fillStyle = rgb(120, 255, 190, 1 - q); const cy = FY - 40 - q * 14; ctx.fillRect(CX - 1, cy - 3, 3, 9); ctx.fillRect(CX - 4, cy, 9, 3); } }
  });


  // =================================================================== s2 พิธีสังเวยวิญญาณ (พอร์ตจากสายมนต์ดำ · ไม้ตาย) · เสาไฟโค้ดวาด · หัวกะโหลก = __SPR.skull
  // สี: 1 เขียวพราย · 0 ทอง · 4 ม่วง
  function flameR(f, ctx, x, y, t, a, sc, pal) { sc = sc || 1; for (let k = 0; k < 5; k++) { const hh = (3 + k * 2) * sc, j = Math.sin(t * 14 + k * 1.3 + x) * 0.8 * sc; for (let yy = 0; yy < hh; yy++) { const q = yy / hh; f._px(ctx, x + j * q, y - yy - k * sc, k > 2 ? 4 : pal, Math.min(5, Math.round(q * 4)), a * (1 - q * 0.4)); } } }
  function zapR(f, ctx, x0, y0, x1, y1, pi, a, seed, amp) { amp = amp || 4; const n = Math.max(3, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5)), R = rng(seed); let px = x0, py = y0; for (let k = 1; k <= n; k++) { const u = k / n, nx = lerp(x0, x1, u) + (k < n ? (R() - .5) * amp * 2 : 0), ny = lerp(y0, y1, u) + (k < n ? (R() - .5) * amp * 2 : 0); f._line(ctx, px, py, nx, ny, pi, 2, a * 0.7); f._line(ctx, px, py + 1, nx, ny + 1, pi, 0, a); px = nx; py = ny; } }
  function starR(f, ctx, cx, cy, rad, sq, spin, pi, a) { for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) { const a0 = spin + k * 3.1416 / 3 + i * 2.0944, a1 = a0 + 2.0944; f._line(ctx, cx + Math.cos(a0) * rad, cy + Math.sin(a0) * rad * sq, cx + Math.cos(a1) * rad, cy + Math.sin(a1) * rad * sq, pi, k ? 1 : 2, a); } }
  V.register('ritual', {
    name: 'พิธีสังเวยวิญญาณ (V3 s2)', dur: 5.0, tint: '150,255,190', ownDim: true,
    pose(t) { if (t < 0.1) return 'PREP'; if (t < 1.6) return 'RAISE'; if (t < 2.2) return 'RAISE2'; if (t < 2.6) return 'THRUST'; if (t < 3.2) return 'THRUST2'; return 'IDLE'; },
    offset(t, o) { if (t < 2.2) o.y = -Math.round(Math.abs(Math.sin(t * 3)) * 1.3); else if (t < 2.6) o.x = Math.round(2 * Math.min(1, (t - 2.2) / 0.08)); },
    init() { const s = this.s; s.Rm = Math.max(120, this.reach + 10); s.pl = []; for (let i = 0; i < 6; i++) s.pl.push({ a: i / 6 * TAU + 0.52, t0: 0.5 + i * 0.1 }); s.sk = -9; s.wv = 0; },
    update(dt, d, t) {
      const R = this.r, s = this.s, T = this._T().slice(0, 10), Rm = s.Rm;
      const dimIn = clamp((t - 0.1) / 0.6), dimOut = clamp((4.2 - t) / 0.6); this.screenFx.dim = 0.5 * dimIn * dimOut; this.screenFx.skyDim = 0.6 * dimIn * dimOut;
      if (t > 0.1 && t < 1.2) { const k = clamp((t - 0.1) / 1.1); this.rate('cg', 50 + 160 * k, d, () => { const an = R() * TAU, rr = 40 + R() * 40; this.parts.push({ x: CX + Math.cos(an) * rr * 1.5, y: FY - 4 + Math.sin(an) * rr * 0.36, vx: -Math.cos(an) * rr * 4, vy: -(20 + R() * 30), g: 0, age: 0, life: 0.5, k: 's', r: 1, pal: R() < 0.5 ? 1 : 0 }); }); }
      if (this.once('c1', 0.15)) { this.ring(CX, FY - 2, 3, 112, 0.28, 0.9, 3, 1); this.ring(CX, FY - 2, 3, 78, 0.28, 0.9, 2, 4); }
      s.pl.forEach((p, i) => { if (this.once('pl' + i, p.t0)) { const x = CX + Math.cos(p.a) * 82, y = FY - 2 + Math.sin(p.a) * 82 * 0.27; this._flash(0.3, 0, 2); this.burst(x, y, 12, 60, 1.5, 3.4, 20, 0.5, 1); this.ring(x, y, 2, 20, 0.3, 0.4, 2, 1); } });
      if (t > 0.9 && t < 3.9) { this.rate('so', 34, d, () => { const an = R() * TAU, rr = 20 + R() * 78; this.parts.push({ x: CX + Math.cos(an) * rr * 1.2, y: FY - 3 + Math.sin(an) * rr * 0.27, vx: Math.cos(an + 1.57) * 22, vy: -(30 + R() * 40), g: -4, age: 0, life: 1.2 + R() * 0.8, k: 'g', pal: R() < 0.6 ? 0 : 1, ph: R() * 6 }); });
        this.rate('sk', 7, d, () => { const an = R() * TAU, rr = 20 + R() * 78; this.skulls(CX + Math.cos(an) * rr * 1.2, FY - 4 + Math.sin(an) * rr * 0.27, 1, R() < 0.5 ? 0 : 1, 12); }); }
      if (this.once('moon', 1.55)) { this._flash(0.6, 0, 5); this.ring(CX, 30, 4, 64, 1, 0.7, 3, 1); this.ring(CX, 30, 4, 90, 1, 0.8, 2, 0); }
      if (this.once('rel', 2.3)) { s.wv = t; this._flash(1.2, 0.1, 10); this.ring(CX, FY - 2, 4, Rm * 1.1, 0.27, 0.8, 4, 1); this.ring(CX, FY - 2, 4, Rm * 0.8, 0.27, 0.8, 3, 0); this.burst(CX, FY - 6, 80, 200, 2, 6, 40, 0.9, 1); }
      T.forEach((o, i) => { const dist = Math.abs(o.x - CX); if (dist > Rm) return; const tt = 2.4 + 0.5 * dist / Rm;
        if (this.once('wh' + i, tt)) { s['er' + i] = t; this._hit(i, o.x, o.y, 0.2); this.burst(o.x, o.y, 36, 110, 2, 6, 14, 0.6, 1); this.sparks(o.x, o.y, 24, 150, 20, 1); this.flare(o.x, o.y, 32, 0.3, 1, true); this._flash(0.4, 0.05, 5); this.skulls(o.x, o.y - 6, 4, 0, 50); this.ring(o.x, FY - 2, 3, 34, 0.3, 0.6, 3, 1); }
        if (s['er' + i] && t - s['er' + i] < 1.4) this.rate('ec' + i, 40, d, () => this.puff(o.x + (R() - .5) * 8, FY - 2 - R() * 4, (R() - .5) * 10, -(60 + R() * 80), 1.6 + R() * 2, 0.8, -10, 'f', R() < 0.6 ? 1 : 0)); });
      T.forEach((o, i) => { [3.0, 3.35].forEach((tt, k) => { if (this.once('xt' + i + '_' + k, tt + i * 0.02) && Math.abs(o.x - CX) <= Rm) { this._hit(i, o.x, o.y, 0.35); this.sparks(o.x, o.y - 8, 12, 110, 20, 0); this.flare(o.x, o.y, 18, 0.22, 0, false); } }); });
      if (this.once('shat', 3.85)) { s.sk = t; this._flash(1.1, 0.07, 9); this.burst(CX, 30, 70, 130, 2, 6, 10, 1.0, 1); this.sparks(CX, 30, 40, 170, 10, 0); this.ring(CX, 30, 4, 120, 1, 0.6, 3, 0);
        const e = { skill: this.skill, index: 99, x: 0, y: 0, power: 0, t, drain: 0.15 }; this.hits.push(e); if (this.onHit) this.onHit(e);
        for (let k = 0; k < 24; k++) this.parts.push({ x: CX + (R() - .5) * 120, y: 20 + R() * 20, vx: (R() - .5) * 10, vy: 20 + R() * 40, g: 30, age: 0, life: 1.1, k: 'g', pal: R() < 0.5 ? 0 : 1, ph: R() * 6 }); }
    },
    drawBack(ctx) { const t = this.t, s = this.s, a = fade(this), g = clamp((t - 0.1) / 0.5) * clamp((4.4 - t) / 0.6) * a;
      if (g > 0.02) { ctx.save(); const wob = 1 + 0.02 * Math.sin(t * 3); circ(this, ctx, CX, FY - 2, 114 * wob, 31 * wob, 0.95 * g, t * 0.35, 1, 0, 26); circ(this, ctx, CX, FY - 2, 80, 22, 0.9 * g, -t * 0.55, 4, 1, 18); circ(this, ctx, CX, FY - 2, 46, 12.5, 0.9 * g, t * 0.9, 1, 0, 12); starR(this, ctx, CX, FY - 2, 96, 0.27, t * 0.25, 1, 0.85 * g); ctx.restore(); }
      s.pl.forEach(p => { const q = eo(clamp((t - p.t0) / 0.5)) * clamp((4.2 - t) / 0.5) * a; if (q <= 0) return; const x = CX + Math.cos(p.a) * 82, y = FY - 2 + Math.sin(p.a) * 82 * 0.27, h = 34 * q;
        ctx.fillStyle = rgb(26, 30, 40, 0.95 * q); ctx.fillRect(Math.round(x - 3), Math.round(y - h), 7, Math.round(h)); ctx.fillStyle = rgb(60, 72, 70, 0.95 * q); ctx.fillRect(Math.round(x - 3), Math.round(y - h), 2, Math.round(h)); ctx.fillStyle = rgb(26, 30, 40, 0.95 * q); ctx.fillRect(Math.round(x - 5), Math.round(y - 3), 11, 3);
        for (let k = 0; k < 4; k++) this._px(ctx, x, y - 6 - k * 7, 1, (k & 1), q * (0.6 + 0.4 * Math.sin(t * 5 + k))); }); },
    draw(ctx) { const t = this.t, s = this.s, a = fade(this);
      s.pl.forEach(p => { const k = eo(clamp((t - p.t0) / 0.5)) * clamp((4.2 - t) / 0.5) * a; if (k <= 0) return; const x = CX + Math.cos(p.a) * 82, y = FY - 2 + Math.sin(p.a) * 82 * 0.27 - 34 * k; flameR(this, ctx, x, y, t, k, 1.3, 1); ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, x, y - 4, 14, 0.4 * k, 1); ctx.restore(); });
      const mo = clamp((t - 1.5) / 0.6) * clamp((3.9 - t) / 0.4) * a;
      if (mo > 0.02) { const cy = 30 + Math.sin(t * 1.3) * 1.5 + (1 - eo(clamp((t - 1.5) / 0.7))) * 16;
        if (sprOK('skull')) { const rr = clamp((t - 1.9) / 0.5), fi = rr < 0.05 ? (t < 1.8 ? 0 : 1) : (Math.floor(t * 5) % 2 ? 3 : 2), S = root.__SPR.skull; ctx.save(); ctx.globalCompositeOperation = 'lighter'; this._glow(ctx, CX, cy + 4, 40, 0.25 * mo * (0.4 + rr), 1); ctx.restore(); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = Math.min(1, mo); ctx.drawImage(S, fi * S.fw, 0, S.fw, S.fh, Math.round(CX - S.fw / 2), Math.round(cy + 5 - S.fh / 2), S.fw, S.fh); ctx.restore(); }
        else { bmp(ctx, SKULL, CX, cy, 4.2, ch => ch === 'K' ? rgb(10, 4, 20, mo) : rgb(230, 255, 230, 0.9 * mo)); }
        circ(this, ctx, CX, cy, 46, 46, mo * 0.8, t * 0.5, 1, 0, 20);
        if (t > 2.3 && t < 3.6) for (let k = 0; k < 3; k++) { const Rr = rng(Math.floor(t * 14) * 5 + k * 13), x1 = CX + (Rr() - .5) * 130; zapR(this, ctx, CX + (k - 1) * 12, cy + 18, x1, FY - 6, 1, 0.9 * mo, Math.floor(t * 14) * 3 + k, 6); } }
      if (s.wv) { const wq = clamp((t - s.wv) / 0.65), r = eo(wq) * s.Rm, al = (1 - wq) * 0.95; if (al > 0.02) for (let i = 0; i < 80; i++) { const an = i / 80 * TAU, c = Math.cos(an) * r, y = FY - 2 + Math.sin(an) * r * 0.27; if (Math.abs(c) > 200) continue; flameR(this, ctx, CX + c, y, t + i, al, 1.1, 1); } }
      this._T().slice(0, 10).forEach((o, i) => { const e = s['er' + i]; if (!e) return; const k = clamp((t - e) / 0.25) * clamp((1.4 - (t - e)) / 0.6); if (k <= 0) return; const g = ctx.createLinearGradient(0, 0, 0, FY); g.addColorStop(0, 'rgba(190,255,190,0)'); g.addColorStop(0.5, rgb(120, 255, 150, 0.35 * k)); g.addColorStop(1, rgb(240, 255, 235, 0.85 * k)); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(o.x - 7 * k, 0, 14 * k, FY); ctx.restore(); });
    }
  });

  // =================================================================== เลือดไหลกลับผู้ร่าย (a1 ผีโพงสูบเลือด · a3 ตอกตะปูเจ็ดตัว)
  // cfg: {t0 เริ่มดูด, dur ช่วงปล่อยลูกเลือด, drain สัดส่วนที่ส่งให้เกม (ระดับ 1 · เกมคูณตามเลเวล)}
  const DRAIN = { mahakan: { t0: 1.28, dur: 0.5, drain: 0.10 }, seven_nail: { t0: 3.2, dur: 0.6, drain: 0.05 }, ghost_parade: { t0: 4.5, dur: 0.5, drain: 0.05 } };
  function drainUp(f, d, t, c) { const s = f.s, R = f.r; if (!s.dr) s.dr = { orbs: [], heal: 0 }; const D = s.dr;
    if (t > c.t0 && t < c.t0 + c.dur) f.rate('dr', 70, d, () => D.orbs.push({ t0: t, f: [f.TX + (R() - .5) * 8, f.TY + (R() - .5) * 14], j: R() }));
    for (const o of D.orbs) { const age = t - o.t0, q = clamp(age / 0.55), e = q * q * (3 - 2 * q), tx = CX + 2, ty = FY - 22; o.x = lerp(o.f[0], tx, e) + Math.sin(q * 9 + o.j * 6) * 2; o.y = lerp(o.f[1], ty, e) - Math.sin(q * Math.PI) * 16; o.on = age >= 0 && age < 0.55; }
    D.orbs = D.orbs.filter(o => t - o.t0 < 0.56);
    if (f.once('drh', c.t0 + 0.5)) { D.heal = t; const e = { skill: f.skill, index: 99, x: 0, y: 0, power: 0, t, drain: c.drain }; f.hits.push(e); if (f.onHit) f.onHit(e); f.ring(CX, FY - 1, 3, 40, 0.3, 0.6, 2, 3); f.flare(CX, FY - 22, 28, 0.3, 3, false); }
  }
  function drainDraw(f, ctx) { const D = f.s.dr, t = f.t; if (!D) return;
    for (const o of D.orbs) { if (!o.on) continue; ctx.save(); ctx.globalCompositeOperation = 'lighter'; f._glow(ctx, o.x, o.y, 6, 0.55, 3); ctx.restore(); f._disc(ctx, o.x, o.y, 1.9, 0.3, 1, 3); f._px(ctx, o.x, o.y, 0, 0, 1); }
    if (D.heal && t - D.heal < 0.7) { const q = (t - D.heal) / 0.7; ctx.save(); ctx.globalCompositeOperation = 'lighter'; f._glow(ctx, CX, FY - 22, 24, 0.4 * (1 - q), 3); ctx.restore(); ctx.fillStyle = rgb(255, 120, 130, 1 - q); const cy = FY - 40 - q * 14; ctx.fillRect(CX - 1, cy - 3, 3, 9); ctx.fillRect(CX - 4, cy, 9, 3); } }
  Object.keys(DRAIN).forEach(k => { const E = V.EXT[k], up = E.update, dr = E.draw; E.update = function (dt, d, t) { up.call(this, dt, d, t); drainUp(this, d, t, DRAIN[k]); }; E.draw = function (ctx) { dr.call(this, ctx); drainDraw(this, ctx); }; });
})(__v3root);
