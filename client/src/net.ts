import { channelChosen, channelKeepOnly, getChannel } from "./channel";
import { CLOSE_IDLE, CLOSE_KICKED, CLOSE_UPDATE, CLOSE_WARP, type ClientMsg, type ServerMsg } from "../../shared/protocol";

/** รายงานการหลุดที่ไม่ได้ตั้งใจขึ้นเซิร์ฟ (/api/diag kind=ws-drop · ดูใน journalctl) เพื่อไล่สาเหตุเด้งบนมือถือ · ไม่เกิน 1 ครั้ง/20 วิ */
let dropAt = 0;
function reportDrop(code: number, clean: boolean, openAt: number, lastRecv: number) {
  if (code === CLOSE_WARP || code === CLOSE_KICKED || code === CLOSE_IDLE || code === CLOSE_UPDATE) return;
  const now = performance.now();
  if (now - dropAt < 20_000) return;
  dropAt = now;
  try {
    const c = (navigator as unknown as { connection?: { effectiveType?: string; type?: string } }).connection;
    const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
    void fetch("/api/diag", { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true, body: JSON.stringify({
      kind: "ws-drop", code, clean, sec: Math.round((now - openAt) / 1000), silentMs: Math.round(now - lastRecv), vis: document.visibilityState, online: navigator.onLine,
      net: c ? `${c.type ?? ""}/${c.effectiveType ?? ""}` : null, heapMB: heap ? Math.round(heap / 1048576) : null, ua: navigator.userAgent.slice(0, 150),
    }) }).catch(() => undefined);
  } catch { /* ข้าม */ }
}
import { directFailed, wsBase } from "./wsHost";
import { deviceId } from "./deviceId";   // ชวนเพื่อน: กันชวนจากเครื่องเดียวกัน

/** ตัวจับเวลาที่ไม่ถูกหน่วงตอนแท็บซ่อน (Web Worker จาก Blob) · สร้างไม่ได้ = ใช้ setInterval ปกติ · คืนฟังก์ชันหยุด */
export function bgTicker(cb: () => void, ms: number): () => void {
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: "text/javascript" }));
    const w = new Worker(url);
    URL.revokeObjectURL(url);
    w.onmessage = () => cb();
    return () => w.terminate();
  } catch {
    const id = window.setInterval(cb, ms);
    return () => clearInterval(id);
  }
}

export class Net {
  private ws: WebSocket;
  private handler: ((m: ServerMsg) => void) | null = null;
  private queue: ServerMsg[] = [];
  /** ตัวดักข้อความที่ส่ง (แผงวัด ?netdebug=1 ใช้) ปกติ null */
  static tapSend: ((m: ClientMsg) => void) | null = null;
  /** ตัวดักข้อความที่รับ (ระบบเสียง ?sound=1 ใช้) ปกติ null */
  static tapRecv: ((m: ServerMsg) => void) | null = null;
  /** ร่องรอยก่อนแครช (ui/liteMode.crumbRx): ชนิดข้อความที่รับ · ตั้งโดย main.ts */
  static crumbRecv: ((t: string) => void) | null = null;
  /** ปิงจริงของเกม (ms ไปกลับถึงห้องเกม) ทุกครั้งที่ได้ pong · ตั้งโดย main.ts */
  static onRtt: ((ms: number) => void) | null = null;
  private pingTimer = 0;
  /** ตัวเฝ้า socket ตายเงียบ (เบราว์เซอร์ยังเห็นว่าเปิดอยู่แต่ไม่มีข้อมูลมา — เน็ตสลับ/พักเครื่อง/พร็อกซี): ไม่ได้รับอะไรเลยเกิน WATCHDOG_MS ตอนแท็บเปิดอยู่ = ถือว่าหลุด ให้ระบบต่อใหม่ทำงาน
   *  ปกติมีข้อความจาก server อย่างน้อย pong ทุก 10 วิ (ping ส่งเฉพาะตอนแท็บเปิด) */
  private lastRecv = performance.now();
  private watchdog = 0;
  private onVisible = () => { if (!document.hidden) this.lastRecv = performance.now(); };   // กลับมาที่แท็บ: ให้เวลาอีกรอบ ไม่ตัดสินจากช่วงที่ซ่อนอยู่
  static readonly WATCHDOG_MS = 30_000;
  /** สถานะการเชื่อมต่อสำหรับหน้าพักจอ: open = socket เปิดอยู่ · silentMs = ไม่มีข้อมูลจาก server มานานเท่าไร */
  health(): { open: boolean; silentMs: number } { return { open: this.ws.readyState === WebSocket.OPEN, silentMs: performance.now() - this.lastRecv }; }
  static readonly CLOSE_STALE = 4020;   // client ตัดเอง (ไม่ใช่ code พิเศษของ server → warpFlow ถือเป็นหลุดธรรมดา แล้วต่อใหม่) · เดิม 4003 ชนกับ CLOSE_IDLE = ขึ้น "ไม่ได้ขยับนาน" ให้กดเชื่อมต่อเอง แทนที่จะต่อใหม่ (ผู้ใช้แจ้ง 2026-10-25 Android เด้งบ่อย)
  onClose: ((code: number) => void) | null = null;
  onOpen: (() => void) | null = null;

