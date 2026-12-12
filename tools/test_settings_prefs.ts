// เทสต์ตรรกะค่าตั้ง (client/src/ui/devicePrefs.ts): ค่าตั้งต้นตามอุปกรณ์, แยกคีย์มือถือ/คอม, ลดการเคลื่อนไหว, จำหมวด, รีเซ็ต, ค่าเดิมอ่านต่อได้
// จำลอง localStorage / matchMedia / document ด้วยของปลอมใน node (ส่วนที่ต้องมี DOM จริงอยู่ที่หน้า dev /settings-test.html)
// รัน: node tools/run_test_settings_prefs.mjs
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

// ---------- ของปลอม ----------
const store = new Map<string, string>();
const g = globalThis as Record<string, unknown>;
g.localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
};
let coarse = false, reduce = false;
g.matchMedia = (q: string) => ({ matches: q.includes("pointer: coarse") ? coarse : q.includes("prefers-reduced-motion") ? reduce : false });
const classes = new Set<string>();
const els: Record<string, { hidden: boolean }> = { joystick: { hidden: true }, "attack-btn": { hidden: true } };
const cssVars = new Map<string, string>();
g.document = {
  body: { classList: { toggle: (c: string, on: boolean) => { if (on) classes.add(c); else classes.delete(c); }, contains: (c: string) => classes.has(c) } },
  getElementById: (id: string) => els[id] ?? null,
  documentElement: { style: { setProperty: (k: string, v: string) => cssVars.set(k, v), removeProperty: (k: string) => { cssVars.delete(k); } } },
};

const m = await import("../client/src/ui/devicePrefs");
const reset = () => { store.clear(); classes.clear(); cssVars.clear(); coarse = false; reduce = false; els.joystick.hidden = true; els["attack-btn"].hidden = true; };

group("ตรวจจับอุปกรณ์: pointer: coarse = มือถือ ไม่สนขนาดจอ");
reset();
ok(m.detectDevice() === "desktop", "เมาส์ล้วน = desktop");
coarse = true;
ok(m.detectDevice() === "mobile", "จอสัมผัส = mobile (ไม่ดูขนาดจอ แท็บเล็ตจอใหญ่ก็นับ)");

group("ค่าตั้งต้นจอยและปุ่มโจมตี");
reset();
ok(JSON.stringify(m.loadCtl("mobile")) === JSON.stringify({ joy: true, atk: true, op: 100 }), "มือถือ: เปิดทั้งคู่ ทึบ 100");
ok(JSON.stringify(m.loadCtl("desktop")) === JSON.stringify({ joy: false, atk: false, op: 100 }), "คอม: ปิดทั้งคู่ ทึบ 100");
coarse = true;
ok(m.loadCtl().joy === true && m.loadCtl().atk === true, "ไม่ระบุอุปกรณ์ ใช้ตามที่ตรวจได้ (จอสัมผัส = เปิด)");

group("เก็บแยกคีย์ตามอุปกรณ์ + ผู้เล่นเปลี่ยนเองได้เสมอ");
reset();
m.saveCtl({ joy: true, atk: false, op: 60 }, "desktop");
ok(store.has("ctl.desktop") && !store.has("ctl.mobile"), "บันทึกคอมแล้วไม่เขียนคีย์มือถือ");
ok(JSON.stringify(m.loadCtl("desktop")) === JSON.stringify({ joy: true, atk: false, op: 60 }), "อ่านค่าคอมกลับตรง");
ok(JSON.stringify(m.loadCtl("mobile")) === JSON.stringify({ joy: true, atk: true, op: 100 }), "ค่ามือถือไม่โดนผลกระทบ");
m.saveCtl({ joy: false, atk: false, op: 40 }, "mobile");
ok(m.loadCtl("mobile").joy === false && m.loadCtl("desktop").joy === true, "ปิดจอยบนมือถือได้ และไม่กระทบคอม");

