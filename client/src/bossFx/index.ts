// เอฟเฟกต์สกิลบอสถ้ำกระจกมายา — ทางเข้าเดียวที่ GameScene (และ preview) เรียก
//   playBossSkill ← boss_skill_start · onBossHit ← boss_skill_hit · onBossCancel ← boss_skill_cancel · onBossCut ← boss_cut
//   onBossElement ← boss_element · onBossForm ← boss_form · resetBossFx ← บอสตาย/เปลี่ยนแมพ/ปิดฉาก
// ภาพเท่านั้น: ไม่คำนวณโดน/ดาเมจเอง (server ตัดสิน) — วาดตามรูปทรง/จังหวะในแผน (plan) ที่ server ส่งมา
import type Phaser from "phaser";
import { BOSS_CFG, BOSS_SKILL, cfgOfSkill, mulberry32 } from "../../../shared/bossSkills";
import { TIGER_SKILLS } from "./tigerSkills";
import { PUROI_SKILLS, clearPuroiFx, ensurePuroiFx, puroiRageAura } from "./puroiSkills";
import { CHALAWAN_SKILLS, chalawanRageAura, clearChalawanFx, ensureChalawanFx } from "./chalawanSkills";
import { MAKARA_SKILLS, clearMakaraFx, ensureMakaraFx, makaraAura } from "./makaraSkills";   // พญามกรบัว (สระอโนดาต)
import { WB_SKILLS, clearWbShield, ensureWbFx, wbShieldFx } from "./wbSkills";
import { hideBossHp } from "./hpBar";
import { BossFxEngine, Cast, hsl, rnd, TAU } from "./engine";
import { ELH, SKILLS, elementHue, type SkillEnv } from "./skills";
import type { BossCutMsg, BossElementMsg, BossFormMsg, BossFxCtx, BossShieldMsg, BossSkillCancelMsg, BossSkillHitMsg, BossSkillStartMsg } from "./types";

export type { BossActor, BossFxCtx } from "./types";
export { bossFxLow, setBossFxLow, bossFxDebug } from "./quality";

const engines = new WeakMap<Phaser.Scene, BossFxEngine>();
/** engine ของฉากนี้ (สร้างตอนใช้ครั้งแรก · ปิดเองเมื่อฉาก shutdown) */
export function bossFxOf(scene: Phaser.Scene): BossFxEngine {
  let e = engines.get(scene);
  if (!e) { e = new BossFxEngine(scene); engines.set(scene, e); scene.events.once("shutdown", () => engines.delete(scene)); }
  return e;
}


/** boss_skill_start: เริ่มเอฟเฟกต์ของท่า (ข้ามส่วนที่ผ่านไปแล้วตาม latency) */
export function playBossSkill(scene: Phaser.Scene, msg: BossSkillStartMsg, ctx: BossFxCtx) {
  const run = SKILLS[msg.skill] ?? TIGER_SKILLS[msg.skill] ?? PUROI_SKILLS[msg.skill] ?? CHALAWAN_SKILLS[msg.skill] ?? MAKARA_SKILLS[msg.skill] ?? WB_SKILLS[msg.skill], def = BOSS_SKILL[msg.skill];
  if (!run || !def) return;
  if (WB_SKILLS[msg.skill]) ensureWbFx(scene);   // บอสโลก: ภาพ FX โหลดครั้งแรก
  if (PUROI_SKILLS[msg.skill]) ensurePuroiFx(scene);
  if (MAKARA_SKILLS[msg.skill]) ensureMakaraFx(scene);
  if (CHALAWAN_SKILLS[msg.skill]) ensureChalawanFx(scene);   // ชาละวัน (ปกติโหลดไว้แล้วตอนเข้าลาน)   // ปู่ร้อยพระ (ปกติโหลดไว้แล้วตอนเข้าลาน)
  const E = bossFxOf(scene), actor = ctx.actor(msg.boss);
  E.actor = actor;
  // เวลา server ประมาณตอนนี้ = srvNow + RTT/2 (ข้อความมาถึงช้ากว่าที่ส่ง) · ติดลบ = 0
  const elapsed = Math.max(0, (msg.srvNow + (ctx.rttMs?.() ?? 0) / 2 - msg.startAt) / 1000);
  if (elapsed > (msg.plan.durMs / 1000)) return;   // ท่าจบไปแล้ว (ข้อความมาช้ามาก)
  const cast = new Cast(msg.boss, msg.skill, elapsed);
  cast.name = msg.name || def.th; cast.windup = (msg.plan.extra.w ?? def.spec.windupMs) / 1000;   // บอสโลกบ้าคลั่ง: เวลาร่ายสั้นลงตามแผน cast.barCol = msg.skill === "nova" ? "#9a6bff" : "";
  E.casts.push(cast);
  E.elHue = elementHue(msg.element);

  const H = actor?.height ?? 130;
  const gx = actor?.x ?? msg.plan.extra.bx ?? 0, gy = (actor?.y ?? msg.plan.extra.by ?? 0) + cfgOfSkill(msg.skill).bossOffsetY;
  const rng = mulberry32(msg.seed);
  const S: SkillEnv = {
    E, cast, msg, plan: msg.plan, actor, elapsed, H,
    rnd: (a, b) => a + rng() * (b - a),
    G: { x: gx, y: gy }, chest: { x: gx, y: gy - H * 0.62 }, head: { x: gx, y: gy - H * 0.98 },
    hit0: (msg.plan.shapes[0]?.hits[0]?.at ?? def.spec.windupMs) / 1000,
    pos: (id) => ctx.playerPos(id),
    hue: elementHue(msg.element),
    at(sec, fn) { const d = sec - elapsed; if (d < -0.15) return; if (d <= 0) fn(); else E.later(d, fn); },
    atk(res, o) { E.atk(cast, res, o); },
    tele(i, col, res) {
      const sh = msg.plan.shapes[i]; if (!sh) return;
      const showAt = sh.showAt / 1000, r = res ?? ((sh.hits[0]?.at ?? def.spec.windupMs) - sh.showAt) / 1000;
      const make = () => { E.tele(sh.shape, r, col, Math.max(0, elapsed - showAt)); };
      if (elapsed > showAt + r + 0.18) return;
      if (elapsed >= showAt) make(); else E.later(showAt - elapsed, make);
    },
  };
  E.cur = cast;
  try { run(S); } finally { E.cur = null; }
}

