# Night Drive

**[Play it in your browser](https://yunuszoro46-sketch.github.io/Personal-website-Portfolio/)**

[![A black flying car over a wet neon street, with projects on the billboards and a black hole at the far end](public/cover.jpg)](https://yunuszoro46-sketch.github.io/Personal-website-Portfolio/)

The portfolio of Yunus Been Hashem, as a city that remembers. You sit in a black flying car at two in the morning, in the rain, and drive. The work is up on the billboards. A rabbit made of green code runs ahead to the next one, the radio talks to nobody in particular, and a black hole hangs over the far end.

There are five districts: Neon Boulevard, Memory, Machine, Digital Underground and Skyline. Away from the billboards there are small things to find: a bar, a station with no trains left, a phone that still rings, two people on a bench.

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
| M, H, Esc | Sound, help, close |

Click or tap any billboard, or a name in the top bar, to fly there. On touch screens there is a stick and three buttons. Let go and the car hovers. Any key or tap skips the opening.

## Change the content

Every fact on the site is in `src/data/profile.ts`. Edit it there and the billboards, the panels and the plain page all follow. Pictures are in `public/shots/`.

## How it is built

- `src/core` holds the city layout, districts, traffic, flight, autopilot and progress. It has no graphics code, gives the same result every time, and is what the tests cover.
- `src/world` draws it with Three.js. Nearly everything is generated in code: buildings, signs, car, rain and hologram. The only picture files are the photo and the project screenshots.
- The black hole traces light around a non-rotating (Schwarzschild) black hole once at load, then animates the gas disc on top of those paths.
- `src/audio` plays one song on repeat, "Resonance" by HOME, from `public/audio/resonance.mp3`. It downloads only once you start driving, and it belongs to its artist. The engine is the only other sound and is made in the browser.
- The dashboard is drawn over the finished street picture. A depth mask stops the city being drawn behind it, and the raindrops on the glass bend the real street.
- The radio lines are in `src/data/radio.ts`; the places you hear them are in `src/core/places.ts`.
- Resolution follows the frame rate, so slower machines get a softer picture instead of a slower one.
- With "reduce motion" on, the opening dive, camera shake, speed blur and lightning are off.
