// Records the demo clip: the real site in Chrome on a local validator, driven by a test wallet, one frame per repaint.
// Needs: solana-test-validator running, a built web/, Google Chrome, and a folder (VIDEO_DIR) holding stage.html, term.json and durations.json.
// Writes frames/ and timeline.json there; ffmpeg turns those into the clip.
import { Connection, Keypair, LAMPORTS_PER_SOL, Transaction } from "@solana/web3.js";
import { createMint, getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { chromium, type Locator } from "playwright-core";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const DIR = process.env.VIDEO_DIR!;
const RPC = "http://127.0.0.1:8899", PORT = 8798, HOST = "frog.nerfdev.com", SITE = `http://${HOST}`;
const dur: Record<string, number> = JSON.parse(readFileSync(join(DIR, "durations.json"), "utf8"));
const lines: Record<string, string> = JSON.parse(readFileSync(join(DIR, "lines.json"), "utf8"));
const term: Record<string, { out: string; code: number }> = JSON.parse(readFileSync(join(DIR, "term.json"), "utf8"));
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", WIF = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", VAULT = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";

const conn = new Connection(RPC, "confirmed");
const buyer = Keypair.generate(), seller = Keypair.generate(), treasury = Keypair.generate();
await conn.confirmTransaction(await conn.requestAirdrop(buyer.publicKey, LAMPORTS_PER_SOL), "confirmed");
const mint = await createMint(conn, buyer, buyer.publicKey, null, 6);
await mintTo(conn, buyer, mint, (await getOrCreateAssociatedTokenAccount(conn, buyer, mint, buyer.publicKey)).address, buyer, 25_000_000);
let signer = seller;

const server = Bun.spawn(["bun", resolve(import.meta.dir, "../src/index.ts")], {
  env: { ...process.env, PORT: String(PORT), DB_PATH: join(mkdtempSync(join(tmpdir(), "frog-video-")), "t.db"), SOLANA_CLUSTER: "localnet", SOLANA_RPC_URL: RPC, USDC_MINT: mint.toBase58(), TREASURY_WALLET: treasury.publicKey.toBase58(), PUBLIC_URL: "https://frog.nerfdev.com", ANON_CALLS_PER_DAY: "5000" },
  stdout: "ignore", stderr: "inherit",
});
for (let i = 0; i < 40; i++) { if (await fetch(`http://127.0.0.1:${PORT}/healthz`).then((r) => r.ok).catch(() => false)) break; await Bun.sleep(250); }

const W = 1440, H = 810;
const browser = await chromium.launch({ channel: "chrome", args: [`--host-resolver-rules=MAP ${HOST}:80 127.0.0.1:${PORT}`, "--disable-features=HttpsUpgrades,HttpsFirstBalancedModeAutoEnable"] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1920 / W });
const page = await ctx.newPage();
await page.exposeFunction("__address", () => signer.publicKey.toBase58());
await page.exposeFunction("__signMessage", (b64: string) => Buffer.from(nacl.sign.detached(Buffer.from(b64, "base64"), signer.secretKey)).toString("base64"));
await page.exposeFunction("__signAndSend", async (b64: string) => {
  const tx = Transaction.from(Buffer.from(b64, "base64"));
  tx.partialSign(signer);
  return Buffer.from(bs58.decode(await conn.sendRawTransaction(tx.serialize()))).toString("base64");
});
await page.addInitScript(() => {
  const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)), un = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const w: any = window;
  const account: any = { address: "", publicKey: new Uint8Array(32), chains: ["solana:devnet"], features: ["solana:signMessage", "solana:signAndSendTransaction"] };
  const wallet = {
    version: "1.0.0", name: "Test Wallet", icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=", chains: ["solana:devnet", "solana:mainnet"], accounts: [account],
    features: {
      "standard:connect": { version: "1.0.0", connect: async () => { account.address = await w.__address(); return { accounts: [account] }; } },
      "standard:events": { version: "1.0.0", on: () => () => {} },
      "solana:signMessage": { version: "1.0.0", signMessage: async (...ins: any[]) => Promise.all(ins.map(async (i) => ({ signedMessage: i.message, signature: un(await w.__signMessage(b64(i.message))) }))) },
      "solana:signAndSendTransaction": { version: "1.0.0", supportedTransactionVersions: ["legacy", 0], signAndSendTransaction: async (...ins: any[]) => Promise.all(ins.map(async (i) => ({ signature: un(await w.__signAndSend(b64(i.transaction))) }))) },
    },
  };
  window.addEventListener("wallet-standard:app-ready", (e: any) => e.detail.register(wallet));
  window.dispatchEvent(new CustomEvent("wallet-standard:register-wallet", { detail: (api: any) => api.register(wallet) }));
  // The pointer: a screencast does not include the system cursor.
  const dot = () => {
    if (location.pathname === "/__stage" || document.getElementById("__cur")) return;
    const c = document.createElement("div"); c.id = "__cur";
    c.style.cssText = "position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(233,238,231,.92);border:2px solid #07120A;box-shadow:0 2px 10px rgba(0,0,0,.5);z-index:2147483647;pointer-events:none;transition:width .12s,height .12s,margin .12s;transform:translate(var(--x,720px),var(--y,400px))";
    document.documentElement.appendChild(c);
    const last = sessionStorage.getItem("__cur"); if (last) { const [x, y] = last.split(","); c.style.setProperty("--x", x + "px"); c.style.setProperty("--y", y + "px"); }
    addEventListener("mousemove", (e: MouseEvent) => { c.style.setProperty("--x", e.clientX + "px"); c.style.setProperty("--y", e.clientY + "px"); sessionStorage.setItem("__cur", `${e.clientX},${e.clientY}`); }, true);
    addEventListener("mousedown", () => { c.style.width = c.style.height = "15px"; c.style.margin = "-7.5px 0 0 -7.5px"; }, true);
    addEventListener("mouseup", () => { c.style.width = c.style.height = "22px"; c.style.margin = "-11px 0 0 -11px"; }, true);
  };
  // Subtitles: the recorder writes the line being spoken into this bar.
  const sub = () => {
    if (document.getElementById("__sub") || !document.documentElement) return;
    const b = document.createElement("div"); b.id = "__sub";
    b.style.cssText = "position:fixed;left:0;right:0;bottom:30px;display:flex;justify-content:center;z-index:2147483646;pointer-events:none";
    b.innerHTML = '<span style="display:none;max-width:1100px;padding:9px 20px 10px;border-radius:10px;background:rgba(4,7,5,.9);border:1px solid #223024;color:#F3F6F1;font:500 23px/1.3 Geist,ui-sans-serif,system-ui,sans-serif;letter-spacing:-.01em;text-align:center"></span>';
    document.documentElement.appendChild(b);
  };
  (window as any).__setSub = (t: string) => { sub(); const el = document.querySelector("#__sub span") as HTMLElement | null; if (el && el.textContent !== t) { el.textContent = t; el.style.display = t ? "inline-block" : "none"; } };
  if (document.documentElement) dot();
  document.addEventListener("DOMContentLoaded", () => { dot(); sub(); });
});
await page.route("**/__stage", (r) => r.fulfill({ contentType: "text/html", body: readFileSync(join(DIR, "stage.html"), "utf8") }));
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 200)));

