# KaBoom!: working notes for Claude

A co-op game with a warm, painterly, grounded look (human crew, wood cabin, sandstone and pines; no ink outlines, no toy shapes): one shared vehicle that transforms between RV, plane and boat, on one map, with explosive physics. Design: `docs/DESIGN.md`.

## Standing rules

- No em dashes or double dashes in replies, docs, UI text or comments. Plain language.
- The title logo (`71_logo.js`) wears the camper's paint: cream, orange stripe, green skirt, with a lit bomb and a camper wheel for the two o's and a copy of the real camper (`Logo.car`) flying out. Keep the letters pale against the dark blast, never orange on orange.
- UI font is Fredoka. No blocky, condensed or typewriter fonts.
- The plane must never be able to skip the map. After touching terrain, zones, hubs or flight, run `node tools/simtest.mjs plane` (every leg but the canyon must say blocked) and `node tools/simtest.mjs full` (must say FINISHED).
- Planes fly freely except through the four `GATES` in `12_zones.js` (ridge, goose canyon, magnets, waterspouts). A gate pushes back anything in plane form, and anything of any form well above the real route.
- The crew are seven original animated film characters: round and chubby (Henry asked for this), funny, big headed, with huge glossy eyes, thick brows, silly noses and stubby legs. Every one has a silhouette of their own (`BUILD`, `FACE`, `topHair` in `43_people.js`). Never let one drift toward a known character: no big moustache with overalls. Skin and clothes are smooth sculpts (`smoothNet`) on a 14 bone skeleton (13 for the body with ankles, plus one that lets the belly jiggle); legs are sculpted long and shortened by `stub`. Eyes, brows and mouths are placed on the face with `faceOf(i).front`. Moods (`smile`, `grin`, `shout`, `grit`, `worry`) pick the mouth, lids and brows in `pose`. Small face parts and hats pass `1` as the third argument of `part` so they are never simplified. In `pose` (`44_art_vehicle.js`) every joint goes through `spring`, so never set a joint straight to a new angle; the walk cycle is added on top and its pace is tied to the real speed so feet do not slide. Other players glide between network updates on a spring in `Remote.update`. Animals are realistic, sculpted in `45_animals.js`; do not go back to simple spheres.
- The wild country around the route is in `11_wild.js` (peaks, lakes, rivers, roads, PLACES), `21_places.js` (what stands where, solids included), `25_things.js` (jobs, shop, gnomes, sky courses) and `45z_wild_art.js` (models). The delivery route itself must stay as it is. Lists that travel by index over the network (trees, barrels, shacks, gnomes) must be the same on every quality setting.
- The camper is one sculpted body, not stacked boxes: shell, doors, glass, furniture, wings, hull, duck, cake and luggage are in `43z_camper.js` (signed distance shapes through `sculpt`, plus `loft`, `lathe`, `tube`). New props should be made the same way. Body paint, stripes and the wood lining come from material 13 (BODY) in `40_art_kit.js` by position, so its outline numbers must match `bodyOuter`.
- Leaving the water must never kill the crew: a flooded RV or plane turns into a boat, and every shore must be drivable. Check with `node tools/simtest.mjs shore` (0 wrecks everywhere; two cases that end NOT OUT are the test driver steering along a channel, and Grandma's when the trip is already won).
- Plane keys (Henry's choice): Space throttle up, Shift throttle down, W nose down, S nose up. The arrows match W and S.
- Mystery crates open with E held or a close blast (`Loot` in `25_things.js`); side job crates stay sealed. Check with `node tools/simtest.mjs crates`.
- Punching, carrying and throwing crew mates is `Brawl` in `25_things.js`: host decides, never costs crew health, people in seats are safe, a carried player can always wriggle free, and the host can switch it off in Settings. Check with `python3 tools/fighttest.py`.
- Speed: every painted shape goes through `lighten` / `slim` in `39_slim.js` (meshoptimizer 1.3, MIT, inlined), which shares corners and drops triangles that change nothing visible; `Lod` hides small far things and swaps far animals. Keep new models going through it. Noise in shaders is one read of a small 3D texture (`U.nz`); any material using `NOISE` needs the `uNz` uniform. Point lights are skipped where they do not reach. `Game.adapt` lowers resolution, shadows, grass and distance by itself when the frame rate is low.
- Races (`26_more.js`, added to `SKY`), paint (`PAINTS`), fishing (`Fishing`, `Rod`), day and night (`Night` in `47_extras.js`) and trophies (`Trophy`, kept in the browser). Night must stay readable. Check races, fish and paint with `node tools/simtest.mjs races` (all must finish).
- Hitchhikers (`Hitch`), rain (`rainAt`), the saucer (`Ufo`), radio stations and dances are in `27_fun.js` (rules) and `49_fun_art.js` (pictures and tunes). Rain is worked out from the shared clock, never sent; it may loosen fast corners but never climbing grip, so add the word `rain` to any simtest mode after touching it (`full 0 rain` and `full 2 rain` must say FINISHED). The saucer only comes at night, lifts at most about 10 m, never moves the vehicle along the map, and leaves by itself. B on foot dances, N aboard changes the radio. Check with `node tools/simtest.mjs fun`.
- The world runs from snow country in the west (x below `SNOW`, always snowing, no water, frozen `ICE` lake) to the Loose Change Islands in the east (x above `ISLES_X`, reached after Grandma's). Both are in the first and last gate legs, so they never open a shortcut. Models are in `45zz_lands_art.js`. Trees are kind 4 (palm) and 5 (snowy pine).
- Adventures are the `QUESTS` list in `28_quests.js` (rules, steps: go, find, honk, chase, catch, match, shoot, boss) with pictures in `49_quest_art.js` (`Cast` sculpts each creature the first time it is needed). The state is `S.q` and `S.qDone`. The cheese train (`Train`) and the whale are worked out from the clock, never sent. After any change run `node tools/simtest.mjs quests` (eleven must finish) and `roads` (all driven, no STUCK).
- `S.found` and `S.qDone` hold more than 31 marks: use `bitOn` and `bitCount`, never `1 << i`.
- `ROCK_SEED` in `20_sim_world.js` fixes the rocks on the delivery route. Do not change it without running `full 0` and `full 2`: some layouts block the river.
- `Settings.from` picks where a trip starts (`STARTS` in `90_main.js`); `S.home` is where the crew wakes up after a wreck in the new lands.
- Leaves, grass and soil use `matte` shading in `40_art_kit.js` (no highlights, much cheaper). `Game.top` limits sharpness by total pixels. `Tidy` in `39_slim.js` simplifies shapes in small steps after the title appears; never put that work back into start-up.
- Nothing may be built from scratch each time it appears. People parts, hats and cargo go through `part(key, make)` in `39_slim.js` (built once, then shared) and leave through `Crew.drop`. New meshes using `MAT` that are skinned, instanced or do not receive shadows need `Vary.on(root)`. Look near a point with `Near.get(list, x, z)`, never by looping over all of `TREES` or `SOLIDS` each frame. To check for leaks, drive between towns a few times: `renderer.info.memory.geometries` must stop growing.
- `Shade` in `39_slim.js`: shadows are cast by simple copies (`Shade.add(mesh, simple)`), things inside the camper only cast them while the camera is inside, and the camper, people, buildings and peaks swap to lighter shapes with distance. Far shapes must look the same when zoomed in (compare `Shade.F` near and far). Tiny parts never cast shadows; fingers are not drawn past 28 m, faces past 48 m.
- Draw order matters: things first, then grass (2), then the ground (3, the dearest paint), then the sky (5, last). Do not paint the sky first.
- Hidden top level objects do not get their world position updated (`Game.still`); it happens in the frame they are shown.
- Most lines here are long, so never put a `//` comment in the middle of one: it switches off the rest of the line. Use `/* */`.
- Never put a field called `k` in the data of `Sim.fx`: it overwrites the event name.
- Fires must stay rare: hard crashes and close blasts only, never at random on a healthy vehicle, and at most one every 40 s (`addProblem`). At full throttle the plane must lift off by itself in about 3 s, on land and water: check with `node tools/simtest.mjs takeoff`.
- The octopus grabs once per trip and always lets go: three honks, or 18 s, or leaving boat form (`simtest.mjs octopus`).
- Runtime dependencies: three 0.180.0 and cannon-es 0.20.0 from jsdelivr, plus the inlined simplifier. Everything else is generated in code.
- `src/main/60_net_transport.js` comes from BlockfrontX. Fix bugs in both.
- Original characters only. No blood: people get bonked and see stars, cows bounce.

## Layout

`src/main/NN_name.js` files are joined in name order into one module (shared scope) by `node build.mjs`, which writes `index.html`. GitHub Pages serves `main`, so pushing a fresh `index.html` to `main` publishes it.

## Testing

- `tools/simtest.mjs full|plane|takeoff|shore|octopus|crates|races|fun|quests|roads|fly|forms [hub] [-v]`: real physics and rules in Node, no picture. Fast.
- `tools/nettest.py`: two players in two tabs over the room code.
- `tools/t.py`: helpers for headless screenshots (`step`, `shot`). `KB_LIB` points at a node_modules with three and cannon-es. No GPU in the cloud container, so never judge frame rate there.
- URL options: `?auto&cp=2` starts at hub 2, `?q=low|medium|high`, `?net=local` plays between tabs, `?relay=ws://host:port` uses `relay.mjs`.
