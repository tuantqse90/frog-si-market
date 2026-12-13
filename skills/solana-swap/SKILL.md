---
name: solana-swap
description: >-
  Plans a token swap on Solana: gets a Jupiter quote, runs Price Guard on it against CoinGecko's on-chain price, shows
  amount, route, minimum received and the gap to market, and, unless the guard blocks it, returns the UNSIGNED
  transaction for the person's own wallet to sign and send. Use when the user wants to buy, sell or swap a Solana
  token or asks for a swap quote. Never signs and never holds a key. Not for EVM chains or bridging.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Solana Swap

## Run it

```
python3 scripts/solana_swap.py <input mint> <output mint> <amount in smallest unit> --wallet <wallet that will sign>
python3 scripts/solana_swap.py So11111111111111111111111111111111111111112 DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 100000000 --wallet <wallet> --slippage 100 --max-gap 1
```

## The order of things

1. Run the script. Show the user: what they pay, what the quote pays, the minimum received, the route, and the guard's
   verdict with the gap to market.
2. Wait for an explicit yes. A swap is never built into a signed transaction by this skill.
3. On yes, hand over the `Transaction` line (base64, unsigned) for their wallet to sign and send. It expires in about a
   minute: if they wait longer, run the script again.

Exit code 0 is pass, 3 is flag (tell the user why and ask), 6 is block (no transaction is returned: do not look for
another way to make the trade).

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
