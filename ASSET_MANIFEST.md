# Asset Manifest — TRC Danfo

## 1. Priority Mixamo 3D Character & Animation Pipeline (Active & Visually Verified)

### Supplied Mixamo Asset Inventory (`wandemcphill/TRC-DANFO`)
All supplied original Mixamo `.fbx` and `.zip` files were pulled from `https://github.com/wandemcphill/TRC-DANFO.git` and **preserved untouched** under `/public/assets/mixamo/`:
- **Raw supplied files**: `/public/assets/mixamo/raw/` (34 `.fbx` files + 2 original `.zip` archives)
- **Extracted Gesture Pack**: `/public/assets/mixamo/packs/gestures/` (16 `.fbx` files)
- **Extracted Locomotion Pack**: `/public/assets/mixamo/packs/locomotion/` (13 `.fbx` files)
- **Total inspected `.fbx` files**: **62** (programmatically validated with Three.js `FBXLoader`):
  - **1 Verified FBX 7400+ Skinned Mixamo Character**:
    - `/public/assets/mixamo/raw/Idle Transition (1).fbx` — `Alpha_Surface` & `Alpha_Joints` skinned meshes, **65 Mixamo bones**, **20/20 core bone match**, prefix `"mixamorig"`, auto-scaled from centimeters (`180.47 cm`) to `1.72 m`.
  - **59 Verified Animation-Only Mixamo FBX Files** (all 65 bones, 20/20 core bone match):
    - **49 files with `"mixamorig"` prefix** (direct match): `packs/locomotion/idle.fbx`, `walking.fbx`, `running.fbx`, `jump.fbx`, strafes/turns; `packs/gestures/happy hand gesture.fbx`, `angry gesture.fbx`, `dismissing gesture.fbx`, `acknowledging.fbx`, `weight shift.fbx`, head nods/shakes; `raw/Talking.fbx`, `Talking (2).fbx`, `Yelling.fbx`, `Standing Arguing.fbx`, `Angry Point.fbx`, `Sitting Talking.fbx`, `Sitting Angry.fbx`, `Stand To Sit.fbx`, `Sit To Stand.fbx`, `Stand Up.fbx`, `Look Around.fbx`, `Look Over Shoulder.fbx`, `Nervously Look Around.fbx`, `Walking While Texting.fbx`, `Having A Meeting, Male.fbx`, `Brutal To Happy Walking.fbx`, `Pick Up Item.fbx`, etc.
    - **10 files with `"mixamorig9"` prefix** (automatically retargeted to `"mixamorig"` via `retargetClipToPrefix()`): `raw/Beckoning.fbx`, `raw/Idle Transition.fbx`, `raw/Offensive Idle.fbx`, `raw/Running Backward.fbx`, `raw/Running Right Turn.fbx`, `raw/Running.fbx`, `raw/Seated Idle.fbx`, `raw/Standing W_Briefcase Idle.fbx`, `raw/Strafe.fbx`, `raw/Waving.fbx`.
  - **2 Preserved Legacy FBX 6100 Files (Unsupported by Three.js FBXLoader)**:
    - `/public/assets/mixamo/packs/gestures/Y Bot.fbx` and `/public/assets/mixamo/packs/locomotion/Y Bot.fbx` — binary FBX `FileVersion 6100` (Three.js `FBXLoader` requires FBX 7000+). Preserved untouched on disk; `/assets/mixamo/raw/Idle Transition (1).fbx` serves as the verified FBX 7400+ skinned Mixamo rig.

### Character Role Manifest (`src/games/trc-danfo/game/characters/mixamoManifest.ts`)

