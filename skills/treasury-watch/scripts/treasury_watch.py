#!/usr/bin/env python3
"""Treasury Watch: check a Solana wallet against a concentration and stablecoin policy. Exit 0 inside, 8 breach."""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frog_api import facts, finish, fmt, sources, table, tool  # noqa: E402,F401

p = argparse.ArgumentParser(description=__doc__)
import time  # noqa: E402

STABLES = {"EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v": "USDC", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB": "USDT", "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo": "PYUSD", "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA": "USDS"}

p.add_argument("wallet", help="Solana wallet or vault address")
p.add_argument("--max-token-share", type=float, default=40.0)
p.add_argument("--min-stable", type=float, default=0.0)
p.add_argument("--every", type=int, metavar="SECONDS")
p.add_argument("--telegram", action="store_true")
p.add_argument("--json", action="store_true")
a = p.parse_args()


def telegram(text):
    import urllib.parse
    import urllib.request
    token, chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if not token or not chat:
        print("Error: --telegram needs TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID.", file=sys.stderr)
        sys.exit(2)
    data = urllib.parse.urlencode({"chat_id": chat, "text": text[:4000], "disable_web_page_preview": "true"}).encode()
    try:
        urllib.request.urlopen(urllib.request.Request(f"https://api.telegram.org/bot{token}/sendMessage", data=data), timeout=20).read()
    except Exception as e:  # a failed post must not stop the watcher
        print(f"Telegram post failed: {e}", file=sys.stderr)



def once():
    r = tool("wallet-xray", {"wallet": a.wallet}, "treasury-watch")
    held = r["holdings"]
    total = sum(h["valueUsd"] for h in held) or 0
    stable = [h for h in held if h["token"] in STABLES]
    stable_usd = sum(h["valueUsd"] for h in stable)
    stable_src = stable[0]["src"] if stable else (held[0]["src"] if held else 1)
    breaches = []
    for h in held:
        share = h["valueUsd"] / total * 100 if total else 0
        if h["token"] not in STABLES and share > a.max_token_share:
            over = h["valueUsd"] - total * a.max_token_share / 100
            breaches.append(f"{h['symbol']} is {share:.1f}% of the treasury ({fmt(h['valueUsd'], 'USD')} [{h['src']}]), over the {a.max_token_share:g}% limit. Moving about {fmt(over, 'USD')} out of it brings it back inside.")
    if stable_usd < a.min_stable:
        breaches.append(f"Stablecoins are {fmt(stable_usd, 'USD')} [{stable_src}], under the {fmt(a.min_stable, 'USD')} floor by {fmt(a.min_stable - stable_usd, 'USD')}.")
    lines = [f"Treasury {r['wallet']}", f"Policy: no token over {a.max_token_share:g}%, at least {fmt(a.min_stable, 'USD')} in stablecoins", "", "BREACH" if breaches else "Inside the policy"]
    lines += [f"- {b}" for b in breaches] + ["", "Figures"] + facts(r) + [f"- Stablecoins: {fmt(stable_usd, 'USD')} [{stable_src}]", "", "Largest holdings"]
    lines += [f"- {h['symbol']}: {fmt(h['valueUsd'], 'USD')}, {h['valueUsd'] / total * 100 if total else 0:.1f}% [{h['src']}]" for h in held[:8]]
    return r, lines, breaches


if a.every:
    last = None
    while True:
        r, lines, breaches = once()
        state = bool(breaches)
        print("\n".join(lines + sources(r)), flush=True)
        if a.telegram and state != last and (state or last is not None):
            telegram("\n".join(lines[:4 + len(breaches)] + ["", "Data provided by CoinGecko"]))
        last = state
        time.sleep(max(300, a.every))
else:
    r, lines, breaches = once()
    if a.json:
        import json
        print(json.dumps({**r, "policy": {"maxTokenSharePct": a.max_token_share, "minStableUsd": a.min_stable}, "breaches": breaches}, indent=1))
    else:
        finish(r, lines, False)
    sys.exit(8 if breaches else 0)
