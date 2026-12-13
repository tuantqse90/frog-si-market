#!/usr/bin/env python3
"""Clean Board: Solana's 24 hour board with wash volume and thin pools removed."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("--min-liquidity", type=float)
p.add_argument("--min-buyers", type=int)
p.add_argument("--max-age", type=float, help="only pools younger than this many hours")
p.add_argument("--limit", type=int, default=10)
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("board", {"minLiquidityUsd": a.min_liquidity, "minBuyers": a.min_buyers, "maxAgeHours": a.max_age, "limit": a.limit}, "clean-board")
lines = ["Solana, 24 hours, cleaned", ""] + table(r["rows"], [("", "name", None), ("price", "priceUsd", "USD"), ("1h", "change1hPct", "%"), ("24h", "change24hPct", "%"), ("volume", "volume24hUsd", "USD"), ("liquidity", "liquidityUsd", "USD"), ("buyers", "buyers24h", None), ("mint", "token", None)] + [("volume per trader", "volumePerTraderUsd", "USD")])
if r["removed"]:
    lines += ["", "Removed"] + [f"- {d['name']} ({fmt(d['volume24hUsd'], 'USD')} volume): " + " ".join(f"{x['text']} [{x['src']}]" for x in d["reasons"]) for d in r["removed"]]
finish(r, lines, a.json)
