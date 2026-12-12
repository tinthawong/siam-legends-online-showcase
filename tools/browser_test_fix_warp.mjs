// อาการ 2: เข้าประตูแล้วสถานะปนกัน (มอนป่าชายเลน + ป้ายมินิแมพทุ่งนา + พื้นอีกแมพ + แชท "เข้าสู่ ทุ่งนา" ซ้ำ)
// ทำให้เกิดซ้ำในเบราว์เซอร์ด้วย GameScene จริง + Net ปลอมหลายตัว: ข้อความของ net เก่า (แมพเก่า) มาช้าหลังฉากเริ่มใหม่ · วาป 3 แมพรัว ๆ · welcome ไม่ตรงกับแมพของฉาก · แมพที่ client ไม่รู้จัก
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5300 · node tools/browser_test_fix_warp.mjs [พอร์ต]
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5300";
const b = await launch(9415), { ok, done } = counter();
await b.call("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
const open = async () => {
  await b.call("Page.navigate", { url: `http://localhost:${port}/fix-preview.html?map=thung-na&x=20&y=20&mobs=field_rat:21:20` });
  for (let i = 0; i < 80; i++) { await sleep(250); if (await b.ev("window.__joined===true").catch(() => false)) break; }
  await sleep(400);
};
const state = () => b.ev(`(()=>{const s=window.__scene; const names=[...s.views.values()].filter(v=>v.kind==='mob').map(v=>v.name); const labels=[...document.querySelectorAll('#world-labels .wl')].filter(e=>!e.classList.contains('off')).map(e=>e.textContent.trim());
  return {map:s.gm.id, mobs:names.sort(), nViews:s.views.size, me:s.me, labels, joined:window.__joinedN||0, unknown:window.__unknownMap||null}})()`);
const waitMap = async (id, ms = 25000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if ((await b.ev("window.__mapReady").catch(() => null)) === id) { await sleep(400); return; } await sleep(200); } };
const welcome = (n, mapId, mobs) => b.ev(`window.__nets[${n}].emit(window.__net.welcomeFor(${JSON.stringify(mapId)}, ${JSON.stringify(mobs)}))`);
await open();
await b.ev("window.__joinedN=0; const j=window.__scene.onJoined; window.__scene.onJoined=()=>{window.__joinedN=(window.__joinedN||0)+1; j&&j();}");
const MOB = { "thung-na": "field_rat", "ban-pak-ao": "mud_crab", "pa-chai-len": "macaque" };
const mobsOf = (id) => [{ type: MOB[id], x: 20, y: 20 }];
const NAME = { field_rat: "หนูนาตัวโต", mud_crab: "ปูนา", macaque: "ลิงแสม" };

// ก. net เก่า (แมพเก่า) ส่งข้อความมาช้าหลังฉากเริ่มใหม่แล้ว
await b.ev("window.__mkNet()");                                        // net 1
await b.ev("window.__mapReady=null; window.__scene.warpTo('pa-chai-len', window.__nets[1].net)");
await waitMap("pa-chai-len");
await welcome(0, "thung-na", mobsOf("thung-na"));                       // welcome ของแมพเก่ามาช้าจาก net 0
await b.ev("window.__nets[0].emit({t:'spawn', e:{id:'stale1', kind:'mob', name:'ผีหนู', x:3, y:3, hp:5, maxHp:5, moveMs:300, path:[], mobType:'field_rat'}})");
await sleep(500);
let st = await state();
ok(st.map === "pa-chai-len" && !st.mobs.includes("หนูนาตัวโต") && !st.mobs.includes("ผีหนู") && st.nViews === 0, "ก. ข้อความของ net เก่า (แมพเก่า) ที่มาช้า ถูกทิ้ง ไม่มีมอน/ตัวละครของแมพเก่าโผล่ในแมพใหม่", st);
await welcome(1, "pa-chai-len", mobsOf("pa-chai-len"));
await sleep(900);
st = await state();
ok(st.map === "pa-chai-len" && st.mobs.length === 1 && st.mobs[0] === NAME.macaque && st.joined === 1, "ก. แล้ว welcome ของ net ใหม่ (แมพใหม่) → ได้แมพใหม่ถูกต้อง เข้าแมพสำเร็จครั้งเดียว", st);

