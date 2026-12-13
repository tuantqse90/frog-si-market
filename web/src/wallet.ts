// Solana wallets through the Wallet Standard. No web3.js, no adapter: wallets announce themselves on the window.
import { ApiError, call, setSession, type Session } from "./api";

interface Account { address: string }
type Feature = Record<string, (...a: any[]) => Promise<any>>;
export interface Wallet {
  name: string; icon: string; chains: readonly string[]; accounts: readonly Account[];
  features: Record<string, Feature | undefined>;
}

const found = new Map<string, Wallet>();
const listeners = new Set<() => void>();
const usable = (w: Wallet) => w.chains.some((c) => c.startsWith("solana:")) && !!w.features["standard:connect"] && !!w.features["solana:signMessage"];

function add(...ws: Wallet[]) {
  let changed = false;
  for (const w of ws) if (usable(w) && !found.has(w.name)) { found.set(w.name, w); changed = true; }
  if (changed) listeners.forEach((l) => l());
  return () => { for (const w of ws) found.delete(w.name); listeners.forEach((l) => l()); };
}

let started = false;
export function discover(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  const api = { register: (...ws: Wallet[]) => add(...ws) };
  window.addEventListener("wallet-standard:register-wallet", ((e: CustomEvent) => { try { e.detail(api); } catch { /* a wallet that throws is skipped */ } }) as EventListener);
  window.dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: api }));
}
export const listWallets = (): Wallet[] => [...found.values()];
export function onWallets(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }

// ── base58 and base64 ──
const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function base58(bytes: Uint8Array): string {
  const digits: number[] = [0];
  for (const b of bytes) {
    let carry = b;
    for (let i = 0; i < digits.length; i++) { carry += digits[i]! << 8; digits[i] = carry % 58; carry = (carry / 58) | 0; }
    while (carry) { digits.push(carry % 58); carry = (carry / 58) | 0; }
  }
  let out = "";
  for (const b of bytes) { if (b) break; out += "1"; }
  for (let i = digits.length - 1; i >= 0; i--) out += ALPHABET[digits[i]!];
  return out;
}
export function fromBase64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const LAST = "frog:wallet";
const fail = (code: string, message: string) => new ApiError(0, code, message);
const rejected = (e: unknown) => /reject|denied|cancel|declin/i.test(String((e as Error)?.message ?? e));

/** Connect and return the wallet's first account. */
export async function connect(w: Wallet): Promise<Account> {
  try {
    await w.features["standard:connect"]!.connect();
  } catch (e) {
    throw fail("CONNECT", rejected(e) ? "The wallet request was declined." : "The wallet did not connect.");
  }
  const account = w.accounts[0];
  if (!account) throw fail("NO_ACCOUNT", "The wallet has no account to use.");
  localStorage.setItem(LAST, w.name);
  return account;
}

/** Connect, sign the one-time message and open a session. Nothing is sent on chain. */
export async function signIn(w: Wallet): Promise<Session> {
  const account = await connect(w);
  const { message } = await call<{ message: string }>("/v1/si/auth/challenge", { body: { address: account.address }, auth: false });
  let out: { signature: Uint8Array }[];
  try {
    out = await w.features["solana:signMessage"]!.signMessage({ account, message: new TextEncoder().encode(message) });
  } catch (e) {
    throw fail("SIGN", rejected(e) ? "The signature was declined." : "The wallet could not sign.");
  }
  const r = await call<Session>("/v1/si/auth/verify", { body: { address: account.address, signature: base58(out[0]!.signature) }, auth: false });
  setSession({ token: r.token, address: r.address });
  return { token: r.token, address: r.address };
}

/** The wallet that holds the signed-in address, reconnecting it when needed. */
export async function walletFor(address: string): Promise<{ wallet: Wallet; account: Account }> {
  const all = listWallets();
  const last = localStorage.getItem(LAST);
  const ordered = [...all.filter((w) => w.name === last), ...all.filter((w) => w.name !== last)];
  for (const w of ordered) {
    let account = w.accounts.find((a) => a.address === address);
    if (!account && w.name === last) { try { await connect(w); account = w.accounts.find((a) => a.address === address); } catch { /* try the next */ } }
    if (account) return { wallet: w, account };
  }
  throw fail("NO_WALLET", "Connect the wallet that holds this address.");
}

/** Sign and send an unsigned transaction (base64). Returns the base58 signature. */
export async function payWith(address: string, transactionB64: string, chain: string): Promise<string> {
  const { wallet, account } = await walletFor(address);
  const f = wallet.features["solana:signAndSendTransaction"];
  if (!f) throw fail("NO_SEND", `${wallet.name} cannot send transactions from a web page.`);
  try {
    const out = await f.signAndSendTransaction({ account, transaction: fromBase64(transactionB64), chain });
    return base58(out[0]!.signature);
  } catch (e) {
    throw fail("SEND", rejected(e) ? "The payment was declined in the wallet." : "The wallet could not send the payment.");
  }
}
