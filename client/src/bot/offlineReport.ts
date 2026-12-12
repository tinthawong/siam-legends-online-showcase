// หน้าต่าง "รายงานการฝึกออฟไลน์" (ต้นแบบ siam_offline_report.html ของผู้ใช้ 2026-10-19) — ขึ้นตอนเข้าเกมหลังบอทออฟไลน์ทำงาน (server ส่ง bot_report)
// ของเข้ากระเป๋าแล้วตั้งแต่ server คิดผล (ไม่มีปุ่มรับรางวัล) · ไม่มีเบี้ย · ไม่มีกราฟรายชั่วโมง · อุปกรณ์บอกแค่ระดับคุณภาพ
// ปุ่ม: ขายของ (เดินไปหาแม่ค้ายา) · เริ่มบอทต่อ · ปิด
import type { BotReport } from "../../../shared/botStamina";
import { BOT_STAMINA_MS, BOT_STAMINA_VIP_MS, OFFLINE_VIP_EXP_PCT, fmtStamina } from "../../../shared/botStamina";
import { ITEMS, slotIcon } from "../../../shared/items";
import { MOBS } from "../../../shared/game";
import { MAPS } from "../../../shared/map";
import { QUALITY_GLOW, QUALITY_NAMES, qRank } from "../../../shared/gearRoll";

export interface ReportDeps { sell(): void; resume(): void }

