#!/usr/bin/env python3
"""Price Guard: check a Solana swap quote against CoinGecko's on-chain price. Exit 0 pass, 3 flag, 6 block."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, tool  # noqa: E402

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("input_mint")
p.add_argument("output_mint")
p.add_argument("amount", help="input amount in the token's smallest unit")
p.add_argument("--out", help="quoted output in the smallest unit; left out, Jupiter is asked for a quote")
p.add_argument("--max-gap", help="limit in percent, default 2")
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("price-guard", {"inputMint": a.input_mint, "outputMint": a.output_mint, "amount": a.amount, "outAmount": a.out, "maxGapPct": a.max_gap}, "price-guard")
lines = [f"Verdict: {r['verdict'].upper()}", r["reason"]]
if r.get("input"):
    lines += ["", f"Swap: {r['input']['amount']:g} {r['input']['symbol']} to {r['output']['symbol']}" + (f" via {r['route']}" if r.get("route") else "")]
lines += ["", "Figures"] + facts(r)
finish(r, lines, a.json)
sys.exit({"pass": 0, "flag": 3, "block": 6}[r["verdict"]])
