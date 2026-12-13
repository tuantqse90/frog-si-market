#!/usr/bin/env python3
"""Venue Map: a Solana token's volume and liquidity by DEX."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, sources, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("address", help="Solana mint address")
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("venues", {"address": a.address}, "venue-map")
cols = [("", "venue", None), ("volume", "volume24hUsd", "USD"), ("share", "volumeSharePct", "%"), ("liquidity", "liquidityUsd", "USD"), ("share", "liquiditySharePct", "%"), ("pools", "pools", None)]
lines = ["Venues"] + facts(r) + ["", "By venue"] + table(r["venues"], cols) + ["", "Busiest pools"]
lines += [f"- {x['name']} on {x['dex']}: {fmt(x['volume24hUsd'], 'USD')} volume, {fmt(x['liquidityUsd'], 'USD')} liquidity [{x['src']}]" for x in r["pools"]]
finish(r, lines, a.json)