  constructor(token: string) {
    this.ws = new WebSocket(`${wsBase()}/ws?token=${encodeURIComponent(token)}&ch=${getChannel()}&sw=${channelChosen() ? 1 : 0}&kp=${channelKeepOnly() ? 1 : 0}&b=1&iv=1&sd=1&dv=${deviceId()}`);   // b=1 = รับข้อความเป็นก้อน (server ส่งเป็นรอบ 15/10 ครั้งต่อวิ)
    this.ws.onmessage = (ev) => {
      this.lastRecv = performance.now();
      const raw = JSON.parse(ev.data) as ServerMsg | ServerMsg[];   // server ส่งเป็นรอบ: หลายข้อความรวมเป็น array เดียว (เรียงตามลำดับเดิม)
      for (const m of Array.isArray(raw) ? raw : [raw]) if (!this.recv(m)) break;
    };
    let opened = false, openAt = 0;
    this.ws.onopen = () => {
      opened = true; openAt = performance.now();
      this.onOpen?.();
      const ping = () => { if (!document.hidden && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t: "ping", ts: performance.now() } satisfies ClientMsg)); };
      this.lastRecv = performance.now();
      ping(); this.pingTimer = window.setInterval(ping, 10_000);
      const bgPing = () => { if (document.hidden && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t: "ping", ts: performance.now() } satisfies ClientMsg)); };
      this.stopBg = bgTicker(bgPing, Net.BG_PING_MS);
      document.addEventListener("visibilitychange", this.onVisible);
      this.watchdog = window.setInterval(() => {
        if (document.hidden || this.ws.readyState !== WebSocket.OPEN || performance.now() - this.lastRecv < Net.WATCHDOG_MS) return;
        // ปิดแบบไม่รอ handshake (socket ตายเงียบอาจไม่ยิง onclose นานมาก) แล้วแจ้งว่าหลุดเอง
        const cb = this.onClose;
        this.stopTimers();
        this.ws.onmessage = null; this.ws.onclose = null;
        try { this.ws.close(Net.CLOSE_STALE); } catch { /* ปิดแล้ว */ }
        reportDrop(Net.CLOSE_STALE, false, openAt, this.lastRecv);
        cb?.(Net.CLOSE_STALE);
      }, 5_000);
    };
    this.ws.onclose = (ev) => { if (!opened) directFailed(this.ws.url); else reportDrop(ev.code, ev.wasClean, openAt, this.lastRecv); this.stopTimers(); this.onClose?.(ev.code); };   // ต่อตรงไม่ติด → รอบต่อไปผ่าน Cloudflare
  }
  /** ข้อความ 1 ชิ้นจาก server · false = หยุดอ่านต่อ (ถูกเตะ) */
  private recv(m: ServerMsg): boolean {
    try { Net.tapRecv?.(m); } catch { /* ตัวดักห้ามกระทบเกม */ }
    try { Net.crumbRecv?.(m.t); } catch { /* ข้าม */ }
    // ปิงที่เกิน 10 วิ = แท็บถูกแช่แข็ง/พักจอระหว่างรอ (นับเวลาหลับเป็นปิง เช่น "Ping 1909114 ms" ผู้เล่นแจ้ง 2026-11-08) ไม่ใช่ความหน่วงจริง → ทิ้ง
    if (m.t === "pong") { try { const ms = Math.max(0, Math.round(performance.now() - m.ts)); if (ms <= 10_000) Net.onRtt?.(ms); } catch { /* ข้าม */ } return true; }
    if (m.t === "kicked") { this.close(); this.onClose?.(m.reason === "idle" ? CLOSE_IDLE : CLOSE_KICKED); return false; }
    if (this.handler) this.handler(m);
    else this.queue.push(m); // ข้อความที่มาก่อน scene พร้อม
    return true;
  }
  private stopTimers() { clearInterval(this.pingTimer); clearInterval(this.watchdog); this.stopBg?.(); this.stopBg = null; document.removeEventListener("visibilitychange", this.onVisible); }
  /** ปิงตอนพับจอ/สลับแท็บ (ผู้ใช้สั่ง 2026-10-23 "พับจอได้ run in background"): ตัวจับเวลาของหน้าเว็บถูกหน่วงหนักตอนซ่อน (นาทีละครั้ง) จึงใช้ Web Worker นับเวลา
   *  ให้ socket มีข้อมูลวิ่งทุก BG_PING_MS ไม่ถูกพร็อกซี/Cloudflare ตัดเพราะเงียบ · บอทตีต่อบน server ระหว่างพับ · มือถือที่ระบบปิดแท็บเอง = หลุดแล้วบอทออฟไลน์ทำงานแทน */
  private stopBg: (() => void) | null = null;
  static readonly BG_PING_MS = 20_000;

  listen(h: (m: ServerMsg) => void) {
    this.handler = h;
    for (const m of this.queue) h(m);
    this.queue = [];
  }

  send(m: ClientMsg) {
    try { Net.tapSend?.(m); } catch { /* ตัวดักห้ามกระทบเกม */ }
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  close() {
    this.stopTimers();
    this.ws.onclose = null;
    this.ws.close();
  }

  /** ทิ้งการเชื่อมต่อนี้ให้สนิท: ไม่ส่งข้อความเข้า scene อีก (ข้อความของแมพเก่าที่มาช้าต้องไม่ปนกับแมพใหม่) ไม่ยิง onClose */
  dispose() {
    this.stopTimers();
    this.handler = null; this.queue = []; this.onClose = null; this.onOpen = null;
    this.ws.onmessage = null; this.ws.onopen = null; this.ws.onclose = null;
    try { this.ws.close(); } catch { /* ปิดแล้ว */ }
  }

  /** ใส่ข้อความกลับคิว (ฉากกำลังเริ่มใหม่: ข้อความนี้ต้องไปถึงฉากใหม่) */
  requeue(m: ServerMsg) { this.queue.push(m); }
}