/** boss_skill_hit: ผู้เล่นโดนจริง → จอสั่น/แฟลชแดงถ้าเป็นเรา + ตัวเลข/เลือด (ctx.hurt) */
export function onBossHit(scene: Phaser.Scene, msg: BossSkillHitMsg, ctx: BossFxCtx) {
  const E = bossFxOf(scene);
  if (ctx.isMe(msg.id)) { E.shake(5); E.flash(0.22, 0xff7a7a); }
  ctx.hurt(msg);
}

/** boss_skill_cancel: cut = ตัดชาร์จสำเร็จ (ดาวหมุนเหนือหัว) · form/reset = ล้างเอฟเฟกต์ที่ค้าง */
export function onBossCancel(scene: Phaser.Scene, msg: BossSkillCancelMsg, ctx: BossFxCtx) {
  const E = bossFxOf(scene);
  if (msg.reason === "reset") { E.clearAll(); return; }
  for (const c of E.casts.filter((x) => x.id === msg.boss && (x.skill === msg.skill || msg.reason === "form"))) {
    E.killTag(c);
    if (c.atk) { E.actor?.endAttack(); c.atk = null; }
    c.windup = 0;
  }
  E.bs.sx = 1; E.bs.sy = 1; E.bs.ox = 0; E.bs.rot = 0; E.bs.jit = 0; E.setDark(0);
  E.ui.hideCast(); E.ui.hideGauge();
  if (msg.reason === "cut") doCut(E, msg, ctx);
}

/** ตัดชาร์จสำเร็จ: แฟลชเย็น + ดาวหมุนเหนือหัวบอสค้าง stunMs (ตามดีโม doCut) */
function doCut(E: BossFxEngine, msg: BossSkillCancelMsg, ctx: BossFxCtx) {
  const a = E.actor ?? ctx.actor(msg.boss);
  if (!a) return;
  const H = a.height, gx = a.x, gy = a.y + BOSS_CFG.bossOffsetY, cx = gx, cy = gy - H * 0.62, hx = gx, hy = gy - H * 0.98 - 6;
  E.flash(0.45, 0xcfd8ff); E.shake(14); E.hitstop(0.08);
  E.ring(cx, cy + 60, 260, 0.6, (p) => [hsl(210, 30, 85), Math.max(0, 1 - p) * 0.95], 10);
  E.coreFlash(cx, cy, 160, 0.4, 0xc8d2ff);
  for (let i = 0; i < 60; i++) { const an = rnd(0, TAU), s = rnd(120, 520); E.P({ x: cx, y: cy, vx: Math.cos(an) * s, vy: Math.sin(an) * s - 100, g: 700, life: rnd(0.5, 1.1), s: rnd(3, 8), type: "s", rot: rnd(0, TAU), vr: rnd(-10, 10), h: 210, sa: 15, l: 82 }); }
  ctx.floatText(cx, cy - 120, "ตัดชาร์จสำเร็จ!", "#ffe27a", 1600);
  E.tw("rot", -0.13, 0.15); E.tw("ox", -12, 0.15);
  a.hit();
  const stun = Math.max(0.4, msg.stunMs / 1000);
  E.fx("over", stun, (g, o) => {   // ดาว 4 ดวงโคจรเหนือหัว
    for (let i = 0; i < 4; i++) {
      const an = o.t * 5 + i * TAU / 4, x = hx + Math.cos(an) * 48, y = hy + Math.sin(an) * 14;
      const pts = Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 5 : 11, aa = k / 10 * TAU - Math.PI / 2; return { x: x + Math.cos(aa) * r, y: y + Math.sin(aa) * r }; });
      g.fillStyle(0xffe27a, 1).fillPoints(pts, true); g.lineStyle(2, 0x5a4310, 1).strokePoints(pts, true);
    }
  });
  E.later(Math.max(0.1, stun - 0.1), () => { E.tw("rot", 0, 0.3); E.tw("ox", 0, 0.3); });
}

