import { useEffect, useState } from "react";
import { ApiError, buySkill, getFiles, getReviews, getSkill, orderSkill, postReview, runTool, type Order, type Bought, type Install, type SkillPage, type ToolInfo, type ToolResult } from "../api";
import { Markdown } from "../md";
import { ToolResultView } from "../result";
import { payWith } from "../wallet";
import { A, Btn, Code, Err, Icon, I, PublisherTag, Shell, Stars, Tile, fmt, requestSignIn, short, solscan, useConfig, useLoad, useSession } from "../ui";

const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const SOL = "So11111111111111111111111111111111111111112";
const WALLET = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";
function defaults(tool: string): Record<string, string> {
  if (tool === "price-guard") return { inputMint: SOL, outputMint: MINT, amount: "1000000000" };
  if (tool === "price") return { addresses: MINT };
  if (tool === "wallet-xray") return { wallet: WALLET };
  if (tool === "compare") return { addresses: `${MINT},EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm` };
  if (tool === "pulse") return {};
  if (tool === "swap") return { inputMint: SOL, outputMint: MINT, amount: "100000000", wallet: WALLET };
  return { address: MINT };
}

function InstallBlock({ install }: { install: Install }) {
  return (
    <div className="stack">
      <span className="lbl">Claude Code</span><Code text={install.claudeCode} />
      <span className="lbl">Other agents</span><Code text={install.other} />
    </div>
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function Buy({ s, onDone }: { s: SkillPage; onDone: () => void }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<Bought | null>(null);
  const cfg = useConfig();

  const start = async () => {
    setErr(null); setBusy("order");
    try {
      await requestSignIn();
      setOrder(await orderSkill(s.id));
    } catch (e) { setErr((e as Error).message); }
    setBusy(null);
  };
  const pay = async () => {
    if (!order) return;
    setErr(null); setBusy("pay");
    try {
      const me = (await requestSignIn()).address;
      const signature = await payWith(me, order.transaction, order.chain);
      setBusy("confirm");
      for (let i = 0; i < 10; i++) {
        try { setDone(await buySkill(s.id, signature)); onDone(); setBusy(null); return; }
        catch (e) {
          if (e instanceof ApiError && e.status === 202 && i < 9) { await sleep(3000); continue; }
          throw e;
        }
      }
      throw new Error("The payment is not confirmed yet. Open the skill again in a minute.");
    } catch (e) { setErr((e as Error).message); }
    setBusy(null);
  };

  if (done) return (
    <div className="stack">
      <div className="ok-line"><Icon d={I.check} size={16} />Paid. You own this skill.</div>
      <a href={done.txUrl} target="_blank" rel="noreferrer" className="mono small">View transaction on Solscan</a>
      <InstallBlock install={done.install} />
    </div>
  );
  return (
    <div className="stack">
      {order ? (
        <div className="review">
          <div className="lbl">You pay</div>
          {order.transfers.map((t, i) => <div key={i} className="trow"><span>{t.label ? `${t.label} ` : ""}<span className="mono muted">{short(t.to)}</span></span><b>{t.usdc} USDC</b></div>)}
          <div className="trow total"><span>Network</span><span className="mono">Solana {order.cluster}</span></div>
          <Btn busy={busy === "pay" || busy === "confirm"} onClick={pay}>{busy === "confirm" ? "Confirming" : "Pay in wallet"}</Btn>
          <button type="button" className="linkbtn" onClick={() => { setOrder(null); setErr(null); }} disabled={!!busy}>Cancel</button>
        </div>
      ) : <Btn busy={busy === "order"} onClick={start}>Buy for {s.priceText}</Btn>}
      {cfg && cfg.cluster !== "mainnet-beta" && !order ? <span className="small muted">USDC on Solana {cfg.cluster}</span> : null}
      <Err text={err} />
    </div>
  );
}

function RunIt({ s, tools }: { s: SkillPage; tools: ToolInfo[] }) {
  const mine = s.tools.map((t) => tools.find((x) => x.id === t)).filter((x): x is ToolInfo => !!x);
  const [tool, setTool] = useState(mine[0]?.id ?? "");
  const info = mine.find((t) => t.id === tool);
  const [vals, setVals] = useState<Record<string, string>>(() => defaults(tool));
  const [res, setRes] = useState<ToolResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setVals(defaults(tool)); setRes(null); setErr(null); }, [tool]);
  if (!info) return null;
  const run = async () => {
    setBusy(true); setErr(null);
    try { setRes(await runTool(tool, vals, s.id)); } catch (e) { setRes(null); setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <section className="panel" aria-label="Run it">
      <div className="panel-head"><h2>Run it</h2>
        {mine.length > 1 ? <select value={tool} onChange={(e) => setTool(e.target.value)} aria-label="Tool">{mine.map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}</select> : <span className="mono small muted">{info.id}</span>}
      </div>
      <form className="runform" onSubmit={(e) => { e.preventDefault(); run(); }}>
        {info.required.map((k) => (
          <label key={k} className="field"><span>{k}</span><input value={vals[k] ?? ""} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} spellCheck={false} placeholder={info.params[k]} /></label>
        ))}
        <Btn busy={busy} type="submit">Run</Btn>
      </form>
      <Err text={err} />
      {res ? <ToolResultView r={res} /> : null}
    </section>
  );
}

