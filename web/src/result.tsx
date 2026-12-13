// One renderer for every data tool: verdict, flags, a facts table where each value carries its source number,
// extra tables for lists the tool returns, then the numbered sources. Driven by the response shape, not by tool.
import { useId, type ReactNode } from "react";
import type { Fact, Source, ToolResult } from "./api";
import { CoinGecko } from "./ui";

const group = (n: number, max = 0) => n.toLocaleString("en-US", { maximumFractionDigits: max });
function digits(n: number): number { return n === 0 ? 2 : Math.min(12, Math.max(2, 3 - Math.floor(Math.log10(Math.abs(n))))); }

export function fmtValue(v: Fact["value"], unit?: string): string {
  if (v === null || v === undefined) return "n/a";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (typeof v === "string") return v;
  if (unit === "USD") {
    const a = Math.abs(v);
    return `$${a >= 1000 ? group(v) : a >= 1 ? group(v, 2) : v.toFixed(digits(v))}`;
  }
  if (unit === "%") return `${group(v, 2)}%`;
  if (unit === "x") return `${group(v, 1)}x`;
  if (unit) return `${group(v, 1)} ${unit}`;
  return Number.isInteger(v) ? group(v) : group(v, 2);
}

const verdictClass = (v: string) => (/^(pass|clean)$/.test(v) ? "ok" : /^(block|danger)$/.test(v) ? "bad" : "mid");

