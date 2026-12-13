// Takes the README screenshots from a running site. Run: bun server/test/shots.ts [http://localhost:8787]
import { chromium } from "playwright-core";
import { resolve } from "node:path";
const SITE = process.argv[2] ?? "http://localhost:8787", OUT = resolve(import.meta.dir, "../../docs/shots");
const b = await chromium.launch({ channel: "chrome" });
const page = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })).newPage();
const shot = async (path: string, name: string, run = false) => {
  await page.goto(SITE + path, { waitUntil: "networkidle" });
  if (run) { await page.getByRole("button", { name: "Run", exact: true }).click(); await page.locator(".res").waitFor({ timeout: 60_000 }); await page.waitForTimeout(300); }
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  console.log(name);
};
await shot("/", "home-d");
await shot("/skills", "browse-d");
await shot("/s/token-memo", "skill-d", true);
for (const id of ["trending", "solana-swap", "wallet-xray", "smart-flow", "charts", "token-stats", "liquidity-watch", "holder-trend", "live-trades", "price-guard"]) await shot(`/s/${id}`, `run-${id}`, true);
await shot("/publish", "publish-d");
await shot("/agents", "agents-d");
await b.close();
