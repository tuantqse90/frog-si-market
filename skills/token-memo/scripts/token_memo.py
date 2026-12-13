#!/usr/bin/env python3
"""Token Memo: due diligence on a Solana token, every figure cited."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, tool  # noqa: E402

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("address", help="Solana mint address")
p.add_argument("--json", action="store_true", help="print the raw JSON")
a = p.parse_args()

r = tool("token-memo", {"address": a.address}, "token-memo")
t = r["token"]
lines = [f"{t['name']} ({t['symbol']}) on Solana", f"Mint: {t['address']}", f"Verdict: {r['verdict']}", ""]
if r["flags"]:
    lines += ["Flags"] + [f"- {f['level']}: {f['text']} [{f['src']}]" for f in r["flags"]]
else:
    lines += ["Flags: none raised"]
lines += ["", "Figures"] + facts(r)
if r.get("pools"):
    lines += ["", "Pools"] + [f"- {x['name']} on {x['dex']}: {fmt(x['liquidityUsd'], 'USD')} liquidity, {fmt(x['volume24hUsd'], 'USD')} 24h volume, {fmt(x['ageHours'])} hours old [{x['src']}]" for x in r["pools"]]
if r.get("topHolders"):
    lines += ["", "Top holders"] + [f"- {h['rank']}. {h['address']}{' (' + h['label'] + ')' if h['label'] else ''}: {fmt(h['pct'], '%')} [{h['src']}]" for h in r["topHolders"][:5]]
finish(r, lines, a.json)
