// ทดสอบระบบลงยันต์ (shared/yantraConfig.ts · MapRoom.yanRoll/yanPick/yanBuy · ผลยันต์ในการต่อสู้ · แพ็ก blacksmith_pack 2)
import { MapRoom } from "../server/src/MapRoom";
import { probeRolls } from "../server/src/gearStore";
import { MAPS } from "../shared/map";
import { emptyLog } from "../shared/quests";
import { derive, newStats, physicalAttack, CRIT_MULT } from "../shared/game";
import { EQUIP, gearOf } from "../shared/equipment";
import { ITEMS } from "../shared/items";
import { rollJson, rollStatMul, sanitizeRoll, rerollOff } from "../shared/gearRoll";
import { buildTooltip } from "../client/src/ui/tooltipModel";
import { lineCap } from "../shared/rerollConfig";
import { YANS, YAN_ARMOR_IDS, YAN_BY_ID, YAN_COST, YAN_ITEM, YAN_PITY, YAN_POOL, YAN_TIER, rollYan, rollYanValue, yanKindOf, yanMerge, yanPct, yanQualityName, yanShopPrice, yanShopTotal } from "../shared/yantraConfig";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
function mk(failDb = false) {
  const batches: string[][] = [];
  const db: any = { prepare: (sql: string) => ({ sql, bind: () => ({ sql, run: async () => ({}), first: async () => null }), all: async () => ({ results: [] }), first: async () => null, run: async () => ({}) }),
    batch: async (st: { sql: string }[]) => { if (failDb) throw new Error("D1 ล้ม"); batches.push(st.map((x) => x.sql)); return st.map(() => ({ meta: { changes: 1 } })); } };
  const room: any = new (MapRoom as any)({ getWebSockets: () => [] }, { DB: db });
  room.map = MAPS["ban-pak-ao"];
  const msgs: any[] = [];
  const ws: any = { send: (m: string) => msgs.push(JSON.parse(m)), deserializeAttachment: () => ({ id: "p1" }), close() {} };
  const st = newStats(), gear = gearOf({}), der = derive(60, st, gear);
  const p: any = { id: "p1", kind: "player", name: "t", userId: "u", look: {}, x: 1, y: 1, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, path: [], ws, level: 60, exp: 0, money: 50_000_000, st, points: 0, der, gear, equip: {}, inv: new Map<string, number>(), items: [], gearV: 1, gearRemoved: new Set<string>(), weaponEl: null, coat: null, quests: emptyLog(), dead: false, talk: null, target: null, auto: false, pickup: null, skill: null, skillReady: {}, mapId: "ban-pak-ao" };
  room.players.set("p1", p);
  return { room, p, msgs, batches };
}
const last = (msgs: any[], t: string) => [...msgs].reverse().find((m) => m.t === t);
const WPN = Object.keys(EQUIP).find((k) => EQUIP[k].slot === "weapon" && EQUIP[k].atk > 50)!;
const ARM = Object.keys(EQUIP).find((k) => EQUIP[k].slot === "armor")!;
const ACC = Object.keys(EQUIP).find((k) => EQUIP[k].slot === "accessory")!;
const SHOE = Object.keys(EQUIP).find((k) => EQUIP[k].slot === "shoes")!;

