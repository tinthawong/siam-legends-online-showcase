// เทสต์ชุดสกิลสำเร็จรูป (client/src/ui/skillPresets.ts) · รัน: npx tsx tools/test_skill_presets.ts
import { PRESET_COUNT, activePreset, parsePresets, presetKey, withPreset } from "../client/src/ui/skillPresets";
import { presetLoadout } from "../shared/skillLoadout";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const J = JSON.stringify;

ok(J(parsePresets(null)) === J([null, null, null]), "ว่าง = 3 ชุดว่าง");
ok(J(parsePresets("{bad")) === J([null, null, null]), "JSON เสีย = ว่าง");
ok(J(parsePresets('{"a":1}')) === J([null, null, null]), "ไม่ใช่ array = ว่าง");
ok(J(parsePresets('[["a","b","a",3],[],null,["x"]]')) === J([["a", "b"], null, null]), "ตัดซ้ำ/ไม่ใช่ข้อความ/ชุดเกิน", parsePresets('[["a","b","a",3],[],null,["x"]]'));
ok(parsePresets(J([Array.from({ length: 40 }, (_, i) => `s${i}`)]))[0]!.length === 32, "ไม่เกิน 32");
const p = withPreset(parsePresets(null), 1, ["a", "b"]);
ok(J(p) === J([null, ["a", "b"], null]) && p.length === PRESET_COUNT, "บันทึกชุด 2");
ok(J(withPreset(p, 1, [])) === J([null, null, null]), "บันทึกว่าง = ล้างชุด");
ok(activePreset(p, ["a", "b"]) === 1, "ชุดที่ใช้อยู่");
ok(activePreset(p, ["b", "a"]) === -1, "ลำดับต่าง = ไม่ใช่ชุดเดียวกัน");
ok(activePreset(p, ["a"]) === -1 && activePreset(p, null) === -1, "ไม่ตรง/ไม่มี = -1");
ok(presetKey("mage") === "sk.presets:mage" && presetKey(null) === "sk.presets:none", "แยกตามอาชีพ");

// ชุดเก่ามีสกิลที่ไม่ได้เรียนแล้ว (ผู้เล่นแจ้ง 2026-11-18: รีเซ็ตเปลี่ยนสายเสือ กดชุดเก่า เหลือบัฟ 1 ท่า)
{
  const L = [
    { id: "muay_v1_b1", kind: "buff", tier: 1 }, { id: "muay_tiger_a1", kind: "active", tier: 3 }, { id: "muay_tiger_a2", kind: "active", tier: 3 },
    { id: "muay_tiger_a3", kind: "active", tier: 3 }, { id: "muay_tiger_b1", kind: "buff", tier: 3 }, { id: "muay_v1_p1", kind: "passive", tier: 1 },
  ];
  const r = presetLoadout(["muay_v1_a1", "muay_v1_a2", "muay_v1_b1"], L, "muay");
  ok(r.includes("muay_v1_b1") && ["muay_tiger_a1", "muay_tiger_a2", "muay_tiger_a3", "muay_tiger_b1"].every((x) => r.includes(x)) && !r.includes("muay_v1_a1") && !r.includes("muay_v1_p1"), "ชุดเก่า: ตัดสกิลที่ไม่ได้เรียน + เติมสกิลที่เรียนแล้วลงช่องว่าง", r);
  ok(J(presetLoadout(["muay_tiger_a2", "muay_v1_b1"], L, "muay")) === J(["muay_tiger_a2", "muay_v1_b1"]), "ชุดที่เรียนครบ = ใส่ตามเดิม (ไม่เติมช่องที่ตั้งใจเว้น)");
}

console.log(`skill presets: ${pass} ผ่าน / ${fail} ไม่ผ่าน`);
if (fail) process.exit(1);