group("ค่าเสีย/ไม่ครบ ใช้ค่าตั้งต้นเฉพาะช่องที่เสีย");
reset();
store.set("ctl.desktop", "{ไม่ใช่ json");
ok(JSON.stringify(m.loadCtl("desktop")) === JSON.stringify({ joy: false, atk: false, op: 100 }), "JSON เสีย = ค่าตั้งต้น");
store.set("ctl.mobile", JSON.stringify({ joy: false }));
ok(JSON.stringify(m.loadCtl("mobile")) === JSON.stringify({ joy: false, atk: true, op: 100 }), "ระบุแค่จอย ที่เหลือใช้ค่าตั้งต้นมือถือ");
store.set("ctl.desktop", JSON.stringify({ joy: "yes", atk: 1, op: "x" }));
ok(JSON.stringify(m.loadCtl("desktop")) === JSON.stringify({ joy: false, atk: false, op: 100 }), "ชนิดผิด = ค่าตั้งต้น");
store.set("ctl.desktop", JSON.stringify({ op: 5 }));
ok(m.loadCtl("desktop").op === m.OP_MIN, "ความทึบต่ำกว่าขอบ = หนีบที่ขั้นต่ำ");
store.set("ctl.desktop", JSON.stringify({ op: 900 }));
ok(m.loadCtl("desktop").op === m.OP_MAX, "ความทึบสูงเกิน = หนีบที่ขั้นสูง");

group("applyCtl ใส่ค่าลงหน้าจอ");
reset();
m.applyCtl({ joy: true, atk: false, op: 70 });
ok(els.joystick.hidden === false && els["attack-btn"].hidden === true, "แสดงจอย ซ่อนปุ่มโจมตี");
ok(cssVars.get("--ctl-op") === "0.7", "ตัวแปรความทึบ --ctl-op = 0.7", cssVars.get("--ctl-op"));

group("ลดการเคลื่อนไหว: ค่าที่ตั้งเอง > prefers-reduced-motion ของเครื่อง");
reset();
ok(m.getReduceMotion() === false && m.reduceMotionFollowsSystem() === true, "ไม่ตั้ง + เครื่องไม่ขอ = ปิด (ตามเครื่อง)");
reduce = true;
ok(m.getReduceMotion() === true && m.reduceMotionFollowsSystem() === true, "ไม่ตั้ง + เครื่องขอ = เปิด (ตามเครื่อง)");
m.setReduceMotion(false);
ok(m.getReduceMotion() === false && m.reduceMotionFollowsSystem() === false, "ผู้เล่นตั้งปิดเอง ชนะค่าเครื่อง");
reduce = false; m.setReduceMotion(true);
ok(m.getReduceMotion() === true, "ผู้เล่นตั้งเปิดเอง ชนะค่าเครื่อง");
m.applyReduceMotion();
ok(classes.has("reduce-motion") && m.shakeScale() === 0, "เปิด = คลาส reduce-motion และจอสั่น 0");
m.setReduceMotion(false); m.applyReduceMotion();
ok(!classes.has("reduce-motion") && m.shakeScale() === 1, "ปิด = จอสั่นเต็ม (1)");

group("จำหมวดที่เปิด");
reset();
ok(JSON.stringify(m.loadOpenSections(["play"])) === '["play"]', "ไม่เคยเก็บ = ค่าเริ่มต้น");
m.saveOpenSections(["gfx", "ctl"]);
ok(JSON.stringify(m.loadOpenSections(["play"])) === '["gfx","ctl"]', "เก็บแล้วอ่านกลับ");
m.saveOpenSections([]);
ok(JSON.stringify(m.loadOpenSections(["play"])) === "[]", "ปิดหมดจริง ๆ ไม่ถูกแทนด้วยค่าเริ่มต้น");
store.set("settingsOpen", "ไม่ใช่ json");
ok(JSON.stringify(m.loadOpenSections(["play"])) === '["play"]', "ค่าเสีย = ค่าเริ่มต้น");
store.set("settingsOpen", JSON.stringify(["a", 3, null, "b"]));
ok(JSON.stringify(m.loadOpenSections([])) === '["a","b"]', "กรองเฉพาะข้อความ");

