// ตัวควบคุมบอทฟาร์มของผู้ชำนาญ (ไม่มี DOM · ไม่มีตัวจับเวลา: main เรียก tick() ตามจังหวะ) — ขั้น B1 ฝั่ง client อย่างเดียว
// ใช้ของเดิมทั้งหมด: เดิน = scene.walkNear/goToExitTo (ตรรกะเดิมของ questBot) · ตี = auto ของ server (ข้อความ auto เดิม) · ยา = ข้อความ bot/buy เดิม
// ไม่เพิ่มข้อความ WS ใหม่ · server ปิด auto เองเมื่อผู้เล่นสั่งเดิน/ตี/เก็บของ/คุย/แดช หรือสลบ → บอทถือว่าผู้เล่นสั่งเอง = หยุด ไม่เปิดใหม่
// วงจร: เดินไปโซน (auto ปิด เพราะ move ของ server ปิด auto) → auto on → ฟาร์ม → เลเวลถึงขั้นถัดไป: auto off → เดินไปโซนใหม่ → auto on → ... → Lv.10 หยุด
import type { ClientMsg } from "../../../shared/protocol";
import { MOBS } from "../../../shared/game";
import { FARM_TABLE, LIMITS, POTION_ITEM, REASON, TARGET_LEVEL, stepIndexFor, type BotView, type FarmStep, type Phase } from "./veteranBotModel";

export interface Zone { x0: number; y0: number; x1: number; y1: number }
export interface VeteranBotDeps {
  now(): number;
  /** ส่งได้เฉพาะข้อความเดิม: auto / bot (กินยา) / buy (ซื้อยา) และ move ผ่าน walkTo เท่านั้น */
  send(m: ClientMsg): void;
  me(): { x: number; y: number; moving: boolean; targetId: string | null; dead: boolean } | null;
  level(): number;
  /** ความคืบหน้ารวม (เลเวล×1e9 + EXP) ไว้ตรวจว่า EXP ขยับไหม */
  progress(): number;
  mapId(): string;
  zone(mob: string): Zone | null;
  walkTo(x: number, y: number): boolean;
  goExit(map: string): boolean;
  /** มีทางออกตรงจากแมพนี้ไปแมพ map และแมพนั้นเปิดอยู่ */
  exitsTo(map: string): boolean;
  autoOn(): boolean;
  /** มีหน้าต่าง/เมนูเปิดอยู่ */
  menuOpen(): boolean;
  potions(): number;
  money(): number;
  potionPrice: number;
  /** ซื้อยาได้ตอนนี้ไหม (อยู่ใกล้ร้านขายยา / เปิดร้านจากกระเป๋าไว้) · ไม่ใส่ = ได้เสมอ · กันส่ง buy ทุก 4 วิแล้ว server แจ้ง "ต้องอยู่ใกล้ร้าน" ซ้ำ ๆ (ตรวจบั๊ก 2026-11-15) */
  canBuy?(): boolean;
  /** ค่ากินยาอัตโนมัติที่ผู้เล่นตั้งเอง (0 = ปิด) — ไว้คืนค่าเมื่อบอทหยุด */
  userPotionAt(): number;
  toast(s: string): void;
  /** สถานะเปลี่ยน (แถบ/ล็อกหน้าจอ/ตัวนำทางอื่นวาดใหม่) */
  onChange(): void;
  table?: readonly FarmStep[];
  targetLevel?: number;
}

const cheb = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const distToZone = (x: number, y: number, z: Zone) => Math.max(z.x0 - x, 0, x - z.x1, z.y0 - y, 0, y - z.y1);

