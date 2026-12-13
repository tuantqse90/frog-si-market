import { useCallback, useEffect, useState, type ReactNode, type MouseEvent } from "react";
import { getConfig, getSession, logout, type Config, type Session, type SkillCard } from "./api";
import { discover, listWallets, onWallets, signIn, type Wallet } from "./wallet";

// ── tiny router: history API, links are real <a href> ──
export function navigate(to: string): void {
  if (to === location.pathname + location.search) return;
  history.pushState(null, "", to);
  window.dispatchEvent(new Event("frog:nav"));
  window.scrollTo(0, 0);
}
export function useLocation(): { path: string; query: URLSearchParams } {
  const read = () => ({ path: location.pathname.replace(/\/+$/, "") || "/", query: new URLSearchParams(location.search) });
  const [loc, setLoc] = useState(read);
  useEffect(() => {
    const on = () => setLoc(read());
    window.addEventListener("popstate", on);
    window.addEventListener("frog:nav", on);
    return () => { window.removeEventListener("popstate", on); window.removeEventListener("frog:nav", on); };
  }, []);
  return loc;
}
export function A({ href, children, className, ...rest }: { href: string; children: ReactNode; className?: string } & Record<string, unknown>) {
  const external = /^https?:/.test(href) || href.startsWith("mailto:");
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (external || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  };
  return <a href={href} className={className} onClick={onClick} {...(/^https?:/.test(href) ? { target: "_blank", rel: "noreferrer" } : {})} {...rest}>{children}</a>;
}

export function useSession(): Session | null {
  const [s, setS] = useState(getSession);
  useEffect(() => {
    const on = () => setS(getSession());
    window.addEventListener("frog:session", on);
    window.addEventListener("storage", on);
    return () => { window.removeEventListener("frog:session", on); window.removeEventListener("storage", on); };
  }, []);
  return s;
}

/** Load once per `key`; `reload` runs it again. */
export function useLoad<T>(fn: () => Promise<T>, key: string): { data: T | null; error: string | null; loading: boolean; reload: () => void } {
  const [state, set] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    set((s) => ({ ...s, loading: true, error: null }));
    fn().then((data) => { if (live) set({ data, error: null, loading: false }); })
      .catch((e) => { if (live) set({ data: null, error: String(e?.message ?? e), loading: false }); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, n]);
  return { ...state, reload: useCallback(() => setN((x) => x + 1), []) };
}

