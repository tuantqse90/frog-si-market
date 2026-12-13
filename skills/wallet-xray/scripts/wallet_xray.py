#!/usr/bin/env python3
"""Wallet X-ray: a Solana wallet's holdings, valued at CoinGecko's on-chain prices."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("wallet", help="Solana wallet address")
p.add_argument("--json", action="store_true")
a = p.parse_args()

r = tool("wallet-xray", {"wallet": a.wallet}, "wallet-xray")
lines = [f"Wallet {r['wallet']}", ""] + facts(r) + ["", "Holdings"]
lines += [f"- {x['symbol']}: {fmt(x['amount'])} [{x['amountSrc']}] at {fmt(x['priceUsd'], 'USD')} = {fmt(x['valueUsd'], 'USD')}, pool liquidity {fmt(x['liquidityUsd'], 'USD')} [{x['src']}]\n  {x['token']}" for x in r["holdings"]]
if r["unpriced"]:
    lines += ["", f"{r['unpriced']} more tokens have no CoinGecko price and are not valued."]
finish(r, lines, a.json)
