// สกินอาวุธคลื่นมหานที (แพ็ก update_20261203 skin_wave_reward · รางวัล Siam Pass ฤดู 2 พรีเมียมขั้น 20)
// ธีม/เลขดาเมจครบ · ไอเทมกดใช้ใส่/ถอด · ได้จากพาสทางเดียว (ไม่หลุดร้าน/ดรอป/กาชา/รายวัน/หลอม) · ไอคอนสด + หน้ารายละเอียด/ลองใส่ · คริคลื่นวาดไม่หนักเกิน
// รัน: node tools/run_test_wskin_wave.mjs
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { ITEMS, SPASS_S2_SOON } from "../shared/items";
import { MALL_PRODUCTS, WEAPON_SKINS, wskinByItem } from "../shared/mallConfig";
import { sellable } from "../shared/marketConfig";
import { SPASS_TIERS, spRewards, spRewardReady } from "../shared/siamPass";
import { WEAPON_THEMES, weaponAxis } from "../client/src/weaponSkin/weaponFx";
import { DAMAGE_SKINS, WAVE_LIFE, WAVE_MAX, drawCritDeco, drawWaveBack, drawWaveFront, skinGlyphPal, waveBurst, wavePose, type SkinGlow, type SkinRect } from "../client/src/weaponSkin/damageSkin";
import S2 from "../shared/data/siam_pass_s2.json";
import DROPS from "../shared/data/drops.json";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (n: string) => console.log("•", n);
const ID = "skin_wave_weapon";
const PACK = "art/spass_s2/skin_wave_reward/code";   // สำเนาแพ็ก (ไม่รวม _preview)

group("ธีมอาวุธ + เลขดาเมจ");
const th = WEAPON_THEMES.tw_wave, ds = DAMAGE_SKINS.tw_wave;
ok(!!th && th.name === "คลื่นมหานที" && th.pat === "tide" && !!th.cflash && !!th.cring && th.kinds.map(([k]) => k).join() === "drop,bubble,foam", "ธีม tw_wave: ลายคลื่น tide · หยดน้ำ/ฟองอากาศ/ฟองคลื่น · แสงคริ", th);
if (existsSync(`${PACK}/WeaponCostumeFx.js`)) {   // ค่าสี/อัตราตรงแพ็ก (อ่านจากไฟล์แพ็กถ้ายังอยู่)
  const line = readFileSync(`${PACK}/WeaponCostumeFx.js`, "utf8").split("\n").find((l) => l.includes("tw_wave:"))!;
  const js = (v: unknown) => JSON.stringify(v);
  ok(line.includes(`glow:${js(th.glow)}`) && line.includes(`sweep:${js(th.sweep)}`) && line.includes(`ember:${js(th.ember)}`) && line.includes(`cring:${js(th.cring)}`) && line.includes(`cflash:${js(th.cflash)}`) && line.includes(`patc:${js(th.patc)}`) && line.includes("rate:28") && line.includes("per:2.4") && line.includes("pat:'tide'"), "ค่าธีมตรง WeaponCostumeFx.js ของแพ็ก");
  const dsl = readFileSync(`${PACK}/DamageSkinFx.js`, "utf8").split("\n").find((l) => l.includes("tw_wave:"))!;
  ok(dsl.includes("top:[255,255,255],bot:[80,190,255],out:[10,40,120]") && dsl.includes("o2:[255,226,110]") && dsl.includes("cs:'wave'"), "เลขดาเมจแพ็ก: ขาว→ฟ้า ขอบน้ำเงิน ขอบทอง cs wave");
}
ok(!!ds && ds.critFx === "wave" && ds.sp === "drop" && JSON.stringify(ds.top) === "[255,255,255]" && JSON.stringify(ds.bot) === "[80,190,255]" && JSON.stringify(ds.o2) === "[255,226,110]", "เลขดาเมจ tw_wave: ขาว→ฟ้า · หยดน้ำ · คริคลื่น · ขอบทอง", ds);
ok(!!skinGlyphPal(ds, true).o2 && !!skinGlyphPal(ds, false).o2, "ขอบทอง (o2) ทั้งเลขปกติและคริ");
const ax = weaponAxis(Array.from({ length: 30 }, (_, i) => [5 + i, 35 - i] as [number, number]))!;
ok(!!ax && Math.abs(Math.abs(ax.ux) - Math.abs(ax.uy)) < 0.01 && ax.hi - ax.lo > 40 && Math.abs(ax.ux * ax.nx + ax.uy * ax.ny) < 1e-9, "แกนยาวอาวุธ (ดาบเฉียง 45°) + แกนตั้งฉาก", ax);
ok(weaponAxis([]) === undefined, "ไม่มีจุดอาวุธ = ไม่มีแกน");

