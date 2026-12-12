// mutation proof ของ "แหล่งได้ของอุปกรณ์" (ร้านค้า + ดรอป): แก้โค้ด/ข้อมูลจริงทีละจุดให้ผิด แล้วเทสต์ "ต้องไม่ผ่าน" · จบแล้วคืนไฟล์เดิมเสมอ
// node tools/mutation_item_sources.mjs   (รันเทสต์ 2 รอบต่อ 1 จุด ใช้เวลาหลายนาที)
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const SRC = "tools/run_test_sources.mjs", CLS = "tools/run_test_class.mjs";
const M = [
  // [ชื่อ, ไฟล์, ข้อความเดิม, ข้อความผิด, ตัวรัน]
  ["ช่วงเลเวลล่าง: มอนต่ำกว่าได้ของเกินช่วง", "shared/itemSources.ts", "const lo = mobLevel - W.below", "const lo = mobLevel - 99", SRC],
  ["ช่วงเลเวลบน: ได้ของเลเวลสูงเกินช่วง", "shared/itemSources.ts", "hi = mobLevel + W.above", "hi = mobLevel + 999", SRC],
  ["ดรอปอาวุธสายอื่น/ไม่มีอาชีพ", "shared/itemSources.ts", 'if (e.slot === "weapon" && (cls === null || e.cls !== cls)) continue;', "", SRC],
  ["มอนปกติได้ T9 (เพิ่มในตารางของมอนปกติ)", "shared/data/gear_drops.json", '"T8": 0.3 },', '"T8": 0.3, "T9": 0.2 },', SRC],
  ["มอนปกติได้เครื่องประดับเกรดสูง (เพิ่มโอกาสในตารางมอนปกติ)", "shared/itemSources.ts", '      : group === "acc" ? GDROPS.normal.acc :', '      : group === "accHigh" ? 5 : group === "acc" ? GDROPS.normal.acc :', SRC],
  ["โอกาสดรอปเพี้ยน (×10)", "shared/itemSources.ts", "rng() * 100 < g.chance)", "rng() * 100 < g.chance * 10)", SRC],
  ["ราคาไม่ตามเลเวลที่ใส่ได้", "shared/itemSources.ts", "formulaPrice(e.slot, e.level)", "formulaPrice(e.slot, e.level + 15)", SRC],
  ["ซื้ออาวุธสายอื่นได้", "shared/itemSources.ts", "if (row.ownClass !== inp.cls) return", "if (false) return", SRC],
  ["ไม่มีอาชีพซื้ออาวุธได้", "shared/itemSources.ts", 'if (inp.cls === null) return { ok: false, code: "NO_CLASS" };', "", SRC],
  ["ซื้อได้ทั้งที่ไกลร้าน", "shared/itemSources.ts", 'if (!inp.nearNpc(inp.npc)) return { ok: false, code: "TOO_FAR" };', "", SRC],
  ["ซื้อได้ทั้งที่เลเวลไม่ถึงที่ใส่ได้", "shared/itemSources.ts", "if (inp.level < row.minLevel)", "if (false)", SRC],
  ["T1 ขายเลเวลเกินกำหนด", "shared/itemSources.ts", "if (row.maxLevel !== undefined && inp.level > row.maxLevel)", "if (false)", SRC],
  ["ซื้อได้ทั้งที่เงินไม่พอ", "shared/itemSources.ts", "if (inp.money < cost)", "if (false)", SRC],
  ["server ซื้อไม่ใส่ busy (ซื้อซ้อนได้)", "server/src/MapRoom.ts", "    p.shopBusy = reqId;\n    try {", "    try {", SRC],
  ["server ซื้อซ้ำ reqId หักซ้ำ", "server/src/MapRoom.ts", "    if (prev) { this.send(p, prev); return; }                                  // คำขอซ้ำ: ผลเดิม ไม่หักซ้ำ ไม่นับอัตรา\n    if (p.shopBusy)", "    if (p.shopBusy)", SRC],
  ["server ไม่จำกัดอัตราซื้อ", "server/src/MapRoom.ts", "if (times.length >= SHOP_RATE.max) { err(\"RATE_LIMITED\"); return; }\n    times.push(now);\n    const plan = planShopBuyV2", "times.push(now);\n    const plan = planShopBuyV2", SRC],
  ["server แตะหน่วยความจำก่อนบันทึก D1", "server/src/MapRoom.ts", "    p.shopBusy = reqId;\n    try {\n      await this.env.DB.batch(purchaseStatements", "    p.shopBusy = reqId; p.money -= plan.cost;\n    try {\n      await this.env.DB.batch(purchaseStatements", SRC],
  ["buy ยาไม่ตรวจว่าใกล้แม่ค้า", "server/src/MapRoom.ts", "if (!sellers.some((n) => this.nearNpc(p, n)))", "if (false)", SRC],
  ["มอนตายไม่เรียกดรอปอุปกรณ์", "server/src/MapRoom.ts", "if (ITEM_SOURCES_ACTIVE) this.gearDrops(m, plan.sharers, now);", "", SRC],
  ["ดรอปให้เฉพาะคนแรก ไม่แบ่งผู้ร่วม EXP", "server/src/MapRoom.ts", "filter((x) => sharers.includes(x.userId))) {\n      for (const item of rollGearDrops", "filter((x) => x.id === \"p1\")) {\n      for (const item of rollGearDrops", SRC],
  ["กระเป๋าเต็มแล้วของหาย (ไม่หล่นพื้น)", "server/src/MapRoom.ts", "if (this.invLimit !== null && !kinds.has(item) && kinds.size + 1 > this.invLimit) {", "if (false) {", SRC],
  ["ดรอปไม่นับเป็นของบอส", "server/src/MapRoom.ts", "def.boss === true, q.cls ?? null", "false, q.cls ?? null", SRC],
  ["ซื้อไม่หักเงินใน D1", "server/src/sourceStore.ts", 'db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(moneyAfter, userId),', "", SRC],
  ["สวิตช์เริ่มต้นเปิด", "shared/sourceConfig.ts", "export const ITEM_SOURCES_ENABLED = false;", "export const ITEM_SOURCES_ENABLED = true;", SRC],
  ["ข้อมูลร้าน: ราคา T1 เพี้ยน", "shared/data/shop.json", '"fixed": { "armor": 40, "garment": 30, "shoes": 30 }', '"fixed": { "armor": 41, "garment": 30, "shoes": 30 }', SRC],
  ["ข้อมูลร้าน: ขายอาวุธ T2 ทุกสาย", "shared/data/shop.json", '"slots": ["weapon"], "minLevel": "wear", "ownClass": true', '"slots": ["weapon"], "minLevel": "wear"', SRC],
  ["ข้อมูลดรอป: โอกาสบอส T10 เพี้ยน", "shared/data/gear_drops.json", '"T10": 8 }', '"T10": 80 }', SRC],
  ["บอส: ไม่คูณ BOSS_DROP_SCALE", "shared/itemSources.ts", "[group]) * BOSS_DROP_SCALE", "[group])", SRC],
  ["บอส: คูณซ้ำสองครั้ง", "shared/itemSources.ts", "[group]) * BOSS_DROP_SCALE", "[group]) * BOSS_DROP_SCALE * BOSS_DROP_SCALE", SRC],
  ["มอนปกติโดนคูณด้วย", "shared/itemSources.ts", "(GDROPS.normal.chance as Record<string, number>)[group];", "(GDROPS.normal.chance as Record<string, number>)[group] * BOSS_DROP_SCALE;", SRC],
  ["ค่าคงที่ BOSS_DROP_SCALE ผิด (0.1)", "shared/sourceConfig.ts", "BOSS_DROP_SCALE = 0.01;", "BOSS_DROP_SCALE = 0.1;", SRC],
  ["เครื่องประดับเกรดสูงของบอสไม่ถูกคูณ", "shared/itemSources.ts", 'group === "accHigh" ? GDROPS.boss.accHigh.chance :', 'group === "accHigh" ? GDROPS.boss.accHigh.chance / BOSS_DROP_SCALE :', SRC],
  ["เครื่องประดับเกรดสูง: งบเพี้ยน (แนว beads ไม่ใช่ INT)", "tools/gen_equipment_stats.py", '"beads_hi": {"int": 0.6, "mdef": 0.4}', '"beads_hi": {"str": 0.6, "mdef": 0.4}', null],
];

