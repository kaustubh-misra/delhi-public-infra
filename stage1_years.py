"""Stage 1: add year_built / year_precision / year_lost to the ASI workbook,
write data/undated.csv and regenerate site/monuments.geojson.

Every source-derived year below is tied to the exact phrase it came from; the
script asserts that phrase occurs in the row's Basis / Current Status text, so
no date can enter without a source.
"""
import csv
import json
import os
from collections import Counter

import openpyxl

XLSX = "data/Delhi_ASI_Public_Infra_Reconciled.xlsx"
MAIN, AUDIT = "ASI_Public_Infra", "Empire_Attribution_Audit"

# --- year_built from Empire_Attribution_Audit "Basis for attribution" -------
# S.No -> (year, precision, quoted phrase from Basis).  Negative = BCE.
# Centuries are recorded as their first year (14th c. -> 1301).
BASIS_YEARS = {
    "1":   (1320, "decade",  "(1320s–30s)"),
    "5":   (1561, "year",    "Built 1561"),
    "14":  (-300, "century", "3rd c. BCE"),
    "18a": (1639, "year",    "(1639–48)"),
    "23":  (1724, "year",    "Built 1724"),
    "24":  (1835, "year",    "built in 1835"),
    "36":  (1650, "year",    "c. 1650"),
    "37":  (1540, "year",    "rebuilt the citadel (1540–45)"),
    "52":  (1301, "century", "14th century"),
    "54":  (1321, "year",    "Built 1321–22"),
    "56":  (1605, "year",    "dates to 1605"),
    "58":  (1562, "year",    "rebuilt in 1562"),
    "60":  (1350, "decade",  "(1350s–1388)"),
    "64":  (1560, "year",    "c. 1560–61"),
    "65":  (1560, "decade",  "c. 1560s"),
    "66":  (1560, "decade",  "c. 1560s"),
    "67":  (1501, "century", "16th-c."),
    "82":  (1404, "year",    "built 1404–05"),
    "95":  (1528, "year",    "built 1528–29"),
    "97":  (1060, "year",    "c. 1060"),
    "120": (1560, "decade",  "1560s"),
    "122": (1621, "year",    "built 1621–22"),
    "140": (1301, "century", "(14th c.)"),
    "161": (301,  "century", "4th–5th c. CE"),
    "168": (1639, "year",    "1639–48"),
    "169": (1546, "year",    "Built 1546"),
}
# Dates present in Basis but deliberately NOT used as year_built:
#   2   "(14th c.)"     — a dissenting view on the walls, not the attribution
#   35  "1830s"         — British strengthening, not original construction
#   48  "died 1671"     — a death year, not a construction date
#   136 "before 1611"   — only an upper bound
#   56/58 "1325"        — saint's death; the present tomb date is used instead

# --- Empire (Primary) start years: reference periods in data/empires.json ---
EMPIRE_START = {e["name"]: e["spans"][0][0] for e in json.load(open("data/empires.json", encoding="utf-8"))}

# --- year_lost from Current Status -------------------------------------------
STATUS_LOST = {
    "9":  (1970, "Demolished 1970s"),
    "13": (1980, "Destroyed 1980s"),
    "31": (1970, "Statue removed in 1970s"),
}
# Lost / gone but Current Status gives no year -> left blank, listed in undated.csv
LOST_NO_YEAR = {
    "7":  "Reported missing — no year given",
    "38": "Mostly built over (only gateway survives) — no year given",
}
# Status is not a physical loss -> year_lost left blank, noted in undated.csv
NOT_LOST = {"15": "Delisted 12 Feb 2026 — delisting is not demolition; year_lost left blank"}


def century_label(y):
    if y > 0:
        n = (y - 1) // 100 + 1
        era = "CE"
    else:
        n = (-y - 1) // 100 + 1
        era = "BCE"
    suf = "th" if 10 <= n % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suf} c. {era}", (n if y > 0 else -n)