interface Col { key: string; label: string; unit?: string }
interface Spec { title: string; cols: Col[] }
const TABLES: Record<string, Spec> = {
  compare: { title: "Side by side", cols: [{ key: "symbol", label: "Token" }, { key: "priceUsd", label: "Price", unit: "USD" }, { key: "marketCapUsd", label: "Market cap", unit: "USD" }, { key: "liquidityUsd", label: "Liquidity", unit: "USD" }, { key: "volume24hUsd", label: "24h volume", unit: "USD" }, { key: "liquidityToFdvPct", label: "Liquidity to FDV", unit: "%" }, { key: "turnoverPct", label: "Turnover", unit: "%" }] },
  venues: { title: "Venues", cols: [{ key: "venue", label: "Venue" }, { key: "volume24hUsd", label: "24h volume", unit: "USD" }, { key: "volumeSharePct", label: "Share", unit: "%" }, { key: "liquidityUsd", label: "Liquidity", unit: "USD" }, { key: "liquiditySharePct", label: "Share", unit: "%" }, { key: "pools", label: "Pools" }] },
  busiest: { title: "Busiest", cols: [{ key: "name", label: "Pool" }, { key: "change24hPct", label: "24h", unit: "%" }, { key: "volume24hUsd", label: "24h volume", unit: "USD" }, { key: "liquidityUsd", label: "Liquidity", unit: "USD" }] },
  trending: { title: "Trending", cols: [{ key: "name", label: "Pool" }, { key: "change24hPct", label: "24h", unit: "%" }, { key: "volume24hUsd", label: "24h volume", unit: "USD" }, { key: "liquidityUsd", label: "Liquidity", unit: "USD" }] },
  kept: { title: "Kept", cols: [{ key: "name", label: "Pool" }, { key: "ageHours", label: "Age", unit: "h" }, { key: "liquidityUsd", label: "Liquidity", unit: "USD" }, { key: "volume24hUsd", label: "24h volume", unit: "USD" }, { key: "buyers24h", label: "Buyers" }, { key: "sellers24h", label: "Sellers" }, { key: "top10Pct", label: "Top 10", unit: "%" }] },
  dropped: { title: "Dropped", cols: [{ key: "name", label: "Pool" }, { key: "ageHours", label: "Age", unit: "h" }, { key: "liquidityUsd", label: "Liquidity", unit: "USD" }, { key: "top10Pct", label: "Top 10", unit: "%" }] },
  bigTrades: { title: "Largest trades", cols: [{ key: "kind", label: "Side" }, { key: "usd", label: "Size", unit: "USD" }, { key: "at", label: "Time" }, { key: "wallet", label: "Wallet" }] },
  pools: { title: "Pools", cols: [{ key: "name", label: "Pool" }, { key: "dex", label: "Venue" }, { key: "liquidityUsd", label: "Liquidity", unit: "USD" }, { key: "volume24hUsd", label: "24h volume", unit: "USD" }, { key: "ageHours", label: "Age", unit: "h" }] },
  topHolders: { title: "Top holders", cols: [{ key: "rank", label: "#" }, { key: "address", label: "Wallet" }, { key: "pct", label: "Share", unit: "%" }, { key: "valueUsd", label: "Value", unit: "USD" }] },
  holders: { title: "Top holders", cols: [{ key: "rank", label: "#" }, { key: "address", label: "Wallet" }, { key: "pct", label: "Share", unit: "%" }, { key: "valueUsd", label: "Value", unit: "USD" }] },
  rows: { title: "Board", cols: [{ key: "name", label: "Pool" }, { key: "priceUsd", label: "Price", unit: "USD" }, { key: "change1hPct", label: "1h", unit: "%" }, { key: "change24hPct", label: "24h", unit: "%" }, { key: "volume24hUsd", label: "24h volume", unit: "USD" }, { key: "liquidityUsd", label: "Liquidity", unit: "USD" }, { key: "buyers24h", label: "Buyers" }] },
  removed: { title: "Removed", cols: [{ key: "name", label: "Pool" }, { key: "volume24hUsd", label: "24h volume", unit: "USD" }, { key: "liquidityUsd", label: "Liquidity", unit: "USD" }, { key: "volumePerTraderUsd", label: "Per trader", unit: "USD" }] },
  windows: { title: "Windows", cols: [{ key: "window", label: "Window" }, { key: "changePct", label: "Price", unit: "%" }, { key: "volumeUsd", label: "Volume", unit: "USD" }, { key: "buys", label: "Buys" }, { key: "sells", label: "Sells" }, { key: "buyers", label: "Buyers" }, { key: "sellers", label: "Sellers" }] },
  trades: { title: "Trades", cols: [{ key: "at", label: "Time" }, { key: "kind", label: "Side" }, { key: "usd", label: "Size", unit: "USD" }, { key: "wallet", label: "Wallet" }] },
  netBuyers: { title: "Largest net buyers", cols: [{ key: "wallet", label: "Wallet" }, { key: "netUsd", label: "Net", unit: "USD" }, { key: "boughtUsd", label: "Bought", unit: "USD" }, { key: "soldUsd", label: "Sold", unit: "USD" }, { key: "trades", label: "Trades" }] },
  netSellers: { title: "Largest net sellers", cols: [{ key: "wallet", label: "Wallet" }, { key: "netUsd", label: "Net", unit: "USD" }, { key: "boughtUsd", label: "Bought", unit: "USD" }, { key: "soldUsd", label: "Sold", unit: "USD" }, { key: "trades", label: "Trades" }] },
  holdings: { title: "Holdings", cols: [{ key: "symbol", label: "Token" }, { key: "amount", label: "Amount" }, { key: "priceUsd", label: "Price", unit: "USD" }, { key: "valueUsd", label: "Value", unit: "USD" }, { key: "liquidityUsd", label: "Pool liquidity", unit: "USD" }] },
  candles: { title: "Candles", cols: [{ key: "t", label: "Time" }, { key: "o", label: "Open", unit: "USD" }, { key: "h", label: "High", unit: "USD" }, { key: "l", label: "Low", unit: "USD" }, { key: "c", label: "Close", unit: "USD" }, { key: "v", label: "Volume", unit: "USD" }] },
  series: { title: "Series", cols: [{ key: "at", label: "Date" }, { key: "holders", label: "Holders" }] },
  prices: { title: "Prices", cols: [{ key: "address", label: "Mint" }, { key: "priceUsd", label: "Price", unit: "USD" }, { key: "marketCapUsd", label: "Market cap", unit: "USD" }, { key: "volume24hUsd", label: "24h volume", unit: "USD" }, { key: "change24hPct", label: "24h", unit: "%" }] },
};
const ORDER = ["compare", "venues", "busiest", "trending", "rows", "removed", "kept", "dropped", "windows", "netBuyers", "netSellers", "trades", "bigTrades", "holdings", "pools", "topHolders", "holders", "prices", "candles", "series"];

function cell(col: Col, v: unknown): string {
  if (v === null || v === undefined) return "n/a";
  if (col.key === "address" || col.key === "wallet") { const s = String(v); return `${s.slice(0, 4)}...${s.slice(-4)}`; }
  if (col.key === "at" || col.key === "t") { const d = new Date(String(v)); return isNaN(+d) ? String(v) : d.toISOString().slice(5, 16).replace("T", " "); }
  if (col.unit === "h") return `${group(Number(v), 1)} h`;
  if (typeof v === "number") return fmtValue(v, col.unit);
  return String(v);
}

