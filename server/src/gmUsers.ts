export const isGmUser = (userId: string | null | undefined): boolean => {
  void userId;
  return false;
};
export const gmNameReserved = (name: string, userId: string): boolean => {
  void name; void userId;
  return false;
};
export const GM_NAME_RESERVED_TEXT = "ชื่อนี้สงวนไว้สำหรับทีมงาน";
