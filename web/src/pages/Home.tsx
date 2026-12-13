import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { getSkills, runTool, type Fact, type SkillCard, type ToolResult } from "../api";
import { fmtValue } from "../result";
import { A, CoinGecko, Copy, Icon, I, Shell, SkillCardView, navigate, useConfig, useLoad } from "../ui";
import "./home.css";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const SOL = "So11111111111111111111111111111111111111112";
const ASKS = [
  { id: "token-memo", ask: "Is it safe?", params: (m: string) => ({ address: m }), keys: ["liquidity_usd", "top10_pct", "mint_authority", "freeze_authority", "holders", "max_drawdown_pct"] },
  { id: "why-moved", ask: "Why did it move?", params: (m: string) => ({ address: m }), keys: ["change_24h_pct", "volume_multiple", "buyers_24h", "sellers_24h", "liquidity_usd", "sol_change_24h_pct"] },
  { id: "price-guard", ask: "Is my quote fair?", params: (m: string) => ({ inputMint: SOL, outputMint: m, amount: "1000000000" }), keys: ["trade_size_usd", "fair_out", "quoted_out", "gap_pct", "thinner_liquidity_usd"] },
  { id: "smart-flow", tool: "flow", ask: "Who is buying?", params: (m: string) => ({ address: m }), keys: ["wallets", "bought_usd", "sold_usd", "net_usd", "top_buyer_share_pct"] },
] as const;

// A visitor sees live answers without spending the day's free calls on every page view.
async function cached(tool: string, params: Record<string, string>, skill: string): Promise<ToolResult> {
  const key = `frog:home:${tool}:${JSON.stringify(params)}`;
  try {
    const hit = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (hit && Date.now() - hit.at < 5 * 60_000) return hit.r;
  } catch { /* fall through to the network */ }
  const r = await runTool(tool, params, skill);
  try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), r })); } catch { /* storage full or off */ }
  return r;
}

const tone = (v: string) => (/^(pass|clean)$/.test(v) ? "ok" : /^(block|danger)$/.test(v) ? "bad" : "mid");

