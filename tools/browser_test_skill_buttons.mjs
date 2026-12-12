// เทสต์เบราว์เซอร์ปุ่มสกิลชุดใหม่ (?skillbtn=1) บน HUD จริง (หน้า quest-tracker-hud-preview) · ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5199
//   node tools/browser_test_skill_buttons.mjs [พอร์ต=5199]  · SHOTS=โฟลเดอร์ เก็บภาพหน้าจอ · ONLY=390x844,... · exit 1 ถ้ามี FAIL
import { openBrowser } from "./cdp.mjs";
const port = process.argv[2] ?? "5199";
const SIZES = [[390, 844, 1], [412, 915, 1], [360, 640, 1], [844, 390, 1], [1366, 768, 0]];
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const b = await openBrowser(9402, 1366, 768);
let pass = 0, fail = 0, skip = 0;
const ok = (c, m, i) => { if (c) pass++; else { fail++; console.log("  FAIL " + m, i === undefined ? "" : JSON.stringify(i)); } };
const E = (x) => b.eval(x);
// ปุ่มเป็นวงกลม: ชนกันเมื่อระยะศูนย์กลาง < ผลรวมรัศมี · วงกลมกับสี่เหลี่ยม = จุดใกล้สุดบนสี่เหลี่ยม · ปุ่มโจมตี (ภาพกลม) นับเป็นวงกลมเส้นผ่านศูนย์กลาง = ความกว้างกล่อง
const circ = (r) => ({ cx: (r[0] + r[2]) / 2, cy: (r[1] + r[3]) / 2, rad: (r[2] - r[0]) / 2 });
const inter = (a, c, aRect = false, cRect = false) => {
  if (aRect && cRect) return a[0] < c[2] - 0.5 && c[0] < a[2] - 0.5 && a[1] < c[3] - 0.5 && c[1] < a[3] - 0.5;
  if (!aRect && !cRect) { const x = circ(a), y = circ(c); return Math.hypot(x.cx - y.cx, x.cy - y.cy) < x.rad + y.rad - 0.5; }
  const [k, rc] = aRect ? [circ(c), a] : [circ(a), c];
  const nx = Math.max(rc[0], Math.min(k.cx, rc[2])), ny = Math.max(rc[1], Math.min(k.cy, rc[3]));
  return Math.hypot(k.cx - nx, k.cy - ny) < k.rad - 0.5;
};
const GEOM = `(() => { const r = (e) => { if (!e || e.hidden) return null; const cs = getComputedStyle(e); if (cs.display==='none'||cs.visibility==='hidden') return null; const b = e.getBoundingClientRect(); return b.width>0&&b.height>0?[b.left,b.top,b.right,b.bottom]:null; };
 const q = (s) => document.querySelector(s);
 return { vw: innerWidth, vh: innerHeight,
  slots: [...document.querySelectorAll('#skill-bar .sb-slot')].map(e => ({ r: r(e), empty: e.classList.contains('empty'), id: e.dataset.skill })),
  pager: r(q('.sb-pager')), potion: r(q('.sb-potion')), dash: r(q('.dash-btn')), auto: r(q('#auto-btn')), attack: r(q('#attack-btn')),
  others: Object.fromEntries([['minimap','#minimap-wrap'],['card','#hud-card .hc'],['coin','#coin-menu'],['chatCoin','#chat-coin'],['chat','#chat'],['joystick','#joystick'],['exp','#hud-exp'],['hudStatus','#hud-status']].map(([k,s]) => [k, r(q(s))])) }; })()`;
