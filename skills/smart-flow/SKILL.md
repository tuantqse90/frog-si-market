---
name: smart-flow
description: >-
  Adds up a Solana token's latest trades by wallet, from CoinGecko on-chain data: how much each wallet bought and
  sold, the largest net buyers and net sellers with links, total buying against selling, and how much of the buying
  one wallet accounts for. Use when the user asks who is buying, selling, accumulating or dumping a Solana token, or
  whether buying is broad or one wallet.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Smart Flow

## Run it

```
python3 scripts/smart_flow.py <mint address>
```

The window is the pool's latest 300 trades: say the From and To times when you quote totals. On a busy token that is
minutes, on a quiet one hours.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
