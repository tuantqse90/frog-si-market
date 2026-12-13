#!/usr/bin/env python3
"""Compare: Solana tokens side by side."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, sources, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("address", nargs="+", help="2 to 6 Solana mint addresses")
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("compare", {"addresses": ",".join(a.address)}, "compare")
cols = [("", "symbol", None), ("price", "priceUsd", "USD"), ("market cap", "marketCapUsd", "USD"), ("FDV", "fdvUsd", "USD"), ("liquidity", "liquidityUsd", "USD"), ("24h volume", "volume24hUsd", "USD"), ("liquidity to FDV", "liquidityToFdvPct", "%"), ("turnover", "turnoverPct", "%")]
finish(r, ["Compared"] + facts(r) + ["", "Side by side"] + table(r["compare"], cols), a.json)
