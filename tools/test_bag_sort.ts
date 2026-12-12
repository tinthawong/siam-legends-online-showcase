// เทสต์เรียงกระเป๋าตามคุณภาพ / อัตโนมัติ
import { cmpAuto, cmpQuality, qualityOf, type SortCell } from "../client/src/ui/bagSort";
import { EQUIP } from "../shared/equipment";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const eq = Object.keys(EQUIP)[0];
const g = (q: number, enhance = 0): SortCell => ({ item: eq, ref: { id: `${q}-${enhance}`, enhance, roll: { q } as never } });
const potion: SortCell = { item: "potion_red", ref: null };
// qualityOf = ลำดับความดี (qRank): ธรรมดา 0 < เขียว(q=4) 1 < ดี(q=1) 2 < ดีเยี่ยม(q=2) 3 < ยอด(q=3) 4
ok(qualityOf(g(3)) === 4 && qualityOf(g(4)) === 1 && qualityOf(g(0)) === 0 && qualityOf(potion) === -1, "คุณภาพ: อุปกรณ์อ่านลำดับจาก roll (เขียวอยู่ระหว่างธรรมดากับดี) · ของอื่น -1");
const byQ = [g(1), g(3), g(2), potion, g(3, 5), g(4)].sort(cmpQuality).map((c) => `${qualityOf(c)}/${c.ref?.enhance ?? "-"}`);
ok(byQ.join() === "4/5,4/0,3/0,2/0,1/0,-1/-", "เรียงคุณภาพสูง→ต่ำ · เท่ากันตีบวกสูงก่อน · ของไม่มีคุณภาพท้ายสุด", byQ);
const auto = [potion, g(1), g(3)].sort(cmpAuto);
ok(auto[0].ref?.roll && qualityOf(auto[0]) === 4 && auto[2] === potion, "อัตโนมัติ: อุปกรณ์ก่อนยา · อุปกรณ์เรียงคุณภาพ", auto.map((c) => c.item + qualityOf(c)));
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
