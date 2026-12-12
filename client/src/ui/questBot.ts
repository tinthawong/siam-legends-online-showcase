// บอทนำทำเควส: รับเควสแล้วพาไปตีมอนเป้าหมาย / เก็บของให้เอง (ฝั่งหน้าจอส่งแค่ "ความตั้งใจ" ที่เกมมีอยู่แล้ว: move / attack / pickup — server ยังตัดสินทุกอย่างและนับความคืบหน้าเอง)
// • เควสล่ามอน: ไปที่โซนเกิดของมอนนั้น แล้วเลือกตัวที่ใกล้สุดส่ง attack ทีละตัวจนครบ (ไม่ใช้ auto ของ server เพราะ auto ตีมอนทุกชนิดที่ใกล้ที่สุด)
// • เควสเก็บของ: ถ้ามีของที่ต้องการตกบนพื้น (ของเรา) → เดินไปเก็บ · ไม่มี → ไปตีมอนที่ดรอปของนั้นให้ของหล่น แล้วเก็บ
// • หยุดเอง: ผู้เล่นสั่งเอง (แตะเดิน/จอยสติ๊ก/ปุ่มโจมตี/auto) · ตาย · เลือดต่ำมาก · เควสครบ · อยู่คนละแมพ · ไม่รู้ว่ามอนไหนดรอปของ · เปลี่ยนแมพ
// เควสที่รับหลายใบ: ทำทีละใบตามลำดับที่รับ ครบใบหนึ่งแล้วไปใบถัดไปเอง
import { QUESTS, isComplete, type QuestLog } from "../../../shared/quests";
import type { ClientMsg } from "../../../shared/protocol";

export const BOT = {
  /** รอบตัดสินใจ (ms) */
  TICK_MS: 200,
  /** ส่งคำสั่งแล้วรอก่อนสั่งใหม่ (ms) กันสั่งรัว */
  CMD_GAP_MS: 450,
  /** สั่งเก็บของแล้ว: รอจนของหายจากพื้น (เก็บเสร็จ) ไม่เกินเท่านี้ (ms) · ช่วงแรกรอให้ตัวละครเริ่มเดินก่อน */
  PICK_MAX_MS: 3500,
  PICK_START_MS: 500,
  /** หยุดบอทเมื่อเลือดต่ำกว่าสัดส่วนนี้ (ร่วมกับบอทกินยา: ถ้ายังต่ำแปลว่ายาหมด) */
  STOP_HP: 0.25,
  /** ห่างจากโซนเกิดเกินนี้ (ช่อง) = เดินเข้าโซนก่อน */
  ZONE_NEAR: 3,
  /** มอนที่ยอมเลือกตี ต้องอยู่ห่างไม่เกินกี่ช่อง */
  PICK_RANGE: 16,
};

export interface TilePos { x: number; y: number }
export interface BotDeps {
  now(): number;
  send(m: ClientMsg): void;
  /** ตัวละครเรา (ช่อง) — null = ยังไม่พร้อม · moving = กำลังเดิน · targetId = กำลังตีเป้าหมายอยู่ · dead = สลบ */
  me(): (TilePos & { moving: boolean; targetId: string | null; dead: boolean }) | null;
  /** มอนชนิดนี้ที่ยังมีชีวิตในแมพ (ช่อง) */
  mobs(type: string): (TilePos & { id: string })[];
  /** ของบนพื้นของเรา (ช่อง) ที่เป็นไอเทมนี้ */
  ground(item: string): (TilePos & { id: string })[];
  /** กรอบโซนเกิดของมอนชนิดนี้ในแมพนี้ (ช่อง) */
  zone(type: string): { x0: number; y0: number; x1: number; y1: number } | null;
  /** ชนิดมอนที่ดรอปไอเทมนี้ */
  mobOfItem(item: string): string | null;
  /** เดินไปใกล้ช่องนี้ (หาช่องเดินได้ใกล้สุดให้เอง) */
  walkTo(x: number, y: number): boolean;
  log(): QuestLog;
  inv(item: string): number;
  mapId(): string;
  /** แมพที่ทำเควสนี้ได้ (null = ทุกแมพ) */
  questMap(questId: string): string | null;
  goExit(mapId: string): boolean;
  hpFrac(): number;
  toast(text: string): void;
  /** บอทเริ่ม/หยุด (ให้หน้าจออัปเดตปุ่ม) */
  onChange?(active: string | null): void;
}

