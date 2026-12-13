"""Frog SI Market helper. Python 3 standard library only.

Calls a Frog data tool and prints the answer as text in which every figure carries the number of its source,
followed by the numbered list of sources. Edit this file only in skills/_shared: the build copies it into each skill.
"""
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

API = os.environ.get("FROG_API_URL", "https://frog.nerfdev.com").rstrip("/")


def tool(name, params, skill):
    """GET /v1/tools/<name>. Exits 2 on bad input, 4 when payment is needed, 5 on the daily limit, 1 otherwise."""
    qs = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
    req = urllib.request.Request(f"{API}/v1/tools/{name}?{qs}", headers={"Accept": "application/json", "X-Frog-Skill": skill, "User-Agent": "frog-skill/1.0"})
    key = os.environ.get("FROG_API_KEY")
    if key:
        req.add_header("X-API-Key", key)
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            return json.load(res)
    except urllib.error.HTTPError as e:
        try:
            body = json.load(e)
        except Exception:
            body = {}
        msg = body.get("message") or f"HTTP {e.code}"
        if e.code == 402:
            print(f"Payment needed: {msg}\nBuy it at {API}/s/{body.get('skill', skill)} then set FROG_API_KEY.", file=sys.stderr)
            sys.exit(4)
        if e.code == 429:
            print(f"Daily limit: {msg}", file=sys.stderr)
            sys.exit(5)
        print(f"Error: {msg}", file=sys.stderr)
        sys.exit(2 if e.code in (400, 404) else 1)
    except (urllib.error.URLError, TimeoutError) as e:
        print(f"Error: Frog SI Market at {API} could not be reached ({e}).", file=sys.stderr)
        sys.exit(1)


def fmt(value, unit=None):
    if value is None:
        return "not reported"
    if isinstance(value, bool):
        return "yes" if value else "no"
    if isinstance(value, (int, float)):
        a = abs(value)
        if unit == "USD":
            text = f"${value:,.0f}" if a >= 1000 else f"${value:,.2f}" if a >= 1 else f"${value:.10f}".rstrip("0").rstrip(".") if a else "$0"
            return text
        text = f"{value:,.0f}" if float(value).is_integer() and a < 1e15 else f"{value:,.2f}" if a >= 100 else f"{value:.8g}"
        return text + ("%" if unit == "%" else f" {unit}" if unit else "")
    return str(value)


def facts(result):
    return [f"- {f['label']}: {fmt(f.get('value'), f.get('unit'))} [{f['src']}]" for f in result.get("facts", [])]


def table(rows, cols):
    """Rows as lines. cols is a list of (label, key, unit); every line ends with the row's source number."""
    out = []
    for r in rows:
        parts = [f"{label} {fmt(r.get(key), unit)}" if label else fmt(r.get(key), unit) for label, key, unit in cols]
        out.append("- " + ", ".join(parts) + f" [{r.get('src', '?')}]")
    return out


def sources(result):
    out = ["", "Sources"]
    for s in result.get("sources", []):
        out.append(f"[{s['n']}] {s['provider']} {s['endpoint']} at {s['at']}\n    {s['url']}")
    a = result.get("attribution") or {}
    out.append(f"\n{a.get('text', 'Data provided by CoinGecko')} ({a.get('url', 'https://www.coingecko.com/en/api')})")
    return out


def finish(result, lines, as_json):
    """Prints the raw JSON with --json, the cited text otherwise."""
    print(json.dumps(result, indent=1) if as_json else "\n".join(lines + sources(result)))
