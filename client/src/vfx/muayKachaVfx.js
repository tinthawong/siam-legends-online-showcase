// MuayKachaVfx "นักมวยคชสาร" (muay_kacha) — 7 สกิล · Canvas 2D พิกเซลอาร์ต วาดด้วยโค้ด (+ ภาพช้างวิญญาณ 1 รูป)
//   พอร์ตจากชุดเดโม muay_kacha_vfx_pack (MuayKachaVfx.js ของผู้ใช้) ให้เป็นรูปแบบโมดูลเดียวกับ MuayTigerVfx / MuayChiVfx (ระบบสไปรต์อาชีพ classSprites/skillVfx.ts)
//   ภาพ/จังหวะเหมือนเดโม · ต่างกัน: (1) จังหวะโดนตายตัว (ตั้งเวลาไว้ล่วงหน้า ไม่ขึ้นกับเฟรมที่วาด) ให้ server ตีตรงเฟรม shared/effectConfig.ts SKILL_HIT_PLAN
//   (2) โดนทุกเป้าที่ server เลือก (ไม่กรองระยะเอง) (3) ไม่มี hit-stop / ซูม (4) ฟ้ามืด/แสงวาบเต็มจอให้เกมวาด (hostScreenFx) (5) ไม่มีป้ายชื่อสกิล/เลขดาเมจ/ไอคอนสถานะ (เกมมีของตัวเอง)
//   (6) ภาพค้าง (รอยแตกพื้น หินก้อนใหญ่) สั้นลงให้จบพร้อมท่า (ผู้ร่ายขยับไม่ได้จนจบท่า)
//   'kslam'  a1 งวงกระแทกภูผา (Lv.60)           : หมัดหนักกระแทกเป้าหลัก วงกระแทก + หินแหลม · 2 จังหวะ
//   'ktusk'  a2 งาช้างทะลวงเกราะ (Lv.80)         : งาช้างพุ่งทะลวงเป้าหลัก (ลดเกราะ = server) · 4 จังหวะ
//   'kstomp' a3 ช้างเหยียบพื้นสะเทือน (Lv.100)   : เท้าช้างยักษ์ร่วงเหยียบเป้าหลัก (มึน = server) · 2 จังหวะ
//   'kworld' u1 คชสารทลายโลก (ไม้ตาย Lv.140)    : ช้างวิญญาณพุ่งชน → รัว 7 ที → ระเบิดปิดท้าย · 9 จังหวะ
//   'ksweep' t1 เหวี่ยงงวงกวาด (Lv.70)           : เหวี่ยงงวงเป็นวงรอบตัว ทุกเป้าโดน 5 จังหวะ
//   'krocks' t2 ศิลาถล่มคชสาร (Lv.110)          : วงรูนรอยเท้าช้างรอบเป้าหลัก หินร่วง 7 ก้อน + ก้อนใหญ่ · ทุกเป้าโดน 8 จังหวะ
//   'kwrath' b1 ร่างคชสารพิโรธ (บัฟ Lv.120)      : วงพลัง + เงาช้างหลังตัว ตัวแดงเรือง · opts.loop=true ค้างจนสั่ง fx.stop() (จาง 0.4 วิ)
// ออกแบบหันขวา (เกมกลับด้านทั้งฉากเมื่อหันซ้าย) · ผืนผ้าใบ: เท้าตัวละคร (CX,FY)=(144,116) · ตัวละคร (เซลล์ 64 เท้าแถว 53)
// opts: {targets:[{x,y}], tilePx, reach, w, h, loop, hostScreenFx, beastImg, onHit:(e)=>{}}
//   targets: x = พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร · ตัวแรก = เป้าหลัก (ลำดับเดียวกับ server) · onHit({skill,index,x,y,power,crit,status,t})
// ท่าตัวละคร: fx.poseRC() → {row,col} ในแผ่น sprites/class/muay/kacha-poses.png (tools/build_tiger_poses.py kacha)
(function (root) {
  const CX = 144, FY = 116, W0 = CX + 7 * 32 + 16, H0 = 140, CELL = 64, FOOT = 53;
  /** ท่าในแผ่น kacha-poses.png: แถว · จำนวนเฟรม · เฟรมที่เกิดผล · เฟรมต่อวินาที (ค่าจากเดโม) */
  const ROW = { kslam: [0, 9, 7, 12], ktusk: [1, 7, 4, 12], kstomp: [2, 7, 4, 10], kworld: [3, 9, 6, 12], ksweep: [4, 9, 5, 14], krocks: [5, 7, 3, 10], kwrath: [6, 9, 4, 11] };
  const IDLE_ROW = 7, IDLE_N = 7, IDLE_FPS = 7;
  const DUR = { kslam: 1.5, ktusk: 1.3, kstomp: 2.0, kworld: 2.6, ksweep: 1.35, krocks: 2.65, kwrath: 1.4 };
  const NAME = { kslam: 'งวงกระแทกภูผา', ktusk: 'งาช้างทะลวงเกราะ', kstomp: 'ช้างเหยียบพื้นสะเทือน', kworld: 'คชสารทลายโลก (ไม้ตาย)', ksweep: 'เหวี่ยงงวงกวาด', krocks: 'ศิลาถล่มคชสาร', kwrath: 'ร่างคชสารพิโรธ (บัฟ)' };
  /** ตัวเลขจังหวะ (วินาทีโมดูล นับจากเฟรมเกิดผล) — shared/effectConfig.ts ใช้ค่าเดียวกัน (tools/test_arch_vfx.ts ตรวจ) */
  const SLAM_AT = [0, 0.15], SLAM_W = [1, 0.27];
  const TUSK_AT = [0.11, 0.26, 0.36, 0.46], TUSK_W = [1, 0.18, 0.21, 0.24];
  const STOMP_WAIT = 0.35, STOMP_DROP = 0.16, STOMP_AT = [0.51, 0.69], STOMP_W = [1, 0.34];
  const WORLD_AT = [0.38, 0.45, 0.52, 0.59, 0.66, 0.73, 0.8, 0.87, 1.01], WORLD_W = [0.1, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 1];
  const SWEEP_AT = [0.18, 0.25, 0.32, 0.39, 0.46], SWEEP_W = [0.14, 0.16, 0.18, 0.2, 0.22];
  // ศิลาถล่ม: ก้อนเล็ก 7 ก้อนเริ่มร่วงที่ 0.38 + i×0.11 ร่วง 0.22 วิ · ก้อนใหญ่เริ่ม 1.27 ร่วง 0.3 วิ
  const ROCK_ST = [0, 1, 2, 3, 4, 5, 6].map((i) => 0.38 + i * 0.11), ROCK_T = 0.22, BIG_ST = 0.38 + 7 * 0.11 + 0.12, BIG_T = 0.3;
  const ROCKS_AT = [...ROCK_ST.map((s) => s + ROCK_T), BIG_ST + BIG_T], ROCKS_W = [0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.6];
  const PAL = { ivory: '#fbefc8', ivory2: '#e9cf92', ochre: '#c48c3c', brown: '#5a341c', dust: '#c9a672', gold: '#ffd664', red: '#d23a28', stone: '#968c82', stone2: '#6a6058', white: '#fff', sky: '#bfe4ff', blue: '#9fd0ff' };
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ROCKC = {};
  /** ก้อนหินพิกเซล (สร้างครั้งเดียวแล้วแคช) — วาดทีละจุดด้วย fillRect */
  function rockCv(r, seed, glow) {
    const key = r + '_' + seed + (glow ? 'g' : ''); if (ROCKC[key]) return ROCKC[key];
    const d = 2 * r + 8, c = document.createElement('canvas'); c.width = c.height = d; const q = c.getContext('2d'), rs = rng(seed * 977 + r);
    const ph = [rs() * 6.28, rs() * 6.28, rs() * 6.28], tones = ['#c4b296', '#92806c', '#625448', '#3a302a'];
    const rad = (a) => r * (0.8 + 0.13 * Math.sin(2 * a + ph[0]) + 0.09 * Math.sin(3 * a + ph[1]) + 0.06 * Math.sin(5 * a + ph[2]));
    const inside = new Uint8Array(d * d), put = (x, y, col) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= d || y >= d) return; q.fillStyle = col; q.fillRect(x, y, 1, 1); };
    for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
      const dx = x - d / 2 + 0.5, dy = y - d / 2 + 0.5, a = Math.atan2(dy, dx), dist = Math.hypot(dx, dy), Rr = rad(a);
      if (dist <= Rr) { inside[y * d + x] = 1; const nx = dx / Rr, ny = dy / Rr, nz = Math.sqrt(Math.max(0, 1 - nx * nx * 0.9 - ny * ny * 0.9)), L = -0.5 * nx - 0.62 * ny + 0.62 * nz + (rs() - 0.5) * 0.2; put(x, y, dist > Rr - 1.2 ? '#281c16' : tones[L > 0.7 ? 0 : L > 0.32 ? 1 : L > -0.02 ? 2 : 3]); }
    }
    for (let k = 0; k < (glow ? 5 : 2); k++) { let x = d / 2 + (rs() - 0.5) * r * 1.1, y = d / 2 + (rs() - 0.5) * r * 1.1, an = rs() * 6.28; for (let s = 0; s < (glow ? 10 : 6); s++) { an += (rs() - 0.5) * 1.2; x += Math.cos(an) * 2; y += Math.sin(an) * 2; if (inside[(y | 0) * d + (x | 0)]) { put(x, y, glow ? '#ffd664' : '#281e1a'); if (glow) { put(x + 1, y, '#ff9628'); put(x, y + 1, '#ff9628'); } } } }
    return (ROCKC[key] = { c, d });
  }

  class MuayKachaVfx {
    constructor(skill = 'kslam', seed = 5, opts = {}) {
      this.skill = ROW[skill] ? skill : 'kslam'; this.seed = seed; this.loop = !!opts.loop; this.running = false;
      this.shake = { x: 0, y: 0 }; this.offset = { x: 0, y: 0 }; this.spriteAlpha = 1; this.hs = 0; this.onHit = opts.onHit || null;
      this.W = opts.w || W0; this.H = opts.h || H0; this.tilePx = opts.tilePx || 32; this.reach = opts.reach || 7 * this.tilePx; this.hostScreenFx = !!opts.hostScreenFx;
      this.beast = opts.beastImg || null;
      this.screenFx = { flash: 0, tint: '255,246,220', desat: 0, dim: 0, skyDim: 0 };
      this.setTargets(opts.targets); this.reset();
    }
    static get DURATION() { return Object.assign({}, DUR); } static get NAMES() { return NAME; } static get SIZE() { return { w: W0, h: H0, cx: CX, fy: FY, cell: CELL }; }
    static get ROWS() { return ROW; }
    static get TIMING() { return { SLAM_AT, SLAM_W, TUSK_AT, TUSK_W, STOMP_AT, STOMP_W, WORLD_AT, WORLD_W, SWEEP_AT, SWEEP_W, ROCKS_AT, ROCKS_W }; }
    setTargets(list) { this.T = (list || []).map((t) => ({ x: t.x, y: t.y == null ? 22 : Math.max(18, t.y + 6) })); }
    reset() { this.r = rng(this.seed); this.t = 0; this.fxs = []; this.q = []; this.trigd = false; this.stopAt = null; this.buffA = 0; this.S = { shake: 0, flash: 0, dark: 0 }; this.acc = 0; }
    start() { this.reset(); this.running = true; }
    stop() { if (this.running && this.stopAt === null) this.stopAt = this.t; }
    get active() { return this.running; }
    get duration() { return this.loop && this.skill === 'kwrath' ? Infinity : DUR[this.skill]; }
    poseKey() { return 'IDLE'; }
    /** ท่าตัวละครในแผ่น kacha-poses.png ตามเวลา: ท่าสกิลเล่นจนครบเฟรมแล้วยืน */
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
    hit(i, power, extra) { const t = this.T[i]; if (!t || !this.onHit) return; this.onHit(Object.assign({ skill: this.skill, index: i, x: t.x, y: t.y, power, crit: false, status: null, t: this.t }, extra || {})); }
    hitAll(power, extra) { this.T.forEach((_, i) => this.hit(i, power, extra)); }
    // ---------- ทริกเกอร์ (เฟรมเกิดผลของท่า · เวลาโดนทั้งหมดคงที่ ตรงกับ SKILL_HIT_PLAN) ----------
    trig() {
      const s = this.skill, T0 = ROW[s][2] / ROW[s][3], at = (d) => T0 + d, M = this.main(), MX = this.tx(M), S = this.S;
      if (s === 'kslam') {   // หมัดหนัก วงกระแทก 3 ชั้น หินแหลมดันขึ้นจากพื้น
        S.shake = 0.6; S.flash = 0.18; this.lines(30, PAL.gold, 0.4, 1);
        this.ring(MX, FY - 2, 62, PAL.ochre, 0.7); this.ring(MX, FY - 2, 42, PAL.ivory, 0.55); this.ring(MX, FY - 2, 22, PAL.gold, 0.4); this.add({ k: 'burst', x: MX - 8, y: FY - 24, life: 0.4, big: 1 }); this.add({ k: 'spikes', x: MX, n: 9, life: 0.8, h: 18, sp: 7 });
        this.parts(MX - 6, FY - 24, 40, { v0: 30, v1: 90, l0: 0.4, l1: 0.9, col: [PAL.ivory, PAL.gold, PAL.ochre], g: 70, a: Math.PI, sp: 1.5 }); this.parts(MX, FY - 2, 34, { v0: 20, v1: 70, l0: 0.5, l1: 1, col: [PAL.stone, PAL.stone2, PAL.brown], g: 110, a: -1.57, sp: 1.3 });
        this.later(at(SLAM_AT[0]), () => this.hit(0, SLAM_W[0], { crit: true }));
        this.later(at(SLAM_AT[1]), () => { S.shake = 0.2; this.hit(0, SLAM_W[1]); });
      } else if (s === 'ktusk') {   // งาช้างพุ่งทะลวง เศษเกราะสีฟ้ากระจาย
        this.add({ k: 'tusk', x0: CX + 22, y0: FY - 26, x1: MX + 30, life: 0.6 }); this.lines(22, PAL.white, 0.3, 0);
        this.later(at(TUSK_AT[0]), () => {
          S.shake = 0.5; S.flash = 0.3; this.parts(MX, FY - 30, 36, { v0: 30, v1: 100, l0: 0.4, l1: 0.9, col: ['#6a8ac8', '#c9d9ff', '#2a3a5a', PAL.ivory], g: 80 }); this.parts(MX, FY - 26, 26, { v0: 25, v1: 70, l0: 0.25, l1: 0.5, col: [PAL.ivory, PAL.white], g: 10, a: 0, sp: 1.2 });
          this.add({ k: 'burst', x: MX, y: FY - 28, life: 0.3, big: 1 }); this.ring(MX, FY - 26, 30, PAL.white, 0.35, 12); this.hit(0, TUSK_W[0], { crit: true, status: 'armor_break' });
        });
        for (let i = 1; i < TUSK_AT.length; i++) this.later(at(TUSK_AT[i]), () => { S.shake = 0.12; this.parts(MX, FY - 26, 8, { v0: 20, v1: 50, l0: 0.2, l1: 0.4, col: [PAL.ivory, PAL.white], g: 10, a: 0, sp: 1.5 }); this.hit(0, TUSK_W[i]); });
      } else if (s === 'kstomp') {   // เท้าช้างยักษ์ร่วงจากฟ้า
        this.add({ k: 'foot', x: MX, life: STOMP_WAIT + STOMP_DROP + 0.95 });
        this.later(at(STOMP_AT[0]), () => {
          S.shake = 1; S.flash = 0.5; this.lines(30, PAL.gold, 0.4, 1); this.ring(MX, FY - 2, 86, PAL.ochre, 0.8); this.ring(MX, FY - 2, 56, PAL.ivory, 0.6); this.ring(MX, FY - 2, 30, PAL.gold, 0.45);
          this.add({ k: 'spikes', x: MX, n: 15, life: 1, h: 20, sp: 8 }); this.parts(MX, FY - 2, 60, { v0: 25, v1: 100, l0: 0.5, l1: 1.1, col: [PAL.dust, PAL.stone, PAL.brown], g: 110, a: -1.57, sp: 1.6 }); this.add({ k: 'crack', x: MX, life: 1.0 });
          this.hit(0, STOMP_W[0], { crit: true, status: 'stun' });
        });
        this.later(at(STOMP_AT[1]), () => { S.shake = 0.3; this.hit(0, STOMP_W[1]); });
      } else if (s === 'kworld') {   // ช้างวิญญาณพุ่งชน → รัว 7 ที → ระเบิดปิดท้าย
        S.dark = 1.5; this.lines(26, PAL.sky, 0.5, 0); this.add({ k: 'ele', x0: CX - 220, x1: MX - 104, y: FY + 2, life: 0.75, sc: 1.7 });
        this.later(at(WORLD_AT[0]), () => {
          S.shake = 0.9; S.flash = 0.6; this.ring(MX, FY - 2, 90, PAL.blue, 0.9); this.ring(MX, FY - 2, 60, PAL.ivory, 0.7); this.ring(MX, FY - 2, 36, PAL.gold, 0.55); this.ring(MX, FY - 2, 20, PAL.red, 0.45);
          this.add({ k: 'burst', x: MX, y: FY - 28, life: 0.5, big: 2 }); this.add({ k: 'spikes', x: MX, n: 15, life: 1, h: 26, sp: 9 }); this.lines(36, PAL.gold, 0.5, 1);
          this.parts(MX, FY - 6, 70, { v0: 30, v1: 120, l0: 0.6, l1: 1.3, col: [PAL.stone, PAL.stone2, PAL.brown, PAL.dust], g: 120, a: -1.57, sp: 1.6 }); this.parts(MX, FY - 26, 60, { v0: 40, v1: 130, l0: 0.5, l1: 1.1, col: [PAL.sky, PAL.white, PAL.gold, PAL.red], g: 30 });
          this.hit(0, WORLD_W[0], { crit: true });
        });
        for (let i = 1; i <= 7; i++) this.later(at(WORLD_AT[i]), () => { S.shake = 0.35; S.flash = 0.12; this.parts(MX, FY - 26, 10, { v0: 30, v1: 80, l0: 0.25, l1: 0.5, col: [PAL.sky, PAL.gold, PAL.white], g: 40 }); this.hit(0, WORLD_W[i], { crit: i % 3 === 0 }); });
        this.later(at(WORLD_AT[8]), () => { S.shake = 1.2; S.flash = 1; this.ring(MX, FY - 2, 120, PAL.white, 1, 40); this.add({ k: 'burst', x: MX, y: FY - 28, life: 0.7, big: 3 }); this.parts(MX, FY - 26, 90, { v0: 50, v1: 160, l0: 0.6, l1: 1.3, col: [PAL.white, PAL.gold, PAL.sky, PAL.red], g: 40 }); this.hit(0, WORLD_W[8], { crit: true, final: true }); });
      } else if (s === 'ksweep') {   // เหวี่ยงงวงเป็นโค้ง 3 ชั้น
        this.add({ k: 'sweep', x: CX + 2, y: FY - 26, life: 0.5, r: 36 }); this.later(at(0.08), () => this.add({ k: 'sweep', x: CX + 2, y: FY - 24, life: 0.5, r: 46 })); this.later(at(0.16), () => this.add({ k: 'sweep', x: CX + 2, y: FY - 22, life: 0.5, r: 56 })); this.lines(18, PAL.ivory, 0.4, 0);
        SWEEP_AT.forEach((d, i) => this.later(at(d), () => {
          S.shake = 0.14; this.T.forEach((t) => this.parts(this.tx(t) - 6, this.ty(t), 8, { v0: 20, v1: 55, l0: 0.2, l1: 0.45, col: [PAL.ivory, PAL.ivory2, PAL.white], a: t.x >= 0 ? 0 : Math.PI, sp: 1.2 }));
          this.hitAll(SWEEP_W[i], { crit: i === 4 });
        }));
      } else if (s === 'krocks') {   // วงรูน + หินร่วง 7 ก้อน + ก้อนใหญ่
        const L = [[-46, 3, 7, 1], [-30, -5, 8, 2], [-14, 5, 9, 3], [6, -4, 8, 4], [24, 4, 9, 5], [42, -3, 7, 6], [-4, 9, 8, 7]];
        this.add({ k: 'rocks', x: MX, life: DUR.krocks - T0, rk: L.map(([ox, oy, r, sd], i) => ({ x: MX + ox, gy: FY + oy, r, sd, st: ROCK_ST[i], T: ROCK_T, land: false, tl: 0 })), big: { x: MX, gy: FY + 2, r: 16, sd: 9, st: BIG_ST, T: BIG_T, land: false, tl: 0, big: true } });
        ROCKS_AT.forEach((d, i) => this.later(at(d), () => this.hitAll(ROCKS_W[i], i === 7 ? { crit: true } : null)));
      } else if (s === 'kwrath') {   // บัฟ: วงพลังแดงทอง หินแหลมแดง
        S.flash = 0.3; S.shake = 0.7; this.ring(CX, FY - 2, 50, PAL.red, 0.8); this.ring(CX, FY - 2, 34, PAL.gold, 0.65); this.ring(CX, FY - 2, 18, PAL.white, 0.5); this.lines(24, PAL.red, 0.5, 1);
        this.parts(CX, FY - 4, 60, { v0: 20, v1: 80, l0: 0.5, l1: 1.1, col: [PAL.gold, PAL.red, PAL.ivory], g: -30, a: -1.57, sp: 1.6 }); this.add({ k: 'spikes', x: CX, n: 11, life: 0.7, h: 12, sp: 6, col: 1 });
      }
    }
    /** หินแต่ละก้อนของศิลาถล่ม: ตกถึงพื้น → วงฝุ่น/ระเบิด · ค้าง แล้วแตกเป็นเศษ */
    stepRocks(f, dt) {
      const S = this.S;
      for (const k of f.rk.concat([f.big])) {
        const t = f.t - k.st;
        if (!k.land && t >= k.T) {
          k.land = true; k.tl = 0;
          if (k.big) {
            S.shake = 1; S.flash = 0.45; this.ring(k.x, FY - 2, 100, PAL.ochre, 0.8); this.ring(k.x, FY - 2, 66, PAL.ivory, 0.6); this.ring(k.x, FY - 2, 36, PAL.gold, 0.5); this.add({ k: 'spikes', x: k.x, n: 13, life: 1, h: 24, sp: 8 }); this.add({ k: 'crack', x: k.x, life: 1.0 }); this.lines(30, PAL.gold, 0.4, 1);
            this.parts(k.x, k.gy - 8, 70, { v0: 30, v1: 120, l0: 0.5, l1: 1.1, col: [PAL.stone, PAL.stone2, PAL.brown, PAL.dust, PAL.gold], g: 120, a: -1.57, sp: 1.5 });
          } else { S.shake = Math.max(S.shake, 0.22); this.ring(k.x, k.gy, k.r + 14, PAL.dust, 0.4); this.parts(k.x, k.gy - 3, 16, { v0: 20, v1: 60, l0: 0.3, l1: 0.7, col: [PAL.dust, PAL.stone, PAL.stone2], g: 100, a: -1.57, sp: 1.4 }); }
        } else if (k.land) {
          k.tl += dt; const hold = k.big ? 0.4 : 0.5;
          if (!k.crumbled && k.tl >= hold) { k.crumbled = true; this.parts(k.x, k.gy - k.r, k.big ? 50 : 14, { v0: 15, v1: k.big ? 90 : 50, l0: 0.4, l1: 0.8, col: [PAL.stone, PAL.stone2, PAL.gold, PAL.dust], g: 90, a: -1.57, sp: 2.5 }); if (k.big) { this.ring(k.x, FY - 2, 70, PAL.gold, 0.6); this.add({ k: 'burst', x: k.x, y: FY - 14, life: 0.4, big: 1 }); } }
        }
      }
    }
    update(dt, sprite) {
      if (!this.running) return;
      dt = Math.min(0.05, dt); this.t += dt; const t = this.t, S = this.S;
      const [, , imp, fps] = ROW[this.skill];
      if (!this.trigd && t >= imp / fps - 1e-6) { this.trigd = true; this.trig(); }
      if (this.q.length) { this.q.sort((a, b) => a.at - b.at); while (this.q.length && this.q[0].at <= t + 1e-6) this.q.shift().fn(); }
      for (const f of this.fxs) { f.t += dt; if (f.k === 'p') { f.vy += f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; } else if (f.k === 'rocks') this.stepRocks(f, dt); }
      this.fxs = this.fxs.filter((f) => f.t < (f.life || 99));
      if (this.skill === 'kwrath') {   // บัฟ: เงาช้าง + ประกายลอยขึ้นค้าง · จางเมื่อสั่งหยุด
        const fade = this.stopAt === null ? 1 : clamp(1 - (t - this.stopAt) / 0.4, 0, 1);
        this.buffA = Math.min(1, Math.max(0, t - imp / fps) / 0.3) * fade * (this.loop || t < DUR.kwrath - 0.3 ? 1 : clamp((DUR.kwrath - t) / 0.3, 0, 1));
        this.acc += dt * 30 * this.buffA;
        while (this.acc >= 1) { this.acc -= 1; this.add({ k: 'p', x: CX + this.rnd(-14, 14), y: FY - this.rnd(0, 40), vx: this.rnd(-4, 4), vy: -this.rnd(18, 40), g: 0, life: this.rnd(0.4, 0.8), col: [PAL.gold, PAL.red, PAL.ivory][(this.r() * 3) | 0], s: 1 }); }
      }
      if (S.dark > 0) S.dark -= dt; S.shake = Math.max(0, S.shake - dt); if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 1.6);
      this.shake.x = S.shake > 0 ? Math.round(this.rnd(-1, 1) * S.shake * 4) : 0; this.shake.y = S.shake > 0 ? Math.round(this.rnd(-1, 1) * S.shake * 3) : 0;
      this.screenFx.flash = Math.min(0.7, S.flash * 2); this.screenFx.skyDim = Math.min(0.55, Math.max(0, S.dark));
      const end = this.skill === 'kwrath' && this.loop ? this.stopAt !== null && t - this.stopAt >= 0.4 : t >= DUR[this.skill];
      if (end) { this.running = false; this.shake.x = this.shake.y = 0; this.screenFx.flash = this.screenFx.skyDim = 0; }
    }
    // ---------- วาด ----------
    R(x, y, w, h, col, a) { const c = this.c; c.globalAlpha = a == null ? 1 : clamp(a, 0, 1); c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }
    eleAt(x, yb, sc, a) { const B = this.beast; if (!B || !B.width) return; this.c.globalAlpha = clamp(a, 0, 1); const bw = B.width * sc * (48 / B.height), bh = 48 * sc; this.c.drawImage(B, Math.round(x), Math.round(yb - bh), Math.round(bw), Math.round(bh)); }
    drawBack(ctx) {
      if (!this.running) return;
      this.c = ctx; ctx.save(); ctx.imageSmoothingEnabled = false;
      if (!this.hostScreenFx && this.S.dark > 0) { ctx.globalAlpha = Math.min(0.6, this.S.dark * 1.2); ctx.fillStyle = '#08040a'; ctx.fillRect(0, 0, this.W, this.H); }
      for (const f of this.fxs) if (f.k === 'crack') this.drawCrack(f); else if (f.k === 'rocks') this.drawRune(f);
      const B = this.beast;   // ร่างคชสารพิโรธ: เงาช้างวิญญาณหลังตัว
      if (this.skill === 'kwrath' && this.buffA > 0 && B && B.width) { const k = 48 / B.height; ctx.globalAlpha = (0.2 + 0.12 * Math.sin(this.t * 6)) * this.buffA; ctx.drawImage(B, Math.round(CX - 52), Math.round(FY - 60), Math.round(B.width * k * 1.3), Math.round(48 * 1.3)); }
      ctx.globalAlpha = 1; ctx.restore();
    }
    drawCrack(f) { const a = f.t < f.life * 0.6 ? 1 : 1 - (f.t - f.life * 0.6) / (f.life * 0.4); for (let b = 0; b < 9; b++) { let x = f.x, an = (b / 9) * 3.14 + 0.2; for (let i = 0; i < 13; i++) { an += Math.sin(i * 2.3 + b) * 0.5; x += Math.cos(an) * 3.5; this.R(x, FY - 1 + Math.sin(an) * 1.5 * (b % 2 ? 1 : -0.6), 2, 1, PAL.brown, a); } } }
    drawRune(f) {   // วงรูนรอยเท้าช้างเรืองที่พื้น (จางหลังก้อนใหญ่ตก)
      const X = f.x, r0 = Math.min(1, f.t / 0.35), a = r0 * (f.big.land ? Math.max(0, 1 - f.big.tl / 0.7) : 1); if (a <= 0) return;
      for (let i = 0; i < 72; i++) { const an = i / 72 * 6.283, pu = 0.6 + 0.4 * Math.sin(f.t * 8 + i * 0.5); this.R(X + Math.cos(an) * 58 * r0, FY + 2 + Math.sin(an) * 15 * r0, i % 2 ? 2 : 1, 1, i % 3 ? PAL.gold : PAL.white, a * pu); }
      for (let i = 0; i < 12; i++) { const an = i / 12 * 6.283; for (let d = 0; d < 4; d++) this.R(X + Math.cos(an) * (48 + d) * r0, FY + 2 + Math.sin(an) * (12.5 + d * 0.25) * r0, 1, 1, PAL.gold, a * 0.8); }
      for (let yy = -9; yy <= 9; yy++) { const w = Math.round(Math.sqrt(Math.max(0, 1 - (yy / 9) ** 2)) * 14 * r0); this.R(X - w, FY + 2 + yy * 0.45, w * 2, 1, PAL.gold, a * 0.12); }
      [[-9, -5], [-3, -7], [3, -7], [9, -5]].forEach(([tx, ty]) => this.R(X + tx * r0 - 1, FY + 2 + ty * 0.5, 3, 2, PAL.gold, a * 0.5 * (0.7 + 0.3 * Math.sin(f.t * 10))));
    }
    drawRocks(f) {
      for (const k of f.rk.concat([f.big])) {
        const t = f.t - k.st, H = k.big ? 120 : 80;
        if (t > -0.25 && !k.land) { const pa = clamp((t + 0.25) / 0.25, 0, 1), rr = k.r * (k.big ? 1.5 : 1.2); for (let yy = -2; yy <= 2; yy++) { const w = Math.round(Math.sqrt(Math.max(0, 1 - (yy / 3) ** 2)) * rr * pa); this.R(k.x - w, k.gy + yy, w * 2, 1, '#000', 0.3 * pa); } }
        if (t < 0) continue;
        const cv = rockCv(k.r, k.sd, k.big);
        if (!k.land) {
          const e = Math.pow(Math.min(1, t / k.T), 2), cy = k.gy - k.r - H * (1 - e);
          for (let s = 0; s < 44; s += 2) { const a = (1 - s / 44) * 0.7 * Math.min(1, t / 0.06); this.R(k.x - k.r * 0.5 + this.rnd(-1, 1), cy - s - k.r * 0.6, k.r, 2, s < 10 ? PAL.white : s < 24 ? PAL.gold : '#d2561a', a * 0.8); }
          this.c.globalAlpha = 1; this.c.drawImage(cv.c, Math.round(k.x - cv.d / 2), Math.round(cy - cv.d / 2));
        } else {
          const hold = k.big ? 0.4 : 0.5, u = k.tl - hold, al = u < 0 ? 1 : Math.max(0, 1 - u / 0.3);
          if (al > 0) { const sh = k.big && u < 0 && k.tl > hold - 0.3 ? Math.round(this.rnd(-1, 1)) : 0; this.R(k.x - k.r * 1.1, k.gy, k.r * 2.2, 2, '#1a0e08', 0.5 * al); this.c.globalAlpha = al; this.c.drawImage(cv.c, Math.round(k.x - cv.d / 2) + sh, Math.round(k.gy - k.r - cv.d / 2)); }
        }
      }
    }
    draw(ctx, sprite) {
      if (!this.running) return;
      this.c = ctx; ctx.save(); ctx.imageSmoothingEnabled = false;
      if (this.skill === 'kwrath' && this.loop && this.buffA > 0 && sprite) {   // ตัวแดงเรือง (บัฟค้าง: sprite = ภาพตัวละครจริงเฟรมปัจจุบัน)
        if (!this._tint) { this._tint = document.createElement('canvas'); this._tint.width = this._tint.height = CELL; }
        const tc = this._tint.getContext('2d'), sw = sprite.width || CELL, o = Math.round((sw - CELL) / 2);
        tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, CELL, CELL); tc.drawImage(sprite, -o, -o); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = 'rgb(255,60,30)'; tc.fillRect(0, 0, CELL, CELL);
        ctx.globalAlpha = (0.24 + 0.06 * Math.sin(this.t * 6)) * this.buffA; ctx.drawImage(this._tint, CX - CELL / 2, FY - FOOT);
      }
      const M = this.main();
      for (const f of this.fxs) {
        const p = f.t / (f.life || 1);
        if (f.k === 'p') this.R(f.x, f.y, f.s, f.s, f.col, 1 - p);
        else if (f.k === 'ring') { const r = f.rx * Math.min(1, p * 1.3), a = 1 - p, n = Math.max(36, Math.round(r * 1.2)); for (let i = 0; i < n; i++) { const an = i / n * 6.283; this.R(f.x + Math.cos(an) * r, f.y + Math.sin(an) * r * (f.ry / f.rx), 3, 2, f.col, a); } }
        else if (f.k === 'burst') { const big = f.big || 0, n = big ? 20 : 12, r = (14 + big * 18) * Math.min(1, p * 2), a = 1 - p; for (let i = 0; i < n; i++) { const an = i / n * 6.283; for (let d = r * 0.3; d < r; d += 2) this.R(f.x + Math.cos(an) * d, f.y + Math.sin(an) * d, i % 2 ? 2 + big : 1, i % 2 ? 2 + big : 1, i % 3 ? PAL.ivory : PAL.gold, a); } }
        else if (f.k === 'lines') {   // เส้นความเร็ว: รอบเป้าหลัก (rad) / แนวนอนช่วงลำตัว
          ctx.globalAlpha = (1 - p) * 0.7; ctx.fillStyle = f.col;
          for (let i = 0; i < f.n; i++) {
            if (f.rad) { const an = this.r() * 6.283, r0 = 14 + this.r() * 30, L = 14 + this.r() * 50; for (let d = 0; d < L; d += 2) ctx.fillRect(Math.round(this.tx(M) + Math.cos(an) * (r0 + d)), Math.round(FY - 26 + Math.sin(an) * (r0 + d) * 0.7), 1, 1); }
            else { const y = FY - 8 - this.r() * 56, x = CX - 60 + this.r() * (this.W - CX), L = 20 + this.r() * 60; ctx.fillRect(Math.round(x), Math.round(y), Math.round(L), 1); }
          }
        } else if (f.k === 'spikes') {
          const n = f.n, sp = f.sp || 6;
          for (let i = 0; i < n; i++) { const ox = (i - (n - 1) / 2) * sp, tt = f.t - Math.abs(i - (n - 1) / 2) * 0.03; if (tt < 0) continue; const h = Math.min(1, tt / 0.08) * (f.h * (0.6 + 0.4 * ((i * 7) % 3) / 2)), a = tt < 0.5 ? 1 : Math.max(0, 1 - (tt - 0.5) / 0.3); for (let j = 0; j < h; j++) { const w = Math.max(1, Math.round((1 - j / h) * (sp * 0.5) + 0.5)); this.R(f.x + ox - w / 2, FY + 2 - j, w, 1, f.col ? (j > h * 0.6 ? PAL.gold : PAL.red) : (j > h * 0.7 ? PAL.ivory : (j % 4 < 2 ? PAL.stone : PAL.stone2)), a); } }
        } else if (f.k === 'tusk') {
          const L = f.x1 - f.x0, pr = Math.min(1, f.t / 0.1), a = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4, hx = f.x0 + L * pr;
          for (let x = f.x0; x < hx; x += 1) { const w = Math.max(1, 6 * (1 - (x - f.x0) / L) + 1); this.R(x, f.y0 - w / 2, 1, w, PAL.ivory, a); this.R(x, f.y0 - 1, 1, 2, PAL.white, a); }
          this.R(hx, f.y0 - 8, 3, 16, PAL.white, a); for (let i = 0; i < 14; i++) this.R(f.x0 + this.rnd(0, L * pr), f.y0 + this.rnd(-10, 10), 2, 1, PAL.ivory2, a * 0.8);
        } else if (f.k === 'foot') {
          const y0 = -10, gy = FY + 1, land = f.t >= STOMP_WAIT + STOMP_DROP, fy = f.t < STOMP_WAIT ? y0 : !land ? y0 + (gy - y0) * Math.pow((f.t - STOMP_WAIT) / STOMP_DROP, 2) : gy;
          if (f.t < STOMP_WAIT) { const sa = f.t / STOMP_WAIT; this.R(f.x - 26 * sa, FY, 52 * sa, 3, '#000', 0.3 * sa); } else if (!land) this.R(f.x - 24, FY, 48, 3, '#000', 0.4);
          const a = f.t < STOMP_WAIT + STOMP_DROP + 0.6 ? 1 : Math.max(0, 1 - (f.t - STOMP_WAIT - STOMP_DROP - 0.6) / 0.35), B = this.beast;
          if (a > 0) { if (B && B.width) { const k = B.height / 48; ctx.globalAlpha = a; ctx.drawImage(B, 40 * k, 26 * k, 16 * k, 22 * k, Math.round(f.x - 26), Math.round(fy - 72), 52, 72); } else { this.R(f.x - 22, fy - 40, 44, 40, PAL.ochre, a); [-14, 0, 14].forEach((d) => this.R(f.x + d - 4, fy - 5, 8, 5, PAL.ivory, a)); } }
        } else if (f.k === 'ele') {
          const T = 0.38, qq = Math.min(1, f.t / T), e = qq * qq * (3 - 2 * qq), x = f.x0 + (f.x1 - f.x0) * e, a = f.t < T ? 1 : 1 - (f.t - T) / (f.life - T), sc = f.sc || 1;
          for (let k = 0; k < 3; k++) this.eleAt(x - 70 - k * 55, FY - 4 - k * 2, 0.9 * sc / 1.7, a * (0.38 - k * 0.08));
          for (let g = 6; g >= 0; g--) this.eleAt(x - g * 9, f.y + Math.sin(f.t * 40 + g), sc, a * (g ? 0.2 - g * 0.025 : 0.9));
          ctx.globalAlpha = clamp(a * 0.5, 0, 1); ctx.fillStyle = PAL.sky; for (let i = 0; i < 30; i++) ctx.fillRect(Math.round(x - 10 - this.rnd(0, 70)), Math.round(f.y - this.rnd(2, 80)), 3, 1);
          ctx.fillStyle = '#fff'; for (let i = 0; i < 10; i++) ctx.fillRect(Math.round(x + this.rnd(0, 100)), Math.round(f.y - this.rnd(0, 80)), 2, 1);
        } else if (f.k === 'sweep') {
          const pr = Math.min(1, f.t / 0.2), a = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4, R0 = f.r || 36;
          for (let i = 0; i < 70; i++) { const u = i / 70; if (u > pr) break; const an = -1.7 + u * 3.4, w = (1 - Math.abs(u - 0.5) * 1.2) * 7; for (let d = 0; d < w; d++) this.R(f.x + 22 + Math.cos(an) * (R0 - d), f.y - 4 + Math.sin(an) * (R0 - d) * 0.8, 2, 2, d < 2 ? PAL.white : (d < 4 ? PAL.ivory : PAL.ochre), a * (0.4 + u * 0.6)); }
        } else if (f.k === 'rocks') this.drawRocks(f);
      }
      ctx.globalAlpha = 1; ctx.restore();
    }
  }
  root.MuayKachaVfx = MuayKachaVfx;
  if (typeof module !== 'undefined') module.exports = { MuayKachaVfx };
})(typeof window !== 'undefined' ? window : globalThis);
