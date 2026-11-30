"""Volumen-Hilfen: Volumenprofil (welcher Kurs wie viel Handel) und Volumen-Kennzahlen.
Genutzt von fetch_prices.py (Tageskerzen, 1 Jahr) und fetch_weekly.py (Wochenkerzen, 5 Jahre)."""
def volume_profile(rows, vols, nb=40):
    """Volumenprofil: wie viel bei welchem Kurs gehandelt wurde (Volumen je Kerze gleichmäßig über Hoch–Tief verteilt).
    poc = Kurs mit dem meisten Volumen, val/vah = Grenzen der Value Area (70 % des Volumens)."""
    rs = [r for r in rows if vols.get(r[0])]
    if len(rs) < 40:
        return None
    lo, hi = min(r[3] for r in rs), max(r[2] for r in rs)
    if hi <= lo:
        return None
    step = (hi - lo) / nb
    b = [0.0] * nb
    for r in rs:
        v, l, h = vols[r[0]], r[3], r[2]
        if h - l < step * 1e-3:
            b[min(nb - 1, int((r[4] - lo) / step))] += v
            continue
        i0, i1 = max(0, int((l - lo) / step)), min(nb - 1, int((h - lo) / step))
        for i in range(i0, i1 + 1):
            a, z = lo + i * step, lo + (i + 1) * step
            b[i] += v * (min(z, h) - max(a, l)) / (h - l)
    tot = sum(b)
    poc = max(range(nb), key=lambda i: b[i])
    i0 = i1 = poc
    acc = b[poc]
    while acc < tot * 0.7 and (i0 > 0 or i1 < nb - 1):
        dn = b[i0 - 1] if i0 > 0 else -1
        up = b[i1 + 1] if i1 < nb - 1 else -1
        if up >= dn:
            i1 += 1; acc += up
        else:
            i0 -= 1; acc += dn
    mx = max(b)
    r4 = lambda x: round(x, 4)
    return {"from": rs[0][0], "lo": r4(lo), "hi": r4(hi), "bins": [round(x / mx * 1000) for x in b],
            "poc": r4(lo + (poc + .5) * step), "val": r4(lo + i0 * step), "vah": r4(lo + (i1 + 1) * step)}


def volume_stats(rows, vols):
    """Volumen-Kennzahlen: Ø 20/50 Tage, letzter Tag im Verhältnis (rvol), Kauf- vs. Verkaufsvolumen der letzten 20 Tage (ud20)."""
    rs = [r for r in rows if vols.get(r[0])]
    if len(rs) < 25:
        return None
    v = [vols[r[0]] for r in rs]
    base = v[-21:-1]
    avg20 = sum(base) / len(base)
    avg50 = sum(v[-51:-1]) / len(v[-51:-1])
    up = dn = 0
    for k in range(len(rs) - 20, len(rs)):
        if rs[k][4] > rs[k - 1][4]:
            up += v[k]
        elif rs[k][4] < rs[k - 1][4]:
            dn += v[k]
    return {"date": rs[-1][0], "last": v[-1], "avg20": round(avg20), "avg50": round(avg50),
            "rvol": round(v[-1] / avg20, 2) if avg20 else None, "trend": round(avg20 / avg50, 2) if avg50 else None,
            "ud20": round(up / dn, 2) if dn else None}
