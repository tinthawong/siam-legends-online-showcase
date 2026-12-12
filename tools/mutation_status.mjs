// mutation proof ของระบบสถานะ + สกิลออกฤทธิ์ (ขั้น B2): แก้โค้ดจริงทีละจุดให้ผิด แล้วชุดเทสต์ "ต้องไม่ผ่าน" · คืนไฟล์เดิมทุกครั้ง (แม้พัง)
// node tools/mutation_status.mjs [คำค้นชื่อ]   (ไม่ใส่คำค้น = ทุกจุด · ใช้เวลาไม่กี่นาที)
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const MODEL = "tools/run_test_status_model.mjs", EFFECTS = "tools/run_test_skill_effects.mjs", UI = "tools/run_test_status_ui.mjs", BAL = "tools/run_check_skill_balance.mjs", SERVER = "tools/run_test_skill_server.mjs";
const SM = "shared/statusModel.ts", SE = "shared/skillEffects.ts", EC = "shared/effectConfig.ts", GM = "shared/game.ts", MR = "server/src/MapRoom.ts", SJ = "shared/data/skills.json";
const M = [
  // [ชื่อ, ไฟล์, ข้อความเดิม, ข้อความผิด, ตัวรัน[]]
  // ---- กติกาซ้อน ----
  ["ต่างแหล่งบวกค่ากัน (ไม่ใช้ค่าที่แรงกว่า)", SM, "m[k] = Math.max(m[k] ?? -Infinity, v);", "m[k] = (m[k] ?? 0) + v;", [MODEL, EFFECTS]],
  ["แหล่งเดียวกันไม่รีเฟรช (เพิ่มแถวใหม่)", SM, "const cur = list.find((s) => s.kind === inc.kind && s.src === inc.src);", "const cur = undefined as unknown as Status | undefined;", [MODEL]],
  ["รีเฟรชย่นเวลาเดิม", SM, "cur.until = Math.max(cur.until, until);", "cur.until = until;", [MODEL]],
  ["ชั้นพิษซ้อนไม่จำกัด", SM, "cur.stacks = maxStacks > 1 ? Math.min(maxStacks, cur.stacks + 1) : 1;", "cur.stacks = cur.stacks + 1;", [MODEL]],
  ["เกราะแตกไม่บีบที่เพดาน", SM, "if (brk) out.breakPct = Math.min(brk, DEBUFF_RULES.armor_break.cap);", "if (brk) out.breakPct = brk;", [MODEL]],
  ["แหล่งต่อชนิดไม่จำกัด", SM, "if (same.length >= MAX_SOURCES_PER_KIND) {", "if (false) {", [MODEL]],
  ["บัฟรวมไม่บีบเพดาน MOD_CAPS", SM, "for (const [k, cap] of Object.entries(MOD_CAPS)) if (out[k] !== undefined) out[k] = Math.min(out[k], cap);\n  if (slow)", "if (slow)", [MODEL]],
  ["มึนหมดช้ากว่ากำหนด 1 ms", SM, "s.kind === \"stun\" && s.until > now", "s.kind === \"stun\" && s.until >= now", [MODEL]],
  ["พิษเก็บรอบเกินเวลาหมด", SM, "while (s.tickAt <= now && s.tickAt <= s.until)", "while (s.tickAt <= now)", [MODEL]],
  ["ดีบัฟไม่จำกัดระยะเวลา", SM, "if (rules) dur = Math.min(dur, rules.maxMs);", "", [MODEL]],
  // ---- มึน ----
  ["บอสไม่ต้านมึน", EC, "return def.boss === true;", "return false;", [MODEL, EFFECTS]],
  ["ผู้เล่นมึนแล้วยังสั่งเดิน/ตี/สกิลได้", MR, "if (STATUS_EFFECTS_ENABLED && isStunned(p.fx, now) && (msg.t === \"move\"", "if (false && isStunned(p.fx, now) && (msg.t === \"move\"", [EFFECTS]],
  ["มอนมึนแล้วยังขยับ/ตีได้", MR, "      if (STATUS_EFFECTS_ENABLED && m.fx && m.fx.length && isStunned(m.fx, now)) continue;   // มึน (B2): ขยับ/ตี/ร่ายไม่ได้\n", "", [EFFECTS]],
  ["castLearned ไม่ตรวจมึน", MR, "if (p.dead || isStunned(p.fx, now)) return false;", "if (p.dead) return false;", [EFFECTS]],
  ["มึนจากสกิลระยะเวลาผิด (ครึ่งหนึ่ง)", SE, "Math.round((effectAt(d, \"stunSec\", level) ?? 0) * 1000)", "Math.round((effectAt(d, \"stunSec\", level) ?? 0) * 500)", [MODEL, EFFECTS]],
  // ---- ใช้สกิล: SP / คูลดาวน์ / ระดับ / สาย ----
  ["ใช้สกิลไม่หัก SP", MR, "      p.sp -= sp;\n      p.skillReady[d.id] = now", "      p.skillReady[d.id] = now", [EFFECTS]],
  ["ใช้สกิลไม่ตั้งคูลดาวน์", MR, "      p.skillReady[d.id] = now + Math.round((d.cooldownSec ?? 0) * 1000);\n", "", [EFFECTS]],
  ["ไม่ตรวจ SP/คูลดาวน์ตอนใช้จริง", MR, "if (p.sp < sp || now < (p.skillReady[d.id] ?? 0)) return false;\n    const spend", "const spend", [EFFECTS]],
  ["เชื่อระดับสกิลตายตัว Lv5 (ไม่อ่านที่เรียนจริง)", MR, "const lv = Math.floor(p.skl?.levels[d.id] ?? 0);", "const lv = 5;", [EFFECTS]],
  ["ไม่ตรวจสายอาชีพตอนใช้สกิล", MR, "|| !supportedSkill(d) || !skillAllowed(d, skillClassOf(p.cls))) return 0;", "|| !supportedSkill(d)) return 0;", [EFFECTS]],
  ["ไม่ตรวจ implemented", MR, "if (lv < 1 || !d.implemented ||", "if (lv < 1 ||", [EFFECTS]],
  ["พาสซีฟไม่กรองสายอาชีพ", SE, "if (lv < 1 || !skillAllowed(d, effClass)) continue;", "if (lv < 1) continue;", [MODEL, EFFECTS]],
  // ---- กลไกสกิล ----
  ["ฮีลให้ทุกคนในแมพ (ไม่ดูปาตี้)", MR, "!q.dead && mem.includes(q.userId) && cheb(", "!q.dead && cheb(", [EFFECTS]],
  ["ฮีล/บัฟปาตี้ไม่จำกัดรัศมี", MR, "cheb(q.x, q.y, p.x, p.y) <= radius) out.push(q);", "true) out.push(q);", [EFFECTS]],
  ["บัฟปาตี้ติดแค่ตัวเอง", MR, "for (const q of d.target === \"party\" ? this.partyNear(p, d.radius ?? 0) : [p])", "for (const q of [p])", [EFFECTS]],
  ["ทะลุไม่ลดดาเมจตัวที่ 2+", EC, "export const PIERCE_FALLOFF = 0.7;", "export const PIERCE_FALLOFF = 1;", [MODEL, EFFECTS]],
  ["AoE ไม่จำกัดจำนวนเป้า", SE, "return ids.slice(0, Math.max(0, max));", "return ids;", [MODEL, EFFECTS]],
  ["AoE ไม่จำกัดรัศมี", SE, "cheb(c.x, c.y, center.x, center.y) <= radius)", "true)", [MODEL, EFFECTS]],
  ["พุ่งแทงยืนทับเป้า", SE, "  if (cell.x === target.x && cell.y === target.y) return null;   // ไม่ยืนทับเป้าหมาย\n", "", [MODEL]],
  ["พุ่งแทงไม่จำกัดระยะ (maxSteps)", SE, "path.length > maxSteps", "false", [MODEL, EFFECTS]],
  ["พุ่งแทงไม่ย้ายตำแหน่งที่ server", MR, "p.x = stab.cell.x; p.y = stab.cell.y; p.path = []; p.chaseKey = null;", "p.path = []; p.chaseKey = null;", [EFFECTS]],
  ["วงที่พื้นไม่หมดอายุ", MR, "      if (z.left <= 0) this.zones.splice(this.zones.indexOf(z), 1);\n", "", [EFFECTS]],
  ["วงที่พื้นตีเกินจำนวนเป้า", MR, "this.aliveMobPos(), z.r, z.max)", "this.aliveMobPos(), z.r, 999)", [EFFECTS]],
  ["เวทไม่ใช้ MATK (ใช้ ATK)", MR, "if (magic) dmg = magicAttack({ matkMin: p.der.matkMin, matkMax: p.der.matkMax,", "if (magic) dmg = magicAttack({ matkMin: p.der.atk, matkMax: p.der.atk,", [EFFECTS]],
  // ---- พิษ / ช้า / เกราะแตก / ตาย ----
  ["พิษฆ่าผู้เล่นได้", EC, "export const POISON_PLAYER_MIN_HP = 1;", "export const POISON_PLAYER_MIN_HP = 0;", [EFFECTS]],
  ["พิษฆ่ามอนแต่ผู้ก่อไม่ได้เครดิต", MR, "const killer = by ? this.players.get(by) : undefined;\n      if (killer) this.killMob(e, killer, now); else this.silentKill(e, now);", "this.silentKill(e, now);", [EFFECTS]],
  ["ตายแล้วไม่ล้างสถานะ", MR, "if (STATUS_EFFECTS_ENABLED) this.clearFx(p);   // ตาย: ล้างสถานะทั้งหมด (B2)", "", [EFFECTS]],
  ["มอนตายแล้วไม่ล้างสถานะ", MR, "    this.clearMobElem(m);   // มอนตาย: ล้างออร่า/สถานะ\n    if (STATUS_EFFECTS_ENABLED) this.clearFx(m, true);", "    this.clearMobElem(m);   // มอนตาย: ล้างออร่า/สถานะ", [EFFECTS]],
  ["ช้าไม่กระทบความเร็วตี (derive)", GM, "  if (m.slowPct) aspdMs = Math.round(aspdMs / (1 - clamp(m.slowPct, 0, 95) / 100));", "", [MODEL, EFFECTS]],
  ["เกราะแตกไม่ลด DEF ของมอน", GM, "defPct: brk ? Math.max(0, (def.defPct ?? 0) - brk) : (def.defPct ?? 0),", "defPct: def.defPct ?? 0,", [MODEL, EFFECTS]],
  ["ช้าไม่ปรับความเร็วเดินของ entity", MR, "const mv = slowedMs(e.kind === \"player\" ? PLAYER_MOVE_MS : MOBS[e.type].moveMs, mods?.slowPct);", "const mv = e.moveMs;", [EFFECTS]],
  ["มอนช้าแล้วตีไม่ห่างขึ้น", MR, "slowedMs(MOB_ASPD_MS, modsOf(m.fx, now).slowPct)", "MOB_ASPD_MS", [EFFECTS]],
  // ---- derive จุดเดียว ----
  ["derive ไม่ใช้ตัวปรับ", GM, "return mods ? applyMods(d, mods) : d;", "return d;", [MODEL, EFFECTS]],
  ["ATK +% ใช้กับ MATK ผิด", GM, "atk: up(d.atk, m.atkPct), ratk: up(d.ratk, m.atkPct),", "atk: up(d.atk, m.matkPct), ratk: up(d.ratk, m.atkPct),", [MODEL, EFFECTS]],
  // ---- สวิตช์ ----
  ["สวิตช์เริ่มต้นเปิด", EC, "export const STATUS_EFFECTS_ENABLED = false;", "export const STATUS_EFFECTS_ENABLED = true;", [MODEL, EFFECTS]],
  ["สวิตช์ปิดแต่ applyFx ทำงาน", MR, "  applyFx(e: Entity, inc: NewStatus, now = Date.now()): ApplyResult {\n    if (!STATUS_EFFECTS_ENABLED) return \"ignored\";", "  applyFx(e: Entity, inc: NewStatus, now = Date.now()): ApplyResult {", [EFFECTS]],
  ["สวิตช์ปิดแต่พาสซีฟเข้า derive", MR, "    if (!STATUS_EFFECTS_ENABLED) return undefined;\n    const m = combineMods(", "    const m = combineMods(", [EFFECTS]],
  ["สวิตช์ปิดแต่รับสกิลที่เรียน", MR, "if (STATUS_EFFECTS_ENABLED && !Object.prototype.hasOwnProperty.call(SKILLS, String(msg.id))) {", "if (!Object.prototype.hasOwnProperty.call(SKILLS, String(msg.id))) {", [EFFECTS]],
  ["สวิตช์ปิดแต่ส่ง fx ใน view()", MR, "...(STATUS_EFFECTS_ENABLED && e.fx && e.fx.length ?", "...(e.fx && e.fx.length ?", [EFFECTS]],
  ["id ชื่อ prototype ผ่านเข้าสกิลเริ่มต้น", MR, "const sk = Object.prototype.hasOwnProperty.call(SKILLS, String(msg.id)) ? SKILLS[String(msg.id)] : undefined;", "const sk = SKILLS[String(msg.id)];", [EFFECTS]],
  // ---- ข้อมูลตาราง ----
  ["ข้อมูลตาราง: หมัดตรง Lv3 ผิด", SJ, "\"values\": [280, 300, 320, 340, 360]", "\"values\": [280, 300, 321, 340, 360]", [BAL, EFFECTS]],
  ["ข้อมูลตาราง: ยิงสามนัด เหลือ 2 ครั้ง", SJ, "\"cooldownSec\": 4, \"hits\": 3,", "\"cooldownSec\": 4, \"hits\": 2,", [BAL, EFFECTS]],
  ["ข้อมูลตาราง: ปลุกลมปราณ ระยะเวลาผิด", SJ, "\"values\": [15, 18, 21, 24, 27]", "\"values\": [15, 18, 21, 24, 28]", [BAL, EFFECTS]],
  // ---- ฝั่งแสดงผล ----
  ["กล่องบัฟยอมทับ HUD", "client/src/ui/statusSlot.ts", "if (ov === 0) return { left: l, top: t, overlap: 0, spot: s.name };", "if (true) return { left: l, top: t, overlap: 0, spot: s.name };", [UI]],
  ["โมเดลแสดงผลไม่ตัดสถานะที่หมดเวลา", "client/src/ui/statusUiModel.ts", "if (left <= 0) { r.delete(k); continue; }", "", [UI]],
  ["โมเดลแสดงผลไม่เรียงดีบัฟก่อน", "client/src/ui/statusUiModel.ts", "Number(b.debuff) - Number(a.debuff) ||", "", [UI]],
];

