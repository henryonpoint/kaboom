# KaBoom! design

## 1. Architecture

The host runs all rules. Everyone else sends what they press and draws what the host says.

- **One state object** (`G.S`): form, transformation in progress, damage, fuel, water, fires and leaks, checkpoint. It is plain JSON, so it is sent as is, and a new host can carry on from it.
- **One vehicle body** in the physics world. Each form is a controller in `CONTROLLERS` that is swapped in when the transformation lands. Damage, water and cargo belong to the vehicle, so they carry across forms.
- **Two physics worlds.** The outside world holds the vehicle and scenery. The cabin is its own small world whose gravity is the felt gravity inside the vehicle: tilts, bumps, blasts and free fall all come from that one vector. That is why people and cake slide around without jitter at any speed. Things move between worlds when they fall out.
- **Restrictions are data.** `ZONES` plus `ZoneRules.evaluate()` take the vehicle's state and return thrust, lift, downdraft, turbulence and damage. The physical gates are built into the terrain table.

## 2. Stack

three.js 0.180 for drawing, cannon-es 0.20 for rigid bodies, custom code for tyres, wings and buoyancy (steadier than general purpose vehicle classes), and the BlockfrontX room network (public MQTT relays for introductions, then WebRTC, star around the host, host handover). GitHub Pages hosts one HTML file.

## 3. Modules

| File | Job |
| --- | --- |
| `10_terrain` | The map as one table: heights, water, mud, hubs, rings |
| `12_zones` | Airspace rules and the no skipping rule |
| `20_sim_world` | Solid scenery, cabin world, cargo, barrels, boulders |
| `22_vehicle` | Rigid body, form controllers, winches, felt gravity |
| `24_sim` | Transformation, explosions, damage, hazards, checkpoints, crew commands |
| `30_player` | First person crew, walking in a moving vehicle, interaction |
| `40`, `42` | One painted material (wood, cloth, skin, metal, stone from vertex ids), leaf cards, terrain, water, sky |
| `43` | People: bodies, garments, heads and hair sculpted as blended solids, skinned to a small skeleton |
| `44` to `48` | Vehicle and cabin, crew animation, first person hands, smoke and fire, sound |
| `60`, `62` | Room network, snapshots, joining late, host handover |
| `70`, `90` | Menus, touch, camera, boot |

## 4. Why a plane cannot skip the map

The plane flies freely over most of the map. Four storm gates cross the whole valley, at any height, and blow it back the way it came: on the ground, on the water, or in the air. Changing shape in mid air or landing on top of the ridge does not get around them.

| Leg | Wants | What stops a plane |
| --- | --- | --- |
| Tallpine Woods | RV | Nothing: fly here as much as you like |
| Squeeze Ridge | RV | An 84 m ridge under a storm, and a tunnel narrower than the wings. Before it, a plank bridge with no railings. Rockslide: bomb it |
| Goose Lake and river | Boat | The lake is open. The river canyon belongs to the geese |
| The Big Nope | Plane | This one is the sky lane. Fuel is short, so fly the rings. Bounds left, right and up |
| Magnet Mile, Slip Hill | RV | Magnets, a low bridge, a second rockslide, and mud that needs the winch |
| Bad Mood Ocean | Boat | Waterspouts, mines, and something with tentacles |

On top of that every hub must be visited in order, on the ground. Fly past one and you have 25 seconds to turn around before Doreen tows you back.

## 4b. The wild country

The route runs through the middle of a map 5.2 km long and 2 km wide. Side roads, bridges and rivers lead to 25 places: a town, five more shops, three camps, a farm, a mine, a ghost town, a fun fair, a fishing village, a lighthouse, mesas with a rope bridge, an observatory, a dinosaur dig, a volcano. Storm gates are mountain ranges that cross the whole map.

Things to do there: side jobs (park at a place, take the box to another, hurry for a bigger tip), discoveries, thirty hidden gnomes, four sky ring courses, stunt ramps that pay for distance, 28 condemned shacks to blow up, campfires that heal, and shops that sell upgrades. Press M for the map.

## 5. Slices

1. Done: vehicle, RV form, walking crew, two player rooms.
2. Done: transformation, zones, plane and boat.
3. Done: full map, cargo, disasters, explosions, finish.
4. Next candidates: live voice by distance, side deliveries, vehicle paint, a harder "two cakes" run.

## 6. Moments to try

- Transform to a boat in mid air over the lake. It counts as landing.
- Copilot bombs the rockslide while the driver is still accelerating.
- Two people press different form buttons at once.
- Open the back door on takeoff with bowling balls aboard.
- Bomb jump the RV up Slip Hill instead of using the winch.
- Everybody honks at the octopus. Nobody is steering.