def main():
    wb = openpyxl.load_workbook(XLSX)
    ws, audit = wb[MAIN], wb[AUDIT]
    hdr = [c.value for c in ws[1]]
    col = {h: i for i, h in enumerate(hdr)}
    basis = {str(r[0]): (r[6] or "") for r in audit.iter_rows(min_row=2, values_only=True) if r[0]}

    new_cols = ["year_built", "year_precision", "year_lost", "year_basis"]
    for name in new_cols:
        if name not in col:
            ws.cell(row=1, column=len(hdr) + 1, value=name)
            hdr.append(name)
            col[name] = len(hdr) - 1

    undated, features = [], []
    for row in ws.iter_rows(min_row=2):
        sno = row[col["SRDC / ASI S.No."]].value
        if not sno:
            continue
        s = str(sno)
        name = row[col["Monument / Site Name"]].value
        empire = row[col["Empire (Primary)"]].value
        status = row[col["Current Status"]].value or ""

        if s in BASIS_YEARS:
            y, prec, phrase = BASIS_YEARS[s]
            assert phrase in basis.get(s, ""), f"{s}: '{phrase}' not in Basis"
            note = f'Basis: "{phrase}"'
        elif empire in EMPIRE_START:
            y, prec = EMPIRE_START[empire], "empire-range"
            note = f"Start of {empire} (no date in Basis)"
        else:
            y, prec, note = None, None, ""
            undated.append((s, name, "year_built", f"No date in Basis and no start year for empire '{empire}'"))

        lost = None
        if s in STATUS_LOST:
            lost, phrase = STATUS_LOST[s]
            assert phrase in status, f"{s}: '{phrase}' not in status"
            note += f'; lost: "{phrase}" (decade)'
        elif s in LOST_NO_YEAR:
            undated.append((s, name, "year_lost", f"{LOST_NO_YEAR[s]} (status: {status})"))
        elif s in NOT_LOST:
            undated.append((s, name, "year_lost", NOT_LOST[s]))
        elif status not in ("", "None"):
            raise SystemExit(f"Unhandled Current Status for {s}: {status}")

        vals = {"year_built": y, "year_precision": prec, "year_lost": lost, "year_basis": note}
        for k, v in vals.items():
            ws.cell(row=row[0].row, column=col[k] + 1, value=v)

        props = {h: (row[col[h]].value if h not in vals else vals[h]) for h in hdr}
        props = {k: v for k, v in props.items() if k not in ("Latitude", "Longitude")}
        features.append({
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [float(row[col["Longitude"]].value), float(row[col["Latitude"]].value)]},
            "properties": props,
        })

    wb.save(XLSX)

    os.makedirs("site", exist_ok=True)
    with open("site/monuments.geojson", "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": features}, f, ensure_ascii=False, indent=1)

    with open("data/undated.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["sno", "name", "missing_field", "reason"])
        w.writerows(undated)

    # --- report ---
    print(f"{len(features)} monuments -> site/monuments.geojson; {len(undated)} rows in data/undated.csv\n")
    prec = Counter(ft["properties"]["year_precision"] for ft in features)
    print("year_precision:", dict(prec), "\n")
    cnt = Counter()
    for ft in features:
        y = ft["properties"]["year_built"]
        if y is not None:
            lab, key = century_label(y)
            cnt[(key, lab, ft["properties"]["year_precision"] == "empire-range")] += 1
    by_cent = {}
    for (key, lab, er), n in cnt.items():
        by_cent.setdefault((key, lab), [0, 0])[er] += n
    print(f"{'Century':<14}{'Total':>6}{'Sourced':>9}{'Empire-range':>14}")
    for (key, lab), (src, er) in sorted(by_cent.items()):
        print(f"{lab:<14}{src + er:>6}{src:>9}{er:>14}")


if __name__ == "__main__":
    main()
