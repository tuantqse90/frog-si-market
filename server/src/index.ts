import { Hono } from "hono";
import { cors } from "hono/cors";
import { serveStatic } from "hono/bun";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { allSkills } from "./catalog";
import { market } from "./market";
import { mcp } from "./mcp";
import { CLUSTER, TREASURY } from "./solana";

const app = new Hono();
app.use("/v1/*", cors({ origin: "*", allowHeaders: ["content-type", "authorization", "x-api-key", "x-frog-skill"] }));
app.get("/healthz", (c) => c.json({ ok: true, skills: allSkills().length, cluster: CLUSTER }));
app.route("/v1", market);
app.post("/mcp", mcp);
app.get("/mcp", (c) => c.json({ error: "METHOD", message: "POST JSON-RPC to this URL." }, 405));

const dist = resolve(import.meta.dir, "../../web/dist");
if (existsSync(dist)) {
  app.use("/*", serveStatic({ root: dist }));
  app.get("/*", serveStatic({ root: dist, path: "index.html" }));
}

const port = Number(process.env.PORT ?? 8787);
console.log(`Frog SI Market on :${port} · ${allSkills().length} skills · Solana ${CLUSTER}${TREASURY ? "" : " · TREASURY_WALLET not set"}${process.env.COINGECKO_API_KEY ? "" : " · COINGECKO_API_KEY not set"}`);
export default { port, fetch: app.fetch, idleTimeout: 60 };
