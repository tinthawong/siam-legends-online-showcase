export interface TopupEnv {
  DB: D1Database;
}
export interface TopupDeps {
  authUser(req: Request): Promise<string | null>;
  notifyRoom(userId: string): Promise<void>;
  now(): number;
  fetch(url: string, init: RequestInit): Promise<Response>;
}

export async function handleTopup(req: Request, env: TopupEnv, url: URL, deps: TopupDeps): Promise<Response | null> {
  void req; void env; void url; void deps;
  return null;
}