const cheb = (a: TilePos, b: TilePos) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function createQuestBot(d: BotDeps) {
  let queue: string[] = [];
  let lastCmd = 0, gap = BOT.CMD_GAP_MS;
  let pick: { id: string; item: string; at: number } | null = null;   // กำลังไปเก็บของชิ้นนี้
  const current = () => queue[0] ?? null;
  const changed = () => d.onChange?.(current());

  function stop(reason?: string) {
    if (!queue.length) return;
    queue = []; pick = null;
    if (reason) d.toast(reason);
    changed();
  }
  function start(id: string) {
    const q = QUESTS[id];
    if (!q || q.type === "talk") return;   // เควสคุยไม่ใช่งานของบอท (ไปหา NPC ด้วยปุ่ม "ไป" เดิม)
    if (!queue.includes(id)) queue.push(id);
    lastCmd = 0;
    changed();
  }
  const cmd = (m: ClientMsg, wait = BOT.CMD_GAP_MS) => { d.send(m); lastCmd = d.now(); gap = wait; };

  /** เรียกทุก BOT.TICK_MS */
  function tick() {
    const id = current();
    if (!id) return;
    const me = d.me();
    if (!me) return;
    if (me.dead) { stop("บอทเควสหยุด: ตัวละครสลบ"); return; }
    if (d.hpFrac() < BOT.STOP_HP) { stop("บอทเควสหยุด: เลือดต่ำ (ยาหมดหรือยังไม่พอ)"); return; }
    const log = d.log(), q = QUESTS[id];
    // ครบ/เลิก/หายจากรายการ → ไปใบถัดไป
    if (!q || !(id in log.active) || isComplete(q, log, d.inv)) { queue.shift(); lastCmd = 0; changed(); return; }
    const map = d.questMap(id);
    if (map && map !== d.mapId()) { const ok = d.goExit(map); stop(ok ? "บอทเควสหยุด: เควสนี้อยู่อีกแมพ กำลังเดินเข้าทางออกไปแมพนั้น" : "บอทเควสหยุด: เควสนี้อยู่อีกแมพ ต้องไปทางออกเอง"); return; }
    // กำลังไปเก็บของ: รอจนของหายจากพื้น (เก็บเสร็จ) แล้วไปต่อทันที — ไม่รอเวลาตายตัว
    if (pick) {
      const el = d.now() - pick.at;
      const still = d.ground(pick.item).some((g) => g.id === pick!.id);
      if (still && el < BOT.PICK_MAX_MS && (me.moving || el < BOT.PICK_START_MS)) return;
      pick = null;
    }
    if (d.now() - lastCmd < gap) return;
    if (me.targetId) return;   // กำลังตีอยู่ รอจนตาย (server ล้างเป้าหมายให้)

    // เควสเก็บของ: มีของบนพื้นให้เก็บก่อน
    let mobType: string | null;
    if (q.type === "collect") {
      const loot = d.ground(q.target).sort((a, b) => cheb(me, a) - cheb(me, b))[0];
      if (loot) { cmd({ t: "pickup", id: loot.id }); pick = { id: loot.id, item: q.target, at: d.now() }; return; }
      if (me.moving) return;
      mobType = d.mobOfItem(q.target);
      if (!mobType) { stop("บอทเควสหยุด: ยังไม่รู้ว่ามอนตัวไหนดรอปของชิ้นนี้"); return; }
    } else mobType = q.target;

    const mobs = d.mobs(mobType).sort((a, b) => cheb(me, a) - cheb(me, b));
    const near = mobs[0];
    if (near && cheb(me, near) <= BOT.PICK_RANGE) { cmd({ t: "attack", target: near.id }); return; }
    if (me.moving) return;
    const z = d.zone(mobType);
    if (!z) { stop("บอทเควสหยุด: ไม่พบโซนเกิดของมอนเป้าหมายในแมพนี้"); return; }
    const cx = Math.round((z.x0 + z.x1) / 2), cy = Math.round((z.y0 + z.y1) / 2);
    const inZone = me.x >= z.x0 - BOT.ZONE_NEAR && me.x <= z.x1 + BOT.ZONE_NEAR && me.y >= z.y0 - BOT.ZONE_NEAR && me.y <= z.y1 + BOT.ZONE_NEAR;
    if (!inZone) { if (d.walkTo(cx, cy)) { lastCmd = d.now(); gap = BOT.CMD_GAP_MS; } else stop("บอทเควสหยุด: เดินไปโซนเป้าหมายไม่ได้"); }
    // อยู่ในโซนแล้วแต่ไม่มีมอนให้ตี (รอเกิดใหม่) → รอรอบถัดไป
  }

  return {
    start, stop, tick,
    /** ผู้เล่นสั่งเอง (แตะเดิน/จอยสติ๊ก/โจมตี/auto) → บอทหยุด ไม่แย่งการควบคุม */
    userControl() { stop("หยุดบอทเควส (คุณสั่งเอง)"); },
    /** เปลี่ยนแมพ/เชื่อมต่อใหม่ */
    reset() { if (queue.length) { queue = []; changed(); } },
    active: (): string | null => current(),
    queued: (): string[] => [...queue],
    running: (id: string) => queue[0] === id,
  };
}
export type QuestBot = ReturnType<typeof createQuestBot>;
