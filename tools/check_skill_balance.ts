// ตรวจสมดุลสกิล (ขั้น B2): ผลจริงที่ "วัดจากโค้ดเซิร์ฟเวอร์" ต้องตรง docs/skills_table_v1.csv
//   สกิลแอ็กทีฟ: ดาเมจ/ฮีลรวมต่อเป้าหมายหลัก Lv1 และ Lv5 · %ต่อ SP (Lv1) · %ต่อวินาทีคูลดาวน์ (Lv1, Lv5) · SP · คูลดาวน์
//   บัฟ/พาสซีฟ: ค่าที่เปลี่ยนใน derive ทุกระดับ Lv1–Lv5 เทียบคอลัมน์ "ค่าตามระดับ" · ระยะเวลาบัฟ
// วิธีวัด: ผู้เล่นตั้ง ATK=MATK=1000 ทอยเต๋าคงที่ มอนไม่มี DEF → ดาเมจ = 10 × % ของสกิล แล้วสั่งใช้ผ่าน castLearned จริง นับจากข้อความ hit/heal ที่ server ส่ง
// รัน: node tools/run_check_skill_balance.mjs   (ต่างจากตาราง = แสดงรายการและ exit 1)
import { readFileSync } from "node:fs";
import { derive } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { LEARNABLE } from "../shared/skillData";
import { ZONE_TICK_MS } from "../shared/effectConfig";
import { addMob, addPlayer, dmgTo, fixed, makeRoom, openSpot, withRandom, type R } from "./status_harness";

