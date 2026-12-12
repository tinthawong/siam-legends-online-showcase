// ตัวควบคุมการเปลี่ยนแมพ/เชื่อมต่อใหม่ (อาการ 2: เข้าประตูแล้วแมพไม่โหลด/ปนกัน) — ตรรกะล้วน ไม่แตะ DOM/Phaser/WebSocket จริง (ส่งตัวทำงานเข้ามาทาง deps) เทสต์ในโหนดด้วยนาฬิกาปลอมได้
// หลักการ: (1) มี "รุ่น" (gen) เดียวที่ใช้งานอยู่ — เริ่มรุ่นใหม่ = ทิ้งรุ่นเก่าทั้งหมด (ปิด Net เก่า ยกเลิกตัวจับเวลา ผลที่มาช้าถูกทิ้ง)
//          (2) หน้าจอโหลดอยู่จนกว่า "เข้าแมพสำเร็จ" (welcome ของแมพที่ถูกต้องถูกใช้แล้ว) ไม่ใช่แค่ฉากสร้างเสร็จ
//          (3) ไม่เข้าแมพภายใน JOIN_TIMEOUT_MS = ลองใหม่ (สูงสุด MAX_JOIN_ATTEMPTS ครั้ง) แล้วขึ้นหน้าต่างบอกผู้เล่น (ห้ามค้างเงียบ) · server เป็นผู้ตัดสินแมพจากฐานข้อมูล จึงเชื่อมต่อใหม่ = ได้แมพที่บันทึกไว้จริง
import { CLOSE_IDLE, CLOSE_KICKED, CLOSE_UPDATE, CLOSE_WARP } from "../../shared/protocol";

export const JOIN_TIMEOUT_MS = 20_000;       // เงียบ (ไม่คืบหน้า) นานเท่านี้ = หมดเวลา
export const JOIN_MAX_MS = 120_000;          // เพดานรวมต่อรอบ แม้ภาพยังโหลดคืบหน้าอยู่ (เน็ตมือถือช้า: โหลดภาพนาน ไม่ถือว่าเข้าแมพไม่สำเร็จตราบที่ยังคืบหน้า)
export const MAX_JOIN_ATTEMPTS = 3;          // รอบแรก + ลองใหม่ 2 ครั้ง
export const MAX_DROP_RETRIES = 5;           // หลุดกลางเกม ต่อใหม่สูงสุด (เหมือนเดิม)
/** รอก่อนต่อใหม่ครั้งที่ n (1..MAX_DROP_RETRIES) · เดิม 800×n = ครบ 5 ครั้งใน ~12 วิ แต่ supabase-js จำผลต่ออายุ token ที่ล้มไว้ 60 วิ → ต่อใหม่ล้มครบทุกครั้ง (/ws 401) แล้วขึ้นหน้าต่างหลุด
 *  (ผู้เล่นเปิดบอทข้ามคืน 2026-11-05) · สองครั้งแรกเร็วเท่าเดิม รวมทั้งหมด ~66 วิ ให้เลยช่วงจำผลล้ม */
export function dropDelayMs(n: number): number { return [800, 1600, 4000, 15_000, 45_000][Math.max(0, Math.min(4, n - 1))]; }
export const SESSION_TIMEOUT_MS = 4000;      // ขอ token ใหม่ไม่ทันในเวลานี้ = ใช้ token เดิม
/** การเชื่อมต่อถูกปฏิเสธก่อนเปิด (server ยังไม่พร้อมรับ): ลองใหม่ทุก REFUSED_RETRY_MS สูงสุด MAX_REFUSED_RETRIES ครั้ง (~2 นาที ครอบช่วงกัน 70 วิของ ChatHub) */
export const REFUSED_RETRY_MS = 3000, MAX_REFUSED_RETRIES = 40;

export interface NetLike { onClose: ((code: number) => void) | null; onOpen: (() => void) | null }
export interface WarpDeps<N extends NetLike> {
  setTimer(fn: () => void, ms: number): number;
  clearTimer(id: number): void;
  /** สร้างการเชื่อมต่อใหม่ (อาจ throw/ช้า) */
  makeNet(): Promise<N>;
  /** ปิดการเชื่อมต่อเก่าให้สนิท (ไม่ยิง onClose ไม่ส่งข้อความเข้า scene อีก) */
  closeNet(n: N): void;
  /** เริ่มฉากใหม่ด้วย net นี้ (map = แมพที่คาดว่าจะเข้า · null = ใช้แมพของฉากปัจจุบัน แล้วให้ server บอกแมพจริงใน welcome) */
  restartScene(map: string | null, net: N): void;
  showLoading(text: string, map: string | null): void;
  hideLoading(): void;
  /** หน้าต่างบอกผู้เล่น (ต่อเองไม่ได้ / ถูกเตะ) */
  fail(kind: "kicked" | "idle" | "join" | "drop"): void;
  onLost?(): void;
  /** หน้าเว็บถูกซ่อนอยู่ไหม (แท็บพื้นหลัง/ปิดจอ): ระหว่างซ่อนเบราว์เซอร์หน่วงโหลดภาพ จึงไม่นับเป็นหมดเวลาเข้าแมพ */
  hidden?(): boolean;
  /** เวลาปัจจุบัน ms (ไม่ใส่ = Date.now) */
  now?(): number;
}