export function createVeteranBot(d: VeteranBotDeps) {
  const table = d.table ?? FARM_TABLE, target = d.targetLevel ?? TARGET_LEVEL;
  let phase: Phase = "idle", message = "", stepIdx = 0;
  let startedAt = 0, travelAt = 0, lastCmd = -1e9, autoSentAt = 0, autoTries = 0, offMapAt = 0;
  let lastProgress = 0, lastProgressAt = 0, noProgress = 0, lastBuy = -1e9;
  let potionOverridden = false, announcedStep = -1, autoConfirmed = false, recenter = false;

  const mobName = () => MOBS[table[stepIdx]?.mob]?.name ?? "";
  const view = (): BotView => ({ phase, level: d.level(), mobName: mobName(), message });
  const changed = () => d.onChange();
  const finish = (p: "done" | "stopped", text: string, off = true) => {
    if (phase === "done" || phase === "stopped") return;
    phase = p; message = text;
    if (off) d.send({ t: "auto", on: false });
    if (potionOverridden) { d.send({ t: "bot", potionAt: d.userPotionAt() }); potionOverridden = false; }
    d.toast(text); changed();
  };

  function start(): boolean {
    if (phase !== "idle") return false;
    const lv = d.level();
    if (lv >= target) return false;
    startedAt = d.now(); stepIdx = stepIndexFor(lv, table); announcedStep = stepIdx;
    phase = "travel"; message = ""; autoConfirmed = false; travelAt = startedAt; lastProgress = d.progress(); lastProgressAt = startedAt;
    if (!d.userPotionAt()) { d.send({ t: "bot", potionAt: LIMITS.POTION_PCT }); potionOverridden = true; }   // ผู้เล่นปิดกินยาไว้ = เปิดชั่วคราวระหว่างบอททำงาน แล้วคืนค่า
    d.toast("บอทฟาร์มเริ่มทำงาน"); changed();
    return true;
  }

  const gotoTravel = (now: number) => { phase = "travel"; travelAt = now; autoTries = 0; autoSentAt = 0; autoConfirmed = false; changed(); };

  function potions(now: number) {
    if (d.potions() >= LIMITS.POTION_LOW || now - lastBuy < LIMITS.POTION_BUY_GAP_MS || (d.canBuy && !d.canBuy())) return;
    const n = Math.min(LIMITS.POTION_BUY, Math.floor(d.money() / d.potionPrice));
    if (n >= 1) { d.send({ t: "buy", item: POTION_ITEM, count: n }); lastBuy = now; }
  }

  function tick() {
    if (phase !== "travel" && phase !== "farm") return;
    const now = d.now();
    if (now - startedAt >= LIMITS.MAX_RUN_MS) return finish("stopped", REASON.timeout);
    const me = d.me();
    if (!me) return;
    if (me.dead) return finish("stopped", REASON.dead);
    const lv = d.level();
    if (lv >= target) return finish("done", REASON.done);
    if (d.menuOpen()) return finish("stopped", REASON.menu);
    potions(now);

    // เลเวลถึงขั้นถัดไป → ปิด auto แล้วไปโซนใหม่
    const want = stepIndexFor(lv, table);
    if (want !== stepIdx) {
      stepIdx = want;
      if (d.autoOn() || phase === "farm") d.send({ t: "auto", on: false });
      d.toast(`Lv.${lv}: ย้ายไปฟาร์ม ${mobName()}`);
      gotoTravel(now);
    }
    const st = table[stepIdx];

    // อยู่คนละแมพกับเป้าหมาย: ใช้ทางออกตรงที่เปิดอยู่เท่านั้น · นานเกินกำหนด = หยุด
    if (d.mapId() !== st.map) {
      if (!offMapAt) offMapAt = now;
      if (now - offMapAt > LIMITS.MAP_GRACE_MS) return finish("stopped", REASON.offMap);
      if (phase === "farm") { d.send({ t: "auto", on: false }); gotoTravel(now); offMapAt = now; }
      if (!d.exitsTo(st.map)) return finish("stopped", REASON.noExit);
      if (!me.moving && now - lastCmd >= LIMITS.CMD_GAP_MS) { lastCmd = now; if (!d.goExit(st.map)) return finish("stopped", REASON.noExit); }
      return;
    }
    offMapAt = 0;

    const z = d.zone(st.mob);
    if (!z) return finish("stopped", REASON.noZone);

    if (phase === "travel") {
      if (now - travelAt > LIMITS.TRAVEL_MAX_MS) return finish("stopped", REASON.travel);
      const inZone = !recenter && distToZone(me.x, me.y, z) <= LIMITS.ZONE_NEAR;
      if (!inZone) {
        if (!me.moving && now - lastCmd >= LIMITS.CMD_GAP_MS) {
          lastCmd = now;
          if (!d.walkTo(st.spot?.x ?? Math.round((z.x0 + z.x1) / 2), st.spot?.y ?? Math.round((z.y0 + z.y1) / 2))) return finish("stopped", REASON.walk);
          recenter = false;
        }
        return;
      }
      if (me.moving) return;
      // ถึงโซนแล้ว: เปิด auto (ข้อความเดิมอย่างเดียว) แล้วรอ server ยืนยัน
      phase = "farm"; autoTries = 1; autoSentAt = now; lastProgress = d.progress(); lastProgressAt = now;   // noProgress ไม่รีเซ็ตที่นี่ (นับสะสมข้ามรอบเดินกลับ จนกว่า EXP จะขยับจริง)
      d.send({ t: "auto", on: true }); changed();
      return;
    }

    // phase === "farm"
    if (!d.autoOn()) {
      if (autoConfirmed) return finish("stopped", REASON.autoOff, false);   // เคยเปิดอยู่แล้วถูกปิด = ผู้เล่นสั่งเอง/สลบ (server ปิดเอง) ไม่เปิดใหม่
      if (now - autoSentAt < LIMITS.AUTO_ACK_MS) return;                      // ยังรอ server ตอบ
      if (autoTries <= LIMITS.AUTO_RETRY) { autoTries++; autoSentAt = now; d.send({ t: "auto", on: true }); return; }
      return finish("stopped", REASON.autoFail, false);
    }
    autoConfirmed = true;
    const p = d.progress();
    if (p !== lastProgress) { lastProgress = p; lastProgressAt = now; noProgress = 0; }
    else if (now - lastProgressAt > LIMITS.NO_PROGRESS_MS) {
      // EXP ไม่ขยับ: ไม่มีมอนในรัศมี → ปิด auto เดินกลับกลางโซน แล้วเปิดใหม่ (กี่ครั้งก็ไม่ขยับ = หยุด)
      if (++noProgress >= LIMITS.NO_PROGRESS_MAX) return finish("stopped", REASON.noProgress);
      d.send({ t: "auto", on: false }); recenter = true; gotoTravel(now); lastProgressAt = now;
    }
  }

  return {
    start, tick,
    /** ผู้เล่นสั่งเดิน/ตี/กดปุ่ม (ผ่าน scene.onUserControl) → หยุด ไม่เปิดใหม่ */
    userControl() { if (phase === "travel" || phase === "farm") finish("stopped", REASON.user); },
    /** กดแถบ "แตะเพื่อหยุด" */
    stopByUser() { if (phase === "travel" || phase === "farm") finish("stopped", REASON.manual); },
    /** หลุดการเชื่อมต่อ / วาป / เข้าแมพใหม่ (server ล้าง auto เองอยู่แล้ว ไม่ส่ง auto off ซ้ำ) */
    connectionLost() { if (phase === "travel" || phase === "farm") finish("stopped", REASON.conn, false); },
    /** ปิดทั้งระบบ (เช่น flag) */
    disable() { if (phase === "travel" || phase === "farm") finish("stopped", REASON.flagOff); },
    view, phase: () => phase, running: () => phase === "travel" || phase === "farm",
    stepIndex: () => stepIdx, announcedStep: () => announcedStep,
  };
}
export type VeteranBot = ReturnType<typeof createVeteranBot>;
export { cheb };
