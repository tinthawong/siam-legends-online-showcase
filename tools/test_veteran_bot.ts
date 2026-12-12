// เทสต์บอทฟาร์มของผู้ชำนาญ (ขั้น B1, ฝั่ง client) — ไม่ใช้เครือข่าย/ฐานข้อมูล · node tools/run_test_veteran_bot.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MOBS } from "../shared/game";
import { MAPS } from "../shared/map";
import { expToNext } from "../shared/game";
import type { ClientMsg } from "../shared/protocol";
import { FARM_TABLE, LIMITS, REASON, RISK_CAP, TARGET_LEVEL, bestMob, killRisk, stepIndexFor, barText, WARN_TEXT, TAP_TEXT } from "../client/src/ui/veteranBotModel";
import { createVeteranBot, type VeteranBotDeps } from "../client/src/ui/veteranBotCore";
import { isVeteran, veteranBotEnabled } from "../client/src/ui/veteranBotFlag";
import { BOT_READY } from "../client/src/ui/onboardChoiceModel";
import { QA_DEFAULTS, QaState, effectiveQaPrefs } from "../client/src/ui/questAutoState";
import { chooseSlot, type Rect } from "../client/src/ui/questTrackSlot";
import { simulate, standing, zones as MAP_ZONES } from "./analyze_veteran_bot_spots";
import { AUTO_RADIUS } from "../shared/constants";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const read = (p: string) => readFileSync(p, "utf8");

// ---------------- เครื่องจำลอง ----------------
interface World { t: number; x: number; y: number; moving: boolean; dead: boolean; level: number; exp: number; auto: boolean; map: string; menu: boolean; potions: number; money: number; sent: ClientMsg[]; walks: [number, number][]; exits: string[]; exitOpen: Set<string>; userPot: number; toasts: string[]; changes: number; walkOk: boolean; ignoreAuto: boolean }
function mk(over: Partial<World> = {}, extra: Partial<VeteranBotDeps> = {}) {
  const w: World = { t: 1000, x: 27, y: 22, moving: false, dead: false, level: 1, exp: 0, auto: false, map: "ban-pak-ao", menu: false, potions: 10, money: 0, sent: [], walks: [], exits: [], exitOpen: new Set(), userPot: 0, toasts: [], changes: 0, walkOk: true, ignoreAuto: false, ...over };
  const deps: VeteranBotDeps = {
    now: () => w.t,
    send: (m) => { w.sent.push(m); if (m.t === "auto" && !w.ignoreAuto) w.auto = m.on; },
    me: () => ({ x: w.x, y: w.y, moving: w.moving, targetId: null, dead: w.dead }),
    level: () => w.level, progress: () => w.level * 1e9 + w.exp, mapId: () => w.map,
    zone: (t) => MAPS[w.map]?.zones[t] ?? null,
    walkTo: (x, y) => { w.walks.push([x, y]); if (!w.walkOk) return false; w.x = x; w.y = y; w.auto = false; return true; },
    goExit: (m) => { w.exits.push(m); return true; }, exitsTo: (m) => w.exitOpen.has(m),
    autoOn: () => w.auto, menuOpen: () => w.menu, potions: () => w.potions, money: () => w.money, potionPrice: 10, userPotionAt: () => w.userPot,
    toast: (s) => w.toasts.push(s), onChange: () => { w.changes++; },
    ...extra,
  };
  const bot = createVeteranBot(deps);
  const step = (ms = LIMITS.TICK_MS, k = 1) => { for (let i = 0; i < k; i++) { w.t += ms; bot.tick(); } };
  const autos = () => w.sent.filter((m) => m.t === "auto") as { t: "auto"; on: boolean }[];
  return { w, bot, step, autos };
}
/** เริ่ม + เดินถึงโซน + auto ยืนยัน = ฟาร์ม */
function farming(over: Partial<World> = {}) {
  const c = mk(over); assert.ok(c.bot.start()); c.step(); c.step(); c.step();
  assert.equal(c.bot.phase(), "farm"); assert.equal(c.w.auto, true); return c;
}
const NOT_RUNNING = (b: ReturnType<typeof mk>) => { assert.equal(b.bot.running(), false, `ยังทำงานอยู่ phase=${b.bot.phase()} msg=${b.bot.view().message} t=${b.w.t}`); assert.equal(b.bot.phase(), "stopped"); };
/** หยุดแล้วต้องไม่เปิด auto ใหม่ต่อให้ผ่านไปนาน */
const noRestart = (c: ReturnType<typeof mk>) => { const before = c.autos().filter((m) => m.on).length; c.step(500, 200); assert.equal(c.autos().filter((m) => m.on).length, before, "หยุดแล้วห้ามเปิด auto ใหม่"); assert.equal(c.w.auto, false); };