function Console() {
  const [pick, setPick] = useState(0);
  const [mint, setMint] = useState(BONK);
  const [draft, setDraft] = useState("");
  const [r, setR] = useState<ToolResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const run = useRef(0);
  const a = ASKS[pick]!;

  useEffect(() => {
    const n = ++run.current;
    setBusy(true); setErr(null);
    cached("tool" in a ? a.tool : a.id, a.params(mint), a.id)
      .then((x) => { if (n === run.current) { setR(x); setBusy(false); } })
      .catch((e) => { if (n === run.current) { setR(null); setErr((e as Error).message); setBusy(false); } });
  }, [pick, mint]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e: FormEvent) => { e.preventDefault(); const v = draft.trim(); if (v) { setMint(v); setDraft(""); } };
  const token = r?.token as { symbol?: string; name?: string } | undefined;
  const out = r?.output as { symbol?: string } | undefined;
  const facts = useMemo(() => {
    const all = r?.facts ?? [];
    const chosen = a.keys.map((k) => all.find((f) => f.key === k)).filter((f): f is Fact => !!f);
    return chosen.length >= 3 ? chosen : all.slice(0, 6);
  }, [r, a]);
  const verdict = r?.verdict ?? null;
  const lines = [...(r?.flags ?? []).map((f) => ({ text: f.text, src: f.src })), ...(r?.drivers ?? [])].slice(0, 2);
  const lead = r?.reason ? [{ text: r.reason, src: 0 }] : lines;
  const sym = token?.symbol ?? out?.symbol ?? null;

  return (
    <div className="con" aria-label="Live example">
      <div className="con-tabs" role="tablist">
        {ASKS.map((x, i) => <button key={x.id} type="button" role="tab" aria-selected={i === pick} className={i === pick ? "on" : ""} onClick={() => setPick(i)}>{x.ask}</button>)}
      </div>
      <div className="con-body" aria-live="polite" key={`${pick}:${mint}:${busy ? "b" : "r"}`}>
        <div className="con-ask"><span className="con-who">you</span><span>{a.ask} <span className="mono con-mint">{mint.slice(0, 4)}...{mint.slice(-4)}</span></span></div>
        {busy ? (
          <div className="con-wait"><span className="con-who agent">agent</span><span className="dots"><i /><i /><i /></span></div>
        ) : err ? (
          <div className="con-ask"><span className="con-who agent">agent</span><span>{err}</span></div>
        ) : r ? (
          <>
            <div className="con-ans">
              <span className="con-who agent">agent</span>
              <div className="con-head">
                {sym ? <b className="con-sym">{sym}</b> : null}
                {verdict ? <span className={`verdict ${tone(verdict)}`}>{verdict}</span> : null}
                <A href={`/s/${a.id}`} className="con-skill mono">{a.id}</A>
              </div>
            </div>
            {lead.map((l, i) => <p key={i} className="con-line rise" style={{ animationDelay: `${i * 70}ms` }}>{l.text}{l.src ? <sup className="src"><span>{l.src}</span></sup> : null}</p>)}
            <dl className="con-facts">
              {facts.map((f, i) => (
                <div key={f.key} className="rise" style={{ animationDelay: `${120 + i * 70}ms` }}>
                  <dt>{f.label.replace(/\s*\(.*\)$/, "")}</dt>
                  <dd>{fmtValue(f.value, f.unit)}<sup className="src"><span>{f.src}</span></sup></dd>
                </div>
              ))}
            </dl>
            <ol className="con-src rise" style={{ animationDelay: `${140 + facts.length * 70}ms` }}>
              {r.sources.map((s) => <li key={s.n}><a href={s.url} target="_blank" rel="noreferrer"><span className="n">{s.n}</span><span className="mono">{s.provider} {s.endpoint.replace(/^GET |\{network\}\//g, "").replace("/onchain/networks/", "/")}</span></a></li>)}
            </ol>
          </>
        ) : null}
      </div>
      <form className="con-in" onSubmit={submit}>
        <label htmlFor="con-mint" className="sr">Solana mint address</label>
        <input id="con-mint" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste any Solana mint" spellCheck={false} autoComplete="off" />
        <button type="submit" className="btn primary sm" disabled={!draft.trim() || busy}>Ask</button>
      </form>
      <CoinGecko className="cg con-cg" />
    </div>
  );
}

interface Row { symbol: string; token: string; priceUsd: number | null; change1hPct: number | null; change24hPct: number | null }

function Ticker() {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => { cached("trending", { duration: "1h", limit: "14" }, "trending").then((r) => setRows((r.rows as Row[]) ?? [])).catch(() => setRows([])); }, []);
  if (!rows?.length) return <div className="tick" aria-hidden="true" />;
  const item = (x: Row, i: number, hidden: boolean) => (
    <A key={`${hidden ? "b" : "a"}${i}`} href="/s/trending" className="tick-i" aria-hidden={hidden || undefined} tabIndex={hidden ? -1 : undefined}>
      <b>{x.symbol}</b><span className="mono">{fmtValue(x.priceUsd, "USD")}</span>
      <span className={`mono chg ${(x.change24hPct ?? 0) >= 0 ? "up" : "dn"}`}>{(x.change24hPct ?? 0) >= 0 ? "+" : ""}{fmtValue(x.change24hPct, "%")}</span>
    </A>
  );
  return (
    <div className="tick" aria-label="Trending on Solana, 24 hour change">
      <span className="tick-l">Trending on Solana</span>
      <div className="tick-w"><div className="tick-t">{rows.map((x, i) => item(x, i, false))}{rows.map((x, i) => item(x, i, true))}</div></div>
      <CoinGecko className="cg tick-cg" />
    </div>
  );
}

function Split({ feeBps }: { feeBps: number }) {
  const price = 2, fee = (price * feeBps) / 10_000, seller = price - fee;
  return (
    <section className="settle" aria-label="How a sale settles">
      <div className="settle-copy">
        <h2 className="h2">Sell a skill.<br />Get paid in the same transaction.</h2>
        <A href="/publish" className="btn primary">Publish a skill</A>
      </div>
      <div className="flowd">
        <div className="node"><span className="lbl">Buyer signs</span><b>{price.toFixed(2)} USDC</b></div>
        <svg className="wire" viewBox="0 0 120 120" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 60 H40 C70 60 60 24 120 24" /><path d="M0 60 H40 C70 60 60 96 120 96" />
          <circle r="3.5"><animateMotion dur="2.2s" repeatCount="indefinite" path="M0 60 H40 C70 60 60 24 120 24" /></circle>
          <circle r="2.5"><animateMotion dur="2.2s" begin="0.5s" repeatCount="indefinite" path="M0 60 H40 C70 60 60 96 120 96" /></circle>
        </svg>
        <div className="outs">
          <div className="node hot"><span className="lbl">You, the seller</span><b>{seller.toFixed(2)} USDC</b><span className="pct">{100 - feeBps / 100}%</span></div>
          <div className="node"><span className="lbl">Market</span><b>{fee.toFixed(2)} USDC</b><span className="pct">{feeBps / 100}%</span></div>
        </div>
      </div>
    </section>
  );
}

function Give({ origin }: { origin: string }) {
  const [tab, setTab] = useState(0);
  const tabs = [
    { name: "Skill", text: `curl -fsSL ${origin}/v1/si/skills/token-memo/bundle | tar -xz -C ~/.claude/skills` },
    { name: "MCP", text: `claude mcp add --transport http frog ${origin}/mcp` },
    { name: "HTTP", text: `curl "${origin}/v1/tools/token-memo?address=${BONK}"` },
  ];
  return (
    <section className="give" aria-label="Give it to your agent">
      <h2 className="h2">Give it to your agent</h2>
      <div className="give-box">
        <div className="give-tabs" role="tablist">{tabs.map((t, i) => <button key={t.name} type="button" role="tab" aria-selected={i === tab} className={i === tab ? "on" : ""} onClick={() => setTab(i)}>{t.name}</button>)}</div>
        <div className="give-code"><code><span className="pr">$</span> {tabs[tab]!.text}</code><Copy text={tabs[tab]!.text} /></div>
      </div>
    </section>
  );
}

export default function Home() {
  const skills = useLoad(() => getSkills(), "all");
  const cfg = useConfig();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const all = skills.data?.skills ?? null;
  const shown: SkillCard[] | null = all ? all.filter((s) => cat === "all" || (cat === "community" ? !s.publisher.firstParty : s.category === cat)) : null;
  const hasCommunity = !!all?.some((s) => !s.publisher.firstParty);
  const paid = all?.filter((s) => s.priceUsd > 0).length ?? 0;
  const submit = (e: FormEvent) => { e.preventDefault(); navigate(`/search?q=${encodeURIComponent(q.trim())}`); };
  const filters = [{ id: "all", name: "All" }, ...(cfg?.categories ?? []), ...(hasCommunity ? [{ id: "community", name: "Community" }] : [])];

  return (
    <Shell active="">
      <div className="pad">
        <section className="hero2">
          <div className="hero2-l">
            <h1 className="h1">Skills for <span className="mark">Solana</span> agents</h1>
            <p className="lede">Every number comes with its source.</p>
            <form className="search" onSubmit={submit} role="search">
              <label htmlFor="store-q" className="sr">Search skills</label>
              <span className="search-box"><Icon d={I.search} size={17} /><input id="store-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search skills" /></span>
              <button type="submit" className="btn primary">Search</button>
            </form>
            <dl className="stats">
              <div><dd>{all ? all.length : "..."}</dd><dt>skills</dt></div>
              <div><dd>{cfg ? cfg.tools.length : "..."}</dd><dt>data tools</dt></div>
              <div><dd>{cfg ? `${100 - cfg.feeBps / 100}%` : "..."}</dd><dt>to the seller</dt></div>
              <div><dd>{all ? all.length - paid : "..."}</dd><dt>free</dt></div>
            </dl>
          </div>
          <Console />
        </section>
      </div>

      <Ticker />

      <div className="pad">
        {all && all.length === 0 ? (
          <section className="sec"><div className="empty"><p>No skills yet.</p><A href="/publish" className="btn primary">Publish the first one</A></div></section>
        ) : (
          <section className="sec store">
            <div className="sec-head">
              <h2 className="h2">Skills</h2>
              <div className="seg" role="tablist" aria-label="Category">
                {filters.map((f) => <button key={f.id} type="button" role="tab" aria-selected={cat === f.id} className={cat === f.id ? "on" : ""} onClick={() => setCat(f.id)}>{f.name}</button>)}
              </div>
            </div>
            {shown ? <div className="grid">{shown.map((s) => <SkillCardView key={s.id} s={s} />)}</div>
              : <div className="grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skel" style={{ height: 190 }} />)}</div>}
          </section>
        )}

        <Split feeBps={cfg?.feeBps ?? 1000} />
        <Give origin={typeof window === "undefined" ? "" : window.location.origin} />
      </div>
    </Shell>
  );
}
