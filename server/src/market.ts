// The market API: catalog, wallet sign-in, buying a skill with USDC on Solana, publishing, reviews, and the metered data tools.

import { Hono, type Context } from "hono";
import { randomBytes } from "node:crypto";
import { CATEGORIES, allSkills, bundle, getSkill, premiumSkillsFor, publish, skillsOf, type Skill } from "./catalog";
import { ATTRIBUTION, ToolError } from "./cg";
import { db, now, today } from "./db";
import { CLUSTER, FEE_BPS, TREASURY, USDC_MINT, buildPurchase, explorerAccount, explorerTx, isPubkey, split, usdcBalance, verifyPayment, verifySignature } from "./solana";
import { TOOLS } from "./tools";

export const FREE_CALLS = Number(process.env.FREE_CALLS_PER_DAY ?? 300);
const ANON_CALLS = Number(process.env.ANON_CALLS_PER_DAY ?? 100);
const origin = (c: Context) => process.env.PUBLIC_URL?.replace(/\/$/, "") || new URL(c.req.url).origin;
const err = (c: Context, status: number, error: string, message: string, extra: Record<string, unknown> = {}) => c.json({ error, message, ...extra }, status as 400);
const usd = (micro: number) => (micro / 1e6).toFixed(micro % 10_000 ? 4 : 2).replace(/(\.\d\d)00$/, "$1");
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

function ensureUser(address: string): string {
  const row: any = db.query("SELECT api_key FROM users WHERE address = ?").get(address);
  if (row) return row.api_key;
  const key = `frog_${randomBytes(20).toString("hex")}`;
  db.query("INSERT INTO users (address, api_key, created_at) VALUES (?, ?, ?)").run(address, key, now());
  return key;
}

/** The wallet behind a request: a browser session (Bearer) or an agent's key (X-API-Key). */
export function who(c: Context): string | null {
  const bearer = c.req.header("authorization")?.replace(/^Bearer\s+/i, "");
  if (bearer) {
    const s: any = db.query("SELECT address, expires_at FROM sessions WHERE token = ?").get(bearer);
    if (s && s.expires_at > Date.now()) return s.address;
    const k: any = db.query("SELECT address FROM users WHERE api_key = ?").get(bearer);
    if (k) return k.address;
  }
  const key = c.req.header("x-api-key");
  if (key) {
    const k: any = db.query("SELECT address FROM users WHERE api_key = ?").get(key);
    if (k) return k.address;
  }
  return null;
}

const owns = (address: string | null, s: Skill) => s.priceMicro === 0 || (!!address && (s.owner === address || !!db.query("SELECT 1 FROM purchases WHERE buyer = ? AND skill = ?").get(address, s.id)));

function card(s: Skill, viewer: string | null) {
  const stats: any = db.query("SELECT (SELECT COUNT(*) FROM installs WHERE skill = ?1) installs, (SELECT COUNT(*) FROM purchases WHERE skill = ?1) sales, (SELECT COALESCE(SUM(n), 0) FROM calls WHERE skill = ?1 AND day = ?2) callsToday").get(s.id, today());
  const st: any = db.query("SELECT COUNT(*) count, AVG(stars) mean FROM reviews WHERE skill = ?").get(s.id);
  return {
    id: s.id, name: s.name, category: s.category, summary: s.summary, description: s.description, version: s.version, icon: s.icon, image: s.image,
    priceUsd: s.priceMicro / 1e6, priceText: s.priceMicro ? `${usd(s.priceMicro)} USDC` : "Free",
    publisher: s.firstParty ? { name: "Frog", address: TREASURY || null, firstParty: true } : { name: short(s.owner), address: s.owner, firstParty: false },
    keywords: s.keywords, example: s.example, tools: s.tools, files: s.files.map((f) => f.path), checks: s.checks,
    installs: stats.installs, sales: stats.sales, callsToday: stats.callsToday, stars: st.count ? { count: st.count, mean: Number(st.mean.toFixed(1)) } : null,
    owned: owns(viewer, s), mine: !!viewer && s.owner === viewer && !s.firstParty, updatedAt: s.updatedAt,
  };
}

