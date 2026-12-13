// Agents: connect in one command, run any data tool on the page, install a skill, and see the purchase an agent makes alone.
// Commands carry the visitor's own key once a wallet is connected, so a copy works as pasted.
import { useEffect, useState, type ReactNode } from "react";
import { ApiError, getMe, getSkills, runTool, type ToolInfo, type ToolResult } from "../api";
import { ToolResultView } from "../result";
import { A, Btn, Icon, I, Shell, SkillCardView, requestSignIn, useConfig, useLoad, useSession } from "../ui";
import "./agents.css";

const TOKENS: [string, string][] = [
  ["BONK", "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"],
  ["WIF", "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm"],
  ["PENGU", "2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv"],
  ["POPCAT", "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr"],
  ["FARTCOIN", "9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump"],
];
const BONK = TOKENS[0]![1], WIF = TOKENS[1]![1], SOL = "So11111111111111111111111111111111111111112";
// What a required parameter starts with, so Run works on the first click.
const START: Record<string, string> = { address: BONK, addresses: `${BONK},${WIF}`, inputMint: SOL, outputMint: BONK, amount: "100000000" };
const KEYVAR = "$FROG_API_KEY";

/** `text` with every `token` in the accent colour. */
function mark(text: string, token: string): ReactNode {
  const parts = text.split(token);
  return parts.map((p, i) => <span key={i}>{p}{i < parts.length - 1 ? <span className="k">{token}</span> : null}</span>);
}

function Cmd({ text, shown, big }: { text: string; shown?: ReactNode; big?: boolean }) {
  const [done, setDone] = useState(false);
  const copy = () => { navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1400); }).catch(() => {}); };
  return (
    <div className={`ag-cmd${big ? " big" : ""}`}>
      <pre>{shown ?? text}</pre>
      <button type="button" className={done ? "done" : ""} onClick={copy}>{done ? "Copied" : "Copy"}</button>
    </div>
  );
}

function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <span className="ag-seg" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>)}
    </span>
  );
}

interface Out { res: ToolResult | null; err: { status: number; message: string; skill?: string } | null; ms: number }

