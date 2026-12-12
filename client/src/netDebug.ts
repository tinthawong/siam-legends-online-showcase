// แผงวัดการเดินกระตุก — เปิดด้วย ?netdebug=1 เท่านั้น (ไม่เปิดโดยปริยาย)
// วัด: FPS, RTT ของ move (ส่ง → รับ move ของเราเอง), ช่วงเวลาระหว่างข้อความ, ระยะเพี้ยน/ถูกดึงตอนได้ move ของตัวเอง,
// "กระตุก" = เฟรมที่ตัวเราขยับผิดคาด (กระโดด/ค้างบนจอ) หรือเฟรมหาย · แยกตัวนับตามแมพ
// เหตุการณ์ที่บันทึก (พร้อมบริบทเพื่อชี้สาเหตุ): move ใหม่ของเรา (ถอยหลัง/เปลี่ยนทิศ/ถูกดึง) · มอน/ผู้เล่นเข้าจอ · เฟรมหาย/กระโดด/ค้าง
//   ทุกเหตุการณ์กระตุกมี: เวลาที่ผ่านจาก move ของเราล่าสุด, จำนวน entity, เวลา update แยกช่วง (จอย/มินิแมพ/เอฟเฟกต์/พอร์ทัล/วนตัวละคร=path+ท่า+ชิ้นส่วน)
// ปุ่ม "บันทึก" ดาวน์โหลด netdebug-<เวลา>.json · "รีเซ็ต" เริ่มวัดใหม่
import type { ClientMsg, ServerMsg } from "../../shared/protocol";

export const netDebugEnabled = () => new URLSearchParams(location.search).get("netdebug") === "1";

const CAP = 4000;
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const sd = (a: number[]) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const max = (a: number[]) => (a.length ? Math.max(...a) : 0);
const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const push = (a: number[], v: number) => { a.push(v); if (a.length > CAP) a.shift(); };
const r1 = (x: number) => Math.round(x * 10) / 10;
const gap = (a: number[]) => ({ เฉลี่ย: r1(mean(a)), สูงสุด: r1(max(a)), เบี่ยงเบน: r1(sd(a)), n: a.length });

interface Ev { t: number; k: string; v: number; cause?: string; lead?: number; lateral?: number; rtt?: number; sinceMove?: number; ents?: number; upd?: number; sec?: Record<string, number> }

/** ตัวนับต่อแมพ */
class Stats {
  secs = 0;
  gapAll: number[] = []; gapMove: number[] = []; gapOwnMove: number[] = []; rtt: number[] = []; drift: number[] = [];
  frameDt: number[] = []; updMs: number[] = []; screenSteps: number[] = [];
  snaps = 0; pulls = 0; backsteps = 0; backward = 0; causes: Record<string, number> = {}; leads: number[] = []; turns = 0; ownMoves = 0; otherMoves = 0; msgs = 0; spawns = 0;
  hitch = 0; jump = 0; stall = 0; moving = 0;
  secSum: Record<string, number> = {}; secMax: Record<string, number> = {}; secN = 0;
}

export class NetDebug {
  private perMap = new Map<string, Stats>();
  private cur = new Stats();
  private mapId = "?";
  private t0 = performance.now(); private lastStat = performance.now();
  private lastMsgAt = 0; private lastMoveAt = 0; private lastOwnMoveAt = 0; private sentAt: number[] = [];
  private lastMove: { x: number; y: number } | null = null; private lastFrameAt = 0; private lastPos: { x: number; y: number } | null = null;
  private events: (Ev & { map: string })[] = [];
  private fps = 0; private fpsFrames = 0; private fpsAt = performance.now();
  // เวลาแต่ละช่วงของ update เฟรมปัจจุบัน
  private sec: Record<string, number> = {}; private lapAt = 0; private prevSec: Record<string, number> = {}; private prevUpd = 0; private ents = 0;
  private el: HTMLPreElement;

