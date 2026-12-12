import BADWORDS from "../data/chat_badwords.th.json";
import { BadWordFilter } from "./chat/text";

const DATA = BADWORDS as { words: string[]; allow?: string[] };
export const BAD_WORDS = DATA.words;
export const BAD_ALLOW = DATA.allow ?? [];
let filter: BadWordFilter | null = null;
export const badWordFilter = (): BadWordFilter => (filter ??= new BadWordFilter(BAD_WORDS, BAD_ALLOW));
export const isBadName = (name: string): boolean => badWordFilter().has(name);
export const BAD_NAME_TEXT = "ชื่อนี้มีคำไม่เหมาะสม ใช้ชื่ออื่น";
