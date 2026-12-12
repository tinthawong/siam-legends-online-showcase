// เทสต์ส่วนล้วนของ "บัฟที่กำลังมีผล" (2026-11-04): ไอคอน/ผู้ร่ายของบัฟปาตี้ใน wire · perks (กิลด์/ปีก) · โมเดลหน้าต่างรวมบัฟ
// รัน: node --no-warnings tools/run_ts.mjs tools/test_buff_panel.ts
import { wireOfStatus, type StatusList } from "../shared/statusModel";
import { StatusBook } from "../client/src/ui/statusUiModel";
import { cleanPerks, perkParts, perkSig, type PerkWire } from "../shared/perkModel";
import { perksOf } from "../shared/perkSource";
import { buildBuffRows, fmtLeft, perkChipText, type BuffPanelInput } from "../client/src/ui/buffPanelModel";
import { GACHA_WINGS, wgDropExpPct, wgHpPct, wgAtkPct } from "../shared/wingGacha";
import { WB_WINGS, WB_WING_DROP_BONUS, WB_WING_HP_PCT } from "../shared/worldBoss";
import { HW_WINGS, HW_WING_PCT } from "../shared/halloweenGacha";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const T = 1_000_000;

group("wire: บัฟจากเพื่อนมีไอคอน + ชื่อผู้ร่าย");
{
  const l: StatusList = [
    { kind: "rsi_buff", src: "p2", until: T + 10_000, power: 0, stacks: 1, maxStacks: 1, mods: { atkPct: 5 } },
    { kind: "my_buff", src: "p1", until: T + 5_000, power: 0, stacks: 1, maxStacks: 1, mods: { atkPct: 5 } },
    { kind: "slow", src: "m9", until: T + 3_000, power: 20, stacks: 1, maxStacks: 1 },
  ];
  const opts = { self: "p1", iconOf: (k: string) => `icon_${k}`, whoOf: (s: string) => (s === "p2" ? "เพื่อนรัก" : undefined) };
  const w = wireOfStatus(l, T, () => "ชื่อ", opts);
  const f = w.find((x) => x.k === "rsi_buff")!, me = w.find((x) => x.k === "my_buff")!, sl = w.find((x) => x.k === "slow")!;
  ok(f.ic === "icon_rsi_buff" && f.by === "เพื่อนรัก", "บัฟเพื่อน: ic + by", f);
  ok(me.ic === undefined && me.by === undefined, "บัฟตัวเอง: ไม่ส่ง ic/by (payload เล็ก)", me);
  ok(sl.ic === undefined && sl.by === undefined, "ดีบัฟ: ไม่ส่ง ic/by", sl);
  ok(JSON.stringify(wireOfStatus(l, T, () => "ชื่อ")) === JSON.stringify(wireOfStatus(l, T, () => "ชื่อ", undefined)) && !wireOfStatus(l, T).some((x) => x.ic || x.by), "ไม่ส่ง opts = รูปเดิม (มอน/โค้ดเก่า)");
  const two: StatusList = [
    { kind: "b", src: "p2", until: T + 4_000, power: 0, stacks: 1, maxStacks: 1, mods: { atkPct: 5 } },
    { kind: "b", src: "p3", until: T + 9_000, power: 0, stacks: 1, maxStacks: 1, mods: { atkPct: 5 } },
  ];
  const w2 = wireOfStatus(two, T, undefined, { self: "p1", iconOf: () => "x", whoOf: (s) => s.toUpperCase() });
  ok(w2.length === 1 && w2[0].by === "P3" && w2[0].ms === 9_000, "สองแหล่งชนิดเดียว: แถวเดียว ผู้ร่ายของตัวที่เหลือนานสุด", w2);
  const long = wireOfStatus(two, T, undefined, { self: "p1", whoOf: () => "ก".repeat(60) });
  ok(long[0].by!.length === 24, "ชื่อยาวถูกตัด");

  const b = new StatusBook();
  b.set("me", [{ k: "rsi_buff", ms: 10_000, nm: "พร", ic: "icon_x", by: "เพื่อน" }, { k: "zz", ms: 5000, ic: "../../evil<script>" }], T);
  const c = b.chips("me", T);
  ok(c.find((x) => x.k === "rsi_buff")?.ic === "icon_x" && c.find((x) => x.k === "rsi_buff")?.by === "เพื่อน", "client: เก็บ ic/by ลงชิป");
  ok(c.find((x) => x.k === "zz")?.ic === undefined, "client: ic แปลก (มี / < ฯลฯ) ไม่ใช้");
}

