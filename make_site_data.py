"""Export everything the static site needs into docs/ (published by GitHub Pages) (run after stage1/stage2 or data edits).

The site itself has no build step: docs/ is plain HTML/CSS/JS that fetches these files.
  docs/data/monuments.json  merged monument records (sheet + photos + years)
  docs/data/empires.json    reference empire periods
  docs/data/cities.geojson  city outlines, only used if a story step names one
  docs/data/icons.json      category icon paths (Tabler Icons, MIT)
  docs/images/              monument photos (Wikimedia Commons)
"""
import glob
import json
import os
import re
import shutil

OUT = "docs/data"
os.makedirs(OUT, exist_ok=True)

data = json.load(open("monuments.json", encoding="utf-8"))
geo = {str(f["properties"]["SRDC / ASI S.No."]): f["properties"]
       for f in json.load(open("docs/monuments.geojson", encoding="utf-8"))["features"]}
empires = json.load(open("data/empires.json", encoding="utf-8"))
known = {e["name"] for e in empires}
for m in data:
    p = geo[m["id"]]
    m["built"], m["prec"], m["lost"] = p["year_built"], p["year_precision"], p["year_lost"]
    assert m["emp"] in known, m["id"]

icons = {}
for fn in sorted(glob.glob("icons/*.svg")):
    inner = re.search(r"<svg[^>]*>(.*)</svg>", open(fn, encoding="utf-8").read(), re.S).group(1)
    inner = re.sub(r'<path stroke="none" d="M0 0h24v24H0z" fill="none"\s*/>', "", inner)
    icons[os.path.basename(fn).split("-")[0]] = " ".join(inner.split())

def dump(obj, name):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))

dump(data, "monuments.json")
dump(empires, "empires.json")
dump(icons, "icons.json")
shutil.copy("data/cities.geojson", os.path.join(OUT, "cities.geojson"))
shutil.copy("icons/LICENSE-tabler-icons.txt", os.path.join(OUT, "LICENSE-tabler-icons.txt"))
os.makedirs("docs/images", exist_ok=True)
for fn in glob.glob("images/*"):
    shutil.copy2(fn, "docs/images/")
print(f"docs/data: {len(data)} monuments, {len(empires)} empires, {len(icons)} icons; "
      f"{len(glob.glob('docs/images/*'))} images")
