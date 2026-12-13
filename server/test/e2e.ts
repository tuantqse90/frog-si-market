// End to end on Solana devnet: sign in with a wallet, publish a paid skill, buy it with a real SPL transfer, check the split on chain.
// Run: bun run e2e   (needs devnet SOL from the public faucet; set E2E_PAYER to a funded keypair file if the faucet is dry)
import { Connection, Keypair, LAMPORTS_PER_SOL, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { createMint, getAssociatedTokenAddressSync, getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const RPC = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";
const conn = new Connection(RPC, "confirmed");
const PORT = 8799, API = `http://localhost:${PORT}`;
let failed = 0;
const check = (name: string, ok: boolean, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  ${detail}` : ""}`); if (!ok) failed++; };

async function fund(kp: Keypair, sol: number) {
  const payerFile = process.env.E2E_PAYER;
  if (payerFile && existsSync(payerFile)) {
    const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(payerFile, "utf8"))));
    await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: kp.publicKey, lamports: sol * LAMPORTS_PER_SOL })), [payer]);
    return;
  }
  const sig = await conn.requestAirdrop(kp.publicKey, sol * LAMPORTS_PER_SOL);
  await conn.confirmTransaction(sig, "confirmed");
}

async function api(path: string, opts: { token?: string; key?: string; body?: unknown; method?: string } = {}) {
  const res = await fetch(API + path, {
    method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}), ...(opts.key ? { "x-api-key": opts.key } : {}) },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  return { status: res.status, body: (await res.json().catch(() => ({}))) as any };
}

async function signIn(kp: Keypair): Promise<string> {
  const address = kp.publicKey.toBase58();
  const { body } = await api("/v1/si/auth/challenge", { body: { address } });
  const signature = bs58.encode(nacl.sign.detached(new TextEncoder().encode(body.message), kp.secretKey));
  return (await api("/v1/si/auth/verify", { body: { address, signature } })).body.token;
}

async function buy(kp: Keypair, token: string, skill: string) {
  const order = await api(`/v1/si/skills/${skill}/order`, { token, body: {} });
  if (order.status !== 200) return { order, bought: null, signature: "" };
  const tx = Transaction.from(Buffer.from(order.body.transaction, "base64"));
  tx.partialSign(kp);
  const signature = await conn.sendRawTransaction(tx.serialize());
  await conn.confirmTransaction({ signature, blockhash: order.body.blockhash, lastValidBlockHeight: order.body.lastValidBlockHeight }, "confirmed");
  return { order, bought: await api(`/v1/si/skills/${skill}/buy`, { token, body: { signature } }), signature };
}

const buyer = Keypair.generate(), seller = Keypair.generate(), treasury = Keypair.generate();
console.log(`RPC ${RPC}\nbuyer ${buyer.publicKey.toBase58()}\nseller ${seller.publicKey.toBase58()}\ntreasury ${treasury.publicKey.toBase58()}`);
await fund(buyer, 1);
const mint = await createMint(conn, buyer, buyer.publicKey, null, 6);
const buyerAta = await getOrCreateAssociatedTokenAccount(conn, buyer, mint, buyer.publicKey);
await mintTo(conn, buyer, mint, buyerAta.address, buyer, 100_000_000);
console.log(`test USDC mint ${mint.toBase58()} (6 decimals), 100 minted to the buyer`);

