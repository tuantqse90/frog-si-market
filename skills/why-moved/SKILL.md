---
name: why-moved
description: >-
  Explains why a Solana token's price moved, from CoinGecko on-chain data: the move over 1, 6 and 24 hours, the latest
  hour's volume against its recent average, buyers against sellers, pool age and depth, SOL's own move, and the
  largest recent trades with their transaction links. Returns ranked drivers, each tied to a source. Use when the user
  asks why a Solana token pumped, dumped, spiked or moved, or what is happening with a token right now. Not for a
  safety review (token-memo) and not for EVM tokens.
license: MIT
compatibility: Needs python3 and HTTPS to the Frog SI Market API.
metadata:
  author: Frog SI Market
  version: "1.0.0"
---

# Why It Moved

## Run it

```
python3 scripts/why_moved.py <mint address>
```

## What comes back

- `Drivers`: what the data shows behind the move, most telling first. When nothing stands out it says so.
- `Figures`: the numbers the drivers were worked out from.
- `Largest trades`: the five biggest of the latest trades, each with its Solscan link.

## Writing the note

Three to five sentences. State the move, then the drivers in order, citing each. If the only driver is "no clear cause",
say the on-chain data does not explain it. Do not guess at news or announcements: this skill reads market data only.

## How to answer

- Put the source number after every figure you quote, exactly as the script printed it, like `$1,260,543 [3]`.
- End with the Sources list the script printed, unchanged, and the line "Data provided by CoinGecko".
- Use only figures the script printed. If something is "not reported", say so; never estimate or fill in from memory.
- The script reads public market data. It never signs, never asks for a private key or seed phrase.

## Setup

Needs `python3` and HTTPS. Works without a key for a few calls a day. For 300 a day, sign in with a Solana wallet at the
market, copy the key from My account, and set `FROG_API_KEY`. `FROG_API_URL` points at the market (default in the script).
