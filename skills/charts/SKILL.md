---
name: charts
description: >-
  Candles (open, high, low, close, volume) for a Solana token's deepest pool on 1m, 5m, 15m, 1h, 4h, 12h or 1d bars,
  from CoinGecko on-chain data, with the window's change, high, low and total volume. Use when the user asks how a
  Solana token traded over a period, for its price history, highs and lows, or for candle data to draw or analyse. Not
  for explaining a move (why-moved).
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Charts

## Run it

```
python3 scripts/charts.py <mint address>
python3 scripts/charts.py DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 --timeframe 4h --limit 12
python3 scripts/charts.py DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 --timeframe 1d --limit 90 --json     # candles as JSON, to draw
```

Timeframes: `1m`, `5m`, `15m`, `1h` (default), `4h`, `12h`, `1d`. Up to 300 candles. Times are UTC.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