group("perks: บัฟกิลด์ · ปีก");
{
  ok(perksOf(undefined, undefined, true).length === 0, "ไม่มีอะไร = ว่าง");
  ok(perksOf({ exp: 5, drop: 3, atk: 0, hp: 2 }, undefined, false).length === 0, "สวิตช์กิลด์ปิด = ไม่แสดงบัฟกิลด์");
  const g = perksOf({ exp: 5, drop: 3, atk: 0, hp: 2 }, undefined, true);
  ok(g.length === 1 && g[0].k === "guild" && perkParts(g[0]).join() === "EXP +5%,ดรอป +3%,HP สูงสุด +2%", "บัฟกิลด์: ค่าที่ไม่เป็นศูนย์ตามลำดับ", g);
  ok(perksOf({ exp: 0, drop: 0, atk: 0, hp: 0 }, undefined, true).length === 0, "บัฟกิลด์ศูนย์หมด = ไม่แสดง");
  for (const w of GACHA_WINGS) {
    const p = perksOf(undefined, w.kind, true)[0];
    ok(!!p && p.k === "wing" && p.nm === w.th && (p.exp ?? 0) === wgDropExpPct(w.kind) && (p.drop ?? 0) === wgDropExpPct(w.kind) && (p.hp ?? 0) === wgHpPct(w.kind) && (p.atkm ?? 0) === wgAtkPct(w.kind), `ปีกกาชา ${w.kind} ตรงกับสูตร`, p);
  }
  for (const w of WB_WINGS) { const p = perksOf(undefined, w.kind, true)[0]; ok(p?.drop === WB_WING_DROP_BONUS && p?.hp === WB_WING_HP_PCT && !p.exp && p.nm === w.name, `ปีกบอสโลก ${w.kind}`, p); }
  for (const w of HW_WINGS) { const p = perksOf(undefined, w.kind, true)[0]; ok(p?.hp === HW_WING_PCT && p?.int === HW_WING_PCT && !p.drop, `ปีกฮาโลวีน ${w.kind}`, p); }
  ok(perksOf(undefined, "crystal", true).length === 0, "ปีกแต่งตัว (ไม่มีโบนัส) = ไม่แสดง");
  { const w = perksOf(undefined, "spw_red", true)[0]; ok(w?.atkm === 4 && w?.hp === 4, "ปีก Siam Pass (2026-11-21): ATK/MATK +4% HP +4% แสดงในป้าย", w); }
  const both = perksOf({ exp: 1, drop: 0, atk: 2, hp: 0 }, WB_WINGS[0].kind, true);
  ok(both.map((x) => x.k).join() === "guild,wing", "กิลด์ก่อนปีก");
  ok(perkSig(both) === perkSig(perksOf({ exp: 1, drop: 0, atk: 2, hp: 0 }, WB_WINGS[0].kind, true)) && perkSig(both) !== perkSig(g), "ลายเซ็นคงที่ / เปลี่ยนเมื่อค่าเปลี่ยน");
  const cl = cleanPerks([...both, null, { k: "evil", nm: "x", exp: 9 }, { k: "guild", nm: "", exp: -5 }, { k: "wing", nm: 5, hp: "3" }]);
  ok(cl.length === 3 && cl[2].nm === "ปีก" && cl[2].hp === 3, "cleanPerks: ตัดตัวผิด/ไม่มีผล · ชื่อว่างใช้ชื่อเริ่มต้น", cl);
  ok(cleanPerks("x").length === 0 && cleanPerks(undefined).length === 0, "ไม่ใช่ array = ว่าง");
  ok(perkChipText({ k: "guild", nm: "g", exp: 5, drop: 3 }) === "EXP+5%…" && perkChipText({ k: "wing", nm: "w", hp: 3 }) === "HPสูงสุด+3%", "ข้อความบนป้าย");
}

