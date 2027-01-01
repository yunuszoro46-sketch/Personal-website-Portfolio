import type { LegId } from '../core/journey';
import { profile } from './profile';

/** The voice of the city. Fiction, unlike `profile.ts`: the lines signed Yunus come from there. The line on the storm roof is a quote Yunus loves. */
export interface Line { from: string; text: string }

/** Said once every one of the 45 clocks has been found. */
export const HOURS_LINE: Line = { from: 'Time', text: 'That was the last clock. Every one of them stopped at a minute you were awake for.' };

/** Said under the award, over anything else on the air. */
export const AWARD_LINE: Line = { from: 'Yunus', text: profile.proudest };
/** Said when you meet your own car from earlier, and when you look up at your own stars. */
export const ECHO_LINES: Record<string, Line> = {
  now: { from: '1:11 ago', text: 'That car is you. The city is a little behind.' },
  past: { from: 'Last time', text: 'Somebody drove this road before. It was you.' },
  again: { from: 'Again', text: 'There you go. You do not know yet what you are about to see.' },
  sky: { from: 'Look up', text: 'Every place you find leaves a star. Nobody else has this sky.' },
  year: { from: 'Far away', text: 'Somewhere past the towers it is New Year. The sound does not reach us.' },
  round: { from: 'Once around', text: 'You kept going straight, and here is the city again.' },
};
/** Heard once each, close to the place itself. Keys match `core/places.ts`. */
export const PLACE_LINES: Record<string, Line> = {
  bar: { from: 'The Last Set', text: 'He plays the same song every night. He says it isn’t finished yet.' },
  window: { from: 'Sixth floor', text: 'Two people, one umbrella, no hurry. The light has been on since the last rain.' },
  hubble: { from: 'Hubble', text: 'Less than 500 km above home, 0.002 light seconds. Looking up since 1990.' },
  webb: { from: 'James Webb', text: 'Five light seconds from home. It sees light that left more than 13 billion years ago.' },
  voyager: { from: 'Voyager 1', text: 'One light day from home since November 2026. Nothing we made has gone further. It carries a golden record, in case someone listens.' },
  fish: { from: 'City notice', text: 'The river was filled in long ago. The fish was not told.' },
  station: { from: 'Platform 2', text: 'The last train is late. It has been late for eleven years. She brought an umbrella anyway.' },
  booth: { from: 'Unknown number', text: 'If you can hear this, I got home. You can stop driving now. Or don’t.' },
  welder: { from: 'Unit 40', text: 'Shift ended at six. I stayed to finish the wing. Nobody asked. It looked lonely with one.' },
  code: { from: 'root', text: 'You are not lost. You are between two places that both remember you.' },
  calculus: { from: 'Yunus', text: profile.calculus },
  yard: { from: 'Build yard', text: 'Plan. Build. Test. It broke? Good, now we know. Again.' },
  journal: { from: 'Yunus', text: 'There’s still a chance. A really good chance.' },
  astronomer: { from: 'Yunus', text: profile.dream },
  tears: { from: 'Roy Batty, Blade Runner', text: 'All those moments will be lost in time, like tears in rain.' },
  cicada: { from: '1033', text: 'There are five of us, and we are small. Fly close. Each one gives you back part of a sentence.' },
  desert: { from: 'No signal', text: 'This is where the city stops. Somebody walked out of it once, and kept the footprints straight.' },
  sphinx: { from: 'No signal', text: 'It has one question. It has forgotten it. It would like you to stay anyway.' },
  crystals: { from: 'No signal', text: 'Three stones, three lights, one sky. Nobody built them to be looked at. Look anyway.' },
  shore: { from: 'Yunus', text: 'City, park, road, sand, sea. They all end at the same point. You can drive toward it as long as you like.' },
  planets: { from: 'No name', text: 'Somebody drew every line of it by hand, to find out how far away the rest of it is.' },
  clock: { from: 'Time', text: 'It only shows the minutes you would have noticed anyway.' },
  chrome: { from: 'Mirror', text: 'It has no face. It is waiting to see yours.' },
  fractal: { from: 'Night school', text: 'z squared plus c. One short line, and no floor under it.' },
  nails: { from: 'Machine', text: 'Somebody dropped them, and then time stopped to look.' },
  dandelion: { from: 'Carl Sagan', text: '\u201c\u2026to be grateful every day for the brief but magnificent opportunity that life provides.\u201d' },
  hands: { from: 'root', text: 'One of us is made of water, one of light. It took both to build this.' },
  roll: { from: 'traffic', text: 'This street climbs until it meets itself. Look up: somebody is driving home.' },
  fold: { from: 'traffic', text: 'Ahead the road stands up and comes back over you. Keep driving.' },
  geometry: { from: 'root', text: 'Every shape in here is one line that refused to stop.' },
  web: { from: 'No name', text: 'Whoever built this city is afraid of spiders. So they gave one a street, and drive past it on purpose.' },
  mask: { from: 'No name', text: 'From far away it was a butterfly. Most fears are, once you can stand to look.' },
  ruin: { from: 'No name', text: 'It falls every night. Wait. The part nobody films is where it puts itself back.' },
  parting: { from: 'No signal', text: 'The sea has stepped aside. It does not say for how long.' },
  firestorm: { from: 'Tower', text: 'The desert is burning at the far end. From up here it looks almost warm.' },
  chamber: { from: 'Stone', text: 'Someone painted this sky so they would never have to sleep in the dark.' },
  spiral: { from: 'Night school', text: 'Every number swings its own wave down the line. Where only one new wave lands, the number is prime.' },
  library: { from: 'Librarian', text: 'Everything anyone ever wanted to say. Go in as far as you like. The door stays close.' },
  sponge: { from: 'Night school', text: 'Keep cutting holes for ever, and there is no stone left. Only surface, without end.' },
  bloom: { from: 'Machine', text: 'It opens. It closes. It has never been told what for.' },
  mandelbrot: { from: 'Night school', text: 'z = z² + c. One short rule, and you can fall into its edge for ever.' },
  julia: { from: 'Night school', text: 'The same rule with another number. Change it a little and the whole tower changes shape.' },
  seed: { from: 'Gardener', text: 'Each scale turns 137.5 degrees from the last. Sunflowers and pine cones do it too.' },
  koch: { from: 'Bricklayer', text: 'Every fold makes the wall a third longer. The ground it stands on hardly grows.' },
  sierpinski: { from: 'Night school', text: 'Take the middle out of everything, again and again. It still stands.' },
  fourth: { from: 'Observatory', text: 'These are shadows of shapes with four dimensions. They are not changing. They are only turning.' },
  golden: { from: 'Architect', text: '1, 1, 2, 3, 5, 8, 13, 21, 34. Each room is as wide as the two before it together.' },
  fern: { from: 'Gardener', text: 'Every leaf is the whole fern again, only smaller.' },
  kresling: { from: 'Paper lantern', text: 'Turn me and I get smaller. Turn me back and I remember.' },
  miura: { from: 'Folded wall', text: 'One pull at the corner and all of it opens. It was never as closed as it looked.' },
  crane: { from: 'Falling paper', text: 'Nobody folds them. They decide on the way down.' },
  chess: { from: 'Night porter', text: 'Somebody left in the middle of the game. It has been your move for years.' },
  bench: { from: 'Skyline', text: 'They come up here to watch light fall into a hole and not come back. They call it a date.' },
};

