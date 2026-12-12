// แกนกติกาออร่า/คอมโบ/สถานะบนมอน (ช่วง S2) — ฟังก์ชันล้วน ไม่แตะ Cloudflare/MapRoom จึงเทสต์ได้ · ตัวเลขทั้งหมดอยู่ shared/elementConfig.ts
// MapRoom เรียกสองจังหวะต่อการตี: planHit() (คำนวณตัวคูณก่อนทอยดาเมจ ไม่เปลี่ยนสถานะ) → ทอยดาเมจ → ถ้าโดนจริง commitHit() (ติดออร่า/จุดคอมโบ/เริ่มสถานะ)
// เวลา: ทุกค่าเป็น ms ตามนาฬิกา server (Date.now) · ต้นทุน: ไม่มี timer ต่อมอน/ต่อธาตุ — MapRoom ตรวจหมดอายุใน tick เดียวของแมพ เฉพาะมอนที่ยังมีสถานะ (elemActive)
import {
  AURA_MS, BURN_MS, BURN_PCT, BURN_TICK_MS, COMBO_MUL, CRYSTALLIZE_EMIT_COMBO, FREEZE_COOLDOWN_MS, FREEZE_MAGIC_BONUS, FREEZE_MS, LEADER, MAX_AURAS, WILDFIRE_RADIUS,
  asElement, comboFor, type ComboKind, type Element,
} from "../../shared/elementConfig";

export interface Aura { element: Element; until: number; }
export interface ElemState {
  auras: Aura[];            // เรียงเก่า→ใหม่ (ตามครั้งที่ติด/ต่ออายุล่าสุด) สูงสุด 1 ต่อธาตุ
  frozenUntil: number; nextFreezeAt: number;
  burnUntil: number; burnTickAt: number; burnBy: string | null;
  lavaUntil: number;
}
export const newElemState = (): ElemState => ({ auras: [], frozenUntil: 0, nextFreezeAt: 0, burnUntil: 0, burnTickAt: 0, burnBy: null, lavaUntil: 0 });
export const clearElem = (s: ElemState) => { s.auras = []; s.frozenUntil = 0; s.nextFreezeAt = 0; s.burnUntil = 0; s.burnTickAt = 0; s.burnBy = null; s.lavaUntil = 0; };
/** ยังมีอะไรต้องตรวจหมดอายุอยู่ไหม (ใช้ตัดสินใจอยู่ในชุด elemActive) */
export const isElemActive = (s: ElemState) => s.auras.length > 0 || s.frozenUntil > 0 || s.burnUntil > 0 || s.lavaUntil > 0;

export interface HitCtx {
  now: number;
  element: Element | null;     // ธาตุของสิ่งที่ตี (null = ไร้ธาตุ ไม่ติดออร่า ไม่จุดคอมโบ)
  kind?: "physical" | "magic"; // ตอนนี้เกมมีแต่กายภาพ · เวทได้ +55% ระหว่างแช่แข็ง
  pvp?: boolean;               // PVP/ดวล/สนาม: ไม่เกิดออร่า/คอมโบ
  leader?: boolean;            // ผู้นำแมพ/บอส
  dot?: boolean;               // ดาเมจต่อเนื่อง/แรงระเบิด: ไม่ทิ้งออร่า ไม่จุดคอมโบ
}
export interface ComboInfo { kind: ComboKind; a: Element; b: Element; mul?: number; magicBonus?: number; }
export interface HitPlan { combo: ComboInfo | null; comboMul: number; magicMul: number; }

const live = (s: ElemState, now: number) => s.auras.filter((a) => a.until > now);

/** วางแผนก่อนทอยดาเมจ (ไม่เปลี่ยนสถานะ): มีคอมโบไหม + ตัวคูณลูกนี้ (คอมโบ, แช่แข็งสำหรับเวท) */
export function planHit(s: ElemState, ctx: HitCtx): HitPlan {
  const none: HitPlan = { combo: null, comboMul: 1, magicMul: ctx.kind === "magic" && s.frozenUntil > ctx.now ? 1 + FREEZE_MAGIC_BONUS : 1 };
  const el = asElement(ctx.element);
  if (!el || ctx.pvp || ctx.dot) return { ...none, magicMul: ctx.pvp ? 1 : none.magicMul };
  // ออร่าคู่ที่ติดล่าสุด (รายการเรียงเก่า→ใหม่ เลือกจากท้าย) · ธาตุเดียวกันไม่เกิดคอมโบ
  const partner = [...live(s, ctx.now)].reverse().find((a) => comboFor(el, a.element));
  if (!partner) return none;
  const kind = comboFor(el, partner.element)!;
  if (kind === "freeze" && ((ctx.leader && !LEADER.canFreeze) || ctx.now < s.nextFreezeAt)) return none;   // บอสไม่โดนแช่ · ติดซ้ำภายใน 6 วินาทีไม่ได้
  const info: ComboInfo = { kind, a: el, b: partner.element };
  let comboMul = 1;
  if (kind === "vaporize" || kind === "eclipse") { comboMul = ctx.leader ? LEADER.comboMul[kind] ?? COMBO_MUL[kind] : COMBO_MUL[kind]; info.mul = comboMul; }
  if (kind === "freeze") info.magicBonus = FREEZE_MAGIC_BONUS;
  return { combo: info, comboMul, magicMul: none.magicMul };
}

