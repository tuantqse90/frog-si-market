#!/usr/bin/env python3
"""Daily Brief: Solana's market in one brief, once or on a timer, to Telegram if asked."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, sources, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
import time  # noqa: E402

p.add_argument("--every", type=int, metavar="SECONDS", help="write a brief every SECONDS (at least 900)")
p.add_argument("--telegram", action="store_true")
p.add_argument("--json", action="store_true")
a = p.parse_args()


def telegram(text):
    import urllib.parse
    import urllib.request
    token, chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if not token or not chat:
        print("Error: --telegram needs TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID.", file=sys.stderr)
        sys.exit(2)
    data = urllib.parse.urlencode({"chat_id": chat, "text": text[:4000], "disable_web_page_preview": "true"}).encode()
    try:
        urllib.request.urlopen(urllib.request.Request(f"https://api.telegram.org/bot{token}/sendMessage", data=data), timeout=20).read()
    except Exception as e:  # a failed post must not stop the watcher
        print(f"Telegram post failed: {e}", file=sys.stderr)


ROW = [("", "name", None), ("24h", "change24hPct", "%"), ("volume", "volume24hUsd", "USD"), ("liquidity", "liquidityUsd", "USD"), ("mint", "token", None)]


def once():
    r = tool("pulse", {}, "daily-brief")
    lines = [f"Solana brief, {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}", ""] + facts(r)
    lines += ["", "Venues"] + table(r["venues"], [("", "venue", None), ("volume", "volume24hUsd", "USD"), ("share", "volumeSharePct", "%")])
    lines += ["", "Busiest"] + table(r["busiest"], ROW) + ["", "Trending"] + table(r["trending"], ROW)
    finish(r, lines, a.json)
    if a.telegram:
        telegram("\n".join(lines + ["", "Data provided by CoinGecko"]))


if a.every:
    while True:
        once()
        time.sleep(max(900, a.every))
else:
    once()
