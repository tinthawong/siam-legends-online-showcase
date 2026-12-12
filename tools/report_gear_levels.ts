// รายงานเทียบสมดุลอุปกรณ์ T1–T10 "เลเวลเดิม → เลเวลที่ใส่ได้ใหม่" (ไม่แก้ข้อมูลใด ๆ · อ่านอย่างเดียว) · รัน: node --no-warnings tools/run_ts.mjs tools/report_gear_levels.ts
import LEVELS from "../shared/data/levels.json";
import { DEF_CAP, MDEF_CAP } from "../shared/equipmentConfig";
import { RAW_STAT_ROWS, pctOfRaw } from "../shared/equipment";
import { relevelRows } from "../shared/gearLevels";
import { SET_OF, wearLevelOf } from "../shared/gearSets";

const NEW = relevelRows(RAW_STAT_ROWS);
const tiers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const baseAtk = (lv: number) => (LEVELS.playerAtk as number[])[lv - 1];
const set = (rows: typeof RAW_STAT_ROWS, t: number, k: "def" | "mdef") => ["armor", "helm", "cloak", "shoes"].reduce((a, p) => a + (rows[t === 1 && p === "helm" ? "straw_hat" : t === 2 && p === "helm" ? "iron_helmet" : `${p}_t${t}`]?.[k] ?? 0), 0);
console.log("| ขั้น | เลเวลที่ใส่ได้ เดิม→ใหม่ | ATK อาวุธ เดิม→ใหม่ | ATK อาวุธ ÷ ATK รวมผู้เล่น (เดิม → ใหม่) | DEF ดิบชุดครบ เดิม→ใหม่ | DEF % เดิม → ใหม่ (เพดาน " + DEF_CAP + ") | MDEF % เดิม → ใหม่ (เพดาน " + MDEF_CAP + ") | โบนัสเซ็ต |");
console.log("|---|---|---|---|---|---|---|---|");
for (const t of tiers) {
  const idO = `wpn_muay_knuckle_t${t}`, o = RAW_STAT_ROWS[idO], n = NEW[idO];
  const lvO = (RAW_STAT_ROWS[`armor_t${t}`]?.level ?? o.level), lvN = wearLevelOf(t)!;
  const rO = o.atk! / baseAtk(o.level), rN = n.atk! / baseAtk(n.level);
  const dO = set(RAW_STAT_ROWS, t, "def"), mO = set(RAW_STAT_ROWS, t, "mdef"), dN = set(NEW, t, "def"), mN = set(NEW, t, "mdef");
  console.log(`| T${t} | ชุด ${lvO} / อาวุธ ${o.level} → ${lvN} | ${o.atk} → ${n.atk} | ${(rO * 100).toFixed(1)}% → ${(rN * 100).toFixed(1)}% | ${dO} → ${dN} (MDEF ${mO} → ${mN}) | ${pctOfRaw(dO, DEF_CAP)}% → ${pctOfRaw(dN, DEF_CAP)}% | ${pctOfRaw(mO, MDEF_CAP)}% → ${pctOfRaw(mN, MDEF_CAP)}% | ${SET_OF(t)?.name} |`);
}