const CSS = `
#obr{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;background:#000a;padding:16px;font:15px/1.5 Sarabun,Tahoma,sans-serif;color:#f6e7c8}
#obr *{box-sizing:border-box}
#obr .modal{position:relative;width:min(740px,100%);max-height:calc(100dvh - 40px);display:flex;flex-direction:column;border:46px solid transparent;border-image:url(/ui/offline-report/frame.webp) 82 / 46px stretch;filter:drop-shadow(0 14px 30px #000b)}
#obr .in{position:relative;margin:-24px;border-radius:12px;flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;background:radial-gradient(120% 70% at 50% -10%,#7d1812 0%,transparent 60%),linear-gradient(180deg,#3a0f0c,#220907 40%,#1a0807)}
#obr header{position:relative;text-align:center;padding:26px 52px 4px;flex:none}
#obr .ribbon{display:grid;place-items:center;width:min(420px,88%);aspect-ratio:900/190;margin:0 auto;background:url(/ui/offline-report/ribbon.webp) center/100% 100% no-repeat;font:700 21px Pridi,Sarabun,serif;color:#fff3d0;text-shadow:0 2px 0 #4a0d09,0 0 10px #000}
#obr .x{position:absolute;right:6px;top:4px;width:40px;height:40px;border:0;padding:0;background:url(/ui/offline-report/close.webp) center/contain no-repeat;cursor:pointer;image-rendering:pixelated}
#obr .body{flex:1;min-height:0;overflow-y:auto;padding:0 16px 8px}
#obr .sub{margin:2px 0 6px;text-align:center;color:#c9ad88;font-size:14px}#obr .sub b{color:#ffd97a;font-weight:600}
#obr .status{display:flex;gap:10px;align-items:center;margin:6px 0 10px;padding:7px 12px;border-radius:10px;border:1px solid #6b3a2a;background:#1c0a08;font-size:14px}
#obr .status .dot{width:10px;height:10px;border-radius:50%;flex:none;background:#5fd36b;box-shadow:0 0 8px #5fd36b}
#obr .status.warn{border-color:#a8742a;background:#2b1a09}#obr .status.warn .dot{background:#ffb23a;box-shadow:0 0 8px #ffb23a}
#obr .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
#obr .stat{background:linear-gradient(180deg,#341512,#2a100d);border:1px solid #6b3a2a;border-radius:12px;padding:9px 10px 8px}
#obr .stat .l{font-size:12px;color:#c9ad88}#obr .stat .v{font:700 22px/1.15 Pridi,Sarabun,serif;color:#ffd97a;font-variant-numeric:tabular-nums}#obr .stat .d{font-size:12px;color:#c9ad88}
#obr .lv{margin:10px 0;background:linear-gradient(180deg,#341512,#2a100d);border:1px solid #8a5a2a;border-radius:12px;padding:10px 14px}
#obr .lvh{display:flex;align-items:center;gap:10px;flex-wrap:wrap}#obr .lvb{font:700 18px Pridi,Sarabun,serif;color:#fff3d0}#obr .arrow{color:#e8b84a}
#obr .up{margin-left:auto;font:700 13px Pridi,Sarabun,serif;background:linear-gradient(90deg,#ffd97a,#e8b84a);color:#3a1405;border-radius:999px;padding:3px 12px}
#obr .bar{height:14px;border-radius:999px;background:#120605;border:1px solid #6b3a2a;overflow:hidden;margin-top:8px}
#obr .bar i{display:block;height:100%;background:linear-gradient(90deg,#b8801f,#ffd97a);border-radius:999px;transition:width 1.2s cubic-bezier(.2,.8,.2,1)}
#obr .barl{display:flex;justify-content:space-between;font-size:12px;color:#c9ad88;margin-top:4px}
#obr .cols{display:grid;grid-template-columns:1.4fr 1fr;gap:10px}
#obr .card{background:linear-gradient(180deg,#341512,#2a100d);border:1px solid #6b3a2a;border-radius:12px;padding:10px;min-width:0}
#obr .card h3{margin:0 0 8px;padding-bottom:6px;border-bottom:1px solid #5a2e24;font:600 16px Pridi,Sarabun,serif;color:#e8b84a;display:flex;gap:8px}#obr .card h3 span{font:400 12px Sarabun;color:#c9ad88;margin-left:auto}
#obr .chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
#obr .chip{font:inherit;font-size:13px;cursor:pointer;background:#190908;color:#f6e7c8;border:1px solid #6b3a2a;border-radius:999px;padding:3px 11px;min-height:30px;display:inline-flex;gap:5px;align-items:center}
#obr .chip i{width:8px;height:8px;border-radius:50%}#obr .chip.on{border-color:#e8b84a;background:#3a1410;color:#fff}
#obr .items{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:7px;max-height:300px;overflow:auto}
#obr .it{position:relative;background:#190908;border:2px solid var(--c);border-radius:10px;padding:18px 6px 6px;text-align:center}
#obr .it img{width:36px;height:36px;object-fit:contain}
#obr .it .n{font-size:11.5px;line-height:1.2;margin-top:2px;min-height:27px}#obr .it .g{font-size:10.5px;color:var(--c);font-weight:600}
#obr .it .c{position:absolute;right:5px;top:3px;font:700 12px Pridi,Sarabun,serif;color:#fff;background:#000a;border-radius:6px;padding:0 6px}
#obr .mon{display:grid;grid-template-columns:1fr auto;gap:2px 8px;align-items:center;padding:5px 0;border-bottom:1px dashed #5a2e24}#obr .mon:last-child{border:0}
#obr .mon .nm{font-size:13.5px;line-height:1.2}#obr .mon .nm small{display:block;color:#c9ad88;font-size:11px}
#obr .mon .ct{font:700 15px Pridi,Sarabun,serif;color:#ffd97a}
#obr .mon .mb{grid-column:1/3;height:5px;border-radius:9px;background:#120605;overflow:hidden}#obr .mon .mb i{display:block;height:100%;background:linear-gradient(90deg,#a5271f,#ff8a5a)}
#obr .mail{margin-top:10px;padding:8px 12px;border:1px dashed #a67a22;border-radius:10px;background:#1c0b08;font-size:13.5px}
#obr .foot{flex:none;padding:10px 14px 12px;border-top:1px solid #5a2e24}
#obr .acts{display:grid;grid-template-columns:1fr 1fr;gap:10px;max-width:460px;margin:0 auto}
#obr .btn{min-height:46px;border-radius:12px;padding:8px 14px;font:700 15px Pridi,Sarabun,serif;border:2px solid #e8b84a;color:#fff3d0;cursor:pointer;white-space:nowrap}
#obr .btn.pri{background:linear-gradient(#d23a2f,#8a1912);box-shadow:0 4px 0 #3a0d09}#obr .btn.sec{background:linear-gradient(#4a2a14,#2a1409);color:#ffd97a;border-color:#a67a22;box-shadow:0 4px 0 #1a0a05}
#obr .note{text-align:center;font-size:12px;color:#c9ad88;margin-top:8px}#obr .note b{color:#ffd97a}
@media(max-width:600px){#obr .modal{border-width:34px;border-image-width:34px}#obr .in{margin:-16px}#obr .ribbon{font-size:16px;width:92%}#obr .cols{grid-template-columns:1fr}#obr .items{max-height:none}header{padding:16px 46px 6px}}
@media(max-height:520px){#obr .modal{border-width:20px;border-image-width:20px;max-height:calc(100dvh - 20px)}#obr .in{margin:-10px}#obr header{padding:8px 40px 0}#obr .ribbon{width:min(200px,50%);font-size:13px}#obr .stat .v{font-size:16px}#obr .stat .d{display:none}#obr .btn{min-height:34px;padding:3px 14px;font-size:14px}#obr .note{display:none}#obr .items{max-height:none}}
`;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const fmt = (n: number) => Math.round(n).toLocaleString("th-TH");

