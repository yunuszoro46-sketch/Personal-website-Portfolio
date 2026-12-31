/** Eleven real stars, in the order of their size. `r` is in metres here and only keeps the order: true to scale, the last would not fit in the city. `hot` is the colour, 0 deep red to 1 blue. */
export interface Sun { name: string; r: number; hot: number; fact: string }
export const SUNS: Sun[] = [
  { name: 'Sun', r: 1.7, hot: 0.42, fact: 'Eight minutes away, if you are light.' },
  { name: 'Sirius A', r: 2.1, hot: 0.92, fact: 'The brightest star in our night. 8.6 light years.' },
  { name: 'Vega', r: 2.6, hot: 0.88, fact: 'It was the north star once. It will be again in about 12,000 years.' },
  { name: 'Elnath', r: 3.2, hot: 1, fact: 'The tip of the bull\u2019s horn.' },
  { name: 'Pollux', r: 3.8, hot: 0.36, fact: 'An orange giant, 34 light years away, with a planet of its own.' },
  { name: 'Arcturus', r: 4.8, hot: 0.33, fact: 'The brightest star of the northern sky. 37 light years.' },
  { name: 'Aldebaran', r: 6, hot: 0.22, fact: 'Its name means the follower. It follows the Pleiades across the sky.' },
  { name: 'Rigel', r: 7.4, hot: 0.97, fact: 'A blue supergiant. This light left it more than 800 years ago.' },
  { name: 'Betelgeuse', r: 9, hot: 0.14, fact: 'One day it will explode, and we will see it in daylight.' },
  { name: 'UY Scuti', r: 10.6, hot: 0.05, fact: 'A red supergiant, hundreds of times as wide as the Sun.' },
  { name: 'Stephenson 2-18', r: 12.6, hot: 0.02, fact: 'Perhaps the largest star we know. Nobody is sure yet.' },
];
