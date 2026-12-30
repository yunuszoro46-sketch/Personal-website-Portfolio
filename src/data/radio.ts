/** The voice of the city. Fiction, unlike `profile.ts`: none of this is about Yunus. */
export interface Line { from: string; text: string }

/** Heard once each, close to the place itself. Keys match `core/places.ts`. */
export const PLACE_LINES: Record<string, Line> = {
  bar: { from: 'The Last Set', text: 'He plays the same song every night. He says it isn’t finished yet.' },
  window: { from: 'Sixth floor', text: 'Two people, one umbrella, no hurry. The light has been on since the rain began.' },
  fish: { from: 'City notice', text: 'The river was filled in long ago. The fish was not told.' },
  station: { from: 'Platform 2', text: 'The last train is late. It has been late for eleven years. She brought an umbrella anyway.' },
  booth: { from: 'Unknown number', text: 'If you can hear this, I got home. You can stop driving now. Or don’t.' },
  welder: { from: 'Unit 40', text: 'Shift ended at six. I stayed to finish the wing. Nobody asked. It looked lonely with one.' },
  code: { from: 'root', text: 'You are not lost. You are between two places that both remember you.' },
  bench: { from: 'Skyline', text: 'They come up here to watch light fall into a hole and not come back. They call it a date.' },
};

/** Late-night radio, by district. One comes in every minute or so. */
export const RADIO: Record<string, Line[]> = {
  boulevard: [
    { from: '98.7 Night', text: 'It’s two in the morning and still raining. If you’re awake, you’re one of ours.' },
    { from: '98.7 Night', text: 'Lost on the boulevard: one paper rabbit. Sentimental value only. The best kind.' },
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
    { from: '— — —', text: 'Every rabbit hole was dug by someone who wanted to get out.' },
  ],
  skyline: [
    { from: 'Tower', text: 'Clear above the clouds. If you came all this way up, look back once.' },
    { from: 'Tower', text: 'From here every light is a person who hasn’t gone to bed.' },
  ],
};
