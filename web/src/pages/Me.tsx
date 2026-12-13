import { useState } from "react";
import { getMe, rotateKey, unlist } from "../api";
import { A, Btn, Copy, Err, Shell, requestSignIn, short, useConfig, useLoad, useSession } from "../ui";

function Key({ value, onRotate }: { value: string; onRotate: (k: string) => void }) {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const rotate = async () => {
    if (!confirm("Rotate the key? The old one stops working.")) return;
    setBusy(true); setErr(null);
    try { onRotate((await rotateKey()).apiKey); setShow(true); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="stack">
      <div className="keyrow"><code className="keyval">{show ? value : `${value.slice(0, 5)}${"•".repeat(24)}`}</code></div>
      <div className="row">
        <button type="button" className="copy solid" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
        <Copy text={value} />
        <Btn sm kind="outline" busy={busy} onClick={rotate}>Rotate</Btn>
      </div>
      <Err text={err} />
    </div>
  );
}

function SignedOut() {
  const [busy, setBusy] = useState(false);
  return (
    <div className="pad"><div className="empty tall">
      <h1>Account</h1>
      <Btn busy={busy} onClick={async () => { setBusy(true); try { await requestSignIn(); } catch { /* closed */ } setBusy(false); }}>Connect wallet</Btn>
    </div></div>
  );
}

function Account() {
  const session = useSession();
  const cfg = useConfig();
  const me = useLoad(getMe, `me:${session?.address}`);
  const [key, setKey] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const d = me.data;
  if (me.error) return <div className="pad"><div className="note err" style={{ marginTop: 32 }}>{me.error}</div></div>;
  if (!d) return <div className="pad"><div className="skel" style={{ height: 240, marginTop: 32 }} /></div>;
  const pct = Math.min(100, (d.callsToday / Math.max(1, d.freeCallsPerDay)) * 100);
  const cluster = cfg?.cluster;
  const off = async (id: string) => {
    if (!confirm(`Unlist ${id}?`)) return;
    setErr(null);
    try { await unlist(id); me.reload(); } catch (e) { setErr((e as Error).message); }
  };
  return (
    <div className="pad">
      <div className="page-head"><h1>Account</h1></div>
      <div className="stats">
        <div className="stat"><span className="lbl">Wallet</span><a className="mono" href={d.accountUrl} target="_blank" rel="noreferrer">{short(d.address)}</a></div>
        <div className="stat"><span className="lbl">USDC balance</span><b>{d.usdc === null ? "n/a" : d.usdc}</b></div>
        <div className="stat"><span className="lbl">Earned</span><b>{d.earned} USDC</b></div>
        <div className="stat"><span className="lbl">Calls today</span><b>{d.callsToday} <span className="muted">of {d.freeCallsPerDay}</span></b><span className="bar"><i style={{ width: `${pct}%` }} /></span></div>
      </div>
      <div className="split">
        <div className="main stack-lg">
          <section className="panel">
            <div className="panel-head"><h2>Your skills</h2><A href="/publish" className="btn outline sm">Publish</A></div>
            {d.published.length === 0 ? <p className="muted none">Nothing published.</p> : (
              <div className="scroll"><table className="grid2 wide">
                <thead><tr><th>Skill</th><th>Price</th><th>Sales</th><th>Earned</th><th /></tr></thead>
                <tbody>{d.published.map((s) => (
                  <tr key={s.id}>
                    <td><A href={`/s/${s.id}`}>{s.name}</A></td><td>{s.priceUsd === 0 ? "Free" : s.priceText}</td><td>{s.sales}</td><td>{s.earned} USDC</td>
                    <td className="act"><A href={`/publish?id=${s.id}`}>Edit</A><button type="button" className="linkbtn" onClick={() => off(s.id)}>Unlist</button></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
            <Err text={err} />
          </section>
          <section className="panel">
            <div className="panel-head"><h2>Purchases</h2></div>
            {d.purchases.length === 0 ? <p className="muted none">No purchases.</p> : (
              <div className="scroll"><table className="grid2 wide">
                <thead><tr><th>Skill</th><th>Paid</th><th>Date</th><th /></tr></thead>
                <tbody>{d.purchases.map((p) => (
                  <tr key={p.tx}><td><A href={`/s/${p.skill}`}>{p.name}</A></td><td>{p.price} USDC</td><td>{p.at.slice(0, 10)}</td><td className="act"><a href={p.txUrl} target="_blank" rel="noreferrer">Transaction</a></td></tr>
                ))}</tbody>
              </table></div>
            )}
          </section>
          <section className="panel">
            <div className="panel-head"><h2>Recent sales</h2></div>
            {d.sales.length === 0 ? <p className="muted none">No sales.</p> : (
              <div className="scroll"><table className="grid2 wide">
                <thead><tr><th>Skill</th><th>Buyer</th><th>You got</th><th>Date</th><th /></tr></thead>
                <tbody>{d.sales.map((p, i) => (
                  <tr key={i}><td><A href={`/s/${p.skill}`}>{p.skill}</A></td><td className="mono">{p.buyer}</td><td>{p.earned} USDC</td><td>{p.at.slice(0, 10)}</td><td className="act"><a href={p.txUrl} target="_blank" rel="noreferrer">Transaction</a></td></tr>
                ))}</tbody>
              </table></div>
            )}
          </section>
        </div>
        <aside className="side">
          <section className="panel">
            <div className="panel-head"><h2>API key</h2></div>
            <Key value={key ?? d.apiKey} onRotate={setKey} />
          </section>
          {cluster ? <span className="small muted">Solana {cluster}</span> : null}
        </aside>
      </div>
    </div>
  );
}

export default function Me() {
  const session = useSession();
  return <Shell active="me">{session ? <Account /> : <SignedOut />}</Shell>;
}
