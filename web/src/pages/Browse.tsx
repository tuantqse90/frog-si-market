import { useEffect, useState, type FormEvent } from "react";
import { getSkills, type SkillCard } from "../api";
import { A, Icon, I, Shell, SkillCardView, navigate, useConfig, useLoad, useLocation } from "../ui";

/** /skills?c=&by= and /search?q=: one page, filters on the left. */
export default function Browse({ mode }: { mode: "browse" | "search" }) {
  const { query } = useLocation();
  const c = query.get("c");
  const by = query.get("by") === "frog" || query.get("by") === "community" ? query.get("by") : null;
  const q = mode === "search" ? (query.get("q") ?? "") : "";
  const cfg = useConfig();
  const res = useLoad(() => getSkills({ c, q: q || null, by }), `${mode}:${c}:${q}:${by}`);
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);
  const cats = cfg?.categories ?? [];
  const list: SkillCard[] | null = res.data?.skills ?? null;
  const base = mode === "search" ? "/search" : "/skills";
  const href = (next: { c?: string | null; by?: string | null }) => {
    const p = new URLSearchParams();
    const cc = "c" in next ? next.c : c, bb = "by" in next ? next.by : by;
    if (mode === "search" && q) p.set("q", q);
    if (cc) p.set("c", cc);
    if (bb) p.set("by", bb);
    const s = p.toString();
    return `${base}${s ? `?${s}` : ""}`;
  };
  const submit = (e: FormEvent) => { e.preventDefault(); navigate(`/search?q=${encodeURIComponent(text.trim())}${c ? `&c=${c}` : ""}${by ? `&by=${by}` : ""}`); };
  const title = mode === "search" ? (q ? `"${q}"` : "Search") : cats.find((x) => x.id === c)?.name ?? "Skills";

  return (
    <Shell active="skills">
      <div className="pad">
        <div className="page-head">
          <h1>{title}</h1>
          <form className="search" onSubmit={submit} role="search">
            <label htmlFor="b-q" className="sr">Search skills</label>
            <span className="search-box"><Icon d={I.search} size={16} /><input id="b-q" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search skills" /></span>
            <button type="submit" className="btn primary">Search</button>
          </form>
        </div>
        <div className="split">
          <aside className="side" aria-label="Filters">
            <div className="fgroup">
              <b>Category</b>
              <A href={href({ c: null })} className="hlink" aria-current={!c ? "page" : undefined}>All</A>
              {cats.map((x) => <A key={x.id} href={href({ c: x.id })} className="hlink" aria-current={c === x.id ? "page" : undefined}>{x.name}</A>)}
            </div>
            <div className="fgroup">
              <b>Publisher</b>
              <div className="seg" role="group" aria-label="Publisher">
                {([[null, "All"], ["frog", "Frog"], ["community", "Community"]] as const).map(([v, l]) => <A key={l} href={href({ by: v })} aria-pressed={by === v}>{l}</A>)}
              </div>
            </div>
          </aside>
          <div className="main">
            <span className="muted count">{list ? `${list.length} skill${list.length === 1 ? "" : "s"}` : "Loading"}</span>
            {res.error ? <div className="note err">{res.error}</div> : null}
            {list && list.length === 0 ? (
              <div className="empty"><p>No skills here.</p><A href="/publish" className="btn outline sm">Publish a skill</A></div>
            ) : (
              <div className="grid">{list ? list.map((s) => <SkillCardView key={s.id} s={s} />) : Array.from({ length: 6 }, (_, i) => <div key={i} className="skel" style={{ height: 190 }} />)}</div>
            )}
          </div>
        </div>
      </div>
    </Shell>
  );
}
