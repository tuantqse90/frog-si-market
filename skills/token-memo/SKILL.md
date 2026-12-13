---
name: token-memo
description: >-
  Writes a due diligence memo on a Solana token from CoinGecko on-chain data: price, market cap, FDV, pool liquidity,
  holder count and concentration, mint and freeze authority, honeypot flag, the deepest pools and 30 days of price,
  with risk flags and a verdict. Every figure carries the number of the CoinGecko request it came from. Use when the
  user asks whether a Solana token is safe, wants research, due diligence or a memo on a token, or gives a Solana mint
  address and asks what it is. Not for EVM tokens, and not for explaining a price move (why-moved).
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Token Memo

One call gathers what an analyst checks first on a Solana token and turns it into flags and a verdict.

## Run it

```
python3 scripts/token_memo.py <mint address>
python3 scripts/token_memo.py DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 --json
```

The token must be given as its mint address. If the user gives a ticker, find the mint first and confirm it with them:
tickers are not unique on Solana.

## What comes back

- `Verdict`: `clean` (no flag), `watch` (one caution), `caution` (two or more), `danger` (mint or freeze authority live,
  or a honeypot flag).
- `Flags`: each with the rule that raised it and its source.
- `Figures`: market, liquidity, holders, authorities, 30 day change and deepest fall from a peak.
- `Pools` and `Top holders`.

## Writing the memo

Lead with the verdict in one sentence, then the flags, then three short sections: Market, Liquidity, Holders and
control. Keep it under 250 words. A flag is a fact about the data, not advice: do not tell the user to buy or sell.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public market data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
