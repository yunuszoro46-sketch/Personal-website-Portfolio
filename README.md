# Night Drive

**[Play it in your browser](https://yunuszoro46-sketch.github.io/Personal-website-Portfolio/)**

[![A black flying car over a wet neon street, with projects on the billboards and a black hole at the far end](public/cover.jpg)](https://yunuszoro46-sketch.github.io/Personal-website-Portfolio/)

The portfolio of Yunus Been Hashem, as a city that remembers. You sit in a black flying car at two in the morning, and drive. The work is up on the billboards. A moth made of green light flies ahead to the next one, the radio talks to nobody in particular, and a black hole hangs over the far end. You can fall into it.

There are five districts, Neon Boulevard, Memory, Machine, Digital Underground and Skyline, with a desert and a shore beyond them. Each has its own sky, season and song. Gates join them like parallel universes: each leads through a corridor of mirrors to somewhere you have not been, under another sky, and after the last one you are back where you were. Nothing takes the car by itself: portals, the black hole, the path of light and the edge of the world all ask first. There is no map. Overhead there are pulsars, a black hole eating a star, two more about to merge, a magnetar, the planets in line and the paths of falling galaxies. Along the way: eleven of my own paintings, a tower of calculus, a clock that only shows 1:11 and its cousins, five hidden cicadas, a burning tower of old diary pages, and spiders.

The city also remembers you. Another car follows your road 71 seconds behind, and it is you. Next time you come, your last drive is still out there. Every place you find becomes a star in a constellation only you have. All of it is kept in your own browser and sent nowhere.

If 3D is not available, or you would rather just read, the same content is a normal web page.

## Run it

```bash
npm install
npm run dev      # development server
npm test         # city, driving, autopilot and content tests
npm run build    # type check, then a static site in dist/
npm run preview  # serve dist/ locally
```

`dist/` is plain static files with relative paths, so any static host works. Every push to `main` is tested, built and published to GitHub Pages by `.github/workflows/deploy.yml`.

## Controls

| Key | Does |
| --- | --- |
| W S / A D, or arrows | Drive and brake / steer |
| Space, C | Up, down |
| Shift | Boost |
| E | Read the billboard in front of you |
| T | Tour: the car visits every unread billboard by itself |
| V | Change view: inside, behind, film camera |
| P | Take a postcard: a picture of what you see, with your own constellation |
| M, N, H, Esc | Sound on or off, four volumes (all, music, car, city), help, close |

A game controller works too: left stick and triggers drive, A boosts, X reads.

Click or tap any billboard, or a name in the top bar, to fly there. The bar appears when the mouse, a tap or the Tab key reaches the top of the screen. On touch screens there is a stick and three buttons. Let go and the car hovers. Any key or tap skips the opening.

## Change the content

Every fact on the site is in `src/data/profile.ts`. Edit it there and the billboards, the panels and the plain page all follow. Pictures are in `public/shots/`.

## How it is built

- `src/core` holds the city layout, districts, traffic, flight, autopilot and progress. It has no graphics code, gives the same result every time, and is what the tests cover.
- `src/world` draws it with Three.js. Nearly everything is generated in code: buildings, signs, car, rain and hologram. The picture files are the photo, the paintings, the award, the project screenshots and one precomputed fractal.
- The black hole traces light around a non-rotating (Schwarzschild) black hole once at load, then animates the gas disc on top of those paths.
- `src/audio` makes every sound in the browser while you drive; there are no recordings. The music is written by `src/core/composer.ts` and grows with your speed, and each place has its own scene (`src/core/score.ts`). Rain, traffic, signs and rooftop machines come from where they stand (`src/core/soundscape.ts`). So do the engine, the tyres, the buttons and the quiet sounds of space (`src/core/space.ts`).
- The dashboard is drawn over the finished street picture. A depth mask stops the city being drawn behind it, and the raindrops on the glass bend the real street.
- The radio lines are in `src/data/radio.ts`; the places you hear them are in `src/core/places.ts`.
- Resolution follows the frame rate, so slower machines get a softer picture instead of a slower one.
- With "reduce motion" on, the opening dive, camera shake, speed blur and lightning are off.
