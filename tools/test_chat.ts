// เทสต์หน่วยของกติกาแชท (server/src/chat) รันด้วย: node tools/run_test_chat.mjs — ไม่ใช้ wrangler/ฐานข้อมูล
import { ChatEngine, type ChatDeps, type ItemSnap, type PlayerInfo } from "../server/src/chat/engine";
import { BadWordFilter, hasExternalContact, normalize } from "../server/src/chat/text";
import { CHANNEL_RULES, FILTER_STRIKES, GLOBAL_RATE, MAX_TEXT_LEN } from "../shared/chatConfig";
import BADWORDS from "../server/data/chat_badwords.th.json";

let pass = 0, fail = 0;
const ok = (cond: boolean, name: string, info?: unknown) => { if (cond) pass++; else { fail++; console.log(`  ✗ ${name}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

// ---- โลกจำลอง ----
let clock = 1_000_000;
const players = new Map<string, PlayerInfo>();
const inventory = new Map<string, Set<string>>();
const sanctions: { uid: string; until: number; reason: string; by: string }[] = [];
const add = (id: string, name: string, level = 10, map: string | null = "ban_pak_ao") => { players.set(id, { userId: id, name, level, map }); inventory.set(id, new Set()); return id; };
const deps: ChatDeps = {
  now: () => clock,
  player: (u) => players.get(u),
  byName: (n) => [...players.values()].find((p) => p.name.toLowerCase() === n.toLowerCase()),
  online: () => [...players.values()],
  isFriend: () => false,
  membersOf: () => null,
  verifyItems: async (u, ids): Promise<ItemSnap[] | null> => ids.every((i) => inventory.get(u)?.has(i)) ? ids.map((i) => ({ id: i, name: i, rarity: null, stats: null })) : null,
  onSanction: (uid, until, reason, by) => { sanctions.push({ uid, until, reason, by }); },
};
const fresh = () => { clock += 10 * 60_000; players.clear(); inventory.clear(); sanctions.length = 0; return new ChatEngine(deps, { badWords: BADWORDS.words }); };
const send = (e: ChatEngine, who: string, ch: any, text: string, extra: Record<string, unknown> = {}) => e.submit({ sender: who, ch, text, ...extra });
const code = (r: any) => (r.ok ? "OK" : r.code);

(async () => {
  group("ยืนยันตัวตน / ช่อง");
  { const e = fresh(); add("a", "Alice");
    ok(code(await send(e, "zzz", "world", "hi")) === "UNAUTHENTICATED", "ผู้ส่งที่ไม่มี session ถูกปฏิเสธ");
    ok(code(await e.submit({ sender: null, ch: "world", text: "hi" })) === "UNAUTHENTICATED", "ไม่มีผู้ส่ง");
    ok(code(await send(e, "a", "sys", "hi")) === "CHANNEL_READONLY", "sys ส่งไม่ได้");
    ok(code(await send(e, "a", "exp", "hi")) === "CHANNEL_READONLY", "exp ส่งไม่ได้");
    ok(code(await send(e, "a", "party", "hi")) === "CHANNEL_DISABLED", "ปาร์ตี้ยังไม่เปิด (ไม่มีระบบ)");
    ok(code(await send(e, "a", "guild", "hi")) === "CHANNEL_DISABLED", "กิลด์ยังไม่เปิด");
    ok(code(await send(e, "a", "nope" as any, "hi")) === "BAD_REQUEST", "ช่องที่ไม่รู้จัก");
  }

  group("เลเวลขั้นต่ำ");
  { const e = fresh(); add("low", "Low", 4); add("hi", "Hi", 5);
    const r: any = await send(e, "low", "world", "hello");
    ok(r.code === "LEVEL_LOCKED" && r.extra.need === 5, "เลเวล 4 ส่งโลกไม่ได้ + บอกเลเวลที่ต้องการ", r);
    ok(code(await send(e, "low", "trade", "ขาย")) === "LEVEL_LOCKED", "เลเวลต่ำส่ง trade ไม่ได้");
    ok(code(await send(e, "low", "lfg", "หาปาร์ตี้")) === "LEVEL_LOCKED", "เลเวลต่ำส่ง lfg ไม่ได้");
    ok(code(await send(e, "low", "map", "hello")) === "OK", "ช่องแมพไม่มีเกณฑ์เลเวล");
    ok(code(await send(e, "hi", "world", "hello")) === "OK", "เลเวล 5 ส่งโลกได้");
    players.get("low")!.level = 5; clock += 4000; const lr: any = await send(e, "low", "world", "hello again");
    ok(lr.ok, "เลเวลที่ MapRoom อัปเดตมีผลทันที", lr);
  }

  group("คูลดาวน์ต่อช่อง");
  { const e = fresh(); add("a", "Alice");
    ok(code(await send(e, "a", "world", "one")) === "OK", "ส่งโลกครั้งแรก");
    clock += 3000;
    const r: any = await send(e, "a", "world", "two");
    ok(r.code === "RATE_LIMITED" && r.extra.retryAfter === CHANNEL_RULES.world.cooldownMs - 3000, "โลกซ้ำภายใน 8 วิ → RATE_LIMITED + retryAfter", r);
    ok(code(await send(e, "a", "map", "three")) === "OK", "ช่องแมพไม่โดนคูลดาวน์ของโลก");
    clock += 5000; ok(code(await send(e, "a", "world", "four")) === "OK", "ครบ 8 วิส่งได้");
    clock += 2999; ok(code(await send(e, "a", "map", "five")) === "OK", "แมพส่งไปนานแล้ว (>3 วิ) ผ่าน");
    clock += 2999; ok(code(await send(e, "a", "map", "six")) === "RATE_LIMITED", "แมพต้องรอ 3 วิ (เหลือ 1ms)");
    clock += 1; ok(code(await send(e, "a", "map", "seven")) === "OK", "ครบ 3 วิ");
  }

  group("อัตราส่งรวมข้ามช่อง");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob");
    const chs = ["world", "map", "trade", "lfg", "whisper"] as const;
    const results: string[] = [];
    for (let i = 0; i < GLOBAL_RATE.max; i++) results.push(code(await send(e, "a", chs[i], `msg${i}`, chs[i] === "whisper" ? { to: "Bob" } : {})));
    ok(results.every((r) => r === "OK"), "5 ช่องแรกผ่าน", results);
    const r: any = await send(e, "a", "map", "msg-six");   // map ติดคูลดาวน์ 3 วิอยู่แล้ว ใช้ช่องที่ไม่ติด: ขยับเวลาให้พ้นคูลดาวน์ แต่ยังอยู่ใน 10 วิ
    clock += 3500;
    const r2: any = await send(e, "a", "map", "msg-seven");
    ok(r.code === "RATE_LIMITED" && r2.code === "RATE_LIMITED" && r2.extra.retryAfter > 0, "ข้อความที่ 6 ใน 10 วินาที ข้ามช่อง → RATE_LIMITED", [r, r2]);
    clock += GLOBAL_RATE.windowMs; ok(code(await send(e, "a", "map", "later")) === "OK", "พ้นหน้าต่าง 10 วิส่งได้อีก");
  }

  group("ข้อความซ้ำข้ามช่อง");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob");
    ok(code(await send(e, "a", "world", "ขายยาแดง ถูกมาก")) === "OK", "ข้อความแรก");
    clock += 9000;
    ok(code(await send(e, "a", "trade", "ขายยาแดง ถูกมาก")) === "DUPLICATE", "ข้อความเดียวกันข้ามช่องใน 30 วิ");
    ok(code(await send(e, "a", "trade", "ขายยาแดง   ถูกมาก ")) === "DUPLICATE", "ต่างแค่ช่องว่าง (หลัง normalize เหมือนกัน)");
    ok(code(await send(e, "b", "trade", "ขายยาแดง ถูกมาก")) === "OK", "คนละบัญชีไม่นับซ้ำ");
    clock += 31_000; ok(code(await send(e, "a", "lfg", "ขายยาแดง ถูกมาก")) === "OK", "เกิน 30 วิส่งซ้ำได้");
  }

  group("ลิงก์และช่องทางติดต่อภายนอก");
  { const blocked = [
      "เข้า http://evil.example/x", "https://a.b", "www.example.com", "ไปที่ example.com นะ", "ดูที่ shop.xyz", "bit.ly/abc ก็ได้ co.th",
      "line id: abc123", "Line ID abc", "add line abc", "แอดไลน์ abc", "ไอดีไลน์ abc", "l i n e i d abc", "L I N E : abc",
      "example dot com", "example (dot) com", "example[.]com", "example จุด com", "e x a m p l e . c o m", "w w w . x y z . n e t",
      "โทร 0812345678", "โทร 081-234-5678", "โทร 081 234 5678", "โทร 0 8 1 2 3 4 5 6 7 8", "เบอร์ ๐๘๑๒๓๔๕๖๗๘", "+66 81 234 5678",
      "ติดต่อ facebook นะ", "discord.gg/abc",
    ];
    const bad = blocked.filter((t) => !hasExternalContact(t));
    ok(bad.length === 0, "ลิงก์/ช่องทางติดต่อที่ต้องโดนบล็อกต้องโดนทั้งหมด", bad);
    const allowed = ["ขายยาแดง 100 เบี้ย", "ล่าปูแดงเลเวล 10", "ราคา 1500 เบี้ย", "ไปแมพที่ 2 กัน", "มาตีบอสกัน 5 คน", "ขาย 100 500 200 ชิ้น"];
    const wrong = allowed.filter((t) => hasExternalContact(t));
    ok(wrong.length === 0, "ข้อความปกติต้องไม่ถูกบล็อก", wrong);
    const e = fresh(); add("a", "Alice");
    ok(code(await send(e, "a", "map", "ดู example.com")) === "LINK_BLOCKED", "ผ่านด่านจริงได้ LINK_BLOCKED");
    ok(code(await send(e, "a", "world", "0812345678")) === "LINK_BLOCKED", "เบอร์โทรผ่านด่านจริง");
  }

  group("คำหยาบ (ใช้คำทดสอบตั้งต้นในไฟล์ json)");
  { const f = new BadWordFilter(BADWORDS.words, (BADWORDS as { allow?: string[] }).allow ?? []);
    const w = "พวกเลว";                               // คำในรายการ (ไม่มีแบบ "ไอ้พวกเลว")
    const spaced = [...w].join(" ");                  // "พ ว ก เ ล ว"
    ok(f.has(w), "ตรงตัว");
    ok(f.has(`เธอเป็น${w}จริง ๆ`), "อยู่กลางประโยค");
    ok(f.has(spaced), "คั่นช่องว่างทุกตัว", spaced);
    ok(f.has([...w].join("1")), "คั่นด้วยเลข");
    ok(f.has([...w].join(".")) && f.has([...w].join("-")) && f.has([...w].join("*")), "คั่นด้วย . - *");
    ok(f.has([...w].join("​")), "คั่นด้วย zero-width");
    ok(f.has(w.replace("เ", "เ‍")), "zero-width joiner ในคำ");
    ok(f.has("พวกเล้ว") || f.has("พวกเลว".replace("ว", "ว่")), "ใส่วรรณยุกต์แทรก");
    ok(f.has("พวกกกกกเลวววว"), "ซ้ำตัวอักษรยืดเสียง");
    ok(!f.has("ขายยาแดง ราคาถูก"), "ข้อความปกติไม่โดน");
    ok(f.mask(`ไอ้ ${w} มึง`, "***") === "ไอ้ *** มึง", "แทนเฉพาะคำด้วย ***", f.mask(`ไอ้ ${w} มึง`, "***"));
    ok(f.mask("เหี้ยยยยย", "***") === "***", "ตัวอักษรซ้ำท้ายคำปิดไปด้วย", f.mask("เหี้ยยยยย", "***"));
    ok(!f.has("ใครมีหีบสมบัติบ้าง") && !f.has("แมงดาทะเลยักษ์") && !f.has("ปืนกลสาดหนัก") && !f.has("ไปร้านค้า") && !f.has("เชียร์เอเชีย") && !f.has("REQUEST_FULL"), "คำปกติ/ชื่อในเกมที่มีคำต้องห้ามซ่อนอยู่ไม่โดน (allow + ไม่ใส่คำสั้นที่ชน)");
    ok(f.mask(spaced, "***") === "***", "แบบเว้นวรรคแทนทั้งช่วง", f.mask(spaced, "***"));
    // วรรณยุกต์ซ้อนผิดปกติ: normalize ยุบก่อนแสดง
    const stacked = normalize("เลว่่่้้");
    ok(stacked === "เลว่้", "ยุบวรรณยุกต์ซ้ำ/ซ้อนเกิน 2 ตัว", JSON.stringify(stacked));
    const e = fresh(); add("a", "Alice");
    const r: any = await send(e, "a", "map", `คุณคือ ${spaced}`);
    ok(r.ok && r.line.text === "คุณคือ ***", "ผ่านด่านจริง: แทนด้วย ***", r);
  }

  group("ถูกกรอง 3 ครั้งใน 5 นาที → จำกัดแชทอัตโนมัติ");
  { const e = fresh(); add("a", "Alice"); const w = BADWORDS.words[0];
    for (let i = 0; i < FILTER_STRIKES.count; i++) { clock += 4000; await send(e, "a", "map", `${w} ${i}`); }
    ok(sanctions.length === 1 && sanctions[0].by === "auto" && sanctions[0].until === clock + FILTER_STRIKES.muteMs, "บันทึก sanction อัตโนมัติ", sanctions);
    clock += 4000; const r: any = await send(e, "a", "map", "ปกติ");
    ok(r.code === "MUTED_UNTIL" && r.extra.until > clock && r.extra.reason, "ส่งไม่ได้ + MUTED_UNTIL มีเวลาและเหตุผล", r);
    clock += FILTER_STRIKES.muteMs + 1; ok(code(await send(e, "a", "map", "ปกติแล้ว")) === "OK", "หมดอายุเอง ไม่ต้องรีสตาร์ท");
    const e2 = fresh(); add("b", "Bob");
    clock += 0; await send(e2, "b", "map", `${w} 1`); clock += 4000; await send(e2, "b", "map", `${w} 2`); clock += FILTER_STRIKES.windowMs; clock += 4000; await send(e2, "b", "map", `${w} 3`);
    ok(sanctions.length === 0, "ถูกกรอง 2 ครั้งแล้วเว้นเกิน 5 นาที ไม่ถูกจำกัด");
  }

  group("การจำกัดแชทโดยทีมงาน");
  { const e = fresh(); add("a", "Alice");
    e.setMute("a", clock + 60_000, "สแปม");
    const r: any = await send(e, "a", "map", "hi");
    ok(r.code === "MUTED_UNTIL" && r.extra.reason === "สแปม", "ถูกจำกัด", r);
    ok(code(await send(e, "a", "whisper", "hi", { to: "Alice" })) === "MUTED_UNTIL", "จำกัดทุกช่อง รวมกระซิบ");
    clock += 60_001; ok(code(await send(e, "a", "map", "hi")) === "OK", "หมดอายุเอง");
    e.setMute("a", clock + 60_000, "x"); e.clearMute("a"); clock += 4000;
    ok(code(await send(e, "a", "map", "hello")) === "OK", "ยกเลิกได้");
  }

  group("ลำดับตรวจ (หยุดที่ข้อแรกที่ไม่ผ่าน)");
  { const e = fresh(); add("a", "Alice", 4);
    e.setMute("a", clock + 60_000, "x");
    ok(code(await send(e, "a", "world", "line id x")) === "LEVEL_LOCKED", "เลเวลมาก่อนจำกัดแชท");
    players.get("a")!.level = 10;
    ok(code(await send(e, "a", "world", "line id x")) === "MUTED_UNTIL", "จำกัดแชทมาก่อนลิงก์");
    e.clearMute("a");
    ok(code(await send(e, "a", "world", "x".repeat(MAX_TEXT_LEN + 1))) === "TOO_LONG", "ยาวเกิน 60");
    ok(code(await send(e, "a", "world", "x".repeat(MAX_TEXT_LEN))) === "OK", "ยาว 60 พอดี");
    ok(code(await send(e, "a", "map", "ก".repeat(400))) === "TOO_LONG", "ก้อนใหญ่ปฏิเสธเลย");
    ok(code(await send(e, "a", "map", "​ \u0007")) === "EMPTY", "มีแต่อักขระล่องหน = ว่าง");
    const long = "ก".repeat(MAX_TEXT_LEN) + "​".repeat(100);
    ok(code(await send(e, "a", "trade", long)) === "OK", "ความยาวนับหลัง normalize (zero-width ไม่นับ)");
  }

  group("การข้ามผู้ที่บล็อก");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cara");
    e.addBlock("b", "a");
    const r: any = await send(e, "a", "world", "สวัสดี");
    ok(r.ok && r.deliver.includes("a") && r.deliver.includes("c") && !r.deliver.includes("b"), "คนที่บล็อกไม่ได้รับ ผู้ส่งยังเห็นของตัวเอง", r.deliver);
    ok(!("blocked" in r) && r.ok, "ผู้ส่งไม่ได้รับสัญญาณว่าถูกบล็อก");
    clock += 9000;
    const r2: any = await send(e, "c", "world", "ฮัลโหล");
    ok(r2.deliver.includes("b"), "บล็อกเฉพาะคนที่บล็อก คนอื่นยังส่งถึง b");
    ok(e.history("world", "b", 50).every((l) => l.from.id !== "a"), "ประวัติของ b ไม่มีข้อความของคนที่บล็อก");
    ok(e.addBlock("b", "b") === "self", "บล็อกตัวเองไม่ได้");
    for (let i = 0; i < 100; i++) e.addBlock("z", `u${i}`);
    ok(e.addBlock("z", "extra") === "limit" && e.addBlock("z", "u5") === "ok", "จำกัด 100 รายการ");
  }

  group("ความเป็นส่วนตัวของกระซิบ");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cara");
    const r: any = await send(e, "a", "whisper", "ลับ ๆ", { to: "bob" });
    ok(r.ok && r.deliver.length === 2 && r.deliver.includes("a") && r.deliver.includes("b") && !r.deliver.includes("c"), "ส่งถึงเฉพาะผู้ส่ง+ผู้รับ ไม่สนตัวพิมพ์", r.deliver);
    ok(e.history("world", "c", 50).length === 0, "ไม่รั่วไปประวัติโลก");
    e.setWhisper("b", "off"); clock += 2000;
    const off: any = await send(e, "a", "whisper", "ลับอีก", { to: "Bob" });
    ok(off.code === "WHISPER_REFUSED", "ผู้รับปิดรับกระซิบ", off);
    e.setWhisper("b", "all"); e.addBlock("b", "a"); clock += 2000;
    const blocked: any = await send(e, "a", "whisper", "ลับสุด", { to: "Bob" });
    ok(blocked.code === off.code && JSON.stringify(blocked.extra) === JSON.stringify(off.extra), "ถูกบล็อกให้ผลเหมือนปิดรับ (ไม่บอกว่าถูกบล็อก)");
    e.setWhisper("b", "friends"); e.removeBlock("b", "a"); clock += 2000;
    ok(code(await send(e, "a", "whisper", "เพื่อน?", { to: "Bob" })) === "WHISPER_REFUSED", "โหมดเฉพาะเพื่อน: ไม่ใช่เพื่อนถูกปฏิเสธ");
    clock += 2000; ok(code(await send(e, "a", "whisper", "x", { to: "ไม่มีคนนี้" })) === "PLAYER_OFFLINE", "ผู้รับไม่ออนไลน์");
    clock += 2000; ok(code(await send(e, "a", "whisper", "y", { to: "Alice" })) === "BAD_REQUEST", "กระซิบหาตัวเองไม่ได้");
  }

  group("ช่องแมพ ส่งเฉพาะคนในแมพเดียวกัน");
  { const e = fresh(); add("a", "Alice", 10, "m1"); add("b", "Bob", 10, "m1"); add("c", "Cara", 10, "m2"); add("d", "Dan", 10, null);
    const r: any = await send(e, "a", "map", "ใครอยู่แมพนี้");
    ok(r.ok && r.deliver.sort().join() === "a,b", "ถึงเฉพาะคนแมพ m1", r.deliver);
    ok(code(await send(e, "d", "map", "x")) === "NOT_IN_MAP", "ไม่มีแมพ (ยังไม่เข้าห้อง) ส่งแมพไม่ได้");
  }

  group("แท็ก @ชื่อ");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cara", 10, "m2"); add("d", "Dan");
    e.addBlock("d", "a");
    const r: any = await send(e, "a", "map", "@Bob @cara @dan @Alice @ไม่มี");
    ok(r.ok && JSON.stringify(r.line.mentions) === JSON.stringify(["b"]), "แท็กเฉพาะคนที่ได้รับข้อความ ไม่แท็กตัวเอง/คนที่บล็อก/คนนอกแมพ", r.line?.mentions);
  }

  group("ไอเทมในข้อความ");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob"); inventory.get("a")!.add("potion_red"); inventory.get("b")!.add("wpn_muay_knuckle_t1");
    const good: any = await send(e, "a", "map", "ขาย [#1] ราคาถูก", { items: ["potion_red"] });
    ok(good.ok && good.line.items.length === 1 && good.line.items[0].id === "potion_red", "ไอเทมของผู้ส่งจริงแนบข้อมูลได้", good);
    clock += 4000;
    ok(code(await send(e, "a", "map", "ขาย [#1] ครับ", { items: ["wpn_muay_knuckle_t1"] })) === "BAD_ITEM", "รหัสไอเทมที่ไม่ใช่ของผู้ส่ง (ปลอม)");
    clock += 4000; ok(code(await send(e, "a", "map", "ขาย [#1] ทุกอย่าง", { items: ["ไม่มีในเกม"] })) === "BAD_ITEM", "รหัสที่ไม่มีอยู่จริง");
    clock += 4000;
    ok(code(await send(e, "a", "map", "ขาย [#2] ไม่มีรายการ", { items: ["potion_red"] })) === "BAD_ITEM", "โทเค็นชี้เกินรายการ");
    clock += 4000;
    ok(code(await send(e, "a", "map", "ขาย [#1] [#1] ซ้ำ", { items: ["potion_red", "potion_red"] })) === "BAD_ITEM", "โทเค็นซ้ำ");
    clock += 4000;
    ok(code(await send(e, "a", "map", "[#1] [#2] [#3]", { items: ["potion_red", "potion_red", "potion_red"] })) === "BAD_ITEM", "เกิน 2 ชิ้น");
    clock += 4000;
    ok(code(await send(e, "a", "map", "ขายของ [#1]")) === "BAD_ITEM", "มีโทเค็นแต่ไม่แนบรหัส");
    clock += 4000;
    ok(code(await send(e, "a", "map", "ขายของ", { items: ["potion_red"] })) === "BAD_ITEM", "แนบรหัสแต่ไม่มีโทเค็น");
    inventory.get("a")!.add("wpn_muay_knuckle_t1"); clock += 4000;
    ok(code(await send(e, "a", "map", "[#1] กับ [#2]", { items: ["potion_red", "wpn_muay_knuckle_t1"] })) === "OK", "2 ชิ้นของจริงผ่าน");
  }

  group("รายงาน: บริบทมาจาก server เท่านั้น");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cara");
    const ids: string[] = [];
    for (let i = 0; i < 12; i++) { clock += 9000; const r: any = await send(e, i % 2 ? "a" : "b", "world", `บรรทัดที่ ${i}`); ids.push(r.line.id); }
    const rep = e.report("c", ids[11], "spam") as any;
    ok(rep.ok && rep.record.context.length === 10 && rep.record.context[9].id === ids[11] && rep.record.context[0].id === ids[2], "แนบ 10 บรรทัดล่าสุดจาก ring buffer ของ server", rep.record?.context?.map((c: any) => c.text));
    ok(rep.record.reported === "a" && rep.record.channel === "world", "ผู้ถูกรายงานมาจากข้อความ ไม่ใช่ที่ client ระบุ");
    ok((e.report("c", ids[11], "spam") as any).code === "REPORT_DUPLICATE", "รายงานซ้ำ (คู่เดิม) ภายใน 10 นาที");
    clock += 11 * 60_000;
    ok((e.report("c", "m99999", "spam") as any).code === "NOT_FOUND", "รหัสข้อความที่ไม่มี");
    ok((e.report("c", ids[10], "ไม่รู้จัก") as any).code === "BAD_REQUEST", "เหตุผลไม่อยู่ในรายการ");
    ok((e.report("a", ids[11], "spam") as any).code === "NOT_FOUND", "รายงานข้อความตัวเองไม่ได้");
    ok((e.report("c", ids[10], "ads") as any).ok, "คนละคู่รายงานได้");
    for (let i = 0; i < 6; i++) add(`p${i}`, `P${i}`);
    let limit = 0; const e2 = fresh(); add("r", "Rep"); const tgt: string[] = [];
    for (let i = 0; i < 7; i++) { add(`t${i}`, `T${i}`); clock += 9000; const m: any = await send(e2, `t${i}`, "world", `ข้อความ ${i}`); tgt.push(m.line.id); }
    const res = tgt.map((id) => (e2.report("r", id, "abuse") as any));
    limit = res.filter((r) => r.code === "REPORT_LIMIT").length;
    ok(res.slice(0, 5).every((r) => r.ok) && limit === 2, "รายงานได้ไม่เกิน 5 ครั้ง/ชั่วโมง", res.map((r) => r.ok || r.code));
    // ข้อความกระซิบ: เฉพาะผู้ร่วมสนทนาเท่านั้นที่รายงานได้ (บริบทจากกระซิบของคู่นั้น)
    const e3 = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cara");
    const w: any = await send(e3, "a", "whisper", "ลับ", { to: "Bob" });
    ok((e3.report("c", w.line.id, "abuse") as any).code === "NOT_FOUND", "คนนอกรายงานกระซิบของคนอื่นไม่ได้");
    ok((e3.report("b", w.line.id, "abuse") as any).ok, "ผู้รับกระซิบรายงานได้");
  }

  group("ประวัติ (ring buffer)");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob");
    for (let i = 0; i < 160; i++) { clock += 9000; await send(e, "a", "world", `ข้อความ ${i} ${"x".repeat(i % 3)}`); }
    ok(e.history("world", "b", 1000).length === 150, "ช่องโลกเก็บ 150 บรรทัด");
    const m = fresh(); add("a", "Alice"); add("b", "Bob");
    for (let i = 0; i < 120; i++) { clock += 4000; await send(m, "a", "map", `แมพ ${i} ${"y".repeat(i % 3)}`); }
    ok((m as any).rings.get("map:ban_pak_ao").length === 100, "ช่องอื่นเก็บ 100 บรรทัด");
  }

  console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
  process.exit(fail ? 1 : 0);
})();
