# Night Drive

Portfolio of Yunus Been Hashem, "the city that remembers": drive a black flying car through a rainy city at 2 AM and read the work on billboards. It opens inside the car. Vite, TypeScript, plain Three.js inside React Three Fiber (`src/stage/`, Yunus asked). No other framework, no backend.

## Commands
`npm run dev`, `npm test`, `npm run build` (type check + build), `npm run preview`

## Where things live
- `src/data/profile.ts`: every fact shown on the site. Keep it true; nothing is written anywhere else.
- `src/data/radio.ts`: original radio and place lines. `src/core/places.ts`: where the story places are.
- `src/data/journal.ts`: Yunus's own diary lines for the burning Journal tower. Deeply personal: never rewrite or add any.
- `src/core/`: city, districts, roads, flight, `nav.ts` (autopilot), tour, film camera, `outland.ts` (desert, shore), `doors.ts` (gates), `journey.ts` (black hole trip, 5 legs), `weather.ts` (seasons), `score.ts` (which song where), `synchro.ts` (1:11 clock), `cipher.ts` (cicada hunt). `echo.ts` (tape of your own drive), `constellation.ts` (your own stars), `pad.ts` (game controller), `newyear.ts`. Deterministic, no Three.js, tested in `tests/`.
- Also in `src/core/`: `hours.ts` (45 wall clocks, numbers in `data/angels.ts`), `parade.ts` (stars by size, `data/suns.ts`), `forms.ts` + `shapes4.ts` (fractal, 4D and chess buildings on their plots), `spiral.ts` (the way of light that carries the car), `origami.ts` (real folds). `outland.ts` also has the library, the sponge, the parted sea and the painted chamber.
- `src/world/visions.ts` is weather that belongs to one place (volcano, Saturn, aurora, bolts, sprites, falling fire); `firestorm.ts`, `ruin.ts`, `omens.ts` (eclipses, the watching star) are what they say. `solid()` in `world/forms.ts` already declares `uTime` and `vWp` for the fragment shader.
- The land: `plan.ts` (districts), `planet.ts` (the world is a small planet: positions wrap, shaders bend), `maze.ts` (labyrinth, west), `bent.ts` (streets rolled into a tube, and a street that folds overhead), `sculptures.ts`. Each has its twin in `src/world/`.
- Words: `tell()` in `game.ts` is the only way the city speaks. It shows on the dashboard's right screen (`drawSignal` in `ui/dials.ts`) while the html class `dash` is set (that screen is in sight, `Cabin.reads`), otherwise as one tiny line in the corner (`#line`). `#note` carries the same words for screen readers, and `#prompt` is the small E or tap key.
- `core/craft.ts` + `world/craft.ts`: Voyager 1, Hubble and James Webb, modelled in real metres, solid, each with its light-time line in `data/radio.ts`.
- Sound: `core/composer.ts` (the score), `core/soundscape.ts` (what plays where), `src/audio/` (`bake` instruments, `band` plays, `car`, `city`, `touch` cues, `desk` mixer, `sound` joins them).
- `world/warm.ts` builds the shaders. `world/posters.ts` paints the ads.
- `src/world/`: one file per thing you see. `atmosphere.ts` has the shared haze and noise. `gates.ts` also has the mirror tunnel, which the black hole trip shares.
- `src/world/cockpit.ts` is the interior's shape, `cabin.ts` draws it (glass, rain, light, motion), `ui/dials.ts` paints its screens. `landmarks.ts` has the story places.
- `src/world/trip.ts` is loaded only when the car falls in. `tools/bake-fractal.ts` makes `public/fractal*.webp`.
- `src/game.ts`: ties it together (states, camera, input, HUD). `src/ui/content.ts`: panel and plain-page HTML, also built into `index.html` for people without JavaScript.
- In development, `window.__game` has `skip(seconds)`, `go(id)`, `open(id)`, `ride(seconds)` for quick checks.

## Design rules
- Mood: lonely but vibrant, an abstract lucid dream, realistic and never cartoonish. Blade Runner haze, Cowboy Bebop, Matrix code, astronomy. No bounties, no shooting, no real brands or copied film art.
- The car is black. The black hole is the hero: keep the canal axis clear above it.
- League Gothic for display, B612 for text. Text contrast at least 4.5:1, touch targets 44px.
- Light is HDR until the film pass in `post.ts`, the only place with tone mapping.

- Palette: charcoal #17191C, amber #B66D43, cyan #287F91; crimson #9D333A rare, green #4B9B65 for code, neon and the guide moth. No purple except the temple sky.
- No big text in the city, only small terminal lines. Exceptions: one League Gothic title per billboard, clock digits, the chrome figure's question, the Journal tower, the award, the initials on the old screen.
- Weather and season belong to a place, so rain is not everywhere, and the air blends between places (`airAt`).
- No map: the city should surprise. The top bar hides until the mouse, a tap or the keyboard reaches it.

## Gotchas
- `Reflector` copies the eye's layers: `ground.ts` sets its camera back to layer 0, or everything marked `NO_REFLECT` is drawn twice.
- `drawImage` or `toDataURL` of the canvas only works in the same task as a draw (`photo()` in `game.ts`).
- A shader that uses `NOISE` needs the `tNoise` uniform (`glow()` and `...shared` give it).
- Dense glowing points use max blending; additive burns out to white up close.
- `Cabin.mask` hides the street behind the dash; keep it in step with the cockpit shape. It is most of the cabin's frame rate.
- `data-cam` and `.coarse` are both on `<html>`: write `[data-cam="cabin"].coarse #x`, with no space between them.
- Vite allows one dev server per project: point browser checks at the running one.
- After moving boards, streets or `viewSpot`, run the tests: the autopilot is checked from four corners and from every board to every other.

