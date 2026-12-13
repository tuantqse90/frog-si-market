#!/usr/bin/env python3
"""Smart Flow: net buyers and sellers of a Solana token across its latest trades."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("address", help="Solana mint address")
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("flow", {"address": a.address}, "smart-flow")
cols = [("", "wallet", None), ("net", "netUsd", "USD"), ("bought", "boughtUsd", "USD"), ("sold", "soldUsd", "USD"), ("trades", "trades", None)]
lines = [f"{r['token']['name']} ({r['token']['symbol']}), flow in {r['pool']['name']} on {r['pool']['dex']} [{r['pool']['src']}]", ""] + facts(r)
lines += ["", "Largest net buyers"] + table(r["netBuyers"], cols) + ["", "Largest net sellers"] + table(r["netSellers"], cols)
finish(r, lines, a.json)
