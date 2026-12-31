import * as THREE from 'three';
import { makeBent } from './world/bent';
import { makeWarm } from './world/warm';
import { Sound } from './audio/sound';
import { buildCity, clearPath } from './core/city';
import { cameraFraction, driveTo, grounded, heading, idle, newCar, park, stepCar, type Controls } from './core/flight';
import { clamp, damp, dist, lerp, wrapAngle, type V3 } from './core/math';
import { FilmCrew } from './core/film';
import { nextWaypoint } from './core/nav';
import { makeRoad, stepRoad } from './core/roads';
import { sceneAt } from './core/score';
import { airAt, DISTRICT_NAMES, districtAt, type DistrictId } from './core/districts';
import { ARTS, artNear } from './core/gallery';
import { ageAt, atHole, FINAL, LEGS, momentAt, reachOf, Rider, TOTAL, type LegId } from './core/journey';
import { SPOTS, underSlab } from './core/places';
import { readLevels, still, type Levels } from './core/soundscape';
import { depth } from './core/space';
import { bumpBoards, placeBoards, readSave, readable, viewSpot } from './core/tour';
import { stops } from './data/profile';
import { AWARD_LINE, ECHO_LINES, HOURS_LINE, PLACE_LINES, RADIO, TRIP_LINES, type Line } from './data/radio';
import { panelHtml } from './ui/content';
import { Input } from './ui/controls';
import { drawAux, drawDials, drawSignal, screen } from './ui/dials';
import { elsewhere, holdWeather, NO_REFLECT, setMood, setSeason, shared } from './world/atmosphere';
import { makeBlackHole } from './world/blackhole';
import { makeBoards } from './world/boards';
import { makeBuildings } from './world/buildings';
import { Cabin } from './world/cabin';
import { makeCar, neonEnvironment } from './world/car';
import { makeJade } from './world/jade';
import { makeMoth } from './world/moth';
import { CATCH, CICADAS, reading } from './core/cipher';
import { mirrored } from './core/synchro';
import { comeRound, fromCentre, hiddenFrom } from './core/planet';
import { inLibrary, landAt, LIBRARY, pageBack, REGION_NAMES, regionAt, wayHome } from './core/outland';
import { sculptureNear, SCULPTURES } from './core/sculptures';
import { makeSculptures } from './world/sculptures';
import { makeCicadas, makeScreen } from './world/cicada';
import { mountStage } from './stage/Stage';
import { makeChrome } from './world/chrome';
import { makeClock } from './world/clock';
import { makeDandelion } from './world/dandelion';
import { makeDesert } from './world/desert';
import { makeFractal } from './world/fractal';
import { makeNails } from './world/nails';
import { makeHands } from './world/hands';
import { makePlanets } from './world/planets';
import { makeShore } from './world/shore';
import { makeSpiders } from './world/spiders';
import { makeFigure, setPointScale } from './world/code';
import { makeCalculus } from './world/calculus';
import { makeStream } from './world/codesheet';
import { makeDream } from './world/dream';
import { makeJournal } from './world/journal';
import { makeMonuments } from './world/monuments';
import { makeYard } from './world/yard';
import { beyond, doorNear, DOORS, driveOff, gatesSeen, leads, HOME, origin, outlet, pass, stray, tieKnot, universe, wayIn } from './core/doors';
import { ANGELS } from './data/angels';
import { SUNS } from './data/suns';
import { hourNear, placeHours, planFleets } from './core/hours';
import { sunAt } from './core/parade';
import { makeHours } from './world/hours';
import { makeFleets, makeParade } from './world/fleets';
import { makeChamber } from './world/chamber';
import { makeChess } from './world/chess';
import { makeForms } from './world/forms';
import { makeCosmos } from './world/cosmos';
import { carry, lightNear, planWay } from './core/spiral';
import { roundWorld } from './world/planet';
import { makeSpiral } from './world/spiral';
import { makeLibrary } from './world/library';
import { makeSponge } from './world/sponge';
import { makeBloom } from './world/bloom';
import { makeOrigami } from './world/origami';
import { makeVisions } from './world/visions';
import { makeFirestorm } from './world/firestorm';
import { makeRuin } from './world/ruin';
import { known, readSky } from './core/constellation';
import { BEHIND, KEPT, Tape } from './core/echo';
import { makeConstellation } from './world/constellation';
import { makeEchoes, type Echo } from './world/echo';
import { hand, postcard } from './ui/postcard';
import { makeGates, makeTunnel } from './world/gates';
import { makeGallery } from './world/gallery';
import { makeDecks } from './world/decks';
import { makeLandmarks } from './world/landmarks';
import { makePost } from './world/post';
import { RoadSign } from './world/roadsign';
import { makeColumns, makeNameSign, makeScreens, makeSigns, posterAtlas } from './world/signs';
import { cull, makeStreet } from './world/street';
import { makeSky } from './world/sky';
import { makeBoats, makeTraffic, makeTrails } from './world/traffic';
import { makeGround, mirrorPace, seaShift } from './world/ground';
import { festive } from './core/newyear';
import { makeNewYear } from './world/newyear';
import { makeDrift, makeRain, makeSearchlights, makeSnow, makeSteam, sweep } from './world/weather';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const SAVE = 'night-drive-seen', ART = 'night-drive-art', HUNT = 'night-drive-cicadas', GATES = 'night-drive-gates', ORIGIN = 'night-drive-origin', ROUNDS = 'night-drive-rounds', LOST = 'night-drive-lost', SKY = 'night-drive-sky', TAPE = 'night-drive-tape', HOURS = 'night-drive-hours', SHAPED = 'night-drive-shapes', MIX = 'night-drive-mix';
/** The colour a place leaves in your eyes, for the way between two of them. */
const TONES: Record<DistrictId | 'desert' | 'shore' | 'maze' | 'sea' | LegId, [number, number, number]> = {
  boulevard: [0.95, 0.34, 0.1], memory: [1, 0.46, 0.12], machine: [0.24, 0.32, 0.42], underground: [0.06, 0.8, 0.3], skyline: [0.08, 0.26, 0.95], desert: [0.16, 0.36, 0.8], shore: [0.8, 0.1, 0.08], maze: [0.1, 0.62, 0.7], sea: [0.08, 0.3, 0.6],
  fall: [1, 0.5, 0.18], time: [0.9, 0.6, 0.3], red: [0.85, 0.12, 0.05], world: [0.2, 0.5, 0.75], end: [0.12, 0.16, 0.3],
};
const ids = stops.map((s) => s.id);
type Cam = 'cabin' | 'chase' | 'film';
const CAMS: Record<Cam, string> = { cabin: 'Inside', chase: 'Behind', film: 'Film' };
const store = {
  get: (key = SAVE) => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (v: string, key = SAVE) => { try { localStorage.setItem(key, v); } catch { /* private mode: progress lasts for this visit */ } },
};

