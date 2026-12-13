---
name: wallet-xray
description: >-
  Reads a Solana wallet's SOL and token balances from the chain and values them at CoinGecko's on-chain prices: total
  value, each holding with amount, price, value and the token's pool liquidity, and how concentrated the wallet is.
  Use when the user asks what a Solana wallet holds, what it is worth, or to look at a wallet or portfolio. Tokens
  CoinGecko does not price are counted, not valued. Read only: it never asks for a key.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Wallet X-ray

## Run it

```
python3 scripts/wallet_xray.py <wallet address>
```

Balances come from Solana (source "Solana RPC"), prices from CoinGecko. A holding whose value is far larger than its
token's pool liquidity cannot be sold for that value: say so when you see it.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