const only = process.argv[2];
let survived = 0, ran = 0;
for (const [name, file, from0, to0, runners] of M) {
  if (only && !name.includes(only)) continue;
  ran++;
  const orig = readFileSync(file, "utf8");
  const crlf = orig.includes("\r\n"), eol = (t) => (crlf ? t.replace(/\n/g, "\r\n") : t);   // ไฟล์ CRLF: ข้อความหลายบรรทัดต้องแปลง
  const from = eol(from0), to = eol(to0);
  if (!orig.includes(from)) { console.log(`✗ ${name}: ไม่พบข้อความเดิมใน ${file} (สคริปต์ mutation ล้าสมัย)`); survived++; continue; }
  try {
    writeFileSync(file, orig.replace(from, to));
    let killed = false, by = "";
    for (const run of runners) {
      const r = spawnSync(process.execPath, ["--no-warnings", run], { encoding: "utf8" });
      if (r.status !== 0) { killed = true; by = run.replace("tools/run_", "").replace(".mjs", ""); break; }
    }
    if (!killed) survived++;
    console.log(`${killed ? "KILLED  " : "SURVIVED"} ${name}  [${file}]${killed ? " ← " + by : ""}`);
  } finally { writeFileSync(file, orig); }
}
console.log(survived ? `\nมี ${survived} จุดที่เทสต์ไม่จับ (จาก ${ran})` : `\nเทสต์จับได้ครบทั้ง ${ran} จุด`);
process.exit(survived ? 1 : 0);