/** One line for each world inside the black hole. */
export const TRIP_LINES: Record<LegId, Line> = {
  fall: { from: 'Tower', text: 'You are past the last light. We can still see you. We always will, a little slower.' },
  time: { from: 'No signal', text: 'Nothing here is gone. It is only further along the hall.' },
  red: { from: 'No signal', text: 'One person, one rope, and everything there is.' },
  world: { from: 'No signal', text: 'Somebody left a light on.' },
  end: { from: 'No signal', text: 'Now let all the time there is go by.' },
};

/** Late-night radio, by district. One comes in every minute or so. */
export const RADIO: Record<string, Line[]> = {
  boulevard: [
    { from: '98.7 Night', text: 'It’s two in the morning and every star is out. If you’re awake, you’re one of ours.' },
    { from: '98.7 Night', text: 'Lost on the boulevard: one paper moth. Sentimental value only. The best kind.' },
    { from: 'Traffic', text: 'No delays tonight. Everyone who wanted to be somewhere is already there.' },
  ],
  memory: [
    { from: 'Old band', text: 'This song is for the window on the sixth floor. You know which one.' },
    { from: 'Old band', text: 'We keep the street lamps warm here. It doesn’t help. We keep them warm.' },
  ],
  machine: [
    { from: 'Works channel', text: 'Night shift, the machines are humming in key again. Leave them.' },
    { from: 'Works channel', text: 'Reminder: test it before you trust it. That goes for people too.' },
  ],
  underground: [
    { from: '— — —', text: 'The signal is old. Whoever sent it is still sending.' },
    { from: '— — —', text: 'A moth does not know it is lost. It only knows where the light is.' },
  ],
  skyline: [
    { from: 'Weather', text: 'Sunset in the east, snow under the slab, thunder at the works. Same city. Same night.' },
    { from: 'Tower', text: 'Clear above the clouds. If you came all this way up, look back once.' },
    { from: 'Tower', text: 'From here every light is a person who hasn’t gone to bed.' },
  ],
};
