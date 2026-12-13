// Publish: the form on the left, the listing it produces on the right, updated on every keystroke.
// A skill folder can be dropped anywhere on the page; SKILL.md frontmatter fills the form.
import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { getFiles, getSkill, publishSkill, ApiError } from "../api";
import { Markdown } from "../md";
import { Btn, Err, Icon, I, Shell, navigate, requestSignIn, short, useConfig, useLocation, useSession } from "../ui";
import "./publish.css";

// The rules the server applies (server/src/catalog.ts), so a mistake shows before anything is sent.
const ID_RE = /^[a-z][a-z0-9-]{2,39}$/;
const PATH_RE = /^(SKILL\.md|scripts\/[A-Za-z0-9_.-]{1,60}\.(py|sh|mjs|js|ts)|references\/[A-Za-z0-9_.-]{1,60}\.(md|json|txt))$/;
const MAX_FILE = 64_000, MAX_ALL = 200_000, MAX_FILES = 12, MAX_TAGS = 12;
// The mark the market gives each category.
const ICONS: Record<string, string> = {
  research: "M6 3.5h8l4 4V20.5H6Z M14 3.5v4h4 M9 12h6 M9 16h6",
  safety: "M12 3.5 19 6v5.5c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V6Z M9 12l2.2 2.2L15.5 10",
  monitoring: "M3.5 12h4l2.5-6 4 12 2.5-6h4",
  trading: "M4 17l5-5 3.5 3.5L20 8 M15 8h5v5",
};
const PRICES = [0, 1, 3, 5, 10, 25];
const DRAFT = "frog:draft";

// ── SKILL.md frontmatter, read the way the server reads it ──
const FM = /^---\n([\s\S]*?)\n---[ \t]*(\n|$)/;
function fmRead(md: string): Record<string, string> {
  const m = FM.exec(md.replace(/\r\n/g, "\n"));
  const out: Record<string, string> = {};
  if (!m) return out;
  const lines = m[1]!.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const kv = /^\s*([a-zA-Z_]+):\s*(.*)$/.exec(lines[i]!);
    if (!kv) continue;
    let v = kv[2]!.trim();
    if (/^[>|][-+]?$/.test(v)) {
      const parts: string[] = [];
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1]!) && !/^\s{0,1}[a-zA-Z_]+:\s/.test(lines[i + 1]!)) parts.push(lines[++i]!.trim());
      v = parts.join(" ");
    }
    out[kv[1]!] = v.replace(/^["']|["']$/g, "");
  }
  return out;
}
/** A value YAML reads back as the same string: quoted only when it has to be. */
const scalar = (v: string) => {
  const s = v.replace(/\s+/g, " ").trim();
  if (s === "" || (!/: |:$| #|^[\s\-?:,\[\]{}#&*!|>'"%@`]/.test(s))) return s;
  return s.includes('"') && !s.includes("'") ? `'${s}'` : `"${s.replace(/"/g, "'")}"`;
};
function fmWrite(md: string, key: string, value: string): string {
  const text = md.replace(/\r\n/g, "\n"), line = `${key}: ${scalar(value)}`;
  const m = FM.exec(text);
  if (!m) return `---\n${line}\n---\n\n${text.replace(/^\s+/, "")}`;
  const lines = m[1]!.split("\n");
  const at = lines.findIndex((l) => new RegExp(`^\\s*${key}:`).test(l));
  if (at < 0) key === "name" ? lines.unshift(line) : lines.push(line);
  else {
    let end = at + 1;
    while (end < lines.length && /^\s+\S/.test(lines[end]!) && !/^\s{0,1}[a-zA-Z_]+:\s/.test(lines[end]!)) end++;
    lines.splice(at, end - at, line);
  }
  return `---\n${lines.join("\n")}\n---\n${text.slice(m[0].length)}`;
}
const body = (md: string) => md.replace(/\r\n/g, "\n").replace(FM, "").replace(/^\n+/, "");

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^[^a-z]+/, "").slice(0, 40).replace(/-+$/, "");
const title = (id: string) => id.split("-").filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
const cut = (s: string, n: number) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n) > 20 ? s.lastIndexOf(" ", n) : n).replace(/[\s,;:]+$/, ""));
const kb = (n: number) => (n < 1000 ? `${n} B` : `${(n / 1000).toFixed(1)} KB`);
const money = (n: number) => n.toFixed(2);

