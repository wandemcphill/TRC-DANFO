# Oshodi–Ikeja Geographic Foundation — Data Intake & Audit

Status: **Foundation prepared; GIS acquisition and ground-truth validation remain open.**

This document establishes the source-data contract for the first geographically validated TRC Danfo district build. It does not certify any road geometry as accurate and does not authorise replacing the existing playable world until the replacement passes validation.

## 1. Target corridor and provisional area of interest

Initial scope: Oshodi Transport Interchange → Bolade → Mafoluku → Airport Road / Shogunle → Ikeja approach → Ikeja core.

A provisional query envelope for initial data discovery is:
- south latitude: 6.535
- west longitude: 3.315
- north latitude: 6.625
- east longitude: 3.405

This rectangle is only a discovery envelope. The final AOI must be a reviewed polygon that follows the actual corridor and includes necessary connecting roads. Do not use the rectangle as the playable-world boundary.

Coordinate source CRS: EPSG:4326 (WGS84). Blender export coordinates must be transformed to a documented local metric CRS/origin. Preserve source coordinates and transformation metadata.

## 2. Source register

| Source | Intended use | Licence / caveat | Intake status |
|---|---|---|---|
| OpenStreetMap | Road centre-lines, junctions, building footprints, railway, transport features | ODbL; retain attribution and comply with share-alike obligations for derived database | Source identified; corridor extract not yet checked in |
| Ikeja Roads and Boundaries (BW Analytics / OGDI) | Ikeja road condition attributes, drainage, streetlighting, ward boundaries | Lanfrica record identifies CC0 1.0; verify the underlying Harvard Dataverse record and its files before ingestion | Dataset identified; download and schema inspection pending |
| Lagos State Revised Ikeja Model City Plan | Road hierarchy, land use, proposed/protected transport corridors | Official planning map; planning proposals are not proof of as-built conditions | Reference identified |
| Oshodi Transport Interchange EIA (EAD) | Oshodi Loop context, site layout, road network, terminals and project geography | Official EIA document; extract map references and distinguish proposal-era plans from current as-built state | Reference identified |
| Oshodi interchange GIS guide map (Geoinfotech) | Roads, settlements, rivers/water bodies, railway and interchange reference | Confirm reuse rights for map imagery/derived data before redistribution | Reference identified |
| Field photographs / local validation | Actual signage, bridge geometry, road condition and landmarks | Obtain consent/permission where required; record capture date and viewpoint | To be collected |

Primary references:
- https://www.openstreetmap.org/
- https://www.geofabrik.de/data/download.html
- https://lanfrica.com/en/record/ikeja-roads-and-boundaries
- https://doi.org/10.7910/DVN/2TRBWN
- https://lasbca.lagosstate.gov.ng/wp-content/uploads/2021/07/IKEJA-LAND-USE.dwg_.pdf
- https://ead.gov.ng/wp-content/uploads/2020/08/Oshodi-Interchange.pdf
- https://geoinfotech.ng/project/guide-map-of-oshodi-transport-interchange-located-in-lagos/

## 3. Required GIS layers

1. `roads`: centreline geometry, OSM/source ID, name, class, surface, lanes, oneway, access, bridge/tunnel/layer, maxspeed if sourced, width if sourced, source and confidence.
2. `junctions`: point geometry, connected road IDs, legal turn movements, signal/crossing attributes and validation status.
3. `road_surfaces`: optional polygon geometry for carriageway boundaries, medians, service roads, BRT lanes and shoulders.
4. `bridges_structures`: footprint/line/point geometry, structure type, deck elevation, clearance, approaches, source and confidence.
5. `railway`: track geometry, station/platform points, crossing and overpass relationships.
6. `buildings`: footprint polygons, source ID, name/use/height where known, landmark importance and confidence.
7. `transport_places`: terminals, bus stops, parks, BRT stops, railway stations and pedestrian access.
8. `districts`: reviewed district polygons and stable district IDs used by streaming and ad targeting.
9. `hazards`: point/line/polygon geometry, hazard type, severity, observed_at, source, confidence, status, valid_until and last_verified_at.
10. `traffic_observations`: road/segment ID, direction, observed_at, time window, speed/volume/density, source and confidence.
11. `advertising_inventory`: only verified or explicitly designated in-game billboard locations, safe viewing direction, format, district ID and sightline/safety review.

Never convert a news mention into a precise hazard coordinate unless the location is independently geocoded and verified.

## 4. Road and hazard data rules

- Missing lane counts, widths, speed limits or turn restrictions stay null/unknown; do not fill them with guessed values.
- Preserve original source attributes separately from normalised game attributes.
- Distinguish OSM `bridge`, `tunnel`, `layer`, `oneway`, `access`, `junction` and turn-restriction relations where available.
- A road graph edge must connect to real junction nodes. Visual proximity is not connectivity.
- Hazards have a time dimension. Historical reports, recurring seasonal risk and currently verified active hazards are different states.
- No pothole/flood decal is placed in the production scene without a verified location and evidence record.
- Traffic profiles are simulation scenarios until a reliable, licensed live feed is integrated.

## 5. Current codebase audit — findings

### Existing world and navigation

