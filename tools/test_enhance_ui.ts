// เทสต์ตรรกะหน้าตีบวกฝั่ง client (client/src/ui/enhanceModel.ts): ใบเสนอราคา/อัตรา/ค่าก่อน→หลัง/เหตุผลที่กดไม่ได้ ต้องตรงกับ server จริง
// เทียบกับ MapRoom จริง (handler enhance) บน SQLite ในหน่วยความจำ ทุกระดับ × ทุกยันต์ × ทุกสถานะของที่มี · และเครื่องสถานะกันส่งซ้ำ
// รัน: node tools/run_test_enhance_ui.mjs   (ส่วนที่ต้องมี DOM จริงอยู่ที่หน้า dev /enhance-test.html)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { NO_GEAR, gearOf, levelsOfInst } from "../shared/equipment";
import { ENH, ENHANCE_MAX, enhancedStat, failDrops } from "../shared/enhanceConfig";
import { ELEMENTS } from "../shared/elementConfig";
import { ELEMENT_NAME, itemLabel } from "../shared/elementScroll";
import { ITEMS } from "../shared/items";
import type { D1Like, ItemInst } from "../server/src/gearStore";
import type { InvItem } from "../shared/protocol";
import {
  ELEMENT_BLOCK_HINT, ENH_TIMEOUT_MS, ERROR_TEXT, canEnhanceItem, canStart, confirmText, elementQuote, elementResultView, enhanceItems, flowDismiss, flowError, flowResult, flowStart, flowStartElement, flowTick, isWeaponItem, newFlow, quote, resultView, scrollItemOf,
  type Flow,
} from "../client/src/ui/enhanceModel";
import { canMoveFrom, moveQuote, moveTargets, type EnhItem } from "../client/src/ui/enhanceModel";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
const origErr = console.error;
console.error = (...a: unknown[]) => { if (String(a[0]).includes("enhance save failed")) return; origErr(...a); };

// ---------- ข้อมูลที่หน้าจอใช้ ----------
group("รายการชิ้น: ที่สวมอยู่ก่อน แล้วในกระเป๋า · ตีบวกไม่ได้ถูกจัดท้าย");
{
  const inv: InvItem[] = [
    { item: "sai_sin", count: 1, inst: [{ id: "s1", enhance: 0 }] },
    { item: "sickle", count: 2, inst: [{ id: "k2", enhance: 1 }, { id: "k1", enhance: 5 }] },
    { item: "herb_potion", count: 3 },
    { item: "straw_hat", count: 1, inst: [{ id: "h1", enhance: 0 }] },
  ];
  const list = enhanceItems(inv, { equip: { weapon: "sickle" }, equipInst: { weapon: { id: "w1", enhance: 3 } } });
  ok(list[0].id === "w1" && list[0].slot === "weapon" && list[0].enhance === 3, "ชิ้นที่สวมอยู่มาก่อน", J(list[0]));
  ok(list.length === 5 && !list.some((i) => i.item === "herb_potion"), "รวม 5 ชิ้น ไม่มีของซ้อนกอง (ยา)", list.length);
  ok(list.slice(1).every((i) => canEnhanceItem(i.item)) && list.some((i) => i.item === "sai_sin"), "เครื่องประดับตีบวกได้แล้ว (ผู้ใช้สั่ง 2026-10-18) อยู่ในรายการเหมือนชิ้นอื่น", J(list.map((i) => i.id)));
  const sick = list.filter((i) => i.item === "sickle" && !i.slot);
  ok(sick[0].enhance >= sick[1].enhance, "ชนิดเดียวกัน: ระดับสูงก่อน");
  ok(canEnhanceItem("sai_sin") && canEnhanceItem("sickle") && canEnhanceItem("iron_helmet") && !canEnhanceItem("ไม่มี"), "canEnhanceItem ตามช่อง");
  ok(enhanceItems([], null).length === 0, "ไม่มีข้อมูล = ว่าง");
}

