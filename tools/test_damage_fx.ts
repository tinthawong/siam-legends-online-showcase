// เทสต์ตัวเลขดาเมจ/คริติคอลตามดีไซน์ผู้ใช้ (client/src/ui/damageFxConfig.ts) — node tools/run_ts.mjs tools/test_damage_fx.ts
import { MEGA_CRIT_MIN, NUM_KINDS, TY, damageKind } from "../client/src/ui/damageFxConfig";
import { existsSync, readFileSync } from "node:fs";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, i ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

group("ตารางชนิดตัวเลข ตรงกับสเปกในไฟล์ดีไซน์ (ขนาดฟอนต์ · เวลา · จำนวนแฉก · จอสั่น)");
{
  ok(NUM_KINDS.join() === "hit,crit,mega,magic,hurt,hurtcrit,heal,miss", "8 ชนิดครบตามดีไซน์", NUM_KINDS);
  const spec: Record<string, [number, number, number | null, number | null]> = {   // fs, dur, แฉก, shake
    hit: [30, 950, null, null], crit: [44, 1500, 13, 5], mega: [58, 2000, 17, 11], magic: [44, 1500, 12, 4],
    hurt: [32, 1000, null, null], hurtcrit: [44, 1500, 11, 7], heal: [34, 1100, null, null], miss: [26, 950, null, null],
  };
  for (const [k, [fs, dur, n, sh]] of Object.entries(spec)) {
    const T = TY[k as keyof typeof TY];
    ok(T.fs === fs && T.dur === dur && (T.bst?.n ?? null) === n && (T.shake ?? null) === sh, `${k}: ฟอนต์ ${fs}px · ${dur}ms · ${n ?? "ไม่มี"}แฉก · สั่น ${sh ?? "ไม่มี"}`, [T.fs, T.dur, T.bst?.n, T.shake]);
  }
  ok(TY.mega.bst!.rays === true && !TY.crit.bst!.rays, "เฉพาะคริสุดยอดมีรัศมี");
  ok(TY.heal.prefix === "+" && TY.miss.text === "MISS", "ฟื้นพลังมี + · หลบเป็นข้อความ MISS");
  ok(TY.hit.bst === undefined && TY.hurt.bst === undefined && TY.heal.bst === undefined && TY.miss.bst === undefined, "ตี/โดนตี/ฟื้น/หลบ ไม่มีดาว");
  for (const k of NUM_KINDS) { const T = TY[k]; ok(T.fill.length >= 2 && T.fill[0][0] === 0 && T.fill[T.fill.length - 1][0] === 1, `${k}: ไล่สีตัวเลขเริ่ม 0 จบ 1`); }
}

group("เลือกชนิดตัวเลข (damageKind)");
{
  const K = (o: Partial<Parameters<typeof damageKind>[0]>) => damageKind({ victimPlayer: false, crit: false, value: 100, mine: true, ...o });
  ok(K({}) === "hit", "ตีมอนธรรมดา = hit");
  ok(K({ crit: true }) === "crit", "ตีคริ = crit");
  ok(K({ crit: true, magic: true }) === "magic", "สายเวทคริ = magic");
  ok(K({ crit: true, value: MEGA_CRIT_MIN }) === "mega" && K({ crit: true, value: MEGA_CRIT_MIN - 1 }) === "crit", `คริ ≥ ${MEGA_CRIT_MIN.toLocaleString("en-US")} = mega`);
  ok(K({ crit: true, magic: true, value: MEGA_CRIT_MIN * 3 }) === "mega", "คริเวทเกินเกณฑ์ = mega (ทองมาก่อน)");
  ok(K({ crit: false, value: 9_999_999 }) === "hit", "ไม่คริ ค่าสูงแค่ไหนก็ hit (สุดยอดเฉพาะคริ)");
  ok(K({ victimPlayer: true }) === "hurt" && K({ victimPlayer: true, crit: true }) === "hurtcrit", "ผู้เล่นโดนตี = hurt · โดนคริ = hurtcrit");
  ok(K({ mine: false, crit: true, value: 5_000_000 }) === "crit", "ผู้เล่นอื่นคริ = crit ธรรมดา ไม่ถึง mega");
  ok(K({ victimPlayer: true, mine: false, crit: true, magic: true }) === "hurtcrit", "เป้าเป็นผู้เล่น: ชนิดตามโดนตีเสมอ");
}

group("ฟอนต์ตัวเลขอยู่ในเกม");
{
  ok(existsSync("client/public/fonts/LilitaOne-Regular.ttf") && existsSync("client/public/fonts/OFL-lilita-one.txt"), "มีไฟล์ฟอนต์ Lilita One + ไลเซนส์");
  ok(readFileSync("client/public/fonts/typography.css", "utf8").includes("'Lilita One'"), "ประกาศ @font-face แล้ว");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