function Reviews({ id }: { id: string }) {
  const list = useLoad(() => getReviews(id), `rev:${id}`);
  const [stars, setStars] = useState(5);
  const [body, setBody] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true); setErr(null);
    try { await requestSignIn(); await postReview(id, stars, body); setBody(""); list.reload(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const rs = list.data?.reviews ?? [];
  return (
    <section className="panel" aria-label="Reviews">
      <div className="panel-head"><h2>Reviews</h2><span className="muted small">{rs.length}</span></div>
      {rs.length === 0 && !list.loading ? <p className="muted none">No reviews yet.</p> : null}
      <div className="revs">{rs.map((r, i) => (
        <div key={i} className="rev"><div className="rev-top"><Stars value={r.stars} /><span className="mono small muted">{short(r.address)}</span><span className="small muted">{r.at.slice(0, 10)}</span></div>{r.body ? <p>{r.body}</p> : null}</div>
      ))}</div>
      {(
        <form className="revform" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <div className="starpick" role="radiogroup" aria-label="Stars">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} role="radio" aria-checked={stars === n} className={n <= stars ? "on" : ""} onClick={() => setStars(n)} aria-label={`${n} stars`}>★</button>)}</div>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} rows={2} placeholder="Review" />
          <Btn busy={busy} type="submit" kind="outline" sm>Post review</Btn>
        </form>
      )}
      <Err text={err} />
    </section>
  );
}

