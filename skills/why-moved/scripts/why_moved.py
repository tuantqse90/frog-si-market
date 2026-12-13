#!/usr/bin/env python3
"""Why It Moved: what the on-chain data shows behind a Solana token's price move."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, tool  # noqa: E402

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("address", help="Solana mint address")
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("why-moved", {"address": a.address}, "why-moved")
t, pool = r["token"], r["pool"]
lines = [f"{t['name']} ({t['symbol']}) at {fmt(t['priceUsd'], 'USD')}, deepest pool {pool['name']} on {pool['dex']} [{pool['src']}]", "", "Drivers"]
lines += [f"- {d['text']} [{d['src']}]" for d in r["drivers"]]
lines += ["", "Figures"] + facts(r)
if r.get("bigTrades"):
    lines += ["", "Largest trades"] + [f"- {x['kind']} {fmt(x['usd'], 'USD')} at {x['at']} by {x['wallet']} [{x['src']}]\n  {x['url']}" for x in r["bigTrades"]]
finish(r, lines, a.json)