group("ค่าเดิมที่ผู้เล่นเคยบันทึกไม่ถูกแตะ + รีเซ็ต");
reset();
const legacy: Record<string, string> = { fx: "off", bot: '{"on":true,"pct":55}', tone: "soft", vignette: "0", hudLayout: '{"map":"right","menu":"bottom"}', zoomLevel: "1.5" };
for (const [k, v] of Object.entries(legacy)) store.set(k, v);
m.loadCtl("desktop"); m.loadCtl("mobile"); m.getReduceMotion(); m.loadOpenSections(["play"]); m.applyCtl(); m.applyReduceMotion();
ok(Object.entries(legacy).every(([k, v]) => store.get(k) === v), "ฟังก์ชันอ่าน/ใส่ค่าไม่เขียนทับคีย์เดิม");
ok(!store.has("ctl.desktop") && !store.has("ctl.mobile") && !store.has("reduceMotion") && !store.has("settingsOpen"), "การอ่านอย่างเดียวไม่สร้างคีย์ใหม่");
store.set("chatPrefs", '{"fs":2}'); store.set("toneNoticeSeen", "1"); store.set("อื่น", "x");
m.saveCtl({ joy: true, atk: true, op: 80 }, "desktop"); m.setReduceMotion(true); m.saveOpenSections(["play"]);
m.resetAllPrefs();
ok(m.RESET_KEYS.every((k) => !store.has(k)), "รีเซ็ตล้างทุกคีย์ในรายการ", [...store.keys()].join(","));
ok(store.get("chatPrefs") === '{"fs":2}' && store.get("toneNoticeSeen") === "1" && store.get("อื่น") === "x", "ไม่ล้างค่าแชท ตัวจำข้อความแจ้งโทน และคีย์อื่น");
ok(JSON.stringify(m.loadCtl("desktop")) === JSON.stringify({ joy: false, atk: false, op: 100 }), "หลังรีเซ็ตกลับค่าตั้งต้นตามอุปกรณ์");

group("การ์ดข้อมูลตัวละคร: เปิดเป็นค่าตั้งต้น · แยกคีย์ตามอุปกรณ์ · คลาส card-off · รีเซ็ตล้าง");
reset();
ok(m.loadCard("mobile") === true && m.loadCard("desktop") === true, "ค่าตั้งต้น: เปิดทั้งสองอุปกรณ์");
m.saveCard(false, "desktop");
ok(store.get("card.desktop") === "0" && !store.has("card.mobile"), "ปิดบนคอม: เขียนเฉพาะคีย์คอม");
ok(m.loadCard("desktop") === false && m.loadCard("mobile") === true, "อ่านแยกตามอุปกรณ์");
m.applyCard(false); ok(classes.has("card-off"), "ปิด → body.card-off");
m.applyCard(true); ok(!classes.has("card-off"), "เปิด → ถอดคลาส");
store.set("card.mobile", "garbage"); ok(m.loadCard("mobile") === true, "ค่าเสีย → เปิด (ค่าตั้งต้น)");
ok(m.RESET_KEYS.includes("card.mobile") && m.RESET_KEYS.includes("card.desktop"), "รีเซ็ตครอบคลุมคีย์การ์ด");
m.resetAllPrefs(); ok(!store.has("card.desktop") && !store.has("card.mobile"), "รีเซ็ตแล้วคีย์การ์ดหาย");
group("ตำแหน่งมินิแมพ/เมนู (hudLayout): ค่าเริ่มต้น = มินิแมพขวา · ค่าที่เคยเลือกไว้ไม่ถูกเปลี่ยน");
{
  const L = await import("../client/src/ui/layoutPrefs");
  const J = JSON.stringify;
  ok(J(L.parseLayout(null)) === J({ map: "right", menu: "top" }), "ยังไม่เคยตั้ง → มินิแมพขวา เมนูบน");
  ok(J(L.parseLayout('{"map":"left","menu":"top"}')) === J({ map: "left", menu: "top" }), "เคยเลือกซ้าย → ยังซ้าย");
  ok(J(L.parseLayout('{"map":"right","menu":"top"}')) === J({ map: "right", menu: "top" }), "เคยเลือกขวา → ขวา");
  ok(J(L.parseLayout('{"map":"left","menu":"bottom"}')) === J({ map: "left", menu: "bottom" }), "ซ้าย + เมนูล่าง คงเดิม");
  ok(J(L.parseLayout('{"map":"right","menu":"bottom"}')) === J({ map: "right", menu: "bottom" }), "ขวา + เมนูล่าง คงเดิม");
  ok(J(L.parseLayout("not json")) === J({ map: "right", menu: "top" }) && J(L.parseLayout("{}")) === J({ map: "right", menu: "top" }) && J(L.parseLayout('{"map":42}')) === J({ map: "right", menu: "top" }), "ค่าเสีย/ว่าง → ค่าเริ่มต้น");
  ok(J(L.parseLayout('{"menu":"bottom"}')) === J({ map: "right", menu: "bottom" }), "มีเฉพาะเมนู → ยังคงเมนูล่าง มินิแมพใช้ค่าเริ่มต้น");
}
group("localStorage ใช้ไม่ได้ (โหมดส่วนตัว/ปิดที่เก็บ) ต้องไม่ล้ม");
reset();
const bad = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); }, removeItem() { throw new Error("denied"); } };
const saved = g.localStorage; g.localStorage = bad;
let threw = false;
try { m.loadCtl("mobile"); m.saveCtl({ joy: true, atk: true, op: 90 }, "mobile"); m.getReduceMotion(); m.setReduceMotion(true); m.loadOpenSections(["play"]); m.saveOpenSections(["x"]); m.resetAllPrefs(); } catch { threw = true; }
ok(!threw, "อ่าน/เขียน/รีเซ็ตไม่ throw");
ok(JSON.stringify(m.loadCtl("mobile")) === JSON.stringify({ joy: true, atk: true, op: 100 }), "ใช้ค่าตั้งต้นแทน");
g.localStorage = saved;