// ---------- ค่าก่อน→หลัง ----------
group("ค่าก่อน→หลัง และ \"ไม่เปลี่ยนแปลง\"");
{
  const have = { money: 1e9, count: () => 99 };
  const q = (item: string, k: number) => quote({ id: "x", item, enhance: k, slot: null, q: 3 }, have, { luck: false, protect: false });   // สีส้ม: เพดานตามสีไม่บังระดับสูง
  const s3 = q("sickle", 3);
  ok(s3.stats.length === 1 && s3.stats[0].label === "ATK" && s3.stats[0].before === enhancedStat(3, "weapon", 3) && s3.stats[0].after === enhancedStat(3, "weapon", 4), "เคียว +3→+4: ATK ก่อน/หลังจาก enhancedStat ตัวเดียวกับ gearOf", J(s3.stats));
  const changes = Array.from({ length: 10 }, (_, k) => q("sickle", k).noChange);
  ok(changes.every((c) => !c), "เคียว: ทุกขั้นค่าเพิ่มจริง (อย่างน้อย +1 ต่อระดับ · ผู้ใช้แจ้ง: ตีบวกแล้วสเตตัสไม่ขึ้น)", J(changes));
  for (let k = 0; k < 10; k++) {
    const x = q("sickle", k);
    ok(x.noChange === x.stats.every((s) => s.before === s.after) && x.stats.every((s) => s.changed === (s.after !== s.before)), `เคียว k=${k}: noChange/changed สอดคล้องตัวเลขก่อน-หลัง`);
    ok(x.stats[0].before === gearOf({ weapon: "sickle" }, { weapon: k }).atk && x.stats[0].after === gearOf({ weapon: "sickle" }, { weapon: k + 1 }).atk, `เคียว k=${k}: ก่อน→หลัง ตรง gearOf (ค่าจริงในการต่อสู้)`);
  }
  const h = q("iron_helmet", 0);
  ok(h.stats.map((s) => s.label).join() === "DEF,MDEF,MAX HP %" && h.stats.every((s) => s.changed) && h.stats[0].after === h.stats[0].before + 1 && h.stats[2].after === 0.5, "หมวกเหล็ก +0→+1: DEF/MDEF ดิบเพิ่ม + MAX HP +0.5%", J(h.stats));
  for (let k = 0; k < 10; k++) {
    const x = q("iron_helmet", k), g0 = gearOf({ head_top: "iron_helmet" }, { head_top: k }), g1 = gearOf({ head_top: "iron_helmet" }, { head_top: k + 1 });
    ok(x.stats[2].before === (g0.hpPct ?? 0) && x.stats[2].after === (g1.hpPct ?? 0) && x.stats[0].after > x.stats[0].before && x.stats[1].after > x.stats[1].before, `หมวกเหล็ก k=${k}: MAX HP % ตรง gearOf · DEF/MDEF ดิบเพิ่มทุกระดับ`);
  }
  const m = q("sickle", 25);
  ok(m.maxed && m.stats.length === 0 && m.blocked === "MAX_LEVEL", "+25 (ของเดิม): ไม่มีค่าก่อน/หลัง · MAX_LEVEL", { maxed: m.maxed, n: m.stats.length, b: m.blocked, to: m.to });
  const m20 = q("sickle", 20);
  ok(m20.maxed && m20.blocked === "MAX_LEVEL", "+20 = ตันแล้ว (2026-10-31)");
  const acc = q("sai_sin", 0);
  ok(acc.canEnhance && acc.blocked === null && J(acc.mats.map((m) => m.item)) === J(["mat_enh_a", "mat_enh_b"]) && acc.stats.every((s) => s.after >= s.before), "เครื่องประดับ: ตีบวกได้ ใช้เหล็กกล้า + แก่นเสริมแกร่ง (ผู้ใช้สั่ง 2026-10-20)", J(acc));
  ok(q("iron_helmet", 3).cost === 2500 && q("sickle", 7).cost === 5000 && q("iron_helmet", 3).tier === "T1", "ราคาคงที่ตามช่วง (+4 = 2,500 · +8 = 5,000) · tier ตามไอเทม");
  ok(levelsOfInst({ weapon: { enhance: 4 }, head_top: { enhance: 0 } }).weapon === 4 && levelsOfInst({ weapon: { enhance: 4 }, head_top: { enhance: 0 } }).head_top === undefined && J(levelsOfInst(undefined)) === "{}", "levelsOfInst: เก็บเฉพาะ > 0");
}

