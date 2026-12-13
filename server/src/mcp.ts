// A small MCP server over HTTP (JSON-RPC, no session): the store's search and every data tool, for agents that speak MCP.

import type { Context } from "hono";
import { allSkills, getSkill } from "./catalog";
import { runTool, who } from "./market";
import { TOOLS } from "./tools";

const name = (id: string) => id.replace(/-/g, "_");
const tools = [
  { name: "find_skill", description: "Search Frog SI Market for an agent skill. Returns id, summary, price and the install command.", inputSchema: { type: "object", properties: { query: { type: "string", description: "What the agent needs to do" } }, required: ["query"] } },
  { name: "read_skill", description: "Read a skill's SKILL.md, price and install command.", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
  ...Object.entries(TOOLS).map(([id, t]) => ({
    name: name(id), description: `${t.summary} Solana only. Data provided by CoinGecko; every figure carries the number of its source.`,
    inputSchema: { type: "object", properties: Object.fromEntries(Object.entries(t.params).map(([k, d]) => [k, { type: "string", description: d }])), required: t.required },
  })),
];

export async function mcp(c: Context) {
  const req = await c.req.json().catch(() => null);
  if (!req || typeof req.method !== "string") return c.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  const ok = (result: unknown) => c.json({ jsonrpc: "2.0", id: req.id ?? null, result });
  const text = (v: unknown, isError = false) => ok({ content: [{ type: "text", text: typeof v === "string" ? v : JSON.stringify(v) }], isError });
  const base = process.env.PUBLIC_URL?.replace(/\/$/, "") || new URL(c.req.url).origin;
  switch (req.method) {
    case "initialize": return ok({ protocolVersion: req.params?.protocolVersion ?? "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "frog-si-market", version: "1.0.0" }, instructions: "Solana market data tools grounded in CoinGecko, and a store of agent skills. Quote figures with their source number." });
    case "notifications/initialized": return c.body(null, 202);
    case "ping": return ok({});
    case "tools/list": return ok({ tools });
    case "tools/call": {
      const n = String(req.params?.name ?? ""), args = (req.params?.arguments ?? {}) as Record<string, unknown>;
      if (n === "find_skill") {
        const words = String(args.query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
        const hits = allSkills().map((s) => ({ s, n: words.reduce((a, w) => a + (`${s.name} ${s.keywords.join(" ")} ${s.summary} ${s.description}`.toLowerCase().includes(w) ? 1 : 0), 0) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 8);
        return text(hits.map(({ s }) => ({ id: s.id, name: s.name, summary: s.summary, price: s.priceMicro ? `${s.priceMicro / 1e6} USDC` : "free", page: `${base}/s/${s.id}`, install: s.priceMicro ? `buy at ${base}/s/${s.id}, then curl with X-API-Key` : `curl -fsSL ${base}/v1/si/skills/${s.id}/bundle | tar -xz -C ~/.claude/skills` })));
      }
      if (n === "read_skill") {
        const s = getSkill(String(args.id ?? ""));
        return s ? text({ id: s.id, name: s.name, price: s.priceMicro ? `${s.priceMicro / 1e6} USDC` : "free", page: `${base}/s/${s.id}`, skillMd: s.files[0]?.content }) : text("There is no skill with that id.", true);
      }
      const id = Object.keys(TOOLS).find((t) => name(t) === n);
      if (!id) return c.json({ jsonrpc: "2.0", id: req.id ?? null, error: { code: -32602, message: `Unknown tool: ${n}` } });
      const params = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => [k, String(v)]));
      const r = await runTool(id, params, { address: who(c), anon: `ip:${c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"}`, skill: "-" });
      return text(r.body, r.status !== 200);
    }
    default: return c.json({ jsonrpc: "2.0", id: req.id ?? null, error: { code: -32601, message: "Method not found" } });
  }
}
