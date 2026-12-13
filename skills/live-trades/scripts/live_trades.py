#!/usr/bin/env python3
"""Live Trades: the latest trades of a Solana token."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("address", help="Solana mint address")
p.add_argument("--min-usd", type=float)
p.add_argument("--limit", type=int, default=20)
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("trades", {"address": a.address, "minUsd": a.min_usd, "limit": a.limit}, "live-trades")
lines = [f"{r['token']['name']} ({r['token']['symbol']}), trades in {r['pool']['name']} on {r['pool']['dex']} [{r['pool']['src']}]", ""] + facts(r) + ["", "Trades"]
lines += [f"- {x['at']} {x['kind']} {fmt(x['usd'], 'USD')} by {x['wallet']} [{x['src']}]\n  {x['url']}" for x in r["trades"]]
finish(r, lines, a.json)
