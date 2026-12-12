// เทสต์: สกิลที่ซอยหลายหมัด (หมัดรัวของมวย ฯลฯ) หัก DEF ตามส่วนแบ่งของแต่ละหมัด — ไม่ใช่หักเต็มทุกหมัด (บั๊ก "1 1 1 … 11")
// รัน: node tools/run_ts.mjs tools/test_chain_defshare.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, MOBS, STAT_START } from "../shared/game";
import { emptyLog } from "../shared/quests";
import { SKILL_CHAIN } from "../shared/effectConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
type Msg = Record<string, any> & { t: string };

const room = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
room.map = getMap("ban-pak-ao");
room.spawnMobs();
room.stats = () => ({});
const log: Msg[] = [];
const der = derive(60, { str: 60, agi: 20, vit: 20, int: 5, dex: 40, luk: 5 });
der.crit = 0;
const p: Record<string, any> = {
  id: "a", kind: "player", name: "a", userId: "a", x: 20, y: 20, hp: 9999, maxHp: 9999, sp: 100, maxSp: 100, level: 60, exp: 0, dead: false, cls: "muay",
  ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, coat: null, st: { str: 60, agi: 20, vit: 20, int: 5, dex: 40, luk: 5 }, points: 0, money: 0,
  path: [], nextStepAt: 0, nextAttackAt: 0, target: null, auto: false, quests: emptyLog(), inv: new Map(), items: [], gearV: 1, gearRemoved: new Set(), skillReady: {}, skill: null,
};
room.players.set("a", p);

// มอน DEF สูง: เลือดเยอะไม่ตายระหว่างทดสอบ
const mob = [...room.mobs.values()].find((m: any) => MOBS[m.type].defBonus !== undefined && (MOBS[m.type].defBonus ?? 0) > 0) ?? [...room.mobs.values()][0];
const def = MOBS[mob.type];
// DEF คงที่ของมอน = 15% ของดาเมจรวม: ตีครั้งเดียวหักครั้งเดียว · โค้ดเก่าหักเต็มทุกหมัด (13 หมัด) จนเหลือ 1 ต่อหมัด
const atk0 = room.atkOf(p) * 4;
(def as { defBonus: number }).defBonus = Math.round(atk0 * 0.15);
const hits = (): number[] => log.filter((m) => m.t === "hit" && m.dst === mob.id && !m.miss).map((m) => m.dmg);
const reset = () => { log.length = 0; mob.hp = mob.maxHp = 10_000_000; mob.alive = true; room.windups.length = 0; mob.x = 21; mob.y = 20; };

const cfg = SKILL_CHAIN.muay_v1_a1;
const pct = 400;
reset();
const single = room.strike(p, mob, pct, false, 1, Date.now()).dmg;   // ตีครั้งเดียวด้วยดาเมจรวมเท่ากัน (ฐานเปรียบเทียบ)
reset();
const now = Date.now();
room.startChain(p, mob, pct, false, cfg, now);
room.tickWindups(now + 5000);
const hs = hits();
ok(hs.length === cfg.jabs + 1, `ครบ ${cfg.jabs} หมัด + หมัดใหญ่`, hs.length);
const total = hs.reduce((a, b) => a + b, 0);
ok(total >= single * 0.7 && total <= single * 1.3, "ดาเมจรวมทุกหมัดใกล้เคียงตีครั้งเดียวด้วยดาเมจรวมเท่ากัน (ไม่ถูก DEF กินจนเหลือหมัดละ 1)", { total, single, def: def.defBonus });
const jabs = hs.slice(0, cfg.jabs);
ok(jabs.filter((d) => d <= 1).length <= 1 || (single / hs.length) <= 2, "หมัดเล็กไม่ได้ 1 เกือบทุกหมัด", jabs);
const big = hs[hs.length - 1];
ok(big > jabs[0], "หมัดใหญ่ปิดท้ายแรงกว่าหมัดเล็ก", { big, jab: jabs[0] });
console.log("  ตัวอย่างดาเมจแต่ละหมัด:", hs.join(" "), "| ตีครั้งเดียว:", single);
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
