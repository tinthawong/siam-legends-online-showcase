import type { Net } from "./net";
import type { ServerMsg } from "../../shared/protocol";
import { NPCS, QUESTS, type QuestDef, type QuestLog } from "../../shared/quests";
import { createQuestBar, type QuestUiDeps } from "./ui/questUi";
import { createQuestBook } from "./ui/questBook";
import { createRewardPopup } from "./ui/rewardPopup";

// คุยกับ NPC (แถบบทพูด #qbar) · รายการเควส (ลิ้นชัก #quest-panel) · ตัวติดตาม (#qtrack) — server ตัดสินทุกอย่าง หน้านี้แค่แสดงและส่งปุ่มที่กด (ข้อความที่ส่งไป server เหมือนเดิม)

export interface QuestNav { focus(id: string | null): void; go(id?: string, q?: QuestDef): void }

/** ข้อมูลจากตัวเกมที่ป๊อปอัพรางวัลต้องใช้ (เลเวล/กำลังสู้/เลเวลอัปกำลังแสดง) */
export interface RewardCtx { wallet?(): { money: number; gold: number }; /** บอทนำทำเควส (ปุ่ม "ไป + เริ่มบอท" / ป้ายบอททำงานในสมุดเควสต์) */ bot?: { start(id: string): void; stop(): void; active(): string | null }; level(): number; inCombat(): boolean; levelUpShowing(): boolean; /** เควสที่ระบบเด้งเองดูแล (qa.handles) → ป๊อปอัพรางวัลเดิมข้าม */ skip?(id: string): boolean }

export function bindQuests(net: Net, invCount: (item: string) => number, nav: QuestNav, ctx: RewardCtx) {
  let log: QuestLog = { active: {}, done: [] };
  let justDone = false; // เพิ่งส่งเควส: ถ้า NPC ไม่มีงานต่อ ไม่ต้องเปิดหน้า "ไม่มีงาน" ซ้ำ
  const openDrawer = () => {
    if (document.getElementById("quest-panel")!.hidden) document.querySelector<HTMLButtonElement>('#menu button[data-panel="quest-panel"]')?.click();
  };
  let bar: ReturnType<typeof createQuestBar>;
  let popup: ReturnType<typeof createRewardPopup>;
  const deps: QuestUiDeps = {
    log: () => log,
    inv: invCount,
    accept: (q) => net.send({ t: "quest_accept", id: q.id }),
    turnIn: (q) => { justDone = true; net.send({ t: "quest_done", id: q.id }); },
    navigate: (q) => { nav.focus(q.id); nav.go(q.id, q); },
    // แถวเควสในลิ้นชัก: พร้อมรับรางวัล (claim:"popup") = เปิดป๊อปอัพรางวัล · ที่เหลือ = รายละเอียดในแถบบทพูด
    detail: (q) => { if (popup.isReady(q.id)) popup.open(q.id); else bar.show("detail", q.npc, q, q.text.progress || q.text.offer); },
    focus: (id) => nav.focus(id),
    openDrawer,
  };
  bar = createQuestBar(deps);
  popup = createRewardPopup({
    log: () => log, inv: invCount, level: ctx.level, inCombat: ctx.inCombat, levelUpShowing: ctx.levelUpShowing, skip: ctx.skip,
    claim: (id) => net.send({ t: "claimQuest", id }),
    onClaimed: (next) => nav.focus(next[0] ?? null),   // ลูกศร/ตัวติดตามชี้เควสต่อไปหลังรับรางวัล
  });
  const questRoot = document.getElementById("quest-panel")!;
  const drawer = createQuestBook(questRoot, {
    ...deps, claimDaily: (id) => net.send({ t: "quest_claim", id }), claimQuest: (id) => net.send({ t: "claimQuest", id }),
    dailyChest: (p) => net.send({ t: "daily_chest", p }), cbtClaim: (lv) => net.send({ t: "cbt_claim", lv }), skip: (id) => net.send({ t: "quest_skip", id }),
    startBot: ctx.bot ? (id) => ctx.bot!.start(id) : undefined, stopBot: () => ctx.bot?.stop(), botActive: () => ctx.bot?.active() ?? null,
    level: ctx.level, wallet: ctx.wallet ?? (() => ({ money: 0, gold: 0 })),
  });   // สมุดเควสต์ (หน้าต่างเควสใหม่ · PC + มือถือ) + ตัวติดตามในจอเกม
  const refresh = () => { drawer.render(); popup.refresh(); };

  return {
    setLog(next: QuestLog) { log = next; refresh(); },
    /** server ตอบรับรางวัลสำเร็จ (quest_reward) */
    onReward: (m: Extract<ServerMsg, { t: "quest_reward" }>) => popup.onReward(m),
    /** การ์ดรางวัลใบเดียวกันแบบกำหนดรางวัลเอง (รับชุดมือใหม่จากชาวบ้าน) */
    openCustom: (id: string, o: Parameters<typeof popup.openCustom>[1]) => popup.openCustom(id, o),
    customDone: (next?: string[]) => popup.customDone(next),
    /** ล็อกเควสล่าสุดที่หน้าจอรู้ */
    log: () => log,
    /** กระเป๋าเปลี่ยน → เควสเก็บของนับใหม่ */
    refresh,
    openList() { drawer.render(); },
    dialog(m: Extract<ServerMsg, { t: "dialog" }>) {
      const after = justDone;
      justDone = false;
      if (after && m.stage === "idle") return;
      const q = m.quest ? QUESTS[m.quest] : null;
      const text = !q ? (NPCS[m.npc]?.greeting ?? "ตอนนี้ยังไม่มีงานให้ช่วย") : m.stage === "offer" ? q.text.offer
        : m.stage === "done" ? q.text.done : q.text.progress || "ยังทำไม่เสร็จเลยหรือ";
      bar.show(m.stage, m.npc, q, text);
    },
  };
}