export default function Agents() {
  const cfg = useConfig();
  const session = useSession();
  const me = useLoad(() => (session ? getMe() : Promise.resolve(null)), session?.token ?? "anon");
  const skills = useLoad(() => getSkills(), `skills:${session?.token ?? ""}`);
  const origin = cfg ? new URL(cfg.mcp.url).origin : location.origin;
  const list = skills.data?.skills ?? [];

  // ── the key: real once signed in, a variable name before ──
  const apiKey = session ? me.data?.apiKey ?? null : null;
  const [reveal, setReveal] = useState(false);
  const keyShown = apiKey ? (reveal ? apiKey : `${apiKey.slice(0, 5)}${"•".repeat(16)}`) : KEYVAR;
  const cmd = (make: (k: string) => string, big = false) => <Cmd big={big} text={make(apiKey ?? KEYVAR)} shown={mark(make(keyShown), keyShown)} />;
  const signIn = () => { requestSignIn().catch(() => {}); };

  // ── connect ──
  const [client, setClient] = useState<"claude" | "json" | "http">("claude");
  const connect: Record<typeof client, (k: string) => string> = {
    claude: (k) => `claude mcp add --transport http frog ${origin}/mcp --header "X-API-Key: ${k}"`,
    json: (k) => JSON.stringify({ mcpServers: { frog: { type: "http", url: `${origin}/mcp`, headers: { "X-API-Key": k } } } }, null, 2),
    http: (k) => `curl "${origin}/v1/tools/price?addresses=${BONK}" \\\n  -H "X-API-Key: ${k}"`,
  };

  // ── try a tool ──
  const tools: ToolInfo[] = cfg?.tools ?? [];
  const [toolId, setToolId] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [vals, setVals] = useState<Record<string, Record<string, string>>>({});
  const [more, setMore] = useState(false);
  const [out, setOut] = useState<Out | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"result" | "json" | "curl">("result");
  const tool = tools.find((t) => t.id === toolId) ?? tools[0] ?? null;
  const exampleWallet = /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/.exec(list.find((s) => s.id === "wallet-xray")?.example.run ?? "")?.[0] ?? "";
  const startOf = (t: ToolInfo) => Object.fromEntries(Object.keys(t.params).map((p) => [p, t.required.includes(p) ? START[p] ?? (p === "wallet" ? session?.address ?? exampleWallet : "") : ""]));
  const cur = tool ? { ...startOf(tool), ...(vals[tool.id] ?? {}) } : {};
  const setVal = (p: string, v: string) => tool && setVals((x) => ({ ...x, [tool.id]: { ...(x[tool.id] ?? {}), [p]: v } }));
  const pick = (id: string) => { setToolId(id); setOut(null); setMore(false); };
  const required = tool ? Object.keys(tool.params).filter((p) => tool.required.includes(p)) : [];
  const optional = tool ? Object.keys(tool.params).filter((p) => !tool.required.includes(p)) : [];
  const missing = required.some((p) => !(cur[p] ?? "").trim());
  const premium = tool?.premium.length ? list.find((s) => s.id === tool.premium[0]) ?? null : null;
  const shownTools = tools.filter((t) => !filter.trim() || `${t.id} ${t.summary}`.toLowerCase().includes(filter.trim().toLowerCase()));
  const qs = new URLSearchParams(Object.entries(cur).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()] as [string, string])).toString();
  useEffect(() => { setOut(null); }, [session?.token]);

  const run = async () => {
    if (!tool || missing) return;
    setBusy(true); setTab("result");
    const t0 = performance.now();
    try {
      setOut({ res: await runTool(tool.id, cur, "-"), err: null, ms: performance.now() - t0 });
    } catch (e) {
      const a = e as ApiError;
      setOut({ res: null, err: { status: a.status ?? 0, message: a.message, skill: typeof a.body?.skill === "string" ? a.body.skill : undefined }, ms: 0 });
    }
    setBusy(false);
  };

  // ── install ──
  const [skillId, setSkillId] = useState("");
  const [target, setTarget] = useState<"claude" | "other">("claude");
  const skill = list.find((s) => s.id === skillId) ?? list[0] ?? null;
  const paid = !!skill && skill.priceUsd > 0;
  const install = (k: string) => {
    const auth = paid ? ` -H "X-API-Key: ${k}"` : "", url = `${origin}/v1/si/skills/${skill?.id ?? "<id>"}/bundle`;
    return target === "claude" ? `mkdir -p ~/.claude/skills && curl -fsSL${auth} ${url} | tar -xz -C ~/.claude/skills` : `curl -fsSL${auth} ${url} | tar -xz`;
  };

  // ── buy alone ──
  const [script, setScript] = useState(false);
  const fee = cfg ? cfg.feeBps / 100 : 10;
  const buyId = paid ? skill!.id : list.find((s) => s.priceUsd > 0)?.id ?? "<id>";
  const buy = (k: string) => `# 1. an unsigned USDC transaction, base64\ncurl -X POST ${origin}/v1/si/skills/${buyId}/order -H "X-API-Key: ${k}"\n\n# 2. sign it with the agent's own key and send it to Solana\n\n# 3. hand back the signature\ncurl -X POST ${origin}/v1/si/skills/${buyId}/buy -H "X-API-Key: ${k}" \\\n  -H "Content-Type: application/json" -d '{"signature":"<base58>"}'`;

  return (
    <Shell active="agents">
      <div className="pad">
        <div className="ag-head">
          <h1>Connect your agent</h1>
          <div className="ag-nums">
            <div><b>{cfg ? cfg.skills : ""}</b><span>Skills</span></div>
            <div><b>{cfg ? tools.length : ""}</b><span>Data tools</span></div>
            <div><b>{cfg ? cfg.freeCallsPerDay : ""}</b><span>Free calls a day</span></div>
          </div>
        </div>

        <section className="ag-sec">
          <Seg label="Client" value={client} onChange={setClient} options={[["claude", "Claude Code"], ["json", "MCP config"], ["http", "HTTP"]]} />
          {cmd(connect[client], true)}
          <div className="ag-key">
            {apiKey ? (
              <>
                <span className="muted">Your key</span>
                <code>{keyShown}</code>
                <button type="button" className="lnk" onClick={() => setReveal(!reveal)}>{reveal ? "Hide" : "Show"}</button>
                {me.data ? (
                  <span className="ag-use">
                    <span><b>{me.data.callsToday}</b> of {me.data.freeCallsPerDay} today</span>
                    <span className="ag-meter" aria-hidden="true"><i style={{ width: `${Math.min(100, (me.data.callsToday / Math.max(1, me.data.freeCallsPerDay)) * 100)}%` }} /></span>
                  </span>
                ) : null}
              </>
            ) : session ? null : <Btn sm kind="outline" onClick={signIn}>Get a free key</Btn>}
          </div>
        </section>

        <section className="ag-sec">
          <div className="ag-sec-head"><h2>Try a tool</h2></div>
          {tool ? (
            <div className="ag-play">
              <div className="ag-list">
                <label className="ag-filter"><Icon d={I.search} size={16} /><input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a tool" aria-label="Find a tool" /></label>
                <div className="ag-tools" role="listbox" aria-label="Tools">
                  {shownTools.map((t) => {
                    const p = t.premium.length ? list.find((s) => s.id === t.premium[0]) : null;
                    return <button key={t.id} type="button" role="option" aria-selected={t.id === tool.id} className="ag-tool" onClick={() => pick(t.id)}><span>{t.id}</span>{p ? <span className="paid">{p.priceText}</span> : null}</button>;
                  })}
                </div>
              </div>
              <div className="ag-pane">
                <select className="ag-select ag-pick" value={tool.id} onChange={(e) => pick(e.target.value)} aria-label="Tool">{tools.map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}</select>
                <div className="ag-pane-head">
                  <h3>{tool.id}</h3>
                  <p>{tool.summary}</p>
                </div>
                <form className="ag-form" onSubmit={(e) => { e.preventDefault(); run(); }}>
                  {required.length || (more && optional.length) ? (
                    <div className="ag-fields">
                      {[...required, ...(more ? optional : [])].map((p) => (
                        <label key={p} className="ag-f"><span>{p}</span><input value={cur[p] ?? ""} onChange={(e) => setVal(p, e.target.value)} placeholder={tool.params[p]} spellCheck={false} autoComplete="off" /></label>
                      ))}
                    </div>
                  ) : null}
                  {required.includes("address") ? (
                    <div className="ag-toks" role="group" aria-label="Tokens">
                      {TOKENS.map(([sym, mint]) => <button key={sym} type="button" aria-pressed={cur.address === mint} onClick={() => setVal("address", mint)}>{sym}</button>)}
                    </div>
                  ) : null}
                  <div className="ag-run">
                    <Btn type="submit" busy={busy} disabled={missing}>Run</Btn>
                    {optional.length ? <button type="button" className="lnk" onClick={() => setMore(!more)}>{more ? "Fewer options" : `${optional.length} options`}</button> : null}
                  </div>
                </form>

                <div className="ag-out">
                  {busy ? <div className="ag-wait" aria-busy="true" aria-label="Running"><i style={{ width: "40%" }} /><i /><i /><i style={{ width: "70%" }} /></div>
                    : out?.err ? (
                      <div className="ag-stop" role="alert">
                        <span>{out.err.message}</span>
                        {out.err.status === 402 && out.err.skill ? <A href={`/s/${out.err.skill}`} className="btn primary sm">{premium ? `Get ${premium.name}` : "Open the skill"}</A>
                          : out.err.status === 429 && !session ? <Btn sm onClick={signIn}>Get a free key</Btn> : null}
                      </div>
                    ) : out?.res ? (
                      <>
                        <div className="ag-out-head">
                          <Seg label="View" value={tab} onChange={setTab} options={[["result", "Result"], ["json", "JSON"], ["curl", "curl"]]} />
                          <span className="ag-took">{out.ms < 1000 ? `${Math.max(1, Math.round(out.ms))} ms` : `${(out.ms / 1000).toFixed(1)} s`}, {out.res.sources?.length ?? 0} sources</span>
                        </div>
                        {tab === "result" ? <ToolResultView r={out.res} />
                          : tab === "json" ? <pre className="ag-json">{JSON.stringify(out.res, null, 2)}</pre>
                          : cmd((k) => `curl "${origin}/v1/tools/${tool.id}${qs ? `?${qs}` : ""}" \\\n  -H "X-API-Key: ${k}"`)}
                      </>
                    ) : cmd((k) => `curl "${origin}/v1/tools/${tool.id}${qs ? `?${qs}` : ""}" \\\n  -H "X-API-Key: ${k}"`)}
                </div>
              </div>
            </div>
          ) : <div className="skel" style={{ height: 420 }} />}
        </section>

        <section className="ag-sec">
          <div className="ag-sec-head">
            <h2>Install a skill</h2>
            <Seg label="Agent" value={target} onChange={setTarget} options={[["claude", "Claude Code"], ["other", "Other agents"]]} />
          </div>
          {skill ? (
            <div className="ag-inst">
              <div className="ag-inst-l">
                <div className="ag-row">
                  <select className="ag-select" value={skill.id} onChange={(e) => setSkillId(e.target.value)} aria-label="Skill">
                    {list.map((s) => <option key={s.id} value={s.id}>{s.name}{s.priceUsd > 0 ? `, ${s.priceText}` : ""}</option>)}
                  </select>
                  {paid && !skill.owned ? <A href={`/s/${skill.id}`} className="btn primary">Buy for {skill.priceText}</A> : null}
                </div>
                {cmd(install)}
              </div>
              <SkillCardView s={skill} />
            </div>
          ) : skills.error ? <div className="note err">{skills.error}</div> : <div className="skel" style={{ height: 190 }} />}
        </section>

        <section className="ag-sec">
          <div className="ag-sec-head">
            <h2>Let it buy</h2>
            <Seg label="Script" value={script ? "on" : "off"} onChange={(v) => setScript(v === "on")} options={[["off", "Steps"], ["on", "Script"]]} />
          </div>
          {script ? cmd(buy) : (
            <div className="ag-flow">
              <div><h3>Order</h3><code>POST /v1/si/skills/{buyId}/order</code><p>An unsigned USDC transfer comes back.</p></div>
              <div><h3>Sign</h3><code>Solana {cfg?.cluster ?? ""}</code><p>The agent signs with its own key and sends it.</p></div>
              <div><h3>Confirm</h3><code>POST /v1/si/skills/{buyId}/buy</code><p>The market checks the chain and opens the files.</p></div>
            </div>
          )}
          <div className="ag-split" role="img" aria-label={`The publisher gets ${100 - fee} percent, the market ${fee} percent`}><i style={{ flex: 100 - fee }} /><i style={{ flex: fee }} /></div>
          <div className="ag-legend"><span>Publisher <b>{100 - fee}%</b></span><span>Market <b>{fee}%</b></span></div>
        </section>
      </div>
    </Shell>
  );
}
