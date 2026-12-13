#!/usr/bin/env python3
"""Pool Scout: screen new Solana pools, report the ones that pass and why the rest were dropped."""
import argparse
import json
import os
import sys
import time
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import fmt, sources, tool  # noqa: E402

SEEN = os.path.expanduser("~/.frog/pool-scout-seen.json")

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("--min-liquidity", type=float)
p.add_argument("--min-age", type=float)
p.add_argument("--max-age", type=float)
p.add_argument("--max-top10", type=float)
p.add_argument("--min-buyers", type=int)
p.add_argument("--limit", type=int, default=5)
p.add_argument("--watch", type=int, metavar="SECONDS", help="run again every SECONDS (at least 300) and report new pools only")
p.add_argument("--telegram", action="store_true", help="post each brief to Telegram")
p.add_argument("--json", action="store_true")
a = p.parse_args()


def brief(r, kept):
    lines = [f"Pool Scout: {len(kept)} of {r['screened']} new Solana pools passed"]
    for k in kept:
        lines += ["", f"{k['name']} ({k['ageHours']} hours old) [{k['src']}]", f"  Liquidity {fmt(k['liquidityUsd'], 'USD')}, 24h volume {fmt(k['volume24hUsd'], 'USD')}, {k['buyers24h']} buyers [{k['src']}]",
                  f"  {fmt(k['holders'])} holders, top 10 hold {fmt(k['top10Pct'], '%')}, mint authority {k['mintAuthority']}, freeze authority {k['freezeAuthority']} [{k['infoSrc']}]",
                  f"  Token {k['token']}", f"  {k['url']}"]
    if r["dropped"]:
        lines += ["", "Dropped"] + [f"- {d['name']}: " + " ".join(f"{x['text']} [{x['src']}]" for x in d["reasons"]) for d in r["dropped"]]
    return lines


def telegram(text):
    token, chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if not token or not chat:
        print("Error: --telegram needs TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID.", file=sys.stderr)
        sys.exit(2)
    data = urllib.parse.urlencode({"chat_id": chat, "text": text[:4000], "disable_web_page_preview": "true"}).encode()
    try:
        urllib.request.urlopen(urllib.request.Request(f"https://api.telegram.org/bot{token}/sendMessage", data=data), timeout=20).read()
    except Exception as e:  # a failed post must not stop the watcher
        print(f"Telegram post failed: {e}", file=sys.stderr)


def once(only_new):
    r = tool("pool-scout", {"minLiquidityUsd": a.min_liquidity, "minAgeHours": a.min_age, "maxAgeHours": a.max_age, "maxTop10Pct": a.max_top10, "minBuyers": a.min_buyers, "limit": a.limit}, "pool-scout")
    kept = r["kept"]
    if only_new:
        try:
            seen = set(json.load(open(SEEN)))
        except Exception:
            seen = set()
        kept = [k for k in kept if k["pool"] not in seen]
        if not kept:
            print(f"{time.strftime('%H:%M')} nothing new passed ({r['screened']} screened)", file=sys.stderr)
            return
        os.makedirs(os.path.dirname(SEEN), exist_ok=True)
        json.dump(sorted(seen | {k["pool"] for k in kept})[-2000:], open(SEEN, "w"))
    if a.json:
        print(json.dumps({**r, "kept": kept}, indent=1))
        return
    text = "\n".join(brief(r, kept) + sources(r))
    print(text)
    if a.telegram:
        telegram("\n".join(brief({**r, "dropped": []}, kept) + ["", "Passing the screen is not a recommendation.", "Data provided by CoinGecko"]))


if a.watch:
    while True:
        once(True)
        time.sleep(max(300, a.watch))
else:
    once(False)
