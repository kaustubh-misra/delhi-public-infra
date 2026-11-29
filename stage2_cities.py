"""Stage 2: build data/cities.geojson.

* New Delhi  -> NDMC charges 1-9 from DataMeet Municipal_Spatial_Data (CC BY 4.0),
                kept as a MultiPolygon (no dissolve; shapely not available).
* All others -> "traced-placeholder": convex hull of the city's wall/gate
                monuments from our sheet, buffered by BUFFER_M metres so that
                1- and 2-point cities still become polygons.
"""
import json
import math
import os
import urllib.request

BUFFER_M = 200
WARDS_URL = "https://raw.githubusercontent.com/datameet/Municipal_Spatial_Data/master/Delhi/Delhi_Wards.geojson"
WARDS_LOCAL = "data/sources/datameet_Delhi_Wards.geojson"

EMPIRES = {e["name"]: e for e in json.load(open("data/empires.json", encoding="utf-8"))}
EMP_END = {k: v["spans"][-1][1] for k, v in EMPIRES.items()}
EMP_START = {k: v["spans"][0][0] for k, v in EMPIRES.items()}

WP = "https://en.wikipedia.org/wiki/"
# name, empire, wall/gate S.Nos from our sheet, (start, source), (end, source)
CITIES = [
    ("Lal Kot", "Tomar", ["97", "98", "154"],
     (1060, 'Sheet Basis, S.No. 97: "c. 1060"'), (EMP_END["Tomar"], "End of Tomar period (data/empires.json)")),
    ("Qila Rai Pithora", "Chauhan", ["1", "2", "97", "98", "99", "153", "155", "156"],
     (EMP_START["Chauhan"], "Start of Chauhan period (no dated source)"), (EMP_END["Chauhan"], "End of Chauhan period (data/empires.json)")),
    ("Siri", "Khaliji", ["138", "139"],
     (1303, WP + "Siri_Fort"), (EMP_END["Khaliji"], "End of Khaliji period (data/empires.json)")),
    ("Tughlaqabad", "Tughlaq", ["143", "144"],
     (1321, WP + "Tughlaqabad_Fort"), (1327, WP + "Tughlaqabad_Fort (abandoned 1327)")),
    ("Jahanpanah", "Tughlaq", ["1", "156", "86"],
     (1326, WP + "Jahanpanah"), (EMP_END["Tughlaq"], "End of Tughlaq period (data/empires.json)")),
    ("Firozabad", "Tughlaq", ["25"],
     (1354, WP + "Feroz_Shah_Kotla"), (EMP_END["Tughlaq"], "End of Tughlaq period (data/empires.json)")),
    ("Purana Qila / Dinpanah", "Suri", ["37", "40", "7"],
     (1533, 'Sheet Basis, S.No. 37: "Humayun founded Dinpanah (1533)"'), (EMP_END["Suri"], "End of Suri period (data/empires.json)")),
    ("Shahjahanabad", "Early Mughal", ["12", "19", "24", "35", "168", "170"],
     (1648, WP + "Shahjahanabad"), (1857, WP + "Shahjahanabad (capital until 1857)")),
]


def ring_around(points, r_m, n=24):
    """Convex hull of circles of radius r_m around each (lon, lat) point."""
    pts = []
    for lon, lat in points:
        dlat = r_m / 111_320
        dlon = r_m / (111_320 * math.cos(math.radians(lat)))
        pts += [(lon + dlon * math.cos(2 * math.pi * i / n), lat + dlat * math.sin(2 * math.pi * i / n)) for i in range(n)]
    pts = sorted(set((round(x, 6), round(y, 6)) for x, y in pts))
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0: lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0: upper.pop()
        upper.append(p)
    hull = lower[:-1] + upper[:-1]
    return [list(p) for p in hull + [hull[0]]]  # counter-clockwise, closed


def main():
    sheet = {str(f["properties"]["SRDC / ASI S.No."]): f for f in json.load(open("docs/monuments.geojson", encoding="utf-8"))["features"]}
    features = []
    for name, empire, snos, (start, s_src), (end, e_src) in CITIES:
        assert empire in EMPIRES, empire
        pts = [tuple(sheet[s]["geometry"]["coordinates"]) for s in snos]
        features.append({"type": "Feature",
            "geometry": {"type": "Polygon", "coordinates": [ring_around(pts, BUFFER_M)]},
            "properties": {"name": name, "empire": empire, "start_year": start, "end_year": end,
                           "source": "traced-placeholder", "start_year_source": s_src, "end_year_source": e_src,
                           "based_on_sno": snos, "method": f"convex hull of {len(snos)} sheet monuments + {BUFFER_M} m buffer"}})

    # New Delhi from DataMeet (CC BY 4.0)
    os.makedirs(os.path.dirname(WARDS_LOCAL), exist_ok=True)
    if not os.path.exists(WARDS_LOCAL):
        req = urllib.request.Request(WARDS_URL, headers={"User-Agent": "DelhiMonumentMap/1.0"})
        open(WARDS_LOCAL, "wb").write(urllib.request.urlopen(req, timeout=60).read())
    wards = json.load(open(WARDS_LOCAL, encoding="utf-8"))["features"]
    ndmc = [w for w in wards if str(w["properties"].get("Ward_No") or "").startswith("NDMC_")]
    assert len(ndmc) == 9, len(ndmc)
    polys = []
    for w in ndmc:
        g = w["geometry"]
        polys += [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    features.append({"type": "Feature",
        "geometry": {"type": "MultiPolygon", "coordinates": polys},
        "properties": {"name": "New Delhi", "empire": "British", "start_year": 1911, "end_year": 1947,
                       "source": "DataMeet Municipal_Spatial_Data, Delhi_Wards.geojson (NDMC charges 1-9), CC BY 4.0",
                       "source_url": "https://github.com/datameet/Municipal_Spatial_Data/blob/master/Delhi/Delhi_Wards.geojson",
                       "attribution": "Delhi Municipal Spatial Data by DataMeet India community (CC BY 4.0)",
                       "start_year_source": WP + "New_Delhi (foundation stone 1911)",
                       "end_year_source": "End of British period (data/empires.json)",
                       "method": "modern NDMC municipal area used as a proxy for Lutyens' New Delhi"}})

    with open("data/cities.geojson", "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": features}, f, ensure_ascii=False, indent=1)
    for ft in features:
        p = ft["properties"]
        print(f"{p['name']:<24}{p['empire']:<14}{p['start_year']:>6}–{p['end_year']:<6} {p['source'][:40]}")


if __name__ == "__main__":
    main()