const blankMd = `---
name: your-skill
description:
---

# Your skill

## When to use

Use this when the user asks for ...

## How

1. Run \`scripts/run.py\` with the input.
2. Report the result and say where each number came from.

## Rules

Never ask for a private key or seed phrase. Never sign or send a transaction without the user's yes.
`;

interface FileRow { k: string; path: string; content: string }
interface Draft {
  name: string; id: string; idTouched: boolean; category: string; summary: string; trigTouched: boolean;
  price: string; keywords: string[]; ask: string; run: string; files: FileRow[];
}
const blank = (): Draft => ({ name: "", id: "", idTouched: false, category: "", summary: "", trigTouched: false, price: "", keywords: [], ask: "", run: "", files: [{ k: "md", path: "SKILL.md", content: blankMd }] });
const setMd = (d: Draft, content: string): Draft => ({ ...d, files: d.files.map((f, i) => (i === 0 ? { ...f, content } : f)) });
const withId = (d: Draft, id: string): Draft => setMd({ ...d, id }, fmWrite(d.files[0]!.content, "name", id || "your-skill"));
const withSummary = (d: Draft, summary: string): Draft => (d.trigTouched ? { ...d, summary } : setMd({ ...d, summary }, fmWrite(d.files[0]!.content, "description", summary)));

function loadDraft(): Draft | null {
  try {
    const j = JSON.parse(localStorage.getItem(DRAFT) || "null");
    return j && Array.isArray(j.files) && j.files[0]?.path === "SKILL.md" && Array.isArray(j.keywords) ? { ...blank(), ...j } : null;
  } catch { return null; }
}

/** A working skill to start from: it calls the market's own trades tool. */
function example(origin: string, category: string): Draft {
  const md = `---
name: whale-watch
description: Use when the user asks who is buying or selling a Solana token in size, or wants the largest recent trades of a mint.
---

# Whale Watch

## When to use

Use this when the user asks who is trading a Solana token in size, or wants its largest trades of the last hours.

## How

1. Run \`python3 scripts/whale_watch.py <mint> [min_usd]\`. The floor is 10000 USD unless one is given.
2. Report each trade with its side, size and wallet, and keep the source lines the script prints.

## Rules

Never ask for a private key or seed phrase. Never sign or send a transaction without the user's yes.
`;
  const py = `#!/usr/bin/env python3
"""The largest recent trades of a Solana token. Python 3 standard library only."""
import json
import os
import sys
import urllib.parse
import urllib.request

API = os.environ.get("FROG_API_URL", "${origin}").rstrip("/")


def main():
    if len(sys.argv) < 2:
        sys.exit("usage: whale_watch.py <mint> [min_usd]")
    floor = sys.argv[2] if len(sys.argv) > 2 else "10000"
    query = urllib.parse.urlencode({"address": sys.argv[1], "minUsd": floor, "limit": "20"})
    req = urllib.request.Request(f"{API}/v1/tools/trades?{query}", headers={"Accept": "application/json", "X-Frog-Skill": "whale-watch"})
    key = os.environ.get("FROG_API_KEY")
    if key:
        req.add_header("X-API-Key", key)
    with urllib.request.urlopen(req, timeout=60) as res:
        data = json.load(res)
    trades = data.get("trades", [])
    if not trades:
        print(f"No trade of {floor} USD or more in the trades read.")
    for t in trades:
        print(f"{t['at']}  {t['kind']:<4}  {t['usd']:>12,.0f} USD  {t['wallet']}  [{t.get('src', 2)}]")
    for s in data.get("sources", []):
        print(f"[{s['n']}] {s['provider']} {s['endpoint']} at {s['at']}")


if __name__ == "__main__":
    main()
`;
  return {
    name: "Whale Watch", id: "whale-watch", idTouched: true, category, trigTouched: true, price: "3",
    summary: "The largest recent trades of a Solana token, with side, size and wallet.",
    keywords: ["whales", "trades", "flow"], ask: "Who is selling BONK in size today?",
    run: "python3 scripts/whale_watch.py DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 10000",
    files: [{ k: "md", path: "SKILL.md", content: md }, { k: "ex1", path: "scripts/whale_watch.py", content: py }],
  };
}

