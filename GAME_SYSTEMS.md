# Game Systems Specification — TRC Danfo

## 1. Career Progression & Vehicle Fleet
- **Starting Capital**: ₦480,000 in `bankedSavings`; **0 owned vehicles**.
- **Vehicle Classes**:
  1. **Keke Napep (Tricycle)** — ₦450,000 · 3 seats · 56 km/h · No conductor · Restricted on Island VIP corridors.
  2. **White Korope (Minibus)** — ₦950,000 · 7 seats · 88 km/h · No conductor · **Cleared for Island / Marina**.
  3. **Yellow Danfo (Lagos Classic)** — ₦1,650,000 · 14 seats · 92 km/h · Conductor required · **Prohibited on Island VIP corridors (LASTMA enforced)**.
  4. **Lagos Mass Transit Bus** — ₦4,200,000 · 28 seats · 78 km/h · Conductor required · Cleared for Island corridors.

## 2. Authoritative Economy & Strict Robbery Accounting
- **Two Naira Buckets**:
  - `currentDayCash`: Fares and cargo payouts collected during the active shift (carried in vehicle).
  - `bankedSavings`: Protected bank balance (starting ₦480,000 + deposits + auto-banked shift closes).
- **Robbery Invariant**: `applyRobberyLoss()` mathematically deducts **only** a fraction of `currentDayCash`. `bankedSavings` and `historicalEarnings` are never reduced.
- **Operating Costs**: Fuel, mechanic repairs (engine, tyres, brakes, full overhaul), Agbero loading tickets, LASTMA fines, and daily conductor wages.

## 3. Connected Lagos Road Network & Bridges
- 12 interconnected nodes & 16 bidirectional road edges spanning Mainland (Ojota, Maryland, Anthony, Ikorodu Rd, Yaba/Sabo, Oyingbo/Iddo), Lagos Lagoon crossings (**Third Mainland Bridge** at 9.5 m elevation and steel-truss **Carter Bridge** at 6.5 m elevation), and Island (Marina/CMS, Victoria Island).
- Dijkstra GPS planner (`computeRoutePlan`) accounts for traffic congestion, flood-prone road segments during heavy rain, and vehicle Island restrictions, emitting contextual Lagos Pidgin conductor advice.

## 4. Passengers, Conductors & Contextual Encounters
- **Dynamic Demand**: Scales with morning/evening rush hours, twilight surge, light/heavy rainfall, traffic density, and conductor crowd-pull bonus.
- **Physical Boarding & Alighting**: Pressing `E` at bus stops opens the sliding door, alights commuters at their destination, and triggers waiting 3D commuters to walk to the vehicle door and take visible interior seats.
- **All-or-Nothing Group Charters**: Groups of 3–5 commuters require all seats available simultaneously. High fares raise contextual suspicion without guaranteeing robbery.
- **Agbero Park Levies**: Triggered when stopping at major Mainland parks; players can Pay, Negotiate (boosted by hired conductor skill), or Refuse & Pull Off (body wear penalty).
- **LASTMA Enforcement**: Driving a Yellow Danfo or Keke into Marina/Victoria Island restricted zones triggers a statutory fine and escort back to Oyingbo Mainland.

## 5. Fuel Stations, Scarcity & Mechanics
- **7 Branded 3D Fuel Stations** ranked from cheapest (`Nigerian Oil`, ₦640/L) to most expensive (`Summit Petroleum`, ₦750/L).
- **Fuel Scarcity Event**: Low-rank stations run dry, normal pump prices jump ~42%, and NPC Black Market jerrycans appear at ~2.85× normal price. Hired conductors can be dispatched on fuel errands.
- **3 Branded Mechanic Workshops** with varying price multipliers and repair quality ratings.

## 6. Continuous Clock, Weather & Flooding
- 24-hour clock transitions seamlessly through Dawn, Day, **Lagos Twilight (17:30–19:00)**, and Night, dynamically adjusting sun azimuth/elevation, sky/fog hue, streetlamps, headlights, and illuminated billboards.
- Weather states (`clear`, `overcast`, `light_rain`, `heavy_rain`) independently affect asphalt reflectivity, rain particles, wiper automation, braking/traction grip, and flood-prone roads.

## 7. Commercial Cargo & Physical 3D Advertising
- **Cargo Contracts**: Negotiable slider rate before accepting; vehicle collisions degrade fragile cargo integrity and payout.
- **Physical 3D Billboards**: 5 highway/bridge gantries & monopoles supporting static, animated LED ticker, and `VideoTexture` (`.mp4`/`.webm`) creatives, recording proximity/speed simulation impression estimates.
