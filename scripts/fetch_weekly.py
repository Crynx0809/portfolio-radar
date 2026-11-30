"""Lange Kursreihen je Wert (Yahoo Finance, Ersatz Stooq), einmal pro Tag:
- data/weekly.json: Wochenkerzen der letzten 5 Jahre (Chart „Monate/Jahre“)
- data/daily.json:  Tageskerzen des letzten Jahres (Chart „Wochen/Monate“)
- data/daily3y.json: Tageskerzen der letzten 3 Jahre (nur für den Realitäts-Check, scripts/edge.py).
  Liegt NICHT im Repo (.gitignore), sondern im Actions-Cache; täglich werden nur die neuen Tage (1 Monat) nachgeladen."""
import json, os, time, datetime, csv, io, urllib.request

src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "fetch_prices.py"), encoding="utf-8").read()
ns = {}
exec(src.split("def tradingview")[0], ns)
TICKERS = ns["TICKERS"]
TODAY = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
UA = {"User-Agent": "Mozilla/5.0 (portfolio-radar; GitHub Actions)"}

try:
    old = json.load(open("data/weekly.json"))
except Exception:  # noqa
    old = {}
try:
    oldd = json.load(open("data/daily.json"))
except Exception:  # noqa
    oldd = {}
try:
    old3 = json.load(open("data/daily3y.json"))
except Exception:  # noqa
    old3 = {}
if old.get("vp") and all(o.get("date") == TODAY and set(TICKERS) <= set(o.get("stocks", {})) for o in (old, oldd, old3)):
    print("Wochenkerzen von heute schon da"); raise SystemExit(0)

def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return r.read().decode("utf-8")

WVOL = {}  # Yahoo-Symbol -> {Datum: Wochenvolumen}

def yahoo(sym, rng="5y", iv="1wk"):
    d = json.loads(get(f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?range={rng}&interval={iv}"))["chart"]["result"][0]
    q = d["indicators"]["quote"][0]; rows = []; qv = q.get("volume") or []; vols = {}
    for i, t in enumerate(d["timestamp"]):
        c = q["close"][i]
        if c is None: continue
        day = datetime.datetime.utcfromtimestamp(t).strftime("%Y-%m-%d")
        rows.append([day, round(q["open"][i] or c, 4), round(q["high"][i] or c, 4), round(q["low"][i] or c, 4), round(c, 4)])
        if i < len(qv) and qv[i]: vols[day] = vols.get(day, 0) + int(qv[i])
    if iv == "1wk": WVOL[sym] = vols
    return rows

def stooq(sym, iv="w", keep=262):
    rows = []
    for r in csv.DictReader(io.StringIO(get(f"https://stooq.com/q/d/l/?s={sym}&i={iv}"))):
        try: rows.append([r["Date"], float(r["Open"]), float(r["High"]), float(r["Low"]), float(r["Close"])])
        except (KeyError, ValueError): pass
    return rows[-keep:]

def build(fn_y, fn_s, prev, path, label):
    out = {"date": TODAY, "stocks": {}, "errors": {}}
    for t, (ysym, ssym, ccy) in TICKERS.items():
        for name, fn, sym in (("yahoo", fn_y, ysym), ("stooq", fn_s, ssym)):
            try:
                rows = fn(sym)
                if rows:
                    out["stocks"][t] = rows; break
            except Exception as e:  # noqa
                out["errors"][f"{t}:{name}"] = str(e)[:120]
            time.sleep(0.3)
        if t not in out["stocks"] and t in prev.get("stocks", {}):
            out["stocks"][t] = prev["stocks"][t]
    json.dump(out, open(path, "w"), separators=(",", ":"))
    print(len(out["stocks"]), "Werte mit", label)

import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from volume import volume_profile  # noqa: E402

if not (old.get("date") == TODAY and set(TICKERS) <= set(old.get("stocks", {})) and old.get("vp")):
    build(lambda s: yahoo(s), lambda s: stooq(s), old, "data/weekly.json", "Wochenkerzen")
    # Wochenvolumen und Volumenprofil der 5 Jahre (für das Langfrist-Chart und die Langfrist-Zone)
    wk = json.load(open("data/weekly.json"))
    wk["vol"], wk["vp"] = {}, {}
    for t, rows in wk["stocks"].items():
        v = WVOL.get(TICKERS[t][0]) or {}
        if not v and t in old.get("vol", {}):
            v = dict(old["vol"][t])
        if v:
            wk["vol"][t] = [[r[0], v[r[0]]] for r in rows if v.get(r[0])]
            vp = volume_profile(rows, v, 48)
            if vp: wk["vp"][t] = vp
    json.dump(wk, open("data/weekly.json", "w"), separators=(",", ":"))
    print(len(wk["vp"]), "Werte mit Wochen-Volumenprofil")
if not (oldd.get("date") == TODAY and set(TICKERS) <= set(oldd.get("stocks", {}))):
    build(lambda s: yahoo(s, "1y", "1d"), lambda s: stooq(s, "d", 255), oldd, "data/daily.json", "Tageskerzen")
def build3y():
    """Vorhandene 3-Jahres-Reihe aus dem Cache um den letzten Monat ergänzen; nur neue Werte komplett laden."""
    out = {"date": TODAY, "stocks": {}, "errors": {}}
    have = old3.get("stocks", {})
    full = incr = 0
    for t, (ysym, ssym, ccy) in TICKERS.items():
        prev = have.get(t) or []
        rows = None
        if len(prev) > 300:
            try:
                new = yahoo(ysym, "1mo", "1d")
                if new:
                    by = {r[0]: r for r in prev}
                    by.update({r[0]: r for r in new})
                    rows = [by[d] for d in sorted(by)][-760:]; incr += 1
            except Exception as e:  # noqa
                out["errors"][f"{t}:yahoo1mo"] = str(e)[:120]
        if rows is None:
            for name, fn in (("yahoo", lambda: yahoo(ysym, "3y", "1d")), ("stooq", lambda: stooq(ssym, "d", 760))):
                try:
                    rows = fn()
                    if rows:
                        full += 1; break
                except Exception as e:  # noqa
                    out["errors"][f"{t}:{name}"] = str(e)[:120]
        if rows:
            out["stocks"][t] = rows
        elif prev:
            out["stocks"][t] = prev
        time.sleep(0.3)
    json.dump(out, open("data/daily3y.json", "w"), separators=(",", ":"))
    print(len(out["stocks"]), "Werte mit Tageskerzen (3 Jahre):", incr, "ergänzt,", full, "komplett geladen")

if not (old3.get("date") == TODAY and set(TICKERS) <= set(old3.get("stocks", {}))):
    build3y()
