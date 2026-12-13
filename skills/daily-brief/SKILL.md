---
name: daily-brief
description: >-
  An agent that writes a brief of Solana's market from CoinGecko on-chain data: SOL's price and day, the volume of the
  busiest pools and how many are up, which venues carry the volume, the busiest tokens and what is trending. Runs
  once, or by itself on a timer with --every, and can post each brief to Telegram. Use when the user asks how Solana's
  market is doing, for a market summary or overview, or for a scheduled daily brief.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Daily Brief

## Run it

```
python3 scripts/daily_brief.py                              # one brief, printed
python3 scripts/daily_brief.py --every 86400 --telegram     # one a day, posted
```

`--telegram` needs `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`. `--every` is in seconds, at least 900.

## Writing the brief

Five lines at most: SOL, breadth (how many of the busiest pools are up), the venue carrying the volume, the two busiest
tokens, the top trending one. Trending is attention, not a recommendation.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