let survived = 0;
for (const [name, file, from0, to0, runner] of M) {
  const orig = readFileSync(file, "utf8");
  const crlf = orig.includes("\r\n"), eol = (t) => (crlf ? t.replace(/\n/g, "\r\n") : t);
  const from = eol(from0), to = eol(to0);
  if (!orig.includes(from)) { console.log(`✗ ${name}: ไม่พบข้อความเดิมใน ${file} (สคริปต์ mutation ล้าสมัย)`); survived++; continue; }
  if (runner === null) {   // ข้อมูลที่สร้างด้วยสคริปต์: รันสร้างใหม่แล้วให้เทสต์ equip_wearable จับ
    const jsonFile = "shared/data/equipment_stats.json", jsonOrig = readFileSync(jsonFile, "utf8");
    try {
      writeFileSync(file, orig.replace(from, to));
      const g = spawnSync("python", ["tools/gen_equipment_stats.py"], { encoding: "utf8" });
      const r = g.status === 0 ? spawnSync(process.execPath, ["tools/run_test_equip_wearable.mjs"], { encoding: "utf8" }) : g;
      const killed = r.status !== 0; if (!killed) survived++;
      console.log(`${killed ? "KILLED  " : "SURVIVED"} ${name}  [${file}]`);
    } finally { writeFileSync(file, orig); writeFileSync(jsonFile, jsonOrig); }
    continue;
  }
  try {
    writeFileSync(file, orig.replace(from, to));
    const r = spawnSync(process.execPath, [runner], { encoding: "utf8" });
    const killed = r.status !== 0;
    if (!killed) survived++;
    console.log(`${killed ? "KILLED  " : "SURVIVED"} ${name}  [${file}]`);
  } finally { writeFileSync(file, orig); }
}
console.log(survived ? `\nมี ${survived} จุดที่เทสต์ไม่จับ` : `\nเทสต์จับได้ครบทั้ง ${M.length} จุด`);
process.exit(survived ? 1 : 0);
