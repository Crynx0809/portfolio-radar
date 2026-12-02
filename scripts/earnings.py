"""Earnings-Vorschau je Aktie → data/earnings.json (läuft in den Actions „Kurse laden“ und „Analyse-Bot“).
Je Aktie:
- next / days: nächster Zahlen-Termin (fund.json next_earnings, sonst stocks.json next_event_date bei „Zahlen“) und Tage bis dahin
- est: Analysten-Erwartung Gewinn je Aktie für das laufende Quartal (eps_trend 0q) und wie sie sich in 30 Tagen verändert hat
  (chg30 = eps_now / eps_30d − 1, ups / downs = Zahl der Anhebungen / Senkungen)
- hist: die letzten 4 Quartale – erwartet, tatsächlich, Überraschung, und die Kursreaktion danach
  Kursreaktion: Firmen melden im festen Rhythmus (~91 Tage). Vom nächsten Termin aus werden die früheren Termine zurückgerechnet;
  im Fenster ±7 Tage zählt der Tag mit dem größten Sprung gegenüber dem Vortagesschluss (Eröffnung oder Schluss, was größer ist).
  Eine Näherung – kein exakter Termin –, zeigt aber gut, wie heftig die Aktie üblicherweise auf Zahlen reagiert.
- beats: wie oft die Erwartung zuletzt übertroffen wurde; react_avg: Ø Größe des Sprungs (ohne Vorzeichen)"""
import json, datetime

TODAY = datetime.date.today()


def load(p, d):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:  # noqa
        return d


def main():
    fund = load("data/fund.json", {}).get("stocks", {})
    stocks = load("data/stocks.json", [])
    prices = load("data/prices.json", {}).get("stocks", {})
    d3 = load("data/daily3y.json", {}).get("stocks", {})
    d1 = load("data/daily.json", {}).get("stocks", {})
    out = {"generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), "stocks": {}}
    for r in stocks:
        t = r["ticker"]; f = fund.get(t) or {}
        nxt = f.get("next_earnings")
        if not nxt and r.get("next_event_date") and "zahl" in (r.get("next_event") or "").lower():
            nxt = r["next_event_date"]
        e = {"next": nxt, "days": None}
        if nxt:
            try:
                e["days"] = (datetime.date.fromisoformat(nxt[:10]) - TODAY).days
            except ValueError:
                pass
        tr = next((x for x in (f.get("eps_trend") or []) if x.get("period") == "0q"), None)
        if tr and tr.get("eps_now") is not None:
            e["est"] = round(tr["eps_now"], 3)
            if tr.get("eps_30d"):
                e["chg30"] = round(tr["eps_now"] / tr["eps_30d"] - 1, 4)
            e["ups"], e["downs"] = tr.get("up_30d"), tr.get("down_30d")
        # Kerzen für die Kursreaktion
        rows = {k[0]: k for k in (d3.get(t) or d1.get(t) or []) if None not in k}
        for k in (prices.get(t) or {}).get("ohlc") or []:
            if None not in k:
                rows[k[0]] = k
        days = [rows[d] for d in sorted(rows)]
        # frühere Zahlen-Tage: Firmen melden im festen Rhythmus (~91 Tage) → vom nächsten Termin rückwärts, Fenster ±7 Tage
        anchors = []
        if nxt:
            try:
                n0 = datetime.date.fromisoformat(nxt[:10])
                anchors = [n0 - datetime.timedelta(days=91 * k) for k in range(0, 6)]
                anchors = [a for a in anchors if a < TODAY - datetime.timedelta(days=1)][:4][::-1]
            except ValueError:
                anchors = []
        eh = (f.get("eps_hist") or [])[-len(anchors):] if anchors else []
        hist = []
        for j, a in enumerate(anchors):
            lo, hi = (a - datetime.timedelta(days=7)).isoformat(), (a + datetime.timedelta(days=7)).isoformat()
            best = None
            for i in range(1, len(days)):
                d = days[i]
                if not (lo <= d[0] <= hi):
                    continue
                pc = days[i - 1][4]
                if not pc:
                    continue
                g, c = d[1] / pc - 1, d[4] / pc - 1
                m = g if abs(g) > abs(c) else c
                if best is None or abs(m) > abs(best[1]):
                    best = (d[0], m)
            item = {"about": a.isoformat()}
            h = eh[j - (len(anchors) - len(eh))] if j >= len(anchors) - len(eh) else None
            if h:
                item.update({"q": datetime.datetime.fromtimestamp(h["q"], datetime.timezone.utc).date().isoformat(),
                             "est": h.get("est"), "act": h.get("actual"), "sur": h.get("surprise")})
            if best:
                item["day"], item["react"] = best[0], round(best[1], 4)
            hist.append(item)
        if hist:
            e["hist"] = hist
            sur = [x["sur"] for x in hist if x.get("sur") is not None]
            e["beats"], e["n"] = sum(s > 0 for s in sur), len(sur)
            rs = [abs(x["react"]) for x in hist if x.get("react") is not None]
            if rs:
                e["react_avg"] = round(sum(rs) / len(rs), 4)
        out["stocks"][t] = e
    json.dump(out, open("data/earnings.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    soon = sorted((v["days"], k) for k, v in out["stocks"].items() if v.get("days") is not None and 0 <= v["days"] <= 10)
    print(f"earnings.json: {len(out['stocks'])} Werte, Zahlen in ≤ 10 Tagen: {', '.join(f'{k} ({d} T)' for d, k in soon) or 'keine'}")


if __name__ == "__main__":
    main()