// ── recording ──
const FR = join(DIR, "frames"); rmSync(FR, { recursive: true, force: true }); mkdirSync(FR, { recursive: true });
const cdp = await ctx.newCDPSession(page);
const frames: { f: string; t: number }[] = [];
let t0 = 0, n = 0, rec = false;
cdp.on("Page.screencastFrame", (e) => {
  cdp.send("Page.screencastFrameAck", { sessionId: e.sessionId }).catch(() => {});
  if (!rec) return;
  const f = `${String(n++).padStart(6, "0")}.jpg`;
  writeFileSync(join(FR, f), Buffer.from(e.data, "base64"));
  frames.push({ f, t: Date.now() - t0 });
});
const cast = () => cdp.send("Page.startScreencast", { format: "jpeg", quality: 93, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 }).catch(() => {});
const marks: { id: string; at: number }[] = [];
const now = () => Date.now() - t0, wait = (ms: number) => page.waitForTimeout(ms);
const until = async (t: number) => { const d = t - now(); if (d > 0) await wait(d); };
/** Starts a narration line here; returns the moment it ends. */
const subs: { from: number; to: number; text: string }[] = [];
const say = (id: string) => {
  const at = now(), ms = dur[id]! * 1000;
  marks.push({ id, at });
  // Cut the line into subtitle-sized pieces, each on screen for its share of the audio.
  const words = lines[id]!.replace(/S\.I\./g, "SI").split(" "), parts: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur && (cur.length + w.length > 58 || (/[.:,]$/.test(cur) && cur.length > 34))) { parts.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) parts.push(cur);
  const all = parts.reduce((n, x) => n + x.length, 0);
  let t = at;
  for (const x of parts) { const d = (ms * x.length) / all; subs.push({ from: t, to: t + d, text: x }); t += d; }
  return at + ms;
};
const ticker = setInterval(() => {
  const t = now(), text = rec ? subs.find((x) => t >= x.from && t < x.to + 120)?.text ?? "" : "";
  page.evaluate((x) => (window as any).__setSub?.(x), text).catch(() => {});
}, 80);
const glide = (dy: number, ms: number) => page.evaluate(([d, m]) => new Promise<void>((done) => {
  const y0 = scrollY, s = performance.now();
  const step = (n: number) => { const k = Math.min(1, (n - s) / m!); scrollTo(0, y0 + d! * k); k < 1 ? requestAnimationFrame(step) : done(); };
  requestAnimationFrame(step);
}), [dy, ms] as const);
const stage = (fn: string, ...a: unknown[]) => page.evaluate(([f, args]) => (window as any).stage[f as string](...(args as unknown[])), [fn, a] as const);

