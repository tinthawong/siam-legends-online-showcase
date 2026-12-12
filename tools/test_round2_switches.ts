// ล็อกค่าสวิตช์ของ release/round2 (เปิดระบบทั้งชุดให้เพื่อนทดสอบ) — แก้ค่าตรงนี้ตั้งใจเท่านั้น · node tools/run_test_round2_switches.mjs
// ชุดเทสต์เดิมที่ตรวจ "ก่อนเปิดระบบ" รันด้วย run_ts.mjs --all-off (แพตช์เป็น false เฉพาะบันเดิล) จึงไม่ชนกับค่าจริงที่นี่
import { readFileSync } from "node:fs";
import { CLASS_ACTIVE, CLASS_FEMALE_CREATE_ENABLED, CLASS_SYSTEM_ENABLED, CLASS_MIN_LEVEL } from "../shared/classConfig";
import { EQUIP_WEARABLE_ENABLED } from "../shared/equipmentConfig";
import { SKILL_LEARN_ENABLED, STARTER_SKILLS_REMOVED_ON_CLASS } from "../shared/skillConfig";
import { STATUS_EFFECTS_ENABLED } from "../shared/effectConfig";
import { BOSS_DROP_SCALE, ITEM_SOURCES_ACTIVE, ITEM_SOURCES_ENABLED } from "../shared/sourceConfig";
import { FRIENDS_ENABLED } from "../shared/friendsConfig";
import { RANGED_ACTIVE, RANGED_ENABLED } from "../shared/rangedConfig";
import { PARTY_ENABLED } from "../shared/chatConfig";
import { MONSTER_REGEN_ENABLED } from "../shared/monsterRegenConfig";
import { LOOT_SELL_ENABLED, LOOT_DROP_CHANCE, MONSTER_MONEY_ENABLED } from "../shared/lootSellConfig";
import { DEATH_REVIVE_ENABLED, DEATH_TOWN_MAP, REVIVE_COST, REVIVE_GRACE_MS } from "../shared/deathConfig";
import { MONSTER_TUNING_ENABLED, HP_SCALE, EXP_SCALE, BOSS_EXP_SCALE } from "../shared/monsterTuningConfig";
import { QUEST_LEVEL_REWARD_ENABLED, QUEST_LEVEL_REWARD_SLACK } from "../shared/questRewardConfig";
import { GEAR_SET_ENABLED } from "../shared/gearSetConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
console.log("• สวิตช์ฝั่ง server ของ release/round2");
ok(EQUIP_WEARABLE_ENABLED === true, "EQUIP_WEARABLE_ENABLED = true");
ok(CLASS_SYSTEM_ENABLED === true, "CLASS_SYSTEM_ENABLED = true");
ok(SKILL_LEARN_ENABLED === true, "SKILL_LEARN_ENABLED = true");
ok(STARTER_SKILLS_REMOVED_ON_CLASS === true, "STARTER_SKILLS_REMOVED_ON_CLASS = true (มีอาชีพแล้ว หมัดรัว/หมัดทองใช้ไม่ได้ · ปิด = เดิมทุกอย่าง)");
ok(STATUS_EFFECTS_ENABLED === true, "STATUS_EFFECTS_ENABLED = true");
ok(ITEM_SOURCES_ENABLED === true, "ITEM_SOURCES_ENABLED = true");
ok(FRIENDS_ENABLED === true, "FRIENDS_ENABLED = true");
ok(RANGED_ENABLED === true, "RANGED_ENABLED = true");
ok(CLASS_FEMALE_CREATE_ENABLED === true, "CLASS_FEMALE_CREATE_ENABLED = true (มีสไปรต์หญิงแล้ว · เปิดเลือกเพศ commit 535a104c 2026-10-15)");
ok(BOSS_DROP_SCALE === 0.05, "BOSS_DROP_SCALE 0.05", BOSS_DROP_SCALE);
ok(PARTY_ENABLED === true, "PARTY_ENABLED = true (ของเดิม)");
ok(MONSTER_REGEN_ENABLED === true, "MONSTER_REGEN_ENABLED = true (เลือดมอนฟื้น · งานปรับมอน ข้อ 1)");
ok(MONSTER_TUNING_ENABLED === true && HP_SCALE === 0.55 && EXP_SCALE === 2 && BOSS_EXP_SCALE === 1.5, "MONSTER_TUNING_ENABLED = true · HP×0.55 · EXP×2 · บอส×1.5 (ลดจาก 2.5 ตามผู้ใช้สั่ง) (งานปรับมอน ข้อ 2)", [HP_SCALE, EXP_SCALE, BOSS_EXP_SCALE]);
ok(MONSTER_MONEY_ENABLED === true, "MONSTER_MONEY_ENABLED = true (ผู้ใช้สั่ง 2026-10-21 เพิ่มเงินดรอปตามมอน คู่กับขายของดรอป · shared/lootSellConfig.ts)");
ok(LOOT_SELL_ENABLED === true && LOOT_DROP_CHANCE === 0.5, "LOOT_SELL_ENABLED = true (เปิดแล้ว · ผู้ใช้สั่ง ขายของมอนให้แม่ค้ายา) · โอกาสดรอปวัตถุดิบ 0.5 (ผู้ใช้สั่ง 2026-10-16)", [LOOT_SELL_ENABLED, LOOT_DROP_CHANCE]);
ok(DEATH_REVIVE_ENABLED === true && REVIVE_COST === 25_000 && REVIVE_GRACE_MS === 3000, "DEATH_REVIVE_ENABLED = true · คืนชีพ 25,000 ทุกเลเวล (2026-10-20) · ป้องกัน 3 วิ (งานระบบตาย)", [DEATH_REVIVE_ENABLED, DEATH_TOWN_MAP, REVIVE_COST]);
ok(CLASS_ACTIVE && ITEM_SOURCES_ACTIVE && RANGED_ACTIVE, "ตัวรวม (CLASS_ACTIVE / ITEM_SOURCES_ACTIVE / RANGED_ACTIVE) ทำงานจริง", { CLASS_ACTIVE, ITEM_SOURCES_ACTIVE, RANGED_ACTIVE });
ok(QUEST_LEVEL_REWARD_ENABLED === true && QUEST_LEVEL_REWARD_SLACK === 2, "QUEST_LEVEL_REWARD_ENABLED = true · SLACK = 2 (เควสให้ +1 เลเวลเมื่อเลเวลไม่เกิน minLevel+2)", [QUEST_LEVEL_REWARD_ENABLED, QUEST_LEVEL_REWARD_SLACK]);
ok(/export const EQUIP_UNLOCK_LEVEL = 5;/.test(readFileSync("client/src/ui/coinMenu.ts", "utf8")), "EQUIP_UNLOCK_LEVEL = 5 (coinMenu.ts · อ่านจากซอร์ส เพราะไฟล์ client แตะ location ตอน import)");
ok(GEAR_SET_ENABLED === true, "GEAR_SET_ENABLED = true (เซ็ตอุปกรณ์ T1–T10/ดรอปตามแมพ/ค่าสุ่ม เปิดจริง · ต้องรัน migration 0020 ก่อน deploy · โค้ดเช็กคอลัมน์ roll เองก่อนอ่าน/เขียน)");
ok(CLASS_MIN_LEVEL === 10, "เลือกอาชีพได้ที่เลเวล 10", CLASS_MIN_LEVEL);
// ฝั่งหน้าเว็บ: รอบ 2 เปิดเป็นค่าเริ่มต้น · ปิดได้ด้วย ?xxx=0 เท่านั้น (ค่าอื่น/ไม่ใส่ = เปิด)
for (const [f, q] of [["partyFlag", "party"], ["hudBarFlag", "hudbar"], ["skillMenuFlag", "skillmenu"], ["tooltipFlag", "tooltip"], ["classFlag", "class"], ["statusFlag", "status"], ["friendsFlag", "friends"], ["friendsUiFlag", "friendsui"], ["rangedFlag", "ranged"], ["deathFlag", "deathui"], ["compactHudFlag", "compacthud"], ["audio/flag", "sound"], ["rotateHintFlag", "rotatehint"], ["skillBtnFlag", "skillbtn"], ["visfixFlag", "visfix"], ["pcBtnFlag", "pcbtn"], ["skillWin2Flag", "skillwin2"]] as const) {
  const src = readFileSync(f.includes("/") ? `client/src/${f}.ts` : `client/src/ui/${f}.ts`, "utf8");
  ok(src.includes(`get("${q}") !== "0"`) && !src.includes(`get("${q}") === "1"`), `${f}: เปิดเป็นค่าเริ่มต้น ปิดด้วย ?${q}=0`);
}
{ const f = readFileSync("client/src/ui/compactHudFlag.ts", "utf8");   // HUD มือถือกะทัดรัด: ตัวตรวจมือถือ (pointer: coarse) · ซูมออก 1 ขั้น (ค่าเดียว) · บังคับบนคอมด้วย hudforce เท่านั้น
  ok(f.includes("detectDevice()") && f.includes("export const COMPACT_ZOOM_OUT = 0.25;") && f.includes("compactHudForce(search)"), "compactHudFlag: ตัวตรวจมือถือ (pointer: coarse) + ซูมออก 0.25 + บังคับด้วย hudforce เท่านั้น"); }
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
