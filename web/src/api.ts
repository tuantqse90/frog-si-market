// The Frog SI Market API (/v1/si/* and /v1/tools/*). Same origin. Readers take only the fields they use.

export interface Checks { hosts: string[]; env: string[]; notes: string[] }
export interface Install { claudeCode: string; other: string; mcp: string }
export interface Stars { count: number; mean: number }
export interface SkillCard {
  id: string; name: string; category: string; summary: string; description: string; version: string; icon: string; image?: string | null;
  priceUsd: number; priceText: string; publisher: { name: string; address: string | null; firstParty: boolean };
  keywords: string[]; example: { ask: string; run: string }; tools: string[]; files: string[]; checks: Checks;
  installs: number; sales: number; callsToday: number; stars: Stars | null; owned: boolean; mine: boolean; updatedAt: string;
}
export interface SkillPage extends SkillCard { skillMd: string; install: Install | null }
export interface SkillFile { path: string; content: string }
export interface Category { id: string; name: string; blurb: string }
export interface ToolInfo { id: string; summary: string; params: Record<string, string>; required: string[]; premium: string[] }
export interface Config {
  name: string; cluster: string; usdcMint: string; treasury: string | null; feeBps: number; freeCallsPerDay: number;
  categories: Category[]; skills: number; tools: ToolInfo[]; mcp: { url: string }; attribution: { text: string; url: string };
}
export interface Review { address: string; stars: number; body: string; at: string }
export interface Purchase { skill: string; name: string; price: string; tx: string; txUrl: string; at: string }
export interface Published extends SkillCard { sales: number; earned: string }
export interface Sale { skill: string; buyer: string; earned: string; txUrl: string; at: string }
export interface Me {
  address: string; accountUrl: string; apiKey: string; callsToday: number; freeCallsPerDay: number; usdc: string | null;
  installed: string[]; purchases: Purchase[]; published: Published[]; sales: Sale[]; earned: string;
  usage: { skill: string; name: string; calls: number }[];
}
export interface Order { skill: string; priceUsd: number; cluster: string; chain: string; mint: string; transfers: { to: string; usdc: string; label?: string }[]; transaction: string }
export interface Bought { ok: true; skill: string; tx: string; txUrl: string; install: Install }

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public body: Record<string, unknown> = {}) { super(message); }
}

const SESSION_KEY = "frog:session";
export interface Session { token: string; address: string }
export function getSession(): Session | null {
  try { const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); return s && typeof s.token === "string" && typeof s.address === "string" ? s : null; } catch { return null; }
}
export function setSession(s: Session | null): void {
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new Event("frog:session"));
}

export async function call<T>(path: string, opts: { method?: string; body?: unknown; auth?: boolean; headers?: Record<string, string> } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json", ...(opts.headers ?? {}) };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  const s = getSession();
  if (s && opts.auth !== false) headers.Authorization = `Bearer ${s.token}`;
  let res: Response;
  try {
    res = await fetch(path, { method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"), headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
  } catch {
    throw new ApiError(0, "NETWORK", "The market could not be reached. Check your connection and try again.");
  }
  let data: Record<string, unknown> = {};
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    if (res.status === 401 && s && data.error === "SIGN_IN") setSession(null);
    throw new ApiError(res.status, String(data.error ?? `HTTP_${res.status}`), String(data.message ?? "Something went wrong. Try again in a moment."), data);
  }
  return data as T;
}

const enc = encodeURIComponent;
export const getConfig = () => call<Config>("/v1/si/config");
export const getSkills = (q?: { c?: string | null; q?: string | null; by?: string | null }) => {
  const p = new URLSearchParams();
  if (q?.c) p.set("c", q.c);
  if (q?.q) p.set("q", q.q);
  if (q?.by) p.set("by", q.by);
  const qs = p.toString();
  return call<{ skills: SkillCard[]; total: number }>(`/v1/si/skills${qs ? `?${qs}` : ""}`);
};
export const getSkill = (id: string) => call<SkillPage>(`/v1/si/skills/${enc(id)}`);
export const getFiles = (id: string) => call<{ locked: boolean; files: SkillFile[] }>(`/v1/si/skills/${enc(id)}/files`);
export const getReviews = (id: string) => call<{ reviews: Review[] }>(`/v1/si/skills/${enc(id)}/reviews`);
export const postReview = (id: string, stars: number, body: string) => call<{ ok: true }>(`/v1/si/skills/${enc(id)}/reviews`, { body: { stars, body } });
export const getMe = () => call<Me>("/v1/si/me");
export const rotateKey = () => call<{ apiKey: string }>("/v1/si/me/key", { body: {} });
export const getTools = () => call<{ tools: { id: string; url: string; summary: string; params: Record<string, string>; required: string[] }[] }>("/v1/tools");
export const orderSkill = (id: string) => call<Order>(`/v1/si/skills/${enc(id)}/order`, { body: {} });
export const buySkill = (id: string, signature: string) => call<Bought>(`/v1/si/skills/${enc(id)}/buy`, { body: { signature } });
export const unlist = (id: string) => call<{ ok: true }>(`/v1/si/publish/${enc(id)}`, { method: "DELETE" });
export const logout = () => call<unknown>("/v1/si/auth/logout", { body: {} }).catch(() => null).finally(() => setSession(null));

export interface PublishBody { id: string; name: string; category: string; summary: string; priceUsd: number; keywords: string; exampleAsk: string; exampleRun: string; files: SkillFile[] }
export const publishSkill = (b: PublishBody) => call<{ ok: true; skill: SkillCard; url: string }>("/v1/si/publish", { body: b });

/** The data tools. Sends the session when there is one, and names the skill the call belongs to. */
export const runTool = (tool: string, params: Record<string, string>, skill: string) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v.trim()) p.set(k, v.trim());
  return call<ToolResult>(`/v1/tools/${enc(tool)}?${p}`, { headers: { "X-Frog-Skill": skill } });
};

export interface Fact { key: string; label: string; value: number | string | boolean | null; unit?: string; src: number }
export interface Source { n: number; provider: string; endpoint: string; url: string; at: string }
export interface ToolResult {
  tool: string; network?: string; verdict?: string; reason?: string; flags?: { level: string; text: string; src: number }[];
  drivers?: { text: string; src: number }[]; facts?: Fact[]; sources: Source[]; attribution: { text: string; url: string };
  [k: string]: unknown;
}
