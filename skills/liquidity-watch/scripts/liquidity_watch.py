#!/usr/bin/env python3
"""Liquidity Watch: where a Solana token's liquidity sits and how much is locked."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("address", help="Solana mint address")
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("liquidity", {"address": a.address}, "liquidity-watch")
lines = ["Liquidity", ""] + facts(r) + ["", "Pools"]
lines += [f"- {x['name']} on {x['dex']}: {fmt(x['liquidityUsd'], 'USD')} ({fmt(x['sharePct'], '%')}), locked {fmt(x['lockedPct'], '%')}, {fmt(x['ageHours'])} hours old [{x['detailSrc'] or x['src']}]" for x in r["pools"]]
finish(r, lines, a.json)
