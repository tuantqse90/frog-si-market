#!/usr/bin/env python3
"""Price Watch: prices of Solana tokens, or wait until one crosses a level. Exit 0 crossed, 7 timed out."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
import time  # noqa: E402

p.add_argument("address", nargs="+", help="Solana mint address, up to 30")
p.add_argument("--above", type=float)
p.add_argument("--below", type=float)
p.add_argument("--every", type=int, default=60)
p.add_argument("--for", dest="limit", type=int, default=3600)
p.add_argument("--json", action="store_true")
a = p.parse_args()

COLS = [("", "address", None), ("price", "priceUsd", "USD"), ("24h", "change24hPct", "%"), ("market cap", "marketCapUsd", "USD"), ("24h volume", "volume24hUsd", "USD")]


def read():
    return tool("price", {"addresses": ",".join(a.address)}, "price-watch")


if a.above is None and a.below is None:
    r = read()
    finish(r, ["Prices", ""] + table(r["prices"], COLS), a.json)
    sys.exit(0)

end = time.time() + a.limit
while True:
    r = read()
    x = r["prices"][0]
    px = x["priceUsd"]
    if px is not None and ((a.above is not None and px >= a.above) or (a.below is not None and px <= a.below)):
        level = a.above if a.above is not None and px >= a.above else a.below
        finish(r, [f"Crossed: {fmt(px, 'USD')} is {'at or above' if level == a.above else 'at or below'} {fmt(level, 'USD')} [{x['src']}]", ""] + table([x], COLS), a.json)
        sys.exit(0)
    if time.time() >= end:
        finish(r, [f"Not crossed in {a.limit} seconds. Last price {fmt(px, 'USD')} [{x['src']}]"], a.json)
        sys.exit(7)
    print(f"{time.strftime('%H:%M:%S')} {fmt(px, 'USD')}", file=sys.stderr)
    time.sleep(max(30, a.every))