// ---------- เทียบกับ server จริง ----------
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const D1_MAX_VARS = 100;   // ขีดจำกัดตัวแปรที่ผูกต่อคำสั่งของ D1
  type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> };
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => { if (v.length > D1_MAX_VARS) throw new Error(`D1_ERROR: too many SQL variables (${v.length} > ${D1_MAX_VARS}): SQLITE_ERROR`); return mk(sql, v.map((x) => (x === undefined ? null : x))); },   // เหมือน D1: ผูกได้ไม่เกิน 100 ตัวต่อคำสั่ง
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1 = { prepare: (sql: string) => mk(sql), batch: async (stmts: S[]) => { db.exec("BEGIN"); try { for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[])); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; } } };
  return { db, d1: d1 as unknown as D1Like };
}
async function serverHarness(item: string) {
  const { db, d1 } = makeDb();
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, gear_v) VALUES ('u1','ผู้ทดสอบ',20,0,'ban-pak-ao',5,5,'male','black','brown',5,5,5,5,5,5,0,1,1,1)").run();
  const items: ItemInst[] = [{ id: "i1", item, enhance: 0, slot: null }];
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1 } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: Record<string, any>[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
  const st = newStats(), der = derive(20, st, NO_GEAR);
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "x", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false, ws, der, st: { ...st }, points: 0,
    gear: NO_GEAR, money: 0, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items, gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao",
  };
  room.players.set(p.id, p);
  await room.save([p]);
  let n = 0;
  const run = async (k: number, money: number, inv: Record<string, number>, luck: boolean, protect: boolean, roll: number) => {
    items[0].enhance = k; p.money = money; p.inv = new Map(Object.entries(inv)); p.enhAt = 0; p.enhDone = new Map(); p.enhBusy = null;
    room.rollPct = () => roll;
    log.length = 0;
    await room.webSocketMessage(ws, J({ t: "enhance", reqId: `q${++n}`, inst: "i1", luck, protect }));
    return { res: log.find((m) => m.t === "enhance_result"), err: log.find((m) => m.t === "enhance_error"), p };
  };
  /** ใส่ธาตุ: ตั้งธาตุเดิมของอาวุธ + จำนวนม้วน แล้วส่ง apply_element จริงเข้า MapRoom */
  const apply = async (current: string | null, scroll: string, have: number, confirm: boolean) => {
    (items[0] as { element?: string | null }).element = current; p.inv = new Map([[scroll, have]]); p.enhAt = 0; p.enhDone = new Map(); p.enhBusy = null;
    log.length = 0;
    await room.webSocketMessage(ws, J({ t: "apply_element", reqId: `a${++n}`, inst: "i1", scroll, confirmReplace: confirm }));
    return { res: log.find((m) => m.t === "apply_element_result"), err: log.find((m) => m.t === "apply_element_error"), have: p.inv.get(scroll) };
  };
  return { run, apply, item: () => items[0] };
}