// ข. วาป 3 แมพรัว ๆ ใน ~1 วินาที + welcome ของแมพเก่ามาทีหลัง ต้องจบที่แมพสุดท้ายเท่านั้น
await open();
await b.ev("window.__joinedN=0; const j=window.__scene.onJoined; window.__scene.onJoined=()=>{window.__joinedN=(window.__joinedN||0)+1; j&&j();}");
await b.ev("window.__mapReady=null");
await b.ev("(()=>{const m1=window.__mkNet(), m2=window.__mkNet(), m3=window.__mkNet(); const s=window.__scene; s.warpTo('ban-pak-ao', m1.net); setTimeout(()=>s.warpTo('thung-na', m2.net), 250); setTimeout(()=>s.warpTo('pa-chai-len', m3.net), 600); })()");
await sleep(700);
await waitMap("pa-chai-len");
await welcome(3, "pa-chai-len", mobsOf("pa-chai-len"));   // net ที่ 3 = แมพสุดท้าย (มาก่อน)
await welcome(1, "ban-pak-ao", mobsOf("ban-pak-ao"));      // ของเก่ามาทีหลัง
await welcome(2, "thung-na", mobsOf("thung-na"));
await sleep(1200);
st = await state();
ok(st.map === "pa-chai-len" && JSON.stringify(st.mobs) === JSON.stringify([NAME.macaque]), "ข. วาป 3 แมพรัว ๆ + welcome แมพเก่ามาช้า → จบที่แมพสุดท้ายเท่านั้น (ไม่มีมอน/ป้ายผสม)", st);
ok(!st.labels.some((t) => t.includes(NAME.mud_crab) || t.includes(NAME.field_rat)), "ข. ป้ายชื่อบนจอไม่มีของแมพเก่า", st.labels);
ok(st.joined === 1, `ข. เข้าแมพสำเร็จ (onJoined) ครั้งเดียวเท่านั้น (ได้ ${st.joined})`, st);

// ค. welcome บอกแมพที่ไม่ตรงกับฉากที่โหลดไว้ → ฉากเริ่มใหม่ด้วยแมพของ server แล้วใช้ welcome นั้น (ไม่ปน)
await open();
await b.ev("window.__joinedN=0; const j=window.__scene.onJoined; window.__scene.onJoined=()=>{window.__joinedN=(window.__joinedN||0)+1; j&&j();}");
await b.ev("window.__mapReady=null; window.__mkNet(); window.__scene.warpTo('thung-na', window.__nets[1].net)");
await waitMap("thung-na");
await b.ev("window.__mapReady=null");
await welcome(1, "pa-chai-len", mobsOf("pa-chai-len"));
await waitMap("pa-chai-len");
await sleep(800);
st = await state();
ok(st.map === "pa-chai-len" && JSON.stringify(st.mobs) === JSON.stringify([NAME.macaque]) && st.joined === 1, "ค. welcome ไม่ตรงแมพของฉาก → ฉากเปลี่ยนไปแมพของ server เอง ได้มอนของแมพนั้นเท่านั้น", st);
ok(!(st.labels.some((t) => t.includes(NAME.field_rat))), "ค. ไม่มีป้ายของแมพที่โหลดผิด", st.labels);

// ง. แมพที่ client ไม่รู้จัก (client เก่ากว่า server) → แจ้งแทนการแสดงแมพผิด
await open();
await b.ev("window.__mapReady=null; window.__mkNet(); window.__scene.warpTo('thung-na', window.__nets[1].net)");
await waitMap("thung-na");
await b.ev("window.__nets[1].emit(Object.assign(window.__net.welcomeFor('thung-na', []), { map: 'atlantis' }))");
await sleep(500);
st = await state();
ok(st.unknown === "atlantis" && st.map === "thung-na", "ง. แมพที่ client ไม่รู้จัก → เรียกตัวแจ้งเตือน (ไม่แสดงแมพมั่ว ๆ)", st);
done();