/** `giveUp` shows the plain page, for when the graphics keep failing. */
export async function boot(giveUp: () => void) {
  const coarse = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.toggle('coarse', coarse);
  const breathe = () => new Promise<void>((r) => setTimeout(r));
  const say = async (t: string) => { $('loadtext').textContent = t; await breathe(); };
  // Missing or slow fonts must not stop the game
  const fonts = Promise.allSettled([
    document.fonts.load('400 80px "League Gothic"'), document.fonts.load('400 40px "B612"'), document.fonts.load('400 40px "B612 Mono"'),
  ]);
  await Promise.race([fonts, new Promise((r) => setTimeout(r, 6000))]);

  // World
  const canvas = $<HTMLCanvasElement>('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping; roundWorld(renderer.getContext());
  renderer.info.autoReset = false;
  let step: (now: number) => void = () => {};
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.5, 5000);
  camera.layers.enable(NO_REFLECT);
  scene.environment = neonEnvironment(renderer);
  const stage = mountStage(canvas, { renderer, scene, camera, step: (now) => step(now) });

  const city = buildCity(), boards = placeBoards(ids);
  const ground = makeGround(coarse ? 512 : 1024);
  const town = new THREE.Group(); const dome = makeSky(calm), hole = makeBlackHole(renderer, coarse ? 768 : 1280); scene.add(dome, hole, town, ground); town.add(makeBuildings(city), makeSigns(city), makeColumns(city), makeDecks(city)); // all that sinks below the horizon together
  const road = makeRoad(coarse ? 42 : 72), street = makeStreet(city, coarse); town.add(street.group);
  await say('Hanging the neon');
  town.add(makeScreens(city, posterAtlas()), makeTraffic(coarse ? 150 : 300), makeBoats());
  const sign = makeNameSign(); sign.position.set(0, 58, 385); scene.add(sign);
  const rain = makeRain(coarse ? 1800 : 5200), snow = makeSnow(coarse ? 1500 : 5000), drift = makeDrift(coarse ? 900 : 2600), lights = makeSearchlights(); scene.add(drift);
  scene.add(makeTrails(), rain.mesh, snow, makeSteam(coarse ? 36 : 84), lights);
  await say('Painting the billboards');
  const landmarks = makeLandmarks(city); town.add(landmarks.group);
  const boardSet = await makeBoards(boards, coarse ? 0.5 : 1, renderer.capabilities.getMaxAnisotropy()); town.add(boardSet.group);
  const gallery = makeGallery(coarse, renderer.capabilities.getMaxAnisotropy()); scene.add(gallery.group);
  const calculus = makeCalculus(), yard = makeYard(), monuments = makeMonuments(coarse), dream = makeDream(coarse), journal = makeJournal(coarse); const desert = makeDesert(coarse), shore = makeShore(coarse), planets = makePlanets(coarse), hands = makeHands(coarse), cicadas = makeCicadas(coarse); const clock = makeClock(coarse), chrome = makeChrome(coarse), fractal = makeFractal(coarse), nails = makeNails(coarse), dandelion = makeDandelion(coarse);
  const spiders = makeSpiders(city, coarse); scene.add(clock.group, chrome.group, fractal.group, nails.group, dandelion.group, spiders.group, desert.group, shore.group, planets.group, hands.group, cicadas.group, makeScreen(), makeJade(coarse), makeStream(), journal.group, calculus.group, yard.group, monuments.group, dream.group);
  const hours = placeHours(city, ids), knownHours = new Set((store.get(HOURS) ?? '').split(',').map(Number).filter((n) => hours.some((h) => h.n === n))), hourSet = makeHours(hours, knownHours), fleets = makeFleets(planFleets(city), coarse), parade = makeParade(coarse), chamber = makeChamber(renderer.capabilities.getMaxAnisotropy()); scene.add(hourSet.group, fleets, parade.group, chamber.group); const forms = makeForms(coarse), chess = makeChess(coarse); const way = planWay(city), spiral = makeSpiral(way), library = makeLibrary(renderer.capabilities.getMaxAnisotropy()), sponge = makeSponge(coarse), bloom = makeBloom(coarse), origami = makeOrigami(coarse), visions = makeVisions(coarse, calm), firestorm = makeFirestorm(coarse), ruin = makeRuin(coarse); scene.add(origami.group, visions.group, firestorm.group, ruin.group, forms.group, chess.group, spiral.group, library.group, sponge.group, bloom.group);
  await say('Following the light');
  const figure = makeFigure(coarse ? 0.6 : 1), moth = makeMoth(coarse), model = makeCar();
  scene.add(figure.mesh, moth.group, model.group);
  const dials = screen(860, 240), aux = screen(512, 480), signal = screen(528, 298), cabin = new Cabin(dials, signal, aux); scene.add(cabin.mask);
  tieKnot(Math.floor(Math.random() * 1e9), (store.get(GATES) ?? '').split(',').filter(Boolean).map(Number), store.get(ORIGIN) ?? '');
  scene.add(makeBent(coarse).group);
  const cosmos = makeCosmos(coarse, calm); scene.add(cosmos.group);
  const places = known(ids), stars = makeConstellation(places, coarse, calm), echoes = makeEchoes(model.group, coarse); scene.add(stars.mesh, echoes.group); const fires = makeNewYear(coarse, calm); scene.add(fires.mesh); let festival = -1;
  const gates = makeGates(coarse, (eye, target, beyond) => {
    cosmos.deal(beyond);
    const at = eye.position, was = [model.group, moth.group, cabin.mask, tunnel.mesh, drift].map((o) => [o, o.visible] as const); was.forEach(([o]) => { o.visible = false; });
    elsewhere(airOf(at), () => { scenery(at, 0); cull(at, tmp.set(0, 0, -10).applyQuaternion(eye.quaternion).add(at)); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(null); });
    was.forEach(([o, v]) => { o.visible = v; }); scenery(camera.position, 0); cull(camPos, camLook); cosmos.deal(universe());
  }), tunnel = makeTunnel(); scene.add(gates.group, tunnel.mesh); const shapes = makeSculptures(coarse, calm); scene.add(shapes.group);
  const post = makePost(renderer, scene, camera, coarse ? 0 : 2, cabin);

  // State
  let mode: 'title' | 'drive' = 'title', panel: string | null = null, onPage = false, returnTo: HTMLElement | null = null;
  const car = newCar(), seen = readSave(store.get(), ids), levels = readLevels(store.get(MIX));
  const audio = new Sound({ traffic: road, signs: boards.map((b) => b.pos), roofs: city.boxes.filter((b) => b.y1 > 24 && b.y1 < 190).map((b) => ({ x: b.x, y: b.y1, z: b.z })) }, coarse); audio.setLevels(levels);
  const input = new Input(canvas, $('stick'), $('pads'));
  let auto: { id: string; tour: boolean; hold: number; way: V3; tick: number } | null = null;
  const AWE = 6; // seconds spent looking up at the award before the board under it
  let near: string | null = null, dwell = 0, time = 0, shake = 0, shots = 0, drove = 0, rest = 0, ended = seen.size === ids.length;
  let cam: Cam = 'cabin', nextCam: Cam | null = null, dip = 0, before = 0, accel = 0, miles = 0, hull = 1, jolt = 0, closeBy = 0;
  const crew = new FilmCrew(), glance = { x: 0, y: 0 }, look = { yaw: 0, pitch: 0, roll: 0 }, headQ = new THREE.Quaternion(), headE = new THREE.Euler(0, 0, 0, 'YXZ');
  let intro = calm ? 1 : 0, chase = 0, pull = 1, fade = calm ? 1 : 0, frameBoard = 0, upward = 0, parked = 0, awe = 0, lift = 0, awed = false;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), mothPos = new THREE.Vector3(-14, 24, 520), lookK = { yaw: 0 };
  /** Which camera is really in use right now. */
  const inCabin = () => mode === 'drive' && cam === 'cabin';
  const setCam = (c: Cam, now = false) => { if (now || calm) { cam = c; nextCam = null; camCut(); } else { dip = dip > 0 ? Math.max(dip, 1 - dip) : 1; nextCam = c; } };
  const camCut = () => { pull = cabin.enabled && cam === 'chase' && !calm ? 0 : 1; model.inside(inCabin()); cabin.enabled = cabin.mask.visible = inCabin(); chase = 1; look.yaw = look.pitch = 0; document.documentElement.dataset.cam = cam; $('view-btn').setAttribute('aria-label', `Camera: ${CAMS[cam]}. Press for the next one`); snap = true; };
  let snap = false, rushed = 0;
  // The trip through the black hole: `cover` is the dark in front of it, `ride` is set while it runs
  type TripKit = typeof import('./world/trip'); let kit: Promise<{ trip: import('./world/trip').Trip; carAt: TripKit['carAt'] }> | null = null, ride: { t: number; leg: string; rider: Rider; from: Cam; trip: import('./world/trip').Trip; carAt: TripKit['carAt'] } | null = null, falling = false, cover = 0;
  const boardOf = (id: string) => boards.find((b) => b.id === id)!;
  /** Outside the city there are no districts: the wide sky of the skyline goes on. */
  const zoneOf = (): DistrictId => (regionAt(car.pos.x, car.pos.z) === 'city' ? districtAt(car.pos.x, car.pos.z) : 'skyline');
  const toneOf = (p: V3) => { const r = regionAt(p.x, p.z); return TONES[r === 'city' ? districtAt(p.x, p.z) : r]; };
  const airOf = (p: { x: number; z: number }) => airAt(p.x, p.z);
  const placeName = () => { const r = regionAt(car.pos.x, car.pos.z); return r === 'city' ? DISTRICT_NAMES[districtAt(car.pos.x, car.pos.z)] : REGION_NAMES[r]; };
  /** The next point to fly to: first home, if the car is out in the desert or on the coast. */
  const toward = (spot: V3) => wayHome(car.pos) ?? nextWaypoint(city, boards, car.pos, spot);
  const nextUnread = () => ids.find((i) => !seen.has(i)) ?? null;

  /** Everything around the game goes quiet while a window is open, except the notes, which are read out loud. */
  const hold = (on: boolean) => { for (const c of $('hud').children) if (c.id !== 'note') (c as HTMLElement).inert = on; };
  // The visitor's own sky. Someone who was here before it existed starts with what they had found
  const sky = readSky(store.get(SKY) ?? [...[...seen].map((i) => 'b:' + i), ...(store.get(ART) ?? '').split(',').map((i) => 'a:' + i)].join(), places); stars.set(sky);
  const star = (id: string) => { if (sky.includes(id) || !places.has(id)) return; sky.push(id); if (!id.startsWith('b:')) audio.cue('star'); store.set(sky.join(), SKY); stars.set(sky, calm ? undefined : time); };
  // What the city remembers of this drive: the last minute, for the echo, and the first five, for the next visit
  const tape = new Tape(BEHIND + 15, true, true), diary = new Tape(KEPT, false, false); let past = Tape.load(store.get(TAPE)), driven = 0, kept = 0; const AHEAD = 1.6; let replay = AHEAD; // it sets off a moment before you do
  const keepTape = () => { if (diary.length > 20 && diary.length !== kept) { kept = diary.length; store.set(diary.save(), TAPE); } };
  addEventListener('pagehide', keepTape);
  function remember(dt: number) {
    if (mode !== 'drive') return;
    tape.record(car, dt); diary.record(car, dt); driven += dt; replay += dt; if (shots % 600 === 0) keepTape();
    if (past && replay > past.length + 25) replay = AHEAD;
    const met = (e: Echo, k: number, line: string) => {
      const f = heading(car.yaw), dx = e.at.x - car.pos.x, dz = e.at.z - car.pos.z, d = Math.hypot(dx, dz);
      if (k > 0.5 && d < 110 && dx * f.x + dz * f.z > d * 0.6 && !heard.has(line) && onAir <= 0 && !panel) { heard.add(line); quiet = 0; speak(ECHO_LINES[line]); }
    };
    met(echoes.now, echoes.now.update(tape, driven - BEHIND, car.pos, dt), 'now'); met(echoes.past, echoes.past.update(past, replay, car.pos, dt), looped ? 'again' : 'past');
    if (time - festival > 2 || festival < 0) { festival = time; fires.set(festive(new Date())); }
    if (fires.mesh.visible && driven > 24 && !heard.has('year') && onAir <= 0 && !panel && upward > 0.35) { heard.add('year'); quiet = 0; speak(ECHO_LINES.year); }
    stars.rest(clamp((parked - 2) / 3, 0, 1));
    if (sky.length >= 4 && !heard.has('sky') && onAir <= 0 && !panel && upward > 0.6 && (parked > 4 || car.pos.y > 50)) { heard.add('sky'); quiet = 0; speak(ECHO_LINES.sky); }
  }
  let looped = false;

  // Interface
  $('stops').innerHTML = stops.map((s) => `<button data-stop="${s.id}" style="--c:${s.color};--i:${s.ink}" aria-label="${s.name}"><i></i><span>${s.name}</span></button>`).join('');
  const marks = () => $('stops').querySelectorAll<HTMLElement>('button').forEach((b) => {
    const done = seen.has(b.dataset.stop!);
    b.classList.toggle('seen', done); b.setAttribute('aria-label', `Drive to ${stops.find((s) => s.id === b.dataset.stop)!.name}${done ? ', read' : ''}`);
  });
  marks();
  $('keys').innerHTML = coarse
    ? '<p>Left stick drives and steers. Up and Down change height, Boost goes fast. Tap a billboard to fly to it. Tap the top edge for the list and settings.</p><p>There is no map. Glowing rings are portals: drive up to one and choose to go through. Amber leads somewhere new, blue is one you know.</p>'
    : '<dl><dt>W S</dt><dd>Drive, brake</dd><dt>A D</dt><dd>Steer</dd><dt>Space C</dt><dd>Up, down</dd><dt>Shift</dt><dd>Boost</dd><dt>E</dt><dd>Read a billboard, enter a portal</dd><dt>T</dt><dd>Tour</dd><dt>V</dt><dd>Change view</dd><dt>M N</dt><dd>Sound, volumes</dd><dt>P</dt><dd>Take a postcard</dd></dl><p>Arrow keys and game controllers work too. Click any billboard to go there. Move the mouse to the top edge for the list and settings.</p><p>There is no map. Glowing rings are portals: drive up to one and choose to go through. Amber leads somewhere new, blue is one you know.</p>';
  /** All the city has to say is on road signs: `said` for news and voices, `ask` for what E would do here. The same
   *  words go to a hidden status line for screen readers. Nothing is written over the picture (Yunus asked). */
  const said = new RoadSign('say'), ask = new RoadSign('ask'); scene.add(said.group, ask.group);
  const tell = (from: string, text: string, secs: number, code = false) => { $('note').textContent = [from, text].filter(Boolean).join(': '); said.show({ head: from, body: text, code }, secs); };
  const note = (t: string, ms = 4200) => tell('', t, ms / 1000);
  /** Someone on the air: a line of radio, or a voice from a place you are passing. */
  const speak = (l: Line, code = false) => { onAir = 3.4 + l.text.length * 0.062; tell(l.from, l.text, onAir, code); };
  let onAir = 9, quiet = 0, zone: DistrictId | null = null; const heard = new Set<string>(), turnOf: Partial<Record<DistrictId, number>> = {};
  const hoursNew = knownHours.size < hours.length;
  function listen(dt: number) {
    const z = zoneOf(); if (z !== zone) { zone = z; quiet = Math.max(quiet, 38); }
    onAir = Math.max(0, onAir - dt); if (onAir > 0 || panel) return;
    quiet += dt;
    for (const [id, s] of Object.entries(SPOTS)) if (!heard.has(id) && dist(car.pos, s) < s.r) {
      heard.add(id); star('s:' + id); quiet = 0; speak(PLACE_LINES[id]); return;
    }
    const h = hourNear(hours, car.pos, knownHours);
    if (h) { knownHours.add(h.n); hourSet.find(h.n); store.set([...knownHours].join(), HOURS); quiet = Math.min(quiet, 20); speak({ from: h.says, text: h.text }); return; }
    if (knownHours.size === hours.length && !heard.has('hours')) { heard.add('hours'); if (hoursNew) { quiet = 0; speak(HOURS_LINE); return; } }
    const i = SUNS.findIndex((s, j) => !heard.has('sun' + j) && dist(car.pos, sunAt(j, time)) < 46 + s.r);
    if (i >= 0) { heard.add('sun' + i); quiet = Math.min(quiet, 20); speak({ from: SUNS[i].name, text: SUNS[i].fact }); return; }
    if (quiet > 52) { quiet = 0; const i = turnOf[z] ?? 0; turnOf[z] = i + 1; speak(RADIO[z][i % RADIO[z].length]); }
  }
  const setTour = () => { $('tour').setAttribute('aria-pressed', String(!!auto?.tour)); };
  const setHelp = (on: boolean) => { if (on) setMix(false); if (on === $('keys').hidden) audio.cue(on ? 'menu' : 'menuOff'); drove = 0; $('keys').hidden = !on; $('help').setAttribute('aria-expanded', String(on)); };
  const setSound = (on: boolean) => { audio.set(on); audio.cue('toggle'); $('sound').setAttribute('aria-pressed', String(on)); };
  /** The four volumes. */
  const setMix = (on: boolean) => { if (on === $('mix').hidden) audio.cue(on ? 'menu' : 'menuOff'); if (on) setHelp(false); $('mix').hidden = !on; $('mix-btn').setAttribute('aria-expanded', String(on)); };

  function go(id: string, tour = false) {
    if (falling || ride) return;
    if (!tour) audio.cue('go');
    auto = { id, tour, hold: 0, way: viewSpot(boardOf(id), camera.aspect), tick: 0 };
    setTour(); setHelp(false);
  }
  function tour() {
    if (falling || ride) return;
    if (auto?.tour) { auto = null; setTour(); audio.cue('menuOff'); note('Tour stopped. You have the wheel.'); return; }
    audio.cue('go'); go(nextUnread() ?? ids[0], true);
    note('Sit back. Touch the controls any time to take over.');
  }
  /** The bars at the top show for this long, or until told otherwise (0). */
  const BAR_TOUCH = 120; let barTimer = 0, barsUp = false;
  const bars = (ms: number) => { const c = document.documentElement.classList; c.add('bars'); clearTimeout(barTimer); if (ms) barTimer = window.setTimeout(() => c.remove('bars'), ms); };
  /** The opening flight can be cut short with any key or tap. */
  const skipIntro = () => { intro = Math.max(intro, 0.64); };
  /** The eclipse of the opening: how far it has opened (1 = gone) and how wide it is now, in screen heights. */
  let opened = 0, iris = calm ? 0.24 : 0;
  function start(withTour: boolean) {
    if (mode === 'drive') return;
    mode = 'drive'; intro = 1; audio.start(); audio.cue('start'); audio.enter();
    cam = 'chase'; camCut(); chase = 0; snap = calm; setCam('cabin'); $('title').classList.add('gone'); $('title').inert = true; $('hud').hidden = false; $('hud').classList.add('new'); setTimeout(() => $('hud').classList.remove('new'), 3000); input.enabled = true; bars(5000);
    if (withTour) tour();
    else speak({ from: 'Follow the moth', text: coarse ? 'Left stick drives, the arrows climb and sink. Tap a billboard to fly to it.' : 'W A S D to drive, Shift to go fast. H shows every key.' });
    (document.activeElement as HTMLElement | null)?.blur();
  }
  function open(id: string) {
    if (falling || ride) return;
    audio.cue('open', ids.indexOf(id)); panel = id; returnTo = document.activeElement as HTMLElement; input.clear(); input.enabled = false;
    const p = $('panel'); p.innerHTML = panelHtml(id); p.hidden = false; p.scrollTop = 0; hold(true);
    $('panel-title').focus({ preventScroll: true });
    read(id);
  }
  function close() {
    if (!panel) return;
    audio.cue('close', ids.indexOf(panel)); panel = null; $('panel').hidden = true; hold(false); input.enabled = true; 
    // Opened from the road: give the keys back to the car. Opened from a button: back to it, or to the bar if it is gone.
    if (!returnTo || returnTo === document.body) (document.activeElement as HTMLElement | null)?.blur(); else (returnTo.offsetParent ? returnTo : $('help')).focus({ preventScroll: true });
    finish();
  }
  function read(id: string) {
    if (seen.has(id)) return;
    seen.add(id); audio.cue('read'); star('b:' + id); store.set(JSON.stringify([...seen])); marks();
    const left = ids.length - seen.size;
    note(left ? `${stops.find((s) => s.id === id)!.name} read. ${left} to go.` : 'That was the last one.');
  }
  function finish() {
    if (ended || panel || seen.size < ids.length) return;
    ended = true; auto = null; setTour(); quiet = 0; speak({ from: 'See you, space cowboy\u2026', text: 'That was every billboard. If something caught your eye, my Contact board is always lit. The night goes on.' });
  }

  /** Fetch the four worlds before they are needed. */
  const prepare = () => (kit ??= import('./world/trip').then(async (m) => { const trip = m.makeTrip(renderer, camera, scene.environment, coarse, calm); await trip.ready; return { trip, carAt: m.carAt }; }).catch((e) => { kit = null; throw e; }));
  /** Each fall has a number, so one that was called off cannot start late. `ready` lets the screen go dark. */
  let fallNo = 0, ready = false;
  const LEAVE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  const leaveKey = () => { const pr = $('prompt'); ask.clear(); pr.className = 'out'; pr.removeAttribute('style'); pr.hidden = false; pr.innerHTML = LEAVE; pr.setAttribute('aria-label', 'Leave the black hole (Esc)'); };
  /** The words are on the sign in the street; the button is an unseen area over it, for a finger, a mouse and the keyboard. */
  const offerSign = (head: string, does: string, plate: string, ink: string) => { const pr = $('prompt'); pr.className = ''; pr.hidden = false; pr.textContent = ''; pr.setAttribute('aria-label', `${head}: ${does}`); ask.show({ head, body: does, key: coarse ? 'tap' : 'E', plate, ink }); };
  const noOffer = () => { $('prompt').hidden = true; ask.drop(); };
  const callOff = () => { audio.cue('close'); fallNo++; falling = false; noOffer(); note('Not yet. The black hole can wait.'); };
  function fallIn() {
    if (falling || ride || mode !== 'drive') return;
    falling = true; ready = false; auto = null; audio.cue('fall'); setTour(); setHelp(false); input.clear(); const no = ++fallNo;
    // A slow network must not look like a crash: say what is happening and offer the way out
    const late = setTimeout(() => { if (no === fallNo && !ready) { leaveKey(); note('Falling. It is a long way down.', 20000); } }, 900);
    void prepare().finally(() => clearTimeout(late)).then(async (k) => {
      if (no !== fallNo) return; ready = true;
      while (cover < 1 && no === fallNo) await new Promise((r) => setTimeout(r, 30));
      if (no !== fallNo) return; auto = null; setTour(); if (panel) close(); said.clear(); ask.clear();
      const from = nextCam ?? cam; cam = 'chase'; nextCam = null; dip = 0; camCut(); falling = false; tunnel.show(gates.mirrors(), universe() + 1); ride = { t: 0, leg: '', rider: new Rider(), from, ...k };
      k.trip.scene.add(model.group, tunnel.mesh, said.group, ask.group); post.world.scene = k.trip.scene; document.documentElement.dataset.trip = ''; near = null; asked = ''; $('stops').querySelectorAll('.here').forEach((q) => q.classList.remove('here'));
      leaveKey();
    }).catch(() => { if (no !== fallNo) return; falling = false; noOffer(); note('The black hole is quiet tonight. Come back in a while.'); });
  }
  function leave() {
    if (!ride) return;
    const { from } = ride; ride = null; audio.cue('arrive'); year = ''; said.clear(); scene.add(model.group, said.group, ask.group); post.world.scene = scene; delete document.documentElement.dataset.trip; noOffer(); input.clear();
    // It never lets go of you in the same place twice, until you have seen them all
    const out = stray(); Object.assign(car, newCar()); Object.assign(car.pos, out.pos); car.yaw = out.yaw; car.speed = 20; store.set(gatesSeen().join(), GATES); store.set(origin(), ORIGIN); if (out.done) store.set('1', ROUNDS); cosmos.deal(universe()); before = 0; accel = 0; cam = from; camCut(); setMood(airOf(car.pos), 100); setSeason(car.pos, 100, 1); arrive = 0; scene.add(tunnel.mesh);
    // Time starts again, so the night's first drive sets off once more
    const again = Tape.load(diary.save()); if (again) { past = again; looped = true; } replay = AHEAD;
    note(out.done ? 'You have seen it all, and you are back where you were.' : 'Back to zero, but not where you fell in.', 5200); onAir = 5; quiet = 0;
  }

  $('start').onclick = () => start(false);
  $('tour0').onclick = () => start(true);
  $('tour').onclick = tour;
  $('help').onclick = () => setHelp($('keys').hidden === true);
  const cycleCam = () => { audio.cue('view'); const c = nextCam ?? cam; setCam(c === 'cabin' ? 'chase' : c === 'chase' ? 'film' : 'cabin'); };
  $('view-btn').onclick = cycleCam;
  $('mix-btn').onclick = () => setMix($('mix').hidden === true);
  $('photo').onclick = () => void photo();
  $('sound').onclick = () => setSound(!audio.on);
  $('prompt').onclick = () => { if (ride) { cover = 1; leave(); } else if (falling) callOff(); else use(); };
  $('stops').onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-stop]'); if (b) go(b.dataset.stop!); };
  $('panel').onclick = (e) => { if ((e.target as HTMLElement).closest('[data-close]') || e.target === $('panel')) close(); };
  $('panel').addEventListener('keydown', trap);
  function trap(e: KeyboardEvent) {
    if (e.key !== 'Tab') return;
    const f = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('a,button')], a = document.activeElement;
    if (e.shiftKey && (a === f[0] || !f.includes(a as HTMLElement))) { e.preventDefault(); f.at(-1)!.focus(); }
    else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  }
  // A mouse click must not leave a button focused, or Space would press it again instead of climbing
  $('hud').addEventListener('mousedown', (e) => { if (!(e.target as HTMLElement).closest('#mix')) e.preventDefault(); });
  $('mix').querySelectorAll<HTMLInputElement>('input').forEach((i) => {
    const k = i.name as keyof Levels, show = () => { (i.nextElementSibling as HTMLOutputElement).value = i.value; }; i.value = String(Math.round(levels[k] * 100)); show();
    i.oninput = () => { levels[k] = Number(i.value) / 100; show(); audio.setLevels(levels); if (!audio.on) setSound(true); };
    i.onchange = () => store.set(JSON.stringify(levels), MIX); i.onpointerup = () => i.blur();
  });
  input.onKey = (k) => {
    if (onPage) return;
    if (k === 'Escape') { if (panel) close(); else if (!$('mix').hidden) setMix(false); else if (ride) { cover = 1; leave(); } else if (falling) callOff(); else { setHelp(false); setMix(false); } return; }
    if (mode === 'title') { if ($('title').hidden) skipIntro(); else if (['Enter', 'KeyE', 'KeyT', 'PadA'].includes(k)) start(k === 'KeyT'); return; }
    if (panel) return;
    if (k === 'KeyP') void photo();
    if (ride || falling || going) { if (k === 'KeyM') setSound(!audio.on); if (k === 'KeyN') setMix($('mix').hidden === true); return; }
    if (k === 'KeyE' || k === 'Enter') use();
    if (k === 'KeyT') tour();
    if (k === 'KeyV') cycleCam();
    if (k === 'KeyM') setSound(!audio.on);
    if (k === 'KeyN') setMix($('mix').hidden === true);
    if (k === 'KeyH') setHelp($('keys').hidden === true);
  };
  const ray = new THREE.Raycaster();
  const pick = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    return ray.intersectObjects(boardSet.faces)[0]?.object.userData.id as string | undefined;
  };
  input.onTap = (x, y) => {
    if (mode !== 'drive' || panel || ride || falling || going || (coarse && y < BAR_TOUCH)) return;
    const id = pick(x, y); if (!id) return;
    if (id === near) open(id); else go(id);
  };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { glance.x = (e.clientX / innerWidth) * 2 - 1; glance.y = (e.clientY / innerHeight) * 2 - 1; } });
  document.addEventListener('pointerleave', () => { glance.x = glance.y = 0; });
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (e.clientY < 92) { if (!barsUp) { barsUp = true; bars(0); } } else if (barsUp && e.clientY > 130 && !e.buttons) { barsUp = false; bars(350); }
  });
  document.addEventListener('pointerleave', () => { if (barsUp) { barsUp = false; bars(600); } });
  // a finger: wait until the tap is over, so it cannot press what it could not see
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse' && mode === 'drive' && e.clientY < BAR_TOUCH) setTimeout(() => bars(6000), 80); });
  canvas.addEventListener('pointerdown', () => { if (mode === 'title') skipIntro(); });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && mode === 'drive') canvas.style.cursor = !ride && pick(e.clientX, e.clientY) ? 'pointer' : ''; });
  addEventListener('view', (e) => { onPage = input.paused = (e as CustomEvent).detail === 'page'; input.clear(); audio.sleep(onPage); });
  document.addEventListener('visibilitychange', () => audio.sleep(document.hidden || onPage));
  onPage = input.paused = document.documentElement.classList.contains('page');

  /** A postcard of this moment, drawn once at full size whatever the frame rate allows. */
  let posing = false;
  const signs = (on: boolean) => { for (const s of [said, ask]) s.group.scale.setScalar(on ? 1 : 0); }; // `hang` sizes them again
  async function photo() {
    if (posing || mode !== 'drive' || falling || panel) return; posing = true; audio.cue('photo');
    const was = ratio, now = new Date(), where = ride ? 'inside the black hole' : placeName().toLowerCase(), home = /^(localhost|127\.)/.test(location.hostname) ? [] : [location.host + location.pathname.replace(/\/$/, '')];
    let card: Promise<Blob | null>;
    try {
      ratio = Math.max(was, Math.min(3, (coarse ? 1600 : 1920) / Math.max(innerWidth, innerHeight))); resize(); signs(false); draw();
      card = postcard(canvas, ['night drive', where, `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`, ...(universe() ? [`universe ${universe() + 1}`] : []), `${sky.length} ${sky.length === 1 ? 'star' : 'stars'}`, ...home].join('  /  '), sky, places);
    } finally { signs(true); ratio = was; resize(); draw(); settle = 0; }
    fade = Math.min(fade, 0.3); // the shutter
    try {
      const b = await card, how = b ? await hand(b, `night-drive-${now.getHours()}${String(now.getMinutes()).padStart(2, '0')}.jpg`, coarse) : null;
      if (how === 'saved') note('Postcard saved. The small lines are your own constellation.'); else if (!how) note('The camera did not work this time.');
    } finally { posing = false; }
  }

  // Size, with resolution that follows the frame rate
  const maxRatio = Math.min(devicePixelRatio, coarse ? 1.5 : 1.75);
  let ratio = Math.min(maxRatio, 1.25);
  function resize() {
    const w = innerWidth, h = innerHeight;
    stage.size(w, h, ratio);
    post.composer.setPixelRatio(ratio); post.composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    post.film.uAspect.value = camera.aspect;
  }
  addEventListener('resize', resize); resize();
  let slow = 0, frames = 0, settle = 0;
  /** On a machine that cannot keep up: no edge smoothing, and the wet street's mirror is redrawn less often. Stays that way, so the picture does not flicker between the two. */
  let thrift = false;
  const ease = () => { thrift = true; mirrorPace.every = 4; mirrorPace.now = true; ground.getRenderTarget().setSize(512, 288); for (const t of [post.composer.renderTarget1, post.composer.renderTarget2]) { t.samples = 0; t.dispose(); } };
  /** `building`: shaders are still being made, whose own hitches say nothing about the picture. */
  function adapt(ms: number, building = false) {
    if (building && ms > 80) return; settle += ms; if (settle < 2500 || ms > 1000) return; // a second is a sleeping tab; anything shorter counts, or a slow machine is taken for a fast one
    slow += ms; if (++frames < 45) return;
    const avg = slow / frames; slow = frames = 0;
    const next = avg > 24 ? Math.max(building ? 0.74 : 0.55, ratio * 0.86) : avg < (thrift ? 20 : 17.5) ? Math.min(maxRatio, ratio * 1.06) : ratio;
    if (avg > 22 && ratio < 0.8 && !thrift && !building) { ease(); return; }
    if (Math.abs(next - ratio) > 0.02) { ratio = next; resize(); }
  }

  const portrait = () => clamp((1.1 - camera.aspect) / 0.65, 0, 1);

  let held = 0, riding = false;
  /** What the visitor could do right here. The car is never carried off by itself: portals, the black hole, and
   *  the path of light all wait for a yes. */
  type Offer = { kind: 'gate'; gate: number; way: number } | { kind: 'hole' } | { kind: 'light' };
  let offer: Offer | null = null, asked = '', going: { to: Extract<Offer, { kind: 'gate' }>; t: number; from: V3 } | null = null;
  function offered(): Offer | null {
    if (mode !== 'drive' || auto || falling || going || panel || arrive > 0) return null;
    const g = doorNear(car.pos, car.yaw, car.speed); if (g && wayIn(city, car.pos, g.gate)) return { kind: 'gate', ...g };
    if (near) return null;
    if (atHole(car.pos)) return { kind: 'hole' };
    return !riding && held < 0.02 && lightNear(way, car.pos, car.yaw) ? { kind: 'light' } : null;
  }
  function wording(o: Offer): [string, string] {
    if (o.kind === 'hole') return ['Black hole', 'fall in'];
    if (o.kind === 'light') return ['Path of light', 'ride it'];
    return ['Portal', leads(o.gate, o.way) === HOME ? 'go back where you were' : beyond(o.gate, o.way) < universe() ? 'go back' : 'go through'];
  }
  /** E, Enter, a tap on the label or the controller's button. */
  function use() {
    const o = offer; if (mode !== 'drive' || going || falling || ride || panel) return;
    if (!o) { if (near) open(near); return; }
    if (o.kind === 'hole') fallIn();
    else if (o.kind === 'light') { riding = true; audio.cue('go'); note('Riding the light. Steer to let go.', 3600); }
    else { audio.cue('portal'); going = { to: o, t: 0, from: { ...car.pos } }; riding = false; held = 0; setHelp(false); tunnel.show(gates.mirrors(o.gate, o.way), universe() + 1); }
  }
  /** Drawn into the portal, then out on its other side. */
  const ENTER = 0.95;
  function enter(dt: number) {
    const g = going!; g.t += dt / (calm ? 0.01 : ENTER); const q = Math.min(1, g.t); ahead = q; riding = false;
    const d = DOORS[g.to.gate], e = q * q, turn = wrapAngle(d.yaw + (g.to.way < 0 ? Math.PI : 0) - car.yaw); car.pos.x = lerp(g.from.x, d.x, e); car.pos.y = lerp(g.from.y, d.y, e); car.pos.z = lerp(g.from.z, d.z, e); car.yaw = wrapAngle(car.yaw + turn * (1 - Math.exp(-6 * dt)));
    car.speed = damp(car.speed, Math.max(car.speed, 34), 4, dt); if (q < 1) return;
    const old = toneOf(car.pos), to = g.to; going = null; ahead = 0; snap = true; arrive = calm ? 0.45 : WAY; audio.cue('arrive');
    const out = outlet(leads(to.gate, to.way), to.way), shots = gates.mirrors(to.gate, to.way); Object.assign(car.pos, out.pos); car.yaw = out.yaw; tunnel.show(shots, universe() + 1); passed(to.gate, to.way);
    car.climb = car.yawRate = 0; car.speed = Math.max(car.speed, 26); tunnel.uniforms.uA.value.setRGB(...old); tunnel.uniforms.uB.value.setRGB(...toneOf(car.pos)); cosmos.deal(universe());
  }
  function drive(dt: number) {
    let k: Controls = input.read();
    if (input.active && auto) { const was = auto.tour; auto = null; setTour(); if (was) note('You have the wheel.'); }
    if (auto) {
      const b = boardOf(auto.id), admire = b.id === 'wins' && awe < AWE;
      if (awed !== admire) { awed = admire; if (!admire) auto.hold = auto.tick = 0; } // seen the award from further back: roll in and read
      const spot = viewSpot(b, admire ? 0.5 : camera.aspect), left = dist(car.pos, spot);
      if (auto.hold > 0 || left < 9) {
        auto.hold += panel ? 0 : dt; k = park(car, spot, b.pos);
        if (auto.hold > 7.5 && auto.tour) { const n = nextUnread() ?? (ended ? ids[ids.indexOf(auto.id) + 1] : null); if (n) go(n, true); else { auto = null; setTour(); finish(); } }
      } else {
        if (auto.tick++ % 10 === 0) auto.way = toward(spot);
        k = driveTo(car, auto.way, left);
      }
    }
    if (panel) k = auto ? k : idle();
    const n = Math.max(1, Math.ceil(dt / (1 / 60)));
    // The light carries the car only after the visitor asked for it, and lets go when they steer
    if (auto || falling || panel || k.steer || k.lift || k.throttle < 0) riding = false;
    held = auto || falling || panel ? 0 : carry(car, way, held, riding, dt); if (riding && !lightNear(way, car.pos, car.yaw)) riding = false;
    let hit = false;
    for (let i = 0; i < n; i++) { hit = !!stepCar(car, k, city, dt / n).hit || hit; if (bumpBoards(boards, car.pos, dt / n)) { car.speed *= Math.exp(-4 * dt); hit = true; } }
    if (stepRoad(road, car, dt)) { car.speed *= Math.exp(-3 * dt); hit = true; }
    const back = pageBack(car.pos); if (back) { car.pos.x += back; camPos.x += back; camLook.x += back; mothPos.x += back; } // the library has no end
    // Half way round the planet: the same straight line goes on from the other side, over the same sea
    const w = heading(car.yaw), dir = car.speed < 0 ? -1 : 1, round = comeRound(car.pos, w.x * dir, w.z * dir);
    if (round) { for (const v of [car.pos, camPos, camLook, mothPos]) { v.x += round.x; v.z += round.z; } seaShift.value.x -= round.x; seaShift.value.y -= round.z; crew.shift(round); }
    else if (seaShift.value.lengthSq() && fromCentre(car.pos.x, car.pos.z) < 3000) { seaShift.value.set(0, 0); if (!heard.has('round')) { heard.add('round'); unsaid.push(ECHO_LINES.round); } }
    driveOff(car.pos);
    if (car.pos.z < -330 && !kit) prepare().catch(() => {}); // close enough to need it soon
    if (hit && Math.abs(car.speed) > 14 && shake < 0.05) { shake = jolt = 1; audio.crash(clamp(Math.abs(car.speed) / 90, 0.15, 1)); hull = Math.max(0.35, hull - 0.02 - Math.abs(car.speed) * 0.0016); }
    if (!$('keys').hidden && Math.abs(car.speed) > 20 && (drove += dt) > 3.5) setHelp(false);
    return k;
  }

  /** Going through a portal: the light stretches while the car is drawn in and takes `WAY` seconds to settle after. */
  const WAY = 3.4; let arrive = 0, ahead = 0;
  function passed(gate: number, way: number) {
    const n = gatesSeen().length, first = !n && !store.get(ROUNDS), done = pass(gate, way), seenNow = gatesSeen(); store.set(seenNow.join(), GATES); store.set(origin(), ORIGIN);
    if (done) { store.set('1', ROUNDS); quiet = 0; auto = null; speak({ from: 'The portal', text: 'You have been everywhere, and you are back where you were. It was all one place.' }); return; }
    if (seenNow.length === n) return; quiet = 0;
    if (first) speak({ from: 'The portal', text: 'Every portal leads somewhere different. When you have seen everything, you will be back where you were.' });
    else note(`${seenNow.length} of ${DOORS.length} portals`, 3200);
  }

  function guide(dt: number, id: string | null) {
    const target = id ? boardOf(id) : null;
    const old = mothPos.clone(), want = new THREE.Vector3();
    if (mode === 'title') want.set(car.pos.x - 13 * (1 - portrait()) - 2, car.pos.y + 2.6, car.pos.z - 30);
    else {
      const spot = target ? viewSpot(target, camera.aspect) : { x: car.pos.x, y: car.pos.y, z: car.pos.z - 60 };
      const by = target && dist(car.pos, spot) < 60 ? target : Math.abs(car.speed) < 5 ? readable(boards, car.pos) : null;
      if (by) {
        // While you read, it sits past the edge of the board, on the side it will leave by
        const n = by.normal, side = by === target ? 1 : Math.sign((spot.x - by.pos.x) * n.z - (spot.z - by.pos.z) * n.x) || 1;
        want.set(by.pos.x + side * 27 * n.z + n.x * 5, by.pos.y - 4, by.pos.z - side * 27 * n.x + n.z * 5);
      } else {
        const w = toward(spot), d = Math.max(dist(car.pos, w), 1), a = Math.min(d, 30 + Math.abs(car.speed) * 0.25);
        want.set(car.pos.x + ((w.x - car.pos.x) / d) * a, car.pos.y + ((w.y - car.pos.y) / d) * a - 1, car.pos.z + ((w.z - car.pos.z) / d) * a);
      }
    }
    // It runs on the road when you drive on it
    want.y = lerp(want.y, 1.1, grounded(car) * (target && dist(car.pos, viewSpot(target, camera.aspect)) < 60 ? 0 : 1));
    mothPos.lerp(want, 1 - Math.exp(-dt * 2.6));
    const v = mothPos.clone().sub(old), sp = v.length() / Math.max(dt, 1e-3);
    if (sp > 3) lookK.yaw += wrapAngle(Math.atan2(v.x, -v.z) - lookK.yaw) * (1 - Math.exp(-dt * 6));
    moth.group.position.copy(mothPos); moth.group.rotation.y = -lookK.yaw;
    moth.update(time, dt, mode === 'title' ? 14 : sp, camera.position.distanceTo(mothPos));
  }

  /** The gallery wakes the painting you are close to, and counts the ones you have found. */
  const found = new Set((store.get(ART) ?? '').split(',').filter((id) => ARTS.some((a) => a.id === id)));
  function visit(dt: number) {
    const a = mode === 'drive' ? artNear(car.pos) : null; gallery.update(dt, car.pos, a?.id ?? null);
    if (!a || found.has(a.id) || onAir > 0 || panel) return;
    found.add(a.id); star('a:' + a.id); store.set([...found].join(), ART); quiet = 0;
    speak({ from: 'Painted by Yunus', text: found.size === ARTS.length ? `All ${ARTS.length} found. Now you have seen the inside of my head.` : `${found.size} of ${ARTS.length} found.` });
  }

  /** When the visitor's own clock shows 1:11, 2:22 and so on, the big clock stops there too and the sky lights up once. */
  let told = '';
  function tellTime(now = new Date()) {
    const hit = mirrored(now.getHours(), now.getMinutes()); if (hit === told) return; told = hit ?? ''; if (!hit) return;
    clock.hit(hit, time); if (!calm) flash = 1; speak({ from: hit, text: ANGELS.find(([n]) => n === Number(hit.replace(':', '')))?.[1] ?? 'Look at the time. The city saw it too.' });
  }
  /** The far future counts itself out in powers of ten, and then there is one star and one line. */
  let year = '';
  function years(leg: string, k: number) {
    const a = ageAt(k), next = leg !== 'end' || (k > FINAL && k < FINAL + 0.05) ? '' : k > FINAL ? 'last' : String(a.power); if (next === year) return; year = next;
    if (next === 'last') tell('You\u2019re gonna carry that weight.', '', 0); else if (next) said.show({ head: `10^${a.power} years`, body: a.note }, 0, true); else said.drop();
  }
  /** Five small cicadas are hidden outside the tour. Each one turns more of a message back into words. */
  const caught = new Set((store.get(HUNT) ?? '').split(',').filter(Boolean).map(Number).filter((i) => i in CICADAS));
  // The shapes of light: found by flying up to them
  const shaped = new Set((store.get(SHAPED) ?? '').split(',').filter((id) => SCULPTURES.some((s) => s.shape.id === id)));
  const unsaid: Parameters<typeof speak>[0][] = [];
  function admire() {
    if (mode !== 'drive' || panel) return;
    if (unsaid.length && onAir <= 0) { quiet = 0; speak(unsaid.shift()!); }
    const s = sculptureNear(car.pos); if (!s || shaped.has(s.shape.id)) return;
    shaped.add(s.shape.id); store.set([...shaped].join(), SHAPED); shapes.found(SCULPTURES.indexOf(s));
    // It counts at once, but one voice at a time: the line waits until the air is free
    unsaid.push({ from: `${s.shape.name} ${shaped.size}/${SCULPTURES.length}`, text: shaped.size === SCULPTURES.length ? `${s.shape.line} That was the last one. You have seen them all.` : s.shape.line });
  }
  function hunt() {
    if (mode !== 'drive' || panel || auto) return;
    const i = CICADAS.findIndex((c, n) => !caught.has(n) && dist(car.pos, c) < CATCH); if (i < 0) return;
    caught.add(i); store.set([...caught].join(), HUNT); quiet = 0;
    speak({ from: `Cicada ${caught.size}/${CICADAS.length}`, text: reading(caught) }, true);
  }

  /** How near the closest thing is that has not been found yet, 0..1. */
  function restless() {
    let d = 1e9; const see = (p: V3) => { d = Math.min(d, dist(car.pos, p)); };
    for (const a of ARTS) if (!found.has(a.id)) see(a); CICADAS.forEach((c, i) => { if (!caught.has(i)) see(c); }); for (const s of SCULPTURES) if (!shaped.has(s.shape.id)) see(s); for (const [id, s] of Object.entries(SPOTS)) if (!heard.has(id)) see(s);
    return clamp(1.15 - d / 230, 0, 1);
  }

  /** The award stands on the roof of its board: on arrival look up at it first, then down to read. */
  const AWARD = boardOf('wins').pos.y + 30;
  function gaze(dt: number) {
    const here = near === 'wins' && Math.abs(car.speed) < 26;
    awe = near === 'wins' ? awe + (here && !panel ? dt : 0) : 0;
    if (awe > 2 && !heard.has('award')) { heard.add('award'); quiet = 0; speak(AWARD_LINE); }
    lift = damp(lift, here && awe < AWE ? 1 : 0, calm ? 20 : 2.2, dt);
  }

  /** The higher the car, or the longer it rests, the more of the view is sky. Far above the roofs it looks down again, at how round the world is. */
  function skyward(dt: number) {
    parked = mode === 'drive' && Math.abs(car.speed) < 2 && !near ? parked + dt : 0;
    upward = damp(upward, near && Math.abs(car.speed) < 26 ? 0 : Math.max(mode === 'drive' ? clamp((car.pos.y - 12) / 45, 0, 1) : 0, calm ? 0 : clamp((parked - 2) / 3, 0, 1)) * (1 - 1.7 * clamp((car.pos.y - 300) / 400, 0, 1)), 0.9, dt);
  }
  /** From the driver's seat: the head leads into corners and turns to a billboard worth reading. */
  function seat(dt: number, k: Controls, p: number, sp: number) {
    const gx = clamp(glance.x + input.look.x, -1, 1), gy = clamp(glance.y + input.look.y, -1, 1);
    let yaw = gx * Math.abs(gx) * 0.55 + car.yawRate * 0.16, pitch = -gy * (gy < 0 ? 0.34 : 0.14) - 0.078 + upward * 0.17;
    const b = near ? boardOf(near).pos : null;
    if (b && Math.abs(car.speed) < 26) {
      const flat = Math.hypot(b.x - car.pos.x, b.z - car.pos.z), to = wrapAngle(Math.atan2(b.x - car.pos.x, -(b.z - car.pos.z)) - car.yaw);
      if (Math.abs(to) < 1.5) { yaw = to * 0.9 + gx * 0.2; pitch = lerp(clamp(Math.atan2(b.y - car.pos.y - 5, flat) * 0.8, -0.2, 0.5), clamp(Math.atan2(AWARD - car.pos.y, flat), 0, 0.95), lift) - gy * 0.1; }
    }
    const rate = calm ? 20 : 3.2;
    look.yaw = damp(look.yaw, clamp(yaw, -1.4, 1.4), rate, dt); look.pitch = damp(look.pitch, pitch, rate, dt);
    const hum = calm ? 0 : 1, sh = shake * 0.012 * hum, road = grounded(car) * sp;
    look.roll = damp(look.roll, calm ? 0 : clamp(car.yawRate * car.speed * 0.0011, -0.045, 0.045), 3, dt);
    headE.set(look.pitch + (Math.sin(time * 1.1) * 0.0016 + Math.sin(time * 23) * 0.0005 * sp + (Math.sin(miles * 0.9) + Math.sin(miles * 2.3 + 1) * 0.6) * 0.0011 * road - clamp(accel, -40, 40) * 0.00035) * hum + Math.sin(time * 71) * sh, -look.yaw + Math.sin(time * 83) * sh, -look.roll);
    camera.quaternion.copy(model.group.quaternion).multiply(headQ.setFromEuler(headE));
    model.group.updateMatrixWorld(); camera.position.copy(model.group.localToWorld(tmp.set(-0.36, 1.2, 0.36)));
    camPos.copy(camera.position); camLook.set(0, 0, -20).applyQuaternion(camera.quaternion).add(camPos);
    const fov = 63 + p * 13 + (calm ? 0 : sp * 9 + (k.boost ? 4 : 0));
    camera.fov = snap ? fov : damp(camera.fov, fov, 3, dt); camera.updateProjectionMatrix(); cabin.camera.fov = camera.fov; snap = false;
    const zone = zoneOf(), roof = zone === 'underground' && Math.abs(car.pos.y) < 60 ? 0.25 : 1;
    cabin.update(dt, { speed: car.speed, steer: k.steer, throttle: k.throttle, boost: k.boost, accel, side: car.yawRate * car.speed, rain: inLibrary(car.pos) ? 0 : wet * roof, dist: miles, north: car.yaw, ground: grounded(car), jolt, calm, look }); jolt = 0;
  }

  const A = new THREE.Vector3(), B = new THREE.Vector3(), tmp = new THREE.Vector3();
  function view(dt: number, k: Controls) {
    const f = heading(car.yaw), p = portrait(), sp = clamp(Math.abs(car.speed) / 100, 0, 1);
    skyward(dt);
    if (inCabin()) { seat(dt, k, p, sp); return; }
    if (mode === 'drive' && cam === 'film' && !inLibrary(car.pos)) {
      const s = crew.update(dt, car, city), first = s.cut || snap; snap = false;
      camPos.set(s.at.x, s.at.y, s.at.z); if (first) camLook.set(s.look.x, s.look.y, s.look.z); else camLook.lerp(tmp.set(s.look.x, s.look.y, s.look.z), 1 - Math.exp(-dt * 9));
      camera.up.set(0, 1, 0); camera.position.copy(camPos); camera.lookAt(camLook); camera.fov = first ? s.fov : damp(camera.fov, s.fov, 2, dt); camera.updateProjectionMatrix();
      return;
    }
    // Behind the car. When a board is being read, sit higher so the car clears the picture.
    const reading = near && Math.abs(car.speed) < 12 ? 1 : 0;
    frameBoard = damp(frameBoard, reading, 1.8, dt);
    pull = Math.min(1, pull + dt / 1.5); const out = pull * pull * (3 - 2 * pull); // stepping out of the car: start just over the roof
    const back = lerp(4.6, lerp(13.5 + sp * 2.5, 16, frameBoard) + p * 5, out), up = lerp(4.3, lerp(4.1 - upward * 1.5, 3.2, frameBoard), out);
    A.set(car.pos.x - f.x * back, car.pos.y + up - car.climb * 0.05, car.pos.z - f.z * back);
    // With a sheer wall behind the car, come closer instead of jumping on top of it
    let room = 1; while (room > 0.1 && landAt(lerp(car.pos.x, A.x, room), lerp(car.pos.z, A.z, room)) > car.pos.y + 30) room -= 0.1;
    if (room < 1) A.set(lerp(car.pos.x, A.x, room), lerp(car.pos.y + 1.5, A.y, room) + (1 - room) * 7, lerp(car.pos.z, A.z, room));
    A.y = Math.max(A.y, landAt(A.x, A.z) + 2.5);
    const fr = cameraFraction(city, { ...car.pos, y: car.pos.y + 1.5 }, A);
    if (fr < 1) A.set(lerp(car.pos.x, A.x, fr), lerp(car.pos.y + 1.5, A.y, fr) + (1 - fr) * 7, lerp(car.pos.z, A.z, fr)); // no room behind: look down from above
    if (inLibrary(car.pos)) { // no room to stand behind the car across the hall: slide along it instead
      const y = A.y - LIBRARY.y, z = A.z - LIBRARY.z, k = Math.min(1, (LIBRARY.r - 1.5) / Math.max(Math.hypot(y, z), 0.01)); A.y = LIBRARY.y + y * k; A.z = LIBRARY.z + z * k;
      const off = Math.hypot(A.y - car.pos.y, A.z - car.pos.z); A.x = car.pos.x - (f.x < 0 ? -1 : 1) * Math.max(Math.abs(f.x) * back, Math.sqrt(Math.max(0, back * back - off * off)));
    }
    B.set(car.pos.x + f.x * 16, car.pos.y + 3 + upward * 5.5 + car.climb * 0.12, car.pos.z + f.z * 16);
    if (inLibrary(car.pos)) B.lerp(tmp.set(car.pos.x, car.pos.y + 1, car.pos.z), (1 - Math.abs(f.x)) * 0.75);
    if (frameBoard > 0.01 && near) { const b = boardOf(near).pos; B.lerp(tmp.set(b.x, lerp(b.y - 4 - p * 4, AWARD, lift), b.z), frameBoard * 0.9); }

    if (mode === 'title') {
      // Fall out of the sky, then drift around the back of the car
      const e = intro * intro * intro * (intro * (intro * 6 - 15) + 10), a = -0.5 * (1 - p * 0.8) + Math.sin(time * 0.12) * (calm ? 0 : 0.14);
      const r = 14.5 + p * 7;
      A.set(car.pos.x + Math.sin(a) * r, car.pos.y + 0.9 + p * 2, car.pos.z + Math.cos(a) * r);
      const shift = 0;
      B.set(car.pos.x + Math.cos(a) * shift, car.pos.y + 0.9 - p * 1.4, car.pos.z - Math.sin(a) * shift);
      if (e < 1) {
        const hi = 1 - e;
        A.set(lerp(A.x, 118, hi), lerp(A.y, 292, Math.pow(hi, 0.8)), lerp(A.z, 742, hi));
        B.set(lerp(B.x, -14, hi), lerp(B.y, 0, hi), lerp(B.z, 470, hi));
      }
      camPos.copy(A); camLook.copy(B);
      camera.up.set(Math.sin((1 - e) * 0.3), Math.cos((1 - e) * 0.3), 0);
    } else {
      chase = Math.min(1, chase + dt / (calm ? 0.01 : 1.8));
      const q = chase * chase * (3 - 2 * chase), rate = lerp(1.6, 7.5, q);
      if (snap) { camPos.copy(A); camLook.copy(B); snap = false; }
      camPos.lerp(A, 1 - Math.exp(-dt * rate)); camLook.lerp(B, 1 - Math.exp(-dt * rate * 1.15));
      // Never fall too far behind under boost
      const gap = camPos.distanceTo(tmp.set(car.pos.x, car.pos.y, car.pos.z));
      if (q >= 1 && gap > back + 8) camPos.lerp(A, 1 - (back + 8) / gap);
      const tilt = calm ? 0 : -car.roll * 0.22;
      camera.up.set(-f.z * -tilt, 1, f.x * -tilt).normalize();
    }
    camera.position.copy(camPos);
    if (!calm && shake > 0.01) camera.position.add(tmp.set(Math.sin(time * 71), Math.sin(time * 83 + 1), Math.sin(time * 67 + 2)).multiplyScalar(shake * 0.35));
    camera.lookAt(camLook);
    if (nextCam === 'cabin' && mode === 'drive') { // getting in: over the tail, through the roof, into the seat
      const q = clamp((1 - dip) * 2, 0, 1), e = q * q * (3 - 2 * q); model.group.updateMatrixWorld();
      model.group.localToWorld(tmp.set(-0.36, 1.2, 0.36)); tmp.y += Math.sin(Math.pow(e, 0.8) * Math.PI) * 2.6;
      camera.position.lerp(tmp, e); camera.quaternion.slerp(headQ.setFromEuler(headE.set(-0.06, -car.yaw, 0)), e);
    }
    const fov = 56 + p * 18 + (calm ? 0 : sp * 13 + (k.boost ? 3 : 0)) + (mode === 'title' ? (1 - intro) * 8 : 0);
    if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = damp(camera.fov, fov, 4, dt); camera.updateProjectionMatrix(); }
  }

  /** Where the visitor listens from: the camera. */
  const earAt = () => { camera.getWorldDirection(tmp); return { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: Math.atan2(tmp.x, -tmp.z) }; };
  const spot = { at: { x: 0, y: 0, z: 0 }, pitch: 0, yaw: 0 };
  /** One frame inside the black hole. Returns false when it is over. */
  function fly(dt: number): boolean {
    const r = ride!, m = momentAt(r.t += dt); if (!m) return false;
    years(m.leg, m.k);
    if (m.leg !== r.leg) { r.leg = m.leg; r.trip.show(m.leg); r.rider = new Rider(); snap = true; onAir = 0; speak(TRIP_LINES[m.leg]); }
    const c = input.read(), p = portrait(), film = post.film, rush = m.leg === 'fall' ? m.k : m.leg === 'time' ? 0.45 : m.leg === 'world' ? 0.12 : 0;
    r.rider.step(dt, c.steer, clamp(c.lift + c.throttle, -1, 1), reachOf(m.leg, m.k)); r.carAt(m.leg, m.k, r.rider, spot);
    const hover = calm ? 0 : Math.sin(time * 1.3) * 0.16; model.group.position.set(spot.at.x, spot.at.y + hover, spot.at.z); model.group.rotation.set(spot.pitch * 0.8, -spot.yaw * 0.7, (calm ? 0 : r.rider.roll + (m.leg === 'fall' ? Math.sin(m.k * 3) * 0.5 * m.k : 0)) + Math.sin(time * 0.9) * 0.012, 'YXZ');
    model.update(dt, time, { throttle: 0.6, boost: m.leg === 'fall' ? 1 : 0, steer: c.steer, climb: 0, speed: 60 }); r.trip.update(dt, time);
    const back = 13.5 + p * 5, up = lerp(3.8, 1.6, m.leg === 'fall' ? m.k : 0), s = Math.sin(spot.pitch) * 0.8; A.set(spot.at.x - r.rider.x * 0.3 - spot.yaw * back * 0.6, spot.at.y - r.rider.y * 0.3 + up - s * back, spot.at.z + back); B.set(spot.at.x - r.rider.x * 0.15, spot.at.y + 1.6 + s * 18, spot.at.z - 18);
    // Drawn toward the one thing worth looking at in each world
    if (m.leg === 'red') B.lerp(tmp.set(-28, 12, -460), 0.55 * clamp(m.k * 3, 0, 1) * (1 - clamp((m.k - 0.5) / 0.16, 0, 1)));
    if (snap) { camPos.copy(A); camLook.copy(B); snap = false; } else { camPos.x = damp(camPos.x, A.x, 6, dt); camPos.y = damp(camPos.y, A.y, 6, dt); camPos.z = A.z; camLook.x = damp(camLook.x, B.x, 5, dt); camLook.y = damp(camLook.y, B.y, 5, dt); camLook.z = B.z; }
    const lean = calm ? 0 : m.leg === 'fall' ? m.k * m.k * 0.9 : -r.rider.roll * 0.15; camera.up.set(Math.sin(lean), Math.cos(lean), 0); camera.position.copy(camPos); camera.lookAt(camLook);
    camera.fov = 60 + p * 16 + (calm ? 0 : m.leg === 'fall' ? m.k * m.k * 24 : m.leg === 'time' ? 6 : 0); camera.updateProjectionMatrix();
    cover = Math.max(0, cover - dt / 0.6); onAir = Math.max(0, onAir - dt);
    const white = calm ? 0 : m.white, dark = Math.max(m.dark, calm ? m.white : 0, cover); film.uTime.value = time; film.uFade.value = 1 - dark; film.uWhite.value = 0;
    const at = LEGS.findIndex((l) => l.id === m.leg), late = m.k > 0.5, a = LEGS[late ? at : Math.max(0, at - 1)].id, b2 = LEGS[late ? Math.min(LEGS.length - 1, at + 1) : at].id; tunnel.uniforms.uA.value.setRGB(...TONES[a]); tunnel.uniforms.uB.value.setRGB(...TONES[b2]); tunnel.uniforms.uMix.value = late ? white * 0.5 : 1 - white * 0.5; tunnel.set(white, back + 9, dt, camera.aspect);
    film.uShake.value = 0; film.uSpeed.value = calm ? 0 : rush * 0.8; shared.uFlash.value = 0;
    audio.update({ ...still(), scene: 'trip', inside: false, ground: 0, speed: 46 + rush * 40, throttle: 0.5 }, earAt(), time, 1, false, dt); shots++; hang(dt); return true;
  }

  const by = (id: string) => dist(car.pos, SPOTS[id]) < SPOTS[id].r * 1.5;
  /** Everything that wakes, sleeps or thins out with distance from the eye. */
  let gloom = 0;
  const scenery = (eye: THREE.Vector3, dt: number) => { desert.group.visible = true; /* `draw` hides it when it is out of view */ desert.update(time, eye); parade.update(time, eye); forms.update(time, eye); shapes.update(eye, time, dt); chess.update(time, eye); spiral.update(eye); library.update(eye); sponge.update(time, eye); bloom.update(eye); origami.update(time, eye); visions.update(dt, eye); firestorm.update(eye); gloom = ruin.update(time, eye, car.pos); chamber.update(eye); shore.update(eye); planets.update(time, eye); hands.update(time, eye); cicadas.update(time, eye, caught); spiders.update(eye, dt); clock.update(time, eye); chrome.update(time, eye); fractal.update(eye); nails.update(eye); dandelion.update(eye); monuments.update(dt, time, by); };
  let wet = 0, flashAt = 14, flash = 0;
  /** The road signs, after the camera has moved. The button lies over its sign, at least a finger wide. */
  const eyeAt = new THREE.Vector3(), clearTo = (p: THREE.Vector3) => !!ride || clearPath(city, camera.position, p, 2.5);
  function hang(dt: number) {
    const cut = eyeAt.distanceToSquared(camera.position) > 900; eyeAt.copy(camera.position); const v = { camera, calm, cut, inside: inCabin(), open: clearTo }; said.update(dt, v); ask.update(dt, v);
    if (ask.shown && shots % 3 === 0) { const a = ask.at, w = Math.max(48, a.w * innerWidth), h = Math.max(48, a.h * innerHeight); $('prompt').style.cssText = `width:${w.toFixed()}px;height:${h.toFixed()}px;transform:translate(${(a.x * innerWidth - w / 2).toFixed()}px,${(a.y * innerHeight - h / 2).toFixed()}px)`; }
  }
  function frame(dt: number) {
    time += dt; shared.uTime.value = time; input.poll();
    if (ride) { if (fly(dt)) return; cover = 1; leave(); }
    cover = clamp(cover + (falling && ready ? dt / 0.7 : -dt / 0.9), 0, 1);
    fade = Math.min(1, fade + dt / 1.2);
    if (mode === 'title') intro = Math.min(1, intro + dt / 7);
    if (opened < 1) {
      if (mode === 'drive') opened = Math.min(1, opened + dt / (calm ? 0.01 : 2.7));
      const w = camera.aspect, near_ = $('start').matches(':hover, :focus-visible') ? 1.07 : 1, r0 = Math.min(0.27, 0.4 * w) * near_, o = opened * opened * opened; iris = mode === 'title' ? damp(iris, r0, 2.2, dt) : Math.max(iris, lerp(r0, 0.75 * Math.hypot(w, 1) + 0.1, o));
      post.film.uIris.value = Math.max(iris, 0.001); post.film.uOpen.value = opened * opened * (3 - 2 * opened);
    }
    if (intro > 0.2 && $('title').hidden) { $('title').hidden = false; }
    if (time > flashAt) { if (shared.uStorm.value > 0.3 && !inLibrary(car.pos)) { if (!calm) flash = Math.min(1, 0.4 + shared.uStorm.value * 0.6); audio.thunder(visions.strike(Math.random), shared.uStorm.value); } flashAt = time + 3.5 + Math.random() * 8; }
    flash = Math.max(0, flash - dt * 1.9); shared.uFlash.value = flash > 0.7 || (flash > 0.35 && flash < 0.5) ? flash * 0.5 : flash * 0.14;
    shake = damp(shake, 0, 5, dt);

    const k = mode !== 'drive' ? idle() : going ? (enter(dt), idle()) : drive(dt); if (mode === 'drive') listen(dt);
    accel = damp(accel, (car.speed - before) / dt, 8, dt); before = car.speed; miles += car.speed * dt;
    if (dip > 0) { dip = Math.max(0, dip - dt / (nextCam === 'cabin' && cam === 'chase' ? 1.7 : 0.6)); if (dip < 0.5 && nextCam) { cam = nextCam; nextCam = null; camCut(); } }
    const air = 1 - grounded(car), hover = (Math.sin(time * 1.3) * 0.16 + Math.sin(time * 2.1) * 0.05) * air;
    model.group.position.set(car.pos.x, car.pos.y + hover, car.pos.z);
    model.group.rotation.set(car.pitch, -car.yaw, car.roll + Math.sin(time * 0.9) * 0.012 * air, 'YXZ');
    model.update(dt, time, { throttle: k.throttle, boost: k.boost ? 1 : 0, steer: k.steer, climb: Math.max(0, car.climb / 26), speed: car.speed });

    const b = mode === 'drive' && !falling && !going && arrive <= 0 ? readable(boards, car.pos) : null, id = b?.id ?? null;
    if (id !== near) {
      near = id; dwell = 0; if (id) audio.cue('near', ids.indexOf(id));
      $('stops').querySelectorAll<HTMLElement>('button').forEach((q) => q.classList.toggle('here', q.dataset.stop === id));
    }
    // One label at a time: what is right in front of the car comes before the board beside it
    offer = offered(); const words = offer && wording(offer), key = words ? words.join() : id ?? '';
    if (key !== asked) {
      asked = key;
      if (words) audio.cue('offer'); if (words) offerSign(words[0], words[1], '#17191c', '#f4ead6');
      else if (id) { const s = stops.find((q) => q.id === id)!; offerSign(s.name, 'read more', s.color, s.ink); }
      else noOffer();
    }
    if (b && Math.abs(car.speed) < 30) { dwell += dt; if (dwell > 1.4) read(b.id); }
    // The last board was read by hovering: wait a moment, and for the keys to be let go
    const busy = (auto && !auto.hold) || (near === 'wins' && awe < AWE); // still rolling in, or looking up at the award
    if (!ended && !falling && !going && !auto?.tour && !busy && seen.size === ids.length && !input.active && (rest += dt) > 3) finish();
    boardSet.highlight(near, dt, car.pos);

    if (mode === 'title') stepRoad(road, car, dt);
    street.update(time, road); wet = setMood(airOf(car.pos), dt, arrive > 0 ? 2.2 : 0.55); setSeason(car.pos, dt, arrive > 0 ? 2.2 : 0.7);
    const dry = inLibrary(camera.position) || inLibrary(car.pos); rain.mesh.visible = wet > 0.01 && !dry; drift.visible = !dry; snow.visible = shared.uSnow.value > 0.02 && !underSlab(car.pos) && !dry;
    guide(dt, mode === 'title' ? ids[0] : auto?.id ?? nextUnread());
    scenery(camera.position, dt); calculus.update(dt, by('calculus')); if (shots % 60 === 0 && mode === 'drive') tellTime(); yard.update(time, by('yard')); dream.update(time); journal.update(dt, car.pos);
    visit(dt); hunt(); admire(); remember(dt); figure.update(time); landmarks.update(time); sweep(lights, time);
    gaze(dt); view(dt, k); if (shots % 5 === 0) cull(camPos, camLook);

    rain.streak.set(0.12, 1.1, -0.06).addScaledVector(tmp.set(heading(car.yaw).x, 0, heading(car.yaw).z), mode === 'drive' ? -car.speed * 0.022 : 0);
    // The way between two places
    arrive = Math.max(0, arrive - dt); const q = arrive / WAY, warp = calm ? 0 : arrive > 0 ? 1 - Math.pow(1 - clamp(q * 1.12, 0, 1), 2.2) : ahead * ahead;
    if (arrive <= 0 && ahead > 0) { tunnel.uniforms.uA.value.setRGB(...toneOf(car.pos)); tunnel.uniforms.uB.value.copy(tunnel.uniforms.uA.value); }
    rushed = arrive > 0 ? warp : damp(rushed, warp, 7, dt); tunnel.uniforms.uMix.value = arrive > 0 ? clamp((1 - q) * 1.5, 0, 1) : 0; tunnel.set(rushed, inCabin() ? 3 : camera.position.distanceTo(model.group.position) + 5, dt, camera.aspect, !inCabin());
    gates.group.visible = arrive < WAY - 0.9; // the gate just left would stand in front of the lens
    gates.update(camera.position, dt, time, mode !== 'drive' || arrive > 0 || shots % 5 !== 2, car.pos, !!going);
    const film = post.film;
    film.uTime.value = time; film.uDark.value = ride || inLibrary(camera.position) ? 0 : gloom; film.uFade.value = (1 - cover) * fade * clamp(Math.abs(dip - 0.5) * (nextCam === 'cabin' ? 5.5 : 4), 0, 1) * (calm && arrive > 0 ? clamp(1 - arrive / 0.45, 0, 1) : 1); film.uWhite.value = 0; film.uShake.value = calm ? 0 : shake;
    film.uSpeed.value = calm ? 0 : damp(film.uSpeed.value, clamp((Math.abs(car.speed) - 38) / 60 + rushed * (inCabin() ? 0.35 : 1.4), 0, 1.6), 4, dt);
    if (mode === 'drive') {
      const s = sceneAt(car.pos.x, car.pos.z), under = underSlab(car.pos) || dry;
      audio.update({ speed: car.speed, throttle: k.throttle, boost: k.boost, ground: grounded(car), slide: car.yawRate * car.speed, climb: car.climb, height: car.pos.y, rain: wet, snow: shared.uSnow.value, storm: shared.uStorm.value, inside: inCabin(), covered: under, reading: !!panel, scene: s }, earAt(), time, depth(car.pos.y, s, under), !!near, dt);
    }
    hull = Math.min(1, hull + dt * 0.02);
    if (shots % 4 === 1 && mode === 'drive') {
      const g = auto ? { name: stops.find((s) => s.id === auto!.id)!.name } : null;
      if (shots % 32 === 1) closeBy = restless();
      const nav = { car, boost: k.boost, time, district: placeName(), goal: g, signal: closeBy, found: seen.size, total: ids.length, ground: grounded(car), throttle: k.throttle, rain: wet, snow: shared.uSnow.value, hull, station: RADIO[zoneOf()][0].from };
      const slowOne = shots % 8 === 1; if (inCabin()) { drawDials(dials, nav); if (slowOne) drawAux(aux, nav); } if (inCabin()) { drawSignal(signal, nav); cabin.refresh(slowOne); }
    }
    shots++; hang(dt);
  }
  // Large places are left out whole when they are out of view; they draw most of the triangles. Tall both ways: the mirror looks from below.
  const box = (x0: number, x1: number, z0: number, z1: number, h: number) => new THREE.Box3(new THREE.Vector3(x0, -h, z0), new THREE.Vector3(x1, h, z1));
  const far: [THREE.Object3D, THREE.Box3][] = [[shore.group, box(-9000, 9000, 700, 9000, 2500)], [desert.group, box(700, 9000, -9000, 9000, 1600)], [nails.group, box(-640, -510, 120, 260, 160)]];
  const sight = new THREE.Frustum(), sightM = new THREE.Matrix4(), corner = new THREE.Vector3(), CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (const g of [shore.group, desert.group, nails.group, spiders.group, planets.group, chamber.group, library.group, sponge.group, bloom.group, firestorm.group]) g.traverse((o) => o.layers.set(NO_REFLECT));
  const TOWN = { x0: -2150, x1: 800, z0: -1100, z1: 800, top: 640 };
  const wetPart = box(-9000, 800, -9000, 9000, 60);
  function draw() {
    camera.updateMatrixWorld(); sight.setFromProjectionMatrix(sightM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const at = camera.position; town.visible = Math.hypot(Math.max(TOWN.x0 - at.x, at.x - TOWN.x1, 0), Math.max(TOWN.z0 - at.z, at.z - TOWN.z1, 0)) < hiddenFrom(at.y, TOWN.top);
    mirrorPace.hold = !sight.intersectsBox(wetPart) && fromCentre(camera.position.x, camera.position.z) < 2700; // only sand in view: nothing to mirror
    for (const [g, b] of far) if (g.visible && !sight.intersectsBox(b)) g.visible = false;
    // The shore is all south of the city: from in front of it, it can only be seen if some corner of the view points south
    if (shore.group.visible && camera.position.z < 700 && CORNERS.every(([x, y]) => corner.set(x, y, 1).unproject(camera).sub(camera.position).z <= 0)) shore.group.visible = false;
    for (const o of [drift, stars.mesh, fires.mesh, echoes.group, fleets, chamber.group, forms.points, spiral.points, shapes.group, visions.points, firestorm.points]) setPointScale(o, renderer.domElement.height, camera.fov); setPointScale(moth.group, renderer.domElement.height, camera.fov); setPointScale(figure.mesh, renderer.domElement.height, camera.fov); setPointScale(boardSet.group, renderer.domElement.height, camera.fov); for (const g of [gallery, yard, monuments, journal, desert, dandelion]) setPointScale(g.group, renderer.domElement.height, camera.fov); if (ride) setPointScale(ride.trip.scene, renderer.domElement.height, camera.fov);
    renderer.info.reset(); post.composer.render();
  }

  await say('Lighting the stars');
  // Shaders: the nearest ones now, the rest during the title (`warm.ts`)
  renderer.debug.checkShaderErrors = import.meta.env.DEV; frame(0.001);
  const warm = makeWarm(renderer, scene, camera, post.composer.renderTarget1, [model.group, dome, hole, ground, town, said.group, ask.group, moth.group]);
  for (const from = performance.now(); warm.left && (!warm.open || performance.now() - from < 2000) && performance.now() - from < 9000;) { warm.work(40); await breathe(); }
  // Draw the cockpit, the signs and the film camera's view once behind the loading screen, or the first click would stop to build them
  cabin.enabled = cabin.mask.visible = true; model.inside(true); said.show({ head: '.', body: '.' }, 0.1); frame(0.001); cabin.refresh(true); draw(); said.clear(); cabin.enabled = cabin.mask.visible = false; model.inside(false);
  frame(0.001); draw();
  document.documentElement.classList.add('ready');
  setTimeout(() => $('loader').remove(), 1400);
  void gallery.load();
  // Never hand over more pictures than the graphics chip can finish: a full queue makes the whole game stop for a moment, several times a second
  const gl = renderer.getContext() as WebGL2RenderingContext, queue: WebGLSync[] = []; let waits = 0;
  const busy = () => {
    while (queue.length && gl.getSyncParameter(queue[0], gl.SYNC_STATUS) !== gl.UNSIGNALED) gl.deleteSync(queue.shift()!);
    if (queue.length < 2 || ++waits > 8) { waits = 0; return false; }
    return true;
  };
  let last = performance.now();
  step = (now) => {
    if (onPage || document.hidden) { last = now; return; }
    if (busy()) return;
    const ms = now - last; last = now;
    frame(clamp(ms / 1000, 0.001, 0.05)); draw(); if (warm.left) { if (shots % (mode === 'title' ? 3 : 2) === 0) warm.work(3, 1); } adapt(ms, warm.left > 0);
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (f) queue.push(f); gl.flush();
  };
  stage.run(true);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    let again = true;
    try { again = Date.now() - Number(sessionStorage.getItem(LOST)) < 60_000; sessionStorage.setItem(LOST, String(Date.now())); } catch { /* no storage: do not risk a reload loop */ }
    if (again) giveUp(); else location.reload();
  });

  if (import.meta.env.DEV) Object.assign(window, { __game: {
    paint: () => draw(), /** Hold the clock, for checks that call `skip`. */ stop: () => { stage.run(false); while (warm.left) warm.work(100); }, car, camera, renderer, scene, post, weather: (r: number | null) => holdWeather(r === null ? null : { rain: r }), go, start, open, seen, boards, camPos, camLook, city, setCam: (c: Cam) => setCam(c, true),
    /** Skip ahead without waiting for real time. */
    skip(seconds: number) { for (let t = 0; t < seconds; t += 1 / 30) frame(1 / 30); draw(); },
    sky, star, stars, fires, visions, ground, photo, echoes, tape, /** Play a tape as if it were the last visit's. */ haunt(raw: string) { past = Tape.load(raw); replay = AHEAD; },
    /** Into the black hole; `ride(t)` jumps to a moment of it. */ fall: fallIn, ride(t: number) { if (!ride) return false; ride.t = Math.min(t, TOTAL); cover = 0; snap = true; frame(1 / 60); for (let i = 0; i < 20; i++) { ride && (ride.t = t); frame(1 / 60); } draw(); return true; },
    get universe() { return universe(); }, deal: (u: number) => cosmos.deal(u), audio, earAt, get riding() { return ride?.leg ?? null; }, get ratio() { return ratio; }, get near() { return near; }, get auto() { return auto; },
  } });
}
