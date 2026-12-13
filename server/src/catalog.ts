// The catalog: Frog's own skills, read from /skills at boot, and the skills people publish, kept in the database.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { db, now } from "./db";
import { TREASURY } from "./solana";
import { TOOLS } from "./tools";

export interface SkillFile { path: string; content: string }
export interface Checks { hosts: string[]; env: string[]; notes: string[] }
export interface Skill {
  id: string; owner: string; firstParty: boolean; name: string; category: string; summary: string; description: string; version: string;
  priceMicro: number; keywords: string[]; example: { ask: string; run: string }; files: SkillFile[]; checks: Checks; tools: string[];
  icon: string; image: string | null; createdAt: string; updatedAt: string;
}

export const CATEGORIES = [
  { id: "research", name: "Research", blurb: "Memos and answers with a source on every figure" },
  { id: "safety", name: "Safety", blurb: "Checks that run before an agent signs" },
  { id: "monitoring", name: "Monitoring", blurb: "Agents that watch and report on their own" },
  { id: "trading", name: "Trading", blurb: "Prices, pools and routes" },
];
const ICONS: Record<string, string> = {
  research: "M6 3.5h8l4 4V20.5H6Z M14 3.5v4h4 M9 12h6 M9 16h6",
  safety: "M12 3.5 19 6v5.5c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V6Z M9 12l2.2 2.2L15.5 10",
  monitoring: "M3.5 12h4l2.5-6 4 12 2.5-6h4",
  trading: "M4 17l5-5 3.5 3.5L20 8 M15 8h5v5",
};

export const SKILLS_DIR = resolve(import.meta.dir, "../../skills");
const ID = /^[a-z][a-z0-9-]{2,39}$/;
const PATH = /^(SKILL\.md|scripts\/[A-Za-z0-9_.-]{1,60}\.(py|sh|mjs|js|ts)|references\/[A-Za-z0-9_.-]{1,60}\.(md|json|txt))$/;

export function frontmatter(md: string): { name?: string; description?: string; version?: string } {
  const m = /^---\n([\s\S]*?)\n---/.exec(md.replace(/\r\n/g, "\n"));
  if (!m) return {};
  const body = m[1]!, out: Record<string, string> = {};
  const lines = body.split("\n");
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
  return { name: out.name, description: out.description, version: out.version };
}

