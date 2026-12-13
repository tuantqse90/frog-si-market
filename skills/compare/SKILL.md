---
name: compare
description: >-
  Puts two to six Solana tokens side by side from CoinGecko on-chain data: price, market cap, FDV, pool liquidity, 24
  hour volume, liquidity as a share of FDV and daily turnover, and names the deepest, the busiest and the best backed.
  Use when the user asks to compare Solana tokens, asks which of several is bigger, more liquid or more traded, or
  wants peers next to a token.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Compare

## Run it

```
python3 scripts/compare.py <mint> <mint> [<mint> ...]
```

Two to six mint addresses. Liquidity as a share of FDV says how much of the paper value could actually be sold into the
pools: quote it when the user compares sizes.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
