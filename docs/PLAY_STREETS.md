# Play maps, streets and entrances

## Overhead towns and street stops

Select a town in either world view to open the overhead plan. Pick a pin, then **Odamegyek**. The **Utca** card stays available beside the selected destination, including when the street is empty. It shows the number outside, the estimated journey and a thumbnail. In the street scene use **Várok** for a short wait or select a person. **Településtérkép** returns to the plan without changing Palor’s location. **Megnyitom** reopens his current stop for free. [Hungarian instructions and routine examples](UTCA_ES_NAPIREND.md)

## Laptop navigation

Open **Környék** in the top bar. Gold shows Palor’s position and planned path. Pink outlines the destination. Dashed lines lead to nearby stops. Times marked with + apply to the next leg. Select a stop for its full route, estimated arrival and people. **További közvetlen kijáratok** lists the rest of the exits at a busy junction. Hover over a direct connection to highlight its exit on the room photo.

**Keresés** starts with this area. Type a name to search the whole world. **Ctrl+K** and the map’s **Ki hol van?** directory also open a plan. Select **Egy lépés** to stop at the next door or **Odamegyek** to travel the entire route. **Esc** hides the panel and **Útiterv** restores a pending route. **Mégse** clears it. **Vissza** previews the return route.

Select someone to talk, write or arrange a meeting. **Odamegyek és megszólítom** checks his presence after travel. **Többeket megszólítok** opens the participant picker when several people are in a room. In an open one-to-one conversation, choose a local destination and **Menjünk együtt** to suggest moving together. A character can decline.

The desktop panel reads `GET /api/play/neighborhood?target=…`. All desktop window sizes use the same local route for estimates, invitations to walk together and travel once Palor has a starting location. On the relationship page an accepted appointment can show the expected arrival time. A late arrival offers an editable draft. Only the player sends it. Intercity previews use the car estimate until a transport mode is chosen.

## Map and camera

Drag, pinch or scroll to move. Arrow keys pan, plus and minus zoom, Home resets and 0 fits the map. The eye hides labels. Browsing and zoom alone leave Palor in place. The header tracks Palor independently of the camera. In a room the bottom photographs lead through its physical exits. On desktop, the room menu contains activities, people, details and figure calibration.

Three.js r180 uses a perspective camera over illustrative relief, matching day and night aerial images, moving light, water, road traffic and boats. This compressed geography is fictional. SVG navigation also works without WebGL and with reduced motion. Arrival sequences use existing location images and eligible videos.

## Streets and people

All nine destinations have photographic approaches. The generated exteriors establish atmosphere and do not establish new geography or canon. Original room photographs, night views and plans remain available. A labelled contextual backdrop covers missing photos. The exit strip shows each route once. Known door positions guide the approach and remain editable.

Counts and directory entries use one assignment per stable character ID at the most specific visible pin. For example someone in the forest appears there even if its parent car park is also visible. A separate directory lists the exact location. Street views show existing standing images where available. A person indoors remains at that venue. When a full figure is visible in a preview, its separate portrait is hidden.

Routine trips occupy half-open intervals on the game clock. A shift ends before the trip home, including any planned time in the locker and shower. For a fixed work start the character leaves early. The same building can contain multiple rooms without a street leg. A journey between towns has a departure street, time outside the visible maps and an arrival street. The map and observation share one position per character. The local view refreshes presence every 30 seconds while visible and idle. The standing portraits have no walk cycle.

Play uses the town node for local travel. A catalogue Utca/Street supplies the location ID and background when present. Elsewhere the scene uses the town's exterior and checks co-presence by town ID. Short walks, voluntary detours and work breaks can also bring people outside. The Creator's **Tervezett utak** list shows the projected trips from the stored schedule. A live appointment or event can take priority.

## Routes and presence

At Cigánytelep the junction connects the two branches. The ruin leads to the hideout and washroom. The other branch goes through the exterior of Sanyi háza. Older markers are projected onto the physical network without overwriting the originals. Unpositioned exits remain available as directional controls.

Run `node ops/audit-doors.mjs` to check town pins, room exits, arrival redirects and return paths with and without occupied vehicles. The report distinguishes playable rooms from grouping nodes, passages and transport assets. Reachability cannot verify the architecture behind every independent photograph.

