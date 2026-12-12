// แชทย่อมุมซ้ายล่างตามแบบ (hud2): แท็บ โลก/แมพ/ปาร์ตี้/กิลด์/กระซิบ + กล่องข้อความ + ช่องพิมพ์ + คำพูด + ส่ง
// ข้อมูล: ฟังเหตุการณ์ chatmsg ที่ chat.ts ส่งทุกข้อความสด · ส่งข้อความผ่าน deps.say (ตรรกะแชทเดิมทั้งหมด: เลเวลปลดล็อก/คูลดาวน์/คำสั่ง GM)
// ปุ่ม ⤢ เปิดหน้าแชทเต็มเดิม (ตั้งค่า/ปิดเสียง/รายงาน) · แท็บ "โลก" = ทุกช่อง (ตามแบบที่ข้อความปาร์ตี้/ระบบรวมอยู่ในนั้น)
export interface Hud2ChatDeps {
  say(text: string, ch: string): boolean;
  openFull(): void;
  quick: readonly string[];
}
interface Line { ch: string; name: string; text: string; me: boolean }
const TABS: { k: string; label: string }[] = [{ k: "world", label: "โลก" }, { k: "map", label: "แมพ" }, { k: "party", label: "ปาร์ตี้" }, { k: "guild", label: "กิลด์" }, { k: "whisper", label: "กระซิบ" }];
const TAG: Record<string, string> = { world: "โลก", map: "แมพ", party: "ปาร์ตี้", guild: "กิลด์", whisper: "กระซิบ", trade: "ซื้อขาย", lfg: "หาปาร์ตี้", sys: "ระบบ", exp: "ระบบ" };
const MAX_LINES = 60;

export function mountHud2Chat(d: Hud2ChatDeps): { destroy(): void } {
  document.getElementById("h2-chat")?.remove(); document.getElementById("h2-pet")?.remove();
  const root = document.createElement("div"); root.id = "h2-chat";
  const tabs = document.createElement("div"); tabs.className = "h2-ct";
  const box = document.createElement("div"); box.className = "h2-cb";
  const row = document.createElement("div"); row.className = "h2-cr";
  const input = document.createElement("input"); input.type = "text"; input.placeholder = "พิมพ์ข้อความ…"; input.maxLength = 200; input.autocomplete = "off"; input.setAttribute("aria-label", "ข้อความแชท");
  const quickBtn = document.createElement("button"); quickBtn.type = "button"; quickBtn.className = "h2-cq"; quickBtn.textContent = "คำพูด";
  const sendBtn = document.createElement("button"); sendBtn.type = "button"; sendBtn.className = "h2-cs"; sendBtn.textContent = "ส่ง";
  row.append(input, quickBtn, sendBtn);
  const quickPop = document.createElement("div"); quickPop.className = "h2-cqp"; quickPop.hidden = true;
  root.append(tabs, box, row, quickPop);
  document.body.appendChild(root);
  const pet = document.createElement("div"); pet.id = "h2-pet"; pet.hidden = true; document.body.appendChild(pet);

  const lines: Line[] = [];
  let tab = "world";
  const unread = new Set<string>();
  const tabBtns = new Map<string, HTMLButtonElement>();
  for (const t of TABS) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = t.label; b.dataset.k = t.k;
    const dot = document.createElement("span"); dot.className = "h2-dot"; dot.textContent = " ●"; dot.hidden = true; b.appendChild(dot);
    b.onclick = () => { tab = t.k; unread.delete(t.k); paintTabs(); paintLines(); };
    tabs.appendChild(b); tabBtns.set(t.k, b);
  }
  const full = document.createElement("button"); full.type = "button"; full.className = "h2-full"; full.textContent = "⤢"; full.setAttribute("aria-label", "เปิดแชทเต็ม"); full.onclick = () => d.openFull(); tabs.appendChild(full);
  const paintTabs = () => {
    for (const [k, b] of tabBtns) { b.classList.toggle("on", k === tab); (b.querySelector(".h2-dot") as HTMLElement).hidden = !unread.has(k) || k === tab; }
  };
  const inTab = (l: Line) => tab === "world" ? true : tab === l.ch || l.ch === "sys" || l.ch === "exp";
  const lineNode = (l: Line) => {
    const e = document.createElement("div"); e.className = `h2-l ${l.ch}`;
    const t = document.createElement("span"); t.className = "h2-tag"; t.textContent = `[${TAG[l.ch] ?? l.ch}]`;
    e.appendChild(t);
    if (l.name) { const n = document.createElement("span"); n.className = "h2-nm"; n.textContent = `${l.name}:`; e.appendChild(n); }
    const x = document.createElement("span"); x.className = "h2-tx"; x.textContent = l.text; e.appendChild(x);
    return e;
  };
  const paintLines = () => { box.replaceChildren(...lines.filter(inTab).slice(-30).map(lineNode)); box.scrollTop = box.scrollHeight; };

  let petTimer = 0;
  const onMsg = (e: Event) => {
    const m = (e as CustomEvent<{ ch?: string; text?: string; from?: { name?: string }; me?: boolean }>).detail;
    if (!m || !m.text) return;
    const l: Line = { ch: m.ch ?? "world", name: m.from?.name ?? "", text: m.text, me: !!m.me };
    lines.push(l); while (lines.length > MAX_LINES) lines.shift();
    if (inTab(l)) { box.appendChild(lineNode(l)); while (box.childElementCount > 30) box.firstElementChild?.remove(); box.scrollTop = box.scrollHeight; }
    else if (!l.me && TABS.some((t) => t.k === l.ch)) { unread.add(l.ch); paintTabs(); }
    if (l.ch === "sys" && /ให้คุณ$/.test(l.text)) {   // สัตว์เลี้ยงเก็บของให้ → ป้ายชมพูเหนือแชท 3 วินาที
      pet.textContent = ""; const h = document.createElement("span"); h.className = "h2-pet-h"; h.textContent = "♥"; const t = document.createElement("span"); t.textContent = l.text; pet.append(h, t); pet.hidden = false;
      clearTimeout(petTimer); petTimer = window.setTimeout(() => { pet.hidden = true; }, 3000);
    }
  };
  window.addEventListener("chatmsg", onMsg);

  const send = () => {
    const v = input.value.trim(); if (!v) return;
    if (d.say(v, tab)) input.value = "";
  };
  sendBtn.onclick = send;
  input.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); send(); } });
  input.addEventListener("keyup", (e) => e.stopPropagation());
  quickBtn.onclick = () => {
    quickPop.hidden = !quickPop.hidden;
    if (quickPop.hidden) return;
    quickPop.replaceChildren(...d.quick.map((q) => { const b = document.createElement("button"); b.type = "button"; b.textContent = q; b.onclick = () => { quickPop.hidden = true; d.say(q, tab); }; return b; }));
  };
  document.addEventListener("pointerdown", (e) => { if (!quickPop.hidden && !quickPop.contains(e.target as Node) && e.target !== quickBtn) quickPop.hidden = true; }, true);
  paintTabs();
  return { destroy() { window.removeEventListener("chatmsg", onMsg); root.remove(); pet.remove(); } };
}