group("ใบเสนอราคา = ผลของ server จริง (ทุกระดับ × ยันต์ × สถานะของที่มี)");
{
  let cases = 0, mism = 0, shown = 0;
  for (const item of ["sickle", "iron_helmet", "sai_sin"]) {
    const sv = await serverHarness(item);
    for (let k = 0; k <= ENHANCE_MAX; k++) {
      const need = k < ENHANCE_MAX ? ENH.matCount[k] : 1;
      const A = ENH.matItem.A, B = ENH.matItem.B;
      const cost0 = quote({ id: "i1", item, enhance: k, slot: null }, { money: 1e12, count: () => 999 }, { luck: false, protect: false }).cost;
      const states: [string, number, Record<string, number>][] = [
        ["พอทุกอย่าง", cost0, { [A]: need, [B]: need, [ENH.luckCharm]: 1, [ENH.protectCharm]: 1 }],
        ["เบี้ยขาด 1", Math.max(0, cost0 - 1), { [A]: need, [B]: need, [ENH.luckCharm]: 1, [ENH.protectCharm]: 1 }],
        ["เหล็กกล้าขาด 1", cost0, { [A]: Math.max(0, need - 1), [B]: need, [ENH.luckCharm]: 1, [ENH.protectCharm]: 1 }],
        ["แก่นขาด 1", cost0, { [A]: need, [B]: Math.max(0, need - 1), [ENH.luckCharm]: 1, [ENH.protectCharm]: 1 }],
        ["ไม่มียันต์โชค", cost0, { [A]: need, [B]: need, [ENH.protectCharm]: 1 }],
        ["ไม่มียันต์กัน", cost0, { [A]: need, [B]: need, [ENH.luckCharm]: 1 }],
      ];
      for (const [label, money, inv] of states) for (const luck of [false, true]) for (const protect of [false, true]) {
        const have = { money, count: (i: string) => inv[i] ?? 0 };
        const qt = quote({ id: "i1", item, enhance: k, slot: null }, have, { luck, protect });
        cases++;
        const tag = `${item} k=${k} ${label} luck=${luck} protect=${protect}`;
        if (qt.blocked) {
          const r = await sv.run(k, money, inv, luck, protect, 0);
          const good = !r.res && r.err?.code === qt.blocked;
          if (!good) { mism++; ok(false, `ปุ่มปิดด้วยเหตุผลเดียวกับ server: ${tag}`, J({ model: qt.blocked, server: r.err?.code ?? r.res?.outcome })); }
          continue;
        }
        // กดได้: สำเร็จที่เลขสุ่มต่ำกว่าอัตรานิดเดียว / ล้มที่เลขสุ่ม = อัตราพอดี · ราคาที่หักตรงใบเสนอ
        const win = await sv.run(k, money, inv, luck, protect, qt.rate - 0.001);
        let good = win.res?.outcome === "success" && win.res.to === k + 1 && win.res.spent.money === qt.cost && J(win.res.spent.mats) === J(qt.mats.map(({ item, count }) => ({ item, count })))
          && win.res.spent.luck === (qt.luck.on ? 1 : 0) && win.res.spent.protect === 0 && win.p.money === money - qt.cost;
        if (qt.rate < 100) {
          const lose = await sv.run(k, money, inv, luck, protect, qt.rate);
          const expect = !failDrops(k) ? "fail_keep" : qt.protect.on ? "fail_protected" : "fail_drop";
          good = good && lose.res?.outcome === expect && lose.res.spent.money === qt.cost && lose.res.spent.luck === (qt.luck.on ? 1 : 0) && lose.res.spent.protect === (expect === "fail_protected" ? 1 : 0)
            && lose.res.to === (expect === "fail_drop" ? k - 1 : k) && (qt.drop > 0) === (expect === "fail_drop") && qt.rate + qt.keep + qt.drop === 100;
        } else good = good && qt.keep === 0 && qt.drop === 0;
        if (!good) { mism++; ok(false, `ราคา/อัตราตรง server: ${tag}`, J({ qt: { rate: qt.rate, keep: qt.keep, drop: qt.drop, cost: qt.cost }, win: win.res ?? win.err })); }
        shown++;
      }
    }
  }
  ok(mism === 0, `ใบเสนอราคาตรง server ทุกกรณี (${cases} กรณี · กดได้ ${shown})`, mism);
  ok(cases >= 400, "ครอบคลุมอย่างน้อย 400 กรณี", cases);
}