export class WarpFlow<N extends NetLike> {
  gen = 0;
  state: "idle" | "connecting" | "joined" | "failed" = "idle";
  net: N | null = null;
  private timer: number | null = null;
  private dropRetries = 0;
  /** ครั้งที่ต่อไม่ติดติดกัน (ถูกปฏิเสธก่อนเปิด) · เปิดได้ = รีเซ็ต */
  private refused = 0;
  private armed: { gen: number; map: string | null; attempt: number; since: number } | null = null;
  /** ข้อมูลวินิจฉัยตอนเข้าแมพไม่สำเร็จ: WebSocket เคยเปิดไหม · ภาพโหลดไปกี่ % */
  readonly diag = { opened: false, progress: 0 };
  /** บันทึกเหตุการณ์ (เทสต์/ดีบัก) */
  readonly log: string[] = [];
  constructor(private d: WarpDeps<N>) {}

  /** ใช้การเชื่อมต่อแรกที่เกมสร้างไว้เอง (ไม่ผ่าน makeNet) */
  adopt(net: N) { this.net = net; net.onClose = (c) => this.onClose(net, c); this.diag.opened = false; this.diag.progress = 0; net.onOpen = () => { this.refused = 0; this.diag.opened = true; }; this.state = "connecting"; this.arm(this.gen, null, 0); }

  /** เริ่มเปลี่ยนแมพ/เชื่อมต่อใหม่ · เรียกซ้อนได้ = รุ่นล่าสุดชนะ */
  async begin(map: string | null, text: string, attempt = 0): Promise<void> {
    const gen = ++this.gen;
    this.state = "connecting";
    this.disarm();
    this.log.push(`begin#${gen} map=${map} attempt=${attempt}`);
    this.d.showLoading(text, map);
    this.d.onLost?.();
    const old = this.net; this.net = null;
    if (old) { old.onClose = null; this.d.closeNet(old); }
    let net: N;
    try { net = await this.d.makeNet(); }
    catch (e) { this.log.push(`makeNet ล้ม#${gen}`); if (gen === this.gen) this.retryOrFail(gen, map, attempt); return; }
    if (gen !== this.gen) { net.onClose = null; this.d.closeNet(net); this.log.push(`ทิ้ง net ของรุ่น#${gen} (มีรุ่นใหม่กว่า)`); return; }
    this.net = net;
    net.onClose = (c) => this.onClose(net, c);
    this.diag.opened = false; this.diag.progress = 0;
    net.onOpen = () => { this.dropRetries = 0; this.refused = 0; this.diag.opened = true; };
    this.d.restartScene(map, net);
    this.arm(gen, map, attempt);
  }

  /** ฉากรับ welcome ของแมพที่ถูกต้องและสร้างตัวละครแล้ว */
  joined() {
    if (this.state === "joined") return;
    this.disarm(); this.armed = null;
    this.state = "joined";
    this.dropRetries = 0;
    this.log.push(`joined#${this.gen}`);
    this.d.hideLoading();
  }

  /** server สั่งวาป (ข้อความ warp) — ซ้อนกัน/มาซ้ำ: เริ่มรุ่นใหม่เสมอ รุ่นเก่าถูกทิ้ง */
  warp(map: string, name: string) { void this.begin(map, `กำลังเดินทางไป ${name}…`); }

