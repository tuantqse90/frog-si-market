#!/usr/bin/env python3
"""Holder Map: top holders of a Solana token and how concentrated supply is."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, tool  # noqa: E402

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("address", help="Solana mint address")
p.add_argument("--top", type=int, default=10)
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("holders", {"address": a.address}, "holders")
lines = [f"{r['token']['name']} ({r['token']['symbol']}) holders", "", "Concentration"] + facts(r) + ["", "Top wallets"]
lines += [f"- {h['rank']}. {h['address']}{' (' + h['label'] + ')' if h['label'] else ''}: {fmt(h['pct'], '%')}, {fmt(h['valueUsd'], 'USD')} [{h['src']}]" for h in r["holders"][: a.top]]
finish(r, lines, a.json)
