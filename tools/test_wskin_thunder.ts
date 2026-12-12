// สกินอัสนีบาตจ้าวหอคอย (tower_top1_thunder_skin_pack 2026-11-27): แทนสิงห์ทองคำเป็นรางวัลอันดับ 1 หอคอยรายสัปดาห์
// ธีม/เลขดาเมจครบ · ของ/ไอคอน/การ์ดมีจริง · สิงห์ทองคำยังใช้ได้ · ใส่/ถอดผ่านกระเป๋า · คริวาดสายฟ้าไม่หนักเกิน
// รัน: node tools/run_test_wskin_thunder.mjs
import { existsSync, readFileSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { ITEMS } from "../shared/items";
import { WEAPON_SKINS, wskinByItem } from "../shared/mallConfig";
import { TOWER_WEEKLY_TOP_REWARD } from "../shared/tower";
import { WEAPON_THEMES } from "../client/src/weaponSkin/weaponFx";
import { DAMAGE_SKINS, drawCritDeco, skinGlyphPal, thunderBurst, thunderPose, THUNDER_LIFE, type SkinRect } from "../client/src/weaponSkin/damageSkin";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };

// ---------- ข้อมูล ----------
const th = WEAPON_THEMES.tw_thunder, ds = DAMAGE_SKINS.tw_thunder;
ok(!!th && th.name === "อัสนีบาตจ้าวหอคอย" && th.pat === "arc" && !!th.cflash && !!th.cring && th.kinds.some(([k]) => k === "bolt"), "ธีมอาวุธ tw_thunder: สายฟ้าไต่ขอบ + bolt + แสงคริ", th);
ok(!!ds && ds.critFx === "thunder" && ds.sp === "streak" && !!ds.o2, "เลขดาเมจ tw_thunder: คริแบบฟ้าผ่า + ขอบทอง", ds);
ok(!!skinGlyphPal(ds, true).o2 && !!skinGlyphPal(ds, false).o2, "ขอบทอง (o2) ทั้งเลขปกติและคริ (ตามดีไซน์)");
const w = WEAPON_SKINS.find((x) => x.kind === "tw_thunder");
ok(!!w && w.name === "สกินอัสนีบาตจ้าวหอคอย" && w.item === "wskin_tw_thunder_item" && wskinByItem("wskin_tw_thunder_item") === w, "อยู่ในรายการสกินอาวุธ", w);
const it = ITEMS.wskin_tw_thunder_item, lion = ITEMS.wskin_lion_gold_item;
ok(!!it && it.wskinToggle === true && it.kind === "use" && !!it.mall && it.charBound === lion.charBound, "ไอเทม: กดใช้ = ใส่/ถอด · เงื่อนไขเหมือนสิงห์ทองคำ", it);
for (const s of [16, 32, 64]) ok(existsSync(`client/public/sprites/items/${it.icon}-${s}.png`), `ไอคอน ${s}px`);
ok(TOWER_WEEKLY_TOP_REWARD.item === "wskin_tw_thunder_item" && TOWER_WEEKLY_TOP_REWARD.qty === 1, "รางวัลอันดับ 1 หอคอย = อัสนีบาต 1 ชิ้น");
ok(!!lion && !!WEAPON_SKINS.find((x) => x.kind === "lion_gold") && !!WEAPON_THEMES.lion_gold && !!DAMAGE_SKINS.lion_gold, "สิงห์ทองคำยังอยู่ (คนที่มีใช้ต่อได้)");
const mall = readFileSync("shared/mallConfig.ts", "utf8");
ok(!/MALL_PRODUCTS[\s\S]*wskin_tw_thunder[\s\S]*\]/.test(mall.slice(mall.indexOf("MALL_PRODUCTS"), mall.indexOf("MALL_PRODUCTS") + 20000).split("];")[0]), "ไม่ขายในร้านทอง");