group("รายการสกิน + ไอเทม");
const w = WEAPON_SKINS.find((x) => x.kind === "tw_wave");
ok(!!w && w.item === ID && w.name === ITEMS[ID]?.name && wskinByItem(ID) === w, "อยู่ในรายการสกินอาวุธ · ไอเทม = รหัสในพาส", w);
const it = ITEMS[ID];
ok(!!it && it.kind === "use" && it.wskinToggle === true && it.charBound === true && !!it.mall && !it.price, "ไอเทม: กดใช้ใส่/ถอด · ผูกตัวละคร · ไม่มีราคา", it);
const j20 = (S2.rewards as { tier: number; premium: { item: string; name: string } }[]).find((r) => r.tier === 20)?.premium;
ok(!!j20 && j20.item === ID && it.name === j20.name, "รหัส/ชื่อตาม siam_pass_s2.json ขั้น 20 พรีเมียม", j20);
for (const s of [16, 32, 64]) ok(existsSync(`client/public/sprites/items/${it.icon}-${s}.png`), `ไอคอน ${s}px`);
ok(!SPASS_S2_SOON[ID], "ไม่อยู่ในรายการ 'เร็ว ๆ นี้' แล้ว");
ok(!sellable(ID), "ลงตลาดไม่ได้ (ผูกตัวละคร)");

group("ได้จาก Siam Pass ฤดู 2 พรีเมียมขั้น 20 เท่านั้น");
const p20 = spRewards(20, "p", 2);
ok(p20.some((r) => r.kind === "item" && r.item === ID && r.qty === 1) && spRewardReady(20, "p", 2), "พรีเมียมขั้น 20 = สกิน ×1 · รับได้ (ไม่ใช่ 'เร็ว ๆ นี้')", p20);
let other = 0;
for (let t = 1; t <= SPASS_TIERS; t++) for (const l of ["f", "p"] as const) {
  if (!(t === 20 && l === "p") && spRewards(t, l, 2).some((r) => r.item === ID)) other++;
  if (spRewards(t, l, 1).some((r) => r.item === ID)) other++;
}
ok(other === 0, "ไม่มีขั้นอื่น/ฤดู 1 ที่ให้สกินนี้");
ok(!MALL_PRODUCTS.some((p) => /skin_wave_weapon|tw_wave/.test(JSON.stringify(p))), "ร้านทอง/มอล: ไม่ขาย (product wskin_tw_wave ไม่อยู่ใน MALL_PRODUCTS)");
ok(!/skin_wave_weapon|tw_wave/.test(JSON.stringify(DROPS)), "drops.json: ไม่ดรอป");
ok(!Object.values(MOBS).some((m) => /skin_wave_weapon|tw_wave/.test(JSON.stringify((m as { drops?: unknown }).drops ?? []))), "มอนทุกตัว: ไม่ดรอป");
ok(!JSON.stringify(Object.values(MAPS).map((m) => (m as { drops?: unknown }).drops ?? null)).includes(ID), "แผนดรอปแมพ: ไม่มี");
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.(ts|json)$/.test(e.name) ? [`${dir}/${e.name}`] : []));
const ALLOW = new Set(["shared/items.ts", "shared/mallConfig.ts", "shared/siamPass.ts", "shared/data/siam_pass_s2.json"]);
const hits = [...walk("shared"), ...walk("server/src")].filter((f) => !ALLOW.has(f) && /skin_wave_weapon|tw_wave/.test(readFileSync(f, "utf8")));
ok(hits.length === 0, "shared/ + server/src ทั้งหมด (ร้าน กาชา รายวัน อัพสี หลอม หอคอย ดวล ดรอป เติมเงิน VIP): อ้างถึงสกินเฉพาะไอเทม/รายการสกิน/พาส", hits);
const ms = readFileSync("server/src/MapRoom.ts", "utf8");
ok(!/WEAPON_SKINS\.(forEach|map)\([^)]*give/.test(ms) && /ownedSkins = WEAPON_SKINS\.filter\(\(w\) => \(row\.counts\[w\.product\] \?\? 0\) > 0\)/.test(ms), "เข้าเกม: คืนสกินเฉพาะที่มีบันทึกซื้อ (mall_log) · สกินพาสไม่มีบันทึก = ไม่งอกเพิ่ม");

