---
name: pool-scout
description: >-
  An agent that screens new Solana pools with CoinGecko's megafilter and token data, drops the obvious risks (live
  mint or freeze authority, unknown authorities, honeypot flag, under 100 holders, supply concentrated in the top 10,
  thin liquidity, few buyers) and reports the pools that pass with the reason for every one it dropped. Runs once, or
  on a timer with --watch, and can post each brief to Telegram by itself. Use when the user wants new Solana pools or
  launches screened, a daily brief of new tokens, or an alert bot for new pools. Paid skill: needs FROG_API_KEY from
  an account that bought it.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Pool Scout

## Run it

```
python3 scripts/pool_scout.py                       # one brief, printed
python3 scripts/pool_scout.py --watch 3600          # a brief every hour, new pools only
python3 scripts/pool_scout.py --watch 3600 --telegram
python3 scripts/pool_scout.py --min-liquidity 50000 --max-age 12 --max-top10 40 --min-buyers 100
```

`--telegram` needs `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in the environment. With `--watch` the script remembers the
pools it already reported in `~/.frog/pool-scout-seen.json` and stays quiet when nothing new passes.

## The rules

A pool is screened when it is between `--min-age` (default 1) and `--max-age` (default 24) hours old, holds at least
`--min-liquidity` (default 20,000 USD) and had at least `--min-buyers` (default 50) buyers in 24 hours. Its token is then
dropped when mint authority or freeze authority is live or not reported, it is flagged as a honeypot, it has under 100
holders, or the top 10 wallets hold over `--max-top10` percent (default 60).

Passing the screen means none of these rules fired. It is not a recommendation: say so when you report.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public market data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
