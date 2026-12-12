// แผนท่าปู่ร้อยพระทุกท่า (ระดับนรก) เป็น JSON สำหรับดูภาพใน GameScene จริง (tools/browser_test_puroi_fx.mjs) · npx tsx tools/gen_puroi_plans.ts > out.json
import { BOSS_CFGS, BOSS_SKILL, PUROI_TIERS, mulberry32, planBossCast } from "../shared/bossSkills";
import { getMap } from "../shared/map";

const gm = getMap("puroi-boss"), cfg = BOSS_CFGS.puroi_hell, bx = 24 * 32 + 16, by = 15 * 32 + 16;
const out: Record<string, unknown> = {};
for (const id of Object.keys(BOSS_SKILL).filter((s) => s.startsWith("pr_"))) {
  const plan = planBossCast(id, { bx, by, tx: 28 * 32 + 16, ty: 20 * 32 + 16, rnd: mulberry32(11), element: "dark", aggro: { x: 28 * 32 + 16, y: 19 * 32 + 16 }, far: { x: 34 * 32 + 16, y: 22 * 32 + 16 },
    walk: (x, y) => gm.isWalkable(Math.floor(x / 32), Math.floor(y / 32)), speed: id === "pr_rage" ? 0.77 : 1, bossMaxHp: PUROI_TIERS.hell.hp, tier: PUROI_TIERS.hell }, cfg);
  out[id] = { name: BOSS_SKILL[id].th, plan };
}
console.log(JSON.stringify(out));