export function ToolResultView({ r }: { r: ToolResult }) {
  const id = useId().replace(/:/g, "");
  const sup = (n: number): ReactNode => <sup className="src"><a href={`#${id}-${n}`} aria-label={`Source ${n}`}>{n}</a></sup>;
  const token = r.token as { name?: string; symbol?: string; address?: string } | undefined;
  const flags = r.flags ?? [];
  const drivers = r.drivers ?? [];
  const guard = r.guard as { verdict?: string; reason?: string } | undefined;
  const verdict = r.verdict ?? guard?.verdict ?? null;
  const reason = r.reason ?? guard?.reason ?? null;
  const candleSrc = typeof r.candlesSrc === "number" ? r.candlesSrc : null;
  const tx = typeof r.transaction === "string" ? r.transaction : null;
  const lists = ORDER.filter((k) => Array.isArray(r[k]) && (r[k] as unknown[]).length);
  return (
    <div className="res">
      <div className="res-head">
        <span className="mono res-tool">{r.tool}</span>
        {token?.symbol ? <span className="res-tok">{token.name && token.name !== token.symbol ? `${token.name} ` : ""}<b>{token.symbol}</b></span> : null}
        {verdict ? <span className={`verdict ${verdictClass(verdict)}`}>{verdict}</span> : null}
      </div>
      {reason ? <p className="res-reason">{reason}</p> : null}
      {flags.length || drivers.length ? (
        <ul className="flags">
          {flags.map((f, i) => <li key={`f${i}`} className={f.level}><span className="lvl">{f.level}</span><span>{f.text}{sup(f.src)}</span></li>)}
          {drivers.map((f, i) => <li key={`d${i}`}><span className="lvl">driver</span><span>{f.text}{sup(f.src)}</span></li>)}
        </ul>
      ) : null}
      {r.facts?.length ? (
        <div className="scroll"><table className="facts"><tbody>
          {r.facts.map((f) => (
            <tr key={f.key}><th scope="row">{f.label}</th><td className={f.value === null ? "na" : ""}>{fmtValue(f.value, f.unit)}{sup(f.src)}</td></tr>
          ))}
        </tbody></table></div>
      ) : null}
      {lists.map((k) => {
        const spec = TABLES[k]!, rows = r[k] as Record<string, unknown>[];
        return (
          <div key={k} className="sub">
            <h4>{spec.title}<span className="muted"> {rows.length}</span></h4>
            <div className="scroll"><table className="grid2">
              <thead><tr>{spec.cols.map((c) => <th key={c.key}>{c.label}</th>)}<th /></tr></thead>
              <tbody>{rows.map((row, i) => {
                const reasons = (row.reasons as { text: string; src: number }[] | undefined) ?? [];
                const src = typeof row.src === "number" ? row.src : k === "candles" ? candleSrc : null;
                return [
                  <tr key={i}>
                    {spec.cols.map((c, j) => <td key={c.key}>{cell(c, row[c.key])}{j === 0 && src ? sup(src) : null}</td>)}
                    <td>{typeof row.url === "string" ? <a href={row.url} target="_blank" rel="noreferrer" aria-label="Open">Open</a> : null}</td>
                  </tr>,
                  ...(reasons.length ? [<tr key={`${i}r`} className="why"><td colSpan={spec.cols.length + 1}>{reasons.map((x, n) => <span key={n}>{x.text}{sup(x.src)} </span>)}</td></tr>] : []),
                ];
              })}</tbody>
            </table></div>
          </div>
        );
      })}
      {typeof r.note === "string" ? <p className="res-reason">{r.note}</p> : null}
      {tx ? <div className="sub"><h4>Unsigned transaction</h4><pre className="mono small" style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", maxHeight: 96, overflow: "auto", margin: 0 }}>{tx}</pre></div> : null}
      <Sources list={r.sources} id={id} />
      <CoinGecko className="cg under" />
    </div>
  );
}

function Sources({ list, id }: { list: Source[]; id: string }) {
  if (!list?.length) return null;
  return (
    <ol className="sources">
      {list.map((s) => (
        <li key={s.n} id={`${id}-${s.n}`} value={s.n}>
          <span className="sn">{s.n}</span>
          <span className="sb">
            <span className="mono ep">{s.provider} {s.endpoint}</span>
            <span className="meta"><a href={s.url} target="_blank" rel="noreferrer">Open request</a><span className="muted">{new Date(s.at).toISOString().replace("T", " ").slice(0, 19)} UTC</span></span>
          </span>
        </li>
      ))}
    </ol>
  );
}