The current `src/games/trc-danfo/game/roads/roadGraph.ts` is a hand-authored abstract graph for Ojota, Maryland, Anthony, Ikorodu Road, Yaba, Oyingbo/Iddo, Third Mainland Bridge, Carter Bridge, Marina and Victoria Island. It has no Oshodi or Ikeja district nodes and uses local synthetic x/y/z positions rather than geographic coordinates.

The file assigns fixed `potholeDensity`, `floodProne` and `baseTraffic` values to edges without an evidence record or observation timestamp. These values are suitable only as provisional game-simulation parameters; they must not be presented as verified real-world road conditions.

The current `worldBuilder.ts` builds roads between those abstract nodes and creates a broad mainland/lagoon/island scene. It is a playable prototype foundation, not the Oshodi–Ikeja geographic blockout.

**Migration rule:** preserve the existing world as a legacy playable prototype. Build the new corridor as a separate data-driven district package. Do not overwrite the current graph or scene until GIS validation and regression tests pass.

### Existing advertising

The project already has:
- physical gantry, monopole, roadside and street-panel billboard rendering;
- static image, scrolling ticker and video-loop creative support;
- day/night illumination;
- local campaign selection by billboard slot;
- proximity/speed-based client-side impression estimates.

The current `AdCampaign` type is attached to a single `billboardId` and has no explicit campaign scope (platform-wide / Lagos-wide / district-targeted), target district list, schedule timestamps, budget, approval status, frequency cap or server-verifiable view event. The bridge has campaign retrieval, booking and impression-report methods, but client-side estimates are not billing-grade.

**Required next contract:** separate campaign eligibility/targeting from physical billboard inventory. A campaign should be eligible for a set of districts and can be assigned to multiple compatible slots; a billboard remains a physical placement. General TRC campaigns should be eligible across configured districts, while Ikeja-targeted campaigns should only serve in Ikeja. The server must make final eligibility, approval, scheduling, billing and impression decisions.

### Existing spectator system

The project already has:
- a `spectating` game phase;
- spectator identity permission;
- `listAvailableSessions`, `joinSession` and `leaveSession` bridge methods;
- a local camera that follows simulated AI commercial traffic.

The current `TRCSpectatorSession` contains session metadata only. There is no verified production transport for authoritative live vehicle snapshots, match clock/state, camera targets, replay timeline, season broadcast feed or spectator delay. Existing documentation explicitly says live Danfo Duel and multiplayer spectator mode are not production services yet.

**Required next contract:** authoritative server-side session discovery and access control, low-bandwidth state snapshots/deltas, sequence numbers/timestamps, interpolation, reconnect/resync, spectator capacity, privacy/consent, moderation and optional competitive delay. Driver seasons need a season event/results feed and broadcast session lifecycle.

## 6. Existing asset inventory — documented, not re-inspected on disk in this task

The repository documentation records preserved GLB vehicle/world assets and a Mixamo/UAL character pipeline. Asset manifest lists 62 FBX files inspected with Three.js FBXLoader, 19 supplied vehicle GLBs, and a set of reusable road/street props in the host app's public asset copy. Verify actual files, dimensions, transforms, texture payloads, licences and performance before use in the new corridor.

Do not rename, delete, overwrite or bulk-convert original source assets. Derived optimised GLBs must be stored separately with a manifest mapping each derivative to its original file and conversion settings.

## 7. Data validation gates before Blender blockout

- [ ] Download and inspect the Ikeja CC0 dataset; confirm Dataverse file list, schema, coordinate system, coverage and release/version.
- [ ] Acquire a corridor-clipped OSM extract; save extraction timestamp, query/AOI polygon, OSM attribution and licence notes.
- [ ] Obtain the Oshodi interchange plan/EIA maps and georeference them only where control points and map scale support it.
- [ ] Compare Oshodi roads/terminals/ramps with current aerial and street-level references.
- [ ] Validate each major junction's legal connections and directionality.
- [ ] Validate bridge approaches and deck elevations independently.
- [ ] Produce a top-down GIS review map and discrepancy log.
- [ ] Freeze a versioned GIS dataset only after review.
- [ ] Generate a separate Blender blockout from that version.

## 8. First Blender deliverable

`Oshodi_Core_Geographic_Blockout_v1` must contain only validated:
- road centre-lines and carriageway surfaces;
- service roads and medians;
- interchange loops and ramps;
- Terminal 1, Terminal 2 and Terminal 3 footprints;
- skywalk/pedestrian bridge and railway relationships;
- bridge/flyover decks and approaches;
- junction nodes, direction arrows and survey markers.

No decorative traffic, crowds, invented hazards or advertising placements are required in this first blockout. Advertising inventory will be added only after safe, physically plausible locations are validated.

## 9. Acceptance criteria

- All displayed road geometry is derived from a versioned GIS source layer.
- Road topology and legal turns pass automated graph checks and manual map review.
- Elevation transitions are continuous at bridge/ramp connections.
- Every landmark and hazard has source provenance.
- Unknown attributes remain explicitly unknown.
- The new district can be loaded independently and does not regress the existing playable prototype.
- A Blender export manifest records dataset version, CRS transform, asset versions and build timestamp.
