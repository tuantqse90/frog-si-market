// Solana: wallet sign-in, the unsigned purchase transaction, and checking a payment on chain.
// The server holds no private key. A sale is one transaction the buyer signs, paying the seller and the market fee together.

import { Connection, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { createAssociatedTokenAccountIdempotentInstruction, createTransferCheckedInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import bs58 from "bs58";
import nacl from "tweetnacl";

export const CLUSTER = (process.env.SOLANA_CLUSTER ?? "devnet") as "devnet" | "mainnet-beta";
export const RPC = process.env.SOLANA_RPC_URL ?? (CLUSTER === "mainnet-beta" ? "https://api.mainnet-beta.solana.com" : "https://api.devnet.solana.com");
export const USDC_MINT = process.env.USDC_MINT ?? (CLUSTER === "mainnet-beta" ? "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" : "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");
export const USDC_DECIMALS = 6;
export const TREASURY = process.env.TREASURY_WALLET ?? "";
export const FEE_BPS = Math.min(5000, Math.max(0, Number(process.env.MARKET_FEE_BPS ?? 1000)));
const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

const conn = new Connection(RPC, "confirmed");

export function isPubkey(s: unknown): s is string {
  if (typeof s !== "string" || s.length < 32 || s.length > 44) return false;
  try { return bs58.decode(s).length === 32; } catch { return false; }
}

/** `signature` is base58 or base64 of the 64-byte ed25519 signature over the UTF-8 message. */
export function verifySignature(address: string, message: string, signature: string): boolean {
  try {
    let sig: Uint8Array;
    try { sig = bs58.decode(signature); } catch { sig = new Uint8Array(Buffer.from(signature, "base64")); }
    if (sig.length !== 64) sig = new Uint8Array(Buffer.from(signature, "base64"));
    return sig.length === 64 && nacl.sign.detached.verify(new TextEncoder().encode(message), sig, bs58.decode(address));
  } catch { return false; }
}

export interface Transfer { to: string; micro: number }

/** Seller's share and the market's, in micro USDC. A first-party skill pays the treasury alone. */
export function split(priceMicro: number, seller: string): Transfer[] {
  if (!TREASURY || seller === TREASURY) return [{ to: seller, micro: priceMicro }];
  const fee = Math.floor((priceMicro * FEE_BPS) / 10_000);
  return fee > 0 ? [{ to: seller, micro: priceMicro - fee }, { to: TREASURY, micro: fee }] : [{ to: seller, micro: priceMicro }];
}

/** The unsigned transaction for a purchase, base64. The buyer is fee payer and the only signer. */
export async function buildPurchase(buyer: string, transfers: Transfer[], memo: string): Promise<{ transaction: string; blockhash: string; lastValidBlockHeight: number }> {
  const payer = new PublicKey(buyer), mint = new PublicKey(USDC_MINT);
  const from = getAssociatedTokenAddressSync(mint, payer, true);
  const tx = new Transaction();
  for (const t of transfers) {
    const owner = new PublicKey(t.to), ata = getAssociatedTokenAddressSync(mint, owner, true);
    tx.add(createAssociatedTokenAccountIdempotentInstruction(payer, ata, owner, mint));
    tx.add(createTransferCheckedInstruction(from, mint, ata, payer, BigInt(t.micro), USDC_DECIMALS));
  }
  tx.add(new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [], data: Buffer.from(memo, "utf8") }));
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = payer;
  return { transaction: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"), blockhash, lastValidBlockHeight };
}

export async function usdcBalance(owner: string): Promise<number | null> {
  try {
    const ata = getAssociatedTokenAddressSync(new PublicKey(USDC_MINT), new PublicKey(owner), true);
    const r = await conn.getTokenAccountBalance(ata);
    return Number(r.value.amount);
  } catch { return null; }
}

export type PayCheck = { ok: true; slot: number } | { ok: false; pending: boolean; why: string };

/** Reads the transaction and checks: it succeeded, the buyer signed it, it is recent, and each recipient's USDC rose by its share. */
export async function verifyPayment(signature: string, buyer: string, transfers: Transfer[]): Promise<PayCheck> {
  let tx;
  try { tx = await conn.getParsedTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }); }
  catch { return { ok: false, pending: true, why: "The Solana RPC could not be reached." }; }
  if (!tx) return { ok: false, pending: true, why: "The transaction is not confirmed yet." };
  if (tx.meta?.err) return { ok: false, pending: false, why: "The transaction failed on chain." };
  if (!tx.transaction.message.accountKeys.some((k) => k.signer && k.pubkey.toBase58() === buyer)) return { ok: false, pending: false, why: "The signed-in wallet did not sign this transaction." };
  if (tx.blockTime && Date.now() / 1000 - tx.blockTime > 3600) return { ok: false, pending: false, why: "The transaction is over an hour old." };
  const delta = new Map<string, bigint>();
  const add = (list: { mint: string; owner?: string; uiTokenAmount: { amount: string } }[] | null | undefined, sign: bigint) => {
    for (const b of list ?? []) if (b.mint === USDC_MINT && b.owner) delta.set(b.owner, (delta.get(b.owner) ?? 0n) + sign * BigInt(b.uiTokenAmount.amount));
  };
  add(tx.meta?.postTokenBalances, 1n);
  add(tx.meta?.preTokenBalances, -1n);
  const want = new Map<string, bigint>();
  for (const t of transfers) want.set(t.to, (want.get(t.to) ?? 0n) + BigInt(t.micro));
  for (const [to, micro] of want) if ((delta.get(to) ?? 0n) < micro) return { ok: false, pending: false, why: `The transaction did not pay ${Number(micro) / 1e6} USDC to ${to}.` };
  return { ok: true, slot: tx.slot };
}

export const explorerTx = (sig: string) => `https://solscan.io/tx/${sig}${CLUSTER === "devnet" ? "?cluster=devnet" : ""}`;
export const explorerAccount = (a: string) => `https://solscan.io/account/${a}${CLUSTER === "devnet" ? "?cluster=devnet" : ""}`;