function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n") { row.push(cur.replace(/\r$/, "")); rows.push(row); row = []; cur = ""; } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
const csv = parseCsv(readFileSync("docs/skills_table_v1.csv", "utf8").replace(/^﻿/, "")).slice(1).filter((r) => r.length > 20 && r[3]);
const nums = (s: string): number[] => (s.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
const NOW = Date.now(), TOL = 0.06;
const diffs: string[] = [];
const lines: string[] = [];
const near = (a: number, b: number) => Math.abs(a - b) <= TOL;
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

for (const r of csv) {
  const id = r[3], kind = r[5], d = LEARNABLE.find((x) => x.id === id)!, cls = d.class;
  if (kind === "active") {
    const sp = Number(r[8]), cd = Number(r[9]), tgt = r[11], special = r[23];
    const total = [Number(r[18]), Number(r[19])], perSp1 = Number(r[20]), perSec1 = Number(r[21]), perSec5 = Number(r[22]);
    const got: number[] = [];
    let spUsed = 0, cdUsed = 0;
    for (const L of [1, 5]) {
      const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls, levels: { [id]: L } });
      fixed(me.p); me.p.maxHp = 1_000_000; me.p.hp = 1;
      const primary = addMob(room, O.x + 1, O.y);
      if (/^เข้าถึง/.test(r[10])) primary.x = O.x + 3;
      const from = me.log.length, sp0 = me.p.sp;
      await withRandom(async () => {
        room.castLearned(me.p, /ฟื้น HP/.test(special) || /^area/.test(tgt) && !/รอบเป้า|ที่พื้น/.test(tgt) ? (/ฟื้น HP/.test(special) ? null : primary) : primary, d, L, NOW);
        if (/ที่พื้น/.test(tgt)) for (let i = 1; i <= (d.hits ?? 1) + 1; i++) room.tickZones(NOW + i * ZONE_TICK_MS);
      });
      spUsed = sp0 - me.p.sp; cdUsed = (me.p.skillReady[id] - NOW) / 1000;
      const sum = /ฟื้น HP/.test(special) ? me.log.slice(from).filter((x: R) => x.t === "heal").reduce((a: number, x: R) => a + x.amount, 0) : dmgTo(me.log, from, primary.id).reduce((a, b) => a + b, 0);
      got.push(sum / 10);
    }
    const row = { id, sp: spUsed, cd: cdUsed, t1: got[0], t5: got[1], ps1: got[0] / spUsed, pc1: got[0] / cdUsed, pc5: got[1] / cdUsed };
    lines.push(`${id.padEnd(14)} SP ${String(row.sp).padStart(2)} CD ${String(row.cd).padStart(4)} | รวม Lv1 ${fmt(row.t1).padStart(5)}% Lv5 ${fmt(row.t5).padStart(5)}% | ต่อ SP ${row.ps1.toFixed(1).padStart(5)} | ต่อวิ Lv1 ${row.pc1.toFixed(1).padStart(5)} Lv5 ${row.pc5.toFixed(1).padStart(5)}`);
    const chk = (what: string, a: number, b: number) => { if (!near(a, b)) diffs.push(`${id}: ${what} โค้ด=${fmt(a)} ตาราง=${fmt(b)}`); };
    chk("SP", row.sp, sp); chk("คูลดาวน์(วิ)", row.cd, cd);
    chk("รวม Lv1 %", row.t1, total[0]); chk("รวม Lv5 %", row.t5, total[1]);
    chk("รวม%ต่อ SP (Lv1)", row.ps1, perSp1); chk("รวม%ต่อวิคูลดาวน์ (Lv1)", row.pc1, perSec1); chk("รวม%ต่อวิคูลดาวน์ (Lv5)", row.pc5, perSec5);
  } else {
    // บัฟ/พาสซีฟ: เปลี่ยนค่าจริงใน derive เทียบตารางทุกระดับ
    const special = r[23], perLv = r[24], dur = r[25];
    const wantByName: Record<string, number[]> = {};
    const parts = perLv.split("·").map((s) => s.trim());
    const names = special.split(/ และ /).map((s) => s.replace(/\s*\+%?$/, "").trim());
    names.forEach((n, i) => { wantByName[n] = nums(parts.length === names.length ? parts[i] : parts[0]); });
    for (const L of [1, 2, 3, 4, 5]) {
      const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls, levels: { [id]: L } });
      const base = derive(me.p.level, me.p.st, NO_GEAR);
      if (kind === "passive") room.recalc(me.p); else room.castLearned(me.p, null, d, L, NOW);
      const n = me.p.der;
      const readings: Record<string, number> = {
        "HP สูงสุด": (n.maxHp / base.maxHp - 1) * 100, "SP สูงสุด": (n.maxSp / base.maxSp - 1) * 100,
        ATK: (n.atk / base.atk - 1) * 100, MATK: (n.matkMax / base.matkMax - 1) * 100, DEF: n.defPct - base.defPct,
        FLEE: n.flee - base.flee, HIT: n.hit - base.hit, "โอกาสคริ": n.crit - base.crit, "คริ": n.crit - base.crit,
        "ความเร็วตี": (base.aspdMs / n.aspdMs - 1) * 100,
      };
      for (const [name, want] of Object.entries(wantByName)) {
        const key = Object.keys(readings).find((k) => name.startsWith(k));
        if (name.startsWith("ปริมาณฟื้น")) continue;   // ตรวจในเทสต์ฮีล (เมตตา)
        if (!key) { diffs.push(`${id}: ไม่รู้จักชื่อผล ${name}`); continue; }
        // ค่าเปอร์เซ็นต์ของ ATK/MATK/HP/SP ปัดเศษจำนวนเต็ม → ยอมต่างตามขนาดฐาน
        const tolPct = ["HP สูงสุด", "SP สูงสุด", "ATK", "MATK", "ความเร็วตี"].includes(key) ? (100 / Math.min(base.atk, base.matkMax, base.maxHp, base.maxSp)) / 2 + 0.6 : TOL;
        if (Math.abs(readings[key] - want[L - 1]) > tolPct) diffs.push(`${id} Lv${L}: ${name} โค้ด=${readings[key].toFixed(2)} ตาราง=${want[L - 1]}`);
      }
      if (kind === "buff") {
        const st = me.p.fx.find((s: R) => s.kind === id);
        const wantDur = nums(dur)[L - 1];
        if (!st || Math.abs((st.until - NOW) / 1000 - wantDur) > 0.001) diffs.push(`${id} Lv${L}: ระยะเวลา โค้ด=${st ? (st.until - NOW) / 1000 : "ไม่ติด"} ตาราง=${wantDur}`);
      }
    }
    lines.push(`${id.padEnd(14)} ${kind === "passive" ? "พาสซีฟ" : "บัฟ   "} ${perLv}${dur ? " · " + dur : ""}`);
  }
}
// มึน: ระยะเวลาตามระดับ
{
  const d = LEARNABLE.find((x) => x.id === "muay_v1_a2")!, row = csv.find((r) => r[3] === "muay_v1_a2")!;
  const want = nums(row[24]);
  for (const L of [1, 2, 3, 4, 5]) {
    const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay", levels: { muay_v1_a2: L } });
    fixed(me.p);
    const m = addMob(room, O.x + 1, O.y);
    await withRandom(async () => { room.castLearned(me.p, m, d, L, NOW); });
    const st = (m.fx ?? []).find((s: R) => s.kind === "stun");
    if (!st || Math.abs((st.until - NOW) / 1000 - want[L - 1]) > 0.001) diffs.push(`muay_v1_a2 Lv${L}: มึน โค้ด=${st ? (st.until - NOW) / 1000 : "ไม่ติด"} ตาราง=${want[L - 1]}`);
  }
  lines.push(`muay_v1_a2     มึน ${want.join("/")} วิ ตรวจแล้ว`);
}

console.log(lines.join("\n"));
console.log(diffs.length ? `\nต่างจากตาราง ${diffs.length} รายการ:\n- ${diffs.join("\n- ")}` : `\nตรงตาราง skills_table_v1.csv ทั้ง${csv.length} สกิล (ดาเมจ/ฮีลรวม ต่อ SP ต่อวินาทีคูลดาวน์ SP คูลดาวน์ ค่าบัฟ/พาสซีฟทุกระดับ ระยะเวลา มึน)`);
process.exit(diffs.length ? 1 : 0);
