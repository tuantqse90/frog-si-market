---
name: venue-map
description: >-
  Shows where a Solana token trades, from CoinGecko on-chain data: its 20 busiest pools grouped by DEX, with each
  venue's 24 hour volume, liquidity and share of both, and the top pools. Use when the user asks which DEX a Solana
  token trades on, where its volume or liquidity is, or where to route a trade.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Venue Map

## Run it

```
python3 scripts/venue_map.py <mint address>
```

Shares are of the 20 busiest pools, not of every pool that exists: say so when you quote them.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
