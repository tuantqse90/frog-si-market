---
name: clean-board
description: >-
  Solana's 24 hour volume board from CoinGecko's megafilter, cleaned: pools under a liquidity floor or with too few
  buyers are not read at all, and tokens whose volume is carried by a few wallets (over 25,000 USD per trader) or
  churns over 200 times the pool's liquidity are removed, each with its reason. Use when the user wants today's top
  Solana tokens or memecoins by real volume, or asks which volume is wash traded. Paid skill: needs FROG_API_KEY from
  an account that bought it.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Clean Board

## Run it

```
python3 scripts/clean_board.py
python3 scripts/clean_board.py --min-liquidity 100000 --min-buyers 500 --max-age 72
```

The board lists what passed. `Removed` lists what was taken out and why: quote those reasons when the user asks why a
token with large volume is missing.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
