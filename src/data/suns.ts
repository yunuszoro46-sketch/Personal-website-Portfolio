/** Eleven real stars, in the order of their size. `r` is in metres here and only keeps the order: true to scale, the last would not fit in the city. `hot` is the colour, 0 deep red to 1 blue. */
export interface Sun { name: string; r: number; hot: number; /** How far its light has come. */ far: string; fact: string }
export const SUNS: Sun[] = [
  { name: 'Sun', r: 1.7, hot: 0.42, far: '8 light minutes', fact: 'The only star we have ever seen by day.' },
  { name: 'Sirius A', r: 2.1, hot: 0.92, far: '8.6 light years', fact: 'The brightest star in our night.' },
  { name: 'Vega', r: 2.6, hot: 0.88, far: '25 light years', fact: 'It was the north star once. It will be again in about 12,000 years.' },
  { name: 'Elnath', r: 3.2, hot: 1, far: '134 light years', fact: 'The tip of the bull\u2019s horn.' },
  { name: 'Pollux', r: 3.8, hot: 0.36, far: '34 light years', fact: 'An orange giant with a planet of its own.' },
  { name: 'Arcturus', r: 4.8, hot: 0.33, far: '37 light years', fact: 'The brightest star of the northern sky.' },
  { name: 'Aldebaran', r: 6, hot: 0.22, far: '65 light years', fact: 'Its name means the follower. It follows the Pleiades across the sky.' },
  { name: 'Rigel', r: 7.4, hot: 0.97, far: 'about 860 light years', fact: 'A blue supergiant. Its light is older than every city you know.' },
  { name: 'Betelgeuse', r: 9, hot: 0.14, far: 'about 600 light years', fact: 'One day it will explode, and we will see it in daylight.' },
  { name: 'UY Scuti', r: 10.6, hot: 0.05, far: 'about 5,900 light years', fact: 'A red supergiant, hundreds of times as wide as the Sun.' },
  { name: 'Stephenson 2-18', r: 12.6, hot: 0.02, far: 'about 19,000 light years', fact: 'Perhaps the largest star we know. Nobody is sure yet.' },
];
