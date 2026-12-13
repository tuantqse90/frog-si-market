#!/usr/bin/env python3
"""Token Stats: a Solana token window by window."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("address", help="Solana mint address")
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("token-stats", {"address": a.address}, "token-stats")
cols = [("", "window", None), ("price", "changePct", "%"), ("volume", "volumeUsd", "USD"), ("buys", "buys", None), ("sells", "sells", None), ("buyers", "buyers", None), ("sellers", "sellers", None)]
lines = [f"{r['token']['name']} ({r['token']['symbol']}), deepest pool {r['pool']['name']} on {r['pool']['dex']} [{r['pool']['src']}]", ""] + facts(r) + ["", r["windowsNote"]] + table(r["windows"], cols)
finish(r, lines, a.json)
