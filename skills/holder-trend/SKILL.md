---
name: holder-trend
description: >-
  How a Solana token's holder count changed over 7 days, 30 days or all time, from CoinGecko on-chain data: count now
  and then, the change, the peak and the low, and the series. Use when the user asks whether a Solana token is gaining
  or losing holders, about adoption or holder growth. For who the holders are use holders.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Holder Trend

## Run it

```
python3 scripts/holder_trend.py <mint address>
python3 scripts/holder_trend.py <mint address> --days 30
```

`--days` is `7` (default), `30` or `max`.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