/** boss_cut: เกจตัดชาร์จ (ระเบิดแกนรุ้ง) */
export function onBossCut(scene: Phaser.Scene, msg: BossCutMsg, _ctx: BossFxCtx) {
  bossFxOf(scene).ui.setGauge(msg.gauge, msg.need);
}

/** boss_element: ธาตุบอสเปลี่ยน (เก็บไว้ให้คริสตัลพุ่งใช้สี) */
export function onBossElement(scene: Phaser.Scene, msg: BossElementMsg, _ctx: BossFxCtx) {
  const E = bossFxOf(scene);
  E.elHue = elementHue(msg.element);
}

/** boss_form: เปลี่ยนร่าง — แฟลช+คลื่น แล้วสลับสไปรต์ (ctx.setForm) ใต้แสงวาบ · ร่างสามมีออร่ารุ้ง */
export function onBossForm(scene: Phaser.Scene, msg: BossFormMsg, ctx: BossFxCtx) {
  const E = bossFxOf(scene), a = ctx.actor(msg.boss);
  E.actor = a;
  for (const c of E.casts) { E.killTag(c); if (c.atk) { a?.endAttack(); c.atk = null; } }
  E.casts = [];
  E.bs.sx = 1; E.bs.sy = 1; E.bs.ox = 0; E.bs.rot = 0; E.bs.jit = 0; E.setDark(0);
  E.ui.hideCast(); E.ui.hideGauge();
  const H = a?.height ?? 130, gx = a?.x ?? 0, gy = (a?.y ?? 0) + BOSS_CFG.bossOffsetY, cy = gy - H * 0.55;
  E.flash(0.7, 0xffffff); E.shake(18); E.hitstop(0.08); E.speedlines(0xffffff, 0.5);
  for (let i = 0; i < 5; i++) E.ring(gx, gy, 260 + i * 60, 0.9, (p) => [hsl(ELH[(i + msg.form) % 6], 100, 70), Math.max(0, 1 - p) * 0.95], 12 - i * 2, i * 0.08);
  E.coreFlash(gx, cy, 260, 0.6);
  for (let i = 0; i < 60; i++) { const an = rnd(0, TAU), s = rnd(120, 460); E.P({ x: gx, y: cy, vx: Math.cos(an) * s, vy: Math.sin(an) * s * 0.7, drag: 1.2, life: rnd(0.6, 1.2), s: rnd(3, 7), h: rnd(0, 360), sa: 100, l: 68 }); }
  scene.time.delayedCall(350, () => { if (scene.sys.isActive()) { ctx.setForm(msg); E.actor = ctx.actor(msg.boss); } });
  E.bs.rainbow = msg.form >= 2;
  if (msg.form >= 1 && a?.sprite.texture.key.startsWith("makara_f")) scene.time.delayedCall(500, () => { if (scene.sys.isActive()) makaraAura(E, ctx.actor(msg.boss), msg.boss); });   // พญามกรบัวร่าง 2: ออร่าดอกบัวค้าง
  if (msg.form >= 1 && a?.sprite.texture.key.startsWith("chalawan_boss")) scene.time.delayedCall(400, () => { if (scene.sys.isActive()) chalawanRageAura(E, ctx.actor(msg.boss), msg.boss); });   // ชาละวันคลั่งเลือด: ออร่าไฟที่เท้าค้าง
  if (msg.form >= 1 && a?.sprite.texture.key.startsWith("puroi_boss")) scene.time.delayedCall(400, () => { if (scene.sys.isActive()) puroiRageAura(E, ctx.actor(msg.boss), msg.boss); });   // ปู่ร้อยพระเฟสคลั่ง: ออร่าค้าง (รวมคนที่เข้าห้องทีหลัง)
}

/** boss_shield: โล่ม่านน้ำของบอสโลก (ค้างบนตัวบอส + แถบโล่) */
export function onBossShield(scene: Phaser.Scene, msg: BossShieldMsg, ctx: BossFxCtx) {
  const E = bossFxOf(scene);
  ensureWbFx(scene);
  wbShieldFx(E, msg, () => { const a = ctx.actor(msg.boss); return a ? { x: a.x, y: a.y + 10, h: a.height } : null; }, ctx.floatText);
}
export { ensureWbFx, ensurePuroiFx, ensureChalawanFx, ensureMakaraFx };

/** ล้างทุกเอฟเฟกต์ที่ค้าง (บอสตาย/ห้องรีเซ็ต/เปลี่ยนแมพ) */
export function resetBossFx(scene: Phaser.Scene) {
  const E = engines.get(scene);
  if (E) { E.clearAll(); clearWbShield(E); }
  clearPuroiFx();
  clearChalawanFx();
  clearMakaraFx();
  hideBossHp();
}
