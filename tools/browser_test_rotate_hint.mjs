// เทสต์เบราว์เซอร์ popup หมุนจอ + ป้ายเต็มจอ (rotateHint.ts) บน HUD จริง (หน้า quest-tracker-hud-preview ?touch=1&skillbtn=1)
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5310 · node tools/browser_test_rotate_hint.mjs [พอร์ต=5310]
//   SHOTS=โฟลเดอร์ เก็บภาพหน้าจอ · exit 1 ถ้ามี FAIL
import { openBrowser } from "./cdp.mjs";
const port = process.argv[2] ?? "5310";
const SIZES = [[360, 640], [390, 844], [844, 390], [932, 320]];
const b = await openBrowser(9421, 1366, 768);
let pass = 0, fail = 0;
const ok = (c, m, i) => { if (c) pass++; else { fail++; console.log("  FAIL " + m, i === undefined ? "" : JSON.stringify(i)); } };
const E = (x) => b.eval(x);
const SHOTS = process.env.SHOTS;
// มุมมองสิ่งที่ปุ่มเกมอาจโดนทับ (ตัวควบคุม/เมนู/การ์ด/แชท/สกิล)
const GAME_SEL = ["#joystick", "#attack-btn", "#auto-btn", "#skill-bar .sb-slot", ".sb-potion", ".dash-btn", ".sb-pager", "#minimap-wrap", "#hud-card .hc", "#coin-menu", "#chat-coin", "#chat", "#hud-exp", "#hud-status", "#status-bar", "#menu", "#qbar", ".qstrip", "#qa-track"];
const GEOM = `(() => {
  const vis = (e) => { if (!e || e.hidden) return null; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? [b.left, b.top, b.right, b.bottom] : null; };
  const game = []; for (const s of ${JSON.stringify(GAME_SEL)}) for (const e of document.querySelectorAll(s)) { const r = vis(e); if (r) game.push([s, r]); }
  const q = (s) => document.querySelector(s);
  const card = q('#rh-pop .rh-card');
  return { vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, game,
    pop: vis(q('#rh-pop')), card: vis(card), cardOver: card ? [card.scrollWidth - card.clientWidth, card.scrollHeight - card.clientHeight] : null,
    badge: vis(q('#rh-badge')), go: vis(q('#rh-go')), x: vis(q('#rh-x')), fs: vis(q('#rh-fs')), stay: vis(q('#rh-stay')), tip: vis(q('#rh-pop .rh-tip')), goText: q('#rh-go')?.textContent,
    badgeOver: q('#rh-badge') ? q('#rh-badge').scrollWidth - q('#rh-badge').clientWidth : 0,
    z: ['#rh-pop', '#rh-badge'].map((s) => q(s) && getComputedStyle(q(s)).zIndex) };
})()`;
const hit = (a, c) => a[0] < c[2] - 0.5 && c[0] < a[2] - 0.5 && a[1] < c[3] - 0.5 && c[1] < a[3] - 0.5;
const inView = (r, g) => r[0] >= -0.5 && r[1] >= -0.5 && r[2] <= g.vw + 0.5 && r[3] <= g.vh + 0.5;
/** stub: ผู้เล่นมือถือทั่วไป — Fullscreen API มี (บันทึกการเรียก) · ua/แนวจอปรับตามเคส */
async function load(vw, vh, { touch = 1, extra = "", pre = "" } = {}) {
  await b.call("Emulation.setDeviceMetricsOverride", { width: vw, height: vh, deviceScaleFactor: 1, mobile: !!touch });
  if (b.last) await b.call("Page.removeScriptToEvaluateOnNewDocument", { identifier: b.last });
  b.last = (await b.call("Page.addScriptToEvaluateOnNewDocument", { source: `try{ sessionStorage.clear(); }catch{}; window.__fs=[]; window.__lock=[]; ${pre}` })).identifier;
  await b.goto(`http://localhost:${port}/quest-tracker-hud-preview.html?n=0&static=1&ctl=0&hudbar=1&skillbtn=1&touch=${touch}&skills=0&learn=6${extra}`);
  ok(await b.waitFor("window.__sb && window.__sb.ctrl", 30000), `${vw}×${vh}: หน้าไม่พร้อม`);
  await b.sleep(400);
}
const START = `import('/src/ui/rotateHint.ts').then((m) => { window.__rh = m.startRotateHint(); return !!window.__rh; })`;
const FS_OK = `Element.prototype.requestFullscreen = function () { window.__fs.push('req'); return Promise.resolve(); }; try { Object.defineProperty(screen.orientation, 'lock', { value: (o) => { window.__lock.push(o); return Promise.resolve(); }, configurable: true }); } catch {}`;

