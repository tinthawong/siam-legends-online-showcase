// แถบร่ายสกิลบอส (บนจอกลาง) + เกจตัดชาร์จ + ป้ายประกาศ (ธาตุเปลี่ยน) — DOM overlay เหมือน HUD ส่วนอื่นของเกม
// สไตล์ตามดีโม: แถบสีดำขอบเทา เติมแดงจากซ้ายไปขวา ชื่อสกิลกลางแถบ · ไม่รับการแตะ (pointer-events: none)
const CSS_ID = "bossfx-css";
const CSS = `
.bfx-top{position:fixed;left:50%;top:calc(116px + env(safe-area-inset-top));transform:translateX(-50%);z-index:7;width:min(70vw,420px);display:grid;gap:5px;pointer-events:none;font-family:Kanit,"Noto Sans Thai",system-ui,sans-serif}
.bfx-cast{position:relative;height:24px;border:1px solid #2b3138;border-radius:4px;background:#0a0c0e;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.5)}
.bfx-cast i{position:absolute;inset:0 auto 0 0;width:0;background:linear-gradient(90deg,#7d1f1a,#d0392e)}
.bfx-cast span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;letter-spacing:.3px;color:#fff;text-shadow:0 1px 2px #000}
.bfx-cut{position:relative;height:16px;border:1px solid #3b4a6a;border-radius:4px;background:#080b14;overflow:hidden}
.bfx-cut i{position:absolute;inset:0 auto 0 0;width:0;background:linear-gradient(90deg,#3b6fd8,#9fc4ff)}
.bfx-cut span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;color:#eaf2ff;text-shadow:0 1px 2px #000}
.bfx-banner{position:fixed;left:50%;top:calc(170px + env(safe-area-inset-top));z-index:7;transform:translateX(-50%) scale(.6);min-width:min(80vw,300px);padding:8px 18px;border:3px solid var(--bfx-c,#ccc);border-radius:10px;background:rgba(8,8,12,.74);text-align:center;opacity:0;pointer-events:none;font-family:Kanit,"Noto Sans Thai",system-ui,sans-serif}
.bfx-banner small{display:block;font-size:14px;font-weight:600;color:#ece6d8}
.bfx-banner b{display:block;font-size:26px;line-height:1.2;color:var(--bfx-c,#fff)}
.bfx-banner.on{animation:bfx-ban 2s ease-out forwards}
@keyframes bfx-ban{0%{opacity:0;transform:translateX(-50%) scale(.6)}8%{opacity:1;transform:translateX(-50%) scale(1.08)}14%{transform:translateX(-50%) scale(1)}75%{opacity:1}100%{opacity:0;transform:translateX(-50%) scale(1)}}
body.reduce-motion .bfx-banner.on{animation-duration:.01s}
`;

export class CastBarUi {
  private root: HTMLDivElement | null = null;
  private cast!: HTMLDivElement; private fill!: HTMLElement; private label!: HTMLElement;
  private cut!: HTMLDivElement; private cutFill!: HTMLElement; private cutLabel!: HTMLElement;
  private banner: HTMLDivElement | null = null;

  private mount() {
    if (this.root) return;
    if (!document.getElementById(CSS_ID)) { const st = document.createElement("style"); st.id = CSS_ID; st.textContent = CSS; document.head.appendChild(st); }
    const r = document.createElement("div"); r.className = "bfx-top"; r.setAttribute("aria-hidden", "true");
    r.innerHTML = `<div class="bfx-cast" hidden><i></i><span></span></div><div class="bfx-cut" hidden><i></i><span></span></div>`;
    document.body.appendChild(r);
    this.root = r;
    this.cast = r.querySelector(".bfx-cast")!; this.fill = this.cast.querySelector("i")!; this.label = this.cast.querySelector("span")!;
    this.cut = r.querySelector(".bfx-cut")!; this.cutFill = this.cut.querySelector("i")!; this.cutLabel = this.cut.querySelector("span")!;
  }
  /** t/dur = ความคืบหน้าแถบร่าย (วินาที) · col = สีเติม (ไม่ใส่ = แดง) */
  setCast(name: string, t: number, dur: number, col = "") {
    this.mount();
    if (this.cast.hidden) this.cast.hidden = false;
    if (this.label.textContent !== name) this.label.textContent = name;
    this.fill.style.width = `${Math.min(100, Math.max(0, t / dur * 100)).toFixed(1)}%`;
    this.fill.style.background = col ? `linear-gradient(90deg,#3a2570,${col})` : "";
  }
  hideCast() { if (this.root && !this.cast.hidden) this.cast.hidden = true; }
  /** เกจตัดชาร์จ (ระเบิดแกนรุ้ง): gauge/need = ดาเมจที่ลงแกนอกแล้ว/ที่ต้องใช้ */
  setGauge(gauge: number, need: number) {
    this.mount();
    this.cut.hidden = false;
    this.cutFill.style.width = `${Math.min(100, Math.max(0, gauge / Math.max(1, need) * 100)).toFixed(1)}%`;
    this.cutLabel.textContent = `ตัดชาร์จ ${Math.min(gauge, need).toLocaleString("en-US")} / ${need.toLocaleString("en-US")}`;
  }
  hideGauge() { if (this.root && !this.cut.hidden) this.cut.hidden = true; }
  /** ป้ายกลางจอบน 2 วินาที (เช่น "ธาตุเปลี่ยน" / "ไฟ → น้ำ") hue = สีขอบ */
  showBanner(a: string, b: string, color: string) {
    if (!document.getElementById(CSS_ID)) this.mount();
    this.banner?.remove();
    const el = document.createElement("div"); el.className = "bfx-banner"; el.style.setProperty("--bfx-c", color);
    el.innerHTML = `<small></small><b></b>`;
    el.querySelector("small")!.textContent = a; el.querySelector("b")!.textContent = b;
    document.body.appendChild(el); void el.offsetWidth; el.classList.add("on");
    this.banner = el;
    window.setTimeout(() => { if (this.banner === el) { el.remove(); this.banner = null; } }, 2100);
  }
  hideBanner() { this.banner?.remove(); this.banner = null; }
  destroy() { this.root?.remove(); this.root = null; this.hideBanner(); }
}