const commands = (c: Context, s: Skill) => {
  const o = origin(c), auth = s.priceMicro ? ` -H "X-API-Key: $FROG_API_KEY"` : "";
  return {
    claudeCode: `mkdir -p ~/.claude/skills && curl -fsSL${auth} ${o}/v1/si/skills/${s.id}/bundle | tar -xz -C ~/.claude/skills`,
    other: `curl -fsSL${auth} ${o}/v1/si/skills/${s.id}/bundle | tar -xz`,
    mcp: `claude mcp add --transport http frog ${o}/mcp --header "X-API-Key: $FROG_API_KEY"`,
  };
};

export const market = new Hono();

market.get("/si/config", (c) => c.json({
  name: "Frog SI Market", cluster: CLUSTER, usdcMint: USDC_MINT, treasury: TREASURY || null, feeBps: FEE_BPS, freeCallsPerDay: FREE_CALLS,
  categories: CATEGORIES, skills: allSkills().length,
  tools: Object.entries(TOOLS).map(([id, t]) => ({ id, summary: t.summary, params: t.params, required: t.required, premium: premiumSkillsFor(id).map((s) => s.id) })),
  mcp: { url: `${origin(c)}/mcp` }, attribution: ATTRIBUTION,
}));

market.get("/si/skills", (c) => {
  const viewer = who(c), cat = c.req.query("c"), q = c.req.query("q")?.trim().toLowerCase(), by = c.req.query("by");
  let list = allSkills();
  if (cat) list = list.filter((s) => s.category === cat);
  if (by === "community") list = list.filter((s) => !s.firstParty); else if (by === "frog") list = list.filter((s) => s.firstParty);
  if (q) {
    const words = q.split(/\s+/);
    const score = (s: Skill) => words.reduce((n, w) => n + (s.name.toLowerCase().includes(w) ? 4 : 0) + (s.keywords.some((k) => k.includes(w)) ? 3 : 0) + (s.summary.toLowerCase().includes(w) ? 2 : 0) + (s.description.toLowerCase().includes(w) ? 1 : 0), 0);
    list = list.map((s) => ({ s, n: score(s) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => x.s);
  }
  return c.json({ skills: list.map((s) => card(s, viewer)), total: list.length });
});

market.get("/si/skills/:id", (c) => {
  const s = getSkill(c.req.param("id"));
  if (!s) return err(c, 404, "NOT_FOUND", "There is no skill with that id.");
  const viewer = who(c);
  return c.json({ ...card(s, viewer), skillMd: s.files.find((f) => f.path === "SKILL.md")?.content ?? "", install: owns(viewer, s) ? commands(c, s) : null });
});

market.get("/si/skills/:id/files", (c) => {
  const s = getSkill(c.req.param("id"));
  if (!s) return err(c, 404, "NOT_FOUND", "There is no skill with that id.");
  if (!owns(who(c), s)) return c.json({ locked: true, files: s.files.filter((f) => f.path === "SKILL.md") });
  return c.json({ locked: false, files: s.files });
});

market.get("/si/skills/:id/bundle", (c) => {
  const s = getSkill(c.req.param("id"));
  if (!s) return err(c, 404, "NOT_FOUND", "There is no skill with that id.");
  const viewer = who(c);
  if (!owns(viewer, s)) return err(c, 402, "PAYMENT_REQUIRED", `${s.name} costs ${usd(s.priceMicro)} USDC on Solana. Buy it once, then download it with your key.`, { priceUsd: s.priceMicro / 1e6, buy: `${origin(c)}/s/${s.id}`, order: `POST ${origin(c)}/v1/si/skills/${s.id}/order` });
  db.query("INSERT OR IGNORE INTO installs (who, skill, at) VALUES (?, ?, ?)").run(viewer ?? `ip:${ip(c)}`, s.id, now());
  return new Response(bundle(s) as unknown as BodyInit, { headers: { "content-type": "application/gzip", "content-disposition": `attachment; filename="${s.id}.tar.gz"` } });
});

market.get("/si/skills/:id/reviews", (c) => c.json({ reviews: db.query("SELECT address, stars, body, at FROM reviews WHERE skill = ? ORDER BY at DESC LIMIT 50").all(c.req.param("id")) }));
market.post("/si/skills/:id/reviews", async (c) => {
  const address = who(c), s = getSkill(c.req.param("id"));
  if (!address) return err(c, 401, "SIGN_IN", "Sign in with a Solana wallet first.");
  if (!s) return err(c, 404, "NOT_FOUND", "There is no skill with that id.");
  if (s.owner === address) return err(c, 403, "OWN_SKILL", "You published this skill.");
  if (!db.query("SELECT 1 FROM installs WHERE who = ? AND skill = ?").get(address, s.id) && !db.query("SELECT 1 FROM purchases WHERE buyer = ? AND skill = ?").get(address, s.id)) return err(c, 403, "NOT_INSTALLED", "Install the skill before rating it.");
  const b = await c.req.json().catch(() => ({})), stars = Math.round(Number(b.stars)), body = String(b.body ?? "").trim().slice(0, 500);
  if (!(stars >= 1 && stars <= 5)) return err(c, 400, "BAD_STARS", "Stars go from 1 to 5.");
  db.query("INSERT INTO reviews (address, skill, stars, body, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(address, skill) DO UPDATE SET stars = excluded.stars, body = excluded.body, at = excluded.at").run(address, s.id, stars, body, now());
  return c.json({ ok: true });
});

// Sign-in: the wallet signs a one-time message. Nothing is sent on chain.
market.post("/si/auth/challenge", async (c) => {
  const { address } = await c.req.json().catch(() => ({}));
  if (!isPubkey(address)) return err(c, 400, "BAD_ADDRESS", "That is not a Solana address.");
  const message = `Sign in to Frog SI Market\n\nWallet: ${address}\nNonce: ${randomBytes(12).toString("hex")}\nIssued: ${now()}\n\nSigning costs nothing and sends no transaction.`;
  db.query("INSERT INTO challenges (address, message, expires_at) VALUES (?, ?, ?) ON CONFLICT(address) DO UPDATE SET message = excluded.message, expires_at = excluded.expires_at").run(address, message, Date.now() + 5 * 60_000);
  return c.json({ message });
});
market.post("/si/auth/verify", async (c) => {
  const { address, signature } = await c.req.json().catch(() => ({}));
  const ch: any = isPubkey(address) ? db.query("SELECT message, expires_at FROM challenges WHERE address = ?").get(address) : null;
  if (!ch || ch.expires_at < Date.now()) return err(c, 400, "NO_CHALLENGE", "The sign-in message expired. Try again.");
  if (typeof signature !== "string" || !verifySignature(address, ch.message, signature)) return err(c, 401, "BAD_SIGNATURE", "The signature does not match that wallet.");
  db.query("DELETE FROM challenges WHERE address = ?").run(address);
  const token = randomBytes(32).toString("hex");
  db.query("INSERT INTO sessions (token, address, expires_at) VALUES (?, ?, ?)").run(token, address, Date.now() + 30 * 86_400_000);
  ensureUser(address);
  return c.json({ token, address });
});
market.post("/si/auth/logout", (c) => {
  const t = c.req.header("authorization")?.replace(/^Bearer\s+/i, "");
  if (t) db.query("DELETE FROM sessions WHERE token = ?").run(t);
  return c.json({ ok: true });
});

market.get("/si/me", async (c) => {
  const address = who(c);
  if (!address) return err(c, 401, "SIGN_IN", "Sign in with a Solana wallet first.");
  const used: any = db.query("SELECT COALESCE(SUM(n), 0) n FROM calls WHERE who = ? AND day = ?").get(address, today());
  const purchases = db.query("SELECT skill, price_micro, signature, at FROM purchases WHERE buyer = ? ORDER BY at DESC").all(address).map((p: any) => ({ skill: p.skill, name: getSkill(p.skill)?.name ?? p.skill, price: usd(p.price_micro), tx: p.signature, txUrl: explorerTx(p.signature), at: p.at }));
  const published = skillsOf(address).map((s) => {
    const r: any = db.query("SELECT COUNT(*) sales, COALESCE(SUM(seller_micro), 0) earned FROM purchases WHERE skill = ?").get(s.id);
    return { ...card(s, address), sales: r.sales, earned: usd(r.earned) };
  });
  const sales = db.query("SELECT skill, buyer, seller_micro, signature, at FROM purchases WHERE seller = ? AND buyer != ? ORDER BY at DESC LIMIT 20").all(address, address).map((p: any) => ({ skill: p.skill, buyer: short(p.buyer), earned: usd(p.seller_micro), txUrl: explorerTx(p.signature), at: p.at }));
  const earned: any = db.query("SELECT COALESCE(SUM(seller_micro), 0) n FROM purchases WHERE seller = ?").get(address);
  const usage = db.query("SELECT skill, SUM(n) calls FROM calls WHERE who = ? GROUP BY skill ORDER BY calls DESC LIMIT 12").all(address).map((u: any) => ({ skill: u.skill, name: getSkill(u.skill)?.name ?? (u.skill === "-" ? "No skill named" : u.skill), calls: u.calls }));
  const bal = await usdcBalance(address);
  return c.json({
    address, accountUrl: explorerAccount(address), apiKey: ensureUser(address), callsToday: used.n, freeCallsPerDay: FREE_CALLS, usdc: bal === null ? null : usd(bal),
    installed: db.query("SELECT skill FROM installs WHERE who = ?").all(address).map((r: any) => r.skill), purchases, published, sales, earned: usd(earned.n), usage,
  });
});
market.post("/si/me/key", (c) => {
  const address = who(c);
  if (!address) return err(c, 401, "SIGN_IN", "Sign in with a Solana wallet first.");
  const key = `frog_${randomBytes(20).toString("hex")}`;
  ensureUser(address);
  db.query("UPDATE users SET api_key = ? WHERE address = ?").run(key, address);
  return c.json({ apiKey: key });
});

// Buying. /order hands back one unsigned transaction: USDC to the seller and the market fee, in the same transaction.
// The buyer's wallet (or an agent holding its own key) signs and sends it; /buy reads it back from the chain.
function orderFor(c: Context) {
  const address = who(c), s = getSkill(c.req.param("id") ?? "");
  if (!address) return { fail: err(c, 401, "SIGN_IN", "Sign in with a Solana wallet first.") };
  if (!s) return { fail: err(c, 404, "NOT_FOUND", "There is no skill with that id.") };
  if (!s.priceMicro) return { fail: err(c, 400, "FREE", "This skill is free. Install it.") };
  if (owns(address, s)) return { fail: err(c, 409, "OWNED", "You already own this skill.") };
  if (!isPubkey(s.owner)) return { fail: err(c, 503, "NO_SELLER", "The market has no treasury wallet set, so its own skills cannot be sold yet.") };
  return { address, s, transfers: split(s.priceMicro, s.owner) };
}
market.post("/si/skills/:id/order", async (c) => {
  const o = orderFor(c);
  if ("fail" in o) return o.fail;
  try {
    const built = await buildPurchase(o.address, o.transfers, `frog:${o.s.id}`);
    return c.json({ skill: o.s.id, priceUsd: o.s.priceMicro / 1e6, cluster: CLUSTER, chain: `solana:${CLUSTER === "mainnet-beta" ? "mainnet" : "devnet"}`, mint: USDC_MINT, transfers: o.transfers.map((t, i) => ({ to: t.to, usdc: usd(t.micro), label: i === 0 ? (o.s.firstParty ? "Frog" : "Seller") : "Market fee" })), ...built });
  } catch {
    return err(c, 502, "RPC", "The Solana RPC could not be reached. Try again in a moment.");
  }
});
market.post("/si/skills/:id/buy", async (c) => {
  const o = orderFor(c);
  if ("fail" in o) return o.fail;
  const { signature } = await c.req.json().catch(() => ({}));
  if (typeof signature !== "string" || !/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(signature)) return err(c, 400, "BAD_SIGNATURE", "Send the transaction signature.");
  if (db.query("SELECT 1 FROM purchases WHERE signature = ?").get(signature)) return err(c, 409, "USED", "That transaction already paid for a skill.");
  let check = await verifyPayment(signature, o.address, o.transfers);
  for (let i = 0; i < 12 && !check.ok && check.pending; i++) { await new Promise((r) => setTimeout(r, 2000)); check = await verifyPayment(signature, o.address, o.transfers); }
  if (!check.ok) return err(c, check.pending ? 202 : 402, check.pending ? "PENDING" : "NOT_PAID", check.why);
  const sellerMicro = o.transfers[0]!.micro, fee = o.s.priceMicro - sellerMicro;
  db.query("INSERT OR IGNORE INTO purchases (signature, buyer, skill, seller, price_micro, seller_micro, fee_micro, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(signature, o.address, o.s.id, o.s.owner, o.s.priceMicro, sellerMicro, fee, now());
  return c.json({ ok: true, skill: o.s.id, tx: signature, txUrl: explorerTx(signature), install: commands(c, o.s) });
});

market.post("/si/publish", async (c) => {
  const address = who(c);
  if (!address) return err(c, 401, "SIGN_IN", "Sign in with a Solana wallet first.");
  const r = publish(address, await c.req.json().catch(() => ({})));
  if (!r.ok) return err(c, 400, "INVALID", r.message, { field: r.field });
  return c.json({ ok: true, skill: card(r.skill, address), url: `${origin(c)}/s/${r.skill.id}` });
});
market.delete("/si/publish/:id", (c) => {
  const address = who(c);
  if (!address) return err(c, 401, "SIGN_IN", "Sign in with a Solana wallet first.");
  const r = db.query("UPDATE skills SET listed = 0 WHERE id = ? AND owner = ?").run(c.req.param("id"), address);
  return r.changes ? c.json({ ok: true }) : err(c, 404, "NOT_FOUND", "You have no listed skill with that id.");
});

// The data tools. A key gets FREE_CALLS a day; without one a caller gets a small allowance by IP, enough to try a skill.
const ip = (c: Context) => c.req.header("x-forwarded-for")?.split(",")[0]?.trim() || c.req.header("x-real-ip") || "local";

const ANSWER_TTL_MS = 60_000;
const answers = new Map<string, { at: number; body: unknown }>();

export async function runTool(tool: string, params: Record<string, string>, caller: { address: string | null; anon: string; skill: string }): Promise<{ status: number; body: unknown }> {
  const t = TOOLS[tool];
  if (!t) return { status: 404, body: { error: "NO_TOOL", message: `There is no tool named ${tool}.`, tools: Object.keys(TOOLS) } };
  const premium = premiumSkillsFor(tool);
  if (premium.length && !premium.some((s) => caller.address && owns(caller.address, s))) {
    const s = premium[0]!;
    return { status: 402, body: { error: "PAYMENT_REQUIRED", message: `${tool} comes with ${s.name}, ${usd(s.priceMicro)} USDC on Solana, paid once.`, skill: s.id, priceUsd: s.priceMicro / 1e6 } };
  }
  // An answer under a minute old is served again without touching CoinGecko or the caller's allowance.
  const memoKey = `${tool}?${new URLSearchParams(Object.entries(params).sort()).toString()}`, memo = answers.get(memoKey);
  if (memo && Date.now() - memo.at < ANSWER_TTL_MS) return { status: 200, body: memo.body };
  const id = caller.address ?? caller.anon, limit = caller.address ? FREE_CALLS : ANON_CALLS;
  const used: any = db.query("SELECT COALESCE(SUM(n), 0) n FROM calls WHERE who = ? AND day = ?").get(id, today());
  if (used.n >= limit) return { status: 429, body: { error: "DAILY_LIMIT", message: caller.address ? `This key has used its ${limit} calls for today.` : `Calls without a key stop at ${limit} a day. Sign in for a free key and ${FREE_CALLS} a day.` } };
  try {
    const body = await t.run(params);
    if (tool !== "swap") answers.set(memoKey, { at: Date.now(), body });
    if (answers.size > 400) for (const [k, v] of answers) if (Date.now() - v.at > ANSWER_TTL_MS) answers.delete(k);
    const skill = getSkill(caller.skill) ? caller.skill : "-";
    db.query("INSERT INTO calls (who, day, skill, tool, n) VALUES (?, ?, ?, ?, 1) ON CONFLICT(who, day, skill, tool) DO UPDATE SET n = n + 1").run(id, today(), skill, tool);
    return { status: 200, body };
  } catch (e) {
    if (e instanceof ToolError) return { status: e.status, body: { error: e.code, message: e.message } };
    console.error(`[tool ${tool}]`, e);
    return { status: 500, body: { error: "TOOL_FAILED", message: "The tool failed. Nothing was counted against your allowance." } };
  }
}

market.get("/tools", (c) => c.json({ tools: Object.entries(TOOLS).map(([id, t]) => ({ id, url: `${origin(c)}/v1/tools/${id}`, summary: t.summary, params: t.params, required: t.required })), attribution: ATTRIBUTION }));
market.get("/tools/:tool", async (c) => {
  const r = await runTool(c.req.param("tool"), c.req.query(), { address: who(c), anon: `ip:${ip(c)}`, skill: c.req.header("x-frog-skill") ?? "-" });
  return c.json(r.body as object, r.status as 200);
});