(async () => {
  await probeRolls({ prepare: () => ({ all: async () => ({ results: [] }) }) } as never);
  // ---- ตาราง ----
  ok(YANS.length === 57, "ยันต์ 57 แบบ");
  const cnt = (t: string) => YANS.filter((y) => y.t === t).length;
  ok(cnt("n") === 16 && cnt("g") === 14 && cnt("r") === 13 && cnt("e") === 8 && cnt("l") === 6, "จำนวนแต่ละระดับตามแพ็ก 16/14/13/8/6");
  ok(Math.abs(YANS.reduce((s, y) => s + yanPct(y), 0) - 100) < 1e-6, "โอกาสรวม 100%");
  ok(Math.abs(yanPct(YAN_BY_ID.get("wes")!) - 0.2 / 6) < 1e-9, "ตำนานแบบละ ~0.033%");
  ok(new Set(YANS.map((y) => y.id)).size === 57 && YAN_BY_ID.get("thorani2")!.low, "id ไม่ซ้ำ · แม่ธรณี = ค่ายิ่งต่ำยิ่งดี");
  ok(ITEMS[YAN_ITEM]?.name === "ผ้ายันต์", "ไอเทมผ้ายันต์");
  // ---- สุ่มค่า/ระดับ ----
  {
    const d = YAN_BY_ID.get("ha")!;
    ok(rollYanValue(d, () => 0) === 2 && rollYanValue(d, () => 0.999999) === 4 && rollYanValue(d, () => 0.5) === 2, "ค่าต่ำออกบ่อย (r³)");
    const t2 = YAN_BY_ID.get("thorani2")!;
    ok(rollYanValue(t2, () => 0) === 20 && rollYanValue(t2, () => 0.9999999) === 12, "ค่ายิ่งต่ำยิ่งดี: กลับด้าน");
    ok(yanQualityName(d, 4) === "สูงสุด" && yanQualityName(d, 2) === "ธรรมดา" && yanQualityName(t2, 12) === "สูงสุด", "ชื่อระดับค่า");
    let top = 0; const N = 20000; for (let i = 0; i < N; i++) { const r = rollYan(0); if (YAN_BY_ID.get(r.y.i)!.t === "e" || YAN_BY_ID.get(r.y.i)!.t === "l") top++; }
    ok(Math.abs(top / N * 100 - 1.5) < 0.5, "สุ่ม 20,000 ครั้ง ล้ำค่า+ตำนาน ≈ 1.5%", top / N * 100);
    const f = rollYan(YAN_PITY - 1, () => 0.5);
    ok(f.forced && ["e", "l"].includes(YAN_BY_ID.get(f.y.i)!.t) && f.pity === 0, "ครั้งที่ 150 การันตีล้ำค่า/ตำนาน แล้วนับใหม่");
    ok(rollYan(10, () => 0).pity === 11, "ไม่ได้ล้ำค่า = นับต่อ");
  }
  // ---- ร้าน ----
  ok(yanShopPrice(0) === 800_000 && yanShopPrice(1) === 1_000_000 && yanShopPrice(2) === 1_250_000, "ราคา 800k +25% ปัดหลักหมื่น");
  ok(Math.abs(yanShopTotal(0, 10) - 26_600_000) < 200_000 && Math.abs(yanShopTotal(0, 20) - 274_000_000) < 2_000_000, "10 ผืน ~26.6 ล้าน · 20 ผืน ~274 ล้าน", [yanShopTotal(0, 10), yanShopTotal(0, 20)]);
  // ---- roll เก็บยันต์ ----
  {
    const r = sanitizeRoll(JSON.stringify({ q: 3, m: 1.1, x: [{ k: "str", v: 5 }], y: { i: "suea", v: 15 } }))!;
    ok(r.y?.i === "suea" && JSON.parse(rollJson(r)!).y.v === 15, "roll อ่าน/เขียนยันต์");
    ok(sanitizeRoll(JSON.stringify({ q: 3, m: 1.1, x: [], y: { i: "nope", v: 1 } }))!.y === undefined && sanitizeRoll(JSON.stringify({ q: 1, m: 1, x: [], y: { i: "ha", v: 99 } }))!.y!.v === 4, "ยันต์ผิดรูป = ไม่มี · ค่าเกินช่วง = ตัด");
    ok(rerollOff(r, 5, true)?.y?.i === "suea", "รีออฟ ยันต์ไม่หาย");
    ok(Math.abs(rollStatMul({ q: 0, m: 1, x: [], y: { i: "kaoyod", v: 8 } }) - 1.08) < 1e-9, "เก้ายอด: ค่าพื้นฐานทั้งชิ้น +8%");
  }
  // ---- server: ลงยันต์ ----
  {
    const { room, p, msgs, batches } = mk();
    p.items.push({ id: "w", item: WPN, enhance: 5, slot: null, roll: { q: 3, m: 1.1, x: [] } }, { id: "a", item: ACC, enhance: 0, slot: null, roll: { q: 1, m: 1, x: [] } });
    await room.yanRoll(p, { t: "yan_roll", reqId: "x0", inst: "w" });
    ok(last(msgs, "yan_error")?.code === "NO_CLOTH", "ไม่มีผ้ายันต์ = ปฏิเสธ");
    p.inv.set(YAN_ITEM, 3);
    await room.yanRoll(p, { t: "yan_roll", reqId: "x1", inst: "a" });
    ok(last(msgs, "yan_error")?.code === "NOT_WEAPON" && p.inv.get(YAN_ITEM) === 3, "เครื่องประดับ = ปฏิเสธ ไม่เสียผ้า");
    await room.yanRoll(p, { t: "yan_roll", reqId: "r1", inst: "w" });
    let r = last(msgs, "yan_result");
    ok(r?.kind === "roll" && r.applied && p.items[0].roll.y?.i === r.y.i && p.inv.get(YAN_ITEM) === 2 && p.money === 50_000_000 - YAN_COST, "ยังไม่มียันต์ = ลงทันที หักผ้า+เบี้ย");
    ok(batches.at(-1)!.some((q) => q.includes("item_instances SET roll")) && batches.at(-1)!.some((q) => q.includes("yantra_state")), "บันทึก roll + การันตีครั้งเดียว");
    const first = p.items[0].roll.y;
    await room.yanRoll(p, { t: "yan_roll", reqId: "r2", inst: "w" });
    r = last(msgs, "yan_result");
    ok(!r.applied && p.yanPend && p.items[0].roll.y === first && p.inv.get(YAN_ITEM) === 1, "มียันต์แล้ว = หักของแล้วรอเลือก ยันต์เดิมยังอยู่");
    await room.yanRoll(p, { t: "yan_roll", reqId: "r3", inst: "w" });
    ok(last(msgs, "yan_error")?.code === "BUSY", "รอเลือกอยู่ = สุ่มต่อไม่ได้");
    await room.yanPick(p, { t: "yan_pick", reqId: "k1", keep: true });
    ok(last(msgs, "yan_result")?.keep === true && !p.yanPend && p.items[0].roll.y === first, "คงยันต์เดิม");
    await room.yanRoll(p, { t: "yan_roll", reqId: "r4", inst: "w" });
    const nw = last(msgs, "yan_result").y;
    await room.yanPick(p, { t: "yan_pick", reqId: "k2", keep: false });
    ok(p.items[0].roll.y.i === nw.i && p.items[0].roll.y.v === nw.v && p.items[0].roll.q === 3, "ใช้ยันต์ใหม่ (ค่าอื่นของชิ้นไม่เปลี่ยน)");
    // ร้าน
    await room.yanBuy(p, { t: "yan_buy", reqId: "b1", n: 2 });
    r = last(msgs, "yan_result");
    ok(r?.kind === "buy" && r.bought === 2 && r.cost === 1_800_000 && p.inv.get(YAN_ITEM) === 2, "ซื้อ 2 ผืน = 800k + 1M");
    await room.yanBuy(p, { t: "yan_buy", reqId: "b2", n: 19 });
    ok(last(msgs, "yan_error")?.code === "SHOP_LIMIT", "เกิน 20 ผืนต่อวัน = ปฏิเสธ");
    p.yanSt.day = 1;   // วันใหม่
    await room.yanBuy(p, { t: "yan_buy", reqId: "b3", n: 1 });
    ok(last(msgs, "yan_result")?.cost === 800_000, "วันใหม่ ราคาเริ่มใหม่");
  }
  {
    const { room, p, msgs } = mk(true);
    p.items.push({ id: "w", item: WPN, enhance: 0, slot: null, roll: { q: 1, m: 1, x: [] } }); p.inv.set(YAN_ITEM, 1);
    await room.yanRoll(p, { t: "yan_roll", reqId: "f", inst: "w" });
    ok(last(msgs, "yan_error")?.code === "SAVE_FAILED" && !p.items[0].roll.y && p.inv.get(YAN_ITEM) === 1 && p.money === 50_000_000, "บันทึกล้ม = ไม่เปลี่ยนอะไร");
  }
  // ---- ยันต์ป้องกันของชุด (2026-11-12) ----
  {
    ok(YAN_POOL.a.length === 17 && YAN_ARMOR_IDS.every((i) => YAN_BY_ID.has(i)), "ตารางชุด 17 แบบ มีครบ");
    ok(Math.abs(YAN_POOL.a.reduce((t, y) => t + yanPct(y, "a"), 0) - 100) < 1e-6, "ตารางชุด โอกาสรวม 100%");
    ok(yanKindOf("weapon") === "w" && ["armor", "head_top", "garment", "shoes"].every((k) => yanKindOf(k) === "a") && yanKindOf("accessory") === null && yanKindOf("acc1") === null, "ช่องที่ลงได้");
    let bad = 0; for (let i = 0; i < 5000; i++) if (!YAN_ARMOR_IDS.includes(rollYan(0, Math.random, "a").y.i)) bad++;
    ok(bad === 0, "ชุดสุ่มได้เฉพาะยันต์ป้องกัน");
    const f = rollYan(YAN_PITY - 1, Math.random, "a"); ok(f.forced && ["5phra", "thorani2", "mahaud", "kong"].includes(f.y.i), "ชุด: การันตีล้ำค่า/ตำนานของตารางชุด");
    const m = yanMerge([{ i: "kraw", v: 3 }, { i: "kraw", v: 5 }, { i: "pad", v: 2 }, { i: "thorani2", v: 20 }, { i: "thorani2", v: 13 }, null]);
    ok(m.length === 3 && m.find((y) => y.i === "kraw")!.v === 5 && m.find((y) => y.i === "thorani2")!.v === 13, "ชนิดเดียวกัน = ชิ้นที่ดีสุด (แม่ธรณี ค่าต่ำดีกว่า)");
    const { room, p, msgs } = mk();
    p.items.push({ id: "s", item: SHOE, enhance: 0, slot: null, roll: { q: 1, m: 1, x: [] } }); p.inv.set(YAN_ITEM, 1);
    await room.yanRoll(p, { t: "yan_roll", reqId: "s1", inst: "s" });
    const r = last(msgs, "yan_result");
    ok(r?.applied && YAN_ARMOR_IDS.includes(p.items[0].roll.y?.i), "รองเท้า ลงยันต์ได้ (ตารางป้องกัน)", r ?? last(msgs, "yan_error"));
  }
  // ---- ผลต่อสู้ ----
  const withYan = (id: string, v: number) => { const o = mk(); o.p.items.push({ id: "w", item: WPN, enhance: 0, slot: "weapon", roll: { q: 1, m: 1, x: [], y: { i: id, v } } }); o.room.gearChanged(o.p); return o; };
  {
    const base = mk(); base.p.items.push({ id: "w", item: WPN, enhance: 0, slot: "weapon", roll: { q: 1, m: 1, x: [] } }); base.room.gearChanged(base.p);
    const a = withYan("ha", 4).p, h = withYan("takrut", 5).p, ta = withYan("ta", 12).p, lom = withYan("lom", 4).p, pad = withYan("pad", 4).p;
    ok(a.der.atk > base.p.der.atk, "ห้าแถว ATK +%", [base.p.der.atk, a.der.atk]);
    ok(h.maxHp > base.p.maxHp, "ตะกรุดโทน HP +%");
    ok(ta.der.hit === base.p.der.hit + 12, "ดวงตาพระ HIT +12");
    ok(lom.der.aspdMs <= base.p.der.aspdMs, "พระพายพัด ความเร็วโจมตี");
    ok(pad.der.flee >= base.p.der.flee, "แปดทิศ หลบหลีก");
    const fai = withYan("fai", 5).p, phirun = withYan("phirun", 12).p, krut = withYan("krut", 16).p, jai = withYan("jai", 6).p;
    ok(fai.cardMods.elemDmg.fire === 5 && phirun.cardMods.elemDmg.dark === 12, "ดาเมจธาตุ / ทุกธาตุ");
    ok(krut.cardMods.bossDmgPct === 16 && jai.cardMods.statusResPct === 6, "ดาเมจบอส · ต้านสถานะ");
    ok(base.p.yan === null && a.yan?.i === "ha", "p.yan ตามอาวุธที่สวม");
  }
  {
    const { room, p } = withYan("sing", 12);
    ok(Math.abs(room.yanCritMul(p) - CRIT_MULT * 1.12) < 1e-9, "หัวใจสิงห์ ดาเมจคริ +12%");
    const d = physicalAttack({ atk: 100, hit: 999, crit: 100, critMul: 2, noMiss: true }, { flee: 0, defPct: 0, defBonus: 0 });
    ok(d.dmg === 200 && d.crit, "physicalAttack ใช้ critMul");
    const t = withYan("tlu", 8);
    ok(t.room.yanFoe(t.p, { defPct: 50, defBonus: 10 }).defPct === 46, "ทะลวงเกราะ 8% ของ DEF");
  }
  {
    const { room, p } = withYan("krawtong", 4); ok(room.yanIn(p, 1000) === 960, "เกราะทอง ลดดาเมจ 4%");
    const s = withYan("prayat", 10); ok(s.room.yanSp(s.p, 100) === 90, "ประหยัดมนต์ SP −10%");
    const c = withYan("hong", 11); ok(c.room.yanCd(c.p, 10_000) === 8900, "หงส์ทอง คูลดาวน์ −11%");
  }
  {
    const { room, p, msgs } = withYan("kong", 40);
    p.hp = 0; room.knockOut(p, "test", 1_000_000);
    ok(!p.dead && p.hp === Math.round(p.maxHp * 0.4) && msgs.some((m) => m.t === "proc" && m.id === "yan_kong"), "คงกระพัน ฟื้นทันที HP 40%");
    p.hp = 0; room.knockOut(p, "test", 1_000_000 + 60_000);
    ok(p.dead, "คงกระพัน คูลดาวน์ 5 นาที");
    const k2 = withYan("kong", 40); k2.p.hp = 0; ok(k2.room.yanRevive(k2.p, 5, true) && k2.p.hp === Math.round(k2.p.maxHp * 0.2), "PK: ฟื้นครึ่งหนึ่ง");
  }
  {
    const { room, p, msgs } = withYan("chan", 4);
    p.hp = 100; room.yanOnHit(p, { id: "m", hp: 10, maxHp: 100 }, 1000, false, 1, false);
    ok(p.hp === 140, "จันทร์เพ็ญ ดูดเลือด 4% ของดาเมจ");
    const r = withYan("rahu", 8); r.room.procRng = () => 0.01;
    ok(r.room.yanOnHit(r.p, { id: "m", hp: 10, maxHp: 100, alive: true }, 1000, false, 1, false) === 800, "ราหู ตีซ้ำ 80%");
    r.room.procRng = () => 0.06; ok(r.room.yanOnHit(r.p, { id: "m", hp: 10, maxHp: 100 }, 1000, false, 1, true) === 0, "ราหูใน PK โอกาสครึ่งหนึ่ง (6% > 4%)");
    const md = withYan("mahaud", 6); md.room.procRng = () => 0.05;
    ok(md.room.yanAvoid(md.p, 1000, false) && md.room.yanAvoid(md.p, 2000, false) && !md.room.yanAvoid(md.p, 3000, false), "มหาอุด ไม่รับดาเมจ 1.5 วิ");
    void msgs;
  }
  {
    const base = mk(); const e0 = base.room.gainExp(base.p, 1000, 1);
    const m = withYan("metta", 5); const e1 = m.room.gainExp(m.p, 1000, 1);
    ok(e1 > e0, "เมตตา EXP เพิ่ม", [e0, e1]);
    const ch = withYan("chok", 6); ok(ch.room.dropMult(ch.p, 1) > base.room.dropMult(base.p, 1), "โชคลาภ ดรอปเพิ่ม");
  }
  {   // ทูลทิป: ค่าตันออฟต้องตรงกับระบบรีออฟทุกชิ้น (OFF_NO_CATALOG ใน shared/offCap.ts)
    const bad: string[] = [];
    for (const id of Object.keys(EQUIP)) for (const q of [0, 3, 5]) {
      const m = buildTooltip({ item: id, ref: { id: "x", enhance: 0, roll: { q, m: 1, x: [{ k: "str", v: 1 }, { k: "luk", v: 1 }] } }, ctx: { level: 1, equip: {} } });
      const caps = m?.optRows?.map((r) => Number(r.cap)) ?? [];
      if (caps[0] !== lineCap(id, q, "str") || caps[1] !== lineCap(id, q, "luk")) bad.push(`${id}/q${q}:${caps}≠${lineCap(id, q, "str")},${lineCap(id, q, "luk")}`);
    }
    ok(bad.length === 0, "ทูลทิป: ค่าตันออฟตรงกับรีออฟทุกชิ้น", bad.slice(0, 5));
    const tk = buildTooltip({ item: "t0_" in ITEMS ? "t0_" : Object.keys(EQUIP).find((k) => ITEMS[k]?.bound)!, ref: { id: "x", enhance: 0 }, ctx: { level: 1, equip: {} } });
    ok(!!tk?.bound, "ทูลทิป: ของผูกตัว (ขายไม่ได้) = ผูกตัว");
  }
  {   // ยันต์บนชุดมีผล · ซ้อนกับอาวุธ: ชนิดเดียวกันนับชิ้นดีสุด ต่างชนิดได้ครบ
    const onArm = (wy: { i: string; v: number } | null, ...ay: [string, { i: string; v: number }][]) => {
      const o = mk(); o.p.items.push({ id: "w", item: WPN, enhance: 0, slot: "weapon", roll: { q: 1, m: 1, x: [], ...(wy ? { y: wy } : {}) } });
      for (const [k, y] of ay) { const it = Object.keys(EQUIP).find((z) => EQUIP[z].slot === k)!; o.p.items.push({ id: k, item: it, enhance: 0, slot: k, roll: { q: 1, m: 1, x: [], y } }); }
      o.room.gearChanged(o.p); return o;
    };
    const base = onArm(null), arm = onArm(null, ["armor", { i: "takrut", v: 5 }]), two = onArm(null, ["armor", { i: "takrut", v: 3 }], ["shoes", { i: "takrut", v: 5 }]);
    const baseArmHp = onArm(null, ["armor", { i: "pad", v: 2 }]).p.maxHp;
    ok(arm.p.maxHp > base.p.maxHp, "ตะกรุดโทนบนเสื้อ HP เพิ่ม", [base.p.maxHp, arm.p.maxHp]);
    const twoB = onArm(null, ["armor", { i: "takrut", v: 5 }], ["shoes", { i: "takrut", v: 5 }]);
    const oneB = onArm(null, ["armor", { i: "takrut", v: 5 }], ["shoes", { i: "pad", v: 2 }]);
    ok(twoB.p.maxHp === oneB.p.maxHp && two.room.yv(two.p, "takrut") === 5, "ชนิดเดียวกัน 2 ชิ้น = ไม่ซ้อน นับ 5", [twoB.p.maxHp, oneB.p.maxHp]);
    void baseArmHp;
    const mix = onArm({ i: "krawtong", v: 4 }, ["garment", { i: "kot", v: 25 }]);
    mix.p.hp = 1; ok(mix.room.yanIn(mix.p, 1000, 30) < 960, "อาวุธเกราะทอง + ผ้าคลุมคชสาร ได้ทั้งสองผล", mix.room.yanIn(mix.p, 1000, 30));
    const md = onArm({ i: "ha", v: 4 }, ["head_top", { i: "mahaud", v: 6 }]); md.room.procRng = () => 0.05;
    ok(md.room.yanAvoid(md.p, 1000, false) && md.p.yan?.i === "ha", "หมวกมหาอุด มีผล · อาวุธยังเป็นยันต์ตี");
    const kg = onArm(null, ["armor", { i: "kong", v: 40 }]); kg.p.hp = 0; kg.room.knockOut(kg.p, "test", 1_000_000);
    ok(!kg.p.dead, "เสื้อคงกระพัน ฟื้นได้");
    const mn = onArm(null, ["shoes", { i: "mon", v: 15 }]); mn.p.yanCd = { mon: 1_000_000 }; mn.p.hp = 1; mn.room.yanTick(mn.p, 1_001_000);
    ok(mn.p.hp === 16, "รองเท้าน้ำมนต์ ฟื้นเลือด", mn.p.hp);
    const inBag = onArm(null); inBag.p.items.push({ id: "x", item: ARM, enhance: 0, slot: null, roll: { q: 1, m: 1, x: [], y: { i: "takrut", v: 5 } } }); inBag.room.gearChanged(inBag.p);
    ok(inBag.p.maxHp === base.p.maxHp, "ชุดในกระเป๋า (ไม่ได้สวม) = ไม่มีผล");
  }
  {   // น้ำมนต์: ไม่สะสมฮีลช่วงที่ไม่ได้สวม (สลับอาวุธ)
    const { room, p } = withYan("mon", 15);
    p.yanCd = { mon: 1_000_000 }; p.hp = 1;
    room.yanTick(p, 1_000_000 + 600_000);
    ok(p.hp === 1 + 30, "น้ำมนต์: ห่างนาน ฮีลไม่เกิน 2 วิ", p.hp);
  }
  {   // ซื้อผ้ายันต์พร้อมกัน 2 คำขอ: ห้ามเกินเพดาน/ราคา
    const { room, p, msgs } = mk();
    await Promise.all([room.yanBuy(p, { t: "yan_buy", reqId: "c1", n: 2 }), room.yanBuy(p, { t: "yan_buy", reqId: "c2", n: 2 })]);
    ok((p.inv.get(YAN_ITEM) ?? 0) === 2 && p.money === 50_000_000 - 1_800_000 && msgs.filter((m) => m.t === "yan_result").length === 1, "ซื้อพร้อมกัน: สำเร็จครั้งเดียว", [p.inv.get(YAN_ITEM)]);
  }
  ok(Object.keys(YAN_TIER).length === 5, "5 ระดับ");
  console.log(`test_yantra: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
  if (fail) process.exit(1);
})();
