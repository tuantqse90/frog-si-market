---
name: token-stats
description: >-
  A Solana token window by window (5, 15 and 30 minutes, 1, 6 and 24 hours) from CoinGecko on-chain data: price
  change, buys and sells, distinct buyers and sellers, and volume, plus price, market cap, FDV and total liquidity.
  Use when the user asks for a Solana token's numbers, activity, buy and sell counts, or how busy it is. For safety
  use token-memo, for the cause of a move use why-moved.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Token Stats

## Run it

```
python3 scripts/token_stats.py <mint address>
```

The windows describe the token's deepest pool, named in the first line. The top figures cover all pools.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