// ---------- เครื่องสถานะ กันส่งซ้ำ ----------
group("เครื่องสถานะ idle → pending → showing/error + timeout");
{
  const okMsg = (reqId: string, from = 0, to = 1) => ({ t: "enhance_result" as const, reqId, inst: "i1", from, to, outcome: "success" as const, spent: { money: 100, mats: { item: "mat_enh_a", count: 1 }, luck: 0, protect: 0 } });
  let f: Flow = newFlow();
  ok(f.phase === "idle" && canStart(f), "เริ่มที่ idle กดได้");
  const a = flowStart(f, 1000, "r1", "i1", true, false)!;
  ok(a.send.t === "enhance" && a.send.reqId === "r1" && a.send.luck === true && a.send.protect === undefined && a.flow.phase === "pending", "กดแล้ว pending ส่ง {luck:true}", J(a.send));
  f = a.flow;
  ok(!canStart(f) && flowStart(f, 1100, "r2", "i1", false, false) === null, "pending: ส่งซ้ำไม่ได้ (reqId ใหม่ก็ไม่ได้)");
  ok(flowResult(f, okMsg("ไม่ตรง")) === null, "ผล reqId ไม่ตรง: ทิ้ง");
  ok(flowError(f, { t: "enhance_error", reqId: "x", code: "BUSY" }) === null, "error reqId ไม่ตรง: ทิ้ง");
  const res = flowResult(f, okMsg("r1"))!;
  ok(res.phase === "showing" && res.result?.to === 1 && !canStart(res) && flowStart(res, 2000, "r3", "i1", false, false) === null, "ได้ผล → showing: ยังกดซ้ำไม่ได้จนกว่าจะกดตกลง");
  ok(flowResult(res, okMsg("r1")) === null, "ผลซ้ำตอน showing: ทิ้ง (ไม่แสดงซ้อน)");
  const idle = flowDismiss(res);
  ok(idle.phase === "idle" && canStart(idle), "กดตกลง → idle");
  ok(flowDismiss(idle) === idle, "dismiss ตอน idle ไม่ทำอะไร");
  const e = flowError(flowStart(newFlow(), 0, "e1", "i1", false, false)!.flow, { t: "enhance_error", reqId: "e1", code: "SAVE_FAILED" })!;
  ok(e.phase === "error" && e.error === "SAVE_FAILED" && canStart(e), "SAVE_FAILED → error แล้วกดใหม่ได้");
  const e2 = flowStart(e, 10, "e2", "i1", false, false);
  ok(!!e2 && e2.flow.phase === "pending" && e2.flow.error === null && e2.send.reqId === "e2", "กดใหม่หลัง error = reqId ใหม่ ล้างข้อความผิดพลาด");
  // timeout
  let g = flowStart(newFlow(), 0, "t1", "i1", false, true)!.flow;
  ok(flowTick(g, ENH_TIMEOUT_MS - 1).action === "none", "ยังไม่ครบ 8 วินาที: ไม่ทำอะไร");
  const t1 = flowTick(g, ENH_TIMEOUT_MS);
  ok(t1.action === "resend" && t1.flow.req?.reqId === "t1" && t1.flow.resent && t1.flow.req?.protect === true, "ครบ 8 วินาที: ส่ง reqId เดิมซ้ำ (พร้อมค่าเดิมทุกตัว)");
  g = t1.flow;
  ok(flowTick(g, ENH_TIMEOUT_MS + 5).action === "none", "หลังส่งซ้ำ: นับ 8 วินาทีใหม่");
  const t2 = flowTick(g, ENH_TIMEOUT_MS * 2);
  ok(t2.action === "giveup" && t2.flow.phase === "error" && t2.flow.error === "NO_REPLY" && canStart(t2.flow), "ครบอีกรอบ: ยอมแพ้ (ส่งซ้ำได้ครั้งเดียว) กลับกดใหม่ได้");
  ok(flowResult(g, okMsg("t1", 4, 5))?.phase === "showing", "ผลมาหลังส่งซ้ำ: รับได้ตามปกติ");
  ok(flowTick(newFlow(), 99999).action === "none" && flowTick(res, 99999).action === "none", "ไม่ pending ไม่ตรวจเวลา");
}
group("ข้อความผล/ข้อผิดพลาด: ไม่พึ่งสีอย่างเดียว");
{
  const views = (["success", "fail_keep", "fail_drop", "fail_protected"] as const).map((o) => resultView({ outcome: o, from: 6, to: o === "success" ? 7 : o === "fail_drop" ? 5 : 6 }, "เคียว"));
  ok(new Set(views.map((v) => v.mark)).size === 4 && views.every((v) => v.mark && v.title && v.sub), "ทั้ง 4 ผล มีสัญลักษณ์ต่างกันและข้อความ", J(views.map((v) => v.mark)));
  ok(views[0].sub.includes("+6 → +7") && views[2].sub.includes("+5") && views[3].title.includes("ยันต์กันไว้"), "ข้อความบอกระดับก่อน/หลัง และยันต์กันไว้");
  const codes = ["NOT_FOUND", "MAX_LEVEL", "NO_MONEY", "NO_MATERIAL", "NO_CHARM", "BAD_REQUEST", "RATE_LIMITED", "BUSY", "SAVE_FAILED", "NO_REPLY"] as const;
  ok(codes.every((c) => !!ERROR_TEXT[c]) && ERROR_TEXT.SAVE_FAILED.includes("ของไม่เสีย") && ERROR_TEXT.SAVE_FAILED !== ERROR_TEXT.BUSY, "ข้อความผิดพลาดครบทุก code · SAVE_FAILED แยกจาก BUSY");
  ok(!ITEMS[ENH.matItem.A].temp && !ITEMS[ENH.matItem.B].temp, "วัสดุ A (เหล็กกล้า) และ B (แก่นเสริมแกร่ง) มีรูปจริงแล้ว ไม่ติดธง temp");
}