// ---------- หน้าหอคอย ----------
const tw = readFileSync("client/src/ui/towerWin.ts", "utf8");
ok(!tw.includes("สิงห์") && tw.includes('kind: "tw_thunder"') && (tw.match(/สกินอัสนีบาตจ้าวหอคอย/g) ?? []).length >= 4, "หน้าหอคอย: ชื่อ/ลองใส่เป็นอัสนีบาต ไม่มีสิงห์ทองคำ");
ok((tw.match(/สายฟ้าไต่อาวุธ \+ คริฟ้าผ่า 3 สาย \+ เลขดาเมจชุดอัสนี/g) ?? []).length === 2 && (tw.match(/<span>สกินคอสตูม<\/span>/g) ?? []).length === 1, "คำอธิบายตามแพ็ก · ป้ายสกินคอสตูม");
ok(tw.includes("card_thunder_anim.webp") && tw.includes("card_thunder_crit.png") && tw.includes("pixelated") && existsSync("client/public/ui/tower/card_thunder_anim.webp") && existsSync("client/public/ui/tower/card_thunder_crit.png"), "การ์ดภาพเคลื่อนไหว + ภาพสำรอง");
ok((tw.match(/ไต่ครบ \$\{TOWER_FLOORS\} ชั้น/g) ?? []).length === 2, "เงื่อนไขรับรางวัลเดิมยังแสดงทั้ง 2 แบบ");
const wp = readFileSync("client/src/ui/wingPreview.ts", "utf8"), gs = readFileSync("client/src/GameScene.ts", "utf8");
ok(wp.includes("++this.numSeq % 3 === 0") && wp.includes("if (crit && this.wfx?.th.cflash) this.wfx.crit()"), "ลองใส่: ทุกครั้งที่ 3 เป็นคริ + อาวุธวาบ");
ok(/spawnSkinNumber\([^\n]*\) \{ if \(crit\) this\.views\.get\(sId!\)\?\.wsk\?\.crit\(\); return; \}/.test(gs), "ในเกม: คริ = เลขคริ + fx.crit() ของผู้ตี");

// ---------- ท่าเลขคริ + ค่าวาด ----------
const p0 = thunderPose(0), pe = thunderPose(THUNDER_LIFE * 0.99);
ok(THUNDER_LIFE === 1.5 && p0.sc > 1 && thunderPose(0.2).sc === 1 && p0.a === 1 && pe.a < 0.1, "เลขคริอยู่ 1.5 วิ · ใหญ่วูบตอนเกิด · จางตอนท้าย");
ok(thunderBurst().length === 18, "อนุภาคระเบิด 18 เม็ด");
let maxRects = 0, minY = 0, maxA = 0;
for (let a = 0; a < THUNDER_LIFE; a += 1 / 60) {
  let n = 0;
  const rect: SkinRect = (_x, y, _w, _h, _c, al) => { n++; minY = Math.min(minY, y); maxA = Math.max(maxA, al); };
  drawCritDeco(rect, ds, a, THUNDER_LIFE, 0, 0, 30, 13, 1.3, 1, 1, 2.5);
  maxRects = Math.max(maxRects, n);
}
ok(minY <= -70 && minY >= -90, "สายฟ้าฟาดลงจากเหนือเลขราว 80 หน่วย", minY);
ok(maxRects > 50 && maxRects < 2500, "ลายคริ 1 เฟรมวาดไม่เกิน 2,500 ชิ้น (มือถือไหว)", maxRects);
const dsrc = readFileSync("client/src/weaponSkin/damageSkin.ts", "utf8"), wfsrc = readFileSync("client/src/weaponSkin/weaponFx.ts", "utf8");
ok(dsrc.includes("thunderLive < THUNDER_MAX") && dsrc.includes("if (thunder) thunderLive--"), "คริอัสนีบาตเต็มพร้อมกันไม่เกิน 3 (สกิลหมู่คริหลายเป้าไม่กระตุก)");
ok(wfsrc.includes("if (!f || this.parts.length > 160) return;"), "ผู้สวมอยู่นอกจอ: อนุภาคคริไม่สะสมไม่สิ้นสุด");
ok(maxA <= 1, "ความทึบไม่เกิน 1", maxA);

// ---------- server: ใส่/ถอดผ่านกระเป๋า · เทรดออก = ถอดเอง ----------
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: {}, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
room.map = getMap("ban-pak-ao");
const sent: any[] = [];
const ws = { send: (s: string) => sent.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
const p: Record<string, any> = { id: "p1", kind: "player", name: "x", userId: "u", x: 5, y: 5, hp: 100, maxHp: 100, dead: false, ws, inv: new Map([["wskin_tw_thunder_item", 1]]), quests: { active: {}, done: [] }, fx: [] };
room.players.set("p1", p);
room.broadcast = () => {};
room.toggleWeaponSkin(p, "wskin_tw_thunder_item");
ok(p.wskinKind === "tw_thunder" && p.quests.wskinSel === "tw_thunder", "กดใช้ = ใส่อัสนีบาต", [p.wskinKind, p.quests.wskinSel]);
room.toggleWeaponSkin(p, "wskin_tw_thunder_item");
ok(!p.wskinKind && p.quests.wskinSel === "off", "กดอีกครั้ง = ถอด");
p.inv = new Map(); room.toggleWeaponSkin(p, "wskin_tw_thunder_item");
ok(!p.wskinKind, "ไม่มีของในกระเป๋า = ใส่ไม่ได้");
const ms = readFileSync("server/src/MapRoom.ts", "utf8");
ok(ms.includes('(p.wskinKind === "lion_gold" || p.wskinKind === "tw_thunder") && (p.inv'), "เทรด/ขายออกจากกระเป๋า = ถอดเอง (เหมือนสิงห์ทองคำ)");

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
