---
name: treasury-watch
description: >-
  An agent that checks a Solana treasury wallet (a DAO, a Squads multisig vault, a startup) against a policy: the most
  any single token may be of the treasury, and the least it must hold in stablecoins. Balances are read from the chain
  and valued at CoinGecko's on-chain prices; it reports each breach with the figures behind it, exits with code 8 on a
  breach, and can keep watching on a timer and post breaches to Telegram. Use when the user wants a treasury or wallet
  monitored for concentration, stablecoin runway or exposure limits. Read only: it never signs or moves funds.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Treasury Watch

## Run it

```
python3 scripts/treasury_watch.py <wallet> --max-token-share 40 --min-stable 100000
python3 scripts/treasury_watch.py <wallet> --max-token-share 40 --min-stable 100000 --every 3600 --telegram
```

- `--max-token-share`: the most one non-stablecoin token may be of the priced treasury, in percent.
- `--min-stable`: the least the wallet must hold in USDC, USDT, PYUSD and USDS, in USD.
- `--every`: check again every N seconds (at least 300). With `--telegram` it posts only when a breach appears or clears.

Exit code 0 means inside the policy, 8 means a breach. For a Squads multisig pass the vault address, not the multisig
account. When a rule is breached, state the figure, the limit and the source, and suggest the size of the move that
would bring it back inside: do not build or sign a transaction.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