group("ไอคอนสด + หน้ารายละเอียด/ลองใส่");
const sp = readFileSync("client/src/ui/siamPass.ts", "utf8"), css = readFileSync("client/src/ui/siamPass.css", "utf8"), tr = readFileSync("client/src/ui/waveSkinTry.ts", "utf8"), ri = readFileSync("client/src/weaponSkin/rewardIcon.ts", "utf8"), mn = readFileSync("client/src/main.ts", "utf8");
ok(sp.includes('<canvas class="spass-live" width="108" height="108" data-wsk-live="tw_wave"') && sp.includes("mountLiveIcons(ov, { scale: 2, bg: true })"), "ช่องรางวัลขั้น 20: canvas 108×108 วาดสด scale 2 มีพื้นน้ำ");
ok(/canvas\.spass-live\{[^}]*image-rendering:pixelated/.test(css) && /\.spt-wsk-card\{[^}]*image-rendering:pixelated/.test(css) && /\.spt-wsk-try\{[^}]*image-rendering:pixelated/.test(css), "CSS pixelated ทั้งไอคอน/การ์ด/ลองใส่");
ok(/canvas\.spass-live\{[^}]*width:46px/.test(css) && /spass-mst canvas\.spass-live\{width:54px;height:54px\}/.test(css), "ขั้น 20 (ขั้นหลัก) แสดงที่ 54 px");
ok(ri.includes("IntersectionObserver") && ri.includes("if (!L.c.isConnected) { lives.delete(L)") && ri.includes('document.visibilityState === "visible"'), "ไอคอนสด: หยุดวาดเมื่อพ้นจอ/ปิดหน้าต่าง/แท็บถูกซ่อน");
ok(tr.includes('width="420" height="300"') && tr.includes("{ scale: 4, bg: true, critEvery: 3.2 }") && tr.includes('data-w="crit">ลองคริติคอล') && tr.includes('data-w="wear">ลองใส่'), "การ์ดใหญ่ 420×300 scale 4 คริทุก 3.2 วิ · ปุ่มลองคริติคอล + ลองใส่");
ok(tr.includes("HIT_EVERY = 1.15") && tr.includes("hit(++seq % 3 === 0, now)") && tr.includes(">ตีปกติ<") && tr.includes(">คริ!<") && tr.includes(">ถอดออก<") && tr.includes("if (crit) wfx.crit()"), "ลองใส่: ตีเองทุก 1.15 วิ · ทุกครั้งที่ 3 คริ · ปุ่มตีปกติ/คริ!/ถอดออก");
ok(tr.includes('let dir = 0, pose = "idle"') && tr.includes('DIRS = ["south"'), "ลองใส่เริ่มท่ายืนหันหน้าลง (south)");
ok(!/send\(|liveNet|spass_claim/.test(tr), "ลองใส่ดูอย่างเดียว: ไม่ส่งอะไรให้ server");
ok(mn.includes("ws.registerWaveSkinTry()") && mn.includes("charFrame: (dd, ms, pose) => scene.previewFrame(dd, ms, pose)"), "เกมจริงลงทะเบียนแท็บสกินอาวุธ + ส่งท่าให้ตัวอย่าง");
ok(sp.includes('if (c.dataset.tt && st !== "ready") openSpassTry(') , "คลิกไอคอนรางวัล (ยังรับไม่ได้/รับแล้ว) = เปิดหน้ารายละเอียด");
ok(![tr, ri].some((s) => s.includes("\u2014")), "ไม่มี em dash ในไฟล์ใหม่");
ok(["card_wave_reward.png", "card_wave_reward_anim.webp", "ic_skin_wave_live-64_anim.webp", "ic_skin_wave_live-128_anim.webp"].every((f) => existsSync(`client/public/ui/spass/s2/skin_wave/${f}`)), "ภาพสำรอง (ประกาศ/เว็บ) อยู่ใน client/public/ui/spass/s2/skin_wave");

group("คริคลื่น: ท่าเลข + ค่าวาด");
const p0 = wavePose(0), p1 = wavePose(0.28), pe = wavePose(WAVE_LIFE * 0.99);
ok(WAVE_LIFE === 1.75 && p0.x < -15 && p0.y > 0 && p1.y < -5 && pe.a < 0.1 && p0.a === 1, "เลขไถลเข้าจากซ้ายล่างขึ้นยอดคลื่น · อยู่ 1.75 วิ · จางตอนท้าย", [p0, p1, pe]);
ok(waveBurst().length === 18 && waveBurst().every((p) => p.age > 0.2), "หยดน้ำแตก 18 เม็ด (เริ่มหลังไถลเข้า)");
let maxB = 0, maxF = 0, minY = 0, maxA = 0, glows = 0;
const glow: SkinGlow = (_x, _y, _r, _c, al) => { glows++; maxA = Math.max(maxA, al); };
for (let a = 0; a < WAVE_LIFE; a += 1 / 60) {
  let nb = 0, nf = 0;
  drawWaveBack((_x, y, _w, _h, _c, al) => { nb++; minY = Math.min(minY, y); maxA = Math.max(maxA, al); }, glow, a, 0, 0, 58, 17, 1, 1234);
  drawWaveFront((_x, _y, _w, _h, _c, al) => { nf++; maxA = Math.max(maxA, al); }, glow, a, 0, 0, 58, 17, 1, 1234);
  maxB = Math.max(maxB, nb); maxF = Math.max(maxF, nf);
}
ok(minY <= -55 && minY >= -75, "คลื่นยักษ์สูงราว 84 หน่วยจากฐานใต้เลข", minY);
ok(maxB > 200 && maxB < 2500 && maxF > 50 && maxF < 2500, "ลายคริ 1 เฟรม (หลัง/หน้า) ไม่เกิน 2,500 ชิ้นต่อชั้น", [maxB, maxF]);
ok(maxA <= 1 && glows > 10, "ความทึบไม่เกิน 1 · มีแสงเรืองบวกสี", [maxA, glows]);
let nAfter = 0; drawWaveBack(() => nAfter++, () => {}, 0.75, 0, 0, 58, 17, 1, 1); ok(nAfter === 0, "คลื่นหลังเลขหายหลัง 0.7 วิ");
let fall = 0; const r0: SkinRect = () => fall++; drawCritDeco(r0, ds, 0.1, 1.25, 0, 0, 30, 13, 1.3, 1.3, 1, 1); ok(fall > 0, "เกินจำนวนพร้อมกัน = ลายคริปกติยังวาดได้ (critFx wave ไม่ทำให้ว่าง)");
const dsrc = readFileSync("client/src/weaponSkin/damageSkin.ts", "utf8");
ok(WAVE_MAX === 2 && dsrc.includes("waveLive < WAVE_MAX") && dsrc.includes("if (wave) waveLive--"), "คริคลื่นเต็มพร้อมกันไม่เกิน 2 (สกิลหมู่คริหลายเป้าไม่กระตุก)");

group("server: ใส่/ถอดผ่านกระเป๋า");
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: {}, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
room.map = getMap("ban-pak-ao");
const sent: any[] = [];
const ws = { send: (s: string) => sent.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
const p: Record<string, any> = { id: "p1", kind: "player", name: "x", userId: "u", x: 5, y: 5, hp: 100, maxHp: 100, dead: false, ws, inv: new Map([[ID, 1]]), quests: { active: {}, done: [] }, fx: [] };
room.players.set("p1", p);
const bc: any[] = []; room.broadcast = (m: unknown) => bc.push(m);
room.toggleWeaponSkin(p, ID);
ok(p.wskinKind === "tw_wave" && p.quests.wskinSel === "tw_wave" && (p.inv.get(ID) ?? 0) === 1, "กดใช้ = ใส่คลื่นมหานที (ไอเทมไม่หาย)", [p.wskinKind, p.quests.wskinSel]);
ok(bc.some((m) => m?.t === "wskin" && m.kind === "tw_wave" && m.on), "แจ้งทุกคนในแมพ (wskin tw_wave)", bc);
ok(sent.some((m) => m.t === "notice" && m.text === "ใส่สกินอาวุธ คลื่นมหานทีแล้ว"), "ข้อความใส่แล้ว", sent.at(-1));
room.toggleWeaponSkin(p, ID);
ok(!p.wskinKind && p.quests.wskinSel === "off", "กดอีกครั้ง = ถอด");
p.inv = new Map(); room.toggleWeaponSkin(p, ID);
ok(!p.wskinKind, "ไม่มีของในกระเป๋า = ใส่ไม่ได้");

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
