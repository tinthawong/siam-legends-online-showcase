import type { ServerMsg } from "../../shared/protocol";
import type { PDb } from "./premiumStore";

export interface RefPlayer { id: string; userId: string; inv: Map<string, number> }
export interface RefHost<P extends RefPlayer> {
  db(): PDb | null;
  online(p: P): boolean;
  send(p: P, msg: ServerMsg): void;
  give(p: P, item: string, n: number): void;
  invChanged(p: P): void;
  goldChanged(p: P): Promise<void>;
}

export class RefSrv<P extends RefPlayer> {
  constructor(private h: RefHost<P>) {}
  private off(p: P) { this.h.send(p, { t: "ref_err", code: "OFF" }); }
  async open(p: P) { this.off(p); }
  setCode(p: P, raw: unknown) { void raw; this.off(p); }
  bind(p: P, raw: unknown, auto: boolean) { void raw; void auto; this.off(p); }
  claim(p: P, side: "referrer" | "invitee", friend: unknown) { void side; void friend; this.off(p); }
}

export const cleanDev = (v: unknown): string => {
  void v;
  return "";
};
export const ipOf = (req: Request): string => {
  void req;
  return "";
};
export async function refSeen(db: PDb, uid: string, ip: string, dev: string, now: number): Promise<void> {
  void db; void uid; void ip; void dev; void now;
}