Run `node ops/audit-placements.mjs YYYY-MM-DD --streets` for a seven-day snapshot review of routines, exceptions and sampled positions. Named reports stay outside the repository. Event participation alone does not establish physical presence. Verified historical exceptions are separate from source narratives. Ambiguous identities and unknown locations remain unresolved.

## Offline world view

Select **3D** on the world map. The browser remembers the choice. **2D** restores the SVG. WebGL failure also restores it. Drag to orbit, right-drag or Shift-drag to pan, and scroll to approach the cursor. Two fingers pan, pinch and turn. The keyboard offers arrows, Q/E, +/−, Home and focusable buttons. Reduced motion skips camera flights and animated journeys.

A town opens the same overhead plan as in 2D. The star tracks Palor. Select the portrait or count for the full roster. The visible view checks presence every 30 seconds and animates changes between visible pins. Short visits between samples can be missed.

The nine districts share a generated relief with local landmarks, changing light, moving water and haze. Buildings and distances are illustrative. Pécs is offset as in the original atlas. The three rail corridors follow station order with schematic bends. The scene uses the game's photographs at street and room level. It is not a surveyed street model.

## Historical experiments (2026-12-07)

The following approaches, zoom and walking controls describe earlier prototypes. The overhead plan replaced these local navigation modes on 2026-12-18.

### Street approaches

Desktop streets and rooms keep the photo grid closed until requested. Direction chevrons on the illustrated streets point towards selected destinations. A marked interior exit uses the same action as its entry in the grid. Zoom inspects without travel.

At the daytime Káloz junction the middle road leads to a residential lane, the green gate, the catalogue exterior and the living room. Leaving the home opens the lane. The road beyond the gate opens the existing crossroads photograph. The intermediate lane is an illustrative camera stop with no separate occupants, travel cost or database identity. It requires the matching exterior. The additional directions are staging choices and do not establish surveyed coordinates or new physical exits.

### Photo-based district zoom

In 3D, approach a district with the wheel or its plus button. The district uses the existing map image on approximate relief. Select a place or zoom in near its marker to inspect it. Pull back to return. Photo inspection leaves Palor in place. Travel still uses the game network.

The street directions come from proximity and bearings on the saved map. They are approximate. The three missing forest positions use shared display defaults. A street direction never adds a door to the game database. Where only an interior is available, the preview shows that room and labels nearby street directions separately.

Thirteen source views have hand-authored depth profiles. Three.js projects the original pixels onto a shallow surface and projects door targets through the same camera. This supports small changes of viewpoint. Hidden walls and intervening streets have no reconstructed geometry. Other views keep ordinary photo navigation. Reduced motion and unavailable WebGL also retain the original photographs. No inference runs during navigation.

### Continuous street prototype

On desktop, select 3D, approach Káloz with the plus sign and choose **Utcai séta · 3D**. The daytime photographic junction also offers the walk. The three mapped sites open at the corresponding street position. Drag to look, use WASD to walk, arrows to move or turn, the wheel to step, Ctrl-wheel to change the lens, or click the ground. The guide walks the route and can be stopped. Approach a labelled entrance and activate it again to enter. Escape goes back. The question mark gives access to the other photographs and the map.

The first segment connects the pub, garage, lane, family gate, garden and front steps. The three exterior models occupy one metre-scale scene. The house texture comes from its catalogue photograph, the junction and lane use existing illustrated views, and the distant trees use the linked street image. Hidden surfaces, distances and neighbouring houses are estimates. Scenery has no new doors in Play. The doorway uses the linked entry room image when available. Interiors still use Play scenes. The guide follows the paving. Free movement is bounded by walkable ground including the actual gap in the fence.

Camera motion is local. In preview, opening a door inspects the room. In Káloz, the threshold calls normal travel. Leaving returns to the street model. The street queries the existing cast and can display up to four available full-length figures. The camera does not create residents or change schedules. Other areas, nighttime and unavailable WebGL keep photo navigation.

To extend coverage, measure the next photo against known openings, build separate surfaces and align their ground and gate with the preceding segment. Add the walkable patches and route bends in metres. Bind each interactive entrance to an existing Play destination. Verify both directions, the exit view, the source image ID and fallback. The prototype does not infer unseen routes from a single image.
