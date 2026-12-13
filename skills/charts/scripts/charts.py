#!/usr/bin/env python3
"""Charts: candles of a Solana token's deepest pool."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("address", help="Solana mint address")
p.add_argument("--timeframe", default="1h", choices=["1m", "5m", "15m", "1h", "4h", "12h", "1d"])
p.add_argument("--limit", type=int, default=48)
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("candles", {"address": a.address, "timeframe": a.timeframe, "limit": a.limit}, "charts")
s = r["candlesSrc"]
lines = [f"{r['token']['name']} ({r['token']['symbol']}), {r['timeframe']} candles from {r['pool']['name']} on {r['pool']['dex']} [{r['pool']['src']}]", "", "Window"] + facts(r) + ["", "Candles (UTC: open, high, low, close, volume)"]
lines += [f"- {c['t'][:16]}: {c['o']:.6g}, {c['h']:.6g}, {c['l']:.6g}, {c['c']:.6g}, {fmt(c['v'], 'USD')} [{s}]" for c in r["candles"][-40:]]
finish(r, lines, a.json)
