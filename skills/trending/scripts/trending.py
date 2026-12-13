#!/usr/bin/env python3
"""Trending Now: pools trending on Solana."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("--duration", default="1h", choices=["5m", "1h", "6h", "24h"])
p.add_argument("--limit", type=int, default=10)
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("trending", {"duration": a.duration, "limit": a.limit}, "trending")
lines = [f"Trending on Solana, last {r['duration']}", ""] + table(r["rows"], [("", "name", None), ("price", "priceUsd", "USD"), ("1h", "change1hPct", "%"), ("24h", "change24hPct", "%"), ("volume", "volume24hUsd", "USD"), ("liquidity", "liquidityUsd", "USD"), ("buyers", "buyers24h", None), ("mint", "token", None)])
finish(r, lines, a.json)
