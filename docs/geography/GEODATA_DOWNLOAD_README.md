# Oshodi–Ikeja geodata intake

Run on Windows with Python 3.11+:

```powershell
py -3 download_oshodi_ikeja_geodata.py
```

The script downloads a WGS84 corridor extract from public Overpass mirrors, preserves the raw JSON in `raw/`, and writes GeoJSON layers in `prepared/`. Import those layers into QGIS. Use EPSG:32631 for measurements/export after retaining the original EPSG:4326 source.

Initial extent (west,south,east,north): 3.315, 6.535, 3.405, 6.625. Review the extract visually and refine the extent if needed.

**Accuracy gates:** OSM is not a survey-grade as-built plan. Independently validate Oshodi terminals 1–3, rail/skywalk, loop ramps, flyover levels, service roads, road directions and widths against official plans and imagery. This download does not provide live traffic, current potholes, flooding, elevations or bridge clearances. Multipolygon relations are not reconstructed in this lightweight first pass.

**Licence:** © OpenStreetMap contributors, ODbL. Preserve attribution: https://www.openstreetmap.org/copyright. Do not commit large raw extracts to GitHub.
