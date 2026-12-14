# Naija Free Pack - Surulere Houses, Road Kit and Props

Modular Nigerian (Lagos / Surulere) environment pack, modelled from scratch in Blender and optimised for Unreal Engine 5. No third-party assets are included.

## Contents
- 01_Houses: 4 house types x 4 variants (HouseOnly, Compound_Unfurnished, Compound_Furnished, Compound_LivedIn). FBX, 1 unit = 1 m, +Z up, origin at the SW outer corner, front faces -Y.
  - Bungalow_3Bed, FaceMeIFaceYou (ten rooms + communal WC block), Duplex (2 storeys + balcony), BlockOfFlats_3Storey
  - Modular: Shell (walls, floors, door/window frames, baked texture), Ceil, Trim, Roof (hide for interior views), separate Door_xx and Window_xx objects with pivots at the hinge, SecurityDoor_xx, Bars_xx, Railing_xx, Gate_Leaf_x, Fence, Yard, Graffiti
  - Furnished and LivedIn variants add furniture / household props as separate objects
- 02_Road_Kit/Individual_Pieces: 65 road pieces (about 123,367 tris in total)
- 03_Furniture_Props: 29 props (low poly)
- 04_Parody_Billboards: 5 original parody billboards (fictional brands only)
- 05_Modular_Parts: doors / windows / bars / railings / gates per house type
- 06_Listing_Images: preview renders (1920x1080 JPEG)
- 07_Textures: Shell base-colour atlases and the alpha-masked cards used for ornate bars, security doors and railings

## Optimisation notes
- Ornate window bars, security doors and balcony railings are alpha-masked cards (2 tris each) with the detail baked into a texture. Use a Masked blend mode using the texture alpha in UE5.
- Walls, floors and frames are joined into one Shell mesh per house type with one baked base-colour atlas (2048 px, 4096 px for the block of flats).
- Doors, windows, gates and props were decimated; hinge pivots are unchanged.
- Wall decals sit 1-2 cm off the wall (no z-fighting); duplicate coplanar faces were removed.

## Triangle counts (triangulated, whole variant)

| House | Variant | Tris | Objects |
|---|---|---|---|
| Bungalow_3Bed | HouseOnly | 13,805 | 31 |
| Bungalow_3Bed | Compound_Unfurnished | 21,840 | 36 |
| Bungalow_3Bed | Compound_Furnished | 30,258 | 64 |
| Bungalow_3Bed | Compound_LivedIn | 35,558 | 82 |
| FaceMeIFaceYou | HouseOnly | 17,516 | 46 |
| FaceMeIFaceYou | Compound_Unfurnished | 26,037 | 51 |
| FaceMeIFaceYou | Compound_Furnished | 43,907 | 113 |
| FaceMeIFaceYou | Compound_LivedIn | 52,463 | 145 |
| Duplex | HouseOnly | 17,616 | 55 |
| Duplex | Compound_Unfurnished | 25,976 | 60 |
| Duplex | Compound_Furnished | 35,095 | 91 |
| Duplex | Compound_LivedIn | 39,490 | 106 |
| BlockOfFlats_3Storey | HouseOnly | 31,985 | 142 |
| BlockOfFlats_3Storey | Compound_Unfurnished | 39,121 | 147 |
| BlockOfFlats_3Storey | Compound_Furnished | 68,989 | 255 |
| BlockOfFlats_3Storey | Compound_LivedIn | 80,789 | 291 |

## Known limitations
- Wall shell still contains hidden interior faces from closed wall boxes (they are not visible); a future pass can strip them.
- No ambient-occlusion bake yet. Lumen handles it in UE5.
- Some small coplanar overlaps between adjacent door / railing parts may remain.

## Licence
Author: Melange Studio Games. This release is offered under the license displayed on its marketplace listing.