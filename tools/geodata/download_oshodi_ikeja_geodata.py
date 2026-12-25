#!/usr/bin/env python3
"""Download and split an Oshodi–Ikeja OpenStreetMap corridor extract into GeoJSON.
OSM data © OpenStreetMap contributors, licensed under ODbL.
"""
import json, time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError

WEST, SOUTH, EAST, NORTH = 3.315, 6.535, 3.405, 6.625
ROOT = Path(__file__).resolve().parent
RAW, PREP = ROOT / "raw", ROOT / "prepared"
RAW.mkdir(exist_ok=True); PREP.mkdir(exist_ok=True)
SERVERS = ["https://overpass-api.de/api/interpreter",
           "https://overpass.kumi.systems/api/interpreter",
           "https://overpass.private.coffee/api/interpreter"]

def query():
    return f"""[out:json][timeout:240];(
way["highway"]({SOUTH},{WEST},{NORTH},{EAST});
way["building"]({SOUTH},{WEST},{NORTH},{EAST});
way["railway"]({SOUTH},{WEST},{NORTH},{EAST});
way["waterway"]({SOUTH},{WEST},{NORTH},{EAST});
way["landuse"]({SOUTH},{WEST},{NORTH},{EAST});
way["natural"]({SOUTH},{WEST},{NORTH},{EAST});
way["leisure"]({SOUTH},{WEST},{NORTH},{EAST});
node["public_transport"]({SOUTH},{WEST},{NORTH},{EAST});
node["highway"="bus_stop"]({SOUTH},{WEST},{NORTH},{EAST});
node["amenity"]({SOUTH},{WEST},{NORTH},{EAST});
node["shop"]({SOUTH},{WEST},{NORTH},{EAST});
node["tourism"]({SOUTH},{WEST},{NORTH},{EAST});
);out body geom;"""

def fetch():
    payload, last = query().encode(), None
    for endpoint in SERVERS:
        try:
            print("Downloading from", endpoint)
            req = Request(endpoint, data=payload, method="POST", headers={
                "Content-Type":"application/x-www-form-urlencoded",
                "User-Agent":"TRC-DANFO-geodata-prep/1.0"})
            with urlopen(req, timeout=300) as r: raw = r.read()
            data = json.loads(raw)
            (RAW/"oshodi_ikeja_osm.json").write_bytes(raw)
            print(f"Saved {len(raw):,} bytes / {len(data.get('elements', [])):,} OSM elements")
            return data
        except (URLError, HTTPError, TimeoutError, json.JSONDecodeError) as e:
            last=e; print("Mirror failed:", e); time.sleep(2)
    raise RuntimeError(f"All Overpass mirrors failed: {last}")

def main():
    data=fetch()
    buckets={k:[] for k in ["roads","buildings","railways","waterways","landuse_natural_leisure","other_ways","poi_transport_amenities_shops_tourism"]}
    for el in data.get("elements",[]):
        tags=el.get("tags",{})
        props=dict(tags, _osm_type=el.get("type",""), _osm_id=el.get("id"))
        if el["type"]=="node":
            if all(k in el for k in ("lon","lat")):
                buckets["poi_transport_amenities_shops_tourism"].append({"type":"Feature","properties":props,"geometry":{"type":"Point","coordinates":[el["lon"],el["lat"]]}})
            continue
        geom=el.get("geometry")
        if el["type"]!="way" or not geom: continue
        coords=[[p["lon"],p["lat"]] for p in geom if "lon" in p and "lat" in p]
        if len(coords)<2: continue
        closed=len(coords)>=4 and coords[0]==coords[-1]
        feature={"type":"Feature","properties":props,"geometry":{"type":"LineString","coordinates":coords}}
        if "highway" in tags: key="roads"
        elif "building" in tags and closed:
            key="buildings"; feature["geometry"]={"type":"Polygon","coordinates":[coords]}
        elif "railway" in tags: key="railways"
        elif "waterway" in tags: key="waterways"
        elif any(k in tags for k in ("landuse","natural","leisure")) and closed:
            key="landuse_natural_leisure"; feature["geometry"]={"type":"Polygon","coordinates":[coords]}
        else: key="other_ways"
        buckets[key].append(feature)
    for name,features in buckets.items():
        (PREP/f"{name}.geojson").write_text(json.dumps({"type":"FeatureCollection","name":name,"features":features},ensure_ascii=False),encoding="utf-8")
        print(f"{name}: {len(features):,}")
    manifest={"source":"OpenStreetMap via Overpass API","license":"ODbL","attribution":"© OpenStreetMap contributors","attribution_url":"https://www.openstreetmap.org/copyright","crs":"EPSG:4326","bbox_wsen":[WEST,SOUTH,EAST,NORTH],"osm_base_timestamp":data.get("osm3s",{}).get("timestamp_osm_base"),"raw":"raw/oshodi_ikeja_osm.json","limitations":["Not survey-grade as-built geometry","Bridge elevations and widths need independent validation","No live traffic or current hazard truth","Multipolygon relations not reconstructed in this first pass"]}
    (PREP/"manifest.json").write_text(json.dumps(manifest,indent=2),encoding="utf-8")
    (PREP/"OSM_ATTRIBUTION.txt").write_text("© OpenStreetMap contributors. Licensed under ODbL.\nhttps://www.openstreetmap.org/copyright\n",encoding="utf-8")
    print("DONE: import prepared/*.geojson into QGIS; validate before Blender modelling.")

if __name__=="__main__": main()
