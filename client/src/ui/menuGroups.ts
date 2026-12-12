// แผง "เพิ่มเติม" จัดเป็นหมวดมีหัวข้อ (ผู้ใช้สั่ง 2026-10-30 "จัดระเบียบไอคอนแบบนี้") · ใช้ทั้งแถบเมนูปกติ (coinBar) และ hud2
// เรียก groupMenuPanel(panel) หลังเติมปุ่มเข้าแผงทุกครั้ง: เรียงปุ่มตามหมวด แทรกหัวข้อ · หมวดที่ไม่มีปุ่มแสดง = ซ่อนหัวข้อ · ปุ่มที่ไม่อยู่ในหมวดไหนไปท้าย "อื่น ๆ"
export const MENU_GROUPS: readonly { title: string; ids: readonly string[] }[] = [
  { title: "ตัวละคร", ids: ["emblem", "bag", "storage", "spellbook", "rebirth", "pet", "mount", "collection", "achievement", "bot"] },
  { title: "ผจญภัย", ids: ["notice", "map", "dungeon", "tower", "duel", "worldboss", "rank", "element"] },
  { title: "ประลอง", ids: ["arena", "guildwar", "yuttha"] },   // หมวด PvP (ผู้ใช้สั่ง 2026-11-01 "แยกหมวดหมู่ด้วย")
  { title: "สังคมและชุมชน", ids: ["party", "elephant", "friends", "referral", "discord", "facebook"] },
  { title: "ไอเท็มและร้านค้า", ids: ["siampack", "shop", "market", "mall", "topup", "gacha", "cardgacha", "pass"] },
  { title: "ข่าวสารและรางวัล", ids: ["mail", "announce", "event", "chest"] },
  { title: "ตั้งค่าและช่วยเหลือ", ids: ["gear", "wiki", "report"] },
];
const OTHER = "อื่น ๆ";

export const MENU_GROUP_CSS = `
#coin-menu .cm-panel .cm-sec { grid-column: 1 / -1; flex: 0 0 100%; box-sizing: border-box; display: flex; align-items: center; gap: 6px; margin: 2px 4px 0; padding-bottom: 1px; border-bottom: 1px solid rgba(233,185,73,.4); color: var(--gold, #e9b949); font-size: 12px; font-weight: 700; line-height: 1.2; text-shadow: 0 1px 2px #000; }
#coin-menu .cm-panel .cm-sec::before { content: "✦"; }
#coin-menu .cm-panel .cm-sec[hidden] { display: none; }
`;
let cssOn = false;

const isBtn = (e: Element): e is HTMLElement => e instanceof HTMLElement && !!e.dataset.cm;
/** ปุ่มในแผง (ไม่รวมหัวข้อ) ตามลำดับที่อยู่ตอนนี้ */
export const panelButtons = (panel: HTMLElement): HTMLElement[] => Array.from(panel.children).filter(isBtn);

/** ป้ายชื่อปุ่มในแผงที่ยาวเกินปุ่ม (เปลี่ยนอาชีพ · สงครามกิลด์ ฯลฯ · ผู้ใช้แจ้ง 2026-11-01 "คำมาไม่ครบ"): ย่อตัวอักษรทีละ 0.5px จนพอดี (ไม่ต่ำกว่า 9px) แทนการตัดเป็น "…" · เรียกหลังแผงแสดง (ซ่อนอยู่วัดความกว้างไม่ได้) */
export function fitPanelLabels(panel: HTMLElement): void {
  if (panel.hidden) return;
  for (const el of Array.from(panel.querySelectorAll<HTMLElement>(".cm-label"))) {
    el.style.fontSize = "";
    if (!el.clientWidth) continue;
    let fs = parseFloat(getComputedStyle(el).fontSize) || 12;
    while (el.scrollWidth > el.clientWidth + 0.5 && fs > 9) { fs -= 0.5; el.style.fontSize = `${fs}px`; }
  }
}

export function groupMenuPanel(panel: HTMLElement): void {
  if (!cssOn) { cssOn = true; const st = document.createElement("style"); st.textContent = MENU_GROUP_CSS; document.head.appendChild(st); }
  const btns = panelButtons(panel), byId = new Map(btns.map((b) => [b.dataset.cm!, b]));
  const heads = new Map(Array.from(panel.querySelectorAll<HTMLElement>(":scope > .cm-sec")).map((h) => [h.dataset.sec!, h]));
  const head = (t: string) => { let h = heads.get(t); if (!h) { h = document.createElement("div"); h.className = "cm-sec"; h.dataset.sec = t; h.textContent = t; h.setAttribute("role", "presentation"); } return h; };
  const want: HTMLElement[] = [], used = new Set<string>();
  const section = (t: string, list: HTMLElement[]) => {
    if (!list.length) return;
    const h = head(t), hide = list.every((b) => b.hidden);
    if (h.hidden !== hide) h.hidden = hide;   // ตั้งเฉพาะตอนเปลี่ยน (ตัวเฝ้า DOM ของเมนูนับทุกการแก้ hidden)
    want.push(h, ...list);
  };
  for (const g of MENU_GROUPS) { const list = g.ids.map((id) => byId.get(id)).filter((b): b is HTMLElement => !!b); list.forEach((b) => used.add(b.dataset.cm!)); section(g.title, list); }
  section(OTHER, btns.filter((b) => !used.has(b.dataset.cm!)));
  for (const [t, h] of heads) if (!want.includes(h)) { h.remove(); heads.delete(t); }
  if (panel.children.length === want.length && want.every((n, i) => panel.children[i] === n)) return;
  for (const n of want) panel.appendChild(n);
}