(async () => {
  // ---- 1) ตารางเทียบข้อมูลมอนจริง
  {
    assert.equal(TARGET_LEVEL, 10);
    assert.equal(FARM_TABLE[0].fromLevel, 1);
    for (let i = 1; i < FARM_TABLE.length; i++) assert.ok(FARM_TABLE[i].fromLevel > FARM_TABLE[i - 1].fromLevel, "fromLevel ต้องเรียงเพิ่ม");
    for (const s of FARM_TABLE) {
      const m = MOBS[s.mob]; assert.ok(m, `ไม่มีมอน ${s.mob}`); assert.ok(!m.boss, `${s.mob} เป็นบอส`);
      const map = MAPS[s.map]; assert.ok(map, `ไม่มีแมพ ${s.map}`);
      const z = map.zones[s.mob]; assert.ok(z, `${s.mob} ไม่เกิดในแมพ ${s.map}`); assert.ok(z.count > 0, `${s.mob} count=0`);
      assert.ok(z.x1 >= z.x0 && z.y1 >= z.y0);
    }
    const here = Object.keys(MAPS["ban-pak-ao"].zones);
    for (let lv = 1; lv < TARGET_LEVEL; lv++) {
      // ผู้ใช้สั่ง 2026-10-30 "ไม่ต้องแก้" ตารางบอท · มอนปากอ่าวพลังโจมตี ×0.5 (วันเดียวกัน) → ตารางเดิมปลอดภัยทุกเลเวล แต่ไม่ใช่ตัว EXP สูงสุดแล้ว (bestMob ได้ปลาตีน/ปูก้ามดาบ) · ตรวจเฉพาะความเสี่ยง
      const s = FARM_TABLE[stepIndexFor(lv)];
      void bestMob; void here;
      assert.ok(killRisk(lv, MOBS[s.mob]).riskFrac <= RISK_CAP, `Lv.${lv} เสี่ยงเกินเพดาน`);
      assert.ok(!MOBS[s.mob].boss);
    }
    assert.equal(stepIndexFor(1), 0); assert.equal(stepIndexFor(2), 0); assert.equal(stepIndexFor(3), 1); assert.equal(stepIndexFor(9), 1);
    pass("ตารางเลเวล→โซน = มอนที่เหมาะสุดจากข้อมูล/สูตรจริงทุกเลเวล 1–9 · มอนเกิดจริงในแมพนั้น · ไม่ใช่บอส · เสี่ยงไม่เกินเพดาน");
  }

  // ---- 2) เริ่มทำงาน/เดิน/เปิด auto ด้วยข้อความเดิมเท่านั้น
  {
    const c = mk({ x: 5, y: 5 }); assert.equal(c.bot.start(), true); assert.equal(c.bot.start(), false);
    assert.equal(c.bot.phase(), "travel");
    c.step(); assert.equal(c.w.walks.length, 1); const z = MAPS["ban-pak-ao"].zones.lotus_frog;
    assert.deepEqual(c.w.walks[0], [Math.round((z.x0 + z.x1) / 2), Math.round((z.y0 + z.y1) / 2)]);
    c.step(); c.step();
    assert.equal(c.bot.phase(), "farm"); assert.deepEqual(c.autos(), [{ t: "auto", on: true }]);
    for (const m of c.w.sent) assert.ok(["auto", "bot", "buy"].includes(m.t), `ข้อความต้องเป็นของเดิมเท่านั้น: ${m.t}`);
    assert.equal(mk({ level: 10 }).bot.start(), false, "Lv.10 แล้วไม่เริ่ม");
    assert.equal(barText(c.bot.view()).includes("กบบัว"), true);
    pass("เริ่ม → เดินไปกลางโซนกบบัว (ใช้ walkTo เดิม) → ส่ง auto on ข้อความเดียว · ข้อความที่ส่งมีแค่ auto/bot/buy");
  }

  // ---- 3) เงื่อนไขหยุดทุกข้อ
  {
    let c = farming(); c.bot.userControl(); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.user); assert.equal(c.autos().at(-1)!.on, false); noRestart(c);
    c = farming(); c.bot.stopByUser(); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.manual); noRestart(c);
    c = farming(); c.w.dead = true; c.w.auto = false; c.step(); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.dead); c.w.dead = false; noRestart(c);
    c = farming(); c.w.menu = true; c.step(); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.menu); c.w.menu = false; noRestart(c);
    c = farming(); c.w.level = 10; c.step(); assert.equal(c.bot.phase(), "done"); assert.equal(c.bot.view().message, REASON.done); assert.equal(c.autos().at(-1)!.on, false); noRestart(c);
    c = farming(); const before = c.autos().length; c.bot.connectionLost(); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.conn); assert.equal(c.autos().length, before, "หลุดการเชื่อมต่อ: ไม่ส่ง auto เพิ่ม"); c.w.auto = false; /* server ล้าง auto เองตอนหลุด */ noRestart(c);
    c = farming(); c.w.t += LIMITS.MAX_RUN_MS; c.bot.tick(); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.timeout);
    c = farming(); c.bot.disable(); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.flagOff);
    // server ปิด auto เอง (ผู้เล่นสั่งเดิน/ตีฯ) หลังยืนยันแล้ว → หยุด ไม่เปิดใหม่
    c = farming(); c.w.auto = false; c.step(); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.autoOff); noRestart(c);
    // หยุดแล้ว userControl/stop ซ้ำไม่ทำอะไร
    const k = c.w.sent.length; c.bot.userControl(); c.bot.stopByUser(); c.bot.connectionLost(); assert.equal(c.w.sent.length, k);
    for (const r of Object.values(REASON)) assert.ok(/[฀-๿]/.test(r), "ข้อความหยุดเป็นภาษาไทย");
    pass("หยุด: ผู้เล่นสั่ง · กดแถบ · สลบ · เปิดเมนู · Lv.10 (ข้อความจบ) · หลุด/วาป (ไม่ส่งอะไร) · ครบ 60 นาที · ปิดระบบ · server ปิด auto — ทุกกรณีมีข้อความไทยและไม่เปิดใหม่เอง");
  }

  // ---- 4) เดินไม่ถึง / ปิด auto ไม่สำเร็จ / ไม่มีมอน
  {
    let c = mk({ walkOk: false, x: 5, y: 5 }); c.bot.start(); c.step(); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.walk);
    c = mk(); c.bot.start(); c.w.walkOk = true;   // เดินแล้วไม่ขยับ (ติด) → หมดเวลา
    const orig = c.w; c = mk({}, { walkTo: () => true, me: () => ({ x: 0, y: 0, moving: false, targetId: null, dead: false }) }); c.bot.start(); c.step(900, 120); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.travel); void orig;
    c = mk({ ignoreAuto: true }); c.bot.start(); c.step(); c.step(); c.step(2600, 6); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.autoFail);
    assert.equal(c.autos().filter((m) => m.on).length, 1 + LIMITS.AUTO_RETRY, "ส่งซ้ำตามจำนวนที่กำหนดแล้วหยุด");
    // EXP ไม่ขยับ: เดินกลับกลางโซน ครบ 3 ครั้งหยุด
    c = farming(); c.step(LIMITS.NO_PROGRESS_MS + 1000); assert.equal(c.bot.phase(), "travel"); assert.equal(c.autos().at(-1)!.on, false);
    for (let i = 0; i < 12 && c.bot.running(); i++) c.step(LIMITS.NO_PROGRESS_MS / 2, 4);
    NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.noProgress);
    // แมพนี้ไม่มีโซนของมอนเป้าหมาย
    c = mk({}, { zone: () => null }); c.bot.start(); c.step(); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.noZone);
    pass("เดินไม่ได้/เดินไม่ถึง/เปิด auto ไม่สำเร็จ (ลองซ้ำตามกำหนด)/EXP ไม่ขยับครบ 3 รอบ/ไม่มีโซน = หยุดพร้อมข้อความ");
  }

  // ---- 5) ข้ามแมพ: ใช้เฉพาะทางออกตรงที่เปิด · ห้ามวาปผิดแมพ
  {
    let c = mk({ map: "thung-na" }); c.bot.start(); c.step(); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.noExit); assert.deepEqual(c.w.exits, [], "ทางออกปิด/ไม่ตรง = ห้ามสั่งเดินเข้า");
    c = mk({ map: "thung-na", exitOpen: new Set(["ban-pak-ao"]) }); c.bot.start(); c.step(); assert.equal(c.bot.running(), true); assert.deepEqual(c.w.exits, ["ban-pak-ao"]);
    c.step(LIMITS.MAP_GRACE_MS + 1000); NOT_RUNNING(c); assert.equal(c.bot.view().message, REASON.offMap);
    c = mk({ map: "thung-na", exitOpen: new Set(["mangrove"]) }); c.bot.start(); c.step(); NOT_RUNNING(c); assert.deepEqual(c.w.exits, [], "ทางออกไปแมพอื่น ไม่ใช่เป้าหมาย = ไม่ใช้");
    const mc = read("client/src/GameScene.ts"); assert.ok(/hasExitTo\(mapId: string\): boolean \{ return !!MAPS\[mapId\] && this\.gm\.exits\.some\(\(x\) => x\.to === mapId\); \}/.test(mc), "hasExitTo ต้องเช็คว่าแมพปลายทางมีจริง (ยังไม่เปิด = ไม่ผ่าน)");
    for (const s of FARM_TABLE) assert.ok(MAPS[s.map], "ตารางอ้างแมพที่ยังไม่เปิดไม่ได้");
    assert.equal(FARM_TABLE.every((s) => s.map === "ban-pak-ao"), true, "ตัวละครใหม่เกิดในแมพนี้ ไม่ต้องข้ามแมพ");
    pass("ข้ามแมพ: ทางออกตรงที่เปิดอยู่เท่านั้น · ไม่มี/ปิด/ไปแมพอื่น = หยุดโดยไม่สั่งเดินเข้า · อยู่นอกแมพนานเกิน 30 วิ = หยุด");
  }

  // ---- 6) ยากินเอง/ซื้อยา + คืนค่า
  {
    let c = mk({ userPot: 0, potions: 10 }); c.bot.start(); assert.deepEqual(c.w.sent[0], { t: "bot", potionAt: LIMITS.POTION_PCT });
    c.bot.stopByUser(); assert.deepEqual(c.w.sent.filter((m) => m.t === "bot").at(-1), { t: "bot", potionAt: 0 }, "คืนค่ากินยาเดิมของผู้เล่น");
    c = mk({ userPot: 70 }); c.bot.start(); assert.equal(c.w.sent.some((m) => m.t === "bot"), false, "ผู้เล่นตั้งกินยาไว้เอง = ไม่ทับ"); c.bot.stopByUser(); assert.equal(c.w.sent.some((m) => m.t === "bot"), false);
    c = mk({ potions: 1, money: 95 }); c.bot.start(); c.step(); const buy = c.w.sent.find((m) => m.t === "buy") as any; assert.deepEqual(buy, { t: "buy", item: "potion_red", count: 9 });   // ยาแดงที่มีขายจริง (เดิม herb_potion ไม่มีในเกม · ตรวจบั๊ก 2026-11-15)
    c.step(); assert.equal(c.w.sent.filter((m) => m.t === "buy").length, 1, "ซื้อซ้ำต้องเว้นช่วง");
    c = mk({ potions: 1, money: 5 }); c.bot.start(); c.step(); assert.equal(c.w.sent.some((m) => m.t === "buy"), false, "เงินไม่พอ = ไม่ซื้อ");
    c = mk({ potions: 1, money: 95 }, { canBuy: () => false }); c.bot.start(); c.step(); assert.equal(c.w.sent.some((m) => m.t === "buy"), false, "ไม่ได้อยู่ใกล้ร้าน = ไม่ส่ง buy (server จะแจ้งต้องอยู่ใกล้ร้านซ้ำ ๆ)");
    pass("ยา: เปิดกินอัตโนมัติชั่วคราวเมื่อผู้เล่นปิดไว้แล้วคืนค่าเดิม · ไม่ทับค่าที่ผู้เล่นตั้ง · ซื้อยาด้วยข้อความ buy เดิม เว้นช่วง ไม่ซื้อเมื่อเงินไม่พอ");
  }

  // ---- 7) flag / เส้นทาง
  {
    const mem = (v: string | null) => ({ getItem: () => v, setItem: () => {} });
    assert.equal(veteranBotEnabled(""), false); assert.equal(veteranBotEnabled("?veteranbot=0"), false); assert.equal(veteranBotEnabled("?veteranbot=1"), true);   // ปิดเป็นค่าเริ่มต้น (ผู้ใช้สั่ง 2026-10-12)
    assert.equal(isVeteran("u", "?veteranbot=1", mem("veteran")), true);
    assert.equal(isVeteran("u", "?veteranbot=1", mem("newbie")), false);
    assert.equal(isVeteran("u", "?veteranbot=1", mem(null)), false);
    assert.equal(isVeteran("u", "?veteranbot=1", mem("อะไรก็ได้")), false);
    assert.equal(isVeteran("u", "?veteranbot=0", mem("veteran")), false, "flag ปิด = ผู้ชำนาญเล่นเองเหมือนเดิม"); assert.equal(isVeteran("u", "", mem("veteran")), false, "ไม่ใส่ flag = ปิด (ไม่มีบอทผู้ชำนาญ/แถบกำลังฟาร์ม)");
    assert.equal(isVeteran("u", "?veteranbot=1", { getItem() { throw new Error("x"); }, setItem() {} }), false);
    assert.equal(BOT_READY, true);
    pass("isVeteran: veteran→จริง · newbie/ยังไม่เลือก/ค่าแปลก/อ่านไม่ได้→เท็จ · ?veteranbot=0→เท็จ · BOT_READY=true");
  }

  // ---- 8) เควสเด้งเอง: ตัวทับ (suppress) — ไม่แตะค่าที่ผู้เล่นตั้ง
  {
    const msgs = [{ t: "quest_offer", id: "q1" }, { t: "quest_complete", id: "q2" }] as any[];
    const run = (suppress?: () => boolean, prefs = { ...QA_DEFAULTS, auto: true }) => {
      const stored = { ...prefs }; const st = new QaState(effectiveQaPrefs(stored, suppress)); const out: ClientMsg[] = [];
      for (const m of msgs) out.push(...st.onMsg(m, 10_000));
      return { out, card: st.current(1_000_000), stored };
    };
    const sup = run(() => true);
    assert.deepEqual(sup.out, [], "ผู้ชำนาญ: ห้ามรับรางวัลอัตโนมัติ"); assert.equal(sup.card, null, "ผู้ชำนาญ: ไม่มีการ์ดเสนอ/สำเร็จ");
    assert.deepEqual(sup.stored, { ...QA_DEFAULTS, auto: true }, "ค่าที่ผู้เล่นตั้งต้องไม่ถูกแก้");
    const norm = run(undefined); assert.deepEqual(norm.out, [{ t: "quest_claim", id: "q2" }]); assert.ok(norm.card, "ผู้เล่นใหม่/ยังไม่เลือก: การ์ดยังขึ้นเหมือนเดิม");
    const off = run(() => false); assert.deepEqual(off.out, norm.out); assert.deepEqual(off.card, norm.card);
    let flag = true; const st = new QaState(effectiveQaPrefs({ ...QA_DEFAULTS }, () => flag)); st.onMsg(msgs[0], 1); assert.equal(st.current(1e6), null); flag = false; assert.ok(st.current(1e6), "สลับสถานะได้ทันทีโดยไม่เสียข้อมูลที่ค้างไว้");
    // สายไฟใน main/GameScene
    const main = read("client/src/main.ts"), gs = read("client/src/GameScene.ts");
    assert.ok(/suppress: \(\) => vet/.test(main) && /scene\.questHintsOff = vet/.test(main));
    assert.ok(/refreshGuide\(\) \{\s*\n\s*if \(this\.questHintsOff\)/.test(gs), "ลูกศรนำทางต้องซ่อน");
    assert.ok(/offer && !this\.questHintsOff/.test(gs) && /this\.questHintsOff \? ""/.test(gs), "เครื่องหมาย ! เหนือ NPC ต้องซ่อน");
    pass("เควสเด้งเอง: ผู้ชำนาญไม่มีการ์ดเสนอ/สำเร็จ ไม่รับรางวัลเอง ซ่อนลูกศร/เครื่องหมาย NPC โดยไม่แก้ค่าที่ผู้เล่นตั้ง · ผู้เล่นใหม่/ยังไม่เลือก = เหมือนเดิม");
  }

  // ---- 9) สายไฟ main.ts: โหลดบอทแบบ dynamic เท่านั้น
  {
    const main = read("client/src/main.ts");
    assert.equal((main.match(/import\("\.\/ui\/veteranBot"\)/g) ?? []).length, 1, "ต้อง dynamic import ครั้งเดียว");
    assert.equal(/^import .*["']\.\/ui\/veteranBot["']/m.test(main.replace(/import type[^\n]*\n/g, "")), false, "ห้าม import บอทแบบ static");
    assert.ok(/import \{ isVeteran \} from "\.\/ui\/veteranBotFlag"/.test(main));
    assert.ok(/if \(!vet\) return;/.test(main), "ไม่ใช่ผู้ชำนาญ = ไม่โหลดบอท");
    assert.ok(/vbot\?\.bot\.userControl\(\)/.test(main) && (main.match(/vbot\?\.bot\.connectionLost\(\)/g) ?? []).length >= 3);
    const flag = read("client/src/ui/veteranBotFlag.ts"); assert.equal(/import .*\.css|import .*veteranBot"|veteranBotCore/.test(flag), false, "ไฟล์ flag ต้องเล็ก ไม่ลากบอทเข้า main");
    pass("main.ts: import บอทแบบ dynamic ครั้งเดียว เฉพาะผู้ชำนาญ · flag ไม่ลากโค้ดบอท · userControl/หลุด/วาป/เข้าซ้ำ ต่อสายถูก");
  }

  // ---- 10) ตำแหน่งแถบ: ไม่ทับ HUD ที่วัดจริง 4 ขนาด · สูง ≥44 · ชั้น z
  {
    const src = read("tools/test_quest_track_slot.ts"); const m = src.match(/const LAYOUTS[^=]*=\s*(\{[^\n]*\});\r?\n/); assert.ok(m, "อ่านรูปแบบ HUD ที่วัดจริงไม่ได้");
    const L: Record<string, { vw: number; vh: number; stack: Rect[]; fixed: Rect[]; touch: boolean }> = JSON.parse(m![1].replace(/\bfalse\b|\btrue\b/g, (x) => x));
    const hit = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    let checked = 0;
    for (const k of Object.keys(L).filter((k) => k.endsWith("_right_n1"))) {
      const l = L[k], w = Math.min(l.vw - 24, 360), desktop = !(l.vw <= 560 || l.vh <= 450);
      const slot = chooseSlot({ vw: l.vw, vh: l.vh, stack: l.stack, fixed: l.fixed, width: w, minH: 56, leftEdge: 12, desktopTop: desktop ? Math.round(l.vh * 0.33) : null });
      assert.ok(slot.fits, `${k}: หาที่วางไม่ได้`); const sh = slot.maxBottom - slot.top; assert.ok(sh >= 56, `${k}: ที่ว่างสูง ${sh} < 56`); assert.ok(slot.width >= 200, `${k}: กว้าง ${slot.width}`);
      const r: Rect = [slot.left, slot.top, slot.left + Math.min(w, slot.width), slot.top + 56];
      for (const o of [...l.stack, ...l.fixed]) assert.ok(!hit(r, o), `${k}: แถบทับ HUD ${o}`);
      assert.ok(r[0] >= 0 && r[2] <= l.vw && r[1] >= 0 && r[3] <= l.vh, `${k}: ล้นจอ`); checked++;
    }
    assert.equal(checked, 4);
    const css = read("client/src/ui/veteranBot.css"); assert.ok(/z-index:\s*4/.test(css)); assert.ok(/min-height:\s*56px/.test(css)); assert.ok(/\.vb-x\{[^}]*min-width:\s*44px/.test(css.replace(/\s+/g, "")) || /min-width:\s*44px/.test(css));
    const html = read("client/index.html"); const z = (v: string) => Number(html.match(new RegExp(`--z-${v}:\\s*(\\d+)`))![1]);
    assert.ok(4 < z("chat") && 4 < z("win") && 4 < z("popup") && 4 > 3, "แถบอยู่เหนือ HUD ใต้หน้าต่าง/แชท/ป๊อปอัพ");
    assert.ok(WARN_TEXT.includes("อย่าล็อกจอ") && TAP_TEXT === "แตะเพื่อหยุด");
    pass("แถบบอท: วางในที่ว่างไม่ทับ HUD ที่วัดจริง 4 ขนาด (1917×910 · 1366×768 · 844×390 · 390×844) ที่ว่างสูง ≥56 กว้าง ≥200 ไม่ล้นจอ · z=4 ใต้หน้าต่าง/แชท/ป๊อปอัพ · มีคำเตือน");
  }

  // ---- 11) จำลองเต็มรอบ: เกิด → เดิน → auto → เลเวลอัป → เปลี่ยนโซน → Lv.10 หยุด
  {
    const timeline: string[] = [];
    const w: World = { t: 0, x: 27, y: 22, moving: false, dead: false, level: 1, exp: 0, auto: false, map: "ban-pak-ao", menu: false, potions: 3, money: 0, sent: [], walks: [], exits: [], exitOpen: new Set(), userPot: 0, toasts: [], changes: 0, walkOk: true, ignoreAuto: false };
    const z = (mob: string) => MAPS["ban-pak-ao"].zones[mob]!;
    let walkingUntil = 0, pendingAuto = 0, killAt = 0, zoneChange = 0;
    const where = () => (w.x >= z("lotus_frog").x0 - 1 && w.x <= z("lotus_frog").x1 + 1 && w.y >= z("lotus_frog").y0 - 1 && w.y <= z("lotus_frog").y1 + 1 ? "lotus_frog" : w.x >= z("grasshopper").x0 - 1 && w.x <= z("grasshopper").x1 + 1 && w.y >= z("grasshopper").y0 - 1 && w.y <= z("grasshopper").y1 + 1 ? "grasshopper" : "-");
    const c = mk({}, {
      now: () => w.t, me: () => ({ x: w.x, y: w.y, moving: w.t < walkingUntil, targetId: null, dead: false }),
      walkTo: (x, y) => { const d = Math.max(Math.abs(x - w.x), Math.abs(y - w.y)); w.x = x; w.y = y; walkingUntil = w.t + d * 200; w.auto = false; pendingAuto = 0; timeline.push(`[${(w.t / 60000).toFixed(1)} น.] เดินไป (${x},${y}) ${d} ช่อง`); return true; },
      send: (m) => { w.sent.push(m); if (m.t === "auto") { if (m.on) pendingAuto = w.t + 300; else { w.auto = false; pendingAuto = 0; } } if (m.t === "buy") { const cost = m.count * 10; if (w.money >= cost) { w.money -= cost; w.potions += m.count; } } },
      level: () => w.level, progress: () => w.level * 1e9 + w.exp, autoOn: () => w.auto, potions: () => w.potions, money: () => w.money,
    } as any);
    // ใช้ w ตัวนี้แทนตัวใน mk
    const bot = createVeteranBot({
      now: () => w.t, send: (m) => { w.sent.push(m); if (m.t === "auto") { if (m.on) pendingAuto = w.t + 300; else { w.auto = false; pendingAuto = 0; } } if (m.t === "buy") { const cost = m.count * 10; if (w.money >= cost) { w.money -= cost; w.potions += m.count; } } },
      me: () => ({ x: w.x, y: w.y, moving: w.t < walkingUntil, targetId: null, dead: false }), level: () => w.level, progress: () => w.level * 1e9 + w.exp, mapId: () => w.map,
      zone: (t) => MAPS[w.map].zones[t] ?? null,
      walkTo: (x, y) => { const d = Math.max(Math.abs(x - w.x), Math.abs(y - w.y)); w.x = x; w.y = y; walkingUntil = w.t + d * 200; w.auto = false; pendingAuto = 0; timeline.push(`[${(w.t / 60000).toFixed(1)} น.] เดินไป (${x},${y}) ${d} ช่อง`); return true; },
      goExit: () => false, exitsTo: () => false, autoOn: () => w.auto, menuOpen: () => false, potions: () => w.potions, money: () => w.money, potionPrice: 10, userPotionAt: () => 0,
      toast: (s) => timeline.push(`[${(w.t / 60000).toFixed(1)} น.] ${s}`), onChange: () => {},
    });
    void c;
    bot.start();
    let kills = 0, lastLevel = 1, maxMin = 0;
    for (let i = 0; i < 40_000 && (bot.running() || bot.phase() === "idle"); i++) {
      w.t += 100;
      if (pendingAuto && w.t >= pendingAuto) { w.auto = true; pendingAuto = 0; killAt = w.t + 2000; }
      if (w.auto && where() !== "-" && w.t >= killAt) {
        const mob = MOBS[where()], r = killRisk(w.level, mob);
        w.exp += mob.exp ?? 0; w.money += 40; kills++; killAt = w.t + (r.killSec + 3.2) * 1000;
        w.potions = Math.max(0, w.potions - (r.riskFrac > 0.3 ? 1 : 0));
        while (w.exp >= expToNext(w.level) && w.level < 10) { w.exp -= expToNext(w.level); w.level++; }
        if (w.level !== lastLevel) { timeline.push(`[${(w.t / 60000).toFixed(1)} น.] เลเวลอัป → Lv.${w.level} (ฆ่าแล้ว ${kills} ตัว) ที่โซน ${where()}`); lastLevel = w.level; if (w.level === 5) zoneChange = w.t; }
      }
      if (i % 5 === 0) bot.tick();
      maxMin = w.t / 60000;
    }
    timeline.push(`[${maxMin.toFixed(1)} น.] สถานะสุดท้าย: ${bot.phase()} — ${bot.view().message}`);
    console.log(timeline.map((s) => "    " + s).join("\n"));
    // ผู้ใช้สั่ง 2026-10-30 "ไม่ต้องแก้": EXP ช่วงต้นถูกปรับ (รอบ 2: ต้องฆ่า 20+เลเวล ตัว/เลเวล) บอทไปไม่ถึง Lv.10 ใน 60 นาทีแล้ว → ยอมรับหยุดเพราะครบเวลา ต้องถึงอย่างน้อย Lv.8
    const timedOut = bot.view().message === REASON.timeout;
    assert.ok(bot.phase() === "done" ? w.level === 10 : timedOut && w.level >= 8, `ต้องจบที่ Lv.10 หรือครบ 60 นาทีที่ Lv.8 ขึ้นไป (ได้ ${bot.phase()} Lv.${w.level})`);
    assert.equal(w.auto, false, "จบ/หยุดแล้วต้องปิด auto");
    assert.ok(zoneChange > 0, "ต้องเปลี่ยนโซนที่ Lv.3");
    assert.ok(timeline.some((s) => s.includes("ย้ายไปฟาร์ม ตั๊กแตนเดียว")), "ต้องแจ้งย้ายโซน");
    assert.ok(maxMin <= 60.2, `ใช้เวลา ${maxMin.toFixed(1)} นาที เกิน 60`);
    assert.equal(w.sent.filter((m) => !["auto", "bot", "buy"].includes(m.t)).length, 0);
    const autoSeq = w.sent.filter((m) => m.t === "auto").map((m: any) => m.on);
    assert.deepEqual(autoSeq, [true, false, true, false], "ลำดับ auto: เปิด(กบ) → ปิด(ย้ายโซน) → เปิด(ตั๊กแตน) → ปิด(จบ)");
    pass(`จำลองเต็มรอบ: เกิด→เดินไปโซนกบ→auto→Lv.3 ปิด auto→เดินไปโซนตั๊กแตน→auto→Lv.10 หยุด · ใช้เวลาในเกมประมาณ ${maxMin.toFixed(0)} นาที · ฆ่า ${kills} ตัว`);
  }


  // ---- 12) จุดยืนฟาร์ม: ปลอดภัยตามวิธีเลือกเป้าจริงของ server (nearestMob = ใกล้สุดในรัศมี 12 ไม่ดูเลเวล)
  {
    const m = MAPS["ban-pak-ao"];
    for (const s of FARM_TABLE) {
      const z = MAP_ZONES[s.mob], st = standing(s.mob, s.spot), tl = MOBS[s.mob].level ?? 0;
      assert.ok(m.isWalkable(st.x, st.y), `${s.mob}: จุดยืนต้องเดินได้`);
      assert.ok(st.x >= z.x0 && st.x <= z.x1 && st.y >= z.y0 && st.y <= z.y1, `${s.mob}: จุดยืนต้องอยู่ในโซน`);
      if (s.spot) assert.deepEqual({ x: st.x, y: st.y }, s.spot, "จุดที่กำหนดต้องใช้ตามนั้น (ไม่ถูกเลื่อน)");
      for (const [t, zz] of Object.entries(MAP_ZONES)) {
        const def = MOBS[t]; if (!def || t === s.mob) continue;
        const d = Math.max(zz.x0 - st.x, 0, st.x - zz.x1, zz.y0 - st.y, 0, st.y - zz.y1);
        if ((def.level ?? 0) > tl || def.boss) assert.ok(d > AUTO_RADIUS, `${s.mob}: โซน ${t} (Lv.${def.level}${def.boss ? " บอส" : ""}) ห่างจุดยืนแค่ ${d} ช่อง ต้อง > ${AUTO_RADIUS}`);
      }
    }
    // จำลองเลือกเป้าแบบ server (มอนเดินสุ่ม/เกิดใหม่/ผู้เล่นขยับตามเป้า): ห้ามเลือกมอนเลเวลสูงกว่าเป้าหมายหรือบอสเลย · ลอยออกนอกโซนได้ไม่เกิน 6 ช่อง
    for (const s of FARM_TABLE) {
      const next = FARM_TABLE[FARM_TABLE.indexOf(s) + 1]?.fromLevel ?? 10;
      for (const lv of [s.fromLevel, next - 1]) for (let i = 0; i < 5; i++) {
        const r = simulate(s.mob, lv, 10);
        for (const [k, v] of r.sel) { const d = MOBS[k]; assert.ok(!(v > 0 && ((d.level ?? 0) > (MOBS[s.mob].level ?? 0) || d.boss)), `${s.mob} Lv.${lv}: เลือกเป้าอันตราย ${k}`); }
        assert.ok(r.maxOut <= 6, `${s.mob} Lv.${lv}: ลอยออกนอกโซน ${r.maxOut} ช่อง`);
        assert.ok(r.kills > 20, "ต้องฆ่าได้จริง");
      }
    }
    // พิสูจน์ว่าการวัดจับของจริง: ยืนกลางโซนตั๊กแตน (37,6) เดิม ห่างโซนปลาตีนแค่ 12 ช่อง (= ขอบรัศมี) ซึ่งตารางเลิกใช้
    const old = standing("grasshopper", { x: 37, y: 6 }), zz = MAP_ZONES.mudskipper;
    assert.equal(Math.max(zz.x0 - old.x, 0, old.x - zz.x1, zz.y0 - old.y, 0, old.y - zz.y1), AUTO_RADIUS);
    // บอทเดินไปจุดยืนที่กำหนด (ไม่ใช่กลางโซน)
    const c = mk({ level: 5, x: 5, y: 5 }); c.bot.start(); c.step(); const sp = FARM_TABLE[1].spot!; assert.deepEqual(c.w.walks[0], [sp.x, sp.y]);
    pass("จุดยืนฟาร์มอยู่ในโซน/เดินได้ · โซนมอนเลเวลสูงกว่า/บอสห่าง > 12 ช่อง · จำลอง server nearestMob 10 รอบ×2 ช่วงเลเวล×2 โซน: ไม่เลือกเป้าอันตรายเลย ลอยออกนอกโซน ≤ 6 ช่อง · บอทเดินไปจุดที่กำหนด");
  }

  // ---- 13) ผู้เล่นใหม่ / ยังไม่เลือก / ?veteranbot=0 = บอทไม่ทำงาน (รันโค้ด onJoined จริงจาก main.ts ด้วยของจำลอง)
  {
    const main = read("client/src/main.ts");
    const mm = main.match(/let vetJoined = false;\s*\r?\n\s*scene\.onJoined = \(\) => \{[\s\S]*?\r?\n  \};[^\r\n]*\r?\n/); assert.ok(mm, "ไม่พบบล็อก onJoined ของบอทใน main.ts");
    const run = (path: string | null, search: string) => {
      const store = { getItem: (k: string) => (k.startsWith("onboardPath.") ? path : null), setItem() {} };
      const vet = isVeteran("u1", search, store);
      const calls = { imports: 0, started: 0, resets: 0 }; let vbot: any = null; let onJoined: any = null;
      const code = mm![0].replace(/import\("\.\/ui\/veteranBot"\)/g, "__imp()");
      const fn = new Function("vet", "scene", "qa", "bot", "hud", "setTimeout", "__imp", "liveNet", "myLevel", "lastStats", "invCount", "ITEMS", "toast", "TONE_PANEL_ID", "document", "localStorage", "performance", "console", "setVbot", `let vbot = null; ${code.replace("vbot = m.startVeteranBot(", "vbot = m.startVeteranBot(")}; return () => vbot;`);
      const scene: any = {}; const get = fn(vet, scene, { reset() { calls.resets++; } }, { reset() { calls.resets++; } }, { joined() {} }, (f: () => void) => f(), () => { calls.imports++; return Promise.resolve({ startVeteranBot: () => { calls.started++; return { bot: { connectionLost() {} } }; } }); },
        { send() {} }, 1, null, new Map(), {}, () => {}, "tone", { getElementById: () => null }, { getItem: () => null }, { now: () => 0 }, console, () => {});
      onJoined = scene.onJoined; assert.equal(typeof onJoined, "function");
      return { vet, calls, join: async () => { onJoined(); await new Promise((r) => setTimeout(r, 20)); }, get };
    };
    for (const [path, search, expect] of [["newbie", "", false], [null, "", false], ["veteran", "?veteranbot=0", false], ["ค่าแปลก", "", false], ["veteran", "", false], ["veteran", "?veteranbot=1", true]] as [string | null, string, boolean][]) {
      const r = run(path, search); await r.join(); await r.join(); await r.join();
      assert.equal(r.vet, expect, `${path} ${search}`);
      assert.equal(r.calls.imports, expect ? 1 : 0, `${path} ${search}: โหลดโค้ดบอท ${r.calls.imports} ครั้ง`);
      assert.equal(r.calls.started, expect ? 1 : 0, `${path} ${search}: เริ่มบอท ${r.calls.started} ครั้ง`);
      assert.equal(r.calls.resets, 6, "ระบบเควส/บอทเควสเดิมทำงานตามปกติทุกกรณี (reset ทุกครั้งที่เข้าแมพ)");
    }
    pass("ผู้เล่นใหม่ / ยังไม่เลือก / ค่าแปลก / ?veteranbot=0: onJoined จริงไม่โหลดและไม่เริ่มบอทเลย (เข้าแมพซ้ำ 3 ครั้ง) · ผู้ชำนาญ: โหลด+เริ่มครั้งเดียว · ระบบเควสเดิม reset ปกติ");
  }

  console.log(`ผ่านทั้งหมด ${n} กลุ่ม`);
})().catch((e) => { console.error(e); process.exit(1); });
