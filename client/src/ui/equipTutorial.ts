// tutorial แบบชี้ปุ่ม (วงกระพริบ + ลูกศร + ข้อความ) ไม่บังการกด · ข้ามได้ / หมดเวลา 3 นาทีแล้วเลิกเอง
// startEquipTutorial: หลังรับชุดมือใหม่จากชาวบ้าน (ผู้ใช้สั่ง 2026-10-21): ชี้ปุ่มกระเป๋า → เปิดกระเป๋าแล้วชี้ปุ่ม "สวมอัตโนมัติ" → กดแล้วจบ (สวมของจริงตัดสินที่ server)
// startSkillTutorial: หลังเปลี่ยนอาชีพ (ผู้ใช้สั่ง 2026-11-01 "พอเปลี่ยนคลาสแล้ว ให้สอนการอัพสกิลด้วย"): ปุ่มสกิล → เลือกสกิล → + → ยืนยัน
const CSS = `
#tut-ring{position:fixed;z-index:10000;pointer-events:none;border:3px solid #ffd65a;border-radius:14px;box-shadow:0 0 0 4px rgba(255,214,90,.35),0 0 18px 6px rgba(255,200,60,.55);animation:tut-pulse 1s ease-in-out infinite}
#tut-arrow{position:fixed;z-index:10000;pointer-events:none;font-size:34px;line-height:1;color:#ffd65a;text-shadow:0 2px 0 #5a2a00,0 0 8px #000;animation:tut-bob .8s ease-in-out infinite alternate}
#tut-tip{position:fixed;z-index:10001;max-width:min(300px,calc(100vw - 24px));padding:10px 12px;border-radius:12px;background:linear-gradient(#4a1418,#2a0a0c);border:2px solid #e9c76a;color:#ffefc2;font:600 15px/1.4 var(--font,Sarabun,sans-serif);box-shadow:0 6px 18px #000a}
#tut-tip button{margin-top:6px;float:right;min-height:32px;padding:2px 12px;border-radius:8px;border:1px solid #c9a55a;background:transparent;color:#e9d7a8;font:inherit;font-size:13px;cursor:pointer}
@keyframes tut-pulse{50%{transform:scale(1.06);opacity:.75}}
@keyframes tut-bob{to{transform:translateY(8px)}}
@media (prefers-reduced-motion: reduce){#tut-ring,#tut-arrow{animation:none}}
`;
const visible = (el: Element | null): el is HTMLElement => !!el && (el as HTMLElement).getClientRects().length > 0 && (el as HTMLElement).getBoundingClientRect().width > 0;
const firstVisible = (sels: string[]): HTMLElement | null => { for (const s of sels) for (const el of Array.from(document.querySelectorAll(s))) if (visible(el) && !(el as HTMLButtonElement).disabled) return el as HTMLElement; return null; };
const isOpen = (id: string) => { const b = document.getElementById(id); return !!b && !b.hidden; };

/** ขั้นตอนตอนนี้: ชี้ปุ่มไหน ข้อความอะไร · finish = กดปุ่มนี้แล้วจบพร้อมข้อความ · null = ไม่ต้องชี้ (ซ่อนวง) · "end" = จบเลย */
type Step = { sels: string[]; text: string; finish?: { msg: string } } | null | { end: string };
let running = false;