// ---------- ใส่ธาตุ (ม้วนคาถาธาตุ): ใบเสนอ/ปุ่มปิด ต้องตรงกับ server จริง ----------
group("ใส่ธาตุ: ป้ายชื่อ + รายการชิ้นพก element");
{
  ok(itemLabel("เคียว", 3, "fire") === "เคียว +3 (ไฟ)" && itemLabel("เคียว", 0, null) === "เคียว" && itemLabel("เคียว", 0, "dark") === "เคียว (มืด)" && itemLabel("เคียว", 5) === "เคียว +5", "itemLabel: เคียว +3 (ไฟ) / ไม่มีธาตุไม่ใส่วงเล็บ / ระดับ 0 ไม่ใส่ +N");
  ok(ELEMENTS.every((e) => ELEMENT_NAME[e].length > 0) && J(ELEMENTS.map((e) => ELEMENT_NAME[e])) === J(["ไฟ", "น้ำ", "ลม", "ดิน", "แสง", "มืด"]), "ชื่อธาตุไทยครบ 6");
  ok(ELEMENTS.every((e) => scrollItemOf(e) === `yantra_${e}` && ITEMS[scrollItemOf(e)].scroll === e), "ม้วนคาถาของแต่ละธาตุ = yantra_<ธาตุ> (รหัสเดิม)");
  const list = enhanceItems(
    [{ item: "sickle", count: 1, inst: [{ id: "b1", enhance: 2, element: "water" }] }],
    { equip: { weapon: "sickle" }, equipInst: { weapon: { id: "w1", enhance: 3, element: "fire" } } },
  );
  ok(list[0].element === "fire" && list[1].element === "water", "enhanceItems: ชิ้นที่สวม/ในกระเป๋าพกธาตุมาด้วย", J(list));
  ok(enhanceItems([{ item: "sickle", count: 1, inst: [{ id: "b1", enhance: 0 }] }], null)[0].element === null, "ไม่มีธาตุ = null");
  ok(confirmText("water", "fire") === "ใส่ธาตุไฟทับธาตุน้ำ? ธาตุเดิมจะหายไป ใช้ม้วนคาถา 1 ใบ", "ข้อความหน้ายืนยันตรงที่ตกลง");
  ok(isWeaponItem("sickle") && !isWeaponItem("iron_helmet") && !isWeaponItem("sai_sin"), "isWeaponItem ตามช่อง weapon");
}
group("ใส่ธาตุ: ปุ่มปิด/ต้องยืนยัน ตรงกับ planApplyElement ของ server (ทุกชิ้น × ธาตุเดิม × ม้วน × จำนวน)");
{
  let cases = 0, mism = 0, shown = 0;
  for (const item of ["sickle", "iron_helmet", "sai_sin"]) {
    const sv = await serverHarness(item);
    for (const current of [null, "fire", "water"] as const) for (const sel of [null, ...ELEMENTS] as const) for (const have of [0, 1, 2]) {
      const scroll = sel ? scrollItemOf(sel) : "yantra_fire";
      const qt = elementQuote({ id: "i1", item, enhance: 3, slot: null, element: current }, { money: 0, count: (i) => (i === scroll ? have : 0) }, sel);
      cases++;
      const tag = `${item} current=${current} เลือก=${sel} ม้วน=${have}`;
      if (!sel) { if (qt.blocked !== (item === "sickle" ? "BAD_REQUEST" : "NOT_WEAPON") || qt.needsConfirm) { mism++; ok(false, `ยังไม่เลือกม้วน: ${tag}`, J(qt.blocked)); } continue; }
      const withConfirm = await sv.apply(current, scroll, have, true);
      if (qt.blocked) {
        const good = !withConfirm.res && withConfirm.err?.code === qt.blocked;
        if (!good) { mism++; ok(false, `ปุ่มปิดด้วยเหตุผลเดียวกับ server: ${tag}`, J({ model: qt.blocked, server: withConfirm.err?.code ?? "result" })); }
        continue;
      }
      shown++;
      let good = withConfirm.res?.to === sel && withConfirm.res.from === current && withConfirm.res.scroll === scroll && withConfirm.have === have - 1;
      const noConfirm = await sv.apply(current, scroll, have, false);
      good = good && (qt.needsConfirm ? noConfirm.err?.code === "NEEDS_CONFIRM" && noConfirm.have === have : noConfirm.res?.to === sel);
      good = good && qt.needsConfirm === (current !== null && current !== sel);
      if (!good) { mism++; ok(false, `ผลของ server ตรงใบเสนอ: ${tag}`, J({ needs: qt.needsConfirm, a: withConfirm.res ?? withConfirm.err, b: noConfirm.res ?? noConfirm.err })); }
    }
  }
  ok(mism === 0, `ใบเสนอใส่ธาตุตรง server ทุกกรณี (${cases} กรณี · กดได้ ${shown})`, mism);
  ok(cases >= 150 && shown >= 30, "ครอบคลุมพอ", `${cases}/${shown}`);
  // ข้อมูลที่ UI โชว์
  const have = { money: 0, count: (i: string) => ({ yantra_fire: 3, yantra_water: 1 } as Record<string, number>)[i] ?? 0 };
  const qt = elementQuote({ id: "x", item: "sickle", enhance: 3, slot: null, element: null }, have, "fire");
  ok(qt.before === "เคียว +3 (ไม่มีธาตุ)" && qt.after === "(ไฟ)" && qt.isWeapon && !qt.needsConfirm && qt.blocked === null, "ตัวอย่าง: เคียว +3 (ไม่มีธาตุ) → (ไฟ)", J({ b: qt.before, a: qt.after }));
  const qo = elementQuote({ id: "x", item: "sickle", enhance: 3, slot: null, element: "water" }, have, "fire");
  ok(qo.needsConfirm && qo.before === "เคียว +3 (น้ำ)" && qo.blocked === null, "มีธาตุน้ำ เลือกไฟ: ต้องยืนยัน", J(qo.before));
  const same = elementQuote({ id: "x", item: "sickle", enhance: 3, slot: null, element: "fire" }, have, "fire");
  ok(same.blocked === "SAME_ELEMENT" && same.options.find((o) => o.element === "fire")!.blocked === "SAME_ELEMENT" && ELEMENT_BLOCK_HINT.SAME_ELEMENT === "มีธาตุนี้อยู่แล้ว", "ธาตุซ้ำ: ปิด \"มีธาตุนี้อยู่แล้ว\"");
  const none = qt.options.find((o) => o.element === "wind")!;
  ok(none.blocked === "NO_SCROLL" && none.have === 0 && ELEMENT_BLOCK_HINT.NO_SCROLL === "ไม่มีม้วนคาถา", "ไม่มีม้วน: ปิด \"ไม่มีม้วนคาถา\"");
  const hat = elementQuote({ id: "x", item: "iron_helmet", enhance: 0, slot: null }, have, "fire");
  ok(!hat.isWeapon && hat.blocked === "NOT_WEAPON" && ERROR_TEXT.NOT_WEAPON === "ใส่ธาตุได้เฉพาะอาวุธ", "ไม่ใช่อาวุธ: NOT_WEAPON \"ใส่ธาตุได้เฉพาะอาวุธ\"");
}
group("ใส่ธาตุ: เครื่องสถานะเดียวกับตีบวก (กันส่งซ้ำ ล็อกร่วม timeout) + ข้อความ");
{
  const elOk = (reqId: string) => ({ t: "apply_element_result" as const, reqId, inst: "i1", from: null, to: "fire" as const, scroll: "yantra_fire" });
  const a = flowStartElement(newFlow(), 1000, "e1", "i1", "yantra_fire", false)!;
  ok(a.send.t === "apply_element" && a.send.reqId === "e1" && a.send.scroll === "yantra_fire" && !("confirmReplace" in a.send) && a.flow.phase === "pending", "กดใส่ธาตุ (ไร้ธาตุ): ไม่มี confirmReplace ในข้อความ", J(a.send));
  const b = flowStartElement(newFlow(), 1000, "e2", "i1", "yantra_water", true)!;
  ok(b.send.confirmReplace === true, "ใส่ทับหลังยืนยัน: confirmReplace:true");
  ok(flowStartElement(a.flow, 1100, "e3", "i1", "yantra_fire", false) === null && flowStart(a.flow, 1100, "e4", "i1", false, false) === null, "pending: ใส่ธาตุ/ตีบวก ซ้อนไม่ได้ (ล็อกร่วม)");
  ok(flowResult(a.flow, elOk("อื่น")) === null && flowError(a.flow, { t: "apply_element_error", reqId: "อื่น", code: "BUSY" }) === null, "ผล/ข้อผิดพลาดที่ reqId ไม่ตรง: ทิ้ง");
  const r = flowResult(a.flow, elOk("e1"))!;
  ok(r.phase === "showing" && r.result?.t === "apply_element_result" && !canStart(r) && flowStartElement(r, 2000, "e5", "i1", "yantra_fire", false) === null, "ได้ผลแล้ว: ปิดจนกว่าจะกดตกลง");
  ok(flowDismiss(r).phase === "idle", "กดตกลง → idle");
  const er = flowError(a.flow, { t: "apply_element_error", reqId: "e1", code: "SAVE_FAILED" })!;
  ok(er.phase === "error" && er.error === "SAVE_FAILED" && canStart(er) && ERROR_TEXT.SAVE_FAILED.includes("ของไม่เสีย"), "SAVE_FAILED: กลับมากดใหม่ได้ ข้อความ \"ของไม่เสีย\"");
  const t1 = flowTick(a.flow, 1000 + ENH_TIMEOUT_MS);
  ok(t1.action === "resend" && J(t1.flow.req) === J(a.send), "ครบ 8 วินาที: ส่งคำขอเดิม (reqId/ค่าเดิมทุกตัว) ซ้ำ");
  ok(flowTick(t1.flow, 1000 + ENH_TIMEOUT_MS * 2).action === "giveup", "ครบอีกรอบ: ยอมแพ้ (ส่งซ้ำครั้งเดียว)");
  const codes = ["NOT_WEAPON", "SAME_ELEMENT", "NO_SCROLL", "NEEDS_CONFIRM", "SAVE_FAILED", "BUSY", "RATE_LIMITED", "NOT_FOUND", "BAD_REQUEST"] as const;
  ok(codes.every((c) => !!ERROR_TEXT[c]) && ERROR_TEXT.SAME_ELEMENT === "มีธาตุนี้อยู่แล้ว" && ERROR_TEXT.NO_SCROLL === "ม้วนคาถาไม่พอ", "ข้อความไทยครบทุก code ของใส่ธาตุ");
  const v = elementResultView(elOk("e1"), "เคียว +3");
  ok(v.mark === "✦" && v.title === "ใส่ธาตุสำเร็จ!" && v.sub === "เคียว +3 ธาตุไฟ" && elementResultView({ ...elOk("e1"), from: "water" }, "เคียว").sub === "เคียว ธาตุน้ำ → ธาตุไฟ", "ผลสำเร็จมีสัญลักษณ์ ✦ และข้อความธาตุ");
}