let mx = 720, my = 400;
async function moveTo(x: number, y: number) {
  const steps = Math.max(14, Math.round(Math.hypot(x - mx, y - my) / 22));
  for (let i = 1; i <= steps; i++) { const k = i / steps, e = k * k * (3 - 2 * k); await page.mouse.move(mx + (x - mx) * e, my + (y - my) * e); await wait(14); }
  mx = x; my = y;
}
async function click(l: Locator, pause = 260) {
  await l.waitFor({ timeout: 30_000 });
  const b = (await l.boundingBox())!;
  await moveTo(b.x + b.width / 2, b.y + b.height / 2); await wait(pause);
  await page.mouse.down(); await wait(90); await page.mouse.up();
}
const scrollTo = async (y: number, ms = 900) => { await page.evaluate((top) => window.scrollTo({ top, behavior: "smooth" }), y); await wait(ms); };
const scrollToEl = async (l: Locator, off = 90, ms = 900) => { await l.waitFor({ timeout: 30_000 }); await scrollTo(await l.evaluate((el, o) => el.getBoundingClientRect().top + scrollY - o, off), ms); };
const open = async (path: string) => { await page.goto(SITE + path, { waitUntil: "domcontentloaded" }); await cast(); await page.mouse.move(mx, my); };
async function runIt(path: string, settle = 900) {
  await open(path);
  const panel = page.locator('section[aria-label="Run it"]');
  await scrollToEl(panel, 70);
  const done = page.waitForResponse((r) => r.url().includes("/v1/tools/") && r.request().method() === "GET", { timeout: 45_000 });
  await click(panel.getByRole("button", { name: "Run" }));
  await done; await wait(settle);
  return panel;
}

