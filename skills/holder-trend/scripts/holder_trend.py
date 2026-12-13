#!/usr/bin/env python3
"""Holder Trend: how a Solana token's holder count changed."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("address", help="Solana mint address")
p.add_argument("--days", default="7", choices=["7", "30", "max"])
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("holder-trend", {"address": a.address, "days": a.days}, "holder-trend")
lines = [f"Holders over {r['days']} days", ""] + facts(r) + ["", "Series"] + [f"- {x['at'][:10]}: {fmt(x['holders'])} [{x['src']}]" for x in r["series"]]
finish(r, lines, a.json)
