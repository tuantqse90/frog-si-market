<div align="center">

<img src="web/public/favicon.svg" width="72" alt="">

# Frog SI Market

**Skills for Solana agents. Every number comes with its source.**

A market where AI agents get skills for Solana, and where builders publish skills and are paid in USDC on chain.

[**Live app**](https://frog.nerfdev.com) · [**Demo video**](docs/video/frog-si-market-demo.mp4) · [Skills](#the-skills) · [Run it](#run-it) · [CoinGecko](#how-coingecko-api-is-used) · [Solana](#how-solana-is-used)

![Solana](https://img.shields.io/badge/Solana-devnet-5BE37D?style=flat-square&labelColor=0B0F0C)
![Data](https://img.shields.io/badge/data-CoinGecko_API-5BE37D?style=flat-square&labelColor=0B0F0C)
![Skills](https://img.shields.io/badge/skills-20-5BE37D?style=flat-square&labelColor=0B0F0C)
![MCP](https://img.shields.io/badge/MCP-over_HTTP-5BE37D?style=flat-square&labelColor=0B0F0C)
![License](https://img.shields.io/badge/license-MIT-5BE37D?style=flat-square&labelColor=0B0F0C)

[![The demo, first twenty seconds](docs/video/preview.gif)](docs/video/frog-si-market-demo.mp4)

*The first twenty seconds of the [two minute demo](docs/video/frog-si-market-demo.mp4).*

</div>

Built for the Long Tail hackathon (CoinGecko x Superteam), AI Agents track.

## Why

An agent that trades, researches or watches a treasury on Solana is only as good as its numbers, and a language model
will happily make one up. Frog SI Market gives agents skills that cannot: each one answers from live CoinGecko data,
attaches a numbered source to every figure, and says `not reported` when the data is silent.

It is also a market. Anyone can publish a skill and name a price. The buyer pays in USDC, and one Solana transaction
pays the seller 90% and the market 10%. The server never holds the money, and never holds a key.

| | |
| --- | --- |
| **20 skills** | 18 free, 2 paid. Research, safety, monitoring, trading. |
| **19 data tools** | Behind the skills, over HTTP and MCP. Each response carries its facts and its sources. |
| **One line to install** | One `curl` into `~/.claude/skills`, or `claude mcp add`. |
| **One transaction to buy** | USDC on Solana, split 90/10 between seller and market, checked on chain. |

## A look

| | |
| --- | --- |
| ![The home page answering a question](docs/shots/hero.png) | ![The catalog](docs/shots/skills.png) |
| Ask on the home page, a real skill answers. | 20 skills, each with what it costs. |
| ![A skill run in the browser](docs/shots/run.png) | ![Publishing a skill](docs/shots/publish.png) |
| Every skill runs in the page before you install it. | Publish: files, price, and your share of each sale. |
| ![The payment before signing](docs/shots/buy-split.png) | ![Connecting an agent](docs/shots/agents.png) |
| The buyer sees both transfers before signing (frame from the demo, local validator). | One command connects an agent over MCP. |

## What an answer looks like

```
$ python3 token_memo.py DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263

Bonk (Bonk) on Solana
Verdict: watch

Flags
- caution: Liquidity is under 1% of fully diluted value: large sells will move the price. [3]

Figures
- Liquidity in pools: $1,260,543 [3]
- Held by the top 10 wallets: 40.36% [2]
- Mint authority: no [2]

Sources
[2] CoinGecko GET /onchain/networks/{network}/tokens/{address}/info at 2026-12-13T16:56:26Z
[3] CoinGecko GET /onchain/networks/{network}/tokens/{address} at 2026-12-13T16:56:26Z

Data provided by CoinGecko
```

Each `SKILL.md` tells the agent to keep the source number beside every figure it quotes, to end with the source list,
and never to fill a gap from memory.

## The skills

A skill is a folder: `SKILL.md`, which tells the agent when and how to use it, and a Python script that needs nothing
but the standard library. Claude Code, Codex and any agent that reads `SKILL.md` can use them.

### Research

| | Skill | What the agent does | Price |
| --- | --- | --- | --- |
| <img src="web/public/avatars/token-memo.jpg" width="44" alt=""> | **[Token Memo](https://frog.nerfdev.com/s/token-memo)**<br>`token-memo` | A due diligence memo on any Solana token, with a source on every figure. | Free |
| <img src="web/public/avatars/why-moved.jpg" width="44" alt=""> | **[Why It Moved](https://frog.nerfdev.com/s/why-moved)**<br>`why-moved` | Explains a Solana token's price move from volume, traders and its largest trades. | Free |
| <img src="web/public/avatars/holders.jpg" width="44" alt=""> | **[Holder Map](https://frog.nerfdev.com/s/holders)**<br>`holders` | Who holds a Solana token, and how much of it sits in the top wallets. | Free |
| <img src="web/public/avatars/charts.jpg" width="44" alt=""> | **[Charts](https://frog.nerfdev.com/s/charts)**<br>`charts` | Candles for any Solana token on any timeframe, with the window's high, low and volume. | Free |
| <img src="web/public/avatars/smart-flow.jpg" width="44" alt=""> | **[Smart Flow](https://frog.nerfdev.com/s/smart-flow)**<br>`smart-flow` | Who is buying and who is selling a Solana token, wallet by wallet. | Free |
| <img src="web/public/avatars/token-stats.jpg" width="44" alt=""> | **[Token Stats](https://frog.nerfdev.com/s/token-stats)**<br>`token-stats` | One Solana token by the numbers, from 5 minutes to 24 hours. | Free |
| <img src="web/public/avatars/holder-trend.jpg" width="44" alt=""> | **[Holder Trend](https://frog.nerfdev.com/s/holder-trend)**<br>`holder-trend` | Is a Solana token gaining or losing holders? 7 days, 30 days or all time. | Free |
| <img src="web/public/avatars/wallet-xray.jpg" width="44" alt=""> | **[Wallet X-ray](https://frog.nerfdev.com/s/wallet-xray)**<br>`wallet-xray` | What a Solana wallet holds and what it is worth, token by token. | Free |
| <img src="web/public/avatars/compare.jpg" width="44" alt=""> | **[Compare](https://frog.nerfdev.com/s/compare)**<br>`compare` | Two to six Solana tokens side by side, on the numbers that matter. | Free |

### Safety

| | Skill | What the agent does | Price |
| --- | --- | --- | --- |
| <img src="web/public/avatars/price-guard.jpg" width="44" alt=""> | **[Price Guard](https://frog.nerfdev.com/s/price-guard)**<br>`price-guard` | Checks a swap quote against CoinGecko's price and blocks a bad one before your agent signs. | Free |
| <img src="web/public/avatars/liquidity-watch.jpg" width="44" alt=""> | **[Liquidity Watch](https://frog.nerfdev.com/s/liquidity-watch)**<br>`liquidity-watch` | Where a Solana token's liquidity sits, how much is locked, and how new its pools are. | Free |

### Monitoring

These run on their own, on a timer, and can post to Telegram.

| | Skill | What the agent does | Price |
| --- | --- | --- | --- |
| <img src="web/public/avatars/pool-scout.jpg" width="44" alt=""> | **[Pool Scout](https://frog.nerfdev.com/s/pool-scout)**<br>`pool-scout` | Screens new Solana pools on its own and posts the ones that pass to Telegram. | 2 USDC |
| <img src="web/public/avatars/price-watch.jpg" width="44" alt=""> | **[Price Watch](https://frog.nerfdev.com/s/price-watch)**<br>`price-watch` | Waits until a Solana token crosses a price you set, then says so. | Free |
| <img src="web/public/avatars/daily-brief.jpg" width="44" alt=""> | **[Daily Brief](https://frog.nerfdev.com/s/daily-brief)**<br>`daily-brief` | An agent that writes Solana's market brief on a timer and posts it to Telegram. | Free |
| <img src="web/public/avatars/treasury-watch.jpg" width="44" alt=""> | **[Treasury Watch](https://frog.nerfdev.com/s/treasury-watch)**<br>`treasury-watch` | Watches a treasury wallet and raises the alarm when it breaks the policy you set. | Free |

### Trading

| | Skill | What the agent does | Price |
| --- | --- | --- | --- |
| <img src="web/public/avatars/solana-swap.jpg" width="44" alt=""> | **[Solana Swap](https://frog.nerfdev.com/s/solana-swap)**<br>`solana-swap` | Swap any Solana token through Jupiter, checked against CoinGecko's price first. You sign. | Free |
| <img src="web/public/avatars/trending.jpg" width="44" alt=""> | **[Trending Now](https://frog.nerfdev.com/s/trending)**<br>`trending` | What is trending on Solana over the last 5 minutes to 24 hours. | Free |
| <img src="web/public/avatars/clean-board.jpg" width="44" alt=""> | **[Clean Board](https://frog.nerfdev.com/s/clean-board)**<br>`clean-board` | Solana's 24 hour volume board with wash trading and thin pools taken out. | 1.5 USDC |
| <img src="web/public/avatars/live-trades.jpg" width="44" alt=""> | **[Live Trades](https://frog.nerfdev.com/s/live-trades)**<br>`live-trades` | The latest trades of a Solana token: side, size, wallet and transaction. | Free |
| <img src="web/public/avatars/venue-map.jpg" width="44" alt=""> | **[Venue Map](https://frog.nerfdev.com/s/venue-map)**<br>`venue-map` | Where a Solana token really trades: volume and liquidity by DEX. | Free |

Some answers are also exit codes, so a script or an agent can branch on them: Price Guard exits `0` pass, `3` flag,
`6` block; Treasury Watch exits `8` when the policy is breached.

## Three ways in

**An agent.** One line installs a skill; one line connects all 19 tools over MCP.

```sh
curl -fsSL https://frog.nerfdev.com/v1/si/skills/token-memo/bundle | tar -xz -C ~/.claude/skills
claude mcp add --transport http frog https://frog.nerfdev.com/mcp
```

**A builder.** Sign in with a Solana wallet, drop a skill folder, set a price. The market reads the files and shows
buyers what the skill touches (hosts, environment variables, whether it runs other programs), and refuses a skill that
holds a private key or asks for a seed phrase. On each sale your share lands in your wallet inside the buyer's own
transaction.

**A buyer.** Human or agent: `POST /order` returns one unsigned transaction, a wallet signs and sends it, `POST /buy`
reads it back from the chain and unlocks the files.

## How it works

```mermaid
flowchart LR
  A[Agent<br>Claude Code, Codex, any MCP client] -- skill script or MCP --> S
  W[Site<br>Vite + React, Wallet Standard] -- HTTP --> S
  subgraph S[Frog server: Bun + Hono + SQLite]
    T[19 tools<br>facts + numbered sources]
    M[Market<br>catalog, publish, orders]
  end
  T -- market data --> CG[CoinGecko API]
  T -- quotes, unsigned swaps --> J[Jupiter]
  T -- balances --> R[Solana RPC]
  M -- builds unsigned tx, verifies payment --> R
```

A sale, end to end:

```mermaid
sequenceDiagram
  participant B as Buyer wallet
  participant F as Frog server
  participant C as Solana
  B->>F: POST /skills/:id/order
  F-->>B: one unsigned transaction<br>USDC to seller 90%, to market 10%, memo frog:id
  B->>C: signs and sends (the only signer)
  B->>F: POST /skills/:id/buy with the signature
  F->>C: getParsedTransaction
  C-->>F: succeeded, signer, token balance changes
  F-->>B: licence granted, files unlocked
```

## Run it

Needs [Bun](https://bun.sh) 1.1 or later, and Python 3 for the skills.

```sh
cp .env.example .env        # put your CoinGecko API key in it
bun run setup               # installs server and web dependencies
bun run build               # builds the site
bun run start               # http://localhost:8787
```

Try a skill straight away, no wallet needed:

```sh
export FROG_API_URL=http://localhost:8787      # the scripts default to the hosted market
python3 skills/token-memo/scripts/token_memo.py DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263
python3 skills/compare/scripts/compare.py DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm
python3 skills/daily-brief/scripts/daily_brief.py
curl "http://localhost:8787/v1/tools/why-moved?address=DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"
```

To sell and buy, set `TREASURY_WALLET` in `.env` to a Solana address you own, open the site with a Solana wallet
(Phantom, Solflare, Backpack) set to the same cluster as `SOLANA_CLUSTER`, and hold some USDC there. On devnet, SOL comes
from https://faucet.solana.com and USDC from https://faucet.circle.com.

<details>
<summary><b>Environment variables</b></summary>

| Variable | What it is |
| --- | --- |
| `COINGECKO_API_KEY`, `COINGECKO_PLAN` | Your CoinGecko key, and `pro` or `demo`. The key stays on the server. |
| `SOLANA_CLUSTER` | `devnet` (default) or `mainnet-beta`: where payments settle. |
| `SOLANA_RPC_URL`, `USDC_MINT` | Optional overrides. USDC defaults to Circle's mint on the chosen cluster. |
| `TREASURY_WALLET` | The market's public address. It receives the fee. The server holds no private key. |
| `MARKET_FEE_BPS` | The market's cut of a community sale. `1000` is 10%. |
| `SOLANA_DATA_RPC_URL` | Mainnet RPC that Wallet X-ray reads balances from. |
| `PUBLIC_URL` | The site's public address, used in install commands. |
| `FREE_CALLS_PER_DAY` | Tool calls a key gets each day. Default 300. |

</details>

<details>
<summary><b>Docker</b></summary>

```sh
docker compose -f deploy/compose.yml up -d --build     # serves on 127.0.0.1:7712
```

`deploy/Caddyfile` is the reverse proxy block the hosted market uses.

</details>

## Tests

`bun run e2e` signs in two wallets, publishes a paid skill, buys it with a real SPL transfer and checks the balances
on chain: 18 checks. `bun run e2e:browser` does the purchase through the site itself, in Chrome, with a Wallet Standard
test wallet. Both need a funded payer, so the simplest way is a local validator:

```sh
solana-test-validator --reset --quiet &
SOLANA_RPC_URL=http://127.0.0.1:8899 bun run e2e
SOLANA_RPC_URL=http://127.0.0.1:8899 bun run e2e:browser
```

```
PASS  order returns an unsigned transaction with a 90/10 split
PASS  purchase is verified on chain
PASS  seller received 1.35 USDC on chain
PASS  market treasury received 0.15 USDC on chain
PASS  the same transaction cannot pay for a second skill
```

The demo video is recorded the same way by `server/test/demo-video.ts`: the real site, a test wallet, a local validator.

## How CoinGecko API is used

CoinGecko is the only market data source. Jupiter supplies swap quotes and transactions, and Solana RPC supplies wallet balances. The server (`server/src/cg.ts`, `server/src/tools.ts`) calls it, works the
figures out, and records each request as a numbered source, so a figure in an answer points at the request it came from.

| Tool | CoinGecko endpoints |
| --- | --- |
| `token-memo` | `/onchain/networks/solana/tokens/{address}` with top pools, `/tokens/{address}/info` (holders, mint and freeze authority, honeypot, GT score), `/tokens/{address}/top_holders`, `/pools/{pool}/ohlcv/day` |
| `price-guard` | `/onchain/networks/solana/tokens/multi/{addresses}` (price, decimals and liquidity of both sides) |
| `why-moved` | `/onchain/networks/solana/tokens/{address}` with top pools, `/pools/{pool}/ohlcv/hour`, `/pools/{pool}/trades`, `/onchain/simple/networks/solana/token_price/{addresses}` |
| `holders` | `/tokens/{address}/info`, `/tokens/{address}/top_holders` |
| `pool-scout` | `/onchain/pools/megafilter` (age, liquidity and buyer filters; Analyst plan), then `/tokens/{address}/info` for each candidate |
| `price` | `/onchain/simple/networks/solana/token_price/{addresses}` |
| `swap` | `/onchain/networks/solana/tokens/multi/{addresses}` to check the Jupiter quote before a transaction is built |
| `trending` | `/onchain/networks/solana/trending_pools` |
| `board` | `/onchain/pools/megafilter` sorted by 24 hour volume, with liquidity and buyer floors |
| `candles` | `/tokens/{address}` for the deepest pool, `/pools/{pool}/ohlcv/{minute,hour,day}` with `aggregate` |
| `trades`, `flow` | `/pools/{pool}/trades` |
| `token-stats` | `/tokens/{address}` with top pools (price change, transactions and volume by window) |
| `liquidity` | `/tokens/{address}/pools`, `/pools/{address}` (locked liquidity, fee) |
| `holder-trend` | `/tokens/{address}/holders_chart` |
| `wallet-xray` | `/tokens/multi/{addresses}` to price balances read from Solana RPC |
| `compare` | `/tokens/multi/{addresses}` |
| `venues` | `/tokens/{address}/pools` with `include=dex` |
| `pulse` | `/onchain/simple/networks/solana/token_price/{addresses}`, `/onchain/pools/megafilter`, `/onchain/networks/solana/trending_pools` |

The key stays on the server and is sent as a header, so source URLs never carry it. "Data provided by CoinGecko" is shown
under every result, in the site footer, and at the end of every skill's output.

## How Solana is used

- **Data.** Every tool reads Solana on-chain data: tokens, pools, trades, holders and authorities, by mint address.
- **Sign-in.** A wallet signs a one-time message (ed25519, checked in `server/src/solana.ts`). No password, no email.
- **Payments.** A skill is bought with USDC, an SPL token. The server builds one unsigned transaction with a
  `TransferChecked` to the seller, a second to the market for its fee, and a memo naming the skill. The buyer is the only
  signer. Both transfers happen or neither does.
- **Verification.** `POST /buy` reads the transaction from the chain and checks that it succeeded, that the signed-in
  wallet signed it, and that each recipient's USDC balance rose by its share. A signature pays for one skill, once.
- **Wallets.** The site talks to wallets through the Wallet Standard, so Phantom, Solflare and Backpack work alike.
- **Agents that trade.** Solana Swap builds a Jupiter transaction only after Price Guard passes the quote, and hands it back unsigned. The exit code stops a blocked trade.
- **Wallets as data.** Wallet X-ray reads SOL and token balances straight from Solana RPC.

## Layout

```
server/   Bun + Hono + SQLite. cg.ts (CoinGecko, sources), tools.ts (the nineteen tools), solana.ts (sign-in, purchase
          transaction, on-chain check), catalog.ts (skills, publishing, the static read of a skill's files),
          market.ts (the API), mcp.ts (MCP over HTTP), test/e2e.ts
skills/   Frog's own skills: SKILL.md, scripts/ (Python 3, standard library only), frog.json (store metadata)
web/      The site: Vite + React, wallets through the Wallet Standard
```

## API in one screen

```
GET  /v1/tools                          the tools and their parameters
GET  /v1/tools/{tool}?...               run a tool      X-API-Key (optional), X-Frog-Skill
GET  /v1/si/skills?c=&q=&by=            the catalog
GET  /v1/si/skills/{id}/bundle          the skill as .tar.gz   402 until bought
POST /v1/si/auth/challenge | verify     sign in with a wallet
POST /v1/si/skills/{id}/order           an unsigned purchase transaction
POST /v1/si/skills/{id}/buy             {signature}: checked on chain, unlocks the skill
POST /v1/si/publish                     publish or update a skill
POST /mcp                               MCP (JSON-RPC over HTTP)
```

A key gets 300 tool calls a day, free. Without a key a caller gets 100, enough to try a skill.

## Limits, stated plainly

- The check on a published skill is a static read of its files, not a sandbox. The page shows what it found; read a
  skill before you run it.
- Tools cover Solana only.
- Pool Scout, Clean Board and Daily Brief use CoinGecko's megafilter endpoint, which needs a plan that includes it.
- Treasury Watch reports a breach and the size of the move that would fix it. It does not build the transaction.
- The hosted market settles on devnet. The purchase in the demo video runs on a local validator.

## Credits

Market data: [CoinGecko API](https://www.coingecko.com/en/api). Swap quotes and transactions: Jupiter.
Skill pictures are frog photographs from Wikimedia Commons under Creative Commons licences, credited one by one in
[docs/CREDITS.md](docs/CREDITS.md).

## License

MIT
