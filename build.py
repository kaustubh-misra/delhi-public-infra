"""Rebuild index.html from template.html + monuments.json (images, notes)
+ site/monuments.geojson (year fields) + data/empires.json (reference periods)
+ icons/*.svg (category icons)."""
import glob
import json
import os
import re

data = json.load(open("monuments.json", encoding="utf-8"))
empires = json.load(open("data/empires.json", encoding="utf-8"))
geo = {str(f["properties"]["SRDC / ASI S.No."]): f["properties"]
       for f in json.load(open("site/monuments.geojson", encoding="utf-8"))["features"]}

known = {e["name"] for e in empires}
for m in data:
    p = geo[m["id"]]
    m["built"], m["prec"], m["lost"] = p["year_built"], p["year_precision"], p["year_lost"]
    assert m["emp"] in known, f"{m['id']}: empire {m['emp']!r} not in data/empires.json"

dump = lambda o: json.dumps(o, ensure_ascii=False).replace("</", "<\\/")
# Category icons: Tabler Icons (MIT, see icons/LICENSE-tabler-icons.txt), keyed by category number.
icons = {}
for fn in sorted(glob.glob("icons/*.svg")):
    svg = open(fn, encoding="utf-8").read()
    inner = re.search(r"<svg[^>]*>(.*)</svg>", svg, re.S).group(1)
    inner = re.sub(r'<path stroke="none" d="M0 0h24v24H0z" fill="none"\s*/>', "", inner)
    icons[os.path.basename(fn).split("-")[0]] = " ".join(inner.split())
assert sorted(icons) == ["1", "2", "3", "4", "5", "6"], sorted(icons)
html = (open("template.html", encoding="utf-8").read()
        .replace("__DATA__", dump(data)).replace("__EMPIRES__", dump(empires)).replace("__ICONS__", dump(icons)))
open("index.html", "w", encoding="utf-8").write(html)
print(f"index.html written with {len(data)} monuments, {len(empires)} empires")