group("หน้าต่างรวมบัฟ");
{
  ok(fmtLeft(0) === "0 วิ" && fmtLeft(59_000) === "59 วิ" && fmtLeft(60_000) === "1:00" && fmtLeft(3_725_000) === "1:02:05" && fmtLeft(90_000_000) === "1 วัน 1 ชม.", "รูปแบบเวลา");
  const base: BuffPanelInput = {
    now: T, skew: 0, skills: [], perks: [], expTicketUntil: 0, dropTicketUntil: 0, vipUntil: 0, pk: false,
    pct: { expTicket: 100, dropTicketMult: 2, vipExp: 20, vipDrop: 20, vipMoney: 20, pkExp: 2, pkDrop: 2 },
  };
  ok(buildBuffRows(base).length === 0, "ไม่มีอะไร = ว่าง");
  const perks: PerkWire[] = [{ k: "guild", nm: "บัฟกิลด์", exp: 5 }, { k: "wing", nm: "ปีกคชาสายฟ้า", drop: 5, hp: 3 }];
  const rows = buildBuffRows({
    ...base, skew: 1000,
    skills: [{ k: "rsi_buff", label: "พร", debuff: false, sec: 12, frac: 0.5, n: 1, ic: "icon_x", by: "เพื่อน" }, { k: "slow", label: "ช้า", debuff: true, sec: 3, frac: 0.5, n: 2 }],
    perks, expTicketUntil: T + 600_000, dropTicketUntil: T + 60_000, vipUntil: T + 1000 + 2 * 86_400_000,
    expEvent: { mult: 2, until: T + 1000 + 3_600_000 }, dropEvent: { mult: 3, until: T + 1000 + 400 * 86_400_000 }, pk: true,
  });
  ok(rows.map((r) => r.group).join() === "skill,debuff,card,card,vip,event,event,pk,guild,wing", "ลำดับหมวด (ตามลำดับชิปที่ส่งมา แล้วบัตร VIP กิจกรรม PK กิลด์ ปีก)", rows.map((r) => r.group));
  const f = rows[0];
  ok(f.sub === "จาก เพื่อน" && f.ic === "icon_x" && f.time === "12 วิ", "บัฟจากเพื่อน: จาก <ชื่อ> + ไอคอน + เวลา", f);
  ok(rows[1].value === "×2", "ดีบัฟซ้อนชั้นแสดง ×N");
  ok(rows[2].value === "EXP +100%" && rows[2].time === "10:00", "บัตร EXP", rows[2]);
  ok(rows[3].value === "ดรอป x2" && !!rows[3].sub?.includes("ไม่ซ้อน"), "บัตรดรอปตอนมีกิจกรรมดรอป = บอกว่าไม่ซ้อน", rows[3]);
  ok(rows[4].time === "2 วัน 0 ชม." && rows[4].value.includes("EXP +20%"), "VIP ใช้เวลา server (skew)", rows[4]);
  ok(rows[5].value === "EXP x2" && rows[5].time === "1:00:00" && rows[6].time === "ไม่มีกำหนด", "กิจกรรม: เวลา / ไม่มีกำหนด", rows.slice(5, 7));
  ok(rows[7].value === "EXP x2 · ดรอป x2", "ช่อง PK");
  ok(rows[8].time === "ถาวร" && rows[8].value === "EXP +5%" && rows[9].time === "ตลอดที่สวม" && rows[9].value === "ดรอป +5% · HP สูงสุด +3%", "กิลด์ถาวร · ปีกตลอดที่สวม", rows.slice(8));
  const ended = buildBuffRows({ ...base, skew: 0, vipUntil: T - 1, expTicketUntil: T, expEvent: { mult: 2, until: T - 5 }, dropEvent: { mult: 1, until: T + 99_999 } });
  ok(ended.length === 0, "หมดเวลาแล้ว / ค่าคูณ 1 = ไม่แสดง", ended);
}

console.log(`\nผ่าน ${pass} ข้อ ไม่ผ่าน ${fail} ข้อ`);
process.exit(fail ? 1 : 0);
