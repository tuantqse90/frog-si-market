---
name: live-trades
description: >-
  The latest trades of a Solana token's deepest pool from CoinGecko on-chain data: buy or sell, size in USD, time,
  wallet and transaction link, with buy and sell totals for the trades read. Use when the user asks for a Solana
  token's recent trades, its tape, or its large trades. For who is accumulating across those trades use smart-flow.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Live Trades

## Run it

```
python3 scripts/live_trades.py <mint address>
python3 scripts/live_trades.py DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 --min-usd 100 --limit 50
```

The tool reads the pool's latest 300 trades. `--min-usd` filters the list, the totals cover all 300.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