let ok = false;
try {
  // Warm the answers the site shows, so the take does not wait on the network.
  await open("/"); await page.locator(".con-facts").waitFor({ timeout: 40_000 }); await wait(500);
  const memo = term.memo!.out;
  const grid = page.getByRole("heading", { name: "Skills", exact: true });
  const top = await grid.evaluate((el) => el.getBoundingClientRect().top + scrollY - 96);
  await page.evaluate((y) => scrollTo(0, y + 700), top); await wait(1200);   // lets every picture load
  await page.evaluate((y) => scrollTo(0, y), top); await wait(900);
  mx = 1180; my = 640; await page.mouse.move(mx, my);
  t0 = Date.now(); rec = true; await cast();

  // ── vision, 20 seconds, over the market itself ──
  let end = say("v1");
  await glide(600, 4300); await scrollTo(top, 700);
  for (const c of ["Research", "Safety", "Monitoring", "Trading"]) { await click(page.getByRole("tab", { name: c, exact: true }), 90); await wait(430); }
  await until(end); await click(page.getByRole("tab", { name: "All", exact: true }), 100);
  end = say("v2"); await scrollTo(0, 900); await moveTo(1150, 505); await wait(900); await moveTo(1010, 560); await until(end + 200);
  end = say("v3"); await scrollToEl(page.locator(".settle"), 230, 1000); await moveTo(1160, 600); await until(end + 500);

  // ── ask it ──
  await scrollTo(0, 900);
  end = say("h1"); await wait(700);
  await click(page.getByRole("tab", { name: "Why did it move?" })); await page.locator(".con-facts").waitFor(); await wait(2400);
  await click(page.getByRole("tab", { name: "Who is buying?" })); await page.locator(".con-facts").waitFor(); await until(end + 700);

  // ── an agent runs skills ──
  await open("/__stage"); await stage("show", "term", 0); await stage("title", "Token Memo");
  end = say("t1");
  await stage("type", "curl -fsSL https://frog.nerfdev.com/v1/si/skills/token-memo/bundle | tar -xz -C ~/.claude/skills"); await wait(500);
  await stage("type", `python3 token_memo.py ${BONK}`); await stage("print", memo.split("\n").slice(0, 26).join("\n"), 70); await until(end + 500);
  end = say("t2"); await stage("clear"); await stage("title", "Compare");
  await stage("type", "python3 compare.py BONK WIF"); await stage("print", term.compare!.out.replace(/^- (\S+), price (\S+), market cap (\S+), FDV (\S+), liquidity (\S+), 24h volume (\S+), liquidity to FDV (\S+), turnover (\S+) (\[\d+\])$/gm, "- $1  price $2  cap $3  liquidity $5  to FDV $7 $9"), 60);
  await wait(1100); await stage("title", "Venue Map");
  await stage("type", "python3 venue_map.py BONK"); await stage("print", term.venue!.out.split("\n").slice(0, 14).join("\n"), 60); await until(end + 900);
  end = say("t3"); await stage("clear"); await stage("title", "Treasury Watch");
  await stage("type", `python3 treasury_watch.py ${VAULT.slice(0, 8)}... --max-token-share 40 --min-stable 100000`);
  await stage("print", term.treasury!.out.split("\n").slice(0, 16).join("\n"), 75); await stage("line", `<span class="m">exit ${term.treasury!.code}</span>`); await until(end + 700);
  end = say("t4"); await stage("clear"); await stage("title", "Daily Brief");
  await stage("type", "python3 daily_brief.py --every 86400 --telegram"); await stage("print", term.brief!.out.split("\n").slice(0, 22).join("\n").replace(/, mint \S+/g, ""), 70); await until(end + 900);

  // ── the same skills in the browser ──
  end = say("s1"); await runIt("/s/trending"); await scrollTo(await page.evaluate(() => scrollY + 260), 900); await until(end + 900);
  end = say("s2"); let panel = await runIt("/s/smart-flow"); await scrollToEl(panel.getByText("Largest net buyers").first(), 120, 1000); await until(end + 1100);
  end = say("s3"); panel = await runIt("/s/solana-swap", 1200); await wait(1600); await scrollToEl(panel.getByText(/unsigned/i).first(), 200, 1200); await until(end + 500);

  // ── MCP ──
  await open("/agents"); end = say("a1"); await wait(900); await moveTo(560, 340); await until(end + 900);

  // ── a builder publishes ──
  signer = seller;
  await open("/publish"); end = say("p1"); await wait(500);
  await click(page.getByRole("button", { name: "Connect wallet" }).first()); await click(page.getByRole("button", { name: "Test Wallet" }));
  await page.getByRole("button", { name: "Connect wallet" }).first().waitFor({ state: "detached", timeout: 20_000 }).catch(() => {}); await wait(700);
  await click(page.getByRole("button", { name: "Try an example" })); await wait(1500);
  await scrollToEl(page.getByRole("heading", { name: "Price" }), 150, 1100);
  await click(page.getByRole("button", { name: "3", exact: true })); await wait(1400);
  await scrollToEl(page.getByRole("heading", { name: "Files" }), 100, 1200); await until(end + 900);
  await click(page.getByRole("tab", { name: /whale_watch\.py/ })); await wait(1300);
  end = say("p2");
  await click(page.locator(".pub-side").getByRole("button", { name: "Publish" }));
  await page.waitForURL("**/s/whale-watch", { timeout: 30_000 }); await page.mouse.move(mx, my); await until(end + 1800);

  // ── someone buys it ──
  signer = buyer;
  await page.evaluate(() => localStorage.clear());
  await open("/s/whale-watch"); await page.getByRole("button", { name: /Buy for/ }).waitFor({ timeout: 20_000 }); await wait(500);
  end = say("b1");
  await click(page.getByRole("button", { name: /Buy for/ })); await click(page.getByRole("button", { name: "Test Wallet" }));
  const pay = page.getByRole("button", { name: "Pay in wallet" }); await pay.waitFor({ timeout: 30_000 });
  await moveTo((await pay.boundingBox())!.x + 60, (await pay.boundingBox())!.y - 90); await wait(3200);
  await click(pay); await page.getByText("You own this skill").waitFor({ timeout: 60_000 }); await until(end + 1600);

  // ── close ──
  await open("/__stage"); end = say("o1"); await stage("show", "o1", 700); await until(end + 1800);
  rec = false; clearInterval(ticker);
  writeFileSync(join(DIR, "timeline.json"), JSON.stringify({ total: now(), marks, frames }));
  console.log(`recorded ${frames.length} frames, ${(now() / 1000).toFixed(1)} s`);
  ok = true;
} catch (e) {
  console.log("FAIL ", (e as Error).message.split("\n").slice(0, 3).join(" | "), "at", (now() / 1000).toFixed(1), "s, after", marks.at(-1)?.id);
  await page.screenshot({ path: join(DIR, "fail.png") }).catch(() => {});
} finally {
  clearInterval(ticker);
  await browser.close();
  server.kill();
}
process.exit(ok ? 0 : 1);
