// รันไฟล์ .ts ใน tools/ แบบ bundle ด้วย esbuild แล้วรันด้วย node (ไม่ใช้ wrangler/DB)
// (release/round2: สวิตช์จริงใน shared/*.ts เปิด true หมดแล้ว → รอบ "ปิด" ของเทสต์ต้องใส่ --all-off · --X-flag=on = เปิดเฉพาะตัวนั้นทับ --all-off)
//   --gearset-flag=on|off  สลับ GEAR_SET_ENABLED (เซ็ตอุปกรณ์/ดรอปตามแมพ/ค่าสุ่ม) เฉพาะ bundle นี้ · --all-off ปิดตัวนี้ด้วย
//   --all-off        ปิดสวิตช์ทั้ง 7 ตัว (equip/class/skill/status/sources/friends/ranged) เฉพาะ bundle นี้ = พฤติกรรมก่อนเปิดระบบ
// ใช้: node tools/run_ts.mjs <ไฟล์.ts> [--alias-flag=on] [--class-flag=on] [--skill-flag=on] [--sources-flag=on]
//   --alias-flag=on  สลับ EQUIP_WEARABLE_ENABLED เป็น true เฉพาะ bundle นี้ (ไม่แก้ไฟล์จริง)
//   --skill-flag=on  สลับ SKILL_LEARN_ENABLED เป็น true เฉพาะ bundle นี้ (สกิลที่ต้องเรียน · ต้องมีตาราง character_skills ใน DB ทดสอบ)
//   --status-flag=on สลับ STATUS_EFFECTS_ENABLED เป็น true เฉพาะ bundle นี้ (ระบบสถานะ + สกิลออกฤทธิ์ ขั้น B2)
//   --sources-flag=on สลับ ITEM_SOURCES_ENABLED เป็น true เฉพาะ bundle นี้ (แหล่งได้ของอุปกรณ์ · เปิดระบบอาชีพและอุปกรณ์ฐานให้ด้วย)
//   --ranged-flag=on สลับ RANGED_ENABLED เป็น true เฉพาะ bundle นี้ (ยิงไกล · ต้องใช้คู่ --class-flag=on เพราะระยะยิงผูกกับอาชีพ)
//   --regen-flag=on|off  สลับ MONSTER_REGEN_ENABLED (เลือดมอนฟื้น) เฉพาะ bundle นี้ · ไม่ใส่ = ค่าจริงในไฟล์ (ไม่ผูกกับ --all-off)
//   --tuning-flag=on|off สลับ MONSTER_TUNING_ENABLED (ปรับ HP/EXP มอน) เฉพาะ bundle นี้ · ไม่ใส่ = ค่าจริงในไฟล์
//   --death-flag=on|off  สลบแล้วเลือกกลับเมือง/คืนชีพ (DEATH_REVIVE_ENABLED) เฉพาะ bundle นี้ · ไม่ใส่ = ค่าจริงในไฟล์ (ไม่ผูกกับ --all-off)
//   --loot-flag=on|off   สลับ LOOT_SELL_ENABLED (ขายของมอนแทนดรอปเบี้ย) เฉพาะ bundle นี้ · ไม่ใส่ = ค่าจริงในไฟล์ (false)
//   --questlevel-flag=on|off  สลับ QUEST_LEVEL_REWARD_ENABLED (เควสละ 1 เลเวล) เฉพาะ bundle นี้ · ไม่ใส่ = ค่าจริงในไฟล์ (true)
//   --class-flag=on  สลับ CLASS_SYSTEM_ENABLED เป็น true เฉพาะ bundle นี้ (ระบบอาชีพต้องเปิดอุปกรณ์ฐานด้วย จึงเปิด EQUIP_WEARABLE_ENABLED ให้ด้วย)
import { build } from "esbuild";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const file = process.argv[2];
const has = (a) => process.argv.includes(a);
const allOff = has("--all-off");
const sourcesOn = has("--sources-flag=on");
const classOn = has("--class-flag=on") || sourcesOn;
const equipOn = has("--alias-flag=on") || classOn;
// ค่าที่จะบังคับต่อสวิตช์: true = เปิด · false = ปิด (--all-off) · null = ใช้ค่าจริงในไฟล์
const val = (on) => (on ? true : allOff ? false : null);
/** สวิตช์ของงานปรับมอน (แยกอิสระ ไม่ผูกกับ --all-off): --<ชื่อ>-flag=on|off */
const own = (n) => (has(`--${n}-flag=on`) ? true : has(`--${n}-flag=off`) ? false : null);
const FLAGS = [
  { mod: "muayV2Config", flag: "MUAY_V2_ENABLED", v: own("muayv2") },
  { mod: "gunV2Config", flag: "GUN_V2_ENABLED", v: own("gunv2") },
  { mod: "hermitV2Config", flag: "HERMIT_V2_ENABLED", v: own("hermitv2") },
  { mod: "classPathConfig", flag: "CLASS_PATH_ENABLED", v: own("path") },   // ระบบแยกสายอาชีพ (docs/class-paths.md)
  { mod: "deathConfig", flag: "DEATH_REVIVE_ENABLED", v: own("death") },
  { mod: "monsterRegenConfig", flag: "MONSTER_REGEN_ENABLED", v: own("regen") },
  { mod: "monsterTuningConfig", flag: "MONSTER_TUNING_ENABLED", v: own("tuning") },
  { mod: "lootSellConfig", flag: "LOOT_SELL_ENABLED", v: own("loot") },
  { mod: "gearSetConfig", flag: "GEAR_SET_ENABLED", v: allOff ? false : own("gearset") },   // เซ็ตอุปกรณ์ T1–T10 (เปิดจริงแล้ว) · --all-off หรือ --gearset-flag=off = ตารางอุปกรณ์/ดรอปเดิม (ชุดเทสต์ก่อนมีระบบเซ็ต)
  { mod: "questRewardConfig", flag: "QUEST_LEVEL_REWARD_ENABLED", v: own("questlevel") },
  { mod: "equipmentConfig", flag: "EQUIP_WEARABLE_ENABLED", v: val(equipOn) },
  { mod: "skillConfig", flag: "SKILL_LEARN_ENABLED", v: val(has("--skill-flag=on")) },
  { mod: "effectConfig", flag: "STATUS_EFFECTS_ENABLED", v: val(has("--status-flag=on")) },
  { mod: "sourceConfig", flag: "ITEM_SOURCES_ENABLED", v: val(sourcesOn) },
  { mod: "rangedConfig", flag: "RANGED_ENABLED", v: val(has("--ranged-flag=on")) },
  { mod: "classConfig", flag: "CLASS_SYSTEM_ENABLED", v: val(classOn) },
  { mod: "friendsConfig", flag: "FRIENDS_ENABLED", v: val(false) },
  { mod: "ambientBots", flag: "AMBIENT_BOTS_ENABLED", v: own("ambient") },   // ตัวละครประกอบฉาก (--ambient-flag=on|off)
];
const dir = mkdtempSync(join(tmpdir(), "rt-"));
const out = join(dir, "t.mjs");
/** อ่านไฟล์ config จริง แก้เฉพาะบรรทัดสวิตช์ เขียนไว้ในโฟลเดอร์ชั่วคราว (ค่าอื่นเหมือนเดิม) */
function patched(name, flag, value) {
  const src = readFileSync(resolve(`shared/${name}.ts`), "utf8");
  const re = new RegExp(`${flag}\\s*=\\s*(?:false|true)`);
  if (!re.test(src)) throw new Error(`แก้สวิตช์ไม่สำเร็จ: ไม่พบ ${flag} = false|true`);
  const t = src.replace(re, `${flag} = ${value}`).replace(/from "\.\//g, `from "${resolve("shared").replace(/\\/g, "/")}/`);   // ไฟล์แพตช์อยู่โฟลเดอร์ชั่วคราว: import เพื่อนบ้านต้องชี้กลับ shared/
  const p = join(dir, `${name}.ts`);
  writeFileSync(p, t);
  return p;
}
const plugins = [{
  name: "stubs",
  setup(b) {
    b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: "cf", namespace: "cf-stub" }));
    b.onLoad({ filter: /.*/, namespace: "cf-stub" }, () => ({ contents: "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }", loader: "js" }));
    for (const f of FLAGS) {
      if (f.v === null) continue;
      const p = patched(f.mod, f.flag, f.v);
      b.onResolve({ filter: new RegExp(`${f.mod}$`) }, () => ({ path: p }));
    }
  },
}];
await build({ entryPoints: [file], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error", plugins });
const r = spawnSync(process.execPath, [out], { stdio: "inherit" });
process.exit(r.status ?? 1);
