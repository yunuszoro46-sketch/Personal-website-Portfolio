import * as THREE from 'three';
import { Audio } from './audio/audio';
import { buildCity } from './core/city';
import { cameraFraction, driveTo, grounded, heading, idle, newCar, park, stepCar, type Controls } from './core/flight';
import { clamp, damp, dist, lerp, wrapAngle, type V3 } from './core/math';
import { FilmCrew } from './core/film';
import { nextWaypoint } from './core/nav';
import { makeRoad, stepRoad } from './core/roads';
import { DISTRICT_NAMES, districtAt, type DistrictId } from './core/districts';
import { SPOTS } from './core/places';
import { BOARD_H, bumpBoards, placeBoards, readSave, readable, viewSpot } from './core/tour';
import { stops } from './data/profile';
import { PLACE_LINES, RADIO, type Line } from './data/radio';
import { panelHtml } from './ui/content';
import { Input } from './ui/controls';
import { drawAux, drawDials, drawMap, screen } from './ui/dials';
import { NO_REFLECT, setMood, shared } from './world/atmosphere';
import { makeBlackHole } from './world/blackhole';
import { makeBoards } from './world/boards';
import { makeBuildings } from './world/buildings';
import { Cabin } from './world/cabin';
import { makeCar, neonEnvironment } from './world/car';
import { makeFigure, makeRabbit, setPointScale } from './world/code';
import { makeDecks } from './world/decks';
import { makeLandmarks } from './world/landmarks';
import { makePost } from './world/post';
import { makeColumns, makeNameSign, makeScreens, makeSigns, posterAtlas } from './world/signs';
import { cull, makeStreet } from './world/street';
import { makeSky } from './world/sky';
import { makeBoats, makeTraffic, makeTrails } from './world/traffic';
import { makeGround } from './world/ground';
import { makeRain, makeSearchlights, makeSteam, sweep } from './world/weather';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const SAVE = 'night-drive-seen', LOST = 'night-drive-lost';
const ids = stops.map((s) => s.id);
type Cam = 'cabin' | 'chase' | 'film';
const CAMS: Record<Cam, string> = { cabin: 'Inside', chase: 'Behind', film: 'Film' };
const store = {
  get: () => { try { return localStorage.getItem(SAVE); } catch { return null; } },
  set: (v: string) => { try { localStorage.setItem(SAVE, v); } catch { /* private mode: progress lasts for this visit */ } },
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
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.5, 5000);
  camera.layers.enable(NO_REFLECT);
  scene.environment = neonEnvironment(renderer);
  const north = new THREE.DirectionalLight('#ff9a4a', 0.55); north.position.set(0.3, 0.55, -1);
  const fill = new THREE.DirectionalLight('#58d6d0', 0.34); fill.position.set(-0.6, 0.5, 0.8);
  scene.add(north, fill, new THREE.HemisphereLight('#35505c', '#3a1c0c', 0.9));

  const city = buildCity(), boards = placeBoards(ids);
  scene.add(makeSky(), makeBlackHole(renderer, coarse ? 768 : 1280), makeBuildings(city), makeSigns(city), makeColumns(city), makeDecks(city), makeGround(coarse ? 512 : 1024));
  const road = makeRoad(coarse ? 42 : 72), street = makeStreet(city, coarse); scene.add(street.group);
  await say('Hanging the neon');
  scene.add(makeScreens(city, posterAtlas()), makeTraffic(coarse ? 260 : 620), makeBoats());
  const sign = makeNameSign(); sign.position.set(0, 58, 385); scene.add(sign);
  const rain = makeRain(coarse ? 1800 : 5200), lights = makeSearchlights();
  scene.add(makeTrails(), rain.mesh, makeSteam(coarse ? 36 : 84), lights);
  await say('Painting the billboards');
  const landmarks = makeLandmarks(city); scene.add(landmarks.group);
  const boardSet = await makeBoards(boards, coarse ? 0.5 : 1, renderer.capabilities.getMaxAnisotropy()); scene.add(boardSet.group);
  await say('Following the rabbit');
  const figure = makeFigure(coarse ? 0.6 : 1), rabbit = makeRabbit(), model = makeCar();
  scene.add(figure.mesh, rabbit.group, model.group);
  const dials = screen(860, 240), aux = screen(512, 480), map = $<HTMLCanvasElement>('map'), cabin = new Cabin(dials, map, aux); scene.add(cabin.mask);
  const post = makePost(renderer, scene, camera, coarse ? 0 : 2, cabin);

  // State
  let mode: 'title' | 'drive' = 'title', panel: string | null = null, onPage = false, returnTo: HTMLElement | null = null;
  const car = newCar(), seen = readSave(store.get(), ids), audio = new Audio();
  const input = new Input(canvas, $('stick'), $('pads'));
  let auto: { id: string; tour: boolean; hold: number; way: V3; tick: number } | null = null;
  let near: string | null = null, dwell = 0, time = 0, shake = 0, shots = 0, drove = 0, rest = 0, ended = seen.size === ids.length;
  let cam: Cam = 'cabin', nextCam: Cam | null = null, dip = 0, before = 0, accel = 0, miles = 0, hull = 1, jolt = 0, way: V3 | null = null;
  const crew = new FilmCrew(), glance = { x: 0, y: 0 }, look = { yaw: 0, pitch: 0, roll: 0 }, headQ = new THREE.Quaternion(), headE = new THREE.Euler(0, 0, 0, 'YXZ');
  let intro = calm ? 1 : 0, chase = 0, pull = 1, fade = calm ? 1 : 0, frameBoard = 0;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), rabbitPos = new THREE.Vector3(-14, 24, 520), lookK = { yaw: 0 };
  /** Which camera is really in use right now. */
  const inCabin = () => mode === 'drive' && cam === 'cabin';
  const setCam = (c: Cam, now = false) => { audio.tick(); if (now || calm) { cam = c; nextCam = null; camCut(); } else { dip = dip > 0 ? Math.max(dip, 1 - dip) : 1; nextCam = c; } };
  const camCut = () => { pull = cabin.enabled && cam === 'chase' && !calm ? 0 : 1; model.inside(inCabin()); cabin.enabled = cabin.mask.visible = inCabin(); chase = 1; look.yaw = look.pitch = 0; document.documentElement.dataset.cam = cam; $('view-btn').textContent = CAMS[cam]; $('view-btn').setAttribute('aria-label', `Camera: ${CAMS[cam]}. Press for the next one`); snap = true; };
  let snap = false;
  const boardOf = (id: string) => boards.find((b) => b.id === id)!;
  const nextUnread = () => ids.find((i) => !seen.has(i)) ?? null;

  // Interface
  $('stops').innerHTML = stops.map((s) => `<button data-stop="${s.id}" style="--c:${s.color};--i:${s.ink}"><i></i><span>${s.name}</span></button>`).join('');
  const marks = () => $('stops').querySelectorAll<HTMLElement>('button').forEach((b) => {
    const done = seen.has(b.dataset.stop!);
    b.classList.toggle('seen', done); b.setAttribute('aria-label', `Drive to ${stops.find((s) => s.id === b.dataset.stop)!.name}${done ? ', read' : ''}`);
  });
  marks();
  $('keys').innerHTML = coarse
    ? '<p>Left stick drives and steers. Up and Down change height, Boost goes fast. Tap a billboard to fly to it.</p>'
    : '<dl><dt>W S</dt><dd>Drive, brake</dd><dt>A D</dt><dd>Steer</dd><dt>Space C</dt><dd>Up, down</dd><dt>Shift</dt><dd>Boost</dd><dt>E</dt><dd>Read the billboard</dd><dt>T</dt><dd>Tour</dd><dt>V</dt><dd>Change view</dd><dt>M</dt><dd>Sound</dd></dl><p>Arrow keys work too. Click any billboard to go there.</p>';
  let noteTimer = 0;
  const note = (t: string, ms = 4200) => { const n = $('note'); n.textContent = t; n.classList.add('on'); clearTimeout(noteTimer); noteTimer = window.setTimeout(() => n.classList.remove('on'), ms); };
  /** Someone on the air: a line of radio, or a voice from a place you are passing. */
  const speak = (l: Line) => { const s = 2.6 + l.text.length * 0.062; note('', s * 1000); const n = $('note'), b = document.createElement('b'); b.textContent = l.from; n.replaceChildren(b, l.text); onAir = s; audio.say(Math.min(s - 0.8, 6)); };
  let onAir = 9, quiet = 0, zone: DistrictId | null = null, boosting = false; const heard = new Set<string>(), turnOf: Partial<Record<DistrictId, number>> = {};
  function listen(dt: number, boost: boolean) {
    const z = districtAt(car.pos.x, car.pos.z); if (z !== zone) { zone = z; audio.zone(z); quiet = Math.max(quiet, 38); }
    if (boost && !boosting) audio.whoosh(); boosting = boost;
    onAir = Math.max(0, onAir - dt); if (onAir > 0 || panel) return;
    quiet += dt;
    for (const [id, s] of Object.entries(SPOTS)) if (!heard.has(id) && dist(car.pos, s) < s.r) {
      heard.add(id); quiet = 0; if (id === 'booth') audio.bell(); if (id === 'station') audio.train(); speak(PLACE_LINES[id]); return;
    }
    if (quiet > 52) { quiet = 0; const i = turnOf[z] ?? 0; turnOf[z] = i + 1; speak(RADIO[z][i % RADIO[z].length]); }
  }
  const setTour = () => { $('tour').setAttribute('aria-pressed', String(!!auto?.tour)); };
  const setHelp = (on: boolean) => { drove = 0; $('keys').hidden = !on; $('help').setAttribute('aria-expanded', String(on)); };
  const setSound = (on: boolean) => { audio.set(on); $('sound').setAttribute('aria-pressed', String(on)); $('sound').textContent = on ? 'Sound' : 'Muted'; };

  function go(id: string, tour = false) {
    auto = { id, tour, hold: 0, way: viewSpot(boardOf(id), camera.aspect), tick: 0 };
    setTour(); setHelp(false);
  }
  function tour() {
    if (auto?.tour) { auto = null; setTour(); note('Tour stopped. You have the wheel.'); return; }
    go(nextUnread() ?? ids[0], true);
    note('Sit back. Touch the controls any time to take over.');
  }
  /** The opening flight can be cut short with any key or tap. */
  const skipIntro = () => { intro = Math.max(intro, 0.64); };
  function start(withTour: boolean) {
    if (mode === 'drive') return;
    mode = 'drive'; intro = 1; audio.start();
    cam = 'chase'; camCut(); chase = 0; snap = calm; setCam('cabin'); audio.ignition(); $('title').classList.add('gone'); $('title').inert = true; $('hud').hidden = false; input.enabled = true;
    if (withTour) tour();
    else { setHelp(true); note('Follow the rabbit to the first billboard.', 6000); }
    (document.activeElement as HTMLElement | null)?.blur();
  }
  function open(id: string) {
    audio.panel(true); panel = id; returnTo = document.activeElement as HTMLElement; input.clear(); input.enabled = false;
    const p = $('panel'); p.innerHTML = panelHtml(id); p.hidden = false; p.scrollTop = 0; $('hud').inert = true;
    $('panel-title').focus({ preventScroll: true });
    read(id);
  }
  function close() {
    if (!panel) return;
    audio.panel(false); panel = null; $('panel').hidden = true; $('hud').inert = false; input.enabled = true; returnTo?.focus?.({ preventScroll: true });
    finish();
  }
  function read(id: string) {
    if (seen.has(id)) return;
    seen.add(id); store.set(JSON.stringify([...seen])); marks(); audio.chime();
    const left = ids.length - seen.size;
    note(left ? `${stops.find((s) => s.id === id)!.name} read. ${left} to go.` : 'That was the last one.');
  }
  function finish() {
    if (ended || panel || seen.size < ids.length) return;
    ended = true; auto = null; setTour(); input.enabled = false; $('hud').inert = true; $('end').hidden = false; $('end-contact').focus();
  }
  const closeEnd = () => { $('end').hidden = true; $('hud').inert = false; input.enabled = true; };

  $('start').onclick = () => start(false);
  $('tour0').onclick = () => start(true);
  $('tour').onclick = tour;
  $('help').onclick = () => setHelp($('keys').hidden === true);
  const cycleCam = () => { const c = nextCam ?? cam; setCam(c === 'cabin' ? 'chase' : c === 'chase' ? 'film' : 'cabin'); };
  $('view-btn').onclick = cycleCam;
  $('sound').onclick = () => setSound(!audio.on);
  $('prompt').onclick = () => { if (near) open(near); };
  $('stops').onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-stop]'); if (b) go(b.dataset.stop!); };
  $('panel').onclick = (e) => { if ((e.target as HTMLElement).closest('[data-close]') || e.target === $('panel')) close(); };
  $('end-contact').onclick = () => { closeEnd(); open('contact'); };
  $('end-again').onclick = closeEnd;
  $('panel').addEventListener('keydown', trap); $('end').addEventListener('keydown', trap);
  function trap(e: KeyboardEvent) {
    if (e.key !== 'Tab') return;
    const f = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('a,button')], a = document.activeElement;
    if (e.shiftKey && (a === f[0] || !f.includes(a as HTMLElement))) { e.preventDefault(); f.at(-1)!.focus(); }
    else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  }
  // A mouse click must not leave a button focused, or Space would press it again instead of climbing
  $('hud').addEventListener('mousedown', (e) => { if (e.target !== $('vol')) e.preventDefault(); });
  const vol = $<HTMLInputElement>('vol'); vol.value = String(Math.round(audio.volume * 100)); vol.oninput = () => { audio.setVolume(Number(vol.value) / 100); if (!audio.on) setSound(true); }; vol.onpointerup = () => vol.blur();
  input.onKey = (k) => {
    if (onPage) return;
    if (k === 'Escape') { if (panel) close(); else if (!$('end').hidden) closeEnd(); else setHelp(false); return; }
    if (mode === 'title') { if ($('title').hidden) skipIntro(); else if (k === 'Enter') start(false); return; }
    if (panel || !$('end').hidden) return;
    if ((k === 'KeyE' || k === 'Enter') && near) open(near);
    if (k === 'KeyT') tour();
    if (k === 'KeyV') cycleCam();
    if (k === 'KeyM') setSound(!audio.on);
    if (k === 'KeyH') setHelp($('keys').hidden === true);
  };
  const ray = new THREE.Raycaster();
  const pick = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    return ray.intersectObjects(boardSet.faces)[0]?.object.userData.id as string | undefined;
  };
  input.onTap = (x, y) => {
    if (mode !== 'drive' || panel) return;
    const id = pick(x, y); if (!id) return;
    if (id === near) open(id); else go(id);
  };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { glance.x = (e.clientX / innerWidth) * 2 - 1; glance.y = (e.clientY / innerHeight) * 2 - 1; } });
  document.addEventListener('pointerleave', () => { glance.x = glance.y = 0; });
  canvas.addEventListener('pointerdown', () => { if (mode === 'title') skipIntro(); });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && mode === 'drive') canvas.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : ''; });
  addEventListener('view', (e) => { onPage = input.paused = (e as CustomEvent).detail === 'page'; input.clear(); audio.sleep(onPage); });
  document.addEventListener('visibilitychange', () => audio.sleep(document.hidden || onPage));
  onPage = input.paused = document.documentElement.classList.contains('page');

  // Size, with resolution that follows the frame rate
  const maxRatio = Math.min(devicePixelRatio, coarse ? 1.5 : 1.75);
  let ratio = Math.min(maxRatio, 1.25);
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    post.composer.setPixelRatio(ratio); post.composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    post.film.uAspect.value = camera.aspect;
  }
  addEventListener('resize', resize); resize();
  let slow = 0, frames = 0, settle = 0;
  function adapt(ms: number) {
    settle += ms; if (settle < 2500 || ms > 250) return;
    slow += ms; if (++frames < 45) return;
    const avg = slow / frames; slow = frames = 0;
    const next = avg > 24 ? Math.max(0.55, ratio * 0.86) : avg < 17.5 ? Math.min(maxRatio, ratio * 1.06) : ratio;
    if (Math.abs(next - ratio) > 0.02) { ratio = next; resize(); }
  }

  const portrait = () => clamp((1.1 - camera.aspect) / 0.65, 0, 1);

  function drive(dt: number) {
    let k: Controls = input.read();
    if (input.active && auto) { const was = auto.tour; auto = null; setTour(); if (was) note('You have the wheel.'); }
    if (auto) {
      const b = boardOf(auto.id), spot = viewSpot(b, camera.aspect), left = dist(car.pos, spot);
      if (auto.hold > 0 || left < 9) {
        auto.hold += panel ? 0 : dt; k = park(car, spot, b.pos);
        if (auto.hold > 7.5 && auto.tour) { const n = nextUnread() ?? (ended ? ids[ids.indexOf(auto.id) + 1] : null); if (n) go(n, true); else { auto = null; setTour(); finish(); } }
      } else {
        if (auto.tick++ % 10 === 0) auto.way = nextWaypoint(city, boards, car.pos, spot);
        k = driveTo(car, auto.way, left);
      }
    }
    if (panel) k = auto ? k : idle();
    const n = Math.max(1, Math.ceil(dt / (1 / 60)));
    let hit = false;
    for (let i = 0; i < n; i++) { hit = !!stepCar(car, k, city, dt / n).hit || hit; if (bumpBoards(boards, car.pos, dt / n)) { car.speed *= Math.exp(-4 * dt); hit = true; } }
    if (stepRoad(road, car, dt)) { car.speed *= Math.exp(-3 * dt); hit = true; }
    if (hit && Math.abs(car.speed) > 14 && shake < 0.05) { shake = jolt = 1; hull = Math.max(0.35, hull - 0.02 - Math.abs(car.speed) * 0.0016); audio.thud(); }
    if (!$('keys').hidden && Math.abs(car.speed) > 20 && (drove += dt) > 5) setHelp(false);
    return k;
  }

  function rabbitRun(dt: number, id: string | null) {
    const target = id ? boardOf(id) : null;
    const old = rabbitPos.clone(), want = new THREE.Vector3();
    if (mode === 'title') want.set(car.pos.x - 13 * (1 - portrait()) - 2, car.pos.y + 2.6, car.pos.z - 30);
    else {
      const spot = target ? viewSpot(target, camera.aspect) : { x: car.pos.x, y: car.pos.y, z: car.pos.z - 60 };
      if (target && dist(car.pos, spot) < 60) {
        // Waits beside the board, on the street side
        const s = -Math.sign(target.pos.x) || 1;
        want.set(target.pos.x + s * 25 + target.normal.x * 2, target.pos.y - BOARD_H / 2 + 6, target.pos.z + target.normal.z * 6 + 4);
      } else {
        const w = nextWaypoint(city, boards, car.pos, spot), d = Math.max(dist(car.pos, w), 1), a = Math.min(d, 30 + Math.abs(car.speed) * 0.25);
        want.set(car.pos.x + ((w.x - car.pos.x) / d) * a, car.pos.y + ((w.y - car.pos.y) / d) * a - 1, car.pos.z + ((w.z - car.pos.z) / d) * a);
      }
    }
    // It runs on the road when you drive on it
    want.y = lerp(want.y, 1.1, grounded(car) * (target && dist(car.pos, viewSpot(target, camera.aspect)) < 60 ? 0 : 1));
    rabbitPos.lerp(want, 1 - Math.exp(-dt * 2.6));
    const v = rabbitPos.clone().sub(old), sp = v.length() / Math.max(dt, 1e-3);
    if (sp > 3) lookK.yaw += wrapAngle(Math.atan2(v.x, -v.z) - lookK.yaw) * (1 - Math.exp(-dt * 6));
    rabbit.group.position.copy(rabbitPos); rabbit.group.rotation.y = -lookK.yaw;
    rabbit.update(time, dt, mode === 'title' ? 14 : sp);
  }

  /** From the driver's seat: the head leads into corners and turns to a billboard worth reading. */
  function seat(dt: number, k: Controls, p: number, sp: number) {
    let yaw = glance.x * Math.abs(glance.x) * 0.55 + car.yawRate * 0.16, pitch = -glance.y * 0.14 - 0.078;
    const b = near ? boardOf(near).pos : null;
    if (b && Math.abs(car.speed) < 26) {
      const flat = Math.hypot(b.x - car.pos.x, b.z - car.pos.z), to = wrapAngle(Math.atan2(b.x - car.pos.x, -(b.z - car.pos.z)) - car.yaw);
      if (Math.abs(to) < 1.5) { yaw = to * 0.9 + glance.x * 0.2; pitch = clamp(Math.atan2(b.y - car.pos.y - 5, flat) * 0.8, -0.2, 0.5) - glance.y * 0.1; }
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
    const zone = districtAt(car.pos.x, car.pos.z), roof = zone === 'underground' && Math.abs(car.pos.y) < 60 ? 0.25 : 1;
    cabin.update(dt, { speed: car.speed, steer: k.steer, throttle: k.throttle, boost: k.boost, accel, side: car.yawRate * car.speed, rain: wet * roof, dist: miles, north: car.yaw, ground: grounded(car), jolt, calm, look }); jolt = 0;
  }

  const A = new THREE.Vector3(), B = new THREE.Vector3(), tmp = new THREE.Vector3();
  function view(dt: number, k: Controls) {
    const f = heading(car.yaw), p = portrait(), sp = clamp(Math.abs(car.speed) / 100, 0, 1);
    if (inCabin()) { seat(dt, k, p, sp); return; }
    if (mode === 'drive' && cam === 'film') {
      const s = crew.update(dt, car, city), first = s.cut || snap; snap = false;
      camPos.set(s.at.x, s.at.y, s.at.z); if (first) camLook.set(s.look.x, s.look.y, s.look.z); else camLook.lerp(tmp.set(s.look.x, s.look.y, s.look.z), 1 - Math.exp(-dt * 9));
      camera.up.set(0, 1, 0); camera.position.copy(camPos); camera.lookAt(camLook); camera.fov = first ? s.fov : damp(camera.fov, s.fov, 2, dt); camera.updateProjectionMatrix();
      return;
    }
    // Behind the car. When a board is being read, sit higher so the car clears the picture.
    const reading = near && Math.abs(car.speed) < 12 ? 1 : 0;
    frameBoard = damp(frameBoard, reading, 1.8, dt);
    pull = Math.min(1, pull + dt / 1.5); const out = pull * pull * (3 - 2 * pull); // stepping out of the car: start just over the roof
    const back = lerp(4.6, lerp(13.5 + sp * 2.5, 16, frameBoard) + p * 5, out), up = lerp(4.3, lerp(4.1, 3.2, frameBoard), out);
    A.set(car.pos.x - f.x * back, car.pos.y + up - car.climb * 0.05, car.pos.z - f.z * back);
    A.y = Math.max(A.y, 2.5);
    const fr = cameraFraction(city, { ...car.pos, y: car.pos.y + 1.5 }, A);
    if (fr < 1) A.set(lerp(car.pos.x, A.x, fr), lerp(car.pos.y + 1.5, A.y, fr) + (1 - fr) * 7, lerp(car.pos.z, A.z, fr)); // no room behind: look down from above
    B.set(car.pos.x + f.x * 16, car.pos.y + 3 + car.climb * 0.12, car.pos.z + f.z * 16);
    if (frameBoard > 0.01 && near) { const b = boardOf(near).pos; B.lerp(tmp.set(b.x, b.y - 4 - p * 4, b.z), frameBoard * 0.9); }

    if (mode === 'title') {
      // Fall out of the sky, then drift around the back of the car
      const e = intro * intro * intro * (intro * (intro * 6 - 15) + 10), a = -0.5 * (1 - p * 0.8) + Math.sin(time * 0.12) * (calm ? 0 : 0.14);
      const r = 14.5 + p * 7;
      A.set(car.pos.x + Math.sin(a) * r, car.pos.y + 0.9 + p * 2, car.pos.z + Math.cos(a) * r);
      const shift = (1 - p) * -3.9;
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

  let verse = 0, wet = 1, flashAt = 14, flash = 0;
  function frame(dt: number) {
    time += dt; shared.uTime.value = time;
    fade = Math.min(1, fade + dt / 1.2);
    if (mode === 'title') intro = Math.min(1, intro + dt / 7);
    if (mode === 'title') { const n = intro > 0.04 && intro < 0.26 ? 1 : intro > 0.31 && intro < 0.58 ? 2 : 0; if (n !== verse) { verse = n; $('opening').dataset.line = String(n); } }
    if (intro > 0.62 && $('title').hidden) { $('title').hidden = false; }
    if (!calm && time > flashAt) { flash = 1; audio.thunder(0.9 + Math.random() * 2, 0.5 + Math.random() * 0.5); flashAt = time + 16 + Math.random() * 24; }
    flash = Math.max(0, flash - dt * 1.9); shared.uFlash.value = flash > 0.7 || (flash > 0.35 && flash < 0.5) ? flash * 0.5 : flash * 0.14;
    shake = damp(shake, 0, 5, dt);

    const k = mode === 'drive' ? drive(dt) : idle(); if (mode === 'drive') listen(dt, k.boost);
    accel = damp(accel, (car.speed - before) / dt, 8, dt); before = car.speed; miles += car.speed * dt;
    if (dip > 0) { dip = Math.max(0, dip - dt / (nextCam === 'cabin' && cam === 'chase' ? 1.7 : 0.6)); if (dip < 0.5 && nextCam) { cam = nextCam; nextCam = null; camCut(); } }
    const air = 1 - grounded(car), hover = (Math.sin(time * 1.3) * 0.16 + Math.sin(time * 2.1) * 0.05) * air;
    model.group.position.set(car.pos.x, car.pos.y + hover, car.pos.z);
    model.group.rotation.set(car.pitch, -car.yaw, car.roll + Math.sin(time * 0.9) * 0.012 * air, 'YXZ');
    model.update(dt, time, { throttle: k.throttle, boost: k.boost ? 1 : 0, steer: k.steer, climb: Math.max(0, car.climb / 26), speed: car.speed });

    const b = mode === 'drive' ? readable(boards, car.pos) : null, id = b?.id ?? null;
    if (id !== near) {
      near = id; dwell = 0;
      const pr = $('prompt'); pr.hidden = !id;
      if (id) { const s = stops.find((q) => q.id === id)!; pr.innerHTML = `<b>${s.name}</b><span>${coarse ? 'Tap to read more' : 'E to read more'}</span>`; pr.setAttribute('style', `--c:${s.color};--i:${s.ink}`); }
      $('stops').querySelectorAll<HTMLElement>('button').forEach((q) => q.classList.toggle('here', q.dataset.stop === id));
    }
    if (b && Math.abs(car.speed) < 30) { dwell += dt; if (dwell > 1.4) read(b.id); }
    // The last board was read by hovering: wait a moment, and for the keys to be let go
    if (!ended && !auto?.tour && seen.size === ids.length && !input.active && (rest += dt) > 3) finish();
    boardSet.highlight(near, dt, car.pos);

    if (mode === 'title') stepRoad(road, car, dt);
    street.update(time, road); wet = setMood(districtAt(car.pos.x, car.pos.z), dt);
    rabbitRun(dt, mode === 'title' ? ids[0] : auto?.id ?? nextUnread());
    figure.update(time); landmarks.update(time); sweep(lights, time);
    view(dt, k); if (shots % 5 === 0) cull(camPos, camLook);

    rain.streak.set(0.12, 1.1, -0.06).addScaledVector(tmp.set(heading(car.yaw).x, 0, heading(car.yaw).z), mode === 'drive' ? -car.speed * 0.022 : 0);
    const film = post.film;
    film.uTime.value = time; film.uFade.value = fade * clamp(Math.abs(dip - 0.5) * (nextCam === 'cabin' ? 5.5 : 4), 0, 1); film.uShake.value = calm ? 0 : shake;
    film.uSpeed.value = calm ? 0 : damp(film.uSpeed.value, clamp((Math.abs(car.speed) - 38) / 60, 0, 1), 4, dt);
    audio.drive({ speed: car.speed, throttle: k.throttle, boost: k.boost, ground: grounded(car), slide: clamp(Math.abs(car.yawRate * car.speed) / 60, 0, 1), rain: wet, inside: inCabin() }); hull = Math.min(1, hull + dt * 0.02);
    if (shots % 4 === 1 && mode === 'drive') {
      const goal = auto?.id ?? nextUnread(), g = goal ? { name: stops.find((s) => s.id === goal)!.name, pos: boardOf(goal).pos } : null;
      if (shots % 32 === 1) way = goal ? nextWaypoint(city, boards, car.pos, viewSpot(boardOf(goal), camera.aspect)) : null;
      const nav = { car, boost: k.boost, time, district: DISTRICT_NAMES[districtAt(car.pos.x, car.pos.z)], boards, seen, goal: g, way, found: seen.size, total: ids.length, ground: grounded(car), throttle: k.throttle, rain: wet, hull, station: RADIO[districtAt(car.pos.x, car.pos.z)][0].from };
      const slowOne = shots % 8 === 1; if (inCabin()) { drawDials(dials, nav); if (slowOne) drawAux(aux, nav); } if (cam !== 'film') drawMap(map, nav); if (inCabin()) cabin.refresh(slowOne);
    }
    if (shots++ % 6 === 0) {
      const s = $('speed'); (s.children[0] as HTMLElement).textContent = String(Math.round(Math.abs(car.speed) * 3.6)); (s.children[2] as HTMLElement).textContent = `${Math.round(car.pos.y)} m up`;
    }
  }
  function draw() {
    setPointScale(rabbit.group, renderer.domElement.height, camera.fov); setPointScale(figure.mesh, renderer.domElement.height, camera.fov);
    renderer.info.reset(); post.composer.render();
  }

  await say('Starting the rain');
  frame(0.001); draw();
  document.documentElement.classList.add('ready');
  setTimeout(() => $('loader').remove(), 1400);
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const ms = now - last; last = now;
    if (onPage || document.hidden) return;
    frame(clamp(ms / 1000, 0.001, 0.05)); draw(); adapt(ms);
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    let again = true;
    try { again = Date.now() - Number(sessionStorage.getItem(LOST)) < 60_000; sessionStorage.setItem(LOST, String(Date.now())); } catch { /* no storage: do not risk a reload loop */ }
    if (again) giveUp(); else location.reload();
  });

  if (import.meta.env.DEV) Object.assign(window, { __game: {
    car, camera, renderer, scene, post, go, start, open, seen, boards, camPos, camLook, city, setCam: (c: Cam) => setCam(c, true),
    /** Skip ahead without waiting for real time. */
    skip(seconds: number) { for (let t = 0; t < seconds; t += 1 / 30) frame(1 / 30); draw(); },
    get ratio() { return ratio; }, get near() { return near; }, get auto() { return auto; },
  } });
}