  private onClose(net: N, code: number) {
    if (net !== this.net) { this.log.push(`ไม่สนใจการปิดของ net เก่า code=${code}`); return; }
    this.d.onLost?.();
    if (code === CLOSE_WARP) return;   // server ปิดเองหลังส่ง warp (ข้อความ warp ตามมาเปลี่ยนรุ่นเอง)
    if (code === CLOSE_KICKED) { this.state = "failed"; this.disarm(); this.d.hideLoading(); this.d.fail("kicked"); return; }
    if (code === CLOSE_IDLE) { this.state = "failed"; this.disarm(); this.d.hideLoading(); this.d.fail("idle"); return; }
    if (code === CLOSE_UPDATE) {   // เซิร์ฟเวอร์อัปเดต (บันทึกแล้ว): ต่อใหม่ทันที ไม่นับเป็นหลุด · ตัวที่ต่อไม่ติดระหว่างโปรเซสรีสตาร์ต = ลองซ้ำตามกติกาหลุดปกติ
      this.log.push("อัปเดตเซิร์ฟเวอร์ ต่อใหม่");
      this.d.showLoading("อัปเดตเซิร์ฟเวอร์ · กำลังกลับเข้าเกม…", null);
      this.waitReconnect(() => void this.begin(null, "อัปเดตเซิร์ฟเวอร์ · กำลังกลับเข้าเกม…"), 300);
      return;
    }
    if (!this.diag.opened && this.refused < MAX_REFUSED_RETRIES) {   // server ปฏิเสธก่อนเปิด (503 ช่วง ChatHub เพิ่งเปิด 70 วิ / ห้องกำลังรีสตาร์ต): ลองซ้ำทุก 3 วิ ไม่กินโควตาหลุด · เดิมนับเป็นหลุด ถอยเวลาจนหมดก่อนช่วงกันจบ ค้างหน้าโหลด 96%
      const n = ++this.refused;
      this.log.push(`ต่อไม่ติด (ยังไม่เปิด) code=${code} ลองใหม่ครั้งที่ ${n}`);
      this.d.showLoading("เซิร์ฟเวอร์กำลังเตรียมพร้อม · กำลังเข้าเกม…", null);
      this.waitReconnect(() => void this.begin(null, "เซิร์ฟเวอร์กำลังเตรียมพร้อม · กำลังเข้าเกม…"), REFUSED_RETRY_MS);
      return;
    }
    if (this.dropRetries < MAX_DROP_RETRIES) {
      const n = ++this.dropRetries;
      this.log.push(`หลุด code=${code} ต่อใหม่ครั้งที่ ${n}`);
      this.d.showLoading("กำลังเชื่อมต่อใหม่…", null);
      this.waitReconnect(() => void this.begin(null, "กำลังเชื่อมต่อใหม่…"), dropDelayMs(n));   // รอครู่ แล้วเริ่มรุ่นใหม่ (ถ้ามีวาป/รุ่นใหม่มาก่อน ตัวจับเวลานี้ถูกยกเลิก)
      return;
    }
    this.state = "failed"; this.d.hideLoading(); this.d.fail("drop");
  }

  /** ภาพ/ข้อมูลกำลังโหลดคืบหน้า (0..1): ต่ออายุตัวจับเวลา (ไม่เกิน JOIN_MAX_MS ต่อรอบ) — เข้าแมพช้าเพราะเน็ตช้า ไม่ใช่เชื่อมต่อไม่ติด */
  progress(p: number) {
    this.diag.progress = Math.max(this.diag.progress, p);
    const a = this.armed;
    if (!a || this.state !== "connecting" || a.gen !== this.gen || this.now() - a.since >= JOIN_MAX_MS) return;
    this.arm(a.gen, a.map, a.attempt, a.since);
  }
  /** หน้ากลับมาเห็น: ระหว่างที่ถูกซ่อนภาพไม่ได้โหลด → เริ่มนับเวลาเข้าแมพใหม่ (ไม่ให้ขึ้น "เข้าแมพไม่สำเร็จ" ทั้งที่เพิ่งกลับมา) */
  resume() { const a = this.armed; if (a && this.state === "connecting" && a.gen === this.gen) this.arm(a.gen, a.map, a.attempt); }
  private now() { return this.d.now ? this.d.now() : Date.now(); }

  private arm(gen: number, map: string | null, attempt: number, since: number = this.now()) {
    this.disarm();
    this.armed = { gen, map, attempt, since };
    this.timer = this.d.setTimer(() => { this.timer = null; if (gen === this.gen && this.state === "connecting" && this.d.hidden?.()) { this.arm(gen, map, attempt); return; }   // ซ่อนอยู่ = ยังไม่หมดเวลา (รอกลับมาเห็นแล้วนับใหม่)
      if (gen === this.gen && this.state === "connecting") { this.log.push(`หมดเวลาเข้าแมพ#${gen}`); this.retryOrFail(gen, map, attempt); } }, JOIN_TIMEOUT_MS);
  }
  private retryOrFail(gen: number, map: string | null, attempt: number) {
    if (gen !== this.gen) return;
    if (attempt + 1 < MAX_JOIN_ATTEMPTS) { void this.begin(null, "ลองเชื่อมต่อใหม่…", attempt + 1); return; }
    this.state = "failed"; this.disarm(); this.d.hideLoading(); this.d.fail("join");
  }
  private disarm() { if (this.timer !== null) { this.d.clearTimer(this.timer); this.timer = null; } }
  /** รอต่อใหม่หลังหลุด/อัปเดต: ไม่มีรอบเข้าแมพที่นับเวลาอยู่ → progress()/resume() ต้องไม่ไปตั้งตัวจับเวลาทับ (ตัวจับเวลาช่องเดียวกัน · บั๊ก 2026-10-19: ตัวต่อใหม่ถูกยกเลิก หน้าโหลดค้าง 95%) */
  private waitReconnect(fn: () => void, ms: number) { this.disarm(); this.armed = null; this.state = "connecting"; this.timer = this.d.setTimer(() => { this.timer = null; fn(); }, ms); }
}
