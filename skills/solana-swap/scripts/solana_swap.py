#!/usr/bin/env python3
"""Solana Swap: a Jupiter swap, checked against CoinGecko's price, returned unsigned. Exit 0 pass, 3 flag, 6 block."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("input_mint")
p.add_argument("output_mint")
p.add_argument("amount", help="input amount in the token's smallest unit")
p.add_argument("--wallet", required=True, help="the wallet that will sign")
p.add_argument("--slippage", help="basis points, default 50")
p.add_argument("--max-gap", help="Price Guard limit in percent, default 2")
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("swap", {"inputMint": a.input_mint, "outputMint": a.output_mint, "amount": a.amount, "wallet": a.wallet, "slippageBps": a.slippage, "maxGapPct": a.max_gap}, "solana-swap")
g = r["guard"]
lines = [f"Price Guard: {g['verdict'].upper()}", g["reason"], ""]
if r.get("input"):
    lines += [f"Pay: {r['input']['amount']:g} {r['input']['symbol']}", f"Quote: {r['output']['quoted']:g} {r['output']['symbol']}", f"Minimum received: {fmt(r['minimumReceived'])} {r['output']['symbol']} at {r['slippageBps'] / 100:g}% slippage", f"Route: {r['route']}", ""]
lines += ["Figures"] + facts(r) + ["", r["note"]]
if r.get("transaction"):
    lines += ["", "Transaction (base64, unsigned):", r["transaction"]]
finish(r, lines, a.json)
sys.exit({"pass": 0, "flag": 3, "block": 6}[g["verdict"]])
