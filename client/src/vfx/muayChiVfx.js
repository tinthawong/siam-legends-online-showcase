// MuayChiVfx "นักมวยลมปราณ" (muay_chi) — 7 สกิล · Canvas 2D พิกเซลอาร์ต วาดด้วยโค้ด (+ ภาพฝ่ามือ 3 รูป)
//   พอร์ตจากชุดเดโม muay_chi_vfx_pack (MuayChiVfx.js ของผู้ใช้) ให้เป็นรูปแบบโมดูลเดียวกับ MuayTigerVfx (ระบบสไปรต์อาชีพ classSprites/skillVfx.ts)
//   ภาพ/จังหวะเหมือนเดโม · ต่างกัน: (1) จังหวะโดนตายตัว (ฝ่ามือ a1 บินคงที่ 0.22 วิ ไม่ขึ้นกับระยะ) ให้ server ตีตรงเฟรม shared/effectConfig.ts SKILL_HIT_PLAN
//   (2) โดนทุกเป้าที่ server เลือก (ไม่กรองระยะเอง) (3) ไม่มี hit-stop (4) ฟ้ามืด/แสงวาบเต็มจอให้เกมวาด (hostScreenFx) (5) ไม่มีป้ายชื่อสกิล/เลขดาเมจ/สัญลักษณ์สถานะ (เกมมีของตัวเอง)
//   (6) ภาพค้าง (ตราฝ่ามือ วงสะกด เกลียวตรึง) สั้นลงให้จบพร้อมท่า (ผู้ร่ายขยับไม่ได้จนจบท่า)
//   'cpalm'  a1 ฝ่ามือสะท้านปราณ (Lv.60)     : ฝ่ามือปราณพุ่งใส่เป้าหลัก ปักตราฝ่ามือ (ชะลอ = server)
//   'cwave'  a2 คลื่นปราณกระแทกกลับ (Lv.80)   : วงคลื่น 3 ชั้นรอบตัว ตัวใกล้โดนก่อน (chiWaveMs)
//   'cbind'  a3 ตรึงปราณชีพจร (Lv.100)        : กดจุดเป้าหลัก เกลียวปราณตรึง 4 จังหวะ (มึน = server)
//   'cgreat' u1 ฝ่ามือมหาปราณ (ไม้ตาย Lv.140) : รวมปราณ ฝ่ามือยักษ์กระแทกเป้าหลัก วงระเบิดแผ่ออก ตัวห่างเป้าหลักโดนทีหลัง · 3 จังหวะต่อตัว
//   'cdrain' t1 ปราณฟื้นกาย (Lv.70)           : ฝ่ามือดูดปราณจากเป้าหลัก สายปราณไหลกลับมาฟื้นตัว (ดูดเลือด = server)
//   'cpress' t2 สะกดปราณศัตรู (Lv.110)        : วงสะกด + เสาปราณกดทับทีละตัว (เป้าหลักก่อน แล้วไล่ตามระยะจากเป้าหลัก) · 2 จังหวะต่อตัว
//   'cfocus' b1 สมาธิปราณสมบูรณ์ (บัฟ Lv.120) : วงปราณ + โดมปราณรอบตัว ตัวฟ้าเรือง · opts.loop=true ค้างจนสั่ง fx.stop() (จาง 0.4 วิ)
// ออกแบบหันขวา (เกมกลับด้านทั้งฉากเมื่อหันซ้าย) · ผืนผ้าใบ: เท้าตัวละคร (CX,FY)=(144,116) · ตัวละคร (เซลล์ 64 เท้าแถว 53)
// opts: {targets:[{x,y}], tilePx, reach, w, h, loop, hostScreenFx, palmImg, palmMarkImg, palmBigImg, onHit:(e)=>{}}
//   targets: x = พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร · ตัวแรก = เป้าหลัก (ลำดับเดียวกับ server) · onHit({skill,index,x,y,power,crit,status,t})
// ท่าตัวละคร: fx.poseRC() → {row,col} ในแผ่น sprites/class/muay/chi-poses.png (tools/build_tiger_poses.py chi)
(function (root) {
  const CX = 144, FY = 116, W0 = CX + 7 * 32 + 16, H0 = 140, CELL = 64, FOOT = 53;
  /** ท่าในแผ่น chi-poses.png: แถว · จำนวนเฟรม · เฟรมที่เกิดผล · เฟรมต่อวินาที (ค่าจากเดโม) */
  const ROW = { cpalm: [0, 7, 3, 14], cwave: [1, 7, 3, 12], cbind: [2, 7, 4, 12], cgreat: [3, 9, 5, 9], cdrain: [4, 7, 3, 12], cpress: [5, 7, 4, 11], cfocus: [6, 9, 4, 10] };
  const IDLE_ROW = 7, IDLE_N = 7, IDLE_FPS = 7;
  const DUR = { cpalm: 1.1, cwave: 1.35, cbind: 2.65, cgreat: 2.6, cdrain: 1.6, cpress: 1.75, cfocus: 1.3 };
  const NAME = { cpalm: 'ฝ่ามือสะท้านปราณ', cwave: 'คลื่นปราณกระแทกกลับ', cbind: 'ตรึงปราณชีพจร', cgreat: 'ฝ่ามือมหาปราณ (ไม้ตาย)', cdrain: 'ปราณฟื้นกาย', cpress: 'สะกดปราณศัตรู', cfocus: 'สมาธิปราณสมบูรณ์ (บัฟ)' };
  /** ตัวเลขจังหวะ (วินาทีโมดูล นับจากเฟรมเกิดผล) — shared/effectConfig.ts / pathFxConfig.ts ใช้ค่าเดียวกัน (tools/test_arch_vfx.ts ตรวจ) */
  const PALM_T = 0.22;                       // a1 ฝ่ามือบินถึงเป้า
  const WAVE_V = 170, WAVE_MIN = 0.05, WAVE_MAX = 0.6;   // a2 คลื่นวิ่ง 170 หน่วย/วิ (เดโม)
  const BIND_AT = [0.05, 0.28, 1.2, 2.0], BIND_W = [0.45, 0.5, 0.18, 0.18];
  const GREAT_AT = [0.56, 0.84, 1.08], GREAT_W = [1, 0.3, 0.3], GREAT_V = 330;   // u1 วงระเบิดวิ่ง 330 หน่วย/วิ จากเป้าหลัก
  const DRAIN_AT = 0.04;
  const PRESS_AT = [0.3, 0.7], PRESS_W = [0.4, 0.25], PRESS_GAP = 0.07;
  const PAL = { cy: '#7cf0ff', wh: '#f2ffff', jd: '#5fe0a8', dk: '#0f4a58', tl: '#2a9ab0', bl: '#d23a28', gold: '#ffd664', ice: '#bff6ff' };
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ez = (q) => q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
  /** เวลาคลื่น a2 ถึงเป้าที่ระยะ x (วินาทีโมดูล นับจากเฟรมเกิดผล) */
  const waveHitD = (x) => clamp(Math.abs(x) / WAVE_V, WAVE_MIN, WAVE_MAX);
  // บิตแมปฝ่ามือ (สำรองเมื่อภาพยังโหลดไม่เสร็จ) — นิ้ว 4 นิ้ว ฝ่ามือ นิ้วโป้ง
  const PALM = (() => { const a = []; [[-5, 5], [-2, 7], [1, 6], [4, 4]].forEach(([x, h]) => { for (let y = -h; y < 0; y++) for (let w = 0; w < 2; w++) a.push([x + w, y]); });
    for (let y = 0; y < 6; y++) for (let x = -5; x <= 5; x++) a.push([x, y]); for (let y = 6; y < 8; y++) for (let x = -4; x <= 4; x++) a.push([x, y]);
    [[-6, 3], [-6, 2], [-7, 2], [-7, 1], [-8, 1], [-8, 0], [-9, 0], [-9, -1], [-6, 4], [-7, 3]].forEach((p) => a.push(p)); return a; })();

  class MuayChiVfx {
    constructor(skill = 'cpalm', seed = 5, opts = {}) {
      this.skill = ROW[skill] ? skill : 'cpalm'; this.seed = seed; this.loop = !!opts.loop; this.running = false;
      this.shake = { x: 0, y: 0 }; this.offset = { x: 0, y: 0 }; this.spriteAlpha = 1; this.hs = 0; this.onHit = opts.onHit || null;
      this.W = opts.w || W0; this.H = opts.h || H0; this.tilePx = opts.tilePx || 32; this.reach = opts.reach || 7 * this.tilePx; this.hostScreenFx = !!opts.hostScreenFx;
      this.img = { palm: opts.palmImg || null, palmMark: opts.palmMarkImg || null, palmBig: opts.palmBigImg || null };
      this.screenFx = { flash: 0, tint: '200,250,255', desat: 0, dim: 0, skyDim: 0 };
      this.setTargets(opts.targets); this.reset();
    }
    static get DURATION() { return Object.assign({}, DUR); } static get NAMES() { return NAME; } static get SIZE() { return { w: W0, h: H0, cx: CX, fy: FY, cell: CELL }; }
    static get ROWS() { return ROW; }
    static get TIMING() { return { PALM_T, WAVE_V, WAVE_MIN, WAVE_MAX, BIND_AT, BIND_W, GREAT_AT, GREAT_W, GREAT_V, DRAIN_AT, PRESS_AT, PRESS_W, PRESS_GAP }; }
    setTargets(list) { this.T = (list || []).map((t) => ({ x: t.x, y: t.y == null ? 22 : Math.max(18, t.y + 6) })); }
    reset() { this.r = rng(this.seed); this.t = 0; this.fxs = []; this.q = []; this.trigd = false; this.stopAt = null; this.buffA = 0; this.S = { shake: 0, flash: 0, dark: 0, zoom: 0, vig: 0 }; this.acc = 0; }
    start() { this.reset(); this.running = true; }
    stop() { if (this.running && this.stopAt === null) this.stopAt = this.t; }
    get active() { return this.running; }
    get duration() { return this.loop && this.skill === 'cfocus' ? Infinity : DUR[this.skill]; }
    poseKey() { return 'IDLE'; }
    /** ท่าตัวละครในแผ่น chi-poses.png ตามเวลา: ท่าสกิลเล่นจนครบเฟรมแล้วยืน */
    poseRC() {
      const [row, nf, , fps] = ROW[this.skill], cf = Math.floor(this.t * fps + 1e-6);
      if (cf < nf) return { row, col: cf };
      return { row: IDLE_ROW, col: Math.max(0, Math.floor((this.t - nf / fps) * IDLE_FPS + 1e-6)) % IDLE_N };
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
    streak(x, y, ang, len, life, col, w) { this.add({ k: 'streak', x, y, ang, len, life: life || 0.25, col: col || PAL.wh, w: w || 1 }); }
    star(x, y, sz, life, col) { this.add({ k: 'star', x, y, sz, life: life || 0.35, col: col || PAL.wh }); }
    palm(p) { this.add(Object.assign({ k: 'palm', sc: 1.3, life: 0.4, col: PAL.cy, dur: 0.2 }, p)); }
    seal(x, y, rx, life, col) { this.add({ k: 'seal', x, y, rx, life, col: col || PAL.cy }); }
    hit(i, power, extra) { const t = this.T[i]; if (!t || !this.onHit) return; this.onHit(Object.assign({ skill: this.skill, index: i, x: t.x, y: t.y, power, crit: false, status: null, t: this.t }, extra || {})); }
    /** ลำดับเป้าแบบ server mode "ring": เป้าหลักก่อน แล้วไล่ระยะแนวนอนจากเป้าหลัก (เท่ากัน = ลำดับเดิม) */
    rankFromMain() { const M = this.T[0]; if (!M) return []; return this.T.map((t, i) => ({ i, d: Math.abs(t.x - M.x) })).sort((a, b) => (a.i === 0 ? -1 : b.i === 0 ? 1 : a.d - b.d || a.i - b.i)); }
    // ---------- ทริกเกอร์ (เฟรมเกิดผลของท่า · เวลาโดนทั้งหมดคงที่ ตรงกับ SKILL_HIT_PLAN) ----------
    trig() {
      const s = this.skill, T0 = ROW[s][2] / ROW[s][3], at = (d) => T0 + d, M = this.main(), MX = this.tx(M), MY = this.ty(M), S = this.S;
      if (s === 'cpalm') {   // ฝ่ามือปราณพุ่งปักตราที่เป้า
        const sx = CX + 20, sy = FY - 26;
        this.palm({ img: 'palm', isc: 0.55, x0: sx, y0: sy, x1: MX - 6, y1: MY, sc: 1.1, dur: PALM_T, life: PALM_T + 0.04, col: PAL.cy, trail: 1 }); this.lines(10, PAL.ice, 0.25, 0); S.zoom = 0.4;
        this.later(at(PALM_T), () => {
          S.shake = 0.3; S.flash = 0.12; this.ring(MX, FY - 4, 26, PAL.cy, 0.4); this.ring(MX, MY, 14, PAL.wh, 0.3, 14); this.star(MX, MY, 12, 0.4);
          for (let k = 0; k < 6; k++) this.streak(MX, MY, k * 1.047 + this.rnd(-0.2, 0.2), this.rnd(14, 26), 0.25, k % 2 ? PAL.cy : PAL.wh);
          this.parts(MX, MY, 22, { v0: 25, v1: 80, l0: 0.3, l1: 0.7, col: [PAL.cy, PAL.wh, PAL.jd], g: -8 });
          this.palm({ img: 'palmMark', isc: 0.7, x: MX, y: MY - 16, sc: 0.8, life: 0.62, col: PAL.cy, hover: 1, a0: 0.8 }); this.seal(MX, FY - 2, 14, 0.62);
          this.hit(0, 1, { status: 'slow' });
        });
      } else if (s === 'cwave') {   // วงคลื่นรอบตัว 3 ชั้น
        const A = 80, cy = FY - 22; this.ring(CX, cy, 22, PAL.wh, 0.3, 26); this.lines(16, PAL.ice, 0.3, 1); S.zoom = 0.5; S.shake = 0.2;
        for (let k = 0; k < 3; k++) this.later(at(k * 0.13), () => { this.ring(CX, FY - 3, A * (1 + k * 0.18), k % 2 ? PAL.cy : PAL.ice, 0.55, A * 0.3); this.ring(CX, cy, A * 0.55, PAL.wh, 0.45, A * 0.18); S.shake = 0.25; });
        this.parts(CX, cy, 36, { v0: 30, v1: 110, l0: 0.35, l1: 0.8, col: [PAL.cy, PAL.wh, PAL.jd], g: 0 });
        this.T.forEach((t, i) => this.later(at(waveHitD(t.x)), () => {
          const x = this.tx(t), y = this.ty(t); this.seal(x, FY - 2, 13, 0.5); this.star(x, y, 10, 0.3); this.ring(x, y, 12, PAL.cy, 0.3, 12); this.parts(x, y, 12, { v0: 25, v1: 70, l0: 0.25, l1: 0.5, col: [PAL.cy, PAL.wh], g: 10 });
          this.hit(i, 1, { status: 'slow' });
        }));
      } else if (s === 'cbind') {   // กดจุด เส้นลมปราณ เกลียวตรึง
        this.star(MX, MY, 14, 0.5, PAL.wh); this.ring(MX, MY, 10, PAL.cy, 0.4, 10); S.zoom = 0.7; this.lines(12, PAL.ice, 0.3, 1);
        this.later(at(BIND_AT[0]), () => { S.shake = 0.25; for (let k = 0; k < 7; k++) this.streak(MX, MY, k * 0.9 + this.rnd(-0.2, 0.2), this.rnd(16, 34), 0.45, k % 3 ? PAL.cy : PAL.wh, 1 + (k % 2)); this.parts(MX, MY, 18, { v0: 20, v1: 70, l0: 0.3, l1: 0.7, col: [PAL.cy, PAL.wh], g: 0 }); this.hit(0, BIND_W[0]); });
        this.later(at(BIND_AT[1]), () => { this.add({ k: 'bind', x: MX, y: MY + 4, life: BIND_AT[3] - BIND_AT[1] + 0.3 }); this.seal(MX, FY - 2, 16, BIND_AT[3] - BIND_AT[1] + 0.3, PAL.jd); S.flash = 0.12; this.ring(MX, FY - 3, 20, PAL.jd, 0.45); this.hit(0, BIND_W[1], { status: 'stun', crit: true }); });
        this.later(at(BIND_AT[2]), () => { this.star(MX, MY, 12, 0.35, PAL.jd); this.hit(0, BIND_W[2]); });
        this.later(at(BIND_AT[3]), () => { this.star(MX, MY, 12, 0.35, PAL.jd); S.shake = 0.15; this.hit(0, BIND_W[3]); });
      } else if (s === 'cgreat') {   // รวมปราณ → ฝ่ามือยักษ์กระแทก → วงระเบิดแผ่จากเป้าหลัก
        const gx = CX + 16, gy = FY - 32, A = 130; S.dark = 2.0; this.seal(CX, FY - 2, 36, 1.1, PAL.wh); this.lines(16, PAL.ice, 0.5, 1);
        for (let k = 0; k < 22; k++) this.later(at(k * 0.025), () => { const a = this.rnd(0, 6.283), r = this.rnd(30, 55); this.add({ k: 'p', x: gx + Math.cos(a) * r, y: gy + Math.sin(a) * r * 0.8, vx: -Math.cos(a) * r * 2.6, vy: -Math.sin(a) * r * 2.1, g: 0, life: 0.4, col: k % 2 ? PAL.cy : PAL.wh, s: 1 }); });
        this.later(at(0.3), () => { S.zoom = 0.8; this.ring(gx, gy, 12, PAL.wh, 0.3, 12); this.palm({ img: 'palmBig', isc: 1.7, x0: gx, y0: gy - 14, x1: MX - 4, y1: FY - 30, sc: 6, dur: 0.24, life: 0.3, col: PAL.cy, trail: 1, a0: 0.85 }); });
        this.later(at(GREAT_AT[0]), () => {
          S.shake = 1.2; S.zoom = 2; S.flash = 0.9; S.vig = 1; this.lines(36, PAL.ice, 0.5, 1); this.add({ k: 'burst', x: MX, y: FY - 26, life: 0.6, big: 2 });
          [0, 0.09, 0.18, 0.28].forEach((d, k) => this.later(at(GREAT_AT[0] + d), () => { this.ring(MX, FY - 3, A * (0.5 + k * 0.3), k % 2 ? PAL.cy : PAL.wh, 0.7, A * 0.12 * (1 + k * 0.2)); this.ring(MX, FY - 30, 40 + k * 18, PAL.ice, 0.55, 34 + k * 14); }));
          for (let k = 0; k < 7; k++) this.streak(MX, FY - 26, k * 0.9, this.rnd(40, 90), 0.5, k % 2 ? PAL.cy : PAL.wh, 2);
          this.parts(MX, FY - 14, 60, { v0: 40, v1: 170, l0: 0.5, l1: 1.2, col: [PAL.wh, PAL.cy, PAL.jd, PAL.ice], g: 20 });
          [0.28, 0.52].forEach((d) => this.later(at(GREAT_AT[0] + d), () => { S.shake = 0.5; S.zoom = 0.9; this.ring(MX, FY - 3, A * 0.9, PAL.cy, 0.55, A * 0.22); this.ring(MX, FY - 3, A * 0.55, PAL.wh, 0.4, A * 0.14); }));
        });
        this.T.forEach((t, i) => {
          const d = Math.abs(t.x - M.x) / GREAT_V, x = this.tx(t), y = this.ty(t);
          this.later(at(GREAT_AT[0] + d), () => { this.star(x, y, 16, 0.5); this.ring(x, y, 16, PAL.wh, 0.35, 16); this.seal(x, FY - 2, 15, 0.8); this.hit(i, GREAT_W[0], { crit: true, final: true, status: 'stun' }); });
          this.later(at(GREAT_AT[1] + d), () => this.hit(i, GREAT_W[1]));
          this.later(at(GREAT_AT[2] + d), () => this.hit(i, GREAT_W[2]));
        });
      } else if (s === 'cdrain') {   // ดูดปราณ (เลือดแดง→ปราณเขียว) จากเป้ามาฟื้นตัวเอง
        this.palm({ img: 'palm', isc: 0.6, x: MX, y: MY, sc: 1.2, life: 0.7, col: PAL.jd, a0: 0.9, hover: 0 }); this.star(MX, MY, 12, 0.4, PAL.jd); this.ring(MX, FY - 3, 18, PAL.jd, 0.45); S.zoom = 0.4;
        this.later(at(DRAIN_AT), () => { S.shake = 0.2; this.parts(MX, MY, 14, { v0: 20, v1: 60, l0: 0.3, l1: 0.6, col: [PAL.bl, PAL.jd, PAL.wh], g: 0 }); this.hit(0, 1); });
        this.later(at(0.1), () => this.add({ k: 'thread', x0: MX, y0: MY, x1: CX + 4, y1: FY - 26, life: 1.0 }));
        this.later(at(0.75), () => {
          S.flash = 0.2; this.ring(CX, FY - 3, 32, PAL.jd, 0.6); this.ring(CX, FY - 26, 18, PAL.wh, 0.4, 18);
          for (let k = 0; k < 7; k++) this.add({ k: 'plus', x: CX + this.rnd(-16, 16), y: FY - this.rnd(10, 30), life: this.rnd(0.6, 0.85), vy: -this.rnd(14, 28) });
          this.parts(CX, FY - 20, 24, { v0: 15, v1: 55, l0: 0.4, l1: 0.8, col: [PAL.jd, PAL.wh, PAL.cy], g: -30, a: -1.57, sp: 1.6 });
        });
      } else if (s === 'cpress') {   // วงสะกดบนพื้นรอบเป้าหลัก แล้วเสาปราณกดทับทีละตัว
        const A = 110; this.seal(MX, FY - 2, A * 0.8, 1.35, PAL.cy); this.ring(MX, FY - 3, A * 0.6, PAL.jd, 0.6, A * 0.18); S.zoom = 0.7; this.lines(18, PAL.ice, 0.4, 1); S.dark = 0.8;
        this.rankFromMain().forEach((e, k) => {
          const t = this.T[e.i], x = this.tx(t), y = this.ty(t);
          this.later(at(PRESS_AT[0] - 0.12 + k * PRESS_GAP), () => this.add({ k: 'press', x, y, life: 0.6 }));
          this.later(at(PRESS_AT[0] + k * PRESS_GAP), () => { S.shake = 0.3; this.ring(x, FY - 3, 22, PAL.wh, 0.4); this.parts(x, FY - 4, 14, { v0: 25, v1: 80, l0: 0.3, l1: 0.6, col: [PAL.cy, PAL.wh, PAL.jd], g: 25, a: -1.57, sp: 1.4 }); this.seal(x, FY - 2, 12, 0.9, PAL.jd); this.hit(e.i, PRESS_W[0], { status: 'slow' }); });
          this.later(at(PRESS_AT[1] + k * PRESS_GAP), () => { S.shake = 0.12; this.star(x, y, 10, 0.3, PAL.jd); this.hit(e.i, PRESS_W[1], { status: 'armor_break' }); });
        });
        if (!this.T.length) this.later(at(0.2), () => { S.shake = 0.3; this.ring(MX, FY - 3, A, PAL.cy, 0.6); });
      } else if (s === 'cfocus') {   // โดมปราณป้องกัน
        S.flash = 0.2; S.shake = 0.4; S.zoom = 0.8; this.ring(CX, FY - 2, 50, PAL.jd, 0.8); this.ring(CX, FY - 2, 34, PAL.cy, 0.65); this.ring(CX, FY - 2, 18, PAL.wh, 0.5); this.lines(20, PAL.ice, 0.5, 1); this.add({ k: 'domeIn', life: 0.6 });
        this.parts(CX, FY - 4, 50, { v0: 15, v1: 70, l0: 0.5, l1: 1.1, col: [PAL.jd, PAL.cy, PAL.wh, PAL.gold], g: -24, a: -1.57, sp: 1.6 });
      }
    }
    update(dt, sprite) {
      if (!this.running) return;
      dt = Math.min(0.05, dt); this.t += dt; const t = this.t, S = this.S;
      const [, , imp, fps] = ROW[this.skill];
      if (!this.trigd && t >= imp / fps - 1e-6) { this.trigd = true; this.trig(); }
      if (this.q.length) { this.q.sort((a, b) => a.at - b.at); while (this.q.length && this.q[0].at <= t + 1e-6) this.q.shift().fn(); }
      for (const f of this.fxs) { f.t += dt; if (f.k === 'p') { f.vy += f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; } else if (f.k === 'plus') f.y += f.vy * dt; }
      this.fxs = this.fxs.filter((f) => f.t < (f.life || 99));
      if (this.skill === 'cfocus') {   // บัฟ: โดมค้าง + ปราณไหลเข้าตัว · จางเมื่อสั่งหยุด
        const fade = this.stopAt === null ? 1 : clamp(1 - (t - this.stopAt) / 0.4, 0, 1);
        this.buffA = Math.min(1, Math.max(0, t - imp / fps) / 0.3) * fade * (this.loop || t < DUR.cfocus - 0.3 ? 1 : clamp((DUR.cfocus - t) / 0.3, 0, 1));
        this.acc += dt * 36 * this.buffA;
        while (this.acc >= 1) { this.acc -= 1; const an = this.rnd(0, 6.283), r = this.rnd(30, 46); this.add({ k: 'p', x: CX + Math.cos(an) * r, y: FY - 22 + Math.sin(an) * r * 0.8, vx: -Math.cos(an) * r * 1.8, vy: -Math.sin(an) * r * 1.5, g: 0, life: 0.45, col: [PAL.cy, PAL.wh, PAL.jd][(this.r() * 3) | 0], s: 1 }); }
      }
      S.zoom = Math.max(0, S.zoom - dt * 2.4); S.vig = Math.max(0, S.vig - dt * 1.4); if (S.dark > 0) S.dark -= dt; S.shake = Math.max(0, S.shake - dt); if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 1.6);
      this.shake.x = S.shake > 0 ? Math.round(this.rnd(-1, 1) * S.shake * 4) : 0; this.shake.y = S.shake > 0 ? Math.round(this.rnd(-1, 1) * S.shake * 3) : 0;
      this.screenFx.flash = Math.min(0.7, S.flash * 2); this.screenFx.skyDim = Math.min(0.55, Math.max(0, S.dark));
      const end = this.skill === 'cfocus' && this.loop ? this.stopAt !== null && t - this.stopAt >= 0.4 : t >= DUR[this.skill];
      if (end) { this.running = false; this.shake.x = this.shake.y = 0; this.screenFx.flash = this.screenFx.skyDim = 0; }
    }
    // ---------- วาด ----------
    R(x, y, w, h, col, a) { const c = this.c; c.globalAlpha = a == null ? 1 : clamp(a, 0, 1); c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }
    drawPalm(x, y, sc, col, a, f) {
      const im = f && f.img && this.img[f.img];
      if (im && im.width) { const w = Math.round(im.width * f.isc), h = Math.round(im.height * f.isc); this.c.globalAlpha = clamp(a, 0, 1); this.c.drawImage(im, Math.round(x - w / 2), Math.round(y - h / 2), w, h); return; }
      for (const [px, py] of PALM) this.R(x + px * sc - sc * 0.5 - 1, y + py * sc - sc * 0.5 - 1, sc + 2, sc + 2, PAL.dk, a * 0.45);
      for (const [px, py] of PALM) { const core = py >= 1 && py <= 4 && Math.abs(px) <= 3; this.R(x + px * sc - sc * 0.5, y + py * sc - sc * 0.5, sc, sc, core ? PAL.wh : col, a); }
    }
    dome(front) {
      const a = this.buffA; if (this.skill !== 'cfocus' || a <= 0) return;
      const c = this.c, tt = this.t, pl = 0.65 + 0.35 * Math.sin(tt * 3), X = CX, Y = FY - 22, rx = 25, ry = 33;
      c.save();
      if (!front) { c.globalAlpha = 0.16 * pl * a; const g = c.createRadialGradient(X, Y, 4, X, Y, ry); g.addColorStop(0, 'rgba(120,240,255,0)'); g.addColorStop(1, 'rgba(120,240,255,1)'); c.fillStyle = g; c.beginPath(); c.ellipse(X, Y, rx, ry, 0, 0, 6.283); c.fill(); }
      else {
        c.globalAlpha = 0.55 * a * pl; c.strokeStyle = PAL.wh; c.lineWidth = 1; c.beginPath(); c.ellipse(X, Y, rx, ry, 0, 0, 6.283); c.stroke();
        c.globalAlpha = 0.25 * a; c.strokeStyle = PAL.cy; c.beginPath(); c.ellipse(X, Y, rx - 2, ry - 2, 0, 0, 6.283); c.stroke();
        for (let i = 0; i < 14; i++) { const an = tt * 0.8 + i * 0.449; this.R(X + Math.cos(an) * rx, Y + Math.sin(an) * ry, 2, 2, i % 3 ? PAL.cy : PAL.wh, a * 0.8 * (0.5 + 0.5 * Math.sin(tt * 4 + i))); }
        for (let k = 0; k < 3; k++) { const an = tt * 2.2 + k * 2.094; this.R(X + Math.cos(an) * (rx + 4), Y + Math.sin(an) * (ry + 3) * 0.5 + (k - 1) * 8, 2, 2, PAL.gold, a); }
      }
      c.restore();
    }
    drawBack(ctx) {
      if (!this.running) return;
      this.c = ctx; ctx.save(); ctx.imageSmoothingEnabled = false;
      if (!this.hostScreenFx && this.S.dark > 0) { ctx.globalAlpha = Math.min(0.6, this.S.dark * 1.2); ctx.fillStyle = '#04141a'; ctx.fillRect(0, 0, this.W, this.H); }
      // วงสะกด/ตราที่พื้นอยู่หลังตัวละคร
      for (const f of this.fxs) if (f.k === 'seal') this.drawSeal(f);
      this.dome(false);
      ctx.globalAlpha = 1; ctx.restore();
    }
    drawSeal(f) {
      const p = f.t / (f.life || 1), a = p < 0.12 ? p / 0.12 : p > 0.8 ? (1 - p) / 0.2 : 1, rx = f.rx, ry = rx * 0.32, n = Math.max(40, Math.round(rx * 2.4));
      for (let i = 0; i < n; i++) { const an = i / n * 6.283; this.R(f.x + Math.cos(an) * rx, f.y + Math.sin(an) * ry, 1, 1, f.col, a * 0.9); this.R(f.x + Math.cos(an) * rx * 0.66, f.y + Math.sin(an) * ry * 0.66, 1, 1, PAL.wh, a * 0.6); }
      for (let i = 0; i < 10; i++) { const an = i / 10 * 6.283 + f.t * 0.9; this.R(f.x + Math.cos(an) * rx * 0.83, f.y + Math.sin(an) * ry * 0.83, 2, 1, PAL.wh, a); }
      for (let k = 0; k < 2; k++) for (let s = 0; s < 3; s++) { const a0 = f.t * 0.6 + s * 2.094 + k * 1.047, a1 = a0 + 2.094, m = 14; for (let i = 0; i <= m; i++) { const u = i / m, ex = Math.cos(a0) * (1 - u) + Math.cos(a1) * u, ey = Math.sin(a0) * (1 - u) + Math.sin(a1) * u; this.R(f.x + ex * rx * 0.66, f.y + ey * ry * 0.66, 1, 1, k ? PAL.cy : f.col, a * 0.55); } }
      this.R(f.x - 1, f.y - 1, 3, 2, PAL.wh, a * 0.6);
    }
    draw(ctx, sprite) {
      if (!this.running) return;
      this.c = ctx; ctx.save(); ctx.imageSmoothingEnabled = false;
      if (this.skill === 'cfocus' && this.loop && this.buffA > 0 && sprite) {   // ตัวฟ้าเรือง (บัฟค้าง: sprite = ภาพตัวละครจริงเฟรมปัจจุบัน)
        if (!this._tint) { this._tint = document.createElement('canvas'); this._tint.width = this._tint.height = CELL; }
        const tc = this._tint.getContext('2d'), sw = sprite.width || CELL, o = Math.round((sw - CELL) / 2);
        tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, CELL, CELL); tc.drawImage(sprite, -o, -o); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = 'rgb(90,230,255)'; tc.fillRect(0, 0, CELL, CELL);
        ctx.globalAlpha = (0.2 + 0.06 * Math.sin(this.t * 6)) * this.buffA; ctx.drawImage(this._tint, CX - CELL / 2, FY - FOOT);
      }
      const M = this.main();
      for (const f of this.fxs) {
        const p = f.t / (f.life || 1);
        if (f.k === 'p') this.R(f.x, f.y, f.s, f.s, f.col, 1 - p);
        else if (f.k === 'ring') { const r = f.rx * Math.min(1, p * 1.3), a = 1 - p, n = Math.max(36, Math.round(r * 1.4)); for (let i = 0; i < n; i++) { const an = i / n * 6.283; this.R(f.x + Math.cos(an) * r, f.y + Math.sin(an) * r * (f.ry / f.rx), 3, 2, f.col, a); } }
        else if (f.k === 'burst') { const big = f.big || 0, n = big ? 20 : 12, r = (14 + big * 18) * Math.min(1, p * 2), a = 1 - p; for (let i = 0; i < n; i++) { const an = i / n * 6.283; for (let d = r * 0.3; d < r; d += 2) this.R(f.x + Math.cos(an) * d, f.y + Math.sin(an) * d, i % 2 ? 2 + big : 1, i % 2 ? 2 + big : 1, i % 3 ? PAL.cy : PAL.wh, a); } }
        else if (f.k === 'lines') {   // เส้นความเร็ว: รอบเป้าหลัก (rad) / แนวนอนช่วงลำตัว
          const a = (1 - p) * 0.7; ctx.globalAlpha = a; ctx.fillStyle = f.col;
          for (let i = 0; i < f.n; i++) {
            if (f.rad) { const an = this.r() * 6.283, r0 = 14 + this.r() * 30, L = 14 + this.r() * 50; for (let d = 0; d < L; d += 2) ctx.fillRect(Math.round(this.tx(M) + Math.cos(an) * (r0 + d)), Math.round(FY - 26 + Math.sin(an) * (r0 + d) * 0.7), 1, 1); }
            else { const y = FY - 8 - this.r() * 56, x = CX - 60 + this.r() * (this.W - CX), L = 20 + this.r() * 60; ctx.fillRect(Math.round(x), Math.round(y), Math.round(L), 1); }
          }
        } else if (f.k === 'streak') { const pr = Math.min(1, f.t / 0.06), a = f.t < 0.06 ? 1 : Math.max(0, 1 - (f.t - 0.06) / (f.life - 0.06)), dx = Math.cos(f.ang), dy = Math.sin(f.ang); for (let i = 0; i <= f.len * pr; i++) { const u = i / f.len, w = Math.max(1, Math.round((1 - u) * f.w * 1.6)); this.R(f.x + dx * i, f.y + dy * i, w, w, i % 7 < 4 ? PAL.wh : f.col, a); } }
        else if (f.k === 'star') { const a = 1 - p, s = f.sz * Math.sin(Math.min(1, p * 1.6) * Math.PI * 0.5 + 0.0001) * (1 - p * 0.4); for (let i = -s; i <= s; i++) { const w = Math.max(1, Math.round((1 - Math.abs(i) / s) * 3)); this.R(f.x + i, f.y, 1, w, f.col, a); this.R(f.x, f.y + i, w, 1, f.col, a); } this.R(f.x - 1, f.y - 1, 3, 3, '#fff', a); }
        else if (f.k === 'palm') {
          let x = f.x, y = f.y, a = (f.a0 == null ? 1 : f.a0) * (p > 0.6 ? Math.max(0, 1 - (p - 0.6) / 0.4) : 1);
          if (f.x1 != null) {
            const u = Math.min(1, f.t / f.dur), e = ez(u); x = f.x0 + (f.x1 - f.x0) * e; y = f.y0 + (f.y1 - f.y0) * e;
            if (f.trail) for (let g = 5; g >= 1; g--) { const e2 = ez(Math.max(0, u - g * 0.06)); this.drawPalm(f.x0 + (f.x1 - f.x0) * e2, f.y0 + (f.y1 - f.y0) * e2, f.sc, f.col, a * 0.12 * (6 - g) / 5, f); }
            if (f.t > f.dur) a *= Math.max(0, 1 - (f.t - f.dur) / Math.max(0.01, f.life - f.dur));
          } else if (f.hover != null) y += Math.sin(f.t * 5) * 1.2 - f.t * 2;
          this.drawPalm(Math.round(x), Math.round(y), f.sc, f.col, a, f);
        } else if (f.k === 'bind') {
          const a = p < 0.1 ? p / 0.1 : p > 0.8 ? (1 - p) / 0.2 : 1, L = [];
          for (let k = 0; k < 12; k++) { const an = f.t * 4.5 + k * 0.9, sn = Math.sin(an), h = f.y - 8 - k * 3.4 + (1 - Math.min(1, f.t * 3)) * 8; L.push({ x: f.x + Math.cos(an) * 11, y: h, z: sn }); }
          L.sort((a1, b1) => a1.z - b1.z).forEach((b) => { const s = b.z > 0 ? 3 : 2; this.R(b.x - s / 2, b.y, s, s, b.z > 0 ? PAL.wh : PAL.cy, a * (b.z > 0 ? 1 : 0.55)); this.R(b.x - s / 2 - 1, b.y - 1, s + 2, s + 2, PAL.jd, a * 0.25); });
          for (let k = 0; k < 12; k++) { const an = f.t * 4.5 + k * 0.9 + 0.45; this.R(f.x + Math.cos(an) * 11, f.y - 8 - k * 3.4 + (1 - Math.min(1, f.t * 3)) * 8, 1, 1, PAL.ice, a * 0.6); }
        } else if (f.k === 'thread') {
          const a = p > 0.8 ? (1 - p) / 0.2 : 1, n = 18, dx = f.x1 - f.x0, dy = f.y1 - f.y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
          for (let i = 0; i < n; i++) { const u = ((i / n) + f.t * 1.5) % 1, w = Math.sin(u * Math.PI) * 5 * Math.sin(f.t * 12 + i * 1.3), x = f.x0 + dx * u + nx * w, y = f.y0 + dy * u + ny * w + Math.sin(u * Math.PI) * -10, col = u < 0.35 ? PAL.bl : (u < 0.65 ? PAL.cy : PAL.jd); this.R(x - 1, y - 1, 3, 3, PAL.dk, a * 0.4); this.R(x, y, 2, 2, col, a); this.R(x, y, 1, 1, PAL.wh, a * 0.8); }
        } else if (f.k === 'plus') { const a = 1 - p; this.R(f.x - 1, f.y - 3, 2, 6, PAL.jd, a); this.R(f.x - 3, f.y - 1, 6, 2, PAL.jd, a); this.R(f.x - 0.5, f.y - 1.5, 1, 3, PAL.wh, a); }
        else if (f.k === 'press') {
          const dtt = 0.11, u = Math.min(1, f.t / dtt), top = -10 + (f.y - 8) * u, a = f.t < dtt ? 1 : Math.max(0, 1 - (f.t - dtt) / (f.life - dtt)), w = f.t < dtt ? 14 : 14 + (f.t - dtt) * 20, bot = FY + 6;
          this.R(f.x - w / 2, top, w, bot - top, PAL.tl, a * 0.35); this.R(f.x - w / 2 + 2, top, w - 4, bot - top, PAL.cy, a * 0.55); this.R(f.x - 2, top, 4, bot - top, PAL.wh, a);
          for (let i = 0; i < 8; i++) this.R(f.x + this.rnd(-w / 2, w / 2), this.rnd(top, bot), 1, this.rnd(2, 6), PAL.ice, a);
        } else if (f.k === 'domeIn') { const r = Math.min(1, f.t / 0.35), a = 1 - p; ctx.globalAlpha = a * 0.5; ctx.strokeStyle = PAL.wh; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(CX, FY - 22, 26 * r, 32 * r, 0, 0, 6.283); ctx.stroke(); }
      }
      this.dome(true);
      ctx.globalAlpha = 1; ctx.restore();
    }
  }
  root.MuayChiVfx = MuayChiVfx;
  if (typeof module !== 'undefined') module.exports = { MuayChiVfx };
})(typeof window !== 'undefined' ? window : globalThis);
