// CoinGecko client. Every call is recorded as a numbered source, so each figure a tool returns points at the request it came from.

const KEY = process.env.COINGECKO_API_KEY ?? "";
const DEMO = (process.env.COINGECKO_PLAN ?? "pro").toLowerCase() === "demo";
const BASE = DEMO ? "https://api.coingecko.com/api/v3" : "https://pro-api.coingecko.com/api/v3";
const HEADER = DEMO ? "x-cg-demo-api-key" : "x-cg-pro-api-key";
const TTL_MS = 20_000;

export interface Source { n: number; provider: string; endpoint: string; url: string; at: string }
export class ToolError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

const cache = new Map<string, { at: number; iso: string; body: unknown }>();

export class Trace {
  sources: Source[] = [];

  /** Records a source and returns its number. The url never carries a key. */
  cite(provider: string, endpoint: string, url: string, at = new Date().toISOString()): number {
    const found = this.sources.find((s) => s.url === url);
    if (found) return found.n;
    const n = this.sources.length + 1;
    this.sources.push({ n, provider, endpoint, url, at });
    return n;
  }

  /** GET a CoinGecko path. `endpoint` is the documented template, e.g. "/onchain/networks/{network}/tokens/{address}". */
  async cg(endpoint: string, path: string, params: Record<string, string | number | undefined> = {}): Promise<{ body: any; src: number }> {
    if (!KEY) throw new ToolError(503, "NO_DATA_KEY", "The server has no COINGECKO_API_KEY set.");
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") qs.set(k, String(v));
    const tail = path + (qs.size ? `?${qs}` : "");
    const url = BASE + tail;
    const hit = cache.get(url);
    if (hit && Date.now() - hit.at < TTL_MS) return { body: hit.body, src: this.cite("CoinGecko", `GET ${endpoint}`, url, hit.iso) };
    let res: Response | null = null;
    for (let i = 0; i < 3; i++) {
      res = await fetch(url, { headers: { [HEADER]: KEY, accept: "application/json" }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
      if (res && res.status !== 429 && res.status < 500) break;
      await new Promise((r) => setTimeout(r, 400 * (i + 1)));
    }
    if (!res) throw new ToolError(502, "DATA_UNREACHABLE", "CoinGecko could not be reached.");
    if (res.status === 404) throw new ToolError(404, "NOT_FOUND", "CoinGecko has no record of that token or pool on Solana.");
    if (!res.ok) throw new ToolError(502, "DATA_ERROR", `CoinGecko answered ${res.status} for ${endpoint}.`);
    const body = await res.json();
    const iso = new Date().toISOString();
    cache.set(url, { at: Date.now(), iso, body });
    if (cache.size > 500) for (const [k, v] of cache) if (Date.now() - v.at > TTL_MS) cache.delete(k);
    return { body, src: this.cite("CoinGecko", `GET ${endpoint}`, url, iso) };
  }
}

export const ATTRIBUTION = { text: "Data provided by CoinGecko", url: "https://www.coingecko.com/en/api" };
export const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