| Role Slot | Active Mixamo Source | Modular Non-Destructive Variations | Runtime Status |
| --- | --- | --- | --- |
| `player_driver` | `/assets/mixamo/raw/Idle Transition (1).fbx` | Live outfit/skin tint from Driver Setup, build scale, bone-parented cap / headwrap / sunglasses on `mixamorigHead` | `loaded_validated` (Visually Verified in Keke & On Foot) |
| `conductor` | `/assets/mixamo/raw/Idle Transition (1).fbx` | Conductor shirt/skin colors + cap; plays `yelling`, `beckoning`, `standing` | `loaded_validated` |
| `passenger_male` | `/assets/mixamo/raw/Idle Transition (1).fbx` | Per-commuter Lagos outfit palette & optional cap; plays `waving`, `walking`, `sitting`, `sitting_talking` | `loaded_validated` (Visually Verified) |
| `passenger_female` | `/assets/mixamo/raw/Idle Transition (1).fbx` | Per-commuter Lagos outfit palette, slimmer build scale & headwrap accessory | `loaded_validated` (Visually Verified) |
| `pedestrian_trader` | `/assets/mixamo/raw/Idle Transition (1).fbx` | Market outfit tones + headwear; plays `gesturing`, `waving`, `arguing` at Ojota & bus stops | `loaded_validated` (Visually Verified) |
| `mechanic` | `/assets/mixamo/raw/Idle Transition (1).fbx` | Navy coverall tint + cap at Baba Ibeji Auto Clinic & Lagos workshops; plays `talking` | `loaded_validated` (Visually Verified) |
| `traffic_official` | `/assets/mixamo/raw/Idle Transition (1).fbx` | High-vis lime LASTMA tint + cap at Island checkpoints; plays `angry_point` | `loaded_validated` |

### Animation Clip & Procedural IK Manifest (`mixamoManifest.ts`)

| Action Key | Bound Source File | Retargeting / Notes | Status |
| --- | --- | --- | --- |
| `idle` | `/assets/mixamo/packs/locomotion/idle.fbx` (8.33s) | Direct `mixamorig` match; instant weight-1 snap on spawn | `validated_bound` |
| `walking` | `/assets/mixamo/packs/locomotion/walking.fbx` (1.03s) | Direct `mixamorig`; `Hips.position` stripped for controller locomotion | `validated_bound` |
| `running` | `/assets/mixamo/packs/locomotion/running.fbx` (0.70s) | Direct `mixamorig`; Shift-sprint on foot | `validated_bound` |
| `standing` | `/assets/mixamo/raw/Standing W_Briefcase Idle.fbx` (14.33s) | Retargeted `mixamorig9 → mixamorig` | `validated_bound` |
| `talking` | `/assets/mixamo/raw/Talking.fbx` (5.93s) | Direct `mixamorig`; workshop mechanics & commuters | `validated_bound` |
| `yelling` | `/assets/mixamo/raw/Yelling.fbx` (7.83s) | Direct `mixamorig`; Danfo conductor calling destinations | `validated_bound` |
| `arguing` | `/assets/mixamo/raw/Standing Arguing.fbx` (20.80s) | Direct `mixamorig`; Agbero park disputes | `validated_bound` |
| `gesturing` | `/assets/mixamo/packs/gestures/happy hand gesture.fbx` (2.93s) | Direct `mixamorig`; Ojota market traders & commuters | `validated_bound` |
| `angry_point` | `/assets/mixamo/raw/Angry Point.fbx` (2.43s) | Direct `mixamorig`; LASTMA Island checkpoint enforcement | `validated_bound` |
| `waving` | `/assets/mixamo/raw/Waving.fbx` (3.17s) | Retargeted `mixamorig9 → mixamorig`; hailing commuters | `validated_bound` |
| `beckoning` | `/assets/mixamo/raw/Beckoning.fbx` (2.60s) | Retargeted `mixamorig9 → mixamorig`; doorway beckon | `validated_bound` |
| `sitting` | `/assets/mixamo/raw/Seated Idle.fbx` (4.17s) | Retargeted `mixamorig9 → mixamorig`; seated with `-0.78m` cushion offset | `validated_bound` |
| `sitting_talking` | `/assets/mixamo/raw/Sitting Talking.fbx` (44.07s) | Direct `mixamorig`; seated passengers conversing | `validated_bound` |
| `entering_vehicle` | `/assets/mixamo/raw/Stand To Sit.fbx` (2.23s) | Direct `mixamorig`; non-looping seat entry transition | `validated_bound` |
| `exiting_vehicle` | `/assets/mixamo/raw/Sit To Stand.fbx` (2.27s) | Direct `mixamorig`; non-looping seat exit transition | `validated_bound` |
| `looking_around` | `/assets/mixamo/raw/Look Around.fbx` (4.47s) | Direct `mixamorig`; roadside waiting awareness | `validated_bound` |
| `steering_ik` | Procedural Bone Overlay (`stepMixamoCharacter`) | Layers live steering wheel arm rotations over Mixamo `sitting` clip | `procedural_active` |
| `gear_change_ik` | Procedural Bone Overlay (`stepMixamoCharacter`) | Right-arm gear shift reach pulse on gear transitions | `procedural_active` |
| `mirror_check_ik` | Procedural Bone Overlay (`stepMixamoCharacter`) | Live `mixamorigHead` yaw synced to steering input | `procedural_active` |

