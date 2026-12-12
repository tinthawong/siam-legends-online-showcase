// ถ่ายภาพสกิลหมอผีในฉากเกมจริง (หน้า class-sprite-preview · Net ปลอม): node tools/browser_shot_shaman.mjs <พอร์ตvite> <โฟลเดอร์ภาพออก>
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5231
import { openBrowser } from "./cdp.mjs";
import { join } from "node:path";
const [, , port = "5231", out = "."] = process.argv;
const b = await openBrowser(9393, 900, 600);
const E = (x) => b.eval(x);
const ME = { x: 27, y: 22 };
const mob = (id, x, y) => `{id:"${id}",kind:"mob",name:"ปูนา",mobType:"mud_crab",x:${x},y:${y},hp:100,maxHp:100,moveMs:300,path:[]}`;
const ONLY = process.argv[4] ? process.argv[4].split(",") : null;
const SK0 = [["shaman_v1_a1", 0.35, []], ["shaman_v1_a2", 0.6, ["m1"]], ["shaman_v1_a3", 1.25, ["m1", "m2", "m3"]], ["shaman_v1_b1", 0.8, []], ["shaman_v2_a1", 0.9, []], ["shaman_v2_a2", 0.55, ["m1", "m2", "m3"]], ["shaman_v2_a3", 1.05, ["m1", "m2", "m3"]], ["shaman_v2_b1", 0.8, []]];
const SK = ONLY ? SK0.filter(([s]) => ONLY.includes(s)) : SK0;
for (const gender of ONLY ? ["male"] : ["male", "female"]) {
  await b.goto(`http://localhost:${port}/class-sprite-preview.html?class=1&fx=1`);
  if (!(await b.waitFor("window.__t && window.__t.ready", 90000))) { console.log("FAIL preview"); process.exit(1); }
  await E(`(()=>{const t=window.__t; t.push({t:"welcome",map:"ban-pak-ao",you:"me",entities:[t.player("me","หมอผี",${ME.x},${ME.y},"shaman","${gender}"),${mob("m1", ME.x + 3, ME.y)},${mob("m2", ME.x + 4, ME.y + 1)},${mob("m3", ME.x + 2, ME.y - 1)}],
    self:t.stats("shaman"),ground:[],inv:[],quests:{active:{},done:[]}}); return 1})()`);
  await b.waitFor(`window.__t.view("me")`, 8000);
  await b.sleep(2500);
  console.log(gender, JSON.stringify(await E(`window.__t.info("me")`)));
  if (gender === "male") await b.shot(join(out, `shaman-idle.png`));
  for (const [sk, at, tg] of SK) {
    if (gender === "female" && !["shaman_v1_a3", "shaman_v2_a3"].includes(sk)) continue;
    await E(`window.__t.push({t:"cast",src:"me",skill:"${sk}",name:"x",lv:1,cd:1000${tg.length ? `,dst:"${tg[0]}"` : ""}${tg.length > 1 ? `,tg:${JSON.stringify(tg)}` : ""}})`);
    await b.sleep(at * 1000);
    await b.shot(join(out, `${gender}-${sk}.png`), { x: 300, y: 170, width: 420, height: 260 }, 2);
    await b.sleep(2600);
  }
}
console.log("logs:", b.logs.filter((l) => !l.includes("weapon_")).slice(0, 15).join("\n"));
b.close();
process.exit(0);