// ── reading what was dropped ──
interface Loose { path: string; file: File }
type Entry = { isFile: boolean; isDirectory: boolean; name: string; file: (ok: (f: File) => void, no: (e: unknown) => void) => void; createReader: () => { readEntries: (ok: (e: Entry[]) => void, no: (e: unknown) => void) => void } };
const SKIP = /(^|\/)(\.[^/]*|__pycache__|node_modules)(\/|$)/;
async function walk(e: Entry, prefix: string, out: Loose[]): Promise<void> {
  const path = prefix + e.name;
  if (SKIP.test(path) || out.length > 400) return;
  if (e.isFile) out.push({ path, file: await new Promise<File>((ok, no) => e.file(ok, no)) });
  else if (e.isDirectory) {
    const reader = e.createReader();
    for (;;) {
      const batch = await new Promise<Entry[]>((ok, no) => reader.readEntries(ok, no));
      if (!batch.length) break;
      for (const c of batch) await walk(c, `${path}/`, out);
    }
  }
}

export default function Publish() {
  const cfg = useConfig();
  const session = useSession();
  const { query } = useLocation();
  const editId = query.get("id");
  const [d, setD] = useState<Draft>(() => (editId ? null : loadDraft()) ?? blank());
  const [active, setActive] = useState("md");
  const [view, setView] = useState<"write" | "preview">("write");
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [top, setTop] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [over, setOver] = useState(false);
  const [note, setNote] = useState<{ files: number; left: string[] } | null>(null);
  const [tag, setTag] = useState("");
  const n = useRef(0);
  const pickFolder = useRef<HTMLInputElement>(null);
  const pickFiles = useRef<HTMLInputElement>(null);
  const key = () => `f${Date.now().toString(36)}${n.current++}`;

  const cats = cfg?.categories ?? [];
  const fee = cfg ? cfg.feeBps / 100 : 10;
  const origin = cfg ? new URL(cfg.mcp.url).origin : location.origin;
  const md = d.files[0]!.content;
  const fm = useMemo(() => fmRead(md), [md]);
  const trigger = fm.description ?? "";
  const file = d.files.find((f) => f.k === active) ?? d.files[0]!;

  useEffect(() => { if (cats.length && !cats.some((c) => c.id === d.category)) setD((x) => ({ ...x, category: cats[0]!.id })); }, [cats.length, d.category]); // eslint-disable-line react-hooks/exhaustive-deps

  // Editing: load what is stored.
  useEffect(() => {
    if (!editId) return;
    (async () => {
      try {
        await requestSignIn();
        const [s, f] = await Promise.all([getSkill(editId), getFiles(editId)]);
        const text = f.files.find((x) => x.path === "SKILL.md")?.content ?? s.skillMd;
        setD({
          name: s.name, id: s.id, idTouched: true, category: s.category, summary: s.summary, trigTouched: true, price: s.priceUsd ? String(s.priceUsd) : "",
          keywords: s.keywords, ask: s.example.ask, run: s.example.run,
          files: [{ k: "md", path: "SKILL.md", content: text }, ...f.files.filter((x) => x.path !== "SKILL.md").map((x, i) => ({ ...x, k: `e${i}` }))],
        });
      } catch (e) { setTop((e as Error).message); }
    })();
  }, [editId]);

  // The draft survives a reload.
  const dirty = !!(d.name || d.summary || d.keywords.length || d.price || d.ask || d.run || d.files.length > 1 || md !== blankMd);
  useEffect(() => {
    if (editId) return;
    const t = setTimeout(() => { try { if (dirty) localStorage.setItem(DRAFT, JSON.stringify(d)); else localStorage.removeItem(DRAFT); } catch { /* storage full or off */ } }, 400);
    return () => clearTimeout(t);
  }, [d, dirty, editId]);

  // ── what is still wrong ──
  const price = Number(d.price.trim() === "" ? 0 : d.price);
  const priceOk = Number.isFinite(price) && price >= 0 && price <= 500 && (price === 0 || price >= 0.1);
  const free = !priceOk || price === 0;
  const earn = free ? 0 : price * (1 - fee / 100);
  const nameLen = d.name.trim().length, sumLen = d.summary.trim().length;
  const fileIssue = useMemo(() => {
    if (d.files.length > MAX_FILES) return `A skill is at most ${MAX_FILES} files.`;
    let total = 0;
    const seen = new Set<string>();
    for (const f of d.files) {
      const p = f.path.trim();
      if (!PATH_RE.test(p)) return `${p || "A file"} is not allowed. Use scripts/name.py or references/name.md.`;
      if (seen.has(p)) return `${p} is listed twice.`;
      seen.add(p);
      total += f.content.length;
      if (f.content.length > MAX_FILE) return `${p} is over 64 KB.`;
    }
    return total > MAX_ALL ? "The skill is over 200 KB." : null;
  }, [d.files]);
  const local: Record<string, string | null> = {
    name: nameLen >= 3 && nameLen <= 40 ? null : "3 to 40 characters",
    id: ID_RE.test(d.id) ? null : "3 to 40 characters: lowercase letters, digits and dashes, starting with a letter",
    summary: sumLen >= 20 && sumLen <= 140 ? null : "20 to 140 characters",
    description: trigger.length >= 40 ? null : "At least 40 characters",
    priceUsd: priceOk ? null : "Free, or 0.10 to 500",
    files: fileIssue,
  };
  const LABELS: Record<string, string> = { name: "Name", id: "Link", summary: "Summary", description: "When to use", priceUsd: "Price", files: "Files" };
  const todo = Object.keys(LABELS).filter((k) => local[k]);
  const errOf = (k: string) => errs[k] ?? (tried ? local[k] : null) ?? null;
  const focus = (k: string) => {
    const el = document.getElementById(`pf-${k}`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    (el as HTMLElement | null)?.focus({ preventScroll: true });
  };

  // ── files in ──
  const ingest = async (list: Loose[]) => {
    const all = list.filter((x) => !SKIP.test(x.path));
    const hit = all.filter((x) => /(^|\/)skill\.md$/i.test(x.path)).sort((a, b) => a.path.split("/").length - b.path.split("/").length)[0];
    const left: string[] = [];
    if (hit) {
      const root = hit.path.slice(0, hit.path.lastIndexOf("/") + 1);
      const rows: FileRow[] = [];
      for (const x of all) {
        if (x === hit) continue;
        const rel = x.path.startsWith(root) ? x.path.slice(root.length) : "";
        if (!rel || !PATH_RE.test(rel) || x.file.size > MAX_FILE || rows.length >= MAX_FILES - 1) { left.push(rel || x.path); continue; }
        rows.push({ k: key(), path: rel, content: await x.file.text() });
      }
      rows.sort((a, b) => a.path.localeCompare(b.path));
      const text = (await hit.file.text()).replace(/\r\n/g, "\n"), f = fmRead(text);
      const id = ID_RE.test(f.name ?? "") ? f.name! : slug(f.name ?? "");
      const h1 = /^#\s+(.+)$/m.exec(body(text))?.[1]?.trim();
      const desc = f.description ?? "", first = cut(desc.split(/(?<=\.)\s/)[0] ?? "", 140);
      const summary = first.length >= 20 ? first : cut(desc, 140).length >= 20 ? cut(desc, 140) : "";
      setD((x) => ({ ...x, name: (h1 || title(id)).slice(0, 40), id, idTouched: true, trigTouched: true, summary, files: [{ k: "md", path: "SKILL.md", content: id ? fmWrite(text, "name", id) : text }, ...rows] }));
      setActive("md");
      setNote({ files: rows.length + 1, left });
    } else {
      const rows: FileRow[] = [];
      for (const x of all) {
        const name = x.path.split("/").pop()!, rel = `${/\.(md|json|txt)$/i.test(name) ? "references" : "scripts"}/${name}`;
        if (!PATH_RE.test(rel) || x.file.size > MAX_FILE) { left.push(name); continue; }
        rows.push({ k: key(), path: rel, content: await x.file.text() });
      }
      if (rows.length) {
        setD((x) => ({ ...x, files: [...x.files.filter((f) => !rows.some((r) => r.path === f.path)), ...rows].slice(0, MAX_FILES) }));
        setActive(rows[0]!.k);
      }
      setNote({ files: rows.length, left });
    }
    setErrs({});
  };
  const onDrop = async (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    // Entries have to be taken before the first await: the list is emptied once the handler yields.
    const entries = Array.from(e.dataTransfer.items).map((i) => (i as unknown as { webkitGetAsEntry?: () => Entry | null }).webkitGetAsEntry?.() ?? null).filter((x): x is Entry => !!x);
    const loose = Array.from(e.dataTransfer.files).map((f) => ({ path: f.name, file: f }));
    const out: Loose[] = [];
    try { for (const en of entries) await walk(en, "", out); } catch { /* fall back to the flat list */ }
    await ingest(out.length ? out : loose);
  };
  const onPicked = async (list: FileList | null, input: HTMLInputElement | null) => {
    if (list?.length) await ingest(Array.from(list).map((f) => ({ path: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name, file: f })));
    if (input) input.value = "";
  };
  const addFile = () => {
    let path = "scripts/run.py";
    for (let i = 2; d.files.some((f) => f.path === path); i++) path = `scripts/run-${i}.py`;
    const k = key();
    setD((x) => ({ ...x, files: [...x.files, { k, path, content: "" }] }));
    setActive(k);
  };
  const editFile = (patch: Partial<FileRow>) => setD((x) => {
    const files = x.files.map((f) => (f.k === file.k ? { ...f, ...patch } : f));
    // Writing the description by hand in SKILL.md takes it over from the summary.
    return file.k === "md" && patch.content !== undefined ? { ...x, files, trigTouched: x.trigTouched || (fmRead(patch.content).description ?? "") !== x.summary } : { ...x, files };
  });
  const addTag = (raw: string) => {
    const parts = raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
    if (parts.length) setD((x) => ({ ...x, keywords: [...new Set([...x.keywords, ...parts])].slice(0, MAX_TAGS) }));
    setTag("");
  };
  const onTagKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(tag); }
    else if (e.key === "Backspace" && !tag && d.keywords.length) setD((x) => ({ ...x, keywords: x.keywords.slice(0, -1) }));
  };
  const reset = () => { setD({ ...blank(), category: cats[0]?.id ?? "" }); setActive("md"); setView("write"); setErrs({}); setTop(null); setTried(false); setNote(null); };

  const submit = async () => {
    setTried(true); setErrs({}); setTop(null);
    if (todo.length) { focus(todo[0]!); return; }
    setBusy(true);
    try {
      await requestSignIn();
      const files = d.files.map(({ path, content }, i) => ({ path: path.trim(), content: i === 0 ? fmWrite(content, "name", d.id) : content }));
      const r = await publishSkill({ id: d.id, name: d.name.trim(), category: d.category, summary: d.summary.trim(), priceUsd: price, keywords: d.keywords.join(", "), exampleAsk: d.ask.trim(), exampleRun: d.run.trim(), files });
      if (!editId) try { localStorage.removeItem(DRAFT); } catch { /* nothing to clear */ }
      navigate(`/s/${r.skill.id}`);
    } catch (e) {
      const field = e instanceof ApiError && e.status === 400 && typeof e.body.field === "string" ? e.body.field : null;
      if (field) { setErrs({ [field]: (e as Error).message }); focus(field); }
      else if ((e as Error).message !== "Sign-in cancelled.") setTop((e as Error).message);
    }
    setBusy(false);
  };

  const fieldErr = (k: string) => (errOf(k) ? <span className="pf-err" role="alert">{errOf(k)}</span> : null);
  const count = (len: number, lo: number, hi?: number) => <span className={`n${len >= lo && (!hi || len <= hi) ? " ok" : ""}`}>{hi ? `${len} of ${hi}` : len < lo ? `${len} of ${lo}` : len}</span>;
  const cta = editId ? "Save changes" : "Publish";

  return (
    <Shell active="publish">
      <div className="pad" onDragOver={(e) => { if (Array.from(e.dataTransfer.types).includes("Files")) { e.preventDefault(); setOver(true); } }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }} onDrop={onDrop}>
        <div className="pub-head">
          <h1>{editId ? "Edit skill" : "Publish a skill"}</h1>
          {!editId && dirty ? <Btn sm kind="outline" onClick={reset}>Start over</Btn> : null}
        </div>

        <div className="pub">
          <form id="pub-form" className="pub-form" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
            {!editId ? (
              <>
                <div className={`pub-drop${over ? " over" : ""}`}>
                  <h2>Drop a skill folder</h2>
                  <span className="row">
                    <Btn kind="outline" onClick={() => pickFolder.current?.click()}>Choose folder</Btn>
                    <Btn kind="outline" onClick={() => { setD(example(origin, cats.some((c) => c.id === "research") ? "research" : cats[0]?.id ?? "")); setActive("md"); setErrs({}); setTried(false); setNote(null); }}>Try an example</Btn>
                  </span>
                  <input ref={pickFolder} type="file" multiple hidden {...({ webkitdirectory: "" } as Record<string, string>)} onChange={(e) => onPicked(e.target.files, pickFolder.current)} />
                </div>
                {note ? (
                  <p className="pub-note" role="status">
                    <b>{note.files} {note.files === 1 ? "file" : "files"} read</b>
                    {note.left.length ? `, left out: ${note.left.slice(0, 4).join(", ")}${note.left.length > 4 ? ` and ${note.left.length - 4} more` : ""}` : ""}
                  </p>
                ) : null}
              </>
            ) : null}

            <section className="pub-sec">
              <div className={`pf${errOf("name") || errOf("id") ? " bad" : ""}`}>
                <input id="pf-name" className="pub-name" value={d.name} maxLength={40} placeholder="Name your skill" aria-label="Name" autoComplete="off"
                  onChange={(e) => setD((x) => (x.idTouched || editId ? { ...x, name: e.target.value } : withId({ ...x, name: e.target.value }, slug(e.target.value))))} />
                <label className="pub-slug">
                  <span>{origin.replace(/^https?:\/\//, "")}/s/</span>
                  <input id="pf-id" value={d.id} readOnly={!!editId} placeholder="your-skill" spellCheck={false} aria-label="Link" autoComplete="off"
                    onChange={(e) => setD((x) => withId({ ...x, idTouched: true }, e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40)))} />
                </label>
                {fieldErr("name") ?? fieldErr("id")}
              </div>

              <label className={`pf${errOf("summary") ? " bad" : ""}`}>
                <span className="pf-top"><span>Summary</span>{count(sumLen, 20, 140)}</span>
                <textarea id="pf-summary" className="pf-in" rows={2} maxLength={140} value={d.summary} placeholder="What it does, in one line" onChange={(e) => setD((x) => withSummary(x, e.target.value.replace(/\n/g, " ")))} />
                {fieldErr("summary")}
              </label>

              <label className={`pf${errOf("description") ? " bad" : ""}`}>
                <span className="pf-top"><span>When an agent should use it</span>{count(trigger.length, 40)}</span>
                <textarea id="pf-description" className="pf-in" rows={2} value={trigger} placeholder="Use when the user asks for ..." onChange={(e) => setD((x) => setMd({ ...x, trigTouched: true }, fmWrite(x.files[0]!.content, "description", e.target.value.replace(/\n/g, " "))))} />
                {fieldErr("description")}
              </label>

              <div className={`pf${errOf("category") ? " bad" : ""}`}>
                <span className="pf-top"><span id="pf-cat-l">Category</span></span>
                <div className="pub-seg" role="radiogroup" aria-labelledby="pf-cat-l">
                  {cats.map((c) => <button key={c.id} type="button" role="radio" aria-checked={d.category === c.id} onClick={() => setD((x) => ({ ...x, category: c.id }))}>{c.name}</button>)}
                </div>
                {fieldErr("category")}
              </div>

              <div className="pf">
                <span className="pf-top"><label htmlFor="pf-keywords">Keywords</label><span className="n">{d.keywords.length} of {MAX_TAGS}</span></span>
                <div className="pub-tags" onClick={() => document.getElementById("pf-keywords")?.focus()}>
                  {d.keywords.map((k) => (
                    <span key={k} className="pub-tag">{k}<button type="button" aria-label={`Remove ${k}`} onClick={() => setD((x) => ({ ...x, keywords: x.keywords.filter((t) => t !== k) }))}><Icon d={I.cross} size={13} /></button></span>
                  ))}
                  <input id="pf-keywords" value={tag} onChange={(e) => (e.target.value.includes(",") ? addTag(e.target.value) : setTag(e.target.value))} onKeyDown={onTagKey} onBlur={() => addTag(tag)} placeholder={d.keywords.length ? "" : "swap, price, jupiter"} autoComplete="off" />
                </div>
              </div>
            </section>

            <section className="pub-sec">
              <h2>Price</h2>
              <div className={`pf${errOf("priceUsd") ? " bad" : ""}`}>
                <label className="pub-price">
                  <input id="pf-priceUsd" className="pub-amount" type="text" inputMode="decimal" value={d.price} placeholder="0" aria-label="Price in USDC" autoComplete="off"
                    onChange={(e) => setD((x) => ({ ...x, price: e.target.value.replace(",", ".").replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 7) }))} />
                  <span>USDC</span>
                </label>
                {fieldErr("priceUsd")}
              </div>
              <div className="pub-chips">
                {PRICES.map((p) => <button key={p} type="button" aria-pressed={priceOk && price === p} onClick={() => setD((x) => ({ ...x, price: p ? String(p) : "" }))}>{p ? p : "Free"}</button>)}
              </div>
              {!free ? (
                <>
                  <div className="pub-split" role="img" aria-label={`You get ${100 - fee} percent, the market ${fee} percent`}><i style={{ flex: 100 - fee }} /><i style={{ flex: fee }} /></div>
                  <div className="pub-legend"><span>You <b>{money(earn)}</b></span><span>Market <b>{money(price - earn)}</b></span></div>
                </>
              ) : null}
            </section>

            <section id="pf-files" tabIndex={-1} className={`pub-sec${errOf("files") ? " bad" : ""}`}>
              <div className="pub-files-head">
                <h2>Files</h2>
                <span className="row">
                  <Btn sm kind="outline" onClick={addFile} disabled={d.files.length >= MAX_FILES}>New file</Btn>
                  <Btn sm kind="outline" onClick={() => pickFiles.current?.click()}>From disk</Btn>
                  <input ref={pickFiles} type="file" multiple hidden accept=".py,.sh,.mjs,.js,.ts,.md,.json,.txt" onChange={(e) => onPicked(e.target.files, pickFiles.current)} />
                </span>
              </div>
              <div className="pub-ed">
                <div className="pub-tabs" role="tablist" aria-label="Files">
                  {d.files.map((f, i) => (
                    <span key={f.k} className={`pub-tab${f.k === file.k ? " on" : ""}${PATH_RE.test(f.path.trim()) ? "" : " bad"}`}>
                      <button type="button" role="tab" aria-selected={f.k === file.k} onClick={() => setActive(f.k)}>{f.path || "untitled"}</button>
                      {i > 0 ? <button type="button" className="rm" aria-label={`Remove ${f.path}`} onClick={() => { setD((x) => ({ ...x, files: x.files.filter((y) => y.k !== f.k) })); if (active === f.k) setActive("md"); }}><Icon d={I.cross} size={13} /></button> : null}
                    </span>
                  ))}
                </div>
                <div className="pub-bar2">
                  {file.k === "md" ? (
                    <span className="pub-view">
                      <button type="button" aria-pressed={view === "write"} onClick={() => setView("write")}>Write</button>
                      <button type="button" aria-pressed={view === "preview"} onClick={() => setView("preview")}>Preview</button>
                    </span>
                  ) : <input className="pub-path" value={file.path} onChange={(e) => editFile({ path: e.target.value })} spellCheck={false} aria-label="Path" autoComplete="off" />}
                  <span className="pub-size">{kb(file.content.length)}</span>
                </div>
                {file.k === "md" && view === "preview"
                  ? <div className="pub-prev"><Markdown text={body(md)} /></div>
                  : <textarea key={file.k} className="pub-code" value={file.content} onChange={(e) => editFile({ content: e.target.value })} spellCheck={false} aria-label={`${file.path} content`} />}
              </div>
              {fieldErr("files")}
            </section>

            <section className="pub-sec">
              <h2>Example</h2>
              <div className="pub-two">
                <label className="pf"><span className="pf-top"><span>Ask</span></span><input className="pf-in" value={d.ask} maxLength={160} placeholder="Is this token safe?" onChange={(e) => setD((x) => ({ ...x, ask: e.target.value }))} /></label>
                <label className="pf"><span className="pf-top"><span>Run</span></span><input className="pf-in mono" value={d.run} maxLength={200} placeholder="python3 scripts/run.py <mint>" spellCheck={false} onChange={(e) => setD((x) => ({ ...x, run: e.target.value }))} /></label>
              </div>
            </section>
            <Err text={top} />
          </form>

          <aside className="pub-side" aria-label="Your listing">
            <div className="card">
              <span className="card-top">
                <span className="tile" style={{ width: 44, height: 44 }}><Icon d={ICONS[d.category] ?? ICONS.research!} size={22} /></span>
                <span className="card-id"><span className={`card-name${d.name ? "" : " ph"}`}>{d.name || "Name your skill"}</span><span className="card-slug">{d.id || "your-skill"}</span></span>
              </span>
              <span className={`card-desc${d.summary ? "" : " ph"}`}>{d.summary || "What it does, in one line"}</span>
              <span className="card-foot">
                <span className="tag">Community</span>
                <span className="card-meta"><span className={`pill${free ? " free" : ""}`}>{free ? "Free" : `${money(price)} USDC`}</span></span>
              </span>
            </div>

            <div className="pub-sheet">
              <div className="pub-earn"><b>{free ? "Free" : `$${money(earn)}`}</b><span>{free ? "Anyone can install it" : "Yours on every sale"}</span></div>
              <div className="pub-kv">
                {!free ? <div><span>Buyer pays</span><span>{money(price)} USDC</span></div> : null}
                {!free ? <div><span>Market fee</span><span>{fee}%</span></div> : null}
                <div><span>Paid to</span>{session ? <span className="mono">{short(session.address)}</span> : <button type="button" onClick={() => { requestSignIn().catch(() => {}); }}>Connect wallet</button>}</div>
              </div>
              {todo.length ? (
                <div className="pub-todo" aria-label="Still needed">
                  {todo.map((k) => <button key={k} type="button" onClick={() => focus(k)}><i />{LABELS[k]}</button>)}
                </div>
              ) : <div className="pub-ready"><Icon d={I.check} size={18} sw={2.2} />Ready</div>}
              <Btn busy={busy} type="submit" form="pub-form">{cta}</Btn>
            </div>
          </aside>
        </div>

        <div className="pub-foot">
          <div><b>{free ? "Free" : `$${money(earn)}`}</b><span>{todo.length ? `${todo.length} to go` : "Ready"}</span></div>
          <Btn busy={busy} type="submit" form="pub-form">{cta}</Btn>
        </div>
      </div>
    </Shell>
  );
}