const server = Bun.spawn(["bun", resolve(import.meta.dir, "../src/index.ts")], {
  env: { ...process.env, PORT: String(PORT), DB_PATH: join(mkdtempSync(join(tmpdir(), "frog-e2e-")), "e2e.db"), SOLANA_CLUSTER: "devnet", SOLANA_RPC_URL: RPC, USDC_MINT: mint.toBase58(), TREASURY_WALLET: treasury.publicKey.toBase58(), MARKET_FEE_BPS: "1000", PUBLIC_URL: "" },
  stdout: "ignore", stderr: "inherit",
});
try {
  for (let i = 0; i < 40; i++) { if (await fetch(`${API}/healthz`).then((r) => r.ok).catch(() => false)) break; await Bun.sleep(250); }

  const sellerToken = await signIn(seller), buyerToken = await signIn(buyer);
  check("wallet sign-in issues a session", !!sellerToken && !!buyerToken);
  const forged = await api("/v1/si/auth/challenge", { body: { address: seller.publicKey.toBase58() } });
  const wrong = await api("/v1/si/auth/verify", { body: { address: seller.publicKey.toBase58(), signature: bs58.encode(nacl.sign.detached(new TextEncoder().encode(forged.body.message), buyer.secretKey)) } });
  check("a signature from another wallet is refused", wrong.status === 401);

  const skillMd = "---\nname: e2e-alpha\ndescription: A test skill published by the end to end run. It prints a line and calls nothing else at all.\n---\n\n# E2E Alpha\n\nRun `python3 scripts/alpha.py`.\n";
  const files = [{ path: "SKILL.md", content: skillMd }, { path: "scripts/alpha.py", content: "print('alpha')\n" }];
  const base = { id: "e2e-alpha", name: "E2E Alpha", category: "research", summary: "A test skill published by the end to end run.", priceUsd: 1.5, files };
  const pub = await api("/v1/si/publish", { token: sellerToken, body: base });
  check("seller publishes a paid skill", pub.status === 200, pub.body.message ?? "");
  const keyLeak = await api("/v1/si/publish", { token: sellerToken, body: { ...base, id: "e2e-leak", files: [{ path: "SKILL.md", content: skillMd.replace("e2e-alpha", "e2e-leak") }, { path: "scripts/a.py", content: `K = "${bs58.encode(Keypair.generate().secretKey)}"\n` }] } });
  check("a skill holding a private key is refused", keyLeak.status === 400, keyLeak.body.message);
  const hijack = await api("/v1/si/publish", { token: buyerToken, body: base });
  check("another wallet cannot take the id", hijack.status === 400);

  const locked = await api("/v1/si/skills/e2e-alpha/files", { token: buyerToken });
  check("scripts are locked before purchase", locked.body.locked === true && locked.body.files.length === 1);
  const noBundle = await api("/v1/si/skills/e2e-alpha/bundle", { token: buyerToken });
  check("the bundle answers 402 before purchase", noBundle.status === 402);

  const fake = await api("/v1/si/skills/e2e-alpha/buy", { token: buyerToken, body: { signature: bs58.encode(nacl.randomBytes(64)) } });
  check("a made-up signature buys nothing", fake.status !== 200, `${fake.status} ${fake.body.error}`);

  const r = await buy(buyer, buyerToken, "e2e-alpha");
  check("order returns an unsigned transaction with a 90/10 split", r.order.status === 200 && r.order.body.transfers.length === 2 && r.order.body.transfers[0].usdc === "1.35" && r.order.body.transfers[1].usdc === "0.15", JSON.stringify(r.order.body.transfers));
  check("purchase is verified on chain", r.bought?.status === 200, r.bought?.body.message ?? r.bought?.body.txUrl);
  const bal = async (kp: Keypair) => Number((await conn.getTokenAccountBalance(getAssociatedTokenAddressSync(mint, kp.publicKey))).value.amount);
  check("seller received 1.35 USDC on chain", (await bal(seller)) === 1_350_000);
  check("market treasury received 0.15 USDC on chain", (await bal(treasury)) === 150_000);
  const open = await api("/v1/si/skills/e2e-alpha/files", { token: buyerToken });
  check("scripts unlock after purchase", open.body.locked === false && open.body.files.length === 2);

  await api("/v1/si/publish", { token: sellerToken, body: { ...base, id: "e2e-beta", priceUsd: 1.5, files: [{ path: "SKILL.md", content: skillMd.replace("e2e-alpha", "e2e-beta") }] } });
  const replay = await api("/v1/si/skills/e2e-beta/buy", { token: buyerToken, body: { signature: r.signature } });
  check("the same transaction cannot pay for a second skill", replay.status === 409, replay.body.error);

  const me = (await api("/v1/si/me", { token: buyerToken })).body;
  const before = await api("/v1/tools/pool-scout", { key: me.apiKey });
  check("a premium tool answers 402 without a licence", before.status === 402);
  const scout = await buy(buyer, buyerToken, "pool-scout");
  check("a Frog skill pays the treasury alone", scout.bought?.status === 200 && scout.order.body.transfers.length === 1 && (await bal(treasury)) === 2_150_000, scout.bought?.body.message ?? "");
  if (process.env.COINGECKO_API_KEY) {
    const after = await api("/v1/tools/pool-scout?limit=2", { key: me.apiKey });
    check("the premium tool runs with the buyer's key", after.status === 200 && Array.isArray(after.body.sources), `${after.body.screened} pools screened`);
  }
  const sellerMe = (await api("/v1/si/me", { token: sellerToken })).body;
  check("seller's account shows the sale", sellerMe.earned === "1.35" && sellerMe.sales.length === 1, `earned ${sellerMe.earned}`);
} finally {
  server.kill();
}
console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