export function showOfflineReport(r: BotReport, deps: ReportDeps) {
  document.getElementById("obr")?.remove();
  if (!document.getElementById("obr-css")) { const st = document.createElement("style"); st.id = "obr-css"; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement("div"); root.id = "obr";
  const mapName = MAPS[r.map]?.name ?? r.map;
  const up = r.lv1 > r.lv0;
  const nItems = r.items.reduce((a, b) => a + b.n, 0);
  const color = (q?: number) => (q === undefined ? "#9aa0a6" : QUALITY_GLOW[q] ?? "#c9c9c9");
  const status = r.out
    ? { cls: "warn", text: `สตามิน่าบอทหมด · ได้ EXP/ไอเท็มเฉพาะ ${fmtStamina(r.ms)} แรก · หลังจากนั้นบอทอยู่ต่อแต่ไม่ได้รับ EXP และไอเท็มจนถึง 05:00` }
    : { cls: "ok", text: `บอทฝึกตลอดเวลาที่ออฟไลน์ (${fmtStamina(r.ms)})` };
  const maxMon = Math.max(1, ...r.mons.map((m) => m.n));
  const qs = [...new Set(r.items.filter((i) => i.q !== undefined).map((i) => i.q!))].sort((a, b) => qRank(b) - qRank(a));
  root.innerHTML = `<div class="modal" role="dialog" aria-label="รายงานการฝึกออฟไลน์"><div class="in">
    <header><div class="ribbon">รายงานการฝึกออฟไลน์</div><button class="x" data-a="close" aria-label="ปิด"></button></header>
    <div class="body">
      <p class="sub">ขณะที่คุณไม่อยู่ <b>${fmtStamina(r.awayMs)}</b> · บอทฝึกจริง <b>${fmtStamina(r.ms)}</b> ที่ <b>${esc(mapName)}</b></p>
      <div class="status ${status.cls}"><span class="dot"></span><span>${status.text}</span></div>
      <div class="stats">
        <div class="stat"><div class="l">มอนสเตอร์ที่ล้ม</div><div class="v">${fmt(r.kills)}</div><div class="d">เฉลี่ย ${fmt(r.kills / Math.max(1 / 60, r.ms / 3_600_000))} ตัว/ชม.</div></div>
        <div class="stat"><div class="l">EXP ที่ได้รับ</div><div class="v">${fmt(r.exp)}</div><div class="d">${r.vip ? `VIP +${OFFLINE_VIP_EXP_PCT}%` : `+${fmt(r.exp / Math.max(1, r.kills))} ต่อตัว`}</div></div>
        <div class="stat"><div class="l">ไอเทมที่ได้</div><div class="v">${fmt(nItems)}</div><div class="d">${r.items.length} ชนิด · เข้ากระเป๋าแล้ว</div></div>
      </div>
      <div class="lv"><div class="lvh"><span class="lvb">Lv.${r.lv0}</span><span class="arrow">➜</span><span class="lvb">Lv.${r.lv1}</span>${up ? `<span class="up">เลเวลอัป!</span>` : ""}</div>
        <div class="bar"><i style="width:${r.pct0}%"></i></div><div class="barl"><span>เริ่มที่ ${r.pct0}%</span><span>ตอนนี้ ${r.pct1}%${up ? " ของเลเวลใหม่" : ""}</span></div></div>
      <div class="cols">
        <div class="card"><h3>ไอเทมที่ได้ <span>${r.items.length} ชนิด · ${fmt(nItems)} ชิ้น</span></h3>
          ${qs.length ? `<div class="chips"><button class="chip on" data-q="all">ทั้งหมด</button>${qs.map((q) => `<button class="chip" data-q="${q}"><i style="background:${color(q)}"></i>${esc(QUALITY_NAMES[q] ?? "")}</button>`).join("")}</div>` : ""}
          <div class="items"></div></div>
        <div class="card"><h3>มอนสเตอร์ที่ล้ม</h3>${r.mons.map((m) => `<div class="mon"><div class="nm">${esc(MOBS[m.type]?.name ?? m.type)}<small>${Math.round((m.n / Math.max(1, r.kills)) * 100)}% ของทั้งหมด</small></div><div class="ct">${fmt(m.n)}</div><div class="mb"><i style="width:${(m.n / maxMon) * 100}%"></i></div></div>`).join("")}</div>
      </div>
      ${r.mailed ? `<div class="mail">กระเป๋าอุปกรณ์เต็ม · ส่งอุปกรณ์ <b>${fmt(r.mailed)}</b> ชิ้นเข้าจดหมายแล้ว</div>` : ""}
    </div>
    <footer class="foot"><div class="acts"><button class="btn pri" data-a="sell">ขายของ</button><button class="btn sec" data-a="resume">เริ่มบอทต่อ</button></div>
      <div class="note">ฝึกออฟไลน์ได้วันละ <b>${BOT_STAMINA_MS / 3_600_000} ชม.</b> · VIP <b>${BOT_STAMINA_VIP_MS / 3_600_000} ชม.</b> และได้ EXP เพิ่ม ${OFFLINE_VIP_EXP_PCT}%</div></footer>
  </div></div>`;
  const grid = root.querySelector<HTMLElement>(".items")!;
  const draw = (filter: number | null) => {
    const list = r.items.filter((i) => filter === null || i.q === filter).sort((a, b) => (b.q === undefined ? -1 : qRank(b.q)) - (a.q === undefined ? -1 : qRank(a.q)) || b.n - a.n);
    grid.innerHTML = list.map((i) => {
      const d = ITEMS[i.item];
      const ic = slotIcon(d);   // ไอคอนเดียวกับกระเป๋า (อุปกรณ์ใช้ eqIcon)
      const img = ic.iconUrl ? `<img src="${ic.iconUrl}"${ic.iconSrcset ? ` srcset="${ic.iconSrcset}"` : ""} alt=""${ic.pixel ? ' style="image-rendering:pixelated"' : ""}>` : "";
      return `<div class="it" style="--c:${color(i.q)}"><span class="c">×${fmt(i.n)}</span>${img}<div class="n">${esc(d?.name ?? i.item)}</div>${i.q !== undefined ? `<div class="g">${esc(QUALITY_NAMES[i.q] ?? "")}</div>` : ""}</div>`;
    }).join("");
  };
  draw(null);
  requestAnimationFrame(() => requestAnimationFrame(() => { const b = root.querySelector<HTMLElement>(".bar i"); if (b) b.style.width = `${up ? 100 : r.pct1}%`; if (b && up) setTimeout(() => { b.style.transition = "none"; b.style.width = "0%"; requestAnimationFrame(() => { b.style.transition = ""; b.style.width = `${r.pct1}%`; }); }, 1300); }));
  const close = () => root.remove();
  root.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === root) { close(); return; }
    const chip = t.closest<HTMLElement>("[data-q]");
    if (chip) { root.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c === chip)); draw(chip.dataset.q === "all" ? null : Number(chip.dataset.q)); return; }
    const a = t.closest<HTMLElement>("[data-a]")?.dataset.a;
    if (a === "close") close();
    else if (a === "sell") { close(); deps.sell(); }
    else if (a === "resume") { close(); deps.resume(); }
  });
  document.body.appendChild(root);
}
