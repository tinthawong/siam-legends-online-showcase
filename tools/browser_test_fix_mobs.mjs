// อาการ 3: สไลม์สีชมพู "poring" (ภาพสำรองของมอน) · ทำให้เกิดซ้ำ: มอนที่ไม่อยู่ในรายการเกิดของแมพ (ไม่ถูกโหลด sheet ตอนเข้าแมพ) / sheet.json โหลดล้มชั่วคราว / ล้มถาวร
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5300 · node tools/browser_test_fix_mobs.mjs [พอร์ต]
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5300";
const b = await launch(9413), { ok, done } = counter();
await b.call("Fetch.enable", { patterns: [{ urlPattern: "*sprites/monsters/*", requestStage: "Request" }] });
let rule = { match: null, failFirst: 0, fails: 0, seen: [] };
b.on((m) => {
  if (m.method !== "Fetch.requestPaused") return;
  const url = m.params.request.url;
  if (rule.match && url.includes(rule.match) && rule.fails < rule.failFirst) { rule.fails++; rule.seen.push(url); b.call("Fetch.failRequest", { requestId: m.params.requestId, errorReason: "ConnectionRefused" }); }
  else b.call("Fetch.continueRequest", { requestId: m.params.requestId });
});
const open = async (mobs, r = {}) => {
  rule = { match: null, failFirst: 0, fails: 0, seen: [], ...r };
  await b.call("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await b.call("Page.navigate", { url: `http://localhost:${port}/fix-preview.html?map=thung-na&x=20&y=20&mobs=${mobs}` });
  for (let i = 0; i < 80; i++) { await sleep(250); if (await b.ev("window.__joined===true").catch(() => false)) break; }
};
const body = (id) => b.ev(`(()=>{const v=window.__scene.views.get(${JSON.stringify(id)}); return v?{tex:v.body.texture.key, visible:v.c.visible&&v.body.visible, labelOn:v.lbl.visible}:null})()`);
const waitTex = async (id, pred, ms = 9000) => { const t0 = Date.now(); let r; while (Date.now() - t0 < ms) { r = await body(id); if (r && pred(r)) return r; await sleep(250); } return r; };
const zones = async () => b.ev("Object.keys(window.__scene.gm.zones)");
// ก. มอนที่ไม่อยู่ในรายการเกิดของแมพ (ซีนไม่ได้โหลด sheet ตอนเข้า) — เดิมขึ้นสไลม์ชมพู
await open("were_tiger:21:20,king_cobra:22:20");
const z = await zones();
ok(!z.includes("were_tiger") && !z.includes("king_cobra"), "เงื่อนไขทดสอบ: were_tiger/king_cobra ไม่อยู่ใน zones ของ thung-na", z);
let r = await waitTex("m0", (x) => x.tex !== "poring" && x.tex !== "mob_unknown" && x.visible);
ok(r && r.tex.startsWith("were-tiger_") && r.visible, "ก. มอนนอกรายการเกิด: โหลด sheet ตามต้องการ ได้ภาพจริง ไม่ใช่สไลม์ชมพู", r);
r = await waitTex("m1", (x) => x.tex !== "poring" && x.tex !== "mob_unknown" && x.visible);
ok(r && r.tex.startsWith("king-cobra_"), "ก. king_cobra ก็ได้ภาพจริง", r);
ok(await b.ev("window.__scene.anims.exists('were-tiger_walk') && window.__scene.sheets.has('were-tiger')"), "ก. สร้าง animation/ข้อมูล sheet แล้ว");
// ข. sheet.json ล้มชั่วคราว 2 ครั้งแรก (เน็ตมือถือสะดุด) แล้วกลับมาปกติ — ต้องลองใหม่เองจนได้ภาพจริง
await open("were_tiger:21:20", { match: "were-tiger/sheet.json", failFirst: 3 });
r = await waitTex("m0", (x) => x.tex.startsWith("were-tiger_") && x.visible, 15000);
ok(r && r.tex.startsWith("were-tiger_"), `ข. sheet.json ล้ม 3 ครั้ง (หมดรอบลองใหม่ของ Phaser) แล้วกลับมา → ลองใหม่เองจนได้ภาพจริง (ล้มไป ${rule.fails} ครั้ง)`, r);
// ค. ล้มถาวร — ต้องไม่ใช่สไลม์ชมพู: ขึ้น "?" สีเทา + รายงานรหัสมอน
await open("were_tiger:21:20", { match: "were-tiger/sheet.json", failFirst: 99 });
r = await waitTex("m0", (x) => x.tex === "mob_unknown" && x.visible, 20000);
ok(r && r.tex === "mob_unknown", "ค. ล้มถาวร: ภาพ \"?\" สีเทา (ไม่ใช่สไลม์ชมพู) และมองเห็นได้", r);
const miss = await b.ev("window.__missingMobs ?? null");
ok(miss && miss.were_tiger && /ไม่สำเร็จ/.test(miss.were_tiger), "ค. รายงานรหัสมอนที่หาภาพไม่เจอ (window.__missingMobs)", miss);
// ง. รหัสมอนที่ client ไม่รู้จัก (client เก่ากว่า server)
await open("ghost_type_x:21:20");
r = await waitTex("m0", (x) => x.tex === "mob_unknown");
const miss2 = await b.ev("window.__missingMobs ?? null");
ok(r && r.tex === "mob_unknown" && miss2 && miss2.ghost_type_x, "ง. รหัสมอนที่ไม่รู้จัก: ภาพ \"?\" + รายงานรหัส", { r, miss2 });
// จ. ไม่มี texture ชมพูเหลืออยู่ในเกม
await open("were_tiger:21:20");
ok(!(await b.ev("window.__scene.textures.exists('poring')")), "จ. ไม่มี texture \"poring\" ในเกมอีกแล้ว");
done();
