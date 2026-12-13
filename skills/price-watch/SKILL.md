---
name: price-watch
description: >-
  Live price, market cap, 24 hour volume and change for up to 30 Solana tokens at once from CoinGecko on-chain data,
  or a watcher that waits until one token crosses a level and then reports it, on its own. Use when the user asks for
  the price of Solana tokens, or to be told when a token goes above or below a price. The watcher exits 0 when the
  level is crossed and 7 when the time limit passes first.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Price Watch

## Run it

```
python3 scripts/price_watch.py <mint> [<mint> ...]                 # prices now
python3 scripts/price_watch.py DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 --above 0.000002                # wait, then report
python3 scripts/price_watch.py DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 --below 0.0000015 --every 60 --for 3600
```

`--every` is the seconds between checks (at least 30, default 60). `--for` is how long to wait in seconds (default one
hour). Each check is one call against the daily allowance.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
