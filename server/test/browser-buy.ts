// The site's own buy flow in a real browser: a Wallet Standard wallet (a test keypair) signs in and pays on a local validator.
// Run: solana-test-validator --reset --quiet &   then   SOLANA_RPC_URL=http://127.0.0.1:8899 bun run e2e:browser   (needs Google Chrome and a built web/)
import { Connection, Keypair, LAMPORTS_PER_SOL, Transaction } from "@solana/web3.js";
import { createMint, getAssociatedTokenAddressSync, getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { chromium } from "playwright-core";
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const RPC = process.env.SOLANA_RPC_URL || "http://127.0.0.1:8899";
const conn = new Connection(RPC, "confirmed");
const PORT = 8798, SITE = `http://localhost:${PORT}`, SHOTS = resolve(import.meta.dir, "../../docs/shots");
const buyer = Keypair.generate(), treasury = Keypair.generate();
await conn.confirmTransaction(await conn.requestAirdrop(buyer.publicKey, LAMPORTS_PER_SOL), "confirmed");
const mint = await createMint(conn, buyer, buyer.publicKey, null, 6);
await mintTo(conn, buyer, mint, (await getOrCreateAssociatedTokenAccount(conn, buyer, mint, buyer.publicKey)).address, buyer, 25_000_000);

const server = Bun.spawn(["bun", resolve(import.meta.dir, "../src/index.ts")], {
  env: { ...process.env, PORT: String(PORT), DB_PATH: join(mkdtempSync(join(tmpdir(), "frog-browser-")), "t.db"), SOLANA_RPC_URL: RPC, USDC_MINT: mint.toBase58(), TREASURY_WALLET: treasury.publicKey.toBase58(), PUBLIC_URL: "" },
  stdout: "ignore", stderr: "inherit",
});
let ok = false;
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (let i = 0; i < 40; i++) { if (await fetch(`${SITE}/healthz`).then((r) => r.ok).catch(() => false)) break; await Bun.sleep(250); }
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.exposeFunction("__signMessage", (b64: string) => Buffer.from(nacl.sign.detached(Buffer.from(b64, "base64"), buyer.secretKey)).toString("base64"));
  await page.exposeFunction("__signAndSend", async (b64: string) => {
    const tx = Transaction.from(Buffer.from(b64, "base64"));
    tx.partialSign(buyer);
    return Buffer.from(bs58.decode(await conn.sendRawTransaction(tx.serialize()))).toString("base64");
  });
  await page.addInitScript((address: string) => {
    const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)), un = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    const account = { address, publicKey: new Uint8Array(32), chains: ["solana:devnet"], features: ["solana:signMessage", "solana:signAndSendTransaction"] };
    const w: any = window;
    const wallet = {
      version: "1.0.0", name: "Test Wallet", icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=", chains: ["solana:devnet", "solana:mainnet"], accounts: [account],
      features: {
        "standard:connect": { version: "1.0.0", connect: async () => ({ accounts: [account] }) },
        "standard:events": { version: "1.0.0", on: () => () => {} },
        "solana:signMessage": { version: "1.0.0", signMessage: async (...ins: any[]) => Promise.all(ins.map(async (i) => ({ signedMessage: i.message, signature: un(await w.__signMessage(b64(i.message))) }))) },
        "solana:signAndSendTransaction": { version: "1.0.0", supportedTransactionVersions: ["legacy", 0], signAndSendTransaction: async (...ins: any[]) => Promise.all(ins.map(async (i) => ({ signature: un(await w.__signAndSend(b64(i.transaction))) }))) },
      },
    };
    const announce = () => window.dispatchEvent(new CustomEvent("wallet-standard:register-wallet", { detail: (api: any) => api.register(wallet) }));
    window.addEventListener("wallet-standard:app-ready", (e: any) => e.detail.register(wallet));
    announce();
  }, buyer.publicKey.toBase58());

  mkdirSync(SHOTS, { recursive: true });
  page.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text().slice(0, 200)); });
  page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 200)));
  await page.goto(`${SITE}/s/pool-scout`);
  await page.getByRole("button", { name: /Buy for/ }).click();
  await page.getByRole("button", { name: "Test Wallet" }).click();
  await page.getByRole("button", { name: "Pay in wallet" }).waitFor({ timeout: 20_000 });
  await page.screenshot({ path: join(SHOTS, "buy-review.png") });
  await page.getByRole("button", { name: "Pay in wallet" }).click();
  await page.getByText("You own this skill").waitFor({ timeout: 60_000 });
  await page.screenshot({ path: join(SHOTS, "buy-done.png") });
  const got = Number((await conn.getTokenAccountBalance(getAssociatedTokenAddressSync(mint, treasury.publicKey))).value.amount);
  ok = got === 2_000_000;
  console.log(`${ok ? "PASS" : "FAIL"}  bought Pool Scout in the browser; treasury holds ${got / 1e6} USDC on chain`);
  await page.goto(`${SITE}/me`);
  await page.getByText("Pool Scout").first().waitFor({ timeout: 15_000 });
  await page.screenshot({ path: join(SHOTS, "me-bought.png"), fullPage: true });
} catch (e) {
  console.log("FAIL ", (e as Error).message.split("\n")[0]);
  await browser.contexts()[0]?.pages()[0]?.screenshot({ path: join(SHOTS, "buy-fail.png") }).catch(() => {});
} finally {
  await browser.close();
  server.kill();
}
process.exit(ok ? 0 : 1);
