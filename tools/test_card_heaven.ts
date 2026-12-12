// การ์ดมอนแมพสวรรค์ (2026-12-03): มอนธรรมดา 25,000 ตัวต่อใบ (0.004%) · บอสลดสัดส่วนเดียวกัน (0.02%) · แมพอื่นเท่าเดิม
// รัน: node tools/run_ts.mjs tools/test_card_heaven.ts
import { CARD_DROP, CARDS } from "../shared/cardConfig";
import { CARD_HEAVEN_MAPS, CARD_HEAVEN_MAP_NAMES, cardDropAt, cardDropAtMapName } from "../shared/cardHeavenDrop";
import { MAPS } from "../shared/map";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const near = (a: number, b: number) => Math.abs(a - b) < 1e-12;

ok(near(cardDropAt(CARD_DROP.n, "violet-storm"), 1 / 25_000), "มอนธรรมดาแมพสวรรค์ = 1 ใน 25,000", cardDropAt(CARD_DROP.n, "violet-storm"));
ok(near(cardDropAt(CARD_DROP.b, "bamboo-lion"), CARD_DROP.b * 0.4) && near(CARD_DROP.b * 0.4, 0.0002), "บอสแมพสวรรค์ลดสัดส่วนเดียวกัน (0.05% → 0.02%)");
ok(cardDropAt(CARD_DROP.n, "nakhon-suwan") === CARD_DROP.n && cardDropAt(CARD_DROP.b, "ban-pak-ao") === CARD_DROP.b, "แมพอื่นเท่าเดิม");
ok([...CARD_HEAVEN_MAPS].every((m) => !!MAPS[m] && CARD_HEAVEN_MAP_NAMES.has(MAPS[m].name)) && CARD_HEAVEN_MAP_NAMES.size === CARD_HEAVEN_MAPS.size, "รายชื่อแมพ (id/ชื่อไทย) ตรงกัน");
const hc = CARDS.filter((c) => CARD_HEAVEN_MAP_NAMES.has(c.map) && (c.tier === "n" || c.tier === "b"));
ok(hc.length > 0 && hc.every((c) => near(cardDropAtMapName(CARD_DROP[c.tier], c.map), CARD_DROP[c.tier] * 0.4)), "การ์ดแมพสวรรค์ในสมุดแสดงโอกาสใหม่", hc.length);
console.log(`การ์ดแมพสวรรค์: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