export interface CommitResult {
  auraChanged: boolean; refreshed: Element | null;
  combo: ComboInfo | null;          // ต้องส่งข้อความ combo
  freeze: boolean;                  // เริ่มแช่แข็งมอนนี้
  burn: boolean; lava: boolean;     // เริ่มไหม้ / ลาวา บนเป้าหมาย
  wildfireRadius: number;           // > 0 = ไฟลามรอบเป้าหมาย (MapRoom เรียก startBurn กับมอนรอบข้าง)
  blast: boolean;                   // สุริยุปราคา: แรงระเบิดใส่มอนรอบข้างเท่าดาเมจก่อนคูณ
  crystallizePending: boolean;      // ผลึกศิลา: MapRoom ให้โล่ปาร์ตี้ (crystalShield)
}

/** เริ่มไหม้ (ต่อเวลาถ้าไหม้อยู่) คืนว่าเพิ่งเริ่มใหม่ไหม */
export function startBurn(s: ElemState, now: number, by: string | null): boolean {
  const fresh = s.burnUntil <= now;
  if (fresh) s.burnTickAt = now + BURN_TICK_MS;
  s.burnUntil = now + BURN_MS; s.burnBy = by;
  return fresh;
}

/** ตีโดนจริงและทำดาเมจแล้ว: ติด/ต่อออร่า + จุดคอมโบตามแผน (plan ต้องมาจาก planHit ที่เวลาเดียวกัน) */
export function commitHit(s: ElemState, plan: HitPlan, ctx: HitCtx, by: string | null): CommitResult {
  const r: CommitResult = { auraChanged: false, refreshed: null, combo: null, freeze: false, burn: false, lava: false, wildfireRadius: 0, blast: false, crystallizePending: false };
  const el = asElement(ctx.element);
  if (!el || ctx.pvp || ctx.dot) return r;
  const before = s.auras.length;
  s.auras = live(s, ctx.now);
  if (s.auras.length !== before) r.auraChanged = true;   // มีออร่าหมดอายุไประหว่างนี้
  if (plan.combo) {
    const c = plan.combo;
    r.combo = c;
    if (c.kind === "freeze") { s.frozenUntil = ctx.now + FREEZE_MS; s.nextFreezeAt = ctx.now + FREEZE_COOLDOWN_MS; r.freeze = true; }
    else if (c.kind === "wildfire") { startBurn(s, ctx.now, by); r.burn = true; r.wildfireRadius = WILDFIRE_RADIUS; }
    else if (c.kind === "lava") { startBurn(s, ctx.now, by); s.lavaUntil = ctx.now + BURN_MS; r.burn = true; r.lava = true; }
    else if (c.kind === "eclipse") r.blast = true;
    else if (c.kind === "crystallize") { r.crystallizePending = true; if (!CRYSTALLIZE_EMIT_COMBO) r.combo = null; }
  }
  // ธาตุของตัวที่ตีติดต่อ (ออร่าเดิมไม่ถูกใช้หมด) · ธาตุเดิมซ้ำ = ต่ออายุและย้ายไปท้ายรายการ
  const i = s.auras.findIndex((a) => a.element === el);
  if (i >= 0) { s.auras.splice(i, 1); r.refreshed = el; }
  s.auras.push({ element: el, until: ctx.now + AURA_MS });
  if (s.auras.length > MAX_AURAS) s.auras.shift();
  r.auraChanged = true;
  return r;
}

export interface TickResult {
  auraExpired: boolean;
  frozenEnded: boolean; burnEnded: boolean; lavaEnded: boolean;
  burnDamage: number[];     // ดาเมจไหม้ต่อจังหวะ (ปกติ 0–1 ก้อนต่อ tick)
}
const NO_TICK: TickResult = { auraExpired: false, frozenEnded: false, burnEnded: false, lavaEnded: false, burnDamage: [] };

/** ตรวจหมดอายุ/ไหม้ต่อวินาที ใน tick ของแมพ (เรียกเฉพาะมอนที่ isElemActive) */
export function tickElem(s: ElemState, now: number, maxHp: number, leader: boolean): TickResult {
  if (!isElemActive(s)) return NO_TICK;
  const r: TickResult = { auraExpired: false, frozenEnded: false, burnEnded: false, lavaEnded: false, burnDamage: [] };
  if (s.auras.length) { const n = s.auras.length; s.auras = live(s, now); if (s.auras.length !== n) r.auraExpired = true; }
  if (s.frozenUntil > 0 && now >= s.frozenUntil) { s.frozenUntil = 0; r.frozenEnded = true; }
  if (s.burnUntil > 0) {
    const tick = Math.max(1, Math.round(maxHp * BURN_PCT * (leader ? LEADER.burnDamageMul : 1)));
    while (s.burnTickAt > 0 && now >= s.burnTickAt && s.burnTickAt <= s.burnUntil) { r.burnDamage.push(tick); s.burnTickAt += BURN_TICK_MS; }
    if (now >= s.burnUntil) { s.burnUntil = 0; s.burnTickAt = 0; s.burnBy = null; r.burnEnded = true; }
  }
  if (s.lavaUntil > 0 && now >= s.lavaUntil) { s.lavaUntil = 0; r.lavaEnded = true; }
  return r;
}

export interface ElemSnapshot { auras: { element: Element; remainMs: number }[]; status: { kind: "frozen" | "burn" | "lava"; remainMs: number }[]; }
/** สถานะปัจจุบันสำหรับส่งหน้าจอ (ข้อความ aura / ข้อมูลมอนที่เพิ่งเข้าสายตา) */
export function snapshotElem(s: ElemState, now: number): ElemSnapshot {
  const status: ElemSnapshot["status"] = [];
  if (s.frozenUntil > now) status.push({ kind: "frozen", remainMs: s.frozenUntil - now });
  if (s.burnUntil > now) status.push({ kind: "burn", remainMs: s.burnUntil - now });
  if (s.lavaUntil > now) status.push({ kind: "lava", remainMs: s.lavaUntil - now });
  return { auras: live(s, now).map((a) => ({ element: a.element, remainMs: a.until - now })), status };
}