group("ขนาด UI (ui.mobile / ui.desktop)");
reset();
ok(m.loadUiScale("mobile") === 100 && m.loadUiScale("desktop") === 100, "ค่าตั้งต้น 100%");
m.saveUiScale(85, "mobile");
ok(m.loadUiScale("mobile") === 85 && m.loadUiScale("desktop") === 100, "แยกเก็บตามอุปกรณ์ (มือถือ 85 · คอมไม่โดน)");
m.saveUiScale(500, "mobile"); ok(m.loadUiScale("mobile") === m.UI_MAX, "เกินช่วง = ตัดที่สูงสุด");
m.saveUiScale(1, "mobile"); ok(m.loadUiScale("mobile") === m.UI_MIN, "ต่ำกว่าช่วง = ตัดที่ต่ำสุด");
store.set("ui.mobile", "abc"); ok(m.loadUiScale("mobile") === 100, "ค่าเสีย = ค่าตั้งต้น");
m.applyUiScale(90); ok(cssVars.get("--ui-s") === "0.9" && cssVars.get("--ui-w") === "0.9", "applyUiScale(90) ตั้ง --ui-s = 0.9 และ --ui-w = 0.9");
m.applyUiScale(120); ok(cssVars.get("--ui-s") === "1.2" && cssVars.get("--ui-w") === "1", "applyUiScale(120): หน้าต่างเดิมไม่ขยาย (--ui-w = 1)");
m.applyUiScale(100); ok(!cssVars.has("--ui-s") && !cssVars.has("--ui-w"), "100% = ไม่ตั้งตัวแปรเลย (scale: none → ไม่สร้าง containing block ให้ปุ่มสกิลที่เป็น fixed)");
m.saveUiScale(110, "desktop"); m.resetAllPrefs();
ok(m.loadUiScale("desktop") === 100 && m.RESET_KEYS.includes("ui.mobile") && m.RESET_KEYS.includes("ui.desktop"), "รีเซ็ตล้างขนาด UI ด้วย");


group("CSS ขนาด UI ต้องไม่สร้าง containing block ที่ 100% (บั๊กปุ่มสกิลหาย)");
{
  const { readFileSync } = await import("node:fs");
  const css = readFileSync("client/index.html", "utf8");
  const decls = [...css.matchAll(/(^|[;{\s])scale:\s*([^;}]+)/g)].map((x) => x[2].trim());
  ok(decls.length > 0, "พบกฎ scale ของขนาด UI", decls);
  // ภายหลังมีจอยลอยบนมือถือ (#joystick.float) ตั้ง scale: none ตรง ๆ — none ไม่สร้าง containing block จึงยอมรับ · ห้ามเป็นตัวเลข
  ok(decls.every((d) => /^var\(--ui-[sw], none\)$/.test(d) || d === "none") && decls.some((d) => d.startsWith("var(--ui-")), "ทุก scale ใช้ var(--ui-s|--ui-w, none) หรือ none เท่านั้น (ไม่มีค่าตั้งต้นเป็นตัวเลข เช่น 1)", decls);
  ok(!/#skill-bar[^{]*\{[^}]*scale:/.test(css), "#skill-bar ไม่ถูกใส่ scale (ปุ่มสกิลเป็น position: fixed อยู่ข้างใน)");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