let cfgPromise: Promise<Config> | null = null;
export function useConfig(): Config | null {
  const [c, setC] = useState<Config | null>(null);
  useEffect(() => {
    cfgPromise ??= getConfig().catch((e) => { cfgPromise = null; throw e; });
    let live = true;
    cfgPromise.then((x) => { if (live) setC(x); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return c;
}

export const short = (a: string) => `${a.slice(0, 4)}...${a.slice(-4)}`;
export const fmt = (n: number) => n.toLocaleString("en-US");
export const solscan = (kind: "account" | "tx", id: string, cluster?: string) => `https://solscan.io/${kind}/${id}${cluster && cluster !== "mainnet-beta" ? `?cluster=${cluster}` : ""}`;

// ── brand ──
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden="true">
      <circle cx="38" cy="46" r="17" fill="#5BE37D" /><circle cx="90" cy="46" r="17" fill="#5BE37D" />
      <rect x="18" y="46" width="92" height="58" rx="29" fill="#5BE37D" />
      <circle cx="38" cy="46" r="6" fill="#0B0F0C" /><circle cx="90" cy="46" r="6" fill="#0B0F0C" />
    </svg>
  );
}
export const Word = () => <span className="word">Frog <b>SI</b> Market</span>;

export function Icon({ d, size = 18, sw = 1.8 }: { d: string; size?: number; sw?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
export const I = {
  check: "m5 12.5 4.2 4.2L19 7", cross: "M6 6l12 12M18 6 6 18", arrowR: "M5 12h14M13 6l6 6-6 6", arrowL: "M19 12H5M11 6l-6 6 6 6",
  search: "M11 17.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Z M16 16l4.5 4.5", lock: "M6.5 11h11v8.5h-11Z M8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  file: "M7 3.5h7l4 4v13H7Z M14 3.5v4h4",
};
/** The skill's icon: a stroked path on a dark tile. */
export function Tile({ d, size = 44, img }: { d: string; size?: number; img?: string | null }) {
  if (img) return <img className="tile pic" src={img} alt="" width={size} height={size} loading="lazy" style={{ width: size, height: size }} />;
  return <span className="tile" style={{ width: size, height: size }}><Icon d={d} size={Math.round(size / 2)} sw={1.8} /></span>;
}

export function Stars({ value }: { value: number }) {
  return <span className="stars" aria-label={`${value.toFixed(1)} out of 5`}>{"★★★★★".split("").map((_, i) => <span key={i} className={i < Math.round(value) ? "on" : ""}>★</span>)}</span>;
}

export const PublisherTag = ({ s }: { s: Pick<SkillCard, "publisher"> }) => <span className={`tag${s.publisher.firstParty ? " frog" : ""}`}>{s.publisher.firstParty ? "Frog" : "Community"}</span>;

export function SkillCardView({ s }: { s: SkillCard }) {
  return (
    <A href={`/s/${s.id}`} className="card">
      <span className="card-top">
        <Tile d={s.icon} img={s.image} size={56} />
        <span className="card-id"><span className="card-name">{s.name}</span><span className="card-slug">{s.id}</span></span>
      </span>
      <span className="card-desc">{s.summary}</span>
      <span className="card-foot">
        <PublisherTag s={s} />
        <span className="card-meta">
          {s.stars ? <span>{s.stars.mean.toFixed(1)} ★</span> : null}
          <span className={`pill${s.priceUsd === 0 ? " free" : ""}`}>{s.priceUsd === 0 ? "Free" : s.priceText}</span>
        </span>
      </span>
    </A>
  );
}

export function Copy({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="copy" onClick={() => { navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1400); }).catch(() => {}); }}>
      {done ? "Copied" : label}
    </button>
  );
}
export const Code = ({ text }: { text: string }) => <div className="code withcopy">{text}<Copy text={text} /></div>;

export function Btn({ busy, children, kind = "primary", sm, ...rest }: { busy?: boolean; children: ReactNode; kind?: string; sm?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`btn ${kind}${sm ? " sm" : ""}`} disabled={busy || rest.disabled} {...rest}>{busy ? <span className="spin" aria-hidden="true" /> : null}{children}</button>;
}
export const Err = ({ text }: { text: string | null }) => (text ? <div className="note err" role="alert">{text}</div> : null);

export const CoinGecko = ({ className = "cg" }: { className?: string }) => <a className={className} href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">Data provided by CoinGecko</a>;

// ── wallet picker: any page asks for a session with requestSignIn() ──
interface Ask { resolve: (s: Session) => void; reject: (e: Error) => void }
export function requestSignIn(): Promise<Session> {
  const have = getSession();
  if (have) return Promise.resolve(have);
  return new Promise((resolve, reject) => window.dispatchEvent(new CustomEvent<Ask>("frog:connect", { detail: { resolve, reject } })));
}

function useWallets(): Wallet[] {
  const [list, setList] = useState<Wallet[]>(listWallets);
  useEffect(() => { discover(); setList(listWallets()); return onWallets(() => setList(listWallets())); }, []);
  return list;
}

export function WalletModal() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const wallets = useWallets();
  useEffect(() => {
    const on = (e: Event) => { setErr(null); setAsk((e as CustomEvent<Ask>).detail); };
    window.addEventListener("frog:connect", on);
    return () => window.removeEventListener("frog:connect", on);
  }, []);
  const close = (e?: Error) => { ask?.reject(e ?? new Error("Sign-in cancelled.")); setAsk(null); setBusy(null); };
  const pick = async (w: Wallet) => {
    setBusy(w.name); setErr(null);
    try { const s = await signIn(w); ask?.resolve(s); setAsk(null); } catch (e) { setErr((e as Error).message); }
    setBusy(null);
  };
  if (!ask) return null;
  return (
    <div className="scrim" onClick={() => close()} role="dialog" aria-modal="true" aria-label="Connect a wallet">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h2>Connect a wallet</h2><button type="button" className="x" onClick={() => close()} aria-label="Close"><Icon d={I.cross} size={16} /></button></div>
        {wallets.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>No Solana wallet found. <a href="https://phantom.com" target="_blank" rel="noreferrer">Get Phantom</a></p>
        ) : (
          <div className="wlist">
            {wallets.map((w) => (
              <button key={w.name} type="button" className="wrow" disabled={!!busy} onClick={() => pick(w)}>
                {w.icon ? <img src={w.icon} alt="" width={28} height={28} /> : <span className="wblank" />}
                <span>{w.name}</span>{busy === w.name ? <span className="spin" aria-hidden="true" /> : null}
              </button>
            ))}
          </div>
        )}
        <Err text={err} />
      </div>
    </div>
  );
}

export function Header({ active }: { active: string }) {
  const s = useSession();
  const cfg = useConfig();
  const [busy, setBusy] = useState(false);
  const nav = (label: string, href: string, key: string) => <A href={href} aria-current={active === key ? "page" : undefined}>{label}</A>;
  const connect = async () => { setBusy(true); try { await requestSignIn(); } catch { /* closed */ } setBusy(false); };
  return (
    <header className="hdr">
      <div className="hdr-l">
        <A href="/" className="brand" aria-label="Frog SI Market home"><Mark /><Word /></A>
        <nav aria-label="Main" className="nav">{nav("Skills", "/skills", "skills")}{nav("Publish", "/publish", "publish")}{nav("Agents", "/agents", "agents")}</nav>
      </div>
      <div className="hdr-r">
        {cfg && cfg.cluster !== "mainnet-beta" ? <span className="tag net">{cfg.cluster}</span> : null}
        {s ? (
          <>
            <A href="/me" className="who" aria-current={active === "me" ? "page" : undefined}><span className="mono">{short(s.address)}</span></A>
            <button type="button" className="hlink" onClick={() => logout()}>Sign out</button>
          </>
        ) : <Btn sm busy={busy} onClick={connect}>Connect wallet</Btn>}
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <A href="/" className="brand"><Mark size={22} /><Word /></A>
      <nav aria-label="Footer"><A href="/skills">Skills</A><A href="/publish">Publish</A><A href="/agents">Agents</A><A href="/me">Account</A><a href="/credits.html">Photo credits</a></nav>
      <CoinGecko className="cg foot-cg" />
    </footer>
  );
}

export function Shell({ active, children }: { active: string; children: ReactNode }) {
  return (
    <>
      <Header active={active} />
      <div className="frame"><main>{children}</main><Footer /></div>
    </>
  );
}