  constructor() {
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;left:6px;top:6px;z-index:9999;font:11px/1.35 monospace;color:#d7ffd0;background:rgba(0,0,0,.72);padding:6px 8px;border-radius:6px;pointer-events:auto;max-width:92vw";
    this.el = document.createElement("pre"); this.el.style.cssText = "margin:0;white-space:pre-wrap";
    const bar = document.createElement("div"); bar.style.cssText = "display:flex;gap:6px;margin-top:4px";
    for (const [txt, fn] of [["บันทึก", () => this.save()], ["รีเซ็ต", () => this.reset()]] as const) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = txt; b.style.cssText = "font:11px monospace;padding:3px 8px"; b.onclick = fn; bar.appendChild(b);
    }
    box.append(this.el, bar); document.body.appendChild(box);
    setInterval(() => this.paint(), 250);
  }

  reset() { this.perMap.clear(); this.cur = new Stats(); this.perMap.set(this.mapId, this.cur); this.events = []; this.t0 = this.lastStat = performance.now(); }

  /** เข้าแมพ (ต่อใหม่/วาป): ตัวนับแยกตามแมพ */
  setMap(id: string) {
    this.flushTime();
    this.mapId = id;
    let s = this.perMap.get(id); if (!s) { s = new Stats(); this.perMap.set(id, s); }
    this.cur = s; this.lastPos = null; this.lastFrameAt = 0;
  }
  private flushTime() { const n = performance.now(); this.cur.secs += (n - this.lastStat) / 1000; this.lastStat = n; }
  private ev(k: string, v: number, extra: Partial<Ev> = {}) {
    this.events.push({ t: Math.round(performance.now() - this.t0), k, v, map: this.mapId, ...extra });
    if (this.events.length > 600) this.events.shift();
  }
  private sinceMove() { return this.lastOwnMoveAt ? Math.round(performance.now() - this.lastOwnMoveAt) : -1; }

  onSend(m: ClientMsg) { if (m.t === "move") { this.sentAt.push(performance.now()); if (this.sentAt.length > 20) this.sentAt.shift(); } }

  onMsg(m: ServerMsg, me: string | null) {
    const t = performance.now(), s = this.cur;
    s.msgs++;
    if (this.lastMsgAt) push(s.gapAll, t - this.lastMsgAt);
    this.lastMsgAt = t;
    if (m.t === "spawn") { s.spawns++; this.ev(`spawn:${m.e.kind}`, 1, { ents: this.ents }); return; }
    if (m.t !== "move") return;
    if (this.lastMoveAt) push(s.gapMove, t - this.lastMoveAt);
    this.lastMoveAt = t;
    if (m.id === me) {
      s.ownMoves++;
      if (this.lastOwnMoveAt) push(s.gapOwnMove, t - this.lastOwnMoveAt);
      this.lastOwnMoveAt = t;
      const sent = this.sentAt.shift();
      if (sent !== undefined) push(s.rtt, t - sent);
    } else s.otherMoves++;
  }

  /** ตัวเองได้ move: drift = ภาพ↔ช่อง server (px) · lateral = ห่างจากเส้นทางใหม่ · lead = ภาพล้ำหน้า from ตามเส้น (px)
   *  snapped = วาร์ป · trimmed = จำนวนก้าวที่ตัดทิ้ง · backstep = ก้าวแรกใหม่ย้อนทิศที่กำลังเดิน · cause = on-path(อยู่บนเส้นแต่ล้ำหน้า)/off-path(นอกเส้น)/snap/stop/stop-finish/old */
  onOwnMove(o: { drift: number; lateral: number; lead: number; snapped: boolean; trimmed: number; backstep: boolean; turnDeg: number; cause: string }) {
    const s = this.cur, rtt = Math.round(s.rtt[s.rtt.length - 1] ?? -1);
    push(s.drift, o.drift); push(s.leads, o.lead);
    s.causes[o.cause] = (s.causes[o.cause] ?? 0) + 1;
    const x = { ents: this.ents, cause: o.cause, lead: Math.round(o.lead), lateral: Math.round(o.lateral), rtt } as Partial<Ev>;
    if (o.snapped) { s.snaps++; this.ev("snap", Math.round(o.drift), x); }
    else if (o.drift > 4) { s.pulls++; this.ev("pull", Math.round(o.drift), x); }
    if (o.backstep) { s.backsteps++; this.ev("backstep", Math.round(o.drift), x); }
    if (o.turnDeg >= 45) { s.turns++; this.ev("turn", Math.round(o.turnDeg)); }
    if (o.trimmed > 0) this.ev("trim", o.trimmed);
  }

  /** ช่วงของ update: begin() เมื่อเริ่ม แล้ว mark("ชื่อ") เมื่อจบแต่ละช่วง (เวลานับจาก mark ก่อนหน้า) */
  begin() { this.sec = {}; this.lapAt = performance.now(); }
  mark(name: string) { const n = performance.now(); this.sec[name] = (this.sec[name] ?? 0) + (n - this.lapAt); this.lapAt = n; }
  /** บวกเวลาย่อยเข้าช่วงที่กำลังนับ (ใช้ในลูปตัวละคร ไม่ขยับ lapAt) */
  add(name: string, ms: number) { this.sec[`·${name}`] = (this.sec[`·${name}`] ?? 0) + ms; }

  /** จบ update ของเฟรม */
  frame(dt: number, updMs: number, me: { x: number; y: number; moving: boolean; moveMs: number } | null, zoom: number, ents: number) {
    const t = performance.now(), s = this.cur;
    this.ents = ents;
    this.fpsFrames++;
    if (t - this.fpsAt >= 1000) { this.fps = Math.round((this.fpsFrames * 1000) / (t - this.fpsAt)); this.fpsFrames = 0; this.fpsAt = t; }
    const real = this.lastFrameAt ? t - this.lastFrameAt : 0;
    if (real) push(s.frameDt, real);
    this.lastFrameAt = t;
    push(s.updMs, updMs);
    s.secN++;
    for (const [k, v] of Object.entries(this.sec)) { s.secSum[k] = (s.secSum[k] ?? 0) + v; s.secMax[k] = Math.max(s.secMax[k] ?? 0, v); }
    const med = median(s.frameDt.slice(-120));
    const secNow = Object.fromEntries(Object.entries(this.sec).map(([k, v]) => [k, r1(v)]));
    const ctx = { sinceMove: this.sinceMove(), ents, upd: r1(updMs), sec: secNow };
    // เฟรมหาย: ช่วงเวลาห่างจากเฟรมก่อน > 2 เท่ามัธยฐาน — ถ้า upd ของเฟรมที่เพิ่งจบสูงแปลว่าช้าที่ update, ไม่งั้นช้าที่วาด/เบราว์เซอร์ (นอก update)
    if (real && med && real > Math.max(med * 2, 28)) { s.hitch++; this.ev("frame", Math.round(real), { ...ctx, sec: { ...this.prevSec, "(update ก่อนหน้า)": r1(this.prevUpd) } }); }
    this.prevSec = secNow; this.prevUpd = updMs;
    if (!me) { this.lastPos = null; return; }
    const prev = this.lastPos; this.lastPos = { x: me.x, y: me.y };
    if (!prev || !me.moving) { this.lastMove = null; return; }
    {
      // การถอยหลังที่มองเห็น: ตัวที่วาดขยับสวนทางกับการขยับเฟรมก่อน (เกิน 0.3 px) — แยกจากการดึงเล็ก
      const mx = me.x - prev.x, my = me.y - prev.y, lm = this.lastMove;
      if (lm && Math.hypot(mx, my) > 0.3 && Math.hypot(lm.x, lm.y) > 0.3 && mx * lm.x + my * lm.y < 0) { s.backward++; this.ev("backward", Math.round(Math.hypot(mx, my) * 10) / 10, { sinceMove: this.sinceMove(), ents }); }
      this.lastMove = { x: mx, y: my };
    }
    s.moving++;
    const d = Math.hypot(me.x - prev.x, me.y - prev.y);
    const expect = (32 / me.moveMs) * dt;
    const sx = Math.abs(Math.round(me.x * zoom) - Math.round(prev.x * zoom)) + Math.abs(Math.round(me.y * zoom) - Math.round(prev.y * zoom));
    push(s.screenSteps, sx);
    if (d > expect * 2 + 1) { s.jump++; this.ev("jump", Math.round(d), ctx); }
    if (d > 0.01 && sx === 0 && expect * zoom >= 1) { s.stall++; this.ev("stall", 1, ctx); }
  }

  private mapSummary(s: Stats, secs: number) {
    const min = Math.max(1, secs) / 60, pm = (n: number) => r1(n / min);
    const secAvg = Object.fromEntries(Object.keys(s.secSum).map((k) => [k, { เฉลี่ยms: Math.round((s.secSum[k] / Math.max(1, s.secN)) * 1000) / 1000, สูงสุดms: r1(s.secMax[k]) }]));
    return {
      วินาที: Math.round(secs),
      เฟรม: { dtเฉลี่ยms: r1(mean(s.frameDt)), dtสูงสุดms: r1(max(s.frameDt)), มัธยฐานms: r1(median(s.frameDt)), updateเฉลี่ยms: Math.round(mean(s.updMs) * 1000) / 1000, updateสูงสุดms: r1(max(s.updMs)) },
      เวลาแต่ละช่วงของupdate: secAvg,
      rttMove_ms: gap(s.rtt),
      ช่วงข้อความ_ms: { ทั้งหมด: gap(s.gapAll), move: gap(s.gapMove), moveของเรา: gap(s.gapOwnMove) },
      ข้อความรวม: s.msgs, moveเรา: s.ownMoves, moveคนอื่น: s.otherMoves, entityเข้าจอ: s.spawns,
      ระยะเพี้ยนตอนได้moveเรา_px: { เฉลี่ย: r1(mean(s.drift)), สูงสุด: r1(max(s.drift)), n: s.drift.length },
      ถูกดึง: { วาร์ป: s.snaps, ดึงเกิน4px: s.pulls, ก้าวแรกย้อนทิศ: s.backsteps, เปลี่ยนทิศเกิน45องศา: s.turns, ถอยหลังที่มองเห็น: s.backward, สาเหตุmoveของเรา: s.causes, ล้ำหน้าfromเฉลี่ยpx: r1(mean(s.leads)), ล้ำหน้าสูงสุดpx: r1(max(s.leads)) },
      กระตุก: { เฟรมที่เดิน: s.moving, กระโดดเกินคาด: s.jump, ค้างบนจอ: s.stall, เฟรมหาย: s.hitch, รวมต่อนาที: pm(s.jump + s.stall + s.hitch), ขั้นบนจอเบี่ยงเบน: r1(sd(s.screenSteps)) },
    };
  }

  summary() {
    this.flushTime();
    return { fps: this.fps, แมพปัจจุบัน: this.mapId, ตามแมพ: Object.fromEntries([...this.perMap.entries()].map(([k, s]) => [k, this.mapSummary(s, s.secs)])) };
  }

  private paint() {
    this.flushTime();
    if (!this.perMap.has(this.mapId)) this.perMap.set(this.mapId, this.cur);
    const s = this.cur, m = this.mapSummary(s, s.secs);
    this.el.textContent =
      `แมพ ${this.mapId}  FPS ${this.fps}  ${m.วินาที}s  entity ${this.ents}\n` +
      `เฟรม ${m.เฟรม.dtเฉลี่ยms}/${m.เฟรม.dtสูงสุดms}ms  update ${m.เฟรม.updateเฉลี่ยms}/${m.เฟรม.updateสูงสุดms}ms\n` +
      `RTT move ${m.rttMove_ms.เฉลี่ย}/${m.rttMove_ms.สูงสุด}ms ±${m.rttMove_ms.เบี่ยงเบน}\n` +
      `ช่วง msg ${m.ช่วงข้อความ_ms.ทั้งหมด.เฉลี่ย}/${m.ช่วงข้อความ_ms.ทั้งหมด.สูงสุด}ms ±${m.ช่วงข้อความ_ms.ทั้งหมด.เบี่ยงเบน}\n` +
      `เพี้ยน ${m.ระยะเพี้ยนตอนได้moveเรา_px.เฉลี่ย}/${m.ระยะเพี้ยนตอนได้moveเรา_px.สูงสุด}px ดึง ${m.ถูกดึง.ดึงเกิน4px} ย้อน ${m.ถูกดึง.ก้าวแรกย้อนทิศ} ถอยเห็น ${m.ถูกดึง.ถอยหลังที่มองเห็น} วาร์ป ${m.ถูกดึง.วาร์ป}\n` +
      `กระตุก/นาที ${m.กระตุก.รวมต่อนาที} (กระโดด ${m.กระตุก.กระโดดเกินคาด} ค้าง ${m.กระตุก.ค้างบนจอ} หาย ${m.กระตุก.เฟรมหาย})`;
  }

  save() {
    const data = {
      เวลา: new Date().toISOString(), จอ: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, ua: navigator.userAgent, สรุป: this.summary(),
      ตัวอย่างดิบ_แมพปัจจุบัน: { frameDt: this.cur.frameDt.slice(-600).map(r1), gapMove: this.cur.gapMove.slice(-300).map(Math.round), rtt: this.cur.rtt.slice(-300).map(Math.round), drift: this.cur.drift.slice(-300).map(r1) },
      เหตุการณ์: this.events,
    };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
    a.download = `netdebug-${this.mapId}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
}