async function load(vw, vh, touch, extra = "") {
  await b.call("Emulation.setDeviceMetricsOverride", { width: vw, height: vh, deviceScaleFactor: 1, mobile: !!touch });
  await b.goto(`http://localhost:${port}/quest-tracker-hud-preview.html?n=0&static=1&ctl=0&hudbar=1&skillbtn=1&touch=${touch}&skills=0${extra}`);
  ok(await b.waitFor("window.__sb && window.__sb.ctrl", 30000), `${vw}×${vh}: หน้าไม่พร้อม`);
  await b.sleep(500);
}
for (const [vw, vh, touch] of SIZES) {
  if (ONLY && !ONLY.includes(`${vw}x${vh}`)) continue;
  const tag = `${vw}×${vh}${touch ? " มือถือ" : " คอม"}`;
  const per = touch ? 4 : 8;
  for (const learn of [0, 3, 6]) {
    await load(vw, vh, touch, `&learn=${learn}`);
    const g = await E(GEOM);
    ok(g.slots.length === per, `${tag} learn=${learn}: ช่องสกิล ${per} ช่อง`, g.slots.length);
    const items = [...g.slots.map((s, i) => [`slot${i}`, s.r]), ["pager", g.pager], ["potion", g.potion], ["dash", g.dash]];
    if (touch) items.push(["auto", g.auto]); else items.push(["attack", g.attack]);
    const total = 2 + learn;
    ok(!!g.potion && !!g.dash, `${tag} learn=${learn}: มีปุ่มยาและแดช`);
    ok(touch ? !!g.auto : !!g.attack, `${tag} learn=${learn}: มี ${touch ? "AUTO" : "ปุ่มโจมตี"}`);
    ok((total > per) === !!g.pager, `${tag} learn=${learn}: ปุ่มสลับหน้า ${total > per ? "ต้องมี" : "ต้องไม่มี"}`, { total, per, pager: g.pager });
    for (const [n, r] of items) {
      if (!r) continue;
      ok(r[2] - r[0] >= 43.5 && r[3] - r[1] >= 43.5, `${tag} learn=${learn}: ${n} ขนาดแตะ ≥ 44px`, r);
      ok(r[0] >= 0 && r[1] >= 0 && r[2] <= vw && r[3] <= vh, `${tag} learn=${learn}: ${n} อยู่ในจอ`, r);
      for (const [k, o] of Object.entries(g.others)) if (o && !(k === "exp" && !touch)) ok(!inter(r, o, false, true), `${tag} learn=${learn}: ${n} ไม่ทับ ${k}`, { [n]: r, [k]: o });
      if (touch && g.attack && n !== "attack") ok(!inter(r, g.attack), `${tag} learn=${learn}: ${n} ไม่ทับปุ่มโจมตี`, { [n]: r, atk: g.attack });
    }
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) { const a = items[i], c = items[j]; if (a[1] && c[1]) ok(!inter(a[1], c[1]), `${tag} learn=${learn}: ${a[0]} ไม่ทับ ${c[0]}`, { a: a[1], c: c[1] }); }
    if (process.env.SHOTS && learn === 6) await b.shot(`${process.env.SHOTS}/${vw}x${vh}.png`);
    if (touch && learn === 0) {
      const D = g.attack[2] - g.attack[0];
      const plan = await E("window.__sb.ctrl.plan().map(p => ({id:p.id,moved:p.moved,shrunk:p.shrunk,failed:p.failed,size:Math.round(p.size)}))");
      ok(!plan.some((p) => p.failed), `${tag}: ไม่มีปุ่มที่หาที่ว่างไม่ได้`, plan);
      console.log(`  INFO ${tag} D=${D.toFixed(0)} ปุ่มที่ถูกเลื่อน/ลด: ${JSON.stringify(plan.filter((p) => p.moved || p.shrunk).map((p) => p.id + (p.shrunk ? "(ลด" + p.size + ")" : "")))}`);
    }
  }
  // รูปลักษณ์ + ตำแหน่งตามภาพอ้างอิง (out-Portrait / out-Main) + ชิ้นส่วน ui-kit
  await load(vw, vh, touch, "&learn=6&sp=100&hp=0.5&inv=5");
  const bgs = await E(`(() => { const u = (e) => e ? getComputedStyle(e).backgroundImage : ''; const q = (s) => document.querySelector(s); return { slot: u(q('.sb-slot:not(.empty)')), potion: u(q('.sb-potion')), dash: u(q('.dash-btn')), attack: u(q('#attack-btn')), potions: document.querySelectorAll('.sb-potion').length }; })()`);
  ok(bgs.potions === 2, `${tag}: มีปุ่มยา 2 ปุ่ม (ยาเลือด + ยาฟ้า)`, bgs.potions);
  ok(/kit-ring-attack/.test(bgs.attack), `${tag}: ปุ่มโจมตีใช้วงแหวนแดงจากชุด`, bgs.attack);
  ok(touch ? /kit-orb-blue/.test(bgs.slot) && /kit-orb-blue/.test(bgs.dash) && /kit-orb-blue/.test(bgs.potion) : /kit-slot/.test(bgs.slot) && /kit-slot/.test(bgs.potion) && /kit-slot/.test(bgs.dash), `${tag}: พื้นปุ่ม ${touch ? "ลูกแก้วน้ำเงิน" : "ช่องมุมทอง"}`, bgs);
  if (touch) {
    await E("window.__sb.st.sp = 0; 1"); await b.sleep(300);
    ok(/kit-orb-red/.test(await E("getComputedStyle(document.querySelector('.sb-slot:not(.empty)')).backgroundImage")), `${tag}: SP ไม่พอ → ลูกแก้วแดง`);
    await E("window.__sb.st.sp = 100; 1"); await b.sleep(300);
    const g = await E(GEOM); const D = g.attack[2] - g.attack[0], A = circ(g.attack);
    const plan = await E("window.__sb.ctrl.plan().map(p => ({id:p.id,moved:p.moved,shrunk:p.shrunk,size:p.size,cx:p.cx,cy:p.cy}))");
    const sk = plan.find((p) => p.id === "s0");
    ok(Math.abs(sk.size - Math.max(44, 0.44 * D)) < 2.5, `${tag}: สกิลขนาด 0.44D (ขั้นต่ำ 44)`, { size: sk.size, D });
    // R = 0.98D เมื่อมีที่พอ · จอเล็กที่สกิลถูกบังคับ ≥ 44px (0.44D < 44) ขยาย R เพื่อไม่ให้ป้าย SP ชนกรอบทองปุ่มข้างเคียง (ห้ามเล็กกว่า 0.98D)
    const R = A.cx - sk.cx;
    ok(!sk.moved ? R >= 0.98 * D - 1.5 : true, `${tag}: R ≥ 0.98D`, { R, D });
    if (0.44 * D >= 44) ok(Math.abs(R - 0.98 * D) < 1.5 || sk.moved, `${tag}: D ใหญ่พอ → R = 0.98D พอดี`, { R, D });
    for (const [i, deg] of [0, 36, 72, 108].entries()) {
      const p = plan.find((x) => x.id === `s${i}`), t = (deg * Math.PI) / 180;
      if (!p.moved) ok(Math.hypot(p.cx - (A.cx - R * Math.cos(t)), p.cy - (A.cy - R * Math.sin(t))) < 1.5, `${tag}: สกิล ${i + 1} อยู่มุม ${deg}° รัศมี R`, p);
      else console.log(`  INFO ${tag}: สกิล ${i + 1} ถูกเลื่อนเพราะชนสิ่งอื่น`);
    }
    for (const [id, dx, dy, k] of [["dash", -1.22, 0.52, 0.41], ["potion", -0.24, -1.52, 0.41]]) {
      const p = plan.find((x) => x.id === id);
      if (!p.moved && !p.shrunk) ok(Math.hypot(p.cx - (A.cx + dx * D), p.cy - (A.cy + dy * D)) < 1.5 && Math.abs(p.size - Math.max(44, k * D)) < 2.5, `${tag}: ${id} อยู่ (${dx}D, ${dy}D) ขนาด ${k}D`, { p, D });
    }
    // ป้ายต้นทุน SP (เล็ก ≈11px ใต้ปุ่ม) ต้องไม่ชนปุ่มอื่น/กรอบทองของปุ่มข้างเคียง และอยู่ในจอ
    const labs = await E(`[...document.querySelectorAll('.sb-slot:not(.empty)')].map((e, i) => { const l = e.querySelector('.sp'); if (!l) return null; const r = l.getBoundingClientRect(), cs = getComputedStyle(l); return { i, r: [r.left, r.top, r.right, r.bottom], fs: parseFloat(cs.fontSize), vis: cs.display !== 'none' }; })`);
    const all = [...g.slots.map((s, i) => ({ n: "slot" + i, r: s.r })), { n: "potion", r: g.potion }, { n: "dash", r: g.dash }, { n: "auto", r: g.auto }, { n: "attack", r: g.attack }, { n: "pager", r: g.pager }];
    for (const l of labs) {
      if (!l) continue;
      ok(l.vis && l.fs <= 12, `${tag}: ป้าย SP ช่อง ${l.i + 1} เล็ก (≤12px) และแสดงอยู่`, l);
      ok(l.r[0] >= 0 && l.r[2] <= vw && l.r[3] <= vh, `${tag}: ป้าย SP ช่อง ${l.i + 1} อยู่ในจอ`, l.r);
      for (const o of all) if (o.r && o.n !== "slot" + l.i) ok(!inter(l.r, o.r, true, false), `${tag}: ป้าย SP ช่อง ${l.i + 1} ไม่ชน ${o.n}`, { l: l.r, o });
    }
  } else {
    await E("window.__sb.ctrl.showTipFor('#attack-btn'); 1"); await b.sleep(150);
    const tp = await E(`(() => { const t = document.getElementById('sb-tip'); if (!t || t.hidden) return null; const r = t.getBoundingClientRect(); return { r: [r.left, r.top, r.right, r.bottom], text: t.textContent }; })()`);
    const g = await E(GEOM);
    ok(!!tp, `${tag}: มีทูลทิป`);
    if (tp) {
      ok(tp.text.includes("กดค้าง = โจมตีต่อเนื่อง ใช้คู่กับคลิกเมาส์เพื่อเดินถอย"), `${tag}: ทูลทิป Space ตามข้อความที่กำหนด`, tp.text);
      ok(!/WASD|เดินด้วยคีย์/.test(tp.text), `${tag}: ทูลทิปไม่พูดถึง WASD`);
      const btns = [...g.slots.map((s) => s.r), g.potion, g.dash, g.attack];
      ok(btns.every((r) => !inter(tp.r, r, true, true)), `${tag}: ทูลทิปไม่ทับปุ่มใด ๆ`, { tip: tp.r });
      ok(tp.r[3] <= Math.min(...btns.map((r) => r[1])) + 0.5, `${tag}: ทูลทิปอยู่เหนือแถบทั้งแถว`, { tip: tp.r });
      ok(tp.r[0] >= 0 && tp.r[2] <= vw && tp.r[1] >= 0, `${tag}: ทูลทิปอยู่ในจอ`, tp.r);
    }
    for (const sel of ["#skill-bar .sb-slot", ".sb-potion", ".dash-btn"]) {
      await E(`window.__sb.ctrl.showTipFor(${JSON.stringify(sel)}); 1`); await b.sleep(100);
      const t2 = await E(`(() => { const r = document.getElementById('sb-tip').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()`);
      ok([...g.slots.map((s) => s.r), g.potion, g.dash, g.attack].every((r) => !inter(t2, r, true, true)), `${tag}: ทูลทิป ${sel} ไม่ทับปุ่ม`, t2);
    }
    // ลำดับแถบ: 8 ช่อง → ยา (Q) → แดช (Shift) → โจมตี (Space) ขวาสุด
    const xs = [g.slots[7].r[2], g.potion[0], g.potion[2], g.dash[0], g.dash[2], g.attack[0]];
    ok(xs.every((x, i) => i === 0 || x >= xs[i - 1] - 0.5) && g.potion[0] - g.slots[7].r[2] > g.slots[1].r[0] - g.slots[0].r[2] + 4, `${tag}: ลำดับ ช่อง1-8 · ช่องว่าง · ยา · แดช · โจมตี และช่องว่างก่อนยากว้างกว่าช่องว่างระหว่างช่อง`, xs);
  }
  // สถานะปุ่ม + สลับหน้า + คีย์ลัด
  await load(vw, vh, touch, "&learn=6&sp=100&hp=0.5&inv=5");
  const tid = (i) => E(`document.querySelectorAll('#skill-bar .sb-slot')[${i}]?.dataset.skill ?? null`);
  const cls = (i) => E(`document.querySelectorAll('#skill-bar .sb-slot')[${i}]?.className ?? ''`);
  const down = (sel) => E(`document.querySelector(${JSON.stringify(sel)}).dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true})); window.__sb.st.sent.slice()`);
  let sent = await down("#skill-bar .sb-slot");
  ok(sent.length === 1 && sent[0].startsWith("s:"), `${tag}: กดช่อง 1 → ส่งสกิลเริ่มต้น`, sent);
  ok((await cls(0)).includes("sel"), `${tag}: หลังกด = เลือกอยู่ (แสงทอง)`);
  await E("window.__sb.ctrl.onCast(document.querySelector('#skill-bar .sb-slot').dataset.skill)");
  await b.sleep(300);
  ok((await cls(0)).includes("oncd") && (await E("document.querySelector('#skill-bar .sb-slot .cdt').textContent")) !== "", `${tag}: คูลดาวน์ = ทับมืดพร้อมเลขวินาที`);
  sent = await down("#skill-bar .sb-slot");
  ok(sent.length === 1, `${tag}: ระหว่างคูลดาวน์กดแล้วไม่ส่ง`, sent);
  await E("window.__sb.st.sp = 0"); await b.sleep(300);
  ok((await cls(1)).includes("nosp"), `${tag}: SP ไม่พอ → กรอบแดง (nosp)`);
  sent = await E(`document.querySelectorAll('#skill-bar .sb-slot')[1].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true})); window.__sb.st.sent.slice()`);
  ok(sent.length === 1, `${tag}: SP ไม่พอกดแล้วไม่ส่ง`, sent);
  await E("window.__sb.st.sp = 100"); await b.sleep(300);
  // ยา
  const p1 = await down(".sb-potion");
  ok(p1.includes("p:potion_red"), `${tag}: กดปุ่มยา → ส่ง use potion_red`, p1);
  const p2 = await down(".sb-potion");
  ok(p2.filter((x) => x === "p:potion_red").length === 1, `${tag}: ยาอยู่ในคูลดาวน์ → ไม่ส่งซ้ำ`, p2);
  await E("window.__sb.st.t += 5000"); await b.sleep(300);
  await E("window.__sb.st.hp = 1"); await b.sleep(300);
  const p3 = await down(".sb-potion");
  ok(p3.filter((x) => x === "p:potion_red").length === 1, `${tag}: เลือดเต็ม → ไม่ส่ง`, p3);
  await E("window.__sb.st.hp = 0.5; window.__sb.st.inv = 0"); await b.sleep(300);
  const p4 = await down(".sb-potion");
  ok(p4.filter((x) => x === "p:potion_red").length === 1 && (await E("document.querySelector('.sb-potion .pcount').textContent")) === "0", `${tag}: ยาหมด → ไม่ส่ง และแสดง 0`, p4);
  if (touch) {
    const first = await tid(0);
    await E("document.querySelector('.sb-pager').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}))");
    await b.sleep(200);
    const second = await tid(0);
    ok(second && second !== first && (await E("document.querySelector('.sb-pager .pg').textContent")) === "2/2", `${tag}: สลับหน้า → หน้า 2 (สกิลที่ 5)`, { first, second });
    await E("document.querySelector('.sb-pager').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}))"); await b.sleep(200);
    ok((await tid(0)) === first, `${tag}: สลับกลับหน้า 1`);
  } else { skip++; console.log(`  SKIP ${tag}: สลับหน้าบนคอม (8 สกิลพอดี 1 หน้า)`); }
  if (!touch) {
    await E("window.__sb.st.inv = 5; window.__sb.st.hp = 0.5; 1");
    const key = (code, type = "keydown") => E(`document.body.dispatchEvent(new KeyboardEvent(${JSON.stringify(type)},{code:${JSON.stringify(code)},key:'x',bubbles:true})); 1`);
    for (let n = 1; n <= 8; n++) {
      await E("window.__sb.st.sent.length = 0; window.__sb.st.t += 100000; 1"); await b.sleep(220);
      const want = await tid(n - 1);
      await key(`Digit${n}`);
      const s = await E("window.__sb.st.sent.slice()");
      ok(want ? s.length === 1 && s[0].slice(2) === want : s.length === 0, `${tag}: คีย์ ${n} → ช่อง ${n}`, { want, s });
    }
    await E("window.__sb.st.sent.length = 0; window.__sb.st.t += 100000; 1"); await b.sleep(220);
    await key("KeyQ");
    ok((await E("window.__sb.st.sent.slice()")).includes("p:potion_red"), `${tag}: คีย์ Q → ยาเลือด`);
    await E("window.__sb.st.dashed = 0; 1");
    await key("ShiftLeft");
    ok((await E("window.__sb.st.dashed")) === 1, `${tag}: Shift → แดช`);
    await key("Space");
    ok((await E("window.__sb.st.dashed")) === 1, `${tag}: Space ไม่แดชแล้ว`);
    ok((await E("window.__sb.st.attacks")) >= 1, `${tag}: Space → โจมตี`);
    const a0 = await E("window.__sb.st.attacks"); await b.sleep(1100);
    const a1 = await E("window.__sb.st.attacks");
    ok(a1 - a0 >= 2, `${tag}: Space ค้าง → ตีต่อเนื่อง`, { a0, a1 });
    await key("Space", "keyup"); await b.sleep(100);
    const a2 = await E("window.__sb.st.attacks"); await b.sleep(1000);
    ok((await E("window.__sb.st.attacks")) === a2, `${tag}: ปล่อย Space → หยุดตี`);
    const lab = await E("[document.querySelector('.dash-btn .key')?.textContent, document.querySelector('#attack-btn .key')?.textContent, !document.getElementById('attack-btn').hidden]");
    ok(lab[0] === "Shift" && lab[1] === "Space" && lab[2] === true, `${tag}: ป้ายคีย์ Shift / Space และปุ่มโจมตีแสดงอยู่`, lab);
    await E("document.body.insertAdjacentHTML('beforeend','<input id=ti>'); document.getElementById('ti').focus(); window.__sb.st.attacks=0; 1");
    await E(`document.getElementById('ti').dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true})); 1`);
    ok((await E("window.__sb.st.attacks")) === 0, `${tag}: พิมพ์ในช่องข้อความ → Space ไม่โจมตี`);
  }
}
// แผงเควส (#qa-track) ต้องไม่ทับปุ่มสกิลชุดใหม่ (กล่องเควสหลบ #skill-bar ซึ่งเป็นกล่องครอบทุกปุ่ม) · รวมขนาดมือถือจริง 3 ขนาดที่ hud-bar เคยตก
for (const [vw, vh, touch] of [[390, 844, 1], [844, 390, 1], [390, 660, 1], [852, 300, 1], [932, 320, 1]]) {
  if (ONLY && !ONLY.includes(`${vw}x${vh}`)) continue;
  for (const open of [0, 1]) {
    const tag = `${vw}×${vh} แผงเควส${open ? "กาง" : "พับ"} + ปุ่มสกิลชุดใหม่`;
    await load(vw, vh, touch, `&learn=6&n=3&open=${open}`);
    const r = await E(`(() => { const t = document.getElementById('qa-track'); if (!t || t.hidden) return null; const b = t.getBoundingClientRect(); return [b.left,b.top,b.right,b.bottom]; })()`);
    if (!r) { skip++; console.log(`  SKIP ${tag}: ไม่มีแผงเควส`); continue; }
    const g = await E(GEOM);
    const items = [...g.slots.map((s2, i) => [`slot${i}`, s2.r]), ["pager", g.pager], ["potion", g.potion], ["dash", g.dash], ["auto", g.auto]];
    for (const [n, rr] of items) if (rr) ok(!inter(rr, r, false, true), `${tag}: แผงเควสไม่ทับ ${n}`, { track: r, [n]: rr });
    if (g.attack) ok(!inter(g.attack, r, false, true), `${tag}: แผงเควสไม่ทับปุ่มโจมตี`, { track: r, atk: g.attack });
  }
}
// ไม่ใส่พารามิเตอร์ = เปิดเป็นค่าเริ่มต้น
await b.goto(`http://localhost:${port}/quest-tracker-hud-preview.html?n=0&static=1&ctl=0&hudbar=1&touch=1&skills=0`);
await b.waitFor("window.__rects", 30000); await b.sleep(400);
ok((await E("document.body.classList.contains('sb')")) === true, "ไม่ใส่ ?skillbtn: เปิดเป็นค่าเริ่มต้น (มีคลาส sb)");
// ?skillbtn=0 = ปิด = เหมือนเดิม
await b.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await b.goto(`http://localhost:${port}/quest-tracker-hud-preview.html?n=0&static=1&ctl=0&skillbtn=0&touch=1`);
await b.waitFor("window.__rects", 30000); await b.sleep(400);
ok((await E("[document.body.classList.contains('sb'), document.querySelectorAll('.sb-btn').length, document.getElementById('skill-bar').style.position].join()")) === "false,0,", "?skillbtn=0: ไม่มีคลาส sb / ปุ่ม sb / inline style");
const errs = b.logs.filter((l) => !/Failed to load resource|favicon/.test(l));
ok(errs.length === 0, "ไม่มี error ในคอนโซล", errs.slice(0, 3));
console.log(`ผ่าน ${pass} · ตก ${fail} · ข้าม ${skip}`);
b.close();
process.exit(fail ? 1 : 0);
