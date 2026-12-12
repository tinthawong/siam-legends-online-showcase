// MuayTigerVfx "นักมวยพยัคฆ์" (muay_tiger) — 7 สกิล · Canvas 2D พิกเซลอาร์ต วาดด้วยโค้ด (+ ภาพเสือ 3 รูป)
//   พอร์ตจากชุดเดโม muay_tiger_vfx_pack (MuayTigerVfx.js ของผู้ใช้) ให้เป็นรูปแบบโมดูลเดียวกับ DualGarudaVfx / GunCobraVfx (ระบบสไปรต์อาชีพ classSprites/skillVfx.ts)
//   ภาพ/จังหวะเหมือนเดโม · ต่างกัน: (1) จังหวะโดนตายตัว (ไม่สุ่ม) ให้ server ตีตรงเฟรม shared/effectConfig.ts SKILL_HIT_PLAN  (2) โดนทุกเป้าที่ server เลือก (ไม่กรองระยะเอง)
//   (3) ฟ้ามืด/แสงวาบเต็มจอให้เกมวาด (hostScreenFx) (4) ไม่มีป้ายชื่อสกิล/เลขดาเมจ (เกมมีของตัวเอง)
//   'tclaw'   a1 กรงเล็บพยัคฆ์ (Lv.60)         : ฟันกรงเล็บรัว 5 ที ใส่ทุกตัวรอบตัว
//   'tleap'   a2 กระโจนข้ามฟ้า (Lv.80)         : เสือวิญญาณพุ่งทะลุแถวเป็นเส้นตรง ตัวใกล้โดนก่อน (tigerLeapMs)
//   'tknee'   a3 พายุเข่าพยัคฆ์ (Lv.100)       : เสือ 3 ตัววนรอบตัว กวาด 3 จังหวะ
//   'tmyriad' u1 พยัคฆ์หมื่นกรงเล็บ (ไม้ตาย Lv.140): หัวเสือคำราม กรงเล็บรัวใส่ทุกตัว 8 จังหวะ แล้วฉีกปิดท้าย
//   'trend'   t1 ตะปบฉีกเดี่ยว (Lv.70)         : ตะปบเป้าหลัก 2 ที
//   'troar'   t2 คำรามพยัคฆ์ (Lv.110)          : คลื่นเสียงรอบตัว 2 จังหวะ (มึน = server)
//   'tfrenzy' b1 ร่างพยัคฆ์คลั่ง (บัฟ Lv.120)   : ปะทุ + เสือเงาหลังตัว ออร่าส้ม-ดำ ตัวแดงเรือง · opts.loop=true ค้างจนสั่ง fx.stop() (จาง 0.4 วิ)
// ออกแบบหันขวา (เกมกลับด้านทั้งฉากเมื่อหันซ้าย) · ผืนผ้าใบ: เท้าตัวละคร (CX,FY)=(144,116) · ตัวละคร (เซลล์ 64 เท้าแถว 53) วางที่ (CX-32+offset.x, FY-53+offset.y)
// opts: {targets:[{x,y}], tilePx, reach, w, h, loop, hostScreenFx, tigerImg, tigerHeadImg, tigerBuffImg, onHit:(e)=>{}}
//   targets: x = พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร · ตัวแรก = เป้าหลัก (ลำดับเดียวกับ server) · onHit({skill,index,x,y,power,crit,status,t})
// ท่าตัวละคร: fx.poseRC() → {row,col} ในแผ่น sprites/class/muay/tiger-poses.png (tools/build_tiger_poses.py)
(function (root) {
  const CX = 144, FY = 116, W0 = CX + 7 * 32 + 16, H0 = 140, CELL = 64, FOOT = 53;
  /** ท่าในแผ่น tiger-poses.png: แถว · จำนวนเฟรม · เฟรมที่เกิดผล · เฟรมต่อวินาที (ค่าจากเดโม) */
  const ROW = { tclaw: [0, 9, 3, 16], tleap: [1, 9, 4, 14], tknee: [2, 9, 4, 14], tmyriad: [3, 7, 3, 11], trend: [4, 9, 4, 16], troar: [5, 7, 4, 10], tfrenzy: [6, 9, 4, 11] };
  const IDLE_ROW = 7, IDLE_N = 7, IDLE_FPS = 7;
  const DUR = { tclaw: 0.95, tleap: 1.25, tknee: 1.35, tmyriad: 2.9, trend: 1.0, troar: 1.45, tfrenzy: 1.6 };
  const NAME = { tclaw: 'กรงเล็บพยัคฆ์', tleap: 'กระโจนข้ามฟ้า', tknee: 'พายุเข่าพยัคฆ์', tmyriad: 'พยัคฆ์หมื่นกรงเล็บ (ไม้ตาย)', trend: 'ตะปบฉีกเดี่ยว', troar: 'คำรามพยัคฆ์', tfrenzy: 'ร่างพยัคฆ์คลั่ง (บัฟ)' };
  /** กระโจนข้ามฟ้า: เสือพุ่งจาก x=LEAP_X0 ถึง LEAP_X1 (หน่วยข้างหน้าตัว) ใน LEAP_DUR วิ ความเร็วคงที่ · ตัวที่ระยะ x โดนเมื่อหัวเสือผ่าน (shared/pathFxConfig.ts tigerLeapMs ใช้สูตรเดียวกัน) */
  const LEAP_X0 = 8, LEAP_X1 = 190, LEAP_DUR = 0.42;
  const PAL = { gold: '#ffd664', red: '#d23a28', stone: '#968c82', dust: '#c9a672', white: '#fff', orange: '#ff9a30', amber: '#ffb050', ember: '#ff7a20' };
  const BK0 = '#22140e';
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** เวลาโดนของกระโจน (วินาทีโมดูล นับจากเริ่มท่า) ของเป้าที่ระยะ x ข้างหน้า */
  const leapHitT = (x) => ROW.tleap[2] / ROW.tleap[3] + Math.max(0.04, LEAP_DUR * clamp((x - LEAP_X0) / (LEAP_X1 - LEAP_X0), 0, 1));

  // ---------- เสือวิญญาณวาดด้วยโค้ด (สำรองเมื่อภาพยังโหลดไม่เสร็จ) ----------
  const TC = {};
  function raster(w, h, fn) {
    try {
      const buf = new Array(w * h).fill(null);
      const px = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) buf[y * w + x] = c; };
      const disc = (x0, y0, r, c) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 0.5) px(x0 + x, y0 + y, c); };
      const ell = (x0, y0, rx, ry, c) => { for (let y = -ry; y <= ry; y++) { const ww = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.001)))); for (let x = -ww; x <= ww; x++) px(x0 + x, y0 + y, c); } };
      const line = (x0, y0, x1, y1, t, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0 || 1; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) px(x - (t >> 1) + a, y - (t >> 1) + b, c); } };
      fn({ px, disc, ell, line });
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const q = cv.getContext('2d'), id = q.createImageData(w, h);
      for (let i = 0; i < w * h; i++) { const c = buf[i]; if (c) { id.data[i * 4] = c[0]; id.data[i * 4 + 1] = c[1]; id.data[i * 4 + 2] = c[2]; id.data[i * 4 + 3] = 255; } }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (buf[y * w + x]) continue; let n = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && buf[yy * w + xx]) { n = true; break; } } if (n) { const k = (y * w + x) * 4; id.data[k] = 48; id.data[k + 1] = 20; id.data[k + 2] = 8; id.data[k + 3] = 255; } }
      q.putImageData(id, 0, 0); return cv;
    } catch (e) { return null; }
  }
  const OR = [236, 128, 26], OR2 = [255, 168, 56], OD = [200, 90, 16], BK = [34, 20, 14], WH = [255, 240, 214], YL = [255, 230, 120], RD = [190, 40, 30];
  function tigerCv() {
    if (TC.t !== undefined) return TC.t;
    return TC.t = raster(64, 36, ({ px, disc, ell, line }) => {
      line(10, 17, 3, 12, 3, OR); line(3, 12, 2, 6, 3, OR); px(2, 5, BK); px(2, 6, BK); px(3, 8, BK); px(3, 11, BK);
      line(16, 18, 6, 27, 4, OD); disc(5, 28, 2, WH); line(20, 19, 12, 29, 4, OR); disc(11, 30, 2, WH);
      ell(26, 17, 15, 7, OR); ell(26, 22, 12, 3, WH); ell(26, 13, 12, 3, OR2);
      line(35, 18, 50, 24, 4, OR); disc(52, 25, 2, WH); line(33, 16, 49, 13, 4, OD); disc(51, 13, 2, WH);
      disc(42, 10, 7, OR); disc(36, 4, 2, OR); disc(36, 4, 1, BK); disc(46, 4, 2, OR); disc(46, 4, 1, BK);
      ell(49, 13, 4, 3, WH); px(53, 12, BK); px(53, 13, BK); line(47, 15, 51, 15, 1, BK); px(48, 16, WH); px(50, 16, WH);
      px(44, 8, YL); px(45, 8, YL); px(44, 9, BK); px(41, 6, BK); px(42, 5, BK); px(43, 6, BK); line(38, 9, 38, 13, 1, BK);
      for (const sx of [12, 17, 22, 27, 32]) { line(sx, 10, sx + 1, 15, 2, BK); line(sx, 19, sx + 1, 23, 2, BK); }
      line(20, 12, 21, 14, 1, BK); line(36, 16, 38, 22, 1, BK);
    });
  }
  function tigerHeadCv() {
    if (TC.h !== undefined) return TC.h;
    return TC.h = raster(48, 40, ({ px, disc, ell, line }) => {
      disc(18, 20, 13, OR); disc(9, 8, 4, OR); disc(9, 8, 2, BK); disc(24, 5, 4, OR); disc(24, 5, 2, BK);
      ell(33, 17, 7, 4, WH); ell(33, 26, 7, 3, OR2); ell(33, 22, 6, 2, RD); ell(30, 13, 4, 2, OR2);
      for (let i = 0; i < 4; i++) { px(29 + i * 3, 20, WH); px(29 + i * 3, 21, WH); } px(28, 19, WH); px(28, 18, WH); px(38, 24, WH); px(38, 25, WH);
      px(39, 14, [230, 120, 120]); px(40, 14, [230, 120, 120]); px(40, 15, BK); px(41, 15, BK);
      line(20, 12, 30, 15, 2, BK); px(28, 16, YL); px(29, 16, YL); px(29, 17, YL); px(28, 17, BK);
      for (const y of [8, 12, 16]) line(6, y, 12, y + 1, 1, BK); for (const y of [22, 26, 30]) line(5, y, 12, y - 1, 2, BK); line(14, 6, 15, 12, 2, BK); line(18, 5, 19, 11, 2, BK);
      line(30, 10, 36, 11, 1, BK); line(30, 14, 34, 13, 1, BK); line(30, 30, 37, 28, 1, BK);
    });
  }

  class MuayTigerVfx {
    constructor(skill = 'tclaw', seed = 5, opts = {}) {
      this.skill = ROW[skill] ? skill : 'tclaw'; this.seed = seed; this.loop = !!opts.loop; this.running = false;
      this.shake = { x: 0, y: 0 }; this.offset = { x: 0, y: 0 }; this.spriteAlpha = 1; this.hs = 0; this.onHit = opts.onHit || null;
      this.W = opts.w || W0; this.H = opts.h || H0; this.tilePx = opts.tilePx || 32; this.reach = opts.reach || 7 * this.tilePx; this.hostScreenFx = !!opts.hostScreenFx;
      this.tigerImg = opts.tigerImg || null; this.tigerHeadImg = opts.tigerHeadImg || null; this.tigerBuffImg = opts.tigerBuffImg || null;
      this.screenFx = { flash: 0, tint: '255,200,110', desat: 0, dim: 0, skyDim: 0 };
      this.setTargets(opts.targets); this.reset();
    }
    static get DURATION() { return Object.assign({}, DUR); } static get NAMES() { return NAME; } static get SIZE() { return { w: W0, h: H0, cx: CX, fy: FY, cell: CELL }; }
    static get ROWS() { return ROW; }
    /** เวลาโดนของกระโจน (วินาทีโมดูล) ตามระยะ x ข้างหน้า — ให้ทดสอบเทียบกับ server */
    static leapHitT(x) { return leapHitT(x); }
    setTargets(list) { this.T = (list || []).map((t) => ({ x: t.x, y: t.y == null ? 22 : Math.max(18, t.y + 6) })); }
    reset() { this.r = rng(this.seed); this.t = 0; this.fxs = []; this.q = []; this.trigd = false; this.stopAt = null; this.buffA = 0; this.S = { shake: 0, flash: 0, dark: 0, zoom: 0 }; this.acc = 0; }
    start() { this.reset(); this.running = true; }
    stop() { if (this.running && this.stopAt === null) this.stopAt = this.t; }
    get active() { return this.running; }
    get duration() { return this.loop && this.skill === 'tfrenzy' ? Infinity : DUR[this.skill]; }
    poseKey() { return 'IDLE'; }
    /** ท่าตัวละครในแผ่น tiger-poses.png ตามเวลา: ท่าสกิลเล่นจนครบเฟรมแล้วยืน */
    poseRC() {
      const [row, nf, , fps] = ROW[this.skill], cf = Math.floor(this.t * fps + 1e-6);
      if (cf < nf) return { row, col: cf };
      return { row: IDLE_ROW, col: Math.floor((this.t - nf / fps) * IDLE_FPS) % IDLE_N };
    }
    // ---------- ตัวช่วย ----------
    rnd(a, b) { return a + this.r() * (b - a); }
    main() { return this.T[0] || { x: 96, y: 22 }; }
    tx(t) { return CX + t.x; } ty(t) { return FY - t.y; }
    later(s, fn) { this.q.push({ at: s, fn }); }
    add(p) { p.t = 0; this.fxs.push(p); return p; }
    parts(x, y, n, p) { for (let i = 0; i < n; i++) { const a = p.a != null ? p.a + this.rnd(-p.sp, p.sp) : this.rnd(0, 6.283), v = this.rnd(p.v0, p.v1); this.add({ k: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: p.g || 0, life: this.rnd(p.l0, p.l1), col: p.col[(this.r() * p.col.length) | 0], s: p.s || 1 }); } }
    ring(x, y, rx, col, life, ry) { this.add({ k: 'ring', x, y, rx, ry: ry || rx * 0.32, col, life }); }
    lines(n, col, life, rad) { this.add({ k: 'lines', n, col, life, rad }); }
    claw(x, y, ang, len, life, sp, col) { this.add({ k: 'claw', x, y, ang, len, life: life || 0.28, sp: sp || 5, col: col || PAL.gold }); }
    hit(i, power, extra) { const t = this.T[i]; if (!t || !this.onHit) return; this.onHit(Object.assign({ skill: this.skill, index: i, x: t.x, y: t.y, power, crit: false, status: null, t: this.t }, extra || {})); }
    hitAll(power, extra) { for (let i = 0; i < this.T.length; i++) this.hit(i, power, extra); }
    // ---------- ทริกเกอร์ (เฟรมเกิดผลของท่า · เวลาโดนทั้งหมดคงที่ ตรงกับ SKILL_HIT_PLAN) ----------
    trig() {
      // T0 = เฟรมเกิดผลตามสูตร (ไม่ใช่เวลาเฟรมจริง) ให้ตรงกับ server เป๊ะ
      const s = this.skill, T0 = ROW[s][2] / ROW[s][3], at = (d) => T0 + d, M = this.main(), MX = this.tx(M), MY = this.ty(M), S = this.S;
      if (s === 'tclaw') {
        this.lines(14, PAL.gold, 0.3, 0); S.zoom = 0.4;
        for (let k = 0; k < 5; k++) this.later(at(k * 0.075), () => {
          const a = -0.9 + k * 0.5 + (k % 2 ? 0.4 : 0);
          this.claw(CX + this.rnd(8, 26), FY - this.rnd(18, 34), a, this.rnd(30, 44), 0.26, 5); this.claw(CX - this.rnd(4, 18), FY - this.rnd(14, 34), Math.PI - a, this.rnd(24, 36), 0.22, 4); S.shake = 0.14;
          this.T.forEach((t) => { this.claw(this.tx(t) + this.rnd(-4, 4), this.ty(t) + this.rnd(-6, 6), this.rnd(-1.1, -0.3), this.rnd(26, 38), 0.24, 4); this.parts(this.tx(t), this.ty(t), 8, { v0: 20, v1: 60, l0: 0.2, l1: 0.4, col: [PAL.gold, PAL.white, PAL.orange], g: 20 }); });
          this.hitAll(0.2 + k * 0.015, { crit: k === 4 });
        });
      } else if (s === 'tleap') {
        const x0 = CX + LEAP_X0, x1 = CX + LEAP_X1, y0 = FY - 30;
        this.add({ k: 'leap', x0, y0, x1, dur: LEAP_DUR, life: LEAP_DUR + 0.5 }); this.lines(18, PAL.white, 0.3, 0); S.zoom = 0.5;
        this.T.forEach((t, i) => this.later(leapHitT(t.x), () => {
          const x = this.tx(t), y = this.ty(t); S.shake = 0.25;
          this.claw(x, y, -0.7, 38, 0.3, 5); this.claw(x, y + 4, -0.5, 32, 0.26, 5, PAL.white);
          this.parts(x, y, 14, { v0: 25, v1: 80, l0: 0.25, l1: 0.5, col: [PAL.gold, PAL.white, PAL.ember, BK0], g: 30, a: -0.6, sp: 1.6 }); this.ring(x, FY - 4, 22, PAL.gold, 0.3);
          this.hit(i, 0.6, { crit: true });
        }));
        if (!this.T.length) this.later(at(LEAP_DUR * 0.5), () => { S.shake = 0.2; });
      } else if (s === 'tknee') {
        this.add({ k: 'orbit', x: CX, y: FY - 22, life: 1.0 }); this.ring(CX, FY - 2, 44, PAL.gold, 0.5); this.lines(14, PAL.amber, 0.4, 0); S.zoom = 0.6;
        [0.12, 0.3, 0.48].forEach((d, k) => this.later(at(d), () => {
          S.shake = 0.3; this.ring(CX, FY - 4, 50 + k * 10, PAL.gold, 0.4);
          this.T.forEach((t) => this.parts(this.tx(t), this.ty(t), 10, { v0: 25, v1: 70, l0: 0.25, l1: 0.5, col: [PAL.gold, PAL.white, PAL.ember], g: 30 }));
          this.hitAll(0.3 + k * 0.05, { crit: k === 2 });
        }));
      } else if (s === 'tmyriad') {
        S.dark = 1.7; this.lines(30, PAL.amber, 0.5, 0); this.add({ k: 'roar', x: CX + 34, y: FY - 38, sc: 1.8, life: 1.5 });
        this.later(at(0.35), () => { S.shake = 0.7; S.zoom = 1; S.flash = 0.3; this.ring(CX, FY - 2, 100, PAL.gold, 0.8); this.ring(CX, FY - 2, 60, PAL.white, 0.5); });
        const N = 34, n = this.T.length;
        for (let k = 0; k < N; k++) this.later(at(0.55 + k * 0.028), () => {
          const t = n ? this.T[k % n] : M, a = this.rnd(-1.3, 1.3) + (k % 2 ? Math.PI : 0);
          this.claw(this.tx(t) + this.rnd(-10, 10), this.ty(t) + this.rnd(-12, 12), a, this.rnd(30, 60), 0.28, this.rnd(3, 6), k % 3 ? PAL.gold : PAL.white);
          if (k % 4 === 0) { S.shake = 0.3; S.zoom = 0.7; if (k < 32) this.hitAll(0.06, { crit: k % 8 === 0 }); }   // 8 จังหวะ ทุกตัวพร้อมกัน (k = 0,4,…,28)
          if (n) this.parts(this.tx(t), this.ty(t), 5, { v0: 30, v1: 90, l0: 0.2, l1: 0.45, col: [PAL.gold, PAL.white, PAL.ember], g: 30 });
        });
        this.later(at(0.55 + N * 0.028 + 0.12), () => {
          S.shake = 1.3; S.zoom = 2; S.flash = 1; this.lines(40, PAL.gold, 0.5, 1); this.ring(CX + 40, FY - 2, 140, PAL.white, 1, 45);
          (n ? this.T : [M]).forEach((t) => { const x = this.tx(t), y = this.ty(t); this.claw(x - 14, y - 14, 0.8, 70, 0.5, 9, PAL.white); this.claw(x + 14, y - 14, Math.PI - 0.8, 70, 0.5, 9, PAL.white); this.add({ k: 'burst', x, y, life: 0.6, big: 2 }); this.parts(x, y, 40, { v0: 40, v1: 150, l0: 0.5, l1: 1.0, col: [PAL.white, PAL.gold, PAL.ember], g: 40 }); });
          this.hitAll(1, { crit: true, final: true });
        });
      } else if (s === 'trend') {
        this.add({ k: 'paw', x: MX, y: MY, life: 0.5 });
        this.later(at(0.04), () => { this.claw(MX - 8, MY - 16, 0.9, 48, 0.3, 6); S.shake = 0.25; this.parts(MX, MY, 16, { v0: 30, v1: 90, l0: 0.2, l1: 0.5, col: [PAL.gold, PAL.white, PAL.ember], g: 30 }); this.hit(0, 0.45); });
        this.later(at(0.16), () => { this.claw(MX + 8, MY - 14, 2.2, 48, 0.3, 6, PAL.white); S.shake = 0.35; S.zoom = 0.6; this.parts(MX, MY, 16, { v0: 30, v1: 100, l0: 0.2, l1: 0.5, col: [PAL.gold, PAL.white, PAL.ember], g: 30 }); this.hit(0, 0.55, { crit: true }); });
      } else if (s === 'troar') {
        this.add({ k: 'roar', x: CX + 26, y: FY - 34, sc: 1.2, life: 1.0 }); S.shake = 0.9; S.zoom = 1; S.flash = 0.25; this.lines(26, PAL.white, 0.5, 1);
        for (let k = 0; k < 4; k++) this.later(at(k * 0.12), () => { this.add({ k: 'arc', x: CX + 40, y: FY - 30, r0: 8, life: 0.55 }); this.ring(CX, FY - 2, 70 + k * 18, k % 2 ? PAL.gold : PAL.white, 0.5); });
        this.later(at(0.12), () => this.hitAll(0.35, { status: 'stagger' }));
        this.later(at(0.4), () => this.hitAll(0.25, { status: 'stagger' }));
        this.parts(CX, FY - 4, 40, { v0: 25, v1: 90, l0: 0.4, l1: 0.9, col: [PAL.dust, PAL.stone, PAL.gold], g: 40, a: 0, sp: 0.5 });
      } else if (s === 'tfrenzy') {
        S.flash = 0.3; S.shake = 0.8; S.zoom = 0.9; this.ring(CX, FY - 2, 50, PAL.red, 0.8); this.ring(CX, FY - 2, 34, PAL.orange, 0.65); this.ring(CX, FY - 2, 18, PAL.white, 0.5); this.lines(24, PAL.orange, 0.5, 1); this.add({ k: 'roar', x: CX + 4, y: FY - 52, sc: 1.1, life: 0.9 });
        this.parts(CX, FY - 4, 60, { v0: 20, v1: 80, l0: 0.5, l1: 1.1, col: [PAL.orange, PAL.red, PAL.gold, BK0], g: -30, a: -1.57, sp: 1.6 });
        for (let k = 0; k < 4; k++) this.later(at(k * 0.06), () => this.claw(CX + this.rnd(-14, 14), FY - this.rnd(12, 40), this.rnd(-1.2, -0.4), this.rnd(24, 36), 0.25, 4, PAL.orange));
      }
    }
    update(dt, sprite) {
      if (!this.running) return;
      dt = Math.min(0.05, dt); this.t += dt; const t = this.t, S = this.S;
      const [, , imp, fps] = ROW[this.skill];
      if (!this.trigd && t >= imp / fps - 1e-6) { this.trigd = true; this.trig(); }
      if (this.q.length) { this.q.sort((a, b) => a.at - b.at); while (this.q.length && this.q[0].at <= t + 1e-6) this.q.shift().fn(); }
      for (const f of this.fxs) { f.t += dt; if (f.k === 'p') { f.vy += f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; } }
      this.fxs = this.fxs.filter((f) => f.t < (f.life || 99));
      // บัฟ: ออร่าค้าง (ประกายไฟลอยขึ้น) · จางเมื่อสั่งหยุด
      if (this.skill === 'tfrenzy') {
        const fade = this.stopAt === null ? 1 : clamp(1 - (t - this.stopAt) / 0.4, 0, 1);
        this.buffA = Math.min(1, t / 0.3) * fade * (this.loop || t < DUR.tfrenzy - 0.3 ? 1 : clamp((DUR.tfrenzy - t) / 0.3, 0, 1));
        this.acc += dt * 26 * this.buffA;
        while (this.acc >= 1) { this.acc -= 1; this.add({ k: 'p', x: CX + this.rnd(-14, 14), y: FY - this.rnd(0, 40), vx: this.rnd(-4, 4), vy: -this.rnd(18, 40), g: 0, life: this.rnd(0.4, 0.8), col: [PAL.orange, PAL.red, BK0, PAL.gold][(this.r() * 4) | 0], s: 1 }); }
      }
      S.zoom = Math.max(0, S.zoom - dt * 2.4); if (S.dark > 0) S.dark -= dt; S.shake = Math.max(0, S.shake - dt); if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 1.6);
      this.shake.x = S.shake > 0 ? Math.round(this.rnd(-1, 1) * S.shake * 4) : 0; this.shake.y = S.shake > 0 ? Math.round(this.rnd(-1, 1) * S.shake * 3) : 0;
      this.screenFx.flash = Math.min(0.75, S.flash * 2); this.screenFx.skyDim = Math.min(0.55, Math.max(0, S.dark));
      const end = this.skill === 'tfrenzy' && this.loop ? this.stopAt !== null && t - this.stopAt >= 0.4 : t >= DUR[this.skill];
      if (end) { this.running = false; this.shake.x = this.shake.y = 0; this.screenFx.flash = this.screenFx.skyDim = 0; }
    }
    // ---------- วาด ----------
    R(x, y, w, h, col, a) { const c = this.c; c.globalAlpha = a == null ? 1 : clamp(a, 0, 1); c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }
    spr(img, x, y, sc, a, flip) { if (!img) return; const c = this.c, w = Math.round(img.width * sc), h = Math.round(img.height * sc); c.globalAlpha = clamp(a, 0, 1); c.save(); c.translate(Math.round(x), Math.round(y)); if (flip) c.scale(-1, 1); c.drawImage(img, -w / 2, -h / 2, w, h); c.restore(); }
    tg() { return this.tigerImg || tigerCv(); } th() { return this.tigerHeadImg || tigerHeadCv(); }
    drawBack(ctx) {
      if (!this.running) return;
      this.c = ctx; ctx.save(); ctx.imageSmoothingEnabled = false;
      if (!this.hostScreenFx && this.S.dark > 0) { ctx.globalAlpha = Math.min(0.62, this.S.dark * 1.2); ctx.fillStyle = '#08040a'; ctx.fillRect(0, 0, this.W, this.H); }
      if (this.skill === 'tfrenzy' && this.buffA > 0) {   // เสือเงาย่องหลังตัว
        const img = this.tigerBuffImg || this.tg();
        this.spr(img, CX - 4, FY - 24, this.tigerBuffImg ? 1.25 : 1.5, (0.22 + 0.12 * Math.sin(this.t * 7)) * this.buffA, false);
      }
      ctx.restore();
    }
    draw(ctx, sprite) {
      if (!this.running) return;
      this.c = ctx; ctx.save(); ctx.imageSmoothingEnabled = false;
      if (this.skill === 'tfrenzy' && this.loop && this.buffA > 0 && sprite) {   // ตัวแดงเรือง (บัฟค้าง: sprite = ภาพตัวละครจริงเฟรมปัจจุบัน)
        if (!this._tint) { this._tint = document.createElement('canvas'); this._tint.width = this._tint.height = CELL; }
        const tc = this._tint.getContext('2d'), sw = sprite.width || CELL, o = Math.round((sw - CELL) / 2);
        tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, CELL, CELL); tc.drawImage(sprite, -o, -o); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = 'rgb(255,70,30)'; tc.fillRect(0, 0, CELL, CELL);
        ctx.globalAlpha = (0.22 + 0.08 * Math.sin(this.t * 9)) * this.buffA; ctx.drawImage(this._tint, CX - CELL / 2, FY - FOOT);
      }
      const M = this.main();
      for (const f of this.fxs) {
        const p = f.t / (f.life || 1);
        if (f.k === 'p') this.R(f.x, f.y, f.s, f.s, f.col, 1 - p);
        else if (f.k === 'ring') { const r = f.rx * Math.min(1, p * 1.3), a = 1 - p; for (let i = 0; i < 48; i++) { const an = i / 48 * 6.283; this.R(f.x + Math.cos(an) * r, f.y + Math.sin(an) * r * (f.ry / f.rx), 3, 2, f.col, a); } }
        else if (f.k === 'burst') { const big = f.big || 0, n = big ? 20 : 12, r = (14 + big * 18) * Math.min(1, p * 2), a = 1 - p; for (let i = 0; i < n; i++) { const an = i / n * 6.283; for (let d = r * 0.3; d < r; d += 2) this.R(f.x + Math.cos(an) * d, f.y + Math.sin(an) * d, i % 2 ? 2 + big : 1, i % 2 ? 2 + big : 1, i % 3 ? PAL.gold : PAL.white, a); } }
        else if (f.k === 'lines') {   // เส้นความเร็ว: รอบเป้าหลัก (rad) / แนวนอนช่วงลำตัว
          const a = (1 - p) * 0.7; ctx.globalAlpha = a; ctx.fillStyle = f.col;
          for (let i = 0; i < f.n; i++) {
            if (f.rad) { const an = this.r() * 6.283, r0 = 14 + this.r() * 30, L = 14 + this.r() * 50; for (let d = 0; d < L; d += 2) ctx.fillRect(Math.round(this.tx(M) + Math.cos(an) * (r0 + d)), Math.round(FY - 26 + Math.sin(an) * (r0 + d) * 0.7), 1, 1); }
            else { const y = FY - 8 - this.r() * 56, x = CX - 60 + this.r() * (this.W - CX), L = 20 + this.r() * 60; ctx.fillRect(Math.round(x), Math.round(y), Math.round(L), 1); }
          }
        } else if (f.k === 'claw') {
          const pr = Math.min(1, f.t / 0.07), a = f.t < 0.07 ? 1 : Math.max(0, 1 - (f.t - 0.07) / (f.life - 0.07)), dx = Math.cos(f.ang), dy = Math.sin(f.ang), nx = -dy, ny = dx;
          for (let k = -1; k <= 1; k++) { const ox = nx * k * f.sp, oy = ny * k * f.sp; for (let i = 0; i <= f.len * pr; i++) { const u = i / f.len, cu = Math.sin(u * Math.PI) * 3 * (k === 0 ? 1.25 : 1), x = f.x - dx * f.len / 2 + dx * i + ox + nx * cu, y = f.y - dy * f.len / 2 + dy * i + oy + ny * cu, w = Math.max(1, Math.round((1 - Math.abs(u - 0.5) * 1.7) * 3)); this.R(x - 1, y - 1, w + 2, w + 2, f.col, a * 0.45); this.R(x, y, w, w, i % 9 < 6 ? PAL.white : f.col, a); } }
        } else if (f.k === 'leap') {   // เสือพุ่งความเร็วคงที่ (หัวเสือผ่านเป้าตรงเวลาโดน) + เงาตามหลัง
          const pr = Math.min(1, f.t / f.dur), a = f.t < f.dur ? 1 : Math.max(0, 1 - (f.t - f.dur) / 0.5);
          for (let g = 7; g >= 0; g--) { const q = Math.max(0, pr - g * 0.025), x = f.x0 + (f.x1 - f.x0) * q, y = f.y0 - Math.sin(Math.PI * q) * 16; this.spr(this.tg(), x, y, 1, a * (g ? 0.16 : 0.95) * (1 - g * 0.06), false); }
          const hx = f.x0 + (f.x1 - f.x0) * pr; for (let i = 0; i < 34; i++) { const yy = f.y0 - Math.sin(Math.PI * pr) * 16 + this.rnd(-12, 12); this.R(hx - this.rnd(8, 100) * pr, yy, this.rnd(4, 16), 1, i % 3 ? PAL.amber : PAL.white, a * 0.6); }
        } else if (f.k === 'orbit') {
          const a = f.t < 0.8 ? 1 : Math.max(0, 1 - (f.t - 0.8) / 0.2), L = [];
          for (let k = 0; k < 3; k++) { const an = f.t * 15 + k * 2.094, sn = Math.sin(an); L.push({ x: f.x + Math.cos(an) * 42, y: f.y + sn * 13, sc: 0.85 + 0.2 * sn, flip: -sn < 0, z: sn }); }
          for (let i = 0; i < 60; i++) { const an = f.t * 15 - i * 0.07, k = i % 3; this.R(f.x + Math.cos(an + k * 2.094) * 42, f.y + Math.sin(an + k * 2.094) * 13, 2, 1, i % 4 ? PAL.amber : PAL.white, a * (1 - i / 60) * 0.6); }
          L.sort((p1, p2) => p1.z - p2.z).forEach((o) => this.spr(this.tg(), o.x, o.y, o.sc, a * 0.92, o.flip));
        } else if (f.k === 'roar') {
          const a = p < 0.15 ? p / 0.15 : p > 0.7 ? Math.max(0, 1 - (p - 0.7) / 0.3) : 1, j = p < 0.6 ? Math.round(this.rnd(-1, 1)) : 0;
          this.spr(this.th(), f.x + j, f.y + (p < 0.6 ? Math.round(this.rnd(-1, 1)) : 0), f.sc, a * 0.9, false);
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; this.spr(this.th(), f.x, f.y, f.sc * 1.04, a * 0.18, false); ctx.restore();
        } else if (f.k === 'paw') { const a = 1 - p, s = Math.min(1, f.t / 0.06) * 10; this.R(f.x - s * 0.7, f.y - s * 0.3, s * 1.4, s * 0.9, PAL.orange, a); this.R(f.x - s * 0.8, f.y - s * 1.1, 3, 3, PAL.orange, a); this.R(f.x - s * 0.3, f.y - s * 1.4, 3, 3, PAL.orange, a); this.R(f.x + s * 0.2, f.y - s * 1.4, 3, 3, PAL.orange, a); this.R(f.x + s * 0.6, f.y - s * 1.1, 3, 3, PAL.orange, a); }
        else if (f.k === 'arc') { const r = f.r0 + Math.min(1, p * 1.4) * 90, a = 1 - p; for (let i = -14; i <= 14; i++) { const an = i * 0.055; this.R(f.x + Math.cos(an) * r, f.y + Math.sin(an) * r * 0.9, 2, 2, Math.abs(i) < 5 ? PAL.white : PAL.amber, a * (1 - Math.abs(i) / 16)); } }
      }
      ctx.globalAlpha = 1; ctx.restore();
    }
  }
  root.MuayTigerVfx = MuayTigerVfx;
  if (typeof module !== 'undefined') module.exports = { MuayTigerVfx };
})(typeof window !== 'undefined' ? window : globalThis);