for (const [vw, vh] of SIZES) {
  const land = vw > vh, tag = `${vw}×${vh} ${land ? "แนวนอน" : "แนวตั้ง"}`;
  await load(vw, vh, { pre: FS_OK });
  ok(await E(START), `${tag}: เริ่ม rotateHint บนมือถือ`);
  await b.sleep(300);
  const g = await E(GEOM);
  ok(g.sw <= vw && g.sh <= vh + 1, `${tag}: ไม่มีสกรอลล์/ล้นจอ`, { sw: g.sw, sh: g.sh });
  ok(g.z.every((z) => z === "10" || z === null || z === "auto"), `${tag}: ใช้ z-index ของระบบ (--z-popup=10)`, g.z);
  if (!land) {
    ok(!!g.pop && !!g.card && !g.badge, `${tag}: popup แนวตั้งขึ้น ป้ายไม่ขึ้น`, { pop: !!g.pop, badge: !!g.badge });
    ok(g.card && inView(g.card, g), `${tag}: การ์ด popup อยู่ในจอ`, g.card);
    ok(g.cardOver[0] <= 0 && g.cardOver[1] <= 0, `${tag}: ข้อความ/ปุ่มไม่ล้นการ์ด`, g.cardOver);
    for (const [n, r] of [["เข้าโหมดเต็มจอ", g.fs], ["เล่นแนวตั้งต่อ", g.stay]]) {
      ok(!!r && r[3] - r[1] >= 43.5 && inView(r, g), `${tag}: ปุ่ม "${n}" สูง ≥ 44px และอยู่ในจอ`, r);
    }
    if (SHOTS) await b.shot(`${SHOTS}/rotate-popup-${vw}x${vh}.png`);
    // กด "เข้าโหมดเต็มจอ" → requestFullscreen + lock แนวนอน
    await E("document.getElementById('rh-fs').click(); 1"); await b.sleep(250);
    ok((await E("window.__fs.length")) === 1, `${tag}: กดปุ่มแล้วเรียก requestFullscreen`);
    ok((await E("window.__lock[0]")) === "landscape", `${tag}: สำเร็จแล้วลองล็อกแนวนอน`);
    // "เล่นแนวตั้งต่อ" ปิด popup และไม่ขึ้นซ้ำแม้เรียก refresh / resize
    await E("document.getElementById('rh-stay').click(); 1"); await b.sleep(150);
    ok(!(await E(GEOM)).pop, `${tag}: กด "เล่นแนวตั้งต่อ" แล้ว popup หาย`);
    await E("window.__rh.refresh(); dispatchEvent(new Event('resize')); 1"); await b.sleep(150);
    ok(!(await E(GEOM)).pop, `${tag}: ไม่ขึ้นซ้ำ`);
  } else {
    ok(!!g.badge && !g.pop, `${tag}: ป้ายแนวนอนขึ้น popup ไม่ขึ้น`, { pop: !!g.pop, badge: !!g.badge });
    ok(g.badge && inView(g.badge, g), `${tag}: ป้ายอยู่ในจอ`, g.badge);
    ok(g.badgeOver <= 0, `${tag}: ข้อความป้ายไม่ล้น`, g.badgeOver);
    ok(!!g.go && g.go[3] - g.go[1] >= 43.5 && !!g.x && g.x[2] - g.x[0] >= 43.5 && g.x[3] - g.x[1] >= 43.5, `${tag}: ปุ่มป้าย/ปุ่มปิด ≥ 44px`, { go: g.go, x: g.x });
    const bad = g.game.filter(([, r]) => hit(g.badge, r));
    ok(bad.length === 0, `${tag}: ป้ายไม่ทับปุ่มเกม`, { badge: g.badge, bad });
    ok(g.game.length >= 6, `${tag}: HUD จริงโหลดครบ (พบปุ่มเกม ${g.game.length})`, g.game.map((x) => x[0]));
    if (SHOTS) await b.shot(`${SHOTS}/rotate-badge-${vw}x${vh}.png`);
    await E("document.getElementById('rh-go').click(); 1"); await b.sleep(250);
    ok((await E("window.__fs.length")) === 1 && (await E("window.__lock[0]")) === "landscape", `${tag}: กดป้าย → requestFullscreen + ล็อกแนวนอน`);
    // เข้าเต็มจอจริง (fullscreenElement) → ป้ายหายและไม่กลับมา
    await E("Object.defineProperty(document, 'fullscreenElement', { value: document.documentElement, configurable: true }); document.dispatchEvent(new Event('fullscreenchange')); 1"); await b.sleep(150);
    ok(!(await E(GEOM)).badge, `${tag}: เข้าเต็มจอแล้วป้ายหาย`);
    await E("Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true }); document.dispatchEvent(new Event('fullscreenchange')); 1"); await b.sleep(150);
    ok(!(await E(GEOM)).badge, `${tag}: ออกจากเต็มจอแล้วป้ายไม่ขึ้นซ้ำ`);
    // ปิดด้วย ×
    await load(vw, vh, { pre: FS_OK }); await E(START); await b.sleep(250);
    await E("document.getElementById('rh-x').click(); 1"); await b.sleep(150);
    ok(!(await E(GEOM)).badge, `${tag}: กด × แล้วป้ายหาย`);
    await E("window.__rh.refresh(); 1");
    ok(!(await E(GEOM)).badge, `${tag}: ปิดแล้วไม่ขึ้นซ้ำ`);
  }
  // iPhone: ไม่มี Fullscreen API → กดแล้วขึ้นคำแนะนำ (ไม่เงียบ) และไม่ล้นจอ
  const IOS = `Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1' }); delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; try { Object.defineProperty(document, 'fullscreenEnabled', { value: undefined, configurable: true }); } catch {}`;
  await load(vw, vh, { pre: IOS });
  await E(START); await b.sleep(250);
  await E(land ? "document.getElementById('rh-go').click(); 1" : "document.getElementById('rh-fs').click(); 1"); await b.sleep(250);
  const gi = await E(GEOM);
  const TIP = "กดแชร์ แล้วเพิ่มที่หน้าจอโฮม เพื่อเล่นเต็มจอ";
  if (land) {
    ok(gi.goText === TIP, `${tag} iPhone: กดป้ายแล้วขึ้นคำแนะนำ`, gi.goText);
    ok(!!gi.badge && inView(gi.badge, gi) && gi.badgeOver <= 0, `${tag} iPhone: ป้ายคำแนะนำไม่ล้นจอ`, { badge: gi.badge, over: gi.badgeOver });
    ok(gi.x && gi.x[3] - gi.x[1] >= 43.5, `${tag} iPhone: ปุ่มปิดยังกดได้ (ไม่ติดค้าง)`);
    ok(gi.badge && gi.game.filter(([, r]) => hit(gi.badge, r)).length === 0, `${tag} iPhone: ป้ายคำแนะนำไม่ทับปุ่มเกม`, { badge: gi.badge, bad: gi.game.filter(([, r]) => hit(gi.badge, r)).map((x) => x[0]) });
    if (SHOTS) await b.shot(`${SHOTS}/rotate-ios-tip-${vw}x${vh}.png`);
  } else {
    ok(!!gi.tip && (await E("document.querySelector('#rh-pop .rh-tip').textContent")) === TIP, `${tag} iPhone: กดปุ่มแล้วขึ้นคำแนะนำ`);
    ok(gi.cardOver[0] <= 0 && gi.cardOver[1] <= 0 && inView(gi.card, gi), `${tag} iPhone: การ์ดพร้อมคำแนะนำไม่ล้นจอ`, { over: gi.cardOver, card: gi.card });
    ok(!!gi.stay && gi.stay[3] - gi.stay[1] >= 43.5 && inView(gi.stay, gi), `${tag} iPhone: ยังมี "เล่นแนวตั้งต่อ" ให้กด`, gi.stay);
    if (SHOTS) await b.shot(`${SHOTS}/rotate-ios-tip-${vw}x${vh}.png`);
  }
}