### Missing / Custom-Required Animations
- Dedicated vehicle-specific **door-handle open / climb-into-Keke / steering-wheel grip / gear-lever reach / mirror-glance** clips are not present in standard Mixamo packs. Steering wheel tracking, gear-shift reach impulses, and mirror-check head yaw are implemented procedurally on top of the Mixamo skeleton in `stepMixamoCharacter()`.
- Runtime custom FBX/GLB inspection & driver override remains available in **Operations (`Tab`) → Mixamo Pipeline**.

## 2. Supplied 3D GLB Vehicle Fleet & Lagos Traffic Models (19 Models Preserved & Verified)
All 19 supplied `.glb` vehicle models from `https://github.com/wandemcphill/TRC-DANFO.git` are preserved untouched in `/public/assets/vehicles/`, normalized via `vehicleModelLibrary.ts` (`GLTFLoader` + uniform Lagos-scale length normalization + flush road grounding at `y = 0.01`), cached once per model, and visually verified in headless Chromium:
- **Player Commercial Fleet (4 Models)**:
  - `keke-napep.glb` (`2.65 m`) — Playable Keke Napep (open hollow cabin with Mixamo driver seated cleanly on front cushion) + AI Keke traffic
  - `korope-bus.glb` (`3.35 m`) — Playable White Korope Minibus + AI Korope traffic
  - `lagos-danfo-bus.glb` (`4.85 m`) — Playable Yellow Lagos Danfo (with roof rack), Title Screen showcase hero Danfo + AI Danfo traffic
  - `city-transit-bus.glb` (`8.40 m`) — Playable Lagos City Transit Bus + AI BRT/Transit traffic
- **Lagos Road Traffic Variety (15 Additional Models)**:
  - Buses & Trucks: `indian-tourist-bus.glb` (`8.20 m`), `yellow-school-bus.glb` (`8.10 m`), `green-garbage-truck.glb` (`6.80 m`)
  - Two-Wheelers: `blue-motocross-bike.glb` (`2.15 m`, Okada), `classic-roadster-bicycle.glb` (`1.85 m`)
  - Cars, SUVs & Exotics: `champagne-gold-suv.glb`, `champagne-luxury-sedan.glb`, `green-sedan-car.glb`, `burgundy-coupe-car.glb`, `1940s-convertible-coupe.glb`, `1960s-british-roadster.glb`, `black-sports-car.glb`, `blue-sports-car.glb`, `1990s-supercar.glb`, `cyberpunk-sports-car.glb`

## 3. Procedural World Materials, Billboards & Web Audio
- **Procedural PBR Materials (`proceduralMaterials.ts`)**: Runtime `CanvasTexture` generators for Lagos asphalt (lane markings & bump map), wet reflective road surfaces, concrete bridge decks, commercial building facades, Lagos Lagoon water, yellow/black Danfo striping, and radial contact shadows.
- **Physical 3D Advertising Billboards (`billboardSystem.ts`)**: 5 gantry & monopole 3D structures with live `CanvasTexture` and optional HTML5 `<video>` `VideoTexture` playback.
- **Procedural Web Audio (`audioEngine.ts`)**: Zero external audio files — real-time Web Audio oscillators & filtered noise for vehicle engines, dual-tone Lagos horn, rain ambience, fare chime, and collision thud.