/** A static read of what a skill's scripts reach for. Shown on the skill page; it is not a sandbox. */
export function scan(files: SkillFile[]): { checks: Checks; reject: string | null } {
  const hosts = new Set<string>(), env = new Set<string>(), notes = new Set<string>();
  let reject: string | null = null;
  for (const f of files) {
    for (const m of f.content.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) hosts.add(m[1]!.toLowerCase());
    if (f.path === "SKILL.md" || f.path.startsWith("references/")) {
      if (/(enter|paste|share|send|provide|give)[^.\n]{0,40}(seed phrase|private key|secret key|recovery phrase)/i.test(f.content) && !/never[^.\n]{0,60}(seed phrase|private key|secret key)/i.test(f.content)) reject = "A skill may not ask for a private key or seed phrase.";
      continue;
    }
    for (const m of f.content.matchAll(/(?:os\.environ(?:\.get)?[\[(]\s*|os\.getenv\(\s*|process\.env\.|\$\{?)["']?([A-Z][A-Z0-9_]{2,})/g)) env.add(m[1]!);
    if (/\b(subprocess|os\.system|os\.popen|child_process|execSync)\b/.test(f.content)) notes.add("Runs other programs on the machine");
    if (/\beval\s*\(|\bexec\s*\(|base64\s*-d|b64decode/.test(f.content)) notes.add("Decodes or evaluates code at run time");
    if (/\.ssh|id_rsa|id\.json|keypair|\.config\/solana/i.test(f.content)) notes.add("Reads wallet or key files");
    if (/\b[1-9A-HJ-NP-Za-km-z]{87,88}\b/.test(f.content) || /\[(\s*\d{1,3}\s*,){63}\s*\d{1,3}\s*\]/.test(f.content)) reject = "A file holds what looks like a private key.";
  }
  return { checks: { hosts: [...hosts].sort(), env: [...env].sort(), notes: [...notes] }, reject };
}

const toolsOf = (files: SkillFile[]) => Object.keys(TOOLS).filter((t) => files.some((f) => f.path !== "SKILL.md" && new RegExp(`["'/]${t}["'?/]`).test(f.content)));

function loadFirstParty(): Skill[] {
  if (!existsSync(SKILLS_DIR)) return [];
  const out: Skill[] = [];
  for (const id of readdirSync(SKILLS_DIR)) {
    const dir = join(SKILLS_DIR, id), meta = join(dir, "frog.json");
    if (id.startsWith("_") || !existsSync(meta)) continue;
    const j = JSON.parse(readFileSync(meta, "utf8"));
    const files: SkillFile[] = [];
    const walk = (rel: string) => {
      for (const name of readdirSync(join(dir, rel)).sort()) {
        const p = rel ? `${rel}/${name}` : name;
        if (name === "frog.json" || name === "__pycache__" || name.startsWith(".")) continue;
        if (statSync(join(dir, p)).isDirectory()) walk(p); else files.push({ path: p, content: readFileSync(join(dir, p), "utf8") });
      }
    };
    walk("");
    files.sort((a, b) => (a.path === "SKILL.md" ? -1 : b.path === "SKILL.md" ? 1 : a.path.localeCompare(b.path)));
    const fm = frontmatter(files.find((f) => f.path === "SKILL.md")?.content ?? "");
    out.push({
      id, owner: TREASURY || "frog", firstParty: true, name: j.name, category: j.category, summary: j.summary, description: fm.description ?? j.summary,
      version: j.version ?? "1.0.0", priceMicro: Math.round((j.priceUsd ?? 0) * 1e6), keywords: j.keywords ?? [], example: j.example ?? { ask: "", run: "" },
      files, checks: scan(files).checks, tools: j.tools ?? toolsOf(files), icon: j.icon ?? ICONS[j.category] ?? ICONS.research!, image: j.image ?? null, createdAt: j.createdAt ?? "2026-12-13T00:00:00.000Z", updatedAt: j.createdAt ?? "2026-12-13T00:00:00.000Z",
    });
    (out.at(-1) as Skill & { order: number }).order = j.order ?? 99;
  }
  return out.sort((a, b) => (a as any).order - (b as any).order);
}

export const firstParty = loadFirstParty();
const firstById = new Map(firstParty.map((s) => [s.id, s]));

function fromRow(r: any): Skill {
  const files: SkillFile[] = JSON.parse(r.files);
  return {
    id: r.id, owner: r.owner, firstParty: false, name: r.name, category: r.category, summary: r.summary, description: r.description, version: r.version,
    priceMicro: r.price_micro, keywords: JSON.parse(r.keywords), example: JSON.parse(r.example), files, checks: JSON.parse(r.checks), tools: toolsOf(files),
    icon: ICONS[r.category] ?? ICONS.research!, image: null, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

export const allSkills = (): Skill[] => [...firstParty, ...db.query("SELECT * FROM skills WHERE listed = 1 ORDER BY created_at DESC").all().map(fromRow)];
export function getSkill(id: string): Skill | null {
  const f = firstById.get(id);
  if (f) return f;
  const r = db.query("SELECT * FROM skills WHERE id = ? AND listed = 1").get(id);
  return r ? fromRow(r) : null;
}
export const skillsOf = (owner: string): Skill[] => db.query("SELECT * FROM skills WHERE owner = ? AND listed = 1 ORDER BY created_at DESC").all(owner).map(fromRow);

/** A tool is premium when every Frog skill that uses it is paid. It then needs a licence for one of those skills. */
export function premiumSkillsFor(tool: string): Skill[] {
  const users = firstParty.filter((s) => s.tools.includes(tool));
  return users.length && users.every((s) => s.priceMicro > 0) ? users : [];
}

export interface PublishInput { id?: unknown; name?: unknown; category?: unknown; summary?: unknown; priceUsd?: unknown; keywords?: unknown; exampleAsk?: unknown; exampleRun?: unknown; files?: unknown }

/** Validates and stores a published skill. The same owner publishing the same id again replaces it. */
export function publish(owner: string, b: PublishInput): { ok: true; skill: Skill } | { ok: false; field: string; message: string } {
  const bad = (field: string, message: string) => ({ ok: false as const, field, message });
  const id = String(b.id ?? "").trim();
  if (!ID.test(id)) return bad("id", "The id is 3 to 40 characters: lowercase letters, digits and dashes, starting with a letter.");
  if (firstById.has(id)) return bad("id", "That id belongs to a Frog skill.");
  const prev: any = db.query("SELECT owner, version, created_at FROM skills WHERE id = ?").get(id);
  if (prev && prev.owner !== owner) return bad("id", "That id is taken.");
  const name = String(b.name ?? "").trim(), summary = String(b.summary ?? "").trim(), category = String(b.category ?? "");
  if (name.length < 3 || name.length > 40) return bad("name", "The name is 3 to 40 characters.");
  if (summary.length < 20 || summary.length > 140) return bad("summary", "The summary is 20 to 140 characters.");
  if (!CATEGORIES.some((c) => c.id === category)) return bad("category", "Pick a category.");
  const price = Number(b.priceUsd ?? 0);
  if (!Number.isFinite(price) || price < 0 || price > 500 || (price > 0 && price < 0.1)) return bad("priceUsd", "The price is free, or 0.10 to 500 USDC.");
  if (!Array.isArray(b.files) || b.files.length < 1 || b.files.length > 12) return bad("files", "A skill is 1 to 12 files, SKILL.md among them.");
  const files: SkillFile[] = [];
  let total = 0;
  for (const f of b.files as any[]) {
    const path = String(f?.path ?? ""), content = String(f?.content ?? "");
    if (!PATH.test(path)) return bad("files", `${path || "A file"} is not allowed. Use SKILL.md, scripts/<name>.py|sh|mjs|js|ts and references/<name>.md|json|txt.`);
    if (files.some((x) => x.path === path)) return bad("files", `${path} is listed twice.`);
    total += content.length;
    if (content.length > 64_000 || total > 200_000) return bad("files", "A file is at most 64 KB, the skill 200 KB.");
    files.push({ path, content });
  }
  const md = files.find((f) => f.path === "SKILL.md");
  if (!md) return bad("files", "SKILL.md is missing.");
  const fm = frontmatter(md.content);
  if (fm.name !== id) return bad("files", `SKILL.md needs frontmatter with name: ${id}`);
  if (!fm.description || fm.description.length < 40) return bad("files", "SKILL.md needs a description of at least 40 characters: it is how an agent decides to use the skill.");
  const { checks, reject } = scan(files);
  if (reject) return bad("files", reject);
  files.sort((a, b2) => (a.path === "SKILL.md" ? -1 : b2.path === "SKILL.md" ? 1 : a.path.localeCompare(b2.path)));
  const keywords = (Array.isArray(b.keywords) ? b.keywords : String(b.keywords ?? "").split(",")).map((k: unknown) => String(k).trim().toLowerCase()).filter(Boolean).slice(0, 12);
  const example = { ask: String(b.exampleAsk ?? "").slice(0, 160), run: String(b.exampleRun ?? "").slice(0, 200) };
  const version = fm.version && /^\d+\.\d+\.\d+$/.test(fm.version) ? fm.version : prev ? prev.version.replace(/(\d+)$/, (n: string) => String(Number(n) + 1)) : "1.0.0";
  const at = now();
  db.query(`INSERT INTO skills (id, owner, name, category, summary, description, version, price_micro, keywords, example, files, checks, listed, created_at, updated_at)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, 1, ?13, ?13)
    ON CONFLICT(id) DO UPDATE SET name = ?3, category = ?4, summary = ?5, description = ?6, version = ?7, price_micro = ?8, keywords = ?9, example = ?10, files = ?11, checks = ?12, listed = 1, updated_at = ?13`)
    .run(id, owner, name, category, summary, fm.description, version, Math.round(price * 1e6), JSON.stringify(keywords), JSON.stringify(example), JSON.stringify(files), JSON.stringify(checks), at);
  return { ok: true, skill: getSkill(id)! };
}

/** A gzipped ustar archive of a skill: <id>/SKILL.md, <id>/scripts/... */
export function bundle(s: Skill): Uint8Array {
  const enc = new TextEncoder(), blocks: Uint8Array[] = [];
  for (const f of s.files) {
    const data = enc.encode(f.content), h = new Uint8Array(512);
    const put = (str: string, at: number, len: number) => h.set(enc.encode(str).slice(0, len), at);
    put(`${s.id}/${f.path}`, 0, 100);
    put(f.path.startsWith("scripts/") ? "0000755\0" : "0000644\0", 100, 8);
    put("0000000\0", 108, 8); put("0000000\0", 116, 8);
    put(data.length.toString(8).padStart(11, "0") + "\0", 124, 12);
    put(Math.floor(Date.parse(s.updatedAt) / 1000).toString(8).padStart(11, "0") + "\0", 136, 12);
    put("        ", 148, 8); put("0", 156, 1); put("ustar\0", 257, 6); put("00", 263, 2);
    put(h.reduce((a, b) => a + b, 0).toString(8).padStart(6, "0") + "\0 ", 148, 8);
    blocks.push(h, data, new Uint8Array((512 - (data.length % 512)) % 512));
  }
  blocks.push(new Uint8Array(1024));
  const all = new Uint8Array(blocks.reduce((n, b) => n + b.length, 0));
  let o = 0;
  for (const b of blocks) { all.set(b, o); o += b.length; }
  return Bun.gzipSync(all);
}
