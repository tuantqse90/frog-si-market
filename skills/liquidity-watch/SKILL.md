---
name: liquidity-watch
description: >-
  Maps a Solana token's liquidity from CoinGecko on-chain data: every pool with its DEX, depth, share of the total, 24
  hour volume and age, the locked liquidity percentage and fee of the deepest pools, and the newest pool. Use when the
  user asks where a Solana token's liquidity is, whether it is locked, how deep it is, or whether it could be pulled.
  One pool holding nearly all liquidity, unlocked and new, is the classic setup for a rug pull.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Liquidity Watch

## Run it

```
python3 scripts/liquidity_watch.py <mint address>
```

Locked liquidity is reported for the three deepest pools. `not reported` means CoinGecko holds no lock figure for that
pool: it does not mean unlocked.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