- A mesh whose vertices are placed in its shader needs `frustumCulled = false`, or it vanishes.
- `draw()` hides the desert when it is out of view; `scenery` must show it again every frame.
- `SOLIDS` (forms and chess) are solid but not in `city.boxes`: anything that plans a path must read both.
- `planet.ts` patches every vertex shader. One that must not bend has `.xyww` or the word `FLAT` in it.
- Materials start hidden until `warm.ts` has built them, nearest first; `__game.stop()` finishes them at once. Anything the visitor needs in the first seconds goes into its `first` list. Materials made later are not touched.
- `bent.ts` mirrors its plan, so its materials draw `BackSide`. Keep `toWorld` in step with the shader's copy.
- `outland`, `maze`, `planet` and `bent` must not import values from `city.ts` (circular).
- `adapt()` must count slow frames. When it threw away those over 250 ms, a slow machine looked fast and got more detail.

## Decisions
- The opening is an eclipse with the city inside it (`opening()` in `post.ts`), and "Fall in" opens the ring over the screen (Yunus asked for no big name and no "Start"). `--r` and 40% in `style.css` must match `iris` in `game.ts`.
- The watching star must read as a star first; only a careful look should feel looked back at (Yunus asked).
- Ten of the 15 sky objects are dealt to each universe. The library sets the car back one step at a time, so it never ends.
- The street map has a street level as well as the goal's height: under a roof, climbing alone never got the tour from TeamMate to Contact.
- Autopilot retries with a tighter clearance when it touches a wall, or it would hover there forever.
- No Bangla script anywhere, screenshots included (Yunus asked). The language button was painted out of `rokkha.webp`; do it again if that picture is replaced.
- The street signs that carried the words were removed (Yunus asked): they stayed in the view. Words are very small, on the dashboard or in the corner, and go by themselves. Keep the "years" lines and "You're gonna carry that weight." in the black hole trip, and the light years of the stars.
- Codeforces was taken off the site and the GitHub profile (Yunus asked). Do not add it back.
- Live at https://yunuszoro46-sketch.github.io/Personal-website-Portfolio/ : pushing to `main` deploys it. `public/cover.jpg` is the link preview.
- All sound is original and made in the browser; the old songs were removed (Yunus asked). Volume starts low, at 40% (Yunus asked), with four sliders (key N). No sound may hurt or jump: everything goes through `desk.ts`, music melts between places, and mute fades before it suspends. Sounds of space stay faint. `*.mp3` is ignored by git.
- The gates are a knot of parallel universes (`doors.ts`): an unused gate always leads somewhere unseen, turning straight round leads back, and after all 24 the next one leads back to where they were: the first portal taken, never the start of the drive (Yunus asked). The black hole also lets go somewhere unseen (`stray`). Each universe deals the sky anew (`world/cosmos.ts`: ten of fifteen objects, ten places). The car is never carried off by itself (Yunus asked): portals, black hole, spiral and the edge of the world wait for E, a tap or the pad (`offered` and `use` in `game.ts`), and driving through a portal without a yes only clears its window. After moving a gate run `tests/doors.test.ts`.
- The pink hologram and the white rabbit were removed (Yunus asked). Yunus fears spiders and wants them in the city: keep them off the tour route.
- One infinite pixel (a wall seen edge-on, under anti-aliasing) once turned the whole screen white through the bloom. `post.ts` drops such pixels; wrap `pow(1. - x, n)` in `max(..., 0.)` in new shaders.
- The laptop runs browsers on its slow Intel chip by default. Measure there: about 40 to 60 fps. `thrift` mode drops detail first.
- `src/world/award.ts` is Yunus's first award, the thing they are most proud of: keep it on the wins board and easy to see. At `wins` the autopilot stops further back first (`AWE` seconds), because the car's roof hides it from the reading spot. The college crest was left out of `award.webp` on purpose.
- The view tilts up to the sky as the car climbs or rests (`skyward` in `game.ts`): without it the new sky was hardly ever seen. Keep big sky lights under white (`plate` in `cosmos.ts` compresses them), or bloom eats their colour.
- No walls anywhere (Yunus asked): the world is a small planet, and full speed in one direction brings you back to where you began. The red matrix walls are gone because nothing blocks the way. A place that needs clear air registers itself in `skylineFree`.
- The loading screen is TV static, made by a small script in `index.html` (Yunus asked).
- Email is left off the site on purpose until Yunus asks for it.
- An independent `reviewer` pass found seven input and state bugs the browser script missed (focus, held keys, end card, tour replay). Do one after any change to input or tour state.
- The city remembers the visitor: a green ghost of your own car 71 seconds behind (1:11), an amber one replaying your last visit, and after the black hole your first drive of the night again. Each place found is a star in your own constellation. Both stay in the browser (`localStorage`), nothing is sent anywhere. P saves a postcard.
- Fireworks show on 31 December and 1 January only, by the visitor's clock, silent and never in the north, where the black hole is.
- Speed on the laptop is limited by triangles, not pixels: measure those first. Next idea, not done: draw the cabin's inside before its glass (about 1 ms).
