---
name: holders
description: >-
  Lists the top holders of a Solana token and how concentrated its supply is, from CoinGecko on-chain data: holder
  count, the share held by the top 10, by wallets 11 to 20 and 21 to 40, and each top wallet with its label, share and
  value. Use when the user asks who holds a Solana token, about whales, supply concentration or distribution. Not for
  EVM tokens.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Holder Map

## Run it

```
python3 scripts/holders.py <mint address>
python3 scripts/holders.py <mint address> --top 20
```

A labelled wallet (an exchange, a program) is not one person holding the supply: say what the label is when you quote it.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public market data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