export default function Skill({ id }: { id: string }) {
  const session = useSession();
  const s = useLoad(() => getSkill(id), `skill:${id}:${session?.address ?? ""}`);
  const files = useLoad(() => getFiles(id), `files:${id}:${session?.address ?? ""}:${s.data?.owned ?? ""}`);
  const cfg = useConfig();
  const [open, setOpen] = useState<string | null>(null);
  const d = s.data;
  useEffect(() => { if (d) document.title = `${d.name} | Frog SI Market`; }, [d]);

  if (s.error || (!d && !s.loading)) return (
    <Shell active="skills"><div className="pad"><div className="empty"><p>{s.error ?? "Not found."}</p><A href="/skills" className="btn outline sm">All skills</A></div></div></Shell>
  );
  if (!d) return <Shell active="skills"><div className="pad"><div className="skel" style={{ height: 320, marginTop: 32 }} /></div></Shell>;

  const free = d.priceUsd === 0;
  const fileList = files.data?.files ?? [];
  const locked = !!files.data?.locked;
  const names = locked ? d.files : fileList.map((f) => f.path);
  const shown = fileList.find((f) => f.path === open);
  const c = d.checks;
  const touches = c.hosts.length + c.env.length + c.notes.length;

  return (
    <Shell active="skills">
      <div className="pad">
        <div className="crumbs"><A href="/skills">Skills</A><span>/</span><span>{d.name}</span></div>
        <div className="skill-head">
          <Tile d={d.icon} img={d.image} size={88} />
          <div className="skill-title">
            <h1>{d.name}</h1>
            <div className="skill-sub">
              <PublisherTag s={d} />
              {!d.publisher.firstParty && d.publisher.address ? <a className="mono" href={solscan("account", d.publisher.address, cfg?.cluster)} target="_blank" rel="noreferrer">{short(d.publisher.address)}</a> : null}
              <span className="muted">v{d.version}</span>
              {d.stars ? <span><Stars value={d.stars.mean} /> <span className="muted">{d.stars.count}</span></span> : null}
              <span className="muted">{fmt(d.installs)} installs</span>
            </div>
            <p className="skill-sum">{d.summary}</p>
          </div>
        </div>
        <div className="split">
          <div className="main stack-lg">
            {free && d.publisher.firstParty && d.tools.length && cfg ? <RunIt s={d} tools={cfg.tools} /> : null}
            <section className="panel" aria-label="SKILL.md">
              <div className="panel-head"><h2>SKILL.md</h2></div>
              <Markdown text={d.skillMd.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "")} />
            </section>
            <section className="panel" aria-label="Files">
              <div className="panel-head"><h2>Files</h2><span className="muted small">{names.length}</span></div>
              <ul className="files">
                {names.map((p) => {
                  const lockedFile = locked && p !== "SKILL.md";
                  return (
                    <li key={p}>
                      <button type="button" className="frow" disabled={lockedFile || p === "SKILL.md"} onClick={() => setOpen(open === p ? null : p)} aria-expanded={open === p}>
                        <Icon d={lockedFile ? I.lock : I.file} size={15} /><span className="mono">{p}</span>
                        {lockedFile ? <span className="small muted">Locked</span> : null}
                      </button>
                      {shown && shown.path === p ? <pre className="filebody"><code>{shown.content}</code></pre> : null}
                    </li>
                  );
                })}
              </ul>
            </section>
            <Reviews id={d.id} />
          </div>
          <aside className="side">
            <section className="panel" aria-label="Get it">
              <div className="price">{free ? "Free" : d.priceText}</div>
              {d.install ? <InstallBlock install={d.install} />
                : d.mine ? <p className="muted">You published this skill.</p>
                : <Buy s={d} onDone={() => files.reload()} />}
            </section>
            <section className="panel" aria-label="What it touches">
              <div className="panel-head"><h2>What it touches</h2></div>
              {touches === 0 ? <p className="muted none">Nothing outside its own files.</p> : (
                <dl className="touch">
                  {c.hosts.length ? <><dt>Hosts</dt><dd>{c.hosts.map((h) => <span key={h} className="mono chipx">{h}</span>)}</dd></> : null}
                  {c.env.length ? <><dt>Env</dt><dd>{c.env.map((h) => <span key={h} className="mono chipx">{h}</span>)}</dd></> : null}
                  {c.notes.length ? <><dt>Notes</dt><dd className="notes">{c.notes.map((h) => <span key={h}>{h}</span>)}</dd></> : null}
                </dl>
              )}
            </section>
            {d.tools.length ? (
              <section className="panel" aria-label="Data tools">
                <div className="panel-head"><h2>Data tools</h2></div>
                <div className="tl">{d.tools.map((t) => <span key={t} className="mono chipx">{t}</span>)}</div>
              </section>
            ) : null}
          </aside>
        </div>
      </div>
    </Shell>
  );
}