function runTutorial(deps: { toast(text: string): void }, step: () => Step): void {
  if (running) return;
  running = true;
  if (!document.getElementById("tut-css")) { const st = document.createElement("style"); st.id = "tut-css"; st.textContent = CSS; document.head.appendChild(st); }
  const ring = document.createElement("div"); ring.id = "tut-ring";
  const arrow = document.createElement("div"); arrow.id = "tut-arrow";
  const tip = document.createElement("div"); tip.id = "tut-tip"; tip.setAttribute("role", "status");
  const txt = document.createElement("div"); const skip = document.createElement("button"); skip.type = "button"; skip.textContent = "ข้าม";
  tip.append(txt, skip);
  document.body.append(ring, arrow, tip);
  const started = Date.now();
  let cur: Step = null, target: HTMLElement | null = null;
  const end = (msg?: string) => {
    if (!running) return;
    running = false; clearInterval(timer); document.removeEventListener("click", onClick, true);
    ring.remove(); arrow.remove(); tip.remove();
    if (msg) deps.toast(msg);
  };
  skip.onclick = () => end();
  const onClick = (e: Event) => {
    const s = cur;
    if (s && "sels" in s && s.finish && target && (e.target as Node | null) && target.contains(e.target as Node)) { const m = s.finish.msg; setTimeout(() => end(m), 300); }
  };
  document.addEventListener("click", onClick, true);
  const place = () => {
    if (Date.now() - started > 180_000) { end(); return; }
    cur = step();
    if (cur && "end" in cur) { end(cur.end); return; }
    target = cur ? firstVisible(cur.sels) : null;
    if (!cur || !target) { ring.hidden = arrow.hidden = true; if (cur) txt.textContent = cur.text; return; }
    ring.hidden = arrow.hidden = false;
    txt.textContent = cur.text;
    const r = target.getBoundingClientRect(), pad = 6, W = innerWidth, H = innerHeight;
    Object.assign(ring.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    const below = r.top + r.height / 2 < H / 2;   // ปุ่มอยู่ครึ่งบนจอ = ลูกศร/ข้อความอยู่ใต้ปุ่ม
    arrow.textContent = below ? "▲" : "▼";
    const cx = r.left + r.width / 2;
    arrow.style.left = `${cx - 14}px`; arrow.style.top = below ? `${r.bottom + pad + 4}px` : `${r.top - pad - 40}px`;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = `${Math.max(12, Math.min(W - tw - 12, cx - tw / 2))}px`;
    tip.style.top = below ? `${Math.min(H - th - 12, r.bottom + pad + 44)}px` : `${Math.max(12, r.top - pad - 44 - th)}px`;
  };
  const timer = window.setInterval(place, 200);
  place();
}

const BAG_BTN = ['.cm-btn[data-cm="bag"]', '#menu button[data-panel="bag"]', '[data-panel="bag"]'];
const AUTO_BTN = ['[data-tut="auto-equip"]'];
export function startEquipTutorial(deps: { toast(text: string): void }): void {
  runTutorial(deps, () => {
    if (!isOpen("bag")) return { sels: BAG_BTN, text: "แตะ กระเป๋า เพื่อดูชุดมือใหม่ที่ได้รับ" };
    if (!firstVisible(AUTO_BTN)) return { end: "กดปุ่ม \"สวมอัตโนมัติ\" หรือแตะอุปกรณ์ในกระเป๋าเพื่อสวมใส่" };
    return { sels: AUTO_BTN, text: "แตะ สวมอัตโนมัติ เพื่อใส่ชุดมือใหม่ทั้งหมดทีเดียว", finish: { msg: "สวมชุดมือใหม่แล้ว! ไปล่าปูนาที่บ้านปากอ่าวตามลูกศรได้เลย" } };
  });
}

const SKILL_BTN = ['.cm-btn[data-cm="spellbook"]', '#coin-menu button[aria-label="สกิล"]', '[data-panel="skill-panel"]'];
const SK = "#skill-panel";
export function startSkillTutorial(deps: { toast(text: string): void }): void {
  runTutorial(deps, () => {
    if (!isOpen("skill-panel")) return { sels: SKILL_BTN, text: "เปลี่ยนอาชีพแล้ว! แตะ สกิล เพื่ออัพสกิลของอาชีพใหม่" };
    if (firstVisible([`${SK} .sk-btn.p`])) return { sels: [`${SK} .sk-btn.p`], text: "แตะ ยืนยัน เพื่อบันทึกสกิลที่อัพ", finish: { msg: "อัพสกิลแล้ว! สกิลที่เรียนจะขึ้นที่แถบสกิล กดใช้ตอนสู้ได้เลย" } };
    if (firstVisible([`${SK} .sk-rbtn.plus`])) return { sels: [`${SK} .sk-rbtn.plus`], text: "แตะ + เพื่อเพิ่มระดับสกิล (ใช้แต้มสกิล)" };
    return { sels: [`${SK} .sk-card`, `${SK} .sk-tile`], text: "แตะสกิลที่อยากอัพ แล้วกด + ด้านล่าง" };
  });
}
