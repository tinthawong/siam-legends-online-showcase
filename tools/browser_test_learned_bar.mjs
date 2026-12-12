// เทสต์เบราว์เซอร์ปุ่มสกิลที่เรียนแล้ว (โมดูลจริง + ตารางสกิลจริง) · ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5240
// node tools/browser_test_learned_bar.mjs <พอร์ต>  · exit 1 ถ้ามี FAIL
import { openBrowser } from "./cdp.mjs";
const port = process.argv[2] ?? "5240";
const b = await openBrowser(9399, 1366, 768);
let pass = 0, fail = 0;
const ok = (c, m, i) => { if (c) pass++; else { fail++; console.log("  FAIL " + m, i === undefined ? "" : JSON.stringify(i)); } };
const E = (x) => b.eval(x);
await b.goto(`http://localhost:${port}/learned-bar-preview.html?cls=muay`);
ok(await b.waitFor("window.__t && window.__t.ready", 30000), "หน้า preview ไม่พร้อม");
const key = (code, k, target = "document.body") => E(`${target}.dispatchEvent(new KeyboardEvent("keydown",{code:${JSON.stringify(code)},key:${JSON.stringify(k)},bubbles:true})); window.__t.state.used.length`);
const used = () => E("window.__t.state.used.slice()");
const ids = await E("window.__t.defs.map(d=>d.id)");
ok((await E("window.__t.buttons().length")) === 0, "ยังไม่ได้เรียน = ไม่มีปุ่ม");
const active = await E("window.__t.defs.filter(d=>d.kind!=='passive').map(d=>d.id)");
const passive = await E("window.__t.defs.filter(d=>d.kind==='passive').map(d=>d.id)");
ok(active.length >= 3, "ตารางสกิล muay มีสกิลใช้งาน ≥ 3", active);
await E(`window.__t.learn(${JSON.stringify(active[0])}, 1); window.__t.learn(${JSON.stringify(active[1])}, 2); 1`);
if (passive.length) await E(`window.__t.learn(${JSON.stringify(passive[0])}, 1)`);
let btns = await E("window.__t.buttons()");
ok(btns.length === 2 && btns[0].id === active[0] && btns[0].key === "3" && btns[1].key === "4", "เรียน 2 สกิล → 2 ปุ่ม คีย์ 3,4 (1,2 เป็นสกิลเริ่มต้น) · แพสซีฟไม่เป็นปุ่ม", btns);
// กดคีย์ด้วย e.code (แป้นไทยให้ key เป็นอักษรไทย)
await key("Digit3", "ๅ");
ok(JSON.stringify(await used()) === JSON.stringify([active[0]]), "Digit3 (แป้นไทย) → ใช้สกิลแรก", await used());
await key("Numpad4", "4");
ok((await used()).length === 2 && (await used())[1] === active[1], "Numpad4 → ใช้สกิลที่สอง");
await key("Digit5", "5");
ok((await used()).length === 2, "ช่องว่าง (คีย์ 5) ไม่ทำอะไร");
await key("Digit1", "1");
ok((await used()).length === 2, "คีย์ 1 เป็นของสกิลเริ่มต้น ไม่ใช่ของแถบนี้");
// พิมพ์อยู่ในช่องข้อความ = ไม่ใช้
await E(`document.getElementById("chat-input").focus()`);
await key("Digit3", "3", `document.getElementById("chat-input")`);
ok((await used()).length === 2, "พิมพ์ในช่องข้อความ → ไม่ใช้สกิล");
// SP ไม่พอ = ไม่ส่ง · ไม่เริ่มวงคูลดาวน์
const spNeed = await E(`window.__t.defs.find(d=>d.id===${JSON.stringify(active[0])}).sp ?? 0`);
await E(`window.__t.state.sp = ${Math.max(0, spNeed - 1)}; window.__t.state.used.length = 0; 1`);
await new Promise((r) => setTimeout(r, 300));
btns = await E("window.__t.buttons()");
ok(spNeed === 0 || btns[0].nosp === true, "SP ไม่พอ → ปุ่มจาง (nosp)", btns[0]);
await key("Digit3", "3");
ok(spNeed === 0 ? true : (await used()).length === 0, "SP ไม่พอ → ไม่ส่ง", await used());
await E(`window.__t.state.sp = 100; 1`);
// คูลดาวน์: เริ่มเมื่อ server ยืนยัน (onCast) เท่านั้น
await key("Digit3", "3");
await E("window.__t.state.used.length = 0; 1");
ok((await E(`window.__t.bar.onCast(${JSON.stringify(active[0])})`)) === true, "onCast ของสกิลที่เรียน = รับ");
ok((await E(`window.__t.bar.onCast("ไม่มีสกิลนี้")`)) === false, "onCast ของสกิลที่ไม่ได้เรียน = ไม่รับ");
const cdMs = await E(`Math.round((window.__t.defs.find(d=>d.id===${JSON.stringify(active[0])}).cooldownSec ?? 0) * 1000)`);
await key("Digit3", "3");
ok(cdMs === 0 || (await used()).length === 0, "คูลดาวน์ → ไม่ส่งซ้ำ", await used());
await E(`window.__t.state.t += ${cdMs + 50}; 1`);
await key("Digit3", "3");
ok((await used()).length === 1, "ครบคูลดาวน์ → ส่งได้อีก", await used());
// แบ่งหน้า (วงมือถือ 4 ปุ่ม/หน้า): เรียนครบแล้วมีปุ่มสลับหน้า
await b.goto(`http://localhost:${port}/learned-bar-preview.html?cls=muay&per=2`);
await b.waitFor("window.__t && window.__t.ready", 30000);
for (const id of active.slice(0, 3)) await E(`window.__t.learn(${JSON.stringify(id)}, 1)`);
btns = await E("window.__t.buttons()");
ok(btns.length === 2 && (await E("window.__t.pager()")) === "1/2", "3 สกิล / 2 ต่อหน้า → หน้า 1 มี 2 ปุ่ม + ปุ่มสลับหน้า 1/2", { btns, pager: await E("window.__t.pager()") });
await E(`document.querySelector("#skill-bar .learned-pager").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))`);
btns = await E("window.__t.buttons()");
ok(btns.length === 1 && btns[0].id === active[2] && btns[0].key === "3" && (await E("window.__t.pager()")) === "2/2", "กดสลับหน้า → หน้า 2 มีสกิลที่ 3 คีย์ 3", btns);
const errs = b.logs.filter((l) => !/Failed to load resource|favicon/.test(l));
ok(errs.length === 0, "console error", errs.slice(0, 3));
b.close();
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