group("ย้ายตีบวก (หน้าต่างช่างตีบวกใหม่ 2026-11-01): moveQuote ใช้ planMove ตัวเดียวกับ server");
{
  const A: EnhItem = { id: "a", item: "sickle", enhance: 5, slot: "weapon", q: 0, roll: null };
  const B: EnhItem = { id: "b", item: "sickle", enhance: 2, slot: null, q: 1, roll: { q: 1, m: 1, x: [] } };
  const H: EnhItem = { id: "h", item: "iron_helmet", enhance: 0, slot: null, q: 0, roll: null };
  const have = (money: number, c: Record<string, number>) => ({ money, count: (i: string) => c[i] ?? 0 });
  ok(canMoveFrom(A) && !canMoveFrom({ ...A, enhance: 0 }), "ชิ้นเดิมต้องมีค่าบวก");
  ok(J(moveTargets(A, [A, B, H]).map((i) => i.id)) === J(["b"]), "ชิ้นใหม่: ช่องเดียวกัน ไม่รวมชิ้นเดิม");
  const q1 = moveQuote(A, B, have(100_000, { yan_move_blu: 1 }));
  ok(q1.blocked === null && q1.yantra === "yan_move_blu" && q1.cost === 100_000 && q1.level === 5, "ฟ้า +5: ยันต์ฟ้า 1 + 100,000 เบี้ย", J(q1));
  ok(moveQuote(A, B, have(99_999, { yan_move_blu: 1 })).blocked === "NO_MONEY", "เบี้ยไม่พอ = NO_MONEY");
  ok(moveQuote(A, B, have(1e9, { yan_move_wht: 5 })).blocked === "NO_YANTRA", "ยันต์ผิดสี = NO_YANTRA");
  ok(moveQuote(A, H, have(1e9, {})).blocked === "SLOT_MISMATCH" && moveQuote(A, null, have(1e9, {})).blocked === "PICK", "ต่างช่อง / ยังไม่เลือก");
  ok(moveQuote({ ...A, enhance: 8 }, { ...B, q: 0, roll: null }, have(1e9, { yan_move_wht: 1 })).blocked === "OVER_CAP", "เกินเพดานสีชิ้นใหม่ = OVER_CAP");
}

console.error = origErr;
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
