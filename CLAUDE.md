# Night Drive

Portfolio of Yunus Been Hashem, "the city that remembers": drive a black flying car through a rainy city at 2 AM and read the work on billboards. It opens inside the car. Vite, TypeScript, plain Three.js. No framework, no backend.

## Commands
`npm run dev`, `npm test`, `npm run build` (type check + build), `npm run preview`

## Where things live
- `src/data/profile.ts`: every fact shown on the site. Keep it true; nothing is written anywhere else.
- `src/data/radio.ts`: original radio and place lines. `src/core/places.ts`: where the story places are.
- `src/core/`: city, districts, roads, flight, `nav.ts` (autopilot), tour, film camera. Deterministic, no Three.js, tested in `tests/`.
- `src/world/`: one file per thing you see. `atmosphere.ts` has the shared haze and noise.
- `src/world/cockpit.ts` is the interior's shape, `cabin.ts` draws it (glass, rain, light, motion), `ui/dials.ts` paints its screens. `landmarks.ts` has the story places.
- `src/game.ts`: ties it together (states, camera, input, HUD). `src/ui/content.ts`: panel and plain-page HTML, also built into `index.html` for people without JavaScript.
- In development, `window.__game` has `skip(seconds)`, `go(id)`, `open(id)` for quick checks.

## Design rules
- Mood: Blade Runner haze and rain, Cowboy Bebop flat colour cards, a little Matrix code, astronomy. No bounties, no shooting, no real brands or copied film art.
- The car is black. The black hole is the hero: keep the canal axis clear above it.
- League Gothic for display, B612 for text. Text contrast at least 4.5:1, touch targets 44px.
- Light is HDR until the film pass in `post.ts`, the only place with tone mapping.

- Palette: charcoal #17191C, amber #B66D43, cyan #287F91; crimson #9D333A rare, green #4B9B65 only for code. No purple.

## Gotchas
- A shader that uses `NOISE` needs the `tNoise` uniform (`glow()` and `...shared` give it).
- Dense glowing points use max blending; additive burns out to white up close.
- `Cabin.mask` hides the street behind the dash; keep it in step with the cockpit shape. It is most of the cabin's frame rate.
- `data-cam` and `.coarse` are both on `<html>`: write `[data-cam="cabin"].coarse #x`, with no space between them.
- Vite allows one dev server per project: point browser checks at the running one.
- After moving boards, streets or `viewSpot`, run the tests: the autopilot is checked from four corners and from every board to every other.

## Decisions
- The street map has a street level as well as the goal's height: under a roof, climbing alone never got the tour from TeamMate to Contact.
- Autopilot retries with a tighter clearance when it touches a wall, or it would hover there forever.
- No Bangla script anywhere, screenshots included (Yunus asked). The language button was painted out of `rokkha.webp`; do it again if that picture is replaced.
- Codeforces was taken off the site and the GitHub profile (Yunus asked). Do not add it back.
- Live at https://yunuszoro46-sketch.github.io/Personal-website-Portfolio/ : pushing to `main` deploys it. `public/cover.jpg` is the link preview.
- The song and the car's engine are the only sounds: Yunus asked for everything else (generated music, rain, city, voices) to go. `*.mp3` is ignored by git, so a replacement song needs `git add -f`. The file is a slowed + reverb edit; the original track would be safer.
- Email is left off the site on purpose until Yunus asks for it.
- An independent `reviewer` pass found seven input and state bugs the browser script missed (focus, held keys, end card, tour replay). Do one after any change to input or tour state.