// เคสไม่ขึ้น
await load(844, 390, { touch: 0, pre: FS_OK });
ok((await E(START)) === false && !(await E(GEOM)).badge, "PC (เมาส์): ไม่ขึ้น");
await load(844, 390, { pre: FS_OK + `;(() => { const o = matchMedia.bind(window); window.matchMedia = (s) => /display-mode:\\s*standalone/.test(s) ? { matches: true, media: s, addEventListener() {}, removeEventListener() {} } : o(s); })()` });
await E(START); await b.sleep(200);
ok(!(await E(GEOM)).badge, "ติดตั้งแล้ว (standalone) แนวนอน: ไม่ขึ้น");
await load(390, 844, { pre: FS_OK + `;(() => { const o = matchMedia.bind(window); window.matchMedia = (s) => /display-mode:\\s*standalone/.test(s) ? { matches: true, media: s, addEventListener() {}, removeEventListener() {} } : o(s); })()` });
await E(START); await b.sleep(200);
{ const g = await E(GEOM); ok(!!g.pop && !g.fs && !!g.stay, "ติดตั้งแล้ว แนวตั้ง: popup ขึ้นแต่ไม่มีปุ่มเต็มจอ (เหลือ 'เล่นแนวตั้งต่อ')", { pop: !!g.pop, fs: g.fs, stay: !!g.stay }); }
// หมุนจอตอนเปิด popup แล้ว popup หายเอง / หมุนกลับไม่ขึ้นซ้ำ ตามสเปก (ป้ายขึ้นแทน)
await load(390, 844, { pre: FS_OK }); await E(START); await b.sleep(250);
ok(!!(await E(GEOM)).pop, "หมุนจอ: เริ่มแนวตั้ง popup ขึ้น");
await b.call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: true }); await b.sleep(600);
{ const g = await E(GEOM); ok(!g.pop && !!g.badge, "หมุนเป็นแนวนอน: popup หายเอง ป้ายขึ้นแทน", { pop: !!g.pop, badge: !!g.badge }); }
// ?rotatehint=0 ปิดทั้งสองอย่างที่ main.ts (ตรวจเงื่อนไขที่ main ใช้) — ตรวจจากซอร์สในเบราว์เซอร์ผ่าน flag จริง
ok(await E(`import('/src/ui/rotateHintFlag.ts').then((m) => m.rotateHintEnabled('?rotatehint=0') === false && m.rotateHintEnabled('') === true)`), "flag ?rotatehint=0 ปิด · ไม่ใส่ = เปิด");
ok(!b.logs.some((l) => /^EXC/.test(l)), "ไม่มี exception ในหน้า", b.logs.filter((l) => /^EXC/.test(l)).slice(0, 3));
console.log(`\n${fail ? "FAIL" : "PASS"} ${pass}/${pass + fail}`);
b.close();
process.exit(fail ? 1 : 0);
