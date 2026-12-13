---
name: price-guard
description: >-
  A pre-trade check for agents that swap on Solana. Compares a swap quote (one the agent already holds, or a fresh one
  from Jupiter) with CoinGecko's on-chain market price for both tokens and answers pass, flag or block, with the gap
  in percent and the figures behind it. Use before signing or sending any Solana swap, when the user asks if a quote
  or price is fair, or to add a price check to a trading agent. Exit code 0 is pass, 3 is flag, 6 is block, so a
  script can stop on it. Not for EVM swaps. It never signs or sends a transaction.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Price Guard

Run this between getting a quote and signing. It answers one question: does the quote pay what the market says it should?

## Run it

```
python3 scripts/price_guard.py <input mint> <output mint> <amount in smallest unit>
python3 scripts/price_guard.py <input mint> <output mint> <amount> --out <quoted output in smallest unit>
python3 scripts/price_guard.py <input mint> <output mint> <amount> --max-gap 1
```

- With `--out` it checks the quote your agent already holds, from any DEX or aggregator.
- Without it, it asks Jupiter for a quote and checks that.
- `--max-gap` is the most the quote may pay under the market price, in percent. Default 2.

## Verdicts and exit codes

| Verdict | Exit | Meaning |
| --- | --- | --- |
| pass | 0 | Within the limit. |
| flag | 3 | Past half the limit, far above market (a stale price), or the trade is over 5% of the thinner pool. Tell the user and ask. |
| block | 6 | Pays less than the limit allows, or one side has no market price. Do not sign. |

On `block`, stop and show the user the gap and its sources. Never retry with a wider `--max-gap` unless the user sets it.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public market data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
